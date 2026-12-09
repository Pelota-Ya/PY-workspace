# Link para que el dueño cree o cambie su contraseña

## Objetivo
Que el dueño de un club elija su contraseña en su propio teléfono, con un link que le mandamos por WhatsApp, sin que nadie del equipo la conozca. Sirve para el dueño nuevo y para el que se la olvidó.

## Criterios de aceptación
- En el alta de un club, la contraseña del dueño es **opcional**. Si queda vacía, el dueño se crea sin contraseña y no puede entrar con ninguna.
- Un club cuyo dueño no tiene contraseña aparece como **incompleto** en el admin: un paso nuevo en el checklist de la ficha ("El dueño eligió su contraseña") y una marca en la lista de clubes.
- En la ficha del club, **"Mandar link de contraseña"** genera un link y abre WhatsApp al celular del dueño con el mensaje escrito. También se puede copiar el link.
- Lo pueden usar `superadmin`, `support` y `sales`, con un **motivo** ("Alta del club", "Se olvidó la contraseña" u otro escrito). Cada link generado queda en la auditoría (quién, para qué club y dueño, y el motivo), sin el token.
- **Usar** el link también queda en la auditoría de cada club del dueño (`password_link_used`: cuándo, IP y navegador).
- Nunca sirve para cuentas del equipo (entran al admin con 2FA) ni para un dueño dado de baja (409 al generarlo).
- El link **vence a las 72 h** y **sirve una sola vez**. Generar uno nuevo anula el anterior.
- El dueño abre el link en el panel, ve su nombre y el del club, elige la contraseña (de 8 caracteres a 72 bytes, dos veces) y **queda logueado en su panel**.
- Al elegir la contraseña **se cierran todas las sesiones abiertas** de ese usuario (panel y admin).
- Un link vencido, usado o inventado muestra "Este link ya no sirve" con el botón "Pedinos uno nuevo". Nunca un 500.
- El endpoint público tiene límite de intentos, y el token se guarda hasheado: con la base filtrada no se puede usar un link.

## Fuera de alcance
- "Olvidé mi contraseña" en el login del panel, sin pasar por el equipo (por mail o por WhatsApp automático).
- Links para encargados (`staff`): no existen todavía (ítem "Equipo del club").
- Cambiar la contraseña desde adentro del panel, conociendo la actual.
- Mandar el WhatsApp de forma automática: lo manda la persona del equipo desde su teléfono.

## Supuestos tomados
- Un solo link vivo por usuario: el token se guarda en `users` (hash y vencimiento), sin tabla nueva.
- Al poner contraseña con el link se suben las sesiones con `sessionVersion`, que hoy solo controla el admin. Las sesiones del panel también pasan a llevarla. Efecto del deploy: todos los que tengan el panel abierto tienen que volver a entrar una vez. Antes del lanzamiento no importa.
- La URL del link la arma el admin con `NEXT_PUBLIC_PANEL_URL`. La API solo devuelve el token y el vencimiento, así que no necesita conocer el dominio del panel.
- Ruta del panel: `/clave/<token>`, pública en el middleware.
- **Decisión (2026-12-09, después de la revisión de seguridad):** los tres roles pueden generar el link siempre, aunque el dueño ya tenga contraseña. Eso deja que alguien de ventas o soporte se quede con el acceso a un club si se manda el link a sí mismo. Se aceptó a cambio de que soporte resuelva sin escalar; el control es la auditoría de quién lo generó (con motivo) y de quién lo usó (IP y navegador). Revisar si el equipo crece.
- Si el dueño no tiene celular cargado, el botón solo copia el link.

## Cambios por repo

### pelota-ya-api
- **Migración**: `users.password_hash` pasa a aceptar `null`. Columnas nuevas `password_link_hash` (text, null, `select: false`, índice único parcial) y `password_link_expires_at` (timestamptz, null, `select: false`), con un CHECK de que van los dos o ninguno. Con `down` reversible (el down falla si hay usuarios sin contraseña: decirlo en el mensaje).
- **`auth.service`**: `verifyCredentials` trata `passwordHash = null` como contraseña incorrecta, con el mismo tiempo de respuesta (usa `DUMMY_HASH`).
- **`jwt-auth.guard` + `setSession`**: el token del panel lleva `sv` y el guard lo compara siempre, no solo en el admin.
- **`PasswordLinkService`** (nuevo, `src/auth/password-link/`):
  - `create(userId)`: 32 bytes aleatorios en base64url; guarda el sha256 y vence en 72 h; devuelve `{ token, expiresAt }`.
  - `preview(token)`: busca por hash y vencimiento; devuelve `{ name, clubName }` o `LINK_INVALID`.
  - `use(token, password, { ip, userAgent })`: primero busca el link sin lock (un link inventado no cuesta bcrypt), calcula el bcrypt y en una transacción con lock del usuario guarda la contraseña, borra el link, suma `sessionVersion` y audita el uso. Un segundo uso da `LINK_INVALID`.
