/* Mehfil — Shaadi Seating Solver. Planner + guest phone view in one file.
 * Planner: #/   Guest view: #/g/<payload>
 * The solver (solver.js) is the same module the Lambda runs in production.
 */
(function () {
  'use strict';
  const SV = window.MehfilSolver, DT = window.MehfilData, IC = window.MehfilIcons;
  const ic = (n, sz) => { const t = document.createElement('template'); t.innerHTML = IC.html(n, sz || 17); return t.content.firstChild; };
  const $ = (s, el = document) => el.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.setAttribute('style', v);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs = {}, ...kids) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COLORS = { elder: '#E0902B', child: '#3BA3D9', adult: '#6B4560', wc: '#7B5CD6', late: '#1E9A69' };
  const initials = n => { const p = n.replace(/\(.*\)/, '').trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
  const guestColor = g => g.wheelchair ? COLORS.wc : g.age === 'elder' ? COLORS.elder : g.age === 'child' ? COLORS.child : COLORS.adult;
  const firstName = n => n.replace(/\(.*\)/, '').trim().split(' ')[0];
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------------- config (production: set window.MEHFIL_CONFIG = { apiBase }) ----------------
  const CFG = Object.assign({ apiBase: '' }, window.MEHFIL_CONFIG || {});

  // ======================================================================
  //  Encoding guest links (no backend needed for the demo)
  // ======================================================================
  const b64u = {
    enc(bytes) { let s = ''; bytes.forEach(b => s += String.fromCharCode(b)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
    dec(str) { str = str.replace(/-/g, '+').replace(/_/g, '/'); while (str.length % 4) str += '='; const s = atob(str); return Uint8Array.from(s, c => c.charCodeAt(0)); }
  };
  async function deflate(bytes) {
    if (!window.CompressionStream) return null;
    const cs = new CompressionStream('deflate-raw');
    const out = new Response(new Blob([bytes]).stream().pipeThrough(cs));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function inflate(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  const DEFAULT_VENUE = DT.makeDemo().venue;
  const r1 = x => Math.round(x * 10) / 10;
  const venueSig = v => JSON.stringify([v.w, v.h, v.tables.map(t => [t.id, r1(t.x), r1(t.y), t.shape, t.seats, !!t.disabled]), v.heaters.map(x => [r1(x.x), r1(x.y)]), v.doors.map(x => [r1(x.x), r1(x.y)])]);
  const DEFAULT_SIG = venueSig(DEFAULT_VENUE);
  function compactVenue(v) {
    return {
      w: v.w, h: v.h, n: v.name,
      T: v.tables.filter(t => !t.disabled).map(t => [t.id, t.name, r1(t.x), r1(t.y), t.shape === 'rect' ? 1 : 0, t.seats, r1(t.r || t.w || 0), r1(t.h || 0), t.accessible ? 1 : 0]),
      H: v.heaters.map(x => [x.name, r1(x.x), r1(x.y), x.on === false ? 0 : 1]),
      D: v.doors.map(x => [x.name, r1(x.x), r1(x.y)]),
      E: [r1(v.entrance.x), r1(v.entrance.y)], S: v.stage, F: v.dance, B: v.buffet
    };
  }
  function expandVenue(c) {
    return {
      w: c.w, h: c.h, name: c.n,
      tables: c.T.map(a => ({ id: a[0], name: a[1], x: a[2], y: a[3], shape: a[4] ? 'rect' : 'round', seats: a[5], r: a[4] ? undefined : a[6], w: a[4] ? a[6] : undefined, h: a[4] ? a[7] : undefined, accessible: !!a[8] })),
      heaters: c.H.map(a => ({ name: a[0], x: a[1], y: a[2], on: !!a[3] })),
      doors: c.D.map(a => ({ name: a[0], x: a[1], y: a[2] })),
      entrance: { x: c.E[0], y: c.E[1], name: 'Main entrance' }, stage: c.S, dance: c.F, buffet: c.B
    };
  }
  async function encodeGuest(g, S) {
    const st = S || window.__mehfilSt;
    const a = st.plan && st.plan.assignments[g.id];
    if (!a) return null;
    const t = st.venue.tables.find(x => x.id === a.tableId);
    const fam = st.guests.filter(x => x.party === g.party && x.id !== g.id && st.plan.assignments[x.id] && st.plan.assignments[x.id].tableId === a.tableId).map(x => firstName(x.name)).slice(0, 8);
    const stats = SV.computeVenueStats(st.venue)[t.id];
    const p = {
      v: 1, e: st.event.couple, ti: st.event.title, d: st.event.date, n: g.name, tb: t.id, s: a.seat,
      f: fam, w: Math.round(stats.warmth * 100), a: t.accessible ? 1 : 0, pv: st.versions.length,
      hb: st.venue.heaters.map(x => x.on === false ? 0 : 1).join('')
    };
    if (venueSig(st.venue) !== DEFAULT_SIG) p.L = compactVenue(st.venue);
    const raw = new TextEncoder().encode(JSON.stringify(p));
    const z = p.L ? await deflate(raw) : null;
    return z ? 'z' + b64u.enc(z) : 'j' + b64u.enc(raw);
  }
  async function decodeGuest(s) {
    const bytes = b64u.dec(s.slice(1));
    const raw = s[0] === 'z' ? await inflate(bytes) : bytes;
    return JSON.parse(new TextDecoder().decode(raw));
  }
  const appBase = () => (st && st.baseUrlCustom) || location.href.split('#')[0];
  const guestUrl = payload => appBase() + '#/g/' + payload;

  // ======================================================================
  //  STATE
  // ======================================================================
  const KEY = 'mehfil.demo.v3';
  let st;
  function freshState(kind) {
    const d = DT.makeDemo(kind || 'hall');
    return { id: 'w' + Date.now() + Math.floor(Math.random() * 1e3), sample: true, sideOpen: false, template: kind || 'hall', names: 'dots', view: { k: 1, cx: null, cy: null }, event: d.event, venue: d.venue, guests: d.guests, rules: d.rules, plan: null, versions: [], cur: -1, sel: null, heat: true, moves: [], added: [], filter: 'all', q: '', tab: 'guests', dirty: false, tool: 'select', lastMs: null };
  }
  const LIST_KEY = 'mehfil.weddings.v1', CUR_KEY = 'mehfil.current.v1';
  function save() {
    try {
      const all = JSON.parse(localStorage.getItem(LIST_KEY) || '{}');
      all[st.id] = Object.assign({}, st, { sel: null, savedAt: Date.now(), versions: st.versions.slice(-6) });
      localStorage.setItem(LIST_KEY, JSON.stringify(all)); localStorage.setItem(CUR_KEY, st.id);
    } catch (e) { /* storage unavailable or full */ }
  }
  function load() { try { const all = JSON.parse(localStorage.getItem(LIST_KEY) || '{}'); return all[localStorage.getItem(CUR_KEY)] || null; } catch (e) { return null; } }
  const input = () => {
    const pins = {};
    if (st.plan) for (const g of st.guests) if (g.pinned && st.plan.assignments[g.id]) pins[g.id] = st.plan.assignments[g.id].tableId;
    return { venue: st.venue, guests: st.guests, rules: st.rules, pins };
  };
  const tableById = id => st.venue.tables.find(t => t.id === id);
  const guestById = id => st.guests.find(g => g.id === id);
  const tableOf = gid => st.plan && st.plan.assignments[gid] ? st.plan.assignments[gid].tableId : null;
  function metricsNow() {
    if (!st.plan) return null;
    const m = SV.scorePlan(input(), st.plan);
    m.moved = st.moves.length;
    return m;
  }

  // ======================================================================
  //  PLANNER UI
  // ======================================================================
  function mountPlanner() {
    document.title = 'Mehfil — seating planner';
    const app = $('#app');
    app.innerHTML = '';
    const railBtn = (icon, label, on, act) => h('button', { class: 'rb' + (act ? ' act' : ''), onclick: on, title: label }, ic(icon, 20), h('span', {}, label));
    app.append(
      h('div', { class: 'ed' + (st.sideOpen === true ? '' : ' noside'), id: 'ed' },
        h('nav', { class: 'rail' },
          h('a', { class: 'rail-logo', href: '#home', title: 'Mehfil home', html: window.MehfilLanding.logoMark() }),
          railBtn('plus', 'New', () => openNewPlan()),
          railBtn('layers', 'Weddings', openMyWeddings),
          h('div', { class: 'rsep' }),
          railBtn('users', 'Guests', () => { st.tab = 'guests'; setSide(true); renderSide(); markRail(); }, st.tab === 'guests'),
          railBtn('split', 'Rules', () => { st.tab = 'rules'; setSide(true); renderSide(); markRail(); }, st.tab === 'rules'),
          railBtn('print', 'Print', () => { try { window.print(); } catch (e) { toast('Printing is blocked in this preview. Open the deployed app to print.'); } }),
          h('div', { class: 'grow' }),
          railBtn('compass', 'Help', openHelp),
          railBtn('home', 'Home', () => { location.hash = '#home'; })
        ),
        h('aside', { class: 'side', id: 'side' }),
        h('section', { class: 'center', id: 'center' },
          (() => { const s2 = document.createElementNS(NS, 'svg'); s2.id = 'canvas'; return s2; })(),
          h('div', { class: 'fl-tl' },
            h('div', { class: 'addsplit' },
              h('button', { class: 'coral', onclick: e => toggleAddMenu(e) }, ic('plus', 16), 'Add'),
              h('div', { class: 'addmenu', id: 'addMenu' },
                h('button', { onclick: () => { closeAdd(); addTable('round'); } }, ic('round'), h('span', {}, h('b', {}, 'Round table'), h('small', {}, '10 seats'))),
                h('button', { onclick: () => { closeAdd(); addTable('rect'); } }, ic('banquet'), h('span', {}, h('b', {}, 'Banquet table'), h('small', {}, '8 seats'))),
                h('button', { onclick: () => { closeAdd(); addHeater(); } }, ic('flame'), h('span', {}, h('b', {}, 'Heater'), h('small', {}, 'warms nearby tables'))),
                h('button', { onclick: () => { closeAdd(); openAddGuest(); } }, ic('users'), h('span', {}, h('b', {}, 'Guest'), h('small', {}, 'late addition'))))),
            h('button', { class: 'fl', id: 'heatBtn', onclick: () => { st.heat = !st.heat; render(); } }, ic('thermo', 16), 'Warmth'),
            h('div', { class: 'seg mini' },
              h('button', { id: 'nmDots', onclick: () => { st.names = 'dots'; render(); } }, 'Dots'),
              h('button', { id: 'nmInit', onclick: () => { st.names = 'initials'; render(); } }, 'Initials'))),
          h('div', { class: 'scen', id: 'scen' }),
          h('div', { class: 'view3d', id: 'view3d' }),
          h('div', { class: 'views3d', id: 'views3d' },
            h('button', { onclick: () => window.Mehfil3D.view('angle') }, 'Angle'),
            h('button', { onclick: () => window.Mehfil3D.view('top') }, 'Top'),
            h('button', { onclick: () => window.Mehfil3D.view('entrance') }, 'From entrance'),
            h('span', {}, 'Drag to turn · right-drag to move · click a guest')),
          h('div', { class: 'status', id: 'status' }),
          h('div', { class: 'drawer hidden', id: 'right' }),
          h('button', { class: 'fl sideopen', id: 'sideOpen', title: 'Show guest list', onclick: () => setSide(true) }, ic('users', 16), '»'),
          h('div', { class: 'fl-tr' },
            h('button', { class: 'fl', id: 'btn3d', onclick: toggle3d, title: 'See the venue in 3D' }, ic('cube', 16), '3D view'),
            h('button', { class: 'fl', onclick: exportCsv, title: 'Download the seating list as a spreadsheet (CSV)' }, ic('download', 16), 'Export'),
            h('button', { class: 'fl coralf', onclick: openQrPack, title: 'QR codes and WhatsApp messages for your guests' }, ic('qr', 16), 'Share with guests')),
          h('div', { class: 'zoombar' },
            h('button', { onclick: () => st.view3d ? window.Mehfil3D.zoom(1.2) : zoomBy(1 / 1.25), title: 'Zoom out' }, '−'),
            h('span', { id: 'zoomPct' }, '100%'),
            h('button', { onclick: () => st.view3d ? window.Mehfil3D.zoom(1 / 1.2) : zoomBy(1.25), title: 'Zoom in' }, '+'),
            h('button', { class: 'fit', onclick: () => { if (st.view3d) return window.Mehfil3D.view('angle'); st.view = { k: 1, cx: null, cy: null }; renderCanvas(); } }, ic('search', 14), 'Fit'))
        )
      )
    );
    document.documentElement.style.setProperty('--sidew', st.sideOpen === true ? '300px' : '0px');
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.addsplit')) closeAdd(); });
    bindCanvas();
    render();
    try { const ro = new ResizeObserver(() => { if (!$('#canvas')) return ro.disconnect(); if (!st.view3d) renderCanvas(); }); ro.observe($('#center')); } catch (e) { }
  }
  function toggleAddMenu() { $('#addMenu').classList.toggle('open'); }
  function closeAdd() { const m = $('#addMenu'); if (m) m.classList.remove('open'); }
  function data3d() {
    return { venue: st.venue, guests: st.guests, plan: st.plan, moves: st.moves, added: st.added, warmthAt: SV.warmthAt, seatPositions: SV.tableSeatPositions, heat: st.heat, selId: st.sel && st.sel.type === 'guest' ? st.sel.id : null };
  }
  function apply3dClass() {
    const ed = $('#ed'); if (ed) ed.classList.toggle('is3d', !!st.view3d);
    const b = $('#btn3d'); if (b) b.classList.toggle('on', !!st.view3d);
  }
  async function toggle3d() {
    st.view3d = !st.view3d; apply3dClass();
    if (!st.view3d) { window.Mehfil3D.unmount(); renderCanvas(); return; }
    const box = $('#view3d'); box.innerHTML = ''; box.append(h('div', { class: 'loading3d' }, h('span', { class: 'spin' }), 'Building the 3D venue…'));
    try {
      await window.Mehfil3D.mount(box, data3d(), { onPick: gid => { st.sel = gid ? { type: 'guest', id: gid } : null; render(); } });
      const ld = box.querySelector('.loading3d'); if (ld) ld.remove();
    } catch (e) {
      st.view3d = false; apply3dClass(); box.innerHTML = '';
      toast(`<b>3D view unavailable.</b> ${esc(e.message)}`);
    }
  }
  function setSide(open) {
    st.sideOpen = open;
    st.view = { k: 1, cx: null, cy: null };
    const ed = $('#ed'); if (ed) ed.classList.toggle('noside', !open);
    document.documentElement.style.setProperty('--sidew', open ? '300px' : '0px');
    save(); requestAnimationFrame(() => renderCanvas());
  }
  function renderStatus() {
    const el = $('#status'); if (!el) return;
    el.innerHTML = '';
    const run = pipeState && pipeState.find(x => x.s === 'run');
    if (run) { const i = pipeState.indexOf(run); el.append(h('div', { class: 'pill busy' }, h('span', { class: 'spin' }), `Solving · step ${i + 1} of ${pipeState.length}: ${run.name}`)); return; }
    const m = metricsNow();
    if (!m) { el.append(h('div', { class: 'pill' }, h('span', { class: 'dot y' }), `${st.guests.length} guests · ${st.venue.tables.length} tables · not seated yet`)); return; }
    const apart = st.rules.filter(r => r.type === 'apart'), apartOk = apart.filter(r => { const a = tableOf(r.a), b = tableOf(r.b); return !a || !b || a !== b; }).length;
    const ok = m.seated === m.total && m.eldersWarm === m.elders && m.intact === m.parties && m.wcOk === m.wc && apartOk === apart.length;
    el.append(h('button', { class: 'pill' + (st.showCheck ? ' on' : ''), title: 'Show the plan check', onclick: () => { st.showCheck = !st.showCheck; if (st.showCheck) st.sel = null; renderRight(); renderStatus(); } },
      h('span', { class: 'dot ' + (ok ? 'g' : 'r') }), h('b', {}, ok ? 'All good' : 'Needs a look'),
      h('span', { class: 'sep' }), `${m.seated}/${m.total} seated`, h('span', { class: 'sep' }), `${m.eldersWarm}/${m.elders} elders warm`, h('span', { class: 'sep opt' }), h('span', { class: 'opt' }, `${m.intact}/${m.parties} families together`),
      st.moves.length ? h('span', { class: 'mv' }, `${st.moves.length} moved`) : null, h('span', { class: 'caret' }, st.showCheck ? '▴' : '▾')));
  }
  function renderBar() {
    const bar = $('#scen'); if (!bar) return;
    bar.innerHTML = '';
    const unseated = st.plan ? st.guests.filter(g => !st.plan.assignments[g.id]).length : st.guests.length;
    if (!st.plan) {
      bar.append(h('button', { class: 'coral big', id: 'solveBtn', onclick: doSolve }, ic('spark', 18), `Seat all ${st.guests.length} guests`),
        h('span', { class: 'barnote' }, 'Elders near heaters · families together · your rules kept'));
    } else if (st.dirty || unseated) {
      bar.append(h('button', { class: 'coral big', id: 'solveBtn', onclick: () => doReplan('Updated plan') }, ic('refresh', 18), unseated ? `Seat ${unseated} new guest${unseated > 1 ? 's' : ''}` : 'Update the plan'),
        h('span', { class: 'barnote' }, 'Moves as few people as possible'));
    } else {
      bar.append(h('span', { class: 'barlabel' }, 'Something changed?'),
        h('button', { onclick: openLateRsvp, title: 'A family confirmed at the last minute' }, ic('mail', 16), 'Late RSVP'),
        h('button', { onclick: openHeaterFail, title: 'A heater stopped working' }, ic('flame', 16), 'Heater stopped'),
        h('button', { class: 'ghost small', id: 'solveBtn', onclick: () => doSolve(), title: 'Seat everyone again from scratch. This moves many guests.' }, ic('reset', 15), 'Re-seat all'));
    }
  }
  function markRail() { document.querySelectorAll('.rail .rb').forEach(b => b.classList.toggle('act', b.title.toLowerCase() === st.tab)); }
  function zoomBy(f, at) {
    const v = st.venue, k0 = st.view.k || 1, k = Math.max(1, Math.min(6, k0 * f));
    const cx0 = st.view.cx ?? v.w / 2, cy0 = st.view.cy ?? (v.h + 1.55) / 2 - .35;
    if (at) { st.view.cx = at.x + (cx0 - at.x) * k0 / k; st.view.cy = at.y + (cy0 - at.y) * k0 / k; } else { st.view.cx = cx0; st.view.cy = cy0; }
    st.view.k = k; if (k === 1) { st.view.cx = null; st.view.cy = null; }
    renderCanvas();
  }

  function render() {
    window.__mehfilSt = st;
    $('#heatBtn').classList.toggle('on', st.heat);
    $('#nmDots').classList.toggle('on', st.names !== 'initials'); $('#nmInit').classList.toggle('on', st.names === 'initials');
    renderBar();

    markRail();
    renderSide(); renderCanvas(); renderRight(); save();
    apply3dClass();
    if (st.view3d && window.Mehfil3D.active) window.Mehfil3D.update(data3d());
  }

  // ---------------- sidebar ----------------
  function renderSide() {
    const side = $('#side'); side.innerHTML = '';
    side.append(h('div', { class: 'ph' }, h('div', {}, h('b', {}, `${st.event.couple}`), h('span', {}, `${st.event.title} · ${st.venue.name}`)),
      st.event.date ? h('span', { class: 'date' }, new Date(st.event.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })) : null,
      h('button', { class: 'ghost collapse', title: 'Hide the list to see more of the plan', onclick: () => setSide(false) }, '«')));
    if (st.tab === 'rules') { side.append(h('div', { class: 'ph2' }, h('b', {}, `Family rules`), h('span', {}, `${st.rules.length} rules`))); return renderRules(side); }
    const seated = st.plan ? st.guests.filter(g => st.plan.assignments[g.id]).length : 0;
    const q = h('input', { placeholder: 'Search guests…', value: st.q, oninput: e => { st.q = e.target.value; drawList(); } });
    const segb = (k, label, n) => h('button', { class: st.filter === k ? 'on' : '', onclick: () => { st.filter = k; renderSide(); } }, label, h('i', {}, n));
    const f = (k, label) => h('button', { class: 'tag' + (st.filter === k ? ' on' : ''), onclick: () => { st.filter = st.filter === k ? 'all' : k; renderSide(); } }, label);
    side.append(h('div', { class: 'pad' },
      h('div', { class: 'seg' }, segb('unseated', 'To seat', st.guests.length - seated), segb('seated', 'Seated', seated), segb('all', 'All', st.guests.length)),
      h('div', { class: 'search' }, ic('search', 15), q),
      h('div', { class: 'filters' }, f('elder', 'Elders'), f('wc', 'Wheelchair'), f('moved', 'Moved'), f('late', 'Late RSVP'))
    ));
    const list = h('div', { class: 'glist', id: 'glist' }); side.append(list);
    drawList();
    side.append(h('div', { class: 'sfoot' }, h('button', { onclick: openAddGuest }, ic('plus', 15), 'Add guest'), h('button', { onclick: openImport }, ic('upload', 15), 'Import list'), h('div', { class: 'grow' })));
  }
  function drawList() {
    const list = $('#glist'); if (!list) return; list.innerHTML = '';
    const q = st.q.trim().toLowerCase();
    const movedSet = new Set(st.moves.map(m => m.guestId));
    let gs = st.guests.filter(g => {
      if (q && !g.name.toLowerCase().includes(q)) return false;
      if (st.filter === 'unseated') return !tableOf(g.id);
      if (st.filter === 'seated') return !!tableOf(g.id);
      if (st.filter === 'elder') return g.age === 'elder';
      if (st.filter === 'wc') return g.wheelchair;
      if (st.filter === 'moved') return movedSet.has(g.id) || st.added.includes(g.id);
      if (st.filter === 'late') return g.late;
      return true;
    });
    const groups = new Map();
    for (const g of gs) { const k = g.party || g.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(g); }
    let count = 0;
    for (const [, mem] of groups) {
      if (count > 260) { list.append(h('div', { class: 'tiny muted', style: 'padding:10px' }, `+ ${gs.length - count} more — search to narrow`)); break; }
      const sur = mem[0].name.replace(/\(.*\)/, '').trim().split(' ').pop();
      list.append(h('div', { class: 'fam' }, h('span', {}, `${sur} family`), h('span', {}, mem[0].side === 'groom' ? "Groom's side" : "Bride's side")));
      for (const g of mem) {
        count++;
        const t = tableOf(g.id); const tt = t && tableById(t);
        const row = h('div', {
          class: 'g' + (st.sel && st.sel.type === 'guest' && st.sel.id === g.id ? ' sel' : ''), draggable: 'true',
          ondragstart: e => { e.dataTransfer.setData('text/plain', 'guest:' + g.id); e.dataTransfer.effectAllowed = 'move'; },
          onclick: () => { st.sel = { type: 'guest', id: g.id }; render(); }
        },
          h('span', { class: 'dot', style: `background:${guestColor(g)}` }),
          h('span', { class: 'nm', title: g.name }, g.name),
          g.late ? h('span', { class: 'chip late' }, 'late') : null,
          movedSet.has(g.id) ? h('span', { class: 'chip moved' }, 'moved') : null,
          g.pinned ? h('span', { class: 'chip pin', title: 'Pinned by you' }, ic('tack', 12)) : null,
          h('span', { class: 'tb' + (tt ? '' : ' none') }, tt ? tt.name : '—')
        );
        list.append(row);
      }
    }
    if (!gs.length) list.append(h('div', { class: 'muted', style: 'padding:16px' }, 'No guests match.'));
  }
  function renderRules(side) {
    const pad = h('div', { class: 'pad', style: 'overflow:auto' });
    pad.append(h('div', { class: 'tiny muted' }, 'Hard rules are never broken. Family groups, warmth for elders and wheelchair access are built in.'));
    for (const r of st.rules) {
      const a = guestById(r.a), b = guestById(r.b);
      if (!a || !b) continue;
      const ta = tableOf(a.id), tb = tableOf(b.id);
      const ok = r.type === 'apart' ? (!ta || !tb || ta !== tb) : (ta && ta === tb);
      pad.append(h('div', { class: 'card', style: 'padding:10px' },
        h('div', { class: 'row' }, h('span', { class: 'chip ' + (r.type === 'apart' ? 'pin' : 'late') }, ic(r.type === 'apart' ? 'split' : 'link', 13), r.type === 'apart' ? 'Keep apart' : 'Seat together'), h('div', { class: 'grow' }),
          st.plan ? h('span', { class: 'tiny', style: `color:${ok ? 'var(--green)' : 'var(--warm)'}` }, ok ? 'Satisfied' : 'Broken') : null,
          h('button', { class: 'ghost tiny', onclick: () => { st.rules = st.rules.filter(x => x !== r); st.dirty = true; render(); } }, ic('x', 15))),
        h('div', { style: 'margin-top:6px;font-weight:600' }, `${a.name}`), h('div', { class: 'tiny muted' }, r.type === 'apart' ? 'and' : 'with'),
        h('div', { style: 'font-weight:600' }, `${b.name}`),
        r.note ? h('div', { class: 'tiny muted', style: 'margin-top:4px' }, r.note) : null));
    }
    // add rule
    const opts = () => st.guests.map(g => h('option', { value: g.id }, g.name));
    const selA = h('select', {}, opts()), selB = h('select', {}, opts()), selT = h('select', {}, h('option', { value: 'apart' }, 'Keep apart'), h('option', { value: 'together' }, 'Seat together'));
    pad.append(h('div', { class: 'card', style: 'padding:10px;display:flex;flex-direction:column;gap:6px' }, h('b', {}, 'Add a rule'), selT, selA, selB,
      h('button', { onclick: () => { if (selA.value === selB.value) return toast('Pick two different guests.'); st.rules.push({ id: 'r' + Date.now(), type: selT.value, a: selA.value, b: selB.value }); st.dirty = true; render(); } }, 'Add rule'),
      h('button', { class: 'ghost', onclick: openSmartRules }, ic('msg'), 'Or paste a family message…')));
    side.append(pad);
  }

  // ---------------- canvas ----------------
  let heatCache = { key: '', url: '' };
  function heatImage() {
    const key = JSON.stringify([st.venue.heaters, st.venue.doors, st.venue.w, st.venue.h]);
    if (heatCache.key === key) return heatCache.url;
    const res = 4, W = st.venue.w * res, H = st.venue.h * res;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const w = SV.warmthAt(st.venue, (x + .5) / res, (y + .5) / res);
      const i = (y * W + x) * 4;
      // blue (0) -> ivory (0.5) -> red (1)
      let r, g, b, a;
      if (w < 0.5) { const t = w / 0.5; r = 58 + (250 - 58) * t; g = 118 + (246 - 118) * t; b = 236 + (238 - 236) * t; a = 25 + 185 * (1 - t); }
      else { const t = (w - 0.5) / 0.5; r = 250 - (250 - 235) * t; g = 246 - (246 - 72) * t; b = 238 - (238 - 38) * t; a = 25 + 205 * t; }
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    heatCache = { key, url: c.toDataURL() };
    return heatCache.url;
  }

  function renderCanvas() {
    const svg = $('#canvas'); if (!svg) return; const v = st.venue;
    {
      // Fit the venue (plus a thin label margin) into the free area between the toolbars, then apply zoom.
      const cw = svg.clientWidth || 1000, ch = svg.clientHeight || 700;
      const pad = { t: st.sideOpen === true || cw < 1100 ? 108 : 62, b: 72, l: 18, r: 70 };
      const bx0 = -1.15, by0 = -.35, bw = v.w + 2.3, bh = v.h + 1.55;
      const k = st.view && st.view.k || 1;
      const s = Math.max(1, Math.min((cw - pad.l - pad.r) / bw, (ch - pad.t - pad.b) / bh)) * k;
      const cx = (st.view && st.view.cx != null) ? st.view.cx : bx0 + bw / 2, cy = (st.view && st.view.cy != null) ? st.view.cy : by0 + bh / 2;
      const ax = (pad.l + cw - pad.r) / 2, ay = (pad.t + ch - pad.b) / 2;
      svg.setAttribute('viewBox', `${cx - ax / s} ${cy - ay / s} ${cw / s} ${ch / s}`);
      const zp = $('#zoomPct'); if (zp) zp.textContent = Math.round(k * 100) + '%';
    }
    svg.innerHTML = '';
    const defs = sv('defs', {},
      sv('marker', { id: 'arr', viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '4', markerHeight: '4', orient: 'auto-start-reverse' }, sv('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#F2A33A' })),
      sv('filter', { id: 'sh', x: '-20%', y: '-20%', width: '140%', height: '140%' }, sv('feDropShadow', { dx: '0', dy: '.06', stdDeviation: '.08', 'flood-color': '#3a2a1a', 'flood-opacity': '.18' }))
    );
    svg.append(defs);
    svg.append(sv('rect', { x: 0, y: 0, width: v.w, height: v.h, rx: .5, fill: '#FFFFFF', stroke: '#E4DFD6', 'stroke-width': .05 }));
    if (st.heat) svg.append(sv('image', { href: heatImage(), x: 0, y: 0, width: v.w, height: v.h, preserveAspectRatio: 'none', style: 'image-rendering:auto' }));
    const zone = (z, fill, txtFill, strk) => z && svg.append(sv('g', { opacity: .95 }, sv('rect', { x: z.x, y: z.y, width: z.w, height: z.h, rx: .2, fill, stroke: strk || 'rgba(0,0,0,.15)', 'stroke-width': .05 }),
      sv('text', { x: z.x + z.w / 2, y: z.y + z.h / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': .5, fill: txtFill, 'font-weight': 700, transform: z.h > z.w * 1.6 ? `rotate(-90 ${z.x + z.w / 2} ${z.y + z.h / 2})` : null }, z.name)));
    zone(v.stage, '#E6E0FA', '#4B3C8C', '#B9A8F0'); zone(v.dance, '#FCE7CF', '#7A4A12', '#F0C998'); zone(v.buffet, '#D9F2F6', '#1F6670', '#94D3DD');
    // doors / draught
    for (const d of v.doors) {
      const g = sv('g', {});
      g.append(sv('circle', { cx: d.x, cy: d.y, r: .55, fill: '#E5EEFD', stroke: '#5A8CE6', 'stroke-width': .08 }));
      g.append(IC.glyph('door', d.x, d.y, .62, '#3d6fd0', 2.2));
      const lbl = `${d.name} · draught`;
      if (d.x >= v.w - .01) g.append(sv('text', { x: v.w + .8, y: d.y, 'text-anchor': 'middle', 'font-size': .34, fill: '#4A78D0', 'font-weight': 600, transform: `rotate(90 ${v.w + .8} ${d.y})` }, lbl));
      else if (d.x <= .01) g.append(sv('text', { x: -.8, y: d.y, 'text-anchor': 'middle', 'font-size': .34, fill: '#4A78D0', 'font-weight': 600, transform: `rotate(-90 -.8 ${d.y})` }, lbl));
      svg.append(g);
    }
    // move arrows
    const movesByPair = new Map();
    for (const m of st.moves) { const k = m.from + '>' + m.to; movesByPair.set(k, (movesByPair.get(k) || 0) + 1); }
    for (const [k, n] of movesByPair) {
      const [a, b] = k.split('>').map(tableById); if (!a || !b) continue;
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      const cx = mx - dy / L * Math.min(2.5, L * .25), cy = my + dx / L * Math.min(2.5, L * .25);
      const sx = a.x + dx / L * 1.4, sy = a.y + dy / L * 1.4, ex = b.x - dx / L * 1.5, ey = b.y - dy / L * 1.5;
      svg.append(sv('path', { class: 'arrowpath', d: `M${sx},${sy} Q${cx},${cy} ${ex},${ey}`, 'marker-end': 'url(#arr)' }));
      svg.append(sv('g', {}, sv('rect', { x: cx - .95, y: cy - .3, width: 1.9, height: .6, rx: .3, fill: '#F2A33A' }), sv('text', { x: cx, y: cy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': .36, fill: '#fff', 'font-weight': 700 }, `${n} moved`)));
    }
    // tables
    const stats = SV.computeVenueStats(v);
    const occ = new Map();
    if (st.plan) for (const [gid, a] of Object.entries(st.plan.assignments)) { if (!occ.has(a.tableId)) occ.set(a.tableId, []); occ.get(a.tableId).push([gid, a.seat]); }
    const movedSet = new Set(st.moves.map(m => m.guestId)), addedSet = new Set(st.added);
    for (const t of v.tables) {
      if (t.disabled) continue;
      const sel = st.sel && st.sel.type === 'table' && st.sel.id === t.id;
      const g = sv('g', { class: 'tbl' + (sel ? ' sel' : ''), 'data-table': t.id });
      const seats = SV.tableSeatPositions(t);
      const bySeat = new Map((occ.get(t.id) || []).map(([gid, s]) => [s, gid]));
      if (t.shape === 'rect') g.append(sv('rect', { class: 'top', x: t.x - t.w / 2, y: t.y - t.h / 2, width: t.w, height: t.h, rx: .12, filter: 'url(#sh)', 'data-drag': t.id }));
      else g.append(sv('circle', { class: 'top', cx: t.x, cy: t.y, r: t.r, filter: 'url(#sh)', 'data-drag': t.id }));
      seats.forEach((p, i) => {
        const gid = bySeat.get(i); const gu = gid && guestById(gid);
        if (t.accessible && i === 0 && !gu) { g.append(IC.glyph('wheel', p.x, p.y, .5, '#7B5CD6', 2.2)); return; }
        const cls = 'seat' + (gu ? '' : ' empty') + (gu && movedSet.has(gid) ? ' moved' : '') + (gu && addedSet.has(gid) ? ' added' : '') + (gu && st.sel && st.sel.type === 'guest' && st.sel.id === gid ? ' gsel' : '');
        const big = st.names === 'initials';
        const sz = .5, ang = t.shape === 'rect' ? 0 : Math.atan2(p.y - t.y, p.x - t.x) * 180 / Math.PI + 90;
        const c = sv('rect', { class: cls, x: p.x - sz / 2, y: p.y - sz / 2, width: sz, height: sz, rx: .12, transform: `rotate(${ang} ${p.x} ${p.y})`, fill: gu ? guestColor(gu) : '#DEDBD5', 'data-guest': gid || null });
        if (gu) {
          c.append(sv('title', {}, `${gu.name}${gu.wheelchair ? ' · wheelchair' : ''}${gu.age === 'elder' ? ' · elder' : ''}`));
          c.addEventListener('pointerdown', e => { e.stopPropagation(); st.sel = { type: 'guest', id: gid }; render(); });
        }
        g.append(c);
        if (gu && (movedSet.has(gid) || addedSet.has(gid))) g.append(sv('circle', { class: 'pulse' + (addedSet.has(gid) ? ' add' : ''), cx: p.x, cy: p.y, r: .35 }));
        if (gu && gu.wheelchair) g.append(IC.glyph('wheel', p.x, p.y, .36, '#fff', 2.6));
        else if (!gu) { const tx = sv('text', { x: p.x, y: p.y + .065, 'text-anchor': 'middle', 'font-size': .18, 'font-weight': 600, fill: '#6b6760', 'pointer-events': 'none', 'font-family': 'Inter, sans-serif' }); tx.textContent = i + 1; g.append(tx); }
        else if (gu && big) { const tx = sv('text', { x: p.x, y: p.y + .075, 'text-anchor': 'middle', 'font-size': .21, 'font-weight': 700, fill: '#fff', 'pointer-events': 'none', 'font-family': 'Inter, sans-serif' }); tx.textContent = initials(gu.name); g.append(tx); }
      });
      const n = (occ.get(t.id) || []).length;
      g.append(sv('text', { class: 'label', x: t.x, y: t.y - (t.shape === 'rect' || (st.view.k || 1) < 1.5 ? 0 : .12) }, t.name));
      if (t.shape !== 'rect' && (st.view.k || 1) >= 1.5) g.append(sv('text', { class: 'sub', x: t.x, y: t.y + .34 }, `${n}/${t.seats} · ${Math.round(stats[t.id].warmth * 100)}%`));
      g.addEventListener('dragover', e => { e.preventDefault(); g.classList.add('drop'); });
      g.addEventListener('dragleave', () => g.classList.remove('drop'));
      g.addEventListener('drop', e => { e.preventDefault(); g.classList.remove('drop'); const d = e.dataTransfer.getData('text/plain'); if (d.startsWith('guest:')) assignManual(d.slice(6), t.id); });
      svg.append(g);
    }
    // heaters on top
    for (const ht of v.heaters) {
      const sel = st.sel && st.sel.type === 'heater' && st.sel.id === ht.id;
      const g = sv('g', { 'data-heater': ht.id, style: 'cursor:pointer' });
      if (ht.on !== false) g.append(sv('circle', { cx: ht.x, cy: ht.y, r: .62, fill: 'rgba(232,85,58,.18)' }));
      g.append(sv('circle', { cx: ht.x, cy: ht.y, r: .36, fill: ht.on === false ? '#ddd' : '#fff', stroke: sel ? '#8E1B3A' : ht.on === false ? '#999' : '#E8553A', 'stroke-width': sel ? .1 : .06, 'data-drag-heater': ht.id }));
      g.append(IC.glyph('flame', ht.x, ht.y, .5, ht.on === false ? '#aaa' : '#E8553A', 2.4));
      if (ht.on === false) g.append(sv('path', { d: `M${ht.x - .3},${ht.y - .3} L${ht.x + .3},${ht.y + .3}`, stroke: '#c0392b', 'stroke-width': .08, 'pointer-events': 'none' }));
      svg.append(g);
    }
    // entrance
    const e = v.entrance;
    svg.append(sv('g', {}, sv('rect', { x: e.x - 1.4, y: v.h - .1, width: 2.8, height: .45, rx: .15, fill: '#F07050' }), sv('text', { x: e.x, y: v.h + .8, 'text-anchor': 'middle', 'font-size': .38, fill: '#C2412D', 'font-weight': 700 }, `${e.name || 'Main entrance'} · QR standee · draught`)));
  }

  // canvas interactions: drag tables & heaters, select
  function bindCanvas() {
    const svg = $('#canvas');
    let drag = null;
    const toVenue = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    svg.addEventListener('pointerdown', e => {
      const tEl = e.target.closest('[data-drag]'), hEl = e.target.closest('[data-drag-heater]');
      const p = toVenue(e);
      if (tEl) { const t = tableById(tEl.getAttribute('data-drag')); drag = { kind: 'table', obj: t, dx: p.x - t.x, dy: p.y - t.y, moved: false }; st.sel = { type: 'table', id: t.id }; render(); }
      else if (hEl) { const ht = st.venue.heaters.find(x => x.id === hEl.getAttribute('data-drag-heater')); drag = { kind: 'heater', obj: ht, dx: p.x - ht.x, dy: p.y - ht.y, moved: false }; st.sel = { type: 'heater', id: ht.id }; render(); }
      else if (!e.target.closest('[data-guest]')) { drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, moved: false, cx: st.view.cx ?? st.venue.w / 2, cy: st.view.cy ?? (st.venue.h + 1.55) / 2 - .35 }; svg.classList.add('panning'); }
      if (drag) svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', e => {
      if (!drag) return;
      if (drag.kind === 'pan') {
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
        if (drag.moved && st.view.k > 1) { const sc = svg.viewBox.baseVal.width / svg.clientWidth; st.view.cx = drag.cx - dx * sc; st.view.cy = drag.cy - dy * sc; renderCanvas(); }
        return;
      }
      const p = toVenue(e);
      const nx = Math.round((p.x - drag.dx) * 10) / 10, ny = Math.round((p.y - drag.dy) * 10) / 10;
      if (Math.abs(nx - drag.obj.x) + Math.abs(ny - drag.obj.y) > .05) { drag.obj.x = Math.max(.6, Math.min(st.venue.w - .6, nx)); drag.obj.y = Math.max(.6, Math.min(st.venue.h - .6, ny)); drag.moved = true; renderCanvas(); }
    });
    svg.addEventListener('pointerup', () => {
      svg.classList.remove('panning');
      if (drag && drag.kind === 'pan' && !drag.moved && st.sel) { st.sel = null; render(); }
      else if (drag && drag.kind !== 'pan' && drag.moved) { st.dirty = true; render(); }
      drag = null;
    });
    svg.addEventListener('wheel', e => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, toVenue(e)); }, { passive: false });
  }

  // ---------------- right panel ----------------
  let pipeState = null;
  function renderRight() {
    const R = $('#right'); if (!R) return; R.innerHTML = '';
    renderStatus();
    const show = st.sel || st.showCheck;
    R.classList.toggle('hidden', !show);
    if (!show) return;
    if (st.sel) {
      if (st.sel.type === 'guest') R.append(guestInspector(guestById(st.sel.id)));
      else if (st.sel.type === 'table') R.append(tableInspector(tableById(st.sel.id)));
      else if (st.sel.type === 'heater') R.append(heaterInspector(st.venue.heaters.find(x => x.id === st.sel.id)));
      return;
    }
    R.append(h('div', { class: 'dhead' }, h('b', {}, 'Plan check'), h('button', { class: 'ghost', title: 'Close', onclick: () => { st.showCheck = false; renderRight(); } }, ic('x', 15))));
    const m = metricsNow();
    const row = (ok, label, val, tip) => h('div', { class: 'chk ' + (ok ? 'ok' : 'bad'), title: tip || '' }, h('span', { class: 'ci' }, ic(ok ? 'check' : 'x', 13)), h('span', { class: 'grow' }, label), h('b', {}, val));
    if (m) {
      const apart = st.rules.filter(r => r.type === 'apart'), apartOk = apart.filter(r => { const a = tableOf(r.a), b = tableOf(r.b); return !a || !b || a !== b; }).length;
      R.append(h('div', { class: 'card' }, h('h4', {}, 'This plan', h('span', { class: 'chip' }, `version ${st.cur + 1}`)),
        h('div', { class: 'chks' },
          row(m.seated === m.total, 'Everyone has a seat', `${m.seated}/${m.total}`, `${m.seats} chairs in total`),
          row(m.eldersWarm === m.elders, 'Elders in warm seats', `${m.eldersWarm}/${m.elders}`, 'Away from doors, near heaters'),
          row(m.intact === m.parties, 'Families sitting together', `${m.intact}/${m.parties}`),
          row(m.wcOk === m.wc, 'Wheelchairs at clear tables', `${m.wcOk}/${m.wc}`),
          apart.length ? row(apartOk === apart.length, 'Keep-apart rules kept', `${apartOk}/${apart.length}`, 'See the Rules tab') : null),
        m.hardList.length ? h('ul', { class: 'why', style: 'margin-top:8px' }, m.hardList.slice(0, 4).map(x => h('li', { class: 'warn' }, ic('split', 16), h('span', {}, x)))) : null));
    } else {
      R.append(h('div', { class: 'card' }, h('h4', {}, 'Ready to seat'),
        h('div', { class: 'chks' },
          row(true, 'Guests', st.guests.length), row(true, 'Tables', st.venue.tables.length), row(true, 'Chairs', st.venue.tables.reduce((a, t) => a + t.seats, 0)), row(true, 'Heaters', st.venue.heaters.filter(x => x.on !== false).length), row(true, 'Family rules', st.rules.length))));
    }
    R.append(h('div', { class: 'card legend2' }, h('h4', {}, 'Colours on the plan'),
      h('div', { class: 'lg' }, [['Elder', COLORS.elder], ['Wheelchair', COLORS.wc], ['Child', COLORS.child], ['Adult', COLORS.adult]].map(([l, c]) => h('span', {}, h('i', { style: `background:${c}` }), l)),
        h('span', {}, h('i', { style: 'background:linear-gradient(90deg,#5A8CE6,#fff,#F07050)' }), 'Cold → warm'))));
    // how it was solved (collapsed) — AWS pipeline
    const stages = pipeState || [];
    const running = stages.some(x => x.s === 'run');
    const total = stages.reduce((a, x) => a + (x.ms || 0), 0);
    const det = h('details', { class: 'card pipecard', open: running || st.pipeOpen || null, ontoggle: e => { if (!running) st.pipeOpen = e.target.open; } }, h('summary', {}, h('span', {}, 'How it was solved'), h('span', { class: 'muted tiny' }, stages.length ? (running ? 'working…' : `${st.lastMs != null ? st.lastMs : total} ms`) : (CFG.apiBase ? 'on AWS' : 'in your browser'))),
      h('div', { class: 'pipe', style: 'margin-top:8px' }, (stages.length ? stages : PIPE.map(p => ({ ...p, s: '' }))).map(x => h('div', { class: 'stage ' + (x.s || '') }, h('span', { class: 'ic' }, x.s === 'done' ? ic('check', 11) : ''), h('span', {}, x.name), h('span', { class: 'svc' }, x.ms ? x.ms + ' ms' : x.svc)))),
      h('p', { class: 'muted tiny', style: 'margin:8px 0 0' }, CFG.apiBase ? 'Runs as an AWS Step Functions workflow.' : 'Running in your browser with the same code that runs on AWS Lambda.'));
    R.append(det);
    if (st.versions.length > 1) R.append(h('details', { class: 'card pipecard', open: st.histOpen || null, ontoggle: e => { st.histOpen = e.target.open; } }, h('summary', {}, h('span', {}, 'History'), h('span', { class: 'muted tiny' }, `${st.versions.length} versions`)),
      h('div', { class: 'versions', style: 'margin-top:8px' }, st.versions.map((v, i) => h('div', { class: i === st.cur ? 'cur' : '', onclick: () => restoreVersion(i), title: 'Go back to this version' }, h('span', {}, `${i + 1}. ${v.label}`), h('span', { class: 'muted' }, v.moved != null ? `${v.moved} moved` : ''))))));
  }
  function guestInspector(g) {
    if (!g) return h('div');
    st.showCheck = false;
    const a = st.plan && st.plan.assignments[g.id]; const t = a && tableById(a.tableId);
    const why = a ? SV.explainGuest(input(), Object.assign({}, st.plan, { moves: st.moves }), g.id) : [];
    const tog = (label, key) => h('label', { class: 'toggle' }, label, h('input', { type: 'checkbox', checked: key === 'elder' ? g.age === 'elder' : !!g[key], onchange: e => { if (key === 'elder') g.age = e.target.checked ? 'elder' : 'adult'; else g[key] = e.target.checked; st.dirty = true; render(); } }));
    return h('div', { class: 'card' }, h('h4', {}, 'Guest', h('button', { class: 'ghost tiny', onclick: () => { st.sel = null; render(); } }, ic('x', 15))),
      h('div', { style: 'font-size:16px;font-weight:700;margin-bottom:4px' }, g.name),
      h('div', { class: 'row', style: 'flex-wrap:wrap;gap:5px;margin-bottom:10px' },
        h('span', { class: 'chip' }, g.side === 'groom' ? "Groom's side" : "Bride's side"),
        g.age === 'elder' ? h('span', { class: 'chip elder' }, 'Elder') : null, g.age === 'child' ? h('span', { class: 'chip child' }, 'Child') : null,
        g.wheelchair ? h('span', { class: 'chip wc' }, ic('wheel', 12), 'Wheelchair') : null, g.late ? h('span', { class: 'chip late' }, 'Late RSVP') : null),
      t ? h('div', { class: 'row', style: 'margin-bottom:10px' }, h('div', { style: 'font-size:26px;font-weight:800;color:var(--coral2)' }, t.name), h('div', { class: 'muted' }, `seat ${a.seat + 1}`), h('div', { class: 'grow' }), g.pinned ? h('span', { class: 'chip pin' }, ic('tack', 12), 'pinned') : null) : h('div', { class: 'muted', style: 'margin-bottom:10px' }, 'Not seated yet'),
      why.length ? h('div', {}, h('div', { class: 'whyh' }, 'Why here?'), h('ul', { class: 'why' }, why.map(w => { const t = IC.tagLine(w); return h('li', { class: t.tone }, ic(t.icon, 16), h('span', {}, t.text)); }))) : null,
      h('div', { style: 'margin-top:10px' }, tog('Elder (needs warmth)', 'elder'), tog('Uses a wheelchair', 'wheelchair'), tog('Pinned to this table', 'pinned')),
      h('div', { class: 'row', style: 'margin-top:10px;flex-wrap:wrap' },
        a ? h('button', { class: 'primary', onclick: () => previewGuest(g) }, ic('phone'), 'Guest phone view') : null,
        a ? h('button', { onclick: () => showOneQr(g) }, ic('qr'), 'QR') : null,
        a ? h('button', { class: 'ghost', onclick: () => { delete st.plan.assignments[g.id]; g.pinned = false; render(); } }, 'Unseat') : null));
  }
  function tableInspector(t) {
    if (!t) return h('div');
    const s = SV.computeVenueStats(st.venue)[t.id];
    const mem = st.plan ? Object.entries(st.plan.assignments).filter(([, a]) => a.tableId === t.id).sort((x, y) => x[1].seat - y[1].seat) : [];
    return h('div', { class: 'card' }, h('h4', {}, 'Table', h('button', { class: 'ghost tiny', onclick: () => { st.sel = null; render(); } }, ic('x', 15))),
      h('div', { class: 'row', style: 'margin-bottom:8px' }, h('input', { value: t.name, style: 'font-weight:700;font-size:16px', onchange: e => { t.name = e.target.value; render(); } })),
      h('div', { class: 'kv' },
        h('span', {}, 'Warmth'), h('b', { style: `color:${s.warmth >= .6 ? 'var(--warm)' : s.warmth < .45 ? 'var(--cold)' : 'inherit'}` }, `${Math.round(s.warmth * 100)}%${s.heater ? ` · ${s.heater.dist.toFixed(1)} m to ${s.heater.item.name}` : ''}`),
        h('span', {}, 'Draught'), h('b', {}, s.door ? `${s.door.dist.toFixed(1)} m to ${s.door.item.name}` : '—'),
        h('span', {}, 'Seats'), h('input', { type: 'number', min: 2, max: 14, value: t.seats, onchange: e => { t.seats = Math.max(2, Math.min(14, +e.target.value || t.seats)); st.dirty = true; render(); } })),
      h('label', { class: 'toggle', style: 'margin-top:6px' }, 'Wheelchair-clear (chair removed, wide aisle)', h('input', { type: 'checkbox', checked: !!t.accessible, onchange: e => { t.accessible = e.target.checked; st.dirty = true; render(); } })),
      h('div', { class: 'tiny muted', style: 'margin:10px 0 4px;font-weight:600' }, `Seated ${mem.length} of ${t.seats}`),
      h('div', { class: 'seatlist' }, mem.map(([gid, a]) => { const g = guestById(gid); return g ? h('div', { onclick: () => { st.sel = { type: 'guest', id: gid }; render(); } }, h('span', { class: 'muted tiny', style: 'width:18px' }, a.seat + 1), h('span', { class: 'dot', style: `width:8px;height:8px;border-radius:50%;background:${guestColor(g)}` }), h('span', {}, g.name)) : null; })),
      h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'ghost', style: 'color:var(--warm)', onclick: () => removeTable(t) }, 'Remove table')));
  }
  function heaterInspector(ht) {
    if (!ht) return h('div');
    return h('div', { class: 'card' }, h('h4', {}, 'Heater', h('button', { class: 'ghost tiny', onclick: () => { st.sel = null; render(); } }, ic('x', 15))),
      h('div', { style: 'font-size:16px;font-weight:700;margin-bottom:8px' }, ht.name),
      h('label', { class: 'toggle' }, 'Working', h('input', { type: 'checkbox', checked: ht.on !== false, onchange: e => { ht.on = e.target.checked; st.dirty = true; render(); } })),
      h('div', { class: 'tiny muted', style: 'margin:6px 0' }, 'Drag the heater on the map to move it. Untick "Working" if it fails, then update the plan.'),
      h('div', { class: 'row' }, h('button', { class: 'ghost', style: 'color:var(--warm)', onclick: () => { st.venue.heaters = st.venue.heaters.filter(x => x !== ht); st.sel = null; st.dirty = true; render(); } }, 'Remove')));
  }

  // ======================================================================
  //  ACTIONS
  // ======================================================================
  const PIPE = [
    { key: 'validate', name: 'Validate guests & rules', svc: 'Lambda' },
    { key: 'solve', name: 'Solve: seat families', svc: 'Step Functions' },
    { key: 'improve', name: 'Improve: warmth & rules', svc: 'Lambda' },
    { key: 'explain', name: 'Explain every seat', svc: 'Lambda' },
    { key: 'publish', name: 'Save version & guest links', svc: 'DynamoDB + S3' }
  ];
  async function runPipeline(work) {
    pipeState = PIPE.map(p => ({ ...p, s: '' }));
    const total = { ms: 0 };
    const step = async (i, fn, minDelay = 260) => {
      pipeState[i].s = 'run'; renderStatus(); if (st.showCheck) renderRight();
      const t0 = performance.now(); const out = await fn(); const ms = Math.round(performance.now() - t0);
      await sleep(Math.max(0, minDelay - ms));
      pipeState[i].s = 'done'; pipeState[i].ms = ms; total.ms += ms; renderStatus(); if (st.showCheck) renderRight();
      return out;
    };
    await step(0, () => { const issues = []; if (st.guests.length > st.venue.tables.reduce((a, t) => a + (t.disabled ? 0 : t.seats), 0)) issues.push('More guests than chairs — add tables.'); return issues; });
    let plan;
    if (CFG.apiBase) plan = await step(1, () => remote(work.kind, work.payload));
    else plan = await step(1, () => work.run());
    await step(2, () => null, 220);
    await step(3, () => null, 200);
    await step(4, () => null, 220);
    return { plan, ms: total.ms };
  }
  async function remote(kind, payload) {
    const res = await fetch(CFG.apiBase + (kind === 'solve' ? '/solve' : '/replan'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
    if (!res.ok) throw new Error('API ' + res.status);
    return res.json();
  }
  function commit(plan, label, ms) {
    st.plan = { assignments: plan.assignments };
    st.moves = plan.moves || []; st.added = plan.added || [];
    st.lastMs = plan.metrics && plan.metrics.ms != null ? plan.metrics.ms : ms;
    st.versions = st.versions.slice(0, st.cur + 1);
    st.versions.push({ label, plan: st.plan, moves: st.moves, added: st.added, moved: plan.moves ? plan.moves.length : null, at: Date.now(), heaters: st.venue.heaters.map(x => x.on !== false) });
    st.cur = st.versions.length - 1;
    st.dirty = false;
  }
  async function doSolve() {
    if (!st.plan && st.sideOpen) setSide(false);
    st.sel = null;
    const { plan, ms } = await runPipeline({ kind: 'solve', payload: input(), run: () => SV.solve(input()) });
    commit(plan, 'Auto-seat', ms);
    render();
    const m = plan.metrics;
    toast(`<b>All ${m.seated} guests seated in ${m.ms} ms.</b><br>${m.eldersWarm}/${m.elders} elders in warm seats · ${m.intact}/${m.parties} families together${st.rules.some(r => r.type === 'apart') ? ' · keep-apart rules kept' : ''}. Click any chair to see why.`);
  }
  async function doReplan(label) {
    if (!st.plan) return doSolve();
    const prev = { assignments: st.plan.assignments };
    const { plan, ms } = await runPipeline({ kind: 'replan', payload: { ...input(), prevPlan: prev }, run: () => SV.replan(input(), prev) });
    commit(plan, typeof label === 'string' ? label : 'Re-plan', ms);
    render();
    return plan;
  }
  function assignManual(gid, tid) {
    const t = tableById(tid); const g = guestById(gid);
    if (!st.plan) st.plan = { assignments: {} };
    const taken = new Set(Object.entries(st.plan.assignments).filter(([id, a]) => a.tableId === tid && id !== gid).map(([, a]) => a.seat));
    if (taken.size >= t.seats) return toast(`<b>${t.name} is full.</b> Unseat someone first, or let the solver make room with Re-plan.`);
    let s = 0; while (taken.has(s)) s++;
    st.plan.assignments[gid] = { tableId: tid, seat: s };
    g.pinned = true; st.sel = { type: 'guest', id: gid }; st.dirty = true;
    render();
    toast(`<b>${esc(g.name)}</b> pinned to ${t.name}. The solver will keep them there.`);
  }
  function addTable(shape) {
    const ids = st.venue.tables.map(t => +t.id.slice(1)).filter(n => !isNaN(n));
    const n = Math.max(0, ...ids) + 1;
    const t = shape === 'rect' ? { id: 't' + n, name: 'T' + n, x: st.venue.w / 2, y: 4.8, shape: 'rect', w: 3, h: .9, seats: 8, accessible: false } : { id: 't' + n, name: 'T' + n, x: st.venue.w / 2, y: 4.8, shape: 'round', r: .85, seats: 10, accessible: false };
    st.venue.tables.push(t); st.sel = { type: 'table', id: t.id }; st.dirty = true; render();
    toast(`Added <b>${t.name}</b>. Drag it into place.`);
  }
  function removeTable(t) {
    st.venue.tables = st.venue.tables.filter(x => x !== t);
    st.sel = null; st.dirty = true; render();
    toast(`Removed ${t.name}. Its guests will be re-seated with minimal moves when you re-plan.`);
  }
  function addHeater() {
    const n = st.venue.heaters.length + 1;
    const ht = { id: 'h' + Date.now(), name: 'Heater ' + n, x: st.venue.w / 2, y: st.venue.h / 2, on: true };
    st.venue.heaters.push(ht); st.sel = { type: 'heater', id: ht.id }; st.dirty = true; render();
  }
  function restoreVersion(i) {
    const v = st.versions[i]; if (!v) return;
    st.plan = v.plan; st.moves = v.moves || []; st.added = v.added || []; st.cur = i;
    if (v.heaters) v.heaters.forEach((on, k) => { if (st.venue.heaters[k]) st.venue.heaters[k].on = on; });
    render(); toast(`Showing plan v${i + 1}: ${esc(v.label)}`);
  }

  // ---------------- modals ----------------
  function modal(title, body, actions) {
    const bg = h('div', { class: 'modal-bg', onclick: e => { if (e.target === bg) close(); } });
    const close = () => bg.remove();
    bg.append(h('div', { class: 'modal' }, h('header', {}, h('h3', {}, title), h('button', { class: 'ghost', onclick: close }, ic('x', 15))), h('div', { class: 'body' }, body), actions ? h('footer', {}, actions(close)) : null));
    document.body.append(bg);
    return close;
  }
  let toastT;
  function toast(html, ms = 5500) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const t = h('div', { class: 'toast', html }); document.body.append(t);
    clearTimeout(toastT); toastT = setTimeout(() => t.remove(), ms);
  }

  function openLateRsvp() {
    if (!st.plan) return toast('Seat everyone first with <b>Auto-seat</b>, then try a late RSVP.');
    const startId = 10000 + st.guests.filter(g => g.late).length * 10;
    const fam = st.guests.some(g => g.party === 'p-late-gupta') ? DT.lateFamily(startId).map(g => ({ ...g, name: g.name.replace('Gupta', 'Bhalla'), party: 'p-late-' + startId })) : DT.lateFamily(startId);
    const rows = fam.map(g => ({ ...g }));
    const grid = h('div', { class: 'lategrid' }, h('b', {}, 'Name'), h('b', {}, 'Age'), h('b', {}, 'Wheelchair'), h('b', {}, ''));
    const draw = () => {
      grid.querySelectorAll('.r').forEach(x => x.remove());
      rows.forEach((g, i) => {
        grid.append(h('input', { class: 'r', value: g.name, oninput: e => g.name = e.target.value }));
        const sel = h('select', { class: 'r', onchange: e => g.age = e.target.value }, ['elder', 'adult', 'child'].map(a => h('option', { value: a, selected: g.age === a }, a)));
        grid.append(sel);
        grid.append(h('input', { class: 'r', type: 'checkbox', checked: g.wheelchair, style: 'width:auto', onchange: e => g.wheelchair = e.target.checked }));
        grid.append(h('button', { class: 'r ghost', onclick: () => { rows.splice(i, 1); draw(); } }, ic('x', 15)));
      });
    };
    draw();
    const msg = h('div', { class: 'bubble' }, h('span', { class: 'from' }, 'Bua ji · WhatsApp · 9:47 pm'), 'Beta, Nani ko bhi le aa rahe hain, hum 5 log honge 🙏 She\'s in a wheelchair now.');
    modal('Late RSVP', [msg, h('div', { class: 'tiny muted' }, `The ${rows[0].name.split(' ').slice(-2, -1)[0] || ''} family just confirmed. Mehfil will seat them together, give Nani a warm wheelchair-clear spot, and move as few people as possible.`), grid,
      h('button', { class: 'ghost', style: 'align-self:flex-start', onclick: () => { rows.push({ ...rows[rows.length - 1], id: 'g' + (Date.now() % 1e7), name: 'New guest', age: 'adult', wheelchair: false }); draw(); } }, '+ Add person')],
      close => [h('button', { onclick: close }, 'Cancel'), h('button', { class: 'primary', onclick: async () => {
        close();
        for (const g of rows) st.guests.push({ ...g, rsvp: 'yes', late: true, pinned: false });
        const before = { assignments: st.plan.assignments };
        const label = `Late RSVP: ${rows.length} guests`;
        const plan = await doReplan(label);
        const fresh = SV.solve(input(), { seed: 99 });
        let freshMoved = 0; for (const gid of Object.keys(before.assignments)) if (fresh.assignments[gid] && fresh.assignments[gid].tableId !== before.assignments[gid].tableId) freshMoved++;
        const lead = rows[0]; const lt = tableById(plan.assignments[lead.id].tableId);
        const ws = Math.round(SV.computeVenueStats(st.venue)[lt.id].warmth * 100);
        const pairs = [...new Set(plan.moves.map(m => `${tableById(m.from).name} → ${tableById(m.to).name}`))];
        st.filter = 'moved'; st.sel = null; render();
        toast(`<b>Seated all ${rows.length} together at ${lt.name}</b> (${ws}% warm${lt.accessible ? ', wheelchair-clear' : ''}).<br>Moved only <b>${plan.moves.length} guests</b> (${pairs.join(', ')}). A fresh solve would have moved <b>${freshMoved}</b>.`, 11000);
      } }, 'Seat them with minimal moves')]);
  }
  function openHeaterFail() {
    if (!st.plan) return toast('Seat everyone first with <b>Auto-seat</b>.');
    const on = st.venue.heaters.filter(x => x.on !== false);
    // pre-select a heater whose failure is worth showing: a few guests move, every elder ends up warm
    const eldersNear = ht => st.guests.filter(g => (g.age === 'elder' || g.wheelchair) && st.plan.assignments[g.id]).reduce((n, g) => { const t = tableById(st.plan.assignments[g.id].tableId); return n + (t && Math.hypot(t.x - ht.x, t.y - ht.y) < 3.2 ? 1 : 0); }, 0);
    let best = null, bestScore = -1;
    for (const ht of on) {
      const v = JSON.parse(JSON.stringify(st.venue)); v.heaters.find(x => x.id === ht.id).on = false;
      const r = SV.replan({ ...input(), venue: v }, { assignments: st.plan.assignments });
      const n = r.moves.length, warm = r.metrics.eldersWarm === r.metrics.elders && r.metrics.hard === 0;
      const score = warm && n >= 2 && n <= 8 ? 100 + n : warm && n > 0 ? 50 - n : 0;
      if (score > bestScore) { bestScore = score; best = ht; }
    }
    const sel = h('select', {}, on.map(x => h('option', { value: x.id, selected: best && x.id === best.id }, `${x.name}${eldersNear(x) ? ` (${eldersNear(x)} elders nearby)` : ''}`)));
    modal('A heater just failed', [h('div', { class: 'bubble call' }, h('span', { class: 'from' }, 'Caterer · call · 8:15 pm'), 'Sir, one heater has stopped working. The gas cylinder is finished and the new one is 40 minutes away.'),
      h('label', {}, h('div', { class: 'tiny muted', style: 'margin-bottom:4px' }, 'Which heater?'), sel),
      h('div', { class: 'tiny muted' }, 'Mehfil will recompute warmth for every table and move only the elders who are now in the cold, keeping their families with them.')],
      close => [h('button', { onclick: close }, 'Cancel'), h('button', { class: 'primary', onclick: async () => {
        close();
        const ht = st.venue.heaters.find(x => x.id === sel.value); ht.on = false;
        const plan = await doReplan(`${ht.name} failed`);
        const movedElders = plan.moves.filter(m => guestById(m.guestId).age === 'elder').length;
        st.filter = 'moved'; render();
        toast(`<b>${ht.name} is off.</b> Warmth recomputed for ${st.venue.tables.length} tables.<br>Moved <b>${plan.moves.length} guests</b> (${movedElders} ${movedElders === 1 ? 'elder' : 'elders'}, with their families) to warm tables. Everyone else keeps their seat. ${plan.metrics.eldersWarm}/${plan.metrics.elders} elders still warm.`, 11000);
      } }, 'Re-plan now')]);
  }
  // Natural-language rules. Production: Bedrock (Claude) behind /rules/parse. Demo: offline pattern parser.
  function parseRulesOffline(text) {
    const out = [];
    const norm = s => s.toLowerCase().replace(/[^a-z\u0900-\u097f ]/g, ' ').replace(/\s+/g, ' ').trim();
    const RELS = ['mama', 'chacha', 'bua', 'mausi', 'nani', 'nana', 'dadi', 'dadaji', 'dada', 'tau', 'tauji', 'chachi', 'mami', 'masi', 'fufa'];
    const find = frag => {
      const toks = norm(frag).split(' ').filter(t => t.length > 1 && !['ji', 'the', 'and', 'my', 'our', 'with', 'from', 'side'].includes(t));
      if (!toks.length) return null;
      let best = null, bs = 0;
      for (const g of st.guests) {
        const nm = norm(g.name + ' ' + (g.short || ''));
        let s = 0; for (const t of toks) if (nm.split(' ').includes(t)) s += RELS.includes(t) ? 1.5 : 2;
        if (s > bs) { bs = s; best = g; }
      }
      return bs >= 2 ? best : null;
    };
    for (const sent of text.split(/[\n.!?।]+/)) {
      let m;
      const s = sent.trim(); if (!s) continue;
      if ((m = s.match(/(?:keep|seat|put)\s+(.+?)\s+(?:and|&|aur)\s+(.+?)\s+(?:apart|separately|far|away)/i)) || (m = s.match(/(.+?)\s+(?:and|&|aur)\s+(.+?)\s+(?:should not|shouldn't|can't|cannot|must not|don't|do not|nahi)\s+(?:sit|be)/i)) || (m = s.match(/(?:don'?t|do not|never)\s+(?:seat|put)\s+(.+?)\s+(?:with|near|next to)\s+(.+)/i))) {
        const a = find(m[1]), b = find(m[2]); if (a && b && a !== b) out.push({ type: 'apart', a, b, src: s });
      } else if ((m = s.match(/(?:seat|put|keep)\s+(.+?)\s+(?:with|next to|together with|near)\s+(.+)/i)) || (m = s.match(/(.+?)\s+(?:and|&|aur)\s+(.+?)\s+(?:together|saath)/i))) {
        const a = find(m[1]), b = find(m[2]); if (a && b && a !== b) out.push({ type: 'together', a, b, src: s });
      }
      if ((m = s.match(/(.+?)\s+(?:uses|is in|needs|now uses|comes in)\s+(?:a\s+)?wheel ?chair/i))) { const a = find(m[1]); if (a) out.push({ type: 'wheelchair', a, src: s }); }
      if ((m = s.match(/(.+?)\s+(?:feels|gets|is always)\s+cold/i))) { const a = find(m[1]); if (a) out.push({ type: 'elder', a, src: s }); }
    }
    return out;
  }
  function openSmartRules() {
    const nm = g => g ? g.name.replace(/\s*\(.*\)/, '') : '';
    const elderNW = st.guests.find(g => g.age === 'elder' && !g.wheelchair && !g.short), adultX = st.guests.find(g => g.age === 'adult' && !g.short && g.side === 'groom');
    const sample = [st.guests.some(g => g.short === 'Ramesh Mama') ? 'Please keep Ramesh Mama and Suresh Chacha apart, they still have not settled the plot matter.' : '',
      elderNW ? `${nm(elderNW)} now uses a wheelchair.` : '', adultX ? `${nm(adultX)} feels cold easily.` : ''].filter(Boolean).join('\n');
    const ta = h('textarea', { rows: 5, placeholder: 'e.g. Keep Ramesh Mama and Suresh Chacha apart' }, sample);
    const res = h('div', { class: 'why' });
    let found = [];
    const parse = () => {
      found = parseRulesOffline(ta.value); res.innerHTML = '';
      if (!found.length) res.append(h('li', {}, 'No rules recognised. Try “keep X and Y apart” or “seat X with Y”.'));
      found.forEach(f => { f.ok = true; res.append(h('li', { class: 'row' }, h('input', { type: 'checkbox', checked: true, style: 'width:auto', onchange: e => f.ok = e.target.checked }),
        h('span', {}, f.type === 'apart' ? `Keep apart: ${f.a.name} and ${f.b.name}` : f.type === 'together' ? `Seat together: ${f.a.name} and ${f.b.name}` : f.type === 'wheelchair' ? `${f.a.name} uses a wheelchair` : `${f.a.name} needs a warm seat`))); });
    };
    modal('Smart rules from family messages', [
      h('div', { class: 'tiny muted', style: 'line-height:1.5' }, 'Paste messages from the family WhatsApp group. Mehfil turns them into rules you confirm, and the solver does the seating. ', h('b', {}, CFG.apiBase ? 'Parsed by Amazon Bedrock.' : 'Demo uses the offline parser; production calls Amazon Bedrock and falls back to this parser.')),
      ta, h('button', { style: 'align-self:flex-start', onclick: parse }, 'Read rules'), res],
      close => [h('button', { onclick: close }, 'Cancel'), h('button', { class: 'primary', onclick: () => {
        let n = 0;
        for (const f of found.filter(x => x.ok)) {
          if (f.type === 'apart' || f.type === 'together') { if (!st.rules.some(r => r.type === f.type && ((r.a === f.a.id && r.b === f.b.id) || (r.a === f.b.id && r.b === f.a.id)))) { st.rules.push({ id: 'r' + Date.now() + n, type: f.type, a: f.a.id, b: f.b.id, note: '“' + f.src + '”' }); n++; } }
          else if (f.type === 'wheelchair') { f.a.wheelchair = true; n++; } else if (f.type === 'elder') { f.a.age = 'elder'; n++; }
        }
        close(); st.dirty = true; st.tab = 'rules'; render(); toast(`Added <b>${n}</b> rule${n === 1 ? '' : 's'}. Hit <b>Re-plan</b> to apply them with minimal moves.`);
      } }, 'Add confirmed rules')]);
    parse();
  }
  function openAddGuest() {
    const name = h('input', { placeholder: 'Full name' });
    const age = h('select', {}, h('option', { value: 'adult' }, 'Adult'), h('option', { value: 'elder' }, 'Elder'), h('option', { value: 'child' }, 'Child'));
    const side = h('select', {}, h('option', { value: 'bride' }, "Bride's side"), h('option', { value: 'groom' }, "Groom's side"));
    const wc = h('input', { type: 'checkbox', style: 'width:auto' });
    modal('Add guest', [name, h('div', { class: 'row' }, age, side), h('label', { class: 'row' }, wc, 'Uses a wheelchair')],
      close => [h('button', { onclick: close }, 'Cancel'), h('button', { class: 'primary', onclick: () => {
        if (!name.value.trim()) return;
        const id = 'g' + Date.now();
        st.guests.push({ id, name: name.value.trim(), party: 'p' + id, side: side.value, age: age.value, wheelchair: wc.checked, rsvp: 'yes', late: true });
        close(); st.dirty = true; render();
      } }, 'Add')]);
  }
  function openImport() {
    const ta = h('textarea', { rows: 8, placeholder: 'name,family,side,age,wheelchair\nKishan Lal Sharma,Sharma-1,bride,elder,no' });
    modal('Import guest list (CSV)', [h('div', { class: 'tiny muted' }, 'Columns: name, family (same value = sits together), side (bride/groom), age (elder/adult/child), wheelchair (yes/no). Paste from Excel or Google Sheets.'), ta,
      h('input', { type: 'file', accept: '.csv,text/csv', onchange: async e => { const f = e.target.files[0]; if (f) ta.value = await f.text(); } })],
      close => [h('button', { onclick: close }, 'Cancel'), h('button', { class: 'primary', onclick: () => {
        const lines = ta.value.trim().split(/\r?\n/).filter(Boolean);
        if (lines.length < 2) return toast('Need a header row and at least one guest.');
        const hdr = lines[0].split(/[,\t]/).map(x => x.trim().toLowerCase());
        const col = k => hdr.findIndex(x => x.startsWith(k));
        const gs = lines.slice(1).map((l, i) => { const c = l.split(/[,\t]/).map(x => x.trim()); return { id: 'g' + (i + 1), name: c[col('name')] || `Guest ${i + 1}`, party: c[col('fam')] || 'p' + i, side: /groom/i.test(c[col('side')]) ? 'groom' : 'bride', age: /eld|senior|old/i.test(c[col('age')]) ? 'elder' : /child|kid/i.test(c[col('age')]) ? 'child' : 'adult', wheelchair: /^(y|yes|true|1)$/i.test(c[col('wheel')] || ''), rsvp: 'yes' }; });
        st.guests = gs; st.rules = []; st.plan = null; st.versions = []; st.cur = -1; st.moves = []; st.added = [];
        close(); render(); toast(`Imported <b>${gs.length}</b> guests. Hit <b>Auto-seat</b>.`);
      } }, 'Import')]);
  }
  function exportCsv() {
    if (!st.plan) return toast('Nothing to export yet. Auto-seat first.');
    const rows = [['name', 'side', 'age', 'wheelchair', 'table', 'seat']];
    for (const g of st.guests) { const a = st.plan.assignments[g.id]; rows.push([g.name, g.side, g.age, g.wheelchair ? 'yes' : 'no', a ? tableById(a.tableId).name : '', a ? a.seat + 1 : '']); }
    const csv = rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    try { const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'mehfil-seating.csv' }); document.body.append(a); a.click(); a.remove(); } catch (e) { /* sandboxed */ }
    if (navigator.clipboard) navigator.clipboard.writeText(csv).then(() => toast(`Seating CSV (${rows.length - 1} guests) downloaded, and copied to your clipboard.`)).catch(() => {});
  }
  function qrSvg(text, cell = 3) {
    const qr = window.qrcode(0, 'L'); qr.addData(text); qr.make();
    return qr.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
  }
  async function showOneQr(g) {
    const url = guestUrl(await encodeGuest(g));
    const t = tableById(st.plan.assignments[g.id].tableId);
    modal('Guest QR', [h('div', { style: 'display:flex;gap:18px;align-items:center' },
      h('div', { style: 'width:220px;height:220px', html: qrSvg(url, 5) }),
      h('div', {}, h('div', { style: 'font-size:18px;font-weight:700' }, g.name), h('div', { style: 'font-size:34px;font-weight:800;color:var(--coral2)' }, t.name), h('div', { class: 'muted' }, 'Scan with your phone camera to open Find My Seat.'),
        h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { onclick: () => navigator.clipboard && navigator.clipboard.writeText(url).then(() => toast('Link copied.')) }, 'Copy link'), h('a', { href: url, target: '_blank' }, h('button', {}, 'Open'))))),
      h('div', { class: 'tiny muted', style: 'word-break:break-all' }, url)]);
  }
  function waMessage(g, url) {
    const a = st.plan.assignments[g.id], t = tableById(a.tableId);
    const fn = g.name.replace(/\(.*\)/, '').trim().split(' ')[0];
    return `Namaste ${fn} ji 🙏\nYour seat at ${st.event.couple}'s ${st.event.title}: ${t.name}, seat ${a.seat + 1}.\nOpen this link at the entrance and your phone will guide you to your chair:\n${url}`;
  }
  async function openQrPack() {
    if (!st.plan) return toast('Seat your guests first, then share their seats.');
    const base = h('input', { value: st.baseUrlCustom || '', placeholder: location.href.split('#')[0], onchange: e => { st.baseUrlCustom = e.target.value.trim(); save(); build(); } });
    const grid = h('div', { class: 'qrgrid' });
    const q = h('input', { placeholder: 'Find a guest…', oninput: () => build() });
    let busy = 0;
    async function build() {
      const my = ++busy;
      grid.innerHTML = '';
      const movedSet = new Set(st.moves.map(m => m.guestId));
      const term = q.value.trim().toLowerCase();
      let gs = st.guests.filter(g => st.plan.assignments[g.id]);
      if (term) gs = gs.filter(g => g.name.toLowerCase().includes(term));
      else gs = gs.slice().sort((x, y) => ((y.late || movedSet.has(y.id)) - (x.late || movedSet.has(x.id))));
      const shown = gs.slice(0, 30);
      for (const g of shown) {
        const url = guestUrl(await encodeGuest(g));
        if (my !== busy) return;
        const t = tableById(st.plan.assignments[g.id].tableId);
        const msg = waMessage(g, url);
        grid.append(h('div', { class: 'qcard' }, h('div', { class: 'qr', html: qrSvg(url, 3) }), h('b', {}, g.name.replace(/\s*\(.*\)/, '')), h('div', { class: 't' }, t.name), h('span', { class: 'tiny muted' }, `Seat ${st.plan.assignments[g.id].seat + 1}${movedSet.has(g.id) ? ' · moved' : ''}${g.late ? ' · late RSVP' : ''}`),
          h('div', { class: 'qact' },
            h('a', { class: 'wa-btn', href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener', title: 'Send this guest their seat on WhatsApp' }, ic('msg', 14), 'WhatsApp'),
            h('button', { title: 'Copy the message to paste anywhere', onclick: () => { try { navigator.clipboard.writeText(msg).then(() => toast(`Message for <b>${esc(g.name)}</b> copied.`)); } catch (e) { } } }, 'Copy'),
            h('button', { title: 'See what the guest sees on their phone', onclick: () => previewGuest(g) }, ic('phone', 14)))));
        if (grid.children.length % 10 === 0) await sleep(0);
      }
      if (gs.length > shown.length) grid.append(h('div', { class: 'muted tiny', style: 'grid-column:1/-1;padding:6px' }, `Showing ${shown.length} of ${gs.length}. Search for a name, or use Print for everyone's cards.`));
    }
    modal('Share seats with guests', [
      h('div', { class: 'share-steps' },
        h('div', {}, h('i', {}, '1'), h('span', {}, h('b', {}, 'Send or print'), ' each guest\'s QR or WhatsApp message.')),
        h('div', {}, h('i', {}, '2'), h('span', {}, h('b', {}, 'Guests open it'), ' on their phone. No app needed.')),
        h('div', {}, h('i', {}, '3'), h('span', {}, h('b', {}, 'Their phone shows the table'), ' and points the way to their chair.'))),
      h('div', { class: 'row' }, h('div', { class: 'search grow' }, ic('search', 15), q), h('button', { onclick: () => { try { window.print(); } catch (e) { toast('Printing is blocked in this preview.'); } } }, ic('print', 16), 'Print all cards')),
      grid,
      h('details', { class: 'adv' }, h('summary', {}, 'Link address (optional)'),
        h('p', { class: 'tiny muted' }, 'Guest links use the address this site is opened from. Only fill this in if guests should get a different address (for example a custom domain).'), base)]);
    build();
  }
  async function previewGuest(g) {
    const url = '#/g/' + await encodeGuest(g);
    const frame = h('iframe', { src: location.href.split('#')[0] + url, allow: 'accelerometer; gyroscope; magnetometer' });
    const bg = h('div', { class: 'modal-bg', onclick: e => { if (e.target === bg) bg.remove(); } },
      h('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:12px' }, h('div', { class: 'phone' }, frame),
        h('div', { class: 'row' }, h('button', { onclick: () => bg.remove() }, 'Close'), h('button', { onclick: () => showOneQr(g) }, ic('qr'), 'Show QR to scan on a real phone'))));
    document.body.append(bg);
  }

  // ======================================================================
  //  NEW WEDDING SETUP (3 steps) · MY WEDDINGS · HELP · WELCOME
  // ======================================================================
  function blankVenue() {
    return { name: 'My venue', w: 30, h: 22, entrance: { x: 15, y: 21.4, name: 'Main entrance' }, stage: { x: 11, y: .4, w: 8, h: 2.2, name: 'Stage' },
      dance: null, buffet: { x: 28.6, y: 4, w: 1, h: 12, name: 'Buffet' }, heaters: [], doors: [{ id: 'd1', name: 'Main entrance', x: 15, y: 22, strength: .6 }], tables: [] };
  }
  // Add 10-seat round tables (and heaters if asked) until the venue seats everyone
  function autoFit(venue, n, addHeaters) {
    const seats = () => venue.tables.reduce((a, t) => a + t.seats, 0);
    const zones = [venue.stage, venue.dance, venue.buffet].filter(Boolean);
    const clear = (x, y) => !zones.some(z => x > z.x - 1.7 && x < z.x + z.w + 1.7 && y > z.y - 1.7 && y < z.y + z.h + 1.7)
      && !venue.tables.some(t => Math.hypot(t.x - x, t.y - y) < 3.3) && Math.hypot(venue.entrance.x - x, venue.entrance.y - y) > 2.6;
    let guard = 0, added = 0;
    while (seats() < Math.ceil(n * 1.06) && guard++ < 12) {
      const y0 = (venue.stage ? venue.stage.y + venue.stage.h : 0) + 2.6;
      const cand = [];
      for (let y = y0; y <= venue.h - 2.2; y += 3.4) for (let x = 2.6; x <= venue.w - 2.4; x += 3.7) cand.push([x, y]);
      const fx = venue.w / 2, fy = y0;
      cand.sort((a, b) => (Math.abs(a[0] - fx) * .8 + (a[1] - fy)) - (Math.abs(b[0] - fx) * .8 + (b[1] - fy)));
      for (const [x, y] of cand) {
          if (seats() >= Math.ceil(n * 1.06)) break;
          if (!clear(x, y)) continue;
          const id = 't' + (Math.max(0, ...venue.tables.map(t => +t.id.slice(1) || 0)) + 1);
          venue.tables.push({ id, name: 'T' + id.slice(1), x: +x.toFixed(1), y: +y.toFixed(1), shape: 'round', r: .85, seats: 10, accessible: false }); added++;
        }
      if (seats() < Math.ceil(n * 1.06)) { venue.h += 3.4; venue.entrance.y += 3.4; venue.doors.forEach(d => { if (d.y >= venue.h - 3.5) d.y += 3.4; }); }
    }
    // wheelchair-clear: the two tables nearest the entrance, if none marked
    if (!venue.tables.some(t => t.accessible)) venue.tables.slice().sort((a, b) => Math.hypot(a.x - venue.entrance.x, a.y - venue.entrance.y) - Math.hypot(b.x - venue.entrance.x, b.y - venue.entrance.y)).slice(0, 2).forEach(t => t.accessible = true);
    if (addHeaters) {
      for (const t of venue.tables) {
        const hx = +(t.x + 1.85).toFixed(1), hy = +(t.y + 1.7).toFixed(1);
        if (hx > venue.w - .6 || hy > venue.h - .6) continue;
        if (venue.heaters.some(hh => Math.hypot(hh.x - hx, hh.y - hy) < 5.2)) continue;
        if (venue.tables.some(o => Math.hypot(o.x - hx, o.y - hy) < 1.6)) continue;
        venue.heaters.push({ id: 'h' + (venue.heaters.length + 1), name: 'Heater ' + (venue.heaters.length + 1), x: hx, y: hy, on: true });
      }
    }
    return added;
  }
  // Paste format: one guest per line; a blank line starts a new family.
  // Words in brackets set details: (elder) (wheelchair) (child). A line "Groom's side" / "Bride's side" switches side.
  function parseGuestText(text) {
    const lines = text.replace(/\r/g, '').split('\n');
    const first = (lines.find(l => l.trim()) || '').toLowerCase();
    if (/(^|,|\t)\s*name\s*(,|\t|$)/.test(first)) return parseCsv(text);
    const gs = []; let fam = 1, side = 'bride', inFam = false;
    for (const raw of lines) {
      const l = raw.trim();
      if (!l) { if (inFam) { fam++; inFam = false; } continue; }
      if (/^(#\s*)?(groom'?s?|ladke)\b.*side/i.test(l)) { side = 'groom'; if (inFam) { fam++; inFam = false; } continue; }
      if (/^(#\s*)?(bride'?s?|ladki)\b.*side/i.test(l)) { side = 'bride'; if (inFam) { fam++; inFam = false; } continue; }
      const tags = (l.match(/\(([^)]*)\)/g) || []).join(' ').toLowerCase();
      const name = l.replace(/\(([^)]*)\)/g, '').replace(/[-–,]\s*$/, '').trim();
      if (!name) continue;
      const elder = /elder|senior|old|dadi|dada|nani|nana|grand/.test(tags) || /\b(dadi|dadaji|dadi ji|nani|nana ji|nanaji)\b/i.test(name);
      gs.push({ id: 'g' + (gs.length + 1), name: name + (tags && /dadi|dada|nani|nana|mama|chacha|bua|mausi/.test(tags) ? '' : ''), party: 'f' + fam, side,
        age: elder ? 'elder' : /child|kid|baby/.test(tags) ? 'child' : 'adult', wheelchair: /wheel/.test(tags), rsvp: 'yes', pinned: false });
      inFam = true;
    }
    return gs;
  }
  function parseCsv(text) {
    const lines = text.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    const split = l => l.split(/[,\t]/).map(x => x.trim().replace(/^"|"$/g, ''));
    const hdr = split(lines[0]).map(x => x.toLowerCase());
    const col = k => hdr.findIndex(x => x.startsWith(k));
    return lines.slice(1).map((l, i) => { const c = split(l); return { id: 'g' + (i + 1), name: c[col('name')] || `Guest ${i + 1}`, party: c[col('fam')] || 'p' + i, side: /groom|ladke/i.test(c[col('side')] || '') ? 'groom' : 'bride', age: /eld|senior|old/i.test(c[col('age')] || '') ? 'elder' : /child|kid/i.test(c[col('age')] || '') ? 'child' : 'adult', wheelchair: /^(y|yes|true|1)$/i.test(c[col('wheel')] || ''), rsvp: 'yes', pinned: false }; }).filter(g => g.name);
  }
  const SAMPLE_PASTE = "Bride's side\nKishan Lal Sharma (elder)\nKamla Devi Sharma (elder, wheelchair)\n\nRamesh Malhotra\nSunita Malhotra\n\nGroom's side\nSuresh Kapoor\nRekha Kapoor\nKabir Kapoor (child)";

  function openNewPlan(preVenue) {
    const w = { step: 1, couple: '', title: 'Reception', date: '', city: '', venue: preVenue || 'hall', heaters: true, mode: 'sample', text: '', guests: [] };
    const bg = h('div', { class: 'modal-bg' });
    const close = () => bg.remove();
    const box = h('div', { class: 'modal wiz' });
    bg.append(box); document.body.append(bg);
    const VENUES = [['hall', 'Banquet hall', '15 tables · stage, dance floor'], ['marquee', 'Lawn marquee', '44 tables · open-air, heaters'], ['courtyard', 'Haveli courtyard', '13 tables · around a centre stage'], ['blank', 'Empty venue', 'Start blank; tables are added for your guest count']];
    function draw() {
      box.innerHTML = '';
      const steps = ['Your wedding', 'Venue', 'Guests'];
      box.append(h('header', {}, h('div', {}, h('h3', {}, 'New seating plan'), h('div', { class: 'wsteps' }, steps.map((s, i) => h('span', { class: i + 1 === w.step ? 'on' : i + 1 < w.step ? 'done' : '' }, h('i', {}, i + 1 < w.step ? ic('check', 12) : String(i + 1)), s)))),
        h('button', { class: 'ghost', onclick: close, title: 'Close' }, ic('x', 15))));
      const body = h('div', { class: 'body' });
      if (w.step === 1) {
        const f = (label, key, ph, type) => h('label', { class: 'fld' }, h('span', {}, label), h('input', { type: type || 'text', value: w[key], placeholder: ph, oninput: e => w[key] = e.target.value }));
        const sel = h('select', { onchange: e => w.title = e.target.value }, ['Reception', 'Wedding', 'Sangeet', 'Mehendi', 'Haldi', 'Engagement', 'Cocktail night'].map(x => h('option', { selected: x === w.title }, x)));
        body.append(h('p', { class: 'lead' }, 'Tell us whose wedding this is. You can change any of this later.'),
          f('Couple', 'couple', 'e.g. Priya ♥ Arjun'), h('div', { class: 'row2' }, h('label', { class: 'fld' }, h('span', {}, 'Function'), sel), f('Date', 'date', '', 'date')), f('City (optional)', 'city', 'e.g. Jaipur'));
      } else if (w.step === 2) {
        const grid = h('div', { class: 'vgrid' });
        for (const [k, name, sub] of VENUES) {
          const svg = document.createElementNS(NS, 'svg');
          const card = h('button', { class: 'vcard' + (w.venue === k ? ' on' : ''), onclick: () => { w.venue = k; draw(); } }, h('div', { class: 'vimg' }, svg), h('b', {}, name), h('small', {}, sub));
          grid.append(card);
          if (k === 'blank') svg.setAttribute('viewBox', '0 0 30 22'), svg.innerHTML = '<rect width="30" height="22" rx=".6" fill="#F7F5F0" stroke="#C9A96E" stroke-width=".15" stroke-dasharray=".6 .4"/><rect x="11" y=".4" width="8" height="2.2" rx=".3" fill="#8B5CF6"/><path d="M15 9v6M12 12h6" stroke="#C9A96E" stroke-width=".5" stroke-linecap="round"/>';
          else { const v = DT.TEMPLATES[k].venue(); window.MehfilLanding.drawLayout(svg, SV, v); }
        }
        body.append(h('p', { class: 'lead' }, 'Pick the layout closest to yours. You can drag tables, add heaters and change seat counts afterwards.'), grid,
          h('label', { class: 'toggle', style: 'margin-top:4px' }, 'Add patio heaters automatically (winter, outdoors)', h('input', { type: 'checkbox', checked: w.heaters, onchange: e => w.heaters = e.target.checked })));
      } else {
        const tabs = h('div', { class: 'seg' }, [['sample', 'Try sample guests'], ['paste', 'Paste names'], ['csv', 'Upload CSV']].map(([k, l]) => h('button', { class: w.mode === k ? 'on' : '', onclick: () => { w.mode = k; draw(); } }, l)));
        body.append(h('p', { class: 'lead' }, 'Add your guest list. Families stay together, elders get warm seats.'), tabs);
        const prev = h('div', { class: 'gprev' });
        const preview = () => {
          prev.innerHTML = '';
          const go = document.getElementById('wizGo'); if (go) go.disabled = !(w.mode === 'sample' || w.guests.length);
          const gs = w.mode === 'sample' ? DT.makeDemo(w.venue === 'blank' ? 'hall' : w.venue).guests : w.guests;
          if (!gs.length) { prev.append(h('span', { class: 'muted' }, 'No guests yet.')); return; }
          const fams = new Set(gs.map(g => g.party)).size, el = gs.filter(g => g.age === 'elder').length, wc = gs.filter(g => g.wheelchair).length;
          prev.append(h('div', { class: 'gstat' }, h('b', {}, gs.length), ' guests · ', h('b', {}, fams), ' families · ', h('b', {}, el), ' elders · ', h('b', {}, wc), ' wheelchair users'),
            h('div', { class: 'gnames' }, gs.slice(0, 6).map(g => h('span', { class: 'chip ' + (g.wheelchair ? 'wc' : g.age === 'elder' ? 'elder' : g.age === 'child' ? 'child' : '') }, g.name)), gs.length > 6 ? h('span', { class: 'muted' }, `+${gs.length - 6} more`) : null));
        };
        if (w.mode === 'sample') body.append(h('p', { class: 'muted tiny' }, 'A made-up guest list (with two uncles who must sit apart) so you can see how Mehfil works. Switch to your real list any time with "New seating plan".'));
        if (w.mode === 'paste') {
          const ta = h('textarea', { rows: 8, placeholder: SAMPLE_PASTE, oninput: e => { w.text = e.target.value; w.guests = parseGuestText(w.text); preview(); } }, w.text);
          body.append(h('div', { class: 'howto' }, h('b', {}, 'How to type it: '), 'one guest per line. Leave an empty line between families. Add ', h('code', {}, '(elder)'), ', ', h('code', {}, '(child)'), ' or ', h('code', {}, '(wheelchair)'), ' after a name. Write ', h('code', {}, "Groom's side"), ' on its own line to switch sides.'), ta);
        }
        if (w.mode === 'csv') {
          body.append(h('div', { class: 'howto' }, h('b', {}, 'From Excel or Google Sheets: '), 'File → Save as / Download → CSV. Columns: ', h('code', {}, 'name, family, side, age, wheelchair'), '. Guests with the same family value sit together.'),
            h('label', { class: 'drop' }, ic('upload', 22), h('span', {}, 'Choose a .csv file'), h('input', { type: 'file', accept: '.csv,text/csv,text/plain', onchange: async e => { const fl = e.target.files[0]; if (!fl) return; w.text = await fl.text(); w.guests = parseCsv(w.text); if (!w.guests.length) w.guests = parseGuestText(w.text); preview(); } })));
        }
        body.append(prev); preview();
      }
      box.append(body);
      const canNext = w.step === 1 ? true : w.step === 2 ? !!w.venue : (w.mode === 'sample' || w.guests.length > 0);
      box.append(h('footer', {},
        w.step > 1 ? h('button', { onclick: () => { w.step--; draw(); } }, 'Back') : h('button', { onclick: close }, 'Cancel'),
        h('div', { class: 'grow' }),
        w.step < 3 ? h('button', { class: 'coral', onclick: () => { w.step++; draw(); } }, 'Next', ic('arrow', 15))
          : h('button', { class: 'coral', id: 'wizGo', disabled: !canNext, onclick: () => { close(); createWedding(w); } }, ic('spark', 15), 'Create plan and seat everyone')));
    }
    draw();
  }
  function createWedding(w) {
    const sample = w.mode === 'sample';
    const base = DT.makeDemo(w.venue === 'blank' ? 'hall' : w.venue);
    const venue = w.venue === 'blank' ? blankVenue() : DT.TEMPLATES[w.venue].venue();
    if (w.venue !== 'blank' && !w.heaters) venue.heaters = [];
    const guests = sample ? base.guests : w.guests.map(g => ({ ...g }));
    let added = autoFit(venue, guests.length, w.heaters && (w.venue === 'blank' || venue.heaters.length === 0));
    if (w.venue === 'blank') venue.name = 'My venue';
    st = freshState(w.venue === 'blank' ? 'hall' : w.venue);
    Object.assign(st, {
      id: 'w' + Date.now(), sideOpen: false, template: w.venue, venue, guests, rules: sample ? base.rules : [],
      event: { couple: w.couple.trim() || (sample ? base.event.couple : 'Our wedding'), title: w.title || 'Reception', date: w.date || (sample ? base.event.date : ''), city: w.city }, sample
    });
    pipeState = null; firstVisit = false; save();
    if (location.hash !== '#plan') location.hash = '#plan'; else route();
    setTimeout(async () => { await doSolve(); if (added) toast(`Added <b>${added} tables</b> so all ${guests.length} guests fit. Drag them to match your venue.`, 8000); }, 250);
  }
  function plansIndex() { try { return JSON.parse(localStorage.getItem(LIST_KEY) || '{}'); } catch (e) { return {}; } }
  function openMyWeddings() {
    const all = Object.values(plansIndex()).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
    const list = h('div', { class: 'wlist' });
    if (!all.length) list.append(h('p', { class: 'muted' }, 'No saved weddings yet.'));
    for (const p of all) {
      const seated = p.plan ? Object.keys(p.plan.assignments).length : 0;
      list.append(h('div', { class: 'witem' + (p.id === st.id ? ' cur' : '') },
        h('div', { class: 'grow' }, h('b', {}, `${p.event.couple} · ${p.event.title}`), h('small', {}, `${p.venue.name} · ${p.guests.length} guests · ${seated ? seated + ' seated' : 'not seated yet'}${p.sample ? ' · sample' : ''}`)),
        p.id === st.id ? h('span', { class: 'chip' }, 'Open now') : h('button', { onclick: () => { st = p; normalise(); save(); close(); route(); } }, 'Open'),
        p.id !== st.id ? h('button', { class: 'ghost', title: 'Delete this plan', onclick: () => { const ix = plansIndex(); delete ix[p.id]; try { localStorage.setItem(LIST_KEY, JSON.stringify(ix)); } catch (e) { } close(); openMyWeddings(); } }, ic('x', 14)) : null));
    }
    const close = modal('My weddings', [h('p', { class: 'muted', style: 'margin:0' }, 'Each wedding or function keeps its own venue, guests and plan, saved in this browser.'), list],
      c => [h('button', { onclick: c }, 'Close'), h('button', { class: 'coral', onclick: () => { c(); openNewPlan(); } }, ic('plus', 15), 'New seating plan')]);
  }
  function openHelp() {
    const stp = (n, t, d) => h('div', { class: 'hstep' }, h('i', {}, n), h('div', {}, h('b', {}, t), h('p', {}, d)));
    modal('How to use Mehfil', [
      stp('1', 'Create a plan', 'Click "New" in the left bar. Name the wedding, pick a venue, then paste or upload your guest list.'),
      stp('2', 'Seat everyone', 'One click. Elders go near heaters, wheelchairs to clear tables, families stay together, and your keep-apart rules are never broken.'),
      stp('3', 'Adjust', 'Drag tables to match your venue. Drag a guest from the list onto a table to fix their seat. Click any chair to see who sits there and why.'),
      stp('4', 'Handle changes', 'Late RSVP or a heater stopped working? Use "Something changed?" at the bottom. Only a few guests move, and they\'re highlighted.'),
      stp('5', 'Share with guests', 'Click "Share" to get a QR code and a WhatsApp message for every guest. Their phone shows their table and points the way to their chair.'),
      h('p', { class: 'muted tiny', style: 'margin:4px 0 0' }, 'Mouse tips: scroll to zoom, drag empty space to move around, "Fit" to see the whole venue.')],
      c => [h('button', { class: 'coral', onclick: c }, 'Got it')]);
  }
  function openWelcome() {
    const bg = h('div', { class: 'modal-bg' });
    const close = () => bg.remove();
    bg.append(h('div', { class: 'modal welcome' },
      h('div', { class: 'wel-top' }, h('span', { class: 'wel-mark', html: window.MehfilLanding.logoMark() }), h('h3', {}, 'Start your seating plan'), h('p', {}, 'Seat every guest in under a second: elders kept warm, families together, feuding relatives apart.')),
      h('div', { class: 'wel-opts' },
        h('button', { class: 'wel-opt main', onclick: () => { close(); openNewPlan(); } }, ic('plus', 22), h('span', {}, h('b', {}, 'Create a new wedding'), h('small', {}, 'Your venue and guest list · 3 quick steps'))),
        h('button', { class: 'wel-opt', onclick: () => { close(); toast(`This is a sample wedding with ${st.guests.length} guests. Click <b>Seat all</b> at the bottom.`, 7000); } }, ic('eye', 22), h('span', {}, h('b', {}, 'Explore the sample wedding'), h('small', {}, `Ananya ♥ Rohan · ${st.guests.length} guests · banquet hall`))))));
    document.body.append(bg);
  }
  function normalise() {
    if (!st.id) st.id = 'w' + Date.now();
    if (!st.view) st.view = { k: 1, cx: null, cy: null };
    if (!st.names) st.names = 'dots';
    if (st.cur >= st.versions.length) st.cur = st.versions.length - 1;
    st.view3d = false;
  }

  // ======================================================================
  //  GUEST VIEW (phone)
  // ======================================================================
  const GRID = 0.5;
  function routeTo(venue, table, seatIdx) {
    const cols = Math.ceil(venue.w / GRID), rows = Math.ceil(venue.h / GRID);
    const blocked = new Uint8Array(cols * rows);
    const inRect = (z, x, y, m) => z && x > z.x - m && x < z.x + z.w + m && y > z.y - m && y < z.y + z.h + m;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = (c + .5) * GRID, y = (r + .5) * GRID;
      let b = inRect(venue.stage, x, y, .2) || inRect(venue.buffet, x, y, .2);
      if (!b) for (const t of venue.tables) {
        if (t.shape === 'rect') { if (Math.abs(x - t.x) < t.w / 2 + .35 && Math.abs(y - t.y) < t.h / 2 + .8) { b = true; break; } }
        else if (Math.hypot(x - t.x, y - t.y) < (t.r || .85) + .72) { b = true; break; }
      }
      if (!b) for (const ht of venue.heaters) if (Math.hypot(x - ht.x, y - ht.y) < .4) { b = true; break; }
      blocked[r * cols + c] = b ? 1 : 0;
    }
    const cell = (x, y) => [Math.max(0, Math.min(cols - 1, Math.floor(x / GRID))), Math.max(0, Math.min(rows - 1, Math.floor(y / GRID)))];
    const free = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && !blocked[r * cols + c];
    const nearestFree = (x, y) => { const [c0, r0] = cell(x, y); for (let rad = 0; rad < 12; rad++) for (let dc = -rad; dc <= rad; dc++) for (let dr = -rad; dr <= rad; dr++) { if (Math.max(Math.abs(dc), Math.abs(dr)) !== rad) continue; if (free(c0 + dc, r0 + dr)) return [c0 + dc, r0 + dr]; } return [c0, r0]; };
    const seat = SV.tableSeatPositions(table)[seatIdx] || { x: table.x, y: table.y + 1 };
    const ox = seat.x - table.x, oy = seat.y - table.y, ol = Math.hypot(ox, oy) || 1;
    const appr = { x: seat.x + ox / ol * .5, y: seat.y + oy / ol * .5 };
    const start = { x: venue.entrance.x, y: venue.h - .6 };
    const [sc, sr] = nearestFree(start.x, start.y), [gc, gr] = nearestFree(appr.x, appr.y);
    // A*
    const N = cols * rows, g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), open = [];
    const hh = (c, r) => Math.hypot(c - gc, r - gr);
    const si = sr * cols + sc, gi = gr * cols + gc; g[si] = 0; open.push([hh(sc, sr), si]);
    const closed = new Uint8Array(N);
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, cur] = open.splice(bi, 1)[0];
      if (cur === gi) break; if (closed[cur]) continue; closed[cur] = 1;
      const c = cur % cols, r = (cur / cols) | 0;
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
        if (!dc && !dr) continue; const nc = c + dc, nr = r + dr; if (!free(nc, nr)) continue;
        if (dc && dr && (!free(c + dc, r) || !free(c, r + dr))) continue;
        const ni = nr * cols + nc, ng = g[cur] + (dc && dr ? 1.4142 : 1);
        if (ng < g[ni]) { g[ni] = ng; came[ni] = cur; open.push([ng + hh(nc, nr), ni]); }
      }
    }
    let path = []; let k = gi; while (k >= 0) { path.push({ x: (k % cols + .5) * GRID, y: (((k / cols) | 0) + .5) * GRID }); if (k === si) break; k = came[k]; }
    path.reverse();
    if (path.length < 2 || came[gi] < 0 && gi !== si) path = [start, appr];
    // string pulling
    const los = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(L / .2); for (let i = 0; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; const [c, r] = cell(x, y); if (!free(c, r)) return false; } return true; };
    const pts = [start]; let i = 0;
    while (i < path.length - 1) { let j = path.length - 1; while (j > i + 1 && !los(path[i], path[j])) j--; pts.push(path[j]); i = j; }
    pts.push(seat);
    const out = [pts[0]]; for (const p of pts.slice(1)) { const q = out[out.length - 1]; if (Math.hypot(p.x - q.x, p.y - q.y) > .3) out.push(p); }
    const cum = [0]; for (let k2 = 1; k2 < out.length; k2++) cum.push(cum[k2 - 1] + Math.hypot(out[k2].x - out[k2 - 1].x, out[k2].y - out[k2 - 1].y));
    return { pts: out, cum, len: cum[cum.length - 1], seat };
  }
  const bearing = (dx, dy) => (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  const angDiff = (a, b) => ((a - b + 540) % 360) - 180;
  function pointAt(route, s) {
    s = Math.max(0, Math.min(route.len, s));
    for (let i = 1; i < route.pts.length; i++) if (route.cum[i] >= s) {
      const a = route.pts[i - 1], b = route.pts[i], seg = route.cum[i] - route.cum[i - 1] || 1, t = (s - route.cum[i - 1]) / seg;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dir: bearing(b.x - a.x, b.y - a.y) };
    }
    const n = route.pts.length; return { ...route.pts[n - 1], dir: bearing(route.pts[n - 1].x - route.pts[n - 2].x, route.pts[n - 1].y - route.pts[n - 2].y) };
  }
  function directions(venue, route, table, seatIdx) {
    const steps = []; let heading = 0;
    const near = p => { let b = null, bd = 1e9; for (const t of venue.tables) { const d = Math.hypot(t.x - p.x, t.y - p.y); if (d < bd) { bd = d; b = t; } } return b; };
    for (let i = 1; i < route.pts.length; i++) {
      const a = route.pts[i - 1], b = route.pts[i], L = Math.hypot(b.x - a.x, b.y - a.y), dir = bearing(b.x - a.x, b.y - a.y);
      const turn = angDiff(dir, heading);
      const last = i === route.pts.length - 1;
      if (last) break;
      let verb;
      if (i === 1) verb = Math.abs(turn) < 30 ? 'Walk straight towards the stage' : turn < 0 ? 'Bear left' : 'Bear right';
      else verb = Math.abs(turn) < 25 ? 'Keep going' : Math.abs(turn) > 120 ? 'Turn back' : turn < 0 ? 'Turn left' : 'Turn right';
      const lm = near(b);
      steps.push(`${verb} for about ${Math.max(1, Math.round(L))} m${lm && lm.id !== table.id ? `, past ${lm.name}` : ''}.`);
      heading = dir;
    }
    const seat = SV.tableSeatPositions(table)[seatIdx];
    const facing = seat && seat.y > table.y ? 'facing the stage' : 'with your back to the stage';
    steps.push(`${table.name} is right here. Your chair is seat ${seatIdx + 1}, ${facing}.`);
    return steps;
  }
  function venueMapSvg(venue, table, route, opts = {}) {
    const dark = opts.dark;
    const s = sv('svg', { viewBox: `-0.6 -0.6 ${venue.w + 1.2} ${venue.h + 1.6}`, class: 'gvmap', style: dark ? 'background:#17171b' : '' });
    s.append(sv('rect', { x: 0, y: 0, width: venue.w, height: venue.h, rx: .4, fill: dark ? '#1f1f25' : '#F7F5F0', stroke: dark ? '#333' : '#1A0F0C', 'stroke-width': .1 }));
    const z = (o, f) => o && s.append(sv('rect', { x: o.x, y: o.y, width: o.w, height: o.h, rx: .25, fill: f }));
    z(venue.stage, dark ? '#3a2d5c' : '#8B5CF6'); z(venue.dance, dark ? '#3b2c12' : '#F59E0B'); z(venue.buffet, dark ? '#173a40' : '#22B8CF');
    if (venue.stage) s.append(sv('text', { x: venue.stage.x + venue.stage.w / 2, y: venue.stage.y + venue.stage.h / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': .62, 'font-weight': 700, fill: '#fff' }, (venue.stage.name || 'Stage').toUpperCase()));
    for (const ht of venue.heaters) if (ht.on) s.append(sv('circle', { cx: ht.x, cy: ht.y, r: .45, fill: 'rgba(240,112,80,.45)' }));
    for (const t of venue.tables) {
      const mine = t.id === table.id;
      const fill = mine ? '#F07050' : dark ? '#2c2c33' : '#E8D3A9';
      if (t.shape === 'rect') s.append(sv('rect', { x: t.x - t.w / 2, y: t.y - t.h / 2, width: t.w, height: t.h, rx: .12, fill }));
      else s.append(sv('circle', { cx: t.x, cy: t.y, r: (t.r || .85) + (mine ? .15 : 0), fill }));
      if (mine || opts.labels) s.append(sv('text', { x: t.x, y: t.y, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': mine ? .55 : .4, 'font-weight': 700, fill: mine ? '#fff' : dark ? '#777' : '#9a8c7c' }, t.name));
    }
    if (route) {
      s.append(sv('polyline', { points: route.pts.map(p => `${p.x},${p.y}`).join(' '), fill: 'none', stroke: dark ? '#fff' : '#2A1F17', 'stroke-width': .22, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': '.01 .45' }));
      const p = route.seat;
      s.append(sv('circle', { cx: p.x, cy: p.y, r: .9, fill: 'none', stroke: '#F2A33A', 'stroke-width': .12 }, sv('animate', { attributeName: 'r', values: '.4;1.4', dur: '1.6s', repeatCount: 'indefinite' }), sv('animate', { attributeName: 'opacity', values: '1;0', dur: '1.6s', repeatCount: 'indefinite' })));
      s.append(sv('circle', { cx: p.x, cy: p.y, r: .34, fill: '#F2A33A', stroke: '#fff', 'stroke-width': .1 }));
    }
    const e = venue.entrance;
    s.append(sv('rect', { x: e.x - 1.3, y: venue.h - .05, width: 2.6, height: .4, rx: .15, fill: '#1A0F0C' }));
    s.append(sv('text', { x: e.x, y: venue.h + .85, 'text-anchor': 'middle', 'font-size': .55, 'font-weight': 700, fill: dark ? '#ccc' : '#1A0F0C' }, 'ENTRANCE'));
    if (opts.youId) s.append(sv('circle', { id: opts.youId, cx: e.x, cy: venue.h - .6, r: .45, fill: '#3B82F6', stroke: '#fff', 'stroke-width': .15 }));
    return s;
  }

  async function mountGuest(payload) {
    const app = $('#app'); app.style.display = 'block'; app.innerHTML = '';
    let p;
    try { p = await decodeGuest(payload); } catch (e) { app.append(h('div', { style: 'padding:30px;text-align:center' }, h('h2', {}, 'This seat link is damaged'), h('p', { class: 'muted' }, 'Please scan the QR again, or ask at the entrance desk.'))); return; }
    const venue = p.L ? expandVenue(p.L) : JSON.parse(JSON.stringify(DEFAULT_VENUE));
    if (p.hb) venue.heaters.forEach((x, i) => x.on = p.hb[i] !== '0');
    const table = venue.tables.find(t => t.id === p.tb);
    document.title = `${p.tb && table ? table.name : 'Your seat'} · ${p.e}`;
    const route = routeTo(venue, table, p.s);
    const steps = directions(venue, route, table, p.s);
    const fn = firstName(p.n);
    const elderish = /\(|devi|lal|prakash/i.test(p.n);
    const view = h('div', { class: 'gv' },
      h('div', { class: 'hero' }, h('small', {}, `${p.e} · ${p.ti}`), h('h1', {}, `Namaste, ${fn}${elderish ? ' ji' : ''}`), h('div', { style: 'opacity:.9' }, `We've kept a ${p.w >= 60 ? 'warm ' : ''}seat for you.`)),
      h('div', { class: 'seatcard' },
        h('div', { class: 'big' }, h('div', {}, h('span', {}, 'Table'), h('b', {}, table.name)), h('div', {}, h('span', {}, 'Seat'), h('b', {}, p.s + 1)), h('div', { style: 'margin-left:auto;text-align:right' }, h('span', {}, 'Walk'), h('b', { style: 'font-size:22px;color:var(--ink)' }, `${Math.round(route.len)} m`))),
        h('div', { class: 'chips' },
          p.w >= 60 ? h('span', { class: 'chip elder' }, ic('flame', 13), `Warm zone · ${p.w}%`) : h('span', { class: 'chip' }, ic('thermo', 13), `${p.w}% warmth`),
          p.a ? h('span', { class: 'chip wc' }, ic('wheel', 13), 'Wheelchair-clear') : null,
          p.f && p.f.length ? h('span', { class: 'chip late' }, ic('users', 13), `With ${p.f.slice(0, 3).join(', ')}${p.f.length > 3 ? ` +${p.f.length - 3}` : ''}`) : null)),
      h('div', { class: 'cta' }, h('button', { class: 'primary', onclick: () => startPrecision(venue, table, p, route) }, ic('pin', 20), 'Find my seat'), h('div', { class: 'tiny muted', style: 'text-align:center' }, 'Start at the entrance. An arrow guides you to your chair, like finding an AirTag.')),
      h('div', { class: 'sec' }, h('h3', {}, 'Your table on the map'), venueMapSvg(venue, table, route)),
      h('div', { class: 'sec' }, h('h3', {}, 'Walking directions'), h('ol', {}, steps.map(s => h('li', {}, s)))),
      h('footer', {}, `Plan v${p.pv || 1} · If the family changes the seating, this same link shows your new seat. · Made with Mehfil on AWS`)
    );
    app.append(view);
  }

  // ---------------- precision find ----------------
  let PF = null;
  async function startPrecision(venue, table, p, route) {
    // iOS needs permission from a user gesture
    let perm = 'granted';
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') perm = await DeviceOrientationEvent.requestPermission();
      if (window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function') await DeviceMotionEvent.requestPermission();
    } catch (e) { perm = 'denied'; }
    const st2 = { s: 0, raw: null, h0: null, venueHeading: 0, sim: false, steps: 0, arrived: false, shown: 0, lastBuzz: 99 };
    const arrowRot = { v: 0 };
    const ui = h('div', { class: 'pf' });
    const arrow = sv('svg', { class: 'arrow', viewBox: '-50 -50 100 100' },
      sv('path', { d: 'M0,-44 L30,4 L11,4 L11,40 L-11,40 L-11,4 L-30,4 Z', fill: '#fff', 'stroke-linejoin': 'round', stroke: '#fff', 'stroke-width': 6 }));
    const dist = h('div', { class: 'dist' }); const hint = h('div', { class: 'hint' });
    const mini = h('div', { class: 'mini' }, venueMapSvg(venue, table, route, { dark: true, youId: 'pfYou' }));
    const simTag = h('span', { class: 'simtag', style: 'display:none' }, 'Simulator · no compass here');
    const ctrl = h('div', { class: 'ctrl' });
    ui.append(
      h('div', { class: 'bar' }, h('button', { onclick: stop }, ic('x', 15), 'Close'), h('div', { class: 'title' }, `Finding ${table.name} · Seat ${p.s + 1}`), simTag),
      h('div', { class: 'arrowwrap' }, h('div', { class: 'ring' }), h('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:18px;z-index:2' }, arrow, h('div', {}, dist, hint))),
      mini, ctrl);
    const calib = h('div', { class: 'calib' },
      h('div', { class: 'compassic' }, ic('compass', 60)), h('h2', {}, 'Stand at the entrance'),
      h('p', {}, 'Hold your phone flat in front of you, face the stage, then tap the button. Walk normally after that: the arrow and the distance update with your steps.'),
      h('button', { onclick: calibrate }, "I'm facing the stage"),
      h('p', { class: 'tiny', style: 'opacity:.6' }, "Can't see the stage? Face the dance floor."));
    ui.append(calib);
    document.body.append(ui);

    function onOri(e) {
      let hd = null;
      if (typeof e.webkitCompassHeading === 'number') hd = e.webkitCompassHeading;
      else if (e.alpha != null && (e.absolute || e.type === 'deviceorientationabsolute')) hd = (360 - e.alpha) % 360;
      else if (e.alpha != null) hd = (360 - e.alpha) % 360; // relative fallback; calibration handles offset
      if (hd != null) st2.raw = hd;
    }
    // Step detection: smoothed acceleration vs this phone's own resting baseline (adapts to each device)
    let lp = null, base = null, above = false, lastStep = 0;
    function onMotion(e) {
      const a = e.accelerationIncludingGravity; if (!a || a.x == null) return;
      const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
      if (lp == null) { lp = m; base = m; }
      lp = lp * .6 + m * .4; base = base * .985 + m * .015;
      const now = performance.now();
      if (!above && lp > base + 1.1 && now - lastStep > 300) { above = true; lastStep = now; onStep(); }
      else if (above && lp < base + .25) above = false;
    }
    function onStep() {
      if (st2.arrived) return;
      st2.steps++;
      const pt = pointAt(route, st2.s);
      const d = Math.abs(angDiff(st2.venueHeading, pt.dir));
      if (d < 75) st2.s += 0.7; else if (d > 115) st2.s = Math.max(0, st2.s - 0.5);
      if (navigator.vibrate && route.len - st2.s < 5) navigator.vibrate(18);
    }
    if (perm === 'granted') {
      window.addEventListener('deviceorientationabsolute', onOri);
      window.addEventListener('deviceorientation', onOri);
      window.addEventListener('devicemotion', onMotion);
    }
    function calibrate() {
      st2.h0 = st2.raw;
      if (st2.raw == null) enableSim(); else buildCtrl(false);
      calib.remove();
    }
    function enableSim() { st2.sim = true; st2.h0 = 0; st2.raw = 0; simTag.style.display = ''; buildCtrl(true); }
    let auto = null;
    function buildCtrl(sim) {
      ctrl.innerHTML = '';
      if (sim) {
        ctrl.append(
          h('button', { onclick: () => st2.raw = (st2.raw + 330) % 360 }, ic('rotl'), 'Turn'),
          h('button', { onclick: () => onStep() }, ic('walk'), 'Step'),
          h('button', { onclick: () => st2.raw = (st2.raw + 30) % 360 }, 'Turn', ic('rotr')),
          h('button', { class: 'go', onclick: e => { if (auto) { clearInterval(auto); auto = null; e.currentTarget.replaceChildren(ic('play'), 'Auto-walk'); } else { auto = setInterval(() => { const pt = pointAt(route, st2.s + 1); const cur = st2.raw - st2.h0; const df = angDiff(pt.dir, cur); st2.raw = (st2.raw + Math.max(-35, Math.min(35, df)) + 360) % 360; onStep(); }, 420); e.currentTarget.replaceChildren(ic('pause'), 'Pause'); } } }, ic('play'), 'Auto-walk'));
      } else {
        ctrl.append(h('button', { onclick: () => { st2.h0 = st2.raw; } }, ic('compass'), 'Re-centre (face stage)'), h('button', { onclick: () => onStep() }, '+1 step'), h('button', { onclick: () => { st2.s = route.len; } }, "I'm at my table"));
      }
    }
    // if no sensor events arrive, offer the simulator right on the calibration card
    setTimeout(() => { if (st2.raw == null && calib.isConnected) { calib.querySelector('p').textContent = 'No compass detected (laptop or embedded preview). Use the simulator to try it: turn and walk with the buttons.'; calib.querySelector('button').textContent = 'Open simulator'; } }, 1300);
    let raf;
    function tick() {
      if (st2.raw != null && st2.h0 != null) st2.venueHeading = (st2.raw - st2.h0 + 360) % 360;
      const rem = Math.max(0, route.len - st2.s);
      const target = rem < 2 ? route.seat : pointAt(route, st2.s + 2);
      const here = pointAt(route, st2.s);
      const want = bearing(target.x - here.x, target.y - here.y);
      const rel = angDiff(want, st2.venueHeading);
      arrowRot.v += angDiff(rel, arrowRot.v) * .25;
      arrow.style.transform = `rotate(${arrowRot.v}deg)`;
      const you = document.getElementById('pfYou'); if (you) { you.setAttribute('cx', here.x); you.setAttribute('cy', here.y); }
      if (rem < 0.9) {
        if (!st2.arrived) { st2.arrived = true; if (navigator.vibrate) navigator.vibrate([60, 60, 120]); if (auto) { clearInterval(auto); auto = null; } ctrl.innerHTML = ''; ctrl.append(h('button', { class: 'go', onclick: stop }, 'Done · enjoy the evening')); }
        ui.className = 'pf here';
        dist.innerHTML = 'You\'re here';
        hint.textContent = `${table.name} · Seat ${p.s + 1}${p.f && p.f.length ? ` · next to ${p.f.slice(0, 2).join(' & ')}` : ''}`;
        arrow.style.transform = 'rotate(0deg)'; arrow.firstChild.setAttribute('d', 'M-30,2 L-8,24 L32,-20 L24,-28 L-8,8 L-22,-6 Z');
      } else {
        ui.className = 'pf' + (rem < 4 ? ' near' : '');
        dist.innerHTML = `${rem < 10 ? rem.toFixed(1) : Math.round(rem)}<small>m</small>`;
        const a = Math.abs(rel);
        hint.textContent = a < 20 ? 'ahead' : a > 150 ? 'turn around' : rel < 0 ? (a < 60 ? 'slightly left' : 'to your left') : (a < 60 ? 'slightly right' : 'to your right');
      }
      raf = requestAnimationFrame(tick);
    }
    tick();
    function stop() {
      cancelAnimationFrame(raf); if (auto) clearInterval(auto);
      window.removeEventListener('deviceorientationabsolute', onOri); window.removeEventListener('deviceorientation', onOri); window.removeEventListener('devicemotion', onMotion);
      ui.remove();
    }
    PF = { stop };
  }

  // ======================================================================
  //  ROUTER
  // ======================================================================
  function route() {
    const hsh = location.hash || '';
    if (PF) { try { PF.stop(); } catch (e) { } PF = null; }
    if (window.Mehfil3D && window.Mehfil3D.active) { window.Mehfil3D.unmount(); st.view3d = false; }
    if (hsh.startsWith('#/g/')) { mountGuest(hsh.slice(4)); return; }
    if (hsh === '#plan' || hsh === '#/' || hsh === '#new') {
      $('#app').style.display = ''; mountPlanner(); window.scrollTo(0, 0);
      if (hsh === '#new') { try { history.replaceState(null, '', '#plan'); } catch (e) { } openNewPlan(window.__mehfilPreVenue); window.__mehfilPreVenue = null; }
      else if (firstVisit) { firstVisit = false; openWelcome(); }
      return;
    }
    if (hsh === '' || hsh === '#' || hsh === '#home' || !document.getElementById(hsh.slice(1))) { window.MehfilLanding.mount({ SV, DT, loadTemplate, guestLink: demoGuestLink, newPlan: k => { window.__mehfilPreVenue = k || null; location.hash = '#new'; } }); window.scrollTo(0, 0); }
  }
  function loadTemplate(kind) {
    const existing = Object.values(plansIndex()).filter(p => p.sample && p.template === kind).sort((x, y) => (y.savedAt || 0) - (x.savedAt || 0))[0];
    st = existing || freshState(kind); normalise(); firstVisit = false; pipeState = null; save(); if (location.hash === '#plan') route(); else location.hash = '#plan'; }
  async function demoGuestLink() {
    const d = DT.makeDemo('hall');
    const plan = SV.solve({ venue: d.venue, guests: d.guests, rules: d.rules });
    const S = { event: d.event, venue: d.venue, guests: d.guests, plan, versions: [1] };
    const g = d.guests.find(x => x.short === 'Dadaji');
    return appBase() + '#/g/' + await encodeGuest(g, S);
  }
  const loaded = load();
  let firstVisit = !loaded;
  st = loaded || freshState();
  normalise();
  window.addEventListener('hashchange', route);
  route();
  window.Mehfil = { get state() { return st; }, doSolve, doReplan, loadTemplate, SV };
})();
