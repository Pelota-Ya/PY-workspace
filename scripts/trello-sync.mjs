#!/usr/bin/env node
/**
 * Crea en Trello una tarjeta por cada ítem pendiente ([ ]) de pendientes/<repo>.md, con la etiqueta de su repo.
 * Idempotente: si ya existe una tarjeta abierta con el mismo título, no la duplica.
 *
 * Todo lo que se manda a Trello (--title, --note, descripciones) va SIEMPRE en español, aunque el PR esté en inglés.
 *
 * Credenciales en `.trello.env` (raíz del workspace, NO se sube a git ni lo lee Claude):
 *   TRELLO_KEY=...    TRELLO_TOKEN=...
 *
 * Uso:
 *   node scripts/trello-sync.mjs info                          → listas y etiquetas del tablero
 *   node scripts/trello-sync.mjs cards [--desc] [--members]    → tarjetas de cada lista (--members: nombre del responsable)
 *   node scripts/trello-sync.mjs mvp [--apply]                  → ordena la columna MVP1 según MVP1.md
 *   node scripts/trello-sync.mjs sync --list "Pendientes"      → muestra qué crearía (no toca nada)
 *   node scripts/trello-sync.mjs sync --list "Pendientes" --apply  → crea las tarjetas
 *   node scripts/trello-sync.mjs sync --list "Tareas" --only "Título" [--apply]  → solo esa tarjeta
 *   node scripts/trello-sync.mjs sync … --member "Santiago"     → asigna las tarjetas nuevas a ese miembro
 *   node scripts/trello-sync.mjs checklist --title "…" --repo dashboard --name "Pantallas" --items "a|b|c" [--apply]
 *                                                              → agrega una checklist a una tarjeta que ya existe
 *   node scripts/trello-sync.mjs comment --title "…" --repo frontend --note "…"  → comenta sin moverla de lista
 *   node scripts/trello-sync.mjs archive --title "…" --list "…" --note "por qué" [--apply]  → archiva una repetida (se puede recuperar)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BOARD = 'xpC7zW81'; // https://trello.com/b/xpC7zW81/codigo

/** Sección de pendientes/<repo>.md (su `## `) → palabras que buscamos en el nombre de la etiqueta de Trello. */
const SECTION_LABEL_HINTS = {
  'Workspace / infraestructura': ['infra', 'workspace', 'general', 'devops'],
  'pelota-ya-api': ['api', 'back'],
  'pelota-ya-frontend': ['front', 'jugador', 'web'],
  'pelota-ya-dashboard': ['dashboard', 'panel', 'club'],
  'pelota-ya-admin': ['admin', 'backoffice'],
  'pelota-ya-diseno': ['diseño', 'diseno', 'design', 'ux', 'ui'],
};

function loadCreds() {
  let raw;
  try {
    raw = readFileSync(join(ROOT, '.trello.env'), 'utf8');
  } catch {
    fail('Falta .trello.env en la raíz con TRELLO_KEY y TRELLO_TOKEN (ver GUIA-IA.md → Trello).');
  }
  const env = Object.fromEntries(
    raw
      .split(/\r?\n/)
      .filter((l) => /^\s*[A-Z_]+\s*=/.test(l))
      .map((l) => l.split('=').map((p) => p.trim()))
      .map(([k, ...v]) => [k, v.join('=')]),
  );
  if (!env.TRELLO_KEY || !env.TRELLO_TOKEN) fail('.trello.env tiene que tener TRELLO_KEY y TRELLO_TOKEN.');
  return env;
}

