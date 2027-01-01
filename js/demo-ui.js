// Notewheel site: the demo's controls, laid out and timed as the app's note editor. The nav pill, the
// toolbar and the drawer that hangs from it, each tool's card, the utilities, the menus, the pages.
(() => {
'use strict';
const D = window.NotewheelDemo, { el, icon, button, art } = D;
const INK = ['#1F1F21', '#F54236', '#FF9400', '#FFCC00', '#4DB04F', '#00A89E', '#59C7FA', '#337AFF', '#9457D1', '#F56699'];
const pale = (c, t = 0.46) => '#' + [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16); return Math.round(v + (255 - v) * t).toString(16).padStart(2, '0'); }).join('').toUpperCase();
const LIGHT = [...INK.slice(1).map(c => pale(c)), '#BFBFBF'], RUB = [0.3, 0.5, 0.7, 1, 2, 3, 4], SIZES = [0.3, 0.5, 0.7, 1, 2, 3, 4], WIDE = [1, 2, 3, 4, 5, 6, 8];
D.INK = INK; D.pale = pale;
let tid = 0;
const make = k => ({ id: ++tid, k, ...{
  pen: { name: 'Pen', c: INK[0], w: 0.7, a: 1, colors: INK.slice(), sizes: SIZES.slice(), st: 25 },
  pencil: { name: 'Pencil', c: INK[0], w: 0.7, a: 1, soft: 2, colors: INK.slice(), sizes: SIZES.slice(), st: 25 },
  highlighter: { name: 'Highlighter', c: pale('#FFCC00'), w: 6, a: 0.5, colors: LIGHT.slice(), sizes: WIDE.slice(), st: 25, over: false, round: false },
  calligraphy: { name: 'Calligraphy', c: '#337AFF', w: 0.7, a: 1, colors: INK.slice(), sizes: SIZES.slice(), st: 25 },
  eraser: { name: 'Eraser', w: 3, sizes: RUB.slice(), mode: 'Object', takes: 'All', fine: 100 },
  lasso: { name: 'Lasso', mode: 'Freehand', takes: new Set(['Ink', 'Highlighter', 'Images', 'Files', 'Shapes', 'Text']), acts: true, hideUI: true, dup: true, add: false, prev: false },
  laser: { name: 'Laser Pointer' },
  ruler: { name: 'Ruler' },
  photo: { name: 'Add Photo', act: 1 }, page: { name: 'Add Page', act: 1 },
}[k] });
D.fresh = () => { D.tools = ['pen', 'pencil', 'highlighter', 'eraser', 'lasso', 'ruler', 'photo', 'page'].map(make); D.tool = D.tools[0]; D.lastInk = D.tool; };
D.fresh();
const inky = t => !!t.c;
const artOf = (t, h) => art(t.k === 'eraser' && t.mode === 'Partial' ? 'eraserPartial' : t.k, t.c, h);
D.artOf = artOf;
const dotOf = t => Math.max(3.5, Math.min(21, 3.5 + 17.5 * Math.log(t / 0.2) / Math.log(40)));
D.dotOf = dotOf;
const dot = (t, size, k = 1) => {       // drawn, as a box this small would be rounded to whole pixels; its row is always as tall
  const d = dotOf(size) * k, S = k < 1 ? 13 : 22, rub = t.k === 'eraser', w = Math.min(2.5, Math.max(1.2, 0.16 * d));
  return `<svg class="dot" width="${S}" height="${S}" viewBox="${-S / 2} ${-S / 2} ${S} ${S}" aria-hidden="true"><circle r="${((rub ? d - w : d - 0.5) / 2).toFixed(2)}" style="${rub ? `fill:none;stroke:var(--d-ink3);stroke-width:${w}` : `fill:${t.c || 'var(--d-ink)'};stroke:rgba(128,128,128,.35);stroke-width:.5`}"/></svg>`;
};
const rectOf = n => () => n.getBoundingClientRect();
const trim = v => String(+v.toFixed(2));

let chrome, nav, title, bar, cells, drawerIn, barSurface, util, undoB, redoB, pct, lockB, zoomB, lassoBar, moreB, pageNo, tray;
const P = D.parts = {};

// ---------- The pills ----------
function build() {
  shown = null; out.x = out.to = out.v = 0; out.on = false;
  chrome = el('d-chrome'); D.root.append(chrome);
  const pill = (cls, label) => { const p = el('d-pill ' + cls); p.setAttribute('role', 'toolbar'); p.setAttribute('aria-label', label); chrome.append(p); D.surface(p, D.pillShape); return p; };
  const cell = (p, ic, label, act, cls = '') => { const b = button('d-cell ' + cls, icon(ic, 23), label, act); p.append(b); return b; };
  // × | page | title
  nav = P.nav = pill('d-nav', 'Note');
  P.close = cell(nav, 'close', 'Close the demo', () => D.leave()); nav.append(el('d-rule'));
  P.pages = button('d-cell d-pageb', icon('page', 19, 2.300) + '<small>page 1</small>', 'All pages', () => D.pagesMenu(true)); pageNo = P.pages.querySelector('small'); nav.append(P.pages, el('d-rule'));
  title = el('d-title', '<span>Newton’s Laws</span>'); nav.append(title);
  title.setAttribute('role', 'button'); title.tabIndex = 0; title.setAttribute('aria-label', 'Rename the note');
  const rename = () => { if (title.querySelector('input')) return; D.closePopups(); const w = title.firstChild, i = el('', null, 'input'); i.value = w.textContent; i.maxLength = 60; i.setAttribute('aria-label', 'Title'); w.hidden = true; title.append(i); title.classList.remove('cut'); i.focus(); i.select(); i.onblur = () => { if (i.value.trim()) w.textContent = i.value.trim(); i.remove(); w.hidden = false; layout(); }; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); else if (e.key === 'Escape') { i.value = ''; i.blur(); } }; };
  title.onclick = rename; title.onkeydown = e => { if (e.target === title && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rename(); } };
  moreB = P.more = pill('d-round d-more', 'More'); cell(moreB, 'more', 'More', moreMenu);
  // The toolbar: its outline is one with the drawer's.
  bar = P.bar = el('d-bar'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Tools'); chrome.append(bar);
  barSurface = D.surface(bar, null); bar.querySelector('.d-surface').classList.add('hangs');
  tray = el('d-tray', '<svg><defs><linearGradient id="d-seam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".4" stop-color="#000" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs><path/><rect height="7" y="44" fill="url(#d-seam)"/></svg>'); bar.append(tray);
  drawerIn = el('d-drawer'); bar.append(drawerIn);
  cells = el('d-tools'); bar.append(cells); bar.append(el('d-pull')); swipes();
  D.root.addEventListener('pointerdown', () => clearTimeout(asleep), true); for (const k of ['pointerup', 'pointercancel']) D.root.addEventListener(k, () => D.full && sleep(2), true);
  // Utilities, undo, zoom
  util = P.util = pill('d-util', 'Utilities');
  cell(util, 'camera', 'Take Picture', () => inApp('camera', 'Take Picture opens the iPad’s camera'));
  cell(util, 'clip', 'Add File', () => D.pickPicture());
  cell(util, 'text', 'Text', (e, b) => D.toggle('text', () => menu(b, 'text', [['text', 'Add Text', () => D.addText()], ['page', 'Edit PDF', () => {}, true], ['function', 'Math', () => inApp('function', 'Math boxes are in the app')]], { side: 'left', w: 220 })));
  cell(util, 'share', 'Export', () => inApp('share', 'Export makes a PDF, in the app'));
  cell(util, 'calc', 'Calculator', () => inApp('calc', 'The calculator is in the app'));
  cell(util, 'mic', 'Record', () => inApp('mic', 'Recording is in the app'));
  cell(util, 'gear', 'Settings', () => inApp('gear', 'Settings are in the app'));
  const u = P.undo = pill('d-undo', 'Undo and redo'); undoB = cell(u, 'undo', 'Undo', () => D.step(-1)); redoB = cell(u, 'redo', 'Redo', () => D.step(1));
  zoomB = P.zoom = pill('d-zoom', 'Zoom');
  cell(zoomB, 'zoomOut', 'Zoom out', () => D.zoomStep(-1)); cell(zoomB, 'zoomIn', 'Zoom in', () => D.zoomStep(1)); pct = el('d-pct', '100%'); zoomB.append(pct);
  lockB = cell(zoomB, 'unlock', 'Lock the zoom', () => { D.locked = !D.locked; lockB.classList.toggle('on', D.locked); lockB.setAttribute('aria-pressed', D.locked); lockB.innerHTML = icon(D.locked ? 'lock' : 'unlock', 23); if (D.locked) D.pop(lockB.firstChild, 0.8, 0.28, 0.75); });
  // The lasso's bar
  lassoBar = P.lasso = pill('d-lasso', 'Lasso');
  cell(lassoBar, 'gear', 'Lasso settings', (e, b) => D.toggle('card', () => toolCard(lassoTool(), b, 'above'))); lassoBar.append(el('d-rule'));
  for (const m of ['Freehand', 'Rectangle']) { const b = cell(lassoBar, m === 'Freehand' ? 'lasso' : 'rectLasso', m, () => { lassoTool().mode = m; D.refresh(); }); b.dataset.mode = m; }
  lassoBar.append(el('d-rule')); cell(lassoBar, 'check', 'Done', () => D.lassoDone(), 'go');
  lassoBar.inert = true;
  new ResizeObserver(layout).observe(D.root);
  D.placeNotice = n => { n.style.top = (parseFloat(bar.style.top) + 44 + (D.tool && hangs(D.tool) && !tucked ? 36 : 0) + 10) + 'px'; };
  D.changed = syncUndo; refill(); syncUndo(); layout();
}
const lassoTool = () => D.tools.find(t => t.k === 'lasso') || (D.tool.k === 'lasso' ? D.tool : D.tools[0]);
function inApp(ic, words) { D.closePopups(); D.notice(ic, words); }
function syncUndo() { if (undoB) { undoB.disabled = !D.canUndo(); redoB.disabled = !D.canRedo(); } }
D.syncView = (percent, page) => { const t = percent + '%', n = 'page ' + page; if (pct.textContent !== t) pct.textContent = t; if (pageNo.textContent !== n) pageNo.textContent = n; };

