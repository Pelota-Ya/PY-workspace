---
name: e2e-playwright
description: Escribe, corre y mantiene las pruebas end-to-end con Playwright de pelota-ya-frontend, pelota-ya-dashboard y pelota-ya-admin (reserva, cancelación, agenda, turnos fijos, login con 2FA), en tamaño celular primero, y su job de CI. Usar al terminar o cambiar una pantalla o flujo, al reproducir un bug de UI, cuando un PR queda rojo en "E2E", o cuando el usuario pide "probalo en el navegador", "testeá el flujo" o "agregá un E2E".
argument-hint: [flujo a probar]
---

# Pruebas E2E con Playwright

Flujo: $ARGUMENTS

Las pruebas viven **en cada repo de front** (`e2e/`) y corren contra la **API de verdad con Postgres**. No se mockea la API: el objetivo es que un cambio en cualquiera de los repos que rompa la reserva deje el PR en rojo. El MCP `playwright` y `scripts/qa/` sirven para explorar a mano; lo que tiene que seguir andando va como prueba en `e2e/`.

## Regla de crecimiento
- **Flujo nuevo o cambio de un flujo que ya tiene prueba → se actualiza o se agrega su E2E en el mismo PR.** Un PR que cambia la reserva, la agenda, los turnos fijos o el login sin tocar `e2e/` tiene que explicar por qué.
- **Bug de UI encontrado → primero una prueba que falla, después el arreglo** (skill `debug-sistematico`).
- Las pruebas cubren recorridos completos que le importan al club o al jugador. Validaciones de un campo, formatos y lógica pura van en Vitest (`*.test.ts`), no acá.

## Cómo está armado
| Pieza | Dónde | Qué hace |
|---|---|---|
| Datos | `pelota-ya-api/scripts/e2e-seed.ts` (`npm run seed:e2e -- <archivo>`) | Borra y recrea **Club E2E** (`club-e2e`, piloto, Cancha 1 fútbol 5 y Pádel 1, abiertas todos los días de 0 a 24), su dueña, un cliente **de confianza con 2 faltazos** (`strikesCustomer`) y un superadmin **sin 2FA**. También borra los clubes con link `e2e-…` que dio de alta la prueba del admin. Contraseñas al azar por corrida, escritas en el archivo. Se niega a correr si `DATABASE_URL` no es localhost. |
| Arranque | `e2e/global-setup.ts` | Corre el seed en `E2E_API_DIR` (por defecto `../pelota-ya-api`) y deja `e2e/.state.json` (en `.gitignore`). |
| Ayudas | `e2e/support.ts` | `seed()`, `clubDate(días)`, `newPhone()`, `uniqueName()`. Panel: `addDays`, `workDays`, `sheet`, `openAgenda`, `clubInstant`, `uniqueEmail`, `webBooking` (reserva por la API pública, como un jugador). Web: `ownerBooking`, `setApprovalForNew` (la dueña por la API, en un contexto aparte). Admin: `totpCode()`. |
| Sesión | `e2e/auth.setup.ts` (panel y admin) | Un login por la pantalla, guardado en `e2e/.auth/` y usado por el resto (la API permite 5 logins por minuto). |
| Config | `playwright.config.ts` | `workers: 1` (comparten club), `retries: 1` en CI, trace y captura al fallar, `webServer` levanta API y front en CI y reusa los de `npm run dev` en local. |
| CI | `.github/workflows/ci.yml`, job `e2e` | Postgres, clona PY-backend al lado (`api/`), migra, build del front, Chromium, `npm run e2e`. Sube el reporte si falla. |
| CI de la API | PY-backend `ci.yml`, job `e2e` (matriz) | Solo en PRs (minutos del repo privado) corre los E2E de frontend, dashboard y admin contra la rama de la API. |

**Rama de los otros repos en CI:** primero la del **mismo nombre** (PRs hermanos: `feat/x` en API y front se prueban juntos), si no la base del PR, si no `develop`. Para cambios que cruzan repos, usar el mismo nombre de rama.

**Secret `API_REPO_TOKEN`** (frontend, dashboard, admin): token de solo lectura de `Pelota-Ya/PY-backend` (repo privado). Sin él, el job falla con un mensaje claro. Los PRs desde forks se saltean el job (no reciben secrets). Los PRs de Dependabot necesitan el mismo secret en *Dependabot secrets*.

## Correr
```bash
npm run dev                       # en la raíz: API + fronts. Lo corre el usuario en la terminal de VS Code (tarea "Pelota Ya: todo"), no Claude
cd pelota-ya-frontend && npm run e2e
npx playwright test e2e/reserva.spec.ts --headed   # para mirar
npx playwright test --project=mobile               # solo celular (panel y admin también tienen desktop)
npx playwright show-trace test-results/<prueba>/trace.zip
```
La primera vez: `npx playwright install chromium`. En CI se baja un PR rojo con el artefacto `playwright-report` (trace, captura, video del paso que falló).

