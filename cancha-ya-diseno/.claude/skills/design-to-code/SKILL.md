---
name: design-to-code
description: Lleva el design system y las pantallas de la propuesta elegida de cancha-ya-diseno a código real en cancha-ya-frontend y cancha-ya-dashboard (Tailwind 4 @theme, variables de shadcn, fuentes con next/font, componentes del dominio). Usar después de elegir una propuesta y armar el design system, o al implementar una pantalla a partir de un mockup.
argument-hint: [pantalla o "tokens"]
---

# Del diseño al código — $ARGUMENTS

## 1. Tokens (una vez, en ambos repos)
- Copiar `design-system/tokens.css` a `app/globals.css` (bloque `:root` / `.dark`) respetando los nombres de shadcn.
- Agregar el bloque `@theme inline` de `design-system/tailwind-theme.css` para que existan `bg-slot-free`, `text-source-web`, etc.
- Fuentes con `next/font/google` (`display: 'swap'`, `variable: '--font-display'`), no `<link>`.
- Verificar que los componentes shadcn existentes tomen los colores nuevos sin tocar su código.

## 2. Pantallas
- Abrir la propuesta HTML y la pantalla pedida. Reproducir **estructura y jerarquía**, no copiar el HTML del mockup (es estático y sin accesibilidad completa).
- Componentes del dominio con `cva` y variantes explícitas: `SlotButton`, `DayStrip`, `CourtCard`, `BookingSummary`, `AgendaBlock`, `SourceBadge`.
- Seguir las skills raíz `ui-shadcn` y `nextjs-buenas-practicas`, y la del repo (`flujo-reserva` o `agenda-grilla`).
- Agregar lo que el mockup no muestra: estados de carga, error, vacío, foco, hover, disabled.

## 3. Verificación visual
- Comparar lado a lado con el mockup a 390px (y 1280px en el dashboard). Usar el MCP `playwright` para sacar screenshots.
- Diferencias intencionales (por accesibilidad o técnica) se anotan en `design-system/README.md`.
