# Agenda: vista Semana y Mes

## Objetivo
Que el encargado vea cómo viene la semana y el mes sin pasar día por día con las flechas: dónde hay turnos, bloqueos y huecos libres, y que desde ahí salte al día o al turno. Tarjeta de Trello: "Vista semanal y mensual en la Agenda".

## Criterios de aceptación
1. La Agenda (`/[clubId]/hoy`) tiene un selector **Día | Semana | Mes**. La vista y la fecha van en la URL (`?vista=semana&fecha=2026-12-09`); sin `vista`, es Día (como hoy). Recargar o compartir el link no pierde nada.
2. **Semana** (igual que Turnos fijos > Semana): chips con las canchas, de a una por vez (por defecto, la primera). Columnas de lunes a domingo de la semana que contiene `fecha`, con su fecha ("Mar 8"), y filas por hora desde la apertura más temprana hasta el cierre más tardío de esa cancha en la semana.
   - Turnos y bloqueos a su hora y con su duración: nombre del cliente (o motivo del bloqueo), con ícono y texto por origen (web, manual, fijo, bloqueo rayado), nunca solo color. Canceladas ocultas.
   - Horarios fuera de las franjas, en gris ("cerrado"). Días pasados, atenuados.
   - Tocar un turno abre su detalle (el mismo `BookingDetail` del Día).
   - Tocar un hueco libre abre "Nuevo" con cancha, día y hora precargados. En días pasados los huecos no se tocan.
   - Flechas: semana anterior / siguiente; "Hoy" vuelve a la semana actual.
3. **Mes:** calendario de lunes a domingo. Cada día muestra cuántos turnos tiene y cuántos huecos libres quedan ("8 turnos · 5 libres"; en 375 px, abreviado "8 · 5 lib." pero el lector de pantalla lee la frase entera). Días pasados: solo turnos. Días sin canchas abiertas: "Cerrado". Tocar un día abre esa fecha en la vista Día. Flechas mes a mes.
4. En 375 px la Semana muestra 3 días a la vista con deslizamiento horizontal y la columna de horas fija; arranca mostrando hoy si la semana es la actual. En la compu entran los 7 días. El Mes se lee sin zoom.
5. Los números coinciden con la vista Día: un día del Mes dice los mismos turnos y libres que el resumen de ese día en Día.
6. Áreas táctiles de 44 px o más. Se refresca sola cada 30 s, como el Día.

## Fuera de alcance
- Grilla canchas × horas de un día en la compu (tarjeta aparte: "Grilla de canchas en la Agenda de la compu").
- Todas las canchas juntas en la Semana (se ajusta después de usarla).
- Arrastrar turnos para moverlos.
- Totales de plata por semana o mes (es de métricas).

## Supuestos tomados
- Mismo criterio de conteo que el resumen del Día (`summarize` en `lib/agenda.ts`): turnos = reservas (no bloqueos) `confirmed`, `pending_approval` o `completed`; libres = slots `free` que todavía no empezaron. Para que no se desfasen, el Mes lo calcula la API con la misma regla y se testea contra el endpoint del día.
- La semana arranca el lunes (como `WEEK` en el panel).
- El "día" es el día de jornada del club, igual que el endpoint del día (un turno de las 00:30 de una franja que cruza la medianoche queda en el día anterior).
- Límite del rango: Mes hasta 12 meses adelante y 12 atrás; Semana igual. Evita que alguien pida un año entero de golpe.

## Cambios por repo

### pelota-ya-api
- `AvailabilityService.range(club, from, days, opts)`: carga canchas y reservas activas **una sola vez** para toda la ventana y arma los slots de cada día con `buildSlots` (puro). `day()` pasa a usarlo con `days = 1`, así no hay dos cálculos.
- Servicio nuevo `bookings/panel-agenda-range.service.ts` (para no engordar `panel-bookings.service.ts`):
  - `week(club, date)` → los 7 días, cada uno con la misma forma que la agenda del día.
  - `month(club, month, now)` → `[{ date, bookings, free, open }]`.
- Controller nuevo `panel/panel-agenda.controller.ts` (el actual ya tiene 150 líneas):
  - `GET /clubs/:clubId/agenda/week?date=YYYY-MM-DD` → `{ from, to, timezone, days: AgendaDay[] }` (`AgendaDay` = forma actual de `/agenda` sin `timezone`). Mismo guard y roles que `/agenda`.
  - `GET /clubs/:clubId/agenda/month?month=YYYY-MM` → `{ month, timezone, days: { date, bookings, free, open }[] }`.
  - Errores: `BAD_DATE` (400) y `OUT_OF_RANGE` (422) si se pasa de 12 meses.
