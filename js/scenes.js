// Notewheel site: the home page's feature scenes, in the order of the page. Each has build (its parts) and
// step (where they are at step i): js/scene-kit.js plays them. Looks and numbers are the app's own.
(() => {
'use strict';
const D = window.NotewheelDemo, S = window.NotewheelScenes, { el, icon, svg } = D, { now, put, C } = S, calm = S.calm, INK = window.NotewheelSceneInk;
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), W = S.W;
const fade = (n, o, d = 0, ms = 240) => { n.style.transition = D.still ? 'none' : `opacity ${ms}ms ease ${d}ms`; n.style.opacity = o; n.inert = !o; };
const canvas = (w, h, cls = '') => { const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h }); s.setAttribute('class', cls); return s; };
// Where a popup X, Y at scale z stands at scale q, held at its own point ox, oy: it grows out of there.
const grown = (X, Y, z, ox, oy, q = z) => ({ x: X + ox * (z - q), y: Y + oy * (z - q), s: q });
// Opening and closing: a fifth of a second either way, out of that point and back into it.
const grow = (n, X, Y, z, ox, oy, open, d = 0) => put(n, { ...grown(X, Y, z, ox, oy, open ? z : z * 0.1), o: open ? 1 : 0 }, { ease: [200, 'cubic-bezier(.42,0,.58,1)'], fade: 40, fadeAfter: open ? 0 : 160, d });
const scenes = {}, math = window.NotewheelMath, still = (list, cls = '', size = 18) => list.map(([n, t]) => `<span class="c ${n === 'trash' ? 'red' : ''}">${n ? icon(n, size, 0.95) : '<i class="ink"></i>'}<small>${t}</small></span>`).join(`<hr${cls}>`);

// ---------- The tool wheel ----------
function cellPath(r0, r1, from, to, inset = 0, c = 5, gap = 2.8) {
  const d = gap / 2 + c + inset, R0 = r0 + c + inset, R1 = r1 - c - inset, as = x => Math.asin(clamp(x, -0.999, 0.999)) / RAD;
  const o0 = from + as(d / R1), o1 = to - as(d / R1), i0 = from + as(d / R0), i1 = to - as(d / R0), a = (r, t) => [r * Math.cos(t * RAD), r * Math.sin(t * RAD)];
  const nrm = ([ax, ay], [bx, by]) => { const l = Math.hypot(bx - ax, by - ay); return [(by - ay) / l * c, -(bx - ax) / l * c]; }, P = (r, t, n = [0, 0]) => a(r, t).map((v, k) => (v + n[k]).toFixed(2)).join(' ');
  const nT = nrm(a(R1, o1), a(R0, i1)), nF = nrm(a(R0, i0), a(R1, o0)), q = `A${c} ${c} 0 0 1 `, Ro = R1 + c, Ri = R0 - c;
  return `M${P(Ro, o0)}A${Ro} ${Ro} 0 0 1 ${P(Ro, o1)}${q}${P(R1, o1, nT)}L${P(R0, i1, nT)}${q}${P(Ri, i1)}A${Ri} ${Ri} 0 0 0 ${P(Ri, i0)}${q}${P(R0, i0, nF)}L${P(R1, o0, nF)}${q}${P(Ro, o0)}Z`;
}
const WHEEL = ['#1F1F21', '#8F8F94', '#FFFFFF', '#F54236', '#FF9400', '#FFED40', '#B8EB59', '#4DB04F', '#59C7FA', '#337AFF', '#9457D1', '#F56699'];
scenes.wheel = {
  h: 400, cls: 'paper dots', label: 'The tool wheel opening at the tip of a stylus. Choose a tool, a color or a size from it.', steps: ['Hold or squeeze your pencil', 'Pick a tool, color or size'],
  build(s) {
    const n = s.wheel = el('sc-wheel'), g = canvas(340, 340); g.setAttribute('viewBox', '-170 -170 340 340'); n.append(g); s.world.append(n);
    const tools = [['pen', 'Pen', '#337AFF'], ['pencil', 'Pencil', '#1F1F21'], ['highlighter', 'Highlighter', '#FFE375'], ['eraser', 'Eraser'], ['lasso', 'Lasso'], ['ruler', 'Ruler']].map(([art, name, c]) => ({ art, name, c, z: 9 }));
    let cur = tools[0]; const marks = [], cells = [];
    const ring = (r0, r1, step, count, make) => { for (let i = 0; i < count; i++) {
      const f = 135 + i * step, mid = (f + step / 2) * RAD, r = (r0 + r1) / 2, x = r * Math.cos(mid), y = r * Math.sin(mid), q = svg('g', { class: 'wc', role: 'button', tabindex: -1 }, g); q.style.transformOrigin = `${x}px ${y}px`; cells.push(q); make(q, i, x, y, f, f + step);
    } };
    const on = (q, label, act) => { q.setAttribute('aria-label', label); q.addEventListener('click', () => { act(); mark(); }); };
    ring(32, 83.7, 45, 6, (q, i, x, y, f, t) => {
      const k = tools[i]; svg('path', { d: cellPath(32, 83.7, f, t), class: 'face' }, q); svg('path', { d: cellPath(32, 83.7, f, t, 0.9), class: 'lit' }, q);
      const art = () => { q.querySelector('svg')?.remove(); const a = el('', D.art(k.art, k.c, 39.2)).firstChild; for (const [n, v] of [['x', x - 11.76], ['y', y - 19.6], ['width', 23.52], ['height', 39.2]]) a.setAttribute(n, v); q.append(a); }; art(); k.draw = art;
      const m = svg('path', { d: cellPath(32, 83.7, f, t), class: 'use' }, q); marks.push(() => { q.append(m); m.style.opacity = cur === k ? 1 : 0; }); on(q, k.name, () => { cur = k; });
    });
    ring(86.5, 126.65, 22.5, 12, (q, i, x, y, f, t) => {
      svg('path', { d: cellPath(86.5, 126.65, f, t), fill: WHEEL[i], class: 'paint' }, q); const d = cellPath(86.5, 126.65, f, t, 4), a = svg('path', { d, class: 'ma' }, q), b = svg('path', { d, class: 'mb' }, q);
      marks.push(() => { a.style.opacity = b.style.opacity = cur.c === WHEEL[i] ? 1 : 0; }); on(q, 'Color', () => { if (!cur.c) cur = tools[0]; cur.c = WHEEL[i]; cur.draw(); });
    });
    const SZ = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
    ring(129.45, 162.45, 15, 18, (q, i, x, y, f, t) => {
      const z = SZ[i], d = (3.5 + 17.5 * Math.log(z / 0.2) / Math.log(40)) * 0.63; svg('path', { d: cellPath(129.45, 162.45, f, t), class: 'face' }, q);
      const c = svg('circle', { cx: x, cy: y - 4.5, r: d / 2 }, q), l = svg('text', { x, y: y + 11, 'text-anchor': 'middle' }, q); l.textContent = z; const m = svg('path', { d: cellPath(129.45, 162.45, f, t), class: 'use' }, q);
      marks.push(() => { c.setAttribute('fill', cur.c || C.black); m.style.opacity = cur.z === i ? 1 : 0; l.classList.toggle('on', cur.z === i); }); on(q, z + ' millimeters', () => { cur.z = i; });
    });
    const mark = () => marks.forEach(f => f()); mark();
    const hub = el('sc-hub', null, 'button'); hub.type = 'button'; hub.setAttribute('aria-label', 'Play it again'); hub.onclick = () => this.play(s); S.plate(hub, 30, 'hub'); n.append(hub);
    s.pen = el('sc-pen', null, 'img'); s.pen.src = 'assets/scenes/stylus.webp'; s.pen.alt = ''; s.world.append(s.pen); now(s.pen, { x: 600, y: 600, r: 28 }); n.style.visibility = 'hidden'; s.cells = cells;
  },
  step(s, i) { if (i) return this.play(s); this.shut(s); put(s.pen, { x: 372, y: 262 }, { spring: [0.5, 1] }); },
  async shut(s) { const n = s.wheel, run = s.run; if (n.style.visibility === 'hidden') return; n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 160, fill: 'forwards' }); await s.wait(150, run); n.getAnimations().forEach(a => a.cancel()); n.style.visibility = 'hidden'; },
  async play(s) {
    const n = s.wheel; s.run++; const run = s.run;
    if (n.style.visibility !== 'hidden') { n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 160, fill: 'forwards' }); await s.wait(150, run); n.getAnimations().forEach(a => a.cancel()); n.style.visibility = 'hidden'; put(s.pen, { x: 420, y: 330 }, { spring: [0.5, 1] }); await s.wait(380, run); }
    put(s.pen, { x: 280, y: 200 }, { spring: [0.95, 0.94] }); await s.wait(880, run);
    n.style.visibility = ''; n.animate([{ opacity: 0, transform: calm() ? 'none' : 'scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.42,0,.58,1)' });
  },
};

// ---------- The toolbar, four ways ----------
const BARS = [
  { items: ['penK', 'penB', 'hlY', 'eraser', 'lasso', 'ruler', 'photo', 'plus'], sel: 'penB' },
  { items: ['mic', 'penK', 'penR', 'hlY', 'hlG', 'eraser', 'lasso', 'text', 'camera', 'page', 'plus'], sel: 'hlY' },
  { items: ['pencil', 'pencilO', 'penP', 'hlP', 'eraser', 'ruler', 'photo', 'redo', 'plus'], sel: 'pencilO' },
  { items: ['undo', 'redo', 'penS', 'hlY', 'eraser', 'plus'], sel: 'penS' }];
scenes.toolbar = {
  h: 320, cls: 'warm', label: 'A toolbar that changes as you flip through four examples.', steps: ['Everyday notes', 'For lectures', 'For sketching', 'Just the basics'],
  build(s) { s.bar = new S.Bar(s.world, { host: { ...S.host(s.world, 0.84, 118), lift: on => { s.world.style.transition = 'translate .34s ' + D.spring(0.34, 0.9).easing; s.world.style.translate = `0 ${on ? -128 : 0}px`; } } }); now(s.bar.pill, { x: 104, y: 121, w: 352, h: 44, s: 0.9, o: 0 }); },
  step(s, i, from) {
    const at = { ...BARS[i], x: 280, y: 143 };
    if (from < 0) put(s.bar.pill, { s: 1, o: 1 }); s.bar.to(at);
  },
};

