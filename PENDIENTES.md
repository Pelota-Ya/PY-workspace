# Pendientes — Cancha Ya

Lista viva de lo que falta, por repo. Al terminar algo, marcalo `[x]` y anotá la fecha. Cada ítem tiene una etiqueta para su tarjeta de Trello (`scripts/trello-sync.mjs` en la raíz).

**Prioridad:**
- 🔴 Antes de salir con clubes reales.
- 🟡 MVP: los pilotos lo van a pedir.
- 🟢 Después del piloto.

**🧭 Decisión tuya:** necesita que lo decidan vos y tu socio antes de programarlo.

Última actualización: 2026-11-30.

---

## Workspace / infraestructura

- [x] 🔴 **Subir los repos a GitHub.** Hecho el 2026-11-30: repos privados en la organización `Cancha-Ya`: `CY-backend` (api), `CY-frontend`, `CY-dashboard` y `CY-admin`, con `main` y `develop`.
- [x] 🟡 **Versionar la raíz del workspace y `cancha-ya-diseno`.** Hecho el 2026-11-30: repo `Cancha-Ya/CY-workspace`, con `npm run setup` para clonar los repos de código y `npm run dev` para levantar todo.
- [ ] 🟡 🧭 **Proteger `main` y `develop` en GitHub** (PR obligatorio, sin push directo, y el check **CI** en verde para mergear) y darle acceso a tu socio. **Bloqueado:** la organización está en el plan Free y GitHub no permite proteger ramas de repos privados. Hace falta pasar a **GitHub Team** (USD 4 por usuario por mes).
- [x] 🔴 **CI con GitHub Actions** en cada repo: lint, typecheck, tests y build con Node 24. En la API, también los tests de integración con un servicio de Postgres. Hecho el 2026-12-01 (PR #1 de cada repo, en `develop` y `main`). La API además prueba que las migraciones se puedan revertir. El lint de la API entra cuando tenga ESLint (ítem de la API).
- [ ] 🔴 **Deploy:**
  - Frontend, dashboard y admin en Vercel.
  - La API en Railway, Render o App Runner, **en el mismo dominio** (`api.canchaya.com.ar`, no `*.up.railway.app`), porque si no la cookie de sesión no viaja.
  - Postgres gestionado en São Paulo.
  - Bases separadas para preview y producción.
  - **Turnstile real:** crear el sitio en Cloudflare (cuenta gratis). En la API, `TURNSTILE_SECRET_KEY` con la clave real y `TURNSTILE_ALLOWED_HOSTNAMES=canchaya.com.ar`. En el frontend, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. La API no arranca en producción con la clave de prueba.
- [ ] 🔴 **Dominio `canchaya.com.ar`** y subdominios (`panel.`, `api.`, `admin.`).
- [ ] 🔴 🧭 **Registrar la marca en el INPI** antes de mostrar la app en público (mixta, clases 42 y 9).
- [ ] 🟡 **Que tu socio instale lo necesario en su máquina:** Node 24 (`nvm use 24`), `npm install -g @upstash/context7-mcp` y Docker Desktop.
- [ ] 🟢 **E2E en cada repo:** los recorridos completos del jugador y del encargado hoy son scripts sueltos de prueba. Pasarlos a `e2e/` con Playwright (skill `/e2e-playwright`). Incluir el recorrido del freno al acaparamiento (tope, pendiente, aprobar, bloquear, ráfaga). Hoy se prueba con un script suelto que crea un usuario dueño temporal en la base local.
- [ ] 🟢 **`npm run build` en un repo con `npm run dev` corriendo rompe el servidor de desarrollo:** comparten la carpeta `.next`. Para builds locales, usar otra carpeta (`distDir` por variable de entorno) o parar el dev antes. Si pasa, se arregla parando el dev, borrando `.next` y levantándolo de nuevo.

## cancha-ya-api

### Seguridad (señalado en la revisión del 2026-11-30)

- [ ] 🔴 **Freno al acaparamiento de turnos.** Hoy alguien con números de teléfono al azar puede llenar las canchas de un club con reservas falsas. Decidido el 2026-12-01, plan en `docs/planes/2026-12-01-freno-acaparamiento.md`:
  - Niveles de confianza por número: nuevo 2, conocido 7, de confianza sin tope. Configurables por club.
  - Strikes por "no vino"; 2 en 90 días bloquean el número para la web.
  - Modo opcional "aprobar números nuevos".
  - Turnstile invisible.
  - Alerta de ráfaga en el panel, con cancelación del lote.
  Incluye también "Estados después del turno" (API) y "Marcar no vino" (dashboard).
  **2026-12-01: hecho en los tres repos.** CY-backend#2 ya está mergeado en `develop`. **Faltan mergear juntos** CY-backend#3 (seguimiento: quién canceló, mensaje del límite y reglas de la carga manual), CY-frontend#2 y CY-dashboard#2. Hasta entonces, en `develop` la reserva web falla: la API exige el captcha que manda el frontend nuevo.
- [ ] 🔴 **TRUST_PROXY_HOPS** en el hosting (Railway y Render suelen ser 1). Sin esto, el límite de intentos bloquea a todos a la vez.
- [ ] 🟡 **Cerrar la sesión de verdad al hacer logout:** agregar `session_version` en `users`, incluirla en el JWT e incrementarla en el logout. Sumar un bloqueo por cuenta después de varios intentos fallidos de login.
- [x] 🟡 **Guardar en cada reserva el nombre que escribió el jugador (snapshot).** Hecho el 2026-12-01 con el freno al acaparamiento: `bookings.submitted_name`, el jugador ve ese nombre y el panel marca `nameMismatch`.
- [ ] 🟡 🧭 **Verificar el teléfono del jugador** con un código por SMS o WhatsApp. Tiene costo por mensaje. Sube de prioridad con los strikes: hoy alguien puede reservar con el número de otro, faltar dos veces y dejarlo bloqueado para la web. `nameMismatch` ayuda al encargado a darse cuenta, pero no lo evita.
- [ ] 🟡 **Tope de reservas web por IP y por club.** Con números inventados (2 reservas cada uno) y un servicio que resuelve captchas, se puede seguir acaparando. La alerta de ráfaga avisa pero no frena. Opción: guardar un hash de la IP en la reserva y contarlo en la misma transacción, o activar "aprobar números nuevos" solo mientras haya una ráfaga sin revisar.
- [ ] 🟡 **Auditoría de cancelaciones del club:** guardar `cancelled_by_user_id` en cancelaciones del panel, rechazos y cancelación en lote (hoy solo queda `cancelled_by = 'club'`).
- [ ] 🟢 **Alerta cuando Turnstile no responde.** Si Cloudflare se cae, las reservas pasan sin captcha (a propósito) y solo queda un warning en los logs. Sumar una métrica o aviso cuando pase seguido.
- [ ] 🟢 **No loguear `/public/bookings/*`** cuando se agregue el logging de requests (el token va en la URL).

### Producto (MVP)

- [ ] 🟡 **Alta, baja y edición de canchas y franjas de precio** (`/clubs/:clubId/courts`, `/price-rules`), solo para el dueño. Validar que las franjas de un mismo día no se superpongan.
- [ ] 🟡 **Alta, baja y edición de turnos fijos:** crear, pausar, dar de baja y saltear una fecha. Endpoint para marcar un conflicto como resuelto.
- [ ] 🟡 **Aviso al club cuando entra una reserva web.** Email al principio y WhatsApp más adelante (módulo `notifications/`).
- [ ] 🟡 **Equipo del club:** invitar encargados (rol `staff`) y resetear contraseñas.
- [ ] 🟡 **Clientes del club:** lista con búsqueda, historial y faltazos.
- [x] 🟡 **Estados después del turno:** marcar "no vino" y un job que pase a `completed` los turnos jugados. Hecho en la API el 2026-12-01 (freno al acaparamiento).
- [ ] 🟢 **Recordatorio al jugador** 2 h antes del turno.
- [ ] 🟢 **Rutas `/admin/**`** para cancha-ya-admin: `PlatformRoleGuard`, 2FA y `admin_audit_log` (detalle en `cancha-ya-admin/FUNCIONALIDADES.md`).
- [ ] 🟢 **Fase 2:** seña con Mercado Pago (skill `/mercado-pago`).

### Técnico

- [ ] 🔴 **ESLint:** la API no tiene configuración de ESLint (frontend, dashboard y admin sí). Agregar `eslint.config.mjs` con `typescript-eslint` y el script `lint`, y sumar el paso `npm run lint` a `.github/workflows/ci.yml`.
- [ ] 🟡 **Test del mapa de acceso** (`auth/tests/access-map.spec.ts`): lista cada ruta con quién puede entrar y falla si alguien abre o cierra una sin querer (skill `/endpoint-seguro`). Incluir las rutas nuevas del freno al acaparamiento: `settings/web-bookings` solo dueño y `customers/:id/trust` con `trust`/`reset` solo dueño (hoy se prueban a nivel de servicio, no por HTTP con un usuario staff).
- [ ] 🟡 **Dockerfile** para el deploy y que las migraciones corran en el pipeline (nunca a mano en producción).

## cancha-ya-frontend (jugador)

- [ ] 🟡 **PWA:** manifest, íconos y service worker, y ofrecer "instalar" después de la primera reserva (skill `/pwa`).
- [ ] 🟡 **Preview del link en WhatsApp:** imagen Open Graph dinámica por club y datos estructurados JSON-LD (skill `/link-whatsapp`).
- [ ] 🟡 **"Mis turnos":** que el jugador vea sus reservas guardadas en el navegador sin buscar el link.
- [x] 🟡 **Captcha al reservar (Turnstile invisible) y estado "esperando confirmación del club".** Hecho el 2026-12-01 (CY-frontend#2, falta mergear).
- [ ] 🟢 **CSP completa.** Hoy solo están `frame-ancestors`, `nosniff` y `Referrer-Policy`.
- [ ] 🟢 **Métricas del embudo** (vio el club → eligió horario → reservó), sin datos personales.
- [ ] 🟢 **Fase 3:** buscador entre clubes con mapa.

## cancha-ya-dashboard (club)

- [ ] 🔴 **Botón "Cerrar sesión".** Hoy no existe en la interfaz (la API ya tiene `POST /auth/logout`).
- [ ] 🟡 **Pantalla de turnos fijos** (hoy dice "Próximamente"): lista por día, alta con vista previa de las próximas 4 fechas y resolución de conflictos (skill `/turnos-fijos-ui`).
- [ ] 🟡 **Pantalla de clientes** (hoy dice "Próximamente"): búsqueda, historial y llamar o escribir por WhatsApp.
- [ ] 🟡 **Editar canchas y precios.** Hoy es solo lectura; depende del ABM de la API.
- [x] 🟡 **Marcar "no vino"** desde el detalle del turno, más todo el freno al acaparamiento del lado del panel. Hecho el 2026-12-01 (CY-dashboard#2, falta mergear). El resumen del día ya cuenta los turnos `completed`.
- [ ] 🟡 **Selector de club** para usuarios que manejan más de un club.
- [ ] 🟢 **Vista semana / grilla canchas × horas en desktop** (skill `/agenda-grilla`).
- [ ] 🟢 **Resumen y métricas del club** (skill `/metricas-club`).
- [ ] 🟢 **Equipo del club:** invitar encargados, solo para el dueño.
- [ ] 🟢 **CSP completa.**

## cancha-ya-admin (backoffice del equipo)

- [ ] 🟡 **Conectar con la API real.** Hoy funciona con datos de ejemplo (`NEXT_PUBLIC_API_MOCKS`). Depende de las rutas `/admin/**`. Plan del primer corte (solo lectura) en `docs/planes/2026-12-01-admin-datos-reales.md`.
- [ ] 🟡 **Admin con datos reales: primer corte de solo lectura (plan listo, arrancar después del freno al acaparamiento).** Login del equipo con sesión separada del panel, Inicio, Clubes (lista y ficha con onboarding), Sistema, registro del uso del panel para "clubes en riesgo" y script `npm run admin:create`. Sin 2FA (ítem aparte, bloqueante del deploy). Unas 6 h. Plan: `docs/planes/2026-12-01-admin-datos-reales.md`.
- [ ] 🔴 **2FA obligatorio para entrar al admin (TOTP), antes del deploy.** Decidido el 2026-12-01: el primer corte del admin con datos reales entra solo con email y contraseña, para probar en local. **No se despliega el admin sin esto:** ve datos de todos los clubes y jugadores. Código de 6 dígitos de una app (Google Authenticator o similar), con QR para configurarlo la primera vez, códigos de respaldo y "cerrar todas las sesiones". Toca la API (`/admin/auth`) y la pantalla de login del admin.
- [ ] 🟡 **Módulos del MVP:** alta asistida de un club, soporte (buscar reservas, "entrar como el club"), auditoría, sistema y configuración. Detalle y orden en `cancha-ya-admin/FUNCIONALIDADES.md`.
- [ ] 🟢 **Fase 2:** suscripciones y cobros (con factura de ARCA), ventas y comunicaciones.

## cancha-ya-diseno

- [ ] 🟡 **Corregir los datos de ejemplo de las 12 propuestas.** Dicen "martes 2/12", pero el 2/12/2026 es miércoles (usar "martes 1/12").
- [ ] 🟡 **`design-system/componentes.html`:** muestrario de los componentes de Pasto (lo pide la skill `/design-system`).
- [ ] 🟢 🧭 **Logo y marca de Cancha Ya**, que hace falta también para el registro en el INPI.
- [ ] 🟢 🧭 **Modo oscuro del panel**, para el encargado de noche.
