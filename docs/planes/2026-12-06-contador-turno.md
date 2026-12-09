# Contador del turno en juego

Diseños elegidos (2026-12-06), en `cancha-ya-diseno/propuestas/01-pasto-contador-turno-v2.html`:
- **Vista "Canchas"** = E1 + E2 (tarjeta por cancha con anillo, aviso rojo cuando una termina).
- **Vista "Agenda"** = F1 + F2 + F3 (agenda con barra en vivo, deslizar para empezar, aviso con deshacer).
- Selector "Agenda | Canchas" y pantalla de configuración: C1 + C2 de `01-pasto-contador-turno-v3.html`.

Versiones descartadas que quedan como referencia: v1 (A/B/C), v2 D, v3 E3–E5 y F4–F6.

## Objetivo
Los turnos arrancan tarde. El encargado marca **"Empezó"** cuando los jugadores entran a la cancha y el panel cuenta la duración del turno desde ese momento, así sabe cuándo avisarles que terminó sin mirar el reloj ni hacer cuentas. La hora real de inicio queda guardada para medir atrasos más adelante.

## Criterios de aceptación
**Contador (las dos vistas)**
1. En los turnos de **hoy**, cada reserva activa (no bloqueo, no cancelada, no "no vino") se puede marcar "Empezó" desde 15 min antes de su hora hasta que termina su horario reservado.
2. Al marcarlo se guarda `startedAt = ahora` en la API y el turno muestra "N min · termina HH:MM" (fin = `startedAt + (endsAt − startsAt)`).
3. **Hecho cuando:** "Empezó" a las 21:12 en un turno de 60 min muestra "termina 22:12", también después de recargar y en otro dispositivo.
4. Estados: **en juego** (verde), **termina** (amarillo, últimos 5 min), **pasado** (rojo, "+N'", sigue contando el exceso), **esperando** (todavía no empezó; "hace N'" desde la hora reservada).
5. Un turno pasado se sigue viendo en rojo hasta que se marca "Empezó" en el turno siguiente de esa cancha o hasta 30 min después de su fin, lo que pase primero.
6. Si el fin real se pisa con la siguiente reserva de esa cancha, se juega completo y el panel solo **informa**: "Se pisa 12 min con Los del laburo (22:00)" en el turno en juego y "Cancha ocupada hasta 22:12" en el siguiente. No corta ni mueve nada.
7. Después de marcar "Empezó" aparece un aviso abajo con **"Deshacer"** y **"¿Empezaron antes? Hace 5' · Hace 10' · A la hora"**. Desde el detalle del turno también se puede corregir la hora o sacar el contador.
8. "Empezó" cuenta como "vino": con `startedAt` no se puede marcar "no vino" (se puede después de "Deshacer").

**Vista "Agenda" (F)**
9. La agenda de siempre; los turnos esperando muestran **"Deslizá: empezaron"** (con alternativa accesible: el control también se activa con teclado / lector de pantalla).
10. Barra fija abajo con el turno que termina primero ("Cancha 3 termina · 3'"); al tocarla se abre "En juego ahora" con todos los que están en juego, el más urgente arriba, y los que esperan.

**Vista "Canchas" (E)**
11. Una tarjeta por cancha: estado escrito, anillo con minutos, nombre, botón **"Empezó"** (un toque) si está esperando, y **"Sigue HH:MM nombre"** o "nada más hoy" abajo.
12. Orden por urgencia: pasado → termina → en juego → esperando. Filtros "Todas / En juego / Esperando" con cantidad.
13. Cuando una cancha pasa a "pasado", aparece arriba el aviso rojo "Cancha 5 terminó · a las 22:00 entra Carla Méndez" con **"Listo"**, que solo lo cierra.
14. 2 columnas en el celular, 3–4 en tablet, 5+ en la compu.

**Elegir la vista**
15. Selector "Agenda | Canchas" arriba de la vista de hoy para cambiar en el momento.
16. En Configuración ("Turnos en juego") se elige con qué vista abre. Se guarda **en el dispositivo** (`localStorage`): cada encargado/dispositivo tiene la suya.
17. Mobile-first: áreas táctiles ≥ 44 px, probado a 375 px.

## Fuera de alcance
- Sonido y notificación del sistema al llegar a cero (tarjeta aparte).
- Modo mostrador en pantalla completa (v1 C) y las opciones extra de Configuración de la v3 (elegir tocar/deslizar/mantener, aviso a 5/10 min): por ahora fijo, deslizar en Agenda, tocar en Canchas, aviso a 5 min.
- Reportes de atrasos (solo se guarda el dato).
- Mover la reserva siguiente o cambiar `endsAt`: el turno reservado no se modifica, la constraint de solapamiento no se toca.

## Supuestos tomados
- `startedAt` es un dato informativo: **no cambia `startsAt`/`endsAt`** ni la disponibilidad.
- Lo pueden usar `owner` y `staff`.
- La hora corregida no puede ser futura ni anterior a 2 h antes de `startsAt`.
- El contador se calcula en el cliente con la hora del dispositivo, refrescando cada 15 s; la agenda ya se refresca sola cada 30 s, así otro dispositivo ve el "Empezó" en ≤ 30 s.
- La preferencia de vista no viaja a la API (no hay cambios de contrato por eso).

