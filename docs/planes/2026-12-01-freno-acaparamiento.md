# Freno al acaparamiento de turnos

## Objetivo

Que nadie pueda llenar las canchas de un club con reservas falsas desde la web, sin ponerle trabas al jugador de siempre. Un número que el club nunca vio reserva poco. El que viene seguido reserva tranquilo. El que falta pierde confianza. Si igual entra una ráfaga sospechosa, el encargado la ve y la cancela con un toque.

## Decisiones (2026-12-01)

| Tema | Decisión |
|---|---|
| Topes de reservas activas desde la web | Número **nuevo**: 2. Número **conocido**: 7. **De confianza**: sin tope. Configurables por club. |
| Pasar a conocido | Automático, apenas un turno se juega sin que el encargado marque "no vino". |
| Strikes ("no vino") | El primero: un conocido vuelve a nuevo. Dos en 90 días: queda **bloqueado para la web**. El club lo desbloquea con un toque. Los strikes de más de 90 días no cuentan. |
| Modo "aprobar reservas de números nuevos" | Opcional por club, apagado por defecto. La reserva queda **pendiente y ocupa el horario**. Si el club no la aprueba hasta 2 h antes del turno, se cancela sola. |
| Alerta de ráfaga | En el panel ahora (banner en "Hoy"). Por email o WhatsApp cuando exista el módulo de avisos. |
| Captcha | Cloudflare Turnstile en modo invisible, en el POST de reserva pública. |

## Niveles de confianza

Los calcula una función pura a partir del cliente y de su historial en ese club:

1. Si el encargado lo marcó **bloqueado** → `blocked`.
2. Si lo marcó **de confianza** → `trusted`.
3. Cuenta los **strikes**: reservas `no_show` de los últimos 90 días, posteriores a `strikes_cleared_at`. Con 2 o más → `blocked`.
4. Si tiene un turno `completed` posterior a su último strike vigente (o cualquier `completed`, si no tiene strikes) → `known`.
5. Si no → `new`.

**Desbloquear** pone `strikes_cleared_at = now()` y borra la marca manual, así que el cliente vuelve a `new` o `known`. Los turnos que carga el encargado (manuales o fijos) no pasan por los niveles: el bloqueo es **solo para la web**.

## Criterios de aceptación

- [ ] Un número nuevo no puede tener más de 2 reservas web activas en un club. La tercera responde 422 `TOO_MANY_BOOKINGS`.
- [ ] Un número que ya jugó un turno (completado, sin "no vino") puede tener hasta 7.
- [ ] Un número de confianza no tiene tope.
- [ ] El encargado marca "No vino" en un turno que ya empezó. Si era conocido, el cliente vuelve a nuevo. Con 2 "no vino" en 90 días, la web responde 403 `PHONE_BLOCKED` ("No podés reservar por la web con este número. Escribile al club.").
- [ ] "Sí vino" deshace un "No vino" marcado por error.
- [ ] El encargado puede marcar a un cliente de confianza, bloquearlo o desbloquearlo desde el detalle del turno.
- [ ] Los turnos confirmados que ya terminaron pasan solos a `completed` (job cada 15 minutos).
- [ ] Con "aprobar números nuevos" activado, la reserva web de un número nuevo queda `pending_approval`. Ocupa el horario (nadie más lo puede reservar) y el jugador ve "Esperando confirmación del club".
- [ ] El encargado aprueba o rechaza desde la agenda. Si no hace nada, a 2 h del turno se cancela sola y el horario se libera.
- [ ] Si entran N reservas web de números nuevos en M minutos (por defecto 4 en 30), la pantalla "Hoy" muestra un banner con el detalle.
  - Desde el banner se cancela todo el lote, o la selección que deje marcada, en una sola acción.
  - "Está todo bien" oculta la alerta.
- [ ] El POST de reserva pública exige un token de Turnstile válido. Sin token, o con un token inválido, responde 400 `CAPTCHA_FAILED`.
- [ ] El dueño configura desde el panel: tope nuevo, tope conocido, aprobar números nuevos (sí/no), umbral de ráfaga (cantidad y minutos).
- [ ] El nivel de confianza de un número **nunca** sale por las rutas públicas.
- [ ] Con dos POST simultáneos, ningún tope se puede superar (lock como el actual).

## Fuera de alcance

