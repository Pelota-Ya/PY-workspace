---
name: debug-sistematico
description: Proceso de depuración por causa raíz para Cancha Ya — reproducir, aislar, probar hipótesis con evidencia, escribir un test que falla y recién ahí arreglar. Usar ante cualquier bug, error, test rojo, comportamiento raro ("se pisan los turnos", "aparece un horario que no va", "no carga la agenda") o cuando un primer intento de fix no funcionó.
argument-hint: [síntoma]
---

# Debug sistemático

Síntoma: $ARGUMENTS

Inspirado en *systematic-debugging* (Superpowers). Regla de oro: **ningún fix sin entender la causa.** Prohibido "probar cosas a ver si anda" o tapar el síntoma (try/catch silencioso, `@Public()`, `any`, desactivar validación).

## 1. Reproducir
- Pasos exactos, datos exactos, repo y entorno. Si no se reproduce, juntar más evidencia (logs, request/response, hora y zona horaria) antes de seguir.
- Para bugs de horarios anotar siempre: hora local del club, UTC, `TZ` del proceso.

## 2. Leer el error completo
- Stack trace entero, código de error de Postgres (`23P01` = solapamiento, `23505` = único), status HTTP y body.

## 3. Aislar
- ¿API o cliente? Reproducir con un `curl`/test contra la API. Si la API responde bien, el bug es del cliente.
- Buscar el último cambio que tocó esa zona (`git log -p -- <archivo>`).
- Bisectar si es una regresión.

## 4. Hipótesis → evidencia
- Escribir 1–3 hipótesis. Para cada una, el experimento mínimo que la confirma o descarta (log puntual, test, query).
- Si 3 fixes seguidos fallan: **parar**, el problema es de diseño. Explicarlo al usuario antes de seguir.

## 5. Test que falla
- Escribir el test que reproduce el bug (unitario o E2E). Verlo **fallar** por la razón correcta.

## 6. Fix de la causa
- Cambio mínimo que corrige la causa. Correr el test nuevo + la suite completa del repo.

## 7. Cierre
- Explicar en 3 líneas: causa, fix, test que lo cubre.
- Si es un error que se puede repetir, agregar la lección a "Deuda técnica / lecciones" del `CLAUDE.md` del repo.
