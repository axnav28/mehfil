/* Mehfil line icons — drawn for this project (24×24, stroke). */
(function (root) {
  'use strict';
  const P = {
    round: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="3.2" r="1.2"/><circle cx="12" cy="20.8" r="1.2"/><circle cx="3.2" cy="12" r="1.2"/><circle cx="20.8" cy="12" r="1.2"/>',
    banquet: '<rect x="3" y="9" width="18" height="6" rx="1.5"/><path d="M6 5.5v1M10 5.5v1M14 5.5v1M18 5.5v1M6 17.5v1M10 17.5v1M14 17.5v1M18 17.5v1"/>',
    flame: '<path d="M12 3c.8 2.6 4.5 4.6 4.5 9.2A4.5 4.5 0 0 1 7.5 12.4c0-1.9.9-3.3 2-4.3.1 1.7.9 2.7 2 3C11 8.3 11.4 5.5 12 3z"/><path d="M10.3 16.4a1.9 1.9 0 0 0 3.4 0"/>',
    thermo: '<path d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0z"/><path d="M12 9v6"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/>',
    spark: '<path d="M12 3.5l1.7 5 5 1.7-5 1.7-1.7 5-1.7-5-5-1.7 5-1.7z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    refresh: '<path d="M19.5 10.5A7.5 7.5 0 0 0 6 7.2L4.5 9"/><path d="M4.5 4.5V9H9"/><path d="M4.5 13.5A7.5 7.5 0 0 0 18 16.8l1.5-1.8"/><path d="M19.5 19.5V15H15"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 20h1.5M20 14v1.5"/>',
    upload: '<path d="M12 15.5V4.5"/><path d="M7.5 9 12 4.5 16.5 9"/><path d="M4.5 19.5h15"/>',
    download: '<path d="M12 4.5v11"/><path d="M7.5 11 12 15.5 16.5 11"/><path d="M4.5 19.5h15"/>',
    print: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><rect x="7" y="14" width="10" height="6.5" rx="1"/>',
    users: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 5.4a3.2 3.2 0 0 1 0 6.2"/><path d="M17.5 14.2a6 6 0 0 1 3.5 5.3"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    pin: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
    tack: '<path d="M9 3.5h6l-1 6 3 3.5H7l3-3.5z"/><path d="M12 13v7.5"/>',
    door: '<path d="M6 20.5V4.2c0-.4.3-.7.7-.7h10.6c.4 0 .7.3.7.7v16.3"/><path d="M3.5 20.5h17"/><circle cx="14.6" cy="12.3" r=".9" fill="currentColor" stroke="none"/>',
    wind: '<path d="M3.5 9h10a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3.5 13h14a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3.5 17h6"/>',
    wheel: '<circle cx="11" cy="4.5" r="1.6"/><path d="M11 7.5v5.5h5l2.5 5.5"/><path d="M11 10h4"/><path d="M8 10.5a5.5 5.5 0 1 0 7.4 7.3"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    arrow: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
    walk: '<circle cx="13" cy="4.3" r="1.7"/><path d="M9.5 21l2.2-6.3 3 2.8V21"/><path d="M7.5 12.5l2.3-4.2 4 1 2.2 3.2"/>',
    map: '<path d="M3.5 6.5l5.5-3 6 3 5.5-3v14l-5.5 3-6-3-5.5 3z"/><path d="M9 3.5v14M15 6.5v14"/>',
    msg: '<path d="M4 5.5h16v10.5H9.5L5 19.8V16H4z"/>',
    home: '<path d="M4 11 12 4.5 20 11"/><path d="M6 9.5V20h12V9.5"/>',
    left: '<path d="M14.5 6l-6 6 6 6"/>',
    rotl: '<path d="M8 4.5 4.5 8 8 11.5"/><path d="M4.5 8H14a5.5 5.5 0 0 1 0 11h-3"/>',
    rotr: '<path d="M16 4.5 19.5 8 16 11.5"/><path d="M19.5 8H10a5.5 5.5 0 0 0 0 11h3"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.3 8.7l-2 5-4.6 1.6 2-5z"/>',
    heart: '<path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    split: '<path d="M9 5.5l-4 4 4 4"/><path d="M5 9.5h9"/><path d="M15 10.5l4 4-4 4"/><path d="M19 14.5h-9"/>',
    history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/><path d="M12 8v4.5l3 2"/>',
    layers: '<path d="M12 4 3.5 8.5 12 13l8.5-4.5z"/><path d="M3.5 12.5 12 17l8.5-4.5"/><path d="M3.5 16.5 12 21l8.5-4.5"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 17.5 18.5z"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M19.5 19.5l-4-4"/>',
    cube: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5"/><path d="M12 12v9"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'
  };
  function html(name, size, extra) {
    return `<svg class="ico${extra ? ' ' + extra : ''}" width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
  }
  // a glyph placed inside another SVG (venue metres): centred at x,y with width s
  function glyph(name, x, y, s, color, sw) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const k = s / 24;
    g.setAttribute('transform', `translate(${x - s / 2},${y - s / 2}) scale(${k})`);
    g.setAttribute('fill', 'none'); g.setAttribute('stroke', color || 'currentColor');
    g.setAttribute('stroke-width', sw || 2); g.setAttribute('stroke-linecap', 'round'); g.setAttribute('stroke-linejoin', 'round');
    g.setAttribute('pointer-events', 'none');
    g.innerHTML = P[name] || '';
    if (color) g.style.color = color;
    return g;
  }
  // Explanation lines from the solver start with an emoji tag; map it to an icon + tone
  const TAGS = [['🔥', 'flame', 'warm'], ['🌡️', 'thermo', 'cool'], ['🚪', 'wind', 'cool'], ['👨‍👩‍👧', 'users', ''], ['♿', 'wheel', 'wc'], ['🙅', 'split', 'warn'], ['🤝', 'link', 'ok'], ['💐', 'heart', ''], ['↪️', 'refresh', 'move']];
  function tagLine(text) {
    for (const [e, name, tone] of TAGS) if (text.startsWith(e)) return { icon: name, tone, text: text.slice(e.length).trim() };
    return { icon: 'check', tone: '', text };
  }
  root.MehfilIcons = { html, glyph, tagLine, names: Object.keys(P) };
})(typeof self !== 'undefined' ? self : this);
