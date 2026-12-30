# Deploy gratis de Pelota Ya

Cómo publicar las cuatro apps en servicios gratuitos. Está pensado para los clubes piloto: cuando haya clientes que pagan, se pasa a los planes pagos (Vercel Hobby no permite uso comercial).

**¿Va todo a AWS?** Esa guía es [deploy-aws.md](deploy-aws.md).


| Parte | Dónde | Dirección |
|---|---|---|
| Web del jugador (`pelota-ya-frontend`) | Vercel | `pelotaya.com.ar` |
| Panel del club (`pelota-ya-dashboard`) | Vercel | `panel.pelotaya.com.ar` |
| Backoffice (`pelota-ya-admin`) | Vercel | `admin.pelotaya.com.ar` |
| API (`pelota-ya-api`) | Render (Docker, Virginia) | `api.pelotaya.com.ar` |
| Base de datos | Supabase (US East, al lado de la API) | — |
| DNS y captcha | Cloudflare (DNS + Turnstile) | — |

**Todo tiene que colgar del mismo dominio.** La sesión del panel y del admin es una cookie que pone la API y que se queda en `api.`. Además, la API pone una cookie de aviso sin el token (`py_panel` / `py_admin`), que vale para todo `.pelotaya.com.ar` (variable `COOKIE_DOMAIN`). Es la que miran el panel y el admin para saber si mandarte al login. Por eso las previews de Vercel (`*.vercel.app`) muestran las pantallas, pero no dejan iniciar sesión.

## Orden

Las apps de Next guardan la dirección de la API **al compilar** (`NEXT_PUBLIC_*`). Si cambia una variable, hay que volver a deployar. Por eso va primero la API.

1. Cloudflare: el dominio y Turnstile.
2. Supabase: la base.
3. Render: la API.
4. Vercel: las tres apps.
5. UptimeRobot: que la API no se duerma.
6. El primer usuario del admin.

Antes de empezar, `main` tiene que tener lo último: hacé el PR `develop` → `main` en los cuatro repos. Vercel y Render publican `main`.

## 1. Cloudflare

