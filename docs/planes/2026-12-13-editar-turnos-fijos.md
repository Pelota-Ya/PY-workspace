# Editar turnos fijos, elegir qué semanas del mes y mover una sola fecha

## Objetivo

Que el encargado pueda, desde el celular o la compu y sin dar de baja nada:
- cambiar el día, la hora, la cancha, la duración, el cliente o el precio de un turno fijo, desde la fecha que elija;
- elegir qué semanas del mes se repite ("los dos primeros lunes", "los tres primeros jueves");
- mover una sola fecha ("este lunes vienen a las 22").

Hoy, para cualquiera de esas cosas tiene que dar de baja el turno fijo, crearlo de nuevo y avisarle al cliente.

## Cómo está hoy

- **API:** `PATCH /clubs/:clubId/recurring-bookings/:id` ya edita día, hora, duración, cancha, cliente, nombre y precio. Lo hace `recurring-editor.service.ts`, que reagenda las fechas futuras con las mismas reglas que el alta. **Ningún cliente lo usa todavía.**
- **Regla:** `recurring_bookings` repite solo "todas las semanas" (`dayOfWeek`). Todo sale de `occurrencesBetween()` en `occurrences.ts`, que usan el job, el buscador de choques, el reagendado y saltear una fecha.
- **Fechas guardadas:** cada fecha es una fila de `bookings` y se identifica por el índice único `(recurring_booking_id, starts_at)`. Si una fecha se mueve de hora, el job ve libre la hora original y la vuelve a agendar. Por eso hace falta una columna nueva para mover fechas sueltas (ver el paso 4).
- **Panel:** la pantalla `/turnos-fijos` tiene lista, calendario, detalle (próximas fechas, saltear, dar de baja) y alta (`recurring-sheet.tsx`, 307 líneas). No tiene editar.

## Referencias de UX

Lo copiamos de Google Calendar y Outlook, que la mayoría de los encargados ya usa en el celular:
- **"Se repite"** con resumen en lenguaje común ("Todos los lunes", "1º y 2º lunes de cada mes").
- **"Esta fecha / Esta y las siguientes"** al cambiar algo de una serie.

Los sistemas de canchas que encontramos (ArenaPro, Anolla, CourtReserve) tienen turnos fijos, pero no muestran cómo se editan. Por eso no tomamos nada de ellos.

## Cómo se ve en el panel

**Detalle del turno fijo** (el sheet que ya existe):
- Botón **"Editar"** arriba.
- En cada próxima fecha, un menú (⋯) con **"Cambiar solo esta fecha"** y **"Saltear esta fecha"**. Saltear ya existe.

**Editar** (mismo formulario que el alta, con los datos cargados):

```
Cliente        [Juan Pérez · 11 2345-6789]
Cancha         [Cancha 1 ▾]
Día            (Lu)(Ma)(Mi)(Ju)(Vi)(Sá)(Do)
Hora           [21:00]   Duración [60 min ▾]

¿Qué lunes del mes?
               (1º)(2º)(3º)(4º)(5º)        ← todos marcados por defecto
               "Todos los lunes"            ← resumen que cambia en vivo
               "1º y 2º lunes de cada mes"
               "El 5º lunes solo existe algunos meses"  (ayuda chica, si el 5º está marcado y otros no)

Precio         (•) El de la franja  ( ) Fijo [$____]
Nombre         [Los del laburo]

── si cambió día, hora, cancha, duración o semanas ──
¿Desde cuándo?  [lun 5/1 ▾]   ← por defecto, la próxima fecha
Próximas fechas con el cambio:
  lun 5/1 22:00   ✓ libre
  lun 12/1 22:00  ⚠ ocupado por Reserva web (Martín)   → no deja guardar, como el alta
  lun 29/12 21:00 queda como estaba (antes del cambio)

[ Guardar cambios ]   ← fijo abajo en el celular
```

Al guardar, pide confirmación si hay fechas agendadas que cambian: "Desde el lun 5/1 pasa a las 22:00. Se mueven 3 fechas. ¿Avisarle a Juan?". Ofrece el link de WhatsApp con el mensaje ya escrito, que reusa el helper que ya existe.

**Cambiar solo esta fecha:** un sheet chico con cancha, hora y duración, que muestra si queda libre. Esa fecha queda marcada **"Movida"** en la agenda y en el detalle. La seguís pudiendo saltear o volver a mover.

**Responsive:** se usa el `Sheet` que ya existe (de abajo en el celular, al costado en la compu). Chips de 44 px como mínimo, botón principal fijo abajo en el celular. Se prueba a 360, 390, 768 y 1280 px.

## Criterios de aceptación