// ---------- The layout, five ways ----------
const SW = 760, SH = 529;
const util = ['camera', 'clip', 'text', 'share', 'mic', 'gear'];
scenes.layouts = {
  h: 400, cls: 'cool', label: 'A note whose toolbar, tabs and buttons move to other edges of the screen.', steps: ['Toolbar on top', 'Toolbar at the bottom', 'Toolbar on the left', 'Tabs on top, toolbar at the bottom', 'Tabs on top, toolbar on the right'],
  build(s) {
    const pad = el('sc-pad'), scr = s.scr = el('sc-scr'); s.world.append(pad); const cut = el('sc-cut'); S.round(cut, 7); pad.append(cut); cut.append(scr);
    const pg = S.page('sound'); pg.className = 'pg desk'; scr.append(pg);
    const pill = (cls, html) => { const p = el('sc-chrome ' + cls, html); S.plate(p, 22); scr.append(p); return p; }, c = (n, z = 18) => `<span class="c">${icon(n, z)}</span>`, page = `<span class="c pgno">${icon('page', 14.7, 1)}<small>page 1</small></span>`;
    s.nav = pill('bar-n', `<span class="ld">${c('close')}<hr>${page}<hr></span><span class="mid title">Waves &amp; Sound</span><span class="mid tabs"><b><span>Waves &amp; Sound</span>${icon('close', 13.6, .96)}</b><em>Derivatives</em><hr><em>The Cell</em><hr>${c('plus', 17)}</span>`);
    s.more = pill('', `<span class="c">${icon('more')}</span>`); s.undo = pill('', c('undo') + `<span class="c dim">${icon('redo')}</span>`); s.zoom = pill('', c('zoomOut') + c('zoomIn') + '<span class="pc">100%</span>' + c('unlock'));
    s.util = pill('col', util.map(u => c(u, { camera: 15.8, text: 15.8 }[u])).join('')); s.bar = new S.Bar(scr, { w: SW, host: S.host(scr) });
    now(s.nav, { x: 12, y: 12, w: 250, h: 44 }); now(s.more, { x: SW - 56, y: 12, w: 44, h: 44 }); now(s.undo, { x: 12, y: SH - 56, w: 88, h: 44 }); now(s.zoom, { x: SW - 188, y: SH - 56, w: 176, h: 44 }); now(s.util, { x: SW - 56, y: 148, w: 44, h: 264 });
    now(s.bar.pill, { x: 380 - 154, y: 12, w: 308, h: 44, o: 0 });
  },
  step(s, i, from) {
    const items = ['penB', 'pencil', 'hlY', 'eraser', 'lasso', 'ruler', 'photo', 'plus'], R = SW - 56, B = SH - 56, mid = SH / 2, bar = o => ({ items, sel: 'penB', ...o });
    const L = [
      { bar: bar({ x: 448, y: 34 }), undo: [12, B], zoom: [SW - 188, B], util: [R, 148] },
      { bar: bar({ x: 380, y: SH - 34, side: 't' }), undo: [336, 12], zoom: [SW - 244, 12], util: [12, 138] },
      { bar: bar({ x: 34, y: mid, vert: 1, side: 'r' }), undo: [12, B], zoom: [SW - 188, B], util: [R, 138] },
      { tabs: 1, bar: bar({ x: 380, y: SH - 34, side: 't' }), undo: [12, B], zoom: [SW - 188, B], util: [R, 138] },
      { tabs: 1, bar: bar({ x: SW - 34, y: mid, vert: 1, side: 'l' }), undo: [12, B], zoom: [SW - 188, B], util: [12, 138] }][i];
    const o = { spring: [0.36, 0.9] }, go = (n, [x, y], edge) => S.cross(n, edge, still => (still ? now : put)(n, { x, y }, o)), high = ([, y]) => y < SH / 2 ? 'top' : 'bottom';
    put(s.nav, { w: L.tabs ? SW - 76 : 250 }, o); s.nav.classList.toggle('tabbed', !!L.tabs); go(s.undo, L.undo, high(L.undo)); go(s.zoom, L.zoom, high(L.zoom)); go(s.util, L.util, L.util[0] < SW / 2 ? 'left' : 'right'); s.bar.to(L.bar, { still: from < 0, d: from < 0 ? 250 : 0 });
  },
};

