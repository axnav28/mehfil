/* Mehfil 3D view — three.js (r128, loaded on demand). Read-only walkthrough of the current plan:
 * warmth map on the floor, glowing heaters, tables, chairs and guests coloured by type.
 * Drag to orbit, scroll to zoom, click a guest to inspect. */
(function (root) {
  'use strict';
  const SRC = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  let loading = null;
  function loadThree() {
    if (root.THREE) return Promise.resolve(root.THREE);
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = SRC; s.async = true;
      s.onload = () => root.THREE ? res(root.THREE) : rej(new Error('three.js did not load'));
      s.onerror = () => { loading = null; rej(new Error('Could not load the 3D engine. Check the internet connection.')); };
      document.head.append(s);
    });
    return loading;
  }

  const COL = { elder: 0xE0902B, child: 0x3BA3D9, adult: 0x6B4560, wc: 0x7B5CD6 };
  let S = null; // scene state

  function guestColor(g) { return g.wheelchair ? COL.wc : g.age === 'elder' ? COL.elder : g.age === 'child' ? COL.child : COL.adult; }

  function floorTexture(T, venue, warmthAt, heat) {
    const res = 16, W = Math.round(venue.w * res), H = Math.round(venue.h * res);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#F4F1EA'; ctx.fillRect(0, 0, W, H);
    if (heat) {
      const step = 4, img = ctx.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) {
        const w = warmthAt(venue, (x + step / 2) / res, (y + step / 2) / res);
        let r, g, b, a;
        if (w < .5) { const t = w / .5; r = 58 + 192 * t; g = 118 + 128 * t; b = 236; a = .78 * (1 - t) + .05; }
        else { const t = (w - .5) / .5; r = 250 - 15 * t; g = 246 - 174 * t; b = 238 - 200 * t; a = .05 + .8 * t; }
        for (let yy = y; yy < Math.min(H, y + step); yy++) for (let xx = x; xx < Math.min(W, x + step); xx++) {
          const i = (yy * W + xx) * 4;
          img.data[i] = img.data[i] * (1 - a) + r * a; img.data[i + 1] = img.data[i + 1] * (1 - a) + g * a; img.data[i + 2] = img.data[i + 2] * (1 - a) + b * a;
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    // subtle floor boards
    ctx.strokeStyle = 'rgba(120,100,70,.08)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += res) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    const tex = new T.CanvasTexture(c); tex.anisotropy = 4;
    if ('encoding' in tex) tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function label(T, text, opts = {}) {
    const c = document.createElement('canvas'); const s = 2;
    const fs = (opts.size || 30) * s;
    const ctx = c.getContext('2d'); ctx.font = `700 ${fs}px Inter, sans-serif`;
    const w = ctx.measureText(text).width + 24 * s; c.width = w; c.height = fs + 18 * s;
    ctx.font = `700 ${fs}px Inter, sans-serif`;
    ctx.fillStyle = opts.bg || 'rgba(26,15,12,.82)';
    const r = 12 * s; ctx.beginPath(); ctx.moveTo(r, 0); ctx.arcTo(w, 0, w, c.height, r); ctx.arcTo(w, c.height, 0, c.height, r); ctx.arcTo(0, c.height, 0, 0, r); ctx.arcTo(0, 0, w, 0, r); ctx.fill();
    ctx.fillStyle = opts.fg || '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 12 * s, c.height / 2 + 2);
    const tex = new T.CanvasTexture(c); if ('encoding' in tex) tex.encoding = T.sRGBEncoding;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    const k = (opts.scale || .5) / 40;
    sp.scale.set(c.width * k / s, c.height * k / s, 1);
    sp.renderOrder = 10;
    return sp;
  }

  function build(data) {
    const T = root.THREE;
    const { venue, guests, plan, moves, added, warmthAt, seatPositions, heat, selId } = data;
    const g = new T.Group();
    const X = x => x - venue.w / 2, Z = y => y - venue.h / 2;
    const M = (c, o = {}) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .75, metalness: 0 }, o));
    // floor
    const floor = new T.Mesh(new T.PlaneGeometry(venue.w, venue.h), new T.MeshStandardMaterial({ map: floorTexture(T, venue, warmthAt, heat), roughness: .95 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    const base = new T.Mesh(new T.BoxGeometry(venue.w + .6, .3, venue.h + .6), M(0xD8D2C8)); base.position.y = -.16; g.add(base);
    // zones
    const zone = (z, color, hgt, name) => {
      if (!z) return;
      const m = new T.Mesh(new T.BoxGeometry(z.w, hgt, z.h), M(color)); m.position.set(X(z.x + z.w / 2), hgt / 2, Z(z.y + z.h / 2)); m.castShadow = m.receiveShadow = true; g.add(m);
      const l = label(T, name, { bg: 'rgba(255,255,255,.85)', fg: '#1A0F0C', scale: .55 }); l.position.set(X(z.x + z.w / 2), hgt + .5, Z(z.y + z.h / 2)); g.add(l);
    };
    zone(venue.stage, 0x8B5CF6, .6, venue.stage && venue.stage.name || 'Stage');
    zone(venue.dance, 0xF59E0B, .04, 'Dance floor');
    zone(venue.buffet, 0x22B8CF, .9, venue.buffet && venue.buffet.name || 'Buffet');
    // entrance arch
    const e = venue.entrance;
    const archM = M(0xF07050);
    for (const dx of [-1.3, 1.3]) { const p = new T.Mesh(new T.CylinderGeometry(.09, .09, 2.6, 12), archM); p.position.set(X(e.x + dx), 1.3, Z(venue.h - .05)); p.castShadow = true; g.add(p); }
    const top = new T.Mesh(new T.TorusGeometry(1.3, .09, 8, 24, Math.PI), archM); top.position.set(X(e.x), 2.6, Z(venue.h - .05)); g.add(top);
    const el = label(T, e.name || 'Entrance', { bg: '#F07050', scale: .55 }); el.position.set(X(e.x), 3.5, Z(venue.h)); g.add(el);
    // draught markers
    for (const d of venue.doors) {
      const m = new T.Mesh(new T.CylinderGeometry(.5, .5, .05, 24), new T.MeshBasicMaterial({ color: 0x5A8CE6, transparent: true, opacity: .55 }));
      m.position.set(X(Math.min(venue.w - .5, Math.max(.5, d.x))), .04, Z(Math.min(venue.h - .5, Math.max(.5, d.y)))); g.add(m);
    }
    // heaters
    const poleG = new T.CylinderGeometry(.06, .1, 2.1, 10), headG = new T.ConeGeometry(.42, .35, 18, 1, true), flameG = new T.SphereGeometry(.16, 12, 10);
    const poleM = M(0x9aa0a6, { metalness: .6, roughness: .35 }), headM = M(0xD9DDE1, { metalness: .7, roughness: .3, side: T.DoubleSide });
    for (const h of venue.heaters) {
      const on = h.on !== false;
      const pole = new T.Mesh(poleG, poleM); pole.position.set(X(h.x), 1.05, Z(h.y)); pole.castShadow = true; g.add(pole);
      const head = new T.Mesh(headG, headM); head.position.set(X(h.x), 2.25, Z(h.y)); head.rotation.x = Math.PI; g.add(head);
      const fl = new T.Mesh(flameG, new T.MeshBasicMaterial({ color: on ? 0xFF7A3D : 0x555555 })); fl.position.set(X(h.x), 2.0, Z(h.y)); g.add(fl);
      if (on) { const L = new T.PointLight(0xFF8A4C, .9, 6.5, 2); L.position.set(X(h.x), 1.9, Z(h.y)); g.add(L); }
      else { const l = label(T, 'Heater off', { bg: '#333', scale: .45 }); l.position.set(X(h.x), 2.9, Z(h.y)); g.add(l); }
    }
    // tables, chairs, guests
    const occ = new Map();
    for (const [gid, a] of Object.entries(plan ? plan.assignments : {})) { if (!occ.has(a.tableId)) occ.set(a.tableId, new Map()); occ.get(a.tableId).set(a.seat, gid); }
    const byId = new Map(guests.map(x => [x.id, x]));
    const movedSet = new Set((moves || []).map(m => m.guestId)), addedSet = new Set(added || []);
    const wood = M(0xE6CFA0, { roughness: .6 }), cloth = M(0xFFF8EC, { roughness: .9 }), legM = M(0x7a5c3a);
    const chairM = M(0xC9A96E, { roughness: .7 }), emptyM = M(0xEFE6D6);
    const seatG = new T.BoxGeometry(.42, .06, .42), backG = new T.BoxGeometry(.42, .5, .06), chairLegG = new T.CylinderGeometry(.025, .025, .42, 6);
    const bodyG = new T.CylinderGeometry(.15, .19, .5, 14), headG2 = new T.SphereGeometry(.13, 16, 12), ringG = new T.TorusGeometry(.32, .04, 8, 24);
    const matCache = new Map(); const gm = c => { if (!matCache.has(c)) matCache.set(c, M(c, { roughness: .55 })); return matCache.get(c); };
    const ringMoved = new T.MeshBasicMaterial({ color: 0xF2C85A }), ringAdded = new T.MeshBasicMaterial({ color: 0x3FBF86 }), ringSel = new T.MeshBasicMaterial({ color: 0xF07050 });
    const pickables = [];
    for (const t of venue.tables) {
      if (t.disabled) continue;
      const tg = new T.Group(); tg.position.set(X(t.x), 0, Z(t.y)); g.add(tg);
      if (t.shape === 'rect') {
        const topM = new T.Mesh(new T.BoxGeometry(t.w, .06, t.h), cloth); topM.position.y = .76; topM.castShadow = topM.receiveShadow = true; tg.add(topM);
        const skirt = new T.Mesh(new T.BoxGeometry(t.w - .05, .7, t.h - .05), wood); skirt.position.y = .38; skirt.castShadow = true; tg.add(skirt);
      } else {
        const r = t.r || .85;
        const topM = new T.Mesh(new T.CylinderGeometry(r, r, .06, 32), cloth); topM.position.y = .76; topM.castShadow = topM.receiveShadow = true; tg.add(topM);
        const skirt = new T.Mesh(new T.CylinderGeometry(r - .02, r + .03, .7, 32, 1, true), wood); skirt.position.y = .38; tg.add(skirt);
        const vase = new T.Mesh(new T.CylinderGeometry(.08, .06, .25, 10), M(0xF07050)); vase.position.y = .92; tg.add(vase);
        const flowers = new T.Mesh(new T.SphereGeometry(.14, 10, 8), M(0xF2C85A)); flowers.position.y = 1.1; tg.add(flowers);
      }
      const l = label(T, t.name, { scale: .5 }); l.position.set(0, 1.75, 0); tg.add(l);
      const seats = seatPositions(t), m = occ.get(t.id) || new Map();
      seats.forEach((p, i) => {
        const gx = X(p.x), gz = Z(p.y);
        const ang = Math.atan2(p.x - t.x, p.y - t.y);
        const ch = new T.Group(); ch.position.set(gx, 0, gz); ch.rotation.y = ang; g.add(ch);
        const gid = m.get(i), gu = gid && byId.get(gid);
        const seat = new T.Mesh(seatG, gu ? chairM : emptyM); seat.position.y = .45; seat.castShadow = true; ch.add(seat);
        const back = new T.Mesh(backG, gu ? chairM : emptyM); back.position.set(0, .72, .2); back.castShadow = true; ch.add(back);
        for (const [lx, lz] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) { const lg = new T.Mesh(chairLegG, legM); lg.position.set(lx, .21, lz); ch.add(lg); }
        if (gu) {
          const mat = gm(guestColor(gu));
          const body = new T.Mesh(bodyG, mat); body.position.y = .73; body.castShadow = true; ch.add(body);
          const head = new T.Mesh(headG2, mat); head.position.y = 1.1; head.castShadow = true; ch.add(head);
          body.userData.gid = head.userData.gid = gid; pickables.push(body, head);
          const ringMat = gid === selId ? ringSel : movedSet.has(gid) ? ringMoved : addedSet.has(gid) ? ringAdded : null;
          if (ringMat) { const rg = new T.Mesh(ringG, ringMat); rg.rotation.x = Math.PI / 2; rg.position.y = .03; ch.add(rg); }
          if (gid === selId) { const sl = label(T, gu.name.replace(/\s*\(.*\)/, ''), { bg: '#F07050', scale: .5 }); sl.position.set(gx, 1.75, gz); g.add(sl); }
        }
      });
    }
    return { group: g, pickables };
  }

  function mount(container, data, hooks) {
    return loadThree().then(T => {
      unmount();
      const W = container.clientWidth, H = container.clientHeight;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
      renderer.setSize(W, H);
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      if ('outputEncoding' in renderer) renderer.outputEncoding = T.sRGBEncoding;
      container.append(renderer.domElement);
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(42, W / H, .1, 400);
      scene.add(new T.HemisphereLight(0xfff6e8, 0x3a3020, .75));
      const sun = new T.DirectionalLight(0xffffff, .75); sun.position.set(-14, 26, 12); sun.castShadow = true;
      const sz = Math.max(data.venue.w, data.venue.h) * .7;
      Object.assign(sun.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 1, far: 80 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005;
      scene.add(sun);
      const orbit = { theta: -.55, phi: .95, radius: Math.max(data.venue.w, data.venue.h) * 1.08, target: new T.Vector3(0, 0, .5) };
      const place = () => {
        const { theta, phi, radius, target } = orbit;
        camera.position.set(target.x + radius * Math.sin(phi) * Math.sin(theta), target.y + radius * Math.cos(phi), target.z + radius * Math.sin(phi) * Math.cos(theta));
        camera.lookAt(target);
      };
      place();
      S = { T, renderer, scene, camera, orbit, place, container, hooks, root: null, pickables: [], raf: 0, dirty: true, auto: true };
      update(data);
      // controls
      const el = renderer.domElement;
      let drag = null;
      el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, t: orbit.theta, p: orbit.phi, moved: false, pan: e.button === 2 || e.shiftKey, tx: orbit.target.x, tz: orbit.target.z }; el.setPointerCapture(e.pointerId); S.auto = false; });
      el.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        if (drag.pan) { const k = orbit.radius / 900; orbit.target.x = drag.tx - (dx * Math.cos(orbit.theta) + dy * Math.sin(orbit.theta)) * k; orbit.target.z = drag.tz - (-dx * Math.sin(orbit.theta) + dy * Math.cos(orbit.theta)) * k; }
        else { orbit.theta = drag.t - dx * .006; orbit.phi = Math.max(.25, Math.min(1.35, drag.p - dy * .005)); }
        place(); S.dirty = true;
      });
      el.addEventListener('pointerup', e => {
        if (drag && !drag.moved) pick(e);
        drag = null;
      });
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('wheel', e => { e.preventDefault(); orbit.radius = Math.max(6, Math.min(90, orbit.radius * (e.deltaY > 0 ? 1.1 : .9))); place(); S.dirty = true; S.auto = false; }, { passive: false });
      const ro = new ResizeObserver(() => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); S.dirty = true; });
      ro.observe(container); S.ro = ro;
      const t0 = performance.now();
      const loop = () => {
        S.raf = requestAnimationFrame(loop);
        if (S.auto && performance.now() - t0 < 2600) { orbit.theta += .0028; place(); S.dirty = true; }
        if (!S.dirty) return; S.dirty = false;
        renderer.render(scene, camera);
      };
      loop();
      return true;
    });
  }
  function pick(e) {
    if (!S) return;
    const { T, renderer, camera } = S;
    const r = renderer.domElement.getBoundingClientRect();
    const v = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const rc = new T.Raycaster(); rc.setFromCamera(v, camera);
    const hit = rc.intersectObjects(S.pickables, false)[0];
    if (S.hooks && S.hooks.onPick) S.hooks.onPick(hit ? hit.object.userData.gid : null);
  }
  function update(data) {
    if (!S) return;
    if (S.root) { S.scene.remove(S.root); S.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose && o.material.dispose(); } }); }
    const b = build(data);
    S.root = b.group; S.pickables = b.pickables; S.scene.add(b.group); S.dirty = true;
  }
  function view(kind) {
    if (!S) return;
    const o = S.orbit;
    if (kind === 'top') { o.phi = .26; o.theta = 0; } else if (kind === 'entrance') { o.phi = 1.05; o.theta = 0; o.radius = Math.max(10, o.radius * .75); } else { o.phi = .95; o.theta = -.55; }
    S.auto = false; S.place(); S.dirty = true;
  }
  function zoom(f) { if (!S) return; S.orbit.radius = Math.max(6, Math.min(90, S.orbit.radius * f)); S.place(); S.dirty = true; }
  function unmount() {
    if (!S) return;
    cancelAnimationFrame(S.raf); if (S.ro) S.ro.disconnect();
    if (S.root) S.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose && o.material.dispose(); } });
    S.renderer.dispose(); S.renderer.domElement.remove(); S = null;
  }
  root.Mehfil3D = { mount, update, unmount, view, zoom, get active() { return !!S; }, load: loadThree };
})(typeof self !== 'undefined' ? self : this);
