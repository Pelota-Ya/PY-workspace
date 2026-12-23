# Pendientes — pelota-ya-api

Solo lo abierto. Lo terminado se mueve a `hechos.md`. Prioridades y cómo escribir un ítem: `../PENDIENTES.md`.

## pelota-ya-api

### Seguridad (señalado en la revisión del 2026-11-30)

- [ ] 🔴 **TRUST_PROXY_HOPS** en el hosting (Railway y Render suelen ser 1). Sin esto, el límite de intentos bloquea a todos a la vez.
- [ ] 🟢 **Error 500 con un email mal formado a propósito** (un surrogate suelto) en el login y en el link de contraseña: tendría que ser 400. No expone nada, solo ensucia los logs.
- [ ] 🟡 🧭 **Verificar el teléfono del jugador** con un código por SMS o WhatsApp. Tiene costo por mensaje. Sube de prioridad con los strikes: hoy alguien puede reservar con el número de otro, faltar dos veces y dejarlo bloqueado para la web. `nameMismatch` ayuda al encargado a darse cuenta, pero no lo evita.
- [ ] 🟡 **Tope de reservas web por IP y por club.** Con números inventados (2 reservas cada uno) y un servicio que resuelve captchas, se puede seguir acaparando. La alerta de ráfaga avisa pero no frena. Opción: guardar un hash de la IP en la reserva y contarlo en la misma transacción, o activar "aprobar números nuevos" solo mientras haya una ráfaga sin revisar.
- [ ] 🟢 **Alerta cuando Turnstile no responde.** Si Cloudflare se cae, las reservas pasan sin captcha (a propósito) y solo queda un warning en los logs. Sumar una métrica o aviso cuando pase seguido.
- [ ] 🟢 **No loguear `/public/bookings/*`** cuando se agregue el logging de requests (el token va en la URL).

### Producto (MVP)

- [ ] 🔴 **Link para que el dueño cree o cambie su contraseña.** Hoy la escribe en el celular del vendedor, y si se la olvida no hay forma de recuperarla (el login dice "Escribinos y te la reseteamos"). Mandarle por WhatsApp un link de un solo uso: la elige en su teléfono y queda adentro de su panel. **En revisión (2026-12-09):** rama `feat/owner-password-link` en PY-backend, PY-dashboard y PY-admin; plan en `docs/planes/2026-12-09-link-contrasena-dueno.md`. Link de 72 h y un solo uso, con motivo y auditado; la contraseña del alta pasa a ser opcional y el club figura "Incompleto" hasta que el dueño la elige. Al desplegar: cargar `NEXT_PUBLIC_PANEL_URL` en el admin (Vercel); los que tengan el panel abierto vuelven a entrar una vez. Marcar hecho al mergear.
- [ ] 🟢 **Posible error 500 al tocar una cancha mientras entra una reserva web.** Mover una fecha de un turno fijo, crear uno o aprobar un pedido bloquea la cancha con `pessimistic_write` (`FOR UPDATE`), que se puede trabar (`40P01`) con una reserva web simultánea en el mismo horario. En el turno manual se reprodujo y se arregló con `for_no_key_update`; en estos otros falta reproducirlo con un test y, si pasa, hacer el mismo cambio (`recurring-bookings.service.ts`, `recurring-occurrence-mover.service.ts`, `recurring-requests.service.ts`). No cambiar `court-deletion.service.ts`: ahí el `FOR UPDATE` hace falta. Señalado por el code-reviewer el 2026-12-16.
- [ ] 🟢 **El cliente queda guardado aunque el turno manual se rechace.** `createManual` crea o renombra al cliente antes de validar el horario: si después da `OUTSIDE_HOURS`, `SLOT_TAKEN` o `RECURRING_CLASH`, el cliente nuevo (o el nombre cambiado) queda igual. Pasarlo adentro de la transacción del turno, como en el alta de turnos fijos. Está listo cuando un turno rechazado no cambia nada en Clientes. Señalado por el code-reviewer el 2026-12-16.
- [ ] 🟢 **La jornada de la agenda se corta igual para todas las canchas.** `journeyWindow` usa la franja nocturna más larga del club, no la de cada cancha. Si la cancha A cierra el lunes a las 02:00 y la cancha B abre el martes a la 01:00, un turno de B a la 01:00 del martes aparece en el lunes de la agenda, aunque su horario ocupado figure en el martes. Afecta al Día, la Semana y el Mes, y solo pasa con franjas raras de madrugada. Se arregla con una ventana por cancha. Señalado por el code-reviewer el 2026-12-09.
- [ ] 🟡 **Aviso al club cuando entra una reserva web.** Email al principio y WhatsApp más adelante (módulo `notifications/`).
- [ ] 🟢 **Sumar `/clientes` a `npm run qa`** (lista de rutas en `scripts/qa/crawl.mjs`) y su buscador a `npm run qa:campos`.
- [ ] 🟢 **Cargar un turno con un celular que ya existe le cambia el nombre al cliente.** Lo vio el ui-tester el 2026-12-11. **Decidido (2026-12-19): avisar en la hoja.** **En revisión:** rama `feat/known-customer-notice` en PY-dashboard. Al escribir un celular que ya es de un cliente, la hoja de "Nuevo turno" completa el nombre si está vacío; si escribió otro, muestra "Este celular es de Juan Pérez" con "Usar Juan Pérez". Si guarda igual, la API le cambia el nombre al cliente, como antes. Marcar hecho al mergear.
- [ ] 🟢 **Datos del turno fijo al borrar una cancha.** La API no dice de qué turno fijo es cada fecha, así que el panel lo reconoce por nombre, día y hora: una fecha movida sale como turno suelto, y dos jugadores con el mismo nombre se pueden confundir. Además, si un turno fijo no tiene fechas agendadas, nadie le avisa a ese jugador. Falta mandar el id del turno fijo en `upcoming` y las semanas del mes en `recurring`. El teléfono en `recurring` (`customerPhone`) ya está desde el 2026-12-16 (PY-backend#71): falta que el panel lo use para avisar también a los turnos fijos sin fechas agendadas.
- [ ] 🟢 **Recordatorio al jugador** 2 h antes del turno.
- [ ] 🟢 **Rutas `/admin/**`** para pelota-ya-admin: `PlatformRoleGuard`, 2FA y `admin_audit_log` (detalle en `pelota-ya-admin/FUNCIONALIDADES.md`).
- [ ] 🟢 **Fase 2:** seña con Mercado Pago (skill `/mercado-pago`).

### Técnico

- [ ] 🟡 **Test del mapa de acceso** (`auth/tests/access-map.spec.ts`): lista cada ruta con quién puede entrar y falla si alguien abre o cierra una sin querer (skill `/endpoint-seguro`). Incluir las rutas nuevas del freno al acaparamiento: `settings/web-bookings` solo dueño y `customers/:id/trust` con `trust`/`reset` solo dueño (hoy se prueban a nivel de servicio, no por HTTP con un usuario staff).
