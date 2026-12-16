# Bloquear varios días o varias canchas juntas (lluvia, feriado, vacaciones)

## Objetivo

Que el encargado cierre el club (o algunas canchas) un día entero, un rango de días o una franja horaria **en una sola carga**, vea qué turnos se caen, confirme, y avise a esos jugadores por WhatsApp. Hoy un día de lluvia son decenas de bloqueos de hasta 2 h, uno por cancha.

## Criterios de aceptación

1. Desde la Agenda, el encargado (dueño o staff) abre "Bloquear varios" y elige: canchas (por defecto todas), fecha desde y hasta (máx. 62 días), "Todo el día" (por defecto) o un horario desde–hasta, y un motivo (chips: Lluvia, Feriado, Vacaciones, Torneo, Mantenimiento, o texto libre).
2. Antes de guardar ve un resumen ("4 canchas · sáb 19/12 al lun 21/12 · todo el día") y la **lista de turnos activos que se cancelan** (web, manuales y de turnos fijos), con nombre, cancha, día y hora.
3. Si hay turnos afectados, el botón dice "Bloquear y cancelar N turnos" y pide confirmación ("Sí, bloquear"), igual que el resto del panel. Sin turnos afectados, bloquea directo.
4. Al confirmar, en una sola operación: se cancelan esos turnos (`cancelled_by = 'club'`) y se crea un bloqueo por cancha y por día, todos con el mismo `block_group_id`. Si mientras tanto entró un turno nuevo en el rango, no se guarda nada y se ve "Entró un turno nuevo en ese rango. Revisalo de nuevo." con la lista actualizada.
5. Después de bloquear se abre "Avisá a los jugadores" (la hoja que ya existe) con los turnos cancelados, agrupados por teléfono.
6. "Todo el día" de una cancha = su horario de ese día según sus franjas (incluida la parte después de medianoche). Los días que la cancha está cerrada no se crea nada.
7. En el detalle de un bloqueo del grupo, "Desbloquear" ofrece: "Solo esta cancha este día" o "Todo el bloqueo (4 canchas, 19/12 al 21/12)". Quitar el bloqueo no devuelve los turnos cancelados.
8. Los bloqueos se ven en la Agenda Día, Semana y Mes como cualquier bloqueo, y la web del jugador no ofrece esos horarios.
9. Funciona a 375 px y pasa el ui-tester.

## Fuera de alcance

- Volver a activar los turnos cancelados al quitar el bloqueo.
- Mandar el WhatsApp automáticamente: se usan los links de la hoja actual.
- Elegir días salteados en un calendario (solo rango continuo).
- Feriados nacionales precargados.
- Convertir los bloqueos sueltos que ya existen en grupos.

## Supuestos tomados (decididos sin preguntar)

- **Pueden usarlo dueño y staff**: la lluvia la resuelve el que está en el club.
- **Tope de 62 días** por carga (vacaciones de enero entran) y de 1000 bloqueos por carga.
- **Horario parcial que cruza medianoche** (ej. 18:00–02:00): se toma como en las franjas (`fin ≤ inicio` ⇒ termina al día siguiente).
- **Hoy**: el bloqueo arranca en el próximo múltiplo de 15 min desde ahora. Los turnos que **ya empezaron** no se cancelan: el bloqueo de esa cancha arranca cuando terminan.
- **Bloqueos que ya existen en el rango** se respetan: el nuevo cubre solo los huecos y no los cancela.
- **Turnos fijos**: las fechas ya agendadas del rango se cancelan como cualquier turno (el turno fijo sigue vigente). Las fechas que el job agenda más adelante, dentro del rango, chocan con el bloqueo y quedan como conflicto, igual que hoy.
- El bloqueo suelto de la hoja "Nuevo" (1 o 2 turnos) queda como está.

## Cambios por repo

### pelota-ya-api

- **Migración** `migrations/<ts>-BookingBlockGroup.ts`: `bookings.block_group_id uuid NULL` + índice parcial `(club_id, block_group_id) WHERE block_group_id IS NOT NULL`. Columna `blockGroupId` en `booking.entity.ts`.
- **Lógica pura** `src/bookings/core/block-range.ts`: a partir de las franjas de cada cancha, el rango de fechas, todo el día / horario, la zona del club y `now`, calcula las ventanas `{ courtId, date, startsAt, endsAt }`. Después les resta los bloqueos existentes y los turnos ya empezados. Sin base de datos, con tests.
- **Servicio** `src/bookings/block-range.service.ts` (archivo nuevo, para no inflar `panel-bookings.service.ts`):
  - `preview(club, input, now)` → `{ windows, affected: BookingView[], skippedClosedDays }`.
  - `create(club, userId, input, confirmCancelIds, now)`: una transacción con `pg_advisory_xact_lock` por club. Recalcula los afectados, y si no coinciden con `confirmCancelIds` responde 409 `BLOCK_PREVIEW_STALE`. Si coinciden, cancela, inserta los bloqueos con `block_group_id` y, ante 23P01, responde `SLOT_TAKEN` y hace rollback de todo.
  - `removeGroup(club, groupId, { courtId?, date? }, now)`: cancela los bloqueos activos del grupo (todo, o solo esa cancha y ese día).