// ---------- Layout: the app's margins and gaps; a narrow window gives the toolbar its own row ----------
function layout() {
  if (!D.root) return;
  const W = D.root.clientWidth, m = W < 600 ? 12 : 24, top = W < 600 ? 10 : 16;
  const whole = D.tools.length * 44 + 45, TW = Math.min(whole, W - 2 * m), full = title.firstChild.scrollWidth + 32;
  const room = W - 2 * m - 44 - 7 - TW - 7 - 90, row2 = room < 90;
  const tw = Math.min(full, row2 ? W - 2 * m - 51 - 90 : room), navW = 90 + tw;
  title.style.width = tw + 'px'; title.classList.toggle('cut', tw < full - 1);
  D.root.style.setProperty('--d-m', m + 'px'); D.root.style.setProperty('--d-top', top + 'px');
  bar.style.width = TW + 'px'; bar.style.top = (row2 ? top + 51 : top) + 'px';
  bar.style.left = Math.round(row2 ? (W - TW) / 2 : Math.max((W - TW) / 2, m + navW + 7)) + 'px';
  D.barFoot = (row2 ? top + 51 : top) + 44;
  fit(); D.laidOut && D.laidOut(); for (const p of D.popups) p.place();
}

// ---------- Tools ----------
function refill() {
  cells.innerHTML = ''; const strip = el('d-strip'); cells.append(strip);
  for (const t of D.tools) {
    const b = button('d-tool' + (t.act ? ' act' : ' art-' + t.k), t.act ? icon(t.k === 'photo' ? 'photoPlus' : 'pagePlus', 23) : '<i class="mark"></i>' + artOf(t, t.k === 'lasso' ? 46 : 40.25), t.name, () => { if (b.held) b.held = 0; else tapTool(t, b); });
    b.title = t.name; t.b = b; strip.append(b);
    const menuOf = () => D.toggle('hold', () => menu(b, 'hold', [...(t.act ? [] : [['duplicate', 'Duplicate', () => { const n = { ...t, id: ++tid, colors: t.colors && t.colors.slice(), sizes: t.sizes && t.sizes.slice(), takes: t.takes && t.takes.size ? new Set(t.takes) : t.takes }; D.tools.splice(D.tools.indexOf(t) + 1, 0, n); refill(); layout(); }, /lasso|ruler/.test(t.k) || crowded(t.k)]]), ['trash', 'Remove from Toolbar', () => { if (D.tools.length < 2) return; D.tools.splice(D.tools.indexOf(t), 1); if (D.tool === t) D.pick(D.tools.find(x => !x.act && x.k !== 'ruler') || D.tool); refill(); layout(); }]], { w: 250 })); let w8 = 0;
    b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if (!b.held && !D.openKey('hold')) menuOf(); });
    b.addEventListener('pointerdown', e => { b.held = 0; clearTimeout(w8); if (e.pointerType !== 'mouse') w8 = setTimeout(() => { b.held = 1; menuOf(); }, 450); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => clearTimeout(w8));
  }
  cells.append(el('d-rule')); const add = button('d-tool act plus', icon('plusCircle', 31, 1.700), 'Insert, or add a tool', (e, b) => D.toggle('insert', () => insertPopup(b))); cells.append(add);
  D.refresh();
}
D.refill = () => { refill(); layout(); };
const crowded = k => !/^(pen|pencil)$/.test(k) && D.tools.filter(t => t.k === k).length >= 10;      // ten of each at most, but for pens and pencils
function tapTool(t, b) {
  D.hideActions();
  if (t.k === 'photo') return D.toggle('photo', () => photoPopup(b));
  if (t.k === 'page') return D.toggle('page', () => menu(b, 'page', [['pagesAfter', 'Insert Page After', () => D.insertPage(1)], ['pagesBefore', 'Insert Page Before', () => D.insertPage(0)], ['camera', 'Scan Pages', () => inApp('camera', 'Scan Pages uses the iPad’s camera')]], { w: 230 }));
  if (t.k === 'ruler') { D.closePopups(); D.toggleRuler(); return D.refresh(); }
  const card = D.openKey('card');
  if (D.tool === t) { if (card) { card.close(); } else { D.closePopups(); toolCard(t, b); } return; }
  D.pick(t); if (card) { card.close(); toolCard(t, b); } else D.closePopups();
}
// Another tool in hand.
D.pick = t => {
  if (D.tool === t) return; const was = D.tool; D.tool = t;
  if (inky(t)) D.lastInk = t; if (was.k === 'lasso') D.unselect(); else if (t.k === 'lasso') D.beforeLasso = was;
  D.refresh(); syncUndo();
};
const marked = t => t === D.tool || (t.k === 'ruler' && D.ruler && D.ruler.on);
D.refresh = () => {
  for (const t of D.tools) {
    if (t.act) continue; const on = marked(t), b = t.b, was = b.classList.contains('on');
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    const k = t.k + t.c + t.mode; if (b.dataset.k !== k) { b.dataset.k = k; const o = b.querySelector('.art'); const n = el('', artOf(t, t.k === 'lasso' ? 46 : 40.25)).firstChild; o.replaceWith(n); }
    const mk = b.firstChild;
    if (on && !was) D.pop(mk, 0.6, 0.28, 0.75); else if (!on && was && !D.calm()) mk.animate([{ opacity: 1, transform: 'none', visibility: 'visible' }, { opacity: 0, transform: 'scale(.6)', visibility: 'visible' }], { duration: 180, easing: 'ease-out' });
    if (on && !was && t !== D.tools[0]) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: D.calm() ? 'auto' : 'smooth' });
  }
  const lasso = D.tool.k === 'lasso'; D.root.dataset.tool = D.tool.k;
  if (lasso !== !lassoBar.inert) { lassoBar.inert = !lasso; lassoBar.classList.toggle('up', lasso); }
  for (const b of lassoBar.querySelectorAll('[data-mode]')) { const on = b.dataset.mode === lassoTool().mode; if (on !== b.classList.contains('on')) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
  drawer(); D.dirty && D.dirty();
};

