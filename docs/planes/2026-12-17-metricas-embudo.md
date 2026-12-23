# Métricas del embudo de reserva

## Objetivo

Saber, por club, en qué paso se van los jugadores que no terminan de reservar, qué tocaron antes y qué los frenó, para decidir qué arreglar con datos y no por intuición.

## Cómo está hoy

- No se mide nada: solo se ven las reservas que llegaron a guardarse. Si diez personas abren el link y reserva una, las otras nueve no existen.
- El resumen del panel y el inicio del admin cuentan reservas, no visitas.

## Decisiones tomadas

1. Lo ve **solo el equipo**, en el admin.
2. Se registran **solo los toques importantes**. Sin mapas de calor ni videos.
3. El detalle **se borra solo a los 90 días**.
4. Medición **propia**, sin servicios de terceros.

## Criterios de aceptación

1. En el admin hay una pantalla "Embudo" con una fila por club: visitas, porcentaje que reservó y paso donde más gente se va.
2. La ficha de cada club lleva a su detalle, con los 6 pasos en cantidad y porcentaje: "40% (4 de 10)".
3. El detalle se puede ver para todos, solo celular o solo computadora.
4. El detalle muestra los **motivos** que frenaron a la gente y los **recorridos** más repetidos, separando los que reservaron de los que no.
5. Si la medición falla, tarda o está bloqueada, el jugador reserva igual y no ve ningún error.
6. En la base no hay nombre, celular, IP, link de la reserva, hora exacta ni turno elegido.
7. Los datos de más de 90 días se borran solos.

## Fuera de alcance

- Mostrarlo en el panel del club.
- Comparar contra el período anterior, exportar y alertas automáticas.
- Medir la portada (buscador de clubes) y lo que pasa después de reservar (cancelar, compartir).
- Reconocer a la misma persona en dos visitas distintas.

## Qué se registra

### Los 6 pasos

> **Actualizado 2026-12-22:** el link del club pasó a mostrar los horarios en la misma pantalla, y `times_view` dejó de ser un paso (quedan 5). La API lo sigue aceptando por pestañas viejas. En la demanda, "vio los horarios" es `times_view` antes de esa fecha y `club_view` desde entonces (`SINGLE_SCREEN_SINCE`).

| # | Paso | Cuándo cuenta | Nombre en código |
|---|---|---|---|
| 1 | Abrió el link | Se muestra el perfil del club | `club_view` |
| 2 | Entró a los horarios | Se muestra la pantalla de horarios | `times_view` |
| 3 | Eligió horario | Toca un horario libre | `slot_selected` |
| 4 | Llegó a "Confirmá tu turno" | Se muestra el formulario | `confirm_view` |
| 5 | Tocó "Confirmar turno" | Toca el botón | `confirm_tapped` |
| 6 | Reservó | La API responde que la reserva se guardó | `booked` |

- **Un paso cuenta como "llegó hasta acá o más allá".** Desde la portada se entra directo a los horarios con la hora elegida, sin pasar por el perfil. Si se contara cada paso suelto, podría haber más gente en el paso 3 que en el 1.
- El porcentaje principal es sobre el total de visitas. Al lado va cuántos se perdieron respecto del paso anterior.
- Una reserva que espera aprobación del club cuenta como "reservó": el jugador terminó su parte.
- Si alguien reserva dos veces en la misma visita, cuenta una.

### Otros toques

`sport_changed`, `day_changed`, `court_selected`, `went_back`, `call_tapped`, `whatsapp_tapped`, `directions_tapped`.

"Llamar" y "WhatsApp" se muestran aparte: esa persona quizás reservó igual, pero por teléfono.

### Motivos

| Motivo | En código |
|---|---|
| El día no tenía turnos | `no_slots` |
| Nombre o celular mal escrito | `confirm_error` con `bad_name` o `bad_phone` |
| El horario se acababa de ocupar | `slot_taken` |
| La cancha ya no estaba disponible | `court_changed` |
| Llegó al tope de reservas | `too_many` |
| No pasó la verificación (captcha) | `captcha` |
| Sin conexión o tardó demasiado | `network`, `timeout` |
| Otro error | `other` |

