---
name: ui-shadcn
description: Construye UI en cancha-ya-frontend y cancha-ya-dashboard con Tailwind + shadcn/ui respetando el design system elegido en cancha-ya-diseno (tokens, componentes, accesibilidad, mobile-first, microcopy en voseo). Usar al crear o modificar cualquier pantalla, componente visual o estilo.
---

# UI con Tailwind + shadcn/ui

## Fuente de verdad visual
1. `cancha-ya-diseno/design-system/tokens.css` y `design-system/README.md` (cuando exista la propuesta elegida).
2. La propuesta HTML elegida en `cancha-ya-diseno/propuestas/` como referencia de layout.
Si todavía no hay propuesta elegida, preguntar cuál usar antes de inventar estilos.

## Tokens, no valores sueltos
- Colores vía variables CSS de shadcn (`--primary`, `--background`, …) mapeadas a los tokens del design system. **Prohibido** `bg-[#1f8a4c]` o `text-green-600` sueltos en componentes.
- Estados de turno con tokens semánticos propios: `--slot-free`, `--slot-taken`, `--slot-selected`, `--slot-blocked`, `--slot-past`.
- Radios, sombras y espaciado de la escala del design system.

## Mobile-first
- Diseñar a 375px; agregar `sm:`/`md:`/`lg:` para crecer. Nunca al revés.
- Acciones principales en la parte inferior (barra fija o sheet), áreas táctiles ≥ 44px (`min-h-11`).
- En mobile usar `Sheet`/`Drawer` (vaul) en vez de `Dialog` centrado para formularios.
- Respetar `env(safe-area-inset-bottom)` en barras fijas.

## Componentes
- Usar los de `components/ui` (shadcn) y extender con `cva` para variantes del dominio (`SlotButton` con `free|taken|selected|blocked|past`).
- Íconos `lucide-react`, tamaño 20–24px, siempre con texto o `aria-label`.
- Toasts con `sonner` para confirmaciones breves; errores que bloquean, inline.

## Accesibilidad (mínimo AA)
- Contraste 4.5:1 texto / 3:1 bordes de controles. Estados de turno distinguibles **sin color** (ícono, tachado, texto "Ocupado").
- Inputs con `<Label>`; errores asociados con `aria-describedby`.
- Grillas de horarios navegables con teclado; cambios de disponibilidad anunciados con `aria-live="polite"`.
- `prefers-reduced-motion`: sin animaciones grandes.

## Microcopy
Voseo y frases cortas: "Elegí un horario", "Reservar", "Te esperamos el mar 2/12 a las 21:00". Fechas `mar 2/12`, horas `21:00` (24 h), precios `$38.000` con `Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })`.

## Antes de dar por terminada una pantalla
Revisar a 375px y a 1280px, con datos reales largos (nombres de club extensos), vacío, cargando y error. Opcional: subagente `ux-reviewer`.
