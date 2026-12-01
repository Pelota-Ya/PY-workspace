---
name: mockup-html
description: Crea o edita propuestas de diseño de Cancha Ya como HTML estático en cancha-ya-diseno/propuestas (todas las pantallas del jugador y del panel en marcos de celular y desktop, con los datos de ejemplo estándar). Usar al pedir "otra propuesta", "otra versión de la pantalla X", "mostrame cómo quedaría…" o al ajustar una propuesta existente.
argument-hint: [nombre de la propuesta o pantalla]
---

# Mockups HTML

Pedido: $ARGUMENTS

## Antes de empezar
1. Correr `/direccion-visual` si es una propuesta nueva.
2. Mirar una propuesta existente (ej. `propuestas/01-pasto.html`) para copiar la estructura del lienzo.

## Estructura de cada archivo `propuestas/NN-nombre.html`
```html
<link rel="stylesheet" href="../base/canvas.css">
<script src="../base/icons.js" defer></script>
<style> /* tokens y estilos de ESTA propuesta, todo bajo .app */ </style>
<body class="canvas">
  <header class="canvas-head"> nombre, concepto, paleta, tipografías, navegación, para quién, pros/contras </header>
  <section class="canvas-section"><h2>Jugador</h2><div class="frames"> .phone × 6 </div></section>
  <section class="canvas-section"><h2>Panel del club</h2><div class="frames"> .phone × 5 + .desktop × 2 </div></section>
</body>
```
- Marcos: `<div class="phone"><div class="screen app">…</div><p class="frame-label">1 · Perfil del club</p></div>` y `.desktop` igual.
- Íconos: `<i data-i="calendar"></i>` (lista en `base/icons.js`; agregar ahí si falta uno, en estilo línea 24×24 stroke 2).
- Fuentes: Google Fonts vía `<link>`; siempre con fallback de sistema.
- Datos: los de ejemplo del `CLAUDE.md` de esta carpeta, idénticos en todas las propuestas para poder comparar.

## Calidad
- Cada pantalla muestra contenido realista (nombres, precios `$38.000`, horas `21:00`) y al menos un estado distinto en alguna (vacío, ocupado, error, carga).
- Respetar zona del pulgar, áreas táctiles ≥ 44px, contraste AA.
- Sin JavaScript de lógica: son maquetas estáticas (el único script es el de íconos).
- Después de crear, agregar la tarjeta en `index.html`.