1. Desde el detalle de un turno fijo se puede editar cliente, cancha, día, hora, duración, precio, nombre y semanas del mes, en el celular y en la compu.
2. El campo de semanas del mes viene con todas las semanas marcadas ("Todos los lunes"). Marcando 1º y 2º, el turno fijo agenda solo el primer y el segundo lunes de cada mes. Se verifica en el calendario y en la agenda de los próximos 2 meses.
3. Un cambio de horario "desde el lun 5/1" no toca las fechas anteriores. Desde el 5/1 aparecen con el horario nuevo y las fechas viejas de esos días se cancelan.
4. Si alguna fecha nueva choca con otra reserva o un bloqueo, no se guarda nada y se muestra cuál choca, igual que en el alta.
5. "Cambiar solo esta fecha" mueve esa fecha y nada más. El job de la noche **no** vuelve a agendar la hora original.
6. Una fecha movida o salteada se respeta si después se edita la serie (ver supuesto 4).
7. Los turnos fijos que ya existen siguen funcionando igual ("todas las semanas"), sin que nadie toque nada.
8. Hay tests de las reglas nuevas (n-ésimo día del mes, editar desde una fecha, mover una fecha) y un E2E del panel en tamaño celular.

## Fuera de alcance

- Cada 2 semanas (quincenal).
- Varios días en un mismo turno fijo ("lunes y miércoles"): se siguen creando dos.
- Fechas totalmente sueltas elegidas en un calendario: eso es carga manual.
- Que el jugador edite su turno fijo desde la web.
- Avisos automáticos al jugador: el club le escribe con el link de WhatsApp.

## Supuestos tomados (corregime si alguno no va)

1. "Semanas del mes" = **el n-ésimo día de esa semana en el mes**: "1º lunes" es el primer lunes, aunque caiga el 7. Es lo que hace Google Calendar y lo más fácil de explicar.
2. Hay **5 opciones (1º a 5º)**: el 5º lunes existe en algunos meses. "Por defecto las 4 semanas" lo interpreto como **todas marcadas = todas las semanas**, incluido el 5º lunes cuando lo hay. Si no, "todos los lunes" se salteaba uno cada tanto sin que nadie lo note.
3. "Desde cuándo" por defecto es la próxima fecha que le toca. Por dentro, editar desde una fecha futura **cierra la regla vieja el día anterior y crea una nueva desde esa fecha**, como el "esta y las siguientes" de Google. Así las fechas del medio no se agendan con el horario equivocado. En el panel se ve como un solo turno fijo editado.
4. Al editar la serie, las fechas **movidas** y **salteadas** quedan como están: el encargado ya lo arregló con el cliente. Google las pisa, pero acá eso cancelaría arreglos hechos por teléfono. El resumen previo lo muestra ("lun 12/1 · movida, queda como está").
5. El pedido de turno fijo desde la web sigue creando "todas las semanas". El encargado lo ajusta después con Editar.

## Cambios por repo

### pelota-ya-api

- **Migración** (con `down`):
  - `recurring_bookings.weeks_of_month smallint[] NOT NULL DEFAULT '{1,2,3,4,5}'`, con un check de valores entre 1 y 5, sin repetidos y sin quedar vacío.
  - `bookings.occurrence_date date NULL`: el día de la regla al que corresponde la fila. Se completa en las filas con `recurring_booking_id` usando la fecha local de `starts_at` en la zona del club.
  - El índice único pasa a `(recurring_booking_id, occurrence_date)`.
- **Núcleo puro:**
  - `occurrences.ts`: `RecurringRule` suma `weeksOfMonth` y filtra con `Math.ceil(díaDelMes / 7)`.
  - `core/reschedule.ts`: `planReschedule` recibe `fromDate` y no toca las fechas movidas ni las salteadas.
  - Función nueva `splitRule(rule, fromDate)`.
- **Servicios:**
  - `recurring-materializer.service.ts`, `recurring-dates.service.ts` (saltear, volver a agendar) y `recurring-clash-finder.ts`: identifican la fecha por `occurrence_date`, no por `starts_at`.
  - `recurring-editor.service.ts`: `fromDate` opcional. Si es la próxima fecha o antes, edita en el lugar como hoy; si es después, divide la regla. El archivo tiene 181 líneas: la división va en un colaborador nuevo (`recurring-split.ts`).
  - Servicio nuevo `recurring-occurrence-mover.service.ts` para mover una fecha. Usa los mismos locks y la misma constraint (`23P01` → `SLOT_TAKEN`) que el resto.
- **Endpoints** (todos detrás de `ClubAccessGuard`, como los demás de turnos fijos):
  - `POST /recurring-bookings`: suma `weeksOfMonth?: number[]` (por defecto, todas).
  - `PATCH /recurring-bookings/:id`: suma `weeksOfMonth?` y `fromDate?` (AAAA-MM-DD). Devuelve `{ recurringBooking, cancelledCount, movedCount }`.
  - `POST /recurring-bookings/:id/preview`: con el cuerpo del PATCH, devuelve las próximas 6 fechas con su estado (`free` / `clash` con quién / `unchanged` / `moved` / `skipped`) sin guardar nada. Si ya existe algo parecido para el alta, se reusa.
  - `POST /recurring-bookings/:id/dates/:date/move` `{ courtId?, startMinute?, durationMinutes? }` devuelve la fila movida. Errores: `SLOT_TAKEN`, `NOT_ACTIVE`, fecha pasada.
  - Vistas: `RecurringBooking` suma `weeksOfMonth`; cada `upcoming` y la reserva de la agenda suman `moved: boolean`.
