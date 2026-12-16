# Campana de notificaciones en el panel

## Objetivo

Que el encargado se entere de lo que pasó en el club **sin que él lo haya hecho** (entró una reserva, un jugador canceló, algo espera su respuesta) desde cualquier pantalla del panel, sin recorrer la agenda día por día.

## Cómo está hoy

- No hay endpoint de notificaciones. Lo que se consulta cada 30 segundos es la agenda del día abierto y `GET /clubs/:clubId/alerts` (ráfaga de reservas sospechosas y cantidad de pendientes), y solo con la Agenda abierta.
- Si entra una reserva para el sábado y el encargado está mirando hoy, no se entera. Lo mismo si un jugador cancela.
- Los pedidos de turno fijo se ven solo en "Turnos fijos", y las fechas que chocan, solo en el día que corresponde.

## Qué notificaciones se muestran

Regla: se notifica **lo que hizo un jugador o el sistema**. Lo que carga, cancela o bloquea el propio club no se notifica.

### Para resolver (arriba de todo, en color de aviso)

| # | Notificación | Texto de ejemplo | Al tocarla |
|---|---|---|---|
| 1 | Reserva que espera aprobación | "Juan Pérez espera tu aprobación · sáb 19/12, 21:00 · Cancha 1" | Agenda de ese día |
| 2 | Turno fijo que no se pudo agendar | "Los del laburo no tiene lugar el mar 22/12, 21:00 · Cancha 2" | Agenda de ese día |
| 3 | Pedido de turno fijo desde la web | "Ana Gómez quiere los martes a las 21:00 · Cancha 2" | Turnos fijos |

La 1 va primero porque vence: si nadie la aprueba hasta 2 horas antes del turno, se cancela sola.

### Novedades (debajo, de la más nueva a la más vieja; sin subtítulo en pantalla)

| # | Notificación | Texto de ejemplo | Al tocarla |
|---|---|---|---|
| 4 | El jugador canceló | "Juan Pérez canceló · hoy 21:00 · Cancha 1. El horario quedó libre" | Agenda de ese día |
| 5 | Reserva vencida sin aprobar | "Se canceló sola la reserva de Ana Gómez · hoy 20:00. Nadie la aprobó a tiempo" | Agenda de ese día |
| 6 | Reserva nueva desde la web | "Reserva nueva: Juan Pérez · vie 18/12, 20:00 · Cancha 1" | Agenda de ese día |

### Una sola notificación por reserva

Una reserva muestra siempre su último estado, así no se llena la campana:
- Si espera aprobación y además pide turno fijo, sale una sola (la de aprobación).
- Cuando se aprueba o se responde el pedido, pasa a "Reserva nueva", sin volver a contar como no vista.
- Si el jugador cancela, la cancelación reemplaza a la anterior y **sí** cuenta como nueva.
- Si la cancela el club, desaparece.

## Cómo funciona la campana

- **Viñeta:** roja con el número en blanco. Cuenta las que entraron después de la última vez que esa persona abrió la campana. Sin nuevas, no hay viñeta.
- **Abrir:** la viñeta se va y las notificaciones quedan. Las que eran nuevas se ven resaltadas mientras la campana sigue abierta.
- **Quitar una:** botón X en cada una. **Quitar todas:** botón "Eliminar todas" arriba.
- **Quitar no resuelve nada:** la reserva sigue pendiente y se sigue viendo en la Agenda o en Turnos fijos.
- **Duración:** se muestran las de los últimos 7 días, hasta 50.
- **Vacía:** "No tenés notificaciones. Acá te avisamos cuando entre o se cancele una reserva."
- **Actualización:** cada 30 segundos, en todas las pantallas del panel.

## Criterios de aceptación

- [ ] Entra una reserva web y, en 30 segundos como mucho, la campana suma 1 desde cualquier sección.
- [ ] Al abrir la campana la viñeta desaparece, y al recargar sigue sin aparecer.
- [ ] Si entra una reserva mientras la campana está abierta, se cuenta como nueva hasta que aparece en la lista.
- [ ] Una notificación quitada no vuelve al recargar ni en otro dispositivo de la misma persona.
- [ ] "Eliminar todas" vacía la lista; lo que entra después aparece normalmente.
- [ ] Lo que hace una persona con su campana no cambia la de otro encargado.
- [ ] Una reserva manual, un bloqueo o una cancelación del club no generan notificación.
- [ ] Un encargado nunca ve notificaciones de otro club.
- [ ] El día que se publica, nadie arranca con 50 notificaciones sin ver.
- [ ] Se usa con una mano a 320 y 375 px, con teclado y con lector de pantalla ("Notificaciones, 3 nuevas").

## Fuera de alcance

