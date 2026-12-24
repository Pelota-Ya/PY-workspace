# Configurar WhatsApp Business para un club

Guía para dejar una cuenta de **WhatsApp Business** (la app del celular) lista para un club: link del club en el perfil, mensaje de bienvenida, mensaje fuera de horario y respuestas rápidas. Primero se prueba con una cuenta propia y después se repite en cada club.

> Los nombres de los menús pueden cambiar un poco según la versión de la app y si es Android o iPhone.

## 0. Antes de empezar

- **Link público del club.** `localhost` no funciona desde otro celular. Usar la URL de producción (`https://pelotaya.com.ar/<slug-del-club>`) o la de preview de Vercel.
- **Un segundo celular para probar** que **nunca le haya escrito** a la cuenta empresa. El mensaje de bienvenida sale solo en el primer mensaje, o después de 14 días sin hablar.

## 1. Cómo llegar a las herramientas

- **Android:** ⋮ (arriba a la derecha) → **Herramientas para la empresa**. En algunas versiones hay una pestaña **Herramientas** abajo.
- **iPhone:** **Configuración** → **Herramientas para la empresa**.

Todo lo que sigue se hace desde ahí.

## 2. Perfil de empresa: el link fijo

**Herramientas para la empresa → Perfil de empresa**

1. **Nombre:** el del club, por ejemplo "Club Los Aromos".
2. **Categoría:** "Deportes y recreación" o la más parecida.
3. **Descripción:** "Canchas de fútbol 5 y pádel. Reservá tu turno online en el link 👇"
4. **Sitio web:** el link del club. Hay lugar para dos links: en el segundo se puede poner Instagram.
5. **Horario de atención:** el del club. El mensaje de ausencia (paso 4) lo usa.
6. **Dirección** y **foto de perfil** (el logo del club).

Así el link queda visible para cualquiera que abra el perfil, aunque no escriba.

## 3. Mensaje de bienvenida

**Herramientas para la empresa → Mensaje de bienvenida**

1. Activar **Enviar mensaje de bienvenida**.
2. Tocar el mensaje y escribir:

   > ¡Hola! 👋 Gracias por escribir a Club Los Aromos.
   > Para reservar un turno entrá acá y elegí cancha y horario: https://pelotaya.com.ar/los-aromos
   > ¿Es por otra cosa (turno fijo, cambios, cancelaciones)? Escribinos por acá y te respondemos a la brevedad.

3. **Destinatarios:** **Todos**. Con "excepto contactos", a los números agendados no les llega.
4. Guardar.

La última línea es la importante: el que tiene otra consulta sabe que lo va a leer una persona y sigue escribiendo. Sus mensajes siguientes le llegan al encargado como cualquier chat, sin otra respuesta automática.

## 4. Mensaje de ausencia: fuera de horario

**Herramientas para la empresa → Mensaje de ausencia**

1. Activar **Enviar mensaje de ausencia**.
2. Escribir:

   > ¡Hola! Ahora estamos cerrados, pero podés reservar tu turno cuando quieras acá: https://pelotaya.com.ar/los-aromos
   > Si es otra consulta, te respondemos apenas abramos.

3. **Horario:** **Fuera del horario de atención**. No elegir "Siempre enviar": haría que el jugador sienta que le contesta un robot todo el día.
4. **Destinatarios:** **Todos**. Guardar.

## 5. Respuestas rápidas: las consultas a mano

**Herramientas para la empresa → Respuestas rápidas → +**

Cargar estas tres. Después, en cualquier chat, se escribe `/` y se elige una.

| Atajo | Mensaje |
|---|---|
| `/link` | Reservá tu turno acá: https://pelotaya.com.ar/los-aromos |
| `/fijo` | Para cambiar tu turno fijo, decime el día y el horario nuevo y te confirmo si está libre. |
| `/cancelar` | Podés cancelar desde el link hasta X horas antes. Si ya pasó ese plazo, avisame por acá. |

## 6. Enlace corto y QR (opcional)

**Herramientas para la empresa → Enlace corto** (en algunas versiones está en Perfil, o en "Compartir perfil").

Da un link `wa.me/…` y un código QR para abrir el chat con el club. Sirve para Instagram o para imprimir en el mostrador. El jugador escribe y le llega el mensaje de bienvenida con el link.

## 7. Probarlo

Desde el celular de prueba:

1. **Primer mensaje:** escribir "hola, quiero reservar". Tiene que llegar la bienvenida.
2. **Vista previa del link:** el link tiene que mostrar una tarjeta con título e imagen. Si sale como texto pelado, falta configurar la vista previa en el frontend (etiquetas Open Graph).
3. **Reservar:** tocar el link y hacer una reserva de punta a punta desde ese celular.
4. **Consulta que no es reserva:** escribir "quiero cambiar mi turno fijo". **No** tiene que llegar otro mensaje automático. Contestar desde la cuenta empresa con `/fijo`.
5. **Fuera de horario:** cambiar el horario de atención para que ahora figure cerrado, escribir de nuevo y comprobar que llega el mensaje de ausencia. Después volver a poner el horario real.
