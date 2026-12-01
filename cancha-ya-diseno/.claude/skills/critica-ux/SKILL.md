---
name: critica-ux
description: Hace una crítica de UX estructurada de una propuesta, pantalla o flujo de Cancha Ya (heurísticas de Nielsen, ley de Fitts y zona del pulgar, carga cognitiva, cantidad de toques, estados) y compara propuestas entre sí. Usar cuando el usuario pide "qué te parece este diseño", "cuál es mejor", "revisá la UX" o antes de elegir una propuesta.
argument-hint: [propuesta/pantalla o "comparar A vs B"]
---

# Crítica UX — $ARGUMENTS

## Método
1. **Tareas clave** (medir cada una en toques y decisiones):
   - Jugador: reservar fútbol 5 mañana a las 21 / cancelar su turno.
   - Encargado: ver qué pasa hoy / cargar un turno que le piden por teléfono / bloquear la cancha 3 por lluvia / crear un turno fijo.
2. **Heurísticas de Nielsen** relevantes: visibilidad del estado (¿se ve qué está libre?), lenguaje del usuario (voseo, "turno", "cancha"), control y libertad (volver, deshacer), prevención de errores (doble reserva, horario pasado), reconocimiento > recuerdo, consistencia.
3. **Ergonomía mobile:** acciones principales en la mitad inferior, áreas ≥ 44px, sin gestos ocultos como única vía.
4. **Legibilidad al sol:** contraste, tamaño de las horas, estados no dependientes del color.
5. **Escalabilidad:** ¿qué pasa con 8 canchas? ¿con nombres largos? ¿con 3 deportes?

## Salida
- Tabla de puntaje 1–5 por criterio (Velocidad, Claridad de disponibilidad, Ergonomía, Accesibilidad, Escalabilidad, Personalidad de marca, Facilidad de implementar con shadcn).
- Top 3 fortalezas, top 3 problemas con fix concreto.
- Si es comparación: recomendación clara de cuál conviene y para qué tipo de club, y qué tomar prestado de la otra.