- DTOs en `panel.dto.ts` (`AgendaWeekQueryDto`, `AgendaMonthQueryDto`).
- Tests de integración `test/int/agenda-range.int-spec.ts`:
  - la semana trae 7 días y cada día es igual a lo que devuelve `/agenda?date=` ese día;
  - un turno de 90 min y una franja que cruza la medianoche quedan en el día correcto;
  - conteo del mes: bloqueos y canceladas no cuentan, `pending_approval` sí; día pasado sin libres; día sin franjas `open: false`;
  - cambio de mes en zona horaria del club (31/12 23:30 local);
  - club ajeno → 403/404, como `/agenda`; rango fuera de límite → `OUT_OF_RANGE`.
- Contrato en `docs/contrato-api.md`.

### pelota-ya-dashboard
- `lib/types/panel.ts` y `lib/services/panel.service.ts`: `clubService.agendaWeek(clubId, date)` y `clubService.agendaMonth(clubId, month)`.
- Lógica pura + tests (Vitest):
  - `lib/agenda-week.ts`: `agendaWeekGrid(week, courtId, now)` → rango de horas, y por día: abierto, bloques (turno o bloqueo con top/alto en minutos, origen) y huecos libres. Casos: 90 min sobre filas de 60, franja que cruza la medianoche, día pasado, cancha sin horarios.
  - `lib/agenda-month.ts`: `monthCells(month, days, today)` → semanas de lunes a domingo con relleno, y texto corto y largo de cada día. Reusa `addMonths`, `monthLabel` y `monthOf` de `lib/recurring-calendar.ts`.
  - `lib/agenda-url.ts`: leer y armar `vista`/`fecha` y moverse (±1 día, ±7 días, ±1 mes).
- Componentes:
  - `components/week/time-grid.tsx`: la grilla (columna de horas fija, columnas de días, scroll-snap de a 3 en el celular), extraída de `components/recurring/week-grid.tsx`, que pasa a usarla. No cambia nada visible en Turnos fijos.
  - `components/agenda/agenda-week.tsx`: chips de cancha + `TimeGrid` con turnos, bloqueos y huecos.
  - `components/agenda/agenda-month.tsx`: el calendario.
  - `components/agenda/range-switch.tsx`: Día | Semana | Mes.
  - `components/agenda/agenda-page.tsx`: lee la URL y elige la vista. `agenda-view.tsx` (268 líneas) queda como la vista Día y no crece. `BookingDetail` y `NewBookingSheet` se reusan; a `NewBookingSheet` se le pasa la agenda de ese día, que viene dentro de la respuesta de la semana.
  - La navegación de semana y mes reusa `DayNav` si alcanza con cambiarle el texto; si no, un `RangeNav` chico.
- `app/[clubId]/hoy/page.tsx` monta `AgendaPage`.
- Query keys: `['agenda-week', clubId, lunes]` y `['agenda-month', clubId, mes]`. Al crear o cancelar un turno se invalidan también estas, además de la del día.
- `scripts/qa/crawl.mjs`: sumar `?vista=semana` y `?vista=mes`.

### pelota-ya-frontend
Sin cambios.

## Orden de ejecución
1. **API, rango de disponibilidad:** `AvailabilityService.range` + `day()` encima. Los tests existentes siguen verdes (mismo resultado).
2. **API, endpoints:** test de integración en rojo → servicio + controller + DTOs → verde → contrato. Subagente `code-reviewer`. PR de la API.
3. **Dashboard, lógica pura:** `agenda-week.ts`, `agenda-month.ts`, `agenda-url.ts` con sus tests.
4. **Dashboard, extraer `TimeGrid`** de la Semana de turnos fijos, sin cambios visibles (comparar con screenshot antes y después).
5. **Dashboard, Semana:** service + `range-switch` + `agenda-page` + `agenda-week`, detalle y alta desde un hueco. Probar a 375 px.
6. **Dashboard, Mes:** `agenda-month`, tocar un día → Día.
7. **Pruebas:** subagente `ui-tester` (Día sin cambios, Semana, Mes, alta desde un hueco, detalle, flechas, URL compartida, 375 px a compu), arreglos y `code-reviewer`. PR del dashboard.
8. `PENDIENTES.md` y Trello (tarjeta a Hecho).

## Riesgos / preguntas abiertas
- **Costo del Mes:** con 8 canchas son ~31 días × 8 canchas de slots calculados en memoria, con una sola consulta a la base. Si en producción tarda, se cachea por club y mes unos segundos.
- **Respuesta pesada de la Semana:** 7 días con slots de todas las canchas. Para 2–3 clubes piloto alcanza; si crece, se filtra por cancha (`courtId`) en la API.
- **Horarios muy distintos según el día** (sábado desde las 8, resto desde las 17): mucho gris en la Semana, mismo criterio aceptado en Turnos fijos.
- **El Día pasa a convivir con dos selectores** (Día|Semana|Mes arriba y Agenda|Canchas en vivo). Se revisa con `ui-tester` que no confunda; si confunde, Agenda|Canchas queda solo en Día.
