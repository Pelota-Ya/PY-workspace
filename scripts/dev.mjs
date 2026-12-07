#!/usr/bin/env node
/**
 * Levanta todo Cancha Ya en local con un solo comando (desde la raíz del workspace):
 *
 *   npm run dev                       → Docker + Postgres + migraciones + api, frontend, dashboard y admin
 *   npm run dev -- api dashboard      → solo esas apps (Postgres se levanta si está la api)
 *   npm run dev -- --skip-install     → no corre npm install aunque falte node_modules
 *   npm run dev -- --no-pull          → no trae lo último de GitHub antes de arrancar
 *
 * Qué hace, en orden:
 *   0. Trae lo último de GitHub en todos los repos (scripts/pull.mjs: solo avances rápidos, no pisa nada local).
 *   1. Chequea Node 24.
 *   2. Si Docker no responde, abre Docker Desktop y espera a que arranque.
 *   3. Levanta el Postgres del proyecto (docker compose de cancha-ya-api) y espera a que acepte conexiones.
 *   4. Crea los .env / .env.local que falten a partir de .env.example (secretos aleatorios, nunca se imprimen).
 *   5. npm install en los repos sin node_modules, corre migraciones y el seed SOLO si la base está vacía.
 *   6. Arranca las apps en paralelo con la salida prefijada. Ctrl+C las cierra todas.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { platform } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = platform() === 'win32';
const PG_CONTAINER = 'cancha-ya-api-postgres';

const APPS = {
  api: { dir: 'cancha-ya-api', cmd: 'npm run start:dev', port: 3001, color: 33, url: 'http://localhost:3001/health' },
  frontend: { dir: 'cancha-ya-frontend', cmd: 'npm run dev', port: 3000, color: 32, url: 'http://localhost:3000/los-aromos' },
  dashboard: { dir: 'cancha-ya-dashboard', cmd: 'npm run dev', port: 3002, color: 36, url: 'http://localhost:3002' },
  admin: { dir: 'cancha-ya-admin', cmd: 'npm run dev', port: 3003, color: 35, url: 'http://localhost:3003' },
};

// ───────────────────────── helpers ─────────────────────────
const c = (code, s) => `\x1b[${code}m${s}\x1b[0m`;
const step = (s) => console.log(`\n${c('1;34', '▶')} ${c(1, s)}`);
const ok = (s) => console.log(`  ${c(32, '✓')} ${s}`);
const warn = (s) => console.log(`  ${c(33, '!')} ${s}`);
const fail = (s) => {
  console.error(`\n${c(31, '✖')} ${s}\n`);
  process.exit(1);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Corre un comando y devuelve { ok, out }. No imprime nada salvo que inherit = true. */
function run(cmd, { cwd = ROOT, inherit = false } = {}) {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', stdio: inherit ? 'inherit' : 'pipe' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

async function waitFor(check, { timeoutMs, everyMs = 2000, label }) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await check()) return true;
    process.stdout.write(c(2, '.'));
    await sleep(everyMs);
  }
  process.stdout.write('\n');
  fail(`Se agotó la espera: ${label}.`);
}

/** ¿Algo atiende en ese puerto? Se prueba conectando (IPv4 e IPv6): en Windows, abrir 127.0.0.1 no falla aunque otro proceso tenga 0.0.0.0 o ::. */
function portInUse(port) {
  const tryConnect = (host) =>
    new Promise((resolve) => {
      const s = net.connect({ port, host });
      s.setTimeout(800);
      s.once('connect', () => (s.destroy(), resolve(true)));
      s.once('timeout', () => (s.destroy(), resolve(false)));
      s.once('error', () => resolve(false));
    });
  return Promise.all([tryConnect('127.0.0.1'), tryConnect('::1')]).then(([a, b]) => a || b);
}

// ───────────────────────── pasos ─────────────────────────
function checkNode() {
  step('Node');
  const major = Number(process.versions.node.split('.')[0]);
  if (major < 24) fail(`Necesitás Node 24 (tenés ${process.version}). Corré: nvm use 24`);
  ok(`Node ${process.version}`);
}

function startDockerDesktop() {
  if (IS_WIN) {
    const exe = join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Docker', 'Docker', 'Docker Desktop.exe');
    if (!existsSync(exe)) fail(`No encontré Docker Desktop en "${exe}". Instalalo o abrilo a mano.`);
    spawn(exe, [], { detached: true, stdio: 'ignore' }).unref();
  } else if (platform() === 'darwin') {
    spawn('open', ['-a', 'Docker'], { detached: true, stdio: 'ignore' }).unref();
  } else {
    // Linux: Docker Desktop o el daemon nativo
    if (!run('systemctl --user start docker-desktop').ok) run('sudo -n systemctl start docker');
  }
}

