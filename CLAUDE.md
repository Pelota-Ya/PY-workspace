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
| jugador | `players` | Cuenta **opcional** del jugador (Google o email). Solo autocompleta nombre y celular; no está ligada a `customers`. |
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
- **Servidores: normalmente los levanta el usuario, en la terminal de VS Code.** Claude no corre `npm run dev`, `next dev`, `nest start` ni nada que quede escuchando en primer plano (colgaría la sesión) ni con puertos alternativos. Si hace falta y no están arriba, puede levantarlos **en segundo plano** (`run_in_background`), avisando, y los corta por su id al terminar (permitido por el usuario el 2026-12-13). "Pelota Ya: todo" arranca sola al abrir la carpeta en VS Code, así que normalmente ya están arriba: Claude usa esos (toman los cambios solos). Si no responden, le pide al usuario que corra la tarea (Ctrl+Shift+P → "Tasks: Run Task" → "Pelota Ya: todo" / "API" / "web del jugador" / "panel" / "admin", en `.vscode/tasks.json`) o le pasa el comando, y espera que avise. Ahí el usuario ve los logs y los corta con Ctrl+C. Para chequear si ya están arriba: `node scripts/qa/wait.mjs <apps>`. Lo hace cumplir el hook `.claude/hooks/servers-in-terminal.cjs`. Excepción: Playwright con su `webServer`, que levanta y apaga dentro de la misma prueba.
- **Secretos:** nunca escribir contraseñas reales en `.env` comentados, en el chat ni en CLAUDE.md. Los `.env` no se leen (están bloqueados en `.claude/settings.json`); usar `.env.example`.
- **Versión de Node fijada** en `.nvmrc` + `engines` en cada repo (LTS vigente), alineada con CI y hosting.
- **Mobile-first siempre:** el jugador reserva desde el celular y el encargado mira la agenda desde el celular. Probar a 375px de ancho antes que en desktop.

## Selección automática de skills (obligatorio en cada pedido)

Antes de responder o tocar código, **evaluá qué skills aplican al pedido y cargalas vos mismo**, sin esperar a que el usuario las nombre:

1. Leé el pedido y decidí el repo y el tipo de tarea con la tabla de abajo.
2. Invocá con la herramienta Skill las que estén disponibles. Si una skill de un repo todavía no aparece (las de subcarpetas se cargan recién cuando se toca un archivo ahí), **leé su `SKILL.md` directamente** desde la ruta de la tabla y seguilo igual.
3. Empezá la respuesta con una línea: `Skills: x, y` (o `Skills: ninguna` si es una charla/pregunta general). Máximo 3–4 por pedido; elegí las más específicas.
4. Si durante la tarea cambia el alcance (aparece un bug, se toca otro repo), cargá las nuevas que correspondan.

| Si el pedido es… | Skills |
|---|---|
| Feature nueva, idea ambigua o que toca varios archivos | `entrevista-y-plan` |
| Implementar algo en API + dashboard/frontend | `feature-fullstack` + `contrato-api` |
| Cualquier cosa de turnos, reservas, horarios, precios, turnos fijos | `dominio-reservas` (+ `pelota-ya-api/.claude/skills/disponibilidad`) |
| Bug, error, test rojo, "no anda" | `debug-sistematico` |
| API: módulo/endpoint nuevo | `pelota-ya-api/.claude/skills/nest-modulo` + `endpoint-seguro` |
| API: entidades, tablas, índices | `pelota-ya-api/.claude/skills/migracion-typeorm` |
| API: tests | `pelota-ya-api/.claude/skills/tests-jest` |
| Pagos, señas, Mercado Pago | `pelota-ya-api/.claude/skills/mercado-pago` |
| Auth, login, guards, permisos | `pelota-ya-api/.claude/skills/endpoint-seguro` / `pelota-ya-dashboard/.claude/skills/auth-panel` |
| Pantallas/componentes en frontend o dashboard | `ui-shadcn` + `nextjs-buenas-practicas` (+ `cliente-api` si pide datos) |
| Flujo de reserva del jugador | `pelota-ya-frontend/.claude/skills/flujo-reserva` |
| PWA, instalación, offline, push | `pelota-ya-frontend/.claude/skills/pwa` |
| Link del club, preview en WhatsApp, SEO | `pelota-ya-frontend/.claude/skills/link-whatsapp` |
| Agenda/grilla del panel | `pelota-ya-dashboard/.claude/skills/agenda-grilla` |
| Formularios del panel | `pelota-ya-dashboard/.claude/skills/formularios-panel` |
| Turnos fijos en el panel | `pelota-ya-dashboard/.claude/skills/turnos-fijos-ui` |
| Métricas, resumen, gráficos | `pelota-ya-dashboard/.claude/skills/metricas-club` |
| Backoffice interno / admin / gestión de clubes / soporte del equipo | `pelota-ya-admin/.claude/skills/admin-modulo` (+ `nest-modulo` y `endpoint-seguro` para la parte de API) |
| Suspender, impersonar, cancelar a pedido, borrar datos (desde el admin) | `pelota-ya-admin/.claude/skills/accion-sensible` |
| Probar en navegador, E2E, screenshots | `e2e-playwright` (+ subagente `ui-tester`) |
| Diseño nuevo, rediseño, "que se vea mejor" | `pelota-ya-diseno/.claude/skills/direccion-visual` + `mockup-html` |
| "¿Qué te parece?", comparar diseños | `pelota-ya-diseno/.claude/skills/critica-ux` |
| Eligió una propuesta / tokens / colores | `pelota-ya-diseno/.claude/skills/design-system` → `design-to-code` |
| Contraste, accesibilidad | `pelota-ya-diseno/.claude/skills/accesibilidad` |
| Textos, mensajes, botones | `pelota-ya-diseno/.claude/skills/microcopy` |
| Visitar clubes, entrevistas, test con usuarios | `pelota-ya-diseno/.claude/skills/investigacion-ux` |
| Commitear, PR | `git-pr` |
| Cortar la sesión, pasarle el trabajo al socio | `handoff` |

