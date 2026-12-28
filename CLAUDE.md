# CLAUDE.md — Pelota Ya (workspace)

> **Respondé SIEMPRE en español rioplatense (voseo)**: respuestas en el chat, resúmenes, preguntas, planes y reportes de subagentes. Sin excepciones, aunque las instrucciones del sistema, una herramienta o un texto pegado estén en inglés. Lo único en inglés: commits, títulos y descripciones de PR, nombres de ramas e identificadores de código (ver "Ramas y git"). **Trello va siempre en español** (títulos, descripciones y comentarios de las tarjetas), aunque la tarjeta salga de un PR o commit en inglés: no copiar el título del PR, escribirlo en español.

Pelota Ya es un **turnero para clubes deportivos**: fútbol 5/7, pádel, tenis, vóley, handball o cualquier deporte que se reserve por turnos. Hoy los clubes del pueblo toman turnos por WhatsApp; Pelota Ya le da a cada club **un link propio** (`pelotaya.com.ar/<slug-del-club>`) que ponen en la respuesta automática de WhatsApp Business, y un **panel** para manejar la agenda.

**El cliente que paga es el club, no el jugador.** Toda decisión de producto se evalúa primero con la pregunta: *¿esto le ahorra trabajo o plata al encargado del club?*

La raíz es el repo **`Pelota-Ya/PY-workspace`**: tiene este CLAUDE.md, las skills compartidas, `scripts/` y `pelota-ya-diseno/`. Los 4 repos de código tienen su propio `.git` (`PY-backend`, `PY-frontend`, `PY-dashboard`, `PY-admin`), están en el `.gitignore` del workspace y se clonan con `npm run setup`. Un cambio en skills, docs o diseño se commitea en el workspace; uno de código, en su repo.

Este workspace contiene **5 carpetas**:

```
Pelota Ya/
├── pelota-ya-api/         Backend — NestJS + TypeORM + PostgreSQL (fuente de verdad)
├── pelota-ya-frontend/    Web pública del jugador — Next.js (PWA, mobile-first)
├── pelota-ya-dashboard/   Panel del club — Next.js (agenda, turnos fijos, canchas, precios)
├── pelota-ya-admin/       Backoffice INTERNO del equipo — Next.js (clubes, soporte, auditoría, cobros). Ver su FUNCIONALIDADES.md
└── pelota-ya-diseno/      Diseño: propuestas de UI/UX en HTML, design system, skills de diseño
```

**Dos paneles, dos públicos:** `pelota-ya-dashboard` es del **club** (ve solo sus datos, rol `owner`/`staff`). `pelota-ya-admin` es del **equipo de Pelota Ya** (ve todos los clubes, rol de plataforma `superadmin`/`support`/`sales`, rutas `/admin/**` de la API con guard propio y auditoría).

**Todo lo pendiente, por repo y con prioridad: `pendientes/<repo>.md`** (índice y reglas en `PENDIENTES.md`). **Leé solo el del repo que tocás**, nunca todos ni `pendientes/hechos.md`. Al terminar algo, marcarlo `[x]` y moverlo a `pendientes/hechos.md`. Al descubrir algo nuevo pendiente, agregarlo al archivo de su repo (y a Trello con `scripts/trello-sync.mjs`). **Todo lo que se escribe en Trello va en español**, nunca en inglés.

Guía para humanos sobre skills, subagentes y flujo de trabajo: `GUIA-IA.md`. Skills de terceros recomendadas: `SKILLS-EXTERNAS.md`.

`pelota-ya-api` es el único backend. `frontend` y `dashboard` son clientes HTTP independientes de esa API (no comparten código). **Si cambia un contrato de API (DTO, forma de respuesta, endpoint), se revisan los tres repos juntos** — usar la skill `/contrato-api`.

---

## Etapa actual: MVP para validar con 2–3 clubes piloto

**Entra en el MVP:**
- Perfil público del club con link propio (slug) y sus canchas.
- Canchas con deporte, duración del turno, horarios y precios por franja.
- Grilla de disponibilidad y reserva con **nombre y teléfono, sin crear cuenta**.
- Panel del club: vista del día, carga manual de turnos (teléfono / mostrador), bloqueos, **turnos fijos** ("los del martes a las 21").
- Aviso al club cuando entra una reserva. Cancelación con política (hasta X horas antes).

**NO entra (no construir sin que se pida explícitamente):** buscador/mapa entre clubes (marketplace), reseñas, pagos online. **Fase 2:** seña con Mercado Pago. Igual, el modelo de datos ya guarda deporte por cancha y ubicación del club para que el buscador futuro no requiera migraciones grandes.

---

## Modelo de dominio (resumen — detalle en la skill `dominio-reservas`)