// ---------- The drawer: what the tool in hand needs most, hanging from the toolbar ----------
const hangs = t => inky(t) || t.k === 'eraser' || t.k === 'lasso';
const out = new D.Live(0, () => hang()), span = new D.Live(283, () => hang());
let shown = null, want = 283, calmOut = 0, tucked = false;
// A swipe up or down on the toolbar tucks the drawer away, or pulls it out; it stays so from tool to tool.
function swipes() {
  let s = null, eat = 0; tucked = false;
  bar.addEventListener('pointerdown', e => { eat = 0; s = e.isPrimary && hangs(D.tool) && !D.openKey('card') ? { id: e.pointerId, x: e.clientX, y: e.clientY, from: tucked ? 0 : 1, ly: e.clientY, lt: e.timeStamp, v: 0 } : null; });
  addEventListener('pointermove', bar.onswipe = e => {
    if (!bar.isConnected) return removeEventListener('pointermove', bar.onswipe); if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) { if (Math.abs(dx) > 16 && Math.abs(dx) >= Math.abs(dy)) return s = null; if (Math.abs(dy) < 16 || Math.abs(dy) < 1.2 * Math.abs(dx)) return; s.on = 1; s.y += Math.sign(dy) * 16; eat = 1; out.on = false; D.closePopups(); }
    const dt = Math.max(1, e.timeStamp - s.lt); s.v = s.v * 0.4 + (e.clientY - s.ly) / dt * 600; s.ly = e.clientY; s.lt = e.timeStamp; let o = s.from + (e.clientY - s.y) / 35.2; out.x = o > 1 ? 1 + (o - 1) * 0.55 / (1 + (o - 1) * 0.55) : Math.max(0, o); out.v = 0; hang();
  });
  const end = e => { if (!s || e.pointerId !== s.id) return; const q = s; s = null; if (!q.on) return; if (e.timeStamp - q.lt > 80) q.v = 0; tucked = out.x + q.v * 0.5 / 35.2 < 0.5; out.to = -1; drawer(); };
  addEventListener('pointerup', bar.onlift = e => bar.isConnected ? end(e) : (removeEventListener('pointerup', bar.onlift), removeEventListener('pointercancel', bar.onlift))); addEventListener('pointercancel', bar.onlift);
  bar.addEventListener('click', e => { if (eat) { eat = 0; e.stopPropagation(); e.preventDefault(); } }, true);
}
function fit() {
  const room = bar.offsetWidth - 88 + 35;
  for (const s of drawerIn.querySelectorAll('.sec.run')) { const n = s.children.length, sides = drawerIn.querySelectorAll('.sec.run').length, most = Math.max(2, Math.floor((room - 1) / sides / 35.2)); s.style.width = Math.min(n, Math.min(4, most)) * 35.2 + 'px'; }
  let w = 0; for (const s of drawerIn.children) w += s.offsetWidth; want = w || want; if (!span.on) span.x = span.to = want;
  hang();
}
function drawer(after) {
  const t = D.tool, key = [t.id, t.mode, t.colors && t.colors.join(), t.sizes && t.sizes.join()].join('|'), covered = D.openKey('card');
  if (!hangs(t)) { if (out.to) out.go(0, 0.204, 0.92); shown = null; drawerIn.inert = true; return; }
  drawerIn.inert = tucked;
  if (shown !== key) {
    const swap = shown && out.x > 0.5; shown = key; drawerIn.innerHTML = '';
    const sec = (cls, list) => { const s = el('sec ' + cls); for (const b of list) s.append(b); drawerIn.append(s); return s; };
    if (t.colors) sec('run', t.colors.map(c => { const b = button('d-dc color', `<i class="ringed"></i><i class="disc" style="background:${c}"></i>`, 'Color ' + c, (e, n) => t.c === c ? D.toggle('picker', () => D.colorPicker(rectOf(n), c, v => { t.colors[t.colors.indexOf(t.c)] = v; t.c = v; D.refresh(); })) : (t.c = c, D.closePopups(), D.refresh())); b.dataset.v = c; return b; }));
    const sizes = () => { if (t.sizes) { if (drawerIn.children.length) drawerIn.append(el('d-rule low')); sec('run', t.sizes.map(w => { const b = button('d-dc size', '', trim(w) + ' mm', (e, n) => t.w === w ? D.toggle('thick', () => thickness(rectOf(n), t)) : (t.w = w, D.closePopups(), D.refresh())); b.dataset.v = w; return b; })); } };
    if (!t.mode) sizes();
    if (t.mode) { sec('modes', (t.k === 'eraser' ? ['Partial', 'Object'] : ['Freehand', 'Rectangle']).map(m => { const b = button('d-dm', `<i></i><span>${m}</span>`, m, () => { t.mode = m; D.refresh(); }); b.dataset.v = m; D.clip(b.firstChild, 15); return b; })); sizes(); }
    for (const s of drawerIn.querySelectorAll('.run')) { const f = () => s.style.setProperty('--fade', `${s.scrollLeft > 2 ? 8 : 0}px`) || s.style.setProperty('--fade2', `${s.scrollLeft < s.scrollWidth - s.clientWidth - 2 ? 8 : 0}px`); s.addEventListener('scroll', f, { passive: true }); requestAnimationFrame(f); s.addEventListener('wheel', e => { if (!e.deltaX && s.scrollWidth > s.clientWidth) { s.scrollLeft += e.deltaY; } }, { passive: true }); }
    const had = span.x; fit(); if (swap) { span.x = had; span.go(want, 0.34, 0.76); drawerIn.animate([{ opacity: 0 }, { opacity: 1 }], 160); } else { span.x = span.to = want; }
  }
  for (const b of drawerIn.querySelectorAll('[data-v]')) {
    const v = b.dataset.v, on = v === t.c || +v === t.w || v === t.mode, was = b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    if (b.classList.contains('size')) b.innerHTML = `<i class="ringed"></i>${dot(t, +v, 0.61)}<small>${trim(+v)}</small>`;
    if (on && !was) { D.pop(b.firstChild, 0.8, 0.28, 0.75); const s = b.parentNode; if (s.scrollWidth > s.clientWidth) { const x = b.offsetLeft - s.offsetLeft, go = x < s.scrollLeft ? x : x + 35.2 > s.scrollLeft + s.clientWidth ? x + 35.2 - s.clientWidth : null; if (go != null) s.scrollTo({ left: go, behavior: D.calm() ? 'auto' : 'smooth' }); } }
  }
  const to = covered || tucked ? 0 : 1; bar.classList.toggle('tucked', tucked && !covered); if (out.to !== to) out.go(to, ...(to ? [0.34, after ? 0.76 : 0.7] : [0.204, 0.92]));
}
// The toolbar and its tray as one outline: the flares leave its underside, the floor's corners are round.
function hang() {
  if (!bar) return; const L = bar.offsetWidth, r = 22, h = 44, o = Math.max(0, out.x), drop = 35.2 * (o <= 1 ? o : 1 + (o - 1) * 0.5), w = Math.min(span.x, L - 53), a = (L - w) / 2, b = a + w, M = 14;
  if (!L) return;
  const q = (x, y) => `${(x + M).toFixed(2)} ${(y + M).toFixed(2)}`, arc = (x, y) => `A${r} ${r} 0 0 1 ${q(x, y)}`, D0 = Math.min(drop, 35.2);
  const fl = Math.min(D0 * 0.5, 17, a - 4), fc = D0 * 0.83, f = h + drop, cr = Math.min(fc, w / 2);
  let hung = '', low = '';
  if (drop > 0.3) {
    const y1 = f - fc, mid = Math.max(h, y1);
    hung = `L${q(b + fl, h)}C${q(b + fl * 0.3, h)} ${q(b, h + (mid - h) * 0.25)} ${q(b, mid)}C${q(b, f - fc * 0.35)} ${q(b - cr * 0.35, f)} ${q(b - cr, f)}L${q(a + cr, f)}C${q(a + cr * 0.35, f)} ${q(a, f - fc * 0.35)} ${q(a, mid)}C${q(a, h + (mid - h) * 0.25)} ${q(a - fl * 0.3, h)} ${q(a - fl, h)}`;
    low = `M${q(a - fl, h)}` + hung + 'Z';
  }
  barSurface.draw(`M${q(r, 0)}L${q(L - r, 0)}${arc(L, r)}${arc(L - r, h)}${hung}L${q(r, h)}${arc(0, r)}${arc(r, 0)}Z`);
  const svg = tray.firstChild, path = svg.children[1], rect = svg.lastChild; path.setAttribute('d', low || 'M0 0'); rect.setAttribute('x', a - fl + M); rect.setAttribute('width', w + 2 * fl); rect.setAttribute('y', h + M);
  rect.style.opacity = Math.min(1, drop / 12); svg.style.clipPath = svg.style.webkitClipPath = low ? `path('${low}')` : 'inset(100%)';
  if (D.calm() && calmOut !== out.to) { calmOut = out.to; if (out.to) for (const n of [tray, drawerIn]) n.animate([{ opacity: 0 }, {}], 200); }
  const k = Math.max(0, Math.min(1, (o - 0.3) / 0.6)); drawerIn.style.opacity = k; drawerIn.style.filter = k < 1 && !D.calm() ? `blur(${4.900 * (1 - k)}px)` : 'none'; drawerIn.style.visibility = k ? 'visible' : 'hidden'; drawerIn.style.translate = `0 ${drop - 35.2}px`;
}

