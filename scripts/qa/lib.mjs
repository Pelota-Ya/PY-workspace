/**
 * Herramientas de QA visual para los repos de front (frontend, dashboard, admin). Las usan crawl.mjs y los flujos
 * que escribe el subagente ui-tester en .qa/flows/. Todo lo que generan (capturas, reporte, sesiones) va a .qa/,
 * que no se commitea.
 */
import { AxeBuilder } from '@axe-core/playwright';
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const QA = join(ROOT, '.qa');
mkdirSync(join(QA, 'shots'), { recursive: true });

export const APPS = {
  frontend: { url: 'http://localhost:3000', repo: 'cancha-ya-frontend' },
  dashboard: { url: 'http://localhost:3002', repo: 'cancha-ya-dashboard' },
  admin: { url: 'http://localhost:3003', repo: 'cancha-ya-admin' },
};
export const API = 'http://localhost:3001';

/** Código de 6 números de la app de autenticación (TOTP, RFC 6238) para el usuario de QA del admin. */
export function totpCode(secretBase32, step = Math.floor(Date.now() / 30_000)) {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of secretBase32) {
    value = (value << 5) | abc.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const n = h.readUInt32BE(h[h.length - 1] & 0xf) & 0x7fffffff;
  return String(n % 1_000_000).padStart(6, '0');
}

/** Espera al próximo bloque de 30 s: el admin no acepta dos veces el mismo código. */
export const nextTotpStep = () => new Promise((r) => setTimeout(r, 30_000 - (Date.now() % 30_000) + 300));

/** El celular va primero: es donde se usan las tres apps. */
export const VIEWPORTS = {
  'phone-sm': { width: 360, height: 740, isMobile: true, hasTouch: true },
  phone: { width: 375, height: 812, isMobile: true, hasTouch: true },
  tablet: { width: 768, height: 1024, isMobile: true, hasTouch: true },
  desktop: { width: 1280, height: 800, isMobile: false, hasTouch: false },
};

export const state = () => JSON.parse(readFileSync(join(QA, 'state.json'), 'utf8'));

let browser;
async function getBrowser() {
  if (browser) return browser;
  // Chrome instalado si está; si no, el Chromium de Playwright (npx playwright install chromium).
  browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
  return browser;
}
export const closeBrowser = () => browser?.close();

/**
 * Abre una app en un tamaño de pantalla. Con `auth`, entra con el usuario de QA (la sesión se guarda en .qa/ y se
 * reusa: el login tiene límite de intentos). Junta errores de consola, de la página y respuestas 5xx o 4xx
 * inesperadas en `problems`.
 */
export async function openApp(app, viewport = 'phone', { auth = true } = {}) {
  const b = await getBrowser();
  const authFile = join(QA, `auth-${app}.json`);
  const { width, height, isMobile, hasTouch } = VIEWPORTS[viewport];
  const context = await b.newContext({
    viewport: { width, height },
    isMobile,
    hasTouch,
    deviceScaleFactor: 1,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    storageState: auth && existsSync(authFile) ? authFile : undefined,
  });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // El navegador loguea cada 401; el de "¿hay sesión?" en el login es esperable (ver el handler de response).
    const url = m.location()?.url ?? '';
    if (/status of 401/.test(m.text()) && /\/auth\/(me|login)/.test(url)) return;
    const where = /Failed to load resource/.test(m.text()) && m.location()?.url ? ` (${m.location().url})` : '';
    problems.push(`consola: ${m.text().slice(0, 200)}${where}`);
  });
  page.on('pageerror', (e) => problems.push(`error de la página: ${e.message.slice(0, 200)}`));
  page.on('response', (r) => {
    const s = r.status();
    const expected = s === 401 && /\/auth\/(me|login)/.test(r.url());
    if ((s >= 500 || (s >= 400 && s !== 409 && s !== 422)) && !expected)
      problems.push(`HTTP ${s} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`);
  });
  page.on('requestfailed', (r) => {
    if (!/net::ERR_ABORTED/.test(r.failure()?.errorText ?? ''))
      problems.push(`red: ${r.url()} ${r.failure()?.errorText}`);
  });
  if (auth && app !== 'frontend') await ensureLogin(app, page, context, authFile);
  return { page, context, problems, app, viewport, base: APPS[app].url };
}

async function ensureLogin(app, page, context, authFile) {
  const s = state();
  const home = app === 'admin' ? '/clubes' : `/${s.club.id}/hoy`;
  await page.goto(APPS[app].url + home);
  await page.waitForLoadState('networkidle').catch(() => {});
  if (!new URL(page.url()).pathname.startsWith('/login')) return;
  const user = app === 'admin' ? s.admin : s.owner;
  // Solo los campos: el dashboard tiene además un botón "Mostrar contraseña".
  await page.getByLabel(/email/i).and(page.locator('input')).fill(user.email);
  await page
    .getByLabel(/contraseña/i)
    .and(page.locator('input'))
    .fill(user.password);
  await page.getByRole('button', { name: /entrar|ingresar|iniciar|continuar/i }).click();
  if (app === 'admin') {
    // Segundo paso (2FA): el código que mostraría la app, con el secreto que guardó qa:setup.
    if (!user.totpSecret) throw new Error('Falta el 2FA del usuario de QA: corré npm run qa:setup');
    const code = page.getByLabel(/código de la app/i);
    for (let attempt = 0; attempt < 2; attempt++) {
      await code.fill(totpCode(user.totpSecret));
      await page.getByRole('button', { name: /^entrar$/i }).click();
      const done = await page
        .waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 5000 })
        .then(() => true)
        .catch(() => false);
      if (done) break;
      await nextTotpStep(); // el código de este bloque ya se usó (otro login hace un rato)
    }
  }
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
  await context.storageState({ path: authFile });
}

