---
name: microcopy
description: Escribe y revisa los textos de la interfaz de Cancha Ya (botones, títulos, errores, estados vacíos, confirmaciones, mensajes de WhatsApp, notificaciones) en español rioplatense con voseo, cortos y amigables. Usar al crear cualquier texto visible para jugadores o encargados, o al revisar textos existentes.
argument-hint: [pantalla o textos]
---

# Microcopy — $ARGUMENTS

## Voz de Cancha Ya
Cercana como el encargado del club, clara como un marcador. **Voseo siempre** ("Elegí", "Reservá", "Podés"). Sin tecnicismos, sin signos de exclamación en exceso, sin culpar al usuario.

## Vocabulario
| Usar | Evitar |
|---|---|
| turno, reservar, cancha | slot, booking, recurso |
| turno fijo | reserva recurrente |
| encargado / club | administrador / tenant |
| Ocupado | No disponible (en la grilla) |
| Bloqueado (con motivo) | Inhabilitado |

## Formatos
- Fecha corta `mar 2/12`, larga `martes 2 de diciembre`. Hora `21:00` (24 h). Duración `90 min` / `1 h 30`.
- Precio `$38.000` (sin centavos). Teléfono `11 2345-6789`.

## Patrones
| Situación | Texto |
|---|---|
| CTA principal | Reservar · Confirmar turno · Guardar turno |
| Éxito | ¡Listo! Te esperamos el mar 2/12 a las 21:00 en la Cancha 2. |
| Horario tomado | Ese horario se acaba de ocupar. Te mostramos los que quedan libres. |
| Sin turnos | No quedan turnos el martes. El miércoles hay 6 libres. |
| Sin conexión | No hay conexión. Revisá tu internet y probá de nuevo. |
| Cancelar (confirmación) | ¿Cancelar tu turno del mar 2/12 a las 21:00? · Sí, cancelar / No, volver |
| Política | Podés cancelar sin cargo hasta 3 h antes. |
| Vacío panel | Todavía no hay turnos hoy. Compartí tu link para recibir reservas. |
| WhatsApp automático del club | ¡Hola! Para reservar entrá acá 👉 canchaya.com.ar/los-aromos — elegís día y horario en segundos. |

## Reglas
- Botones con verbo + objeto cuando no es obvio ("Cancelar turno", no "Cancelar" a secas al lado de "Volver").
- Errores: qué pasó + qué hacer.
- Títulos ≤ 4 palabras en mobile.
