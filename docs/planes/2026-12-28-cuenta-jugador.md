# Cuenta del jugador: que se encuentren Mis turnos, Tu cuenta y Cerrar sesión

Diseño: [`pelota-ya-diseno/propuestas/01-pasto-cuenta-jugador.html`](../../pelota-ya-diseno/propuestas/01-pasto-cuenta-jugador.html) (abrir en el navegador). Los números entre paréntesis, como (1.2), son las pantallas de esa maqueta.

**Estado (2026-12-28):** los 4 pasos están hechos en local, en la rama `feat/account-menu` de API, admin y web. Falta publicarlos: primero API y admin, después la web.

## Objetivo

Que el jugador que entró con su cuenta vea desde cualquier pantalla que está adentro, llegue a sus turnos en un toque y pueda corregir sus datos o cerrar sesión sin buscar.

Al club le sirve porque el jugador que encuentra su turno lo consulta y lo cancela solo, en vez de escribirle por WhatsApp al encargado.

## Cómo está hoy

Recorrido hecho el 2026-12-28 en local, en celular (375 px) y compu.

![Portada, entrar y club](img/cuenta-hoy-celular-1.png)
![Confirmar, turno listo, Mis turnos y cuenta](img/cuenta-hoy-celular-2.png)
![En la compu](img/cuenta-hoy-compu.png)

| # | Problema | Pantalla | Gravedad |
|---|---|---|---|
| 1 | La página del club es igual con o sin sesión: no hay Mis turnos, cuenta, cerrar sesión ni link al inicio. Es por donde llega casi todo el mundo, desde WhatsApp. | 5, 12 | Alta |
| 2 | En la portada, tener sesión solo cambia "Entrar" por "Mis turnos": un texto gris, sin ícono, con menos peso que "Sumá tu club". Nada dice que estás adentro. | 4, 11 | Alta |
| 3 | Cerrar sesión lleva 3 toques desde la portada (Mis turnos → Tu cuenta → Cerrar sesión). Desde el club, solo aparece si empezás una reserva. | 4, 5, 10 | Alta |
| 4 | "Tu cuenta" es la pantalla de entrar con otro texto: no muestra el email ni el celular, y no deja corregirlos. | 10 | Alta |
| 5 | "Entrar" abre en "Creá tu cuenta". El que ya tiene cuenta tiene que encontrar un link al final. | 2 | Media |
| 6 | Después de entrar queda una pantalla casi vacía, en vez de tus turnos. | 3 | Media |
| 7 | "Cerrar sesión" está en medio de la reserva, al lado de tus datos: se puede tocar sin querer. | 6 | Media |
| 8 | Con el turno listo, "Ver mis turnos" es un link chico subrayado. | 7 | Media |
| 9 | En Mis turnos solo se puede cancelar. Compartir, agendar y cómo llegar existen, pero nada más que en la pantalla del turno. | 9 | Media |
| 10 | En la compu, Mis turnos es una columna angosta sin logo ni navegación. | 13 | Baja |

## Qué cambia

1. **Dos accesos fijos arriba a la derecha**, en la portada y en el club: "Mis turnos" y un círculo con tus iniciales (1.1, 1.2). En las pantallas internas del celular queda solo el círculo.
2. **El círculo abre un menú** con Mis turnos, Tu cuenta y Cerrar sesión: hoja desde abajo en el celular (1.3), desplegable en la compu (5.1).
3. **Tu próximo turno a la vista** en la portada y, si es en ese club, también en su página.
4. **Mis turnos más útil** (2.1): el próximo en grande con compartir, agendar, cómo llegar y cancelar; los demás en filas; los anteriores con "Repetir".
5. **Pantalla propia de Tu cuenta** (3.1, 3.2): ver el email, corregir nombre y celular, y cerrar sesión.
6. **Entrar abre en "Entrá"** (3.3) y después te deja donde estabas, o en Mis turnos si no venías de ningún lado.
7. **Reservar con la cuenta** (4.1, 4.2): "Cambiar" en lugar de "Cerrar sesión", y "Ver mis turnos" como botón al terminar.

## Criterios de aceptación

1. Con sesión, desde la portada y desde un club se llega a Mis turnos en 1 toque y se cierra sesión en 2.
2. Sin sesión, la portada y el club muestran "Entrar", y reservar sin cuenta tiene los mismos pasos que hoy.
3. Mientras se averigua si hay sesión, la cabecera no salta ni muestra "Entrar" a alguien que ya entró.
4. El botón "atrás" del celular, Escape y tocar afuera cierran el menú. Con teclado, el foco queda dentro del menú y al cerrar vuelve al círculo.
5. Cerrar sesión desde el menú no pide confirmación, te deja en la misma pantalla pública (desde Mis turnos o Tu cuenta, en la portada) y muestra "Cerraste sesión.". También borra el nombre y el celular recordados en ese navegador, como hoy. Si falla, lo dice y la sesión sigue abierta.
6. La portada muestra el próximo turno por jugar. El club lo muestra solo si es de ese club. Sin turnos, no aparece nada ni queda un hueco. Si ese pedido falla, la pantalla funciona igual.
7. En Mis turnos, el próximo turno se puede compartir, agendar y ubicar en el mapa. Un turno sin confirmar lo dice. Fuera de plazo, en vez de cancelar muestra el teléfono del club, como hoy.
8. "Repetir" abre los horarios de ese club con el deporte ya elegido; el jugador elige día y hora.
9. En Tu cuenta se cambian nombre y celular, con las mismas validaciones que al reservar. El email se ve pero no se cambia.
10. Una cuenta sin nombre (puede pasar con Google) usa la inicial del email. Sin celular dice "Agregá tu celular".
11. Ningún club puede usar el link `cuenta`.
12. A 375 px nada se sale de la pantalla, todo lo que se toca mide al menos 44 px y los textos sobre la foto del club se leen (contraste AA), también en clubes sin foto.

