// Notewheel site: what the demo's controls are made of. Continuous outlines, glass surfaces, springs,
// popups that grow out of what opened them, and the line glyphs (our own; the app's are Apple's, which
// may not be used on a website). Numbers are the app's, in points.
(() => {
'use strict';
const D = window.NotewheelDemo;
// D.still: what's placed while it's on goes straight to where it ends, as with Reduce Motion.
const less = matchMedia('(prefers-reduced-motion: reduce)'), calm = { get matches() { return less.matches || !!D.still; } };
D.calm = () => calm.matches;
const el = D.el = (cls, html, tag) => { const e = document.createElement(tag || 'div'); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const NS = 'http://www.w3.org/2000/svg';
D.svg = (tag, at, into) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (into) into.append(e); return e; };

// ---------- Icons: js/demo-icons.js, by the app's point size and weight (1: Semibold) ----------
const icon = D.icon = window.NotewheelIcon;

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
  // 1: a plain arc, to 1.53: Apple's full curve; each side as far as it has room, so a capsule runs in along its long sides.
  const C = notch && notch.round ? 1 : 1.528665, k = Math.min(C, W / 2 / r), ky = Math.min(C, H / 2 / r), tx = Math.max(0, (k - 1) / 0.528665), ty = Math.max(0, (ky - 1) / 0.528665);
  const half = t => [[1, 1.528665, 0, 0], [0.8245, 1.08849, 0, 0], [0.652, 0.868407, 0.0462, 0], [0.5, 0.631494, 0.134, 0.0749114]].map(([a, b, c, d]) => [(a + (b - a) * t) * r, (c + (d - c) * t) * r]);
  // One corner, as offsets along its two sides from the corner.
  const reach = (0.1755 + 0.0995 * (tx + ty) / 2) * r, on = (p, q) => { const x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [q[0] + x / l * reach, q[1] + y / l * reach]; };
  // One corner, as offsets along its two sides from the corner: in along one (t), out along the other (u).
  const turn = (t, u) => { const A = half(t), B = half(u).map(([a, b]) => [b, a]).reverse(); return [...A, on(A[2], A[3]), on(B[1], B[0]), ...B]; }, X = turn(tx, ty), Y = turn(ty, tx);
  const corner = (C, f) => { const q = C.map(f); return `L${q[0]}C${q[1]} ${q[2]} ${q[3]}C${q[4]} ${q[5]} ${q[6]}C${q[7]} ${q[8]} ${q[9]}`; };
  let d = `M${at(W / 2 > r * k ? r * k : W / 2, 0)}`;
  if (notch) {
    const z = notch.z || 1, x = Math.max(r * 0.9 + 14 * z, Math.min(W - r * 0.9 - 14 * z, notch.at)), n = 10.5, p = (dx, y) => at(x + dx * z, -y * z);
    d += `L${p(-18, 0)}C${p(-13, 0)} ${p(-11.5, 1.2)} ${p(-9, 3.5)}L${p(-4.3, 8.4)}C${p(-2.7, n - 0.5)} ${p(-1.4, n)} ${p(0, n)}C${p(1.4, n)} ${p(2.7, n - 0.5)} ${p(4.3, 8.4)}L${p(9, 3.5)}C${p(11.5, 1.2)} ${p(13, 0)} ${p(18, 0)}`;   // measured on the app's
  }
  return d + corner(X, ([a, b]) => at(W - a, b)) + corner(Y, ([a, b]) => at(W - b, H - a)) + corner(X, ([a, b]) => at(a, H - b)) + corner(Y, ([a, b]) => at(b, a)) + 'Z';
};

// ---------- The toolbar with its drawer: the app's own numbers (Menu/NotePocket.swift) ----------
// A drawer `span` long, its middle at `mid` on a bar L long, `out` of the way (1: all the way) on side b, t, l or r.
// Its walls run straight up to the bar, with a small soft fillet outside each. From (ox, oy), path data:
// { all: the glass, fillets and all; tray: the drawer; line: the edge's line, which passes the fillets by }.
D.pocket = (L, mid, span, out, side = 'b', ox = 0, oy = 0) => {
  const bar = 44, depth = 35.2, R = bar / 2, fit = (x, y) => { if (side === 't' || side === 'l') y = bar - y; if (side === 'l' || side === 'r') [x, y] = [y, x]; return (x + ox).toFixed(2) + ' ' + (y + oy).toFixed(2); };
  const flip = side === 't' || side === 'r', arc = (x, y) => `A${R} ${R} 0 0 ${flip ? 0 : 1} ${fit(x, y)}`, o = Math.max(0, out), drop = depth * (o <= 1 ? o : 1 + (o - 1) * 0.6);
  const ends = `${arc(0, R)}${arc(R, 0)}Z`, over = `M${fit(R, 0)}L${fit(L - R, 0)}${arc(L, R)}${arc(L - R, bar)}`, shut = `${over}L${fit(R, bar)}${ends}`; if (drop < 0.3) return { all: shut, line: shut, tray: '', drop: 0 };
  const A = Math.max(mid - span / 2, R), B = Math.min(mid + span / 2, L - R), floor = bar + drop, corner = Math.min(0.8 * Math.min(drop, depth), span / 2), ear = Math.max(0, Math.min(0.2 * depth, drop - corner, A - R, L - R - B));
  // A continuous corner at (x, y), arriving along i and leaving along u: vectors that say how far it reaches.
  const a = 0.56005, b = 0.28003, c = 0.21391, d = 0.10899, h = 0.21118, cb = 0.89101, sb = 0.45399, p = 1.6;
  const bend = (x, y, i, u) => { const q = (m, n) => fit(x + (m * i[0] + n * u[0]) / p, y + (m * i[1] + n * u[1]) / p), m = -p + a + b + c; return `L${q(-p, 0)}C${q(-p + a, 0)} ${q(-p + a + b, 0)} ${q(m, d)}C${q(m + h * cb, d + h * sb)} ${q(-d - h * sb, -m - h * cb)} ${q(-d, -m)}C${q(0, p - a - b)} ${q(0, p - a)} ${q(0, p)}`; };
  const foot = bend(B, floor, [0, corner], [-corner, 0]) + bend(A, floor, [-corner, 0], [0, -corner]), walls = `L${fit(B, bar)}${foot}L${fit(A, bar)}`, hang = ear > 0.5 ? bend(B, bar, [-ear, 0], [0, ear]) + foot + bend(A, bar, [0, -ear], [-ear, 0]) : walls;
  return { drop, tray: `M${fit(B + ear, bar)}${hang}L${fit(A - ear, bar)}Z`, all: `${over}${hang}L${fit(R, bar)}${ends}`, line: `${over}${walls}L${fit(R, bar)}${ends}` };
};
D.longest = L => L - 2 * 44 + 35.2;
// The toolbar's shadow on its drawer, as far from the seam as it goes (measured in the app).
D.seam = id => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".2"/><stop offset=".19" stop-opacity=".15"/><stop offset=".38" stop-opacity=".09"/><stop offset=".62" stop-opacity=".025"/><stop offset="1" stop-opacity="0"/></linearGradient>`;

// ---------- A glass surface behind `host`: shadow, blurred fill, rim; one outline for all three ----------
// Measured on the app's: a quarter-point gray line, darkest at the sides, and inside it white along the top and the foot.
let uid = 0;
D.edge = () => { const n = ++uid, stop = (o, c) => `<stop offset="${o}" class="${c}"/>`;
  return `<i><svg class="rim"><defs><linearGradient id="nw-r${n}" gradientUnits="userSpaceOnUse" x1="0" x2="0">${stop(0, 'w1') + stop(0.1, 'w0') + stop(0.9, 'w0') + stop(1, 'w1')}</linearGradient></defs><path stroke="url(#nw-r${n})"/></svg></i><svg class="hair"><defs><linearGradient id="nw-h${n}" gradientUnits="userSpaceOnUse" y1="0" y2="0">${stop(0, 'h1') + stop(0.1, 'h0') + stop(0.9, 'h0') + stop(1, 'h1')}</linearGradient></defs><path stroke="url(#nw-h${n})"/></svg>`; };
D.edging = (p, M = 14) => {
  const [v, h] = p.querySelectorAll('linearGradient'), paths = p.querySelectorAll('path'), set = (g, a, b, L, far, o) => { g.setAttribute(a, M + o); g.setAttribute(b, M + o + L); const s = g.children, q = Math.min(0.5, far / L); s[1].setAttribute('offset', q); s[2].setAttribute('offset', 1 - q); };
  return (d, w, H, x = 0, y = 0) => { for (const q of paths) q.setAttribute('d', d); set(v, 'y1', 'y2', H, 15, y); set(h, 'x1', 'x2', w, 26, x); };   // x, y: where the outline starts, when it reaches past its host
};
D.surface = (host, outline, card) => {
  const M = 14, box = el('d-surface' + (card ? ' d-card' : ''));
  box.innerHTML = '<svg class="sh"><path/></svg>' + D.edge().replace('<i>', '<i class="fl">'); host.prepend(box);
  const [sh, fl] = box.children, one = sh.firstElementChild, line = D.edging({ querySelectorAll: q => q === 'path' ? box.querySelectorAll('.rim > path, .hair > path') : box.querySelectorAll(q) });
  const s = { box, draw(shape, high, edge) {
    const w = host.offsetWidth, h = host.offsetHeight; if (!w || !h) return;
    const d = shape || outline(w, h, M, M);
    fl.style.clipPath = fl.style.webkitClipPath = `path('${d}')`; line(edge || d, w, high || h);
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
    this.gl = null; this.to = to; this.w = 2 * Math.PI / resp; this.z = damp;
    if (calm.matches) { this.x = to; this.v = 0; this.step(to); return; }
    if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(t => this.tick(t)); }
  }
  // Timed instead: there over ms, ease-in-out. Or thrown, falling back at 30 a second squared.
  glide(to, ms) { const a = this.x, t0 = performance.now(); this.run(to, () => { const q = Math.min(1, (performance.now() - t0) / ms), e = q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q); return q < 1 ? a + (to - a) * e : null; }); }
  toss(v) { const a = this.x, t0 = performance.now(), u = 20 * Math.tanh(v / 20); this.run(0, () => { const t = (performance.now() - t0) / 1000, x = a + u * t - 15 * t * t; return x > 0 ? x : null; }); }
  run(to, at) { const id = this.gl = {}; this.to = to; this.v = 0; this.on = false; if (calm.matches) { this.x = to; return this.step(to); } const f = () => { if (this.gl !== id) return; const x = at(); this.x = x == null ? to : x; this.step(this.x); if (x != null) requestAnimationFrame(f); }; requestAnimationFrame(f); }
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
  if (notice && notice.hint) D.hush(); const root = (D.cardHost || D).root;
  const host = el('d-pop ' + (o.cls || '')), inner = el('d-pop-in');
  inner.append(body); host.append(inner); if (o.w) host.style.width = o.w + 'px';
  host.setAttribute('role', o.role || 'dialog'); if (o.label) host.setAttribute('aria-label', o.label);
  root.querySelector('.d-pops').append(host);
  const r = o.corner || 34, gap = o.gap == null ? 8 : o.gap, s = D.surface(host, null, true), n = o.plain ? 0 : 11;
  const p = { host, key: o.key, keep: o.keep, place() {
    const a = at(), W = root.clientWidth, H = root.clientHeight, w = host.offsetWidth, m = W < 600 ? 8 : 16;
    const was = inner.scrollTop; inner.style.maxHeight = ''; let h = host.offsetHeight, side = o.side || 'below', x, y, nx, ny;
    const room = { below: H - a.bottom - gap - n - m, above: a.top - gap - n - m };
    if (side === 'below' && room.below < h && room.above > room.below) side = 'above'; else if (side === 'above' && room.above < h && room.below > room.above) side = 'below';
    const beside = side === 'left' || side === 'right'; if (side === 'left' && a.left - gap - n - w < m || side === 'right' && a.right + gap + n + w > W - m) side = a.top > H / 2 ? 'above' : 'below';
    const most = side === 'left' ? H - 2 * m : Math.max(120, H - (side === 'below' ? a.bottom + gap + n : 0) - m, side === 'above' ? room.above : 0);
    const cap = Math.min(o.h || 1e4, beside ? H - 2 * m : side === 'below' ? room.below : room.above);
    if (h > cap) { inner.style.maxHeight = Math.max(110, cap) + 'px'; h = host.offsetHeight; if (was) inner.scrollTop = was; }
    const cx = (a.left + a.right) / 2, cy = (a.top + a.bottom) / 2;
    if (/left|right/.test(side)) { x = side === 'left' ? a.left - gap - n - w : a.right + gap + n; y = Math.max(m, Math.min(H - m - h, cy - h / 2)); nx = side === 'left' ? w + n : -n; ny = cy - y; }
    else { x = o.align === 'right' ? a.right - w : cx - w / 2; x = Math.max(m, Math.min(W - m - w, x)); y = side === 'below' ? a.bottom + gap + n : a.top - gap - n - h; nx = cx - x; ny = side === 'below' ? -n : h + n; }
    host.style.left = x + 'px'; host.style.top = y + 'px'; host.style.transformOrigin = `${nx}px ${ny}px`; host.dataset.side = side;
    const sd = { below: 't', above: 'b', left: 'r', right: 'l' }[side], f = (ox, oy) => D.shape(w, h, r, o.plain ? null : { side: sd, at: /left|right/.test(side) ? ny : nx }, ox, oy);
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
D.notice = (ic, text, o = {}) => {
  D.hush();
  const n = el('d-notice', `${ic ? icon(ic, 17) : ''}<span>${text}</span>`);
  n.setAttribute('role', 'status');
  if (o.edit) { n.append(D.button('d-edit', icon('pencil', 13) + '<span>Edit</span>', 'Edit', o.edit)); D.clip(n.lastChild, 17); }
  D.root.querySelector('.d-chrome').append(n); D.surface(n, D.pillShape); if (o.hint && D.root.clientWidth < 600) n.style.bottom = '70px'; else D.placeNotice && D.placeNotice(n);
  n.animate([{ opacity: 0, transform: calm.matches ? 'none' : 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-in-out' });
  notice = n; n.hint = o.hint; if (o.hold) n.hold = true; else n.timer = setTimeout(() => D.hush(n), (o.s || 2.5) * 1000);
  return n;
};
D.hush = only => { const n = notice; if (!n || (only && only !== n)) return; notice = null; clearTimeout(n.timer); n.inert = true; n.animate([{ opacity: 1 }, { opacity: 0, transform: calm.matches ? 'none' : 'scale(.85)' }], { duration: 200, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => n.remove(); };
D.hushIn = (n, s) => { clearTimeout(n.timer); n.timer = setTimeout(() => D.hush(n), s * 1000); };
})();
