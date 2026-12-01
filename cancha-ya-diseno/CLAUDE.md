# CLAUDE.md — cancha-ya-diseno

Carpeta del **diseñador**: propuestas visuales, design system y skills de diseño/UX de Cancha Ya. No es un repo de código de producción.

## Contenido
```
cancha-ya-diseno/
├── index.html              Galería: abre todas las propuestas y las compara
├── propuestas/             12 propuestas completas (HTML estático, abrir en el navegador)
│   └── NN-nombre.html      cada una con TODAS las pantallas: jugador (mobile) + panel del club (mobile y desktop)
├── base/                  canvas.css (marcos de celular/desktop) + icons.js (íconos SVG compartidos)
├── design-system/          (se crea al elegir propuesta) tokens.css, README.md con reglas
└── .claude/skills/         skills de diseño propias
```

## Pantallas que toda propuesta debe cubrir
**Jugador (mobile 390×844):** 1 Perfil del club · 2 Elegir día y horario · 3 Confirmar datos · 4 Reserva confirmada · 5 Gestionar/cancelar · 6 Buscador de clubes (futuro).
**Panel del club:** 7 Login · 8 Agenda del día (mobile) · 9 Nueva reserva / bloqueo · 10 Turnos fijos · 11 Canchas y precios · 12 Agenda (desktop) · 13 Resumen/métricas (desktop).

## Datos de ejemplo (usar siempre los mismos para comparar)
Club ficticio **Club Los Aromos** (`canchaya.com.ar/los-aromos`), Av. San Martín 1450. Canchas: Fútbol 5 – Cancha 1 y 2 (60 min, $38.000 noche / $30.000 día), Pádel – Cancha 3 y 4 (90 min, $24.000), Tenis – Cancha 5 (60 min, $18.000). Fecha de ejemplo: martes 2 de diciembre. Jugador: Martín Gómez, 11 2345-6789.

## Flujo de trabajo
1. Nueva idea visual → `/direccion-visual` (elige una dirección con intención antes de dibujar).
2. Nueva propuesta o pantalla → `/mockup-html`.
3. Revisión → `/critica-ux` y `/accesibilidad`.
4. Propuesta elegida → `/design-system` (extrae tokens) → `/design-to-code` (Tailwind/shadcn en los repos).
5. Textos → `/microcopy`. Validación con clubes → `/investigacion-ux`.
