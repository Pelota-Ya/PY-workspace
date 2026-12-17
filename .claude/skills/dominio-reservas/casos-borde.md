# Casos borde de reservas — checklist de tests

Cada ítem debería tener al menos un test en `pelota-ya-api` (unitario o de integración contra Postgres real).

## Solapamientos
- [ ] Dos reservas idénticas al mismo tiempo (concurrencia real: dos transacciones en paralelo) → una 201, otra 409.
- [ ] 20:00–21:00 y 21:00–22:00 en la misma cancha → ambas OK (intervalo semiabierto).
- [ ] 20:00–21:30 y 21:00–22:00 → 409.
- [ ] Misma hora en **otra** cancha → OK.
- [ ] Reserva cancelada no bloquea: cancelar y volver a reservar el mismo horario → OK.
- [ ] Bloqueo sobre un horario con reserva existente → el panel avisa y no lo crea (o pide confirmar cancelando la reserva).

## Zona horaria y calendario
- [ ] Club en `America/Argentina/Buenos_Aires` (UTC−3, sin horario de verano hoy): 21:00 local = 00:00 UTC del día siguiente. El slot aparece en el día local correcto.
- [ ] Franja que cruza medianoche (18:00–02:00): los slots 00:00 y 01:00 pertenecen al **día de la franja** a nivel UI, pero su `startsAt` es del día siguiente.
- [ ] Consultar disponibilidad del "hoy" a las 23:50 local → no ofrece slots pasados.
- [ ] Servidor corriendo en UTC y tests corriendo con `TZ=America/Argentina/Buenos_Aires`: el resultado no cambia (fijar `TZ` en CI para detectar dependencias implícitas).

## Duraciones y precios
- [ ] Cancha de 90 min con franja 18:00–23:00 → slots 18:00, 19:30, 21:00 (22:30 no entra: terminaría 00:00 > 23:00).
- [ ] Dos franjas con distinto precio (18–20 $X, 20–24 $Y): un turno que empieza 19:30 de 90 min → toma el precio de la franja de **inicio** (regla por defecto; configurable más adelante).
- [ ] Cambiar precio de una franja no altera `bookings.price` existentes.

## Turnos fijos
- [ ] Materializar dos veces seguidas → no duplica (idempotente).
- [ ] Ocurrencia tapada solo por un bloqueo → no se crea ni se registra conflicto (`blocked`); si se quita el bloqueo, se agenda. Si la tapa otra reserva → conflicto.
- [ ] Turno fijo con `endsOn` → no genera después de esa fecha.
- [ ] Desactivar turno fijo → cancela ocurrencias futuras, conserva las pasadas.

## Jugador sin cuenta
- [ ] "011 15-1234-5678", "+54 9 11 1234-5678" y "1112345678" → mismo `Customer`.
- [ ] Token de gestión inválido o de otro club → 404 (no 403: no revelar existencia).
- [ ] Cancelar fuera de `cancellationHours` → 422 con mensaje claro.
- [ ] Superar el máximo de reservas futuras por teléfono → 429/422 con mensaje claro.
