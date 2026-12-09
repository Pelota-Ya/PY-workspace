# Turnos fijos: vista semanal y calendario

> **Cambio durante la implementación (2026-12-06):** a pedido de Santiago, el calendario no quedó en cada tarjeta ("Ver calendario"), sino como tercera vista **Lista | Semana | Calendario**, con el mes de todo el club. Tocar un día abre un modal con los turnos fijos de ese día y sus acciones (saltear, volver a agendar, ya lo resolví). Lo demás del plan se mantuvo. Hecho en PY-backend#17 y PY-dashboard#16.

## Objetivo
Que el encargado vea de un vistazo qué horarios fijos tiene ocupados y libres en cada cancha (para ofrecerle uno a un equipo que llama), y que maneje las fechas de cada turno fijo desde un calendario: saltear vacaciones y deshacer una salteada por error.

## Criterios de aceptación
1. La pantalla Turnos fijos tiene un selector **Lista | Semana**. La vista elegida va en la URL (`?vista=semana&cancha=<id>`), así recargar o compartir no la pierde. Por defecto: Lista.
2. **Semana:** chips con las canchas activas, de a una por vez (por defecto, la primera). La grilla tiene columnas de lunes a domingo y filas por hora, desde que abre hasta que cierra esa cancha en la semana.
   - Cada turno fijo aparece a su hora, con su duración (uno de 90 minutos ocupa una fila y media) y su nombre (`label` o cliente).
   - Los horarios fuera de las franjas de la cancha se ven grises, como "cerrado".
   - Tocar un hueco libre abre "Nuevo turno fijo" con la cancha, el día y la hora ya cargados.
   - Tocar un turno fijo lleva a su tarjeta en la vista Lista (scroll y resaltado).
3. En 375 px la semana muestra 3 días a la vista con deslizamiento horizontal y la columna de horas fija. En la compu entran los 7 días.
4. **Calendario por turno fijo:** cada tarjeta tiene "Ver calendario", que abre un mes con sus fechas marcadas y se navega mes a mes, hasta un año adelante:
   - agendada: tocarla la saltea, con confirmación;
   - salteada: tocarla la vuelve a agendar;
   - con choque: ofrece Saltear o Ya lo resolví (como hoy);
   - todavía sin agendar (a más de 4 semanas): tocarla la saltea;
   - pasada o fuera de `startsOn`/`endsOn`: no se puede tocar.
   El calendario reemplaza el campo de fecha que hoy se usa para saltear fechas lejanas.
5. **Volver a agendar una salteada** (API nueva): si el horario sigue libre, la fecha vuelve a quedar agendada. Si alguien lo ocupó, responde 409 y dice con qué choca, sin cambiar nada.
6. Todo se usa con una mano en el celular: áreas táctiles de 44 px o más, y los estados se distinguen también con texto o ícono, no solo con color.

## Fuera de alcance
- Editar un turno fijo desde el panel (es otra tarjeta; la API ya está).
- Arrastrar turnos en la grilla para moverlos.
- Ver todas las canchas juntas en la misma grilla.
- Vista semanal y mensual de la Agenda general (es otra tarjeta, "Vista semanal y mensual en la Agenda").

## Supuestos tomados
- La grilla semanal es de la **regla**, no de una semana con fechas: muestra "los martes a las 21", no el martes 8/12. Un turno fijo con fecha de fin que ya llegó no aparece (la lista ya los filtra).
- Las filas van cada `slotMinutes` de la cancha. Un turno fijo que no cae justo en una fila (ej. 21:30 en una cancha de 60 min) se ubica por minutos, con posición absoluta dentro de la columna, como Google Calendar.
- Los huecos libres son los inicios posibles de turno (`startTimes`, ya existe en `lib/recurring.ts`) que no se pisan con un turno fijo.
- "Volver a agendar" solo vale para salteadas del propio turno fijo (`source = 'recurring'`, canceladas por el club). Una fecha que era una reserva web adoptada y que canceló el jugador no se reactiva desde acá.
- Al volver a agendar, el precio es el del turno fijo, o el de la franja si no tiene.
- De paso se arregla el pendiente "Saltear una fecha con lock del turno fijo": saltear y volver a agendar toman el lock de la regla.

## Cambios por repo

