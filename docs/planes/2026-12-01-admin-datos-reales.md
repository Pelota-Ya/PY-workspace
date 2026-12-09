# Admin con datos reales (solo lectura)

## Objetivo

Que el equipo de Pelota Ya entre al backoffice (`pelota-ya-admin`) con su usuario y vea los **datos reales** de la base:
- los clubes, con su uso, su estado de onboarding y los que están en riesgo de abandono;
- los números del inicio;
- el estado del sistema.

Hoy el admin muestra datos de ejemplo porque la API no tiene las rutas `/admin/**`.

## Decisiones (2026-12-01)

| Tema | Decisión |
|---|---|
| Alcance | **Solo lectura**: login, Inicio, Clubes (lista y ficha) y Sistema. Las acciones que cambian datos van en otro corte, cada una con auditoría. |
| 2FA | **Después, antes del deploy**: queda como bloqueante del deploy en `PENDIENTES.md` y en Trello. En este corte, email y contraseña. |
| "Último uso del panel" | **Registrar el uso real**: se guarda la última vez que alguien del club usó el panel, como máximo una escritura cada 10 minutos. |

## Criterios de aceptación

- [ ] Con `NEXT_PUBLIC_API_MOCKS=false`, el admin muestra los clubes de la base local (hoy: Club Los Aromos), con números reales.
- [ ] Solo entra al admin un usuario con `platform_role` (`superadmin`, `support` o `sales`). Un dueño o encargado de club recibe "Email o contraseña incorrectos.", igual que un email inexistente.
- [ ] **Sesiones separadas:**
  - la del admin va en la cookie `py_admin_session`, firmada con `aud: 'py-admin'` y vigente 8 h;
  - la cookie del panel no abre `/admin/**`, y la del admin no abre las rutas del panel.
- [ ] Sin sesión, el admin redirige a `/login`. Con la sesión vencida o inválida, la API responde 401 y el admin vuelve al login.
- [ ] Cada login del admin, exitoso o fallido, queda en `admin_audit_log` con email, IP y resultado.
- [ ] **Último uso del panel:** cada vez que un miembro del club usa el panel, `club_members.last_active_at` se actualiza, con un máximo de una escritura cada 10 minutos.
- [ ] **Clubes en riesgo:** clubes en piloto o activos que llevan 7 días o más (calendario, en la hora del club) sin uso del panel. Es la misma regla para la lista y para el número del Inicio.
- [ ] **Lista de clubes:** buscador por nombre, slug o ciudad, filtros por estado y "en riesgo", paginada de a 20.
- [ ] **Ficha del club:**
  - datos del club, dueño (nombre y teléfono) y uso;
  - checklist de onboarding calculado: datos y slug, canchas, franjas de precio, usuario dueño, link en WhatsApp (se toma como hecho si hubo alguna reserva web) y primera reserva online.
- [ ] **Inicio:** clubes activos y en piloto, reservas de los últimos 7 días contra los 7 anteriores, % de reservas online en 30 días y cantidad de clubes en riesgo.
- [ ] **Sistema:**
  - API arriba;
  - base de datos con su tiempo de respuesta;
  - job de turnos fijos con su última corrida desde que arrancó la API y los conflictos sin resolver.
- [ ] Hay un script para crear el primer usuario del equipo. **La contraseña la escribís vos en tu terminal**: nunca pasa por el chat ni queda en archivos.

## Fuera de alcance

- 2FA (antes del deploy).
- Acciones que cambian datos: alta asistida, editar o suspender clubes, cambiar de estado, impersonar, soporte de reservas, resetear contraseñas.
- Auditoría de acciones (en este corte solo se auditan los logins, porque no hay acciones).
- Notas internas por club, plan y suscripción (`plan` y `notes` vienen en `null`).
- Errores recientes de la API y versión desplegada en Sistema.

## Supuestos tomados

- **Último uso:** el uso del panel se registra en `ClubAccessGuard`, que ya carga la membresía en cada ruta `/clubs/:clubId/**`. Es un `UPDATE … WHERE last_active_at IS NULL OR last_active_at < now() - 10 min`, sin lecturas extra.
- **Login:** el admin tiene su propio endpoint (`POST /admin/auth/login`). Los logins del panel y del admin no se mezclan.
- **Roles:** las tres rutas de lectura las pueden usar los tres roles de plataforma. Cuando lleguen las acciones, cada una declara qué roles la pueden usar.
- **Job de turnos fijos:** la última corrida se guarda en memoria. Si la API se reinicia, Sistema muestra "sin corridas desde el último reinicio" como aviso, no como error.
- **Origen online:** el "% online" cuenta las reservas `web` sobre todas las reservas (sin bloqueos ni canceladas) de los últimos 30 días.

## Cambios por repo

### pelota-ya-api

**Migración `AdminReadOnly`** (con `down`):
- `club_members.last_active_at timestamptz NULL`.
- Tabla `admin_audit_log`:
  - columnas: `id`, `created_at`, `actor_user_id` (null si el login falla), `action` (`login_ok` / `login_failed`), `club_id` (null), `ip`, `detail jsonb`;
  - índice por `created_at`.

