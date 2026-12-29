#!/usr/bin/env node
/**
 * npm run qa:campos [frontend dashboard admin]
 * Abre cada formulario de verdad (con los datos de QA de `npm run qa:setup`) y prueba cada campo según su regla
 * (`data-rule`, de lib/input-rules.ts de cada app). Teclea y pega texto con caracteres que no corresponden, y verifica
 * que ninguno quede escrito. Un campo de texto sin regla ni máximo de letras sale como "sin regla". No guarda nada:
 * al final de cada campo lo deja como estaba. Reporte: .qa/campos.md. Sale con 1 si encontró algo.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { API, APPS, closeBrowser, openApp, QA, state } from './lib.mjs';

// Lo que puede quedar escrito con cada regla (igual que ALLOWED de lib/input-rules.ts) y la basura que se prueba.
const RULES = {
  telefono: { ok: /^[\d ()+-]*$/, junk: 'a1b1 c2345-67!89@x' },
  nombre: { ok: /^[\p{L}\p{M} '’.-]*$/u, junk: 'An4a #Pé_rez9!' },
  entero: { ok: /^\d*$/, junk: '1e-2.a5' },
  precio: { ok: /^[\d.,$ ]*$/, junk: '$3a8.000,50€' },
  codigo: { ok: /^\d*$/, junk: '12a 34-56' },
  'codigo-respaldo': { ok: /^[A-Za-z\d-]*$/, junk: 'ab cd-1!2_3' },
  slug: { ok: /^[a-z\d-]*$/, junk: 'Club La 17!_ñ' },
};
// Controles que el navegador ya limita: no necesitan regla.
const NATIVE = [
  'checkbox',
  'radio',
  'hidden',
  'date',
  'time',
  'file',
  'submit',
  'button',
  'range',
  'color',
  'email',
  'password',
];

const s = state();
const firstFreeSlot = async () => {
  const today = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });
  for (let i = 0; i < 7; i++) {
    const date = new Date(Date.parse(today) + i * 86_400_000).toISOString().slice(0, 10);
    const r = await fetch(`${API}/public/clubs/${s.club.slug}/availability?date=${date}`).then((x) => x.json());
    if (r.courts?.some((c) => c.slots.some((x) => x.available))) return { date };
  }
  return null;
};
const click = (page, name) => page.getByRole('button', { name }).first().click({ timeout: 8000 });

/** Pantalla: app, ruta y, si hace falta, cómo abrir el formulario. */
const SCREENS = [
  ['frontend', 'Landing', '/'],
  [
    'frontend',
    'Confirmar turno',
    async () => {
      const free = await firstFreeSlot();
      if (!free) throw new Error('el club de QA no tiene horarios libres esta semana');
      return `/${s.club.slug}/reservar?fecha=${free.date}`;
    },
    async (page) => {
      await page
        .getByRole('button', { name: /^\d{2}:\d{2}/ })
        .first()
        .click({ timeout: 8000 });
      await page
        .getByRole('link', { name: /continuar/i })
        .or(page.getByRole('button', { name: /continuar/i }))
        .first()
        .click();
      await page.waitForURL(/confirmar/, { timeout: 10000 });
    },
  ],
  ['dashboard', 'Login', '/login', null, { auth: false }],
  ['dashboard', 'Nuevo turno', `/${s.club.id}/hoy`, (page) => click(page, /^nuevo$/i)],
  [
    'dashboard',
    'Bloqueo',
    `/${s.club.id}/hoy`,
    async (page) => {
      await click(page, /^nuevo$/i);
      await click(page, /bloque/i);
    },
  ],
  ['dashboard', 'Turno fijo', `/${s.club.id}/turnos-fijos`, (page) => click(page, /cargar turno fijo|^nuevo$/i)],
  ['dashboard', 'Club: reservas web', `/${s.club.id}/club`],
  ['dashboard', 'Cancha', `/${s.club.id}/club`, (page) => click(page, /agregar cancha/i)],
  ['admin', 'Login', '/login', null, { auth: false }],
  ['admin', 'Alta de club', '/clubes/nuevo'],
  ['admin', 'Datos del club', `/clubes/${s.club.id}`, (page) => click(page, /editar datos/i)],
  ['admin', 'Cancha', `/clubes/${s.club.id}`, (page) => click(page, /agregar cancha/i)],
  ['admin', 'Buscador de clubes', '/clubes'],
  ['admin', 'Calculadora', '/calculadora'],
];

