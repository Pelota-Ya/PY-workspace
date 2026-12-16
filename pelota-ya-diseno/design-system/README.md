# Design system "Pasto"

Propuesta elegida: [`propuestas/01-pasto.html`](../propuestas/01-pasto.html). Se usa en `pelota-ya-frontend` (jugador) y `pelota-ya-dashboard` (club).

## Tokens

En [`tokens.css`](tokens.css). Los repos los copian en `app/globals.css`: no se escriben colores sueltos en los componentes.

| Rol | Token | Uso |
|---|---|---|
| Verde cancha | `--primary` `#0F7A3D` | Botón principal, turno elegido, header del club |
| Lima | `--accent` `#C8F25A` | Un solo destaque por pantalla (pantalla de confirmación, "último lugar") |
| Tiza | `--background` `#F5F6F0` | Fondo |
| Texto | `--foreground` `#14231A` | Texto principal |
| Libre | `--slot-free` + borde | Turno disponible |
| Ocupado | `--slot-taken` + tachado + "Ocupado" | Nunca solo color |
| Origen | `--source-web/manual/recurring/block` | Agenda del club (Web / Manual / Fijo / Bloqueo) |

## Modo oscuro (solo el panel)

Sigue el tema del sistema (`prefers-color-scheme`), sin selector. Los valores están en el bloque oscuro de `tokens.css`. `--primary` y `--destructive` se aclaran para leerse como texto: encima llevan siempre `--primary-foreground` / `--destructive-foreground`, nunca `text-white`.

## Tipografía

- **Barlow Condensed** (600–800): títulos, horas, precios grandes. Las horas entran grandes en poco ancho.
- **Barlow** (400–700): texto.
- `next/font/google` con `display: swap`.

## Componentes del dominio

| Componente | Variantes | Regla |
|---|---|---|
| `SlotButton` | free · taken · selected | 58px de alto; hora grande + línea chica ("2 libres", "Ocupado") |
| `DayStrip` | — | 52×68 por día; hoy y el elegido marcados |
| `SportChips` | on · off | Píldoras; en negro el activo |
| `BottomBar` | — | Fija abajo con `safe-area-inset-bottom`; resumen + CTA |
| `SourceBadge` | web · manual · recurring · block | Ícono + texto |

## Reglas

- Mobile-first a 375px; CTA en la mitad inferior; áreas táctiles de 44px o más.
- Voseo y frases cortas (skill `/microcopy`). Fechas como `mar 1/12` y horas como `21:00`.
- **Corrección de los datos de ejemplo:** los mockups dicen "martes 2/12", pero el 2/12/2026 es miércoles. El código usa fechas reales.