- Verificación del teléfono por SMS o WhatsApp (sigue en PENDIENTES, 🟢).
- Seña con Mercado Pago (fase 2).
- Alerta por email o WhatsApp: se suma cuando exista el módulo `notifications/`.
- Pantalla de clientes con búsqueda e historial: es otro pendiente. Acá las acciones sobre el cliente están en el detalle del turno.
- Topes distintos por horario pico.

## Supuestos tomados

- **Si Cloudflare no responde** (timeout de 3 s), la reserva **se acepta** igual y queda logueado: fail-open. Los topes por nivel siguen aplicando. Si no, una caída de Cloudflare dejaría a todos los clubes sin reservas web.
- Para marcar "No vino", el turno tiene que haber empezado y no puede tener más de 7 días.
- Las reservas pendientes cuentan para el tope del número, igual que las confirmadas.
- El nivel del cliente se guarda como foto en la reserva (`customer_tier`) al crearla. La marca "Nuevo" en la agenda y el cálculo de ráfaga usan esa foto, no el nivel de hoy.
- El plazo de 2 h para aprobar es una constante. Si algún club pide cambiarlo, se vuelve configurable.
- La cancelación en lote ignora la política de cancelación (la hace el club) y tiene un máximo de 50 reservas por llamada.

## Cambios por repo

### cancha-ya-api

**Migración `AntiHoardingTrust`** (con `down`):

- `clubs`:
  - Columnas nuevas: `max_active_bookings_new` (int, default 2, ≥1), `max_active_bookings_known` (int, default 7, ≥1), `require_approval_for_new` (bool, default false), `burst_threshold` (int, default 4, entre 2 y 50), `burst_window_minutes` (int, default 30, entre 5 y 240), `burst_ack_at` (timestamptz null).
  - Se elimina `max_active_bookings_per_phone`. Su valor actual pasa a `max_active_bookings_known` solo si es mayor que 7.
- `customers`: `trust_override` (varchar null, CHECK `trusted` | `blocked`) y `strikes_cleared_at` (timestamptz null).
- `bookings`:
  - Nuevo estado `pending_approval` en el CHECK de `status`.
  - `customer_tier` (varchar null: `new` | `known` | `trusted`), `approved_at` y `approved_by_user_id`.
  - Recrear la exclusion constraint `bookings_no_overlap` con `WHERE (status IN ('confirmed','pending_approval'))`.
  - Índice `(club_id, source, created_at)` para la consulta de ráfaga.

**Código:**

- `ACTIVE_STATUSES = ['confirmed', 'pending_approval']`.
- `customers/core/trust.ts` (pura): `customerTier(input, now, policy) → 'new' | 'known' | 'trusted' | 'blocked'`, más `activeLimitFor(tier, club)`.
- `customers/customer-trust.service.ts`: carga el historial y llama a la función pura.
- `bookings/public-bookings.service.ts`: dentro del lock actual,
  - calcula el nivel; si es `blocked` → 403 `PHONE_BLOCKED`;
  - aplica el tope del nivel;
  - si `require_approval_for_new` está activo y el nivel es `new` → `pending_approval`;
  - guarda `customer_tier`.
- `common/turnstile.service.ts`:
  - `verify(token, ip)` contra `https://challenges.cloudflare.com/turnstile/v0/siteverify`, con timeout de 3 s (fail-open).
  - Env `TURNSTILE_SECRET_KEY`, **obligatoria y sin default**. En local, tests y CI se usa la clave de prueba de Cloudflare que siempre pasa.
- `bookings/booking-lifecycle.service.ts` (cron cada 15 min):
  - `confirmed` con `ends_at < now` → `completed`;
  - `pending_approval` con `starts_at - 2h < now` → `cancelled` (`cancelled_by = system`, motivo `approval_expired`).
  - Las dos operaciones son idempotentes.

