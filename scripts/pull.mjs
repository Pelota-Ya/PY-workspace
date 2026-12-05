#!/usr/bin/env node
/**
 * Trae lo último de GitHub en la raíz y en los 4 repos de código:
 *
 *   npm run pull
 *
 * Lo corre solo: el hook SessionStart de Claude (al abrir cada sesión) y `npm run dev` al arrancar.
 *
 * Solo hace avances rápidos (fast-forward), así que nunca pisa trabajo local:
 *   - La rama actual se actualiza si no tiene commits propios sin subir. Si los tiene (se separó), avisa y no la toca.
 *   - Los cambios sin commitear se conservan. Si chocan con lo que llega, git no actualiza y se avisa.
 *   - `develop` y `main` se actualizan aunque estés en otra rama.
 *   - En una rama feat/fix avisa si develop tiene commits nuevos, pero no mergea solo.
 * Nunca falla (exit 0): si no hay internet, avisa y sigue.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPOS } from './repos.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_BRANCHES = ['develop', 'main'];

const color = process.stdout.isTTY;
const c = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);

function git(args, cwd) {
  const r = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    timeout: 30_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() };
}

const count = (range, cwd) => Number(git(['rev-list', '--count', range], cwd).out || 0);
const commits = (n) => `${n} commit${n === 1 ? '' : 's'}`;

/** Actualiza un repo y devuelve las líneas a mostrar. */
function pullRepo(name, cwd) {
  if (!existsSync(join(cwd, '.git'))) return [`${c(33, '!')} ${name}: no está clonado (corré npm run setup)`];
  if (!git(['fetch', '--prune', 'origin'], cwd).ok) return [`${c(33, '!')} ${name}: no pude conectar con GitHub, quedó como estaba`];

  const branch = git(['branch', '--show-current'], cwd).out;
  const notes = [];
  let status = 'al día';

  const upstream = git(['rev-parse', '--abbrev-ref', '@{u}'], cwd);
  if (!branch) status = 'sin rama (detached HEAD), no lo toco';
  else if (!upstream.ok) status = 'rama sin subir a GitHub';
  else {
    const behind = count('HEAD..@{u}', cwd);
    const ahead = count('@{u}..HEAD', cwd);
    if (behind && ahead) status = c(33, `se separó de GitHub (${commits(ahead)} tuyos, ${commits(behind)} nuevos): resolvelo a mano`);
    else if (behind) {
      const merge = git(['merge', '--ff-only', '--quiet', '@{u}'], cwd);
      status = merge.ok
        ? c(32, `actualizada (+${commits(behind)})`)
        : c(33, `no actualicé: tus cambios sin commitear chocan con ${commits(behind)} nuevos`);
    } else if (ahead) status = `al día (${commits(ahead)} tuyos sin subir)`;
  }

  // develop y main se actualizan aunque no estés parado en ellas (solo si es avance rápido).
  for (const base of BASE_BRANCHES) {
    if (base === branch || !git(['rev-parse', '--verify', '--quiet', `refs/heads/${base}`], cwd).ok) continue;
    const behind = count(`${base}..origin/${base}`, cwd);
    if (!behind) continue;
    notes.push(
      git(['fetch', '--quiet', 'origin', `${base}:${base}`], cwd).ok
        ? `${base} actualizada (+${commits(behind)})`
        : c(33, `${base} local tiene commits que no están en GitHub, no la toqué`),
    );
  }

  if (branch && !BASE_BRANCHES.includes(branch) && git(['rev-parse', '--verify', '--quiet', 'origin/develop'], cwd).ok) {
    const missing = count('HEAD..origin/develop', cwd);
    if (missing) notes.push(c(36, `develop tiene ${commits(missing)} que esta rama no tiene (si los necesitás: git merge origin/develop)`));
  }

  return [`${c(32, '✓')} ${name} (${branch || '?'}): ${status}`, ...notes.map((n) => `    ${n}`)];
}

console.log(c(1, 'Actualizando repos desde GitHub'));
for (const [name, cwd] of [['workspace', ROOT], ...Object.keys(REPOS).map((d) => [d, join(ROOT, d)])]) {
  for (const line of pullRepo(name, cwd)) console.log(`  ${line}`);
}