/**
 * Revisa la pantalla actual: captura de página completa y chequeos automáticos. Devuelve los hallazgos y los
 * agrega a `findings` (si se pasa). `name` identifica la captura: .qa/shots/<app>/<viewport>/<name>.png
 */
export async function audit(ctx, name, findings = []) {
  const { page, app, viewport, problems } = ctx;
  await page.waitForLoadState('networkidle').catch(() => {});
  const dir = join(QA, 'shots', app, viewport);
  mkdirSync(dir, { recursive: true });
  const shot = join(dir, `${name}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  const mobile = VIEWPORTS[viewport].isMobile;
  // El tamaño táctil se exige en el celular: en tablet el admin ya muestra el menú de la compu.
  const phone = VIEWPORTS[viewport].width < 768;

  const dom = await page.evaluate(
    ({ mobile, phone }) => {
      const out = [];
      const vw = document.documentElement.clientWidth;
      const label = (el) =>
        `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
      const clippedByParent = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement)
          if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflowX)) return true;
        return false;
      };
      const visible = (el) => {
        const b = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        // 1x1 = texto solo para lectores de pantalla (sr-only): oculto a propósito.
        return b.width > 1 && b.height > 1 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      if (document.documentElement.scrollWidth > vw + 1)
        out.push([
          'alto',
          `La página tiene scroll horizontal: mide ${document.documentElement.scrollWidth}px en una pantalla de ${vw}px`,
        ]);
      for (const el of document.querySelectorAll('body *')) {
        if (!visible(el) || el.closest('[data-sonner-toaster],nextjs-portal')) continue;
        const b = el.getBoundingClientRect();
        if (b.right > vw + 1 && !clippedByParent(el))
          out.push(['alto', `Se sale de la pantalla por la derecha (${Math.round(b.right)}px): ${label(el)}`]);
        // Texto cortado sin querer: el contenido es más ancho que la caja y no hay "…".
        if (
          el.children.length === 0 &&
          el.scrollWidth > el.clientWidth + 1 &&
          getComputedStyle(el).overflowX === 'hidden' &&
          getComputedStyle(el).textOverflow !== 'ellipsis'
        )
          out.push(['medio', `Texto cortado: ${label(el)}`]);
      }
      for (const el of document.querySelectorAll(
        'a[href],button,input,select,textarea,[role=button],[role=tab],[role=checkbox]',
      )) {
        if (!visible(el) || el.closest('nextjs-portal')) continue;
        const b = el.getBoundingClientRect();
        const t = el.getAttribute('type');
        if (
          phone &&
          t !== 'checkbox' &&
          t !== 'radio' &&
          t !== 'hidden' &&
          b.height < 44 &&
          !(el.tagName === 'A' && el.closest('p'))
        )
          out.push([
            'medio',
            `Área táctil chica (${Math.round(b.width)}x${Math.round(b.height)}, mínimo 44 de alto): ${label(el)}`,
          ]);
        if (
          mobile &&
          /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) &&
          parseFloat(getComputedStyle(el).fontSize) < 16 &&
          t !== 'checkbox' &&
          t !== 'radio'
        )
          out.push([
            'medio',
            `Letra de ${getComputedStyle(el).fontSize} en un campo: el iPhone hace zoom al tocarlo (mínimo 16px): ${label(el)}`,
          ]);
      }
      for (const img of document.querySelectorAll('img'))
        if (visible(img) && !img.hasAttribute('alt')) out.push(['medio', `Imagen sin alt: ${img.src.slice(-60)}`]);
      for (const img of document.querySelectorAll('img'))
        if (visible(img) && img.complete && img.naturalWidth === 0)
          out.push(['alto', `Imagen rota: ${img.src.slice(-60)}`]);
      return out;
    },
    { mobile, phone },
  );

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .exclude('nextjs-portal')
    .analyze()
    .catch(() => ({ violations: [] }));
  const a11y = axe.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => [
      v.impact === 'critical' ? 'alto' : 'medio',
      `Accesibilidad (${v.id}): ${v.help}. En: ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')}`,
    ]);

  // Un favicon que falta se ve en la pestaña, pero no rompe nada.
  const pageProblems = problems.splice(0).map((p) => [/favicon/.test(p) ? 'bajo' : 'alto', p]);
  const list = [...pageProblems, ...dom, ...a11y].map(([severity, text]) => ({
    app,
    viewport,
    screen: name,
    severity,
    text,
    shot,
  }));
  // Una vez por pantalla y tamaño: el mismo botón chico repetido en la lista no suma información.
  const unique = list.filter((f, i) => list.findIndex((g) => g.text === f.text) === i);
  findings.push(...unique);
  return unique;
}

/** Deja constancia de que la app se probó: lo lee el hook que frena los commits de cambios visibles sin probar. */
export function markTested(apps, summary) {
  const file = join(QA, 'last-run.json');
  const prev = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  for (const app of apps) prev[app] = { at: new Date().toISOString(), summary };
  writeFileSync(file, JSON.stringify(prev, null, 2));
}

/** Reporte en Markdown, agrupado por severidad. */
export function writeReport(findings, file = join(QA, 'report.md')) {
  const order = { alto: 0, medio: 1, bajo: 2 };
  const sorted = [...findings].sort((a, b) => order[a.severity] - order[b.severity]);
  const lines = [
    `# Reporte de QA visual (${new Date().toLocaleString('es-AR')})`,
    '',
    `${findings.length} hallazgos automáticos.`,
    '',
  ];
  for (const f of sorted) lines.push(`- **${f.severity}** · ${f.app} · ${f.viewport} · ${f.screen}: ${f.text}`);
  writeFileSync(file, lines.join('\n'));
  return file;
}