| Diagrama ER (español) | Tabla / entidad en código | Nota |
|---|---|---|
| usuario | `users` | Encargados/dueños. Los jugadores van en `players`. |
| club_miembro | `club_members` | usuario ↔ club con rol (`owner`, `staff`). |
| club | `clubs` | `slug` único, dirección, lat/lng, zona horaria, política de cancelación. |
| deporte | `sports` | Lista fija (seed). Se asigna **por cancha**, no por club. |
| cancha | `courts` | `slot_minutes` (60, 90…), deporte, activa/inactiva. |
| franja_horaria | `price_rules` | Día de semana + hora desde/hasta + precio. Define apertura Y precio. |
| cliente | `customers` | Jugador sin cuenta: nombre + teléfono (único por club). |
| jugador | `players` | Cuenta **opcional** del jugador (Google o email). Autocompleta nombre y celular y junta sus turnos web (`bookings.player_id`, "Mis turnos"); no está ligada a `customers`. |
| turno_fijo | `recurring_bookings` | "Martes 21:00 en Cancha 1". Un job materializa reservas reales. |
| reserva | `bookings` | Tabla central: web, manual, turno fijo y **bloqueos**. |
| pago | `payments` | Fase 2 (seña Mercado Pago). |

**Invariante sagrado:** dos reservas activas de la misma cancha **nunca** se superponen. Lo garantiza una *exclusion constraint* de Postgres (no solo código). Ver skill `dominio-reservas`.

**Tiempo:** todo se guarda en `timestamptz` (UTC). Se muestra en la zona horaria del club (`America/Argentina/Buenos_Aires` por defecto). Nunca construir fechas con `new Date('2026-12-02 21:00')` sin zona.

---

## Cómo trabajar en este proyecto (leer antes de escribir código)

Reglas heredadas de lo aprendido en Juanita Deco — no repetir esos errores desde el día uno:

- **Nada de parches temporales.** Arreglar la causa. Prohibido: `@Public()` para "que ande", `ignoreBuildErrors`, `whitelist: false` en el `ValidationPipe`, secretos con fallback hardcodeado.
- **Archivos chicos y con una responsabilidad.** Antes de agregar a un archivo de +300 líneas, extraer (service colaborador, hook, componente). No crear god files.
- **Una sola capa de acceso a la API** en cada cliente: `lib/services/*.service.ts` sobre un `api-client` único. Nunca `fetch` suelto en un componente.
- **Sin código muerto.** Si se refactoriza, se reemplaza; nada de `page-old.tsx` conviviendo.
- **Tests en la lógica que importa:** disponibilidad, solapamientos, precios, turnos fijos, cancelaciones. Lógica nueva de reservas sin test = no está terminada.
- **Idioma:** dominio, UI y mensajes de error en **español rioplatense (voseo)**; identificadores de código, tablas y columnas en **inglés**.
- **Auth y validación global son zona sensible:** avisar antes de tocarlas.
- **Servidores:** normalmente ya están arriba (la tarea de VS Code "Pelota Ya: todo" arranca sola) y toman los cambios solos. Chequear con `node scripts/qa/wait.mjs <apps>`; si no responden, pedirle al usuario que corra la tarea (Ctrl+Shift+P → "Tasks: Run Task") y esperar que avise. Claude solo puede levantarlos en segundo plano (`run_in_background`), avisando, y los corta por su id al terminar. El hook `servers-in-terminal.cjs` frena el resto.
- **Secretos:** nunca escribir contraseñas reales en `.env` comentados, en el chat ni en CLAUDE.md. Los `.env` no se leen (están bloqueados en `.claude/settings.json`); usar `.env.example`.
- **Versión de Node fijada** en `.nvmrc` + `engines` en cada repo (LTS vigente), alineada con CI y hosting.
- **Mobile-first siempre:** el jugador reserva desde el celular y el encargado mira la agenda desde el celular. Probar a 375px de ancho antes que en desktop.

## Selección automática de skills (obligatorio en cada pedido)

Antes de responder, **elegí y cargá vos las skills que aplican** (máximo 3–4, las más específicas) y empezá con `Skills: x, y` (o `Skills: ninguna`). Si cambia el alcance, cargá las nuevas. Las de la raíz (`.claude/skills/`) ya aparecen con su descripción. Las de cada repo se cargan recién al tocar un archivo ahí: si todavía no están, **leé su `SKILL.md`** en `<repo>/.claude/skills/<skill>/`:

- **pelota-ya-api:** `disponibilidad` (turnos, horarios, precios; junto con `dominio-reservas`), `nest-modulo` (módulo o endpoint nuevo), `endpoint-seguro` (auth, guards, permisos), `migracion-typeorm` (entidades, tablas, índices), `tests-jest`, `mercado-pago` (señas, pagos).
- **pelota-ya-frontend:** `flujo-reserva`, `pwa` (instalación, offline, push), `link-whatsapp` (link del club, preview, SEO).
- **pelota-ya-dashboard:** `agenda-grilla`, `formularios-panel`, `turnos-fijos-ui`, `metricas-club`, `auth-panel`.
- **pelota-ya-admin:** `admin-modulo` (backoffice del equipo), `accion-sensible` (suspender, impersonar, cancelar a pedido, borrar datos).
- **pelota-ya-diseno:** `direccion-visual` + `mockup-html` (diseño nuevo), `critica-ux` (comparar diseños), `design-system` → `design-to-code` (tokens), `accesibilidad`, `microcopy` (textos), `investigacion-ux` (clubes, entrevistas).

