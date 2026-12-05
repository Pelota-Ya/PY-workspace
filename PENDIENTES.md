# Pendientes — Cancha Ya

Lista viva de lo que falta, por repo. Al terminar algo, marcalo `[x]` y anotá la fecha. Cada ítem tiene una etiqueta para su tarjeta de Trello (`scripts/trello-sync.mjs` en la raíz).

**Cómo escribir un ítem:** su texto pasa a ser la descripción de la tarjeta, así que se tiene que entender sin abrir este archivo. Contá qué pasa hoy, qué hay que hacer y cuándo está listo. Las tarjetas que ya existen se editan en Trello.

**Prioridad:**
- 🔴 Antes de salir con clubes reales.
- 🟡 MVP: los pilotos lo van a pedir.
- 🟢 Después del piloto.

**🧭 Decisión tuya:** necesita que lo decidan vos y tu socio antes de programarlo.

Última actualización: 2026-12-05. **El orden del primer MVP está en `MVP1.md`** (columna MVP1 de Trello).

---

## Workspace / infraestructura

- [x] 🔴 **Subir los repos a GitHub.** Hecho el 2026-11-30: repos privados en la organización `Cancha-Ya`: `CY-backend` (api), `CY-frontend`, `CY-dashboard` y `CY-admin`, con `main` y `develop`.
- [x] 🟡 **Versionar la raíz del workspace y `cancha-ya-diseno`.** Hecho el 2026-11-30: repo `Cancha-Ya/CY-workspace`, con `npm run setup` para clonar los repos de código y `npm run dev` para levantar todo.
- [ ] 🟡 🧭 **Proteger `main` y `develop` en GitHub** (PR obligatorio, sin push directo, y el check **CI** en verde para mergear) y darle acceso a tu socio. **Bloqueado:** la organización está en el plan Free y GitHub no permite proteger ramas de repos privados. Hace falta pasar a **GitHub Team** (USD 4 por usuario por mes).
- [x] 🔴 **CI con GitHub Actions** en cada repo: lint, typecheck, tests y build con Node 24. En la API, también los tests de integración con un servicio de Postgres. Hecho el 2026-12-01 (PR #1 de cada repo, en `develop` y `main`). La API además prueba que las migraciones se puedan revertir. El lint de la API se sumó el 2026-12-05 (CY-backend#8).
- [ ] 🔴 **Deploy:**
  - Frontend, dashboard y admin en Vercel.
  - La API en Railway, Render o App Runner, **en el mismo dominio** (`api.canchaya.com.ar`, no `*.up.railway.app`), porque si no la cookie de sesión no viaja.
  - Postgres gestionado en São Paulo.
  - Bases separadas para preview y producción.
  - **Cookies entre subdominios:** la sesión la guarda `api.canchaya.com.ar`, y el panel y el admin no la ven desde `panel.` y `admin.`: el login queda en bucle. En local no se nota. Resolverlo junto con un `ADMIN_ORIGINS` aparte, para que solo el admin pueda llamar a `/admin/**`.
  - **Turnstile real:** crear el sitio en Cloudflare (cuenta gratis). En la API, `TURNSTILE_SECRET_KEY` con la clave real y `TURNSTILE_ALLOWED_HOSTNAMES=canchaya.com.ar`. En el frontend, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. La API no arranca en producción con la clave de prueba.
- [ ] 🔴 🧭 **Elegir los clubes piloto y relevar sus datos.** Visitar clubes, mostrarles la app y cerrar 2 o 3 que la prueben gratis unos 3 meses. De cada uno: canchas, duración del turno, horarios, precios por franja, turnos fijos actuales, política de cancelación, quién atiende el WhatsApp y con qué celular. Guion en la skill `/investigacion-ux`.
- [ ] 🔴 **Prueba completa con celulares reales.** En el entorno de prueba publicado (no en local), con un Android y un iPhone: reservar desde un link de WhatsApp, cancelar, cargar un turno por teléfono, bloquear por lluvia, crear un turno fijo y recibir el aviso. Anotar cada problema como tarea.
- [ ] 🔴 **Backups de la base y aviso si algo se cae.** Backup diario automático y una restauración probada de verdad. Monitoreo de `/health` con aviso al celular, y registro de errores de la API y las webs (por ejemplo Sentry), sin datos personales.
- [ ] 🔴 **Cargar los clubes piloto y acompañar la primera semana.** Dar de alta cada club, cargar canchas, precios y turnos fijos con el encargado al lado, dejar el link en la respuesta automática de WhatsApp Business y hablar con el club todos los días de la primera semana.
- [ ] 🔴 **Cargar el WhatsApp del equipo en el panel al deployar.** El "Escribinos" del login del panel ("¿Te olvidaste la contraseña?") y el de "tu usuario no tiene ningún club" ya son links a WhatsApp con el mensaje escrito, pero leen `NEXT_PUBLIC_SUPPORT_WHATSAPP` y hoy está vacía, así que se ven como texto. Al deployar el dashboard: elegir el número del equipo (con código de país, ej. `+5491123456789`) y cargarlo en Vercel para preview y producción. Está listo cuando en producción "Escribinos" abre WhatsApp con el número del equipo.
- [ ] 🔴 **Dominio `canchaya.com.ar`** y subdominios (`panel.`, `api.`, `admin.`).
- [ ] 🔴 🧭 **Registrar la marca en el INPI** antes de mostrar la app en público (mixta, clases 42 y 9).
- [ ] 🟡 **Que tu socio instale lo necesario en su máquina:** Node 24 (`nvm use 24`), `npm install -g @upstash/context7-mcp` y Docker Desktop.
- [ ] 🟢 **E2E en cada repo:** los recorridos completos del jugador y del encargado hoy son scripts sueltos de prueba. Pasarlos a `e2e/` con Playwright (skill `/e2e-playwright`). Incluir el recorrido del freno al acaparamiento (tope, pendiente, aprobar, bloquear, ráfaga). Hoy se prueba con un script suelto que crea un usuario dueño temporal en la base local.
- [ ] 🟢 **`npm run build` en un repo con `npm run dev` corriendo rompe el servidor de desarrollo:** comparten la carpeta `.next`. Para builds locales, usar otra carpeta (`distDir` por variable de entorno) o parar el dev antes. Si pasa, se arregla parando el dev, borrando `.next` y levantándolo de nuevo.

## cancha-ya-api

### Seguridad (señalado en la revisión del 2026-11-30)

- [x] 🔴 **Freno al acaparamiento de turnos.** Hoy alguien con números de teléfono al azar puede llenar las canchas de un club con reservas falsas. Decidido el 2026-12-01, plan en `docs/planes/2026-12-01-freno-acaparamiento.md`:
  - Niveles de confianza por número: nuevo 2, conocido 7, de confianza sin tope. Configurables por club.
  - Strikes por "no vino"; 2 en 90 días bloquean el número para la web.
  - Modo opcional "aprobar números nuevos".
  - Turnstile invisible.
  - Alerta de ráfaga en el panel, con cancelación del lote.
  Incluye también "Estados después del turno" (API) y "Marcar no vino" (dashboard).
  **Hecho y mergeado en `develop` el 2026-12-01** (CY-backend#2 y #3, CY-frontend#2, CY-dashboard#2).
- [ ] 🔴 **TRUST_PROXY_HOPS** en el hosting (Railway y Render suelen ser 1). Sin esto, el límite de intentos bloquea a todos a la vez.
- [ ] 🟡 **Cerrar la sesión de verdad al hacer logout:** agregar `session_version` en `users`, incluirla en el JWT e incrementarla en el logout. Sumar un bloqueo por cuenta después de varios intentos fallidos de login.
- [x] 🟡 **Guardar en cada reserva el nombre que escribió el jugador (snapshot).** Hecho el 2026-12-01 con el freno al acaparamiento: `bookings.submitted_name`, el jugador ve ese nombre y el panel marca `nameMismatch`.
- [ ] 🟡 🧭 **Verificar el teléfono del jugador** con un código por SMS o WhatsApp. Tiene costo por mensaje. Sube de prioridad con los strikes: hoy alguien puede reservar con el número de otro, faltar dos veces y dejarlo bloqueado para la web. `nameMismatch` ayuda al encargado a darse cuenta, pero no lo evita.
- [ ] 🟡 **Tope de reservas web por IP y por club.** Con números inventados (2 reservas cada uno) y un servicio que resuelve captchas, se puede seguir acaparando. La alerta de ráfaga avisa pero no frena. Opción: guardar un hash de la IP en la reserva y contarlo en la misma transacción, o activar "aprobar números nuevos" solo mientras haya una ráfaga sin revisar.
- [ ] 🟡 **Auditoría de cancelaciones del club:** guardar `cancelled_by_user_id` en cancelaciones del panel, rechazos y cancelación en lote (hoy solo queda `cancelled_by = 'club'`).
- [ ] 🟢 **Alerta cuando Turnstile no responde.** Si Cloudflare se cae, las reservas pasan sin captcha (a propósito) y solo queda un warning en los logs. Sumar una métrica o aviso cuando pase seguido.
- [ ] 🟢 **No loguear `/public/bookings/*`** cuando se agregue el logging de requests (el token va en la URL).

### Producto (MVP)

- [x] 🔴 **Alta de clubes desde el admin.** Decidido el 2026-12-02: se completa en el celular durante la visita de venta. Datos, dueño, canchas, horarios y precios; editar, suspender y dar de baja. **Hecho y mergeado en `develop` entre el 2026-12-02 y el 2026-12-04** (CY-backend#4 y #7, CY-admin#2, #3 y #4). Con el club suspendido, la web del jugador muestra una pantalla de "club pausado" con el WhatsApp del club (CY-frontend#5).
- [ ] 🔴 **Link para que el dueño cree o cambie su contraseña.** Hoy la escribe en el celular del vendedor, y si se la olvida no hay forma de recuperarla (el login dice "Escribinos y te la reseteamos"). Mandarle por WhatsApp un link de un solo uso: la elige en su teléfono y queda adentro de su panel.
- [x] 🟡 **Alta, baja y edición de canchas y franjas de precio**, solo para el dueño. Hecho el 2026-12-05 (CY-backend#9): `POST` y `PUT /clubs/:clubId/courts`, con las franjas dentro de la cancha. Para dar de baja una cancha se la desactiva. Rechaza franjas que se pisan el mismo día (`SCHEDULE_OVERLAP`). Si al achicar el horario quedan reservas afuera, responde 409 `BOOKINGS_OUTSIDE_SCHEDULE` hasta que el dueño confirme; esas reservas conservan su precio. La edición de canchas que usaba el admin pasó a un `CourtEditorService` compartido.
- [ ] 🟡 **Alta, baja y edición de turnos fijos:** crear, pausar, dar de baja y saltear una fecha. Endpoint para marcar un conflicto como resuelto.
- [ ] 🟡 **Aviso al club cuando entra una reserva web.** Email al principio y WhatsApp más adelante (módulo `notifications/`).
- [ ] 🟡 **Equipo del club:** invitar encargados (rol `staff`) y resetear contraseñas.
- [ ] 🟡 **Clientes del club:** lista con búsqueda, historial y faltazos.
- [x] 🟡 **Estados después del turno:** marcar "no vino" y un job que pase a `completed` los turnos jugados. Hecho en la API el 2026-12-01 (freno al acaparamiento).
- [ ] 🟢 **Recordatorio al jugador** 2 h antes del turno.
- [ ] 🟢 **Rutas `/admin/**`** para cancha-ya-admin: `PlatformRoleGuard`, 2FA y `admin_audit_log` (detalle en `cancha-ya-admin/FUNCIONALIDADES.md`).
- [ ] 🟢 **Fase 2:** seña con Mercado Pago (skill `/mercado-pago`).

### Técnico

- [x] 🔴 **ESLint en la API.** Hecho el 2026-12-05 (CY-backend#8): `eslint.config.mjs` con las reglas de `typescript-eslint` que usan los tipos, `npm run lint` y el paso Lint en CI.
- [ ] 🟡 **Test del mapa de acceso** (`auth/tests/access-map.spec.ts`): lista cada ruta con quién puede entrar y falla si alguien abre o cierra una sin querer (skill `/endpoint-seguro`). Incluir las rutas nuevas del freno al acaparamiento: `settings/web-bookings` solo dueño y `customers/:id/trust` con `trust`/`reset` solo dueño (hoy se prueban a nivel de servicio, no por HTTP con un usuario staff).
- [ ] 🟡 **Dockerfile** para el deploy y que las migraciones corran en el pipeline (nunca a mano en producción).

## cancha-ya-frontend (jugador)

- [ ] 🔴 **Pulir la web del jugador antes del piloto.** Encontrado probando el 2026-12-02:
  - Un horario libre que empieza en menos de 30 minutos dice "Ocupado". Tiene que decir que se reserva llamando al club.
  - En la portada, "¿Tenés un club? Escribinos para sumarlo" no es un link.
  - No hay página de error propia. El ícono provisorio (`app/icon.svg`) ya está desde el 2026-12-04 (CY-frontend#3); falta el definitivo cuando haya logo.
- [ ] 🔴 🧭 **Política de privacidad y términos.** Pedimos nombre y celular, así que hace falta decir para qué se usan, quién los ve y cómo pedir que se borren (Ley 25.326). Página propia y link al confirmar el turno. Consultar con alguien que sepa si hay que inscribir la base de datos en la AAIP.
- [ ] 🟡 **PWA:** manifest, íconos y service worker, y ofrecer "instalar" después de la primera reserva (skill `/pwa`).
- [ ] 🟡 **Preview del link en WhatsApp:** imagen Open Graph dinámica por club y datos estructurados JSON-LD (skill `/link-whatsapp`).
- [ ] 🟡 **"Mis turnos":** que el jugador vea sus reservas guardadas en el navegador sin buscar el link.
- [x] 🟡 **Captcha al reservar (Turnstile invisible) y estado "esperando confirmación del club".** Hecho el 2026-12-01 (CY-frontend#2).
- [ ] 🟢 **CSP completa.** Hoy solo están `frame-ancestors`, `nosniff` y `Referrer-Policy`.
- [ ] 🟢 **Métricas del embudo** (vio el club → eligió horario → reservó), sin datos personales.
- [ ] 🟢 **Fase 3:** buscador entre clubes con mapa.

## cancha-ya-dashboard (club)

- [ ] 🔴 **Avisarle al jugador cuando el club cancela su turno.** Hoy el turno se cancela y nadie le avisa: se presenta igual. Después de cancelar (o rechazar), ofrecer "Avisarle por WhatsApp" con el mensaje ya escrito. No tiene costo.
- [ ] 🔴 **Bloquear todo el día o varias canchas juntas (lluvia).** Hoy un bloqueo dura 2 horas como máximo y es de una sola cancha: un día de lluvia son decenas de cargas. Elegir canchas y rango (o "todo el día") y, si ya hay turnos, mostrarlos para cancelarlos y avisar. Toca también la API.
- [ ] 🟡 **Contador del turno en juego.** Los turnos casi nunca empiezan a la hora: arrancan 5, 10 o 15 minutos tarde, y hoy el encargado no tiene cómo saber cuándo se termina el tiempo de cada cancha.
  **Qué hay que hacer:**
  - En la agenda del día, cada turno tiene un botón "Empezó". El encargado lo toca cuando los jugadores entran a la cancha.
  - Arranca un contador con la duración del turno (60, 90… minutos), contada desde ese momento y no desde la hora reservada. Se ve en la tarjeta del turno: "Faltan 23 min".
  - La hora real de inicio se guarda en la reserva (la API necesita un campo nuevo y un endpoint para marcarla). Así el contador sigue igual si se recarga la página o se abre en otro dispositivo, y a futuro sirve para medir cuánto se atrasan los turnos.
  - Se puede corregir si se tocó sin querer.
  - Se ve bien en el celular, que es donde lo mira el encargado.
  **Está lista cuando** el encargado toca "Empezó" a las 21:12 en un turno de 60 minutos, y el contador marca el final a las 22:12, aunque recargue la página.
  **A decidir entre los dos:** qué pasa si el turno que sigue en esa cancha ya está por empezar. ¿El contador avisa que se pisa con el próximo, o se juega igual el tiempo completo?
  **Después (no entra en esta tarjeta):** cuando el contador llega a cero, sonar por el parlante de la computadora y mostrar una notificación del sistema ("Cancha 2: terminó el turno"). Necesita que el navegador dé permiso para notificar y que el panel esté abierto.
- [x] 🔴 **Pulir el panel antes del piloto.** Hecho el 2026-12-05 (rama `fix/panel-pilot-polish` de CY-dashboard):
  - En "Nuevo", el precio se precarga de la franja al elegir la hora, la cancha o el día, salvo que el encargado lo haya escrito a mano.
  - Botón "Ver canceladas (n)" en la agenda, con la marca "Cancelado" en la tarjeta y en el detalle.
  - "Clientes" salió del menú y se borró la página "Próximamente" hasta que exista la pantalla.
  - "Escribinos" es un link a WhatsApp (falta cargar el número al deployar, ítem de Workspace) y el resumen dice "1 turno".
- [ ] 🔴 **El precio del turno manual se guarda mal con punto de miles.** Hoy, si el encargado escribe "38.000" en el precio de "Nuevo", se guarda $38. Si escribe algo inválido ("-500", "abc"), "Guardar turno" no hace nada y no muestra ningún mensaje, porque el formulario no muestra el error del precio. Hay que aceptar el punto de miles, mostrar el error debajo del campo y sumar tests del esquema (`lib/schemas/booking.ts` y `new-booking-sheet.tsx`). Está listo cuando "38.000" guarda $38.000 y "-500" muestra el error. Encontrado por el ui-tester el 2026-12-05.
- [ ] 🟡 **Contraste de los toasts del panel.** Los avisos de sonner ("Turno guardado" y los demás) son verde sobre verde claro y no llegan al contraste AA (lo marca axe). Ajustar los colores del `Toaster` con los tokens de Pasto. Está listo cuando axe no marca los toasts.
- [ ] 🟢 **Mover un turno** de hora o de cancha sin cancelarlo y cargarlo de nuevo.
- [x] 🔴 **Botón "Cerrar sesión".** Hecho el 2026-12-05 (CY-dashboard#5): está en la barra lateral en la compu, en "Tu club" en el celular y en la pantalla de "No tenés acceso". Cerrar la sesión de verdad del lado del servidor sigue pendiente en la API (`session_version`).
- [ ] 🟡 **Pantalla de turnos fijos** (hoy dice "Próximamente"): lista por día, alta con vista previa de las próximas 4 fechas y resolución de conflictos (skill `/turnos-fijos-ui`).
- [ ] 🟡 **Pantalla de clientes** (hoy no hay ruta ni ítem en el menú; al hacerla, volver a sumarla al menú y a `scripts/qa/crawl.mjs`): búsqueda, historial y llamar o escribir por WhatsApp.
- [x] 🟡 **Editar canchas y precios.** Hecho el 2026-12-05 (CY-dashboard#6 y #7). En la pantalla Club, el dueño puede agregar o editar una cancha, con sus franjas y precios, y desactivarla. Antes de guardar, el panel pide confirmar si hay precios en $0 o si quedan reservas fuera del nuevo horario. El staff solo puede verlas.
- [x] 🟡 **Marcar "no vino"** desde el detalle del turno, más todo el freno al acaparamiento del lado del panel. Hecho el 2026-12-01 (CY-dashboard#2). El resumen del día ya cuenta los turnos `completed`.
- [x] 🟡 **Selector de club** para usuarios que manejan más de un club. Hecho el 2026-12-04 (CY-dashboard#4): página `/clubes`, y se recuerda el último club que se usó.
- [ ] 🟢 **Vista semana / grilla canchas × horas en desktop** (skill `/agenda-grilla`).
- [ ] 🟢 **Resumen y métricas del club** (skill `/metricas-club`).
- [ ] 🟢 **Equipo del club:** invitar encargados, solo para el dueño.
- [ ] 🟢 **CSP completa.**

## cancha-ya-admin (backoffice del equipo)

- [ ] 🟡 **Conectar con la API real.** Login, Inicio y Clubes ya usan datos reales, mergeados en `develop` el 2026-12-02 (CY-admin#2). Faltan los demás módulos (soporte, auditoría, sistema).
- [ ] 🔴 **2FA obligatorio para entrar al admin (TOTP), antes del deploy.** El admin entra solo con email y contraseña, para probar en local. **Entra en el MVP 1** porque el admin se usa en las visitas a los clubes. **No se despliega el admin sin esto:** ve datos de todos los clubes y jugadores. Código de 6 dígitos de una app (Google Authenticator o similar), con QR para configurarlo la primera vez, códigos de respaldo y "cerrar todas las sesiones". Toca la API (`/admin/auth`) y la pantalla de login del admin.
- [ ] 🟡 **Módulos del MVP:** alta asistida de un club, soporte (buscar reservas, "entrar como el club"), auditoría, sistema y configuración. Detalle y orden en `cancha-ya-admin/FUNCIONALIDADES.md`.
- [ ] 🟢 **Fase 2:** suscripciones y cobros (con factura de ARCA), ventas y comunicaciones.

## cancha-ya-diseno

- [ ] 🟡 **Corregir los datos de ejemplo de las 12 propuestas.** Dicen "martes 2/12", pero el 2/12/2026 es miércoles (usar "martes 1/12").
- [ ] 🟡 **`design-system/componentes.html`:** muestrario de los componentes de Pasto (lo pide la skill `/design-system`).
- [ ] 🔴 🧭 **Logo y marca de Cancha Ya**, que hace falta también para el registro en el INPI.
- [ ] 🟢 🧭 **Modo oscuro del panel**, para el encargado de noche.
