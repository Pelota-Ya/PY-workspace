#!/usr/bin/env node
/**
 * Pasa a la rama develop en la raíz y en los 4 repos de código, y después trae lo último (npm run pull):
 *
 *   npm run develop
 *
 * Un repo con cambios sin commitear no se toca: se avisa y queda en su rama (nunca hace stash ni descarta nada).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPOS } from './repos.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const c = (code, s) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const git = (args, cwd) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};

for (const [name, cwd] of [['workspace', ROOT], ...Object.keys(REPOS).map((d) => [d, join(ROOT, d)])]) {
  if (!existsSync(join(cwd, '.git'))) {
    console.log(`  ${c(33, '!')} ${name}: no está clonado (npm run setup)`);
    continue;
  }
  const branch = git(['branch', '--show-current'], cwd).out;
  if (branch === 'develop') {
    console.log(`  ${c(32, '✓')} ${name}: ya estaba en develop`);
  } else if (git(['status', '--porcelain'], cwd).out) {
    console.log(`  ${c(33, '!')} ${name}: tiene cambios sin commitear en ${branch}, lo dejo ahí`);
  } else {
    const r = git(['switch', 'develop'], cwd);
    console.log(
      r.ok
        ? `  ${c(32, '✓')} ${name}: ${branch} → develop`
        : `  ${c(31, '✖')} ${name}: no pude pasar a develop (${r.out.split('\n')[0]})`,
    );
  }
}

console.log('');
spawnSync(process.execPath, [join(ROOT, 'scripts', 'pull.mjs')], { stdio: 'inherit' });
