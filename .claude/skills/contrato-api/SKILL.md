---
name: contrato-api
description: Cambia o agrega un endpoint de la API de Cancha Ya y propaga el cambio a frontend y dashboard sin romper nada. Usar al modificar DTOs, formas de respuesta, rutas, códigos de error o paginación, o cuando un cliente "no recibe lo que espera" de la API.
argument-hint: [endpoint o cambio]
---

# Contrato de API

Cambio: $ARGUMENTS

## 1. Relevar impacto
- Buscar el endpoint en `cancha-ya-api/src/**/**.controller.ts` y su DTO.
- Buscar usos en los clientes: `grep -rn "<ruta o nombre del método>" cancha-ya-frontend/lib cancha-ya-dashboard/lib`.
- Listar qué pantallas consumen el dato.

## 2. Convenciones del contrato (respetar siempre)
- Rutas en inglés, kebab-case, plural: `/clubs/:clubId/courts`, `/public/clubs/:slug/availability`.
- Todo lo que consume el jugador sin login vive bajo `/public/...` y se marca `@Public()` **a propósito**. Nada más es público.
- Fechas: ISO 8601 con offset (`2026-12-02T21:00:00-03:00`) o UTC `Z`. Nunca fechas sin zona.
- Dinero: entero en **pesos sin centavos** (`price: 38000`). Formato de UI con `Intl.NumberFormat('es-AR')`.
- Listados: `{ items: T[], total: number, page: number, pageSize: number }`.
- Errores: `{ statusCode, message (español, para mostrar), code (inglés, estable, para lógica) }`. Ej: `{ statusCode: 409, code: "SLOT_TAKEN", message: "Ese horario se acaba de ocupar. Elegí otro." }`.
- Nunca exponer ids internos sensibles al público: el jugador usa `slug` y `manageToken`.

## 3. Cambios compatibles primero
- Agregar campos = compatible. Renombrar o quitar = **romper**: hacerlo en dos pasos (agregar nuevo → migrar clientes → quitar viejo) o coordinar deploy de los tres repos.

## 4. Propagar
1. API: DTO + controller + test del controller/service.
2. Actualizar `cancha-ya-api/docs/contrato-api.md`.
3. Clientes: tipos en `lib/types/`, service en `lib/services/`, ajustar componentes.
4. Correr build y tests de los tres repos.

## 5. Informe
Tabla: endpoint · cambio · compatible sí/no · archivos tocados por repo.
