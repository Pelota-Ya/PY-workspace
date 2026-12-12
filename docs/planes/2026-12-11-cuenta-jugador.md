# Cuenta del jugador (sin registro)

## Objetivo
El jugador ve sus turnos por jugar, su historial y sus turnos fijos, y cancela desde un solo lugar, en todos los clubes donde reserva. No llena ningún formulario de registro: la cuenta se crea sola con el nombre y el celular de su primera reserva, con un PIN al azar que puede cambiar. Al club le ahorra los "¿a qué hora tenía el turno?" y los "cancelame el del jueves" por WhatsApp.

## Criterios de aceptación
1. Un celular que nunca reservó hace su primera reserva y la confirmación muestra "Tu clave para entrar: 482913", con botón Copiar. El navegador queda con la sesión abierta y no se pide ningún dato extra.
2. Ese jugador entra a "Mis turnos" y ve sus turnos por jugar (club, cancha, día y hora en la zona del club), su historial (jugados, cancelados, no vino) y sus turnos fijos con el estado de cada pedido.
3. Cancela un turno por jugar desde "Mis turnos" con la misma política del club que hoy aplica el link de la reserva. Fuera de plazo, el botón no aparece y se explica por qué.
4. En otro celular entra con su número y su PIN. Con un PIN incorrecto ve "El número o la clave no coinciden" (no dice cuál de los dos). Después de 5 intentos fallidos, ese número queda trabado 15 minutos.
5. Cambia el PIN desde su cuenta: pone el actual y uno nuevo de 6 dígitos. Las otras sesiones se cierran.
6. Si reserva con sesión abierta en otro club, ese turno aparece en "Mis turnos" junto con los del primero.
7. Si reserva sin sesión con un número que ya tiene cuenta, la reserva sale igual que hoy, no se muestra ningún PIN y la confirmación dice "¿Ya tenés cuenta? Entrá con tu clave para verlo en Mis turnos".
8. Si se olvidó el PIN, el encargado de un club donde jugó toca "Generar clave nueva" en el panel, le pasa el PIN por WhatsApp (con el mensaje ya escrito) y se cierran las sesiones anteriores. La acción queda auditada.
9. Una sesión de jugador nunca da acceso al panel ni al admin, y al revés tampoco.

## Fuera de alcance
- Verificar el teléfono por SMS o WhatsApp: ya está en PENDIENTES como tarea aparte.
- "Olvidé mi clave" automático: necesita mensajes salientes, que hoy no tenemos.
- Editar nombre o teléfono, borrar la cuenta, login social o email.
- Reservar o modificar turnos desde la cuenta. Se reserva desde el link del club, como hoy.
- Buscador o listado de clubes.

## Supuestos tomados
- **Una cuenta por celular, para todos los clubes.** Tabla nueva `players`. `customers` sigue siendo por club (el club conserva sus datos y su nivel de confianza) y se le suma `player_id`.
- **El PIN tiene 6 dígitos al azar** (`crypto.randomInt`), se guarda con bcrypt y se muestra una sola vez. Elegimos 6 y no 4 porque con 4 dígitos, aun con el bloqueo, alguien que sabe tu número lo adivina en días.
- **Un club se vincula a la cuenta solo cuando el jugador reserva ahí con la sesión abierta**, o en el club donde se creó la cuenta. No se vinculan todos los `customers` con el mismo número de una: como el teléfono no está verificado, alguien que reserva primero con tu número vería tu historial en otros clubes.
- **El encargado puede resetear el PIN solo de los jugadores vinculados a su club** (owner y staff), con auditoría.
- La sesión va en una cookie propia `py_player_session`, separada de la del panel (`py_session`), con audiencia `player` en el JWT y su propio guard. Dura 90 días.
- El link de la reserva (`/[slug]/reserva/[token]`) sigue funcionando igual, sin cuenta.

## Cambios por repo

### pelota-ya-api
**Entidades y migración** (skill `migracion-typeorm`):
- `players`: `id`, `phone_e164` (único), `name`, `pin_hash`, `session_version` (int), `failed_logins` (int), `locked_until` (timestamptz null), timestamps.
- `customers.player_id` uuid null, FK a `players` `ON DELETE SET NULL`, con índice.

**Módulo `players/`** (skills `nest-modulo` y `endpoint-seguro`):
- `player-auth.service.ts`: login con bloqueo por número, emitir y verificar el JWT (`aud: 'player'`, `sv: session_version`), cambiar PIN, resetear PIN.
- `player-account.service.ts`: turnos por jugar, historial, turnos fijos, cancelar. Siempre filtra por `customer.playerId = sesión` y reusa `booking-lifecycle.service.ts` para cancelar con la política del club.
- `player-auth.guard.ts`: lee solo `py_player_session` y rechaza tokens sin `aud: 'player'`. Los guards del panel y del admin rechazan `aud: 'player'`.
- `session-cookie.ts`: agregar `py_player_session` → marcador `py_player`.

