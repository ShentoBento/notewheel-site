// Notewheel site: what the demo's controls are made of. Continuous outlines, glass surfaces, springs,
// popups that grow out of what opened them, and the line glyphs (our own; the app's are Apple's, which
// may not be used on a website). Numbers are the app's, in points.
(() => {
'use strict';
const D = window.NotewheelDemo;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
D.calm = () => calm.matches;
const el = D.el = (cls, html, tag) => { const e = document.createElement(tag || 'div'); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const NS = 'http://www.w3.org/2000/svg';
D.svg = (tag, at, into) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (into) into.append(e); return e; };

// ---------- Glyphs, on a 24 grid ----------
const G = {
  close: 'M5.5 5.5l13 13M18.5 5.5l-13 13', more: '', plusCircle: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0ZM12 7.8v8.4M7.8 12h8.4', plus: 'M12 4.5v15M4.5 12h15', check: 'M4.5 13l5 6L19.5 5', back: 'M15 4.5L7.5 12l7.5 7.5',
  page: 'M13.5 3H7.2A1.7 1.7 0 0 0 5.5 4.7v14.6A1.7 1.7 0 0 0 7.2 21h9.6a1.7 1.7 0 0 0 1.7-1.7V8ZM13.5 3v5h5',
  undo: 'M8.2 4L3.5 8.7l4.7 4.7M4 8.7h10.3a5.4 5.4 0 0 1 0 10.8H9.5', redo: 'M15.8 4l4.7 4.7-4.7 4.7M20 8.7H9.7a5.4 5.4 0 0 0 0 10.8h4.8',
  zoomOut: 'M17.5 10.5a7 7 0 1 1-14 0a7 7 0 1 1 14 0ZM15.7 15.7l5.3 5.3M7.4 10.5h6.2', zoomIn: 'M17.5 10.5a7 7 0 1 1-14 0a7 7 0 1 1 14 0ZM15.7 15.7l5.3 5.3M7.4 10.5h6.2M10.5 7.4v6.2',
  unlock: 'M4.8 11h9.4a1.6 1.6 0 0 1 1.6 1.6v6.3a1.6 1.6 0 0 1-1.6 1.6H4.8a1.6 1.6 0 0 1-1.6-1.6v-6.3A1.6 1.6 0 0 1 4.8 11ZM12.9 11V7.3a3.9 3.9 0 0 1 7.8 0V10',
  lock: 'M7.3 11h9.4a1.6 1.6 0 0 1 1.6 1.6v6.3a1.6 1.6 0 0 1-1.6 1.6H7.3a1.6 1.6 0 0 1-1.6-1.6v-6.3A1.6 1.6 0 0 1 7.3 11ZM8.1 11V7.3a3.9 3.9 0 0 1 7.8 0V11',
  camera: 'M3 8.8a2 2 0 0 1 2-2h2.3L9 4.5h6l1.7 2.3H19a2 2 0 0 1 2 2v8.7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM15.8 13a3.8 3.8 0 1 1-7.6 0a3.8 3.8 0 1 1 7.6 0Z',
  clip: 'M19.6 11.3l-7.9 7.9a4.7 4.7 0 0 1-6.7-6.7l8.6-8.6a3.1 3.1 0 0 1 4.5 4.5l-8.4 8.4a1.5 1.5 0 0 1-2.2-2.2l7.3-7.3',
  text: 'M3.2 7.2V5h11v2.2M8.7 5v14M6.3 19h4.8M19 4v16M17 3.6q2 0 2 1.4q0-1.4 2-1.4M17 20.4q2 0 2-1.4q0 1.4 2 1.4',
  share: 'M8.3 9H6.6A1.8 1.8 0 0 0 4.8 10.800v8.400A1.8 1.8 0 0 0 6.600 21h10.800a1.800 1.800 0 0 0 1.800-1.800v-8.400A1.800 1.800 0 0 0 17.400 9h-1.700M12 2.800v11.700M8.300 6.400L12 2.800l3.700 3.600',
  calc: 'M7 2.800h10a2 2 0 0 1 2 2v14.400a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4.800a2 2 0 0 1 2-2ZM8.600 6.800h6.800', mic: 'M12 2.500a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0v-6a3 3 0 0 1 3-3ZM5.800 10.800v.9a6.200 6.200 0 0 0 12.400 0v-.9M12 18v3.300M8.500 21.300h7',
  photoPlus: 'M11.300 18.500H4.800a1.800 1.800 0 0 1-1.800-1.800V6.300a1.800 1.800 0 0 1 1.800-1.800h14.400A1.800 1.800 0 0 1 21 6.300V10.300M3.500 15.500l4.600-4.400 3.600 3.500 2.600-2.400 1.300 1.200', pagePlus: 'M11 21H7.200a1.700 1.700 0 0 1-1.700-1.700V4.700A1.700 1.700 0 0 1 7.200 3h6.300l5 5v2M13.500 3v5h5',
  photo: 'M4.800 4.500h14.400A1.800 1.800 0 0 1 21 6.300v11.400a1.800 1.800 0 0 1-1.800 1.800H4.800A1.800 1.800 0 0 1 3 17.700V6.300a1.800 1.800 0 0 1 1.800-1.800ZM3.400 16.300l4.900-4.700 3.900 3.800 2.900-2.700 5.400 4.700',
  cut: 'M9.500 17.300a2.700 2.700 0 1 1-5.400 0a2.700 2.700 0 1 1 5.400 0ZM19.900 17.300a2.700 2.700 0 1 1-5.400 0a2.700 2.700 0 1 1 5.400 0ZM8.400 15.100L16.800 3M15.600 15.100L7.200 3',
  copy: 'M15.500 3.500h-7A1.500 1.500 0 0 0 7 5v11a1.500 1.500 0 0 0 1.500 1.500h8.800a1.500 1.500 0 0 0 1.500-1.500V6.800ZM15.500 3.500v3.300h3.300M13.800 20.500H5.700A1.700 1.700 0 0 1 4 18.800V8',
  paste: 'M8.200 5H6.800a1.600 1.600 0 0 0-1.600 1.600v11.800A1.600 1.600 0 0 0 6.800 20h2M15.800 5h1.400a1.600 1.600 0 0 1 1.600 1.600V8M8.700 3.400h6.600v3H8.700ZM11.500 11h7a1.300 1.300 0 0 1 1.300 1.300v7.400a1.300 1.300 0 0 1-1.300 1.300h-7a1.300 1.300 0 0 1-1.300-1.300v-7.400a1.300 1.300 0 0 1 1.300-1.300Z',
  duplicate: 'M9.800 7.800h9a1.600 1.600 0 0 1 1.600 1.600v9a1.600 1.600 0 0 1-1.600 1.600h-9a1.600 1.600 0 0 1-1.600-1.600v-9a1.600 1.600 0 0 1 1.600-1.600ZM5 16.200a1.400 1.400 0 0 1-1.200-1.400V5.200a1.600 1.600 0 0 1 1.600-1.600H15a1.400 1.400 0 0 1 1.400 1.200M14.300 10.900v6M11.300 13.900h6',
  sliders: 'M3.500 6.500h9M17.500 6.500h3M3.500 12h3M11.500 12h9M3.500 17.500h9M17.500 17.500h3M17.200 6.500a2.200 2.200 0 1 1-4.400 0a2.200 2.200 0 1 1 4.400 0ZM11.200 12a2.200 2.200 0 1 1-4.400 0a2.200 2.200 0 1 1 4.400 0ZM17.200 17.500a2.200 2.200 0 1 1-4.400 0a2.200 2.200 0 1 1 4.400 0Z',
  trash: 'M4.300 6.300h15.400M9.300 6V4.500A1.300 1.300 0 0 1 10.600 3.200h2.800a1.300 1.300 0 0 1 1.300 1.300V6M6 6.500l.9 12.700a1.700 1.700 0 0 0 1.700 1.600h6.800a1.700 1.700 0 0 0 1.700-1.600L18 6.500M9.800 10l.3 7M14.200 10l-.3 7', up: 'M5 15.500l7-7 7 7', down: 'M5 8.500l7 7 7-7', right: 'M9 5l7 7-7 7',
  group: 'M7 4.500h7.500M4.500 7v7.500M7 17h1M17 7v1M6.500 4.500a2 2 0 1 1-4 0a2 2 0 1 1 4 0ZM10 9.500h9.500V19H10Z', ungroup: 'M4.500 4.500H14V14H4.500ZM17 10h2.500v9.500H10V17', function: 'M15.500 4.500c-3-1.300-4.600.4-5 3L9 17c-.4 2.500-1.800 3.400-4 2.700M6.800 9.800h6.400M14 12.500l5.500 6.500M19.500 12.500L14 19',
  layers: 'M12 3.500l8.500 4.300L12 12.100 3.500 7.800ZM3.500 12l8.500 4.300 8.500-4.300M3.500 16.200l8.500 4.300 8.500-4.300', image: 'M4 8V6a2 2 0 0 1 2-2h2M12 4h2M18 4a2 2 0 0 1 2 2v2M20 12v2M20 18a2 2 0 0 1-2 2M14 20h-2M8 20H6a2 2 0 0 1-2-2v-2M4 13v-1M6.500 16l3.500-4 2.600 2.800 2-2 3 3.200',
  lasso: 'M11.500 15.100c2.700.7 2.700 3.300.1 3.700M8.700 14.800c-1.600 1.900-.8 4.500 1.900 5.700', rectLasso: 'M4 9V5.500A1.500 1.500 0 0 1 5.500 4H9M12.500 4h3M19 4.300A1.500 1.500 0 0 1 20 5.500V8M20 11.500V14M4 12v2.500M4 17.500h2M9.500 17.500c2.700-2.700 7-2.500 7.500 0s-4.600 3-7.500 0c-1.800 1.300-1.300 3.300.6 4',
  search: 'M17.500 10.500a7 7 0 1 1-14 0a7 7 0 1 1 14 0ZM15.700 15.700l5.300 5.300', full: 'M13.800 10.200L20 4M14.500 4H20v5.500M10.200 13.800L4 20M9.500 20H4v-5.500', shrink: 'M20 4l-6.200 6.200M19.300 10.200h-5.500V4.700M4 20l6.200-6.200M4.700 13.800h5.500v5.500', pip: 'M20.500 11V6.800A1.800 1.800 0 0 0 18.700 5H5.300a1.800 1.800 0 0 0-1.800 1.800v10.400A1.800 1.800 0 0 0 5.300 19H10M13.500 14h7v5.500h-7ZM7 8.500l3.700 3.700M10.700 9v3.200H7.500', split: 'M5 4.500h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM12 4.500v15', layout: 'M4 4h6v4.500H4ZM14 4h6v9.500h-6ZM4 12.500h6V20H4ZM14 17.500h6V20h-6Z',
  sticky: 'M14.500 20H6.200A2.200 2.200 0 0 1 4 17.800V6.200A2.200 2.200 0 0 1 6.200 4h11.600A2.200 2.200 0 0 1 20 6.200v8.300ZM20 14.500h-3.800a1.700 1.700 0 0 0-1.700 1.700V20M8 8.700h8M8 12.300h4.500', smile: 'M14.300 20.500A8.800 8.800 0 1 1 20.500 14.300M20.500 14.300c-3.700-.4-6.600 2.500-6.200 6.200ZM8.300 13.500c1.400 2.200 3.800 2.700 5.700 1.700M9.300 9v.6M14.700 9v.6', shapes: 'M4.500 3.500h8.800a1.500 1.500 0 0 1 1.500 1.500v2M7.200 14.800H5A1.500 1.500 0 0 1 3.500 13.300V4.500M21 14.700a6.300 6.300 0 1 1-12.600 0a6.300 6.300 0 1 1 12.600 0Z', link: 'M10 13.800a4.200 4.200 0 0 0 6 .3l3-3a4.200 4.200 0 0 0-6-6L11.600 6.500M14 10.200a4.200 4.200 0 0 0-6-.3l-3 3a4.200 4.200 0 0 0 6 6l1.400-1.400',
  pencil: 'M15.600 4.300l4.100 4.100L8.600 19.500l-5 .9.900-5ZM13.400 6.500l4.100 4.100', move: 'M12 3v18M3 12h18M9.300 5.700L12 3l2.700 2.700M9.300 18.300L12 21l2.700-2.700M5.700 9.300L3 12l2.700 2.700M18.300 9.300L21 12l-2.700 2.700', grid: 'M4 4h6.500v6.500H4ZM13.500 4H20v6.500h-6.500ZM4 13.500h6.500V20H4ZM13.500 13.500H20V20h-6.500Z', box: 'M4.500 5.500h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z', line: 'M5 19L19 5', tri: 'M12 4.500l8.500 15h-17Z', ring: 'M20.500 12a8.500 8.500 0 1 1-17 0a8.500 8.500 0 1 1 17 0Z', pagesAfter: 'M12 3.500v12M7.500 11l4.500 4.500 4.500-4.500M4 20h16', pagesBefore: 'M12 20.500v-12M7.500 13L12 8.500l4.500 4.500M4 4h16', wheel: 'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0ZM15.300 12a3.300 3.300 0 1 1-6.600 0a3.300 3.300 0 1 1 6.600 0ZM12 3v5.700M12 15.300V21M3 12h5.700M15.300 12H21',
};
// The round plus on Add Photo and Add File.
const badge = '<path fill="currentColor" fill-rule="evenodd" stroke="none" d="M22.700 17.500a5 5 0 1 1-10 0a5 5 0 1 1 10 0ZM17 14.700h1.400v2.100h2.100v1.400h-2.100v2.100H17v-2.100h-2.100v-1.400H17Z"/>';
D.icon = (name, size = 20, weight = 2) => {
  const fill = name === 'more' ? '<path d="M5.200 12h0M12 12h0M18.800 12h0" stroke-width="3.400"/>' : name === 'calc' ? '<path d="M8.900 11h0M12 11h0M15.100 11h0M8.900 14.300h0M12 14.300h0M15.100 14.300h0M8.900 17.600h0M12 17.600h0M15.100 17.600h0" stroke-width="2.200"/>' : name === 'photo' || name === 'photoPlus' ? '<circle cx="8.500" cy="8.800" r="1.500" fill="currentColor" stroke="none"/>' + (name === 'photoPlus' ? badge : '') : name === 'pagePlus' ? badge : name === 'lasso' ? '<ellipse cx="12" cy="9.8" rx="8.500" ry="5.300" pathLength="70" stroke-dasharray="3.400 6.600"/>' : name === 'camera' ? '<path d="M17.800 9.900h0" stroke-width="2.200"/>' : name === 'zoomIn' || name === 'zoomOut' ? '<path d="M16.800 16.800l4 4" stroke-width="3.300"/>' : '';
  if (name === 'gear') return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linejoin="round" aria-hidden="true"><path d="${gear}"/></svg>`;
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G[name] ? `<path d="${G[name]}"/>` : ''}${fill}</svg>`;
};
const gear = (() => {
  const p = [], n = 8;
  for (let i = 0; i < n; i++) for (const [r, a] of [[7.3, -0.3], [9.700, -0.17], [9.700, 0.17], [7.3, 0.3]]) { const b = (i + a) / n * 6.28319; p.push([12 + r * Math.sin(b), 12 - r * Math.cos(b)].map(v => v.toFixed(2)).join(' ')); }
  return 'M' + p.join('L') + 'ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z';
})();

// ---------- Tool artwork: the app's own layers, tip up, `h` tall in a 60:100 box ----------
const ART = window.NotewheelToolArt;
D.art = (key, ink, h) => {
  const a = ART[key]; if (!a) return '';
  const p = (d, f) => d ? `<path d="${d}" fill-rule="evenodd" style="fill:${f}"/>` : '';
  return `<svg class="art" viewBox="0 0 60 100" width="${h * 0.6}" height="${h}" aria-hidden="true">${p(a.body, 'var(--d-tool)')}${p(a.edge, 'var(--d-line)')}${p(a.color, ink || '#000')}${p(a.rubber, a.rubberFill)}${p(a.wood, a.woodFill)}${p(a.outline, key === 'lasso' ? '#C49A6C' : 'var(--d-line)')}</svg>`;
};

// ---------- Outlines: continuous corners, a callout's notch, all in cubics ----------
// r: corner. notch: { side: 't'|'b'|'l'|'r', at }. Returns path data with its origin at (ox, oy).
D.outline2 = D.shape = (w, h, r, notch, ox = 0, oy = 0) => {
  const flip = notch && (notch.side === 'l' || notch.side === 'r'), far = notch && (notch.side === 'b' || notch.side === 'r');
  const W = flip ? h : w, H = flip ? w : h;
  const at = (x, y) => { if (far) y = H - y; const q = flip ? [y, x] : [x, y]; return (q[0] + ox).toFixed(2) + ' ' + (q[1] + oy).toFixed(2); };
  r = Math.min(r, W / 2, H / 2);
  const k = Math.min(1.528665, W / 2 / r, H / 2 / r), t = Math.max(0, (k - 1) / 0.528665);    // 0: a plain arc, 1: Apple's full curve
  const mix = (a, b) => (a + (b - a) * t) * r;
  // One corner, as offsets along its two sides from the corner.
  const C = [[mix(1, 1.528665), 0], [mix(0.8245, 1.08849), 0], [mix(0.652, 0.868407), mix(0.0462, 0)], [mix(0.5, 0.631494), mix(0.134, 0.0749114)],
    [mix(0.348, 0.372824), mix(0.2218, 0.16906)], [mix(0.2218, 0.16906), mix(0.348, 0.372824)], [mix(0.134, 0.0749114), mix(0.5, 0.631494)],
    [mix(0.0462, 0), mix(0.652, 0.868407)], [0, mix(0.8245, 1.08849)], [0, mix(1, 1.528665)]];
  const corner = f => { const q = C.map(f); return `L${q[0]}C${q[1]} ${q[2]} ${q[3]}C${q[4]} ${q[5]} ${q[6]}C${q[7]} ${q[8]} ${q[9]}`; };
  let d = `M${at(W / 2 > r * k ? r * k : W / 2, 0)}`;
  if (notch) {
    const x = Math.max(r * 0.9 + 14, Math.min(W - r * 0.9 - 14, notch.at)), n = 11, b = 12;
    d += `L${at(x - b - 7, 0)}C${at(x - b + 1, 0)} ${at(x - b + 3.500, -2)} ${at(x - b + 6, -n + 4.200)}C${at(x - 4, -n + 1)} ${at(x - 2, -n)} ${at(x, -n)}C${at(x + 2, -n)} ${at(x + 4, -n + 1)} ${at(x + b - 6, -n + 4.200)}C${at(x + b - 3.500, -2)} ${at(x + b - 1, 0)} ${at(x + b + 7, 0)}`;
  }
  return d + corner(([a, b]) => at(W - a, b)) + corner(([a, b]) => at(W - b, H - a)) + corner(([a, b]) => at(a, H - b)) + corner(([a, b]) => at(b, a)) + 'Z';
};

// ---------- A glass surface behind `host`: shadow, blurred fill, rim; one outline for all three ----------
let uid = 0;
D.surface = (host, outline, card) => {
  const M = 14, n = ++uid, box = el('d-surface' + (card ? ' d-card' : ''));
  box.innerHTML = `<svg class="sh"><path/></svg><div class="fl"></div><svg class="rim"><defs><linearGradient id="d-rim${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--d-rim)"/><stop offset=".5" stop-color="var(--d-rim)" stop-opacity=".25"/><stop offset="1" stop-color="var(--d-rim)"/></linearGradient><clipPath id="d-clip${n}"><path/></clipPath></defs><path class="in" clip-path="url(#d-clip${n})" stroke="url(#d-rim${n})"/><path class="out"/></svg>`;
  host.prepend(box);
  const [sh, fl, rim] = box.children, paths = [...rim.querySelectorAll('path')], one = sh.firstElementChild;
  const s = { box, draw(shape) {
    const w = host.offsetWidth, h = host.offsetHeight; if (!w || !h) return;
    const d = shape || outline(w, h, M, M);
    fl.style.clipPath = fl.style.webkitClipPath = `path('${d}')`;
    for (const p of paths) p.setAttribute('d', d);
    one.setAttribute('d', d);
    sh.style.clipPath = sh.style.webkitClipPath = `path(evenodd,'M-80 -80H${w + 110}V${h + 190}H-80Z${d}')`;
  } };
  if (outline) { new ResizeObserver(() => s.draw()).observe(host); s.draw(); }
  return s;
};
D.pillShape = (w, h, x, y) => D.shape(w, h, Math.min(w, h) / 2, null, x, y);
D.clip = (node, r) => { const f = () => { if (node.offsetWidth) node.style.clipPath = node.style.webkitClipPath = `path('${D.shape(node.offsetWidth, node.offsetHeight, r)}')`; }; new ResizeObserver(f).observe(node); return node; };

// ---------- Springs (response, damping fraction), as the app names them ----------
D.springAt = (t, resp, damp) => {
  const w = 2 * Math.PI / resp;
  if (damp >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const q = w * Math.sqrt(1 - damp * damp);
  return 1 - Math.exp(-damp * w * t) * (Math.cos(q * t) + damp * w / q * Math.sin(q * t));
};
const eases = {};
D.spring = (resp, damp) => {
  const key = resp + '/' + damp; if (eases[key]) return eases[key];
  const T = Math.min(1.6, resp * (damp < 1 ? 1.15 / Math.max(damp, 0.3) : 1.3)), v = [];
  for (let i = 0; i <= 40; i++) v.push(i === 40 ? 1 : +D.springAt(T * i / 40, resp, damp).toFixed(4));
  const e = `linear(${v.join(',')})`;
  return eases[key] = { duration: T * 1000, easing: CSS.supports('transition-timing-function', e) ? e : 'cubic-bezier(.2,.9,.3,1)' };
};
// A number on a spring from where it is, carrying its speed.
D.Live = class {
  constructor(v, step) { this.x = this.to = v; this.v = 0; this.step = step; this.on = false; }
  go(to, resp, damp) {
    this.to = to; this.w = 2 * Math.PI / resp; this.z = damp;
    if (calm.matches) { this.x = to; this.v = 0; this.step(to); return; }
    if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(t => this.tick(t)); }
  }
  tick(now) {
    if (!this.on) return;
    let dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.last = now;
    while (dt > 0) { const h = Math.min(dt, 0.004); this.v += (-this.w * this.w * (this.x - this.to) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; dt -= h; }
    if (Math.abs(this.x - this.to) < 0.001 && Math.abs(this.v) < 0.01) { this.x = this.to; this.v = 0; this.on = false; } else requestAnimationFrame(t => this.tick(t));
    this.step(this.x);
  }
};
D.pop = (node, from, resp, damp) => { if (!calm.matches) node.animate([{ transform: `scale(${from})`, opacity: from < 0.7 ? 0 : 1 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], D.spring(resp, damp)); };

// ---------- A press: what's under the finger swells, and springs back ----------
D.press = (node, grow = 1.14) => {
  let down = 0, a = null;
  const set = (s, q) => { a && a.cancel(); node.style.scale = s; };
  node.addEventListener('pointerdown', () => { down = performance.now(); node.style.transition = `scale 240ms ${D.spring(0.24, 0.5).easing}`; node.style.scale = grow; });
  const up = () => { if (!down) return; const wait = Math.max(0, 120 - (performance.now() - down)); down = 0; setTimeout(() => { const s = D.spring(0.3, 0.5); node.style.transition = `scale ${s.duration}ms ${s.easing}`; node.style.scale = 1; }, wait); };
  for (const k of ['pointerup', 'pointercancel', 'pointerleave']) node.addEventListener(k, up);
  return node;
};
D.button = (cls, html, label, act) => {
  const b = el(cls, html, 'button'); b.type = 'button'; if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', e => { e.stopPropagation(); act && act(e, b); });
  return D.press(b, cls.includes('row') ? 1 : 1.14);
};

// ---------- Popups: out of what opened them in .2 s, back into it in .2 s ----------
// at: () => a rect on the screen. o: { w, side: preferred, cls, corner, gap, plain, key, onclose, keep }
const open = new Set();
D.popups = open;
D.popup = (at, body, o = {}) => {
  if (notice && notice.hint) D.hush();
  const host = el('d-pop ' + (o.cls || '')), inner = el('d-pop-in');
  inner.append(body); host.append(inner); if (o.w) host.style.width = o.w + 'px';
  host.setAttribute('role', o.role || 'dialog'); if (o.label) host.setAttribute('aria-label', o.label);
  D.root.querySelector('.d-pops').append(host);
  const r = o.corner || 34, gap = o.gap == null ? 8 : o.gap, s = D.surface(host, null, true), n = o.plain ? 0 : 11;
  const p = { host, key: o.key, keep: o.keep, place() {
    const a = at(), W = D.root.clientWidth, H = D.root.clientHeight, w = host.offsetWidth, m = W < 600 ? 8 : 16;
    const was = inner.scrollTop; inner.style.maxHeight = ''; let h = host.offsetHeight, side = o.side || 'below', x, y, nx, ny;
    const room = { below: H - a.bottom - gap - n - m, above: a.top - gap - n - m };
    if (side === 'below' && room.below < h && room.above > room.below) side = 'above'; else if (side === 'above' && room.above < h && room.below > room.above) side = 'below';
    if (side === 'left' && a.left - gap - n - w < m) side = a.top > H / 2 ? 'above' : 'below';
    const most = side === 'left' ? H - 2 * m : Math.max(120, H - (side === 'below' ? a.bottom + gap + n : 0) - m, side === 'above' ? room.above : 0);
    const cap = Math.min(o.h || 1e4, side === 'left' ? H - 2 * m : side === 'below' ? room.below : room.above);
    if (h > cap) { inner.style.maxHeight = Math.max(110, cap) + 'px'; h = host.offsetHeight; if (was) inner.scrollTop = was; }
    const cx = (a.left + a.right) / 2, cy = (a.top + a.bottom) / 2;
    if (side === 'left') { x = a.left - gap - n - w; y = Math.max(m, Math.min(H - m - h, cy - h / 2)); nx = w + n; ny = cy - y; }
    else { x = o.align === 'right' ? a.right - w : cx - w / 2; x = Math.max(m, Math.min(W - m - w, x)); y = side === 'below' ? a.bottom + gap + n : a.top - gap - n - h; nx = cx - x; ny = side === 'below' ? -n : h + n; }
    host.style.left = x + 'px'; host.style.top = y + 'px'; host.style.transformOrigin = `${nx}px ${ny}px`; host.dataset.side = side;
    const sd = { below: 't', above: 'b', left: 'r' }[side], f = (ox, oy) => D.shape(w, h, r, o.plain ? null : { side: sd, at: side === 'left' ? ny : nx }, ox, oy);
    s.draw(f(14, 14)); inner.style.clipPath = inner.style.webkitClipPath = `path('${D.shape(w, h, r)}')`;
  }, close(now) {
    if (!open.delete(p)) return; host.inert = true; ro.disconnect();
    o.onclose && o.onclose();
    if (now) return host.remove();
    const a = host.animate(calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'scale(1)' }, { transform: 'scale(.1)' }], { duration: 200, easing: o.slow ? 'cubic-bezier(.55,0,.45,1)' : 'cubic-bezier(.42,0,.58,1)', fill: 'forwards' });
    if (!calm.matches) host.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 40, delay: 160, fill: 'forwards' });
    a.onfinish = () => host.remove();
  } };
  const ro = new ResizeObserver(() => p.place()); p.place(); ro.observe(inner); ro.observe(body);
  open.add(p);
  host.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(.1)' }, { transform: 'scale(1)' }], { duration: o.ms || 200, easing: 'cubic-bezier(.42,0,.58,1)' });
  if (!calm.matches) host.animate([{ opacity: 0 }, { opacity: 1 }], 40);   // apart and short: glass can't blur while its opacity moves
  return p;
};
// Closes what's open, except what's named; says whether anything closed.
D.closePopups = (but, now) => { let n = 0; for (const p of [...open]) if (p !== but && !p.keep) { p.close(now); n++; } return n > 0; };
D.openKey = k => [...open].find(p => p.key === k);
// Opens `key`'s popup, or closes it if it's the one that's open.
D.toggle = (key, make) => { const was = D.openKey(key); D.closePopups(); if (!was) return make(); };

