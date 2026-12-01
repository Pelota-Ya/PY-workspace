---
name: git-pr
description: Prepara commits y pull requests de Cancha Ya con las convenciones del equipo (ramas feat/fix desde develop, commits y PRs SIEMPRE en inglés, descripción con cómo probar). Usar cuando el usuario pide commitear, armar el PR, "subí esto", o antes de cualquier git commit / gh pr create.
argument-hint: [repo o descripción]
---

# Commits y PR

Contexto: $ARGUMENTS

> **Regla del equipo (desde 2026-11-30): commits, títulos y descripciones de PR van en INGLÉS, sin excepción.**
> Aunque el usuario hable en español y aunque la UI y el dominio estén en español. Lo frenan dos hooks:
> `.claude/hooks/english-git.cjs` (bloquea a Claude) y `.githooks/commit-msg` en cada repo (bloquea a los humanos).
> Si un término del dominio no tiene traducción natural, va entre backticks: ``Add `turnos fijos` copy to the panel``.

1. Ver estado en el repo correcto: `git status`, `git diff`, rama actual. Si estás en `main` o `develop`, crear rama `feat/<slug>` / `fix/<slug>` / `chore/<slug>` desde `develop` actualizado. El slug también en inglés (`feat/recurring-bookings-screen`).
2. Verificar antes de commitear: `npm run lint`, `npm test`, `npm run build`. Si algo falla, avisar; no commitear rojo.
3. Revisar que no entren `.env`, credenciales, `console.log` de debug ni archivos generados.
4. Commits chicos, en inglés y en modo imperativo, con la primera línea de hasta ~72 caracteres:
   - `Add recurring bookings screen to the panel`
   - `Fix overlap for price rules crossing midnight`
   - `Refactor availability service into pure slot builder`
   Verbos comunes: Add, Fix, Update, Remove, Refactor, Rename, Move, Extract, Improve, Document, Test.
5. PR hacia `develop`, título en inglés con el mismo estilo, y esta descripción (en inglés):
   ```markdown
   ## What changes
   ## Why (problem for the club/player)
   ## How to test (steps + data)
   ## Screenshots (mobile first), if there is UI
   ## API contract impact: yes/no (link to docs/contrato-api.md)
   ## Checklist: tests · lint · build · reversible migration
   ```
6. Si el cambio toca contrato de API, mencionar los PRs hermanos de los otros repos.
7. Nunca `push --force` a ramas compartidas ni merge sin que el usuario lo pida.
8. Si un hook bloquea el commit por "looks Spanish", reescribir el mensaje en inglés. No saltear el hook (`--no-verify`) ni sacarlo.

Al usuario se le sigue hablando en español rioplatense; solo los textos que quedan en git y GitHub van en inglés.