Se guarda solo el motivo, nunca lo que la persona escribió.

### Privacidad

- Cada visita lleva un identificador al azar, guardado en la pestaña. Al cerrarla, se pierde. Entrar dos veces son dos visitas, y retomar la pestaña después de 4 horas también.
- Ese identificador **nunca viaja con la reserva**: si viajara, uniría el recorrido con un nombre y un teléfono.
- Se guarda el **día** (en la zona del club) y los segundos desde que empezó la visita, no la hora.
- La IP se usa solo en memoria para el límite de pedidos, como en el resto de la API. No se guarda con la medición.

## Supuestos tomados

- Se cuenta desde el navegador. Así quedan afuera las vistas previas de WhatsApp y los buscadores que no ejecutan la página.
- "Computadora" o "celular" lo decide el navegador; una tablet cuenta como celular.
- Períodos: últimas 4 semanas, este mes y mes pasado. Son los del resumen del club y entran en los 90 días.
- Un club suspendido no registra visitas. Por eso no hay un motivo "suspendido": la API no lo guardaría.
- Los tres roles del equipo (superadmin, soporte y ventas) lo pueden ver: son números, sin datos de jugadores.

## Cambios por repo

### pelota-ya-api

**Tabla `visit_events`** (migración `1766275200000-VisitEvents.ts`):

| Columna | Tipo | Nota |
|---|---|---|
| `visit_id` | uuid | Al azar, lo genera el navegador |
| `seq` | smallint | Orden dentro de la visita |
| `club_id` | uuid | Se borra junto con el club |
| `day` | date | Día local del club, lo pone la API |
| `device` | varchar | `mobile` o `desktop` |
| `name` | varchar | Lista cerrada |
| `detail` | varchar null | Solo el motivo, lista cerrada |
| `elapsed_seconds` | integer | Segundos desde el inicio de la visita |

- Clave primaria `(club_id, visit_id, seq)`: un reintento no cuenta dos veces. Índices por `(club_id, day)` y por `day` (para la limpieza).
- No extiende `BaseEntity`, que guardaría la hora exacta en `created_at`.

**Endpoints:**

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `POST /public/clubs/:slug/visit-events` | Público | Recibe `{ visitId, device, events: [{ seq, name, detail?, elapsedSeconds }] }`. Responde `202` |
| `GET /admin/stats/funnel?period=` | Equipo | Una fila por club: visitas, reservas y paso con más pérdida |
| `GET /admin/clubs/:id/funnel?period=&device=` | Equipo | Pasos, motivos, contactos y los 10 recorridos más repetidos de cada grupo |

- El público es estricto: nombres y motivos de listas cerradas, hasta 20 eventos por envío, `seq` hasta 200 y límite de pedidos propio, separado del de reservar.
- No se toca auth, la validación global ni CORS.
- El detalle trae también las **reservas web reales** del período (desde que se mide a ese club), para comparar con las medidas. Si difieren mucho, la medición está fallando.
- Limpieza diaria con el mismo patrón que `booking-lifecycle.service.ts`.

### pelota-ya-frontend

- `lib/track.ts`: arma la visita, junta los eventos y los manda cada pocos segundos y al salir de la página. Ignora la misma pantalla dos veces seguidas y se traga cualquier error. Si la pestaña no deja guardar datos, usa memoria.
- `lib/services/public.service.ts`: el envío, sobre el `api-client` de siempre y con `keepalive`, para que salga aunque se cierre la página.
- `components/track-view.tsx` y `components/track-link.tsx`: lo mínimo para medir el perfil del club, que se arma en el servidor.
- Llamadas a `track` en el perfil, `sport-links.tsx`, `booking-picker.tsx`, `slot-grid.tsx`, `confirm-form.tsx` y `confirm-error.tsx`.
- **Cuidado en `confirm-form.tsx`:** cuando el captcha tarda, el formulario se reenvía solo. Ese reenvío no es otro toque.

No cambia nada de lo que ve el jugador.

### pelota-ya-admin

