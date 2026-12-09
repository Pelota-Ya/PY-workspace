# Pedir un turno fijo desde la web del jugador

Tarjeta: https://trello.com/c/lqvBeR8u

## Objetivo

Que el jugador que quiere "todos los martes a las 21" lo pida desde el link del club en lugar de escribir por WhatsApp, y que el encargado lo convierta en turno fijo con un toque.

## Criterios de aceptación

1. Al reservar en la web, el jugador puede tildar **"Quiero este horario todas las semanas"**. La reserva de esa fecha se hace igual que hoy (mismos topes, captcha y aprobación de números nuevos).
2. Al confirmar, el jugador ve que **su primera fecha quedó reservada y que el turno fijo lo tiene que confirmar el club**, y que le van a avisar por WhatsApp.
3. La página de su reserva muestra el estado del pedido: **pendiente**, **aprobado** o **no aprobado**.
4. El encargado ve los pedidos pendientes en **Turnos fijos** (sección "Pedidos") y en el **detalle del turno** en la agenda (marca "Pide turno fijo").
5. **"Hacerlo fijo"** crea el turno fijo (misma cancha, día, hora y duración, desde esa fecha, precio de la franja) con las reglas del alta del panel. Si alguna fecha futura choca, **no se crea** y se muestra con qué choca. La reserva del pedido pasa a ser la primera fecha del turno fijo (no se duplica). Si la reserva estaba pendiente de aprobación, queda aprobada.
6. **"No"** marca el pedido como no aprobado. La reserva de esa fecha sigue en pie.
7. Después de aprobar o rechazar, el panel ofrece **"Avisarle por WhatsApp"** con el mensaje ya escrito.
8. Si el jugador cancela la reserva, o el club la cancela o la rechaza, el pedido deja de estar pendiente.

## Fuera de alcance

- Pedir un turno fijo sin reservar ninguna fecha.
- Aprobación automática (siempre aprueba el club).
- Elegir fecha de fin o precio desde la web.
- Avisos automáticos (email, WhatsApp de la API): el aviso lo manda el encargado desde su WhatsApp.

## Supuestos tomados

- "Aviso de confirmación al jugador" = el mensaje al confirmar la reserva que dice que el turno fijo lo confirma el club (criterio 2).
- El pedido vive en la reserva (columna nueva), no en una tabla aparte: siempre nace de una reserva web.
- El turno fijo arranca el día de esa reserva, sin fecha de fin y con el precio de la franja.
- No se puede pedir turno fijo desde un horario que la API ya no deja reservar (los mismos topes de hoy).

## Cambios por repo

### cancha-ya-api

- **Migración:** `bookings.recurring_request varchar NULL CHECK (IN ('pending','approved','rejected'))`. Índice parcial por `club_id` donde `recurring_request = 'pending'`.
- **Público:** `CreatePublicBookingDto.wantsRecurring?: boolean` → `recurringRequest = 'pending'`. La vista de la reserva del jugador (`GET /public/bookings/:token`) suma `recurringRequest`.
- **Panel:**
  - `PanelBooking.recurringRequest`.
  - `GET /clubs/:clubId/recurring-requests` → reservas futuras y activas con pedido pendiente (`PanelBooking[]`).
  - `POST /clubs/:clubId/bookings/:bookingId/recurring-request/approve` → crea el turno fijo desde la reserva (reusa `RecurringBookingsService`: chequeo de choques excluyendo esa reserva, la vincula como primera fecha, aprueba si estaba pendiente) → `{ booking: PanelBooking, recurringBooking: RecurringBookingView }`. Errores: `RECURRING_CLASH` (409), `NOT_PENDING` (409), `NOT_FOUND`.
  - `POST /clubs/:clubId/bookings/:bookingId/recurring-request/reject` → `PanelBooking`.
- Al cancelar o rechazar una reserva con pedido pendiente → `rejected`.
- **Tests:** integración por HTTP (pedido, aprobar, choque, rechazar, cancelar, otro club → 404) y unitarios del armado de la regla desde la reserva (día y hora en la zona del club, madrugada).
- `docs/contrato-api.md`.

### cancha-ya-frontend

- Checkbox "Quiero este horario todas las semanas" en el formulario de datos, con una línea que explica que lo confirma el club.
- Pantalla de reserva confirmada: mensaje del pedido pendiente.
- Página de la reserva: estado del pedido.
- Tipos y service del contrato.

### cancha-ya-dashboard

- Turnos fijos: sección "Pedidos" arriba, con "Hacerlo fijo" / "No" y después "Avisarle por WhatsApp".
- Detalle del turno en la agenda: marca "Pide turno fijo" y los mismos botones.
- Aviso en la agenda si hay pedidos pendientes (link a Turnos fijos).
- Mensajes de WhatsApp de aprobado y no aprobado en `lib/whatsapp.ts` (con tests).

## Orden de ejecución

1. API: migración + entidad + `wantsRecurring` en la reserva pública + vista del jugador. Test de integración del pedido.
2. API: armar la regla desde la reserva (función pura + test) y `approve` reusando el alta, con choques que excluyen la reserva. Tests de integración.
3. API: `reject`, el listado de pedidos y el pedido que se cae al cancelar o rechazar. Tests. Contrato.
4. Frontend: checkbox, confirmación y estado en la reserva. Tests del esquema.
5. Dashboard: sección Pedidos, detalle en la agenda, WhatsApp. Tests de `lib`.
6. `ui-tester` en frontend y dashboard, `code-reviewer` y `security-reviewer` (ruta pública nueva).

## Riesgos / preguntas abiertas

- Fermín tiene en curso "Hide court names when the club assigns the court" en el frontend, en el mismo flujo de reserva: coordinar para no pisarse en el formulario de datos.
- Un número nuevo que reserva con aprobación pendiente y pide fijo: aprobar el fijo también aprueba la reserva (criterio 5). Rechazar la reserva rechaza el pedido.
