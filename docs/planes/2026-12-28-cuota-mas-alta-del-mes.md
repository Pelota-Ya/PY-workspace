# Cuota del club: la más alta del mes y ajuste a mano

**En revisión (2026-12-28):** PY-backend#128, PY-admin#66 y PY-dashboard#130.

## Objetivo
Que un club no pague menos por borrar una cancha, desactivarla o bajar precios justo antes del cobro. Y que el equipo vea en la lista de clubes cuánto hay que cobrarle a cada uno y pueda corregir el monto de un mes, por ejemplo si el club cargó un precio con un cero de más.

## Criterios de aceptación
Ejemplo base: turnos más caros de $40.000, $40.000 y $30.000. Cuota: $76.000 con las tres canchas, $64.000 sin la tercera.

1. Si el club borra o desactiva la tercera cancha, o le baja el precio, el día 29, ese cobro sigue en $76.000. El siguiente es de $64.000.
2. Si agrega una cancha o sube precios, el próximo cobro ya sale con la cuota nueva.
3. Un precio mal cargado que se corrige antes de las 24 horas no cambia el cobro. Las horas se suman en todo el mes: bajar el precio un rato por día no esquiva la cuota más alta.
4. En el admin, la lista de **Clubes** muestra "A cobrar" en cada club, en la compu y en el celular. Solo lo ven superadmin y ventas; soporte no ve plata, como hoy.
5. Al tocar un club, el bloque **Plan** muestra el monto a cobrar, desde qué fecha corre ese mes y de dónde sale: "Hoy su cuota es $64.000. Se cobra $76.000 porque tuvo 3 canchas hasta el 29/12."
6. **"Cambiar monto"** pide el monto nuevo y un motivo. Vale solo para ese cobro: el mes siguiente vuelve al cálculo automático. Se ve marcado "Ajustado a mano", con el monto calculado al lado, y **"Volver al calculado"** lo saca. Las dos acciones quedan en la auditoría.
7. "Cargar un pago" viene con el monto a cobrar ya puesto y se puede editar.
8. En el panel, al borrar o desactivar una cancha, el dueño lee: "Si tu cuota baja por este cambio, baja desde el mes que viene."
9. Soporte y los usuarios de un club reciben 403 al querer cambiar el monto.

## Fuera de alcance
- Cobro automático con Mercado Pago: el pago se sigue cargando a mano.
- Precio especial permanente para un club. El ajuste es de un mes.
- Pagos semestrales y anuales (ya está en pendientes). Falta decidir qué pasa si el club suma canchas después de pagar el año.
- Mostrar la cuota real en "Mi plan" del panel (ya está en pendientes, espera la decisión de los dos socios).
- Avisarle al club cuando carga un precio que parece un error.

## Supuestos tomados
- **"El mes"** es el mes anterior al próximo vencimiento de ese club, no el mes calendario. Si ese mes ya está pagado, se usa el inicio de ese pago, para no cobrar dos veces la misma baja. Lo que pasa después de vencer cuenta para el cobro siguiente.
- Un club sin prueba ni pagos cargados usa el último mes hasta hoy.
- Los cambios anteriores a publicar esto no se conocen: el historial arranca ese día.
- El ajuste queda atado a la fecha en que empieza el mes a cobrar. Si cambia la prueba gratis, y con ella esa fecha, hay que ajustar de nuevo.
- El ajuste no toca los precios del club: si el precio está mal, también hay que corregirlo en la cancha.

## Decisión técnica: anotar cada cambio, no una foto diaria
La cuota solo cambia cuando se crea, edita o borra una cancha. Las tres cosas pasan por `CourtEditorService` y `CourtDeletionService`, tanto desde el panel como desde el admin. En esa misma transacción se guarda la cuota que estaba vigente **hasta** ese momento. No depende de que la API esté despierta a una hora y no hace falta cargar datos iniciales.

## Cambios por repo