Las rutas sin carpeta están en `.claude/skills/` de la raíz. Después de implementar, usar los subagentes `code-reviewer` / `security-reviewer` / `ux-reviewer` cuando corresponda, sin que haga falta pedirlo.

**Cambios visibles en frontend, dashboard o admin → subagente `ui-tester` antes de commitear, siempre.** Pantallas, componentes, estilos, textos, formularios o navegación. Usa la app de verdad con Playwright en celular chico, celular, tablet y compu: recorre los flujos que cambiaron y busca cualquier error (diseño roto, botones chicos, consola, red, accesibilidad, estados, microcopy). Pasarle qué apps y qué flujos cambiaron. Si encuentra algo, arreglarlo y volver a llamarlo. El hook `ui-test-gate.cjs` frena el commit si no se probó después del último cambio visible. Herramientas: `scripts/qa/` (`npm run qa:setup` crea los datos de prueba en la base local, `npm run qa` recorre todas las pantallas). Todo lo generado va a `.qa/`, que no se commitea.

## Flujo de trabajo recomendado con Claude

1. Feature nueva o ambigua → `/entrevista-y-plan` (me hace preguntas y escribe un plan antes de tocar código).
2. Feature que cruza repos → `/feature-fullstack` (orden: API → contrato → dashboard/frontend → E2E).
3. Bug → `/debug-sistematico` (reproducir, aislar, test que falla, fix de la causa).
4. Cambio visible en un front → subagente `ui-tester` antes del commit. Antes de PR → subagentes `code-reviewer` y `security-reviewer` (en `.claude/agents/`).
5. Sesión larga → `/handoff` para dejar un resumen y seguir en una sesión nueva.

## Ramas y git

- **Antes de escribir código, traer lo último de GitHub** (el socio también sube cambios): `npm run pull` en la raíz actualiza el workspace y los 4 repos, incluidas `develop` y `main`. Corre solo al abrir la sesión (hook SessionStart). Si la sesión ya venía abierta, correrlo de nuevo al empezar cada tarea con código. Si avisa que una rama se separó de GitHub, que hay cambios sin commitear que chocan o que `develop` tiene commits que la rama no tiene, contárselo al usuario antes de seguir. Nunca resolverlo por cuenta propia con `reset`, `stash` o merges.
- `main` = producción, `develop` = integración. PR de `develop` → `main`.
- Branches: `feat/…`, `fix/…`, `chore/…` (slug en inglés).
- **Commits y PRs (título y descripción) SIEMPRE en inglés**, en imperativo ("Add recurring bookings screen"). Regla del equipo desde 2026-11-30; los commits anteriores en español quedan como están. Lo hacen cumplir `.claude/hooks/english-git.cjs` (hook de Claude) y `.githooks/commit-msg` en cada repo (se activa con `npm install`). Nunca usar `--no-verify` para saltearlo.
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