- Email, WhatsApp, push del navegador y sonido. El aviso por email sigue en `PENDIENTES.md`: la campana solo sirve con el panel abierto.
- Elegir qué notificaciones recibir.
- Aprobar o rechazar desde la campana: se toca y se resuelve donde ya se hace hoy.
- La alerta de ráfaga: sigue como cartel en la Agenda, que es donde se revisan y cancelan esas reservas.
- Fin del turno (ya están los Cronómetros), "no vino" y cambios del equipo.

## Supuestos tomados

- **Cada persona tiene su campana.** Si el encargado la abre, el dueño sigue viendo su número.
- La ven el dueño y los encargados. No muestra precios ni ingresos.

## Cambios por repo

### pelota-ya-api

**No se guarda una notificación por evento: se calculan al leer**, como ya hace `burst-alert.service.ts`. Todo está en la base (`bookings.created_at`, `cancelled_at`, `cancelled_by`, `cancel_reason`, `recurring_request` y `recurring_conflicts`). Así no hay que tocar el código de reservas ni puede perderse un evento. Solo se guarda lo propio de cada persona.

Migración:
- `club_members.notifications_seen_at` y `notifications_cleared_at`, `timestamptz NOT NULL DEFAULT now()` la primera y `NULL` la segunda.
- Tabla `notification_dismissals` (`member_id` con borrado en cascada, `key`, `created_at`, único por `member_id` + `key`).
- Índice en `bookings (club_id, cancelled_at)` para las cancelaciones. Para las nuevas ya existe `bookings_club_web_created_idx`.

Endpoints, en un módulo `notifications/` con `ClubAccessGuard`:

| Método y ruta | Entrada | Salida |
|---|---|---|
| `GET /clubs/:clubId/notifications` | – | `{ unread, items: [{ key, type, at, unread, customerName, courtName, startsAt }] }` |
| `POST /clubs/:clubId/notifications/seen` | `{ until }` | 204 |
| `POST /clubs/:clubId/notifications/dismiss` | `{ key }` | 204 |
| `POST /clubs/:clubId/notifications/clear` | `{ until }` | 204 |

- `type`: `pending_approval`, `recurring_conflict`, `recurring_request`, `customer_cancelled`, `approval_expired`, `new_booking`.
- `key`: `<id>:created`, `<id>:cancelled` o `<id>:conflict`. Se valida el formato.
- `until` es la fecha de la notificación más nueva que la persona tiene en pantalla, no la hora actual. Así no se da por vista una que entró en el medio. Nunca retrocede ni pasa de ahora.
- `customerName` es el nombre que escribió quien reservó (`submittedName`) o, si no hay, el guardado.

### pelota-ya-dashboard

- `lib/types/panel.ts` y `lib/services/panel.service.ts`: tipos y `notificationService`.
- `lib/notifications.ts`: texto, link y grupo de cada tipo, con test.
- `components/layout/notification-bell.tsx`: botón, viñeta y desplegable, con el `Popover` de `@base-ui/react`, que ya está instalado.
- **Compu:** la campana va arriba a la derecha del todo, en el mismo renglón que las flechas de la Agenda, y queda fija al bajar (pedido del 2026-12-16).
- Cada notificación termina con cuándo llegó ("Recibida hoy, 14:10"), en la hora del club (Buenos Aires por defecto). El texto va en negro y las novedades sin leer, sobre un verde algo más oscuro.
- **Celular:** hoy no hay barra superior y las 6 secciones de abajo ya ocupan todo el ancho. Se agrega una barra fina arriba, en todas las secciones, con el nombre del club y la campana. El nombre se saca del encabezado de la Agenda en el celular para no repetirlo.

### pelota-ya-frontend y pelota-ya-admin

Sin cambios.

## Orden de ejecución

1. **API, lectura:** migración, entidades y `GET`. Tests: cada tipo, una sola por reserva, nada de lo que hace el club, aislamiento entre clubes, 7 días y tope de 50.
2. **API, acciones:** `seen`, `dismiss` y `clear`. Tests: `until` no marca lo que entró después, quitar dos veces no falla, cada persona lo suyo.
3. **Panel, datos:** tipos, service y `lib/notifications.ts` con su test.
4. **Panel, campana:** desplegable, viñeta y ubicación en compu y celular.
5. **E2E** (`e2e/notificaciones.spec.ts`): entra una reserva, aparece la viñeta, abrir, recargar, quitar una, eliminar todas.
6. **Revisión:** `ui-tester`, `code-reviewer` y `security-reviewer`. Sumar la campana a `scripts/qa/` y actualizar `PENDIENTES.md` y Trello.

La API se publica antes que el panel.

## Riesgos

- **Precisión de las fechas:** Postgres guarda microsegundos y JavaScript milisegundos. Si se comparan en SQL, la última notificación vista seguiría contando como nueva. Se compara en milisegundos, con un test.
- **La barra del celular** cambia el alto de todas las pantallas y el margen superior en iPhone: hay que probarlas todas.
- **Más consultas:** una cada 30 segundos por panel abierto. TanStack Query la frena con la pestaña en segundo plano.
