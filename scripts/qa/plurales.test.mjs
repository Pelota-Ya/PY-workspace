import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scan } from './plurales.mjs';

test('detecta plurales con número variable', () => {
  assert.equal(scan('<b>Hoy quedan {free.length} horarios libres.</b>').length, 1);
  assert.equal(scan('const t = `Quedan ${n} turnos pendientes`;').length, 1);
});

test('deja pasar los que contemplan el 1, las constantes y los marcados', () => {
  assert.equal(scan("n === 1 ? '1 turno' : `${n} turnos`").length, 0);
  assert.equal(scan("{count === 1\n  ? '1 reserva'\n  : `${count} reservas`}").length, 0);
  assert.equal(scan('`Al menos ${MIN_PASSWORD} caracteres`').length, 0);
  assert.equal(scan('{/* plural-ok: siempre 30 o más */}\n{m} minutos').length, 0);
  assert.equal(scan('<Foo slug={slug} sports={x} />').length, 0);
  assert.equal(scan('{x} desde las {hora}').length, 0);
});