### pelota-ya-api
- `POST /clubs/:clubId/recurring-bookings/:id/unskip`, body `{ date: YYYY-MM-DD }` → `RecurringBookingView`. Errores:
  - `NOT_SKIPPED` (409): esa fecha no está salteada;
  - `RECURRING_CLASH` (409): la ocupó otra reserva o un bloqueo; misma forma que el alta;
  - `PAST_DATE` (422);
  - `NOT_AN_OCCURRENCE` (422);
  - `NOT_ACTIVE` (409);
  - `NOT_FOUND`.
- En el servicio: transacción con lock de la regla. La reserva salteada vuelve a `confirmed` (`cancelledAt`/`cancelledBy` en null, precio recalculado). Si salta la exclusion constraint (`23P01`), se busca con qué choca y se devuelve `RECURRING_CLASH`.
- `skip` pasa a correr en una transacción con lock de la regla.
- El código va en un archivo nuevo, `recurring-dates.service.ts`, con skip y unskip, para que `recurring-bookings.service.ts` no crezca.
- Tests de integración en `test/int/recurring-unskip.int-spec.ts`:
  - volver a agendar una agendada salteada;
  - volver a agendar una lejana salteada (fuera de las 4 semanas);
  - choque con una reserva manual que ocupó el hueco;
  - fecha no salteada;
  - turno fijo de otro club;
  - turno fijo dado de baja.
- Contrato en `docs/contrato-api.md`.

### pelota-ya-dashboard
- `lib/services/panel.service.ts`: `recurringService.unskip(clubId, id, date)`.
- `lib/recurring-week.ts` (puro) + tests:
  - `weekGrid(court, rules)` → rango de horas, filas, bloques de cada día (cerrado / libre / turno fijo con top y alto en minutos);
  - casos: franjas que cruzan la medianoche, siesta, 90 min sobre filas de 60, turno fijo fuera de fila.
- `lib/recurring-calendar.ts` (puro) + tests:
  - `monthDates(rule, month, today, tz)` → días del mes con estado (`booked`, `skipped`, `conflict`, `future`, `past`, `outside`);
  - usa `upcoming` de la API y completa con `nextDates` lo que está a más de 4 semanas.
- Componentes nuevos en `components/recurring/`:
  - `view-switch.tsx`: Lista | Semana, en la URL;
  - `week-grid.tsx`: chips de cancha + grilla, con scroll-snap en el celular;
  - `rule-calendar.tsx`: calendario del mes, con acciones y confirmación.
- `recurring-view.tsx`: elige la vista según la URL.
- `recurring-sheet.tsx`: acepta valores iniciales (cancha, día, hora).
- `recurring-card.tsx`: "Ver calendario" reemplaza el saltear por fecha; resaltado cuando se llega desde la grilla.
- Ningún archivo pasa de ~300 líneas: `recurring-sheet.tsx` ya tiene 296, así que los valores iniciales entran por props, sin lógica nueva adentro.

### pelota-ya-frontend
Sin cambios.

## Orden de ejecución
1. **API, unskip y skip con lock:** test de integración en rojo → `recurring-dates.service.ts` + endpoint → verde → contrato. PR de la API.
2. **Dashboard, lógica pura:** `recurring-week.ts` y `recurring-calendar.ts` con sus tests (Vitest).
3. **Dashboard, vista Semana:** `view-switch` + `week-grid` + valores iniciales del alta. Probar a 375 px.
4. **Dashboard, calendario por turno fijo:** `rule-calendar` + `unskip` en el service + reemplazo del saltear por fecha.
5. **Pruebas:** subagente `ui-tester` (Lista, Semana, calendario, alta desde un hueco, saltear y volver a agendar, choque), arreglos y `code-reviewer`. PR del dashboard.
6. `PENDIENTES.md` y Trello.

## Riesgos / preguntas abiertas
- **Canchas con horarios muy distintos según el día** (ej. sábados desde las 8, el resto desde las 17): la grilla va desde la apertura más temprana hasta el cierre más tardío de la semana, así que en los días que abren tarde hay mucho gris. Es aceptable para un primer corte.
- **Turnos fijos de madrugada** (ej. 00:30 del miércoles): aparecen en la columna del miércoles, que es como los guarda la API.
- **Si `upcoming` no trae una salteada lejana** (la API manda todas las futuras, agendadas y salteadas, así que no debería pasar): el calendario la mostraría como "sin agendar". Se verifica en el paso 2.
