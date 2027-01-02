// Notewheel site: what the home page's feature scenes are made of (js/scenes.js has the scenes).
// Each scene is a picture the visitor can flip through: an arrow tab on its right, dots under it. Its parts
// keep their identity from one state to the next and travel there on springs, so any step can follow any
// other, mid-motion too. Nothing plays by itself: a scene waits, still, for the tab. Lengths are the app's points, on a stage 560 wide that scales to fit.
(() => {
'use strict';
const D = window.NotewheelDemo, { el, icon } = D, root = document.documentElement;
const S = window.NotewheelScenes = { W: 560 }, W = S.W;
const calm = S.calm = D.calm, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- Placing: where a part is, and the spring that takes it there ----------
const SPRING = [0.5, 0.82];
function write(n) {
  const p = n.at, t = n.style;
  t.transform = `translate(${p.x || 0}px, ${p.y || 0}px)${p.r ? ` rotate(${p.r}deg)` : ''}${p.s != null && p.s !== 1 ? ` scale(${p.s})` : ''}`;
  if (p.o != null) t.opacity = p.o;
  if (p.w != null) t.width = p.w + 'px'; if (p.h != null) t.height = p.h + 'px';
}
S.now = (n, to) => { n.at = { ...n.at, ...to }; n.style.transition = 'none'; write(n); return n; };
S.put = (n, to, o = {}) => {
  if (!n.at) return S.now(n, to);
  const d = o.d || 0;
  if (calm()) { return S.now(n, to); }
  void n.offsetWidth;   // what was set just before is where it starts
  const s = o.ease ? { duration: o.ease[0], easing: o.ease[1] } : D.spring(...(o.spring || SPRING)), m = `${s.duration}ms ${s.easing} ${d}ms`;
  n.style.transition = `transform ${m}, width ${m}, height ${m}, opacity ${o.fade || 220}ms ease ${d + (o.fadeAfter || 0)}ms`;
  n.at = { ...n.at, ...to }; write(n); return n;
};
// To another edge of the screen: out through its own, then in from the new one, never across the page. apply(still)
// puts it in its place: at once while it's out of sight (still), on its spring when it keeps to its edge. Turned
// back on the way out, it just returns. The slide is the CSS translate's, so put's own travel goes on under it.
const AWAY = { left: '-150px 0px', right: '150px 0px', top: '0px -150px', bottom: '0px 150px' };
const slide = (n, to, spring) => {
  const at = getComputedStyle(n).translate, s = spring ? D.spring(...spring) : { duration: 170, easing: 'cubic-bezier(.5,0,.9,.6)' }, was = n.fly;
  const a = n.fly = n.animate([{ translate: at === 'none' ? '0px 0px' : at }, { translate: to }], { ...s, fill: 'both' }); if (was) was.cancel(); return a;
};
S.cross = (n, edge, apply) => {
  if (!n.edge || calm()) { n.edge = edge; n.away = false; if (n.fly) { n.fly.cancel(); n.fly = null; } return apply(calm()); }
  const home = () => { const a = slide(n, '0px 0px', [0.42, 0.86]); a.onfinish = () => { a.cancel(); if (n.fly === a) n.fly = null; }; };
  if (n.edge === edge) { if (n.away) { n.away = false; home(); } return apply(false); }
  n.next = edge; n.want = apply; if (n.away) return; n.away = true;
  const out = slide(n, AWAY[n.edge]); out.onfinish = () => { if (n.fly !== out) return; n.away = false; n.edge = n.next; n.want(true); out.cancel(); n.fly = null; n.style.translate = AWAY[n.edge]; home(); n.style.translate = ''; };
};
// A card's or a picture's body: a continuous outline, and its shadow outside it, both following its size. The shadow is a
// box's (`em`): a filter would be blurred again at every frame of a scroll in Safari, and a page of them ran at 15 a second.
const val = r => typeof r === 'function' ? r() : r;
S.plate = (host, r, cls = '', notch) => {
  const p = el('pl ' + cls, D.edge(), 'span'), i = p.firstChild, sh = el('sh', '', 'em'); p.append(sh); host.prepend(p);
  const f = () => { const w = host.offsetWidth, h = host.offsetHeight; if (!w || !h) return; sh.style.borderRadius = Math.min(val(r), w / 2, h / 2) + 'px'; const d = typeof notch === 'function' && notch.whole ? notch(w, h) : D.shape(w, h, Math.min(val(r), w / 2, h / 2), val(notch), 14, 14); i.style.clipPath = i.style.webkitClipPath = `path('${d}')`; p.line(d, w, h); };
  p.line = D.edging(p); new ResizeObserver(f).observe(host); f(); p.refit = f; return p;
};
// The app's page label (ScrollLabelTag): a pill whose end toward the scroll bar is drawn to a point.
S.tag = (w, h) => { const e = h / 2, x = w - 10, L = Math.hypot(10, e), ux = 10 / L, uy = e / L, a = 2.77, b = 1.87, o = 14, P = (x, y) => `${(x + o).toFixed(2)} ${(y + o).toFixed(2)}`;
  return `M${P(e, 0)}L${P(x - a, 0)}A5 5 0 0 1 ${P(x + ux * a, uy * a)}L${P(w - ux * b, e - uy * b)}A3 3 0 0 1 ${P(w - ux * b, e + uy * b)}L${P(x + ux * a, h - uy * a)}A5 5 0 0 1 ${P(x - a, h)}L${P(e, h)}A${e} ${e} 0 0 1 ${P(e, 0)}Z`; }; S.tag.whole = true;
S.round = (n, r) => { const f = () => { if (n.offsetWidth) n.style.clipPath = n.style.webkitClipPath = `path('${D.shape(n.offsetWidth, n.offsetHeight, val(r))}')`; }; new ResizeObserver(f).observe(n); f(); return n; };
S.page = name => { const i = el('pg', null, 'img'); i.src = `assets/scenes/${name}.webp`; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; };
S.ink = (strokes, into, map) => strokes.map(q => {
  let x = q[5], y = q[6], d = `M${x} ${y}`; if (q.length === 7) d += 'h1';
  for (let i = 7; i < q.length; i += 2) d += `l${q[i]} ${q[i + 1]}`;
  return D.svg('path', { d, fill: 'none', stroke: q[3], 'stroke-width': q[4], 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...map }, into[q[0]]);
});

// ---------- The app's tools, as the toolbar shows them ----------
const C = S.C = { black: '#1F1F21', blue: '#2F7BFF', red: '#FF453A', green: '#34C759', orange: '#FF8A1F', purple: '#8E5CFF', pink: '#FF3D96', yellow: '#FFE375', cyan: '#59C7FA', lime: '#B8EB59', gray: '#8F8F94', brown: '#A5683C' };
// Its settings are the demo's own card, so it keeps the same things under the same names.
const more = { pen: { a: 1, st: 30 }, calligraphy: { a: 1, st: 30 }, pencil: { soft: 1, st: 20 }, highlighter: { a: 0.4, st: 30, over: false, round: false } };
const tool = (art, name, c, colors, sizes, size) => ({ art, k: art, name, c, colors, sizes, size, get w() { return this.size; }, set w(v) { this.size = v; }, ...more[art] });
S.tools = () => ({
  penK: tool('pen', 'Pen', C.black, [C.black, C.blue, C.red, C.green], [0.3, 0.5, 0.7, 1], 0.7), penB: tool('pen', 'Pen', C.blue, [C.blue, C.purple, C.pink, C.green], [0.7, 1.1, 1.9, 3], 1.1),
  penR: tool('pen', 'Pen', C.red, [C.red, C.orange, C.pink, C.black], [0.5, 0.7, 1, 1.5], 0.7), penS: tool('pen', 'Pen', C.black, [C.black, C.blue, C.red], [0.5, 0.7], 0.5), penP: tool('calligraphy', 'Calligraphy pen', C.purple, [C.purple, C.blue, C.pink, C.black], [1, 2, 3, 4], 2),
  pencil: tool('pencil', 'Pencil', C.black, [C.black, C.gray, C.brown, C.blue], [0.5, 1, 2, 4], 1), pencilO: tool('pencil', 'Pencil', C.orange, [C.orange, C.brown, C.red, C.green, C.cyan], [1, 2, 3, 5], 2),
  hlY: tool('highlighter', 'Highlighter', C.yellow, [C.yellow, C.lime, C.cyan, C.pink], [3, 5, 8], 5), hlG: tool('highlighter', 'Highlighter', C.lime, [C.lime, C.yellow, C.cyan, C.pink], [3, 5, 8], 5),
  hlP: tool('highlighter', 'Highlighter', '#FF9CC8', ['#FF9CC8', C.yellow, C.lime, C.cyan], [3, 5, 8], 5),
  eraser: { art: 'eraser', k: 'eraser', name: 'Eraser', modes: ['Partial', 'Object'], mode: 'Object', takes: 'Ink', fine: 50, sizes: [1, 2, 3, 4], size: 3, get w() { return this.size; }, set w(v) { this.size = v; } }, lasso: { art: 'lasso', k: 'lasso', name: 'Lasso', modes: ['Freehand', 'Rectangle'], mode: 'Freehand', takes: new Set(['Ink', 'Highlighter', 'Images', 'Files', 'Shapes', 'Text']), acts: true, hideUI: true, dup: true }, ruler: { art: 'ruler', name: 'Ruler' },
  photo: { icon: 'photoPlus', name: 'Add Photo' }, page: { icon: 'pagePlus', name: 'Add Page' }, mic: { icon: 'mic', name: 'Record' }, undo: { icon: 'undo', name: 'Undo' }, redo: { icon: 'redo', name: 'Redo' },
  text: { icon: 'text', name: 'Text' }, clip: { icon: 'clip', name: 'Add File' }, camera: { icon: 'camera', name: 'Scan' }, share: { icon: 'share', name: 'Export' }, plus: { icon: 'plusCircle', name: 'Add to the toolbar' },
});

// ---------- A toolbar: the pill, what's on it, and its drawer, all one outline (D.pocket) as the app's ----------
let bars = 0;
S.Bar = class {
  constructor(world, o = {}) {
    this.W = o.w || W;
    this.w = world; this.tools = S.tools(); this.cells = new Map(); this.o = o;
    this.rig = el('sc-rig'); this.pill = el('sc-pill'); this.top = el('sc-top'); this.rig.append(this.pill, this.top); world.append(this.rig); this.side = 'b';
    const id = 'sc-bar' + (++bars), M = 60; this.pill.innerHTML = `<svg class="sc-plate"><defs>${D.seam(id)}<clipPath id="${id}c"><path/></clipPath></defs><path class="all"/><g clip-path="url(#${id}c)"><path class="low"/><rect fill="url(#${id})" width="900" height="8"/></g></svg><span class="sc-edge">${D.edge()}</span><div class="sc-dr"></div>`;
    const svg = this.pill.firstChild, [cut, all, low] = svg.querySelectorAll('path'), rim = this.pill.children[1], line = D.edging(rim, M), seam = svg.querySelector('rect'); this.dr = this.pill.lastChild;
    this.out = new D.Live(0, () => hang()); this.span = new D.Live(180, () => hang());
    const hang = this.hang = () => {
      const w = this.pill.offsetWidth, h = this.pill.offsetHeight, v = h > w, L = Math.max(w, h), side = this.side, o = v === /[lr]/.test(side) ? this.out.x : 0; if (!L) return;
      const q = D.pocket(L, L / 2, Math.min(this.span.x, D.longest(L)), o, side, M, M), d = Math.min(w, h) < 43.5 || (!v && /[lr]/.test(side)) ? D.shape(w, h, 22, null, M, M) : q.all;
      all.setAttribute('d', d); rim.firstChild.style.clipPath = rim.firstChild.style.webkitClipPath = `path('${d}')`; { const g = d === q.all ? q.drop : 0, lr = /[lr]/.test(side); line(d === q.all ? q.line : d, w + (lr ? g : 0), h + (lr ? 0 : g), side === 'l' ? -g : 0, side === 't' ? -g : 0); } cut.setAttribute('d', q.tray); low.setAttribute('d', q.tray);
      seam.setAttribute('transform', { b: `translate(0 ${M + 44})`, t: `translate(0 ${M}) scale(1 -1)`, r: `translate(${M + 44} 0) rotate(-90) scale(-1 1)`, l: `translate(${M} 0) rotate(90)` }[side]); seam.style.opacity = clamp(q.drop / 12, 0, 1);
      const k = clamp((o - 0.3) / 0.6, 0, 1), n = this.dr.style, back = q.drop - 35.2; n.opacity = k; n.visibility = k ? 'visible' : 'hidden'; n.filter = k < 1 && !calm() ? `blur(${4.9 * (1 - k)}px)` : 'none'; n.translate = { b: `-50% ${back}px`, t: `-50% ${-back}px`, r: `${back}px -50%`, l: `${-back}px -50%` }[side];
    };
    new ResizeObserver(hang).observe(this.pill);
  }
  cell(k) {
    const t = this.tools[k], b = el('sc-cell' + (t.art ? ' tl art-' + t.art : '') + (k === 'plus' ? ' plus' : ''), t.art ? `<span class="tt"><span class="mark"></span>${this.art(t)}</span>` : icon(t.icon, k === 'plus' ? 28 : 18), 'button');
    b.type = 'button'; b.setAttribute('aria-label', t.name); b.tabIndex = -1;
    if (t.art) b.addEventListener('click', () => this.pick(k)); D.press(b, 1.1);
    const n = el('sc-item'); n.append(b); n.b = b; n.k = k; this.top.append(n); return n;
  }
  art(t) { return D.art(t.art === 'eraser' && t.mode === 'Partial' ? 'eraserPartial' : t.art, t.c, t.art === 'lasso' ? 47.1 : 41.25); }
  // A tap chooses a tool; another on the chosen one opens its settings. The ruler is put down and taken up on its own.
  pick(k) {
    if (!this.conf) return; const t = this.tools[k];
    if (k === 'ruler') { this.ruled = !this.ruled; this.shut(); return this.mark(); }
    if (this.conf.sel === k) return this.card ? this.shut() : this.settings(k);
    const was = this.card; this.conf.sel = k; this.mark(); this.key = null; if (was) { this.shut(true); this.settings(k); } else this.draw(0);
  }
  shut(on) { const c = this.card; if (!c) return; this.moving = on; c.close(); this.moving = false; }
  settings(k) {
    const H = this.o.host; if (!H) return; const t = this.tools[k], n = this.cells.get(k), root = this.hold = this.hold || H.make(), z = H.z || 1;
    H.lift && H.lift(true); D.cardHost = { root }; clearTimeout(this.late); this.out.glide(0, 200);
    const at = () => { const p = n.at, x = p.x / z, y = p.y / z, q = 44 / z; return { left: x, right: x + q, top: y, bottom: y + q }; }, side = { b: 'below', t: 'above', l: 'left', r: 'right' }[this.conf.side || 'b'];
    D.toolCard(t, null, side, { at, refresh: () => { n.b.querySelector('.art').outerHTML = this.art(t); this.key = null; }, closed: () => { this.card = null; H.lift && !this.moving && H.lift(false); D.cardHost = null; removeEventListener('pointerdown', this.away, true); const c = this.conf; if (!this.moving) setTimeout(() => { if (this.conf === c && !this.card) { this.key = null; this.draw(0); } }, 200); } });
    this.card = D.openKey('card'); this.away = e => { if (root.contains(e.target) || this.top.contains(e.target)) return; for (const p of [...D.popups]) p.close(); }; addEventListener('pointerdown', this.away, true);
  }
  mark() { for (const [k, n] of this.cells) { const on = k === this.conf.sel || k === 'ruler' && !!this.ruled; if (on && !n.b.classList.contains('on')) { const m = n.b.querySelector('.mark'); m && D.pop(m, 0.6, 0.28, 0.75); } n.b.classList.toggle('on', on); n.b.setAttribute('aria-pressed', on); } }
  // conf: { items, x, y (the pill's middle), vert, side: where the drawer hangs ('b', 't', 'l', 'r'), sel }
  to(conf, o = {}) {
    for (const p of this.card ? [...D.popups] : []) p.close(); this.ruled = false;
    // Its edge is the one its drawer points away from; changing edges, the whole bar leaves and comes back in.
    const edge = { b: 'top', t: 'bottom', r: 'left', l: 'right' }[conf.side || 'b']; if (o.still) this.rig.edge = edge; else return S.cross(this.rig, edge, still => this.set(conf, { ...o, still, there: still }));
    this.set(conf, o);
  }
  set(conf, o) {
    const move = o.there ? S.now : S.put, turn = this.conf && !this.conf.vert !== !conf.vert; conf = this.conf = { ...conf }; const n = conf.items.length, L = n * 44 + 1, v = conf.vert, d = o.d || 0;
    const mid = i => { const q = 22 + i * 44 + (conf.items[i] === 'plus' ? 1 : 0) - L / 2; return v ? { x: conf.x - 22, y: conf.y + q - 22 } : { x: conf.x + q - 22, y: conf.y - 22 }; };
    this.pill.classList.toggle('at-once', !!o.there); this.top.classList.toggle('at-once', !!o.there);
    move(this.pill, { x: conf.x - (v ? 22 : L / 2), y: conf.y - (v ? L / 2 : 22), w: v ? 44 : L, h: v ? L : 44, o: 1 }, { d, spring: [0.38, 0.84] });
    for (const [k, c] of this.cells) if (!conf.items.includes(k)) {   // flies away, to the side it's nearer
      this.cells.delete(k); const left = c.at.x + 22 < conf.x; c.b.classList.remove('on');
      S.put(c, { x: left ? -70 : this.W + 30, y: c.at.y + ((c.at.x * 7) % 90) - 45, r: left ? -50 : 50, o: 0 }, { spring: [0.36, 1], fade: 200 }); setTimeout(() => c.remove(), 600);
    }
    conf.items.forEach((k, i) => {
      let c = this.cells.get(k); const to = { ...mid(i), r: 0, o: 1, s: 1 };
      if (!c) {   // flies in, from the side it's nearer
        c = this.cell(k); this.cells.set(k, c); const left = i < n / 2, far = left ? i : n - 1 - i;
        if (o.still) S.now(c, { ...to, o: 0 }); else S.now(c, { x: left ? -70 : this.W + 30, y: to.y + ((i * 53) % 130) - 65, r: left ? -70 : 70, o: 0 });
        S.put(c, to, { d: d + (o.still ? 120 : 20 + far * 22), spring: [0.42, 0.8], fade: 200 });
      } else move(c, to, { d: turn ? d : d + i * 4, spring: [0.38, 0.84] });   // turning, they keep with the pill
      c.b.classList.toggle('turn-r', !!v && conf.side === 'r'); c.b.classList.toggle('turn-l', !!v && conf.side === 'l');   // down a side the tips point into the page
      c.b.classList.toggle('rule', k === 'plus' && i > 0); c.b.classList.toggle('vert', !!v);
    });
    this.mark(); const side = conf.side || 'b', wait = d + (o.drawer == null ? 160 : o.drawer);
    if (o.there) { clearTimeout(this.turning); this.turning = 0; this.side = side; this.pill.dataset.side = side; this.key = null; this.out.x = 1; this.draw(0); return this.hang(); }
    if (side !== this.side) { this.out.go(0, 0.16, 1); const go = this.turning = setTimeout(() => { if (this.turning !== go) return; this.side = side; this.pill.dataset.side = side; this.out.x = 0; this.key = null; this.draw(0); }, calm() ? 0 : Math.max(wait, 240)); }
    else { clearTimeout(this.turning); this.turning = 0; this.draw(this.out.to ? 0 : wait); }
  }
  off(to) { this.shut(); this.conf = null; S.put(this.pill, to); this.out.go(0, 0.204, 0.92); }
  // What the tool in hand needs most. Another tool's crossfades in while the drawer's ends slide to fit it.
  draw(d) {
    if (this.card) return;
    const conf = this.conf, t = conf && this.tools[conf.sel], n = this.dr; if (!conf || this.turning && this.side !== (conf.side || 'b')) return; clearTimeout(this.late);
    if (!t || !(t.colors || t.modes) || conf.bare) { this.key = null; return this.out.go(0, 0.204, 0.92); }
    const fill = () => { n.innerHTML = '';
      const sec = el('sc-sec'), add = (to, cls, html, label, on, act) => { const b = el('sc-dc ' + cls + (on ? ' on' : ''), html, 'button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', on); b.addEventListener('click', e => { act(); this.picked = b.dataset.v; fill(); }); b.dataset.v = label; D.press(b, 1.08); to.append(b); if (on && this.picked === label) { this.picked = null; D.pop(b.firstChild, 0.8, 0.28, 0.75); } };
      n.append(sec);
      if (t.modes) { sec.classList.add('modes'); for (const m of t.modes) { add(sec, 'mode', `<i></i><span>${m}</span>`, m, m === t.mode, () => { t.mode = m; const a = this.cells.get(conf.sel); if (a) a.b.querySelector('.art').outerHTML = this.art(t); }); S.round(sec.lastChild.firstChild, 15); } }
      else {
        for (const c of t.colors) add(sec, '', `<i class="ringed"></i><svg class="disc" viewBox="0 0 21.7 21.7"><circle cx="10.85" cy="10.85" r="10.85" fill="${c}"/><circle cx="10.85" cy="10.85" r="10.35"/></svg>`, 'Color ' + c, c === t.c, () => { t.c = c; const a = this.cells.get(conf.sel); if (a) a.b.querySelector('.art').outerHTML = this.art(t); this.o.onink && this.o.onink(t); });
      }
      if (t.sizes) {
        n.append(el('sc-rule')); const two = el('sc-sec'); n.append(two);
        for (const z of t.sizes) add(two, 'size', `<i class="ringed"></i>${D.dot(t, z, 0.61)}<small>${z}</small>`, z + ' millimeters', z === t.size, () => { t.size = z; });
      } share(); };
    // Too long for a short toolbar: fewer show and the rest scroll, shared out as the app's ToolDrawerPlan does.
    const share = () => {
      const U = 35.2, up = /[lr]/.test(this.side), room = D.longest(conf.items.length * 44 + 1), secs = [...n.querySelectorAll('.sc-sec')], [a, b] = secs, nA = a.children.length; if (!b || (up ? n.offsetHeight : n.offsetWidth) <= room + 0.5) return;
      const nB = b.children.length, show = (s, k) => { const c = s.children.length; if (k >= c) return; s.classList.add('run'); s.dataset.drag = ''; s.style[up ? 'height' : 'width'] = k * U + 'px';
        const top = up ? 'scrollTop' : 'scrollLeft', f = () => { s.style.setProperty('--f1', s[top] > 2 ? '3px' : '0px'); s.style.setProperty('--f2', s[top] < (c - k) * U - 2 ? '3px' : '0px'); this.slid = { key: conf.sel + secs.indexOf(s), x: s[top] }; };
        const i = [...s.children].findIndex(x => x.classList.contains('on')), was = this.slid && this.slid.key === conf.sel + secs.indexOf(s) ? this.slid.x : 0; s[top] = clamp(was, (i - k + 1) * U, i * U); f(); s.addEventListener('scroll', f, { passive: true });
        s.addEventListener('wheel', e => { if (!up && !e.deltaX) { s.scrollLeft += e.deltaY; e.preventDefault(); } }); };
      if (t.modes) return show(b, Math.max(2, Math.floor((room - 1 - (up ? a.offsetHeight : a.offsetWidth)) / U + 0.01)));
      const all = Math.floor((room - 1) / U + 0.01), least = Math.min(nA, nB), most = Math.max(nA, nB); let s = least <= 2 * all / 3 && all - least >= Math.min(most, 2) ? least : Math.floor(all / 2);
      show(nA <= nB ? a : b, s); show(nA <= nB ? b : a, all - s);
    };
    const long = () => this.pill.dataset.side && /[lr]/.test(this.side) ? n.offsetHeight : n.offsetWidth;
    if (this.key !== conf.sel) {
      const swap = this.key && this.out.x > 0.5; this.key = conf.sel; fill(); const w = long() || this.span.x;
      if (swap) { this.span.go(w, 0.34, 0.76); n.animate([{ opacity: 0 }, { opacity: 1 }], 160); } else this.span.x = this.span.to = w;
    }
    const open = () => { if (this.conf === conf) this.out.go(1, 0.34, 0.76); }; if (d && !calm()) this.late = setTimeout(open, d); else open();
  }
};

// ---------- The player ----------
S.mount = (row, def) => {
  const show = row.querySelector('.show'), clip = el('clip'), stage = el('shot stage ' + (def.cls || '')), world = el('world'), H = def.h;
  clip.style.aspectRatio = `${W} / ${H}`; world.style.height = H + 'px'; stage.append(world); clip.append(stage); show.prepend(clip); S.round(stage, 26);
  stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', def.label);
  const s = { world, stage, H, i: -1, k: 1, run: 0 };
  new ResizeObserver(() => { s.k = clip.offsetWidth / W; world.style.transform = `scale(${s.k})`; }).observe(clip);
  // What a step does over time: each wait ends early, and for good, once another step begins.
  s.wait = (ms, run = s.run) => new Promise(r => setTimeout(() => { if (run === s.run) r(); }, calm() ? Math.min(ms, 60) : ms));
  def.build(s);
  const steps = def.steps || [], n = steps.length; let dots = [], cap, back, next;
  s.go = (i, first) => {
    if (i === s.i && !s.loose) return; s.loose = false; const from = s.i; s.i = i; s.run++;
    def.step(s, i, from); if (calm() && !first) world.animate([{ opacity: 0.2 }, { opacity: 1 }], 240);
    if (!first) clip.classList.remove('fresh'); if (!n) return; dots.forEach((d, j) => { d.classList.toggle('on', j === i); d.setAttribute('aria-current', j === i ? 'step' : 'false'); });
    back.inert = i === 0; back.classList.toggle('off', i === 0);
    const olds = [...cap.children], c = el('', steps[i], 'span'); cap.append(c);
    for (const old of olds) { if (old.going) continue; old.going = true; old.animate([{ opacity: getComputedStyle(old).opacity }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => old.remove(); } if (olds.length) { c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 80, fill: 'backwards' }); }
  };
  if (n) {
    const turn = by => s.i >= 0 && s.go((s.i + by + n) % n);
    const tab = (cls, name, label, by) => { const b = el('sc-tab ' + cls, `<span class="face">${icon(name, 15)}</span>`, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => turn(by)); S.plate(b.firstChild, 14); clip.append(b); return b; };
    back = tab('back', 'back', 'Previous', -1); next = tab('next', 'right', 'Next', 1);
    const foot = el('sc-foot'); cap = el('sc-cap'); cap.setAttribute('aria-live', 'polite'); const dd = el('sc-dots');
    dots = steps.map((t, j) => { const b = el('', '<i></i>', 'button'); b.type = 'button'; b.setAttribute('aria-label', `${j + 1} of ${n}: ${t}`); b.addEventListener('click', () => s.i >= 0 && s.go(j)); dd.append(b); return b; });
    foot.append(cap, dd); show.append(foot);
    clip.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by && !e.target.closest('[role=slider]')) { e.preventDefault(); turn(by); } });
    let p = null;   // a swipe turns it too
    stage.addEventListener('pointerdown', e => { stage.eat = 0; p = e.pointerType === 'touch' && !e.target.closest('[data-drag]') ? { x: e.clientX, y: e.clientY } : null; });
    stage.addEventListener('pointerup', e => { if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null; if (Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(dy)) { stage.eat = performance.now(); turn(dx < 0 ? 1 : -1); } });
    stage.addEventListener('pointercancel', () => { p = null; });
    stage.addEventListener('click', e => { if (stage.eat && performance.now() - stage.eat < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  // At rest on its first picture, nothing moving: only the visitor starts a scene (the next tab is blue until they do).
  s.start = () => { clip.classList.toggle('fresh', n > 1); D.still = true; try { s.go(0, true); } finally { D.still = false; } };
  return s;
};
// What a toolbar's settings open in: the scene's own space, z times as large as its points, more of it below.
S.host = (into, z = 1, more = 0) => ({ z, make: () => { const r = el('dd', '<div class="d-pops"></div>'); into.append(r); if (z !== 1) { r.style.width = r.style.height = 100 / z + '%'; r.style.height = (into.clientHeight + more) / z + 'px'; r.style.transform = `scale(${z})`; } return r; } });
// A finger on a part: dx and dy in the stage's points.
S.drag = (s, n, o) => {
  n.dataset.drag = ''; let g = null;
  n.addEventListener('pointerdown', e => { if (e.button || g) return; if (o.start && o.start(e) === false) return; g = { id: e.pointerId, x: e.clientX, y: e.clientY }; n.setPointerCapture(e.pointerId); });
  n.addEventListener('pointermove', e => { if (g && g.id === e.pointerId) o.move((e.clientX - g.x) / s.k, (e.clientY - g.y) / s.k, e); });
  const up = e => { if (g && g.id === e.pointerId) { const q = g; g = null; o.end && o.end((e.clientX - q.x) / s.k, (e.clientY - q.y) / s.k, e); } };
  n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
};
S.begin = defs => {
  // A scene that can't be built (a file that didn't arrive) leaves its words on the page.
  const all = [...document.querySelectorAll('.row[data-scene]')].map(row => { try { const s = S.mount(row, defs[row.dataset.scene]); s.start(); return { row, s }; } catch (e) { console.error(e); row.querySelector('.show').hidden = true; return null; } }).filter(Boolean);
  root.classList.add('moves'); document.querySelectorAll('.row[data-scene]').forEach(r => { if (!all.some(a => a.row === r)) r.classList.add('in'); });
  const near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); e.target.classList.add('in'); } }, { threshold: 0.12 });
  const seen = new IntersectionObserver(es => { for (const e of es) { const a = all.find(a => a.row.querySelector('.clip') === e.target); a.s.visible = e.isIntersecting; } });
  for (const a of all) { near.observe(a.row); seen.observe(a.row.querySelector('.clip')); }
  return S.all = all;
};
})();
