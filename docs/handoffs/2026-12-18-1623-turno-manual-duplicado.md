# Handoff — Turno manual duplicado en el panel (investigación) y test E2E de medición
**Fecha:** 2026-12-18 16:23 (hora de Argentina) · **Repos tocados:** PY-frontend (solo lectura en PY-backend y PY-dashboard)

## Objetivo de la sesión
1. Cerrar lo que quedaba del handoff anterior (`docs/handoffs/2026-12-18-0401-auditoria-cancha-y-resumen-fijos.md`).
2. Arreglar el E2E de medición del frontend, que fallaba de noche.
3. Investigar la tarjeta de Trello (MVP1 - Urgente) "Revisar al cargar un turno manual desde el panel (pasó una vez que se creó doble, en distintas canchas pero con el mismo nombre un numero)".

## Qué quedó hecho
- **Del handoff anterior:** el E2E de cerrar sesión del admin ya estaba mergeado (PY-admin#37). Las dos tarjetas ("Registrar quién borró una cancha" y "Revisar porque no trae los datos correctos") ya estaban en Prod/Terminado, asignadas a Santiago.
- **E2E de medición:** mergeado (PY-frontend#45, rama `fix/funnel-e2e-no-slots`). En `pelota-ya-frontend/e2e/medicion.spec.ts`, el test saca `no_slots` antes de comparar la lista de eventos. Cerca de medianoche no quedan horarios para hoy y la grilla manda ese evento (`pelota-ya-frontend/components/booking/booking-picker.tsx`, `nextDayWithSpace`). Tarjeta "🟢 Test E2E de medición falla cerca de medianoche" en Develop.
- **Turno duplicado:** investigación hecha y hipótesis armada (abajo). **Todavía no hay código, rama ni test.**

## Hipótesis del turno duplicado (sin confirmar con el caso real)
La API crea una sola reserva por pedido (`pelota-ya-api/src/bookings/panel-bookings.service.ts`, `createManual`). Para que queden dos en canchas distintas tuvieron que llegar dos pedidos con distinta cancha. Lo más probable:
1. El panel corta el pedido a los 10 s (`pelota-ya-dashboard/lib/api-client.ts`, `timeoutMs = 10_000`) y muestra "Está tardando más de lo normal". La API sigue y crea el turno igual. Puede tardar por el arranque en frío de Render (plan gratis) o por 4G lento.
2. La hoja sigue abierta y la agenda no se refresca, así que el aviso de "se pisa con…" (`findOverlap` en `pelota-ya-dashboard/components/agenda/new-booking-sheet.tsx`) no ve el turno nuevo.
3. Al reintentar en la misma cancha, la API responde `SLOT_TAKEN` y el panel dice "Ese horario se pisa con otro turno o bloqueo". No dice que el turno que choca es el que él mismo acaba de cargar.
4. El encargado cambia de cancha y guarda: dos turnos con el mismo cliente.

Descartado: doble toque (misma cancha, lo frena la exclusion constraint), borrador restaurado (`hooks/use-draft.ts`: se borra al guardar y la hoja se desmonta enseguida, sin animación de salida) y reintentos automáticos (las mutaciones no reintentan). En la base local no hay ningún caso (consulta por mismo cliente y horario superpuesto en canchas distintas).

## Qué falta (en orden)
1. **Confirmar con el caso real** (el usuario, en el editor SQL de Supabase, solo lectura). Si las dos reservas se crearon con pocos segundos de diferencia, la hipótesis cierra:
   ```sql
   select co.name cancha, b.starts_at, b.created_at, b.source
   from bookings b join courts co on co.id = b.court_id join customers cu on cu.id = b.customer_id
   where cu.phone = '<el número>' order by b.created_at desc limit 10;
   ```
2. **Decidir el arreglo** (quedó la pregunta abierta). Propuesta recomendada: A + B.
   - **A (de raíz):** clave única por hoja de "Nuevo turno" (`Idempotency-Key`). La API guarda la clave en la reserva, con índice único `(club_id, idempotency_key)`, y si el pedido se repite devuelve la reserva que ya existe. Toca la API (columna, migración, controller en `pelota-ya-api/src/panel/panel.controller.ts`) y el panel (`bookingsService.create`). Usar `/feature-fullstack`, `/contrato-api` y `/migracion-typeorm`.
   - **B (UI):** ante `TIMEOUT`, `NETWORK` o `SLOT_TAKEN` en `new-booking-sheet.tsx`, refrescar la agenda del día elegido para que el aviso muestre con quién se pisa.
3. **Tests:** integración en la API (mismo `Idempotency-Key` dos veces = una sola reserva; misma clave en otro club no choca) y E2E en el panel si se puede simular la respuesta perdida.
4. Agregar el ítem a `PENDIENTES.md` (sección pelota-ya-dashboard o api) y escribirle la descripción a la tarjeta de Trello, en español.
5. Después: `TRUST_PROXY_HOPS` y backups/monitoreo (antes del deploy), política de privacidad y la pantalla de Auditoría del admin (`pelota-ya-admin/app/(panel)/auditoria/page.tsx`, hoy un placeholder).

## Decisiones tomadas y por qué
- **E2E de medición:** se ignora `no_slots` solo en esa comparación. Es un evento real de la app, no un bug. El resto del test sigue igual de exigente.
- **Turno duplicado:** no se tocó código sin confirmar la causa (skill `/debug-sistematico`). B solo no alcanza: cualquier corte de red deja al encargado sin saber si guardó.

## Problemas abiertos / dudas para el usuario
- ¿Va con A + B?
- ¿El encargado vio un mensaje de error o un "Guardando…" largo cuando pasó? ¿Fue con la API recién levantada?

## Cómo verificar
```bash
cd pelota-ya-frontend && npx playwright test e2e/medicion.spec.ts --retries 0
```

## Contexto que no está en el código
- El panel corta todo pedido a los 10 s, pero la API no se entera y termina igual. Cualquier alta (turno, bloqueo, turno fijo) puede quedar creada aunque el panel haya mostrado error. Si se confirma, vale la pena anotarlo en el `CLAUDE.md` de `pelota-ya-dashboard`.
- Base local: `docker exec pelota-ya-api-postgres psql -U pelotaya -d pelotaya -c "…"`.
