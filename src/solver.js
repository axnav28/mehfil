/* Mehfil seating solver — pure JS, no dependencies.
 * Runs in the browser (demo) and in AWS Lambda (Node 20) unchanged.
 * Exports: computeVenueStats, solve, replan, explainGuest, scorePlan, tableSeatPositions
 */
(function (root) {
  'use strict';

  // ---------- weights (tune here, documented in MASTER_PLAN §6) ----------
  const W = {
    HARD: 100000,        // capacity / keep-apart / wheelchair access / pinned
    WARM: 10,            // x need x (1 - warmth)
    NEED: { elder: 10, wheelchair: 8, child: 3, adult: 1 },
    PARTY_SPLIT: 60,     // per extra table a family is spread over
    TOGETHER: 60,        // keep-together rule broken
    SIDE: 1.5,           // per guest on the minority side of a table
    MOVE: 25,            // per guest moved vs previous plan (re-plan only)
    ELDER_MOVE: 15,      // extra cost to move an elder (they've likely been told)
    COLD_ELDER: 400,     // elder / wheelchair user at a table below COLD_LIMIT warmth (the draught zone)
    COLD_LIMIT: 0.5
  };

  // ---------- RNG ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- venue physics: warmth per table ----------
  function warmthAt(venue, x, y) {
    let heat = 0;
    for (const h of venue.heaters || []) {
      if (h.on === false) continue;
      const d2 = (h.x - x) ** 2 + (h.y - y) ** 2;
      heat += Math.exp(-d2 / (2 * 2.6 * 2.6));
    }
    let draught = 0;
    for (const d of venue.doors || []) {
      const d2 = (d.x - x) ** 2 + (d.y - y) ** 2;
      draught = Math.max(draught, (d.strength || 0.7) * Math.exp(-d2 / (2 * 4.2 * 4.2)));
    }
    return Math.max(0, Math.min(1, 0.28 + Math.min(heat, 1) * 0.72 - draught));
  }

  function nearest(list, x, y, filter) {
    let best = null, bd = Infinity;
    for (const it of list || []) {
      if (filter && !filter(it)) continue;
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bd) { bd = d; best = it; }
    }
    return best ? { item: best, dist: bd } : null;
  }

  function computeVenueStats(venue) {
    const stats = {};
    for (const t of venue.tables) {
      const w = warmthAt(venue, t.x, t.y);
      const nh = nearest(venue.heaters, t.x, t.y, h => h.on !== false);
      const nd = nearest(venue.doors, t.x, t.y);
      stats[t.id] = { warmth: w, heater: nh, door: nd };
    }
    return stats;
  }

  function guestNeed(g) {
    if (g.age === 'elder' && g.wheelchair) return W.NEED.elder + 4;
    if (g.age === 'elder') return W.NEED.elder;
    if (g.wheelchair) return W.NEED.wheelchair;
    if (g.age === 'child') return W.NEED.child;
    return W.NEED.adult;
  }

  // ---------- model ----------
  function buildModel(input) {
    const venue = input.venue;
    const tables = venue.tables.filter(t => !t.disabled);
    const tIndex = new Map(tables.map((t, i) => [t.id, i]));
    const stats = computeVenueStats({ ...venue, tables });
    const guests = input.guests.filter(g => g.rsvp !== 'no');
    const gIndex = new Map(guests.map((g, i) => [g.id, i]));
    const apart = new Map();   // gi -> Set(gi)
    const together = [];       // [gi, gj]
    for (const r of input.rules || []) {
      const a = gIndex.get(r.a), b = gIndex.get(r.b);
      if (a === undefined || b === undefined) continue;
      if (r.type === 'apart') {
        if (!apart.has(a)) apart.set(a, new Set());
        if (!apart.has(b)) apart.set(b, new Set());
        apart.get(a).add(b); apart.get(b).add(a);
      } else if (r.type === 'together') together.push([a, b]);
    }
    const togetherOf = new Map();
    together.forEach((p, k) => {
      for (const x of p) { if (!togetherOf.has(x)) togetherOf.set(x, []); togetherOf.get(x).push(k); }
    });
    const parties = new Map(); // partyId -> [gi]
    guests.forEach((g, i) => {
      const p = g.party || g.id;
      if (!parties.has(p)) parties.set(p, []);
      parties.get(p).push(i);
    });
    const warm = tables.map(t => stats[t.id].warmth);
    const cap = tables.map(t => t.seats);
    const access = tables.map(t => !!t.accessible);
    const need = guests.map(guestNeed);
    const sideOf = guests.map(g => g.side === 'groom' ? 1 : 0);
    return { venue, tables, tIndex, stats, guests, gIndex, apart, together, togetherOf, parties, warm, cap, access, need, sideOf };
  }

  // ---------- cost components ----------
  function tableCost(M, members, ti) {
    let c = 0;
    if (members.length > M.cap[ti]) c += W.HARD * (members.length - M.cap[ti]);
    let groom = 0, wc = 0;
    for (let k = 0; k < members.length; k++) {
      const gi = members[k];
      c += W.WARM * M.need[gi] * (1 - M.warm[ti]);
      if (M.warm[ti] < W.COLD_LIMIT && (M.guests[gi].age === 'elder' || M.guests[gi].wheelchair)) c += W.COLD_ELDER;
      groom += M.sideOf[gi];
      if (M.guests[gi].wheelchair) { wc++; if (!M.access[ti]) c += W.HARD; }
      const ap = M.apart.get(gi);
      if (ap) for (let j = k + 1; j < members.length; j++) if (ap.has(members[j])) c += W.HARD;
    }
    if (wc > 2) c += W.HARD * (wc - 2); // max 2 wheelchairs per accessible table
    c += W.SIDE * Math.min(groom, members.length - groom);
    return c;
  }

  function partyCost(M, S, pid) {
    const mem = M.parties.get(pid);
    if (mem.length < 2) return 0;
    const set = new Set();
    for (const gi of mem) set.add(S.tableOf[gi]);
    const minTables = Math.ceil(mem.length / Math.max(...M.cap));
    return W.PARTY_SPLIT * Math.max(0, set.size - minTables);
  }

  function togetherCost(M, S, k) {
    const [a, b] = M.together[k];
    return S.tableOf[a] === S.tableOf[b] ? 0 : W.TOGETHER;
  }

  function moveCost(M, S, gi) {
    const prev = S.prevTable ? S.prevTable[gi] : -1;
    if (prev === undefined || prev < 0) return 0;
    if (S.tableOf[gi] === prev) return 0;
    return W.MOVE + (M.guests[gi].age === 'elder' ? W.ELDER_MOVE : 0);
  }

  function totalCost(M, S) {
    let c = 0;
    for (let ti = 0; ti < M.tables.length; ti++) c += tableCost(M, S.members[ti], ti);
    for (const pid of M.parties.keys()) c += partyCost(M, S, pid);
    for (let k = 0; k < M.together.length; k++) c += togetherCost(M, S, k);
    for (let gi = 0; gi < M.guests.length; gi++) c += moveCost(M, S, gi);
    return c;
  }

  // ---------- state helpers ----------
  function newState(M) {
    return { tableOf: new Array(M.guests.length).fill(-1), members: M.tables.map(() => []), prevTable: null };
  }
  function place(S, gi, ti) { S.tableOf[gi] = ti; if (ti >= 0) S.members[ti].push(gi); }
  function unplace(S, gi) {
    const ti = S.tableOf[gi]; if (ti < 0) return;
    const m = S.members[ti]; const k = m.indexOf(gi); if (k >= 0) m.splice(k, 1);
    S.tableOf[gi] = -1;
  }

  // Δcost of applying a set of reassignments [[gi, toTi], ...]
  function deltaFor(M, S, changes) {
    const tabs = new Set(), pids = new Set(), tog = new Set(), gs = new Set();
    for (const [gi, to] of changes) {
      tabs.add(S.tableOf[gi]); tabs.add(to);
      pids.add(M.guests[gi].party || M.guests[gi].id); gs.add(gi);
      for (const k of (M.togetherOf.get(gi) || [])) tog.add(k);
    }
    const before = componentCost(M, S, tabs, pids, tog, gs);
    const undo = changes.map(([gi]) => [gi, S.tableOf[gi]]);
    apply(S, changes);
    const after = componentCost(M, S, tabs, pids, tog, gs);
    apply(S, undo);
    return after - before;
  }
  function componentCost(M, S, tabs, pids, tog, gs) {
    let c = 0;
    for (const ti of tabs) if (ti >= 0) c += tableCost(M, S.members[ti], ti);
    for (const p of pids) c += partyCost(M, S, p);
    for (const k of tog) c += togetherCost(M, S, k);
    for (const gi of gs) c += moveCost(M, S, gi);
    return c;
  }
  function apply(S, changes) {
    for (const [gi] of changes) unplace(S, gi);
    for (const [gi, to] of changes) place(S, gi, to);
  }

  // ---------- greedy construction ----------
  function partyPriority(M, mem) {
    let p = mem.length;
    for (const gi of mem) {
      const g = M.guests[gi];
      if (g.wheelchair) p += 1000;
      if (g.age === 'elder') p += 100;
      if (M.apart.has(gi)) p += 50;
    }
    return p;
  }

  function insertParty(M, S, mem, locked) {
    const free = mem.filter(gi => !locked.has(gi));
    if (!free.length) return;
    const hasWC = free.some(gi => M.guests[gi].wheelchair);
    let best = -1, bestScore = -Infinity;
    for (let ti = 0; ti < M.tables.length; ti++) {
      const room = M.cap[ti] - S.members[ti].length;
      if (room < free.length) continue;
      if (hasWC && !M.access[ti]) continue;
      let conflict = false;
      for (const gi of free) {
        const ap = M.apart.get(gi);
        if (ap && S.members[ti].some(x => ap.has(x))) { conflict = true; break; }
      }
      if (conflict) continue;
      let score = 0;
      for (const gi of free) score += M.need[gi] * M.warm[ti] * W.WARM;
      // prefer tables already holding this party / same side, and tighter fits
      const side = M.sideOf[free[0]];
      for (const x of S.members[ti]) score += (M.sideOf[x] === side ? 0.8 : -0.8);
      score -= (room - free.length) * 0.05;
      if (score > bestScore) { bestScore = score; best = ti; }
    }
    if (best >= 0) { for (const gi of free) place(S, gi, best); return; }
    // split: seat one by one into best available table
    for (const gi of free) {
      let b = -1, bs = -Infinity;
      for (let ti = 0; ti < M.tables.length; ti++) {
        if (S.members[ti].length >= M.cap[ti]) continue;
        if (M.guests[gi].wheelchair && !M.access[ti]) continue;
        const ap = M.apart.get(gi);
        if (ap && S.members[ti].some(x => ap.has(x))) continue;
        let s = M.need[gi] * M.warm[ti] * W.WARM;
        for (const x of S.members[ti]) if ((M.guests[x].party || M.guests[x].id) === (M.guests[gi].party || M.guests[gi].id)) s += 30;
        if (s > bs) { bs = s; b = ti; }
      }
      if (b < 0) { // venue full: least-bad table
        for (let ti = 0; ti < M.tables.length; ti++) if (b < 0 || S.members[ti].length < S.members[b].length) b = ti;
      }
      place(S, gi, b);
    }
  }

  // Make-room insertion: seat a whole party at the best table, bumping the cheapest
  // family block(s) from that table to tables with free seats. Picks the option with
  // the lowest total Δcost (including move penalties). Used for late RSVPs.
  function bestMakeRoom(M, S, mem, locked) {
    const all = mem.filter(gi => !locked.has(gi));
    if (!all.length) return null;
    const hasWC = all.some(gi => M.guests[gi].wheelchair);
    const pidOf = gi => M.guests[gi].party || M.guests[gi].id;
    const partyId = pidOf(mem[0]);
    let best = null;
    for (let ti = 0; ti < M.tables.length; ti++) {
      if (hasWC && !M.access[ti]) continue;
      const movers = all.filter(gi => S.tableOf[gi] !== ti);
      if (!movers.length) continue;
      if (mem.length > M.cap[ti]) continue;
      const room = M.cap[ti] - S.members[ti].length;
      const changes = movers.map(gi => [gi, ti]);
      let need = movers.length - room;
      if (need > 0) {
        const blocks = new Map();
        for (const x of S.members[ti]) {
          const g = M.guests[x];
          if (locked.has(x) || g.wheelchair || pidOf(x) === partyId) continue;
          const p = pidOf(x); if (!blocks.has(p)) blocks.set(p, []); blocks.get(p).push(x);
        }
        const list = [...blocks.values()].sort((a, b) => {
          const ea = a.some(x => M.guests[x].age === 'elder'), eb = b.some(x => M.guests[x].age === 'elder');
          if (ea !== eb) return ea - eb;
          const fa = a.length >= need ? 0 : 1, fb = b.length >= need ? 0 : 1;
          return fa - fb || a.length - b.length;
        });
        const evict = [];
        for (const b of list) { if (need <= 0) break; evict.push(b); need -= b.length; }
        if (need > 0) continue;
        const roomLeft = M.tables.map((t, k) => M.cap[k] - S.members[k].length);
        for (const gi of movers) if (S.tableOf[gi] >= 0) roomLeft[S.tableOf[gi]]++;
        let ok = true;
        for (const b of evict) {
          let bt = -1, bs = -Infinity;
          for (let tj = 0; tj < M.tables.length; tj++) {
            if (tj === ti || roomLeft[tj] < b.length) continue;
            let conflict = false;
            for (const x of b) { const ap = M.apart.get(x); if (ap && S.members[tj].some(y => ap.has(y))) conflict = true; }
            if (conflict) continue;
            let sc = 0; for (const x of b) sc += M.need[x] * M.warm[tj];
            for (const y of S.members[tj]) sc += M.sideOf[y] === M.sideOf[b[0]] ? 0.3 : -0.3;
            if (sc > bs) { bs = sc; bt = tj; }
          }
          if (bt < 0) { ok = false; break; }
          roomLeft[bt] -= b.length;
          for (const x of b) changes.push([x, bt]);
        }
        if (!ok) continue;
      }
      const d = deltaFor(M, S, changes);
      if (!best || d < best.d) best = { d, changes };
    }
    return best;
  }

  // Make-room insertion: seat a whole party at the best table, bumping the cheapest
  // family block(s) from that table to tables with free seats. Picks the option with
  // the lowest total Δcost (including move penalties). Used for late RSVPs.
  function insertPartyMakeRoom(M, S, mem, locked) {
    const best = bestMakeRoom(M, S, mem, locked);
    if (best) { apply(S, best.changes); return best.changes; }
    insertParty(M, S, mem, locked); return mem.map(gi => [gi, S.tableOf[gi]]);
  }

  // Reunite split families when it strictly lowers cost
  function consolidateParties(M, S, locked) {
    for (let round = 0; round < 3; round++) {
      let changed = false;
      for (const mem of M.parties.values()) {
        if (mem.length < 2) continue;
        if (new Set(mem.map(gi => S.tableOf[gi])).size < 2) continue;
        const best = bestMakeRoom(M, S, mem, locked);
        if (best && best.d < -1e-9) { apply(S, best.changes); changed = true; }
      }
      if (!changed) break;
    }
  }

  // ---------- local search (simulated annealing) ----------
  function anneal(M, S, opts, locked) {
    const r = rng(opts.seed || 7);
    const n = M.guests.length, T = M.tables.length;
    if (!n || T < 2) return;
    const iters = opts.iterations || Math.min(120000, 220 * n);
    const T0 = opts.t0 ?? 40, T1 = opts.t1 ?? 0.05;
    const movable = [];
    for (let gi = 0; gi < n; gi++) if (!locked.has(gi) && (!opts.movable || opts.movable.has(gi))) movable.push(gi);
    if (!movable.length) return;
    const partyList = [...M.parties.values()];
    for (let it = 0; it < iters; it++) {
      const temp = T0 * Math.pow(T1 / T0, it / iters);
      const roll = r();
      let changes;
      if (roll < 0.45) { // move one guest to a table with room
        const gi = movable[(r() * movable.length) | 0];
        const to = (r() * T) | 0;
        if (to === S.tableOf[gi] || S.members[to].length >= M.cap[to]) continue;
        changes = [[gi, to]];
      } else if (roll < 0.85) { // swap two guests
        const a = movable[(r() * movable.length) | 0], b = movable[(r() * movable.length) | 0];
        if (S.tableOf[a] === S.tableOf[b]) continue;
        changes = [[a, S.tableOf[b]], [b, S.tableOf[a]]];
      } else { // move a whole party (the part sitting at one table) to another table
        const mem = partyList[(r() * partyList.length) | 0];
        const from = S.tableOf[mem[(r() * mem.length) | 0]];
        const block = mem.filter(gi => S.tableOf[gi] === from && !locked.has(gi) && (!opts.movable || opts.movable.has(gi)));
        if (!block.length) continue;
        const to = (r() * T) | 0;
        if (to === from) continue;
        const room = M.cap[to] - S.members[to].length;
        if (room >= block.length) changes = block.map(gi => [gi, to]);
        else { // swap block with an equal number of non-party guests at target
          const others = S.members[to].filter(x => !locked.has(x) && !mem.includes(x) && !M.guests[x].wheelchair && (!opts.movable || opts.movable.has(x)));
          const need = block.length - room;
          if (others.length < need) continue;
          for (let k = others.length - 1; k > 0; k--) { const j = (r() * (k + 1)) | 0; [others[k], others[j]] = [others[j], others[k]]; }
          const out = others.slice(0, need);
          changes = block.map(gi => [gi, to]).concat(out.map(x => [x, from]));
        }
      }
      const d = deltaFor(M, S, changes);
      if (d <= 0 || r() < Math.exp(-d / Math.max(temp, 1e-9))) apply(S, changes);
    }
  }

  // revert any moved guest whose move doesn't pay for itself (minimal change guarantee)
  function polishMoves(M, S, locked) {
    if (!S.prevTable) return;
    let improved = true, rounds = 0;
    while (improved && rounds++ < 4) {
      improved = false;
      for (let gi = 0; gi < M.guests.length; gi++) {
        const prev = S.prevTable[gi];
        if (prev < 0 || prev === undefined || S.tableOf[gi] === prev || locked.has(gi)) continue;
        if (S.members[prev].length < M.cap[prev]) {
          const ch = [[gi, prev]];
          if (deltaFor(M, S, ch) <= 0) { apply(S, ch); improved = true; }
        } else {
          // swap back with someone at prev who also moved there
          for (const x of S.members[prev]) {
            if (locked.has(x)) continue;
            const ch = [[gi, prev], [x, S.tableOf[gi]]];
            if (deltaFor(M, S, ch) < 0) { apply(S, ch); improved = true; break; }
          }
        }
      }
    }
  }

  // ---------- output ----------
  function seatOrder(M, S, ti) {
    const mem = S.members[ti].slice();
    mem.sort((a, b) => {
      const ga = M.guests[a], gb = M.guests[b];
      if (!!gb.wheelchair - !!ga.wheelchair) return !!gb.wheelchair - !!ga.wheelchair;
      const pa = ga.party || ga.id, pb = gb.party || gb.id;
      if (pa !== pb) return pa < pb ? -1 : 1;
      const ord = { elder: 0, adult: 1, child: 2 };
      return (ord[ga.age] ?? 1) - (ord[gb.age] ?? 1);
    });
    return mem;
  }

  function toPlan(M, S, prevPlan) {
    const assignments = {};
    for (let ti = 0; ti < M.tables.length; ti++) {
      // keep previous seat numbers where possible so seat cards stay valid
      const order = seatOrder(M, S, ti);
      const tid = M.tables[ti].id;
      const taken = new Set(), seatOf = new Map();
      if (prevPlan) for (const gi of order) {
        const p = prevPlan.assignments[M.guests[gi].id];
        if (p && p.tableId === tid && !taken.has(p.seat) && p.seat < M.cap[ti]) { seatOf.set(gi, p.seat); taken.add(p.seat); }
      }
      let s = 0;
      for (const gi of order) {
        if (!seatOf.has(gi)) { while (taken.has(s)) s++; seatOf.set(gi, s); taken.add(s); }
        assignments[M.guests[gi].id] = { tableId: tid, seat: seatOf.get(gi) };
      }
    }
    return { assignments };
  }

  function scorePlan(input, plan) {
    const M = buildModel(input);
    const S = newState(M);
    for (let gi = 0; gi < M.guests.length; gi++) {
      const a = plan.assignments[M.guests[gi].id];
      if (a && M.tIndex.has(a.tableId)) place(S, gi, M.tIndex.get(a.tableId));
    }
    return metrics(M, S);
  }

  function metrics(M, S) {
    let hard = 0, elders = 0, eldersWarm = 0, seated = 0, wcOk = 0, wc = 0;
    const hardList = [];
    for (let ti = 0; ti < M.tables.length; ti++) {
      const mem = S.members[ti];
      if (mem.length > M.cap[ti]) { hard++; hardList.push(`${M.tables[ti].name} is over capacity`); }
      for (let k = 0; k < mem.length; k++) {
        const g = M.guests[mem[k]];
        const ap = M.apart.get(mem[k]);
        if (ap) for (let j = k + 1; j < mem.length; j++) if (ap.has(mem[j])) { hard++; hardList.push(`${g.name} and ${M.guests[mem[j]].name} share ${M.tables[ti].name}`); }
      }
    }
    for (let gi = 0; gi < M.guests.length; gi++) {
      const g = M.guests[gi], ti = S.tableOf[gi];
      if (ti < 0) continue;
      seated++;
      if (g.age === 'elder') { elders++; if (M.warm[ti] >= 0.6) eldersWarm++; }
      if (g.wheelchair) { wc++; if (M.access[ti]) wcOk++; else { hard++; hardList.push(`${g.name} needs a wheelchair-clear table`); } }
    }
    let parties = 0, intact = 0;
    for (const mem of M.parties.values()) {
      if (mem.length < 2) continue;
      parties++;
      if (new Set(mem.map(gi => S.tableOf[gi])).size === 1) intact++;
    }
    let togOk = 0;
    for (const [a, b] of M.together) if (S.tableOf[a] === S.tableOf[b]) togOk++;
    const apartRules = [...M.apart.values()].reduce((s, x) => s + x.size, 0) / 2;
    let moved = 0;
    if (S.prevTable) for (let gi = 0; gi < M.guests.length; gi++) if (S.prevTable[gi] >= 0 && S.prevTable[gi] !== S.tableOf[gi]) moved++;
    return {
      cost: Math.round(totalCost(M, S)), hard, hardList, seated, total: M.guests.length,
      seats: M.cap.reduce((a, b) => a + b, 0),
      elders, eldersWarm, wc, wcOk, parties, intact,
      rules: M.together.length + apartRules, rulesOk: togOk + apartRules - hardList.filter(h => h.includes(' share ')).length,
      moved
    };
  }

  function solve(input, opts = {}) {
    const t0 = Date.now();
    const M = buildModel(input);
    const S = newState(M);
    const locked = new Set();
    for (const g of M.guests) if (g.pinned && input.pins && input.pins[g.id]) {
      const ti = M.tIndex.get(input.pins[g.id]);
      if (ti !== undefined) { const gi = M.gIndex.get(g.id); place(S, gi, ti); locked.add(gi); }
    }
    const parties = [...M.parties.values()].sort((a, b) => partyPriority(M, b) - partyPriority(M, a));
    for (const mem of parties) insertParty(M, S, mem, locked);
    const greedyCost = totalCost(M, S);
    anneal(M, S, opts, locked);
    consolidateParties(M, S, locked);
    const plan = toPlan(M, S, null);
    plan.metrics = metrics(M, S);
    plan.metrics.greedyCost = Math.round(greedyCost);
    plan.metrics.ms = Date.now() - t0;
    plan.moves = [];
    return plan;
  }

  // Minimal-change re-plan: keep the previous plan, seat newcomers, fix only what broke.
  function replan(input, prevPlan, opts = {}) {
    const t0 = Date.now();
    const M = buildModel(input);
    const S = newState(M);
    S.prevTable = new Array(M.guests.length).fill(-1);
    const locked = new Set();
    const orphans = [];
    for (let gi = 0; gi < M.guests.length; gi++) {
      const g = M.guests[gi];
      const a = prevPlan.assignments[g.id];
      const ti = a ? M.tIndex.get(a.tableId) : undefined;
      if (ti === undefined) { orphans.push(gi); continue; }
      S.prevTable[gi] = ti;
      place(S, gi, ti);
      if (g.pinned) locked.add(gi);
    }
    // evict guests now violating hard constraints (table removed handled above)
    for (let ti = 0; ti < M.tables.length; ti++) {
      for (const gi of S.members[ti].slice()) {
        const g = M.guests[gi];
        if ((g.wheelchair && !M.access[ti]) || S.members[ti].length > M.cap[ti]) { unplace(S, gi); orphans.push(gi); }
      }
    }
    const byParty = new Map();
    for (const gi of orphans) {
      const p = M.guests[gi].party || M.guests[gi].id;
      if (!byParty.has(p)) byParty.set(p, []);
      byParty.get(p).push(gi);
    }
    const order = [...byParty.values()].sort((a, b) => partyPriority(M, b) - partyPriority(M, a));
    const touched = new Set();
    for (const gi of orphans) if (S.prevTable[gi] >= 0) touched.add(S.prevTable[gi]);
    for (const mem of order) for (const [gi, to] of insertPartyMakeRoom(M, S, mem, locked)) { touched.add(to); if (S.prevTable[gi] >= 0) touched.add(S.prevTable[gi]); }
    // Only guests at touched tables may move; tables with a new hard/cold problem count as touched.
    for (let ti = 0; ti < M.tables.length; ti++) {
      if (S.members[ti].some(gi => M.warm[ti] < W.COLD_LIMIT && (M.guests[gi].age === 'elder' || M.guests[gi].wheelchair))) touched.add(ti);
    }
    const movable = new Set();
    for (const ti of touched) for (const gi of S.members[ti]) movable.add(gi);
    for (const gi of orphans) movable.add(gi);
    // cold elders (e.g. a heater failed) get a make-room move of their own family block
    for (const mem of M.parties.values()) {
      if (!mem.some(gi => movable.has(gi) && M.warm[S.tableOf[gi]] < W.COLD_LIMIT && (M.guests[gi].age === 'elder' || M.guests[gi].wheelchair))) continue;
      const best = bestMakeRoom(M, S, mem, locked);
      if (best && best.d < 0) { apply(S, best.changes); for (const [gi] of best.changes) movable.add(gi); }
    }
    anneal(M, S, { iterations: Math.min(30000, 60 * M.guests.length), t0: 6, t1: 0.05, seed: opts.seed || 11, movable }, locked);
    polishMoves(M, S, locked);
    const plan = toPlan(M, S, prevPlan);
    plan.metrics = metrics(M, S);
    plan.metrics.ms = Date.now() - t0;
    plan.moves = [];
    for (let gi = 0; gi < M.guests.length; gi++) {
      const prev = S.prevTable[gi];
      if (prev >= 0 && prev !== S.tableOf[gi]) plan.moves.push({ guestId: M.guests[gi].id, from: M.tables[prev].id, to: M.tables[S.tableOf[gi]].id });
    }
    plan.added = orphans.filter(gi => S.prevTable[gi] < 0).map(gi => M.guests[gi].id);
    return plan;
  }

  // Human explanation for one guest's seat
  function explainGuest(input, plan, guestId) {
    const M = buildModel(input);
    const gi = M.gIndex.get(guestId);
    if (gi === undefined) return [];
    const g = M.guests[gi];
    const a = plan.assignments[guestId];
    if (!a) return ['Not seated yet.'];
    const ti = M.tIndex.get(a.tableId);
    const t = M.tables[ti], st = M.stats[t.id];
    const out = [];
    const pct = Math.round(st.warmth * 100);
    const mates = Object.entries(plan.assignments).filter(([, v]) => v.tableId === t.id).map(([id]) => M.guests[M.gIndex.get(id)]).filter(Boolean);
    if (g.age === 'elder' || g.wheelchair) {
      if (st.warmth >= 0.6) out.push(`🔥 Warm spot (${pct}% warmth)${st.heater ? `, ${st.heater.dist.toFixed(1)} m from ${st.heater.item.name}` : ''} — elders get first claim on heated tables.`);
      else out.push(`🌡️ ${pct}% warmth. Warmer tables were full of elders and wheelchair users with higher priority, or would have split this family.`);
    } else {
      out.push(st.warmth >= 0.6 ? `🔥 Warm table (${pct}%).` : `🌡️ ${pct}% warmth — heated tables are reserved for elders first.`);
    }
    if (st.door) out.push(st.door.dist > 7 ? `🚪 Out of the draught: ${st.door.dist.toFixed(0)} m from ${st.door.item.name}.` : `🚪 ${st.door.dist.toFixed(0)} m from ${st.door.item.name} — on the draughtier side, offset by the nearest heater.`);
    const party = M.parties.get(g.party || g.id) || [gi];
    if (party.length > 1) {
      const here = party.filter(x => S_tableOfPlan(plan, M, x) === t.id).length;
      out.push(here === party.length ? `👨‍👩‍👧 Whole family together (${here} of ${party.length}).` : `👨‍👩‍👧 ${here} of ${party.length} family members here — family is larger than the free seats at any one table.`);
    }
    if (g.wheelchair) out.push(`♿ Wheelchair-clear table with a chair removed and an open aisle to the entrance.`);
    const ap = M.apart.get(gi);
    if (ap) for (const x of ap) {
      const other = M.guests[x]; const oa = plan.assignments[other.id];
      if (oa) { const ot = M.tables[M.tIndex.get(oa.tableId)]; out.push(`🙅 Kept apart from ${other.name} (at ${ot ? ot.name : '?'}).`); }
    }
    for (const [x, y] of M.together) {
      if (x !== gi && y !== gi) continue;
      const other = M.guests[x === gi ? y : x];
      const oa = plan.assignments[other.id];
      out.push(oa && oa.tableId === t.id ? `🤝 Seated with ${other.name}, as requested.` : `🤝 Could not seat with ${other.name} without breaking a harder rule.`);
    }
    const sideCount = mates.filter(m => m.side === g.side).length;
    out.push(`💐 ${sideCount} of ${mates.length} at this table are from the ${g.side === 'groom' ? "groom's" : "bride's"} side.`);
    const mv = (plan.moves || []).find(m => m.guestId === guestId);
    if (mv) out.push(`↪️ Moved in the last re-plan from ${M.tables[M.tIndex.get(mv.from)]?.name || 'a removed table'} to make room while keeping every rule.`);
    return out;
  }
  function S_tableOfPlan(plan, M, gi) { const a = plan.assignments[M.guests[gi].id]; return a ? a.tableId : null; }

  // Seat geometry shared by planner canvas and guest phone map (venue metres)
  function tableSeatPositions(t) {
    const pts = [];
    if (t.shape === 'rect') {
      const w = t.w || 2.6, h = t.h || 0.9;
      const per = Math.ceil(t.seats / 2);
      for (let i = 0; i < t.seats; i++) {
        const side = i < per ? -1 : 1;
        const k = i < per ? i : i - per;
        const x = t.x - w / 2 + (w / per) * (k + 0.5);
        pts.push({ x, y: t.y + side * (h / 2 + 0.35) });
      }
    } else {
      const R = (t.r || 0.85) + 0.42;
      for (let i = 0; i < t.seats; i++) {
        const a = -Math.PI / 2 + (i / t.seats) * Math.PI * 2;
        pts.push({ x: t.x + R * Math.cos(a), y: t.y + R * Math.sin(a) });
      }
    }
    return pts;
  }

  const api = { computeVenueStats, warmthAt, solve, replan, explainGuest, scorePlan, tableSeatPositions, WEIGHTS: W };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MehfilSolver = api;
})(typeof self !== 'undefined' ? self : this);
