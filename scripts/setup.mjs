#!/usr/bin/env node
/**
 * Prepara el workspace en una máquina nueva (después de clonar PY-workspace):
 *
 *   npm run setup
 *
 * 1. Clona los 4 repos de código de la organización Pelota-Ya que falten, en la rama develop.
 * 2. En los que ya existen, solo muestra la rama actual y si hay cambios sin commitear (no toca nada).
 * 3. Activa el hook de commits en inglés del workspace.
 * Después: `npm run dev` levanta todo.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORG, REPOS } from './repos.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const c = (code, s) => `\x1b[${code}m${s}\x1b[0m`;
const git = (args, cwd = ROOT, inherit = false) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', stdio: inherit ? 'inherit' : 'pipe' });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
};

console.log(c(1, '\n⚽ Pelota Ya: setup del workspace\n'));
if (Number(process.versions.node.split('.')[0]) < 24)
  console.log(c(33, `! Necesitás Node 24 (tenés ${process.version}). Corré: nvm use 24\n`));

let failed = false;
for (const [dir, repo] of Object.entries(REPOS)) {
  const path = join(ROOT, dir);
  if (existsSync(join(path, '.git'))) {
    const branch = git(['branch', '--show-current'], path).out;
    const dirty = git(['status', '--porcelain'], path).out;
    console.log(`  ${c(32, '✓')} ${dir} ya existe (rama ${branch}${dirty ? ', con cambios sin commitear' : ''})`);
    continue;
  }
  if (existsSync(path)) {
    console.log(`  ${c(31, '✖')} ${dir} existe pero no es un repo git. Movelo o borralo y volvé a correr setup.`);
    failed = true;
    continue;
  }
  console.log(`  ${c(34, '↓')} clonando ${ORG}/${repo} → ${dir} (develop)`);
  // https funciona con `gh auth login` o con el credential manager de git; si usás SSH, cloná a mano con git@github.com:
  if (!git(['clone', '--branch', 'develop', `https://github.com/${ORG}/${repo}.git`, dir], ROOT, true).ok) {
    console.log(
      `  ${c(31, '✖')} no pude clonar ${repo}. ¿Aceptaste la invitación a la organización ${ORG}? ¿Corriste gh auth login?`,
    );
    failed = true;
  }
}

git(['config', 'core.hooksPath', '.githooks']);
console.log(`  ${c(32, '✓')} hook de commits en inglés activo en el workspace`);

// Herramientas de la raíz (Playwright para el subagente ui-tester). Usa Chrome si está instalado; si no, baja Chromium.
if (!existsSync(join(ROOT, 'node_modules', 'playwright')))
  spawnSync('npm', ['install'], { cwd: ROOT, stdio: 'inherit', shell: true });
const chrome = spawnSync(
  'node',
  ['-e', "require('playwright').chromium.launch({channel:'chrome'}).then(b=>b.close())"],
  { cwd: ROOT },
);
if (chrome.status !== 0)
  spawnSync('npx', ['playwright', 'install', 'chromium'], { cwd: ROOT, stdio: 'inherit', shell: true });
console.log(`  ${c(32, '✓')} navegador para las pruebas visuales listo`);

if (failed) process.exit(1);
console.log(`\nListo. Ahora: ${c(1, 'npm run dev')}  (instala dependencias, levanta Docker, Postgres y las 4 apps)\n`);
