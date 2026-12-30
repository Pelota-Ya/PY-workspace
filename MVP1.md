# MVP 1: qué falta para salir con 2 o 3 clubes piloto

Orden de trabajo del primer MVP. Es la columna **MVP1** de Trello. El detalle de cada tarea está en `PENDIENTES.md`.

**El MVP 1 está listo cuando** un club real recibe reservas por su link, maneja su agenda y sus turnos fijos desde el celular, y se entera de cada reserva sin que nosotros hagamos nada.

**Cómo repartirlo:** la fase 0 no necesita código y tiene esperas (trámites, visitas), así que conviene arrancarla ya, en paralelo con la 1. En las fases 1 a 3, cada tarea de la API va antes que su pantalla. La fase 3 es independiente de la 1 y la 2, y la puede tomar el otro.

Para pasar cambios de este archivo a Trello: `node scripts/trello-sync.mjs mvp` (muestra qué haría) y después con `--apply`. Solo mueve tarjetas que están en "Tareas": lo que ya está en proceso o terminado no se toca.

## Fase 0: arrancar ya, sin código

1. [infra] **Elegir los clubes piloto y relevar sus datos**
2. [infra] **Dominio `pelotaya.com.ar`**
3. [diseño] **Logo y marca de Pelota Ya**
4. [infra] **Registrar la marca en el INPI**
5. [trello] **Investigar whatsapp business**

## Fase 1: que un club real pueda existir

6. [api] **Alta de clubes desde el admin**
7. [api] **Link para que el dueño cree o cambie su contraseña**
8. [api] **Alta, baja y edición de canchas y franjas de precio**
9. [dashboard] **Editar canchas y precios**
10. [api] **Alta, baja y edición de turnos fijos**
11. [dashboard] **Pantalla de turnos fijos**

## Fase 2: el día a día del encargado

12. [api] **Aviso al club cuando entra una reserva web**
13. [dashboard] **Avisarle al jugador cuando el club cancela su turno**
14. [dashboard] **Bloquear todo el día o varias canchas juntas (lluvia, feriado o vacaciones)**
15. [dashboard] **Contador del turno en juego**
16. [dashboard] **Cobro de cada turno: pagado, a medias o pendiente**
17. [dashboard] **Botón "Cerrar sesión"**
18. [dashboard] **Pulir el panel antes del piloto**

## Fase 3: el jugador

19. [frontend] **"Mis turnos"**
20. [frontend] **Preview del link en WhatsApp**
21. [frontend] **Pulir la web del jugador antes del piloto**
22. [frontend] **Política de privacidad y términos**

## Fase 4: publicar y salir

23. [api] **ESLint**
24. [api] **Dockerfile**
25. [api] **TRUST_PROXY_HOPS**
26. [admin] **2FA obligatorio para entrar al admin (TOTP), antes del deploy**
27. [trello] **Deployar en servicios gratuitos mientras estemos en desarrollo (Vercel + Supabase)**
28. [infra] **Prueba completa con celulares reales**
29. [infra] **Backups de la base y aviso si algo se cae**
30. [infra] **Publicar Pelota Ya en AWS para los clubes piloto**
31. [infra] **Cargar los clubes piloto y acompañar la primera semana**

## Qué dejamos afuera a propósito

- **El resto del admin** (soporte, ventas, suscripciones, auditoría). Entra solo el alta de clubes, que se usa en las visitas.
- **Pantalla de clientes, equipo del club y selector de club.** Los pilotos pueden arrancar sin eso.
- **Mover un turno de hora o de cancha.** Se cancela y se carga de nuevo.
- **PWA instalable, métricas, recordatorios, verificación del teléfono y señas.** Después de escuchar a los pilotos.
