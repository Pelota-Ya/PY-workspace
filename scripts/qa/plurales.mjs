#!/usr/bin/env node
/**
 * Busca plurales armados con un número variable sin contemplar el 1: "quedan {n} horarios" muestra "quedan 1 horarios".
 * Uso: node scripts/qa/plurales.mjs [archivos…] [--repo=pelota-ya-admin]   (sin nada revisa los 4 repos). Sale con 1 si
 * encuentra algo. Lo corre el hook .claude/hooks/plural-gate.cjs antes de cada commit. Test: node --test scripts/qa/
 * Arreglo: `n === 1 ? '1 turno' : \`${n} turnos\``. Si el número nunca vale 1 (una constante, una duración de 60/90 min),
 * marcar la línea o la de arriba con el comentario plural-ok: <por qué>.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
const REPOS = ['pelota-ya-frontend', 'pelota-ya-dashboard', 'pelota-ya-admin', 'pelota-ya-api'];
const DIRS = ['app', 'components', 'hooks', 'lib', 'src'];
// {expr} palabra-en-plural (JSX) o ${expr} palabra-en-plural (template). La expresión no es JSX ni lógica.
const PATTERN = /\$?\{([^{}<>&|?:]+)\}\s+([a-záéíóúñ]+s)\b(?!\s*=)/g;
// Palabras que terminan en s y no son plurales que dependan del número.
const NOT_PLURAL = new Set(['las', 'los', 'es', 'más', 'mas', 'tus', 'sus', 'mis', 'nos', 'les', 'des', 'pues', 'tres', 'seis', 'ms']);
// Si cerca ya se mira el 1, el plural está contemplado.
const HANDLED = /(?:[!=]==?\s*1\b|\b1\s*[!=]==?|>\s*1\b|plural\(|plural-ok)/;

export function scan(text) {
  const lines = text.split('\n');
  const found = [];
  lines.forEach((line, i) => {
    if (/className|console\.|logger\.|^\s*(\/\/|\*)/.test(line)) return;
    const near = lines.slice(Math.max(0, i - 2), i + 1).join('\n');
    if (/logger\./.test(near)) return; // logs internos: no los lee el club
    for (const [match, expr, word] of line.matchAll(PATTERN)) {
      if (NOT_PLURAL.has(word.toLowerCase()) || /^[A-Z_\d]+(\.\w+)?$/.test(expr.trim()) || HANDLED.test(near)) continue;
      found.push({ line: i + 1, text: match });
    }
  });
  return found;
}

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' || name.startsWith('.') ? [] : files(path);
    return /\.tsx?$/.test(name) && !/\.(test|spec|int-spec)\.tsx?$/.test(name) ? [path] : [];
  });
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const args = process.argv.slice(2);
  const only = args.filter((a) => a.startsWith('--repo=')).map((a) => a.slice(7));
  const paths = args.filter((a) => !a.startsWith('--'));
  const targets = paths.length
    ? paths.filter((f) => /\.tsx?$/.test(f) && !/\.(test|spec|int-spec)\.tsx?$/.test(f))
    : (only.length ? only : REPOS)
        .flatMap((r) => DIRS.map((d) => join(ROOT, r, d)).filter((d) => statSync(d, { throwIfNoEntry: false })))
        .flatMap(files);
  const report = targets.flatMap((f) =>
    scan(readFileSync(f, 'utf8')).map((h) => `${relative(ROOT, resolve(f))}:${h.line}  ${h.text}`),
  );
  if (report.length) {
    console.error(`Plurales sin contemplar el 1 (se vería "1 turnos"):\n${report.join('\n')}`);
    process.exit(1);
  }
  console.log('Plurales: sin problemas.');
}