- **Tests** (Jest):
  - Unitarios de `occurrencesBetween`: 1º y 2º lunes, 5º lunes en un mes que lo tiene y en uno que no, cambio de mes, que todas marcadas equivalga a semanal.
  - `planReschedule` con `fromDate`, con fechas movidas y salteadas.
  - `splitRule`.
  - Integración: mover una fecha y correr el job (no la vuelve a crear), dos ediciones a la vez, choque al mover.
  - Actualizar `docs/contrato-api.md`.

### pelota-ya-dashboard

- `lib/types/panel.ts` y `lib/services/panel.service.ts`: `update`, `preview` y `moveDate` en `recurringService`.
- `lib/recurring.ts`: `repeatSummary(rule)`, que arma "Todos los lunes" o "1º y 2º lunes de cada mes", con test.
- `lib/recurring-calendar.ts` y `lib/recurring-week.ts`: respetar `weeksOfMonth`. En la vista semanal, un turno de "1º y 2º" lleva una etiqueta chica con ese texto, con test.
- `recurring-sheet.tsx` tiene más de 300 líneas, así que primero se separa el formulario en `recurring-form.tsx`, que usan el alta y la edición. Componentes nuevos:
  - `weeks-of-month-field.tsx`: chips y resumen en vivo.
  - `from-date-field.tsx`.
  - `recurring-edit-sheet.tsx`: edición con el preview y la confirmación.
  - `move-date-sheet.tsx`.
- `lib/schemas/recurring.ts`: zod con `weeksOfMonth` (no puede quedar vacío) y `fromDate`.
- En `recurring-detail.tsx`, `upcoming-dates.tsx` y `components/agenda/booking-detail.tsx`: botón Editar, menú por fecha y etiqueta "Movida".
- E2E Playwright (390 px): editar la hora desde una fecha, marcar 1º y 2º, mover una fecha. Después, `ui-tester` en los 4 tamaños.

### pelota-ya-frontend

Sin cambios. Los turnos fijos no se ven en la web del jugador, y el pedido desde la web sigue igual.

## Orden de ejecución

Cada paso deja todo compilando y con los tests en verde.

1. **API, semanas del mes:** migración de `weeks_of_month`, `occurrences.ts` con sus tests, el DTO del alta y del PATCH, y la vista. (≈1 h)
2. **Panel, editar sin "desde cuándo":** separar `recurring-form.tsx`, sumar el botón Editar, `weeks-of-month-field` y `repeatSummary` con test, y que el calendario y la semana respeten las semanas. Con esto ya se puede editar todo, aplicando "desde ya". `ui-tester`. (≈2 h)
3. **API, preview y "desde una fecha":** `splitRule` y `planReschedule` con `fromDate`, con tests; `fromDate` en el editor y `POST …/preview`. (≈1,5 h)
4. **API, mover una fecha:** migración de `occurrence_date` con su backfill y el cambio de índice. Pasar el job, saltear y el buscador de choques a `occurrence_date`, con el test de integración "mover y correr el job". Endpoint de mover. (≈2 h)
5. **Panel, "desde cuándo" y preview** en la edición, más la confirmación con WhatsApp. `ui-tester`. (≈1,5 h)
6. **Panel, mover una fecha** desde el detalle y desde la agenda, con la etiqueta "Movida". E2E, `ui-tester`, `code-reviewer`. (≈1,5 h)
7. Actualizar el contrato, `PENDIENTES.md` y Trello, y armar los PRs: uno en la API (pasos 1, 3 y 4) y uno en el panel (pasos 2, 5 y 6). Primero se mergea la API.

## Riesgos y preguntas abiertas

- **Backfill de `occurrence_date`:** las filas recurrentes que ya existen toman la fecha local de su `starts_at`. Si alguna cruza la medianoche (turno a las 00:30), se toma la fecha de inicio, igual que hoy. Hay que probarlo con datos del seed.
- **Dividir la regla** cambia el `id` del turno fijo a partir de esa fecha. Las solicitudes y los choques que apuntan al id viejo, si son de fechas posteriores, se pasan al nuevo. Hay que revisar `recurring_conflicts` y las estadísticas (`stats/core/stats.ts` usa `dayOfWeek`).
- **Precio:** si en las fechas nuevas el horario no tiene franja, aplica la regla actual: no se puede guardar.