// ---------- Split view, and the mini player ----------
scenes.split = {
  h: 400, cls: 'cool', label: 'Two notes side by side, one above the other, then one floating over the other.', steps: ['Side by side', 'Top and bottom', 'Miniplayer'],
  build(s) {
    const pad = el('sc-pad'); s.world.append(pad); const cut = el('sc-cut'); S.round(cut, 7); pad.append(cut); const MW = s.MW = 467, MH = s.MH = 325, P = MW / 1194;   // P: the app's points here
    const arc = ['l', 'r'].map(k => '<div class="sc-end ' + k + '"><svg width="22" height="22" viewBox="0 0 22 22"><path d="M4.700 7V11.200C4.700 15.400 6.700 17.300 10.800 17.300H15"/></svg></div>').join('');
    const pane = (name, title) => {
      const p = el('sc-pane'), i = el('in'), pg = S.page(name); i.append(pg); p.append(i); cut.append(p); p.inner = i; p.pg = pg; const r = () => s.mini !== p ? 1 : p.tiny ? p.offsetHeight / 2 : 11.5; p.plate = S.plate(p, r, 'bare'); S.round(i, r);
      const nm = el('sc-nm', `<b>${title}</b>`), ctl = el('sc-ctl', icon('more', 11.6)), less = el('', icon('minus', 11.6), 'button'); less.type = 'button'; less.setAttribute('aria-label', 'Minimize'); ctl.append(less); p.append(el('sc-hand'), nm, ctl); p.insertAdjacentHTML('beforeend', arc); S.plate(nm, 11); S.plate(ctl, 11); p.nm = nm;
      less.addEventListener('pointerdown', e => e.stopPropagation()); less.onclick = () => s.shrink(true); D.press(less, 1.1); return p;
    };
    s.a = pane('cell', 'The Cell'); s.b = pane('derivatives', 'Derivatives'); s.one = s.a; s.two = s.b; s.mini = null; s.grip = el('sc-grip', '<i></i>'); cut.append(s.grip); s.q = 0.5;
    const nmw = p => p.nm.querySelector('b').offsetWidth;
    // Down to a pill with its name, and back.
    s.shrink = on => { const p = s.mini; if (!p || !!p.tiny === on) return; if (on) { p.full = { ...p.at }; p.tiny = true; p.classList.add('tiny'); const w = clamp(nmw(p) + 27, 77, 208); put(p, { x: p.at.x + p.at.w - w - 5, y: p.at.y + 2.4, w, h: 29 }, { spring: [0.307, 1] }); } else { const f = p.full, a = p.at; p.tiny = false; p.classList.remove('tiny'); put(p, { w: f.w, h: f.h, x: clamp(a.x + a.w + 5 - f.w, 7, MW - f.w - 7), y: clamp(a.y - 2.4, 7, MH - f.h - 7) }, { spring: [0.307, 1] }); } };
    // The line between them: pulled all the way, a side too narrow to keep closes.
    let at = null, moved = 0; const len = () => s.i ? MH : MW, tight = q => Math.min(q, 1 - q) * len() < 88 * P, dim = q => { const t = tight(q); s.one.classList.toggle('going', t && q < 0.5); s.two.classList.toggle('going', t && q > 0.5); };
    S.drag(s, s.grip, { start: () => { at = s.q; moved = 0; }, move: (dx, dy) => { moved = Math.max(moved, Math.hypot(dx, dy)); if (moved < 4) return; s.menu(false); s.q = clamp(at + (s.i ? dy : dx) / len(), 0, 1); dim(s.q); this.lay(s, s.i, true); },
      end: () => { if (moved < 4) return s.menu(!s.up); const o = { ease: [320, 'cubic-bezier(.33,1,.68,1)'] }; if (tight(s.q)) return s.shut(s.q < 0.5 ? s.one : s.two, o); s.q = Math.abs(s.q - 0.5) * len() < 40 * P ? 0.5 : clamp(s.q, 120 * P / len(), 1 - 120 * P / len()); dim(s.q); this.lay(s, s.i, o); } });
    s.shut = (p, o = { ease: [320, 'cubic-bezier(.33,1,.68,1)'] }) => { s.loose = true; s.q = p === s.one ? 0 : 1; this.lay(s, s.i, o); put(s.grip, { o: 0 }); s.grip.inert = true; };
    // Floating: it goes where it's thrown, pulled to the edges; let go at a side, it's split view again.
    for (const p of [s.a, s.b]) { let v, last; S.drag(s, p, { start: () => { if (s.mini !== p) return false; at = { ...p.at }; v = [0, 0]; last = [0, 0, performance.now()]; moved = 0; }, move: (dx, dy) => { moved = Math.max(moved, Math.hypot(dx, dy)); const t = performance.now(), q = Math.max(1, t - last[2]); v = [dx, dy].map((n, i) => v[i] * 0.5 + 0.5 * (n - last[i]) / q); last = [dx, dy, t]; now(p, { x: at.x + dx, y: clamp(at.y + dy, -20, MH - 24) }); },
      end: () => { if (moved < 4) return p.tiny && s.shrink(false); const a = p.at; if (!p.tiny && (a.x < 0 || a.x + a.w > MW)) { const left = a.x < 0, o = p === s.a ? s.b : s.a; s.one = left ? p : o; s.two = left ? o : p; return s.go(0); }
        if (performance.now() - last[2] > 80) v = [0, 0]; const pull = (x, w, W) => { if (x < 38) return 7; if (W - x - w < 38) return W - w - 7; return x; }; put(p, { x: pull(a.x + v[0] * 160, a.w, MW), y: pull(a.y + v[1] * 160, a.h, MH) }, { spring: [0.307, 1] }); } });
      // Its corners size it, the page inside kept whole.
      p.querySelectorAll('.sc-end').forEach((n, k) => { n.addEventListener('pointerdown', e => e.stopPropagation()); S.drag(s, n, { start: () => { at = { ...p.at }; }, move: (dx, dy) => { const w = clamp(at.w + (k ? dx : -dx), 190, 330), h = clamp(at.h + dy, 142, 300); fit({ w, h, x: k ? at.x : at.x + at.w - w, y: at.y }); } }); }); }
    const fit = s.fit = (to, go = now) => { const h = to.h - 20, w = h / 1.294; go(s.mini, to); go(s.mini.pg, { x: (to.w - w) / 2, y: 12, w }); };
    // A tap on the line's tab: what the two can do.
    const m = el('sc-menu'), MZ = 0.84; S.plate(m, 30); m.setAttribute('role', 'menu'); s.world.append(m); now(m, { x: 0, y: 0, s: MZ * 0.1, o: 0 }); m.inert = true;
    const away = e => { if (!m.contains(e.target) && !s.grip.contains(e.target)) s.menu(false); };
    const rows = () => { const k = s.i === 1, A = k ? 'Top' : 'Left', B = k ? 'Bottom' : 'Right', fl = p => () => { s.one = p === s.a ? s.b : s.a; s.two = p; s.go(2); };
      return [[['swap' + (k ? 'V' : ''), 'Swap Sides', () => { [s.one, s.two] = [s.two, s.one]; s.q = 1 - s.q; this.lay(s, s.i, { spring: [0.5, 0.9] }); }]], [['split', 'Side by Side', () => s.go(0), !k], ['stacked', 'One Above the Other', () => s.go(1), k]], [[k ? 'evenV' : 'even', 'Even Halves', () => { s.q = 0.5; this.lay(s, s.i, { ease: [320, 'cubic-bezier(.33,1,.68,1)'] }); }]],
        [['float' + A, 'Float ' + A, fl(s.one)], ['float' + B, 'Float ' + B, fl(s.two)]], [['close' + A, 'Close ' + A, () => s.shut(s.one)], ['close' + B, 'Close ' + B, () => s.shut(s.two)]]]; };
    s.menu = on => { if (!!s.up === on) return; s.up = on; m.inert = !on; if (!on) { removeEventListener('pointerdown', away, true); return grow(m, m.X, m.Y, MZ, m.ox, m.oy, false); }
      m.querySelectorAll('.f').forEach(n => n.remove()); for (const g of rows()) { const f = el('f'); S.round(f, 22); m.append(f); for (const [ic, t, act, tick] of g) { const b = el('', `${icon(ic, 17, .72)}<span>${t}</span>${tick ? icon('check', 14, 1) : ''}`, 'button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.onclick = () => { s.menu(false); act(); }; f.append(b); } }
      const g = s.grip.at, X = pad.offsetLeft + cut.offsetLeft + g.x + 9, Y = pad.offsetTop + cut.offsetTop + g.y + 24, w = 250 * MZ, h = m.offsetHeight * MZ, right = X + 12 + w < W - 8; m.X = right ? X + 12 : X - 12 - w; m.Y = clamp(Y - h / 2, 8, 392 - h); m.ox = (right ? -12 : w + 12) / MZ; m.oy = (Y - m.Y) / MZ; now(m, { ...grown(m.X, m.Y, MZ, m.ox, m.oy, MZ * 0.1), o: 0 }); grow(m, m.X, m.Y, MZ, m.ox, m.oy, true); addEventListener('pointerdown', away, true); };
    now(s.a, { x: 0, y: 0, w: MW, h: MH }); now(s.a.pg, { x: 89, y: 14, w: 288 }); now(s.b, { x: MW, y: 0, w: MW / 2, h: MH }); now(s.b.pg, { x: 12, y: 14, w: 210 }); now(s.grip, { x: MW - 9, y: 0, o: 0 });
  },
  // live: following a finger (true), or how the two travel.
  lay(s, i, live) {
    const { MW, MH, q, one: a, two: b } = s, go = live === true ? now : (n, t) => put(n, t, live || { spring: [0.56, 0.86] }), hold = at => { if (live === true) now(s.grip, { ...at, o: 1 }); else if (live) put(s.grip, { ...at, o: 1 }, live); else { now(s.grip, at); put(s.grip, { o: 1 }, { d: 420 }); } };
    s.mini = i === 2 ? b : null; for (const p of [s.a, s.b]) { const m = p === s.mini; p.classList.toggle('mini', m); p.style.zIndex = m ? 2 : ''; if (!m) { p.tiny = false; p.classList.remove('tiny'); } p.plate.refit(); } if (!live) { now(s.grip, { o: 0 }); s.grip.inert = false; s.grip.classList.toggle('flat', i === 1); for (const p of [a, b]) p.classList.remove('going'); }
    if (i === 0) { const x = q * MW, pw = w => clamp(w - 10, 28, 270); go(a, { x: 0, y: 0, w: x, h: MH }); go(b, { x, y: 0, w: MW - x, h: MH }); go(a.pg, { x: (x - pw(x)) / 2, y: 14, w: pw(x) }); go(b.pg, { x: (MW - x - pw(MW - x)) / 2, y: 14, w: pw(MW - x) }); hold({ x: x - 9, y: MH / 2 - 24 }); }
    if (i === 1) { const y = q * MH; go(a, { x: 0, y: 0, w: MW, h: y }); go(b, { x: 0, y, w: MW, h: MH - y }); go(a.pg, { x: 83, y: 12, w: 300 }); go(b.pg, { x: 83, y: 12, w: 300 }); hold({ x: MW / 2 - 9, y: y - 24 }); }
    if (i === 2) { s.grip.inert = true; go(a, { x: 0, y: 0, w: MW, h: MH }); go(a.pg, { x: 40, y: 14, w: 330 }); s.fit({ x: MW - 257, y: MH - 201, w: 250, h: 194 }, go); }
  },
  step(s, i) { s.menu(false); s.q = 0.5; this.lay(s, i); },
};

// A lasso selection: its marching dashes, and its handles to turn, stretch, size, move and copy.
const HANDLES = '<i class="h r"></i><i class="h b"></i><i class="h c"></i><i class="h t"></i><i class="mv"><svg class="sq" width="26" height="26" viewBox="-13 -13 26 26"><circle r="11.8"/></svg>' + icon('move', 10) + '</i><i class="dup"><svg class="sq" width="23.5" height="23.5" viewBox="0 0 23.5 23.5"><path transform="translate(1 1)" d="' + D.shape(21.5, 21.5, 6.4) + '"/></svg>' + icon('duplicate', 10.2) + '</i>';
// A loop drawn round something: its dashes stay dashes as it goes, a solid copy of it uncovering them.
let loops = 0;
function lasso(into, w, h, d) {
  const L = canvas(w, h, 'lasso'), loop = svg('path', { d, pathLength: 1000 }, L), id = 'sc-loop' + (++loops), m = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: -10, y: -10, width: w + 20, height: h + 20 }, L), line = loop.cloneNode();
  line.setAttribute('class', 'm'); line.style.strokeDasharray = 1010; m.append(line); loop.removeAttribute('pathLength'); loop.setAttribute('mask', `url(#${id})`); into.append(L); L.style.opacity = 0;
  L.play = wait => { L.style.transition = 'none'; L.style.opacity = 1; if (!calm()) line.animate([{ strokeDashoffset: 1010 }, { strokeDashoffset: 0 }], { duration: 760, easing: 'cubic-bezier(.4,0,.4,1)', fill: 'backwards' }); wait(880).then(() => fade(L, 0)); };
  return L;
}

// ---------- Solve ----------
const reveal = (paths, ms, delay = 0) => paths.forEach((p, i) => { const l = p.getTotalLength() + 1; p.style.strokeDasharray = l; if (calm()) return; const t0 = +p.dataset.a, t1 = +p.dataset.b; p.animate([{ strokeDashoffset: l, visibility: 'visible' }, { strokeDashoffset: 0, visibility: 'visible' }], { duration: Math.max(40, (t1 - t0) * ms), delay: delay + t0 * ms, fill: 'backwards' }); });
const CARD = 0.74;   // the Solve card, 340 points wide in the app, on this stage
// The card's graph: 308 by 210, a number at every 1 across and every 2 up.
const plot = (() => {
  const X = a => 134.4 + a * 38.4, Y = b => 146 - b * 11.86, line = f => { let d = ''; for (let q = 0; q <= 308; q += 4) d += (q ? 'L' : 'M') + q + ' ' + Y(f((q - 134.4) / 38.4)).toFixed(1); return d; }, num = v => String(v).replace('-', '−'), n = [-3, -2, -1, 1, 2, 3, 4], m = [-4, -2, 2, 4, 6, 8, 10, 12];
  return `<svg viewBox="0 0 308 210"><path class="gl" d="${n.map(a => `M${X(a)} 0V210`).join('')}${m.map(b => `M0 ${Y(b)}H308`).join('')}"/><path class="q" d="M0 ${Y(0)}H308M${X(0)} 0V210"/><g class="nn">${n.map(a => `<text x="${X(a)}" y="${Y(0) + 10.5}" text-anchor="middle">${num(a)}</text>`).join('')}${m.map(b => `<text x="${X(0) + 3}" y="${Math.max(9, Y(b) + 3.2)}">${num(b)}</text>`).join('')}</g><path class="r" d="${line(a => a + 2)}"/><path class="u" d="${line(a => a * a - 4)}"/>${[[-2, 0], [3, 5]].map(([a, b]) => `<circle cx="${X(a)}" cy="${Y(b)}" r="4.5"/>`).join('')}</svg>`;
})();
const head = title => `<div class="bar"><span class="x">${icon('close', 19)}</span><b>${title}</b><span class="x add">${icon('plus', 19)}</span></div>`, arcs = ['l', 'r'].map(k => `<svg class="arc ${k}" width="27" height="27" viewBox="0 0 27 27" overflow="visible"><path d="M23.600 1.200A37 37 0 0 1 1.200 23.600"/></svg>`).join('');
scenes.solve = {
  h: 400, cls: 'paper dots', label: 'Two handwritten equations, circled, solved, and their answer put on the page.', steps: ['Write it', 'Circle it', 'Solve it', 'Put the answer on the page'],
  build(s) {
    const g = s.ink = el('sc-eq'), c = canvas(783, 590); c.setAttribute('viewBox', '387 573 803 610'); c.setAttribute('width', 236); c.setAttribute('height', 179); const k = svg('g', {}, c); g.append(c); s.world.append(g);
    s.paths = S.ink(INK.equations, [k, k]); const a = Math.min(...INK.equations.map(q => q[1])), b = Math.max(...INK.equations.map(q => q[2])); s.paths.forEach((p, i) => { p.dataset.a = (INK.equations[i][1] - a) / (b - a); p.dataset.b = (INK.equations[i][2] - a) / (b - a); });
    s.lasso = lasso(g, 300, 240, 'M150 12C58 8 10 52 12 118C14 190 62 228 150 228C244 228 290 186 288 116C286 46 236 10 142 14');
    s.box = el('sc-sel', HANDLES); g.append(s.box);
    const p = s.pop = el('sc-pop solve'); S.plate(p, 35); s.world.append(p);
    p.insertAdjacentHTML('beforeend', `${head('Solve')}<div class="eq"><small>1</small>${math('y = x^2 − 4')}</div><div class="eq"><small>2</small>${math('y = x + 2')}</div><div class="tabs2"></div><div class="two"><div class="ans"><small>Answer</small><span class="cols">${math('y = 0,')}${math('x = −2')}${math('y = 5,')}${math('x = 3')}</span></div></div><div class="mg">${plot}</div><div class="acts"></div>${arcs}`);
    const acts = p.querySelector('.acts'), b1 = el('cap', '<span>Copy</span>', 'button'), b2 = el('cap blue', '<span>Insert</span>', 'button'); b2.type = 'button'; const say = (b, t) => { const n = b.firstChild, was = b.was || (b.was = n.textContent); clearTimeout(b.late); n.textContent = t; b.late = setTimeout(() => { n.textContent = b.was; b.was = null; }, 1400); };
    b1.type = 'button'; b1.onclick = () => { say(b1, 'Copied'); navigator.clipboard && navigator.clipboard.writeText('y = 0, x = −2\ny = 5, x = 3').catch(() => {}); }; D.press(b1, 1.04); D.press(b2, 1.04);
    // The answer goes on the page, and the card stays open.
    s.insert = () => { const g = s.graph, n = g ? s.pic : s.out, again = n.at.o === 1; say(b2, 'Inserted'); if (again) D.pop(n.lastElementChild, 0.94, 0.3, 0.8); else put(n, { o: 1, s: g ? 0.9 : 1 }, {}); }; b2.onclick = () => s.i === 3 ? s.insert() : s.go(3);
    const x = p.querySelector('.x'), xb = el('x', x.innerHTML, 'button'); xb.type = 'button'; xb.setAttribute('aria-label', 'Close'); xb.onclick = () => { s.loose = true; s.open(false); }; D.press(xb, 1.08); x.replaceWith(xb); s.open = (on, d) => { p.inert = !on; grow(p, 292, 16, CARD, 0, 172, on, d); }; acts.append(b1, b2);
    const tabs = ['Solve', 'Graph'].map((t, k) => { const b = el('', `<svg class="ring"><path/></svg><b>${t}</b><span>${t}</span>`, 'button'); new ResizeObserver(() => b.querySelector('path').setAttribute('d', D.shape(b.offsetWidth - 1, 29, 14.5, null, .5, .5))).observe(b); b.type = 'button'; b.onclick = () => s.tab(k); D.press(b, 1.06); p.querySelector('.tabs2').append(b); return b; });
    s.tab = (k, d) => { s.graph = !!k; tabs.forEach((b, j) => { b.classList.toggle('on', j === k); b.setAttribute('aria-pressed', j === k); }); p.classList.toggle('graph', !!k); clearTimeout(b2.late); b2.was = null; b2.firstChild.textContent = k ? 'Insert Graph' : 'Insert'; (d ? now : put)(p, { h: k ? 496 : 345 }, { spring: [0.36, 0.84] }); };
    S.round(p.querySelector('.ans'), 18); S.round(p.querySelector('.mg'), 10);
    s.out = el('sc-out', `<div class="cols">${math('y = 0,')}${math('x = −2')}${math('y = 5,')}${math('x = 3')}</div>`); s.pic = el('sc-pic', plot); S.plate(s.pic, 16, 'soft'); s.world.append(s.out, s.pic); now(g, { x: 162, y: 104 }); now(s.out, { x: 36, y: 262, o: 0, s: 0.94 }); now(s.pic, { x: 36, y: 258, o: 0, s: 0.94 }); now(p, { ...grown(292, 16, CARD, 0, 172, CARD * 0.1), w: 340, h: 345, o: 0 }); s.tab(0, true); p.inert = true;
    s.box.style.opacity = 0; s.paths.forEach(p => { p.style.visibility = 'hidden'; });
  },
  step(s, i, from) {
    if (i === 2 && from !== 3) s.tab(0, true); put(s.ink, i > 1 ? { x: 26, y: 40, s: 0.87 } : { x: 162, y: 104, s: 1 }, { spring: [0.55, 0.88] });
    s.paths.forEach(p => { p.style.visibility = 'visible'; p.getAnimations().forEach(a => a.cancel()); }); if (i === 0) reveal(s.paths, 2100);
    fade(s.lasso, 0, 0, 120); fade(s.box, i ? 1 : 0, i === 1 ? 900 : 0); if (i === 1) s.lasso.play(s.wait);
    const up = s.pop.at.o === 1; if (up !== i > 1) s.open(i > 1, i > 1 ? 180 : 0); if (i < 3) for (const n of [s.out, s.pic]) put(n, { o: 0, s: 0.94 }); else s.wait(up ? 0 : 420).then(s.insert);
  },
};

// ---------- The graph ----------
const FN = [
  { f: x => x * x - 4, g: x => x + 2, n: ['y = x^2 − 4', 'y = x + 2'] },
  { f: x => 3 * Math.sin(x), g: x => 3 * Math.cos(x), n: ['y = 3 sin(x)', 'y = 3 cos(x)'] },
  { f: x => x * x * x / 4 - 2 * x, g: x => -x / 2, n: ['y = {x^3|4} − 2x', 'y = −{x|2}'] }];
scenes.graph = {
  h: 400, cls: 'paper dots', label: 'A graph you can drag and zoom, and the window its functions are in.', steps: ['Where they meet', 'Waves', 'Curves'],
  build(s) {
    // The card's own sizes, for a card 90 across: lines .55, axes .3, grid .14, numbers 2.35 tall.
    const CW = 404, CH = 340, U = CW / 90, c = s.card = el('sc-graph'), G = canvas(CW, CH), R = Math.min(CH * 0.09, 7 * U); S.plate(c, R, 'soft'); s.world.append(c); const cut = el('cut'); S.round(cut, R); cut.append(G); c.append(cut); c.style.setProperty('--u', U + 'px');
    s.v = { x: 0, y: 0, k: 30 }; s.m = 1; s.A = s.B = FN[0]; const [fine, strong, axes, nums, lg, lf] = ['fine', 'strong', 'axes', 'nums', 'lg', 'lf'].map(k => svg(k === 'nums' ? 'g' : 'path', { class: k }, G)), N = 2.35 * U, MX = CW / 2, MY = CH / 2;
    const num = v => String(+v.toFixed(3)).replace('-', '−'), steps = k => { const want = 13 * U * 0.78 / k, p = Math.pow(10, Math.floor(Math.log10(want))), q = [1, 2, 5, 10].find(q => q * p >= want); return [q * p, q === 2 ? 4 : 5]; };
    s.draw = () => { const { x, y, k } = s.v, X = a => MX + (a - x) * k, Y = b => MY - (b - y) * k, [st, parts] = steps(k), x0 = x - MX / k, x1 = x + MX / k, y0 = y - MY / k, y1 = y + MY / k;
      const each = (a, b, q, f) => { for (let i = Math.ceil(a / q); i * q <= b; i++) f(i * q, i); }, net = q => { let d = ''; each(x0, x1, q, a => { d += `M${X(a).toFixed(1)} 0V${CH}`; }); each(y0, y1, q, b => { d += `M0 ${Y(b).toFixed(1)}H${CW}`; }); return d; };
      fine.setAttribute('d', net(st / parts)); strong.setAttribute('d', net(st)); axes.setAttribute('d', `M0 ${Y(0).toFixed(1)}H${CW}M${X(0).toFixed(1)} 0V${CH}`);
      let n = ''; const ry = clamp(Y(0) + N * 1.3, N * 1.2, CH - N * 0.5), rx = clamp(X(0) - N * 0.5, N * 2.2, CW - N * 0.5), t = (px, py, v, mid) => { const w = v.length * N * 0.62; n += `<rect x="${(px - (mid ? w / 2 : w) - 1).toFixed(1)}" y="${(py - N * 0.86).toFixed(1)}" width="${(w + 2).toFixed(1)}" height="${(N * 1.02).toFixed(1)}" rx="2"/><text x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="${mid ? 'middle' : 'end'}">${v}</text>`; };
      each(x0, x1, st, (a, i) => { if (i && X(a) > 14 && X(a) < CW - 14) t(X(a), ry, num(a), 1); }); each(y0, y1, st, (b, i) => { if (i && Y(b) > 10 && Y(b) < CH - 8) t(rx, Y(b) + N * 0.36, num(b)); }); t(rx, ry, '0'); nums.innerHTML = n;
      const line = w => { let d = ''; for (let p = -4; p <= CW + 4; p += 3) { const a = (p - MX) / k + x, v = clamp(Y(s.A[w](a) * (1 - s.m) + s.B[w](a) * s.m), -400, CH + 400); d += (d ? 'L' : 'M') + p + ' ' + v.toFixed(1); } return d; };
      lf.setAttribute('d', line('f')); lg.setAttribute('d', line('g')); };
    const H = Math.min(8 * U, 36), fx = el('gp fx', icon('function', H * 0.46), 'button'), dots = el('gp mo', icon('more', H * 0.46)); fx.type = 'button'; fx.setAttribute('aria-label', 'Functions'); D.press(fx, 1.08);
    for (const [n, w] of [[fx, H * 1.45], [dots, H]]) { n.style.cssText = `width:${w}px;height:${H}px;top:${H * 0.3}px;${n === fx ? 'left' : 'right'}:${H * 0.3}px`; S.plate(n, H / 2); c.append(n); }
    const w = s.win = el('sc-pop fns'); S.plate(w, 35); w.insertAdjacentHTML('beforeend', head('Functions') + '<div class="fl"></div><div class="write">Write a function</div>' + arcs); S.round(w.querySelector('.write'), 18); s.world.append(w); now(w, { ...grown(322, 170, 0.66, 0, 0, 0.066), w: 340, o: 0 }); w.inert = true;
    s.show = on => { s.open = on; fx.classList.toggle('on', on); fx.setAttribute('aria-pressed', on); w.inert = !on; grow(w, 322, 170, 0.66, 0, 0, on); }; fx.onclick = () => s.show(!s.open);
    const x = w.querySelector('.x'), xb = el('x', x.innerHTML, 'button'); xb.type = 'button'; xb.setAttribute('aria-label', 'Close'); xb.onclick = () => s.show(false); D.press(xb, 1.08); x.replaceWith(xb);
    // Dragged, thrown, and zoomed about the fingers or the pointer.
    const live = new D.Live(30, v => { s.v.k = v; s.draw(); }), stop = () => { glide = 0; }; let at, glide = 0, v = [0, 0], last = 0; const two = new Map();
    const about = (px, py, k) => { const q = s.v, a = q.x + (px - MX) / q.k, b = q.y - (py - MY) / q.k; q.k = live.x = live.to = clamp(k, 0.05, 20000); q.x = a - (px - MX) / q.k; q.y = b + (py - MY) / q.k; s.draw(); }, place = e => { const r = G.getBoundingClientRect(); return [(e.clientX - r.left) / s.k, (e.clientY - r.top) / s.k]; };
    for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) G.addEventListener(t, e => { if (t === 'pointerdown' || two.has(e.pointerId)) { if (/up|cancel/.test(t)) two.delete(e.pointerId); else two.set(e.pointerId, place(e)); } if (two.size !== 2) { G.pinch = 0; return; } const [a, b] = [...two.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (G.pinch) G.pinched = performance.now(), about((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s.v.k * l / G.pinch); G.pinch = l; at = null; });
    G.addEventListener('wheel', e => { if (!e.ctrlKey && Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; if (!e.ctrlKey && document.activeElement !== G && !G.used) return; e.preventDefault(); stop(); about(...place(e), s.v.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); }, { passive: false });
    S.drag(s, G, { start: () => { stop(); G.used = true; at = { ...s.v, dx: 0, dy: 0 }; v = [0, 0]; last = performance.now(); }, move: (dx, dy) => { if (!at) return; const t = performance.now(), q = Math.max(1, t - last); v = [0, 1].map(i => v[i] * 0.6 + 0.4 * ((i ? dy - at.dy : dx - at.dx) / q)); last = t; at.dx = dx; at.dy = dy; s.v.x = at.x - dx / s.v.k; s.v.y = at.y + dy / s.v.k; s.draw(); },
      end: () => { if (!at || calm() || performance.now() - (G.pinched || 0) < 180) return;
        // Where a throw comes to rest, and what that place is close enough to settle on: the origin, a crossing, a corner of the grid.
        let p = Math.hypot(...v) * 1000; if (performance.now() - last > 60 || p < 70) v = [0, 0], p = 0; else if (p > 5000) v = v.map(n => n * 5000 / p);
        const k = s.v.k, x0 = s.v.x, y0 = s.v.y, out = clamp((Math.log10(CW / k) - Math.log10(20)) / 2, 0, 1), side = Math.min(CW, CH), a0 = Math.min(34 + 26 * out, 0.13 * side * (1 + 0.5 * out)), a1 = Math.min(24, 0.13 * side), a2 = Math.min(9, a1 / 2); let x = x0 - v[0] * 300 / k, y = y0 + v[1] * 300 / k, hit = false;
        const near = (a, b, r) => { if (hit || Math.hypot(a - x, b - y) * k > r) return; x = a; y = b; hit = true; }; near(0, 0, a0);
        const h = t => s.B.f(t) - s.B.g(t), cross = []; for (let i = -60; i < 60; i++) { let a = x + i * a1 / 60 / k * 1.2, b = a + a1 / 60 / k * 1.2; if (h(a) * h(b) <= 0) { for (let j = 0; j < 30; j++) { const m = (a + b) / 2; if (h(a) * h(m) <= 0) b = m; else a = m; } cross.push(a); } }
        for (const a of cross) near(a, s.B.f(a), a1); const st = steps(k)[0]; near(Math.round(x / st) * st, Math.round(y / st) * st, a2);
        if (!p && !hit) return; const tau = p ? 300 : 95, id = glide = {}, t0 = performance.now(), f = t => { if (glide !== id) return; const e = Math.exp(-Math.max(0, t - t0) / tau), end = e < 0.002; s.v.x = end ? x : x + (x0 - x) * e; s.v.y = end ? y : y + (y0 - y) * e; s.draw(); if (!end) requestAnimationFrame(f); }; requestAnimationFrame(f); } });
    s.stage.addEventListener('pointerleave', () => { G.used = false; }); s.home = () => { stop(); live.go(30, 0.5, 0.95); }; s.draw();
  },
  step(s, i, from) {
    s.A = FN[Math.max(0, from)]; s.B = FN[i]; s.m = 0; const r = s.win.querySelector('.fl'); r.innerHTML = FN[i].n.map((t, k) => `<div class="eq"><i class="${k ? 'g' : 'f'}"></i>${math(t)}<span>${icon('more', 13)}</span></div>`).join(''); r.animate([{ opacity: 0 }, { opacity: 1 }], 240);
    const v0 = { ...s.v }, run = s.run, t0 = performance.now(), T = calm() ? 1 : 720; if (from < 0) { s.A = s.B; s.m = 1; s.v = { ...v0, x: 0.6, y: 0.4 }; s.draw(); return s.show(true); } s.home();
    const f = t => { if (run !== s.run) return; const q = clamp((t - t0) / T, 0, 1), e = 1 - Math.pow(1 - q, 3); s.m = e; s.v.x = v0.x * (1 - e) + 0.6 * e; s.v.y = v0.y * (1 - e) + (i ? -0.6 : 0.4) * e; s.draw(); if (q < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
  },
};

// ---------- A recording that replays the page ----------
scenes.recording = {
  h: 400, cls: 'paper dots', label: 'A lecture’s recording playing, and the drawing made during it drawing itself again.', steps: ['A recorded lecture', 'Play it back'],
  build(s) {
    const c = canvas(244, 270, 'sc-water'); c.setAttribute('viewBox', '90 150 1980 2192'); s.world.append(c); const quiet = svg('g', { class: 'quiet' }, c), loud = svg('g', {}, c);
    S.ink(INK.water, [quiet, quiet]); const ps = S.ink(INK.water, [loud, loud]).map((p, i) => { const l = p.getTotalLength() + 2; p.style.strokeDasharray = `${l} ${l}`; return { p, l, a: INK.water[i][1] / 1000, b: Math.max(INK.water[i][2], INK.water[i][1] + 2) / 1000, k: -1 }; });
    const T = 2832, n = el('sc-player'); S.plate(n, 35); s.world.append(n); const time = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    n.insertAdjacentHTML('beforeend', `<b class="nm">Lecture 12</b><span class="cc">${icon('more', 16.5)}${icon('minus', 16.5)}</span><div class="tr" role="slider" tabindex="0" aria-label="Place in the recording" aria-valuemin="0" aria-valuemax="${T}"><i></i><u></u></div><div class="tm"><span></span><span></span></div><div class="bt"><span class="vol">${icon('speaker')}</span></div>`);
    S.round(n.querySelector('.cc'), 13.5); const tr = n.querySelector('.tr'), [e1, e2] = n.querySelectorAll('.tm span'), bt = n.querySelector('.bt'), five = k => icon(k, 18, 1.2) + '<small>5</small>';
    const add = (html, label, act) => { const b = el('', html, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = act; D.press(b, 1.1); bt.append(b); return b; };
    let at = 0, on = false, last = 0;
    const show = () => { const q = at; for (const o of ps) { const k = clamp((q - o.a) / (o.b - o.a), 0, 1); if (k !== o.k) { o.k = k; o.p.style.strokeDashoffset = o.l * (1 - k); o.p.style.visibility = k ? 'visible' : 'hidden'; } } tr.style.setProperty('--q', q); e1.textContent = time(q * T); e2.textContent = '−' + time(T - q * T); tr.setAttribute('aria-valuenow', Math.round(q * T)); tr.setAttribute('aria-valuetext', time(q * T)); };
    const tick = t => { if (!on) return; if (s.visible !== false) at = Math.min(1, at + Math.min(50, t - last) * rate / 15000); last = t; show(); if (at >= 1) play(false); else requestAnimationFrame(tick); };
    const play = s.playing = v => { if (v === on) return; on = v; pp.innerHTML = on ? '<svg width="21" height="27" viewBox="0 0 21 27"><path fill="currentColor" d="' + D.shape(8.1, 26.6, 1.7, null, .45, .2) + D.shape(8.1, 26.6, 1.7, null, 12.4, .2) + '"/></svg>' : '<svg width="25" height="27" viewBox="0 0 25 27"><path fill="currentColor" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round" d="M3.500 2.800 22.500 13.500 3.500 24.200Z"/></svg>'; pp.setAttribute('aria-label', on ? 'Pause' : 'Play'); if (on) { if (at >= 1) at = 0; last = performance.now(); requestAnimationFrame(tick); } };
    const hop = d => { at = clamp(at + d, 0, 1); show(); }; add(five('back5'), 'Back 5 seconds', () => hop(-5 / T)); const pp = add('', 'Play', () => on || s.i ? play(!on) : s.go(1)); add(five('forward5'), 'Forward 5 seconds', () => hop(5 / T)); const RATES = [1, 1.5, 2, 0.5]; let rate = 1; const sp = add('1×', 'Speed', () => { rate = RATES[(RATES.indexOf(rate) + 1) % 4]; sp.textContent = rate + '×'; }); sp.className = 'sp'; on = null; play(false);
    let was; const set = e => { const r = tr.getBoundingClientRect(); at = clamp((e.clientX - r.left) / r.width, 0, 1); show(); }; S.drag(s, tr, { start: e => { was = on; play(false); set(e); }, move: (x, y, e) => set(e), end: () => play(was) });
    tr.addEventListener('keydown', e => { const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key]; if (d) { e.preventDefault(); hop(d); } }); show();
    // Back to the start: what was drawn fades to what's still to come.
    let back; s.rewind = () => { play(false); s.ready(); if (!at) return; if (calm()) { at = 0; return show(); } const a = back = loud.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); a.onfinish = s.ready; }; s.ready = () => { if (!back) return; const a = back; back = null; at = 0; show(); a.cancel(); };
  },
  step(s, i) { if (!i) return s.rewind(); s.ready(); s.playing(true); },
};

// ---------- The lasso's actions, and Edit ----------
const SZ = [0.2, 0.3, 0.5, 0.7, 0.9, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8], EW = 284, EH = 466, EZ = 0.84;
scenes.lasso = {
  h: 424, cls: 'paper dots', label: 'A drawing circled with the lasso, the actions for it, and a popup that changes its lines.', steps: ['Draw it', 'Circle it', 'Make it thicker', 'Make it dashed', 'Fill it in'],
  build(s) {
    const c = s.cart = canvas(252, 190, 'sc-cart'); s.world.append(c); s.lines = [['rect', { x: 20, y: 18, width: 128, height: 66 }, 1], ['circle', { cx: 52, cy: 106, r: 20 }, 1], ['circle', { cx: 116, cy: 106, r: 20 }, 1], ['path', { d: 'M164 52C186 57 208 56 232 51M216 38L233 51L219 66' }]].map(([t, a, shut], i) => { const n = svg(t, { ...a, stroke: i === 3 ? C.red : C.black, fill: 'none' }, c); n.shut = shut; return n; });
    s.loop = lasso(s.world, 300, 210, 'M146 10C60 4 8 44 10 102C12 168 64 200 152 200C246 200 292 164 290 98C288 40 232 6 138 13'); now(s.loop, { x: 130, y: 134 });
    s.box = el('sc-sel cart', HANDLES); s.world.append(s.box);
    // The actions bar: 61 high in the app, a cell to an action, and the arrow that opens its second row.
    const bar = s.bar = el('sc-acts', still([['cut', 'Cut'], ['copy', 'Copy'], ['paste', 'Paste'], ['duplicate', 'Duplicate'], ['sliders', 'Edit'], [0, 'Color'], ['trash', 'Delete']]) + `<span class="c more"><i>${icon('up', 13.5)}</i></span>`); s.world.append(bar); S.plate(bar, 30.5, '', () => ({ side: 'b', at: bar.offsetWidth / 2, round: 1 }));
    const ed = bar.querySelectorAll('.c')[4], eb = el(ed.className, ed.innerHTML, 'button'); eb.type = 'button'; eb.onclick = () => s.go(2); D.press(eb, 1.08); ed.replaceWith(eb);
    const p = s.pop = el('sc-pop edit'); S.plate(p, 34, '', { side: 'l', at: 262, z: 1.5 }); s.world.append(p); const st = s.st = { w: 1, o: 1, line: 0, fill: 0 }, parts = [];
    const row = (y, name, out) => { const h = el('hd', `<b>${name}</b><span></span>`); h.style.top = y + 'px'; p.append(h); if (out) parts.push(() => { h.lastChild.textContent = out(); }); };
    const press = (to, html, label, key, val, r) => { const b = el('', html, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = () => { st[key] = val; paint(); }; if (r) S.round(b, r); to.append(b); parts.push(() => { b.classList.toggle('on', st[key] === val); b.setAttribute('aria-pressed', st[key] === val); }); return b; };
    row(16, 'Width', () => st.w + ' mm'); const g = el('w'); p.append(g); for (const v of SZ) { const d = 3.5 + 17.5 * Math.log(v / 0.2) / Math.log(40); press(g, `<svg class="ring"><path/></svg><svg class="dt" width="22" height="22" viewBox="-11 -11 22 22"><circle r="${d / 2}"/></svg><small>${v}</small>`, v + ' millimeters', 'w', v, 7.5).querySelector('path').setAttribute('d', D.shape(26.5, 43, 6.5, null, 1, 1)); }
    row(161.5, 'Opacity', () => Math.round(st.o * 100) + '%'); const o = el('op', `<b></b><i><svg width="20" height="33">${['<path class="sh" ', '<path '].map(t => `${t}d="${D.shape(17.3, 30.3, 3.6, null, 1.35, 1.35)}"/>`).join('')}</svg></i>`); o.setAttribute('role', 'slider'); o.tabIndex = 0; o.setAttribute('aria-label', 'Opacity'); p.append(o); S.round(o.firstChild, 7); const so = e => { const r = o.getBoundingClientRect(); st.o = clamp(Math.round((e.clientX - r.left) / r.width * 20) / 20, 0.05, 1); paint(); }; S.drag(s, o, { start: so, move: (x, y, e) => so(e) }); o.addEventListener('keydown', e => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (d) { e.preventDefault(); st.o = clamp(Math.round((st.o + d) * 20) / 20, 0.05, 1); paint(); } });
    parts.push(() => { o.style.setProperty('--q', st.o); o.setAttribute('aria-valuenow', Math.round(st.o * 100)); });
    const three = (y, key, list, pic) => { const t = el('seg'); t.style.top = y + 'px'; S.round(t, 18); p.append(t); list.forEach((v, i) => { const b = press(t, '', v, key, i); b.innerHTML = '<svg class="ring"><path/></svg>' + pic(i); const q = b.firstChild.firstChild; new ResizeObserver(() => q.setAttribute('d', D.shape(b.offsetWidth - 2, b.offsetHeight - 2, 14, null, 1, 1))).observe(b); }); };
    row(233, 'Line'); three(260.5, 'line', ['Solid', 'Dashed', 'Dotted'], i => `<svg width="60" height="4" viewBox="0 0 60 4" overflow="visible"><path d="${['M1 2H59', 'M2.5 2H59.5', 'M1.8 2H60'][i]}" stroke="currentColor" stroke-width="3.6"${['', ' stroke-linecap="round" stroke-dasharray="6.6 10.2"', ' stroke-linecap="round" stroke-dasharray="0 8.1"'][i]}/></svg>`);
    row(320.5, 'Fill'); three(348, 'fill', ['No fill', 'Light fill', 'Full fill'], i => `<svg width="36" height="23" viewBox="0 0 36 23"><path d="${D.shape(32.5, 19.5, 4.5, null, 1.75, 1.75)}" stroke="currentColor" stroke-width="3.5" fill="currentColor" fill-opacity="${[0, 0.28, 1][i]}"/></svg>`);
    const ab = el('ab', `<svg width="18" height="13.6" viewBox="0 0 18 13.6"><path d="${D.shape(16.5, 12.1, 2.5, null, 0.75, 0.75)}" fill="none" stroke="currentColor" stroke-width="1.5"/></svg><span>Add Box</span>`, 'button'); ab.type = 'button'; S.round(ab, 18); D.press(ab, 1.04); p.append(ab); const frame = svg('path', { d: D.shape(246, 150, 14, null, 3, 1), fill: 'none', stroke: C.blue, 'stroke-width': 3 }, c); frame.setAttribute('class', 'fr'); ab.onclick = () => { s.boxed = true; s.go(1); }; parts.push(() => { frame.style.opacity = st.box ? 1 : 0; });
    const paint = s.paint = () => { parts.forEach(f => f()); const w = Math.max(0.8, st.w * 3.1); for (const n of s.lines) { n.style.strokeWidth = w; n.style.strokeOpacity = st.o; n.style.strokeDasharray = ['none', `${w * 0.5 + 5} ${w * 1.4 + 4}`, `0 ${w * 1.9 + 1}`][st.line]; n.style.fill = n.shut ? C.black : 'none'; n.style.fillOpacity = n.shut ? [0, 0.28, 1][st.fill] * st.o : 0; } };
    now(c, { x: 154, y: 160 }); now(s.box, { x: 162, y: 166, w: 236, h: 140 }); s.box.style.opacity = 0; now(bar, { ...grown(280 - 227 * 0.9, 85, 0.9, 227, 61, 0.09), w: 454, o: 0 }); now(p, { ...grown(308, 16, EZ, 0, 262, EZ * 0.1), w: EW, h: EH, o: 0 }); paint();
  },
  step(s, i, from) {
    const open = i > 1, on = i > 0; if (s.boxed) { s.st.box = true; s.boxed = false; } else Object.assign(s.st, { box: false }, [{ w: 1, o: 1, line: 0, fill: 0 }, { w: 1, o: 1, line: 0, fill: 0 }, { w: 3, line: 0, fill: 0 }, { w: 2, line: 1, fill: 0 }, { w: 2, line: 0, fill: 1 }][i]);
    const o = { spring: [0.52, 0.88] }, first = i === 1 && from === 0 ? 940 : 0; put(s.cart, { x: open ? 24 : 154 }, o); const b = s.st.box ? 13 : 0; put(s.box, { x: (open ? 32 : 162) - b, y: 166 - b, w: 236 + 2 * b, h: 140 + 2 * b }, o); fade(s.box, on ? 1 : 0, first); if (first) s.loop.play(s.wait); else fade(s.loop, 0, 0, 120);
    s.box.classList.toggle('held', !open); grow(s.bar, 280 - 227 * 0.9, 85, 0.9, 227, 61, on && !open, on && !open ? first + 120 : 0); s.bar.inert = open || !on;
    if (open !== (s.pop.at.o === 1)) grow(s.pop, 308, 16, EZ, 0, 262, open, open ? 160 : 0); s.pop.inert = !open; s.wait(open ? 320 : 0).then(s.paint);
  },
};

// ---------- The library ----------
const FW = 108, FH = 85.4, FT = 23.9, FR = 7.26, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), luma = c => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
const BACK = icon.corners([[0, 0, FR * 0.85], [35.6, 0, FR * 0.7], [43.16, 8.54, FR * 0.7], [FW, 8.54, FR], [FW, FH, FR], [0, FH, FR]]), FRONT = icon.corners([[0, FT, FR], [FW, FT, FR], [FW, FH, FR], [0, FH, FR]]);
// A folder's symbol and word: its own color, lit on a dark folder and deep on a light one.
const glow = (hex, y) => { const c = rgb(hex), dark = luma(c) < 0.6; return 'rgb(' + c.map(v => { const f = v + (1 - v) * 0.16 * (1 - y); return Math.round(255 * clamp(dark ? f + (v + (1 - v) * 0.6) * 0.6 : f - (1 - v * 0.4) * 0.7, 0, 1)); }).join(' ') + ')'; };
let grads = 0;
function folderArt(o) {
  const a = el('art'), id = 'sc-fd' + (++grads); a.innerHTML = `<svg width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}"><defs><linearGradient id="${id}" x2="0" y2="1"><stop class="g0"/><stop class="g1" offset="1"/></linearGradient></defs><path class="bk" d="${BACK}"/>${o.full ? `<path class="sheet" d="${icon.corners([[5.4, 16.2, 4], [102.6, 16.2, 4], [102.6, 60, 4], [5.4, 60, 4]])}"/>` : ''}<path class="fr" fill="url(#${id})" d="${FRONT}"/></svg><div class="face"><span class="gl"></span><b>${o.t || ''}</b></div>`;
  const gl = a.querySelector('.gl'), b = a.querySelector('b'); a.dress = (c, i) => { a.style.setProperty('--c', c); gl.style.color = glow(c, 0.36); b.style.color = glow(c, 0.75); if (i && i !== a.i) { a.i = i; gl.innerHTML = icon(i, o.t ? 23.3 : 29.2); } }; a.dress(o.c, o.i); return a;
}
const TICK = `<i class="tick">${icon('check', 7.4, 1.16)}</i>`;
function folder(o) { const n = el('sc-file fd'); n.art = folderArt(o); n.art.insertAdjacentHTML('beforeend', TICK); n.append(n.art, el('', o.n, 'em')); return n; }
function noteFile(o) { const n = el('sc-file nt', '<div class="art"></div>' + `<em>${o.n}</em>`), a = n.firstChild; S.plate(a, 5.8, 'frame'); const cut = el('cut'); cut.append(S.page(o.p)); a.append(cut); a.insertAdjacentHTML('beforeend', TICK); return n; }
// The library, a level at a time, and a textbook of 1,343 pages: Gray's Anatomy, 1918 (its copyright has run out).
// The side folders hold folders too, without end.
const B = { n: 'Gray’s Anatomy', p: 'book-1', book: 1 }, note = (n, p) => ({ n, p }), dir = (n, c, i, t, kids) => ({ n, c, i, t, kids }), HUES = ['#337AFF', '#FF9400', '#4DB04F', '#9457D1', '#F56699'];
const HOME = { n: 'Home', kids: [
  dir('School', '#337AFF', 'pencil', 'UCLA', [
    dir('Fall', '#FF9400', 'flame', 'QUARTER 1', [
      dir('Biology', '#4DB04F', 'microscope', 'LS 7A', [
        dir('Anatomy', '#F54236', 'drop', 'UNIT 3', [dir('Textbooks', '#9457D1', 'layers', '', [B, note('Formula Sheet', 'formulas'), note('Quiz Review', 'review'), dir('Atlases', '#59C7FA', 'image', ''), dir('Chapters', '#FF9400', 'layers', ''), dir('Figures', '#4DB04F', 'image', ''), note('Lab Notes', 'titration')]), dir('Lectures', '#337AFF', 'mic', ''), dir('Labs', '#4DB04F', 'tubes', ''), dir('Exams', '#FF9400', 'flame', ''), dir('Diagrams', '#F56699', 'image', ''), note('The Cell', 'cell'), note('Water Cycle', 'water'), note('Quiz Review', 'review')]),
        dir('Genetics', '#00A89E', 'molecule', 'UNIT 1', null), dir('Ecology', '#FFCC00', 'globe', 'UNIT 2', null), dir('Lab Reports', '#9457D1', 'flask', ''), dir('Study Group', '#337AFF', 'speak', ''), note('The Cell', 'cell'), note('Lab Notes', 'titration')]),
      dir('Chemistry', '#9457D1', 'flask', 'CHEM 14A'), dir('Calculus', '#337AFF', 'function', 'MATH 31B'), dir('Spanish', '#F56699', 'speak', 'SPAN 3'), dir('World History', '#FF9400', 'temple', 'HIST 1C'), dir('Physics', '#00A89E', 'atom', 'PHYS 1A'), note('Derivatives', 'derivatives'), note('Sound Lab', 'waves')]),
    dir('Winter', '#59C7FA', 'drop', 'QUARTER 2'), dir('Spring', '#4DB04F', 'atom', 'QUARTER 3'), dir('Summer', '#FFCC00', 'palette', ''), dir('Clubs', '#F56699', 'speak', ''), dir('Research', '#9457D1', 'molecule', ''), note('Vocabulario', 'vocab'), note('Fall of Rome', 'rome')]),
  dir('Art', '#F56699', 'palette', ''), dir('Recipes', '#FF9400', 'flame', ''), dir('Travel', '#00A89E', 'globe', ''), dir('Music', '#9457D1', 'wave', ''), note('Derivatives', 'derivatives'), note('Sound Lab', 'waves'), note('Titration', 'titration')] };
const WAY = ['School', 'Fall', 'Biology', 'Anatomy', 'Textbooks'], inside = f => f.kids || (f.kids = HUES.map((c, k) => dir(`Part ${k + 1}`, c, '', '')));
const PAGES = 1343, LEAF = 520, TALL = LEAF * 1.64, STEP = TALL + 10, LAND = 999, STOPS = [1, 2, 3, ...Array.from({ length: 26 }, (_, k) => 50 * (k + 1)), PAGES], nearest = p => STOPS.reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a);
scenes.speed = {
  h: 400, cls: 'cool', label: 'Folders opening inside folders, then a 1,343-page textbook scrolled to page 1,000.', steps: ['Your library', 'Folders inside folders', 'A 1,343-page textbook'],
  build(s) {
    const pad = el('sc-pad'), cut = el('sc-cut'), scr = el('sc-scr'); s.world.append(pad); S.round(cut, 7); pad.append(cut); cut.append(scr);
    const lib = el('sc-lib'), lvs = el('lvs'), heads = el('heads'), path = el('path'), run = el('run'); path.append(run); lib.append(lvs, heads, path); scr.append(lib);
    const pill = (into, x, w, html, label) => { const p = el('sc-chrome', html, label ? 'button' : 'div'); if (label) { p.type = 'button'; p.setAttribute('aria-label', label); D.press(p, 1.08); } S.plate(p, 22); into.append(p); now(p, { x, y: 14, w, h: 44 }); return p; };
    pill(lib, 24, 44, `<span class="c">${icon('sidebar', 18)}</span>`); const bf = pill(lib, 75, 88, ''), arrow = (n, label, act) => { const b = el('c', icon(n, 18), 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = () => { s.hands(); act(); }; D.press(b, 1.1); bf.append(b); return b; };
    pill(lib, SW - 119, 44, `<span class="c">${icon('search', 18)}</span>`); pill(lib, SW - 68, 44, `<span class="c">${icon('more', 18)}</span>`); const add = el('sc-add', icon('noteNew', 24)); lib.append(add);
    let here = [HOME], hist = [], at = -1, lv = null; s.hands = () => { s.touched = true; };
    const back = arrow('back', 'Back', () => { if (at > 0) s.show(hist[--at], true); }), fore = arrow('right', 'Forward', () => { if (at < hist.length - 1) s.show(hist[++at], true); });
    const level = list => { const v = el('lv'); list.forEach((o, k) => { const n = o.p ? noteFile(o) : folder({ ...o, full: inside(o).length ? 1 : 0 }); n.style.left = 33.2 + k % 5 * 146.4 + 'px'; n.style.top = 78 + Math.floor(k / 5) * 196 + (o.p ? 2.7 : 20.5) + 'px'; n.o = o; v.append(n);
      if (o.p && !o.book) return; n.classList.add('tap'); n.tabIndex = 0; n.setAttribute('role', 'button'); n.setAttribute('aria-label', 'Open ' + o.n); const open = () => { s.hands(); if (o.book) s.go(2); else s.show([...here, o]); }; n.onclick = open; n.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }; }); return v; };
    const head = f => { const h = el('head'); if (f === HOME) { const m = el('sc-mark', '<i class="wheel"></i><img src="assets/wordmark.svg" alt="Notewheel" width="106" height="26">'); S.plate(m, 22); h.append(m); } else { const m = el('mini'); m.append(folderArt(f)); const t = el('sc-here'); t.append(m, el('', f.n, 'b')); t.insertAdjacentHTML('beforeend', icon('down', 12.5, 1.05)); h.append(t); } return h; };
    const chip = (f, k) => { const g = el('bit', k ? icon('right', 11, 1.05) : ''), b = el('chip' + (k ? '' : ' home'), k ? f.n : icon('house', 12, 1) + 'Home', 'button'); b.type = 'button'; b.onclick = () => { s.hands(); if (k < here.length - 1) s.show(here.slice(0, k + 1)); }; if (k) { const c = rgb(f.c); b.style.background = `color-mix(in srgb, ${f.c} 85%, var(--desk))`; b.style.color = luma(c) < 0.6 ? '#FFF' : '#212121'; b.style.boxShadow = `inset 0 0 0 1px rgb(${c.map(v => Math.round(v * 204)).join(' ')})`; } S.round(b, 14); D.press(b, 1.05); g.append(b); g.f = f; return g; };
    // Levels lie side by side, a deeper one to the right; what's above them stays, its words crossing over.
    s.show = (to, keep, still) => {
      const deeper = to.length > here.length, was = lv, old = heads.lastElementChild; if (!keep) { hist = [...hist.slice(0, at + 1), to]; at = hist.length - 1; } here = to; path.style.opacity = to.length > 1 ? 1 : 0; path.inert = to.length < 2; run.style.transition = still || calm() ? 'none' : ''; const f = to[to.length - 1]; lv = level(inside(f)); lvs.append(lv); const h = head(f); heads.append(h);
      [...run.children].filter(g => !g.going).forEach((g, k) => { if (to[k] !== g.f) { g.going = true; g.style.position = 'absolute'; g.style.left = g.offsetLeft + 'px'; g.inert = true; const a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still || calm() ? 0 : 200, fill: 'forwards' }); a.onfinish = () => g.remove(); } });
      const kept = [...run.children].filter(g => !g.going).length; to.slice(kept).forEach((q, k) => { const g = chip(q, kept + k); run.append(g); if (!still && !calm()) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 60, fill: 'backwards' }); });
      let end = 0; for (const g of run.children) if (!g.going) end = Math.max(end, g.offsetLeft + g.offsetWidth); const over = Math.min(0, path.clientWidth - 6 - end); run.style.translate = over + 'px'; path.classList.toggle('long', over < 0);
      back.disabled = at < 1; fore.disabled = at >= hist.length - 1; for (const b of [back, fore]) b.classList.toggle('dim', b.disabled);
      if (!was) return; was.inert = true; if (still || calm()) { was.remove(); old && old.remove(); return; }
      const m = { ...D.spring(0.4, 1), fill: 'both' }, by = deeper ? 1 : -1; lv.animate([{ transform: `translateX(${by * 100}%)` }, { transform: 'none' }], m); was.animate([{ transform: getComputedStyle(was).transform }, { transform: `translateX(${-by * 100}%)` }], m).onfinish = () => was.remove();
      h.animate([{ opacity: 0 }, { opacity: 1 }], 200); if (old) old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => old.remove();
    };
    s.find = n => [...lv.children].find(c => c.o.n === n); s.where = () => here; s.way = k => WAY.slice(0, k).reduce((p, n) => [...p, p[p.length - 1].kids.find(f => f.n === n)], [HOME]);

    // The textbook. Near a page it stops at, the pages are real; between them, a strip already blurred runs past.
    const rd = s.rd = el('sc-read'), sheets = el('sheets'), fog = el('fog'), fixed = [[0, 1], [1, 2], [2, 3], [LAND, 1000]].map(([at, n]) => { const g = S.page('book-' + n); g.at0 = at; sheets.append(g); return g; }), spare = S.page('book-50'); spare.at0 = -9; sheets.append(spare);
    rd.append(sheets, fog); scr.append(rd); const nav = pill(rd, 12, 260, `<span class="ld"><button type="button" class="c" aria-label="Close the note">${icon('close', 18)}</button><hr><span class="c pgno">${icon('page', 14.7, 1)}<small></small></span><hr></span><span class="mid title">Gray’s Anatomy</span>`), no = nav.querySelector('small'); nav.classList.add('bar-n'); now(nav, { y: 12 });
    const shut = nav.querySelector('button'); shut.onclick = () => { s.hands(); s.close(); }; now(pill(rd, SW - 56, 44, `<span class="c">${icon('more', 18)}</span>`), { y: 12 });
    const bar = el('sc-seek', '<i></i>'), tag = el('sc-page'), word = el('', '', 'span'); tag.append(word); S.plate(tag, 16, '', S.tag); rd.append(bar, tag); bar.setAttribute('role', 'slider'); bar.tabIndex = 0; bar.setAttribute('aria-label', 'Page'); bar.setAttribute('aria-valuemin', 1); bar.setAttribute('aria-valuemax', PAGES);
    const RUN = 400, TOP = 74; let pos = 0, aim = null, roll = 0, seen = 0, drag = false, rest = 0; const smooth = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); };
    const draw = () => {
      const t = performance.now(), d = pos - seen, cap = 3.2 * clamp(t - (draw.t || t), 4, 34); draw.t = t; seen = pos; roll += clamp(d * STEP, -cap, cap); const span = 6 * 334 * LEAF / 200; fog.style.transform = `translateY(${-(((roll % span) + span) % span)}px)`;
      for (const g of [...fixed, spare]) { const y = (g.at0 - pos) * STEP + 68, on = y > -TALL && y < SH; g.style.visibility = on ? 'visible' : 'hidden'; if (on) g.style.transform = `translateY(${y}px)`; }
      const haze = Math.min(pos < 3 ? smooth((pos - 0.9) / 1) : 1, aim == null ? 1 : smooth((Math.abs(pos - aim) - 0.02) / 0.5)); fog.style.opacity = haze; fog.style.visibility = haze ? 'visible' : 'hidden';
      const p = clamp(Math.round(pos) + 1, 1, PAGES); if (p !== draw.p) { draw.p = p; no.textContent = (p > 999 ? 'pg ' : 'page ') + p; word.textContent = `Page ${p} of ${PAGES}`; bar.setAttribute('aria-valuenow', p); } const y = TOP + RUN * pos / (PAGES - 1); bar.style.transform = `translateY(${y}px)`; tag.style.transform = `translateY(${y + 4}px)`;
    };
    const held = on => { bar.classList.toggle('held', on); fade(tag, on ? 1 : 0, 0, 200); tag.inert = true; }, up = (on, d = 0) => { bar.style.transition = `opacity .25s ease ${d}ms`; bar.style.opacity = on ? 1 : 0; };
    let fly = 0; const stop = () => { fly++; }; s.still = stop;
    const glide = (to, ms, done) => { const id = ++fly, from = pos, t0 = performance.now(); aim = to; if (calm()) { pos = to; draw(); return done && done(); } const f = t => { if (id !== fly) return; const q = clamp((t - t0) / ms, 0, 1), e = q < 0.5 ? 16 * q ** 5 : 1 - (2 - 2 * q) ** 5 / 2; pos = from + (to - from) * e; draw(); if (q < 1) requestAnimationFrame(f); else done && done(); }; requestAnimationFrame(f); };
    // Let go, or held still, the page there is shown: the nearest we have a picture of (every 50th).
    const settle = () => { clearTimeout(rest); const n = nearest(Math.round(pos) + 1), to = n - 1; if (!fixed.some(g => g.at0 === to)) { spare.src = `assets/scenes/book-${n}.webp`; spare.at0 = to; } stop(); pos = seen = to; aim = null; draw(); fog.style.opacity = 1; fog.style.visibility = 'visible'; const mine = fly, clear = () => { if (mine !== fly) return; fog.style.transition = 'opacity .24s ease'; fog.style.opacity = 0; }; if (spare.at0 === to) spare.decode().then(clear, clear); else clear(); };
    const move = to => { stop(); fog.style.transition = drag ? 'opacity .12s ease' : 'none'; aim = null; pos = clamp(to, 0, PAGES - 1); draw(); clearTimeout(rest); rest = setTimeout(settle, 160); };
    let p0 = 0, still = 0; S.drag(s, bar, { start: () => { clearTimeout(still); s.hands(); stop(); drag = true; p0 = pos; held(true); up(true); }, move: (x, y) => move(p0 + y / 0.6142 / RUN * (PAGES - 1)), end: () => { drag = false; settle(); held(false); } });
    bar.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 }[e.key]; if (d) { e.preventDefault(); s.hands(); held(true); clearTimeout(still); still = setTimeout(held, 900, false); move(STOPS[clamp(STOPS.indexOf(nearest(Math.round(pos) + 1)) + d, 0, STOPS.length - 1)] - 1); settle(); } });
    s.scroll = () => { fog.style.transition = 'none'; up(true); held(true); glide(LAND, 4600, () => { held(false); }); }; s.top = () => { stop(); clearTimeout(rest); fog.style.transition = 'none'; pos = seen = 0; aim = 0; draw(); held(false); up(true); };
    // A note grows out of its picture, and goes back into it.
    const from = () => { const n = s.find(B.n); return n ? { x: n.offsetLeft + 6, y: n.offsetTop, z: 96 / SW } : { x: 332, y: 200, z: 0.126 }; };
    let gone = 0; const spot = (on, quick) => { clearTimeout(gone); if (on) gone = 0; else gone = setTimeout(() => { s.shut = true; }, quick ? 0 : 420); const q = from(); rd.inert = !on; lib.inert = on; if (quick || calm()) { now(rd, { x: 0, y: 0, s: 1, o: on ? 1 : 0 }); s.shut = !on; return; } if (on && s.shut !== false) now(rd, { x: q.x, y: q.y, s: q.z, o: 0 }); if (on) s.shut = false; put(rd, on ? { x: 0, y: 0, s: 1, o: 1 } : { x: q.x, y: q.y, s: q.z, o: 0 }, { spring: [0.42, 1], fade: 200, fadeAfter: on ? 0 : 130 }); };
    s.open = () => { s.top(); spot(true); }; s.close = () => { if (rd.inert) return; stop(); held(false); spot(false); s.loose = true; };
    s.show([HOME], false, true); s.top(); up(false); spot(false, true);
  },
  async step(s, i, from) {
    s.touched = false; const deep = WAY.length + 1;
    if (i < 2) {
      const open = !s.rd.inert; s.close(); s.loose = false; if (!i) { if (s.where().length > 1) s.show([HOME]); return; } if (calm()) return s.show(s.way(deep - 1), false, true);
      await s.wait(open ? 620 : 120); if (s.touched) return; if (s.where().length > 1) { s.show([HOME]); await s.wait(720); }
      for (let k = 0; k < WAY.length; k++) { if (s.touched) return; const n = s.find(WAY[k]); if (!n) return; D.pop(n.firstChild, 0.9, 0.3, 0.7); await s.wait(110); if (s.touched) return; s.show(s.way(k + 1)); await s.wait(560); }
    } else {
      if (s.where()[s.where().length - 1].n !== 'Textbooks') { s.show(s.way(deep - 1), false, calm()); await s.wait(480); if (s.touched) { s.loose = true; return; } }
      if (s.rd.inert) s.open(); else s.top(); await s.wait(1000); if (!s.touched) s.scroll();
    }
  },
};
S.begin(scenes);
})();