**Endpoints** (todos bajo `/public/player`, con throttle):
| Método y ruta | Entrada | Salida |
|---|---|---|
| `POST /public/player/login` | `{ phone, pin }` | `{ name }` y la cookie. 5 por minuto por IP, más el bloqueo por número. |
| `POST /public/player/logout` | — | 204 |
| `GET /public/player/me` | — | `{ name, phone }` |
| `PATCH /public/player/me/pin` | `{ currentPin, newPin }` (6 dígitos) | 204. Sube `session_version` y renueva la cookie actual. |
| `GET /public/player/bookings?scope=upcoming\|history` | — | lista con club (nombre, slug, zona horaria), cancha, `startsAt`/`endsAt`, estado y `canCancel` |
| `POST /public/player/bookings/:id/cancel` | — | la reserva actualizada. 404 si no es suya. |
| `GET /public/player/recurring-bookings` | — | turnos fijos y pedidos con su estado |

**Cambios en lo que ya existe:**
- `POST /public/clubs/:slug/bookings` (`public-bookings.service.ts`): dentro de la misma transacción, si el número no tiene cuenta, la crea, vincula el `customer`, devuelve `playerPin` una sola vez y abre la sesión. Si hay sesión de jugador con el mismo número, vincula el `customer` de este club. Si hay sesión pero el número es otro, no vincula nada (reservó para otra persona). Si el número ya tiene cuenta y no hay sesión, no cambia nada y devuelve `hasAccount: true`.
- Panel: `POST /panel/clubs/:clubId/customers/:customerId/player-pin` → `{ pin }`, solo si el customer está vinculado. Auditado y con throttle.

**Tests** (skill `tests-jest`): primera reserva crea la cuenta y devuelve el PIN; segunda reserva sin sesión no devuelve PIN; reserva con sesión en otro club vincula; reserva con sesión y otro número no vincula; login correcto, incorrecto y bloqueo a los 5 intentos; cambiar PIN invalida las sesiones viejas; cancelar el turno de otro da 404; cancelar fuera de plazo da error; token de jugador rechazado en `/panel/**` y `/admin/**`; reset de PIN desde un club no vinculado da 404.

### pelota-ya-frontend
- `lib/services/player.service.ts` sobre el `api-client`.
- Confirmación de la reserva: bloque "Tu clave para entrar" con Copiar y "Guardala: con tu número y esta clave ves tus turnos desde cualquier celular". O el aviso de "¿Ya tenés cuenta?".
- `/mis-turnos`: login (celular + PIN, con teclado numérico) si no hay sesión, o pestañas Por jugar · Historial · Fijos. Cancelar abre una confirmación.
- `/mis-turnos/clave`: cambiar PIN.
- Link "Mis turnos" en el encabezado (perfil del club y portada) cuando existe la cookie `py_player`.
- Esto cubre el pendiente "Mis turnos" de PENDIENTES.

### pelota-ya-dashboard
- En el detalle del cliente o del turno: "Generar clave nueva" (solo si tiene cuenta), con confirmación. Muestra el PIN y el botón "Mandárselo por WhatsApp" con el mensaje ya escrito.
- `lib/services/customers.service.ts`: `resetPlayerPin`.

## Orden de ejecución
1. Migración y entidad `players` y `customers.player_id`. Test: la migración corre y se revierte.
2. Servicio y guard de auth del jugador, con la cookie. Tests de login, bloqueo y audiencia cruzada con panel y admin.
3. Crear y vincular la cuenta en la reserva pública. Tests de los 4 casos.
4. Endpoints de la cuenta: turnos, historial, fijos y cancelar. Tests de pertenencia y política.
5. Cambiar PIN y reset desde el panel. Tests de `session_version` y de club no vinculado.
6. `/contrato-api`: tipos en frontend y dashboard.
7. Frontend: PIN en la confirmación, después `/mis-turnos`, después cambiar PIN, después el link del encabezado. `ui-tester` a 375px.
8. Dashboard: "Generar clave nueva". `ui-tester`.
9. `code-reviewer` y `security-reviewer`, y PRs a `develop` en los 3 repos.

## Riesgos y preguntas abiertas
- **El teléfono no está verificado.** Si alguien reserva primero con tu número, se queda con la cuenta. Lo acota el vínculo por club (no ve tus otros clubes) y se arregla con un reset desde el panel, pero recién se resuelve del todo con la verificación por SMS o WhatsApp.
- **El PIN se ve una sola vez.** Si el jugador no lo guarda, depende del reset del club. Esto le suma trabajo al encargado, así que hay que medir cuántos resets piden los clubes piloto.
- **Cookie del jugador en la web pública y CORS:** el pendiente de orígenes por área (CORS) se vuelve más importante, porque ahora la web del jugador también tiene sesión.
- **Datos personales:** "Mis turnos" junta reservas de varios clubes en un solo lugar. Hay que revisarlo con `security-reviewer`.
