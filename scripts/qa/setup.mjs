#!/usr/bin/env node
/**
 * Prepara los datos de QA en la base LOCAL (nunca en otra): npm run qa:setup
 *
 * - Un usuario superadmin para el admin (qa-bot@canchaya.com.ar), con el 2FA configurado: su secreto queda en
 *   .qa/state.json y los scripts calculan el código como lo haría la app del celular.
 * - "Club QA" con dos canchas y su dueña, para probar el dashboard y la web del jugador.
 * - "Club QA Grande…" de la misma dueña: seis canchas y aprobación a mano de números nuevos (reservas pendientes).
 * Las contraseñas se generan al azar y quedan en .qa/state.json (no se commitea). Si ya existe y sirve, no hace nada.
 */
import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { API, QA, ROOT, nextTotpStep, totpCode } from './lib.mjs';

const FILE = join(QA, 'state.json');
const password = () => {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return [...randomBytes(18)].map((b) => abc[b % abc.length]).join('');
};

async function call(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return {
    status: res.status,
    cookie: res.headers.get('set-cookie')?.split(';')[0],
    data: text ? JSON.parse(text) : null,
  };
}

const login = (path, user) => call(path, { method: 'POST', body: { email: user.email, password: user.password } });

if (
  !(await fetch(API + '/health')
    .then((r) => r.ok)
    .catch(() => false))
)
  throw new Error('La API no responde en http://localhost:3001. Levantala con: npm run dev -- api');

let s = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

/**
 * Login del admin con 2FA: contraseña → código de la app. La primera vez configura la app del usuario de QA y guarda
 * su secreto en .qa/state.json (como si fuera su celular). Devuelve la cookie de sesión, o null si no se pudo.
 */
async function adminSession(user) {
  const pass = await fetch(API + '/admin/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: user.email, password: user.password }),
  });
  if (pass.status !== 200) return null;
  const { next } = await pass.json();
  const pending = pass.headers.getSetCookie().find((c) => c.startsWith('cy_admin_2fa='))?.split(';')[0];
  const step2 = async (path, body) => {
    const r = await fetch(API + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: pending },
      body: JSON.stringify(body ?? {}),
    });
    const session = r.headers.getSetCookie().find((c) => c.startsWith('cy_admin_session='))?.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => null), session };
  };
  if (next === 'setup') {
    user.totpSecret = (await step2('/admin/auth/2fa/setup')).data.secret;
    const r = await step2('/admin/auth/2fa/confirm', { code: totpCode(user.totpSecret) });
    return r.session ?? null;
  }
  if (!user.totpSecret) return null; // configurado en otro lado: no tenemos su "celular"
  let r = await step2('/admin/auth/2fa/verify', { code: totpCode(user.totpSecret) });
  if (r.data?.code === 'BAD_CODE') {
    await nextTotpStep(); // el código de este bloque ya se usó
    r = await step2('/admin/auth/2fa/verify', { code: totpCode(user.totpSecret) });
  }
  return r.session ?? null;
}

// 1. Usuario del admin. Si la contraseña guardada no sirve (se reseteó la base), se crea uno con otro email.
let cookie = s.admin ? await adminSession(s.admin) : null;
if (!cookie) {
  const n = s.admin ? `+${Date.now().toString(36)}` : '';
  s.admin = { email: `qa-bot${n}@canchaya.com.ar`, password: password() };
  const r = spawnSync(`npm run -s admin:create -- ${s.admin.email} "QA bot" superadmin`, {
    cwd: join(ROOT, 'cancha-ya-api'),
    shell: true,
    input: s.admin.password + '\n',
    encoding: 'utf8',
  });
  if (r.status !== 0)
    throw new Error(`No pude crear el usuario de QA: ${(r.stdout + r.stderr).trim().split('\n').pop()}`);
  cookie = await adminSession(s.admin);
  if (!cookie) throw new Error('No pude entrar al admin con el usuario de QA nuevo (2FA).');
  console.log(`✓ usuario del admin: ${s.admin.email} (2FA configurado; el secreto queda en .qa/state.json)`);
}
writeFileSync(FILE, JSON.stringify(s, null, 2)); // el secreto del 2FA, aunque algo de abajo falle