function fail(msg) {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

async function trello(creds, method, path, params = {}) {
  const url = new URL(`https://api.trello.com/1${path}`);
  for (const [k, v] of Object.entries({ ...params, key: creds.TRELLO_KEY, token: creds.TRELLO_TOKEN }))
    url.searchParams.set(k, v);
  const res = await fetch(url, { method, headers: { Accept: 'application/json' } });
  if (!res.ok) fail(`Trello respondió ${res.status} en ${method} ${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** Parsea pendientes/<repo>.md (sin hechos.md): { section, title, desc, priority }[] solo de ítems sin tachar. */
function parsePending() {
  const dir = join(ROOT, 'pendientes');
  const md = readdirSync(dir)
    .filter((f) => f.endsWith('.md') && f !== 'hechos.md')
    .sort()
    .flatMap((f) => readFileSync(join(dir, f), 'utf8').split(/\r?\n/));
  const items = [];
  let section = null;
  let current = null;
  for (const line of md) {
    const h2 = line.match(/^## (.+)$/);
    if (h2) {
      // "## pelota-ya-frontend (jugador)" → "pelota-ya-frontend"
      section = Object.keys(SECTION_LABEL_HINTS).find((k) => h2[1].trim().startsWith(k)) ?? null;
      current = null;
      continue;
    }
    const item = line.match(/^- \[( |x)\] (.*)$/);
    if (item) {
      current = null;
      if (item[1] === 'x' || !section) continue;
      const body = item[2];
      // El cierre ** tiene que ir seguido de espacio o puntuación: "**Rutas `/admin/**`**" no se corta en el medio.
      const BOLD = /\*\*(.+?)\*\*(?=[\s.,:]|$)/;
      const title = (body.match(BOLD)?.[1] ?? body).replace(/[.:]\s*$/, '');
      const priority = body.includes('🔴') ? '🔴' : body.includes('🟡') ? '🟡' : body.includes('🟢') ? '🟢' : '';
      const decision = body.includes('🧭');
      // Si el título es el comienzo de la oración ("**CI** en cada repo"), se deja para que la frase no quede cortada.
      const rest = body
        .replace(BOLD, (_, bold) => (/[.:]$/.test(bold) ? '' : bold))
        .replace(/[🔴🟡🟢🧭]/gu, '')
        .trim();
      current = { section, title: `${priority} ${title}`.trim(), decision, lines: rest ? [rest] : [] };
      items.push(current);
      continue;
    }
    if (current && /^\s{2,}\S/.test(line)) current.lines.push(line.trim());
    else if (line.trim() === '') current = null;
  }
  return items.map((i) => ({
    ...i,
    // La tarjeta se tiene que entender sola: nada de mandar a leer pendientes/.
    desc: [...i.lines, ...(i.decision ? ['', '**A decidir entre los dos** antes de programarlo.'] : [])]
      .join('\n')
      .trim(),
  }));
}

/** Etiquetas sin nombre en Trello: se eligen por color (decidido con el equipo el 2026-11-30). */
const SECTION_LABEL_COLOR_FALLBACK = {
  'pelota-ya-diseno': 'green',
};

function matchLabel(labels, section) {
  const hints = SECTION_LABEL_HINTS[section];
  const byName = labels.find((l) => hints.some((h) => (l.name || '').toLowerCase().includes(h)));
  if (byName) return byName;
  const color = SECTION_LABEL_COLOR_FALLBACK[section];
  return (color && labels.find((l) => !l.name && l.color === color)) || null;
}

async function info(creds) {
  const [lists, labels] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/lists`, { filter: 'open' }),
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
  ]);
  console.log('Listas:');
  for (const l of lists) console.log(`  - ${l.name}`);
  console.log('Etiquetas:');
  for (const l of labels) console.log(`  - ${l.name || '(sin nombre)'} [${l.color ?? 'sin color'}]`);
  console.log('\nCómo se asignaría cada sección:');
  for (const s of Object.keys(SECTION_LABEL_HINTS)) {
    const m = matchLabel(labels, s);
    console.log(`  ${s} → ${m ? `${m.name} [${m.color}]` : '⚠ sin etiqueta (editá SECTION_LABEL_HINTS)'}`);
  }
}

/** Tarjetas abiertas por lista, en orden (solo lectura). */
async function cards(creds, withDesc, withMembers) {
  const [lists, all, members] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/lists`, { filter: 'open' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, {
      filter: 'open',
      fields: 'name,desc,idList,pos,labels,badges,idMembers',
    }),
    withMembers ? trello(creds, 'GET', `/boards/${BOARD}/members`) : [],
  ]);
  const memberName = (id) => members.find((m) => m.id === id)?.fullName ?? id;
  for (const l of lists) {
    const own = all.filter((c) => c.idList === l.id).sort((a, b) => a.pos - b.pos);
    console.log(`
## ${l.name} (${own.length})`);
    for (const c of own) {
      const extra = [
        c.idMembers.length && (withMembers ? c.idMembers.map(memberName).join(' + ') : 'con responsable'),
        c.badges.comments && `${c.badges.comments} comentarios`,
        c.badges.checkItems && 'checklist',
      ].filter(Boolean);
      console.log(
        `- [${c.labels.map((x) => x.name || x.color).join(',') || 'sin etiqueta'}] ${c.name}${extra.length ? ` (${extra.join(', ')})` : ''}`,
      );
      if (withDesc && c.desc) console.log(c.desc.replace(/^/gm, '    '));
    }
  }
}

/** La prioridad (🔴🟡🟢) puede cambiar: no forma parte de la identidad de una tarjeta. */
const bare = (title) => title.replace(/^[🔴🟡🟢]\s*/u, '').trim();

const MVP_LIST = 'MVP1';
const MVP_SECTIONS = {
  infra: 'Workspace / infraestructura',
  api: 'pelota-ya-api',
  frontend: 'pelota-ya-frontend',
  dashboard: 'pelota-ya-dashboard',
  admin: 'pelota-ya-admin',
  diseño: 'pelota-ya-diseno',
};

/** Cambia el título de una tarjeta (cuando cambia el alcance de una tarea que creó este script). */
async function rename(creds, from, to) {
  const found = (await trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name' })).filter(
    (c) => c.name === from,
  );
  if (found.length !== 1 || !to) fail(`Uso: rename "título actual" "título nuevo". Encontré ${found.length} tarjetas.`);
  const item = parsePending().find((p) => p.title === to);
  if (!item) fail('El título nuevo tiene que estar en pendientes/<repo>.md.');
  await trello(creds, 'PUT', `/cards/${found[0].id}`, { name: to, desc: item.desc });
  console.log(`✔ ${from} → ${to}`);
}

/** Registra un trabajo hecho: mueve su tarjeta a la lista (o la crea si no tenía) y deja un comentario con la nota. */
async function log(creds, { title, list: listName, repo, note }) {
  const section = MVP_SECTIONS[repo];
  if (!title || !note || !section)
    fail('Uso: log --title "…" --list "Develop" --repo api --note "qué se hizo y el PR"');
  const [lists, labels, all] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/lists`, { filter: 'open' }),
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name,idList,idLabels' }),
  ]);
  const list = lists.find((l) => l.name === listName);
  const label = matchLabel(labels, section);
  if (!list || !label) fail(`No encontré la lista "${listName}" o la etiqueta de ${repo}.`);
  // Con o sin el emoji de prioridad: si no, no la encuentra y crea otra igual.
  const found = all.filter((c) => bare(c.name) === bare(title) && c.idLabels.includes(label.id));
  if (found.length > 1) fail(`Hay ${found.length} tarjetas "${title}".`);
  if (found[0]?.idList === list.id) return console.log(`= ya estaba en ${listName}: ${title}`);
  const card = found[0]
    ? await trello(creds, 'PUT', `/cards/${found[0].id}`, { idList: list.id, pos: 'bottom' })
    : await trello(creds, 'POST', '/cards', { idList: list.id, name: title, idLabels: label.id, pos: 'bottom' });
  await trello(creds, 'POST', `/cards/${card.id}/actions/comments`, { text: note });
  console.log(`✔ ${found[0] ? 'movida' : 'creada'} en ${listName}: ${title}`);
}

/** Comenta una tarjeta que ya existe sin moverla. El título va sin el emoji de prioridad, como en `log`. */
async function comment(creds, { title, repo, note }) {
  const section = MVP_SECTIONS[repo];
  if (!title || !note || !section) fail('Uso: comment --title "…" --repo frontend --note "…"');
  const [labels, all] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name,idLabels' }),
  ]);
  const label = matchLabel(labels, section);
  const found = all.filter((c) => bare(c.name) === bare(title) && c.idLabels.includes(label?.id));
  if (found.length !== 1) fail(`Encontré ${found.length} tarjetas "${title}" de ${repo}: tiene que ser una.`);
  await trello(creds, 'POST', `/cards/${found[0].id}/actions/comments`, { text: note });
  console.log(`✔ comentada: ${found[0].name}`);
}

/** Archiva una tarjeta repetida, con un comentario que dice por qué. Trello la guarda: se puede volver a abrir. */
async function archive(creds, { title, list: listName, note }, apply) {
  if (!title || !listName || !note) fail('Uso: archive --title "…" --list "…" --note "por qué" [--apply]');
  const list = (await trello(creds, 'GET', `/boards/${BOARD}/lists`, { filter: 'open' })).find((l) => l.name === listName);
  if (!list) fail(`No existe la lista "${listName}".`);
  const all = await trello(creds, 'GET', `/lists/${list.id}/cards`, { fields: 'name,badges' });
  const found = all.filter((c) => bare(c.name) === bare(title));
  if (found.length !== 1) fail(`Encontré ${found.length} tarjetas "${title}" en ${listName}: tiene que ser una.`);
  const { comments, attachments, checkItems } = found[0].badges;
  console.log(`${found[0].name}: ${comments} comentarios, ${attachments} adjuntos, ${checkItems} ítems de checklist`);
  if (!apply) return console.log('Nada cambió (falta --apply).');
  await trello(creds, 'POST', `/cards/${found[0].id}/actions/comments`, { text: note });
  await trello(creds, 'PUT', `/cards/${found[0].id}`, { closed: 'true' });
  console.log(`✔ archivada: ${found[0].name}`);
}

/**
 * Escribe las descripciones de un archivo con secciones "## repo | título exacto". Solo pisa las que generó este
 * script (o las vacías): lo que escribió o editó el equipo no se toca.
 */
async function describe(creds, file, apply) {
  if (!file) fail('Uso: describe archivo.md [--apply]');
  const [labels, all] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name,desc,idLabels' }),
  ]);
  const generated = (c) => !c.desc || /Fuente: PENDIENTES\.md/.test(c.desc);
  let n = 0;
  for (const block of readFileSync(file, 'utf8').split('\r').join('').split(/^## /m).slice(1)) {
    const [head, ...body] = block.split('\n');
    const [repo, title] = head.split(' | ');
    const label = matchLabel(labels, MVP_SECTIONS[repo]);
    const found = all.filter((c) => c.name === title && c.idLabels.includes(label?.id));
    if (found.length !== 1) console.log(`⚠ ${found.length} tarjetas: ${head}`);
    else if (!generated(found[0])) console.log(`= editada por el equipo, no se toca: ${title}`);
    else {
      n++;
      if (apply) await trello(creds, 'PUT', `/cards/${found[0].id}`, { desc: body.join('\n').trim() });
    }
  }
  console.log(`${n} descripciones ${apply ? 'actualizadas' : 'para actualizar (falta --apply)'}.`);
}

/** Pone las tareas de MVP1.md, en ese orden, en la lista MVP1. Mueve las que están en "Tareas" y crea las que faltan. */
async function mvp(creds, apply) {
  const steps = [...readFileSync(join(ROOT, 'MVP1.md'), 'utf8').matchAll(/^(\d+)\. \[(.+?)\] \*\*(.+)\*\*\s*$/gm)].map(
    (m) => ({ n: Number(m[1]), repo: m[2], title: m[3] }),
  );
  const pending = parsePending();
  const [lists, labels, cards] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/lists`, { filter: 'open' }),
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name,idList,idLabels,pos' }),
  ]);
  const inbox = lists.find((l) => l.name === 'Tareas');
  if (!inbox) fail('No existe la lista "Tareas".');

  // Primero se resuelve TODO: si algo no cierra, no se toca el tablero.
  const plan = steps.map((s) => {
    const own = s.repo === 'trello'; // tarjeta escrita por el equipo: se mueve tal cual
    const section = MVP_SECTIONS[s.repo];
    if (!own && !section) fail(`MVP1.md, tarea ${s.n}: no conozco [${s.repo}].`);
    const label = own ? null : matchLabel(labels, section);
    const item = own ? null : pending.find((p) => p.section === section && bare(p.title) === s.title);
    const found = cards.filter((c) => bare(c.name) === s.title && (own || c.idLabels.includes(label?.id)));
    if (found.length > 1) fail(`Tarea ${s.n}: hay ${found.length} tarjetas "${s.title}". Archivá la que sobra.`);
    if (!found.length && !item) fail(`Tarea ${s.n}: "${s.title}" no está en Trello ni en pendientes/.`);
    return { ...s, label, item, card: found[0] };
  });

  let list = lists.find((l) => l.name === MVP_LIST);
  if (!list && apply) {
    const next = lists[lists.indexOf(inbox) + 1];
    list = await trello(creds, 'POST', '/lists', {
      name: MVP_LIST,
      idBoard: inbox.idBoard,
      pos: String(next ? (inbox.pos + next.pos) / 2 : 'bottom'),
    });
  }
  // Cada tarea nueva queda justo después de la anterior de MVP1.md, sin reordenar lo que el equipo ya acomodó.
  let last = 0;
  for (const p of plan) {
    if (p.card && p.card.idList !== inbox.id) {
      if (p.card.idList === list?.id) last = p.card.pos;
      console.log(`${p.n}. = queda donde está: ${p.title}`);
      continue;
    }
    console.log(`${p.n}. ${p.card ? 'mover' : 'crear'}: ${p.item?.title ?? p.title}`);
    if (!apply) continue;
    last += 64;
    const pos = String(last);
    if (p.card)
      await trello(creds, 'PUT', `/cards/${p.card.id}`, {
        idList: list.id,
        pos,
        ...(p.item && { name: p.item.title }),
      });
    else
      await trello(creds, 'POST', '/cards', {
        idList: list.id,
        name: p.item.title,
        desc: p.item.desc,
        idLabels: p.label.id,
        pos,
      });
  }
  console.log(apply ? '\nListo.' : '\nNada cambió (falta --apply).');
}