### pelota-ya-api
- **Migración:**
  - `club_fee_history`: `id`, `club_id` FK, `fee jsonb` (cuota y detalle de canchas), `until timestamptz`. Índice `(club_id, until)`. La cuota rigió desde el `until` anterior hasta este.
  - `club_fee_adjustments`: `id`, `club_id` FK, `period_from date` (null si el club no tiene prueba ni pagos), `amount int > 0`, `reason`, `created_by_user_id`, timestamps. Único `(club_id, period_from)` con `NULLS NOT DISTINCT` (pide Postgres 15 o más nuevo).
- **`billing/core/charge.ts`** (función pura): recibe el historial, la cuota de hoy y el mes a mirar, y devuelve la cuota más alta. Ignora las que sumaron menos de 24 horas en el mes, salvo la vigente. `billing/club-charge.ts` elige el mes y suma el ajuste: `{ periodFrom, amount, calculated, peak: { fee, until } | null, adjustment: { amount, reason } | null }`.
- **Historial:** `CourtEditorService.create/update` y `CourtDeletionService.delete` anotan la cuota anterior solo si cambió, con el club trabado para que dos cambios a la vez no se pisen (`billing/club-fees.ts`).
- **`BillingService`:** `overview()` y `detail()` suman `charge` (y `detail()` también `fee`). `fee` sigue siendo la cuota de hoy.
- **Endpoints** (superadmin y ventas, auditados), los dos devuelven `detail()`:
  - `PUT /admin/clubs/:id/charge` `{ periodFrom, amount, reason }`
  - `POST /admin/clubs/:id/charge/reset` `{ periodFrom, reason }`
  - Si `periodFrom` ya no es el mes a cobrar (alguien cargó un pago mientras tanto): 409 `CHARGE_PERIOD_CHANGED`.
- **Auditoría:** acciones `fee_adjusted` y `fee_adjustment_removed`, con antes y después.
- **Arreglo de seguridad:** crear una cancha con el id de una de otro club se la pasaba al que la creaba. Ahora da 409 `COURT_ID_TAKEN`.
- **Contrato:** `docs/contrato-api.md`.

### pelota-ya-admin
- Tipos, service y hook de `charge`.
- `clubs-table.tsx`: "A cobrar" en la tarjeta y en la tabla. Sale de `GET /admin/billing`, que se pide solo con rol superadmin o ventas.
- `components/billing/charge-card.tsx` y `charge-form.tsx` dentro de `plan-section.tsx`.
- `payment-form.tsx`: monto inicial.
- Suscripciones: la columna de cuota y los totales de vencidos y por vencer usan `charge.amount`. El total mensual estimado sigue con la cuota de hoy.

### pelota-ya-dashboard
- `delete-court-sheet.tsx` y `court-sheet.tsx` (al desmarcar "activa"): el aviso, solo para el dueño.

### pelota-ya-frontend
Sin cambios.

## Orden de ejecución
1. API: `charge.ts` con tests: baja el día 29, baja después de vencer, suba, error corregido antes y después de 24 h, sin historial, club sin pagos, en prueba y ajuste.
2. API: migración, entidades e historial en alta, edición y borrado. Test de integración: borrar, desactivar y bajar el precio dejan la cuota anterior; cambiar el nombre no anota nada.
3. API: `charge` en `overview` y `detail`, endpoints de ajuste, auditoría y contrato. Tests de 403, 400 sin motivo, 409, y que el ajuste no pase al mes siguiente.
4. Admin: lista de clubes, bloque Plan, pago y Suscripciones → `ui-tester`.
5. Panel: aviso al borrar o desactivar → `ui-tester` a 320 y 375 px.
6. `code-reviewer` y `security-reviewer`. PR en los tres repos; se publica primero la API.

## Riesgos / preguntas abiertas
- Antes de publicar: confirmar en Supabase que la base sea Postgres 15 o más nuevo y que la Data API no exponga `public`.
- Al bajar un precio, el panel no muestra el aviso, aunque la regla es la misma.
- Un precio mal cargado que dura más de 24 horas sí sube el cobro: se corrige con "Cambiar monto".
- La regla tiene que estar en lo que se le dice al club al darlo de alta, antes del primer cobro.