// ---------- A tool's card ----------
const head = (name, value, plus) => { const h = el('d-h', `<b>${name}</b>`); if (plus) h.append(button('d-plus', icon('plus', 15, 2.400), 'Add', plus)); h.append(el('v', value || '', 'span')); return h; };
const chips = (list, now, set, cls = '') => { const r = el('d-chips ' + cls); const draw = v => { for (const b of r.children) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }; for (const [v, html, label] of list) { const b = button('d-chip', html || v, label || v, () => { draw(v); set(v); }); b.dataset.v = v; D.clip(b, 9); r.append(b); } draw(now); return r; };
D.chips = chips;
// The opacity bar: checkers to ink, a white-rimmed knob.
D.opacityBar = (c, a, min, set) => {
  const b = el('d-op', '<div class="track"><i></i></div><div class="knob"><i></i></div>'), [tr, k] = b.children; b.tabIndex = 0; b.setAttribute('role', 'slider'); b.setAttribute('aria-label', 'Opacity'); b.setAttribute('aria-valuemin', min * 100); b.setAttribute('aria-valuemax', 100);
  D.clip(tr, 9); tr.firstChild.style.background = `linear-gradient(90deg, transparent, ${c})`;
  const put = v => { a = Math.max(min, Math.min(1, v)); k.style.left = `calc(${(a - min) / (1 - min)} * (100% - 20px))`; k.firstChild.style.background = c; k.firstChild.style.opacity = a; b.setAttribute('aria-valuenow', Math.round(a * 100)); };
  const at = e => { const r = b.getBoundingClientRect(); put(min + (1 - min) * (e.clientX - r.left - 10) / (r.width - 20)); set(a, false); };
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); b.classList.add('held'); at(e); }; b.onpointermove = e => b.classList.contains('held') && at(e); b.onpointerup = b.onpointercancel = () => { b.classList.remove('held'); set(a, true); };
  b.onkeydown = e => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05 }[e.key]; if (d) { e.preventDefault(); put(a + d); set(a, true); } };
  put(a); return b;
};
D.slider = (label, v, min, max, set, fmt) => {
  const s = el('d-slider', '<div class="tr"><i></i></div><div class="kn"></div>'); s.tabIndex = 0; s.setAttribute('role', 'slider'); s.setAttribute('aria-label', label); s.setAttribute('aria-valuemin', min); s.setAttribute('aria-valuemax', max);
  D.clip(s.firstChild, 3);
  const put = x => { v = Math.max(min, Math.min(max, x)); const q = (v - min) / (max - min); s.style.setProperty('--q', q); s.setAttribute('aria-valuenow', +v.toFixed(2)); };
  const at = e => { const r = s.getBoundingClientRect(); put(min + (max - min) * (e.clientX - r.left - 13) / (r.width - 26)); set(v); };
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); s.held = 1; at(e); }; s.onpointermove = e => s.held && at(e); s.onpointerup = s.onpointercancel = () => { s.held = 0; };
  s.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); put(v + d * (max - min) / 20); set(v); } };
  put(v); return s;
};
const switches = (t, list) => { const g = el('d-switches'); for (const [k, name] of list) { const r = button('d-switch row', `<span>${name}</span><i></i>`, name, () => { t[k] = !t[k]; r.setAttribute('aria-checked', t[k]); }); r.setAttribute('role', 'switch'); r.setAttribute('aria-checked', !!t[k]); g.append(r); } return g; };
D.sizeTiles = (t, list, now, set, label = trim) => {
  const g = el('d-sizes'); const draw = v => { for (const b of g.children) b.classList.toggle('on', +b.dataset.v === v); };
  for (const w of list) { const b = button('d-size', `<span>${dot(t, w)}</span><small>${label(w)}</small>`, trim(w) + ' mm', () => { draw(w); set(w); }); b.dataset.v = w; D.clip(b, 8); g.append(b); }
  draw(now); return g;
};
function toolCard(t, b, side) {
  const body = el('d-card'), box = el('');
  const fill = () => {
    box.innerHTML = '';
    const name = button('d-name row', `<span>${t.name}</span>${icon('pencil', 12, 2.800)}`, 'Rename ' + t.name, () => { const i = el('', null, 'input'); i.value = t.name; i.maxLength = 24; i.setAttribute('aria-label', 'Name'); name.replaceWith(i); i.focus(); i.select(); D.clip(i, 15); const done = () => { if (i.value.trim()) t.name = i.value.trim(); t.b && (t.b.title = t.name); fill(); }; i.onblur = done; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }; });
    const hd = el('d-head'); hd.append(name); box.append(hd);
    const S = (...n) => { const s = el('d-sec'); s.append(...n); box.append(s); return s; };
    if (t.sizes) { const h = head('Thickness', trim(t.w) + ' mm', (e, n) => D.openKey('thick') || thickness(rectOf(n), t, true, fill)); const g = D.sizeTiles(t, t.sizes, t.w, w => { t.w = w; h.lastChild.textContent = trim(w) + ' mm'; D.refresh(); }); S(h, g); }
    if (t.colors) {
      const h = head('Color', '', (e, n) => D.openKey('picker') || D.colorPicker(rectOf(n), t.c, v => { if (!t.colors.includes(v)) t.colors.push(v); t.c = v; D.refresh(); fill(); }));
      const g = el('d-colors'), now = button('d-now', `<i style="background:${t.c}"></i><span>${icon('pencil', 11, 2.800)}</span>`, 'Edit this color', (e, n) => D.openKey('picker') || D.colorPicker(rectOf(n), t.c, v => { const i = t.colors.indexOf(t.c); if (i >= 0) t.colors[i] = v; t.c = v; D.refresh(); fill(); }));
      D.clip(now.firstChild, 13); g.append(now);
      for (const c of t.colors) { const s = button('d-sw' + (c === t.c ? ' on' : ''), `<i style="background:${c}"></i>`, 'Color ' + c, () => { t.c = c; D.refresh(); fill(); }); D.clip(s.firstChild, 7); const ring = D.svg('svg', { class: 'sq', viewBox: '0 0 36.6 36.6' }); D.svg('path', { d: D.shape(34.6, 34.6, 10, null, 1, 1) }, ring); s.append(ring); g.append(s); }
      S(h, g);
    }
    if (t.soft != null) { const n = ['HB', 'B', '2B', '3B', '4B']; S(head('Softness', n[t.soft]), chips(n.map(x => [x]), n[t.soft], v => { t.soft = n.indexOf(v); box.querySelectorAll('.d-h .v')[2].textContent = v; })); }
    else if (t.a != null) { const h = head('Opacity', Math.round(t.a * 100) + '%'); S(h, D.opacityBar(t.c, t.a, 0.1, v => { t.a = Math.round(v * 20) / 20; h.lastChild.textContent = Math.round(t.a * 100) + '%'; })); }
    if (t.k === 'eraser') { S(head('Mode'), chips([['Partial'], ['Object']], t.mode, v => { t.mode = v; D.refresh(); fill(); })); S(head('Erases'), chips([['Ink'], ['All'], ['Highlights']], t.takes, v => { t.takes = v; }));
      if (t.mode === 'Partial') { const say = v => v > 99.5 ? 'Exact' : Math.round(v) + '%', h = head('Precision', say(t.fine)); S(h, D.slider('Precision', t.fine, 0, 100, v => { t.fine = v; h.lastChild.textContent = say(v); })); } }
    if (t.k === 'lasso') {
      S(head('Mode'), chips([['Freehand', icon('lasso', 18) + '<span>Freehand</span>'], ['Rectangle', icon('rectLasso', 18) + '<span>Rectangle</span>']], t.mode, v => { t.mode = v; D.refresh(); }, 'tall'));
      const kinds = [['Ink', 'pencil'], ['Highlighter', 'line'], ['Images', 'photo'], ['Files', 'page'], ['Shapes', 'shapes'], ['Text', 'text']], h = head('Selects'), say = () => { h.lastChild.textContent = t.takes.size === 6 ? 'All' : t.takes.size + ' of 6'; }; say();
      const pn = el('d-panel'); for (const [k, i] of kinds) { const r = button('d-row row', `${icon(i, 18)}<span>${k}</span><i class="tick"></i>`, k, () => { t.takes.has(k) ? t.takes.delete(k) : t.takes.add(k); r.classList.toggle('on'); r.setAttribute('aria-pressed', t.takes.has(k)); say(); }); r.classList.toggle('on', t.takes.has(k)); r.setAttribute('aria-pressed', t.takes.has(k)); r.lastChild.innerHTML = icon('check', 12, 3.400); pn.append(r); }
      D.clip(pn, 12); S(h, pn);
    }
    if (t.st != null || t.k === 'lasso') {
      const more = el('d-fold'), inn = el('', null); more.append(inn);
      if (t.st != null) { const h = head('Stabilization', t.st + '%'), a = el('d-sec'); a.append(h, D.slider('Stabilization', t.st, 1, 100, v => { t.st = Math.round(v); h.lastChild.textContent = t.st + '%'; })); inn.append(a); }
      if (t.over != null) for (const [name, k, no, yes] of [['Layer', 'over', 'Behind Ink', 'Over Ink'], ['Caps', 'round', 'Flat', 'Round']]) { const a = el('d-sec'); a.append(head(name), chips([[no], [yes]], t[k] ? yes : no, v => { t[k] = v === yes; })); inn.append(a); }
      if (t.k === 'lasso') inn.append(switches(t, [['acts', 'Actions on select'], ['hideUI', 'Hide UI when moving'], ['dup', 'Duplicate button'], ['add', 'Additive selections'], ['prev', 'Switch to previous tool']]));
      const bar2 = button('d-morebar row', icon('down', 15, 2.400), 'More settings', () => { const on = more.classList.toggle('open'); bar2.classList.toggle('open', on); bar2.setAttribute('aria-expanded', on); more.inert = !on; }); more.inert = true; bar2.setAttribute('aria-expanded', false); D.clip(bar2, 18);
      const s = S(more); s.classList.add('tight'); box.append(bar2);
    }
  };
  fill(); body.append(box);
  D.popup(rectOf(b), body, { key: 'card', w: 280, label: t.name + ' settings', side: side || 'below', onclose: () => setTimeout(() => D.root && drawer(true), 200) }); drawer();
}
function thickness(at, t, adding, done) {
  let v = t.w; const body = el('d-card thick'), h = head(adding ? 'New Thickness' : 'Thickness', trim(v) + ' mm'), pic = el('d-big'), was = t.sizes.indexOf(t.w);
  const show = () => { pic.innerHTML = dot(t, v, 1.300); h.lastChild.textContent = trim(v) + ' mm'; }; show();
  const nice = x => { const r = 0.2 * Math.pow(40, x); return r < 1 ? Math.round(r * 10) / 10 : Math.round(r * 2) / 2; };
  body.append(h, pic, D.slider('Thickness', Math.log(v / 0.2) / Math.log(40), 0, 1, x => { v = nice(x); show(); if (!adding) { t.sizes[was] = v; t.w = v; } }));
  D.popup(at, body, { key: 'thick', w: 240, label: 'Thickness', onclose: () => { if (adding && !t.sizes.includes(v)) { t.sizes.push(v); t.sizes.sort((a, b) => a - b); t.w = v; } else t.sizes = [...new Set(t.sizes)].sort((a, b) => a - b); D.refresh(); done && done(); } });
}

