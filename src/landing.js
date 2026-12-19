/* Mehfil landing page (#home). Every number on this page is computed live by the solver on sample weddings. */
(function (root) {
  'use strict';
  const I = root.MehfilIcons;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); return e; };
  const ic = (n, s) => I.html(n, s);
  const SEATCOL = g => !g ? '#fff' : g.wheelchair ? '#7B5CD6' : g.age === 'elder' ? '#E0902B' : g.age === 'child' ? '#3BA3D9' : '#5B3A52';

  function mount(ctx) {
    const { SV, DT } = ctx;
    const app = document.getElementById('app');
    app.style.display = 'block';
    document.title = 'Mehfil — seating charts for Indian weddings';
    const T = DT.TEMPLATES;
    app.innerHTML = `
<div class="lp">
  <div class="lp-ann"><span class="newtag">NEW</span> Plan your own wedding in three steps: details, venue, guest list. <a href="#new" data-new="1">Start now →</a></div>
  <header class="lp-nav">
    <a class="lp-logo" href="#home" aria-label="Mehfil home">${logoMark()}<span>Mehfil<i>.</i></span></a>
    <nav class="lp-links"><a href="#how">How it works</a><a href="#templates">Venues</a><a href="#guests">For guests</a><a href="#faq">FAQ</a></nav>
    <a class="pill outline" href="#new" data-new="1">Start a seating plan</a>
  </header>

  <section class="hero">
    <div class="wrap hero-grid">
      <div>
        <a class="badge" href="#latersvp"><span class="newtag">NEW</span> Re-plan in one click when Nani is coming too <span aria-hidden="true">⟶</span></a>
        <p class="eyebrow"><span></span>Seating charts for Indian weddings</p>
        <h1>Every mehmaan<br><em>gets a warm seat.</em></h1>
        <p class="lede">Draw your hall, paste the guest list, and Mehfil seats everyone: Dadi near the heater, wheelchairs at clear tables, every family together and Ramesh Mama nowhere near Suresh Chacha.</p>
        <div class="cta-row"><a class="pill dark" href="#new" data-new="1">Start my seating plan</a><a class="pill outline" href="#plan" data-tpl="hall">Try the sample wedding</a></div>
        <div class="stats">
          <div><b id="sTime">…</b><span id="sTimeL">to seat every guest</span></div>
          <div><b id="sEld">…</b><span>elders kept warm</span></div>
          <div><b id="sFam">…</b><span>families sat together</span></div>
        </div>
        <p class="tiny-note">Live: solved in your browser just now, on a sample wedding.</p>
      </div>
      <figure class="exhibit">
        <div class="ex-card">
          <span class="livepill"><i></i>Live · Table 25</span>
          ${heroArt()}
          <span class="fig">Fig. 01 / 03</span>
        </div>
        <figcaption class="ex-note"><span>Exhibit A</span><b>The warmest chair in the hall.</b><small>Reserved for Dadi: next to a heater, far from the door.</small></figcaption>
      </figure>
    </div>
  </section>

  <section class="sec" id="how">
    <div class="wrap">
      <h2 class="tc">How it works</h2>
      <p class="tc sub">No sign-up, nothing to install. Four steps from guest list to seated wedding.</p>
      <ol class="how">
        <li><span class="hn">1</span>${ic('heart', 26)}<h3>Name the wedding</h3><p>Couple, function and date. Reception, sangeet or mehendi: each gets its own plan.</p></li>
        <li><span class="hn">2</span>${ic('map', 26)}<h3>Pick your venue</h3><p>Lawn marquee, banquet hall, courtyard or an empty hall. Drag tables to match yours.</p></li>
        <li><span class="hn">3</span>${ic('users', 26)}<h3>Add guests, click seat</h3><p>Paste names or upload Excel as CSV. One click seats everyone the way the family would.</p></li>
        <li><span class="hn">4</span>${ic('qr', 26)}<h3>Share with guests</h3><p>Send each guest a WhatsApp link or print QR cards. Their phone guides them to the chair.</p></li>
      </ol>
      <div class="tc"><a class="pill dark" href="#new" data-new="1">Start my seating plan</a></div>
    </div>
  </section>

  <section class="sec" id="templates">
    <div class="wrap">
      <h2 class="tc">Start from a venue like yours</h2>
      <p class="tc sub">Pick the closest layout, then drag tables to match your venue. You can also start from an empty hall.</p>
      <div class="tcards">
        ${Object.entries(T).map(([k, t]) => `<article class="tcard"><div class="tc-img"><svg id="tpl-${k}" viewBox="0 0 10 8" role="img" aria-label="${t.title} layout"></svg></div>
          <div class="tc-body"><h3>${t.title}</h3><p class="g">${t.guests} guests</p><p class="b">${t.blurb}</p><a class="btn-dark" href="#new" data-new="${k}">Use this venue</a></div></article>`).join('')}
      </div>
    </div>
  </section>

  <section class="sec paper2" id="chaos">
    <div class="wrap">
      <p class="eyebrow tc"><span></span>From the family group to a seating chart</p>
      <h2 class="tc">From WhatsApp chaos to <em>every seat explained.</em></h2>
      <p class="tc sub">Paste the guest list and the family's messages. Mehfil turns "keep Mama and Chacha apart" into a rule, seats everyone, and tells you why Dadaji is at T25.</p>
      <div class="ba" id="ba">
        <div class="ba-l">${chaosArt()}</div>
        <div class="ba-r" id="baR"><svg id="baPlan" viewBox="1.6 7.2 12.6 6.9" role="img" aria-label="Part of the seating plan with guest initials"></svg></div>
        <div class="ba-line" id="baLine"><button class="ba-knob" aria-label="Drag to compare">‹ ›</button></div>
        <span class="ba-tag l">Before</span><span class="ba-tag r">After</span>
      </div>
    </div>
  </section>

  <section class="sec" id="latersvp">
    <div class="wrap split">
      <div>
        <p class="eyebrow"><span></span>When plans change at 9:47 pm</p>
        <h2>Move one family, <em>not the whole hall.</em></h2>
        <blockquote class="wa"><span>Bua ji · WhatsApp · 9:47 pm</span>Beta, Nani ko bhi le aa rahe hain. Hum 5 log honge. She's in a wheelchair now 🙏</blockquote>
        <p class="body">Starting over would reshuffle hundreds of people and undo every promise you've made to relatives. Mehfil keeps your plan, finds the family a warm, wheelchair-clear table, and moves the fewest guests it can. Everyone who moved is highlighted, so you know exactly who to tell.</p>
      </div>
      <div class="compare">
        <p class="cmp-title">Guests who have to change tables</p>
        ${cmpRow('Late RSVP: Gupta family of 5', 'cLate')}
        ${cmpRow('A heater stops working at 8:15 pm', 'cHeat')}
        <p class="cmp-note">Computed just now on the sample wedding. "Start over" means re-solving the same guest list from scratch.</p>
      </div>
    </div>
  </section>

  <section class="sec paper2" id="guests">
    <div class="wrap split">
      <div class="guest-art">
        <div class="invite" aria-label="Printed invitation card with a seat QR code">
          <div class="inv-in">
            <small>Sharma & Kapoor parivaar invite you to the</small>
            <b>Winter Reception</b>
            <span class="inv-c">Ananya ♥ Rohan</span>
            <small>Saturday, 23 January 2027 · Rosewood Banquet Hall</small>
            <div class="inv-qr" id="invQr"></div>
            <small class="inv-s">Scan for your seat</small>
          </div>
        </div>
        <div class="pv dark">
          <div class="pv-top">Finding T25 · Seat 2</div>
          <svg viewBox="-50 -50 100 100" class="pv-arrow"><path d="M0,-40 L27,4 L10,4 L10,36 L-10,36 L-10,4 L-27,4 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round" transform="rotate(-24)"/></svg>
          <div class="pv-dist">4.2<small>m</small></div><div class="pv-hint">slightly left</div>
        </div>
      </div>
      <div>
        <p class="eyebrow"><span></span>On the day</p>
        <h2>Guests scan the card. <em>Their phone points to the chair.</em></h2>
        <p class="body">The QR on the invite or the entrance standee opens in the phone camera, with no app and no login. Guests see their table on a map, walking directions, and a big arrow that counts down the metres to their chair, the way you find an AirTag. Try it: scan the card with your phone.</p>
        <ul class="ticks">
          <li>${ic('compass', 20)}<span>Uses the phone's compass and steps from the entrance. Phones can't do indoor GPS, so the map and directions are always there too.</span></li>
          <li>${ic('refresh', 20)}<span>The link is live: if the family re-plans after printing, the same card shows the new seat.</span></li>
          <li>${ic('users', 20)}<span>Shows who they're sitting with, so Dadi knows Kamla will be there.</span></li>
        </ul>
      </div>
    </div>
  </section>




  <section class="sec paper2" id="faq">
    <div class="wrap narrow">
      <h2 class="tc">Questions families ask</h2>
      ${faq('How do I plan another wedding or function?', 'In the planner, click New in the left bar. Each wedding, sangeet or mehendi gets its own venue, guest list and plan. Switch between them under Weddings.')}
      ${faq('Do guests need to download an app?', 'No. The QR opens a web page from the phone\'s camera. It works on any recent iPhone or Android phone.')}
      ${faq('How exact is the arrow to the seat?', 'Good enough to walk to the right table, usually within a chair or two. It uses the compass and counts steps from the entrance, so it can drift in a hall full of metal and lights. Guests can re-centre it, and the map and written directions are always on the page.')}
      ${faq('We changed the plan after printing the cards. Now what?', 'Nothing needs reprinting. Each QR is a live link to that guest, so it always shows their current table.')}
      ${faq('Can I start from our Excel sheet?', 'Yes. Paste it or upload a CSV with name, family, side, age group and wheelchair columns. The same family value keeps a household together.')}
      ${faq('Will it ever seat the two uncles together?', 'No. Keep-apart is a hard rule. If the hall is too full to honour it, Mehfil tells you instead of quietly breaking it.')}
      ${faq('Can I use it on my phone?', 'Guests use it on their phones. The planner works best on a laptop or tablet, because you\'re dragging tables around a floor plan.')}
      ${faq('Who can see our guest list?', 'Only people you share the plan with. Guests see only their own seat and the first names of family at their table.')}
    </div>
  </section>

  <footer class="foot">
    <div class="wrap foot-grid">
      <div><h2>Your seating chart, <em>done before the haldi.</em></h2><a class="pill coral" href="#new" data-new="1">Start my seating plan</a></div>
      <div class="foot-meta"><a class="lp-logo light" href="#home">${logoMark()}<span>Mehfil<i>.</i></span></a>
        <p>Runs on AWS: Amplify, API Gateway, Step Functions, Lambda and DynamoDB. Built for WeMakeDevs Winter Hacks 2026. Sample data only. QR codes by qrcode-generator (MIT). Fonts: Fraunces, Inter, Space Grotesk, JetBrains Mono (SIL OFL).</p></div>
    </div>
  </footer>
</div>`;

    app.querySelectorAll('a[href^="#"]').forEach(a => {
      const id = a.getAttribute('href').slice(1);
      if (a.dataset.tpl) { a.addEventListener('click', e => { e.preventDefault(); ctx.loadTemplate(a.dataset.tpl); }); return; }
      if (a.dataset.new) { a.addEventListener('click', e => { e.preventDefault(); ctx.newPlan(a.dataset.new === '1' ? null : a.dataset.new); }); return; }
      if (['home', 'plan'].includes(id)) return;
      a.addEventListener('click', e => { const t = document.getElementById(id); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); } });
    });
    bindSlider();
    if (ctx.guestLink) ctx.guestLink().then(url => { const q = document.getElementById('invQr'); if (q && url && root.qrcode) { const qr = root.qrcode(0, 'L'); qr.addData(url); qr.make(); q.innerHTML = qr.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); } }).catch(() => {});
    setTimeout(() => compute(SV, DT), 40);
  }

  function logoMark() {
    return `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#1A0F0C"/>
      <path d="M6 11c4.7 3 23.3 3 28 0" stroke="#F2C85A" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${[[11, 13.2], [20, 14], [29, 13.2]].map(([x, y], i) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 13 + (i === 1 ? 3 : 0)}" stroke="#F2C85A" stroke-width="1"/>` + [0, 1, 2].map(k => `<circle cx="${x}" cy="${y + 4 + k * 4.4}" r="2.2" fill="${k % 2 ? '#F2C85A' : '#F07050'}"/>`).join('')).join('')}
      <path d="M20 31c-2 1.5-2 4 0 5.5 2-1.5 2-4 0-5.5z" fill="#7BC47F"/></svg>`;
  }

  // Line-art hero: a patio heater with a face, a chai cup, and Dadi's chair with a shawl and a marigold garland
  function heroArt() {
    const k = '#1A0F0C';
    return `<svg class="ex-art" viewBox="0 0 400 470" role="img" aria-label="Illustration of a cheerful patio heater warming an empty chair draped with a shawl">
      <g fill="none" stroke="${k}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
        <!-- heater -->
        <path d="M95 92 L245 92 L222 130 L118 130 Z" fill="#F2C85A"/>
        <path d="M128 92 C125 60 150 52 148 30 C170 50 165 70 170 92" fill="#FF8A4C"/>
        <path d="M172 92 C172 70 192 64 192 46 C210 64 206 80 208 92" fill="#FFD27A"/>
        <rect x="150" y="130" width="40" height="250" rx="20" fill="#FFF4E4"/>
        <path d="M110 408 C110 386 230 386 230 408 Z" fill="#F2C85A"/>
        <path d="M150 380 L190 380 L198 396 L142 396 Z" fill="#FFF4E4"/>
        <circle cx="162" cy="196" r="5" fill="${k}"/><circle cx="180" cy="196" r="5" fill="${k}"/>
        <path d="M160 214 C166 224 176 224 182 214"/>
        <path d="M150 250 C120 250 100 236 92 214"/>
        <path d="M190 250 C214 254 232 268 240 286"/>
        <path d="M78 204 L104 204 L100 228 L82 228 Z" fill="#fff"/><path d="M104 210 C114 210 114 222 102 222"/>
        <path d="M86 196 C84 188 90 186 88 178 M96 196 C94 188 100 186 98 178" stroke-width="4"/>
        <!-- warmth waves -->
        <path d="M262 120 C276 110 276 96 262 86" stroke="#FFF4E4" stroke-width="5"/>
        <path d="M284 132 C304 116 304 92 284 76" stroke="#FFF4E4" stroke-width="5"/>
        <!-- chair -->
        <path d="M262 240 C258 200 300 186 330 196 C350 202 356 220 352 250 L346 318 L268 318 Z" fill="#FFF4E4"/>
        <path d="M252 318 L362 318 L358 342 L256 342 Z" fill="#F07050"/>
        <path d="M264 342 L256 420 M350 342 L360 420 M292 342 L290 404 M326 342 L330 404"/>
        <!-- shawl -->
        <path d="M268 228 C296 250 330 248 350 226 L344 290 C326 304 290 300 274 286 Z" fill="#7B5CD6"/>
        <path d="M282 292 L278 312 M300 298 L298 316 M320 298 L322 316 M338 290 L342 308" stroke-width="4"/>
        <!-- garland on chair back -->
      </g>
      ${[0, 1, 2, 3, 4, 5, 6].map(i => { const t = i / 6, x = 270 + t * 80, y = 206 - Math.sin(t * Math.PI) * -14; return `<circle cx="${x}" cy="${y}" r="9" fill="${i % 2 ? '#F2C85A' : '#FF8A4C'}" stroke="${k}" stroke-width="4"/>`; }).join('')}
      <g stroke="#FFF4E4" stroke-width="5" stroke-linecap="round" fill="none"><path d="M40 300 L52 300 M46 294 L46 306"/><path d="M360 150 L372 150 M366 144 L366 156"/><path d="M60 430 L68 430 M64 426 L64 434"/></g>
    </svg>`;
  }

  // Hand-drawn "before": graph paper, blue-pen tables, crossed-out names, sticky notes, WhatsApp bubbles
  function chaosArt() {
    const pen = '#2B4C9B';
    return `<svg viewBox="0 0 840 460" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Messy hand-drawn seating sketch with sticky notes and chat messages">
      <defs><pattern id="gp" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#C9D6EA" stroke-width="1"/></pattern></defs>
      <rect width="840" height="460" fill="#F7F3E8"/><rect width="840" height="460" fill="url(#gp)"/>
      <g fill="none" stroke="${pen}" stroke-width="2.6" stroke-linecap="round">
        <path d="M40 36 C300 30 560 40 800 34 L806 430 C560 436 300 428 46 434 Z"/>
        <path d="M300 50 C360 46 480 48 540 52 L536 96 C470 92 370 94 302 96 Z"/>
        ${[[140, 170], [300, 190], [140, 330], [320, 340]].map(([x, y], i) => `<path d="M${x - 52} ${y} C${x - 54} ${y - 50} ${x + 50} ${y - 56} ${x + 54} ${y - 4} C${x + 56} ${y + 46} ${x - 46} ${y + 54} ${x - 52} ${y} Z"/><text x="${x}" y="${y + 8}" fill="${pen}" stroke="none" font-family="Caveat, 'Comic Sans MS', cursive" font-size="26" text-anchor="middle">T${i + 1}</text>`).join('')}
        <path d="M250 300 L390 380 M390 300 L250 380" stroke="#C0392B" stroke-width="3"/>
      </g>
      <g font-family="Caveat, 'Comic Sans MS', cursive" fill="${pen}" font-size="21">
        <text x="420" y="78" text-anchor="middle">stage</text>
        <text x="92" y="112" transform="rotate(-5 92 112)">Dadaji, Dadi</text>
        <text x="250" y="134" transform="rotate(4 250 134)"><tspan text-decoration="line-through">Ramesh mama</tspan></text>
        <text x="96" y="272" transform="rotate(-3 96 272)">Suresh ch. + Rekha</text>
        <text x="282" y="290" transform="rotate(3 282 290)">Guptas??</text>
        <text x="460" y="420" transform="rotate(-2 460 420)">door — too cold for elders!!</text>
        <path d="M600 424 C640 424 660 410 680 396" fill="none" stroke="${pen}" stroke-width="2.4"/>
      </g>
      <g transform="rotate(4 520 180)"><rect x="450" y="130" width="160" height="110" fill="#FFE27A"/><text x="464" y="170" font-family="Caveat, 'Comic Sans MS', cursive" font-size="25" fill="#3A2A1E">Mama ≠ Chacha!!</text><text x="464" y="204" font-family="Caveat, 'Comic Sans MS', cursive" font-size="22" fill="#3A2A1E">NOT same table</text></g>
      <g transform="rotate(-5 560 300)"><rect x="500" y="262" width="150" height="96" fill="#FFB3A1"/><text x="512" y="300" font-family="Caveat, 'Comic Sans MS', cursive" font-size="23" fill="#3A2A1E">Nani near heater</text><text x="512" y="332" font-family="Caveat, 'Comic Sans MS', cursive" font-size="23" fill="#3A2A1E">(wheelchair!)</text></g>
      <g font-family="Inter, sans-serif" font-size="15"><rect x="650" y="110" width="170" height="64" rx="12" fill="#DCF8C6"/><text x="662" y="134" fill="#13301B">+5 log aa rahe hain</text><text x="662" y="156" fill="#13301B">Nani bhi 🙏</text>
        <rect x="660" y="190" width="160" height="44" rx="12" fill="#fff"/><text x="672" y="217" fill="#3A2A1E">Mama ko door rakhna</text>
        <rect x="650" y="250" width="170" height="44" rx="12" fill="#DCF8C6"/><text x="662" y="277" fill="#13301B">Heater kahan hai?</text></g>
    </svg>`;
  }

  function cmpRow(label, id) {
    return `<div class="cmp-row"><div class="cmp-label">${label}</div>
      <div class="bar m"><i id="${id}M" style="width:0"></i><b><span id="${id}Mn">…</span> with Mehfil</b></div>
      <div class="bar f"><i id="${id}F" style="width:0"></i><b><span id="${id}Fn">…</span> if you start over</b></div></div>`;
  }
  function faq(q, a) { return `<details><summary>${q}<span class="pl">${I.html('plus', 18)}</span></summary><p>${a}</p></details>`; }

  function bindSlider() {
    const ba = document.getElementById('ba'); if (!ba) return;
    const R = document.getElementById('baR'), L = document.getElementById('baLine');
    let pct = 50, drag = false;
    const set = p => { pct = Math.max(4, Math.min(96, p)); R.style.clipPath = `inset(0 0 0 ${pct}%)`; L.style.left = pct + '%'; };
    const at = e => { const r = ba.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
    ba.addEventListener('pointerdown', e => { drag = true; ba.setPointerCapture(e.pointerId); at(e); });
    ba.addEventListener('pointermove', e => { if (drag) at(e); });
    ba.addEventListener('pointerup', () => drag = false);
    L.querySelector('button').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') set(pct - 5); if (e.key === 'ArrowRight') set(pct + 5); });
    set(50);
  }

  // ---------- live numbers + renders ----------
  function compute(SV, DT) {
    const demo = DT.makeDemo('hall');
    const input = { venue: demo.venue, guests: demo.guests, rules: demo.rules };
    const t0 = performance.now();
    const p1 = SV.solve(input);
    const ms = Math.round(performance.now() - t0);
    const m = p1.metrics;
    setHTML('sTime', `${ms}<i>ms</i>`); setHTML('sEld', `${m.eldersWarm}<i>/${m.elders}</i>`); setHTML('sFam', `${m.intact}<i>/${m.parties}</i>`);
    drawVenue(document.getElementById('tpl-hall'), SV, demo.venue, demo.guests, p1);
    setHTML('sTimeL', `to seat ${demo.guests.length} guests`);
    drawVenue(document.getElementById('baPlan'), SV, demo.venue, demo.guests, p1, { names: true, viewBox: '1.6 7.2 12.6 6.9' });
    const later = [];
    later.push(() => { for (const k of ['marquee', 'courtyard']) { const d = DT.makeDemo(k); const p = SV.solve({ venue: d.venue, guests: d.guests, rules: d.rules }); drawVenue(document.getElementById('tpl-' + k), SV, d.venue, d.guests, p); } });
    later.push(() => {
      const late = DT.lateFamily(10000);
      const input2 = { ...input, guests: demo.guests.concat(late) };
      const p2 = SV.replan(input2, p1);
      const fresh = SV.solve(input2, { seed: 99 });
      let fm = 0; for (const g of demo.guests) if (fresh.assignments[g.id].tableId !== p1.assignments[g.id].tableId) fm++;
      let pick = null;
      for (const hh of demo.venue.heaters) {
        const v = JSON.parse(JSON.stringify(demo.venue)); v.heaters.find(x => x.id === hh.id).on = false;
        const r = SV.replan({ ...input2, venue: v }, p2);
        if (r.metrics.hard === 0 && r.metrics.eldersWarm === r.metrics.elders && r.moves.length <= 12 && (!pick || r.moves.length > pick.p.moves.length)) pick = { v, p: r, name: hh.name };
      }
      if (!pick) { const v = JSON.parse(JSON.stringify(demo.venue)); v.heaters[0].on = false; pick = { v, p: SV.replan({ ...input2, venue: v }, p2), name: v.heaters[0].name }; }
      const v3 = pick.v, input3 = { ...input2, venue: v3 }, p3 = pick.p;
      const lab = document.querySelector('#cHeatM')?.closest('.cmp-row')?.querySelector('.cmp-label'); if (lab) lab.textContent = `${pick.name} stops working at 8:15 pm`;
      const fresh3 = SV.solve(input3, { seed: 99 });
      let fm3 = 0; for (const g of input2.guests) if (fresh3.assignments[g.id].tableId !== p2.assignments[g.id].tableId) fm3++;
      bars('cLate', p2.moves.length, fm, input.guests.length);
      bars('cHeat', p3.moves.length, fm3, input2.guests.length);
    });
    let i = 0; const next = () => { if (i < later.length) { later[i++](); setTimeout(next, 30); } }; setTimeout(next, 30);
  }
  function setHTML(id, v) { const e = document.getElementById(id); if (e) e.innerHTML = v; }
  function bars(id, mine, fresh, total) {
    const w = x => `${Math.max(2, x / total * 100)}%`;
    const a = document.getElementById(id + 'M'), b = document.getElementById(id + 'F'); if (!a) return;
    requestAnimationFrame(() => { a.style.width = w(mine); b.style.width = w(fresh); });
    setHTML(id + 'Mn', mine); setHTML(id + 'Fn', fresh);
  }
  const heatCache = new Map();
  function heat(SV, venue) {
    const key = venue.name; if (heatCache.has(key)) return heatCache.get(key);
    const res = 3, W = Math.round(venue.w * res), H = Math.round(venue.h * res);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const w = SV.warmthAt(venue, (x + .5) / res, (y + .5) / res); const i = (y * W + x) * 4;
      if (w < .5) { const t = w / .5; img.data.set([90 + 160 * t, 140 + 105 * t, 230 + 10 * t, 90 * (1 - t) + 6], i); }
      else { const t = (w - .5) / .5; img.data.set([250 - 10 * t, 245 - 133 * t, 235 - 155 * t, 6 + 95 * t], i); }
    }
    ctx.putImageData(img, 0, 0); const u = c.toDataURL(); heatCache.set(key, u); return u;
  }
  function initials(n) { const p = n.replace(/\(.*\)/, '').trim().split(/\s+/); return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); }
  function drawVenue(svg, SV, venue, guests, plan, opts = {}) {
    if (!svg) return;
    svg.setAttribute('viewBox', opts.viewBox || `-0.6 -0.6 ${venue.w + 1.2} ${venue.h + 1.2}`);
    svg.innerHTML = '';
    svg.append(el('rect', { x: -40, y: -40, width: venue.w + 80, height: venue.h + 80, fill: '#F6F4EF' }));
    svg.append(el('rect', { x: 0, y: 0, width: venue.w, height: venue.h, rx: .4, fill: '#FFFDF9', stroke: '#E4DCCD', 'stroke-width': .08 }));
    svg.append(el('image', { href: heat(SV, venue), x: 0, y: 0, width: venue.w, height: venue.h, preserveAspectRatio: 'none' }));
    const z = (o, f, s) => o && svg.append(el('rect', { x: o.x, y: o.y, width: o.w, height: o.h, rx: .3, fill: f, stroke: s || 'none', 'stroke-width': .06 }));
    z(venue.stage, '#8B5CF6'); z(venue.dance, '#F59E0B', null); z(venue.buffet, '#22B8CF');
    if (venue.dance) svg.lastChild.setAttribute('opacity', '.85');
    const gById = new Map(guests.map(g => [g.id, g]));
    const occ = new Map();
    for (const [gid, a] of Object.entries(plan.assignments)) { if (!occ.has(a.tableId)) occ.set(a.tableId, new Map()); occ.get(a.tableId).set(a.seat, gid); }
    for (const t of venue.tables) {
      if (t.shape === 'rect') svg.append(el('rect', { x: t.x - t.w / 2, y: t.y - t.h / 2, width: t.w, height: t.h, rx: .15, fill: '#E8D3A9', stroke: '#C9A96E', 'stroke-width': .06 }));
      else svg.append(el('circle', { cx: t.x, cy: t.y, r: t.r, fill: '#E8D3A9', stroke: '#C9A96E', 'stroke-width': .06 }));
      if (opts.names) { const tl = el('text', { x: t.x, y: t.y + .16, 'text-anchor': 'middle', 'font-size': .45, 'font-weight': 700, fill: '#5A3A2E', 'font-family': 'Inter, sans-serif' }); tl.textContent = t.name; svg.append(tl); }
      const seats = SV.tableSeatPositions(t), m = occ.get(t.id) || new Map();
      seats.forEach((p, i) => {
        const g = gById.get(m.get(i));
        if (opts.names) {
          const a = Math.atan2(p.y - t.y, p.x - t.x) * 180 / Math.PI + 90;
          const gEl = el('g', { transform: `translate(${p.x},${p.y}) rotate(${a})` });
          gEl.append(el('rect', { x: -.27, y: -.32, width: .54, height: .64, rx: .08, fill: g ? SEATCOL(g) : '#fff', stroke: g ? 'none' : '#C9A96E', 'stroke-width': .03 }));
          if (g) { const tx = el('text', { x: 0, y: .09, 'text-anchor': 'middle', 'font-size': .23, 'font-weight': 700, fill: '#fff', 'font-family': 'Inter, sans-serif' }); tx.textContent = initials(g.name); gEl.append(tx); }
          svg.append(gEl);
        } else svg.append(el('circle', { cx: p.x, cy: p.y, r: .28, fill: g ? SEATCOL(g) : '#fff', stroke: g ? 'none' : '#C9A96E', 'stroke-width': .04 }));
      });
    }
    for (const h of venue.heaters) svg.append(el('circle', { cx: h.x, cy: h.y, r: .34, fill: '#F07050', stroke: '#fff', 'stroke-width': .1 }));
    svg.append(el('rect', { x: venue.entrance.x - 1.4, y: venue.h - .12, width: 2.8, height: .4, rx: .2, fill: '#1A0F0C' }));
  }

  function drawLayout(svg, SV, venue) { drawVenue(svg, SV, venue, [], { assignments: {} }); }
  root.MehfilLanding = { mount, logoMark, drawLayout };
})(typeof self !== 'undefined' ? self : this);
