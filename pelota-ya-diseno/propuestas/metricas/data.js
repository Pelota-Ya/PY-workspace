/*
 * Datos de ejemplo de Club Los Aromos para las propuestas de métricas.
 * Simula las reservas reales (determinista: mismo turno = misma reserva en cualquier período)
 * y las agrega como lo haría GET /clubs/:id/stats. Hoy es martes 2 de diciembre de 2026.
 */
(function () {
  const COURTS = [
    { id: 'c1', name: 'Cancha 1', sport: 'f5', from: 9 * 60, to: 24 * 60, step: 60, price: (m) => (m >= 18 * 60 ? 38000 : 30000) },
    { id: 'c2', name: 'Cancha 2', sport: 'f5', from: 9 * 60, to: 24 * 60, step: 60, price: (m) => (m >= 18 * 60 ? 38000 : 30000) },
    { id: 'c3', name: 'Cancha 3', sport: 'padel', from: 9 * 60, to: 24 * 60, step: 90, price: () => 24000 },
    { id: 'c4', name: 'Cancha 4', sport: 'padel', from: 9 * 60, to: 24 * 60, step: 90, price: () => 24000 },
    { id: 'c5', name: 'Cancha 5', sport: 'tenis', from: 8 * 60, to: 22 * 60, step: 60, price: () => 18000 },
  ];
  const SPORTS = { f5: 'Fútbol 5', padel: 'Pádel', tenis: 'Tenis' };
  const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 8..23
  const DOW = [1, 2, 3, 4, 5, 6, 0]; // lunes primero
  const DOW_SHORT = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie', 6: 'Sáb', 0: 'Dom' };
  const DOW_LONG = { 1: 'lunes', 2: 'martes', 3: 'miércoles', 4: 'jueves', 5: 'viernes', 6: 'sábados', 0: 'domingos' };
  const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Turnos fijos: [día, minuto de inicio, cancha]
  const FIXED = [[2, 21 * 60, 'c1'], [2, 22 * 60, 'c2'], [4, 21 * 60, 'c2'], [1, 20 * 60, 'c1'], [3, 21 * 60, 'c1'], [4, 19.5 * 60, 'c3'], [2, 18 * 60, 'c4'], [6, 10 * 60, 'c5'], [5, 22 * 60, 'c1']];
  const NAMES = ['Martín Gómez', 'Lucas Ferreyra', 'Nico Benítez', 'Santi Ruiz', 'Agus Medina', 'Fede Sosa', 'Juli Acosta', 'Pablo Díaz', 'Tomi Castro', 'Leo Romero', 'Facu Herrera', 'Mati Luna', 'Gonza Ríos', 'Ezequiel Paz', 'Bruno Vera', 'Rodri Molina', 'Cami Ortiz', 'Sofi Navarro', 'Diego Ibarra', 'Joaco Peralta', 'Ramiro Sánchez', 'Franco Aguirre'];
  // Unos pocos que faltan seguido (para que el ranking de faltazos tenga sentido)
  const REPEAT = ['Lucas Ferreyra', 'Fede Sosa', 'Bruno Vera'];

  function rnd(key) {
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }

  function demand(dow, min, sport) {
    const h = min / 60;
    let p;
    if (dow === 0 || dow === 6) p = h < 12 ? 0.45 : h < 18 ? 0.55 : dow === 6 ? 0.72 : 0.35;
    else p = h < 12 ? 0.14 : h < 14 ? 0.26 : h < 17 ? 0.18 : h < 19 ? 0.5 : h < 22 ? 0.9 : 0.62;
    if (dow === 5 && h >= 19) p = 0.96;
    if (sport === 'tenis') p = h < 12 ? p + 0.25 : p * 0.7;
    if (sport === 'padel') p *= 0.95;
    return p;
  }
  const growth = { 8: 0.86, 9: 0.93, 10: 1, 11: 1.03 }; // sep..dic
  const webShare = { 8: 0.28, 9: 0.36, 10: 0.47, 11: 0.5 };

  const day = (y, m, d) => new Date(Date.UTC(y, m, d));
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const addDays = (dt, n) => new Date(dt.getTime() + n * 864e5);

  function bookingsFor(from, to) {
    const out = [];
    for (let dt = from; dt <= to; dt = addDays(dt, 1)) {
      const dow = dt.getUTCDay(), month = dt.getUTCMonth(), d = iso(dt);
      for (const c of COURTS) {
        for (let m = c.from; m + c.step <= c.to; m += c.step) {
          const key = `${d}|${c.id}|${m}`;
          const fixed = FIXED.some(([fd, fm, fc]) => fd === dow && fm === m && fc === c.id);
          const slot = { date: d, dow, hour: Math.floor(m / 60), min: m, court: c, booked: false };
          if (fixed ? rnd(key + 'skip') > 0.05 : rnd(key) < Math.min(0.97, demand(dow, m, c.sport) * growth[month])) {
            slot.booked = true;
            slot.source = fixed ? 'fixed' : rnd(key + 'src') < webShare[month] ? 'web' : 'manual';
            const nsp = { web: 0.045, manual: 0.03, fixed: 0.012 }[slot.source];
            slot.noShow = rnd(key + 'ns') < nsp;
            slot.price = c.price(m);
            if (slot.noShow) slot.who = rnd(key + 'rep') < 0.3 ? REPEAT[Math.floor(rnd(key + 'r2') * 3)] : NAMES[Math.floor(rnd(key + 'who') * NAMES.length)];
          }
          out.push(slot);
        }
      }
    }
    return out;
  }

  function aggregate(slots, from, sport) {
    const s = sport === 'all' ? slots : slots.filter((x) => x.court.sport === sport);
    const a = { slots: 0, booked: 0, income: 0, bookings: 0, web: 0, manual: 0, fixed: 0, noShows: 0, lost: 0, heat: {}, courts: {}, weeks: [], who: {} };
    for (const dw of DOW) { a.heat[dw] = {}; for (const h of HOURS) a.heat[dw][h] = { slots: 0, booked: 0, income: 0, web: 0, manual: 0, fixed: 0, noShows: 0 }; }
    for (const x of s) {
      const cell = a.heat[x.dow][x.hour];
      const ct = (a.courts[x.court.id] ||= { ...x.court, sportName: SPORTS[x.court.sport], slots: 0, booked: 0, income: 0 });
      const wi = Math.floor((new Date(x.date + 'T00:00:00Z') - from) / (7 * 864e5));
      const wk = (a.weeks[wi] ||= { web: 0, manual: 0, fixed: 0, from: addDays(from, wi * 7) });
      a.slots++; cell.slots++; ct.slots++;
      if (!x.booked) continue;
      a.booked++; a.bookings++; cell.booked++; ct.booked++;
      a[x.source]++; cell[x.source]++; wk[x.source]++;
      if (x.noShow) { a.noShows++; cell.noShows++; a.lost += x.price; a.who[x.who] = (a.who[x.who] || 0) + 1; }
      else { a.income += x.price; cell.income += x.price; ct.income += x.price; }
    }
    a.occ = a.slots ? a.booked / a.slots : 0;
    a.courts = Object.values(a.courts).map((c) => ({ ...c, occ: c.slots ? c.booked / c.slots : 0 }));
    const cells = [];
    for (const dw of DOW) for (const h of HOURS) { const c = a.heat[dw][h]; c.occ = c.slots ? c.booked / c.slots : null; c.dow = dw; c.hour = h; if (c.slots) cells.push(c); }
    // Solo horarios con muestra suficiente: a las 8 abre una sola cancha y un turno da 100%.
    const minSlots = Math.max(...cells.map((c) => c.slots), 0) * 0.5;
    const solid = cells.filter((c) => c.slots >= minSlots);
    a.top = [...solid].sort((x, y) => y.occ - x.occ || y.booked - x.booked).slice(0, 5);
    a.flojos = [...solid].sort((x, y) => x.occ - y.occ).slice(0, 5);
    a.whoList = Object.entries(a.who).map(([name, n]) => ({ name, n })).sort((x, y) => y.n - x.n);
    a.ticket = a.bookings - a.noShows ? a.income / (a.bookings - a.noShows) : 0;
    // Estimación: cada reserva que entra sola por el link son ~4 min de WhatsApp que no gastaste.
    a.minutesSaved = a.web * 4;
    return a;
  }

  const PERIODS = {
    nov: { label: 'Noviembre', short: 'Nov', prevShort: 'Oct', prevLabel: 'octubre', from: day(2026, 10, 1), to: day(2026, 10, 30), pFrom: day(2026, 9, 1), pTo: day(2026, 9, 31) },
    oct: { label: 'Octubre', short: 'Oct', prevShort: 'Sep', prevLabel: 'septiembre', from: day(2026, 9, 1), to: day(2026, 9, 31), pFrom: day(2026, 8, 1), pTo: day(2026, 8, 30) },
    '4s': { label: 'Últimas 4 semanas', short: '4 sem.', prevShort: 'Antes', prevLabel: 'las 4 anteriores', from: day(2026, 10, 4), to: day(2026, 11, 1), pFrom: day(2026, 9, 7), pTo: day(2026, 10, 3) },
  };
  const cache = {};
  function stats(period = 'nov', sport = 'all', empty = false) {
    const p = PERIODS[period];
    const key = period + sport;
    if (!cache[key]) {
      const cur = aggregate(bookingsFor(p.from, p.to), p.from, sport);
      const prev = aggregate(bookingsFor(p.pFrom, p.pTo), p.pFrom, sport);
      cur.weeks.forEach((w) => { const e = addDays(w.from, 6) > p.to ? p.to : addDays(w.from, 6); const n = Math.round((e - w.from) / 864e5) + 1; w.partial = n < 7; w.label = `${w.from.getUTCDate()}–${e.getUTCDate()} ${MONTHS[e.getUTCMonth()].slice(0, 3)}${n < 7 ? ` (${n} días)` : ''}`; });
      cache[key] = { ...p, id: period, sport, cur, prev };
    }
    if (!empty) return cache[key];
    const zero = aggregate([], p.from, sport);
    return { ...cache[key], cur: zero, prev: zero, empty: true };
  }

  // Formatos es-AR
  const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
  const fmt = {
    money: (n) => money.format(n),
    moneyShort: (n) => (n >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : money.format(n)),
    pct: (r) => Math.round(r * 100) + '%',
    int: (n) => n.toLocaleString('es-AR'),
    hour: (h) => String(h).padStart(2, '0') + ':00',
    hours: (min) => { const h = Math.round(min / 60); return h === 1 ? '1 hora' : h + ' horas'; },
  };

  window.PYDATA = { stats, COURTS, SPORTS, HOURS, DOW, DOW_SHORT, DOW_LONG, PERIODS, fmt, CLUB: { name: 'Club Los Aromos', link: 'pelotaya.com.ar/los-aromos' } };
})();