// ---------- The color picker: the app's grid, each column a hue and each row its shade; or any color ----------
const HUES = ['#F54236', '#FF9400', '#FFCC00', '#4DB04F', '#00A89E', '#59C7FA', '#337AFF', '#9457D1', '#F56699'];
const shade = (c, t) => t > 0 ? pale(c, t) : '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 + t)).toString(16).padStart(2, '0')).join('').toUpperCase();
const GRID = [HUES.map((_, i) => { const v = Math.round(255 * (1 - i / 8)).toString(16).padStart(2, '0').toUpperCase(); return '#' + v + v + v; }), ...[-0.42, -0.26, -0.12, 0, 0.15, 0.3, 0.46, 0.62].map(t => HUES.map(h => shade(h, t)))];
const hsv = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b); return [d ? ((M === r ? (g - b) / d : M === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360 : 0, M ? d / M : 0, M]; };
const hex = (h, s, v) => '#' + [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0'); }).join('').toUpperCase();
D.colorPicker = (at, now, set) => {
  const body = el('d-card picker'), face = el('d-face'); let mode = 'Grid', c = now;
  const show = () => {
    face.innerHTML = '';
    if (mode === 'Grid') { const g = el('d-grid'); for (const row of GRID) for (const x of row) { const b = button('' + (x === c ? 'on' : ''), '', x, () => { c = x; set(x); for (const n of g.children) n.classList.toggle('on', n === b); }); b.style.background = x; g.append(b); } D.clip(g, 14); face.append(g); return; }
    let [h, s, v] = hsv(c); const sq = el('d-sv', '<i class="k"></i><b></b>'), hu = el('d-hue', '<i class="k"></i>');
    const put = () => { c = hex(h, s, v); sq.lastChild.style.background = `linear-gradient(0deg,#000,transparent),linear-gradient(90deg,#fff,hsl(${h} 100% 50%))`; sq.firstChild.style.cssText = `left:${s * 100}%;top:${(1 - v) * 100}%;background:${c}`; hu.firstChild.style.cssText = `left:${h / 3.600}%;background:hsl(${h} 100% 50%)`; };
    const drag = (n, f) => { const m = e => { const r = n.getBoundingClientRect(); f(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))); put(); }; n.onpointerdown = e => { n.setPointerCapture(e.pointerId); n.held = 1; m(e); }; n.onpointermove = e => n.held && m(e); n.onpointerup = n.onpointercancel = () => { if (n.held) { n.held = 0; set(c); } }; };
    drag(sq, (x, y) => { s = x; v = 1 - y; }); drag(hu, x => { h = Math.min(359.9, x * 360); }); put(); face.append(sq, hu); D.clip(sq.lastChild, 12);
  };
  body.append(chips([['Grid'], ['Custom']], mode, v => { mode = v; show(); face.animate([{ opacity: 0 }, { opacity: 1 }], 200); }, 'seg'), face); show();
  D.popup(at, body, { key: 'picker', w: 280, label: 'Color' });
};

