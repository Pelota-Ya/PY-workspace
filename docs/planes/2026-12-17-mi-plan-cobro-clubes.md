# Mi plan: cobrarles a los clubes (transferencia + link de Mercado Pago)

## Objetivo
Que el dueño del club vea en el panel hasta cuándo tiene Pelota Ya, cuánto paga y cómo pagar (alias o link de Mercado Pago), y que el equipo registre cada pago desde el admin en segundos. Tiene que estar listo antes de que termine la prueba gratis del primer club.

## Criterios de aceptación
1. En el admin, en la ficha del club, superadmin y sales pueden ver y cambiar **"Prueba gratis hasta"**. Cada cambio pide un motivo y queda en la auditoría.
2. En el admin, en la ficha del club, **"Registrar pago"** pide monto, medio (transferencia, Mercado Pago o efectivo), fecha y una nota opcional. El vencimiento se corre un mes. Queda auditado.
3. Un pago cargado por error se puede **anular** con motivo (no se borra). El vencimiento se recalcula.
4. El período nuevo arranca en el vencimiento anterior, no en la fecha de pago: si pagó 5 días tarde, no gana 5 días. Si estaba en prueba, arranca cuando termina la prueba.
5. En el panel, el dueño (no staff) ve **"Mi plan"** en el menú. Muestra el estado ("Prueba gratis hasta el 15/01", "Al día hasta el 15/02", "Vence en 3 días", "Vencido desde el 15/02"), el precio por mes, el alias o CBU con botón para copiar, el botón **"Pagar con Mercado Pago"** (abre el link) y **"Ya pagué"** (abre WhatsApp al equipo con un mensaje armado), y la lista de sus últimos pagos.
6. Faltando 7 días o menos para el vencimiento, o con el plan vencido, el dueño ve un aviso arriba en el panel que lleva a "Mi plan".
7. En el admin, **Suscripciones** lista los clubes con su estado y vencimiento, primero los vencidos y los que están por vencer.
8. Staff de un club, otro club o support del admin: 403 o 404 en los endpoints de cobros (lo prueba un test).
9. La suspensión sigue siendo manual con el "Estado del club" que ya existe. No se suspende nada solo.

## Fuera de alcance
- Checkout Pro con webhook (registro automático del pago), débito automático, facturación con ARCA.
- Precios distintos por club o por cantidad de canchas, varios planes.
- Suspensión automática, recordatorios por WhatsApp o email.

## Supuestos tomados
- **Precio único** para todos, en pesos enteros (como `price_rules.price`). `shortcut:` el precio, el alias, el CBU, el titular, el link de MP y el WhatsApp del equipo salen de variables de entorno de la API (`BILLING_*`). Cambiarlos requiere redeploy; si se cambian seguido o hace falta precio por club, pasarlos a una tabla editable desde Configuración del admin.
- El link de MP es un "link de pago" de monto fijo armado a mano en Mercado Pago. Si cambia el precio, se genera un link nuevo y se actualiza la variable.
- El monto que se carga en "Registrar pago" es el que llegó de verdad, que puede ser distinto del precio (por ejemplo, un descuento). Siempre cubre un mes.
- Club sin "prueba gratis hasta" y sin pagos: "Mi plan" muestra "Todavía no tenés fecha de vencimiento cargada" sin aviso. Así no se rompe ningún club existente.
- Las fechas son días calendario en la zona horaria del club: vence a las 23:59 de ese día.

## Cambios por repo

### pelota-ya-api
- **Migración:** columna `clubs.trial_ends_on date null` y tabla `club_payments` (`id`, `club_id` FK, `amount int > 0`, `method` check en `transfer|mercadopago|cash`, `paid_on date`, `period_from date`, `period_to date`, `note`, `created_by` FK users, `voided_at`, `void_reason`, timestamps). Índice `(club_id, period_to)`.
- **`billing/` (módulo nuevo):** `billing.service.ts` con `status(clubId)`, que calcula vencimiento = máx(`trial_ends_on`, último `period_to` no anulado) y el estado (`none | trial | active | overdue`) con `daysLeft` (el aviso de 7 días lo decide el cliente con ese número), más `registerPayment` y `voidPayment`.
- **Panel:** `GET /clubs/:clubId/billing`, solo para el dueño → `{ state, dueOn, daysLeft, trialEndsOn, price, howToPay: { alias, cbu, holder, mpLink, whatsapp }, payments: [...últimos 12] }`.
- **Admin** (superadmin y sales, auditado): `GET /admin/billing` (lista), `PATCH /admin/clubs/:id/trial` `{ trialEndsOn, reason }`, `POST /admin/clubs/:id/payments` `{ amount, method, paidOn, note? }`, `POST /admin/clubs/:id/payments/:paymentId/void` `{ reason }`.
- **Config:** `BILLING_PRICE`, `BILLING_ALIAS`, `BILLING_CBU`, `BILLING_HOLDER`, `BILLING_MP_LINK`, `BILLING_WHATSAPP` en la validación de env y en `.env.example`.
- **Tests:** cálculo del período (en prueba, al día, pago tarde, pago adelantado, dos pagos seguidos, pago anulado), estados con fecha borde (vence hoy, faltan 7 días, ayer), permisos por HTTP (staff, otro club, support).

### pelota-ya-dashboard
- `lib/services/billing.service.ts` + tipos.
- `app/[clubId]/plan/page.tsx`: estado, precio, cómo pagar (copiar alias y CBU, link de MP, "Ya pagué" por WhatsApp) y últimos pagos. Solo el dueño: el ítem del menú aparece solo con rol `owner`, igual que Resumen.
- Aviso en el layout del club cuando `daysLeft <= 7` o el estado es `overdue`.

### pelota-ya-admin
- `app/(panel)/suscripciones/page.tsx`: reemplaza el placeholder por la lista de clubes con estado y vencimiento.
- Ficha del club, bloque "Plan": prueba gratis hasta (editable), estado, pagos con "Registrar pago" y "Anular".

## Orden de ejecución
1. API: migración + entidad `ClubPayment` + `trialEndsOn` en `Club`; prueba de que la migración se puede revertir.
2. API: `billing.service` con el cálculo del período y su test unitario.
3. API: endpoints de admin con auditoría + tests de permisos.
4. API: endpoint del panel + test de permisos (`/contrato-api`).
5. Admin: bloque "Plan" en la ficha y lista de Suscripciones → `ui-tester`.
6. Panel: "Mi plan" y el aviso → `ui-tester` a 320 y 375 px.
7. `code-reviewer` + `security-reviewer`; PR en los 3 repos. Desplegar primero la API (con las variables `BILLING_*` cargadas en Render).

## Riesgos / preguntas abiertas
- **Falta la fecha de fin del piloto del primer club y el precio:** no bloquean el código (se cargan desde el admin y en las variables), pero definen el deadline.
- Mercado Pago le informa los cobros a ARCA: confirmar con el contador la inscripción antes del primer cobro.
- Si un club paga por MP y nadie lo registra, el panel le va a mostrar "Vencido". Mitigación: la lista de Suscripciones ordenada por vencimiento; revisarla cuando llega el aviso de MP.