async function ensureDocker() {
  step('Docker');
  if (!run('docker --version').ok) fail('No está instalado el CLI de Docker. Instalá Docker Desktop.');
  if (run('docker info').ok) return ok('Docker está corriendo');
  warn('Docker no responde: abriendo Docker Desktop (puede tardar hasta un par de minutos)');
  startDockerDesktop();
  await waitFor(() => run('docker info').ok, { timeoutMs: 180_000, label: 'Docker Desktop no arrancó' });
  console.log();
  ok('Docker está corriendo');
}

async function ensurePostgres() {
  step('Postgres del proyecto');
  const state = run(`docker inspect -f "{{.State.Status}}" ${PG_CONTAINER}`);
  if (state.ok && state.out === 'running') ok(`Contenedor ${PG_CONTAINER} ya estaba corriendo`);
  else {
    warn(state.ok ? `Contenedor ${PG_CONTAINER} está "${state.out}": levantándolo` : 'Creando el contenedor de Postgres');
    const up = run('docker compose up -d', { cwd: join(ROOT, APPS.api.dir) });
    if (!up.ok) fail(`docker compose up falló:\n${up.out}`);
  }
  await waitFor(() => run(`docker exec ${PG_CONTAINER} pg_isready -U canchaya -d canchaya`).ok, {
    timeoutMs: 60_000,
    everyMs: 1000,
    label: 'Postgres no acepta conexiones',
  });
  ok('Postgres acepta conexiones en localhost:5434');
}

/** Secretos locales que se generan al azar: al crear el .env o si aparecen nuevos en .env.example. */
const GENERATED = {
  JWT_SECRET: () => randomBytes(48).toString('base64url'),
  TOTP_ENCRYPTION_KEY: () => randomBytes(32).toString('base64url'),
  SEED_OWNER_PASSWORD: () => randomBytes(9).toString('base64url'),
};

const envKeys = (text) => new Set([...text.matchAll(/^\s*([A-Z0-9_]+)\s*=/gm)].map((m) => m[1]));

/**
 * Variables nuevas de .env.example que todavía no están en tu .env (alguien sumó una variable obligatoria).
 * Se agregan solas si el ejemplo trae un valor (claves de prueba, URLs locales) o si es un secreto local de
 * GENERATED (se genera al azar). Los demás secretos vacíos se avisan y no se inventan. Nunca se modifica ni se
 * imprime una variable que ya tenías.
 */
function syncNewVars(dir, target, example) {
  const file = basename(target);
  const current = readFileSync(target, 'utf8');
  const have = envKeys(current);
  const missing = readFileSync(example, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*([A-Z0-9_]+)\s*=(.*)$/))
    .filter((m) => m && !have.has(m[1]));
  const added = missing
    .map((m) => (m[2].trim() !== '' ? m[0].trim() : GENERATED[m[1]] ? `${m[1]}=${GENERATED[m[1]]()}` : null))
    .filter(Boolean);
  const empty = missing.filter((m) => m[2].trim() === '' && !GENERATED[m[1]]);
  if (added.length) {
    const sep = current.endsWith('\n') || current === '' ? '' : '\n';
    writeFileSync(target, `${current}${sep}${added.join('\n')}\n`);
    warn(`${dir}: agregué a ${file} las variables nuevas de .env.example: ${added.map((l) => l.split('=')[0]).join(', ')}`);
  }
  if (empty.length) warn(`${dir}: completá en ${file} (están vacías en .env.example): ${empty.map((m) => m[1]).join(', ')}`);
  if (!missing.length) ok(`${dir}: ${file} al día`);
}

function ensureEnvFiles(selected) {
  step('Variables de entorno');
  for (const name of selected) {
    const { dir } = APPS[name];
    const target = join(ROOT, dir, name === 'api' ? '.env' : '.env.local');
    const example = join(ROOT, dir, '.env.example');
    if (existsSync(target)) {
      syncNewVars(dir, target, example);
      continue;
    }
    let content = readFileSync(example, 'utf8');
    if (name === 'api') {
      for (const [k, gen] of Object.entries(GENERATED)) content = content.replace(new RegExp(`^${k}=.*$`, 'm'), `${k}=${gen()}`);
    }
    writeFileSync(target, content);
    warn(`${dir}: creé ${name === 'api' ? '.env (secretos aleatorios; la contraseña del seed está en SEED_OWNER_PASSWORD)' : '.env.local'}`);
  }
}

function ensureDeps(selected, skipInstall) {
  step('Dependencias');
  for (const name of selected) {
    const { dir } = APPS[name];
    if (existsSync(join(ROOT, dir, 'node_modules'))) {
      ok(`${dir}: node_modules OK`);
      continue;
    }
    if (skipInstall) fail(`${dir} no tiene node_modules (sacá --skip-install).`);
    warn(`${dir}: npm install…`);
    if (!run('npm install', { cwd: join(ROOT, dir), inherit: true }).ok) fail(`npm install falló en ${dir}`);
  }
}

