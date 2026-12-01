---
name: entrevista-y-plan
description: Antes de programar una feature nueva, ambigua o grande, entrevista al usuario con preguntas concretas hasta entender qué quiere y escribe un plan por pasos en docs/planes/. Usar cuando el pedido es "quiero agregar…", "cómo harías…", una idea sin especificar, o cualquier cambio que toque más de un repo o más de ~3 archivos.
argument-hint: [descripción de la feature]
---

# Entrevista y plan

Feature: $ARGUMENTS

Inspirado en los flujos *grill-me* (Matt Pocock) y *brainstorm → plan* (Superpowers), adaptado a Cancha Ya.

## Fase 1 — Entender (no escribir código todavía)

1. Leer `CLAUDE.md` de la raíz y del repo afectado, y la skill `dominio-reservas` si toca turnos.
2. Revisar el código existente relacionado (buscar antes de preguntar lo que el repo ya responde).
3. Hacer **preguntas de a una o de a pocas (máx. 3 por mensaje)**, cada una con una opción recomendada. Cubrir:
   - ¿Quién lo usa? (jugador / encargado / dueño) ¿desde el celular?
   - ¿Qué problema del club resuelve? ¿Cómo lo resuelven hoy?
   - Casos borde: horarios que se pisan, cancelaciones, zona horaria, sin conexión, datos faltantes.
   - ¿Qué queda explícitamente **fuera**?
   - ¿Cómo sabemos que funciona? (criterio de aceptación verificable)
4. Seguir hasta poder escribir los criterios de aceptación sin inventar nada. Si el usuario dice "decidí vos", decidir y dejarlo anotado como supuesto.

## Fase 2 — Plan

Escribir `docs/planes/AAAA-MM-DD-<slug>.md` en el repo principal afectado (o en la raíz si cruza repos) con:

```markdown
# <Feature>
## Objetivo (1–2 frases, en términos del club/jugador)
## Criterios de aceptación (lista verificable)
## Fuera de alcance
## Supuestos tomados
## Cambios por repo
### cancha-ya-api — entidades, migración, endpoints (método + ruta + DTO in/out), tests
### cancha-ya-dashboard — pantallas, componentes, services
### cancha-ya-frontend — pantallas, componentes, services
## Orden de ejecución (pasos chicos, cada uno deja todo compilando y con tests verdes)
## Riesgos / preguntas abiertas
```

Pasos de 15–60 min cada uno. Cada paso nombra los archivos y el test que lo verifica.

## Fase 3 — Confirmar

Mostrar un resumen de 5–10 líneas del plan y preguntar si se arranca. No ejecutar sin el OK, salvo que el usuario ya lo haya dado.
