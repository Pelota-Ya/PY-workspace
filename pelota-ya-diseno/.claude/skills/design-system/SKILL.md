---
name: design-system
description: Extrae y documenta el design system de Pelota Ya a partir de la propuesta elegida — tokens (color, tipografía, espaciado, radios, sombras, estados de turno), componentes base y reglas de uso — en pelota-ya-diseno/design-system. Usar cuando el usuario elige una propuesta, pide "armá el design system", o hay que agregar/cambiar un token o componente base.
argument-hint: [propuesta elegida, ej. 03-arcilla]
---

# Design system — desde $ARGUMENTS

## Salida
```
design-system/
├── tokens.css        variables CSS (light + dark si aplica), nombres compatibles con shadcn
├── tailwind-theme.css bloque @theme para Tailwind 4 que lee esos tokens
├── README.md         reglas de uso, do/don't, ejemplos
└── componentes.html  muestrario vivo (botones, inputs, chips, slot buttons, cards, sheet, toasts, nav)
```

## Tokens obligatorios
- **Base shadcn:** `--background --foreground --card --card-foreground --popover --primary --primary-foreground --secondary --muted --muted-foreground --accent --destructive --border --input --ring --radius`.
- **Dominio:** `--slot-free --slot-free-fg --slot-taken --slot-taken-fg --slot-selected --slot-selected-fg --slot-blocked --slot-past --source-web --source-manual --source-recurring --success --warning`.
- **Tipografía:** `--font-display --font-body --font-mono` + escala (12/14/16/18/22/28/36) con line-heights.
- **Espaciado:** escala de 4px. **Radios:** sm/md/lg/pill. **Sombras:** 2–3 niveles máx. **Movimiento:** duraciones (120/200/320ms) y easing.

## Reglas
- Valores en OKLCH o hex, pero cada token con su **rol** documentado.
- Verificar contraste AA de cada par fg/bg (texto 4.5:1, UI 3:1) y anotarlo en el README.
- Estados de turno distinguibles sin color (documentar el ícono/estilo que acompaña a cada uno).
- Nada de tokens "por las dudas": solo lo que usa la propuesta.

## Después
Avisar que el siguiente paso es `/design-to-code` para llevarlo a `pelota-ya-frontend` y `pelota-ya-dashboard`.
