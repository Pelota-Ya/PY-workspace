---
name: feature-fullstack
description: Implementa una feature que cruza los repos de Cancha Ya (API NestJS + dashboard + frontend) en el orden correcto, manteniendo el contrato de API sincronizado y todo testeado. Usar cuando una tarea requiere cambios en más de un repo, o cuando el usuario pide "hacé la feature X completa".
argument-hint: [feature o ruta al plan]
---

# Feature full-stack

Tarea: $ARGUMENTS

Si no hay plan escrito y la feature no es trivial, correr primero `/entrevista-y-plan`.

## Orden (no saltear)

1. **API primero** (`cancha-ya-api`)
   - Entidad + migración (skill `migracion-typeorm`). Nunca `synchronize`.
   - Service con la lógica + **tests unitarios antes o junto al código** (skill `tests-jest`).
   - Controller + DTOs con `class-validator`; guard y roles correctos (skill `endpoint-seguro`).
   - `npm run lint && npm test && npm run build` en verde.
2. **Contrato** — documentar el endpoint en `cancha-ya-api/docs/contrato-api.md` (método, ruta, auth, request, response, errores). Skill `contrato-api`.
3. **Clientes** (dashboard y/o frontend)
   - Tipos TS del contrato en `lib/types/` + método en `lib/services/<dominio>.service.ts`. Nunca `fetch` en componentes.
   - UI siguiendo el design system elegido (`cancha-ya-diseno/design-system/`). Mobile-first.
   - Estados obligatorios: cargando (skeleton), vacío, error con reintento, éxito.
4. **E2E** del flujo feliz + un caso de error (skill `e2e-playwright`).
5. **Revisión**: lanzar el subagente `code-reviewer`; si toca auth, datos personales o pagos, también `security-reviewer`.

## Reglas

- Cada paso deja los repos compilando. Commits chicos por repo.
- Si al implementar la API aparece una decisión de negocio no prevista → frenar y preguntar.
- No duplicar lógica de negocio en el cliente (ej. cálculo de precio o disponibilidad): el cliente muestra lo que la API calcula.
- Al terminar, actualizar el `CLAUDE.md` del repo si cambió algo de arquitectura, y resumir al usuario qué se hizo por repo y cómo probarlo.
