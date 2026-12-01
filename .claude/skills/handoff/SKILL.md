---
name: handoff
description: Resume la sesión actual en un documento para continuar en una sesión nueva (o pasarle el trabajo al otro developer) sin perder contexto. Usar cuando la conversación es larga, al cortar el día, o cuando el usuario dice "dejalo anotado", "pasale esto a mi socio" o "seguimos mañana".
---

# Handoff

Escribir `docs/handoffs/AAAA-MM-DD-HHMM-<tema>.md` en la raíz del workspace con:

```markdown
# Handoff — <tema>
**Fecha:** … · **Repos tocados:** …

## Objetivo de la sesión
## Qué quedó hecho (con archivos y commits/branches)
## Qué falta (pasos concretos, en orden)
## Decisiones tomadas y por qué
## Problemas abiertos / dudas para el usuario
## Cómo verificar (comandos exactos)
## Contexto que no está en el código (aprendizajes, gotchas)
```

Reglas:
- Nada de secretos, contraseñas ni tokens en el documento.
- Rutas de archivo exactas, no "el archivo de reservas".
- Al final, decirle al usuario la ruta del archivo y la frase para retomar: *"Leé docs/handoffs/<archivo> y seguí con lo que falta."*
- Si algo es conocimiento permanente (no solo de esta tarea), proponer agregarlo al `CLAUDE.md` correspondiente.