// ---------- Add Photo: a picture, or one of the newest photos, or all of them ----------
const SCENES = [g => { const s = g.createLinearGradient(0, 0, 0, 300); s.addColorStop(0, '#F7B267'); s.addColorStop(0.6, '#F4845F'); g.fillStyle = s; g.fillRect(0, 0, 400, 300); disc(g, 280, 120, 34, '#FFF1D0'); for (const [c, d] of [['#B5536C', 'M0 210L90 120L170 200L250 130L400 230V300H0Z'], ['#7A3B69', 'M0 250L120 180L230 250L330 190L400 240V300H0Z'], ['#45264F', 'M0 285L160 235L400 290V300H0Z']]) { g.fillStyle = c; g.fill(new Path2D(d)); } },
  g => { const s = g.createLinearGradient(0, 0, 0, 300); s.addColorStop(0, '#9BD7F5'); s.addColorStop(1, '#E3F5FC'); g.fillStyle = s; g.fillRect(0, 0, 400, 300); g.fillStyle = '#2C8FBF'; g.fillRect(0, 165, 400, 80); g.fillStyle = '#5BB5D5'; g.fillRect(0, 205, 400, 40); g.fillStyle = '#F2DDAE'; g.fill(new Path2D('M0 250Q120 220 230 240T400 232V300H0Z')); g.fillStyle = '#fff'; g.fill(new Path2D('M210 160V80L262 160Z')); g.fillStyle = '#E4572E'; g.fill(new Path2D('M202 160V96L164 160Z')); g.fillStyle = '#7B4B2A'; g.fill(new Path2D('M150 166H274L256 186H170Z')); },
  g => { g.fillStyle = '#E8EFE3'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#D0B48C'; g.fillRect(0, 235, 400, 65); for (const [x, y, a] of [[150, 110, -0.7], [250, 105, 0.7], [170, 70, -0.25], [232, 66, 0.25], [200, 50, 0]]) { g.save(); g.translate(200, 170); g.rotate(a * 1.1); g.fillStyle = a === 0 ? '#4E9F5B' : Math.abs(a) > 0.5 ? '#2F7D46' : '#3B8E52'; g.beginPath(); g.ellipse(0, -72, 21, 70, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#C8643C'; g.fill(new Path2D('M152 165H248L236 252H164Z')); g.fillStyle = '#A94E2B'; g.fillRect(146, 158, 108, 20); }];
let photos = null;
function photoPopup(b) {
  photos = photos || SCENES.map(f => { const c = el('', null, 'canvas'); c.width = 800; c.height = 600; const g = c.getContext('2d'); g.scale(2, 2); f(g); return c; });
  const row = el('d-photos'), tile = (html, label, f) => { const t = button('d-photo row', html, label, () => { D.closePopups(); f(); }); D.clip(t, 14); row.append(t); return t; };
  tile(icon('camera', 26) + '<span>Take Picture</span>', 'Take Picture', () => inApp('camera', 'Take Picture opens the iPad’s camera'));
  photos.forEach((c, i) => { const t = tile('', 'Photo ' + (i + 1), () => { const [x, y] = D.middle(), w = 47.5, h = w * 0.75; D.add([{ t: 'img', img: c, p: [x - w, y - h, x + w, y - h, x - w, y + h] }]); }); t.style.background = `center / cover url(${c.toDataURL('image/jpeg', 0.8)})`; });
  tile(icon('photo', 26) + '<span>All Photos</span>', 'All Photos', () => D.pickPicture());
  D.popup(rectOf(b), row, { key: 'photo', label: 'Add Photo', cls: 'photos' });
}

// ---------- Menus ----------
function menu(b, key, rows, o) {
  const m = el('d-menu'); m.setAttribute('role', 'menu');
  for (const [ic, name, act, off] of rows) { const r = button('d-mrow row' + (ic === 'trash' && o.red ? ' bad' : ''), `${icon(ic, 21)}<span>${name}</span>`, name, () => { D.closePopups(); act(); }); r.setAttribute('role', 'menuitem'); r.disabled = !!off; m.append(r); }
  return D.popup(rectOf(b), m, { key, label: b.getAttribute('aria-label'), ...o });
}
function moreMenu(e, b) {
  D.toggle('more', () => {
    const m = el('d-more-menu'), run = f => () => { D.closePopups(); f(); }, tiles = el('d-tiles');
    for (const [i, n, c, f] of [['share', 'Export', '#34C759', () => inApp('share', 'Export makes a PDF, in the app')], ['sliders', 'Edit', 'var(--d-accent)', () => inApp('sliders', 'Edit sets a note’s paper and cover, in the app')], ['gear', 'Settings', '#8E8E93', () => inApp('gear', 'Settings are in the app')]]) { const t = button('d-tile', `<i style="color:${c}">${icon(i, 24)}</i><span>${n}</span>`, n, run(f)); D.clip(t, 22); tiles.append(t); }
    m.append(tiles);
    for (const rows of [[['search', 'Find in Note', () => inApp('search', 'Find reads your handwriting, in the app')]], [['photoPlus', 'Add Photo', () => D.pickPicture()], ['camera', 'Take Picture', () => inApp('camera', 'Take Picture opens the iPad’s camera')], ['clip', 'Insert File', () => D.pickPicture()]], [D.full ? ['shrink', 'Exit Full Screen', () => D.fullScreen(false)] : ['full', 'Full Screen', () => D.fullScreen(true)], ['pip', 'Mini Player', () => inApp('pip', 'The mini player is in the app')], ['split', 'Split View', () => inApp('split', 'Split view is in the app')]], [['layout', 'Edit Layout', () => inApp('layout', 'Edit Layout is in the app')]]]) {
      const g = el('d-block'); for (const [i, n, f] of rows) g.append(button('d-mrow row', `${icon(i, 21)}<span>${n}</span>`, n, run(f))); D.clip(g, 22); m.append(g);
    }
    D.popup(rectOf(b), m, { key: 'more', slow: true, w: 250, corner: 30, plain: true, align: 'right', label: 'More' });
  });
}

// ---------- Full screen: the controls fade; a touch near one brings them all back for 2 s ----------
let asleep = 0;
const hide = ms => { clearTimeout(asleep); chrome.classList.toggle('idle', ms > 200); chrome.classList.add('away'); };
const sleep = s => { clearTimeout(asleep); asleep = setTimeout(() => { if (!D.full) return; if (D.popups.size) return sleep(1); hide(800); }, s * 1000); };
D.fullScreen = on => { D.full = on; clearTimeout(asleep); if (on) { D.hush(); hide(200); } else chrome.classList.remove('away', 'idle'); D.dirty(3); };
// A touch at (x, y): true if it only woke the controls.
D.wake = (x, y) => {
  if (!D.full || !chrome.classList.contains('away')) return false;
  for (const p of chrome.querySelectorAll('.d-pill:not(.d-lasso), .d-lasso.up, .d-bar, .d-bar:not(.tucked) .d-drawer')) { const r = p.getBoundingClientRect(); if (r.width && x > r.left - 14 && x < r.right + 14 && y > r.top - 14 && y < r.bottom + 14) { chrome.classList.remove('away', 'idle'); return true; } }
  return false;
};

// ---------- Insert ----------
const reg = (n, r = 19, turn = -90, k = 1) => Array.from({ length: n * (k < 1 ? 2 : 1) }, (_, i) => { const a = (turn + i * 360 / n / (k < 1 ? 2 : 1)) * Math.PI / 180, q = i % 2 && k < 1 ? r * k : r; return [q * Math.cos(a), q * Math.sin(a)]; }).flat();
const SHAPES = { Square: [-17, -17, 17, -17, 17, 17, -17, 17], Rectangle: [-20, -13, 20, -13, 20, 13, -20, 13], Circle: 'o19,19', Oval: 'o21,14', Triangle: reg(3, 20), Pentagon: reg(5), Hexagon: reg(6, 19, 0), Octagon: reg(8, 19, 22.5), Star: reg(5, 20, -90, 0.42), Line: [-20, 10, 20, -10], Arrow: 'a', 'Curved Arrow': 'c' };
const shapeObj = (name, x, y, k, more) => {
  const s = SHAPES[name], o = { c: D.lastInk.k === 'highlighter' ? INK[0] : D.lastInk.c, w: 0.7, a: 1, ...more }, put = p => p.map((v, i) => v * k + (i % 2 ? y : x));
  if (s[0] === 'o') { const [a, b] = s.slice(1).split(',').map(Number); return [{ t: 'oval', p: put([0, 0, a, 0, 0, b]), ...o }]; }
  if (s === 'a') return [{ t: 'poly', open: 1, head: 1, p: put([-20, 10, 20, -10]), ...o }];
  if (s === 'c') { const p = []; for (let i = 0; i <= 14; i++) { const a = (200 + i * 10) * Math.PI / 180; p.push(20 * Math.cos(a), 8 + 20 * Math.sin(a)); } return [{ t: 'poly', open: 1, head: 1, p: put(p), ...o }]; }
  return [{ t: 'poly', open: name === 'Line' ? 1 : 0, p: put(s), ...o }];
};
const mini = (draw, w = 56, h = 44, S = 2) => { const c = el('', null, 'canvas'); c.width = w * S; c.height = h * S; c.style.width = w + 'px'; c.style.height = h + 'px'; const g = c.getContext('2d'); g.scale(S, S); draw(g); return c; };
// The starter stickers, as the app draws them, on a 100 grid.
const STICKERS = {
  Verity: g => { disc(g, 50, 50, 42, '#FFC93C', '#141414', 4); g.fillStyle = '#141414'; for (const x of [37, 63]) { g.beginPath(); g.ellipse(x, 37, 4.500, 9, 0, 0, 7); g.fill(); } line(g, 'M24 56.500Q50 93 76 56.500M21.100 58.600Q24.500 56 26.900 54.400M73.100 54.400Q75.500 56 78.900 58.600', '#141414', 4); },
  Star: g => shape(g, 'M50 6L62.400 36 95 38.500 70 59.500 78 92 50 74.500 22 92 30 59.500 5 38.500 37.600 36Z', '#FFD23F', '#E0A400'),
  Heart: g => shape(g, 'M50 88C21 67 6 51 6 32 6 18 17 8 30 8 39 8 46 13 50 21 54 13 61 8 70 8 83 8 94 18 94 32 94 51 79 67 50 88Z', '#FF4D6D', '#D81E46'),
  Check: g => { disc(g, 50, 50, 44, '#34C759'); line(g, 'M29 52L43 66 72 35', '#fff', 10); }, Cross: g => { disc(g, 50, 50, 44, '#FF3B30'); line(g, 'M33 33L67 67M67 33L33 67', '#fff', 10); },
  Warning: g => { shape(g, 'M50 8C53 8 55 9.600 56.500 12.200L92.500 76.200C94 80 92 86 86 86L14 86C8 86 6 80 7.500 76.200L43.500 12.200C45 9.600 47 8 50 8Z', '#FF9F0A'); line(g, 'M50 32V58', '#fff', 10); disc(g, 50, 72, 6, '#fff'); },
  Question: g => { disc(g, 50, 50, 44, '#0A7CFF'); line(g, 'M37 38C37 30 43 25 50 25 57 25 63 30 63 37 63 47 50 48 50 58', '#fff', 9); disc(g, 50, 73, 5.500, '#fff'); },
  Arrow: g => shape(g, 'M8 38L56 38 56 18 92 50 56 82 56 62 8 62Z', '#5E5CE6', '#4644C2'),
};
function disc(g, x, y, r, f, s, w) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); if (s) { g.strokeStyle = s; g.lineWidth = w; g.stroke(); } }
function line(g, d, c, w) { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); }
function shape(g, d, f, s) { const p = new Path2D(d); g.fillStyle = f; g.fill(p); if (s) { g.lineJoin = 'round'; g.strokeStyle = s; g.lineWidth = 4; g.stroke(p); } }
D.CARDS = { Yellow: '#FFEC99', Peach: '#FFD5B0', Pink: '#FFCCDB', Lavender: '#DFD1FF', Sky: '#C7E3FF', Mint: '#CCF0D1' };
let face = 'Insert', tab = 'Stickers';
function insertPopup(b) {
  const body = el('d-insert'), inner = el('');
  const show = () => {
    inner.innerHTML = '';
    if (face === 'Toolbar') {
      const l = el('d-list');
      for (const k of ['pen', 'pencil', 'calligraphy', 'highlighter', 'laser', 'eraser', 'lasso', 'ruler']) { const t = make(k); if (k === 'laser') { l.append(button('d-trow row', `<b class="d-laser"></b><span>${t.name}</span><i>${icon('plusCircle', 24, 1.900)}</i>`, 'Add ' + t.name, () => inApp('pencil', 'The laser pointer is in the app'))); continue; } const r = button('d-trow row', `${artOf(t, 34)}<span>${t.name}</span><i>${icon('plusCircle', 24, 1.900)}</i>`, 'Add ' + t.name, () => { const i = D.tools.findIndex(x => x.act); D.tools.splice(i < 0 ? D.tools.length : i, 0, t); D.closePopups(); D.refill(); if (k !== 'ruler') D.pick(t); D.pop(t.b, 0.6, 0.34, 0.76); }); r.disabled = crowded(k); l.append(r); }
      const two = el('d-list-more'); for (const [i, n, w] of [['wheel', 'Add from Tool Wheel', 'Tools made on the wheel can be added, in the app'], ['plusCircle', 'Add Action', 'Actions for the toolbar are in the app']]) two.append(button('d-trow row', `<b class="d-tic">${icon(i, 24)}</b><span>${n}</span>`, n, () => inApp(i, w))); l.append(two);
      inner.append(l); return;
    }
    const tabs = el('d-itabs'); for (const [n, i] of [['Media', 'photo'], ['Shapes', 'shapes'], ['Sticky Notes', 'sticky'], ['Stickers', 'smile']]) { const t = button('d-itab' + (n === tab ? ' on' : ''), `${icon(i, 23)}<span>${n}</span>`, n, () => { tab = n; show(); }); t.setAttribute('aria-pressed', n === tab); D.clip(t, 12); tabs.append(t); } inner.append(tabs);
    const g = el('d-igrid ' + tab.toLowerCase().replace(' ', '')), put = (name, pic, f) => { const c = button('d-item', '', name, () => { D.closePopups(); f(); }); c.append(pic, el('', name, 'span')); g.append(c); };
    if (tab === 'Media') { const ic = i => el('d-pic', icon(i, 30, 1.700), 'i'); put('Add Photo', ic('photo'), () => D.pickPicture()); put('Take Picture', ic('camera'), () => inApp('camera', 'Take Picture opens the iPad’s camera')); put('Add File', ic('clip'), () => D.pickPicture()); put('Text', ic('text'), () => D.addText()); put('Link', ic('link'), () => inApp('link', 'Links become cards, in the app')); }
    if (tab === 'Shapes') for (const n in SHAPES) put(n, mini(q => { q.translate(28, 22); const ink = getComputedStyle(D.root).getPropertyValue('--d-ink').trim(); for (const o of shapeObj(n, 0, 0, 1)) D.draw(q, { ...o, c: ink, w: 1.900 }); }), () => { const [x, y] = D.middle(); D.add(shapeObj(n, x, y, 1)); });
    if (tab === 'Sticky Notes') for (const n in D.CARDS) put(n, mini(q => { D.draw(q, { t: 'text', card: D.CARDS[n], str: '', size: 4, c: '#1F1F21', p: [8, 2, 48, 2, 8, 42] }); }), () => { const [x, y] = D.middle(), s = 35; D.add([{ t: 'text', card: D.CARDS[n], str: '', size: 4.940, c: '#1F1F21', p: [x - s, y - s, x + s, y - s, x - s, y + s] }]); });
    if (tab === 'Stickers') for (const n in STICKERS) put(n, mini(q => { q.scale(0.44, 0.44); STICKERS[n](q); }, 44, 44), () => { const [x, y] = D.middle(), img = mini(q => { q.scale(5, 5); STICKERS[n](q); }, 500, 500, 1), s = 16; D.add([{ t: 'img', img, sticker: 1, p: [x - s, y - s, x + s, y - s, x - s, y + s] }]); });
    inner.append(g);
  };
  body.append(chips([['Insert'], ['Toolbar']], face, v => { face = v; show(); inner.animate([{ opacity: 0 }, { opacity: 1 }], 200); }, 'seg'), inner); show();
  D.popup(rectOf(b), body, { key: 'insert', w: 336, h: 424, label: 'Insert' });
}