async function checkFields(page) {
  const results = [];
  const fields = page.locator('input:visible, textarea:visible');
  const n = await fields.count();
  for (let i = 0; i < n; i++) {
    const f = fields.nth(i);
    const info = await f.evaluate((el) => ({
      rule: el.dataset.rule ?? null,
      type: el.getAttribute('type') ?? 'text',
      max: el.maxLength,
      readOnly: el.readOnly || el.disabled,
      label:
        el.getAttribute('aria-label') ||
        el.labels?.[0]?.innerText.split('\n')[0] ||
        el.getAttribute('placeholder') ||
        el.name ||
        '(sin nombre)',
      value: el.value,
    }));
    if (NATIVE.includes(info.type) || info.readOnly) continue;
    const label = info.label.trim().slice(0, 50);
    if (!info.rule) {
      results.push(
        info.max > 0
          ? { label, ok: true, note: `texto, hasta ${info.max}` }
          : { label, problem: 'sin regla ni máximo de letras' },
      );
      continue;
    }
    const { ok, junk } = RULES[info.rule] ?? {};
    if (!ok) {
      results.push({ label, problem: `regla desconocida "${info.rule}"` });
      continue;
    }
    // Tipeado y pegado: ninguno de los dos tiene que dejar pasar un carácter fuera de la regla.
    await f.fill('');
    await f.pressSequentially(junk);
    const typed = await f.inputValue();
    await f.fill('');
    await f.focus();
    await f.evaluate((el, text) => {
      const data = new DataTransfer();
      data.setData('text', text);
      el.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, junk);
    const pasted = await f.inputValue();
    await f.fill(info.value);
    for (const [how, value] of [
      ['al tipear', typed],
      ['al pegar', pasted],
    ])
      if (!ok.test(value))
        results.push({
          label,
          rule: info.rule,
          problem: `${how} quedó "${value}"`,
        });
    results.push({ label, rule: info.rule, ok: true, typed, pasted });
  }
  return results;
}

const only = process.argv.slice(2).filter((a) => APPS[a]);
const report = ['# Campos de formulario', '', `Corrido el ${new Date().toLocaleString('es-AR')}.`, ''];
let failed = 0;
for (const [app, name, route, open, opts] of SCREENS) {
  if (only.length && !only.includes(app)) continue;
  const ctx = await openApp(app, 'phone', opts);
  try {
    const path = typeof route === 'function' ? await route() : route;
    await ctx.page.goto(ctx.base + path);
    await ctx.page.waitForLoadState('networkidle').catch(() => {});
    if (open) await open(ctx.page);
    await ctx.page.waitForTimeout(300);
    const rows = await checkFields(ctx.page);
    const bad = rows.filter((r) => !r.ok);
    failed += bad.length;
    report.push(`## ${app} · ${name}`, '');
    if (!rows.length)
      report.push('- Solo tiene campos que el navegador ya limita (email, contraseña, fechas, casillas).');
    for (const r of rows.filter((x) => x.ok))
      report.push(
        r.note ? `- ✓ ${r.label}: ${r.note}` : `- ✓ ${r.label} (${r.rule}): tipeado "${r.typed}", pegado "${r.pasted}"`,
      );
    for (const r of bad) report.push(`- ✗ ${r.label}${r.rule ? ` (${r.rule})` : ''}: ${r.problem}`);
    report.push('');
    console.log(`${bad.length ? '✗' : '✓'} ${app} · ${name}: ${rows.length - bad.length} bien, ${bad.length} mal`);
  } catch (e) {
    failed++;
    report.push(`## ${app} · ${name}`, '', `- ✗ No se pudo abrir: ${e.message.split('\n')[0]}`, '');
    console.log(`✗ ${app} · ${name}: no se pudo abrir (${e.message.split('\n')[0]})`);
  } finally {
    await ctx.context.close();
  }
}
await closeBrowser();
writeFileSync(join(QA, 'campos.md'), report.join('\n'));
console.log(`\nReporte: .qa/campos.md${failed ? ` · ${failed} problema(s)` : ' · todo bien'}`);
process.exit(failed ? 1 : 0);
