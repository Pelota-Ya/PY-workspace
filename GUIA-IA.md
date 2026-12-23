# Cómo usar Claude en Pelota Ya

Guía rápida para los dos (o tres) developers del proyecto.

## Estructura

```
Pelota Ya/                      ← abrí Claude Code ACÁ (la raíz)
├── CLAUDE.md                   Contexto general: producto, dominio, reglas, stack
├── GUIA-IA.md                  Esta guía
├── SKILLS-EXTERNAS.md          Skills de terceros recomendadas y cómo instalarlas
├── .mcp.json                   Servidores MCP: context7 (docs al día) y playwright (navegador)
├── .claude/
│   ├── settings.json           Permisos, bloqueo de .env y hook de Prettier
│   ├── hooks/format.js         Formatea con Prettier cada archivo que edita Claude
│   ├── agents/                 Subagentes: code-reviewer, security-reviewer, ux-reviewer (revisan código) y ui-tester (usa la app en el navegador)
│   └── skills/                 Skills compartidas por todos los repos (11)
├── pelota-ya-api/              Backend NestJS · CLAUDE.md + 6 skills
├── pelota-ya-frontend/         Web del jugador (Next.js PWA) · CLAUDE.md + 3 skills
├── pelota-ya-dashboard/        Panel del club (Next.js) · CLAUDE.md + 5 skills
├── pelota-ya-admin/            Backoffice interno del equipo (Next.js, ya creado) · CLAUDE.md + FUNCIONALIDADES.md + 2 skills
└── pelota-ya-diseno/           Diseño: 12 propuestas + 8 skills de diseño
```

**Importante:** abrí VS Code o Claude Code en la carpeta `Pelota Ya` (la raíz), no en un repo suelto. Así Claude ve las skills compartidas y las de cada repo. Las skills de una subcarpeta se cargan la primera vez que Claude toca un archivo de esa carpeta. Para tenerlas desde el arranque, usá `/add-dir pelota-ya-api` (o el repo que corresponda).

Cada repo de código tiene su propio `.claude/settings.json`, así los permisos y el formateo funcionan aunque lo abras solo. Pero las skills compartidas solo se ven desde la raíz.

## Skills

Se invocan con `/nombre`. Claude también las usa solo cuando detecta que aplican, salvo las marcadas como "solo manual".

### Compartidas (raíz)

| Skill | Para qué |
|---|---|
| `/entrevista-y-plan` | Antes de una feature nueva: Claude te pregunta hasta entenderla y escribe un plan en `docs/planes/`. |
| `/feature-fullstack` | Implementar algo que toca API + dashboard + frontend en el orden correcto. |
| `/contrato-api` | Cambiar o agregar un endpoint sin romper los clientes. |
| `/debug-sistematico` | Bugs: reproducir, encontrar la causa, escribir un test que falla y arreglar. |
| `dominio-reservas` | Reglas de turnos, solapamientos, zona horaria y turnos fijos. Se carga sola cuando hace falta. |
| `/e2e-playwright` | Tests end-to-end en el navegador, primero en mobile. |
| `nextjs-buenas-practicas` · `cliente-api` · `ui-shadcn` | Reglas de front para el frontend y el dashboard. |
| `/git-pr` (solo manual) | Commits y PR con las convenciones del equipo. **Commits y PRs siempre en inglés**: un hook de Claude y otro de git rechazan los mensajes en español. |
| `/handoff` (solo manual) | Dejar un resumen para seguir mañana o pasarle el trabajo a tu socio. |

### pelota-ya-api

`/nest-modulo` · `/migracion-typeorm` · `disponibilidad` · `endpoint-seguro` · `/tests-jest` · `/mercado-pago` (solo manual, fase 2)

### pelota-ya-frontend

`flujo-reserva` · `/pwa` · `/link-whatsapp`

### pelota-ya-dashboard

`agenda-grilla` · `formularios-panel` · `auth-panel` · `turnos-fijos-ui` · `metricas-club`

### pelota-ya-admin

`admin-modulo` · `accion-sensible`

### pelota-ya-diseno

`/direccion-visual` · `/mockup-html` · `/design-system` · `/design-to-code` · `/critica-ux` · `/accesibilidad` · `/microcopy` · `/investigacion-ux`

