---
name: direccion-visual
description: Define una dirección estética deliberada y distintiva (no genérica de IA) antes de diseñar o codear UI para Cancha Ya — concepto, paleta, tipografía, forma, movimiento y el "detalle memorable". Usar al empezar una propuesta visual nueva, un rediseño, una landing, o cuando el usuario dice "que no se vea genérico", "más lindo", "con más personalidad".
---

# Dirección visual

Inspirado en *frontend-design* (Anthropic): **elegir una dirección con intención y ejecutarla con precisión.** Lo contrario es el "AI slop": Inter + gradiente violeta + tarjetas blancas con sombra suave + íconos en círculos de colores.

## 1. Contexto (responder antes de dibujar)
- ¿Para quién? Jugador apurado desde WhatsApp / encargado de club con el celular al sol.
- ¿Qué tiene que sentir? (ej. "rápido y confiable", "de barrio y cercano", "nocturno y deportivo").
- Restricción técnica: va a vivir en Tailwind + shadcn; la dirección se tiene que poder expresar en tokens.

## 2. Elegir un concepto con nombre
Un concepto ancla todo. Ejemplos del mundo del deporte: *pasto y cal* (líneas de cancha), *nocturno con reflectores*, *polvo de ladrillo* (tenis), *marcador/tablero*, *ticket de entrada*, *club de barrio retro*, *suizo deportivo*. Escribirlo en una frase.

## 3. Decidir (y anotar) cada eje
| Eje | Decidir |
|---|---|
| Tipografía | Display con carácter + texto muy legible. Evitar defaults (Inter/Roboto/Arial) salvo que la dirección sea suiza a propósito. Max 2 familias. |
| Color | Un dominante, un acento fuerte, neutros con temperatura. Definir tokens semánticos de turno: libre/ocupado/seleccionado/bloqueado/pasado. Validar contraste AA. |
| Forma | Radios (0, 6, 14, pill), bordes vs sombras, densidad. |
| Composición | Navegación (tabs abajo, top, drawer, FAB), jerarquía, qué ocupa la mitad inferior (zona del pulgar). |
| Movimiento | Una o dos micro-interacciones con propósito (selección de turno, confirmación). Respetar `prefers-reduced-motion`. |
| Detalle memorable | UNA cosa que alguien recordaría (la confirmación como ticket, la grilla como pizarrón, la línea de cal). |

## 4. Reglas
- Coherencia > cantidad de ideas. Si un elemento no sirve al concepto, sacarlo.
- La función manda: la grilla de horarios tiene que leerse en 1 segundo a pleno sol.
- Variar entre propuestas: no repetir la misma tipografía ni la misma navegación en dos direcciones distintas.

## 5. Entregable
Bloque al inicio de la propuesta: concepto, para quién es ideal, paleta (hex + rol), tipografías, tipo de navegación, patrón de selección de turno, detalle memorable, riesgos/contras.