- **Endpoints** (controller nuevo `src/panel/panel-blocks.controller.ts`, guard de miembro del club, `owner` y `staff`):
  - `POST /clubs/:clubId/blocks/preview` — body `BlockRangeDto { courtIds: uuid[1..], fromDate: 'AAAA-MM-DD', toDate, allDay: boolean, startTime?: 'HH:mm', endTime?: 'HH:mm', reason: string(2..80) }` → `{ windows: number, courts: number, days: number, affected: BookingView[] }`.
  - `POST /clubs/:clubId/blocks` — `BlockRangeDto & { confirmCancelIds: uuid[] }` → `{ groupId, created: number, cancelled: BookingView[] }`.
  - `POST /clubs/:clubId/blocks/:groupId/remove` — `{ courtId?: uuid, date?: 'AAAA-MM-DD' }` → `{ removed: number }`.
  - Errores: `BAD_RANGE` (hasta < desde, más de 62 días, horario sin desde/hasta), `PAST_DATE`, `NOTHING_TO_BLOCK` (todas las canchas cerradas esos días), `BLOCK_PREVIEW_STALE`, `SLOT_TAKEN`.
- **Vista**: `BookingView` suma `blockGroupId` y, para los bloqueos de un grupo, `blockGroup: { courts, fromDate, toDate }` para el texto de "Desbloquear".
- **Tests**: `block-range.spec.ts` (franja partida, cruce de medianoche, día cerrado, horario parcial, hoy a mitad del día, turno empezado, bloqueo existente) e integración en `test/int/block-range.int-spec.ts` (cancela y bloquea, 409 con preview vieja, rollback ante choque, quitar grupo entero y parcial, staff puede, otro club da 404, la disponibilidad pública no ofrece esos horarios).
- `docs/contrato-api.md` con los 3 endpoints. El mapa de acceso (pendiente) los suma cuando exista.

### pelota-ya-dashboard

- `lib/services/panel.service.ts`: `blocksService.preview / create / removeGroup` y sus tipos (`BookingView.blockGroupId`, `blockGroup`).
- `components/agenda/block-range-sheet.tsx` (nuevo, menos de 300 líneas; si crece, se separa `block-range-fields.tsx` y `block-range-review.tsx`):
  - Paso 1, formulario: chips de canchas con "Todas", desde/hasta, interruptor "Todo el día" con horario, y motivo en chips más texto libre.
  - Paso 2, "Revisá": resumen, lista de afectados y botón destructivo con confirmación. Si vuelve `BLOCK_PREVIEW_STALE`, recarga la lista y avisa.
  - Al terminar: `notify-cancelled.tsx` con los cancelados, e invalida las queries de la agenda.
- Entrada: botón "Bloquear varios" en el encabezado de la Agenda y link "¿Varios días o canchas?" en la pestaña Bloqueo de `new-booking-sheet.tsx`.
- `booking-detail.tsx`: si el bloqueo tiene `blockGroupId`, "Desbloquear" ofrece las dos opciones.
- E2E Playwright: bloquear un día con un turno web adentro → confirma → hoja de aviso → la agenda muestra los bloqueos → quitar todo el grupo.

### pelota-ya-frontend

- Sin cambios: la disponibilidad ya descuenta los bloqueos. Se verifica en el test de integración de la API.

## Orden de ejecución

1. **API: migración y entidad** (`block_group_id`). Verificación: `migration:run` y build en verde.
2. **API: `core/block-range.ts`** con sus tests unitarios. Es lo más delicado (zona horaria, medianoche, hoy).
3. **API: `BlockRangeService.preview`** + DTO + endpoint de preview + tests de integración del preview.
4. **API: `create`** transaccional con stale check y rollback + tests de integración.
5. **API: `removeGroup`** + `blockGroup` en la vista + tests + `docs/contrato-api.md`. PR de la API.
6. **Dashboard: service y tipos** (`/contrato-api`).
7. **Dashboard: `block-range-sheet` paso 1** y entradas desde la Agenda.
8. **Dashboard: paso 2** (revisar, confirmar, stale) y la hoja de aviso.
9. **Dashboard: desbloquear grupo** en `booking-detail.tsx`.
10. **E2E + ui-tester** (375 px, tablet, compu) + code-reviewer. PR del panel. Marcar en PENDIENTES.md y en Trello.

## Cambios respecto del plan (al implementar, 2026-12-15)

- **Entrada:** "Nuevo" → pestaña Bloqueo → "Bloquear varios días o canchas" (sirve igual en Día y en Semana). No se sumó un botón aparte en el encabezado de la Agenda.
- **"Solo esta cancha este día"** es el "Sí, desbloquear" que ya existía (quita ese bloqueo). "Quitar todo el bloqueo" aparece solo si al grupo le quedan 2 o más.
- **Resumen del grupo:** `GET /clubs/:clubId/blocks/:groupId` en vez de sumar `blockGroup` a cada reserva de la agenda (no se tocan las consultas de la agenda). La agenda solo trae `blockGroupId`.
- **Un turno web que entra entre la vista previa y el guardado** (choque con la constraint, 23P01) también responde `BLOCK_PREVIEW_STALE`: para el encargado es lo mismo, apareció un turno nuevo.
- La lista "Avisá a los jugadores" se extrajo de borrar cancha a `components/agenda/notify-players-sheet.tsx` y la usan los dos.

## Riesgos y preguntas abiertas

- **Conflictos de turnos fijos en vacaciones largas**: un bloqueo de enero generaría, a medida que el job avanza, un conflicto por cada turno fijo y por cada semana. Puede ser mucho ruido en el panel. Opción para más adelante: que el job marque esas fechas como "salteadas por bloqueo" en vez de conflicto. Por ahora queda como hoy.
- **Muchos turnos afectados**: la hoja de aviso con 40 jugadores es larga. Se agrupa por teléfono, pero conviene probarlo con datos reales de un sábado lleno.
- **Se cruza con "Avisar si una reserva o un bloqueo lejano choca con un turno fijo"** (Fermín, en proceso): coordinar para no tocar `recurring-clash-finder.ts` los dos a la vez.
- **Auditoría**: se cancela con `cancelled_by = 'club'` sin usuario. Cuando se haga "Auditoría de cancelaciones del club", este flujo también tiene que guardar `cancelled_by_user_id`.
