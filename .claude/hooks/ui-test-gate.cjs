#!/usr/bin/env node
// Hook PreToolUse (Bash): frena un `git commit` en frontend, dashboard o admin si hay cambios visibles (componentes,
// estilos, imágenes) que el subagente ui-tester no probó después de su última modificación. La prueba queda
// registrada en .qa/last-run.json (scripts/qa/done.mjs).
// Salida de emergencia, solo para cambios que de verdad no se ven: QA_SKIP="<reason in English>" git commit …
const { execFileSync } = require('node:child_process');
const { existsSync, readFileSync, statSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');

const ROOT = resolve(__dirname, '..', '..');
const APPS = { frontend: 'pelota-ya-frontend', dashboard: 'pelota-ya-dashboard', admin: 'pelota-ya-admin' };
const VISIBLE = /\.(tsx|jsx|css|scss|svg|png|jpe?g|webp|gif|ico|woff2?)$|^public\//;

let input = '';
process.stdin.on('data', (d) => (input += d));
process.stdin.on('end', () => {
  try {
    run(JSON.parse(input));
  } catch {
    process.exit(0); // Un error del hook nunca bloquea.
  }
});

function run({ tool_input: { command = '' } = {}, cwd = process.cwd() }) {
  if (!/\bgit\b(?:\s+-C\s+\S+|\s+-c\s+\S+)*\s+commit\b/.test(command)) return;
  const skip = command.match(/QA_SKIP=(["'])(.{10,}?)\1/);
  if (skip) return;

  // Repos del commit: las carpetas de los `cd` / `git -C` del comando; sin ninguno, la carpeta actual. Un `cd` a la API o
  // a la raíz manda aunque la carpeta actual sea un front (y un nombre de repo en el texto del PR no cuenta).
  const dirs = [...command.matchAll(/(?:\bcd|\bgit\s+-C)\s+("[^"]+"|'[^']+'|\S+)/g)].map((m) =>
    m[1].replace(/^["']|["']$/g, '').toLowerCase(),
  );
  const inDirs = (list) => Object.entries(APPS).filter(([, dir]) => list.some((d) => d.includes(dir)));
  const targets = dirs.length ? inDirs(dirs) : inDirs([resolve(cwd).toLowerCase()]);
  if (!targets.length) return;

  const runs = existsSync(join(ROOT, '.qa', 'last-run.json'))
    ? JSON.parse(readFileSync(join(ROOT, '.qa', 'last-run.json'), 'utf8'))
    : {};
  const pending = [];
  for (const [app, dir] of targets) {
    const repo = join(ROOT, dir);
    const changed = execFileSync('git', ['-C', repo, 'status', '--porcelain'], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean)
      .map((l) => l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop())
      .filter((f) => VISIBLE.test(f) && !/\.(test|spec)\.tsx?$/.test(f));
    if (!changed.length) continue;
    const lastChange = Math.max(...changed.map((f) => changedAt(join(repo, f))));
    const tested = runs[app] ? Date.parse(runs[app].at) : 0;
    if (tested < lastChange) pending.push(`${app} (${changed.slice(0, 4).join(', ')}${changed.length > 4 ? '…' : ''})`);
  }
  if (!pending.length) return;

  process.stderr.write(
    `Commit frenado: hay cambios visibles sin probar en ${pending.join('; ')}.\n` +
      'Antes de commitear, llamá al subagente ui-tester (Agent con subagent_type "ui-tester") diciéndole qué apps y ' +
      'qué pantallas o flujos cambiaron. Arreglá lo que encuentre y, si volvés a tocar algo visible, probalo de nuevo.\n' +
      'Solo si el cambio de verdad no se ve (por ejemplo, un id de test), agregá QA_SKIP="<reason in English>" ' +
      'antes de git commit y contale al usuario por qué.\n',
  );
  process.exit(2);
}

// Un archivo borrado no tiene fecha: se toma la de la carpeta que lo contenía, que cambia al borrarlo.
function changedAt(path) {
  while (!existsSync(path) && dirname(path) !== path) path = dirname(path);
  return statSync(path).mtimeMs;
}
