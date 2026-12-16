# Handoff — Modo oscuro del panel
**Fecha:** 2026-12-16 · **Repos tocados:** `pelota-ya-dashboard`, workspace

## Objetivo de la sesión
Que el panel del club use el tema del sistema (Windows, Android, iOS), claro u oscuro, sin selector manual. La web del jugador y el admin quedan afuera.

## Qué quedó hecho (con archivos y commits/branches)
- **Panel:** rama `feat/dark-mode`, commit `d071a2c`, [PR #84](https://github.com/Pelota-Ya/PY-dashboard/pull/84) hacia `develop`.
  - `app/globals.css`: valores oscuros de los tokens y tokens nuevos `--primary-hover`, `--heat-full-fg` y `--surface-dark`.
  - `app/layout.tsx` y `app/providers.tsx`: color de la barra del navegador y avisos según el tema.
  - Componentes: `text-white` fijo reemplazado por los tokens de texto.
  - `components/agenda/entry-card.tsx`: rayado de los bloqueos con tokens.
  - `e2e/modo-oscuro.spec.ts`: prueba nueva de los dos temas en `/login`.
- **Workspace:** rama `chore/dark-mode-docs`, con `pelota-ya-diseno/design-system/tokens.css`, su `README.md`, `PENDIENTES.md` y este archivo.

## Qué falta (pasos concretos, en orden)
1. Confirmar que el CI del PR #84 esté en verde.
2. Mergear los dos PR y marcar la tarea como hecha en `PENDIENTES.md`.

`develop` ya está unida en `feat/dark-mode` (`fa4bd42`). `components/turn-timer/live-bar.tsx` quedó borrado, como en el PR #82. Después de unir, el `ui-tester` probó en los dos temas la agenda del día, la campanita y los cronómetros, sin problemas. E2E: 29 pasaron y 4 se saltean en compu a propósito.

## Decisiones tomadas y por qué
- Solo CSS (`prefers-color-scheme`): sin JavaScript ni dependencias, y cambia sin recargar.
- `--primary` y `--destructive` se aclaran en oscuro para que se lean como texto. Encima llevan `--primary-foreground` / `--destructive-foreground`, nunca `text-white`.
- En el mapa de ocupación, lleno es más claro en oscuro. Por eso el texto dice "Más intenso, más lleno".

## Problemas abiertos / dudas para el usuario
- No se probó en un celular real ni en Safari, ni el cronómetro en estado "por terminar".
- El `ui-tester` vio una vez 6 px de scroll horizontal a 375 px. No se pudo repetir.
- El botón "Saltar el mapa" mide 36 px de alto, menos que los 44 de la regla. Ya era así.

## Cómo verificar (comandos exactos)
Desde `pelota-ya-dashboard`:
```bash
npm run lint
npm run typecheck
npm test
npx playwright test modo-oscuro
```
A mano: con el panel abierto, cambiar el tema de Windows o del celular.

## Contexto que no está en el código (aprendizajes, gotchas)
- El chequeo de textos cortados marca "Saltar el mapa": es una falsa alarma, está oculto hasta que recibe foco con Tab.
- No correr `npm run build` del panel con `npm run dev` levantado: los dos escriben en `.next`.
- En el Club QA de la base local quedaron datos de prueba: turno "QA Oscuro Uno" y bloqueo "Lluvia QA" (jueves 17/12), turno fijo "QA Oscuro Fijo" (jueves 20:00) y turno pasado "Ya Termino" (16/12 14:58).