- Pantalla `app/(panel)/embudo/page.tsx` ("Embudo" en el menú): tabla de clubes con selector de período.
- Detalle `app/(panel)/clubes/[id]/embudo/page.tsx`, con link desde la ficha: filtro de dispositivo, barras de los 6 pasos, motivos, contactos y recorridos.
- Barras con CSS, sin sumar librería de gráficos.
- Con menos de 30 visitas, aviso: "Todavía hay pocas visitas para sacar conclusiones". Sin visitas, estado vacío.
- Recorridos en palabras: "Abrió el link → Horarios → Cambió de día (varias veces) → Se fue". No dicen cuántas veces: así se agrupan los recorridos iguales.

### pelota-ya-dashboard

Sin cambios.

## Orden de ejecución

| # | Paso | Archivos | Se verifica con |
|---|---|---|---|
| 1 | Tabla, entidad y listas de eventos | API: migración, `src/funnel/visit-event.entity.ts`, `src/config/entities.ts` | `entities.spec.ts`; migración ida y vuelta en la base local |
| 2 | Recibir eventos | API: `src/funnel/` (servicio y DTO), `public.controller.ts` | `test/int/visit-events.int-spec.ts`: guarda, no duplica, rechaza nombres desconocidos y campos de más, club inexistente o suspendido |
| 3 | Limpieza a 90 días | API: `src/funnel/visit-events.service.ts` | Mismo spec: borra el día 91 y deja el 90 |
| 4 | Cálculo del embudo y los recorridos | API: `src/funnel/core/funnel.ts` | `funnel.spec.ts`: pasos salteados, dispositivos, motivos, repeticiones agrupadas, sin visitas |
| 5 | Endpoints del admin y contrato | API: `src/admin/`, `docs/contrato-api.md` | Mismo spec: números correctos, un club no suma en otro, sin sesión del equipo no entra |
| 6 | Motor de medición | Web: `lib/track.ts`, `public.service.ts` | `lib/track.test.ts`: orden, lotes, sin repetir pantallas, errores tragados, sin almacenamiento |
| 7 | Registrar los puntos | Web: componentes de arriba | `e2e/medicion.spec.ts`: una reserva completa manda los pasos en orden, sin datos personales; con la medición caída, la reserva sale igual |
| 8 | Pantalla de todos los clubes | Admin: página, `navigation.ts`, service, tipos, hook | `e2e/embudo.spec.ts` |
| 9 | Detalle por club | Admin: página y `components/funnel/` | Mismo spec: filtro por dispositivo, pocas visitas, vacío y error |
| 10 | Revisión y cierre | Los tres repos | `ui-tester`, `code-reviewer` y `security-reviewer`; marcar `PENDIENTES.md`, `FUNCIONALIDADES.md` y Trello |

Para publicar: primero API, después web y por último admin. Si la web sale antes, los envíos fallan en silencio y solo se pierden esas visitas.

## Riesgos

- **Pocas visitas al principio.** Con 2 o 3 clubes, los porcentajes saltan mucho. Por eso va siempre la cantidad.
- **Nuestras propias visitas cuentan**, y las del encargado que abre su link también. Con poco tráfico ensucian los números.
- **El anonimato no es absoluto.** Quien tiene acceso directo a la base podría cruzar recorridos con reservas por el día y el orden de guardado, aunque haya varias ese día. El admin no muestra el día de cada recorrido.
- **Alguien puede mandar visitas falsas**: la ruta es pública. El límite de pedidos y un tope de 5.000 eventos por club y por día evitan que llenen la base. Quien llegue al tope a propósito deja a ese club sin medir hasta el día siguiente. La cuenta se reinicia si se reinicia la API. Además, la comparación con las reservas reales ayuda a detectarlo.
- **Siempre se pierde algo**: bloqueadores o un celular que se queda sin señal al salir. Sirve para ver tendencias, no como cuenta exacta.
- **Dice dónde y qué, no por qué.** Para el porqué hay que hablar con jugadores.
- **Espacio en la base gratis.** Una visita son unas 10 filas. Con el tráfico de los pilotos no debería pesar; conviene mirarlo al sumar clubes.

## Preguntas abiertas

- Cuando exista la política de privacidad, sumarle una línea sobre esta medición. No frena el desarrollo.