/** Agrega una checklist a una tarjeta existente. Si ya tiene una con ese nombre, no la duplica. Ítems separados por "|". */
async function checklist(creds, { title, repo, name, items }, apply) {
  const section = MVP_SECTIONS[repo];
  if (!title || !section || !name || !items)
    fail('Uso: checklist --title "…" --repo dashboard --name "Pantallas" --items "a|b|c" [--apply]');
  const [labels, all] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name,idLabels' }),
  ]);
  const label = matchLabel(labels, section);
  const found = all.filter((c) => bare(c.name) === bare(title) && c.idLabels.includes(label?.id));
  if (found.length !== 1) fail(`Encontré ${found.length} tarjetas "${title}" con la etiqueta de ${repo}.`);
  const existing = await trello(creds, 'GET', `/cards/${found[0].id}/checklists`, { fields: 'name' });
  if (existing.some((c) => c.name === name)) return console.log(`= ya tiene la checklist "${name}": ${title}`);
  const list = items
    .split('|')
    .map((i) => i.trim())
    .filter(Boolean);
  console.log(`${apply ? '+ agregando' : '· agregaría'} "${name}" (${list.length} ítems) a: ${found[0].name}`);
  for (const i of list) console.log(`    - ${i}`);
  if (!apply) return;
  const created = await trello(creds, 'POST', '/checklists', { idCard: found[0].id, name });
  for (const i of list) await trello(creds, 'POST', `/checklists/${created.id}/checkItems`, { name: i });
}