1. Agregá el dominio a Cloudflare y cambiá los servidores DNS en NIC Argentina por los que te da Cloudflare.
2. **Turnstile** → *Add widget*. En los dominios va `pelotaya.com.ar` y el modo es *Managed*. Te da dos claves:
   - la **site key** (pública) es para el frontend: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`;
   - la **secret key** es para la API: `TURNSTILE_SECRET_KEY`.

## 2. Supabase

1. Creá un proyecto nuevo en la región **East US (North Virginia)** y guardá la contraseña de la base en Bitwarden.
2. Andá a *Connect* → pestaña **Direct** (no "Framework": la API no usa `supabase-js`) → método **Session pooler** y copiá esa URL. Render no tiene IPv6, así que la "Direct connection" no le anda.
3. Agregale `?sslmode=no-verify` al final de la URL. Así la conexión va cifrada. Sin ese agregado, la librería `pg` rechaza el certificado de Supabase, que no viene de una autoridad pública.
4. No corras nada a mano: las migraciones las corre la API cada vez que arranca.
5. **Fotos de los clubes (Storage).** *Storage* → *New bucket* → nombre `club-images`, **Public bucket** activado. En su configuración, *Allowed MIME types*: `image/webp` y *File size limit*: `2 MB` (la API ya las guarda en WebP achicado: si llega otra cosa, algo anda mal).
6. *Storage* → *Settings* → **S3 Connection**: activalo, copiá el *Endpoint* y la *Region*, y en *S3 Access Keys* creá una clave nueva ("api-render"). El *Secret access key* se ve una sola vez: guardalo en Bitwarden. Van en las variables `STORAGE_*` de Render (abajo).
   - **Es una clave con acceso total al Storage del proyecto** (se saltea las políticas de Supabase): con ella se puede borrar o reemplazar cualquier foto de cualquier club. Que viva solo en Render y en Bitwarden, y si sospechás que se filtró, borrala en esa pantalla y creá otra. No guardes otros archivos (privados) en este proyecto de Supabase.
   - **Preview usa otro bucket** (`club-images-preview`, con la misma configuración) y su propia clave: como con la base, nunca se mezclan fotos de prueba con las de los clubes.
   - Al pasar a AWS: un usuario IAM que solo pueda `s3:PutObject` y `s3:DeleteObject` en `arn:aws:s3:::<bucket>/img/*`, no claves de administrador.

## 3. Render (API)

*New* → *Web Service* → elegí el repo `PY-backend`, rama `main`, runtime **Docker**, plan **Free** y región **Virginia**. Usa el `Dockerfile` del repo: compila, corre las migraciones y recién ahí arranca. Si una migración falla, la API nueva no levanta y sigue andando la anterior.

- Variables de entorno:

  | Variable | Valor |
  |---|---|
  | `NODE_ENV` | `production` |
  | `DATABASE_URL` | la URL del pooler de Supabase con `?sslmode=no-verify` |
  | `JWT_SECRET` | generarla: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
  | `TOTP_ENCRYPTION_KEY` | generarla: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Si se pierde, todo el equipo vuelve a configurar el 2FA. |
  | `CORS_ORIGINS` | `https://pelotaya.com.ar,https://panel.pelotaya.com.ar,https://admin.pelotaya.com.ar` |
  | `COOKIE_DOMAIN` | `.pelotaya.com.ar` (con el punto adelante). Solo la usa la cookie de aviso; el token del panel y del admin nunca sale de `api.` |
  | `TRUST_PROXY_HOPS` | `1` |
  | `TURNSTILE_SECRET_KEY` | la secret key real de Turnstile |
  | `WEB_PROXY_SECRET` | un secreto nuevo de 32 caracteres o más: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. El mismo valor va en Vercel, en el frontend. Sin esto la API no arranca |
  | `TURNSTILE_ALLOWED_HOSTNAMES` | `pelotaya.com.ar` |
  | `GOOGLE_CLIENT_ID` | opcional: el ID de cliente de OAuth (termina en `.apps.googleusercontent.com`), de Google Cloud Console → Credenciales → aplicación web, con `https://pelotaya.com.ar` como origen de JavaScript autorizado. Sin esto no hay "Continuar con Google" |

  No hace falta `PORT`: Render lo pone solo y la API lo lee.

  **Fotos de los clubes (logo, banner, complejo).** Obligatorias: sin ellas la API no arranca. **Cargalas en Render antes de mergear a `main`** el cambio que las sumó, o el deploy falla (y Render deja andando la versión anterior). La API habla S3, así que pasar de Supabase a AWS S3 es cambiar solo estas variables (en AWS, `STORAGE_ENDPOINT` va vacía).

  | Variable | Valor |
  |---|---|
  | `STORAGE_ENDPOINT` | el *Endpoint* de *S3 Connection* de Supabase (`https://<proyecto>.storage.supabase.co/storage/v1/s3`) |
  | `STORAGE_REGION` | la *Region* que muestra esa misma pantalla (ej. `us-east-1`) |
  | `STORAGE_BUCKET` | `club-images` |
  | `STORAGE_ACCESS_KEY_ID` | el *Access key ID* de la clave "api-render" |
  | `STORAGE_SECRET_ACCESS_KEY` | su *Secret access key* (Bitwarden) |
  | `STORAGE_PUBLIC_URL` | `https://<proyecto>.supabase.co/storage/v1/object/public/club-images`, sin barra al final |

  **Cobro a los clubes ("Mi plan" del panel).** Son opcionales: si faltan, la API arranca igual y el club ve "Todavía no cargamos los datos para pagar". Las que estén cargadas se validan al arrancar.

  | Variable | Valor |
  |---|---|
  | `BILLING_PRICE` | precio mensual en pesos, solo números (ej. `25000`) |
  | `BILLING_ALIAS` | alias de la cuenta del equipo (6 a 20 caracteres) |
  | `BILLING_CBU` | CBU o CVU, 22 números |
  | `BILLING_HOLDER` | titular de la cuenta, como lo ve quien transfiere |
  | `BILLING_MP_LINK` | link de pago fijo de Mercado Pago, con `https://` (`mpago.la/…` o `mercadopago.com.ar/…`) |
  | `BILLING_WHATSAPP` | WhatsApp para mandar el comprobante, con código de país y solo números (ej. `5492923123456`) |

- *Health check path*: `/health`.
- *Settings* → *Custom domain*: `api.pelotaya.com.ar`. En Cloudflare, el CNAME que te indique Render, **con la nube gris** (DNS only).
- Si falta una variable o tiene un valor de prueba, la API no arranca y en los logs dice cuál es. Es a propósito.

Guardá todos los secretos en Bitwarden; no van en ningún archivo del repo.

## 4. Vercel (las tres apps)

Para cada repo: *Add New* → *Project* → importás el repo y dejás todo en automático. Vercel detecta Next.js y toma Node 24 del `engines` del `package.json`.

| Proyecto | Repo | Variables |
|---|---|---|
| frontend | `PY-frontend` | `NEXT_PUBLIC_API_URL=https://api.pelotaya.com.ar` · `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = la site key real · `NEXT_PUBLIC_GOOGLE_CLIENT_ID` = el mismo valor que `GOOGLE_CLIENT_ID` de la API · `WEB_PROXY_SECRET` = el mismo valor que en la API (sin `NEXT_PUBLIC_`: es secreto; cargarlo solo para el entorno Production, no para Preview) · `NEXT_PUBLIC_SUPPORT_WHATSAPP` (ej. `+5491123456789`) |
| panel | `PY-dashboard` | `NEXT_PUBLIC_API_URL=https://api.pelotaya.com.ar` · `NEXT_PUBLIC_SUPPORT_WHATSAPP` |
| admin | `PY-admin` | `NEXT_PUBLIC_API_URL=https://api.pelotaya.com.ar` · `NEXT_PUBLIC_SITE_URL=https://pelotaya.com.ar` · `NEXT_PUBLIC_PANEL_URL=https://panel.pelotaya.com.ar` (arma el link para que el dueño elija su contraseña) |

- Cargá las variables **antes** del primer deploy. Si te olvidaste alguna: la agregás y hacés *Redeploy*.
- El build de producción del frontend falla si falta la site key de Turnstile, si es la de prueba o si falta `WEB_PROXY_SECRET`. Es a propósito.
- Al cambiar algo de la cuenta del jugador, publicar primero la API y después la web.
- *Settings* → *Domains*: a cada proyecto su dominio de la tabla de arriba. En Cloudflare, los registros que pida Vercel, **con la nube gris**.

## 5. UptimeRobot

El plan gratis de Render apaga la API después de 15 minutos sin uso, y la primera visita tarda casi un minuto en despertarla. Para evitarlo, creá en UptimeRobot un monitor HTTP a `https://api.pelotaya.com.ar/health` cada 5 minutos. De paso te avisa por mail si la API se cae.

Creá otro igual a `https://api.pelotaya.com.ar/health/jobs`: avisa si los turnos fijos no se están creando. Los motivos quedan en los logs de la API.

## 6. Primer usuario del admin

La base de producción arranca vacía: **no se corre el seed**. Para crear el primer usuario del equipo, desde tu máquina:

```bash
cd pelota-ya-api
DATABASE_URL="<url del pooler de Supabase>" npm run admin:create -- tu@mail.com "Tu Nombre"
```

Te pide la contraseña sin mostrarla. El 2FA se configura al entrar por primera vez a `admin.pelotaya.com.ar`. Los clubes se crean desde el admin.

## Comprobar que anda

- `https://api.pelotaya.com.ar/health` → `{"status":"ok"}`.
- Entrás al panel, iniciás sesión y te deja adentro. Si te devuelve al login, revisá `COOKIE_DOMAIN`.
- En la web, creás una cuenta en `/login`, recargás y seguís adentro. Si da "No pudimos procesar el pedido", `WEB_PROXY_SECRET` no es igual en Render y en Vercel.
- Mirá las cookies en el navegador: `py_session` tiene que figurar solo para `api.pelotaya.com.ar`, nunca para `.pelotaya.com.ar`.
- En la web de un club, reservás un turno y aparece en el panel.
- En "Tu club" del panel subís un logo y lo ves. Si dice "No pudimos guardar la foto", revisá las `STORAGE_*` y que la *S3 Connection* de Supabase esté activa; si se sube pero no se ve, revisá `STORAGE_PUBLIC_URL` y que el bucket sea público.
- Si el navegador dice *CORS* en la consola, revisá `CORS_ORIGINS`: van las URLs exactas, con `https://` y sin barra final.
