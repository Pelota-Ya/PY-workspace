#!/usr/bin/env node
/**
 * PreToolUse hook (Bash): frena a Claude (y a sus subagentes) cuando intenta levantar un servidor que queda corriendo:
 * npm run dev, next dev/start, nest start, node dist/.../main, docker compose up sin -d, etc.
 * Regla del usuario: los servidores corren en la terminal de VS Code, donde ve los logs y los corta con Ctrl+C.
 * Claude le pide que los levante (tareas en .vscode/tasks.json) y espera. Exit code 2 = bloquear y explicarle a Claude.
 * Playwright no se frena: su webServer levanta y apaga los servidores dentro de la misma prueba.
 */
let raw = '';
process.stdin.on('data', (c) => (raw += c));
process.stdin.on('end', () => {
  let cmd = '';
  try {
    cmd = JSON.parse(raw)?.tool_input?.command ?? '';
  } catch {
    process.exit(0);
  }
  // Solo cuenta lo que se ejecuta: el comienzo de cada parte (separada por &&, ||, ;, | o salto de línea), sin las
  // variables de entorno de adelante. Así un grep, un echo o un commit que nombran "npm run dev" no se frenan.
  const SERVER = [
    /^npm\s+(run\s+)?(dev|start|start:dev|start:prod|develop)\b/,
    /^node\s+\S*scripts[\\/]dev\.mjs\b/,
    /^(npx\s+)?next\s+(dev|start)\b/,
    /^(npx\s+)?nest\s+start\b/,
    /^node\s+\S*dist[\\/]\S*main(\.js)?\b/,
    /^(npx\s+)?(vite|serve|http-server)(\s|$)/,
    /^python3?\s+-m\s+http\.server\b/,
    /^docker[\s-]compose\b(?!.*\s(-d|--detach)\b).*\bup\b/,
  ];
  const parts = cmd
    .split(/&&|\|\||[;|\n(]/)
    .map((p) => p.trim().replace(/^(\w+=("[^"]*"|'[^']*'|\S*)\s+)+/, ''));
  if (!parts.some((p) => SERVER.some((re) => re.test(p)))) process.exit(0);

  process.stderr.write(
    [
      'Servidor frenado: no lo levantes vos. El usuario los corre en la terminal de VS Code, donde ve los logs y los corta con Ctrl+C.',
      'Pedile que lo levante y esperá a que te avise. Decile qué tarea correr (Ctrl+Shift+P → "Tasks: Run Task"):',
      '  "Pelota Ya: todo" (npm run dev) · "Pelota Ya: API" · "Pelota Ya: web del jugador" · "Pelota Ya: panel" · "Pelota Ya: admin"',
      'o el comando para pegar en una terminal: npm run dev -- <apps>.',
      'Para saber si ya está arriba: node scripts/qa/wait.mjs <apps>.',
    ].join('\n') + '\n',
  );
  process.exit(2);
});