async function sync(creds, listName, apply, only, memberName) {
  if (!listName) fail('Indicá la lista destino: --list "Nombre de la lista"');
  const [lists, labels, cards, members] = await Promise.all([
    trello(creds, 'GET', `/boards/${BOARD}/lists`, { filter: 'open' }),
    trello(creds, 'GET', `/boards/${BOARD}/labels`, { limit: '100' }),
    trello(creds, 'GET', `/boards/${BOARD}/cards`, { filter: 'open', fields: 'name,idLabels' }),
    memberName ? trello(creds, 'GET', `/boards/${BOARD}/members`) : [],
  ]);
  const list = lists.find((l) => l.name.toLowerCase() === listName.toLowerCase());
  if (!list) fail(`No existe la lista "${listName}". Listas: ${lists.map((l) => l.name).join(', ')}`);
  // --member "Nombre": asigna las tarjetas nuevas a quien tenga ese nombre (o parte) en el tablero.
  const matches = memberName
    ? members.filter((m) => m.fullName.toLowerCase().includes(memberName.toLowerCase()))
    : [];
  if (memberName && matches.length !== 1)
    fail(`"${memberName}" coincide con ${matches.length} miembros. Miembros: ${members.map((m) => m.fullName).join(', ')}`);
  const member = matches[0];
  // Mismo título en repos distintos ("Equipo del club" en API y dashboard) son tarjetas distintas: clave = título + etiqueta.
  const existing = new Set(
    cards.flatMap((c) => (c.idLabels.length ? c.idLabels : ['']).map((l) => `${bare(c.name)}|${l}`)),
  );
  // --only "título": crea solo esa tarjeta (sin el emoji de prioridad), en vez de todo lo que falte.
  const items = parsePending().filter((it) => !only || bare(it.title) === bare(only));
  if (only && !items.length) fail(`"${only}" no está entre los ítems abiertos de pendientes/.`);
  let created = 0;
  for (const it of items) {
    const label = matchLabel(labels, it.section);
    if (!label) fail(`No encontré etiqueta para "${it.section}". Corré "info" y ajustá SECTION_LABEL_HINTS.`);
    if (existing.has(`${bare(it.title)}|${label.id}`)) {
      console.log(`= ya existe: ${it.title}`);
      continue;
    }
    console.log(`${apply ? '+ creando' : '· crearía'}: [${label.name}] ${it.title}${member ? ` → ${member.fullName}` : ''}`);
    if (apply) {
      await trello(creds, 'POST', '/cards', {
        idList: list.id,
        name: it.title,
        desc: it.desc,
        idLabels: label.id,
        ...(member ? { idMembers: member.id } : {}),
        pos: 'bottom',
      });
      created++;
    }
  }
  console.log(
    apply
      ? `\nListo: ${created} tarjetas creadas.`
      : `\nNada creado (falta --apply). ${items.length} ítems pendientes.`,
  );
}