## Subagentes revisores

Pedile a Claude: *"revisá los cambios con el code-reviewer"*, *"pasale el security-reviewer al endpoint de reservas"* o *"usá el ux-reviewer en la pantalla de horarios"*. Solo reportan; no editan archivos.

**ui-tester:** abre las apps en un navegador real (celular chico, celular, tablet y compu), recorre los flujos que cambiaron y reporta cualquier error visible, con capturas en `.qa/shots/`. Claude lo llama solo antes de commitear un cambio visible en frontend, dashboard o admin, y un hook no deja commitear sin esa prueba. También podés pedirlo: *"probá con el ui-tester la pantalla de turnos fijos"*. Para un recorrido rápido de todas las pantallas sin el agente: `npm run qa` (con `npm run dev` corriendo).

## Flujo de trabajo sugerido

1. **Idea nueva** → `/entrevista-y-plan quiero que el club pueda bloquear todas las canchas por lluvia`
2. **Implementar** → `/feature-fullstack docs/planes/2026-12-01-bloqueo-lluvia.md`
3. **Algo falla** → `/debug-sistematico al reservar a las 00:00 aparece el día equivocado`
4. **Antes del PR** → "revisá con code-reviewer y security-reviewer" → `/git-pr`
5. **Fin del día** → `/handoff`

## Seguridad

- Claude **no puede leer** `.env`, `.env.local` ni `.env.production`, ni archivos con "credenciales" en el nombre. Las variables nuevas se documentan en `.env.example`.
- Tiene bloqueado `git push --force`, `git reset --hard` y correr migraciones de producción a mano.
- Nunca pegues contraseñas reales en el chat. En Juanita Deco quedaron en el historial de una sesión.

## Diseño: próximos pasos

1. Abrí `pelota-ya-diseno/index.html` en el navegador (y en el celular) y recorré las 12 propuestas.
2. Elegí 2 o 3 y mostráselas a clubes con `/investigacion-ux`.
3. Con la elegida: `/design-system 07-timeline` (por ejemplo) y después `/design-to-code tokens`.

## Skills externas

Ver `SKILLS-EXTERNAS.md`. Las de este proyecto ya cubren lo esencial; instalá las originales (Anthropic, Vercel, Superpowers) solo si querés la versión completa, y leé siempre el `SKILL.md` antes de instalar una.

## Pendientes y Trello

- Todo lo que falta está en `pendientes/`, un archivo por repo (índice en `PENDIENTES.md`), y con prioridad (🔴 antes de salir con clubes · 🟡 MVP · 🟢 después del piloto · 🧭 requiere una decisión del equipo).
- **Trello va siempre en español:** títulos, descripciones y comentarios. Aunque el commit y el PR estén en inglés, la tarjeta no copia ese título: se escribe en español.
- `scripts/trello-sync.mjs` crea una tarjeta en Trello por cada pendiente, con la etiqueta del repo. No duplica: si la tarjeta ya existe, la saltea.

**Configurar Trello (una vez por máquina):**
1. Entrá a https://trello.com/power-ups/admin, creá un Power-Up (cualquier nombre, por ejemplo "Pelota Ya sync") y copiá su **API key**.
2. En esa misma página, generá un **token** con el link "Token" que aparece junto a la key.
3. Creá el archivo `.trello.env` en la raíz del workspace (`Pelota Ya/`) con estas dos líneas:
   ```
   TRELLO_KEY=tu_key
   TRELLO_TOKEN=tu_token
   ```
   Claude tiene bloqueado leer este archivo y nunca se sube a git. No pegues la key ni el token en el chat.

**Uso:**
```bash
node scripts/trello-sync.mjs info                               # listas, etiquetas y qué etiqueta le toca a cada repo
node scripts/trello-sync.mjs sync --list "Pendientes"           # muestra qué crearía, sin tocar nada
node scripts/trello-sync.mjs sync --list "Pendientes" --apply   # crea las tarjetas
```
Si un repo no encuentra su etiqueta, ajustá `SECTION_LABEL_HINTS` al principio del script con el nombre que usaste en Trello.
