# Tendencia semanal de reservas en el Inicio del admin

Tarjeta de Trello: "Métricas generales del sistema (mejoras)". Solo la ven Santi y Fer (admin interno).

## Objetivo

Ver, semana a semana, si los clubes usan Pelota Ya cada vez más y si las reservas pasan del WhatsApp (cargadas a mano) al link (web). Hoy el Inicio solo compara los últimos 7 días contra los 7 anteriores.

## Criterios de aceptación

- En Inicio hay un gráfico de barras apiladas con las **últimas 12 semanas** (lunes a domingo), con los turnos jugados de cada semana separados en **web**, **a mano** y **turno fijo**.
- Por defecto suma todos los clubes. Un selector permite ver un solo club, y el gráfico cambia sin recargar la página.
- La semana actual aparece marcada como "en curso" y cuenta solo los turnos que ya empezaron.
- Debajo del gráfico, en texto: total de la semana pasada, % web de la semana pasada y la diferencia contra el promedio de las 10 semanas completas anteriores (la actual no cuenta: está en curso).
- Las semanas sin turnos aparecen en cero: no se saltean.
- Sin turnos en las 12 semanas, se muestra un mensaje en lugar del gráfico vacío.
- Se lee en un celular de 375 px y en la compu. Los números del gráfico también están en una tabla para lectores de pantalla.
- Mismo criterio que el resto del admin: no cuenta bloqueos, cancelados ni pendientes de aprobación. Sí cuenta los "no vino" (el turno estaba tomado).

## Fuera de alcance

- Clubes activos por semana: no hay historial de uso del panel, solo el último acceso. Haría falta guardarlo de ahora en adelante.
- Visitas al link, cancelaciones y "no vino" por semana.
- El gráfico en la ficha de cada club (se ve con el selector del Inicio).
- Exportar o mandar el resumen por email.

## Supuestos tomados

- "Reserva de la semana" = turno cuya hora de inicio cae en esa semana, en la zona horaria del club. Es el criterio de "Reservas últimos 7 días" del Inicio, así los números cierran entre sí.
- "Hoy" se toma en hora argentina para decidir cuál es la semana actual.
- El selector lista los clubes que no están en `lead` (los mismos de la lista de clubes, hasta 100).
- Gráfico hecho a mano en SVG, como en el panel del club: sin librería nueva.
- El helper de semanas (`mondayOf`, completar semanas vacías) que hoy vive en `funnel/core/account-offer.ts` se pasa a `stats/core/weeks.ts` y lo usan los dos.

## Cambios por repo

### pelota-ya-api

- `src/stats/core/weeks.ts`: `mondayOf(date)`, `lastWeeks(today, count)` y `fillWeeks(rows, today, count, empty)` genérico. Spec en `src/stats/core/weeks.spec.ts`. `funnel/core/account-offer.ts` pasa a usarlo.
- `src/admin/admin-weekly.service.ts`: una consulta agrupada por semana local del club y `source`, con filtro opcional por club.
- `GET /admin/stats/weekly?clubId` (DTO con `@IsOptional() @IsUUID()`), en `AdminFunnelController` o en un controller `AdminStatsController` si queda más claro. → `{ club: { id, name } | null, weeks[12]{ week, web, manual, recurring } }`, de la más vieja a la actual. 404 si el club no existe. Lo ve todo el equipo (`@AdminArea()`).
- Tests de integración (`test/int/admin-weekly.int-spec.ts`): suma por origen y por semana, zona horaria del club (un turno del domingo a las 23:30 cae en esa semana), excluye bloqueos, cancelados y pendientes, cuenta "no vino", filtro por club, 401 sin sesión y 400 con un `clubId` inválido.
- `docs/contrato-api.md`, sección Admin.

### pelota-ya-admin

- `lib/types/admin.ts`: `WeeklyBookings`. `lib/services/admin.service.ts`: `weekly(clubId?)`. `hooks/use-admin-data.ts`: `useWeekly(clubId?)` con key `['admin', 'weekly', clubId]` y `keepPreviousData`.
- `lib/weekly.ts`: resumen de la semana pasada contra el promedio y etiquetas de semana (puro, con test en `lib/weekly.test.ts`). Reusa `weekLabel` de `lib/account-offer.ts` (moverlo a `lib/weeks.ts`).
- `components/home/weekly-chart.tsx`: barras apiladas en SVG, leyenda, semana en curso marcada y tabla `sr-only`.
- `components/home/weekly-trend.tsx`: tarjeta con el selector de club, `QueryState`, el gráfico y el resumen en texto.
- `app/(panel)/page.tsx`: la tarjeta va debajo de los 4 números.
- E2E en `e2e/inicio.spec.ts` (o el que ya cubra el Inicio): con la respuesta simulada, muestra el resumen y cambia al elegir un club.
- `FUNCIONALIDADES.md` §2: marcar la tendencia semanal.

## Orden de ejecución

1. API: mover el helper de semanas a `stats/core/weeks.ts` y su spec; `account-offer` lo usa. Unitarios en verde.
2. API: servicio, DTO y ruta `GET /admin/stats/weekly` con su test de integración. Contrato.
3. Admin: tipos, servicio, hook y `lib/weekly.ts` con test.
4. Admin: gráfico y tarjeta en Inicio; capturas a 375 px y 1280 px.
5. Admin: E2E y `FUNCIONALIDADES.md`. Lint, typecheck, tests y E2E en los dos repos.

Se publica primero la API y después el admin.

## Riesgos / preguntas abiertas

- Con 2 o 3 clubes piloto las barras van a ser bajas y la diferencia contra el promedio va a moverse mucho. El texto lo aclara cuando hay pocos turnos.
- **Hecho el 2026-12-20** (rama `feat/weekly-bookings-trend` en API y admin). El selector usa la primera página de la lista de clubes (20): con más clubes, cambiarlo por un buscador.
- Si más adelante quieren "clubes activos por semana", hay que empezar a guardar el uso del panel por día. Esto puede quedar anotado como pendiente.