function prepareDatabase() {
  step('Base de datos');
  const cwd = join(ROOT, APPS.api.dir);
  const mig = run('npm run migration:run', { cwd });
  if (!mig.ok) fail(`Las migraciones fallaron:\n${mig.out}`);
  ok(/No migrations are pending/i.test(mig.out) ? 'Migraciones al día' : 'Migraciones aplicadas');
  // El seed borra y recrea el club de prueba: solo se corre con la base vacía, para no pisar lo que cargaste.
  const count = run(`docker exec ${PG_CONTAINER} psql -U canchaya -d canchaya -tAc "select count(*) from clubs"`);
  if (count.ok && Number(count.out) === 0) {
    const seed = run('npm run seed', { cwd });
    if (!seed.ok) fail(`El seed falló:\n${seed.out}`);
    ok('Base vacía: cargué el club de prueba "Club Los Aromos"');
  } else ok('La base ya tiene datos (no corro el seed)');
}

// ───────────────────────── apps ─────────────────────────
const children = [];
const CLEAR_SCREEN = /\x1b\[[0-3]?J|\x1b\[H|\x1bc/g;

function startApp(name) {
  const { dir, cmd, color } = APPS[name];
  const tag = c(color, `[${name}]`.padEnd(11));
  const child = spawn(cmd, {
    cwd: join(ROOT, dir),
    shell: true,
    detached: !IS_WIN, // en Unix, grupo propio para matar el árbol entero
    env: { ...process.env, FORCE_COLOR: '1' },
  });
  const pipe = (stream, out) => {
    let buf = '';
    stream.on('data', (d) => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (let l of lines) {
        // tsc --watch limpia la pantalla y el historial (ESC[2J ESC[3J ESC[H) en cada compilación: se descarta.
        l = l.replace(CLEAR_SCREEN, '');
        if (l.trim()) out.write(`${tag} ${l}\n`);
      }
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => {
    if (!shuttingDown) console.log(`${tag} ${c(31, `terminó (código ${code}). Las demás siguen corriendo.`)}`);
  });
  children.push(child);
}

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${c(1, 'Cerrando las apps…')} (Postgres queda corriendo en Docker)`);
  for (const ch of children) {
    if (ch.exitCode !== null) continue;
    // TaskStop/kill no alcanzan en Windows: next y nest dejan procesos hijos. Se mata el árbol.
    if (IS_WIN) spawnSync('taskkill', ['/pid', String(ch.pid), '/T', '/F'], { stdio: 'ignore' });
    else
      try {
        process.kill(-ch.pid, 'SIGTERM');
      } catch {
        /* ya terminó */
      }
  }
  setTimeout(() => process.exit(0), 500);
}

async function main() {
  const args = process.argv.slice(2);
  const skipInstall = args.includes('--skip-install');
  const asked = args.filter((a) => !a.startsWith('--'));
  const unknown = asked.filter((a) => !APPS[a]);
  if (unknown.length) fail(`No conozco: ${unknown.join(', ')}. Opciones: ${Object.keys(APPS).join(', ')}`);
  let selected = asked.length ? asked : Object.keys(APPS);

  console.log(c(1, '\n⚽ Cancha Ya — entorno local'));
  if (!args.includes('--no-pull')) {
    step('GitHub');
    run(`node "${join(ROOT, 'scripts', 'pull.mjs')}"`, { inherit: true });
  }
  checkNode();

  step('Puertos');
  const busy = [];
  for (const name of selected) {
    if (await portInUse(APPS[name].port)) busy.push(name);
    else ok(`${APPS[name].port} libre (${name})`);
  }
  for (const name of busy) warn(`El puerto ${APPS[name].port} está ocupado: ${name} parece estar corriendo ya, no lo levanto`);
  selected = selected.filter((n) => !busy.includes(n));
  if (!selected.length) return console.log(c(32, '\nTodo ya está corriendo.\n'));

  ensureEnvFiles(selected);
  ensureDeps(selected, skipInstall);
  if (selected.includes('api')) {
    await ensureDocker();
    await ensurePostgres();
    prepareDatabase();
  }

  step('Apps');
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  for (const name of selected) startApp(name);

  console.log(`\n${c(1, 'Abrí:')}`);
  for (const name of selected) console.log(`  ${c(APPS[name].color, name.padEnd(10))} ${APPS[name].url}`);
  console.log(c(2, '\n  Panel: lucia@losaromos.com / SEED_OWNER_PASSWORD de cancha-ya-api/.env · Ctrl+C cierra todo\n'));
}

main().catch((e) => fail(e?.stack ?? String(e)));
