---
name: e2e-playwright
description: Escribe y corre tests end-to-end con Playwright para pelota-ya-frontend y pelota-ya-dashboard (flujo de reserva, agenda, turnos fijos), en viewport mobile primero. Usar al terminar una pantalla o flujo, al reproducir un bug de UI, o cuando el usuario pide "probalo en el navegador", "testeá el flujo" o "sacá screenshots".
argument-hint: [flujo a probar]
---

# Tests E2E con Playwright

Flujo: $ARGUMENTS

Inspirado en *webapp-testing* (Anthropic). El MCP `playwright` (en `.mcp.json`) sirve para explorar la app a mano; los tests van como código en `e2e/`.

## Convenciones
- Archivos en `e2e/<flujo>.spec.ts`. Un `describe` por flujo, tests con nombre en español: `test('reserva un turno libre y ve la confirmación', ...)`.
- **Proyectos de Playwright:** `mobile` (iPhone 13 / Pixel 7) es el principal; `desktop` (1280×800) solo para el dashboard.
- Selectores por rol y texto accesible: `getByRole('button', { name: 'Reservar' })`. Nada de selectores CSS frágiles; `data-testid` solo como último recurso.
- Fijar reloj y zona: `test.use({ timezoneId: 'America/Argentina/Buenos_Aires', locale: 'es-AR' })` y `page.clock.setFixedTime(...)` para que los horarios sean deterministas.
- Datos: seed de la API para tests (club `club-demo`, canchas conocidas). Cada test crea lo que necesita y no depende del orden.
- Esperas: `await expect(locator).toBeVisible()`; nunca `waitForTimeout`.

## Flujos mínimos a cubrir
**Frontend (jugador):** abrir `/<slug>` → elegir deporte/cancha → elegir día → elegir horario → completar nombre y teléfono → confirmar → ver confirmación → cancelar desde el link de gestión. Caso error: horario tomado entre medio (409) → mensaje y grilla actualizada.

**Dashboard (club):** login → agenda del día → crear reserva manual → bloquear horario → crear turno fijo → ver ocurrencias en semanas siguientes.

## Al correr
```bash
npx playwright test --project=mobile
npx playwright test e2e/reserva.spec.ts --headed   # para mirar
```
Si falla: leer el trace (`npx playwright show-trace`), adjuntar screenshot y aplicar `/debug-sistematico`. No "arreglar" el test bajando la exigencia si el bug es de la app.
