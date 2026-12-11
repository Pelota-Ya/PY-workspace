/*
 * Piezas compartidas de las propuestas de métricas.
 * - Abierta sola: muestra la ficha de la propuesta + la misma página en 3 marcos (celular, tablet, compu).
 * - Con ?embed: es la pantalla del panel, interactiva.
 */
(function () {
  const D = window.PYDATA, fmt = D.fmt;
  const q = new URLSearchParams(location.search);
  const embed = q.has('embed');
  const $ = (s, el = document) => el.querySelector(s);
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------- Canvas: ficha + 3 marcos ---------- */
  function canvas() {
    $('.app')?.remove();
    const sizes = [['Celular', 390, 844], ['Tablet', 820, 1180], ['Compu', 1280, 860]];
    const sec = h(`<section class="canvas-section">
      <div class="m-toggle" role="group" aria-label="Datos de la maqueta">
        <button class="on" data-v="">Club con 3 meses de uso</button><button data-v="1">Club recién arrancado (vacío)</button>
      </div>
      <div class="m-frames">${sizes.map(([n, w, ht]) => `<figure class="m-dev m-${n.toLowerCase()}"><figcaption>${n} <small>${w} × ${ht}</small></figcaption>
        <iframe title="${n}" src="?embed" width="${w}" height="${ht}" loading="lazy"></iframe></figure>`).join('')}</div></section>`);
    document.body.append(sec);
    sec.querySelectorAll('.m-toggle button').forEach((b) => b.onclick = () => {
      sec.querySelectorAll('.m-toggle button').forEach((x) => x.classList.toggle('on', x === b));
      sec.querySelectorAll('iframe').forEach((f) => f.src = '?embed' + (b.dataset.v ? '&vacio' : ''));
    });
  }

  /* ---------- Shell del panel: tabs abajo (celu), riel (tablet), barra lateral (compu) ---------- */
  const NAV = [['calendar', 'Agenda'], ['repeat', 'Fijos'], ['chart', 'Resumen'], ['users', 'Clientes'], ['settings', 'Club']];
  function shell() {
    document.body.classList.remove('canvas');
    document.body.classList.add('panel');
    document.querySelectorAll('.canvas-head,.canvas-back').forEach((e) => e.remove());
    const nav = h(`<nav class="p-nav" aria-label="Secciones del panel">
      <div class="p-brand"><span class="p-logo">PY</span><span><b>${D.CLUB.name}</b><small>Panel del club</small></span></div>
      ${NAV.map(([i, l]) => `<a href="#" ${l === 'Resumen' ? 'aria-current="page"' : ''}><i data-i="${i}"></i><span>${l}</span></a>`).join('')}</nav>`);
    document.body.prepend(nav);
    window.PYIcons?.render();
    nav.querySelectorAll('a').forEach((a) => a.onclick = (e) => { e.preventDefault(); if (!a.hasAttribute('aria-current')) toast(`En esta maqueta solo está armado Resumen`); });
  }

  /* ---------- Toast ---------- */
  let toastT;
  function toast(msg) {
    let t = $('#p-toast');
    if (!t) { t = h('<div id="p-toast" role="status" aria-live="polite"></div>'); document.body.append(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }

  /* ---------- Tooltip (hover, foco y toque) ---------- */
  function tooltips() {
    const tip = h('<div id="p-tip" role="tooltip"></div>');
    document.body.append(tip);
    let pinned = null;
    const show = (el) => {
      tip.innerHTML = el.dataset.tip; tip.classList.add('show');
      const r = el.getBoundingClientRect(), tr = tip.getBoundingClientRect();
      let x = r.left + r.width / 2 - tr.width / 2, y = r.top - tr.height - 8;
      x = Math.max(8, Math.min(x, innerWidth - tr.width - 8)); if (y < 8) y = r.bottom + 8;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    };
    const hide = () => { tip.classList.remove('show'); pinned = null; };
    document.addEventListener('pointerover', (e) => { const el = e.target.closest('[data-tip]'); if (el && e.pointerType === 'mouse') show(el); });
    document.addEventListener('pointerout', (e) => { if (e.target.closest('[data-tip]') && e.pointerType === 'mouse' && !pinned) tip.classList.remove('show'); });
    document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); el ? show(el) : hide(); });
    document.addEventListener('click', (e) => { const el = e.target.closest('[data-tip]'); if (el && el !== pinned) { pinned = el; show(el); } else if (!el) hide(); });
    addEventListener('scroll', hide, true);
  }

  /* ---------- Controles ---------- */
  function segmented(el, options, value, onChange, label) {
    el.classList.add('seg'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', label);
    el.innerHTML = options.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === value}">${l}</button>`).join('');
    el.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      onChange(b.dataset.v);
    };
  }
  const periodOptions = (short) => Object.entries(D.PERIODS).map(([k, p]) => [k, short ? p.short : p.label]);
  const sportOptions = [['all', 'Todo'], ['f5', 'Fútbol 5'], ['padel', 'Pádel'], ['tenis', 'Tenis']];

  /* ---------- Variación contra el período anterior ---------- */
  // kind: 'pts' (diferencia de porcentajes) | 'rel' (variación relativa). bad: true si subir es malo (faltazos).
  function delta(cur, prev, { kind = 'rel', bad = false, vs } = {}) {
    if (!prev && !cur) return '';
    let v, txt;
    if (kind === 'pts') { v = Math.round((cur - prev) * 100); txt = `${Math.abs(v)} pts`; }
    else if (kind === 'abs') { v = cur - prev; txt = `${Math.abs(v)}`; }
    else { v = prev ? Math.round(((cur - prev) / prev) * 100) : 100; txt = `${Math.abs(v)}%`; }
    const good = v === 0 ? 'eq' : (v > 0) !== bad ? 'up' : 'down';
    const arrow = v > 0 ? '▲' : v < 0 ? '▼' : '=';
    const word = v === 0 ? 'Igual' : `${arrow} ${txt}`;
    return `<span class="delta ${good}"><span aria-hidden="true">${word}</span><span class="sr">${v > 0 ? 'Subió' : v < 0 ? 'Bajó' : 'Igual'} ${v ? txt : ''}</span>${vs ? ` <span class="vs">vs ${vs}</span>` : ''}</span>`;
  }

  /* ---------- Gráficos ---------- */
  // Escala secuencial de un solo tono (verde cancha), de vacío a lleno.
  const RAMP = ['#eef0ea', '#d6ecdc', '#a9d8b7', '#6fbb8a', '#349a5f', '#0f7a3d', '#0a4f28'];
  const rampFor = (r) => (r == null ? null : RAMP[Math.min(RAMP.length - 1, Math.floor(r * (RAMP.length - 0.01)))]);
  const cellText = (c) => `<b>${D.DOW_SHORT[c.dow]} ${fmt.hour(c.hour)}</b><br>${fmt.pct(c.occ)} lleno · ${c.booked} de ${c.slots} turnos<br>${fmt.money(c.income)}`;

  // metric: 'occ' | 'income' | 'noshow'. vertical: días en columnas, horas en filas (mejor en celular angosto).
  function heatmap(el, a, { metric = 'occ', vertical = false, onPick, selected, values = false } = {}) {
    const val = (c) => (metric === 'occ' ? c.occ : metric === 'income' ? c.income : c.noShows);
    let max = 0; for (const dw of D.DOW) for (const hr of D.HOURS) { const c = a.heat[dw][hr]; if (c.slots) max = Math.max(max, val(c)); }
    const norm = (c) => (!c.slots ? null : metric === 'occ' ? c.occ : max ? val(c) / max : 0);
    const cell = (dw, hr) => {
      const c = a.heat[dw][hr];
      if (!c.slots) return `<span class="hm-cell off" aria-hidden="true"></span>`;
      const label = `${D.DOW_LONG[dw]} ${fmt.hour(hr)}: ${fmt.pct(c.occ)} lleno, ${c.booked} de ${c.slots} turnos, ${fmt.money(c.income)}, ${c.noShows} faltazos`;
      const sel = selected && selected.dow === dw && selected.hour === hr;
      const n = norm(c), dark = n >= 4 / RAMP.length;
      const txt = !values ? '' : metric === 'occ' ? Math.round(c.occ * 100) : metric === 'income' ? Math.round(c.income / 1000) + 'k' : c.noShows || '';
      return `<button type="button" class="hm-cell${sel ? ' sel' : ''}${values ? ' val' : ''}" style="background:${rampFor(n)};color:${dark ? '#fff' : 'var(--fg)'}" data-dw="${dw}" data-h="${hr}" aria-label="${label}" data-tip="${esc(cellText(c) + (metric === 'noshow' ? `<br>${c.noShows} faltazos` : ''))}">${txt}</button>`;
    };
    const hrs = D.HOURS, days = D.DOW;
    let html;
    if (!vertical) {
      html = `<div class="hm" style="grid-template-columns:2.6em repeat(${hrs.length},1fr)"><span></span>${hrs.map((hr) => `<span class="hm-x">${hr % 3 === 0 ? hr : ''}</span>`).join('')}
        ${days.map((dw) => `<span class="hm-y">${D.DOW_SHORT[dw]}</span>${hrs.map((hr) => cell(dw, hr)).join('')}`).join('')}</div>`;
    } else {
      html = `<div class="hm hm-v" style="grid-template-columns:3.2em repeat(7,1fr)"><span></span>${days.map((dw) => `<span class="hm-x">${D.DOW_SHORT[dw]}</span>`).join('')}
        ${hrs.map((hr) => `<span class="hm-y">${fmt.hour(hr)}</span>${days.map((dw) => cell(dw, hr)).join('')}`).join('')}</div>`;
    }
    const legend = metric === 'occ' ? ['Vacío', 'Lleno'] : metric === 'income' ? ['$0', fmt.moneyShort(max)] : ['Ninguno', `${max} faltazos`];
    el.innerHTML = html + `<div class="hm-legend"><span>${legend[0]}</span><span class="hm-ramp" style="background:linear-gradient(90deg,${RAMP.join(',')})"></span><span>${legend[1]}</span><span class="hm-off-key"><i></i> Cerrado</span></div>`;
    if (onPick) el.querySelectorAll('button.hm-cell').forEach((b) => b.addEventListener('click', () => onPick(a.heat[b.dataset.dw][b.dataset.h])));
  }

  const SRC = [['web', 'Online'], ['manual', 'A mano'], ['fixed', 'Fijos']];
  function legendSources() {
    return `<div class="legend">${SRC.map(([k, l]) => `<span><i class="sw-${k}"></i>${l}</span>`).join('')}</div>`;
  }
  // Barras apiladas por semana: online / a mano / fijos.
  function weekBars(el, a) {
    const max = Math.max(1, ...a.weeks.map((w) => w.web + w.manual + w.fixed));
    el.innerHTML = legendSources() + `<div class="wb">${a.weeks.map((w) => {
      const t = w.web + w.manual + w.fixed;
      const tip = `<b>Semana ${w.label}</b><br>${t} reservas<br>Online ${w.web} · A mano ${w.manual} · Fijos ${w.fixed}`;
      return `<button type="button" class="wb-col" data-tip="${esc(tip)}" aria-label="Semana ${w.label}: ${w.web} online, ${w.manual} a mano, ${w.fixed} fijos">
        <span class="wb-total">${t}</span>
        <span class="wb-stack${w.partial ? ' partial' : ''}" style="height:${(t / max) * 100}%">${SRC.map(([k]) => w[k] ? `<span class="seg-${k}" style="flex:${w[k]}"></span>` : '').join('')}</span>
        <span class="wb-x">${w.label}</span></button>`;
    }).join('')}</div>`;
  }
  // Barra 100% de origen de las reservas, con rótulo directo.
  function splitBar(a) {
    const t = a.web + a.manual + a.fixed || 1;
    return `<div class="split" role="img" aria-label="Online ${fmt.pct(a.web / t)}, a mano ${fmt.pct(a.manual / t)}, fijos ${fmt.pct(a.fixed / t)}">
      ${SRC.map(([k]) => a[k] ? `<span class="seg-${k}" style="flex:${a[k]}"></span>` : '').join('')}</div>
      <div class="split-labels">${SRC.map(([k, l]) => `<span><i class="sw-${k}"></i>${l} <b>${fmt.pct(a[k] / t)}</b> <small>${a[k]}</small></span>`).join('')}</div>`;
  }
  // Barras horizontales por cancha.
  function courtBars(el, a, metric = 'occ', prev) {
    const val = (c) => (metric === 'occ' ? c.occ : c.income);
    const max = metric === 'occ' ? 1 : Math.max(1, ...a.courts.map(val));
    el.innerHTML = `<ul class="cb">${a.courts.map((c) => {
      const p = prev?.courts.find((x) => x.id === c.id);
      const txt = metric === 'occ' ? fmt.pct(c.occ) : fmt.money(c.income);
      return `<li data-tip="${esc(`<b>${c.name} · ${c.sportName}</b><br>${fmt.pct(c.occ)} lleno · ${c.booked} turnos<br>${fmt.money(c.income)}`)}" tabindex="0">
        <span class="cb-name">${c.name} <small>${c.sportName}</small></span>
        <span class="cb-track"><span class="cb-bar" style="width:${(val(c) / max) * 100}%"></span></span>
        <span class="cb-val">${txt}${p ? delta(val(c), val(p), { kind: metric === 'occ' ? 'pts' : 'rel' }) : ''}</span></li>`;
    }).join('')}</ul>`;
  }

  function emptyState(title = 'Todavía no hay números') {
    return `<div class="empty"><div class="empty-ill" aria-hidden="true"><i data-i="chart"></i></div>
      <h2>${title}</h2><p>Cuando entren tus primeras reservas vas a ver acá cómo se llenan tus canchas.</p>
      <button class="btn primary" type="button" data-copy><i data-i="copy"></i> Copiar el link del club</button>
      <small>${D.CLUB.link} · ponelo en la respuesta automática de WhatsApp</small></div>`;
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-copy]')) { navigator.clipboard?.writeText('https://' + D.CLUB.link).catch(() => {}); toast('Link copiado'); } });

  // Vuelve a dibujar los íconos <i data-i> de base/icons.js después de cambiar HTML.
  const icons = () => window.PYIcons?.render();

  window.PYKIT = { embed, empty: q.has('vacio'), $, h, esc, toast, segmented, periodOptions, sportOptions, delta, heatmap, weekBars, splitBar, courtBars, legendSources, emptyState, rampFor, RAMP, icons };

  if (!embed) document.addEventListener('DOMContentLoaded', canvas);
  else { document.addEventListener('DOMContentLoaded', () => { shell(); tooltips(); }); }
})();
