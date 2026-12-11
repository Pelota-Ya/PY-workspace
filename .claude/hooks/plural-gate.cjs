#!/usr/bin/env node
// Hook PreToolUse (Bash): antes de commitear en un repo de código, busca plurales que no contemplan el 1
// ("quedan {n} horarios" muestra "quedan 1 horarios"). El detector es scripts/qa/plurales.mjs.
const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');

const ROOT = resolve(__dirname, '..', '..');
const REPOS = ['pelota-ya-frontend', 'pelota-ya-dashboard', 'pelota-ya-admin', 'pelota-ya-api'];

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
  // Mismo criterio que ui-test-gate: las carpetas de los `cd` / `git -C` del comando, o la carpeta actual.
  const dirs = [...command.matchAll(/(?:\bcd|\bgit\s+-C)\s+("[^"]+"|'[^']+'|\S+)/g)].map((m) =>
    m[1].replace(/^["']|["']$/g, '').toLowerCase(),
  );
  const list = dirs.length ? dirs : [resolve(cwd).toLowerCase()];
  const repos = REPOS.filter((r) => list.some((d) => d.includes(r)));
  if (!repos.length) return;
  try {
    execFileSync('node', [resolve(ROOT, 'scripts/qa/plurales.mjs'), ...repos.map((r) => `--repo=${r}`)], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
  } catch (e) {
    if (e.status !== 1) return;
    process.stderr.write(
      `Commit frenado. ${e.stderr}\nArreglalo con n === 1 ? '1 turno' : \`\${n} turnos\`. Si el número nunca vale 1, ` +
        'agregá arriba de la línea un comentario plural-ok: <por qué>.\n',
    );
    process.exit(2);
  }
}
