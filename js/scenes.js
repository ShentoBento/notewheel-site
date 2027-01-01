// Notewheel site: the home page's feature scenes, in the order of the page. Each has build (its parts) and
// step (where they are at step i): js/scene-kit.js plays them. Looks and numbers are the app's own.
(() => {
'use strict';
const D = window.NotewheelDemo, S = window.NotewheelScenes, { el, icon, svg } = D, { now, put, C } = S, calm = S.calm, INK = window.NotewheelSceneInk;
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), W = S.W;
const fade = (n, o, d = 0, ms = 240) => { n.style.transition = `opacity ${ms}ms ease ${d}ms`; n.style.opacity = o; n.inert = !o; };
const canvas = (w, h, cls = '') => { const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h }); s.setAttribute('class', cls); return s; };
const scenes = {};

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
  h: 400, cls: 'paper dots', label: 'The tool wheel opening at the tip of a stylus. Choose a tool, a color or a size from it.',
  build(s) {
    const n = s.wheel = el('sc-wheel'), g = canvas(340, 340); g.setAttribute('viewBox', '-170 -170 340 340'); n.append(g); s.world.append(n);
    const tools = [['pen', 'Pen', '#337AFF'], ['pencil', 'Pencil', '#1F1F21'], ['highlighter', 'Highlighter', '#FFE375'], ['eraser', 'Eraser'], ['lasso', 'Lasso'], ['ruler', 'Ruler']].map(([art, name, c]) => ({ art, name, c, z: 9 }));
    let cur = tools[0]; const marks = [], cells = [];
    const ring = (r0, r1, step, count, make) => { for (let i = 0; i < count; i++) {
      const f = 135 + i * step, mid = (f + step / 2) * RAD, r = (r0 + r1) / 2, x = r * Math.cos(mid), y = r * Math.sin(mid), q = svg('g', { class: 'wc', role: 'button', tabindex: -1 }, g); q.style.transformOrigin = `${x}px ${y}px`; cells.push(q); make(q, i, x, y, f, f + step);
    } };
    const on = (q, label, act) => { q.setAttribute('aria-label', label); q.addEventListener('click', () => { act(); mark(); }); };
    ring(32, 83.7, 45, 6, (q, i, x, y, f, t) => {
      const k = tools[i]; svg('path', { d: cellPath(32, 83.7, f, t), class: 'face' }, q);
      const art = () => { q.querySelector('svg')?.remove(); const a = el('', D.art(k.art, k.c, 36.24)).firstChild; for (const [n, v] of [['x', x - 10.87], ['y', y - 18.12], ['width', 21.74], ['height', 36.24]]) a.setAttribute(n, v); q.append(a); }; art(); k.draw = art;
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
    const hub = el('sc-hub', null, 'button'); hub.type = 'button'; hub.setAttribute('aria-label', 'Play it again'); hub.onclick = () => this.play(s); n.append(hub);
    s.pen = el('sc-pen', null, 'img'); s.pen.src = 'assets/scenes/stylus.webp'; s.pen.alt = ''; s.world.append(s.pen); now(s.pen, { x: 600, y: 600, r: 28 }); n.style.visibility = 'hidden'; s.cells = cells;
  },
  step(s) { this.play(s); },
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
  h: 300, cls: 'warm', label: 'A toolbar that changes as you flip through four examples.', steps: ['Everyday notes', 'For lectures', 'For sketching', 'Just the basics'],
  build(s) { s.bar = new S.Bar(s.world); now(s.bar.pill, { x: 104, y: 112, w: 352, h: 44, s: 0.9, o: 0 }); },
  async step(s, i, from) {
    const at = { ...BARS[i], x: 280, y: 134 };
    if (from < 0) { put(s.bar.pill, { s: 1, o: 1 }, { spring: [0.4, 0.8] }); await s.wait(620); s.bar.to(at, { drawer: 900 }); } else s.bar.to(at);
  },
};

// ---------- The layout, five ways ----------
const SW = 760, SH = 540;
const util = ['camera', 'clip', 'text', 'share', 'mic', 'gear'];
scenes.layouts = {
  h: 400, cls: 'cool', label: 'A note whose toolbar, tabs and buttons move to other edges of the screen.', steps: ['Tools along the top', 'Tools at the bottom', 'Tools at your side', 'Tabs on top, tools below', 'Tabs on top, tools on the right'],
  build(s) {
    const pad = el('sc-pad'), scr = s.scr = el('sc-scr'); S.plate(pad, 26, 'dark'); s.world.append(pad); const cut = el('sc-cut'); S.round(cut, 18); pad.append(cut); cut.append(scr);
    const pg = S.page('sound'); pg.className = 'pg desk'; scr.append(pg);
    const pill = (cls, html) => { const p = el('sc-chrome ' + cls, html); S.plate(p, 22); scr.append(p); return p; }, c = (n, z = 19) => `<span class="c">${icon(n, z, 2.2)}</span>`, page = `<span class="c pgno">${icon('page', 17, 2)}<small>page 1</small></span>`;
    s.nav = pill('bar-n', `<span class="ld">${c('close')}<hr>${page}</span><span class="mid title">Waves &amp; Sound</span><span class="mid tabs"><b>Waves &amp; Sound ${icon('close', 11, 2.6)}</b><em>Derivatives</em><hr><em>The Cell</em><hr><em>Ancient Rome</em><hr>${c('plus')}</span>`);
    s.more = pill('', `<span class="c">${icon('more', 20, 2.4)}</span>`); s.undo = pill('', c('undo') + `<span class="c dim">${icon('redo', 19, 2.2)}</span>`); s.zoom = pill('', c('zoomOut') + c('zoomIn') + '<span class="pc">100%</span>' + c('unlock'));
    s.util = pill('col', util.map(u => c(u)).join('')); s.bar = new S.Bar(scr, { w: SW });
    now(s.nav, { x: 12, y: 12, w: 236, h: 44 }); now(s.more, { x: SW - 56, y: 12, w: 44, h: 44 }); now(s.undo, { x: 12, y: SH - 56, w: 88, h: 44 }); now(s.zoom, { x: SW - 196, y: SH - 56, w: 184, h: 44 }); now(s.util, { x: SW - 56, y: 148, w: 44, h: 264 });
    now(s.bar.pill, { x: 380 - 154, y: 12, w: 308, h: 44, o: 0 });
  },
  step(s, i, from) {
    const items = ['penB', 'pencil', 'hlY', 'eraser', 'lasso', 'ruler', 'photo', 'plus'], R = SW - 56, B = SH - 56, mid = SH / 2, bar = o => ({ items, sel: 'penB', ...o });
    const L = [
      { bar: bar({ x: 448, y: 34 }), undo: [12, B], zoom: [SW - 196, B], util: [R, 148] },
      { bar: bar({ x: 380, y: SH - 34, side: 't' }), undo: [336, 12], zoom: [SW - 252, 12], util: [12, 138] },
      { bar: bar({ x: 34, y: mid, vert: 1, side: 'r' }), undo: [12, B], zoom: [SW - 196, B], util: [R, 138] },
      { tabs: 1, bar: bar({ x: 380, y: SH - 34, side: 't' }), undo: [12, B], zoom: [SW - 196, B], util: [R, 138] },
      { tabs: 1, bar: bar({ x: SW - 34, y: mid, vert: 1, side: 'l' }), undo: [12, B], zoom: [SW - 196, B], util: [12, 138] }][i];
    const o = { spring: [0.56, 0.84] }, to = ([x, y]) => ({ x, y });
    put(s.nav, { w: L.tabs ? SW - 76 : 246 }, o); s.nav.classList.toggle('tabbed', !!L.tabs); put(s.undo, to(L.undo), o); put(s.zoom, to(L.zoom), o); put(s.util, to(L.util), o); s.bar.to(L.bar, { still: from < 0, d: from < 0 ? 250 : 0 });
  },
};

// ---------- Split view, and the mini player ----------
scenes.split = {
  h: 400, cls: 'cool', label: 'Two notes side by side, one above the other, then one floating over the other.', steps: ['Side by side', 'One above the other', 'A mini player over your page'],
  build(s) {
    const pad = el('sc-pad'); S.plate(pad, 26, 'dark'); s.world.append(pad); const cut = el('sc-cut'); S.round(cut, 18); pad.append(cut);
    const pane = name => { const p = el('sc-pane'), i = el('in'), pg = S.page(name); i.append(pg); p.append(i); cut.append(p); p.inner = i; p.pg = pg; return p; };
    s.a = pane('cell'); s.b = pane('derivatives'); s.r = 18; s.plate = S.plate(s.b, () => s.mini ? 14 : 1); S.round(s.b.inner, () => s.mini ? 14 : 1);
    s.b.append(s.hand = el('sc-hand'), s.ctl = el('sc-ctl', icon('more', 15, 2.6) + '<i></i>')); s.grip = el('sc-grip', '<i></i>'); cut.append(s.grip); s.q = 0.5;
    const MW = s.MW = 472, MH = s.MH = 336; let at = null;
    S.drag(s, s.grip, { start: () => { at = s.q; }, move: (dx, dy) => { s.q = clamp(at + (s.i ? dy / MH : dx / MW), 0.28, 0.72); this.lay(s, s.i, true); } });
    S.drag(s, s.b, { start: () => { if (!s.mini) return false; at = { ...s.b.at }; }, move: (dx, dy) => now(s.b, { x: clamp(at.x + dx, -40, MW - 150), y: clamp(at.y + dy, 4, MH - 90) }),
      end: () => put(s.b, { x: s.b.at.x + 95 < MW / 2 ? 14 : MW - 204, y: clamp(s.b.at.y, 14, MH - 236) }, { spring: [0.42, 0.8] }) });
    now(s.a, { x: 0, y: 0, w: MW, h: MH }); now(s.a.pg, { x: 92, y: 14, w: 288 }); now(s.b, { x: MW, y: 0, w: MW / 2, h: MH }); now(s.b.pg, { x: 12, y: 14, w: 210 }); now(s.grip, { x: MW - 9, y: 0, o: 0 });
  },
  lay(s, i, live) {
    const { MW, MH, q } = s, go = live ? now : (n, t) => put(n, t, { spring: [0.56, 0.86] }); const hold = at => { now(s.grip, at); if (live) now(s.grip, { o: 1 }); else put(s.grip, { o: 1 }, { d: 420 }); }; s.mini = i === 2; s.b.classList.toggle('mini', s.mini); if (!live) { now(s.grip, { o: 0 }); s.grip.classList.toggle('flat', i === 1); }
    if (i === 0) { const x = q * MW, pw = w => Math.min(w - 24, 262); go(s.a, { x: 0, y: 0, w: x, h: MH }); go(s.b, { x, y: 0, w: MW - x, h: MH }); go(s.a.pg, { x: (x - pw(x)) / 2, y: 14, w: pw(x) }); go(s.b.pg, { x: (MW - x - pw(MW - x)) / 2, y: 14, w: pw(MW - x) }); hold({ x: x - 9, y: MH / 2 - 24 }); }
    if (i === 1) { const y = q * MH; go(s.a, { x: 0, y: 0, w: MW, h: y }); go(s.b, { x: 0, y, w: MW, h: MH - y }); go(s.a.pg, { x: 86, y: 12, w: 300 }); go(s.b.pg, { x: 86, y: 12, w: 300 }); hold({ x: MW / 2 - 9, y: y - 24 }); }
    if (i === 2) { go(s.a, { x: 0, y: 0, w: MW, h: MH }); go(s.a.pg, { x: 30, y: 14, w: 330 }); go(s.b, { x: MW - 204, y: MH - 236, w: 190, h: 222 }); go(s.b.pg, { x: 0, y: 14, w: 190 }); }
  },
  step(s, i) { s.q = 0.5; this.lay(s, i); },
};

// A lasso selection's handles: turn, stretch, size, move, and the copy button.
const HANDLES = '<i class="h r"></i><i class="h b"></i><i class="h c"></i><i class="h t"></i><i class="mv">' + icon('move', 11, 2.4) + '</i><i class="dup"><svg class="sq" width="18" height="18" viewBox="0 0 18 18"><path transform="translate(.75 .75)" d="' + D.shape(16.5, 16.5, 5) + '"/></svg>' + icon('duplicate', 12, 2.2) + '</i>';

// ---------- Solve ----------
const math = t => t.replace(/[xy]/g, '<i>$&</i>').replace(/\^(\d)/g, '<sup>$1</sup>');
const reveal = (paths, ms, delay = 0) => paths.forEach((p, i) => { const l = p.getTotalLength() + 1; p.style.strokeDasharray = l; if (calm()) return; const t0 = +p.dataset.a, t1 = +p.dataset.b; p.animate([{ strokeDashoffset: l, visibility: 'visible' }, { strokeDashoffset: 0, visibility: 'visible' }], { duration: Math.max(40, (t1 - t0) * ms), delay: delay + t0 * ms, fill: 'backwards' }); });
scenes.solve = {
  h: 400, cls: 'paper dots', label: 'Two handwritten equations, circled, solved, and their answer put on the page.', steps: ['Write it', 'Circle it', 'Solve it', 'Put the answer on the page'],
  build(s) {
    const g = s.ink = el('sc-eq'), c = canvas(783, 590); c.setAttribute('viewBox', '387 573 803 610'); c.setAttribute('width', 236); c.setAttribute('height', 179); const k = svg('g', {}, c); g.append(c); s.world.append(g);
    s.paths = S.ink(INK.equations, [k, k]); const a = Math.min(...INK.equations.map(q => q[1])), b = Math.max(...INK.equations.map(q => q[2])); s.paths.forEach((p, i) => { p.dataset.a = (INK.equations[i][1] - a) / (b - a); p.dataset.b = (INK.equations[i][2] - a) / (b - a); });
    const L = s.lasso = canvas(300, 240, 'lasso'); s.loop = svg('path', { d: 'M150 12C58 8 10 52 12 118C14 190 62 228 150 228C244 228 290 186 288 116C286 46 236 10 142 14', pathLength: 100 }, L); g.append(L);
    s.box = el('sc-sel', HANDLES); g.append(s.box);
    const p = s.pop = el('sc-pop solve'); S.plate(p, 24, '', { side: 'l', at: 118 }); s.world.append(p);
    p.insertAdjacentHTML('beforeend', `<div class="bar"><span class="x">${icon('close', 14, 2.8)}</span><b>Solve</b><span class="x add">${icon('plus', 15, 2.6)}</span></div><div class="eq"><small>1</small><span>${math('y = x^2 − 4')}</span></div><div class="eq"><small>2</small><span>${math('y = x + 2')}</span></div><div class="tabs2"></div><div class="two"><div class="ans"><small>Answer</small><span>${math('y = 0, x = −2')}</span><span>${math('y = 5, x = 3')}</span></div><div class="acts"></div></div><div class="mg"><svg viewBox="0 0 208 138"></svg></div>`);
    // Its Graph tab, as the card has it: the same two lines, drawn.
    const X = a => 92 + a * 26, Y = b => 94 - b * 9.500, line = f => { let d = ''; for (let q = 0; q <= 208; q += 4) d += (q ? 'L' : 'M') + q + ' ' + Y(f((q - 92) / 26)).toFixed(1); return d; }, mg = p.querySelector('.mg');
    mg.firstChild.innerHTML = `<path class="q" d="M0 ${Y(0)}H208M${X(0)} 0V138"/><path class="r" d="${line(a => a + 2)}"/><path class="u" d="${line(a => a * a - 4)}"/>` + [[-2, 0], [3, 5]].map(([a, b]) => `<circle cx="${X(a)}" cy="${Y(b)}" r="3.600"/>`).join('');
    const tabs = ['Solve', 'Graph'].map((t, k) => { const b = el('', t, 'button'); b.type = 'button'; b.onclick = () => s.tab(k); D.press(b, 1.05); p.querySelector('.tabs2').append(b); return b; }); s.tab = k => { tabs.forEach((b, j) => { b.classList.toggle('on', j === k); b.setAttribute('aria-pressed', j === k); }); p.classList.toggle('graph', !!k); p.querySelector('.two').inert = !!k; }; s.tab(0);
    const b1 = el('cap', 'Copy', 'span'), b2 = el('cap blue', 'Insert', 'button'); b2.type = 'button'; b2.onclick = () => s.go(3); for (const b of [b1, b2]) D.press(b, 1.05); p.querySelector('.acts').append(b1, b2);
    S.round(p.querySelector('.ans'), 11); S.round(mg, 11);
    s.out = el('sc-out', `<div>${math('y = 0, x = −2')}</div><div>${math('y = 5, x = 3')}</div>`); s.world.append(s.out); now(g, { x: 162, y: 104 }); now(s.out, { x: 170, y: 262, o: 0, s: 0.94 }); now(p, { x: 318, y: 42, s: 0.8, o: 0 });
    for (const n of [s.box, L]) n.style.opacity = 0; s.paths.forEach(p => { p.style.visibility = 'hidden'; });
  },
  step(s, i, from) {
    if (i === 2) s.tab(0); put(s.ink, i === 2 ? { x: 44, y: 106, s: 0.9 } : i === 3 ? { x: 162, y: 46, s: 1 } : { x: 162, y: 104, s: 1 }, { spring: [0.55, 0.88] });
    s.paths.forEach(p => { p.style.visibility = 'visible'; p.getAnimations().forEach(a => a.cancel()); }); if (i === 0) reveal(s.paths, 2100);
    fade(s.lasso, 0, 0, 120); fade(s.box, i === 1 || i === 2 ? 1 : 0, i === 1 ? 900 : 0);
    if (i === 1) { s.loop.getAnimations().forEach(a => a.cancel()); s.lasso.style.transition = 'none'; s.lasso.style.opacity = 1; if (!calm()) { s.mask(); } s.wait(880).then(() => fade(s.lasso, 0)); }
    put(s.pop, { s: i === 2 ? 1 : 0.8, o: i === 2 ? 1 : 0 }, { d: i === 2 ? 180 : 0, spring: i === 2 ? [0.36, 0.84] : [0.22, 1], fade: 170 }); s.pop.inert = i !== 2;
    put(s.out, { o: i === 3 ? 1 : 0, s: i === 3 ? 1 : 0.94 }, { d: i === 3 ? 260 : 0 });
  },
};
const solveBuild = scenes.solve.build;
scenes.solve.build = function (s) {
  solveBuild.call(this, s);
  // The dashes stay dashes as the loop is drawn: a solid copy of it, drawn along, uncovers them.
  const m = svg('mask', { id: 'sc-loop', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 300, height: 240 }, s.lasso), line = s.loop.cloneNode(); line.setAttribute('class', 'm'); line.style.strokeDasharray = 101; m.append(line); s.loop.setAttribute('mask', 'url(#sc-loop)');
  s.mask = () => line.animate([{ strokeDashoffset: 101 }, { strokeDashoffset: 0 }], { duration: 760, easing: 'cubic-bezier(.4,0,.4,1)', fill: 'backwards' });
};

// ---------- The graph ----------
const FN = [
  { f: x => x * x - 4, g: x => x + 2, n: ['y = x^2 − 4', 'y = x + 2'], dots: [[-2, 0], [3, 5]] },
  { f: x => 3 * Math.sin(x), g: x => 3 * Math.cos(x), n: ['y = 3 sin(x)', 'y = 3 cos(x)'], dots: [-7, -3, 1, 5].map(k => [k * Math.PI / 4, 3 * Math.sin(k * Math.PI / 4)]) },
  { f: x => x * x * x / 4 - 2 * x, g: x => -x / 2, n: ['y = x^3/4 − 2x', 'y = −x/2'], dots: [[0, 0], [Math.sqrt(6), -Math.sqrt(6) / 2], [-Math.sqrt(6), Math.sqrt(6) / 2]] }];
scenes.graph = {
  h: 400, cls: 'paper dots', label: 'A graph you can drag and zoom.', steps: ['Where they meet', 'Waves', 'Curves'],
  build(s) {
    const c = s.card = el('sc-graph'), G = canvas(488, 332); S.plate(c, 20, 'soft'); s.world.append(c); const cut = el('cut'); S.round(cut, 20); cut.append(G); c.append(cut); G.dataset.drag = '';
    s.v = { x: 0, y: 0, k: 34 }; s.m = 1; s.A = s.B = FN[0]; const layers = ['grid', 'axes', 'nums', 'lg', 'lf', 'dots'].map(k => svg(k[0] === 'l' ? 'path' : 'g', { class: k }, G)), [grid, axes, nums, lg, lf, dots] = layers;
    const num = v => String(+v.toFixed(2)).replace('-', '−');
    s.draw = () => { const { x, y, k } = s.v, X = a => 244 + (a - x) * k, Y = b => 166 - (b - y) * k, step = k > 60 ? 1 : k > 24 ? 2 : k > 12 ? 5 : 10; let g = '', n = '';
      const x0 = Math.ceil((x - 244 / k) / (step / 2)) * step / 2, y0 = Math.ceil((y - 166 / k) / (step / 2)) * step / 2, ax = clamp(X(0), 24, 470), ay = clamp(Y(0), 6, 312);
      for (let a = x0; X(a) < 488; a += step / 2) { g += `<path d="M${X(a).toFixed(1)} 0V332"/>`; if (a && !(a % step)) n += `<text x="${X(a).toFixed(1)}" y="${ay + 14}" text-anchor="middle">${num(a)}</text>`; }
      for (let b = y0; Y(b) > 0; b += step / 2) { g += `<path d="M0 ${Y(b).toFixed(1)}H488"/>`; if (b && !(b % step)) n += `<text x="${ax - 6}" y="${(Y(b) + 4).toFixed(1)}" text-anchor="end">${num(b)}</text>`; }
      grid.innerHTML = g; nums.innerHTML = n; axes.innerHTML = `<path d="M0 ${Y(0).toFixed(1)}H488M${X(0).toFixed(1)} 0V332"/>`;
      const line = w => { let d = ''; for (let p = -4; p <= 492; p += 3) { const a = (p - 244) / k + x, v = clamp(Y(s.A[w](a) * (1 - s.m) + s.B[w](a) * s.m), -400, 732); d += (d ? 'L' : 'M') + p + ' ' + v.toFixed(1); } return d; };
      lf.setAttribute('d', line('f')); lg.setAttribute('d', line('g')); dots.innerHTML = s.B.dots.map(([a, b]) => `<circle cx="${X(a).toFixed(1)}" cy="${Y(b).toFixed(1)}" r="4.5"/>`).join(''); dots.style.opacity = clamp(s.m * 5 - 4, 0, 1); };
    s.leg = el('sc-leg'); S.plate(s.leg, 13, 'soft'); s.leg.append(el('rows')); c.append(s.leg);
    const z = el('sc-zoom'); S.plate(z, 18, 'soft'); for (const [n, l, q] of [['plus', 'Zoom in', 1.4], ['minus', 'Zoom out', 1 / 1.4]]) { const b = el('', n === 'plus' ? icon('plus', 16, 2.6) : '<i></i>', 'button'); b.type = 'button'; b.setAttribute('aria-label', l); b.onclick = () => zoom(q); D.press(b, 1.1); z.append(b); } c.append(z);
    const live = new D.Live(34, v => { s.v.k = v; s.draw(); }), zoom = q => { live.go(clamp(live.to * q, 12, 120), 0.4, 0.95); };
    let at; S.drag(s, G, { start: () => { at = { ...s.v }; }, move: (dx, dy) => { s.v.x = at.x - dx / s.v.k; s.v.y = at.y + dy / s.v.k; s.draw(); } }); s.home = () => live.go(34, 0.5, 0.95); s.draw();
  },
  step(s, i, from) {
    s.A = from < 0 ? { f: () => 0, g: () => 0 } : FN[from]; s.B = FN[i]; s.m = 0; const r = s.leg.lastChild; r.innerHTML = FN[i].n.map((t, k) => `<span class="${k ? 'g' : 'f'}"><i></i>${math(t)}</span>`).join(''); r.classList.toggle('line', i === 1); r.animate([{ opacity: 0 }, { opacity: 1 }], 240);
    const v0 = { ...s.v }, run = s.run, t0 = performance.now(), T = calm() ? 1 : 720; s.home();
    const f = t => { if (run !== s.run) return; const q = clamp((t - t0) / T, 0, 1), e = 1 - Math.pow(1 - q, 3); s.m = e; s.v.x = v0.x * (1 - e); s.v.y = v0.y * (1 - e) + (i ? 0 : 0.5) * e; s.draw(); if (q < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
  },
};

// ---------- A recording that replays the page ----------
scenes.recording = {
  h: 400, cls: 'paper dots', label: 'A lecture’s recording playing, and the drawing made during it drawing itself again.',
  build(s) {
    const c = canvas(326, 361, 'sc-water'); c.setAttribute('viewBox', '90 150 1980 2192'); s.world.append(c); const quiet = svg('g', { class: 'quiet' }, c), loud = svg('g', {}, c);
    S.ink(INK.water, [quiet, quiet]); const ps = S.ink(INK.water, [loud, loud]).map((p, i) => { const l = p.getTotalLength() + 2; p.style.strokeDasharray = `${l} ${l}`; return { p, l, a: INK.water[i][1] / 1000, b: Math.max(INK.water[i][2], INK.water[i][1] + 2) / 1000, k: -1 }; });
    const T = 754, n = el('sc-player'); S.plate(n, 24); s.world.append(n); const time = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    n.insertAdjacentHTML('beforeend', `<div class="grab"></div><div class="nm"><b>Lecture 12</b><span>${icon('mic', 15, 2.2)}</span></div><div class="tr" role="slider" tabindex="0" aria-label="Place in the recording" aria-valuemin="0" aria-valuemax="${T}"><i></i><u></u></div><div class="tm"><span></span><span></span></div><div class="bt"></div>`);
    const tr = n.querySelector('.tr'), [e1, e2] = n.querySelectorAll('.tm span'), bt = n.querySelector('.bt'), skip = (d, l) => `<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"${''}><g${d > 0 ? ' transform="matrix(-1 0 0 1 24 0)"' : ''}><path d="M6.3 6.2A8.2 8.2 0 1 1 3.8 12.1"/><path d="M6 2.6V6.5H9.9"/></g><text x="12" y="15.3" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" stroke="none">5</text></svg>`;
    const add = (html, label, act) => { const b = el('', html, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = act; D.press(b, 1.1); bt.append(b); return b; };
    let at = 0, on = false, last = 0;
    const show = () => { const q = at; for (const o of ps) { const k = clamp((q - o.a) / (o.b - o.a), 0, 1); if (k !== o.k) { o.k = k; o.p.style.strokeDashoffset = o.l * (1 - k); o.p.style.visibility = k ? 'visible' : 'hidden'; } } tr.style.setProperty('--q', q); e1.textContent = time(q * T); e2.textContent = '−' + time(T - q * T); tr.setAttribute('aria-valuenow', Math.round(q * T)); tr.setAttribute('aria-valuetext', time(q * T)); };
    const tick = t => { if (!on) return; if (s.visible !== false) at = Math.min(1, at + Math.min(50, t - last) / 15000); last = t; show(); if (at >= 1) play(false); else requestAnimationFrame(tick); };
    const play = s.playing = v => { if (v === on) return; on = v; pp.innerHTML = on ? '<svg width="26" height="26" viewBox="0 0 24 24"><path fill="currentColor" d="M7 4.5h3.2v15H7zM13.8 4.5H17v15h-3.2z"/></svg>' : '<svg width="26" height="26" viewBox="0 0 24 24"><path fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M8 5.2 18.5 12 8 18.8Z"/></svg>'; pp.setAttribute('aria-label', on ? 'Pause' : 'Play'); if (on) { if (at >= 1) at = 0; last = performance.now(); requestAnimationFrame(tick); } };
    const hop = d => { at = clamp(at + d, 0, 1); show(); }; add(skip(-1), 'Back 5 seconds', () => hop(-0.05)); const pp = add('', 'Play', () => play(!on)); add(skip(1), 'Forward 5 seconds', () => hop(0.05)); on = null; play(false);
    let was; const set = e => { const r = tr.getBoundingClientRect(); at = clamp((e.clientX - r.left) / r.width, 0, 1); show(); }; S.drag(s, tr, { start: e => { was = on; play(false); set(e); }, move: (x, y, e) => set(e), end: () => play(was) });
    tr.addEventListener('keydown', e => { const d = { ArrowLeft: -0.02, ArrowRight: 0.02 }[e.key]; if (d) { e.preventDefault(); hop(d); } }); s.set = v => { at = v; show(); }; show();
  },
  step(s) { if (calm()) s.set(0.6); else s.playing(true); },
};

// ---------- The lasso's Edit ----------
const SZ = [0.2, 0.3, 0.5, 0.7, 0.9, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
scenes.lasso = {
  h: 400, cls: 'paper dots', label: 'A drawing circled with the lasso, and a popup that changes its lines.', steps: ['Circle it', 'Make it thicker', 'Make it dashed', 'Fill it in'],
  build(s) {
    const c = canvas(252, 190, 'sc-cart'); s.world.append(c); s.lines = [['rect', { x: 20, y: 18, width: 128, height: 66 }, 1], ['circle', { cx: 52, cy: 106, r: 20 }, 1], ['circle', { cx: 116, cy: 106, r: 20 }, 1], ['path', { d: 'M164 52C186 57 208 56 232 51M216 38L233 51L219 66' }]].map(([t, a, shut], i) => { const n = svg(t, { ...a, stroke: i === 3 ? C.red : C.black, fill: 'none' }, c); n.shut = shut; return n; });
    s.box = el('sc-sel cart', HANDLES); s.world.append(s.box);
    const p = s.pop = el('sc-pop edit'); S.plate(p, 24, '', { side: 'l', at: 176 }); s.world.append(p); const st = s.st = { w: 1, o: 1, line: 0, fill: 0 }, parts = [];
    const row = (name, out) => { const h = el('hd', `<b>${name}</b><span></span>`); p.append(h); if (out) parts.push(() => { h.lastChild.textContent = out(); }); }, grid = (cls, list, key, html) => { const g = el('gr ' + cls); p.append(g); list.forEach((v, i) => { const b = el('', html(v, i), 'button'), val = key === 'w' ? v : i; b.type = 'button'; b.setAttribute('aria-label', `${key === 'w' ? v + ' millimeters' : v}`); b.onclick = () => { st[key] = val; paint(); }; S.round(b, 7); g.append(b); parts.push(() => { b.classList.toggle('on', st[key] === val); b.setAttribute('aria-pressed', st[key] === val); }); }); };
    row('Width', () => st.w + ' mm'); grid('w', SZ, 'w', v => { const d = 2 + 9 * Math.log(v / 0.2) / Math.log(40); return `<i style="width:${d}px;height:${d}px"></i><small>${v}</small>`; });
    row('Opacity', () => Math.round(st.o * 100) + '%'); const o = el('op', '<i></i>'); o.setAttribute('role', 'slider'); o.tabIndex = 0; o.setAttribute('aria-label', 'Opacity'); p.append(o); S.round(o, 5); const so = e => { const r = o.getBoundingClientRect(); st.o = clamp(Math.round((e.clientX - r.left) / r.width * 20) / 20, 0.1, 1); paint(); }; S.drag(s, o, { start: so, move: (x, y, e) => so(e) }); o.addEventListener('keydown', e => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (d) { e.preventDefault(); st.o = clamp(st.o + d, 0.1, 1); paint(); } });
    parts.push(() => { o.style.setProperty('--q', st.o); o.setAttribute('aria-valuenow', Math.round(st.o * 100)); });
    row('Line'); grid('l', ['Solid', 'Dashed', 'Dotted'], 'line', (v, i) => `<svg width="34" height="4" viewBox="0 0 34 4"><path d="M2 2H32" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"${['', ' stroke-dasharray="5 5"', ' stroke-dasharray="0 5"'][i]}/></svg>`);
    row('Fill'); grid('l', ['No fill', 'Light fill', 'Full fill'], 'fill', (v, i) => `<svg width="20" height="14" viewBox="0 0 20 14"><rect x="1.5" y="1.5" width="17" height="11" rx="2.5" stroke="currentColor" stroke-width="2.4" fill="currentColor" fill-opacity="${[0, 0.3, 1][i]}"/></svg>`);
    const ab = el('ab', icon('box', 14, 2.4) + '<span>Add Box</span>', 'button'); ab.type = 'button'; S.round(ab, 9); D.press(ab, 1.04); p.append(ab); const frame = svg('rect', { x: 3, y: 2, width: 244, height: 148, rx: 14, fill: 'none', stroke: C.blue, 'stroke-width': 3 }, c); ab.onclick = () => { st.box = !st.box; paint(); }; parts.push(() => { frame.style.opacity = st.box ? 1 : 0; ab.lastChild.textContent = st.box ? 'Remove Box' : 'Add Box'; });
    const paint = s.paint = () => { parts.forEach(f => f()); const w = Math.max(1, st.w * 3.1); for (const n of s.lines) { n.style.strokeWidth = w; n.style.strokeOpacity = st.o; n.style.strokeDasharray = ['none', `${w * 0.5 + 5} ${w * 1.4 + 4}`, `0 ${w * 1.9 + 1}`][st.line]; n.style.fill = n.shut ? C.black : 'none'; n.style.fillOpacity = n.shut ? [0, 0.3, 1][st.fill] * st.o : 0; } };
    now(c, { x: 154, y: 122 }); now(s.box, { x: 162, y: 128, w: 236, h: 140 }); s.box.style.opacity = 0; now(p, { x: 320, y: 36, s: 0.8, o: 0 }); paint();
  },
  step(s, i) {
    const open = i > 0; Object.assign(s.st, { box: false }, [{ w: 1, o: 1, line: 0, fill: 0 }, { w: 3, line: 0, fill: 0 }, { w: 2, line: 1, fill: 0 }, { w: 2, line: 0, fill: 1 }][i]);
    const o = { spring: [0.52, 0.88] }; put(s.world.querySelector('.sc-cart'), { x: open ? 28 : 154 }, o); put(s.box, { x: open ? 36 : 162 }, o); fade(s.box, 1, i ? 0 : 300);
    put(s.pop, { s: open ? 1 : 0.8, o: open ? 1 : 0 }, { spring: open ? [0.36, 0.84] : [0.22, 1], fade: 170, d: open && s.pop.at.o !== 1 ? 160 : 0 }); s.pop.inert = !open; s.wait(open ? 320 : 0).then(s.paint);
  },
};

// ---------- The library ----------
const ICONS = {
  speak: '<path d="M4 5.5h16v10.5h-8.500L8 19.500V16H4Z"/><path d="M9.300 13l2.700-5.500 2.700 5.500M10.200 11.300h3.600"/>', fx: '<text x="12" y="16.500" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="14" font-weight="700" fill="currentColor" stroke="none">f(x)</text>',
  flask: '<path d="M9 3.500h6M10 3.500v6L4.800 18.300A1.500 1.500 0 0 0 6.100 20.500h11.800a1.500 1.500 0 0 0 1.300-2.200L14 9.500v-6M7.600 14.500h8.800"/>', atom: '<circle cx="12" cy="12" r="1.500" fill="currentColor"/><ellipse cx="12" cy="12" rx="9.300" ry="3.700"/><ellipse cx="12" cy="12" rx="9.300" ry="3.700" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.300" ry="3.700" transform="rotate(120 12 12)"/>',
  temple: '<path d="M3.500 9 12 4l8.500 5ZM4 20h16M6.500 9.500V17M10.200 9.500V17M13.800 9.500V17M17.500 9.500V17M5 17h14"/>', wave: '<path d="M3 12h1.500M7 8.500v7M10 5v14M13 8v8M16 4.500v15M19 9v6M21.500 12h-.1"/>', tubes: '<path d="M4.500 4h6M5.500 4v13.200a2 2 0 0 0 4 0V4M13.500 4h6M14.500 4v13.200a2 2 0 0 0 4 0V4M5.500 11h4M14.500 8.500h4"/>',
  music: '<path d="M9 17.500V5.500l10-2v12"/><circle cx="6.700" cy="17.500" r="2.300"/><circle cx="16.700" cy="15.500" r="2.300"/>', star: '<path d="m12 3.800 2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8Z"/>', globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c-5 5-5 12 0 17c5-5 5-12 0-17"/>' };
const COG = icon('gear', 24, 2).match(/<path.*?>/)[0].replace(/\/?>$/, '/>');
const gly = k => k === 'gear' ? `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round"><g stroke-width="2.700" transform="translate(-.5 -.5) scale(.68)">${COG}</g><g stroke-width="3.400" transform="translate(12 12) scale(.5)">${COG}</g></svg>` : `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k]}</svg>`;
const FW = 108, FH = 88;
const back = (() => { const t = 8.800, a = 35.600, b = 43.200, r = 8; return `M0 ${r}C0 2 2 0 ${r} 0H${a - 5}C${a} 0 ${a + 1} .8 ${a + 3.500} 3.800L${b - 2} ${t - 1.500}Q${b} ${t} ${b + 4} ${t}H${FW - r}C${FW - 2} ${t} ${FW} ${t + 2} ${FW} ${t + r}V${FH - r}C${FW} ${FH - 2} ${FW - 2} ${FH} ${FW - r} ${FH}H${r}C2 ${FH} 0 ${FH - 2} 0 ${FH - r}Z`; })();
function folder(o) {
  const n = el('sc-file fd' + (o.full ? ' full' : '')); n.style.setProperty('--c', o.c); const top = 24.500, h = FH - top;
  n.innerHTML = `<div class="art"><svg width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}"><path class="bk" d="${back}"/><rect class="sheet" x="5.400" y="16.500" width="${FW - 10.800}" height="40" rx="4"/><path class="fr" d="${D.shape(FW, h, 8, null, 0, top)}"/></svg><div class="face"><span class="gl">${gly(o.i)}</span><b>${o.t || ''}</b></div></div><em>${o.n}</em>`; return n;
}
function noteFile(o) { const n = el('sc-file nt', '<div class="art"></div>' + `<em>${o.n}</em>`), a = n.firstChild; S.plate(a, 7, 'frame'); const cut = el('cut'); cut.append(S.page(o.p)); S.round(cut, 4); a.append(cut, el('tick', icon('check', 11, 3.600))); return n; }
const COLORS = ['#FF8A1F', '#FF453A', '#FF4FA3', '#8E5CFF', '#2F7BFF', '#16B8C4', '#34C759'];
scenes.files = {
  h: 400, cls: 'shelf', label: 'A library of folders and notes, a folder changing its color and icon, and three notes moved into a folder together.', steps: ['A folder for every class', 'Any color, any icon', 'Select a few notes', 'Move them in one go'],
  build(s) {
    const F = s.f = {}, add = (k, n) => { F[k] = n; s.world.append(n); now(n, { x: 226, y: 420, o: 0, s: 1 }); };
    for (const [k, c, i, t, n] of [['span', '#FF4FA3', 'speak', 'SPAN 3', 'Spanish'], ['calc', '#FF453A', 'fx', 'MATH 31B', 'Calculus'], ['chem', '#34C759', 'flask', 'CHEM 14A', 'Chemistry'], ['sci', '#8E5CFF', 'atom', 'SCI 10', 'Science'], ['hist', '#FF8A1F', 'temple', 'HIST 1C', 'World History'], ['phys', '#16B8C4', 'gear', 'Unit 1', 'Physics'], ['wave', '#2F7BFF', 'wave', 'Unit 2', 'Waves'], ['labs', '#34C759', 'tubes', 'Labs', 'Lab Reports']]) add(k, folder({ c, i, t, n, full: 1 }));
    for (const [k, p, n] of [['cell', 'cell', 'The Cell'], ['vocab', 'vocab', 'Vocabulario'], ['rome', 'rome', 'Fall of Rome'], ['bio', 'water', 'Water Cycle'], ['form', 'formulas', 'Formula Sheet'], ['snd', 'waves', 'Sound Lab'], ['tit', 'titration', 'Titration'], ['rev', 'review', 'Quiz Review']]) add(k, noteFile({ p, n }));
    for (const k of ['sci']) { F[k].addEventListener('click', () => { if (s.i === 0) s.go(2); }); F[k].classList.add('tap'); }
    F.hist.classList.add('pale'); s.count = el('sc-count', '<span></span>'); S.plate(s.count, 16); s.world.append(s.count); now(s.count, { x: 38, y: 14, o: 0 });
    s.title = el('sc-title', '<b>Lab Reports</b>'); s.world.append(s.title); now(s.title, { x: 180, y: 34, o: 0 });
    const m = s.make = el('sc-make'), h = F.hist, sw = el('sw'), ic = el('ic'); s.world.append(m); m.append(sw, ic); let c0 = COLORS[0], i0 = 'temple';
    const marks = () => { [...sw.children].forEach((b, i) => b.classList.toggle('on', COLORS[i] === c0)); [...ic.children].forEach(b => b.classList.toggle('on', b.k === i0)); };
    s.dress = (c, i) => { c0 = c || c0; h.style.setProperty('--c', c0); h.classList.toggle('pale', c0 === '#FF8A1F'); if (i && i !== i0) { i0 = i; const g = h.querySelector('.gl'); g.innerHTML = gly(i); D.pop(g, 0.7, 0.3, 0.7); } marks(); };
    for (const c of COLORS) { const b = el('', `<i style="background:${c}"></i>`, 'button'); b.type = 'button'; b.setAttribute('aria-label', 'Folder color'); b.onclick = () => { s.touched = true; s.dress(c); }; D.press(b, 1.1); sw.append(b); }
    for (const k of ['temple', 'globe', 'atom', 'fx', 'flask', 'music', 'star']) { const b = el('', gly(k), 'button'); b.k = k; b.type = 'button'; b.setAttribute('aria-label', 'Folder icon'); b.onclick = () => { s.touched = true; s.dress(null, k); }; D.press(b, 1.1); ic.append(b); } marks(); fade(m, 0); S.plate(m, 24);
  },
  async step(s, i, from) {
    const F = s.f, X = [38, 163, 288, 413], all = Object.keys(F), sets = [['span', 'calc', 'chem', 'sci', 'hist', 'cell', 'vocab', 'rome'], ['hist'], ['phys', 'wave', 'labs', 'bio', 'form', 'snd', 'tit', 'rev'], ['phys', 'wave', 'labs', 'bio', 'rev']][i], picked = ['form', 'snd', 'tit'];
    s.world.classList.toggle('picking', i === 2); s.touched = false; fade(s.make, i === 1 ? 1 : 0, i === 1 ? 260 : 0); picked.forEach(k => { F[k].classList.remove('on'); F[k].classList.toggle('carried', i === 3); });
    const count = k => { s.count.lastElementChild.textContent = `${k} selected`; }; if (i !== 3) put(s.title, { o: 0 }); if (i === 2) { count(0); } put(s.count, { o: i === 2 ? 1 : 0 }, { d: i === 2 ? 200 : 0 });
    const place = (k, q) => { const fd = F[k].classList.contains('fd'), row = Math.floor(q / 4); return { x: X[q % 4], y: (row ? 208 : 34) + (fd ? 28 : 0), s: 1, r: 0, o: 1 }; };
    for (const k of all) if (!sets.includes(k) && !(i === 3 && picked.includes(k))) put(F[k], { o: 0, s: 0.86 }, { spring: [0.3, 1], fade: 160 });
    for (const k of all) { F[k].inert = !sets.includes(k); F[k].style.zIndex = ''; }
    sets.forEach((k, q) => { if (i === 1) return; const n = F[k], to = place(k, q); if (n.at.o === 0) now(n, { ...to, o: 0, y: to.y + (from < 0 ? 46 : 0), s: from < 0 ? 1 : 0.86 }); put(n, to, { d: from < 0 ? q * 55 : n.at.o === 0 ? 90 + q * 18 : 0, spring: [0.5, 0.82] }); });
    if (i === 1) { s.dress('#FF8A1F', 'temple'); put(F.hist, { x: 226, y: 66, s: 1.7, o: 1, r: 0 }, { spring: [0.52, 0.82] }); for (const [c, k] of [['#2F7BFF', 'globe'], ['#8E5CFF', 'music'], ['#16B8C4', 'atom']]) { await s.wait(1150); if (s.touched) return; s.dress(c); await s.wait(260); if (s.touched) return; s.dress(null, k); } }
    else if (from === 1) s.dress('#FF8A1F', 'temple');
    if (i === 2) { await s.wait(650); for (const [q, k] of picked.entries()) { F[k].classList.add('on'); count(q + 1); await s.wait(260); } }
    if (i === 3) {
      picked.forEach((k, q) => { const n = F[k]; n.style.zIndex = 20 + q; if (n.at.o === 0) now(n, { ...place(k, 4 + q), o: 0 }); put(n, { x: 214 + q * 3, y: 176 - q * 2, r: [-7, 5, -1][q], s: 0.94, o: 1 }, { d: q * 50, spring: [0.45, 0.8] }); });
      await s.wait(820); picked.forEach((k, q) => put(F[k], { x: 288, y: 58, r: [-4, 3, 0][q], s: 0.9 }, { spring: [0.5, 0.9] })); F.labs.classList.add('over');
      await s.wait(560); picked.forEach((k, q) => put(F[k], { x: 288, y: 62, s: 0.3, r: 0, o: 0 }, { d: q * 30, spring: [0.34, 1], fade: 180, fadeAfter: 90 })); await s.wait(220); F.labs.classList.remove('over'); const a = F.labs.querySelector('.art'); if (!calm()) a.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
      // And inside: the folder opens on the three it was given.
      await s.wait(620); for (const k of sets) { put(F[k], k === 'labs' ? { x: 226, y: 120, s: 1.6, o: 0 } : { o: 0, s: 0.92 }, { spring: [0.45, 1], fade: 220 }); F[k].inert = true; }
      put(s.title, { o: 1 }, { d: 160 }); picked.forEach((k, q) => { const n = F[k]; n.classList.remove('carried'); now(n, { x: 226, y: 150, s: 0.7, r: 0, o: 0 }); put(n, { x: [66, 226, 386][q], y: 138, s: 1.3, o: 1 }, { d: 120 + q * 50, spring: [0.5, 0.84] }); });
    } else F.labs.classList.remove('over');
  },
};
S.begin(scenes);
})();
