const assert = require('assert');
const S = require('./solver.js');
const D = require('./data.js');

const demo = D.makeDemo('marquee');
const input = { venue: demo.venue, guests: demo.guests, rules: demo.rules };
console.log('guests', demo.guests.length, 'seats', demo.venue.tables.reduce((a, t) => a + t.seats, 0),
  'elders', demo.guests.filter(g => g.age === 'elder').length, 'wc', demo.guests.filter(g => g.wheelchair).length);

// 1. full solve
const p1 = S.solve(input);
console.log('solve', p1.metrics);
assert.strictEqual(p1.metrics.hard, 0, 'no hard violations');
assert.strictEqual(p1.metrics.seated, demo.guests.length, 'everyone seated');
assert.ok(p1.metrics.cost < p1.metrics.greedyCost, 'annealing improves greedy');
// seats unique per table
const seen = new Set();
for (const a of Object.values(p1.assignments)) { const k = a.tableId + ':' + a.seat; assert.ok(!seen.has(k), 'dup seat ' + k); seen.add(k); }
// uncles apart
const by = s => demo.guests.find(g => g.short === s);
assert.notStrictEqual(p1.assignments[by('Ramesh Mama').id].tableId, p1.assignments[by('Suresh Chacha').id].tableId);

// 2. late RSVP minimal change
const late = D.lateFamily(10000);
const input2 = { ...input, guests: demo.guests.concat(late) };
const p2 = S.replan(input2, p1);
console.log('replan', p2.metrics, 'moves', p2.moves.length, 'added', p2.added.length);
assert.strictEqual(p2.metrics.hard, 0);
assert.strictEqual(p2.metrics.seated, 400);
assert.ok(p2.moves.length <= 12, 'minimal change: few moves, got ' + p2.moves.length);
const fresh = S.solve(input2, { seed: 99 });
let freshMoved = 0; for (const g of demo.guests) if (fresh.assignments[g.id].tableId !== p1.assignments[g.id].tableId) freshMoved++;
console.log('fresh solve would move', freshMoved);
// unchanged guests keep seat numbers
let seatKept = 0, same = 0;
for (const g of demo.guests) { const a = p1.assignments[g.id], b = p2.assignments[g.id]; if (a.tableId === b.tableId) { same++; if (a.seat === b.seat) seatKept++; } }
console.log('seat numbers kept', seatKept, '/', same);

// 3. heater failure
const venue3 = JSON.parse(JSON.stringify(demo.venue));
venue3.heaters.find(h => h.id === 'h2').on = false;
const p3 = S.replan({ ...input2, venue: venue3 }, p2);
console.log('heater fail', p3.metrics, 'moves', p3.moves.length);
assert.strictEqual(p3.metrics.hard, 0);

// 4. explanations
console.log(S.explainGuest(input, p1, by('Dadaji').id));
console.log(S.explainGuest(input2, p2, late[0].id));
console.log('OK');
const nm = id => (demo.guests.concat(late).find(g => g.id === id) || {}).name;
console.log(p2.moves.map(m => `${nm(m.guestId)} ${m.from}->${m.to}`).join('\n'));
console.log('Dadaji/Dadi', p1.assignments[by('Dadaji').id], p1.assignments[demo.guests[1].id]);
