# Skills externas recomendadas para Pelota Ya

Las skills de este workspace (`.claude/skills/` y las de cada repo) son **propias**: están escritas a medida para Pelota Ya y se inspiran en las skills más usadas de la comunidad. Esta lista es para quien quiera instalar además las **originales**.

> **Seguridad:** una skill es texto que Claude obedece y puede traer scripts. El análisis "ToxicSkills" de Snyk encontró inyección de instrucciones en una parte importante de las skills de terceros. Antes de instalar una: leer el `SKILL.md` y cada script que trae, mirar el `allowed-tools` y preferir autores conocidos. Las de Anthropic, Vercel y Trail of Bits son las más seguras de esta lista.

## Prioridad alta (recomendadas)

| Skill | Para qué en Pelota Ya | Fuente | Instalación |
|---|---|---|---|
| **frontend-design** (Anthropic) | Que el front no se vea "hecho por IA". Nuestra versión: `direccion-visual`. | anthropics/skills | `/plugin marketplace add anthropics/skills` y luego `/plugin` para elegirla |
| **webapp-testing** (Anthropic) | Probar los flujos en un navegador real. Nuestra versión: `e2e-playwright`. | anthropics/skills | mismo marketplace |
| **react-best-practices** (Vercel) | Rendimiento de React/Next en el celular. Nuestra versión: `nextjs-buenas-practicas`. | vercel-labs/agent-skills | `/plugin marketplace add vercel-labs/agent-skills` |
| **web-design-guidelines** (Vercel) | Revisa la UI contra más de 100 reglas de accesibilidad y UX y devuelve `archivo:línea`. | vercel-labs/agent-skills | mismo marketplace |
| **composition-patterns** (Vercel) | Componentes con variantes en vez de props booleanas. | vercel-labs/agent-skills | mismo marketplace |
| **Superpowers** (obra) | Flujo completo: lluvia de ideas → plan → TDD → revisión. Nuestras versiones: `entrevista-y-plan`, `tests-jest`, `debug-sistematico`. | obra/superpowers | `/plugin marketplace add obra/superpowers-marketplace` (ver el README del repo) |

## Prioridad media (según necesidad)

| Skill | Para qué | Fuente |
|---|---|---|
| **AccessLint** | Auditoría WCAG con un agente revisor. Nuestra versión: `accesibilidad`. | accesslint/claude-marketplace |
| **Trail of Bits Security** | Análisis estático (Semgrep/CodeQL) antes de salir a producción. | trailofbits/skills |
| **grill-me / handoff** (Matt Pocock) | Entrevista antes de codear y traspaso entre sesiones. Nuestras versiones: `entrevista-y-plan` y `handoff`. | mattpocock/skills |
| **UI/UX Pro Max** | Base de estilos, paletas y combinaciones de tipografías. Trae un script en Python: leerlo antes de usarlo. | nextlevelbuilder/ui-ux-pro-max-skill |
| **skill-creator** (Anthropic) | Crear y medir skills nuevas propias. Ya viene incluida en Claude Code (`anthropic-skills:skill-creator`). | anthropics/skills |

## Servidores MCP configurados (`.mcp.json`)

- **context7**: documentación actualizada de NestJS, Next.js, TypeORM, shadcn y Mercado Pago, para que Claude no programe con APIs viejas. Pedile "usá context7" cuando consultes una librería.
- **playwright**: Claude maneja un navegador real para probar la app y sacar capturas.

La primera vez que se usen, Claude Code pide aprobación. Ninguno necesita claves.

**context7 va instalado globalmente** (no con `npx`), porque con `npx` la primera descarga tardaba más que el límite y dejaba la caché rota. En cada máquina nueva (por ejemplo la de tu socio) hay que correr una vez:

```bash
npm install -g @upstash/context7-mcp
```

Para actualizarlo: el mismo comando.

**Para considerar más adelante:** el MCP de Postgres, en modo solo lectura y apuntando a la base local (nunca a producción), y el de GitHub, para PRs e issues.

## Fuentes

- Documentación oficial de skills: https://code.claude.com/docs/en/skills
- 14 Best Claude Code Skills (Firecrawl, marzo 2026): https://www.firecrawl.dev/blog/best-claude-code-skills
- Top Claude Skills for UI/UX Engineers (Snyk, marzo 2026): https://snyk.io/articles/top-claude-skills-ui-ux-engineers/
- Best Claude Code Skills 2026 (Composio): https://composio.dev/content/top-claude-skills