const [cmd, ...args] = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
if (cmd === 'parse') {
  // Sin credenciales: muestra qué ítems leería de pendientes/.
  for (const it of parsePending()) console.log(`[${it.section}] ${it.title}`);
} else {
  const creds = loadCreds();
  if (cmd === 'info') await info(creds);
  else if (cmd === 'cards') await cards(creds, args.includes('--desc'), args.includes('--members'));
  else if (cmd === 'log')
    await log(creds, { title: flag('--title'), list: flag('--list'), repo: flag('--repo'), note: flag('--note') });
  else if (cmd === 'comment')
    await comment(creds, { title: flag('--title'), repo: flag('--repo'), note: flag('--note') });
  else if (cmd === 'archive')
    await archive(creds, { title: flag('--title'), list: flag('--list'), note: flag('--note') }, args.includes('--apply'));
  else if (cmd === 'describe') await describe(creds, args[0], args.includes('--apply'));
  else if (cmd === 'rename') await rename(creds, ...args);
  else if (cmd === 'mvp') await mvp(creds, args.includes('--apply'));
  else if (cmd === 'sync') await sync(creds, flag('--list'), args.includes('--apply'), flag('--only'), flag('--member'));
  else if (cmd === 'checklist')
    await checklist(
      creds,
      { title: flag('--title'), repo: flag('--repo'), name: flag('--name'), items: flag('--items') },
      args.includes('--apply'),
    );
  else
    fail(
      'Comandos: info | cards | parse | mvp [--apply] | rename | log | archive | describe | sync --list "Lista" [--apply] | checklist',
    );
}