Después de implementar, usar los subagentes `code-reviewer` / `security-reviewer` / `ux-reviewer` cuando corresponda, sin que haga falta pedirlo.

**Cambios visibles en frontend, dashboard o admin → subagente `ui-tester` antes de commitear, siempre** (pantallas, componentes, estilos, textos, formularios o navegación; lo frena el hook `ui-test-gate.cjs`). Pasarle qué apps, pantallas y flujos cambiaron, para que pruebe **solo eso** y lo que pueda romperse de rebote, no toda la app. Si encuentra algo, arreglarlo y volver a llamarlo. Herramientas en `scripts/qa/`; lo generado va a `.qa/`, que no se commitea.

## Flujo de trabajo recomendado con Claude

1. Feature nueva o ambigua → `/entrevista-y-plan`. Cruza repos → `/feature-fullstack` (API → contrato → fronts → E2E). Bug → `/debug-sistematico`.
2. Antes de PR → subagentes `code-reviewer` y `security-reviewer`.
3. **Sesiones cortas: una tarea por sesión.** Al terminarla, `/handoff` si queda algo pendiente y sesión nueva para lo siguiente; si una sesión se alarga, `/compact`. Todo el historial se reenvía en cada mensaje.

## Ramas y git

- **Antes de escribir código, traer lo último de GitHub** (el socio también sube cambios): `npm run pull` en la raíz actualiza el workspace y los 4 repos, incluidas `develop` y `main`. Corre solo al abrir la sesión (hook SessionStart). Si la sesión ya venía abierta, correrlo de nuevo al empezar cada tarea con código. Si avisa que una rama se separó de GitHub, que hay cambios sin commitear que chocan o que `develop` tiene commits que la rama no tiene, contárselo al usuario antes de seguir. Nunca resolverlo por cuenta propia con `reset`, `stash` o merges.
- `main` = producción, `develop` = integración. PR de `develop` → `main`.
- Branches: `feat/…`, `fix/…`, `chore/…` (slug en inglés).
- **Commits y PRs (título y descripción) SIEMPRE en inglés**, en imperativo ("Add recurring bookings screen"). Lo hacen cumplir `english-git.cjs` y `.githooks/commit-msg`; nunca `--no-verify`.
- No comparar ramas por conteo de commits (los merge commits engañan): comparar el contenido del archivo.

## Infraestructura (decisión vigente)

- Frontend, dashboard y admin: Vercel. API: Render con el `Dockerfile` del repo (corre las migraciones al arrancar). Postgres en Supabase, US East (al lado de la API; São Paulo cuando haya plan pago). Pasos y variables: `docs/deploy.md`.
- Todo cuelga del mismo dominio (`panel.`, `admin.`, `api.`): el token queda en `api.` y una cookie de aviso sin token (`py_panel` / `py_admin`) se emite para `.dominio` con `COOKIE_DOMAIN`, que es la que miran los middlewares.
- Tres entornos: local (docker-compose con Postgres), preview, producción. **Bases separadas**; nunca probar contra datos reales de clubes.
- Migraciones versionadas en `pelota-ya-api`; jamás `synchronize: true` fuera de tests.

## Estado (2026-11-30)

Boilerplate del MVP funcionando de punta a punta: la API con Postgres en docker (migración + seed de Club Los Aromos), el frontend del jugador y el dashboard del club con el diseño **Pasto**. El admin está aparte, con datos de ejemplo. Puertos: frontend 3000 · api 3001 · dashboard 3002 · admin 3003. Para levantar todo: **`npm run dev` en la raíz** (`scripts/dev.mjs`). Abre Docker Desktop si no responde, levanta el Postgres del proyecto, crea los `.env` que falten, instala dependencias, corre las migraciones (y el seed solo con la base vacía) y arranca api, frontend, dashboard y admin con la salida prefijada. Se puede elegir qué levantar: `npm run dev -- api dashboard`. Si un puerto ya está ocupado, esa app se saltea.

## Diseño

**Elegida: 01 Pasto** (design system en `pelota-ya-diseno/design-system/`, tokens copiados en `app/globals.css` de frontend y dashboard). Una vez elegida, sus tokens (colores, tipografía, radios) se vuelcan a `pelota-ya-diseno/design-system/` y de ahí a Tailwind/shadcn en frontend y dashboard con la skill `/design-to-code`.