// ---------- The pages: every page in a grid, the one you were on flying to its place ----------
let menuUp = null, cols = 0;
D.pagesMenu = on => {
  D.closePopups(); D.hush(); D.unselect();
  if (!on) return menuUp && menuUp.close();
  const m = el('d-pages'), top = el('d-ptop'), g = el('d-pgrid'), foot = el('d-pfoot'), W = D.root.clientWidth; let now = D.page(), picked = null, same = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Pages'); if (!cols) cols = W < 600 ? 2 : 3;
  const pill = (cls, ...n) => { const p = el('d-pill ' + cls); p.append(...n); D.surface(p, D.pillShape); return p; }, cell = (ic, label, f, off, cls = '') => { const b = button('d-cell ' + cls, icon(ic, 23), label, f); b.disabled = !!off; return b; }, word = (t, f) => button('d-word', t, t, f);
  const cells = () => [...g.children], thumbs = (hi = now) => { for (const c of g.querySelectorAll('canvas')) { const w = c.clientWidth, k = Math.min(2, devicePixelRatio || 1) * (+c.dataset.n === hi && cols > 1 ? 2.5 : 1); if (!w) continue; c.width = w * k; c.height = w * D.PH / D.PW * k; const s = w / D.PW; D.paint(c.getContext('2d'), { s, x: 0, y: -c.dataset.n * D.PH * s }, w, w * D.PH / D.PW, k); } };
  // The cells' boxes before and after a change: each goes from its old place and size to its new one.
  const reflow = (change, was = new Map(cells().map(c => [c.dataset.p || (c.dataset.p = Math.random()), c.getBoundingClientRect()]))) => { change(); thumbs(); if (!D.calm()) for (const c of cells()) { const a = was.get(c.dataset.p), b = c.getBoundingClientRect(); if (a && b.width) c.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], D.spring(0.34, 0.9)); else if (!a) c.animate([{ opacity: 0 }, { opacity: 1 }], 250); } };
  const columns = () => { reflow(() => { cols = cols >= 5 ? 1 : cols + 1; g.style.setProperty('--n', cols); n.querySelector('b').textContent = cols; }); };
  let n;
  const controls = () => {
    top.innerHTML = foot.innerHTML = ''; const k = picked && picked.size;
    n = button('d-wide', `${icon('grid', 21)}<b>${cols}</b>`, 'Columns', columns);
    top.append(pill('d-round', cell('back', 'Back to the page', () => menuUp.close())), el('sp'), picked ? pill('', word(k === D.pages ? 'Deselect All' : 'Select All', () => { picked = new Set(k === D.pages ? [] : cells().map((_, i) => i)); controls(); marks(); }), el('d-rule'), cell('check', 'Done selecting', () => { picked = null; controls(); marks(); }, false, 'go')) : pill('', word('Select', () => { picked = new Set(); controls(); marks(); })), pill('', n));
    if (picked) top.append(el('d-picked', k + ' Selected'));
    const f = [cell('undo', 'Undo', () => step(-1), !D.canPageUndo()), cell('redo', 'Redo', () => step(1), !D.canPageRedo())]; if (picked) f.push(el('d-rule'), cell('duplicate', 'Duplicate', () => copy([...picked]), !k), cell('trash', 'Delete', (e, b) => ask(b, [...picked]), !k || k === D.pages));
    foot.append(pill('', ...f)); const add = button('d-add', icon('plus', 24, 2.400), 'Add a page', (e, b) => D.toggle('newpage', () => menu(b, 'newpage', [['pagePlus', 'New Page', () => { change(() => D.insertPage(1, D.pages - 1, { quiet: true })); m.scrollTo({ top: 1e6, behavior: D.calm() ? 'auto' : 'smooth' }); }], ['clip', 'Files', () => inApp('clip', 'Files become pages, in the app')], ['photo', 'Photos', () => inApp('photo', 'Photos become pages, in the app')], ['paste', 'Clipboard', () => inApp('paste', 'Copied pages are pasted, in the app')]], { side: 'above', w: 220 }))); foot.append(add);
  };
  const marks = () => cells().forEach((c, i) => { c.classList.toggle('picking', !!picked); c.classList.toggle('on', !!picked && picked.has(i)); if (picked) c.setAttribute('aria-pressed', picked.has(i)); else c.removeAttribute('aria-pressed'); });
  // Pages come or go: the cells of those that stay keep their names, so they slide.
  const change = f => { const order = cells().map(c => c.dataset.p), was = new Map(cells().map(c => [c.dataset.p, c.getBoundingClientRect()])), before = D.pages; D.onturn = op => { if (op.into) { order.splice(op.k, 0, String(Math.random())); if (op.k <= now) now++; } else { order.splice(op.k, 1); if (op.k < now || now >= D.pages) now = Math.max(0, now - 1); } same = false; }; f(); D.onturn = null; reflow(() => fill(order), was); if (picked) picked = new Set(); controls(); marks(); };
  const step = d => change(() => d < 0 ? D.pageUndo() : D.pageRedo()), copy = l => change(() => { for (const i of l.sort((a, b) => b - a)) D.insertPage(1, i, { copy: true, quiet: true }); });
  const ask = (b, l) => { const w = el('d-ask', `<p>${l.length > 1 ? `Delete ${l.length} pages?` : `Delete page ${l[0] + 1}?`}</p>`), y = button('d-wide row', 'Delete', 'Delete', () => { D.closePopups(); change(() => { for (const i of l.sort((a, b) => b - a)) D.turnPage(false, i); }); }); D.clip(y, 20); w.append(y); D.popup(rectOf(b), w, { key: 'ask', w: 200, label: 'Delete' }); };
  const fill = order => {
    g.innerHTML = ''; for (let i = 0; i < D.pages; i++) {
      const b = button('d-pcell row', `<canvas></canvas><i class="tick">${icon('check', 13, 3.400)}</i><span>${i + 1}${i === now ? ' – current page' : ''}</span>`, 'Page ' + (i + 1), () => { if (b.held) { b.held = 0; return; } if (picked) { picked.has(i) ? picked.delete(i) : picked.add(i); controls(); marks(); } else menuUp.close(i); }); b.firstChild.dataset.n = i; b.dataset.p = order ? order[i] : Math.random(); g.append(b);
      const hold = () => { if (!picked) D.toggle('pagehold', () => menu(b, 'pagehold', [['sliders', 'Edit', () => inApp('sliders', 'A page’s paper is changed in the app')], ['share', 'Export', () => inApp('share', 'Export makes a PDF, in the app')], ['duplicate', 'Duplicate', () => copy([i])], ['pagesAfter', 'Add Page After', () => change(() => D.insertPage(1, i, { quiet: true }))], ['page', 'Bookmark', () => inApp('page', 'Bookmarks are in the app')], ['close', 'Hide', () => inApp('close', 'Pages can be hidden, in the app')], ['trash', 'Delete', () => ask(b, [i]), D.pages < 2]], { w: 230, red: true })); }; let w8 = 0;
      b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); if (!b.held && !D.openKey('pagehold')) hold(); }); b.addEventListener('pointerdown', e => { b.held = 0; clearTimeout(w8); if (e.pointerType !== 'mouse') w8 = setTimeout(() => { b.held = 1; hold(); }, 450); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => clearTimeout(w8));
    }
  };
  m.append(top, g, foot); g.style.setProperty('--n', cols); D.root.querySelector('.d-pops').before(m); fill(); controls(); thumbs();
  const fly = (i, away) => {        // every page between its place on the canvas and its cell
    for (const x of [top, foot]) x.animate([{ opacity: away ? 1 : 0 }, { opacity: away ? 0 : 1 }], { duration: away ? 200 : 250, fill: 'both' });
    const all = [...g.querySelectorAll('canvas')], c = all[i]; if (!c || D.calm()) return m.animate([{ opacity: away ? 1 : 0 }, { opacity: away ? 0 : 1 }], { duration: 200, fill: away ? 'forwards' : 'none' });
    const v = D.view, far = all.map((q, j) => { const r = q.getBoundingClientRect(); return [q, `translate(${v.x - r.left}px,${v.y + j * D.PH * v.s - r.top}px) scale(${D.PW * v.s / r.width})`]; }); let a;
    c.parentNode.style.zIndex = 3; for (const [q, t] of far) { const x = q.animate(away ? [{ transform: 'none' }, { transform: t }] : [{ transform: t }, { transform: 'none' }], { ...D.spring(0.26, 1), fill: away ? 'forwards' : 'none' }); if (q === c) a = x; for (const k of q.parentNode.querySelectorAll('span, .tick')) k.animate([{ opacity: away ? 1 : 0 }, { opacity: away ? 0 : 1 }], { duration: 200, fill: 'both' }).finished.then(y => { if (!away) y.cancel(); }); }
    a.finished.then(() => { if (!away) c.parentNode.style.zIndex = ''; }); return a;
  };
  chrome.classList.remove('idle'); chrome.classList.add('away'); D.canvasOff(true); g.querySelectorAll('canvas')[now].scrollIntoView({ block: 'nearest' }); fly(now, false); top.querySelector('button').focus({ preventScroll: true });
  menuUp = { step, close(i) { if (!menuUp) return; menuUp = null; D.hush(); m.inert = true; if (i == null) i = now; else same = false; if (!same || i !== D.page()) D.goPage(i); thumbs(i); const a = fly(i, true); a.finished.then(() => { D.canvasOff(false); m.remove(); }); if (!D.full) chrome.classList.remove('away'); pageNo.parentNode.focus({ preventScroll: true }); } };
};
D.pagesStep = d => menuUp && menuUp.step(d);
D.pagesOpen = () => !!menuUp;
D.pagesGone = () => { if (menuUp) { menuUp = null; D.canvasOff(false); chrome.classList.remove('away'); } const m = D.root.querySelector('.d-pages'); m && m.remove(); };
D.buildUI = build;
})();