**Endpoints del panel** (todos con `ClubAccessGuard`; roles owner y staff salvo que se indique):

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| POST | `/clubs/:clubId/bookings/:id/no-show` | — | `BookingView` |
| POST | `/clubs/:clubId/bookings/:id/attended` | — | `BookingView` (deshace no-show → `completed`) |
| POST | `/clubs/:clubId/bookings/:id/approve` | — | `BookingView` |
| POST | `/clubs/:clubId/bookings/:id/reject` | — | `BookingView` (→ `cancelled`) |
| POST | `/clubs/:clubId/bookings/cancel-batch` | `{ bookingIds: uuid[] (1..50) }` | `{ cancelled: number }` |
| PATCH | `/clubs/:clubId/customers/:customerId/trust` | `{ action: 'trust' \| 'block' \| 'unblock' \| 'reset' }` | `{ tier, strikes }` |
| GET | `/clubs/:clubId/alerts` | — | `{ burst: { count, since, bookings: BookingView[] } \| null, pendingApprovals: number }` |
| POST | `/clubs/:clubId/alerts/burst/ack` | — | `204` |
| PATCH | `/clubs/:clubId/settings/web-bookings` | `{ maxActiveNew, maxActiveKnown, requireApprovalForNew, burstThreshold, burstWindowMinutes }` | settings (**solo owner**) |

**Cambios en rutas existentes:**

- `BookingView` del panel suma `customerTier` y `customer: { strikes, tier }`.
- POST `/public/clubs/:slug/bookings` suma `turnstileToken` (obligatorio). La respuesta incluye `status` (`confirmed` | `pending_approval`).
- GET de gestión de la reserva pública muestra `pending_approval`.

**Tests:**

- Unitarios de `customerTier`: nuevo, conocido, strike que baja, 2 strikes bloquean, strike de hace 91 días no cuenta, desbloqueo, override.
- Unitarios del job de ciclo de vida.
- Turnstile con `fetch` mockeado: válido, inválido, timeout que acepta igual.
- Integración:
  - la reserva pendiente ocupa el horario;
  - el tope de nuevo con 2 POST simultáneos;
  - bloqueado → 403;
  - lote cancela solo reservas del club;
  - `down` de la migración.
- Actualizar `docs/contrato-api.md`.

### cancha-ya-frontend

