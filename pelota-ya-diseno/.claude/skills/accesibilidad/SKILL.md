---
name: accesibilidad
description: Audita y corrige accesibilidad (WCAG 2.2 AA) en mockups o código de Pelota Ya — contraste, estados sin depender del color, tamaños táctiles, foco, labels, lectores de pantalla y movimiento reducido. Usar al revisar una propuesta, un componente o una pantalla, o cuando el usuario pregunta por contraste o accesibilidad.
argument-hint: [archivo o pantalla]
---

# Accesibilidad — $ARGUMENTS

Inspirado en AccessLint y *web-design-guidelines* (Vercel). Reportar como `archivo:línea · problema · fix`.

## Checklist
**Percepción**
- Contraste texto normal ≥ 4.5:1, texto grande (≥ 24px o 19px bold) ≥ 3:1, bordes de inputs/botones e íconos ≥ 3:1. Calcularlo (fórmula WCAG de luminancia relativa), no estimarlo a ojo.
- Estados de turno (libre/ocupado/seleccionado/bloqueado/pasado) distinguibles sin color: texto, ícono, tachado o patrón.
- Texto escalable: nada de alturas fijas que corten al hacer zoom 200%.

**Operación**
- Objetivos táctiles ≥ 44×44 (WCAG 2.2 pide mínimo 24×24; usamos 44 por uso en la calle).
- Foco visible con buen contraste (`:focus-visible`, anillo de 2px).
- Todo lo que se hace con swipe/drag tiene alternativa con botón.
- Orden de tabulación lógico; sheets/modales atrapan el foco y vuelven al disparador al cerrar.

**Comprensión**
- Inputs con label visible (no solo placeholder). Errores en texto, cerca del campo, asociados con `aria-describedby`.
- Idioma `lang="es-AR"`. Fechas completas para lectores ("martes 2 de diciembre, 21:00").

**Robustez**
- Grilla de horarios: botones reales (`<button>`), `aria-pressed` en el seleccionado, `aria-disabled` + texto en ocupados.
- Cambios dinámicos (horario tomado, reserva confirmada) en `aria-live="polite"`.
- `prefers-reduced-motion` respeta animaciones.

## Salida
Lista por severidad (Bloquea / Dificulta / Mejora) + pares de color revisados con su ratio.
