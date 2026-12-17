---
name: dominio-reservas
description: Reglas de negocio de Pelota Ya — reservas, disponibilidad, solapamientos, turnos fijos, franjas de precio, bloqueos, cancelaciones y zona horaria. Usar SIEMPRE que se toque lógica de turnos/reservas/agenda/precios en cualquiera de los repos, se diseñe una tabla o endpoint de reservas, o haya dudas sobre cómo debe comportarse un turno.
---

# Dominio de reservas — Pelota Ya

Este es el corazón del producto. Si una regla de acá contradice un pedido, **preguntar antes de implementar**.

## Glosario (UI en español → código en inglés)

| UI / negocio | Código | Definición |
|---|---|---|
| Club | `Club` | Cliente que paga. Tiene `slug`, `timezone`, política de cancelación. |
| Cancha | `Court` | Unidad reservable. Tiene **un** deporte y una duración de turno (`slotMinutes`). |
| Deporte | `Sport` | Catálogo fijo: futbol5, futbol7, futbol11, padel, tenis, voley, handball, basquet, otro. |
| Franja horaria | `PriceRule` | `dayOfWeek` (0–6) + `startTime`/`endTime` (hora local) + `price`. Fuera de franjas la cancha está **cerrada**. |
| Turno / reserva | `Booking` | Intervalo `[startsAt, endsAt)` en una cancha. |
| Bloqueo | `Booking` con `kind = 'block'` | Mantenimiento, torneo, lluvia. Ocupa la cancha sin cliente. |
| Turno fijo | `RecurringBooking` | Regla semanal ("martes 21:00, Cancha 1, Los del laburo"). |
| Cliente | `Customer` | Jugador sin cuenta. Identidad = teléfono normalizado E.164 por club. |
| Encargado | `User` + `ClubMember(role)` | Opera el panel. Roles: `owner`, `staff`. |

## Estados y origen de una reserva

- `status`: `confirmed` | `cancelled` | `no_show` | `completed` (fase 2 agrega `pending_payment`).
- `kind`: `booking` | `block`.
- `source`: `web` (link público) | `manual` (cargada por el encargado) | `recurring` (materializada de un turno fijo).

Una reserva **activa** = `status IN ('confirmed','pending_payment')`. Solo las activas ocupan la cancha.

## Invariantes (no negociables)

1. **Sin solapamientos por cancha.** Garantizado por Postgres, no solo por código:
   ```sql
   CREATE EXTENSION IF NOT EXISTS btree_gist;
   ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
     EXCLUDE USING gist (
       court_id WITH =,
       tstzrange(starts_at, ends_at, '[)') WITH &&
     ) WHERE (status IN ('confirmed','pending_payment'));
   ```
   El servicio igual valida antes (para dar un buen mensaje), pero **la verdad la tiene la constraint**: atrapar el error `23P01` (exclusion_violation) y responder `409` con *"Ese horario se acaba de ocupar. Elegí otro."*
2. **Intervalos semiabiertos `[inicio, fin)`.** Un turno 20:00–21:00 y otro 21:00–22:00 NO se pisan.
3. **`endsAt - startsAt` = múltiplo de `court.slotMinutes`** para reservas web. Las manuales y bloqueos pueden ser libres (múltiplos de 15 min).
4. **Todo en `timestamptz` (UTC).** La conversión a hora local se hace con la `timezone` del club (default `America/Argentina/Buenos_Aires`). Para cálculos de franjas usar una librería con soporte de zonas (`date-fns-tz` o `Temporal`), nunca aritmética manual de offsets.
5. **El precio se congela al reservar** (`bookings.price` se copia de la franja). Cambiar la franja no altera reservas existentes.
6. **No se reserva en el pasado** ni más allá de la ventana de reserva del club (`bookingWindowDays`, default 14).

## Cálculo de disponibilidad (algoritmo de referencia)

Para una cancha y un día local:
1. Tomar las `PriceRule` del `dayOfWeek` → intervalos abiertos (pueden ser varios: 9–13 y 17–24).
2. Partirlos en slots de `slotMinutes` alineados al inicio de cada franja.
3. Restar reservas activas y bloqueos que intersecten (`tstzrange &&`).
4. Restar slots ya pasados (`now()` + margen mínimo `minLeadMinutes`, default 30).
5. Cada slot devuelve `{ startsAt, endsAt, price, available }`.

Franjas que cruzan medianoche (ej. 18:00–02:00): modelar como `endTime < startTime` ⇒ termina al día siguiente. Tener test específico.

Detalle con casos borde: ver [casos-borde.md](casos-borde.md).

## Turnos fijos

- `RecurringBooking`: `courtId`, `dayOfWeek`, `startTime` (local), `durationMinutes`, `customerId`, `startsOn`, `endsOn?`, `active`.
- Un job diario (cron en la API) **materializa** reservas `source='recurring'` para las próximas `N` semanas (default 4). Es idempotente: clave única `(recurring_booking_id, starts_at)`.
- Si una fecha choca con otra reserva, **no se pisa**: se registra el conflicto y se avisa al encargado en el panel. Si solo la tapa un bloqueo, no hay aviso: el panel la muestra como `blocked` y el job la reintenta cada noche (se agenda sola si el bloqueo se quita).
- Cancelar *una* ocurrencia = cancelar esa `Booking`. Dar de baja el turno fijo = `active=false` + cancelar ocurrencias futuras.

## Cancelaciones

- Política por club: `cancellationHours` (default 3). El jugador cancela con el link de su reserva (token opaco, no el id) hasta ese límite. Después, solo el club.
- Cancelar nunca borra filas: cambia `status` y guarda `cancelledAt`, `cancelledBy`.

## Identidad del jugador sin cuenta

- Pedimos nombre + teléfono. El teléfono se normaliza a E.164 (`+549…`) con `libphonenumber-js` antes de buscar/crear `Customer`.
- Cada reserva web genera un `manageToken` (aleatorio, 32+ bytes, url-safe) para ver/cancelar sin login.
- Anti-abuso: rate limit por IP y por teléfono en `POST /public/clubs/:slug/bookings`; máximo de reservas futuras activas por teléfono (default 3).

## Mensajes al usuario (tono)

Voseo, corto, sin culpa: "Reservaste la Cancha 2 el martes 2/12 a las 21:00." / "Ese horario se acaba de ocupar. Elegí otro." / "Podés cancelar hasta 3 h antes."