// ---------- Notices: a pill under the toolbar, as the app's ----------
let notice = null;
D.notice = (icon, text, o = {}) => {
  D.hush();
  const n = el('d-notice', `${icon ? D.icon(icon, 20) : ''}<span>${text}</span>`);
  n.setAttribute('role', 'status');
  if (o.edit) { n.append(D.button('d-edit', D.icon('pencil', 15, 2.400) + '<span>Edit</span>', 'Edit', o.edit)); D.clip(n.lastChild, 17); }
  const pages = D.root.querySelector('.d-pages:not([inert])'); (pages || D.root.querySelector('.d-chrome')).append(n); D.surface(n, D.pillShape); if (!pages) D.placeNotice && D.placeNotice(n);
  n.animate([{ opacity: 0, transform: calm.matches ? 'none' : 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-in-out' });
  notice = n; n.hint = o.hint; if (o.hold) n.hold = true; else n.timer = setTimeout(() => D.hush(n), (o.s || 2.5) * 1000);
  return n;
};
D.hush = only => { const n = notice; if (!n || (only && only !== n)) return; notice = null; clearTimeout(n.timer); n.inert = true; n.animate([{ opacity: 1 }, { opacity: 0, transform: calm.matches ? 'none' : 'scale(.85)' }], { duration: 200, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => n.remove(); };
D.hushIn = (n, s) => { clearTimeout(n.timer); n.timer = setTimeout(() => D.hush(n), s * 1000); };
})();
