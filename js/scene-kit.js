// Notewheel site: what the home page's feature scenes are made of (js/scenes.js has the scenes).
// Each scene is a picture the visitor can flip through: an arrow tab on its right, dots under it. Its parts
// keep their identity from one state to the next and travel there on springs, so any step can follow any
// other, mid-motion too. Lengths are the app's points, on a stage 560 wide that scales to fit.
(() => {
'use strict';
const D = window.NotewheelDemo, { el, icon } = D, root = document.documentElement;
const S = window.NotewheelScenes = { W: 560 }, W = S.W;
const calm = S.calm = D.calm;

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
  const s = D.spring(...(o.spring || SPRING)), m = `${s.duration}ms ${s.easing} ${d}ms`;
  n.style.transition = `transform ${m}, width ${m}, height ${m}, opacity ${o.fade || 220}ms ease ${d + (o.fadeAfter || 0)}ms`;
  n.at = { ...n.at, ...to }; write(n); return n;
};
// A card's or a picture's body: a continuous outline, and its shadow outside it, both following its size.
const val = r => typeof r === 'function' ? r() : r;
S.plate = (host, r, cls = '', notch) => {
  const p = el('pl ' + cls, '<i></i>', 'span'), i = p.firstChild; host.prepend(p);
  const f = () => { const w = host.offsetWidth, h = host.offsetHeight; if (w && h) i.style.clipPath = i.style.webkitClipPath = `path('${D.shape(w, h, Math.min(val(r), w / 2, h / 2), val(notch), 14, 14)}')`; };
  new ResizeObserver(f).observe(host); f(); p.refit = f; return p;
};
S.round = (n, r) => { const f = () => { if (n.offsetWidth) n.style.clipPath = n.style.webkitClipPath = `path('${D.shape(n.offsetWidth, n.offsetHeight, val(r))}')`; }; new ResizeObserver(f).observe(n); f(); return n; };
S.page = name => { const i = el('pg', null, 'img'); i.src = `assets/scenes/${name}.webp`; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; };
S.ink = (strokes, into, map) => strokes.map(q => {
  let x = q[5], y = q[6], d = `M${x} ${y}`; if (q.length === 7) d += 'h1';
  for (let i = 7; i < q.length; i += 2) d += `l${q[i]} ${q[i + 1]}`;
  return D.svg('path', { d, fill: 'none', stroke: q[3], 'stroke-width': q[4], 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...map }, into[q[0]]);
});

// ---------- The app's tools, as the toolbar shows them ----------
const C = S.C = { black: '#1F1F21', blue: '#2F7BFF', red: '#FF453A', green: '#34C759', orange: '#FF8A1F', purple: '#8E5CFF', pink: '#FF3D96', yellow: '#FFD93B', cyan: '#59C7FA', lime: '#B8EB59', gray: '#8F8F94', brown: '#A5683C' };
const tool = (art, name, c, colors, sizes, size) => ({ art, name, c, colors, sizes, size });
S.tools = () => ({
  penK: tool('pen', 'Pen', C.black, [C.black, C.blue, C.red, C.green], [0.3, 0.5, 0.7, 1], 0.7), penB: tool('pen', 'Pen', C.blue, [C.blue, C.purple, C.pink, C.green], [0.7, 1.1, 1.9, 3], 1.1),
  penR: tool('pen', 'Pen', C.red, [C.red, C.orange, C.pink, C.black], [0.5, 0.7, 1, 1.5], 0.7), penS: tool('pen', 'Pen', C.black, [C.black, C.blue, C.red], [0.5, 0.7], 0.5), penP: tool('calligraphy', 'Calligraphy pen', C.purple, [C.purple, C.blue, C.pink, C.black], [1, 2, 3, 4], 2),
  pencil: tool('pencil', 'Pencil', C.black, [C.black, C.gray, C.brown, C.blue], [0.5, 1, 2, 4], 1), pencilO: tool('pencil', 'Pencil', C.orange, [C.orange, C.brown, C.red, C.green, C.cyan], [1, 2, 3, 5], 2),
  hlY: tool('highlighter', 'Highlighter', C.yellow, [C.yellow, C.lime, C.cyan, C.pink], [3, 5, 8], 5), hlG: tool('highlighter', 'Highlighter', C.lime, [C.lime, C.yellow, C.cyan, C.pink], [3, 5, 8], 5),
  hlP: tool('highlighter', 'Highlighter', '#FF9CC8', ['#FF9CC8', C.yellow, C.lime, C.cyan], [3, 5, 8], 5),
  eraser: { art: 'eraser', name: 'Eraser', modes: ['Partial', 'Object'], mode: 'Object' }, lasso: { art: 'lasso', name: 'Lasso', modes: ['Freehand', 'Rectangle'], mode: 'Freehand' }, ruler: { art: 'ruler', name: 'Ruler' },
  photo: { icon: 'photoPlus', name: 'Add Photo' }, page: { icon: 'pagePlus', name: 'Add Page' }, mic: { icon: 'mic', name: 'Record' }, undo: { icon: 'undo', name: 'Undo' }, redo: { icon: 'redo', name: 'Redo' },
  text: { icon: 'text', name: 'Text' }, clip: { icon: 'clip', name: 'Add File' }, camera: { icon: 'camera', name: 'Scan' }, share: { icon: 'share', name: 'Export' }, plus: { icon: 'plusCircle', name: 'Add to the toolbar' },
});
const dot = t => 3.5 + 17.5 * Math.log(t / 0.2) / Math.log(40);

// ---------- A toolbar: the pill, what's on it, and the drawer that slides out from under it ----------
S.Bar = class {
  constructor(world, o = {}) {
    this.W = o.w || W;
    this.w = world; this.tools = S.tools(); this.cells = new Map(); this.o = o;
    this.under = el('sc-under'); this.pill = el('sc-pill'); this.top = el('sc-top'); world.append(this.under, this.pill, this.top); this.drawer = null; S.plate(this.pill, 22);
  }
  cell(k) {
    const t = this.tools[k], b = el('sc-cell' + (t.art ? ' tl' : '') + (k === 'plus' ? ' plus' : ''), t.art ? `<span class="tt"><span class="mark"></span>${this.art(t)}</span>` : icon(t.icon, 21, 2.1), 'button');
    b.type = 'button'; b.setAttribute('aria-label', t.name); b.tabIndex = -1;
    if (t.art) b.addEventListener('click', () => this.pick(k)); D.press(b, 1.1);
    const n = el('sc-item'); n.append(b); n.b = b; n.k = k; this.top.append(n); return n;
  }
  art(t) { return D.art(t.art, t.c, t.art === 'lasso' ? 33 : 37); }
  pick(k) { if (!this.conf || this.conf.sel === k) return; this.conf.sel = k; this.mark(); this.draw(this.conf, 0); }
  mark() { for (const [k, n] of this.cells) { const on = k === this.conf.sel; if (on && !n.b.classList.contains('on')) { const m = n.b.querySelector('.mark'); m && D.pop(m, 0.6, 0.28, 0.75); } n.b.classList.toggle('on', on); n.b.setAttribute('aria-pressed', on); } }
  // conf: { items, x, y (the pill's middle), vert, side: where the drawer hangs ('b', 't', 'l', 'r'), sel }
  to(conf, o = {}) {
    const turn = this.conf && !this.conf.vert !== !conf.vert; conf = this.conf = { ...conf }; const n = conf.items.length, L = n * 44, v = conf.vert, d = o.d || 0;
    const mid = i => { const q = (i - (n - 1) / 2) * 44; return v ? { x: conf.x - 22, y: conf.y + q - 22 } : { x: conf.x + q - 22, y: conf.y - 22 }; };
    S.put(this.pill, { x: conf.x - (v ? 22 : L / 2), y: conf.y - (v ? L / 2 : 22), w: v ? 44 : L, h: v ? L : 44, o: 1 }, { d, spring: [0.5, 0.78] });
    for (const [k, c] of this.cells) if (!conf.items.includes(k)) {   // flies away, to the side it's nearer
      this.cells.delete(k); const left = c.at.x + 22 < conf.x; c.b.classList.remove('on');
      S.put(c, { x: left ? -70 : this.W + 30, y: c.at.y + ((c.at.x * 7) % 90) - 45, r: left ? -50 : 50, o: 0 }, { spring: [0.6, 1], fade: 200, fadeAfter: 180 }); setTimeout(() => c.remove(), 900);
    }
    conf.items.forEach((k, i) => {
      let c = this.cells.get(k); const to = { ...mid(i), r: 0, o: 1, s: 1 };
      if (!c) {   // flies in, from the side it's nearer
        c = this.cell(k); this.cells.set(k, c); const left = i < n / 2, far = left ? i : n - 1 - i;
        if (o.still) S.now(c, { ...to, o: 0 }); else S.now(c, { x: left ? -70 : this.W + 30, y: to.y + ((i * 53) % 130) - 65, r: left ? -70 : 70, o: 0 });
        S.put(c, to, { d: d + (o.still ? 120 : 90 + far * 70), spring: [0.62, 0.74], fade: 160 });
      } else S.put(c, to, { d: turn ? d : d + i * 8, spring: [0.5, 0.78] });   // turning, they keep with the pill
      c.b.classList.toggle('turn-r', !!v && conf.side === 'r'); c.b.classList.toggle('turn-l', !!v && conf.side === 'l');   // down a side the tips point into the page
      c.b.classList.toggle('rule', k === 'plus' && i > 0); c.b.classList.toggle('vert', !!v);
    });
    this.mark(); this.draw(conf, d + (o.drawer == null ? 320 : o.drawer));
  }
  off(to) { this.conf = null; S.put(this.pill, to); this.hide(); }
  hide() { const q = this.drawer; if (!q) return; this.drawer = null; S.put(q.in, q.away, { spring: [0.24, 1] }); setTimeout(() => q.remove(), 260); }
  draw(conf, d) {
    this.hide(); const t = this.tools[conf.sel], side = conf.side || 'b'; if (!t || !(t.colors || t.modes) || conf.bare) return;
    const q = el('sc-dw ' + side), n = q.in = el('sc-drawer'), v = side === 'l' || side === 'r'; q.append(n); this.under.append(q);
    const fill = () => { n.querySelectorAll(':scope > :not(.pl)').forEach(c => c.remove());
      const add = (cls, html, label, on, act) => { const b = el('sc-dc ' + cls + (on ? ' on' : ''), html, 'button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', on); b.addEventListener('click', act); D.press(b, 1.08); n.append(b); };
      if (t.modes) for (const m of t.modes) add('mode', `<span>${m}</span>`, m, m === t.mode, () => { t.mode = m; fill(); });
      else {
        for (const c of t.colors) add('', `<span class="ringed"></span><i style="background:${c}"></i>`, 'Color', c === t.c, () => { t.c = c; fill(); const a = this.cells.get(conf.sel); if (a) a.b.querySelector('.art').outerHTML = this.art(t); this.o.onink && this.o.onink(t); });
        n.append(el('sc-rule'));
        for (const z of t.sizes) add('size', `<span class="ringed"></span><i style="width:${dot(z) * 0.72}px;height:${dot(z) * 0.72}px;background:${t.c}"></i><small>${z}</small>`, z + ' millimeters', z === t.size, () => { t.size = z; fill(); });
      } };
    S.plate(n, 17, 'low'); fill();
    const w = q.offsetWidth, h = q.offsetHeight, { x, y } = conf;
    q.style.left = (side === 'r' ? x + 22 : side === 'l' ? x - 22 - w : x - w / 2) + 'px'; q.style.top = (side === 'b' ? y + 22 : side === 't' ? y - 22 - h : y - h / 2) + 'px';
    q.away = { b: { x: 0, y: -h }, t: { x: 0, y: h }, r: { x: -w, y: 0 }, l: { x: w, y: 0 } }[side];
    S.now(n, q.away); S.put(n, { x: 0, y: 0 }, { d, spring: [0.34, 0.72] }); this.drawer = q;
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
    if (i === s.i) return; const from = s.i; s.i = i; s.run++;
    def.step(s, i, from); if (calm() && !first) world.animate([{ opacity: 0.2 }, { opacity: 1 }], 240);
    if (!n) return; dots.forEach((d, j) => { d.classList.toggle('on', j === i); d.setAttribute('aria-current', j === i ? 'step' : 'false'); });
    back.inert = i === 0; back.classList.toggle('off', i === 0);
    const old = cap.firstElementChild, c = el('', steps[i], 'span'); cap.append(c);
    if (old) { old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => old.remove(); c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 80, fill: 'backwards' }); }
  };
  if (n) {
    const turn = by => s.i >= 0 && s.go((s.i + by + n) % n);
    const tab = (cls, name, label, by) => { const b = el('sc-tab ' + cls, `<span class="face">${icon(name, 18, 2.6)}</span>`, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => turn(by)); S.plate(b.firstChild, 14); clip.append(b); return b; };
    back = tab('back', 'back', 'Previous', -1); next = tab('next', 'right', 'Next', 1);
    const foot = el('sc-foot'); cap = el('sc-cap'); cap.setAttribute('aria-live', 'polite'); const dd = el('sc-dots');
    dots = steps.map((t, j) => { const b = el('', '<i></i>', 'button'); b.type = 'button'; b.setAttribute('aria-label', `${j + 1} of ${n}: ${t}`); b.addEventListener('click', () => s.i >= 0 && s.go(j)); dd.append(b); return b; });
    foot.append(cap, dd); show.append(foot);
    clip.addEventListener('keydown', e => { const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (by && !e.target.closest('[role=slider]')) { e.preventDefault(); turn(by); } });
    let p = null;   // a swipe turns it too
    stage.addEventListener('pointerdown', e => { p = e.pointerType === 'touch' && !e.target.closest('[data-drag]') ? { x: e.clientX, y: e.clientY } : null; });
    stage.addEventListener('pointerup', e => { if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null; if (Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(dy)) { stage.eat = performance.now(); turn(dx < 0 ? 1 : -1); } });
    stage.addEventListener('pointercancel', () => { p = null; });
    stage.addEventListener('click', e => { if (stage.eat && performance.now() - stage.eat < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  s.start = () => { if (s.i < 0) s.go(0, true); };
  return s;
};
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
  const all = [...document.querySelectorAll('.row[data-scene]')].map(row => { try { return { row, s: S.mount(row, defs[row.dataset.scene]) }; } catch (e) { console.error(e); row.querySelector('.show').hidden = true; return null; } }).filter(Boolean);
  root.classList.add('moves'); document.querySelectorAll('.row[data-scene]').forEach(r => { if (!all.some(a => a.row === r)) r.classList.add('in'); });
  const near = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); e.target.classList.add('in'); } }, { threshold: 0.12 });
  const seen = new IntersectionObserver(es => { for (const e of es) { const a = all.find(a => a.row.querySelector('.clip') === e.target); if (e.isIntersecting && e.intersectionRatio >= 0.5 && a.s.i < 0) setTimeout(a.s.start, calm() ? 0 : 260); a.s.visible = e.isIntersecting; } }, { threshold: [0, 0.5] });
  for (const a of all) { near.observe(a.row); seen.observe(a.row.querySelector('.clip')); }
  return S.all = all;
};
})();
