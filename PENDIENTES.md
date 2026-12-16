# Pendientes — Pelota Ya

Lista viva de lo que falta, por repo. Al terminar algo, marcalo `[x]` y anotá la fecha. Cada ítem tiene una etiqueta para su tarjeta de Trello (`scripts/trello-sync.mjs` en la raíz).

**Cómo escribir un ítem:** su texto pasa a ser la descripción de la tarjeta, así que se tiene que entender sin abrir este archivo. Contá qué pasa hoy, qué hay que hacer y cuándo está listo. Las tarjetas que ya existen se editan en Trello.

**Prioridad:**
- 🔴 Antes de salir con clubes reales.
- 🟡 MVP: los pilotos lo van a pedir.
- 🟢 Después del piloto.

**🧭 Decisión tuya:** necesita que lo decidan vos y tu socio antes de programarlo.

Última actualización: 2026-12-10. **El orden del primer MVP está en `MVP1.md`** (columna MVP1 de Trello).

---

## Workspace / infraestructura

- [x] 🔴 **Subir los repos a GitHub.** Hecho el 2026-11-30: repos privados en la organización `Pelota-Ya`: `PY-backend` (api), `PY-frontend`, `PY-dashboard` y `PY-admin`, con `main` y `develop`.
- [x] 🟡 **Versionar la raíz del workspace y `pelota-ya-diseno`.** Hecho el 2026-11-30: repo `Pelota-Ya/PY-workspace`, con `npm run setup` para clonar los repos de código y `npm run dev` para levantar todo.
- [ ] 🟡 🧭 **Proteger `main` y `develop` en GitHub** (PR obligatorio, sin push directo, y el check **CI** en verde para mergear) y darle acceso a tu socio. **Bloqueado:** la organización está en el plan Free y GitHub no permite proteger ramas de repos privados. Hace falta pasar a **GitHub Team** (USD 4 por usuario por mes).
- [x] 🔴 **CI con GitHub Actions** en cada repo: lint, typecheck, tests y build con Node 24. En la API, también los tests de integración con un servicio de Postgres. Hecho el 2026-12-01 (PR #1 de cada repo, en `develop` y `main`). La API además prueba que las migraciones se puedan revertir. El lint de la API se sumó el 2026-12-05 (PY-backend#8).
- [ ] 🔴 **Deploy:** guía paso a paso en `docs/deploy.md` (2026-12-08). Plan gratis para los pilotos: las tres webs en Vercel, la API en Render (Docker), la base en Supabase (US East, al lado de la API; se pasa a São Paulo cuando haya plan pago) y el DNS y Turnstile en Cloudflare.
  - Listo en código (2026-12-08, rama `chore/production-deploy`): cookie de aviso sin token (`py_panel` / `py_admin`) para `COOKIE_DOMAIN`, que es la que miran los middlewares del panel y del admin; el token queda solo en `api.` (obligatoria en producción), `Dockerfile` que corre las migraciones antes de arrancar, y Node fijado en `24.x`.
  - Falta: hacer los PRs `develop` → `main`, seguir la guía y probar el login en producción.
  - Pendiente aparte: un `ADMIN_ORIGINS` para que solo el admin pueda llamar a `/admin/**` (hoy lo frenan el rol de plataforma y el 2FA, pero cualquier origen de `CORS_ORIGINS` llega). Lo mismo para el panel: hoy la web del jugador está en `CORS_ORIGINS` con credenciales, así que un XSS ahí podría usar la sesión del encargado. Conviene una lista de orígenes por área.
  - Bases separadas para preview y producción: con el plan gratis hay una sola. Las previews de Vercel no permiten iniciar sesión (la cookie es de `.dominio`), así que se prueban en local.
- [ ] 🔴 🧭 **Elegir los clubes piloto y relevar sus datos.** Visitar clubes, mostrarles la app y cerrar 2 o 3 que la prueben gratis unos 3 meses. De cada uno: canchas, duración del turno, horarios, precios por franja, turnos fijos actuales, política de cancelación, quién atiende el WhatsApp y con qué celular. Guion en la skill `/investigacion-ux`.
- [ ] 🔴 **Prueba completa con celulares reales.** En el entorno de prueba publicado (no en local), con un Android y un iPhone: reservar desde un link de WhatsApp, cancelar, cargar un turno por teléfono, bloquear por lluvia, crear un turno fijo y recibir el aviso. Anotar cada problema como tarea.
- [ ] 🔴 **Backups de la base y aviso si algo se cae.** Backup diario automático y una restauración probada de verdad. Monitoreo de `/health` con aviso al celular, y registro de errores de la API y las webs (por ejemplo Sentry), sin datos personales.
- [ ] 🔴 **Cargar los clubes piloto y acompañar la primera semana.** Dar de alta cada club, cargar canchas, precios y turnos fijos con el encargado al lado, dejar el link en la respuesta automática de WhatsApp Business y hablar con el club todos los días de la primera semana.
- [ ] 🔴 **Cargar el WhatsApp del equipo en el panel al deployar.** El "Escribinos" del login del panel ("¿Te olvidaste la contraseña?"), el de "tu usuario no tiene ningún club" y el de la portada de la web del jugador ("¿Tenés un club? Escribinos para sumarlo") ya son links a WhatsApp con el mensaje escrito, pero leen `NEXT_PUBLIC_SUPPORT_WHATSAPP` y hoy está vacía, así que se ven como texto. Al deployar el dashboard y el frontend: elegir el número del equipo (con código de país, ej. `+5491123456789`) y cargarlo en Vercel en los dos proyectos, para preview y producción. Está listo cuando en producción "Escribinos" abre WhatsApp con el número del equipo.
- [ ] 🔴 **Dominio `pelotaya.com.ar`** y subdominios (`panel.`, `api.`, `admin.`). El dominio ya está registrado (2026-12-09); faltan los subdominios, que se configuran al seguir `docs/deploy.md`.
- [ ] 🔴 **Terminar el cambio de nombre a Pelota Ya (2026-12-09).** El código, los docs y las skills ya dicen Pelota Ya. Falta:
  - en la máquina del socio, correr el script de renombre local (carpetas `pelota-ya-*`, remotes, base `pelotaya`) y `npm run qa:setup` (en la tuya ya está, 2026-12-09; GitHub ya está renombrado);
  - el tablero de Trello y los proyectos de Vercel y Render, si ya existen.
- [ ] 🔴 🧭 **Registrar la marca en el INPI** antes de mostrar la app en público (mixta, clases 42 y 9).
- [ ] 🟡 **Que tu socio instale lo necesario en su máquina:** Node 24 (`nvm use 24`), `npm install -g @upstash/context7-mcp` y Docker Desktop.
- [x] 🟢 **E2E en cada repo.** Hecho el 2026-12-11 (PRs `feat/e2e` de API, web, panel y admin, mergeados). Cubre reserva, cancelación, 409, aprobación, freno al acaparamiento, clientes, canchas y precios, equipo, turnos fijos y alta y estado de clubes (lista en la skill `e2e-playwright`). Queda: confirmar que el secret `API_REPO_TOKEN` esté en PY-frontend y PY-admin (en PY-dashboard el E2E ya corre en verde) y renovar ese token antes de que venza.
- [ ] 🟢 **Formularios que `npm run qa:campos` todavía no recorre:** panel → Club → Equipo → "Sumar encargado" (nombre, email, celular); panel → `/clave/<token>` "Elegí tu contraseña" (necesita generar un link en la prueba); admin → ficha del club → "Mandar link de contraseña" (motivo); admin → "Estado del club" (motivo y slug). El código del 2FA del admin queda afuera a propósito (cada prueba gasta intentos de login). Se agregan en la lista `FORMS` de `scripts/qa/campos.mjs`.
- [ ] 🟢 **`npm run build` en un repo con `npm run dev` corriendo rompe el servidor de desarrollo:** comparten la carpeta `.next`. Para builds locales, usar otra carpeta (`distDir` por variable de entorno) o parar el dev antes. Si pasa, se arregla parando el dev, borrando `.next` y levantándolo de nuevo.

## pelota-ya-api

### Seguridad (señalado en la revisión del 2026-11-30)

- [x] 🔴 **Freno al acaparamiento de turnos.** Hoy alguien con números de teléfono al azar puede llenar las canchas de un club con reservas falsas. Decidido el 2026-12-01, plan en `docs/planes/2026-12-01-freno-acaparamiento.md`:
  - Niveles de confianza por número: nuevo 2, conocido 7, de confianza sin tope. Configurables por club.
  - Strikes por "no vino"; 2 en 90 días bloquean el número para la web.
  - Modo opcional "aprobar números nuevos".
  - Turnstile invisible.
  - Alerta de ráfaga en el panel, con cancelación del lote.
  Incluye también "Estados después del turno" (API) y "Marcar no vino" (dashboard).
  **Hecho y mergeado en `develop` el 2026-12-01** (PY-backend#2 y #3, PY-frontend#2, PY-dashboard#2).
- [ ] 🔴 **TRUST_PROXY_HOPS** en el hosting (Railway y Render suelen ser 1). Sin esto, el límite de intentos bloquea a todos a la vez.
- [ ] 🟡 **Cerrar la sesión de verdad al hacer logout:** agregar `session_version` en `users`, incluirla en el JWT e incrementarla en el logout. Sumar un bloqueo por cuenta después de varios intentos fallidos de login.
- [x] 🟡 **Guardar en cada reserva el nombre que escribió el jugador (snapshot).** Hecho el 2026-12-01 con el freno al acaparamiento: `bookings.submitted_name`, el jugador ve ese nombre y el panel marca `nameMismatch`.
- [ ] 🟡 🧭 **Verificar el teléfono del jugador** con un código por SMS o WhatsApp. Tiene costo por mensaje. Sube de prioridad con los strikes: hoy alguien puede reservar con el número de otro, faltar dos veces y dejarlo bloqueado para la web. `nameMismatch` ayuda al encargado a darse cuenta, pero no lo evita.
- [ ] 🟡 **Tope de reservas web por IP y por club.** Con números inventados (2 reservas cada uno) y un servicio que resuelve captchas, se puede seguir acaparando. La alerta de ráfaga avisa pero no frena. Opción: guardar un hash de la IP en la reserva y contarlo en la misma transacción, o activar "aprobar números nuevos" solo mientras haya una ráfaga sin revisar.
- [ ] 🟡 **Registrar quién borró una cancha.** Hoy el borrado no deja rastro: soporte no puede responder "¿dónde están mis turnos?", y las métricas del admin bajan de golpe sin explicación. Hay que guardar club, cancha, usuario, fecha y cuántos turnos se borraron.
- [ ] 🟡 **Auditoría de cancelaciones del club:** guardar `cancelled_by_user_id` en cancelaciones del panel, rechazos y cancelación en lote (hoy solo queda `cancelled_by = 'club'`).
- [ ] 🟢 **Alerta cuando Turnstile no responde.** Si Cloudflare se cae, las reservas pasan sin captcha (a propósito) y solo queda un warning en los logs. Sumar una métrica o aviso cuando pase seguido.
- [ ] 🟢 **No loguear `/public/bookings/*`** cuando se agregue el logging de requests (el token va en la URL).

### Producto (MVP)

- [x] 🔴 **Alta de clubes desde el admin.** Decidido el 2026-12-02: se completa en el celular durante la visita de venta. Datos, dueño, canchas, horarios y precios; editar, suspender y dar de baja. **Hecho y mergeado en `develop` entre el 2026-12-02 y el 2026-12-04** (PY-backend#4 y #7, PY-admin#2, #3 y #4). Con el club suspendido, la web del jugador muestra una pantalla de "club pausado" con el WhatsApp del club (PY-frontend#5).
- [ ] 🔴 **Link para que el dueño cree o cambie su contraseña.** Hoy la escribe en el celular del vendedor, y si se la olvida no hay forma de recuperarla (el login dice "Escribinos y te la reseteamos"). Mandarle por WhatsApp un link de un solo uso: la elige en su teléfono y queda adentro de su panel. **En revisión (2026-12-09):** rama `feat/owner-password-link` en PY-backend, PY-dashboard y PY-admin; plan en `docs/planes/2026-12-09-link-contrasena-dueno.md`. Link de 72 h y un solo uso, con motivo y auditado; la contraseña del alta pasa a ser opcional y el club figura "Incompleto" hasta que el dueño la elige. Al desplegar: cargar `NEXT_PUBLIC_PANEL_URL` en el admin (Vercel); los que tengan el panel abierto vuelven a entrar una vez. Marcar hecho al mergear.
- [x] 🟡 **Alta, baja y edición de canchas y franjas de precio**, solo para el dueño. Hecho el 2026-12-05 (PY-backend#9): `POST` y `PUT /clubs/:clubId/courts`, con las franjas dentro de la cancha. Para dar de baja una cancha se la desactiva. Rechaza franjas que se pisan el mismo día (`SCHEDULE_OVERLAP`). Si al achicar el horario quedan reservas afuera, responde 409 `BOOKINGS_OUTSIDE_SCHEDULE` hasta que el dueño confirme; esas reservas conservan su precio. La edición de canchas que usaba el admin pasó a un `CourtEditorService` compartido.
- [x] 🟡 **Alta, baja y edición de turnos fijos:** crear, dar de baja y saltear una fecha. Endpoint para marcar un conflicto como resuelto. Decidido el 2026-12-05: no hay "pausar" (para vacaciones se saltean fechas), y si alguna fecha choca con otro turno, un bloqueo u otro turno fijo, no se crea y se dice con cuál choca (`RECURRING_CLASH`). Hecho en la API el 2026-12-05 (rama `feat/recurring-bookings-crud`): `/clubs/:clubId/recurring-bookings` (listar, crear, `/end`, `/skip`) y `/recurring-conflicts/:id/resolve`, con las fechas agendadas en el momento. La edición va aparte (ítem siguiente).
- [x] 🟡 **Editar un turno fijo.** Hecho el 2026-12-06 en la API: `PATCH /clubs/:clubId/recurring-bookings/:id` (ver contrato). Si cambia día, hora, duración o cancha, reagenda las fechas futuras con las reglas del alta (un choque no guarda nada); si cambia cliente, nombre o precio, actualiza las fechas sin cancelarlas. Las fechas salteadas se conservan si ese día sigue teniendo fecha. El job deja de agendar si la regla se editó mientras corría.
- [x] 🟢 **Saltear una fecha con lock del turno fijo.** Hecho el 2026-12-06 (PY-backend#17): `skip` y el nuevo `unskip` (volver a agendar una fecha salteada, `POST …/recurring-bookings/:id/unskip`) pasaron a `RecurringDatesService` y toman el lock de la regla.
- [ ] 🟢 **Alta de turno fijo: cliente antes que la cancha.** El alta bloquea cancha → cliente; la aprobación de pedidos y la reserva web, cliente → cancha. Alinear el orden para que no se puedan trabar (la edición ya lo hace bien). Señalado por el code-reviewer el 2026-12-06.
- [ ] 🟢 **Avisar si una reserva o un bloqueo lejano choca con un turno fijo.** Un turno fijo no se crea si choca con algo, pero al revés no pasa lo mismo: una reserva manual o un bloqueo cargado a más de 4 semanas sobre el horario de un turno fijo se guarda sin aviso, y el choque recién aparece cuando el job llega a esa fecha. Al cargarlo, avisar con qué turno fijo choca (o no dejar, como en el alta). Señalado por el code-reviewer el 2026-12-05.
- [x] 🟢 **Agenda por semana y por mes en la API.** Endpoints para las vistas Semana y Mes de la Agenda del panel.
  - `GET /clubs/:clubId/agenda/week?date=`: semana de lunes a domingo; cada día es igual a la agenda de ese día.
  - `GET /clubs/:clubId/agenda/month?month=`: por día, cuántos turnos y huecos libres hay (mismo criterio que el resumen del día).
  - La disponibilidad de varios días sale de una sola consulta. Tests de integración con semana, cambio de mes, franjas que cruzan la medianoche y aislamiento entre clubes.
  Hecho el 2026-12-09 (PY-backend#27, mergeado a `develop`). La parte del panel sigue en "Vista semanal y mensual en la Agenda".
- [ ] 🟢 **La jornada de la agenda se corta igual para todas las canchas.** `journeyWindow` usa la franja nocturna más larga del club, no la de cada cancha. Si la cancha A cierra el lunes a las 02:00 y la cancha B abre el martes a la 01:00, un turno de B a la 01:00 del martes aparece en el lunes de la agenda, aunque su horario ocupado figure en el martes. Afecta al Día, la Semana y el Mes, y solo pasa con franjas raras de madrugada. Se arregla con una ventana por cancha. Señalado por el code-reviewer el 2026-12-09.
- [ ] 🟡 **Aviso al club cuando entra una reserva web.** Email al principio y WhatsApp más adelante (módulo `notifications/`).
- [x] 🟡 **Equipo del club:** invitar encargados (rol `staff`) y quitarles el acceso. Hecho el 2026-12-11 (PY-backend#38, PY-dashboard#41): en Club → Equipo el dueño suma encargados con un email nuevo y les manda el link por WhatsApp. Un email que ya tiene cuenta (por ejemplo, encargado de otro club) no se suma desde el panel, por seguridad: lo suma el equipo. Falta en el admin un botón para sumar un encargado (hoy solo suma dueños).
- [x] 🟡 **Clientes del club:** lista con búsqueda, historial y faltazos. Hecho el 2026-12-11 (PY-backend#40 y #42, PY-dashboard#43): pestaña Clientes del panel con buscador por nombre o celular y ficha de cada jugador.
- [ ] 🟢 **Sumar `/clientes` a `npm run qa`** (lista de rutas en `scripts/qa/crawl.mjs`) y su buscador a `npm run qa:campos`.
- [ ] 🟢 **Cargar un turno con un celular que ya existe le cambia el nombre al cliente.** Lo vio el ui-tester el 2026-12-11. Confirmar si es lo que queremos o si conviene avisar antes de pisarlo.
- [x] 🟡 **Estados después del turno:** marcar "no vino" y un job que pase a `completed` los turnos jugados. Hecho en la API el 2026-12-01 (freno al acaparamiento).
- [ ] 🟢 **Recordatorio al jugador** 2 h antes del turno.
- [ ] 🟢 **Rutas `/admin/**`** para pelota-ya-admin: `PlatformRoleGuard`, 2FA y `admin_audit_log` (detalle en `pelota-ya-admin/FUNCIONALIDADES.md`).
- [ ] 🟢 **Fase 2:** seña con Mercado Pago (skill `/mercado-pago`).

### Técnico

- [x] 🟢 **Limpiar pedidos de turno fijo que quedan pendientes.** Hecho el 2026-12-13 (rama `fix/clear-stale-recurring-requests` en PY-backend). La migración `ClearStaleRecurringRequests` crea un trigger que pasa `recurring_request` de `pending` a null cuando la reserva deja de estar activa, sea por el camino que sea (cancelación, rechazo, vencimiento, jugado, "no vino"), y limpia las filas que ya habían quedado colgadas. Se sacó `recurringRequestOf`: la API devuelve el valor guardado.

- [x] 🔴 **ESLint en la API.** Hecho el 2026-12-05 (PY-backend#8): `eslint.config.mjs` con las reglas de `typescript-eslint` que usan los tipos, `npm run lint` y el paso Lint en CI.
- [ ] 🟡 **Test del mapa de acceso** (`auth/tests/access-map.spec.ts`): lista cada ruta con quién puede entrar y falla si alguien abre o cierra una sin querer (skill `/endpoint-seguro`). Incluir las rutas nuevas del freno al acaparamiento: `settings/web-bookings` solo dueño y `customers/:id/trust` con `trust`/`reset` solo dueño (hoy se prueban a nivel de servicio, no por HTTP con un usuario staff).
- [x] 🟡 **Dockerfile** para el deploy y que las migraciones corran en el pipeline (nunca a mano en producción). Hecho el 2026-12-08 (rama `chore/production-deploy`): el contenedor las corre antes de arrancar la API.

## pelota-ya-frontend (jugador)

- [x] 🔴 **Pulir la web del jugador antes del piloto.** Hecho el 2026-12-05 (PY-frontend#6 y PY-backend#10):
  - Un horario libre que empieza en menos de la anticipación del club ya no dice "Ocupado": dice "Llamá al club" y llama con un toque. La API manda en cada horario `unavailable` (`taken`, `past` o `too_soon`).
  - "Escribinos para sumarlo" de la portada es un link a WhatsApp (falta cargar el número al deployar, ítem de Workspace).
  - Página de error propia (`app/error.tsx`). Falta el ícono definitivo cuando haya logo.
- [ ] 🟡 **Skeletons de carga en la web del jugador.** **En revisión (2026-12-10):** PY-frontend#18, PY-dashboard#29, PY-admin#17 y PY-backend#30, con la prueba en 4G lento. Marcar hecho al mergear. Hoy, mientras cargan los datos, la web muestra un "Cargando…" suelto y después la pantalla salta de golpe. En un celular con 4G, que es como llega el jugador desde WhatsApp, se nota. Reemplazarlo por skeletons con la forma real de cada pantalla (bloques grises que pulsan, respetando `prefers-reduced-motion`), con `loading.tsx` donde corresponda. Las pantallas van en la checklist de la tarjeta. Está lista cuando ninguna pantalla muestra "Cargando…" y el contenido aparece sin saltos.
- [ ] 🟡 **Señal lenta en la reserva: lo que quedó de la prueba en 4G lento (2026-12-10).** Con 4G lento: (1) el botón de confirmar queda ~4,7 s en "Verificando…" porque el captcha empieza a cargar recién al mostrar el formulario: cargarlo al elegir el horario y agregar `preconnect` a `challenges.cloudflare.com`; (2) si el jugador recarga en "Confirmá tu turno" pierde nombre y celular: guardar borrador en `sessionStorage`; (3) mientras carga otro día, la grilla atenuada se puede tocar y la selección se pierde sin aviso: `inert` y un "Buscando horarios…" visible; (4) un club que no existe responde HTTP 200 (con `noindex`) en vez de 404 por el `loading.tsx` del perfil. Está lista cuando con 4G lento el botón responde al toque, recargar no borra datos y la grilla atenuada no se puede tocar.
- [ ] 🔴 🧭 **Política de privacidad y términos.** Pedimos nombre y celular, así que hace falta decir para qué se usan, quién los ve y cómo pedir que se borren (Ley 25.326). Página propia y link al confirmar el turno. Consultar con alguien que sepa si hay que inscribir la base de datos en la AAIP.
- [ ] 🟡 **PWA:** manifest, íconos y service worker, y ofrecer "instalar" después de la primera reserva (skill `/pwa`).
- [ ] 🟡 **Preview del link en WhatsApp:** imagen Open Graph dinámica por club y datos estructurados JSON-LD (skill `/link-whatsapp`).
- [x] 🟡 **Pedir un turno fijo desde la web del jugador.** (2026-12-06: casilla al reservar, pedidos en Turnos fijos con WhatsApp de respuesta, estado en la página de la reserva.) Hoy un turno fijo solo lo carga el club desde el panel: el jugador que quiere "todos los martes a las 21" tiene que pedirlo por WhatsApp y el encargado lo carga a mano.
  **Qué hay que hacer:** en la web del jugador, al reservar, poder pedir ese horario todas las semanas. El pedido le llega al club para aprobarlo o rechazarlo en el panel (Turnos fijos). Si lo aprueba, se crea el turno fijo con las mismas reglas que el alta del panel (no se crea si alguna fecha choca). El jugador se entera de si se aprobó o no.
  **Está lista cuando** un jugador pide un turno fijo desde el link del club, el encargado lo aprueba en el panel y las fechas aparecen en la agenda. Toca API, web del jugador y panel.
- [ ] 🟡 **"Mis turnos":** que el jugador vea sus reservas guardadas en el navegador sin buscar el link.
- [ ] 🟡 **Cuenta del jugador sin registro.** La cuenta se crea sola con el nombre y el celular de la primera reserva, con un PIN de 6 dígitos al azar que se muestra en la confirmación y se puede cambiar desde la cuenta. Una cuenta por celular para todos los clubes. En "Mis turnos" el jugador ve sus turnos por jugar, su historial y sus turnos fijos, y cancela con la política del club. Si se olvida el PIN, el encargado genera uno nuevo desde el panel y se lo manda por WhatsApp. Toca API, web del jugador y panel. Plan en `docs/planes/2026-12-11-cuenta-jugador.md`. Cubre el pendiente "Mis turnos" de arriba. **Está lista cuando** un jugador reserva por primera vez, ve su PIN, entra desde otro celular con su número y su PIN, ve sus turnos de dos clubes y cancela uno.
- [x] 🟡 **Captcha al reservar (Turnstile invisible) y estado "esperando confirmación del club".** Hecho el 2026-12-01 (PY-frontend#2).
- [ ] 🟢 **CSP completa.** Hoy solo están `frame-ancestors`, `nosniff` y `Referrer-Policy`.
- [ ] 🟢 **Métricas del embudo** (vio el club → eligió horario → reservó), sin datos personales.
- [ ] 🟢 **Fase 3:** buscador entre clubes con mapa.

## pelota-ya-dashboard (club)

- [x] 🟡 **Borrar una cancha.** En revisión el 2026-12-08 (PY-backend#20 y PY-dashboard#19). Lo decidió el dueño: se borra de verdad y no hay Deshacer. Con la cancha se van sus horarios, todos sus turnos (jugados y por jugar), los bloqueos y los turnos fijos. Antes de confirmar, el panel muestra todo lo que se pierde. Después de borrar, ofrece avisarle por WhatsApp a cada jugador que tenía turno. Los jugadores no pierden su nivel de confianza, porque sus "vino" y "no vino" se guardan en `customer_outcomes`. En el mismo PR del panel entraron cuatro cambios más:
  - En el celular, las hojas ocupan toda la pantalla.
  - El botón "Atrás" cierra la hoja abierta.
  - Las hojas de alta guardan un borrador.
  - Se sacaron el aviso de "Empezó" y los botones de "¿Empezaron a otra hora?".
- [ ] 🟢 **Turno fijo repetido en los avisos al borrar una cancha.** Si un turno fijo tiene 4 fechas por jugar, la hoja "Avisá a los jugadores" muestra 4 filas y 4 mensajes para el mismo número. Hay que agruparlos por teléfono en un solo mensaje que diga que el turno fijo se termina.
- [ ] 🟢 **Lista de avisos perdida si se corta la señal al borrar.** Si la cancha se borra pero la respuesta no llega, el reintento da 404 y el encargado no ve a quién avisar. Habría que guardar el resumen que se mostró antes de confirmar y, en ese caso, ofrecer esa lista.
- [ ] 🟡 **Formularios de cancha y turno fijo rotos por `http` (red local).** `court-sheet.tsx` y `recurring-sheet.tsx` usan `crypto.randomUUID()`, que el navegador solo da con `https`: al probar desde el celular por Wi-Fi (ver `docs/probar-en-celular.md`) se rompen al abrirse. Cambiarlo por `useId()` de React. En producción no pasa.
- [ ] 🟢 **Marca de pedido de turno fijo en la tarjeta de la agenda.** Hoy el pedido solo se ve al abrir el detalle del turno; una marca chica (ícono) lo haría visible de un vistazo.
- [x] 🔴 **Avisarle al jugador cuando el club cancela su turno.** Hecho el 2026-12-05 (PY-dashboard#10): después de cancelar o rechazar desde el detalle, el panel muestra "Avisarle por WhatsApp" con el mensaje ya escrito (día, hora, cancha y club), sin costo. No se ofrece en la cancelación en lote de la alerta de ráfaga (son reservas sospechosas) ni al reabrir una cancelada después: para eso la API tendría que mandar `cancelledBy` en la vista del panel.
- [ ] 🔴 **Bloquear todo el día o varias canchas juntas (lluvia).** Hoy un bloqueo dura 2 horas como máximo y es de una sola cancha: un día de lluvia son decenas de cargas. Elegir canchas y rango (o "todo el día") y, si ya hay turnos, mostrarlos para cancelarlos y avisar. Toca también la API.
- [ ] 🟡 **Contador del turno en juego.** En revisión (2026-12-06): PY-backend#16 (API) y PY-dashboard#15 (panel), plan y diseños en PY-workspace#16 (`docs/planes/2026-12-06-contador-turno.md`). Marcar hecho al mergear.
  - El encargado marca "Empezó" (deslizando en la agenda, con un toque en Canchas) y el contador cuenta la duración del turno desde ahí. La hora real queda guardada en la reserva: sobrevive a recargas y se ve en otros dispositivos.
  - Dos vistas que cada dispositivo elige en Club: **Agenda con barra en vivo** y **Canchas** (una tarjeta por cancha, la más urgente primero). Desde el 2026-12-16 la vista Canchas es una sección propia del menú, **Cronómetros** (`/cronometros`), y el selector "Agenda | Canchas" ya no está.
  - Decidido: si se pisa con el siguiente turno se juega completo y el panel solo avisa; "Empezó" cuenta como "vino"; un turno pasado se sigue viendo hasta que empieza el siguiente o 30 min después.
- [x] 🟢 **Avisos verdes del panel con poco contraste.** Hecho el 2026-12-13 (rama `fix/toast-contrast`), junto con "Contraste de los toasts del panel".
- [ ] 🟢 **Aviso de arriba estirado un instante.** Si sale un aviso arriba mientras está el de "Empezó" abajo, durante la animación de entrada (~0,4 s) el de arriba se ve como una caja vacía alta. Opción: un segundo `Toaster` con `id` para los avisos de abajo.
- [ ] 🟢 **Aviso con sonido cuando termina un turno.** Cuando el contador llega a cero, sonar por el parlante de la computadora y mostrar una notificación del sistema ("Cancha 2: terminó el turno"). Necesita permiso del navegador para notificar y el panel abierto. Va después del contador.
- [x] 🔴 **Pulir el panel antes del piloto.** Hecho el 2026-12-05 (PY-dashboard#8):
  - En "Nuevo", el precio se precarga de la franja al elegir la hora, la cancha o el día, salvo que el encargado lo haya escrito a mano.
  - Botón "Ver canceladas (n)" en la agenda, con la marca "Cancelado" en la tarjeta y en el detalle.
  - "Clientes" salió del menú y se borró la página "Próximamente" hasta que exista la pantalla.
  - "Escribinos" es un link a WhatsApp (falta cargar el número al deployar, ítem de Workspace) y el resumen dice "1 turno".
- [x] 🔴 **El precio del turno manual se guarda mal con punto de miles.** Hecho el 2026-12-05 (PY-dashboard#9): "38.000" y "$ 38.000" guardan $38.000, el campo muestra su error (negativos, letras, centavos, tope) y el turno manual y el editor de canchas comparten `pesosSchema()` (`lib/schemas/price.ts`), con tests.
- [x] 🟡 **Contraste de los toasts del panel.** Hecho el 2026-12-13 (rama `fix/toast-contrast`): los avisos de sonner usan los colores de Pasto en `app/globals.css`. Éxito 7,3:1 (antes 4,26:1) y error 6,2:1 (antes 4,35:1, tampoco llegaba). Tokens nuevos `--destructive-ink` y `--destructive-soft-border`, también en `design-system/tokens.css`.
- [x] 🟢 **Aviso que tapa el título de la hoja en tablet.** Hecho el 2026-12-13 (rama `fix/sheet-toast-and-price-label`): la regla que baja los avisos con una hoja abierta (`app/globals.css`) aplica en todos los anchos. En tablet el aviso queda debajo del título; probado en los 4 tamaños.
- [x] 🟡 **Campos con error en rojo y asociados al mensaje.** Hecho el 2026-12-13 (rama `fix/field-error-a11y`). En el editor de canchas, Desde, Hasta, Precio y los días tienen `aria-invalid` y `aria-describedby` a su error, y el error quedó fuera del `<label>` para que no se lea dos veces. La tarjeta "No vino" se atenúa con `bg-muted` en vez de `opacity-70`, y su sello tiene fondo blanco como "Cancelado" (5,34:1). Probado por el ui-tester en los 4 tamaños, sin problemas de axe.
- [x] 🟢 **El "$" del precio entra en el nombre del campo.** Hecho el 2026-12-13 (misma rama): `aria-hidden` en el "$" del editor de canchas, de Nuevo turno y del alta de turno fijo. El lector de pantalla dice "Precio del turno". Ojo en E2E: `getByLabel` de Playwright sigue viendo el "$", así que con `exact: true` hay que usar `getByRole('textbox', { name })`.
- [ ] 🟢 **Mover un turno** de hora o de cancha sin cancelarlo y cargarlo de nuevo.
- [x] 🔴 **Botón "Cerrar sesión".** Hecho el 2026-12-05 (PY-dashboard#5): está en la barra lateral en la compu, en "Tu club" en el celular y en la pantalla de "No tenés acceso". Cerrar la sesión de verdad del lado del servidor sigue pendiente en la API (`session_version`).
- [ ] 🟡 **Pantalla de turnos fijos** (hoy dice "Próximamente"): lista por día, alta con vista previa de las próximas 4 fechas y resolución de conflictos (skill `/turnos-fijos-ui`).
- [x] 🟡 **Vista semanal y calendario para los turnos fijos.** Hecho el 2026-12-06 (PY-dashboard#16): selector Lista | Semana | Calendario. Semana: grilla días × horas por cancha, y tocar un hueco abre el alta precargada. Calendario: mes de todo el club, y tocar un día abre sus turnos fijos para saltear, volver a agendar o dar por resuelto un choque. En la Lista, las fechas salteadas se pueden volver a agendar.
- [ ] 🟡 **Turnos fijos: la Lista como vista del día.** Hoy la Lista agrupa los turnos fijos por día de la semana ("LUNES") y cada tarjeta repite sus próximas 4 fechas, cada una con su botón "Saltear". Con varios turnos fijos la pantalla se hace larguísima y cuesta ver qué pasa un día concreto.
  **Qué hay que hacer:**
  - Que la Lista muestre un solo día, con flechas y selector de fecha como la Agenda (arranca en hoy). La fecha va en la URL.
  - En ese día, los turnos fijos de ese día ordenados por hora: horario, cancha, nombre, el estado de esa fecha (agendado, salteado, choca, se agenda más adelante) y sus acciones (saltear, volver a agendar, ya lo resolví, llamar). Reusar `DayEntry` y la fila de `day-sheet.tsx`.
  - "Dar de baja" y el detalle del turno fijo siguen a mano, por ejemplo al tocar la fila.
  - Estado vacío: "Este día no hay turnos fijos" con el botón "Nuevo".
  - Los pedidos de turno fijo pendientes siguen arriba.
  **Está lista cuando** el encargado abre Turnos fijos en el celular, ve los del día de hoy sin scrollear de más y puede pasar al día siguiente con una flecha. Skill `/turnos-fijos-ui`.
- [ ] 🟡 **Editar un turno fijo desde el panel.** La API ya lo permite (`PATCH /clubs/:clubId/recurring-bookings/:id`). Falta el botón "Editar" en la pantalla de turnos fijos, que reuse el formulario del alta. Si cambia el horario, avisar antes de guardar cuántas fechas agendadas se cancelan y se vuelven a agendar. Si choca, mostrar con qué (`RECURRING_CLASH`). Skill `/turnos-fijos-ui`.
- [ ] 🟡 **Pantalla de clientes** (hoy no hay ruta ni ítem en el menú; al hacerla, volver a sumarla al menú y a `scripts/qa/crawl.mjs`): búsqueda, historial y llamar o escribir por WhatsApp.
- [x] 🟡 **Editar canchas y precios.** Hecho el 2026-12-05 (PY-dashboard#6 y #7). En la pantalla Club, el dueño puede agregar o editar una cancha, con sus franjas y precios, y desactivarla. Antes de guardar, el panel pide confirmar si hay precios en $0 o si quedan reservas fuera del nuevo horario. El staff solo puede verlas.
- [x] 🟡 **Marcar "no vino"** desde el detalle del turno, más todo el freno al acaparamiento del lado del panel. Hecho el 2026-12-01 (PY-dashboard#2). El resumen del día ya cuenta los turnos `completed`.
- [x] 🟡 **Selector de club** para usuarios que manejan más de un club. Hecho el 2026-12-04 (PY-dashboard#4): página `/clubes`, y se recuerda el último club que se usó.
- [x] 🟢 **Vista semanal y mensual en la Agenda.** Hecho el 2026-12-13 (PY-dashboard#58): selector Día / Semana / Mes con vista, fecha y cancha en la URL. Semana de una cancha con turnos, bloqueos, huecos y lo pasado atenuado; Mes con turnos y libres por día. Plan: `docs/planes/2026-12-09-agenda-semana-y-mes.md`.
- [ ] 🟢 **Agenda Semana y Mes: lo que quedó de la prueba (2026-12-13).** Lo encontró el ui-tester; nada rompe lo que ya andaba.
  - Si falla la carga del club (un 500 o sin señal), el layout `app/[clubId]/layout.tsx` muestra "No tenés acceso a este club" y solo ofrece cerrar sesión. Que distinga: 403/404 sigue igual; 5xx o error de red, mensaje con "Reintentar". Después sacar la rama `club.error` de `components/agenda/agenda-page.tsx`, que no se alcanza nunca.
  - En la Semana, la sección y la grilla se llaman igual ("Semana de Cancha 1") y el lector de pantalla lo anuncia dos veces: sacarle el nombre a la sección.
  - El foco de la grilla de la Semana casi no se ve (1 px): `focus-visible:ring-2`.
  - En el celular de 320 px el encabezado de la Agenda ocupa media pantalla: Día|Semana|Mes y Agenda|Canchas quedan apilados. Juntarlos en una fila (o Canchas como opción más del selector).
  - El Mes llega 11 meses para atrás y 12 para adelante porque la API mide el mes por su día 1. Emparejar en la API (`assertNear`) y en el panel (`lib/agenda-url.ts`).
  - El Día con una fecha que no existe (`?fecha=2027-02-31`) muestra "La fecha no es válida": que vaya a hoy, como la Semana y el Mes.
- [ ] 🟢 **Grilla de canchas en la Agenda de la compu.** En la compu, la vista Día muestra la misma lista que el celular y se desaprovecha la pantalla. Sumar una grilla con una columna por cancha y filas por hora, con los turnos y bloqueos a su hora y los huecos libres. Tocar un turno abre su detalle y tocar un hueco abre "Nuevo" con cancha y hora precargadas. En el celular sigue la lista. Separado de "Vista semanal y mensual en la Agenda" el 2026-12-09. Skill `/agenda-grilla`.
  **Está lista cuando** el encargado abre la Agenda en la compu y ve todas las canchas del día lado a lado, sin scrollear de más.
- [ ] 🟡 **Skeletons de carga en el panel.** **En revisión (2026-12-10):** PY-frontend#18, PY-dashboard#29, PY-admin#17 y PY-backend#30, con la prueba en 4G lento. Marcar hecho al mergear. Hoy, mientras cargan los datos, el panel muestra un "Cargando…" suelto y después la pantalla salta de golpe. Reemplazarlo por skeletons con la forma real de cada pantalla (bloques grises que pulsan, respetando `prefers-reduced-motion`), con `loading.tsx` donde corresponda. Las pantallas van en la checklist de la tarjeta. Está lista cuando ninguna pantalla del panel muestra "Cargando…" y el contenido aparece sin saltos.
- [ ] 🟡 **Señal lenta en el panel: lo que quedó de la prueba en 4G lento (2026-12-10).** (1) Error de hidratación React #418 en `/<club>/hoy` cuando el JS no está en caché (primera visita y después de cada deploy): ya pasa en `develop`; React vuelve a dibujar la página. El 2026-12-11 el ui-tester lo vio también en dev, en 3 de cada 6 cargas: el servidor pinta vacío el nombre del club en `ClubSwitch` (dentro de `AgendaView`) y el navegador pone el nombre. (2) Tocar Fijos o Club en el menú no marca nada durante ~1,4 s: marcar la pestaña al instante con `useLinkStatus` (los `loading.tsx` de esas rutas daban errores de hidratación). (3) La agenda espera a `club` para pedirse (un viaje más en frío). (4) La sesión vencida lleva al login sin explicar por qué. (5) Para dueños con varios clubes, el encabezado salta 24 px en la primera carga. (6) Las fuentes no se precargan y se nota el cambio de tipografía. Está lista cuando, con 4G lento y caché vacía, no hay errores en consola y cada toque responde enseguida.
- [x] 🟢 **Resumen y métricas del club** (skill `/metricas-club`). Hecho 2026-12-11: `GET /clubs/:clubId/stats` + pantalla `/[clubId]/resumen` (propuesta M1 Tablero). Falta: historial de franjas (la ocupación de meses viejos usa las franjas de hoy).
- [ ] 🟢 **Equipo del club:** invitar encargados, solo para el dueño.
- [ ] 🟢 **CSP completa.**

## pelota-ya-admin (backoffice del equipo)

- [ ] 🟡 **Conectar con la API real.** Login, Inicio y Clubes ya usan datos reales, mergeados en `develop` el 2026-12-02 (PY-admin#2). Faltan los demás módulos (soporte, auditoría, sistema).
- [ ] 🔴 **2FA obligatorio para entrar al admin (TOTP), antes del deploy.** **En revisión (2026-12-06):** PY-backend#18 (API), PY-admin#6 (login en pasos) y PY-workspace#18 (QA y `dev.mjs`); plan en `docs/planes/2026-12-06-admin-2fa.md`. Al desplegar: cada persona del equipo configura la app enseguida (la primera que escanea el QR se queda con el segundo factor). Marcar hecho al mergear. El admin entra solo con email y contraseña, para probar en local. **Entra en el MVP 1** porque el admin se usa en las visitas a los clubes. **No se despliega el admin sin esto:** ve datos de todos los clubes y jugadores. Código de 6 dígitos de una app (Google Authenticator o similar), con QR para configurarlo la primera vez, códigos de respaldo y "cerrar todas las sesiones". Toca la API (`/admin/auth`) y la pantalla de login del admin.
- [ ] 🟡 **Módulos del MVP:** alta asistida de un club, soporte (buscar reservas, "entrar como el club"), auditoría, sistema y configuración. Detalle y orden en `pelota-ya-admin/FUNCIONALIDADES.md`.
- [ ] 🟡 **Skeletons de carga en el admin.** **En revisión (2026-12-10):** PY-frontend#18, PY-dashboard#29, PY-admin#17 y PY-backend#30, con la prueba en 4G lento. Marcar hecho al mergear. Hoy las pantallas con datos reales muestran "Cargando…" (`components/common/query-state.tsx`) y después saltan de golpe. Reemplazarlo por skeletons con la forma real de cada pantalla, con `loading.tsx` donde corresponda. Las pantallas van en la checklist de la tarjeta; los módulos que todavía usan datos de ejemplo suman su skeleton cuando se conecten a la API. Está lista cuando ninguna pantalla con datos reales muestra "Cargando…".
- [ ] 🟢 **Detalles de señal lenta en el admin (prueba del 2026-12-10).** Después de crear un club, el botón vuelve a "Crear club…" mientras se abre la ficha (mostrar "Abriendo la ficha…"); el aviso "Datos guardados" tapa el título de la sección; en Inicio a 375 px las tarjetas saltan 16 px; el placeholder del buscador se corta a 320 px.
- [ ] 🟢 **Fase 2:** suscripciones y cobros (con factura de ARCA), ventas y comunicaciones.

## pelota-ya-diseno

- [ ] 🟡 **Corregir los datos de ejemplo de las 12 propuestas.** Dicen "martes 2/12", pero el 2/12/2026 es miércoles (usar "martes 1/12").
- [ ] 🟡 **`design-system/componentes.html`:** muestrario de los componentes de Pasto (lo pide la skill `/design-system`).
- [ ] 🔴 🧭 **Logo y marca de Pelota Ya**, que hace falta también para el registro en el INPI.
- [ ] 🟢 🧭 **Modo oscuro del panel**, para el encargado de noche.