**Auth del admin** (zona sensible):
- **Cookie y sesión:** `auth/admin-session.ts` define la cookie `py_admin_session`, el `aud: 'py-admin'` y la vigencia de 8 h.
- **Guard global (`JwtAuthGuard`):**
  - una ruta marcada con `@AdminArea()` (decorador de clase) lee **solo** `py_admin_session` y verifica `aud = py-admin`;
  - el resto lee **solo** `py_session` y rechaza tokens que traigan `aud`.
  - Sigue siendo default-deny.
- **`PlatformRoleGuard`:** exige `user.platformRole` y, si la ruta lo declara, uno de `@PlatformRoles(...)`. Si no tiene rol, responde 404, igual que `ClubAccessGuard`: no revela que la ruta existe.
- **`admin/admin-auth.controller.ts`:**
  - `POST /admin/auth/login`: es `@Public()` porque es el login, con límite de 5 intentos por minuto. Responde el mismo error que un email inexistente si el usuario no tiene rol de plataforma, y audita el intento.
  - `POST /admin/auth/logout`.
  - `GET /admin/auth/me`: devuelve `{ id, name, email, platformRole }`.

**Endpoints de lectura** (`admin/`, con `@AdminArea()` y `PlatformRoleGuard`):

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/admin/clubs?q&lifecycle&atRisk&page` | `Paginated<AdminClubSummary>` (contrato existente en `pelota-ya-admin/lib/types/admin.ts`) |
| GET | `/admin/clubs/:id` | `AdminClubDetail` |
| GET | `/admin/stats/overview` | `PlatformStats` |
| GET | `/admin/system/checks` | `SystemCheck[]` |

- Las métricas por club se calculan en SQL con agregados (una consulta para la página entera, sin N+1).
- La regla de "en riesgo" vive en un solo lugar: una función pura con test, que usa la zona horaria del club.
- `RecurringMaterializerService` guarda la hora y el resultado de su última corrida para que los lea Sistema.

**Script:** `npm run admin:create -- <email> <nombre> <rol>`.
- Pide la contraseña oculta por la terminal.
- Si el email ya existe, le asigna el rol.
- Nunca imprime la contraseña.

**Tests:**
- Unitarios:
  - regla de "en riesgo": 6 días no, 7 sí, zona horaria, club en onboarding nunca;
  - checklist de onboarding;
  - `% online`.
- Integración:
  - un dueño de club no puede loguearse al admin;
  - la cookie del panel recibe 401/404 en `/admin/clubs`;
  - la cookie del admin recibe 401 en `/clubs/:id/agenda`;
  - un login fallido queda auditado;
  - la lista devuelve los números esperados con datos armados;
  - `last_active_at` se actualiza y respeta los 10 minutos.
- Actualizar `docs/contrato-api.md`, sección Admin.

### pelota-ya-admin

- **Login real:**
  - `authService` en `lib/services`, contra `POST /admin/auth/login`;
  - el campo del código 2FA sale hasta que exista;
  - redirige a `next` solo si es una ruta interna (`safeNext`, como en el dashboard).
- **Header:** nombre, rol y "Cerrar sesión".
- **Sesión vencida:** cualquier 401 de la API manda al login.
- **Variables:** `.env.example` pasa a `NEXT_PUBLIC_API_MOCKS=false`, y `scripts/dev.mjs` deja de forzar `true` al crear el `.env.local`. Los mocks siguen existiendo para trabajar en las pantallas sin API.
- **Pantallas:** Inicio, Clubes, Ficha y Sistema ya consumen el contrato. Se ajustan solo si algún dato real lo pide (por ejemplo, plan y notas en `null`).

## Orden de ejecución

1. **API: migración**, entidad `AdminAuditLog` y `last_active_at`. Prueba: ciclo `up`/`down` en el CI. ~30 min.
2. **API: sesiones separadas** (`@AdminArea`, `JwtAuthGuard`, `PlatformRoleGuard`), login, logout y me del admin, con auditoría de logins. Tests de integración de separación de cookies y del dueño de club rechazado. ~90 min.
3. **API: registrar el uso del panel** en `ClubAccessGuard`, con test de los 10 minutos. ~30 min.
4. **API: lecturas** (clubes, ficha, overview, sistema) con funciones puras y tests. ~120 min.
5. **API: script `admin:create`** y contrato. ~30 min.
6. **Admin:** login real, header con sesión, manejo de 401, mocks apagados por defecto. Lint, typecheck, tests y build. ~60 min.
7. **Prueba de punta a punta** con tu usuario del equipo contra la base local. `code-reviewer` y `security-reviewer`, y después los PRs. ~45 min.

## Riesgos y preguntas abiertas

- **`JwtAuthGuard` es zona sensible:** el cambio hace que cada área lea solo su cookie. Los tests de integración tienen que cubrir los cuatro cruces: panel→panel, panel→admin, admin→admin y admin→panel.
- **Mismo usuario en los dos mundos:** alguien del equipo puede ser también dueño de un club de prueba. Va a tener dos sesiones separadas, una por cookie, y eso es lo esperado.
- **Riesgo de seguridad si se despliega sin 2FA:** por eso queda como bloqueante del deploy.
