---
name: nextjs-buenas-practicas
description: Reglas de Next.js (App Router) y React para pelota-ya-frontend y pelota-ya-dashboard — server vs client components, fetching, caché, performance mobile, composición de componentes y tamaño de archivos. Usar al crear o refactorizar páginas, layouts, componentes o hooks en cualquiera de los dos repos Next.
---

# Next.js + React — buenas prácticas Pelota Ya

Adaptado de *react-best-practices* y *composition-patterns* (Vercel) al contexto del proyecto. Ante dudas de API de Next/React, consultar la doc vigente con el MCP `context7` en vez de confiar en la memoria.

## Server vs Client
- **Server Component por defecto.** `'use client'` solo en hojas interactivas (selector de horario, formularios, sheets). No marcar páginas enteras como client.
- Datos iniciales en el server (página del club, agenda del día) → HTML útil en el primer paint, clave para links que llegan por WhatsApp en 4G.
- Interactividad posterior (cambiar de día, refrescar disponibilidad) en el client vía `lib/services`.

## Fetching y caché
- Todo acceso a la API pasa por `lib/services/<dominio>.service.ts` (skill `cliente-api`).
- Disponibilidad: **sin caché** o revalidación de segundos; perfil del club y canchas: `revalidate` de minutos + `revalidateTag` al editar desde el panel.
- Evitar cascadas: lanzar requests independientes en paralelo (`Promise.all`), no `await` en serie.
- Mutaciones: actualizar la UI de forma optimista solo cuando revertir es trivial; en reservas, **esperar la respuesta** (puede ser 409).

## Performance mobile (presupuesto)
- LCP < 2.5 s en 4G media, JS inicial de la ruta pública < 150 KB gz.
- `next/image` con tamaños explícitos; `next/font` con `display: swap` y una sola familia (dos como máximo).
- Importar íconos por nombre (`import { Calendar } from 'lucide-react'`), nunca el paquete entero. Dynamic import para cosas pesadas que no se ven al inicio (mapa, gráficos del dashboard).
- Listas largas (agenda semanal, clientes): virtualizar si pasan ~100 filas.
- Evitar re-renders: estado lo más abajo posible, `useMemo` solo con medición, nada de context gigante con todo.

## Composición
- Componentes chicos y con un propósito. Más de ~200 líneas o más de 3 `useState` relacionados → extraer hook (`useSlotSelection`) o subcomponentes.
- **Evitar props booleanas que cambian el comportamiento** (`<SlotCard isCompact isBlocked showPrice />`). Preferir variantes explícitas (`variant="blocked"` con `cva`) o composición (`<SlotCard><SlotCard.Price/></SlotCard>`).
- Lógica de negocio fuera de componentes: formateo de fechas/precios en `lib/format.ts`, reglas en la API.

## Estructura
```
app/                 rutas (page, layout, loading, error, not-found por segmento)
components/ui/       shadcn (no editar a mano salvo tokens)
components/<feature>/ componentes del dominio
hooks/               hooks reutilizables
lib/services/        acceso a la API      lib/types/   tipos del contrato
lib/format.ts        fechas, precios, teléfonos (es-AR)
```

## Cada segmento de ruta tiene
`loading.tsx` (skeleton con la forma real), `error.tsx` (mensaje en español + reintentar), y estados vacíos diseñados.

## Fechas en el cliente
Mostrar siempre en la zona del club (viene en la respuesta), con `Intl.DateTimeFormat('es-AR', { timeZone })`. Nunca `toLocaleString()` sin zona: el jugador puede estar en otra provincia o el navegador mal configurado.
