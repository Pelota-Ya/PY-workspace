# Empezar acá: Pelota Ya

Guía para arrancar con el proyecto en tu máquina. Seguila en orden: en unos 20 minutos tenés todo andando.

## 1. Qué es esto

Pelota Ya es un **turnero para clubes deportivos**: fútbol 5/7, pádel, tenis o cualquier deporte que se reserve por turnos. Hoy los clubes del pueblo toman turnos por WhatsApp. Con Pelota Ya, cada club tiene:

- **Un link propio** (`pelotaya.com.ar/<club>`). Lo pone en la respuesta automática de WhatsApp Business y el jugador reserva con nombre y teléfono, sin crear cuenta.
- **Un panel** para manejar la agenda: turnos del día, carga manual, bloqueos y turnos fijos.

**El cliente que paga es el club**, no el jugador.

**Plan:**
1. Visitar clubes.
2. Piloto gratis con 2 o 3 clubes durante unos 3 meses, a cambio de feedback.
3. Después, una suscripción mensual baja por club.

Todo el detalle de producto, dominio y reglas está en `CLAUDE.md`. Leelo una vez entero.

## 2. Cómo está organizado

Todo vive en la organización **Pelota-Ya** de GitHub. Son 5 repos:

```
Pelota Ya/                 ← github.com/Pelota-Ya/PY-workspace (este repo)
├── EMPEZAR-ACA.md         Esta guía
├── CLAUDE.md              Contexto del proyecto (lo lee Claude solo en cada sesión)
├── GUIA-IA.md             Cómo usar las skills, los subagentes y el flujo de trabajo con Claude
├── PENDIENTES.md          Índice de lo que falta: un archivo por repo en pendientes/ (también está en Trello)
├── SKILLS-EXTERNAS.md
├── .mcp.json              MCP: context7 (docs al día) y playwright (navegador)
├── .claude/               Skills compartidas, subagentes revisores, hooks y permisos
├── scripts/               setup.mjs (clona los repos) · dev.mjs (levanta todo) · trello-sync.mjs
├── pelota-ya-diseno/      12 propuestas de diseño + el design system "Pasto" (el elegido)
│
│   Repos de código, cada uno con su propio git (el workspace los ignora):
├── pelota-ya-api/         Backend NestJS + Postgres    → Pelota-Ya/PY-backend
├── pelota-ya-frontend/    Web del jugador (Next.js)    → Pelota-Ya/PY-frontend
├── pelota-ya-dashboard/   Panel del club (Next.js)     → Pelota-Ya/PY-dashboard
└── pelota-ya-admin/       Backoffice nuestro (Next.js) → Pelota-Ya/PY-admin
```

- **Los cambios en las skills, `CLAUDE.md`, `PENDIENTES.md`, los scripts o el diseño** se commitean en `PY-workspace`. Los cambios de código van en el repo de cada app.
- **Ningún repo trae** `node_modules`, builds, `.env` ni credenciales. `npm run dev` crea lo que falte.

## 3. Instalar lo necesario (una vez)

| Herramienta | Para qué | Cómo |
|---|---|---|
| **Node 24** | Todos los repos (`.nvmrc` = 24) | Con nvm: `nvm install 24` y `nvm use 24` |
| **Docker Desktop** | Postgres local de la API | https://www.docker.com/products/docker-desktop |
| **Git** y **GitHub CLI** | Repos | `gh auth login`. Aceptá la invitación a la organización **Pelota-Ya**. |
| **VS Code** + **Claude Code** | Desarrollo | Extensión "Claude Code" en VS Code, o la CLI |
| **context7** | Docs al día de las librerías, para Claude | `npm install -g @upstash/context7-mcp` |

## 4. Levantar todo en local

### 4.1 Clonar todo (una vez)

```bash
git clone https://github.com/Pelota-Ya/PY-workspace.git "Pelota Ya"
cd "Pelota Ya"
npm run setup
```

`npm run setup` clona los 4 repos de código adentro, en la rama `develop`, y activa el hook de commits en inglés. Si alguno ya existe, no lo toca.

Para traer lo último de GitHub: `npm run pull` (la raíz y los 4 repos). No hace falta acordarse, porque `npm run dev` y Claude lo corren solos al arrancar. Solo hace avances rápidos, así que nunca pisa tus cambios: si algo no se puede actualizar solo, te avisa.

Para volver a `develop` en la raíz y los 4 repos (por ejemplo, después de mergear tus PRs): `npm run develop`. Después trae lo último, como `npm run pull`. Un repo con cambios sin commitear queda en su rama y te avisa.

### 4.2 Todo con un comando (recomendado)

Desde la raíz `Pelota Ya/`:

```bash
npm run dev
```

El comando hace todo esto solo:
- Abre Docker Desktop si no está andando.
- Levanta Postgres.
- Crea los `.env` y `.env.local` que falten, con secretos aleatorios. La contraseña del usuario de prueba queda en `SEED_OWNER_PASSWORD` de `pelota-ya-api/.env`.
- Corre `npm install` en los repos que no lo tengan.
- Aplica las migraciones y carga el club de prueba si la base está vacía.
- Arranca las 4 apps.

**Ctrl+C** las cierra todas; Postgres queda corriendo en Docker.

Para levantar solo algunas apps: `npm run dev -- api dashboard`.

Para verlas desde el celular por Wi-Fi: [docs/probar-en-celular.md](docs/probar-en-celular.md).