/** Crea un club con sus canchas (todos los días, 9 a 24) por la misma API que usa el admin. */
async function createClub({ name, slugPrefix, owner, courts }) {
  const id = randomUUID();
  const created = await call('/admin/clubs', {
    method: 'POST',
    cookie,
    body: {
      id,
      name,
      slug: `${slugPrefix}-${Date.now().toString(36)}`,
      address: 'Av. Siempreviva 742',
      city: 'Pueblo QA',
      cancellationHours: 3,
      notes: 'Club de pruebas automáticas (scripts/qa). No es un cliente.',
      owner,
    },
  });
  if (created.status >= 300) throw new Error(`No pude crear ${name}: ${JSON.stringify(created.data)}`);
  const days = [0, 1, 2, 3, 4, 5, 6];
  for (const [courtName, sportCode, slotMinutes] of courts) {
    const r = await call(`/admin/clubs/${id}/courts`, {
      method: 'POST',
      cookie,
      body: {
        id: randomUUID(),
        name: courtName,
        sportCode,
        slotMinutes,
        schedule: [
          { days, startMinute: 9 * 60, endMinute: 18 * 60, price: 30000 },
          { days, startMinute: 18 * 60, endMinute: 24 * 60, price: 38000 },
        ],
      },
    });
    if (r.status >= 300) throw new Error(`No pude crear la cancha ${courtName}: ${JSON.stringify(r.data)}`);
  }
  return { id, slug: created.data.slug };
}
const alive = async (club) => club && (await call(`/admin/clubs/${club.id}`, { cookie })).status === 200;

// 2. Club QA: dos canchas, reservas web confirmadas solas. Lo usa el recorrido de todas las pantallas.
if (!(await alive(s.club))) {
  const owner = { email: `qa-owner+${Date.now().toString(36)}@canchaya.com.ar`, password: password() };
  s.club = await createClub({
    name: 'Club QA',
    slugPrefix: 'club-qa',
    owner: { name: 'Dueña QA', ...owner },
    courts: [
      ['Cancha 1', 'futbol5', 60],
      ['Pádel 1', 'padel', 90],
    ],
  });
  s.owner = owner;
  delete s.bigClub; // su dueña era la anterior: se crea de nuevo abajo
  console.log(`✓ club de QA: /${s.club.slug} con 2 canchas y su dueña ${owner.email}`);
}

// 3. Club QA Grande: seis canchas (filas de libres que ocupan dos líneas en la agenda) y aprobación a mano de los
// números nuevos (reservas pendientes). Misma dueña: el dashboard la ve con dos clubes.
if (!(await alive(s.bigClub))) {
  s.bigClub = await createClub({
    name: 'Club QA Grande de Pruebas Largas',
    slugPrefix: 'club-qa-grande',
    owner: { name: 'Dueña QA', email: s.owner.email },
    courts: [
      ['Cancha 1', 'futbol5', 60],
      ['Cancha 2', 'futbol5', 60],
      ['Cancha 3', 'futbol5', 60],
      ['Cancha 4 Techada', 'futbol5', 60],
      ['Pádel 1', 'padel', 90],
      ['Pádel 2 Cristal', 'padel', 90],
    ],
  });
  const panel = (await login('/auth/login', s.owner)).cookie;
  const path = `/clubs/${s.bigClub.id}`;
  const { webBookings } = (await call(path, { cookie: panel })).data;
  const r = await call(`${path}/settings/web-bookings`, {
    method: 'PATCH',
    cookie: panel,
    body: { ...webBookings, requireApprovalForNew: true },
  });
  if (r.status >= 300) throw new Error(`No pude activar la aprobación en el club grande: ${JSON.stringify(r.data)}`);
  console.log(`✓ club grande de QA: /${s.bigClub.slug} con 6 canchas y aprobación de números nuevos`);
}

writeFileSync(FILE, JSON.stringify(s, null, 2));
console.log('Listo: datos de QA en .qa/state.json');
