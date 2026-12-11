# Validación de campos en web, panel y admin

## Objetivo
Que ningún campo deje cargar valores sin sentido. Un amigo que probó la app encontró que el celular acepta letras. Lo imposible no se puede escribir; lo que tiene la forma correcta pero no sirve (un celular corto, un precio absurdo) se avisa debajo del campo al salir de él, y no deja guardar.

## Decisiones (2026-12-11, con Fermín)
- **Al escribir:** se bloquean los caracteres imposibles y se avisa al salir del campo lo que no es válido.
- **Nombres de personas** (jugador, cliente, dueño): letras con tildes y ñ, espacios, apóstrofo, punto y guion. Sin números. Los nombres de club y de cancha sí aceptan números ("La 17", "Cancha 2").
- **Teléfonos:** solo celulares de Argentina, con la misma regla que ya usa la API (`normalizeArPhone`).
- **Chequeo:** un comando manual (`npm run qa:campos`) que recorre todos los formularios de verdad y prueba cada campo. No es un hook.

## Criterios de aceptación
1. En los 5 campos de celular no se puede escribir ni pegar una letra. Se aceptan dígitos, espacios, guiones, paréntesis y un `+` al principio, con un máximo de 20 caracteres. Un número que no es un celular argentino muestra al salir del campo "Revisá el número: código de área y número, por ejemplo 11 2345-6789".
2. En los 4 campos de nombre de persona no se pueden escribir números ni símbolos. La API también los rechaza, para quien la llame sin pasar por la pantalla.
3. En los enteros (topes de reservas web, horas de cancelación) solo se pueden escribir dígitos. Fuera de rango, se muestra al salir del campo "Entre 1 y 20". Se reemplaza `type="number"`, que deja escribir `e`, `-` y `.`.
4. En los precios solo se pueden escribir dígitos, punto, `$` y espacios, igual que lo que ya acepta `pesosSchema`. La API pone el mismo tope de $100.000.000 en los turnos manuales y fijos, que hoy no tienen tope.
5. Los códigos de 2FA aceptan solo dígitos en el código de la app, y letras, dígitos y guion en el de respaldo. El link del club (slug) se escribe en minúsculas y solo acepta `a-z`, `0-9` y `-`.
6. Todo campo de texto tiene el mismo máximo que la API: motivos 200, cliente 60, nombre de cancha 60, buscador 80, email 200. Hoy hay 8 campos sin `maxLength`.
7. Los formularios avisan al salir del campo (`mode: 'onTouched'`) y no recién al tocar Guardar. La web del jugador deja de usar las burbujas del navegador y muestra el error debajo del campo, como el panel.
8. `npm run qa:campos` entra a la web, el panel y el admin con los datos de QA y abre cada formulario. En cada campo escribe basura según su regla y verifica que quede filtrada. Si un campo no tiene ninguna regla, lo marca como "sin regla". Deja el reporte en `.qa/campos.md`.

## Fuera de alcance
- Teléfonos del exterior.
- Selects, casillas, fechas y horas nativas: el navegador ya limita lo que se puede elegir.
- Datos que ya están guardados: las reglas valen para lo que se cargue de ahora en adelante.

## Supuestos
- El celular se valida en el navegador con una regla corta: sin prefijos (`+54`, `9`, `0`) quedan 10 dígitos, o 12 si tiene el `15` después del código de área. La palabra final la tiene la API (libphonenumber); en los navegadores no se usa libphonenumber, porque agrega unos 40 KB a la web del jugador.
- Si el teclado de Android mete un carácter igual (por ejemplo, al autocompletar), lo frena la validación al salir del campo.

## Cambios por repo
### pelota-ya-api
- `@Matches` de nombre de persona en `public.dto` (name), en el turno manual y el turno fijo (customerName) y en el dueño (`OwnerDto.name`).
- `@Max(100_000_000)` en el precio del turno manual y del turno fijo.
- Tests de los DTO.

### pelota-ya-frontend, pelota-ya-dashboard y pelota-ya-admin
- `lib/input-rules.ts` en cada app:
  - `rule('telefono' | 'nombre' | 'entero' | 'precio' | 'codigo' | 'slug')`. Devuelve los props `onBeforeInput`, `onPaste`, `maxLength`, `inputMode` y `data-rule`.
  - `isArPhone()` y `personName`, para zod.
  - Tests con Vitest.
- Se aplica en cada campo del inventario (35 en total) y se agregan los `maxLength` y los `max` de zod que faltan.

### workspace
- `scripts/qa/campos.mjs` y `npm run qa:campos`.

## Orden
1. API: DTOs y tests.
2. Frontend: helper, formulario de confirmar y buscador.
3. Dashboard: helper y 5 formularios, con `onTouched`.
4. Admin: helper y formularios de club, dueño, cancha, motivos, códigos y slug.
5. `qa:campos`, corrido contra las 3 apps.
6. ui-tester en las 3 apps, PRs.

## Riesgos
- Un nombre real con un carácter que no previmos (por ejemplo, "Ñandú" sí entra; un nombre con números, no). Si aparece, se agrega a la regla.
- `onBeforeInput` no se puede cancelar en la escritura con composición de algunos teclados de Android. Por eso existe el aviso al salir del campo.