- `components/booking/confirm-form.tsx`:
  - widget Turnstile invisible (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`) y token en el POST;
  - si el token vence, se regenera solo.
- Mensajes para `PHONE_BLOCKED`, `TOO_MANY_BOOKINGS` y `CAPTCHA_FAILED` ("No pudimos verificar que no seas un robot. Probá de nuevo.").
- `app/[slug]/reserva/[token]`: estado "Esperando confirmación del club" para `pending_approval`, con el aviso de que, si el club no confirma, se cancela sola.
- Tipos en `lib/types/public.ts` y `.env.example`.

### cancha-ya-dashboard

- **Agenda:**
  - marca "Nuevo" en reservas web con `customerTier = new`;
  - las reservas pendientes se ven distintas, con botones Aprobar y Rechazar;
  - contador de pendientes.
- **Detalle del turno:**
  - "No vino" y "Sí vino";
  - el cliente con nivel y faltazos ("1 faltazo");
  - acciones: de confianza, bloquear para la web, desbloquear.
- **Pantalla "Hoy":** banner de ráfaga ("Entraron 5 reservas de números nuevos en 20 min"), que abre un sheet con la lista ya seleccionada.
  - "Cancelar 5 reservas" con confirmación.
  - "Está todo bien" (ack).
- **Club → "Reservas por la web":** formulario con los 5 ajustes, solo para el dueño.
- Services en `lib/services/panel.service.ts`, tipos en `lib/types/panel.ts` y tests de los schemas zod.

## Orden de ejecución

Cada paso deja todo compilando y los tests en verde.

1. **API: migración.** Columnas, estado, constraint e índice. Tests de integración: la reserva pendiente ocupa el horario y la migración se revierte (`down`). ~45 min.
2. **API: función `customerTier` y topes**, con unitarios de todos los casos. ~45 min.
3. **API: creación pública con niveles** (bloqueo, tope y modo aprobación) y foto `customer_tier`. Tests de integración, incluido el de concurrencia. ~60 min.
4. **API: Turnstile.** Servicio, env obligatoria, clave de prueba en `.env.example` y en el CI, y tests con fetch mockeado. ~40 min.
5. **API: job de ciclo de vida** (completar y vencer pendientes). ~40 min.
6. **API: endpoints del panel** (no-show, attended, approve, reject, trust). Tests y mapa de acceso. ~60 min.
7. **API: alertas, ack, cancelación en lote y settings.** Tests: la ráfaga se calcula bien, el lote no toca otros clubes y settings es solo para el dueño. ~60 min.
8. **Contrato:** `docs/contrato-api.md` y tipos espejo en frontend y dashboard (`/contrato-api`). ~20 min.
9. **Frontend:** Turnstile, mensajes de error y estado pendiente. Tests y prueba manual a 375 px. ~60 min.
10. **Dashboard:** marcas y acciones del detalle (no vino, confianza, aprobar y rechazar). ~60 min.
11. **Dashboard:** banner de ráfaga, sheet de cancelación en lote y formulario de ajustes. ~60 min.
12. **E2E en el navegador:**
    - número nuevo: dos reservas pasan y la tercera se rechaza;
    - "no vino" dos veces → bloqueado;
    - ráfaga → banner → cancelar el lote.
    
    Después, `code-reviewer` y `security-reviewer`. ~45 min.
13. **Cierre:** marcar en `PENDIENTES.md` este ítem, "Estados después del turno" (API) y "Marcar no vino" (dashboard).

## Cambios después de la revisión de la API (2026-12-01)

`code-reviewer` y `security-reviewer` encontraron problemas reales. Lo que cambió respecto de lo de arriba:

- **Bloqueado y sobre el tope dan la misma respuesta** (`TOO_MANY_BOOKINGS`, 422). No existe `PHONE_BLOCKED`: reservar con el teléfono de otro no puede revelar si ese número está bloqueado.
- **Nombre escrito (`submitted_name`):** cada reserva web guarda el nombre que se escribió. Al jugador se le muestra ese, nunca el que el club tiene guardado para el teléfono. El panel recibe `nameMismatch` si no coinciden: posible reserva con el número de otro, así que conviene mirar antes de marcar "no vino".
- **Pasar a conocido:**
  - Un turno **web** jugado cuenta recién **7 días después**, que es el plazo para marcar "no vino". Si no, un número inventado subía de nivel solo porque el encargado no marcaba nada.
  - Los turnos que carga el club cuentan en el momento.
- **Los topes cuentan solo reservas web.** Los turnos manuales y fijos no consumen el tope.
- **Un turno que empieza en menos de 2 h no queda pendiente**, aunque el club tenga el modo aprobación: se confirma. Si no, el job la cancelaba a los pocos minutos.
- **Cancelar una pendiente:** el jugador puede hacerlo siempre. La política de cancelación aplica a las confirmadas.
- **"Sí vino"** deja el turno como `completed` y no vuelve a ocupar la cancha.
- **Aprobar** solo se puede antes de que empiece el turno.
- **Desbloquear** compara contra cuándo se marcó el "no vino" (`no_show_at`), no contra el horario del turno.
- **Permisos sobre un cliente:** bloquearlo lo puede hacer cualquier encargado; marcarlo de confianza o desbloquearlo, **solo el dueño**. Queda registrado quién y cuándo.
- **La cancelación en lote** solo toca reservas web futuras.
- **Turnstile:**
  - En producción la API no arranca con la clave de prueba de Cloudflare.
  - En producción exige `TURNSTILE_ALLOWED_HOSTNAMES` y rechaza captchas resueltos en otro dominio.
- **Motivo de la cancelación:** la pendiente que vence queda con `cancel_reason = 'approval_expired'`, para que el jugador vea por qué se canceló.

Lo que quedó para después está en `PENDIENTES.md`:
- tope por IP;
- auditoría de cancelaciones;
- alerta cuando Turnstile no responde;
- verificación del teléfono, que subió de prioridad;
- test de permisos por HTTP.

## Riesgos y preguntas abiertas

- **Cloudflare:** hay que crear una cuenta gratis y un sitio Turnstile para `canchaya.com.ar` para tener las claves reales. Hasta el deploy alcanzan las claves de prueba.
- **CSP del frontend:** cuando se haga la CSP completa (pendiente 🟢), permitir `challenges.cloudflare.com` en `script-src` y `frame-src`.
- **Encargados que no marcan "no vino":** sin eso, los strikes no existen y todos terminan como conocidos. Conviene que el detalle del turno muestre "No vino" en grande apenas termina el turno, y medir en el piloto cuánto lo usan.
- **Club con modo aprobación y encargado que no mira el panel:** las reservas de nuevos vencen solas a 2 h del turno. El jugador puede perder el turno sin enterarse hasta que mira su link. Se resuelve del todo cuando existan los avisos.
