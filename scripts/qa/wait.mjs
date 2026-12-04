#!/usr/bin/env node
/**
 * Espera hasta 3 minutos a que respondan la API y las apps pedidas: node scripts/qa/wait.mjs admin dashboard
 * Lo usa el subagente ui-tester después de levantar los servidores en segundo plano.
 */
import { API, APPS } from './lib.mjs';

const urls = [
  API + '/health',
  ...process.argv
    .slice(2)
    .filter((a) => APPS[a])
    .map((a) => APPS[a].url),
];
const end = Date.now() + 180_000;
const pending = new Set(urls);
while (pending.size && Date.now() < end) {
  for (const url of [...pending])
    if (
      await fetch(url)
        .then(() => true)
        .catch(() => false)
    )
      pending.delete(url);
  if (pending.size) await new Promise((r) => setTimeout(r, 2000));
}
if (pending.size) {
  console.error(`No responden después de 3 minutos: ${[...pending].join(', ')}`);
  process.exit(1);
}
console.log('Todo responde:', urls.join(', '));
