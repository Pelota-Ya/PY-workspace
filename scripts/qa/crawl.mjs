#!/usr/bin/env node
/**
 * Recorre todas las pantallas de las apps de front en cada tamaño y corre los chequeos automáticos:
 *
 *   npm run qa                                  → frontend, dashboard y admin, en los 4 tamaños
 *   npm run qa -- admin                         → solo el admin
 *   npm run qa -- dashboard --viewports=phone   → solo un tamaño (phone-sm, phone, tablet, desktop)
 *   npm run qa -- dashboard --screens=hoy,club  → solo esas pantallas (nombres de ROUTES)
 *
 * Necesita la API y las apps corriendo (npm run dev) y los datos de QA (npm run qa:setup, lo corre solo si faltan).
 * Deja capturas en .qa/shots/ y el reporte en .qa/report.md. Los flujos (completar formularios, reservar…) no
 * están acá: los escribe el subagente ui-tester según lo que cambió.
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { API, APPS, audit, closeBrowser, openApp, QA, state, VIEWPORTS, writeReport } from './lib.mjs';

const args = process.argv.slice(2);
const apps = args.filter((a) => APPS[a]);
const vpArg = args.find((a) => a.startsWith('--viewports='));
const viewports = vpArg ? vpArg.split('=')[1].split(',') : Object.keys(VIEWPORTS);
const targets = apps.length ? apps : Object.keys(APPS);
const scrArg = args.find((a) => a.startsWith('--screens='));
const screens = scrArg ? scrArg.split('=')[1].split(',') : null;

const up = (url) =>
  fetch(url)
    .then(() => true)
    .catch(() => false);
for (const [name, url] of [['api', API + '/health'], ...targets.map((a) => [a, APPS[a].url])])
  if (!(await up(url)))
    throw new Error(`${name} no responde (${url}). Levantalo con: npm run dev -- api ${targets.join(' ')}`);
// Siempre: si faltan datos (base reseteada, club nuevo en el setup) los crea; si están, no toca nada.
spawnSync('node', [join(import.meta.dirname, 'setup.mjs')], { stdio: 'inherit' });

const s = state();
/** Pantallas por app: [nombre de la captura, ruta, necesita sesión, opciones]. notFound: el 404 es lo esperado. */
const ROUTES = {
  frontend: [
    ['inicio', '/', false],
    ['club-seed', '/los-aromos', false],
    ['club-qa', `/${s.club.slug}`, false],
    ['reservar', `/${s.club.slug}/reservar`, false],
    ['club-grande', `/${s.bigClub.slug}`, false],
    ['reservar-grande', `/${s.bigClub.slug}/reservar`, false],
    ['club-inexistente', '/no-existe-este-club', false, { notFound: true }],
  ],
  dashboard: [
    ['login', '/login', false],
    ['hoy', `/${s.club.id}/hoy`, true],
    ['hoy-grande', `/${s.bigClub.id}/hoy`, true],
    ['agenda-semana', `/${s.club.id}/hoy?vista=semana`, true],
    ['agenda-semana-grande', `/${s.bigClub.id}/hoy?vista=semana`, true],
    ['agenda-mes', `/${s.club.id}/hoy?vista=mes`, true],
    ['agenda-mes-grande', `/${s.bigClub.id}/hoy?vista=mes`, true],
    ['cronometros', `/${s.club.id}/cronometros`, true],
    ['cronometros-grande', `/${s.bigClub.id}/cronometros`, true],
    ['notificaciones', `/${s.club.id}/hoy`, true, { open: /^Notificaciones/ }],
    ['turnos-fijos', `/${s.club.id}/turnos-fijos`, true],
    ['resumen', `/${s.club.id}/resumen`, true],
    ['resumen-grande', `/${s.bigClub.id}/resumen`, true],
    ['club', `/${s.club.id}/club`, true],
  ],
  admin: [
    ['login', '/login', false],
    ['inicio', '/', true],
    ['clubes', '/clubes', true],
    ['club-nuevo', '/clubes/nuevo', true],
    ['ficha-club-qa', `/clubes/${s.club.id}`, true],
    ['jugadores', '/jugadores', true],
    ['soporte', '/soporte', true],
    ['auditoria', '/auditoria', true],
    ['sistema', '/sistema', true],
    ['configuracion', '/configuracion', true],
    ['suscripciones', '/suscripciones', true],
    ['calculadora', '/calculadora', true],
    ['ventas', '/ventas', true],
    ['comunicaciones', '/comunicaciones', true],
  ],
};

if (screens) {
  const known = targets.flatMap((a) => ROUTES[a].map(([n]) => n));
  const unknown = screens.filter((n) => !known.includes(n));
  if (unknown.length) throw new Error(`Pantallas desconocidas: ${unknown.join(', ')}. Válidas: ${known.join(', ')}`);
}

const findings = [];
for (const app of targets) {
  for (const vp of viewports) {
    for (const auth of [false, true]) {
      const routes = ROUTES[app].filter(([n, , needs]) => needs === auth && (!screens || screens.includes(n)));
      if (!routes.length) continue;
      const ctx = await openApp(app, vp, { auth });
      for (const [name, path, , opts] of routes) {
        await ctx.page.goto(ctx.base + path).catch((e) => ctx.problems.push(`no carga ${path}: ${e.message}`));
        if (opts?.notFound) {
          await ctx.page.waitForLoadState('networkidle').catch(() => {});
          const rest = ctx.problems.filter((p) => !/404/.test(p));
          ctx.problems.splice(0, ctx.problems.length, ...rest);
        }
        if (opts?.open) {
          await ctx.page
            .getByRole('button', { name: opts.open })
            .click()
            .catch((e) => ctx.problems.push(`no abre ${name}: ${e.message}`));
        }
        const found = await audit(ctx, name, findings);
        console.log(`${app} · ${vp} · ${name}: ${found.length ? `${found.length} hallazgos` : 'ok'}`);
      }
      await ctx.context.close();
    }
  }
}
await closeBrowser();

const report = writeReport(findings);
const high = findings.filter((f) => f.severity === 'alto').length;
console.log(`\n${findings.length} hallazgos (${high} altos). Reporte: ${report}`);
