/* Deterministic demo wedding: Ananya Sharma ❤ Rohan Kapoor, winter reception, 395 confirmed guests. */
(function (root) {
  'use strict';
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const SUR_B = ['Sharma', 'Verma', 'Agarwal', 'Mehta', 'Malhotra', 'Bansal', 'Joshi', 'Saxena', 'Mittal', 'Goel', 'Jain', 'Mishra', 'Pandey', 'Tiwari', 'Iyer'];
  const SUR_G = ['Kapoor', 'Khanna', 'Chopra', 'Bhatia', 'Arora', 'Sethi', 'Reddy', 'Nair', 'Singh', 'Rao', 'Das', 'Bose', 'Kulkarni', 'Desai', 'Ahuja'];
  const MALE = ['Amit', 'Rahul', 'Vikram', 'Sanjay', 'Rajesh', 'Anil', 'Deepak', 'Manish', 'Arjun', 'Karan', 'Nikhil', 'Rohit', 'Siddharth', 'Varun', 'Aditya', 'Harsh', 'Pranav', 'Kunal', 'Gaurav', 'Vivek', 'Ashok', 'Naveen', 'Tarun', 'Mohit'];
  const FEMALE = ['Priya', 'Neha', 'Pooja', 'Anjali', 'Kavita', 'Sunita', 'Meera', 'Ritu', 'Shreya', 'Divya', 'Nisha', 'Swati', 'Aarti', 'Komal', 'Isha', 'Tanvi', 'Rekha', 'Seema', 'Payal', 'Radhika', 'Sneha', 'Lata', 'Geeta', 'Asha'];
  const ELDER_M = ['Kishan Lal', 'Ram Prakash', 'Hari Om', 'Om Prakash', 'Shyam Sundar', 'Mohan Lal', 'Brij Mohan', 'Jagdish'];
  const ELDER_F = ['Kamla Devi', 'Savitri', 'Shanti Devi', 'Pushpa', 'Sarla', 'Vimla', 'Usha', 'Krishna Devi'];
  const KIDS = ['Aarav', 'Vihaan', 'Anaya', 'Myra', 'Kabir', 'Saanvi', 'Ishaan', 'Kiara', 'Reyansh', 'Aadhya', 'Advik', 'Pari'];

  // Sample venue: a typical Delhi banquet hall. Stage + family table at the top, dance floor in the middle,
  // two columns of round tables on each side, two tables near the entrance, buffet along the right wall,
  // windows on the left (draughty in winter), glass entrance doors at the bottom.
  function makeVenueHall() {
    const tables = []; let n = 1;
    const add = (x, y, o = {}) => { tables.push(Object.assign({ id: 't' + n, name: 'T' + n, x, y, shape: 'round', r: .85, seats: 10, accessible: false }, o)); n++; };
    add(12.5, 3.55, { shape: 'rect', w: 3.4, h: .9, seats: 8, name: 'Family' });
    for (const y of [5.4, 9.0, 12.6]) { add(3.8, y); add(7.4, y); }
    for (const y of [5.4, 9.0, 12.6]) { add(17.6, y); add(21.2, y); }
    add(10.4, 15.1); add(14.6, 15.1);
    for (const [x, y] of [[7.4, 12.6], [17.6, 12.6], [7.4, 9.0], [17.6, 9.0]]) tables.find(t => t.x === x && t.y === y).accessible = true;
    return { name: 'Rosewood Banquet Hall', w: 25, h: 18.4,
      entrance: { x: 12.5, y: 17.8, name: 'Main entrance' }, stage: { x: 8.5, y: .4, w: 8, h: 2.1, name: 'Stage' },
      dance: { x: 10.1, y: 5.3, w: 4.8, h: 6.6, name: 'Dance floor' }, buffet: { x: 23.7, y: 4.4, w: .9, h: 9.6, name: 'Buffet' },
      heaters: [
        { id: 'h1', name: 'Heater 1', x: 5.6, y: 7.2, on: true }, { id: 'h2', name: 'Heater 2', x: 5.6, y: 10.8, on: true },
        { id: 'h3', name: 'Heater 3', x: 19.4, y: 7.2, on: true }, { id: 'h4', name: 'Heater 4', x: 19.4, y: 10.8, on: true },
        { id: 'h5', name: 'Heater 5', x: 12.5, y: 13.6, on: true }, { id: 'h6', name: 'Heater 6', x: 9.4, y: 4.4, on: true }, { id: 'h7', name: 'Heater 7', x: 15.6, y: 4.4, on: true }],
      doors: [{ id: 'd1', name: 'Main entrance', x: 12.5, y: 18.4, strength: .65 }, { id: 'd2', name: 'Windows', x: 0, y: 9, strength: .5 }, { id: 'd3', name: 'Service door', x: 25, y: 16.5, strength: .45 }],
      tables };
  }
  function makeVenueCourtyard() {
    const tables = []; let n = 1;
    const cx = 13, cy = 11.5;
    for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + i / 13 * Math.PI * 2 + .24; tables.push({ id: 't' + n, name: 'T' + n, x: +(cx + 8.2 * Math.cos(a)).toFixed(1), y: +(cy + 7.2 * Math.sin(a)).toFixed(1), shape: 'round', r: .85, seats: 10, accessible: false }); n++; }
    for (const id of ['t4', 't5', 't9']) tables.find(t => t.id === id).accessible = true;
    return { name: 'Haveli Courtyard — Mehendi', w: 26, h: 23,
      entrance: { x: 13, y: 22.4, name: 'Haveli gate' }, stage: { x: 10.5, y: 9.6, w: 5, h: 3.8, name: 'Mehendi gaddi' },
      dance: null, buffet: { x: .3, y: 5, w: 1, h: 12, name: 'Chaat counters' },
      heaters: [{ id: 'h1', name: 'Angithi 1', x: 7, y: 6, on: true }, { id: 'h2', name: 'Angithi 2', x: 19, y: 6, on: true }, { id: 'h3', name: 'Angithi 3', x: 7, y: 17, on: true }, { id: 'h4', name: 'Angithi 4', x: 19, y: 17, on: true }, { id: 'h5', name: 'Angithi 5', x: 13, y: 3.6, on: true }, { id: 'h6', name: 'Angithi 6', x: 21.6, y: 11.5, on: true }, { id: 'h7', name: 'Angithi 7', x: 4.4, y: 11.5, on: true }, { id: 'h8', name: 'Angithi 8', x: 11, y: 16.6, on: true }, { id: 'h9', name: 'Angithi 9', x: 15, y: 16.6, on: true }],
      doors: [{ id: 'd1', name: 'Haveli gate', x: 13, y: 23, strength: .55 }, { id: 'd2', name: 'Open terrace side', x: 26, y: 11, strength: .55 }], tables };
  }
  function makeVenue() {
    const tables = [];
    // 6 rows x 7 cols of 10-seat rounds; aisle in the middle column gap
    const xs = [3.2, 7.0, 10.8, 14.6, 21.4, 25.2, 29.0];
    const ys = [6.2, 9.6, 13.0, 16.4, 19.8, 23.2];
    let n = 1;
    for (const y of ys) for (const x of xs) {
      tables.push({ id: 't' + n, name: 'T' + n, x, y, shape: 'round', r: 0.85, seats: 10, accessible: false });
      n++;
    }
    // banquet tables for family elders near stage
    tables.push({ id: 't' + n, name: 'T' + n, x: 11.2, y: 3.3, shape: 'rect', w: 3.0, h: 0.9, seats: 8, accessible: false }); n++;
    tables.push({ id: 't' + n, name: 'T' + n, x: 21.0, y: 3.3, shape: 'rect', w: 3.0, h: 0.9, seats: 8, accessible: false }); n++;
    // wheelchair-clear tables: along the central aisle and near entrance
    for (const id of ['t25', 't26', 't32', 't33', 't39', 't40']) tables.find(t => t.id === id).accessible = true;
    return {
      name: 'Rosewood Lawns — Winter Marquee', w: 32, h: 27,
      entrance: { x: 18, y: 26.4, name: 'Main entrance' },
      stage: { x: 12, y: 0.4, w: 8, h: 2.0, name: 'Stage' },
      dance: { x: 16.6, y: 8.6, w: 3.0, h: 9.0, name: 'Dance floor' },
      buffet: { x: 0.3, y: 4.5, w: 1.0, h: 17, name: 'Buffet' },
      heaters: [
        { id: 'h1', name: 'Heater 1', x: 5.1, y: 7.9, on: true },
        { id: 'h2', name: 'Heater 2', x: 12.7, y: 7.9, on: true },
        { id: 'h3', name: 'Heater 3', x: 23.3, y: 7.9, on: true },
        { id: 'h4', name: 'Heater 4', x: 8.0, y: 4.3, on: true },
        { id: 'h5', name: 'Heater 5', x: 27.1, y: 11.3, on: true },
        { id: 'h6', name: 'Heater 6', x: 5.1, y: 14.7, on: true },
        { id: 'h7', name: 'Heater 7', x: 23.3, y: 14.7, on: true },
        { id: 'h8', name: 'Heater 8', x: 16.0, y: 3.6, on: true },
        { id: 'h9', name: 'Heater 9', x: 12.7, y: 18.1, on: true },
        { id: 'h10', name: 'Heater 10', x: 18.0, y: 21.5, on: true }
      ],
      doors: [
        { id: 'd1', name: 'Main entrance', x: 18, y: 27, strength: 0.75 },
        { id: 'd2', name: 'Catering door', x: 32, y: 21, strength: 0.6 },
        { id: 'd3', name: 'Garden flap', x: 0, y: 25, strength: 0.5 }
      ],
      tables
    };
  }

  function makeGuests(target) {
    target = target || 395;
    const r = rng(2026);
    const pick = a => a[(r() * a.length) | 0];
    const guests = [];
    let gid = 1, pid = 1;
    const add = (o) => { const g = Object.assign({ id: 'g' + (gid++), rsvp: 'yes', wheelchair: false, age: 'adult', pinned: false }, o); guests.push(g); return g; };

    // Named VIPs used in the demo script
    const p1 = 'p' + (pid++);
    add({ name: 'Kishan Lal Sharma (Dadaji)', short: 'Dadaji', party: p1, side: 'bride', age: 'elder' });
    add({ name: 'Kamla Devi Sharma (Dadi)', short: 'Dadi', party: p1, side: 'bride', age: 'elder', wheelchair: true });
    const p2 = 'p' + (pid++);
    add({ name: 'Ramesh Malhotra (Ramesh Mama)', short: 'Ramesh Mama', party: p2, side: 'bride' });
    add({ name: 'Sunita Malhotra', party: p2, side: 'bride' });
    const p3 = 'p' + (pid++);
    add({ name: 'Suresh Kapoor (Suresh Chacha)', short: 'Suresh Chacha', party: p3, side: 'groom' });
    add({ name: 'Rekha Kapoor', party: p3, side: 'groom' });
    add({ name: 'Kabir Kapoor', party: p3, side: 'groom', age: 'child' });

    let wcLeft = 4;
    while (guests.length < target) {
      const side = r() < 0.5 ? 'bride' : 'groom';
      const sur = pick(side === 'bride' ? SUR_B : SUR_G);
      const party = 'p' + (pid++);
      const roll = r();
      const size = roll < 0.1 ? 1 : roll < 0.38 ? 2 : roll < 0.58 ? 3 : roll < 0.82 ? 4 : roll < 0.93 ? 5 : 6;
      const left = target - guests.length;
      const sz = Math.min(size, left);
      const withElders = sz >= 3 && r() < 0.32;
      for (let k = 0; k < sz; k++) {
        if (withElders && k < 2 && sz >= 4) {
          const g = add({ name: `${k ? pick(ELDER_F) : pick(ELDER_M)} ${sur}`, party, side, age: 'elder' });
          if (wcLeft > 0 && r() < 0.18) { g.wheelchair = true; wcLeft--; }
        } else if (withElders && k === 0) {
          add({ name: `${r() < 0.5 ? pick(ELDER_M) : pick(ELDER_F)} ${sur}`, party, side, age: 'elder' });
        } else if (k >= 2 && r() < 0.55) {
          add({ name: `${pick(KIDS)} ${sur}`, party, side, age: 'child' });
        } else {
          add({ name: `${(k % 2 ? pick(FEMALE) : pick(MALE))} ${sur}`, party, side });
        }
      }
    }
    // single elders travelling alone, some wheelchair
    while (wcLeft > 0) { const g = guests.find(x => x.age === 'elder' && !x.wheelchair && x.party !== p1 && r() < 0.05); if (g) { g.wheelchair = true; wcLeft--; } }
    return guests;
  }

  function makeRules(guests) {
    const by = s => guests.find(g => g.short === s);
    const rules = [
      { id: 'r1', type: 'apart', a: by('Ramesh Mama').id, b: by('Suresh Chacha').id, note: 'The two uncles — property dispute since 2019' }
    ];
    // a few more realistic ones
    const adults = guests.filter(g => g.age === 'adult');
    const gb = adults.filter(g => g.side === 'groom'), bb = adults.filter(g => g.side === 'bride');
    rules.push({ id: 'r2', type: 'together', a: bb[12 % bb.length].id, b: gb[30 % gb.length].id, note: 'College roommates — introduced the couple' });
    rules.push({ id: 'r3', type: 'apart', a: adults[40 % adults.length].id, b: adults[97 % adults.length].id, note: 'Ex-business partners' });
    return rules;
  }

  function lateFamily(startId) {
    let id = startId;
    const party = 'p-late-gupta';
    return [
      { id: 'g' + (id++), name: 'Shanti Devi Gupta (Nani)', party, side: 'bride', age: 'elder', wheelchair: true, rsvp: 'yes', late: true },
      { id: 'g' + (id++), name: 'Vinod Gupta', party, side: 'bride', age: 'adult', rsvp: 'yes', late: true },
      { id: 'g' + (id++), name: 'Seema Gupta', party, side: 'bride', age: 'adult', rsvp: 'yes', late: true },
      { id: 'g' + (id++), name: 'Aarav Gupta', party, side: 'bride', age: 'child', rsvp: 'yes', late: true },
      { id: 'g' + (id++), name: 'Pari Gupta', party, side: 'bride', age: 'child', rsvp: 'yes', late: true }
    ];
  }

  const TEMPLATES = {
    hall: { title: 'Banquet hall', guests: 128, venue: makeVenueHall, blurb: '15 tables · stage, dance floor, buffet' },
    marquee: { title: 'Winter lawn marquee', guests: 395, venue: makeVenue, blurb: '44 tables · heaters · open entrance' },
    courtyard: { title: 'Haveli courtyard mehendi', guests: 108, venue: makeVenueCourtyard, blurb: '13 tables around the gaddi · angithis' }
  };
  function makeDemo(kind) {
    const T = TEMPLATES[kind] || TEMPLATES.hall;
    const venue = T.venue();
    const guests = makeGuests(T.guests);
    const rules = makeRules(guests);
    return {
      event: { couple: 'Ananya ❤ Rohan', title: 'Winter Reception', date: '2027-01-23', city: 'New Delhi' },
      venue, guests, rules
    };
  }
  const api = { makeDemo, lateFamily, TEMPLATES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MehfilData = api;
})(typeof self !== 'undefined' ? self : this);