- **Endpoints**:
  - `POST /admin/clubs/:id/owners/:userId/password-link` (roles superadmin/support/sales) `{ reason }` → `{ token, expiresAt, owner: { name, phone } }`. Auditoría `password_link_created` con el motivo. 404 si no es dueño de ese club; 409 `OWNER_IS_TEAM` / `OWNER_INACTIVE`.
  - `GET /auth/password-link/:token` (público, 30/min, `no-store`) → `{ name, clubName }` · `LINK_INVALID` (410).
  - `POST /auth/password-link/:token` (público, 10/min, `no-store`) `{ password }` → setea la cookie de sesión del panel y devuelve lo mismo que el login · `LINK_INVALID` (410) · error de validación (sin gastar el link) si tiene menos de 8 caracteres o más de 72 bytes.
- **Admin, alta de club**: `password` opcional en `OwnerDto`; si viene, sigue pidiendo 8 o más caracteres.
- **Admin, consultas**: paso `owner_password` en `onboarding` y `ownerWithoutPassword: boolean` en la lista.
- **Tests**: unitarios de `PasswordLinkService` (vence, un solo uso, el link nuevo anula el viejo, el hash no es el token). De integración: alta sin contraseña → no entra; link → pone contraseña → entra y la sesión vieja queda afuera; link vencido o usado → 410; `sales` puede y alguien de un club no; login con `passwordHash = null` → 401.
- **`docs/contrato-api.md`**: los tres endpoints y los campos nuevos.

### pelota-ya-dashboard
- `app/clave/[token]/page.tsx` + `components/auth/set-password-form.tsx`: nombre del dueño y club, contraseña dos veces y el botón "Guardar y entrar". Al terminar, a `/` (que elige el club).
- `lib/services/panel.service.ts`: `authService.passwordLink`, `authService.setPassword`. `lib/schemas/password.ts`: 8 caracteres a 72 bytes.
- `middleware.ts`: `/clave/*` es pública.
- Estado "link que no sirve" con el link "Pedinos uno nuevo" (`support-link`) y "Ir a entrar".

### pelota-ya-admin
- `owner-fields.tsx` + `lib/schemas/club.ts`: contraseña opcional, con la ayuda "Si la dejás vacía, al terminar le mandás un link para que la elija él".
- Ficha del club: botón **"Mandar link de contraseña"** en la sección del dueño. Pide el motivo, genera el link y muestra "Mandar por WhatsApp" (`wa.me/<celular>?text=…` con "Hola <nombre>, este es tu link para elegir la contraseña del panel de <club> en Pelota Ya: <url> Vence el <fecha> y sirve una sola vez. No se lo pases a nadie."), "Copiar mensaje" y "Generar otro link". El mensaje y la URL salen de `lib/password-link.ts`; sin `NEXT_PUBLIC_PANEL_URL` muestra un error de configuración en vez de armar un link a otro entorno.
- Después de un alta sin contraseña: la ficha muestra el botón destacado.
- Lista de clubes: marca "Incompleto" si el dueño no tiene contraseña.
- `.env.example`: `NEXT_PUBLIC_PANEL_URL`.

## Orden de ejecución
1. **API: migración y login sin contraseña.** Migración + `verifyCredentials` con `null` + test de integración de login. (30 min)
2. **API: sesiones del panel con versión.** `sv` en el token del panel y en el guard + test "subir la versión saca la sesión". (30 min)
3. **API: `PasswordLinkService`** + tests unitarios. (45 min)
4. **API: endpoints públicos** + throttle + tests de integración (uso, vencido, doble uso). (45 min)
5. **API: endpoint del admin, alta opcional, onboarding y lista** + auditoría + tests + contrato. (45 min)
6. **Dashboard: página `/clave/[token]`** + service + middleware + tests del schema. `ui-tester` a 375 px. (60 min)
7. **Admin: contraseña opcional, botón con WhatsApp y marca "Incompleto"**. `ui-tester`. (60 min)
8. `code-reviewer` + `security-reviewer`, PRs hermanos en los tres repos y PENDIENTES/Trello.

## Riesgos / preguntas abiertas
- **Zona sensible (auth)**: cambia cómo se validan las sesiones del panel y agrega endpoints públicos. Va con `security-reviewer` antes del PR.
- El link viaja por WhatsApp: si el dueño lo reenvía, el que lo abre primero elige la contraseña. Lo mitiga que sirva una sola vez y venza a las 72 h. Si el dueño avisa, se manda otro, que anula el anterior.
- Las vistas previas de WhatsApp abren el link para armar la tarjeta. Como el GET solo muestra y no consume, la vista previa no lo gasta. Hay que confirmarlo en el `ui-tester` y probando en un teléfono real.
- Deploy: el `sv` en las sesiones del panel desloguea una vez a todos los que tienen sesión.
