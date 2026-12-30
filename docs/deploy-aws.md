# Pelota Ya en AWS, de 0 a 100

Cómo publicar las cuatro apps, la base y las fotos en AWS para los clubes piloto, y cómo agrandarlo cuando empiecen a pagar. Precios y límites consultados en diciembre de 2026. La alternativa gratis (Vercel, Render y Supabase) sigue en [deploy.md](deploy.md).

## Lo importante primero

1. **El "plan pago" de AWS no hace más rápida la app.** Free y Paid son dos formas de facturar: las máquinas son las mismas. Más rendimiento es elegir máquinas más grandes ([paso 15](#15-si-los-clubes-dicen-que-sí-agrandar)).
2. **Pasá a Paid el día que cargues datos reales de un club, no cuando el club pague.** En el plan Free, cuando se acaban los créditos o a los 6 meses, [AWS cierra la cuenta sola](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html): los clubes se quedan sin agenda. Los créditos que sobren se siguen usando en Paid.
3. **El piloto cuesta unos USD 63 por mes, y los créditos lo cubren.** Con los USD 100 del alta alcanza para un mes y medio; con USD 200, para unos tres.
4. **Servidor en São Paulo.** Desde la conexión donde se hizo la guía, São Paulo responde en unos 40 ms y Virginia en unos 170 ms. Cuesta casi el doble (USD 63 contra 36), pero la distancia se nota en cada toque y no se arregla con una máquina más grande.

## Qué conviene

| Parte | Servicio | Por qué |
|---|---|---|
| API y las tres webs | Un servidor **EC2** `t3.small` con Docker | Las cuatro juntas usan unos 320 MB en reposo; el servidor tiene 2 GB |
| Entrada y HTTPS | **Caddy**, en el mismo servidor | Saca y renueva los certificados solo. Un balanceador de AWS se paga aparte |
| Base de datos | **RDS** PostgreSQL 16 `db.t4g.micro` | Backups automáticos y vuelta atrás a un minuto exacto. Es lo único que no se puede perder |
| Fotos de los clubes | **S3** + **CloudFront** | El bucket queda privado y las fotos salen de un servidor cercano |
| Imágenes de Docker | **ECR** | Guarda las últimas 10 versiones de cada app |
| Publicar | **GitHub Actions** | Al mergear a `main` se publica solo, sin claves de AWS guardadas en GitHub |
| Entrar al servidor | **SSM Session Manager** | No hay puerto SSH abierto ni llaves para perder |
| DNS y captcha | **Cloudflare** (gratis) | Ya lo usa el proyecto |

```
celular ──► Cloudflare (solo DNS) ──► EC2: Caddy ─┬─ pelotaya.com.ar        frontend:3000
                                                  ├─ panel.pelotaya.com.ar  dashboard:3002
                                                  ├─ admin.pelotaya.com.ar  admin:3003
                                                  └─ api.pelotaya.com.ar    api:3001 ──► RDS (privada)
celular ──► CloudFront ──► S3 (fotos)                                          └──► S3 (sube fotos)
```

**Una sola API, siempre prendida.** Los jobs (turnos fijos, avisos) y el límite de pedidos viven en la memoria de la API. Con dos copias, los jobs correrían dos veces. Por eso se crece agrandando la máquina, no sumando otras.

**Lo que no conviene hoy:** App Runner (cerrado a [clientes nuevos](https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html)), Amplify (sirve para las webs, no para la API) y ECS o Kubernetes (más caro y más trabajo sin ganar velocidad con pocos clubes).

**El límite de esta opción:** si se cae el servidor, se cae todo unos minutos. Los datos están a salvo en RDS. Para un piloto es razonable.

## Cuánto cuesta

USD por mes en São Paulo, prendido todo el mes, sin impuestos. A lo que cobre AWS sumale los impuestos argentinos de la tarjeta.

| | Piloto | Clubes pagando | Máxima tranquilidad |
|---|---|---|---|
| Servidor | `t3.small` · 24,5 | `t3.medium` · 49 | `t3.medium` · 49 |
| Base | `db.t4g.micro` · 24,8 | `db.t4g.small` · 50,4 | `db.t4g.small` en dos zonas · 100 |
| Discos | 9 | 9 | 13,3 |
| IP pública | 3,7 | 3,7 | 3,7 |
| Fotos e imágenes | ~1 | ~2 | ~2 |
| **Total aproximado** | **63** | **114** | **168** |

Los primeros 100 GB de salida a internet por mes son gratis.

## Calendario

| Cuándo | Qué | Plan |
|---|---|---|
| Unas dos semanas antes | Pasos 1 a 13, con datos inventados | Free |
| Día antes de cargar el primer club | [Paso 14](#14-antes-de-cargar-el-primer-club): Paid, backups de 14 días, restauración probada | **Paid** |
| Mes gratis | Los clubes la usan; se paga con créditos | Paid |
| Dicen que sí | [Paso 15](#15-si-los-clubes-dicen-que-sí-agrandar): agrandar | Paid |
| Dicen que no | [Paso 16](#16-si-los-clubes-dicen-que-no-apagar): apagar y borrar | — |

Los créditos corren desde que creás los recursos, no desde que entra el primer club. No armes todo dos meses antes.

---

## 1. Preparar los repos

Estos cambios van **antes** de publicar. Con ellos la app ya no depende de Vercel.

**Ya están en `develop`** desde el 2026-12-29 (PY-backend#135, PY-frontend#74, PY-dashboard#134 y PY-admin#70), salvo el punto d, que se mergea recién con la mudanza: PY-frontend#73. Seguí desde el paso 2; lo de abajo queda como referencia.

**a) En `pelota-ya-frontend`, `pelota-ya-dashboard` y `pelota-ya-admin`:** crear `Dockerfile`.

```dockerfile
# Imagen de producción (AWS). Las NEXT_PUBLIC_* quedan fijas al compilar: si cambia una, hay que volver a compilar.
FROM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
# Trae también .env.production, que arma el workflow con las variables públicas.
COPY . .
RUN npm run build

FROM node:24-alpine
# HOSTNAME: Docker le pone el id del contenedor y Next escucharía solo ahí.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
CMD ["node", "server.js"]
```

**b) En los mismos tres:** crear `.dockerignore`.

```
node_modules
.next
.git
.githooks
.github
.claude
.env
.env.*
!.env.production
e2e
test-results
playwright-report
*.tsbuildinfo
```

**c) En los mismos tres:** en `next.config.ts`, dentro de `nextConfig`.

```ts
  // La imagen de Docker lleva solo lo que hace falta para correr.
  output: 'standalone',
```

**d) Solo en el frontend:** los cambios de la rama `chore/leave-vercel`. La imagen del link en WhatsApp usa `NEXT_PUBLIC_SITE_URL`, `/privacidad` nombra a Amazon Web Services y Brasil, y la portada deja de adivinar la provincia.

**Esa rama tiene que llegar a `main` recién con la mudanza (paso 11).** Mientras la web siga en Vercel, Render y Supabase, el texto nuevo de privacidad sería falso. Que el texto final lo mire quien les haga la parte legal.

**e) En los cuatro repos:** crear `.github/workflows/deploy.yml`. Es el mismo archivo; solo cambia `APP` (`api`, `frontend`, `dashboard` o `admin`).

```yaml
name: Deploy

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  id-token: write # Para pedirle a AWS un permiso temporal, sin claves guardadas.

concurrency:
  group: deploy
  cancel-in-progress: false

env:
  APP: frontend # api | frontend | dashboard | admin
  AWS_REGION: sa-east-1

jobs:
  deploy:
    runs-on: ubuntu-24.04
    timeout-minutes: 25
    steps:
      - uses: actions/checkout@v7

      - name: Public variables
        if: env.APP != 'api'
        env:
          NEXT_PUBLIC_API_URL: ${{ vars.NEXT_PUBLIC_API_URL }}
          NEXT_PUBLIC_SITE_URL: ${{ vars.NEXT_PUBLIC_SITE_URL }}
          NEXT_PUBLIC_PANEL_URL: ${{ vars.NEXT_PUBLIC_PANEL_URL }}
          NEXT_PUBLIC_SUPPORT_WHATSAPP: ${{ vars.NEXT_PUBLIC_SUPPORT_WHATSAPP }}
          NEXT_PUBLIC_GOOGLE_CLIENT_ID: ${{ vars.NEXT_PUBLIC_GOOGLE_CLIENT_ID }}
          NEXT_PUBLIC_TURNSTILE_SITE_KEY: ${{ vars.NEXT_PUBLIC_TURNSTILE_SITE_KEY }}
        run: |
          [ -n "$NEXT_PUBLIC_API_URL" ] || { echo "Falta NEXT_PUBLIC_API_URL"; exit 1; }
          if [ "$APP" = frontend ]; then
            [ -n "$NEXT_PUBLIC_SITE_URL" ] || { echo "Falta NEXT_PUBLIC_SITE_URL"; exit 1; }
            # Las claves de prueba de Turnstile dejan pasar a cualquiera.
            if [ -z "$NEXT_PUBLIC_TURNSTILE_SITE_KEY" ] || [[ $NEXT_PUBLIC_TURNSTILE_SITE_KEY =~ ^[123]x0{20}[A-Z]{2}$ ]]; then
              echo "NEXT_PUBLIC_TURNSTILE_SITE_KEY falta o es la de prueba"; exit 1
            fi
          fi
          printenv | grep '^NEXT_PUBLIC_[A-Z_]*=.' > .env.production

      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: ${{ secrets.AWS_DEPLOY_ROLE }}
          aws-region: ${{ env.AWS_REGION }}

      - id: ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push
        env:
          IMAGE: ${{ steps.ecr.outputs.registry }}/pelotaya/${{ env.APP }}:${{ github.sha }}
        run: |
          docker build -t "$IMAGE" .
          docker push "$IMAGE"

      - name: Deploy
        env:
          INSTANCE: ${{ secrets.AWS_INSTANCE_ID }}
        run: |
          id=$(aws ssm send-command --document-name pelotaya-deploy --instance-ids "$INSTANCE" \
            --parameters "app=$APP,tag=$GITHUB_SHA" --query Command.CommandId --output text)
          status=Pending
          for _ in $(seq 180); do
            sleep 5
            status=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$INSTANCE" \
              --query Status --output text 2>/dev/null || echo Pending)
            case $status in Pending|InProgress|Delayed) ;; *) break ;; esac
          done
          aws ssm get-command-invocation --command-id "$id" --instance-id "$INSTANCE" \
            --query '[StandardOutputContent,StandardErrorContent]' --output text
          echo "Resultado: $status"
          [ "$status" = Success ]
```

Subí todo a `develop`, pero **no hagas el merge a `main` hasta el paso 11**: el workflow necesita que AWS ya esté armado.

## 2. Crear la cuenta de AWS

1. Entrá a [aws.amazon.com](https://aws.amazon.com) y creá la cuenta con un mail del equipo, no con uno personal que use uno solo. Elegí el plan **Free**.
2. AWS está cambiando el alta: a algunas cuentas nuevas les toca una versión por "proyectos", con ingreso por Google o GitHub y un **tope de gasto mensual que, al alcanzarse, [pausa todo](https://www.helpnetsecurity.com/2026/09/17/aws-spend-limit-agent-set-permissions/)**. Si te toca esa:
   - cuando pases a Paid, poné el tope bien arriba del gasto esperado (por ejemplo USD 200). Con el mínimo de USD 20, los clubes se quedarían sin agenda a mitad de mes;
   - antes de seguir, fijate que en la consola te aparezcan la región São Paulo, IAM, EC2, RDS y CloudFront. Si falta algo, hay que activar las funciones avanzadas. Hacelo después de juntar los créditos extra, porque [al activarlas ya no se ganan más](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans-activities.html).
3. **MFA del usuario raíz:** arriba a la derecha, tu nombre → *Security credentials* → *Assign MFA device*. Guardá la contraseña en Bitwarden y no uses más ese usuario para el día a día.
4. **Un usuario para cada uno:** *IAM* → *Users* → *Create user*, uno para vos y otro para tu socio, con acceso a la consola y las políticas `AdministratorAccess` y `SignInLocalDevelopmentAccess`. Cada uno activa su MFA. No crees *access keys* para estos usuarios.
5. **No actives AWS Organizations, Control Tower ni IAM Identity Center.** Los dos primeros [te pasan a Paid y te borran los créditos](https://aws.amazon.com/free/free-tier-faqs/), y el tercero puede crear una organización.
6. **Créditos extra:** en la página de inicio de la consola, *Explore AWS*. Cada actividad suma USD 20, hasta USD 100. Salen casi gratis: crear un presupuesto (paso 3), crear una base RDS (paso 6), lanzar y terminar un EC2 de prueba, mandar un mensaje en Bedrock, y una función Lambda o una tabla DynamoDB. Entrá siempre desde ese panel para que la cuente y borrá lo que sea de prueba.

Desde acá, todo con **tu usuario**, no con el raíz.

## 3. Preparar la terminal y el aviso de gasto

En la consola elegí arriba la región **South America (São Paulo)** y abrí **CloudShell** (el ícono `>_`). Es una terminal que ya tiene tus permisos: no hace falta instalar nada. Los bloques que empiezan con `# CloudShell` se pegan ahí, en orden.

```bash
# CloudShell
cat > ~/py.env <<'EOF'
export AWS_REGION=sa-east-1 AWS_DEFAULT_REGION=sa-east-1 AWS_PAGER=""
export CUENTA=$(aws sts get-caller-identity --query Account --output text)
export BUCKET=pelotaya-fotos-$CUENTA
export REGISTRY=$CUENTA.dkr.ecr.sa-east-1.amazonaws.com
EOF
source ~/py.env
echo "Cuenta: $CUENTA"
```

Si CloudShell se cierra, al volver corré `source ~/py.env`: ahí van quedando los datos de cada paso.

**Aviso de gasto.** Cambiá el mail. Avisa al llegar a USD 40 y a USD 80, contando lo que tapan los créditos (si no, siempre daría cero).

```bash
# CloudShell
MAIL=equipo@ejemplo.com
aviso() { echo "{\"Notification\":{\"NotificationType\":\"ACTUAL\",\"ComparisonOperator\":\"GREATER_THAN\",\"Threshold\":$1},\"Subscribers\":[{\"SubscriptionType\":\"EMAIL\",\"Address\":\"$MAIL\"}]}"; }
aws budgets create-budget --account-id "$CUENTA" \
  --budget '{"BudgetName":"pelotaya","BudgetLimit":{"Amount":"80","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST","CostTypes":{"IncludeCredit":false,"IncludeRefund":false}}' \
  --notifications-with-subscribers "[$(aviso 50),$(aviso 100)]"
```

Es un aviso, no un corte: AWS sigue cobrando. Los créditos que quedan se ven en *Billing* → *Credits*.

## 4. Red

Se usa la red que ya viene con la cuenta. Dos reglas: a internet solo se le abre la web, y a la base solo entra el servidor.

```bash
# CloudShell
VPC=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
SG_WEB=$(aws ec2 create-security-group --group-name pelotaya-web --description "Web publica" --vpc-id "$VPC" --query GroupId --output text)
SG_DB=$(aws ec2 create-security-group --group-name pelotaya-db --description "Base: solo desde el servidor" --vpc-id "$VPC" --query GroupId --output text)
for regla in "tcp 80" "tcp 443" "udp 443"; do
  set -- $regla
  aws ec2 authorize-security-group-ingress --group-id "$SG_WEB" --protocol "$1" --port "$2" --cidr 0.0.0.0/0 > /dev/null
done
aws ec2 authorize-security-group-ingress --group-id "$SG_DB" --protocol tcp --port 5432 --source-group "$SG_WEB" > /dev/null
echo "export SG_WEB=$SG_WEB SG_DB=$SG_DB" >> ~/py.env
```

No hay puerto 22 (SSH), a propósito.

## 5. Fotos: S3 y CloudFront

El bucket queda cerrado y solo CloudFront puede leerlo.

```bash
# CloudShell
aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint=sa-east-1
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

OAC=$(aws cloudfront create-origin-access-control --query OriginAccessControl.Id --output text \
  --origin-access-control-config Name=pelotaya-fotos,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3)

# 658327ea… es la política de caché estándar de AWS ("CachingOptimized").
cat > ~/cdn.json <<EOF
{
  "CallerReference": "pelotaya-fotos", "Comment": "Fotos de los clubes", "Enabled": true,
  "HttpVersion": "http2and3", "PriceClass": "PriceClass_All",
  "Origins": { "Quantity": 1, "Items": [{
    "Id": "s3", "DomainName": "$BUCKET.s3.sa-east-1.amazonaws.com",
    "OriginAccessControlId": "$OAC", "S3OriginConfig": { "OriginAccessIdentity": "" } }] },
  "DefaultCacheBehavior": {
    "TargetOriginId": "s3", "ViewerProtocolPolicy": "redirect-to-https", "Compress": true,
    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6" }
}
EOF
read -r CDN_ARN CDN_DOMINIO < <(aws cloudfront create-distribution --distribution-config file://$HOME/cdn.json \
  --query 'Distribution.[ARN,DomainName]' --output text)

cat > ~/bucket.json <<EOF
{ "Version": "2012-10-17", "Statement": [{
  "Effect": "Allow", "Principal": { "Service": "cloudfront.amazonaws.com" },
  "Action": "s3:GetObject", "Resource": "arn:aws:s3:::$BUCKET/*",
  "Condition": { "StringEquals": { "AWS:SourceArn": "$CDN_ARN" } } }] }
EOF
aws s3api put-bucket-policy --bucket "$BUCKET" --policy file://$HOME/bucket.json
echo "export CDN_DOMINIO=$CDN_DOMINIO" >> ~/py.env
echo "STORAGE_PUBLIC_URL=https://$CDN_DOMINIO"
```

`PriceClass_All` es la que incluye los servidores de Sudamérica. En la consola, CloudFront puede ofrecerte un "plan" mensual: dejalo en pago por uso.

**La clave de la API para subir fotos.** Solo puede crear y borrar dentro de `img/`.

```bash
# CloudShell
aws iam create-user --user-name pelotaya-api-fotos > /dev/null
aws iam put-user-policy --user-name pelotaya-api-fotos --policy-name fotos --policy-document \
  "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:PutObject\",\"s3:DeleteObject\"],\"Resource\":\"arn:aws:s3:::$BUCKET/img/*\"}]}"
aws iam create-access-key --user-name pelotaya-api-fotos --query 'AccessKey.[AccessKeyId,SecretAccessKey]' --output text
```

Guardá las dos en Bitwarden: la segunda no se vuelve a mostrar.

## 6. Base de datos

Primero la contraseña. Solo letras y números, porque va dentro de una URL.

```bash
# CloudShell
DB_PASS=$(openssl rand -hex 24); echo "Guardar en Bitwarden: $DB_PASS"
aws rds create-db-instance --db-instance-identifier pelotaya \
  --engine postgres --engine-version 16 --db-instance-class db.t4g.micro \
  --allocated-storage 20 --max-allocated-storage 50 --storage-type gp3 --storage-encrypted \
  --db-name pelotaya --master-username pelotaya --master-user-password "$DB_PASS" \
  --vpc-security-group-ids "$SG_DB" --no-publicly-accessible --no-multi-az \
  --backup-retention-period 1 --preferred-backup-window 07:00-07:30 \
  --preferred-maintenance-window mon:08:00-mon:08:30 \
  --engine-lifecycle-support open-source-rds-extended-support-disabled \
  --deletion-protection --copy-tags-to-snapshot --query DBInstance.DBInstanceStatus --output text
aws rds wait db-instance-available --db-instance-identifier pelotaya
DB_HOST=$(aws rds describe-db-instances --db-instance-identifier pelotaya --query 'DBInstances[0].Endpoint.Address' --output text)
echo "export DB_HOST=$DB_HOST" >> ~/py.env; echo "DB_HOST=$DB_HOST"
```

Tarda unos minutos. Los horarios están en UTC: el backup sale a las 4 de la mañana de Argentina y el mantenimiento, los lunes a las 5.

El backup arranca en 1 día porque el plan Free puede rechazar más. En el paso 14 pasa a 14.

## 7. Lugar para las imágenes (ECR)

```bash
# CloudShell
for app in api frontend dashboard admin; do
  aws ecr create-repository --repository-name "pelotaya/$app" --image-scanning-configuration scanOnPush=true > /dev/null
  aws ecr put-lifecycle-policy --repository-name "pelotaya/$app" --lifecycle-policy-text \
    '{"rules":[{"rulePriority":1,"description":"Ultimas 10","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":10},"action":{"type":"expire"}}]}' > /dev/null
done
```

## 8. El servidor

```bash
# CloudShell
# El servidor puede hacer dos cosas en AWS: bajar imágenes y dejarse manejar por SSM.
aws iam create-role --role-name pelotaya-servidor --assume-role-policy-document \
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > /dev/null
aws iam attach-role-policy --role-name pelotaya-servidor --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam attach-role-policy --role-name pelotaya-servidor --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly
aws iam create-instance-profile --instance-profile-name pelotaya-servidor > /dev/null
aws iam add-role-to-instance-profile --instance-profile-name pelotaya-servidor --role-name pelotaya-servidor
sleep 15 # IAM tarda unos segundos en avisarle a EC2.

AMI=$(aws ssm get-parameter --name /aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id --query Parameter.Value --output text)
INSTANCIA=$(aws ec2 run-instances --image-id "$AMI" --instance-type t3.small \
  --iam-instance-profile Name=pelotaya-servidor --security-group-ids "$SG_WEB" \
  --block-device-mappings '[{"DeviceName":"/dev/sda1","Ebs":{"VolumeSize":30,"VolumeType":"gp3","Encrypted":true}}]' \
  --metadata-options HttpTokens=required,HttpPutResponseHopLimit=1 --disable-api-termination \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=pelotaya}]' \
  --query 'Instances[0].InstanceId' --output text)
aws ec2 wait instance-running --instance-ids "$INSTANCIA"
IP_ID=$(aws ec2 allocate-address --domain vpc --query AllocationId --output text)
aws ec2 associate-address --instance-id "$INSTANCIA" --allocation-id "$IP_ID" > /dev/null
IP=$(aws ec2 describe-addresses --allocation-ids "$IP_ID" --query 'Addresses[0].PublicIp' --output text)
echo "export INSTANCIA=$INSTANCIA IP_ID=$IP_ID IP=$IP" >> ~/py.env
echo "Servidor $INSTANCIA en $IP"
```

Esperá un par de minutos y entrá:

```bash
aws ssm start-session --target "$INSTANCIA"
```

Los bloques que empiezan con `# Servidor` van **ahí adentro**, no en CloudShell. Primero pasá a administrador con `sudo -i`.

```bash
# Servidor
apt-get update && apt-get -y upgrade
apt-get install -y docker.io docker-compose-v2 amazon-ecr-credential-helper
# 2 GB de memoria de reserva en disco, para que un pico no mate la API.
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

mkdir -p /opt/pelotaya/certs && cd /opt/pelotaya
curl -fsS -o certs/rds.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem
chmod 644 certs/rds.pem

# Reemplazá CUENTA por el número que mostró el paso 3.
REGISTRY=CUENTA.dkr.ecr.sa-east-1.amazonaws.com
mkdir -p /root/.docker && echo "{\"credHelpers\":{\"$REGISTRY\":\"ecr-login\"}}" > /root/.docker/config.json
printf 'REGISTRY=%s\nAPI_TAG=\nFRONTEND_TAG=\nDASHBOARD_TAG=\nADMIN_TAG=\n' "$REGISTRY" > .env

# Una vez por semana, borrar las imágenes viejas que ya nadie usa (siguen en ECR).
echo '0 9 * * 1 root docker image prune -af --filter until=168h > /dev/null' > /etc/cron.d/pelotaya-limpieza
```

Ubuntu instala solo los parches de seguridad.

## 9. Los archivos del servidor

Los tres van en `/opt/pelotaya`. Pegá cada bloque entero.

```bash
# Servidor
cat > /opt/pelotaya/compose.yml <<'EOF'
name: pelotaya

x-app: &app
  restart: unless-stopped
  logging: { driver: json-file, options: { max-size: 10m, max-file: '5' } }

services:
  caddy:
    <<: *app
    image: caddy:2-alpine
    ports: ['80:80', '443:443', '443:443/udp']
    volumes: ['./Caddyfile:/etc/caddy/Caddyfile:ro', 'caddy_data:/data']
    networks:
      # Las apps le hablan a la API por su nombre público sin salir del servidor.
      default: { aliases: [api.pelotaya.com.ar] }

  api:
    <<: *app
    image: ${REGISTRY}/pelotaya/api:${API_TAG:-none}
    env_file: api.env
    volumes: ['./certs/rds.pem:/certs/rds.pem:ro']
    healthcheck: { test: 'wget -qO- http://127.0.0.1:3001/health', interval: 10s, timeout: 5s, start_period: 40s }

  frontend:
    <<: *app
    image: ${REGISTRY}/pelotaya/frontend:${FRONTEND_TAG:-none}
    environment: { PORT: 3000 }
    env_file: frontend.env
    healthcheck: { test: 'wget -qO /dev/null http://127.0.0.1:3000/login', interval: 10s, timeout: 5s, start_period: 40s }

  dashboard:
    <<: *app
    image: ${REGISTRY}/pelotaya/dashboard:${DASHBOARD_TAG:-none}
    environment: { PORT: 3002 }
    healthcheck: { test: 'wget -qO /dev/null http://127.0.0.1:3002/login', interval: 10s, timeout: 5s, start_period: 40s }

  admin:
    <<: *app
    image: ${REGISTRY}/pelotaya/admin:${ADMIN_TAG:-none}
    environment: { PORT: 3003 }
    healthcheck: { test: 'wget -qO /dev/null http://127.0.0.1:3003/login', interval: 10s, timeout: 5s, start_period: 40s }

volumes:
  caddy_data:
EOF
```

```bash
# Servidor
cat > /opt/pelotaya/Caddyfile <<'EOF'
(app) {
	encode zstd gzip
	# Vercel la ponía sola. El "?" respeta la que ya manda la API.
	header ?Strict-Transport-Security "max-age=31536000"
	reverse_proxy {args[0]} {
		# Pisa la que mande el navegador: la web se la pasa a la API para el límite de pedidos por persona.
		header_up X-Real-IP {remote_host}
	}
}

pelotaya.com.ar {
	import app frontend:3000
}

www.pelotaya.com.ar {
	redir https://pelotaya.com.ar{uri} permanent
}

panel.pelotaya.com.ar {
	import app dashboard:3002
}

admin.pelotaya.com.ar {
	import app admin:3003
}

api.pelotaya.com.ar {
	import app api:3001
}
EOF
```

```bash
# Servidor
cat > /opt/pelotaya/deploy.sh <<'EOF'
#!/usr/bin/env bash
# Uso: deploy.sh <api|frontend|dashboard|admin> <tag>. Volver atrás es lo mismo con el tag anterior.
set -euo pipefail
cd "$(dirname "$0")"
app=${1:-} tag=${2:-}
[[ $app =~ ^(api|frontend|dashboard|admin)$ && $tag =~ ^[0-9a-f]{7,40}$ ]] || { echo "Uso: $0 <app> <tag>"; exit 2; }
exec 9>.deploy.lock; flock 9 # Dos deploys a la vez se pisarían el .env.
var="${app^^}_TAG"
prev=$(sed -n "s/^$var=//p" .env)
set_tag() { sed -i "s/^$var=.*/$var=$1/" .env; }
migrate() { [ "$app" != api ] || docker compose run --rm --no-deps -T api node node_modules/typeorm/cli.js -d dist/src/config/data-source.js migration:run; }

set_tag "$tag"
# La migración corre antes de tocar la versión que está andando: si falla, sigue la de antes.
if docker compose pull -q "$app" && migrate && docker compose up -d --wait --no-deps "$app"; then
  echo "OK: $app $tag (antes: ${prev:-nada})"
else
  set_tag "$prev"
  [ -z "$prev" ] || docker compose up -d --wait --no-deps "$app"
  echo "FALLÓ: $app $tag. Quedó: ${prev:-nada}"; exit 1
fi
EOF
chmod 700 /opt/pelotaya/deploy.sh
```

**Variables secretas.** Generá cada secreto en tu máquina, guardalo en Bitwarden y recién ahí pegalo:

- `JWT_SECRET` y `WEB_PROXY_SECRET`, uno distinto para cada una: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
- `TOTP_ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Si se pierde, todo el equipo vuelve a configurar el 2FA.

En el servidor, `nano /opt/pelotaya/api.env`:

```ini
NODE_ENV=production
DATABASE_URL=postgresql://pelotaya:<contraseña de la base>@<DB_HOST>:5432/pelotaya?sslmode=verify-full
NODE_EXTRA_CA_CERTS=/certs/rds.pem
JWT_SECRET=
TOTP_ENCRYPTION_KEY=
WEB_PROXY_SECRET=
CORS_ORIGINS=https://pelotaya.com.ar,https://panel.pelotaya.com.ar,https://admin.pelotaya.com.ar
COOKIE_DOMAIN=.pelotaya.com.ar
TRUST_PROXY_HOPS=1
TURNSTILE_SECRET_KEY=
TURNSTILE_ALLOWED_HOSTNAMES=pelotaya.com.ar
STORAGE_REGION=sa-east-1
STORAGE_BUCKET=<BUCKET>
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=
STORAGE_PUBLIC_URL=https://<CDN_DOMINIO>
```

- `DB_HOST`, `BUCKET` y `CDN_DOMINIO` salen de CloudShell: `source ~/py.env; echo $DB_HOST $BUCKET $CDN_DOMINIO`.
- `STORAGE_ENDPOINT` no va: vacía significa "usar AWS".
- Opcionales: `GOOGLE_CLIENT_ID` y las `BILLING_*` del cobro a los clubes. Están explicadas en [deploy.md](deploy.md#3-render-api).
- Sin comillas ni espacios alrededor del `=`.

Y `nano /opt/pelotaya/frontend.env`, con el **mismo** valor que en la API:

```ini
WEB_PROXY_SECRET=
```

Cerrá los permisos: `chmod 600 /opt/pelotaya/*.env /opt/pelotaya/.env`.

## 10. Dominio y servicios de afuera

1. **Cloudflare** (dominio y Turnstile): igual que en [deploy.md](deploy.md#1-cloudflare). El widget de Turnstile lleva `pelotaya.com.ar`.
2. En *DNS*, cinco registros **A** con la IP del paso 8, todos con la **nube gris** (*DNS only*): `@`, `www`, `panel`, `admin` y `api`. Con la nube naranja, la API vería la IP de Cloudflare en vez de la de cada persona y el límite de pedidos los contaría juntos.
3. **Google** (si usan "Continuar con Google"): `https://pelotaya.com.ar` como origen de JavaScript autorizado.
4. Cuando `nslookup api.pelotaya.com.ar` devuelva la IP del servidor, prendé Caddy:

```bash
# Servidor
cd /opt/pelotaya && docker compose up -d --no-deps caddy
docker compose logs -f caddy
```

Tiene que decir `certificate obtained successfully` para los cinco nombres. Salí con Ctrl+C. No lo prendas antes de que el DNS apunte bien: Let's Encrypt limita los intentos fallidos.

## 11. Publicar desde GitHub

GitHub pide a AWS un permiso que dura un rato. Ese permiso alcanza para dos cosas: subir imágenes y correr `deploy.sh`. No puede correr otros comandos en el servidor.

```bash
# CloudShell
cat > ~/deploy-doc.json <<'EOF'
{ "schemaVersion": "2.2", "description": "Publica una version de una app de Pelota Ya",
  "parameters": {
    "app": { "type": "String", "allowedPattern": "^(api|frontend|dashboard|admin)$" },
    "tag": { "type": "String", "allowedPattern": "^[0-9a-f]{40}$" } },
  "mainSteps": [{ "action": "aws:runShellScript", "name": "deploy", "inputs": {
    "timeoutSeconds": "900", "runCommand": ["HOME=/root /opt/pelotaya/deploy.sh {{ app }} {{ tag }}"] } }] }
EOF
aws ssm create-document --name pelotaya-deploy --document-type Command --content file://$HOME/deploy-doc.json > /dev/null

aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com --client-id-list sts.amazonaws.com > /dev/null

cat > ~/confianza.json <<EOF
{ "Version": "2012-10-17", "Statement": [{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::$CUENTA:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": { "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
    "token.actions.githubusercontent.com:sub": [
      "repo:Pelota-Ya@361731962/PY-backend@1473714536:ref:refs/heads/main",
      "repo:Pelota-Ya@361731962/PY-frontend@1473714287:ref:refs/heads/main",
      "repo:Pelota-Ya@361731962/PY-dashboard@1473715204:ref:refs/heads/main",
      "repo:Pelota-Ya@361731962/PY-admin@1478616330:ref:refs/heads/main" ] } } }] }
EOF
aws iam create-role --role-name pelotaya-github --assume-role-policy-document file://$HOME/confianza.json > /dev/null

cat > ~/permisos.json <<EOF
{ "Version": "2012-10-17", "Statement": [
  { "Effect": "Allow", "Action": "ecr:GetAuthorizationToken", "Resource": "*" },
  { "Effect": "Allow", "Resource": "arn:aws:ecr:sa-east-1:$CUENTA:repository/pelotaya/*",
    "Action": ["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer",
      "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage"] },
  { "Effect": "Allow", "Action": "ssm:SendCommand", "Resource": [
      "arn:aws:ssm:sa-east-1:$CUENTA:document/pelotaya-deploy",
      "arn:aws:ec2:sa-east-1:$CUENTA:instance/$INSTANCIA" ] },
  { "Effect": "Allow", "Action": "ssm:GetCommandInvocation", "Resource": "*" } ] }
EOF
aws iam put-role-policy --role-name pelotaya-github --policy-name deploy --policy-document file://$HOME/permisos.json
echo "AWS_DEPLOY_ROLE=arn:aws:iam::$CUENTA:role/pelotaya-github"
echo "AWS_INSTANCE_ID=$INSTANCIA"
```

Los números después de `@` son los identificadores de la organización y de cada repo. GitHub los agrega en los [repos nuevos](https://docs.github.com/en/actions/reference/security/oidc), así que los tutoriales que usan `repo:Organización/Repo:…` acá no funcionan. Para volver a consultarlos: `gh api repos/Pelota-Ya/PY-backend/actions/oidc/customization/sub`.

**Datos en GitHub.** Desde tu máquina, en Git Bash:

```bash
for r in PY-backend PY-frontend PY-dashboard PY-admin; do
  gh secret set AWS_DEPLOY_ROLE -R Pelota-Ya/$r --body "<el valor de arriba>"
  gh secret set AWS_INSTANCE_ID -R Pelota-Ya/$r --body "<el valor de arriba>"
done
for r in PY-frontend PY-dashboard PY-admin; do
  gh variable set NEXT_PUBLIC_API_URL -R Pelota-Ya/$r --body https://api.pelotaya.com.ar
done
for r in PY-frontend PY-admin; do
  gh variable set NEXT_PUBLIC_SITE_URL -R Pelota-Ya/$r --body https://pelotaya.com.ar
done
for r in PY-frontend PY-dashboard; do
  gh variable set NEXT_PUBLIC_SUPPORT_WHATSAPP -R Pelota-Ya/$r --body "+5492473401772"
done
gh variable set NEXT_PUBLIC_PANEL_URL -R Pelota-Ya/PY-admin --body https://panel.pelotaya.com.ar
gh variable set NEXT_PUBLIC_TURNSTILE_SITE_KEY -R Pelota-Ya/PY-frontend --body "<site key real>"
gh variable set NEXT_PUBLIC_GOOGLE_CLIENT_ID -R Pelota-Ya/PY-frontend --body "<opcional>"
```

Las variables `NEXT_PUBLIC_*` quedan escritas dentro de la web al compilar. Si cambia una: *Actions* → *Deploy* → *Run workflow*.

**Primer deploy.** PR de `develop` a `main`, de a uno y en este orden:

1. `PY-backend`. Crea todas las tablas. Esperá a que `https://api.pelotaya.com.ar/health` responda `{"status":"ok"}`.
2. `PY-frontend`, `PY-dashboard` y `PY-admin`.

De ahí en más, cada merge a `main` se publica solo. Si una versión no arranca, el script vuelve a la anterior. Cuando cambia algo que usan la API y las webs, primero va la API.

## 12. El primer usuario del equipo

La base arranca vacía y **no se corre el seed**. El usuario se crea desde tu máquina, con un túnel hasta la base.

1. Actualizá la AWS CLI ([instalador](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)): hace falta la 2.32 o más nueva y la tuya es la 2.17. Después corré `aws login --region sa-east-1`, que abre el navegador y no deja claves guardadas para siempre.
2. En una terminal, el túnel. Dejala abierta:

```bash
aws ssm start-session --region sa-east-1 --target <INSTANCIA> \
  --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters host=<DB_HOST>,portNumber=5432,localPortNumber=5433
```

3. En otra (Git Bash):

```bash
cd pelota-ya-api
read -rsp "Contraseña de la base: " P
DATABASE_URL="postgresql://pelotaya:$P@localhost:5433/pelotaya?sslmode=no-verify" npm run admin:create -- tu@mail.com "Tu Nombre"
unset P
```

`no-verify` va solo acá, porque el certificado es de RDS y vos te conectás a `localhost`. Cerrá el túnel al terminar: mientras está abierto, tu máquina toca **la base real**.

El 2FA se configura al entrar por primera vez a `admin.pelotaya.com.ar`. Los clubes se crean desde ahí.

## 13. Comprobar que anda

- [ ] `https://api.pelotaya.com.ar/health` responde `{"status":"ok"}`.
- [ ] `www.pelotaya.com.ar` lleva a `pelotaya.com.ar`, y los cuatro sitios abren con candado.
- [ ] Entrás al admin con 2FA y creás un club de prueba.
- [ ] Entrás al panel y te deja adentro. Si te devuelve al login, revisá `COOKIE_DOMAIN`.
- [ ] En las cookies del navegador, `py_session` figura solo para `api.pelotaya.com.ar`.
- [ ] Subís un logo y se ve. Si no se guarda, revisá las `STORAGE_*`; si se guarda y no se ve, `STORAGE_PUBLIC_URL`.
- [ ] Creás una cuenta de jugador, recargás y seguís adentro. Si falla, `WEB_PROXY_SECRET` no es igual en los dos archivos.
- [ ] Mandás el link del club por WhatsApp y sale con imagen.
- [ ] Desde un Android y un iPhone, **con datos móviles**: reservás, aparece en el panel y lo cancelás.
- [ ] Reiniciás el servidor (`reboot`) y en un par de minutos todo vuelve solo.

**Avisos si algo se rompe.** En UptimeRobot, un monitor cada 5 minutos para cada uno: `https://api.pelotaya.com.ar/health`, `https://api.pelotaya.com.ar/health/jobs` (avisa si los turnos fijos no se están creando), `https://pelotaya.com.ar` y `https://panel.pelotaya.com.ar/login`, con aviso al celular. Y en AWS:

```bash
# CloudShell
MAIL=equipo@ejemplo.com
TEMA=$(aws sns create-topic --name pelotaya-alarmas --query TopicArn --output text)
aws sns subscribe --topic-arn "$TEMA" --protocol email --notification-endpoint "$MAIL" > /dev/null
alarma() { # nombre, servicio, métrica, dimensión, comparación, límite
  aws cloudwatch put-metric-alarm --alarm-name "pelotaya-$1" --namespace "AWS/$2" --metric-name "$3" --dimensions "$4" \
    --comparison-operator "$5" --threshold "$6" --statistic Average --period 300 --evaluation-periods 3 --alarm-actions "$TEMA"
}
alarma servidor-caido EC2 StatusCheckFailed Name=InstanceId,Value=$INSTANCIA GreaterThanThreshold 0
alarma servidor-chico EC2 CPUSurplusCreditsCharged Name=InstanceId,Value=$INSTANCIA GreaterThanThreshold 0
alarma base-cpu RDS CPUUtilization Name=DBInstanceIdentifier,Value=pelotaya GreaterThanThreshold 80
alarma base-disco RDS FreeStorageSpace Name=DBInstanceIdentifier,Value=pelotaya LessThanThreshold 4000000000
```

Confirmá la suscripción desde el mail que llega; si no, no avisa. "Servidor chico" significa que el `t3.small` trabaja más de lo que incluye su precio y AWS está cobrando un extra: es momento de agrandarlo.

## 14. Antes de cargar el primer club

1. **Pasar a Paid:** *Billing and Cost Management* → *Free Tier* → *Upgrade plan*. No se puede volver a Free. Si tu cuenta tiene tope de gasto, subilo ahora.
2. **Backups de 14 días:**

```bash
# CloudShell
aws rds modify-db-instance --db-instance-identifier pelotaya --backup-retention-period 14 --apply-immediately \
  --query DBInstance.DBInstanceIdentifier --output text
```

3. **Probar una restauración.** Un backup que nunca se restauró no cuenta. Esto crea una base aparte con los datos de hace unos minutos:

```bash
# CloudShell
aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier pelotaya \
  --target-db-instance-identifier pelotaya-prueba --use-latest-restorable-time \
  --db-instance-class db.t4g.micro --vpc-security-group-ids "$SG_DB" --no-publicly-accessible --no-deletion-protection \
  --query DBInstance.DBInstanceStatus --output text
aws rds wait db-instance-available --db-instance-identifier pelotaya-prueba
aws rds describe-db-instances --db-instance-identifier pelotaya-prueba --query 'DBInstances[0].Endpoint.Address' --output text
```

   Abrí el túnel del paso 12 con **esa** dirección y mirá que esté el club de prueba. Pide la contraseña de la base:

```bash
docker run --rm -it postgres:16-alpine psql -h host.docker.internal -p 5433 -U pelotaya -c 'select slug, created_at from clubs'
```

   Después borrala, que se paga:

```bash
# CloudShell
aws rds delete-db-instance --db-instance-identifier pelotaya-prueba --skip-final-snapshot --delete-automated-backups \
  --query DBInstance.DBInstanceStatus --output text
```

4. **Una copia fuera de AWS,** una vez por semana, con el túnel abierto. Si un día se bloquea la cuenta, los backups de adentro no sirven. Tiene nombres y teléfonos: guardala cifrada y borrá las viejas.

```bash
read -rsp "Contraseña de la base: " PGPASSWORD; export PGPASSWORD
docker run --rm -e PGPASSWORD postgres:16-alpine pg_dump -h host.docker.internal -p 5433 -U pelotaya -Fc pelotaya > "pelotaya-$(date +%F).dump"
unset PGPASSWORD
```

5. Borrá el club de prueba y cargá el primero de verdad.

## 15. Si los clubes dicen que sí: agrandar

No hace falta mudar nada ni tocar el código. Antes de pagar más, mirá una semana de uso real en *CloudWatch*: si la base usa 10 % de CPU, agrandarla no cambia lo que siente el jugador.

| Señal | Qué agrandar |
|---|---|
| Suena "servidor chico", o `free -m` muestra poca memoria disponible y swap en uso | Servidor → `t3.medium` |
| Base con más de 60 % de CPU en hora pico, o poca memoria libre | Base → `db.t4g.small` |
| Que se caiga la base una hora sería grave | Base en dos zonas (*Multi-AZ*) |

**Servidor.** Se corta unos minutos; hacelo a la madrugada. La IP y los datos no cambian.

```bash
aws ec2 stop-instances --instance-ids "$INSTANCIA" && aws ec2 wait instance-stopped --instance-ids "$INSTANCIA"
aws ec2 modify-instance-attribute --instance-id "$INSTANCIA" --instance-type t3.medium
aws ec2 start-instances --instance-ids "$INSTANCIA"
```

**Base.** También corta unos minutos. Para dos zonas, agregá `--multi-az`.

```bash
aws rds modify-db-instance --db-instance-identifier pelotaya --db-instance-class db.t4g.small --apply-immediately
```

**Pagar menos.** Cuando lleves dos o tres meses con el mismo tamaño, comprometerse por un año baja el precio: *Savings Plans* para el servidor y *Reserved Instances* para la base. Antes no, porque se paga aunque lo apagues.

**Más adelante,** con decenas de clubes: dos copias de la API detrás de un balanceador (ECS). Antes hay que sacar de la memoria de la API los jobs y el límite de pedidos, y correr las migraciones una sola vez por deploy.

## 16. Si los clubes dicen que no: apagar

Apagar el servidor no alcanza: la base, los discos y la IP se siguen pagando. Primero bajá una copia (paso 14.4) y pasales sus datos a los clubes que los pidan. Esto **borra todo**, sin vuelta atrás:

```bash
source ~/py.env
aws rds modify-db-instance --db-instance-identifier pelotaya --no-deletion-protection --apply-immediately
aws rds delete-db-instance --db-instance-identifier pelotaya --final-db-snapshot-identifier pelotaya-final
aws ec2 modify-instance-attribute --instance-id "$INSTANCIA" --no-disable-api-termination
aws ec2 terminate-instances --instance-ids "$INSTANCIA" && aws ec2 wait instance-terminated --instance-ids "$INSTANCIA"
aws ec2 release-address --allocation-id "$IP_ID"
aws s3 rm "s3://$BUCKET" --recursive
for app in api frontend dashboard admin; do aws ecr delete-repository --repository-name "pelotaya/$app" --force; done
```

Desactivá y borrá la distribución en la consola de CloudFront. El snapshot final cuesta centavos; borralo cuando ya no haga falta, porque tiene datos personales. A los pocos días mirá *Billing*: tiene que dar cero.

## Día a día

| Quiero | Cómo |
|---|---|
| Publicar | Merge a `main` |
| Volver atrás | En el servidor: `/opt/pelotaya/deploy.sh frontend <commit anterior>`. Vuelve el código, **no** los cambios de la base |
| Entrar al servidor | En CloudShell: `source ~/py.env; aws ssm start-session --target $INSTANCIA`, y después `sudo -i` |
| Ver los logs | `cd /opt/pelotaya && docker compose logs --tail 200 -f api` |
| Ver qué está prendido | `docker compose ps` y `docker stats --no-stream` |
| Cambiar un secreto | Editar `api.env` y `docker compose up -d --no-deps api` |
| Actualizar Caddy | `docker compose pull caddy && docker compose up -d --no-deps caddy`, una vez por mes |
| Datos borrados por error | Restaurar en una base aparte (paso 14.3) al minuto anterior, con `--restore-time` en lugar de `--use-latest-restorable-time`, y copiar lo que falta |

## Si algo falla

| Síntoma | Causa más probable |
|---|---|
| La API no arranca | Falta una variable: los logs dicen cuál |
| `self-signed certificate` o `unable to verify` en la API | Falta `NODE_EXTRA_CA_CERTS`, o `certs/rds.pem` está vacío |
| La API no llega a la base (`timeout`) | Regla del paso 4, o `DB_HOST` mal copiado |
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` en GitHub | El `sub` del paso 11 no coincide, o no corriste el workflow desde `main` |
| `InvalidInstanceId` en GitHub | Servidor apagado, o SSM todavía no lo ve |
| `no basic auth credentials` en el servidor | `/root/.docker/config.json` con el número de cuenta mal |
| Sin candado | El DNS no apunta a la IP, o la nube está naranja |
| Error de CORS en el navegador | `CORS_ORIGINS`: con `https://` y sin barra final |

## Qué está probado y qué no

**Probado el 2026-12-29 en Docker, con las apps reales:** las cuatro imágenes, los archivos del paso 9, la conexión cifrada y verificada a un Postgres 16, las migraciones, la vuelta atrás automática, el HTTPS (con un certificado local), el registro de un jugador, el límite de pedidos y la memoria en reposo.

**Probado contra un AWS simulado (moto):** los comandos de CloudShell de los pasos 3 a 14 y los de agrandar y apagar. Eso confirma que están bien escritos y en orden, no que la cuenta real tenga los permisos, los límites o los precios esperados. El simulador no respetó `--no-deletion-protection` al restaurar: si en tu cuenta tampoco te deja borrar `pelotaya-prueba`, corré antes `aws rds modify-db-instance --db-instance-identifier pelotaya-prueba --no-deletion-protection --apply-immediately`.

**Sin probar todavía:** una cuenta real de AWS, el deploy desde GitHub, los certificados de Let's Encrypt, las fotos por CloudFront, el túnel, la restauración y el uso con mucha gente a la vez.

**A confirmar en tu cuenta:**

- Si el plan Free acepta más de un día de backup. La documentación no lo aclara.
- Cuándo vencen los créditos: [las preguntas frecuentes de AWS](https://aws.amazon.com/free/free-tier-faqs/) dicen 12 meses en un lugar y 6 en otro. La fecha buena es la de *Billing* → *Credits*.

**Límites conocidos:**

- Las páginas que arma el servidor de la web le piden datos a la API desde una sola dirección, y la API acepta 60 pedidos por minuto por dirección en cada consulta. Alcanza para 2 o 3 clubes; hay que resolverlo antes de crecer.
- Sin Vercel, la portada ya no adivina la provincia de quien entra. La elige a mano.

## Fuentes

[Planes Free y Paid](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html) · [Actividades que dan créditos](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans-activities.html) · [EC2 en Free](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html) · [RDS en Free](https://aws.amazon.com/rds/free/) · [Precios de EC2](https://aws.amazon.com/ec2/pricing/on-demand/) · [Precio de la IP](https://aws.amazon.com/vpc/pricing/) · [SSL en RDS PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/PostgreSQL.Concepts.General.SSL.html) · [`aws login`](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html) · [Identidad de GitHub](https://docs.github.com/en/actions/reference/security/oidc)
