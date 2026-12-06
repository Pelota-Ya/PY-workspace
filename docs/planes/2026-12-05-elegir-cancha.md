# Elegir cancha (opción por club)

## Objetivo
Cada club decide si el jugador elige la cancha al reservar por la web. Si no deja elegir, el jugador reserva deporte + horario y el sistema le asigna una cancha. Así el club acomoda a la gente como quiere y nadie llega diciendo "yo reservé la 2".

## Criterios de aceptación
1. El dueño ve en "Reservas web" del panel el interruptor "Que los jugadores elijan la cancha". El encargado lo ve en modo lectura.
2. **Apagado (valor por defecto, también para los clubes que ya existen):**
   - en `/<slug>/reservar` no aparecen los botones Cancha 1, Cancha 2… ni las canchas ocupadas;
   - un horario se ofrece si hay al menos una cancha libre de ese deporte;
   - la confirmación, la pantalla de la reserva, el cancelar, el texto para compartir por WhatsApp y el `.ics` dicen deporte, día y hora, sin la cancha;
   - la API asigna **la primera cancha libre en el orden de canchas del club**, aunque el pedido traiga otra. Si esa se ocupa en el medio, prueba la siguiente con el mismo precio. Solo si no queda ninguna, responde `409 SLOT_TAKEN`.
3. **Prendido:** todo funciona igual que hoy.
4. El panel (agenda, avisos) siempre muestra la cancha asignada.
5. Tests: asignación de la primera libre, salto a la siguiente cuando hay choque, no salta a una cancha con otro precio, y con la opción prendida respeta la cancha pedida.

## Fuera de alcance
- Mover un turno a otra cancha desde el panel. Hoy no existe y no se agrega acá.
- Repartir el uso entre canchas: siempre se asigna la primera libre.
- Ocultar la lista de canchas del perfil público `/<slug>`: sigue mostrándose.
- Opción en el admin: el valor se cambia desde el panel del club.

## Supuestos tomados
- "Primera" = orden de canchas del club (`courts.sort_order`), el mismo que la grilla.
- Solo se reasigna a canchas **del mismo deporte, la misma duración y el mismo precio** en esa franja. Si no, el jugador pagaría distinto de lo que vio: en ese caso, 409.
- El `POST` público no cambia de forma: el frontend sigue mandando `courtId` (la primera libre que vio) y la API usa esa cancha solo para saber deporte, duración y precio.
- La disponibilidad pública sigue trayendo las canchas. Que un jugador curioso vea los nombres en la red no es un problema, y así el contrato no cambia.

## Cambios por repo
### cancha-ya-api
- **Migración:** `clubs.players_choose_court boolean NOT NULL DEFAULT false`, con `down`. Entidad `Club.playersChooseCourt`.
- **Configuración del club:**
  - `WebBookingSettingsDto` y `PATCH /clubs/:clubId/settings/web-bookings` suman `playersChooseCourt: boolean` (solo el dueño, como hoy);
  - también se agrega al `GET` de la configuración.
- **Vistas públicas:** el club (`GET /public/clubs/:slug`) y la reserva (`GET /public/bookings/:token` y la respuesta del `POST`) suman `club.playersChooseCourt`.
- **`PublicBookingsService.create`:**
  - con la opción apagada, arma los candidatos: canchas activas del mismo deporte y la misma duración, por `sortOrder`;
  - para cada uno: `resolveSlot`; si el precio no es el de la cancha pedida, lo saltea;
  - después `insertBooking`; si da `SLOT_TAKEN`, sigue con el próximo candidato;
  - el freno de acaparamiento queda igual: un `webBookingLimitReached` corta, no prueba otra cancha.
- **Tests:**
  - `test/int/public-bookings` (o el int-spec que ya cubre el `POST`): los 4 casos del criterio 5;
  - unitario del orden de candidatos si queda como función pura.
- **Docs:** `docs/contrato-api.md`.

### cancha-ya-dashboard
- `lib/types/panel.ts` y `lib/schemas/web-bookings.ts` suman `playersChooseCourt`.
- `components/club/web-bookings-settings.tsx`:
  - interruptor en el editor, con una explicación corta;
  - una línea en el modo lectura.

### cancha-ya-frontend
- `lib/types/public.ts` suma `playersChooseCourt`.
- `booking-picker.tsx`:
  - sin la opción, no se muestran las canchas;
  - la barra inferior dice deporte y hora en vez de la cancha.
- `confirm-form.tsx`: "Dónde" pasa a ser `Fútbol 5 · Club X`.
- `booking-done.tsx`, `booking-state-screens.tsx`, `cancel-section.tsx` y `lib/calendar.ts` usan un helper `courtLabel(b)`: la cancha, o el deporte cuando la opción está apagada.

## Orden de ejecución
1. API: migración, entidad, DTO, configuración y vistas públicas, con test int de la configuración. (~30 min)
2. API: asignación en `create`, con los 4 tests int. (~45 min)
3. Dashboard: interruptor + ui-tester. (~30 min)
4. Frontend: ocultar las canchas en el picker, la confirmación y las vistas de la reserva + ui-tester. (~45 min)
5. Code review, PRs (merge de la API primero) y Trello.

## Riesgos / preguntas abiertas
- **Cambia para los clubes piloto:** como el valor por defecto es "apagado", desde el deploy sus jugadores dejan de elegir cancha. Conviene avisarles, o prenderlo a mano a los que lo quieran.
- **Canchas del mismo deporte con distinto precio a la misma hora:** el jugador ve el precio de la primera libre. Si esa se ocupa y la siguiente cuesta distinto, recibe "se ocupó" aunque quede otra cancha. Es raro y es el comportamiento seguro.