## Fuera de alcance

- **Ya tienen su pendiente:** ID de Google, verificar email y recuperar contraseña, cambiar contraseña y cerrar sesión en todos los dispositivos, captcha al crear la cuenta, política de privacidad, PWA.
- **Barra de pestañas abajo:** taparía "Reservar cancha" y "Continuar", que son los botones que importan.
- **Cambiar el email:** necesita verificarlo antes.
- **Turnos fijos o cargados por el club en Mis turnos:** hoy no se ligan a la cuenta, porque nadie verifica que el celular sea del jugador.
- Foto de perfil, club favorito y avisos.

## Supuestos tomados

- Con sesión, "Sumá tu club" sale de la cabecera de la portada. Sigue más abajo, en "Cómo funciona".
- El próximo turno se pide solo si hay sesión: quien reserva sin cuenta no hace pedidos de más.
- No hacen falta endpoints ni migraciones: la API ya devuelve la cuenta y los turnos con club y deporte, y ya deja editar nombre y celular, cancelar y cerrar sesión.

## Cambios por repo

### pelota-ya-api y pelota-ya-admin (van primero)

Agregar `cuenta` a `RESERVED_SLUGS` en `pelota-ya-api/src/admin/admin-clubs.dto.ts` y en `pelota-ya-admin/lib/schemas/club.ts`. Antes de publicar la web, confirmar que ningún club ya tenga ese link: la página nueva lo taparía.

### pelota-ya-frontend

| Archivo | Cambio |
|---|---|
| `components/account/account-menu.tsx` (nuevo) | Los accesos de la cabecera y el menú. Reemplaza a `AccountNavLink`. Usa `use-overlay-history` para que "atrás" lo cierre. |
| `components/account/next-booking.tsx` (nuevo) | Tarjeta del próximo turno, para la portada y el club. Usa `splitBookings`. |
| `app/cuenta/page.tsx` y `components/account/account-page.tsx` (nuevos) | Tu cuenta. Guarda con `playerService.update`. Sin sesión, lleva a entrar y vuelve. |
| `components/booking/booking-actions.tsx` (nuevo) | Compartir, agendar y cómo llegar, sacados de `booking-done.tsx` para usarlos también en Mis turnos. |
| `components/account/my-bookings.tsx` | Próximo turno en grande, filas, "Repetir" y ancho de compu. Separar las tarjetas en su archivo. |
| `components/account/login-form.tsx` | Abrir en "Entrá", ir a Mis turnos si no hay `volver` y sacar la pantalla "Entraste como…". |
| `components/account/account-links.tsx` | Se borra: `AccountBar` se une con `components/booking/account-data.tsx` ("Reservás como… Cambiar"). |
| `components/booking/booking-done.tsx` | Usar `booking-actions` y pasar "Ver mis turnos" a botón. |
| `components/club/club-hero.tsx` | Sumar los accesos y el logo. El botón de la galería cubre toda la foto: los accesos van por encima. Probar con y sin foto. |
| `app/page.tsx` | Cabecera nueva y próximo turno. Con sesión se ocultan "Sumá tu club" y "Con cuenta o sin cuenta". |

## Pasos

Cada paso es un PR que se puede publicar solo. El 1 resuelve lo más urgente.

1. **Accesos y menú** en la portada, el club y Mis turnos, con cerrar sesión. "Tu cuenta" sigue llevando a la pantalla actual.
2. **Tu cuenta y entrar:** link reservado en API y admin, `/cuenta` y "Entrá" primero.
3. **Mis turnos:** próximo turno con acciones, filas, repetir, versión de compu y próximo turno en la portada y el club.
4. **Reserva:** "Reservás como… Cambiar" y el botón al terminar.

## Pruebas

- **Unitarias:** iniciales (nombre completo, una palabra, sin nombre) y próximo turno por club (ninguno, uno de otro club, uno ya empezado).
- **E2E (`e2e/cuenta.spec.ts`):** cambian los textos de entrar, "Entraste como…", "Cerrar sesión" y "Cambiar mis datos". Casos nuevos: menú desde el club y "atrás" lo cierra; cerrar sesión desde el club y seguir reservando sin cuenta; corregir el celular y verlo en la reserva siguiente; repetir un turno.
- **API:** crear un club con el link `cuenta` da error.
- Subagente `ui-tester` en cada paso, antes de commitear.