## Convenciones
- Archivos `e2e/<flujo>.spec.ts`; un `describe` por flujo; nombres en español que cuenten el recorrido: `test('reserva un turno libre, ve la confirmación y lo cancela desde su link', …)`.
- **Proyectos:** `mobile` (Pixel 7) siempre; `desktop` (1280×800) en panel y admin.
- **Selectores por rol y nombre accesible** (`getByRole('button', { name: 'Confirmar turno' })`, `getByLabel('Tu celular')`). Si no se puede seleccionar por rol, falta accesibilidad: arreglar el componente antes que usar CSS o `data-testid`.
- Cuando la misma pantalla tiene dos versiones (tarjetas en celular, tabla en compu), `.filter({ visible: true })`.
- **Esperas:** `await expect(locator)…` (web-first). Nunca `waitForTimeout`.
- **Tiempo:** la API usa la hora real, no se puede congelar. Trabajar en días futuros con `clubDate(2)` en adelante (lejos de "muy encima" y del cambio de día). En panel y admin, cada proyecto usa su propio día (`workDays(info)`) para no pisarse.
- **Datos únicos por prueba:** `newPhone()` (el tope de reservas web es por número) y `uniqueName()` (solo letras: los campos de nombre no aceptan números). La API puede cambiar mayúsculas: buscar con `RegExp(nombre, 'i')`.
- **Reintentos:** si la prueba crea algo que chocaría consigo mismo al reintentar (un turno fijo), variar con `info.retry`.
- **Pasar por arriba de la UI** solo para preparar el escenario (ocupar un horario con la API del panel en la prueba del 409), nunca para lo que se está probando.
- **Captcha:** en CI se usan las claves de prueba de Cloudflare (siempre pasan). En local, las del `.env.local`.
- **Una suite por vez en local, con un minuto entre una y otra:** las tres recrean el mismo Club E2E (en paralelo se borran los datos entre sí) y comparten la API local, que permite **5 reservas web por minuto por IP** y **5 logins por minuto**. Si una prueba da `429 TOO_MANY_REQUESTS`, es eso: esperar y volver a correr. En CI cada job levanta su propia API.
- **Presupuesto de reservas web y logins por corrida:** hoy la web hace 3 reservas y 2 logins de la dueña; el panel 3 reservas (solo en `mobile`) y 1 login. Una prueba nueva que reserve por la web o inicie sesión tiene que entrar en ese presupuesto; si no entra, correrla solo en `mobile` (`test.skip(info.project.name !== 'mobile', …)` adentro del test) o repartirla.
- **Pruebas que consumen datos del seed** (los faltazos que borra "Desbloquear") o que cambian ajustes del club corren solo en `mobile`, o devuelven el ajuste a como estaba en un `finally` (`setApprovalForNew(false)`).
- **Diálogos del navegador:** Playwright los cancela solo. Si la prueba cierra un formulario con datos y la app pregunta "¿Salir igual?", aceptarlo con `page.on('dialog', (d) => void d.accept())`.
- **Otra sesión** (el encargado invitado): `browser.newContext()` con el mismo viewport, sin el `storageState` de la dueña.
- **Perfil del club cacheado:** la web pide el perfil con `revalidate`. Si un test cambia canchas o precios, no esperar verlos en `/<slug>` enseguida: verificar por la API o en la grilla, que no tiene caché.
- **Reintentos:** en CI cada test se reintenta una vez. Si un test ocupa un horario, que dependa de `info.retry` (`hourFor(base, info.retry)`), porque el intento anterior pudo dejarlo ocupado.
- **No bajar la exigencia para que pase.** Si falla por un bug de la app, se arregla la app (así se encontró que el buscador de clubes del admin cancelaba el toque en el celular).

## Qué cubre hoy
- **frontend:** perfil → reservar → confirmar → link de la reserva → cancelar → el horario se libera; horario ocupado entre medio (409); club que aprueba a mano → pantalla "Esperando confirmación del club"; landing → buscar club → tocar un horario de la tarjeta.
- **dashboard:**
  - login; turno por teléfono → agenda → Clientes → cancelar; bloqueo → desbloquear;
  - turno fijo: choque con un bloqueo (y empezar después), choque con otro turno fijo, agenda, calendario del mes, semana de la cancha, saltear una fecha y dar de baja;
  - freno al acaparamiento (solo `mobile`): ajustes del dueño, reservas web pendientes, tope por número, aviso de ráfaga → "Está todo bien", aprobar y rechazar;
  - clientes (solo `mobile`): quitar la confianza con 2 faltazos (aviso y bloqueo), desbloquear, bloquear;
  - canchas: agregar, cambiar el precio (la disponibilidad pública lo refleja) y borrar;
  - equipo: sumar encargado, link nuevo (el viejo deja de servir), el encargado elige su contraseña y entra, ve Club en modo lectura (la API le da 403 en el equipo), la dueña lo quita y queda afuera.
- **admin:** primer login con configuración del 2FA y códigos de respaldo; buscar club → ficha → link de contraseña de la dueña; alta de club con dueño → piloto (el link público anda) → suspendido (escribiendo el link; el link público da 410).

Pendiente de sumar: lo que se vaya construyendo (cada flujo nuevo suma su E2E en el mismo PR).
