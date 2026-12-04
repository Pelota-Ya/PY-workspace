#!/usr/bin/env node
/**
 * Lo corre el subagente ui-tester al terminar: node scripts/qa/done.mjs admin dashboard -- "resumen en una línea"
 * Registra en .qa/last-run.json que esas apps se probaron ahora. El hook ui-test-gate deja commitear cambios
 * visibles de una app solo si se probó después del último cambio.
 */
import { APPS, markTested } from './lib.mjs';

const args = process.argv.slice(2);
const sep = args.indexOf('--');
const apps = (sep < 0 ? args : args.slice(0, sep)).filter((a) => APPS[a]);
const summary = sep < 0 ? '' : args.slice(sep + 1).join(' ');
if (!apps.length) {
  console.error(`Uso: node scripts/qa/done.mjs <${Object.keys(APPS).join('|')}>... -- "resumen"`);
  process.exit(1);
}
markTested(apps, summary);
console.log(`Registrado: ${apps.join(', ')} probados ahora.`);