## Cambios por repo
### cancha-ya-api
- Migración `<timestamp>-BookingStartedAt.ts` (posterior a `1764979200000`): `ALTER TABLE bookings ADD started_at timestamptz NULL`.
- `Booking.startedAt: Date | null` en `src/bookings/booking.entity.ts`.
- Endpoints en `src/panel/panel.controller.ts` (mismo guard de miembro del club que `no-show`/`attended`):
  - `POST /clubs/:clubId/bookings/:bookingId/start` — body `{ startedAt?: string (ISO) }`, sin body = ahora; también sirve para corregir. Responde la reserva de la agenda. Errores: `404` reserva de otro club, `409 NOT_ACTIVE` (código existente) si está cancelada / no vino / es bloqueo, `400 INVALID_STARTED_AT` fuera de rango.
  - `DELETE /clubs/:clubId/bookings/:bookingId/start` — pone `startedAt = null` (Deshacer / sacar contador).
- `no-show` responde `409` si la reserva tiene `startedAt`.
- Lógica en `src/bookings/booking-outcomes.service.ts` (junto a no-show/attended). `startedAt` en la respuesta de la agenda.
- Tests: rango válido de la hora, reserva de otro club, cancelada, bloqueo, deshacer, no-show bloqueado.
- `docs/contrato-api.md`.

### cancha-ya-dashboard
- Tipo `startedAt: string | null` + `bookingsService.start/unstart`.
- `lib/turn-timer.ts` (puro, con tests Vitest): dado el turno, `now` y el turno siguiente de la cancha → `{ state: 'waiting' | 'playing' | 'soon' | 'over' | 'gone', minutes, endsAt, overlapMinutes }` (`gone` = pasado hace más de 30 min o el siguiente ya empezó). También ordena por urgencia y elige el turno de la barra en vivo.
- Hook `useNow(15_000)` para re-render.
- `app/[clubId]/hoy/page.tsx`: selector "Agenda | Canchas" y preferencia en `localStorage` (`lib/view-preference.ts`).
- Vista Agenda: `EntryCard` con contador y `SlideToStart`; `LiveBar` + hoja `InPlaySheet`.
- Vista Canchas: `components/courts-now/` (`CourtsNowView`, `CourtTile` con anillo, filtros, `FinishedBanner`).
- Compartido: `StartedToast` (deshacer + "¿empezaron antes?"), corrección en `BookingDetail`.
- `BookingOutcomeActions`: ocultar "No vino" si `startedAt`.
- Configuración "Turnos en juego": dónde vive lo decido al implementar según la navegación actual del panel (hoy hay `hoy`, `turnos-fijos`, `club`); si no hay lugar natural, va como sección en `club`.
- ui-tester a 375/390/768/1280.

### cancha-ya-frontend
- Sin cambios (el jugador no ve el contador).

## Orden de ejecución
1. API: migración + entidad + `startedAt` en la agenda (test de la vista).
2. API: `POST/DELETE …/start` + reglas + tests unitarios e integración; contrato. PR a `develop`.
3. Dashboard: tipos + service + `turn-timer.ts` con tests.
4. Dashboard: vista Agenda (contador en la tarjeta, deslizar, aviso con deshacer, barra en vivo + hoja).
5. Dashboard: vista Canchas (tarjetas, orden, filtros, aviso rojo).
6. Dashboard: selector + preferencia por dispositivo + Configuración.
7. ui-tester + code-reviewer, PR a `develop`.

## Decisiones (2026-12-06)
- Si se pisa con el siguiente: se juega completo y solo se informa.
- Vistas: E (Canchas) y F (Agenda) de la v2, elegibles por dispositivo.
- "Empezó" cuenta como "vino".
- Un turno pasado se ve hasta que empieza el siguiente de la cancha o 30 min después.

## Riesgos
- Reloj del dispositivo atrasado/adelantado: el contador se calcula con la hora local. Si aparece el problema, calcular el desfase con la hora del servidor (header `Date`).
- Deslizar puede ser incómodo para algunos encargados: si en la prueba con clubes piloto molesta, sumar la opción "tocar" de la v3.

## Decisiones tomadas al implementar (2026-12-06)
- **Configuración** vive en Club → "Turnos en juego: cómo ver Hoy" (el panel no tiene pantalla de configuración aparte). Se guarda en `localStorage` (`cy:vista-hoy`).
- El selector "Agenda | Canchas" cambia la vista solo en el momento; la que queda fija es la de Configuración.
- El aviso "Deshacer / ¿Empezaron antes?" sale **abajo** como en F3, pero arriba de la navegación y la barra en vivo (los demás avisos del panel siguen saliendo arriba). Dura 8 s.
- De madrugada (antes de las 6), si ayer quedan turnos con contador (un 23:30–00:30), "Hoy" abre en ayer hasta que terminen.
- Con mouse, un click en "Deslizá: empezaron" alcanza; con el dedo hay que deslizar.
- En un turno ya terminado, la hora solo se corrige a "A la hora" (las opciones "hace N'" se calculan desde ahora).
- Colores nuevos como tokens (`--warning-foreground`, `--warning-soft`, `--destructive-soft`, `--on-dark-*`) en `cancha-ya-diseno/design-system/tokens.css` y en el `globals.css` del dashboard.
- La hora de inicio se acepta hasta **15 min antes** del turno (no 2 h como decía el plan): es la misma ventana en la que aparece el botón.
- "Empezó" y su corrección tienen el mismo tope que "no vino": turnos de hasta 7 días atrás.
- Dar de baja un turno fijo no cancela una fecha que ya marcaron "Empezó".
- En Canchas, si el turno anterior está pasado y el siguiente ya se puede empezar, la tarjeta muestra "Empezó <nombre>" para el siguiente.
- El aviso rojo "X terminó" se cierra con "Listo" en ese dispositivo hasta recargar.