Los pasos 4.3 a 4.6 son lo mismo a mano, por si querés entender qué hace o algo falla.

### 4.3 API a mano (puerto 3001)

```bash
cd pelota-ya-api
npm install
cp .env.example .env
```

Completá en `.env`:
- `JWT_SECRET`: generalo con
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
  ```
- `SEED_OWNER_PASSWORD`: la contraseña que quieras para el usuario de prueba.

Después:

```bash
npm run db:up            # Postgres 16 en docker, puerto 5434
npm run migration:run    # crea las tablas
npm run seed             # club de prueba "Club Los Aromos"
npm run start:dev
```

Probá que ande con `http://localhost:3001/health`.

### 4.4 Frontend del jugador (puerto 3000)

```bash
cd pelota-ya-frontend
npm install
cp .env.example .env.local
npm run dev
```

Abrí **http://localhost:3000/los-aromos** y hacé una reserva de prueba.

### 4.5 Panel del club (puerto 3002)

```bash
cd pelota-ya-dashboard
npm install
cp .env.example .env.local
npm run dev
```

Abrí **http://localhost:3002** y entrá con `lucia@losaromos.com` y la contraseña que pusiste en `SEED_OWNER_PASSWORD`. Tendrías que ver la reserva que hiciste en el paso 4.4.

### 4.6 Admin, el backoffice nuestro (puerto 3003)

```bash
cd pelota-ya-admin
npm install
cp .env.example .env.local
```

Para entrar necesitás un usuario del equipo. Crealo una vez desde `pelota-ya-api` (te pide la contraseña en la terminal):

```bash
npm run admin:create -- tu@email.com "Tu nombre"
```

Después, en `pelota-ya-admin`:

```bash
npm run dev
```

### 4.7 Tests

| Repo | Comando |
|---|---|
| API | `npm test` (unitarios) y `npm run test:int` (integración contra el Postgres de docker) |
| Frontend, dashboard y admin | `npm test` |

## 5. Claude: que tenga el mismo contexto que el mío

**Abrí VS Code o Claude Code en la carpeta raíz `Pelota Ya/`**, no en un repo suelto. Así Claude carga:

- `CLAUDE.md`, con el producto, el dominio, las reglas y la tabla de qué skill usar en cada caso;
- las skills compartidas (`.claude/skills/`) y las de cada repo;
- los subagentes revisores: `code-reviewer`, `security-reviewer` y `ux-reviewer`;
- los hooks: Prettier al editar, y un recordatorio para que elija las skills solo;
- los permisos: Claude **no puede leer** `.env` ni credenciales, y tiene bloqueado `git push --force` y `git reset --hard`.

La primera vez, aceptá los MCP de `.mcp.json` (context7 y playwright) cuando Claude Code te los ofrezca.

**Primer mensaje sugerido para tu Claude:**

> Soy el socio de Fermín en Pelota Ya. Leé CLAUDE.md, GUIA-IA.md, PENDIENTES.md y EMPEZAR-ACA.md, y resumime en pocas líneas el estado del proyecto, cómo está armado cada repo y qué pendientes 🔴 hay. Después ayudame a levantar todo en local siguiendo EMPEZAR-ACA.md.

Cómo trabajar con las skills y en qué orden: `GUIA-IA.md`.

## 6. Cómo trabajamos

- **Ramas:** `main` = producción y `develop` = integración. Cada tarea va en su rama desde `develop` (`feat/…`, `fix/…`, `chore/…`) y entra con un PR a `develop`. Nunca push directo a `main`.
- **Commits y PRs: siempre en inglés**, en imperativo ("Add recurring bookings screen"). Si escribís un commit en español, git lo rechaza: el hook `.githooks/commit-msg` se activa solo al correr `npm install`. `/git-pr` arma los commits y el PR con estas convenciones.
- **Tareas:** en `PENDIENTES.md` y en Trello (tablero **codigo**, lista **Tareas**, una etiqueta por repo). Al tomar una tarea, movela a "En proceso".
- **Contrato de API:** si cambia un endpoint o un DTO, se revisan la API, el frontend y el dashboard juntos (skill `/contrato-api`).
- **Secretos:** nunca en el chat, en `CLAUDE.md` ni en commits. Las variables nuevas se documentan en `.env.example`.
- **Mobile-first:** probá todo a 375 px de ancho antes que en desktop.

### Trello desde la terminal (opcional)

`scripts/trello-sync.mjs` crea tarjetas a partir de `PENDIENTES.md`. Para usarlo:

1. Creá **tu propia** API key y token en https://trello.com/power-ups/admin.
2. Guardalos en un archivo `.trello.env` en la raíz.

Los pasos completos están en `GUIA-IA.md`, sección "Pendientes y Trello".

## 7. Problemas comunes

| Síntoma | Causa y solución |
|---|---|
| `npm install` se queja de la versión de Node | `nvm use 24` |
| La API no conecta a la base | ¿Docker Desktop está abierto? Corré `npm run db:up`. El puerto es **5434**, no 5432. |
| El panel no mantiene la sesión | Entrá por `localhost` (no `127.0.0.1`) y revisá que `CORS_ORIGINS` en el `.env` de la API incluya el puerto 3002. |
| Next falla con un error de `magic-string` / ES Module | Usamos webpack, no Turbopack. No agregues `--turbopack` a los scripts. |
| Claude no ve las skills de un repo | Abrí la sesión desde la raíz, o corré `/add-dir pelota-ya-api`. |
