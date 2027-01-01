// Notewheel site: the home page's scroll, and the full-screen playground (the app's note editor,
// recreated): drawing, selecting, the lasso, the tool wheel, and the app's chrome in glass, all working.
// Leaving it (Esc, the exit button, the Home tab) or reloading puts the home composition back.
(() => {
'use strict';
const P = window.NotewheelPaper;
if (!P) return;
const GL = window.NotewheelGlyphs;
const ART = window.NotewheelToolArt || {};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const $ = s => document.querySelector(s);
const body = document.body, root = document.documentElement;
const chrome = $('#chrome'), sheet = $('#sheet'), hero = $('#hero'), fsBtn = $('#fs-btn'), live = $('#live');
const NAV_BOTTOM = 56;

// ---------- Springs (the app's response and damping) as CSS easing ----------
const LINEAR_OK = window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0, 1)');
const springCache = new Map();
function spring(response, damping) {
  const key = response + '/' + damping;
  if (springCache.has(key)) return springCache.get(key);
  const w0 = 2 * Math.PI / response, z = Math.min(damping, 0.999), wd = w0 * Math.sqrt(1 - z * z);
  const dur = Math.min(1.4, Math.log(800) / (z * w0));
  const n = 50, vals = [];
  for (let i = 0; i <= n; i++) {
    const t = dur * i / n;
    const x = 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
    vals.push(i === n ? 1 : Math.round(x * 10000) / 10000);
  }
  const s = { duration: Math.round(dur * 1000), easing: LINEAR_OK ? `linear(${vals.join(', ')})` : 'cubic-bezier(0.2, 0.9, 0.3, 1.08)' };
  springCache.set(key, s);
  return s;
}
const SELECT = () => spring(0.28, 0.75);
const DROP = () => spring(0.34, 0.76);
const GROW = () => spring(0.238, 0.82);
const SHEET = () => spring(0.45, 0.9);

// Continuous corners (Website/README.md): mark the element and let corners.js clip it.
function corner(node) {
  node.setAttribute('data-corner', '');   // site.js clips it as it joins the page
  return node;
}
function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}
function glyph(name) { return GL ? GL.svg(name) : ''; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// A glass leaves: glass.js fades it (class glass-hidden), then it goes.
function dismiss(node, after) {
  if (!node || node._leaving) return;
  node._leaving = true;
  node.classList.add('glass-hidden');
  node.style.pointerEvents = 'none';
  for (const k of node.children) if (!k.classList.contains('glass-fx')) k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  setTimeout(() => { node.remove(); if (after) after(); }, 280);
}
// Presses: the swell on the glass (class pressed), and the control itself grows.
function pressable(btn, glassOf) {
  const g = glassOf || btn.closest('.glass');
  const down = e => {
    if (e.button > 0) return;
    btn.classList.add('down');
    if (g) g.classList.add('pressed');
    const up = () => {
      btn.classList.remove('down');
      if (g) g.classList.remove('pressed');
      removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
    };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  };
  btn.addEventListener('pointerdown', down);
}

// ---------- Home: the paper under the page ----------
P.setSheet(sheet);
P.start();

let playing = false, entering = false;
function placeFsButton() {
  if (!fsBtn) return;
  const top = sheet.getBoundingClientRect().top;
  const y = P.TRY_TOP - Math.max(0, window.scrollY) * 0.4;   // it lies on the paper, and moves with it
  fsBtn.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  // It fades before it reaches the tabs, or the sheet reaches it.
  const open = y > P.TRY_TOP - 14 && top > y + 44 + 16 && !playing && !entering;
  if (open === fsBtn._open) return;
  fsBtn._open = open;
  fsBtn.classList.toggle('glass-hidden', !open);
  fsBtn.tabIndex = open ? 0 : -1;
  fsBtn.style.pointerEvents = open ? '' : 'none';
  const svg = fsBtn.querySelector('svg');
  if (svg) svg.animate([{ opacity: open ? 0 : 1 }, { opacity: open ? 1 : 0 }], { duration: 220, fill: 'forwards' });
}
// The iPad and the Join button ride the paper, drawn in the same frame as it.
const heroLayer = $('#hero-layer');
function moveHeroLayer() {
  if (heroLayer) heroLayer.style.transform = `translate3d(0, ${(-Math.max(0, window.scrollY) * 0.4).toFixed(1)}px, 0)`;
}
let scrollFrame = 0;
addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    P.setScroll(window.scrollY);
    moveHeroLayer();
    placeFsButton();
  });
}, { passive: true });
addEventListener('resize', () => requestAnimationFrame(() => {
  placeFsButton();
  if (!playing) return;
  sizeLive(); sizeInkLive();
  // An unedited hero was just laid out afresh (new objects): let go of the old selection.
  if (S.selection.length && S.selection.some(o => !P.objects.includes(o))) select([]);
  else placeSelectionUI();
  runLive();
}));
P.setScroll(window.scrollY);
moveHeroLayer();
placeFsButton();
// The hero's height follows the window late (svh units): follow it, not the resize event.
if (window.ResizeObserver && document.getElementById('hero')) new ResizeObserver(() => placeFsButton()).observe(document.getElementById('hero'));
fsBtn && fsBtn.addEventListener('click', enter);
fsBtn && pressable(fsBtn, fsBtn);

// ---------- The playground's state ----------
const PALETTE = ['#1F1F21', '#F54236', '#FF9400', '#FFCC00', '#4DB04F', '#00A89E', '#59C7FA', '#337AFF', '#9457D1', '#F56699'];
const NAMES = { '#1F1F21': 'Black', '#F54236': 'Red', '#FF9400': 'Orange', '#FFCC00': 'Yellow', '#4DB04F': 'Green', '#00A89E': 'Teal', '#59C7FA': 'Light blue', '#337AFF': 'Blue', '#9457D1': 'Purple', '#F56699': 'Pink', '#55555A': 'Graphite' };
const TOOLS = {
  pen: { colors: ['#1F1F21', '#337AFF', '#F54236', '#FF9400', '#4DB04F', '#9457D1'], widths: [2, 3.2, 5], color: '#1F1F21', width: 3.2 },
  pencil: { colors: ['#55555A', '#1F1F21', '#337AFF', '#F54236', '#4DB04F', '#9457D1'], widths: [1.6, 2.6, 4], color: '#55555A', width: 2.6 },
  highlighter: { colors: ['#FFCC00', '#4DB04F', '#59C7FA', '#F56699', '#FF9400'], widths: [12, 18, 26], color: '#FFCC00', width: 18 },
  eraser: { modes: ['eraser', 'eraserPartial'], sizes: [10, 20, 34], mode: 'eraser', size: 20 },
  lasso: { modes: ['free', 'rect'], mode: 'free' },
};
const S = {
  tool: 'pen',
  ruler: null,            // { x, y, a } in the window, or null
  drawerOpen: true,
  selection: [],          // objects
  clipboard: null,        // JSON of objects
  undo: [], redo: [],
  zoomLocked: false,
  textPlacing: false,
};
let ui = {};              // the chrome's elements while playing

// ---------- Undo ----------
function beginEdit() { return P.snapshot(); }
function commit(before) {
  if (before === P.snapshot()) return;
  S.undo.push(before); if (S.undo.length > 100) S.undo.shift();
  S.redo = [];
  P.edited = true;
  syncUndo();
}
function undo() {
  if (!S.undo.length) return;
  closeEditor(true);
  S.redo.push(P.snapshot());
  P.restore(S.undo.pop());
  select([]);
  syncUndo();
}
function redo() {
  if (!S.redo.length) return;
  closeEditor(true);
  S.undo.push(P.snapshot());
  P.restore(S.redo.pop());
  select([]);
  syncUndo();
}
function syncUndo() {
  if (!ui.undo) return;
  ui.undo.disabled = !S.undo.length;
  ui.redo.disabled = !S.redo.length;
}

// ---------- Tool artwork (the app's own layers) ----------
function artSVG(key, long, ink, heightPx) {
  const a = ART[key + (long ? 'Long' : '')] || ART[key];
  if (!a) return '';
  const h = heightPx * a.rows / 100, w = heightPx * 0.6;
  const p = (d, fill) => d ? `<path d="${d}" fill-rule="evenodd" style="fill:${fill}"/>` : '';
  const line = key === 'lasso' ? '#C49A6C' : 'var(--line)';
  return `<svg class="art" viewBox="0 0 60 ${a.rows}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" aria-hidden="true">` +
    p(a.body, 'var(--tool-body)') + p(a.edge, 'var(--line)') + p(a.color, ink || '#000') +
    p(a.rubber, a.rubberFill) + p(a.wood, a.woodFill) + p(a.outline, line) + '</svg>';
}
function artKey(tool) {
  if (tool === 'eraser') return TOOLS.eraser.mode;
  return tool;
}
function inkOf(tool) { return TOOLS[tool] && TOOLS[tool].color ? P.color(TOOLS[tool].color) : '#000'; }

// ---------- Building the chrome ----------
const FOOT = 37.4;
function toolCell(tool) {
  const b = el('button', 'cell');
  b.type = 'button';
  b.dataset.tool = tool;
  b.setAttribute('aria-label', { pen: 'Pen', pencil: 'Pencil', highlighter: 'Highlighter', eraser: 'Eraser', lasso: 'Lasso', ruler: 'Ruler' }[tool]);
  b.setAttribute('aria-pressed', 'false');
  b.innerHTML = '<span class="grow"><span class="disc"></span><span class="foot"></span></span>';
  paintCell(b);
  pressable(b);
  b.addEventListener('click', () => tapTool(tool));
  return b;
}
function paintCell(b) {
  const tool = b.dataset.tool;
  const key = artKey(tool);
  const lasso = key === 'lasso';
  const scaleArt = lasso ? 1 : 0.875;
  const hh = FOOT * 1.23 * scaleArt;
  const foot = b.querySelector('.foot');
  foot.innerHTML = artSVG(key, !lasso, inkOf(tool), hh);
  const svg = foot.querySelector('svg');
  if (!svg) return;
  const top = FOOT * (0.198 + (lasso ? 0.04 : 0)) - hh * 0.115;
  svg.style.top = top.toFixed(2) + 'px';
  svg.style.marginLeft = (-hh * 0.3).toFixed(2) + 'px';
  const on = isOn(tool);
  svg.style.transform = on ? `translateY(${(-FOOT * 0.147).toFixed(2)}px)` : '';
}
function isOn(tool) { return tool === 'ruler' ? !!S.ruler : S.tool === tool; }
function actionCell(name, label, onTap) {
  const b = el('button', 'cell');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = `<span class="grow"><span class="glyph">${glyph(name)}</span></span>`;
  pressable(b);
  b.addEventListener('click', () => onTap(b));
  return b;
}
function iconBtn(name, label, onTap) {
  const b = el('button', 'icon-btn');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = glyph(name);
  pressable(b);
  b.addEventListener('click', () => onTap(b));
  return b;
}

function buildChrome() {
  const narrow = innerWidth < 480;
  ui = {};
  // The toolbar.
  const bar = el('div', 'pill toolbar glass chrome-in');
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Tools');
  ui.cells = {};
  for (const t of ['pen', 'pencil', 'highlighter', 'eraser', 'lasso', 'ruler']) { const c = toolCell(t); ui.cells[t] = c; bar.appendChild(c); }
  if (!narrow) {
    bar.appendChild(actionCell('photo', 'Add Photo', b => soon(b)));
    bar.appendChild(actionCell('page', 'Add Page', b => soon(b)));
  }
  bar.appendChild(el('span', 'divider'));
  bar.appendChild(actionCell('plus', 'Add Tool', b => soon(b)));
  ui.bar = bar;

  // Undo and redo.
  const undoPill = el('div', 'pill undo-pill glass chrome-in');
  ui.undo = iconBtn('undo', 'Undo', undo);
  ui.redo = iconBtn('redo', 'Redo', redo);
  undoPill.append(ui.undo, ui.redo);

  // Zoom.
  const zoom = el('div', 'pill zoom-pill glass chrome-in');
  const out = iconBtn('minus', 'Zoom out', () => stepZoom(-1));
  const inn = iconBtn('plus', 'Zoom in', () => stepZoom(1));
  const read = el('button', 'readout');
  read.type = 'button';
  read.setAttribute('aria-label', 'Zoom to 100%');
  read.addEventListener('click', () => { if (!S.zoomLocked) animateZoom(1); });
  pressable(read);
  const lock = iconBtn('lock', 'Lock zoom', () => {
    S.zoomLocked = !S.zoomLocked;
    lock.setAttribute('aria-pressed', String(S.zoomLocked));
    lock.setAttribute('aria-label', S.zoomLocked ? 'Unlock zoom' : 'Lock zoom');
    out.disabled = inn.disabled = S.zoomLocked;
  });
  lock.classList.add('lock');
  lock.setAttribute('aria-pressed', 'false');
  zoom.append(out, inn, read, lock);
  ui.readout = read;

  // Utilities.
  const util = el('div', 'pill util-pill glass chrome-in');
  util.setAttribute('role', 'toolbar');
  util.setAttribute('aria-label', 'Utilities');
  util.setAttribute('aria-orientation', 'vertical');
  util.append(
    iconBtn('scan', 'Scan', b => soon(b, 'left')),
    iconBtn('addFile', 'Add File', () => pickFile()),
    iconBtn('text', 'Text', b => startTextPlacing(b)),
    iconBtn('export', 'Export', b => soon(b, 'left')),
    iconBtn('calculator', 'Calculator', b => soon(b, 'left')),
    iconBtn('settings', 'Settings', b => openSettings(b)));
  ui.util = util;

  // Leaving full screen: where the app keeps its ⋯.
  const exit = el('button', 'round-btn exit-btn glass chrome-in', glyph('contract'));
  exit.type = 'button';
  exit.setAttribute('aria-label', 'Leave full screen');
  exit.addEventListener('click', leave);
  pressable(exit, exit);

  // The drawer goes in before the toolbar, so the toolbar draws over it as it drops.
  ui.layer = el('div', 'passive');           // the ruler and the text being typed, under the pills
  ui.layer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  chrome.append(ui.layer, undoPill, zoom, util, bar, exit);
  ui.all = [undoPill, zoom, util, bar, exit];
  syncUndo();
  syncZoom();
  syncTools(false);
  if (S.drawerOpen) openDrawer(true);
  showWheelTip();
}

// ---------- The toolbar ----------
function tapTool(tool) {
  if (tool === 'ruler') { toggleRuler(); return; }
  if (S.tool === tool) {   // the chosen tool again: its drawer opens or closes
    if (S.drawerOpen) closeDrawer(); else openDrawer();
    return;
  }
  setTool(tool);
}
function setTool(tool) {
  if (S.textPlacing) stopTextPlacing();
  const was = S.tool;
  S.tool = tool;
  body.classList.toggle('tool-lasso', tool === 'lasso');
  body.classList.toggle('tool-eraser', tool === 'eraser');
  if (tool !== was) syncTools(true, was);
  if (tool !== 'lasso' && S.selection.length) select([]);
  if (ui.drawer) fillDrawer();
}
function syncTools(animate, was) {
  if (!ui.cells) return;
  for (const t in ui.cells) {
    const c = ui.cells[t];
    const on = isOn(t);
    c.setAttribute('aria-pressed', String(on));
    const disc = c.querySelector('.disc');
    const svg = c.querySelector('.art');
    if (svg) svg.style.transform = on ? `translateY(${(-FOOT * 0.147).toFixed(2)}px)` : '';
    const wasOn = disc._on;
    disc._on = on;
    if (on && !wasOn) {
      if (animate && !reduced.matches) {
        const s = SELECT();
        disc.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: s.duration, easing: s.easing, fill: 'forwards' });
        disc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'forwards' });
      } else {
        disc.animate([{ transform: 'scale(1)', opacity: animate ? 0 : 1 }, { transform: 'scale(1)', opacity: 1 }], { duration: animate ? 200 : 0, fill: 'forwards' });
      }
    } else if (!on && wasOn) {
      disc.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 160, fill: 'forwards' });
    } else if (!on && wasOn === undefined) {
      disc.style.opacity = '0';
    }
  }
}
function repaintCells() { if (ui.cells) for (const t in ui.cells) paintCell(ui.cells[t]); }

// ---------- The drawer ----------
// The app hangs its drawer from the toolbar as one plate (Menu/ToolPocket.swift). glass.js draws a
// rounded box (and a callout's notch), not a free path, so here it's a second, smaller plate right
// under the toolbar that drops out from behind it on the app's spring.
function openDrawer(first) {
  S.drawerOpen = true;
  if (ui.drawer) return;
  const d = el('div', 'pill drawer glass');
  d.setAttribute('role', 'group');
  d.setAttribute('aria-label', 'Tool settings');
  d.innerHTML = '<span class="tray"></span><div class="items"></div>';
  corner(d.querySelector('.tray'));
  ui.drawer = d;
  chrome.insertBefore(d, ui.bar);
  fillDrawer(true);
  const s = DROP();
  if (reduced.matches) d.animate([{ transform: 'translate(-50%, 0)' }, { transform: 'translate(-50%, 0)' }], { duration: 1 });
  else d.animate([{ transform: 'translate(-50%, -34px)' }, { transform: 'translate(-50%, 0)' }], { duration: s.duration, easing: s.easing, delay: first ? 60 : 0, fill: 'backwards' });
  d.querySelector('.items').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: first ? 120 : 60, fill: 'backwards' });
}
function closeDrawer() {
  S.drawerOpen = false;
  const d = ui.drawer;
  if (!d) return;
  ui.drawer = null;
  if (!reduced.matches) d.animate([{ transform: 'translate(-50%, 0)' }, { transform: 'translate(-50%, -30px)' }], { duration: 220, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
  dismiss(d);
}
function dcell(label, inner, pressed, onTap) {
  const b = el('button', 'dcell', inner + '<span class="ring"></span>');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.setAttribute('aria-pressed', String(!!pressed));
  pressable(b, ui.drawer);
  b.addEventListener('click', onTap);
  return b;
}
function fillDrawer(first) {
  const d = ui.drawer;
  if (!d) return;
  const items = d.querySelector('.items');
  const make = () => {
    items.innerHTML = '';
    const t = S.tool, cfg = TOOLS[t];
    if (cfg.colors) {
      for (const c of cfg.colors) {
        items.appendChild(dcell(NAMES[c] || c, `<span class="dot" style="width:21px;height:21px;background:${P.color(c)}"></span>`, cfg.color === c, () => { cfg.color = c; fillDrawer(); repaintCells(); }));
      }
      items.appendChild(el('span', 'hair'));
      const max = cfg.widths[cfg.widths.length - 1];
      cfg.widths.forEach((w, i) => {
        const px = [6, 10, 14][i];
        items.appendChild(dcell(['Thin', 'Medium', 'Thick'][i], `<span class="dot" style="width:${px}px;height:${px}px;background:${t === 'highlighter' ? P.color(cfg.color) : 'var(--text)'}"></span>`, cfg.width === w, () => { cfg.width = w; fillDrawer(); }));
        void max;
      });
    } else if (t === 'eraser') {
      for (const m of cfg.modes) {
        const art = artSVG(m, false, null, 30);
        items.appendChild(dcell(m === 'eraser' ? 'Object eraser' : 'Partial eraser', `<span style="display:block;width:18px;height:30px;position:relative;margin-top:6px">${art.replace('class="art"', 'style="position:absolute;left:0;top:0"')}</span>`, cfg.mode === m, () => { cfg.mode = m; fillDrawer(); repaintCells(); }));
      }
      items.appendChild(el('span', 'hair'));
      cfg.sizes.forEach((s, i) => {
        const px = [6, 10, 14][i];
        items.appendChild(dcell(['Small', 'Medium', 'Large'][i], `<span class="dot" style="width:${px}px;height:${px}px;background:transparent;box-shadow:inset 0 0 0 1.5px var(--text)"></span>`, cfg.size === s, () => { cfg.size = s; fillDrawer(); }));
      });
    } else if (t === 'lasso') {
      items.appendChild(dcell('Freeform lasso', glyph('lasso'), cfg.mode === 'free', () => { cfg.mode = 'free'; fillDrawer(); }));
      items.appendChild(dcell('Rectangle lasso', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.4" stroke-linecap="round"><rect x="4" y="5.5" width="16" height="13" rx="2"/></svg>', cfg.mode === 'rect', () => { cfg.mode = 'rect'; fillDrawer(); }));
    }
    // The ring pops in on the chosen item.
    for (const b of items.querySelectorAll('.dcell[aria-pressed="true"] .ring')) {
      if (first || reduced.matches) continue;
      const s = SELECT();
      b.animate([{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: s.duration, easing: s.easing });
    }
  };
  const key = S.tool;
  if (first || items._key === key) { items._key = key; make(); return; }
  // Another tool's drawer: its items change over (0.16 s), the plate's width eases to fit.
  items._key = key;
  const fade = items.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, fill: 'forwards' });
  fade.onfinish = () => { make(); items.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'forwards' }); };
}

// ---------- Pills: zoom ----------
const STEPS = [0.75, 1, 1.25, 1.5, 2, 2.5, 3];
function syncZoom() { if (ui.readout) ui.readout.textContent = Math.round(P.scale * 100) + '%'; }
P.listeners.add(() => { syncZoom(); if (playing) { placeSelectionUI(); placeEditor(); } });
function stepZoom(dir) {
  if (S.zoomLocked) return;
  const s = P.scale;
  let next = dir > 0 ? STEPS.find(v => v > s + 0.01) : [...STEPS].reverse().find(v => v < s - 0.01);
  if (next == null) next = dir > 0 ? P.MAX_ZOOM : P.MIN_ZOOM;
  animateZoom(next);
}
let zoomAnim = 0;
function animateZoom(to, cx, cy) {
  cancelAnimationFrame(zoomAnim);
  const from = P.scale, t0 = performance.now(), dur = reduced.matches ? 0 : 260;
  const stepF = now => {
    const t = dur ? Math.min(1, (now - t0) / dur) : 1;
    const e = 1 - Math.pow(1 - t, 3);
    P.zoomTo(from + (to - from) * e, cx, cy);
    if (t < 1) zoomAnim = requestAnimationFrame(stepF);
  };
  zoomAnim = requestAnimationFrame(stepF);
}

// ---------- Tips ----------
let soonTipEl = null;
function soon(anchor, side) { tip(anchor, 'Soon', side); }
function tip(anchor, words, side) {
  if (soonTipEl) { const old = soonTipEl; soonTipEl = null; dismiss(old); }
  const t = el('div', 'tip glass', `<span class="words">${words}</span>`);
  t.setAttribute('role', 'status');
  chrome.appendChild(t);
  const r = anchor.getBoundingClientRect();
  const w = t.offsetWidth, h = t.offsetHeight;
  let x, y;
  if (side === 'left') { x = r.left - 10 - w; y = r.top + r.height / 2 - h / 2; }
  else {
    // Under the toolbar and its drawer.
    const bottom = ui.drawer ? ui.drawer.getBoundingClientRect().bottom : r.bottom;
    x = r.left + r.width / 2 - w / 2; y = Math.max(r.bottom, bottom) + 10;
  }
  t.style.left = clamp(x, 8, innerWidth - w - 8) + 'px';
  t.style.top = y + 'px';
  t.querySelector('.words').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
  soonTipEl = t;
  setTimeout(() => { if (soonTipEl === t) { soonTipEl = null; dismiss(t); } }, 1500);
}
let wheelTipEl = null, wheelTipTimer = 0;
function showWheelTip() {
  const touch = !finePointer.matches;
  const t = el('div', 'tip wheel-tip glass', `<span class="words">${touch ? 'Hold for the tool wheel' : 'Right-click for the tool wheel'}</span>`);
  t.setAttribute('role', 'note');
  chrome.appendChild(t);
  t.querySelector('.words').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 250, fill: 'backwards' });
  wheelTipEl = t;
  clearTimeout(wheelTipTimer);
  wheelTipTimer = setTimeout(hideWheelTip, 6000);
}
function hideWheelTip() {
  clearTimeout(wheelTipTimer);
  if (wheelTipEl) { dismiss(wheelTipEl); wheelTipEl = null; }
}

// ---------- The tool wheel ----------
const DEG = Math.PI / 180;
const W_GAP = 2.8, W_CORNER = 5, HUB = 24;
const IN = [30, 83.7], OUT = [86.5, 126.6], DISC = 134;
const W_TOOLS = ['pen', 'pencil', 'highlighter', 'eraser', 'lasso', 'ruler'];
const T_SPAN = 45, T_FROM = -90 - T_SPAN * 3;
const C_SPAN = 30, C_FROM = -90 - C_SPAN * 5;
function sector(r0, r1, a0, a1) {
  const c = W_CORNER, ri = r0 + c, ro = r1 - c, h = W_GAP / 2 + c;
  const p = (r, a) => (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2);
  const A0 = a0 * DEG, A1 = a1 * DEG;
  const o0 = A0 + h / ro, o1 = A1 - h / ro, i0 = A0 + h / ri, i1 = A1 - h / ri;
  return `M${p(ro, o0)}A${ro} ${ro} 0 0 1 ${p(ro, o1)}L${p(ri, i1)}A${ri} ${ri} 0 0 0 ${p(ri, i0)}Z`;
}
let wheel = null;   // { el, x, y, cells, lit, mode }
function openWheel(x, y, mode) {
  closeWheel(true);
  hideWheelTip();
  closeCallouts();
  const R = DISC;
  const cx = clamp(x, R + 6, innerWidth - R - 6), cy = clamp(y, NAV_BOTTOM + R + 6, innerHeight - R - 6);
  const w = el('div', 'wheel');
  w.style.transform = `translate(${cx}px, ${cy}px)`;
  const scaler = el('div');
  scaler.style.cssText = `position:absolute;left:0;top:0;transform-origin:${x - cx}px ${y - cy}px`;
  const disc = el('div', 'disc-glass glass');
  disc.style.cssText = `left:${-R}px;top:${-R}px;width:${2 * R}px;height:${2 * R}px`;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `${-R} ${-R} ${2 * R} ${2 * R}`);
  svg.setAttribute('width', 2 * R); svg.setAttribute('height', 2 * R);
  svg.style.cssText = `left:${-R}px;top:${-R}px`;
  const cells = [];
  let html = '';
  const add = (ring, key, r0, r1, a0, a1) => {
    const d = sector(r0, r1, a0, a1);
    const mid = (a0 + a1) / 2 * DEG, rm = (r0 + r1) / 2;
    const c = { ring, key, a0, a1, x: rm * Math.cos(mid), y: rm * Math.sin(mid), mid };
    cells.push(c);
    let inner = '';
    if (ring === 0) {
      const k = artKey(key);
      const lasso = k === 'lasso';
      const hh = lasso ? 42 : 40;
      const a = ART[k];
      if (a) {
        const rot = (mid / DEG) + 90;
        const sc = hh / 100;
        const lp = (dd, fill) => dd ? `<path d="${dd}" fill-rule="evenodd" style="fill:${fill}"/>` : '';
        inner = `<g transform="translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) rotate(${rot.toFixed(1)}) scale(${sc}) translate(-30 -50)">` +
          lp(a.body, 'var(--tool-body)') + lp(a.edge, 'var(--line)') + lp(a.color, inkOf(key)) + lp(a.rubber, a.rubberFill) + lp(a.wood, a.woodFill) +
          lp(a.outline, lasso ? '#C49A6C' : 'var(--line)') + '</g>';
      }
    } else {
      inner = `<circle class="swatch" cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="11.5" fill="${P.color(key)}"/><circle class="pick" cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="8" ${key === '#FFCC00' || key === '#59C7FA' ? 'style="stroke:#1d1d1f"' : ''}/>`;
    }
    html += `<g class="cell-g" data-i="${cells.length - 1}"><path class="celledge" d="${d}" stroke-width="${W_CORNER * 2 + 1}" stroke-linejoin="round"/><path class="cellface" d="${d}" stroke-width="${W_CORNER * 2}" stroke-linejoin="round"/>${inner}</g>`;
  };
  W_TOOLS.forEach((t, i) => add(0, t, IN[0], IN[1], T_FROM + i * T_SPAN, T_FROM + (i + 1) * T_SPAN));
  PALETTE.forEach((c, i) => add(1, c, OUT[0], OUT[1], C_FROM + i * C_SPAN, C_FROM + (i + 1) * C_SPAN));
  html += `<circle cx="0" cy="0" r="${HUB}" class="cellface" stroke-width="1"/><circle cx="0" cy="0" r="2.6" fill="var(--text-2)"/>`;
  svg.innerHTML = html;
  scaler.append(disc, svg);
  w.appendChild(scaler);
  chrome.appendChild(w);
  wheel = { el: w, scaler, disc, svg, x: cx, y: cy, cells, lit: null, mode, groups: svg.querySelectorAll('.cell-g') };
  markUsed();
  if (reduced.matches) svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
  else {
    scaler.animate([{ transform: 'scale(0.42)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }
  hoverWheel(x, y);
}
function markUsed() {
  if (!wheel) return;
  wheel.cells.forEach((c, i) => {
    const used = c.ring === 0 ? isOn(c.key) : (TOOLS[S.tool].color === c.key);
    wheel.groups[i].classList.toggle('used', used);
  });
}
function wheelCellAt(x, y) {
  if (!wheel) return null;
  const dx = x - wheel.x, dy = y - wheel.y, r = Math.hypot(dx, dy);
  let ring;
  if (r >= IN[0] - 2 && r < (IN[1] + OUT[0]) / 2) ring = 0;
  else if (r >= (IN[1] + OUT[0]) / 2 && r <= OUT[1] + 34) ring = 1;
  else return null;
  const a = Math.atan2(dy, dx) / DEG;
  for (let i = 0; i < wheel.cells.length; i++) {
    const c = wheel.cells[i];
    if (c.ring !== ring) continue;
    const rel = ((a - c.a0) % 360 + 360) % 360;
    if (rel < c.a1 - c.a0) return i;
  }
  return null;
}
function hoverWheel(x, y) {
  if (!wheel) return;
  const i = wheelCellAt(x, y);
  if (i === wheel.lit) return;
  if (wheel.lit != null) wheel.groups[wheel.lit].classList.remove('lit');
  wheel.lit = i;
  if (i != null) wheel.groups[i].classList.add('lit');
}
function pickWheel(x, y) {
  const i = wheelCellAt(x, y);
  if (i == null) return false;
  const c = wheel.cells[i];
  if (c.ring === 0) {
    if (c.key === 'ruler') toggleRuler();
    else setTool(c.key);
  } else {
    if (!TOOLS[S.tool].colors) setTool('pen');
    const cfg = TOOLS[S.tool];
    cfg.color = c.key;
    if (ui.drawer) fillDrawer();
    repaintCells();
  }
  return true;
}
function closeWheel(now) {
  if (!wheel) return;
  const w = wheel;
  wheel = null;
  if (now) { w.el.remove(); return; }
  w.disc.classList.add('glass-hidden');
  if (!reduced.matches) w.scaler.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)' }], { duration: 200, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
  w.svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
  setTimeout(() => w.el.remove(), 280);
}

// ---------- The selection ----------
const HANDLE = 6;
function select(objs) {
  S.selection = objs.filter(Boolean);
  closeColorRow();
  hidePaste();
  if (S.selection.length) { showActions(); runLive(); }
  else { hideActions(); runLive(); }
}
function selBox() {
  // The selection's box in the window.
  let r = null;
  for (const o of S.selection) {
    const pad = o.type === 'ink' ? (o.width || 3) / 2 : 0;
    r = P.union(r, { x: o.x - pad, y: o.y - pad, w: o.w + 2 * pad, h: o.h + 2 * pad });
  }
  if (!r) return null;
  const a = P.toView(r.x, r.y), b = P.toView(r.x + r.w, r.y + r.h);
  const p = 6;
  return { x: a.x - p, y: a.y - p, w: b.x - a.x + 2 * p, h: b.y - a.y + 2 * p };
}
function handles(b) {
  const out = [{ kind: 'corner', x: b.x + b.w, y: b.y + b.h }];
  if (b.h >= 48) out.push({ kind: 'right', x: b.x + b.w, y: b.y + b.h / 2 });
  if (b.w >= 48) out.push({ kind: 'bottom', x: b.x + b.w / 2, y: b.y + b.h });
  return out;
}
// A finger needs more room than a cursor (Apple's 44 pt target: 22 each way); the nearest handle wins
// where a small box's handles overlap.
function handleAt(x, y, r = 14) {
  const b = selBox();
  if (!b) return null;
  let best = null, bd = r;
  for (const h of handles(b)) { const d = Math.hypot(x - h.x, y - h.y); if (d < bd) { bd = d; best = h.kind; } }
  return best;
}
function inSel(x, y) {
  const b = selBox();
  return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

// ---------- The live layer: ants, handles, the lasso's loop, the eraser ----------
const lctx = live.getContext('2d');
let liveFrame = 0, lassoPts = null, eraserAt = null;
function sizeLive() {
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (live.width !== w || live.height !== h) { live.width = w; live.height = h; live.style.width = innerWidth + 'px'; live.style.height = innerHeight + 'px'; }
  return d;
}
function runLive() { if (!liveFrame) liveFrame = requestAnimationFrame(drawLive); }
function ants(path, t) {
  lctx.lineWidth = 1;
  lctx.strokeStyle = '#fff';
  lctx.setLineDash([]);
  lctx.stroke(path);
  lctx.strokeStyle = '#000';
  lctx.setLineDash([4, 3]);
  lctx.lineDashOffset = -((t / 600) % 1) * 7;
  lctx.stroke(path);
  lctx.setLineDash([]);
}
function drawLive(now) {
  liveFrame = 0;
  const d = sizeLive();
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, live.width, live.height);
  lctx.setTransform(d, 0, 0, d, 0, 0);
  let again = false;
  const t = reduced.matches ? 0 : now;
  if (S.selection.length && playing) {
    const b = selBox();
    const x = Math.round(b.x) + 0.5, y = Math.round(b.y) + 0.5, w = Math.round(b.w), h = Math.round(b.h);
    const path = P.contPath(x, y, w, h, 2);
    ants(path, t);
    if (!gesture || gesture.kind !== 'move') {
      const accent = P.color('accent');
      for (const hd of handles(b)) {
        lctx.fillStyle = accent; lctx.strokeStyle = '#fff'; lctx.lineWidth = 1.5;
        let hp;
        if (hd.kind === 'corner') { hp = new Path2D(); hp.arc(hd.x, hd.y, HANDLE, 0, Math.PI * 2); }
        else {
          const L = HANDLE * 4, T = HANDLE * 2 * 0.93;
          const vw = hd.kind === 'right' ? T : L, vh = hd.kind === 'right' ? L : T;
          hp = P.contPath(hd.x - vw / 2, hd.y - vh / 2, vw, vh, T / 2);
        }
        lctx.fill(hp); lctx.stroke(hp);
      }
    }
    again = !reduced.matches;
  }
  if (lassoPts && lassoPts.length > 1) {
    const path = new Path2D();
    if (TOOLS.lasso.mode === 'rect') {
      const a = lassoPts[0], b = lassoPts[lassoPts.length - 1];
      path.rect(Math.min(a.x, b.x) + 0.5, Math.min(a.y, b.y) + 0.5, Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    } else {
      path.moveTo(lassoPts[0].x, lassoPts[0].y);
      for (const p of lassoPts) path.lineTo(p.x, p.y);
      path.closePath();
    }
    lctx.fillStyle = P.dark ? 'rgba(10,132,255,0.10)' : 'rgba(0,122,255,0.06)';
    lctx.fill(path);
    ants(path, t);
    again = true;
  }
  if (eraserAt) {
    lctx.beginPath();
    lctx.arc(eraserAt.x, eraserAt.y, eraserAt.r, 0, Math.PI * 2);
    lctx.lineWidth = 1; lctx.strokeStyle = P.dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.45)';
    lctx.stroke();
  }
  if (again) runLive();
}

// ---------- Hit tests ----------
function segDist(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  let t = l ? ((px - a[0]) * dx + (py - a[1]) * dy) / l : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function inkPoints(o) {
  const sx = o.w / (o.bw || 1), sy = o.h / (o.bh || 1);
  return o.lines.map(l => l.map(p => [o.x + p[0] * sx, o.y + p[1] * sy]));
}
function hitObject(o, x, y, slop) {
  const b = P.bounds(o);
  if (x < b.x - slop || y < b.y - slop || x > b.x + b.w + slop || y > b.y + b.h + slop) return false;
  if (o.type === 'ink') {
    const r = (o.width || 3) / 2 + slop;
    for (const l of inkPoints(o)) {
      if (l.length === 1 && Math.hypot(x - l[0][0], y - l[0][1]) < r) return true;
      for (let i = 1; i < l.length; i++) if (segDist(x, y, l[i - 1], l[i]) < r) return true;
    }
    return false;
  }
  return x >= o.x - 4 && x <= o.x + o.w + 4 && y >= o.y - 4 && y <= o.y + o.h + 4;
}
function hitTest(px, py) {
  const slop = 6 / P.scale;
  for (let i = P.objects.length - 1; i >= 0; i--) {
    const o = P.objects[i];
    if ((o._alpha === 0) || o._editing) continue;
    if (hitObject(o, px, py, slop)) return o;
  }
  return null;
}

// ---------- Drawing ----------
// The stroke goes into the paper's ink (inkCanvas) as it is drawn: each frame the paper redraws only
// the new stretch (a dirty rect), so the glass bends it too. A pen's newest segments and the predicted
// tail are drawn at once, at input time, on #ink-live (a desynchronized canvas where the browser has
// one): the tail is never committed, and the canvas holds only what the paper hasn't drawn yet.
const inkLive = document.getElementById('ink-live');
let ilctx = null;
if (inkLive) {
  try { ilctx = inkLive.getContext('2d', { desynchronized: true }); } catch (err) { ilctx = null; }
  if (!ilctx) ilctx = inkLive.getContext('2d');
}
let stroke = null;   // { o, line (absolute paper points [x, y, w]), shown, predicted, ruler, pen }
function sizeInkLive() {
  if (!inkLive) return 1;
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
  if (inkLive.width !== w || inkLive.height !== h) { inkLive.width = w; inkLive.height = h; }
  return d;
}
function clearInkLive() {
  if (!ilctx) return;
  ilctx.setTransform(1, 0, 0, 1, 0, 0);
  ilctx.clearRect(0, 0, inkLive.width, inkLive.height);
}
function drawInkLive() {
  if (!ilctx) return;
  const d = sizeInkLive();
  clearInkLive();
  if (!stroke) return;
  const o = stroke.o, line = stroke.line, n = line.length;
  if (o.tool === 'highlighter') return;   // flat and translucent: only the paper draws it, as one shape
  ilctx.setTransform(d * P.scale, 0, 0, d * P.scale, d * P.offsetX, d * P.offsetY);
  ilctx.lineCap = 'round'; ilctx.lineJoin = 'round';
  const c = P.color(o.color);
  ilctx.strokeStyle = c; ilctx.fillStyle = c;
  if (o.tool === 'pen') {
    // What the paper hasn't shown yet (a frame's worth, and the one before, so nothing blinks).
    if (n > 1) P.penSegments(ilctx, line, Math.max(1, stroke.shown - 1), null);
    else { ilctx.beginPath(); ilctx.arc(line[0][0], line[0][1], line[0][2] / 2, 0, Math.PI * 2); ilctx.fill(); }
  } else ilctx.globalAlpha = 0.82;
  // The predicted tail: from the last real point through the browser's guesses.
  const pr = stroke.predicted;
  if (pr && pr.length && n) {
    const last = line[n - 1];
    ilctx.lineWidth = last[2];
    if (o.tool !== 'pen') ilctx.lineCap = 'butt';
    ilctx.beginPath();
    ilctx.moveTo(last[0], last[1]);
    for (const q of pr) ilctx.lineTo(q.x, q.y);
    ilctx.stroke();
  }
}
// After each paper frame: what it drew no longer needs the live canvas.
P.afterRender.add(() => {
  if (!stroke) return;
  stroke.shown = stroke.drawnBefore || 0;
  stroke.drawnBefore = stroke.line.length;
  drawInkLive();
});

function widthFor(o, e, last, i) {
  const base = o.width;
  let w = base;
  if (e && e.pointerType === 'pen' && e.pressure > 0) {
    // Real pressure (Apple Pencil in iPad Safari): thin to full and past it, eased so it never jumps.
    const target = base * (0.4 + 1.2 * Math.min(1, e.pressure));
    w = last ? last[2] + (target - last[2]) * 0.5 : target;
  }
  if (o.tool === 'pencil') w *= 0.92 + 0.16 * Math.random();
  // A slight taper over the first few points.
  if (o.tool !== 'highlighter' && i < 4) w *= 0.55 + 0.15 * i;
  return w;
}
function startStroke(vx, vy, e) {
  const cfg = TOOLS[S.tool];
  const p = P.toPaper(vx, vy);
  const o = { id: P.newId(), type: 'ink', tool: S.tool, color: cfg.color, width: cfg.width, x: 0, y: 0, w: 1, h: 1, bw: 1, bh: 1, lines: [[]] };
  o._bb = { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
  const line = o.lines[0];
  line.push([p.x, p.y, widthFor(o, e, null, 0)]);
  P.objects.push(o);
  stroke = { o, line, shown: 0, drawnBefore: 0, predicted: null, ruler: rulerEdgeNear(vx, vy) };
  P.invalidate(P.bounds({ ...o, _bb: { x0: p.x, y0: p.y, x1: p.x, y1: p.y } }));
  drawInkLive();
}
function addStrokePoints(evs, predicted) {
  if (!stroke) return;
  const o = stroke.o, line = stroke.line, bb = o._bb;
  const from = line.length;
  for (const e of evs) {
    let x = e.clientX, y = e.clientY;
    if (stroke.ruler) { const q = projectOnRuler(stroke.ruler, x, y); x = q.x; y = q.y; }
    const p = P.toPaper(x, y);
    const last = line[line.length - 1];
    if (Math.hypot(p.x - last[0], p.y - last[1]) < 0.4 / P.scale) continue;
    line.push([p.x, p.y, widthFor(o, e, last, line.length)]);
    bb.x0 = Math.min(bb.x0, p.x); bb.y0 = Math.min(bb.y0, p.y); bb.x1 = Math.max(bb.x1, p.x); bb.y1 = Math.max(bb.y1, p.y);
  }
  stroke.predicted = (predicted || []).slice(0, 3).map(e => {
    let x = e.clientX, y = e.clientY;
    if (stroke.ruler) { const q = projectOnRuler(stroke.ruler, x, y); x = q.x; y = q.y; }
    return P.toPaper(x, y);
  });
  if (line.length > from) {
    if (o.tool === 'highlighter') P.invalidate(P.bounds(o));   // one flat shape: redraw all of it
    else {
      // The new stretch, and the two points before it (a quadratic reaches back two).
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, r = 0;
      for (let i = Math.max(0, from - 2); i < line.length; i++) {
        const q = line[i];
        x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); r = Math.max(r, q[2]);
      }
      P.invalidate({ x: x0 - r - 2, y: y0 - r - 2, w: x1 - x0 + 2 * r + 4, h: y1 - y0 + 2 * r + 4 });
    }
  }
  drawInkLive();
}
function endStroke(cancel) {
  if (!stroke) return;
  const o = stroke.o, line = stroke.line;
  const wasBox = P.bounds(o);
  stroke = null;
  clearInkLive();
  const i = P.objects.indexOf(o);
  delete o._bb;
  if (cancel) { if (i >= 0) P.objects.splice(i, 1); P.invalidate(wasBox); return; }
  // A slight taper at the end.
  if (o.tool !== 'highlighter' && line.length > 4) {
    const k = [0.6, 0.78, 0.92];
    for (let j = 0; j < 3; j++) line[line.length - 1 - j][2] *= k[j];
  }
  // Its box: the points relative to it.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of line) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  o.x = x0; o.y = y0; o.w = Math.max(1, x1 - x0); o.h = Math.max(1, y1 - y0); o.bw = o.w; o.bh = o.h;
  o.lines = [line.map(p => [p[0] - x0, p[1] - y0, p[2]])];
  P.invalidate(P.union(wasBox, P.bounds(o)));
}

// ---------- Erasing (whole strokes, as the object eraser does) ----------
function eraseAt(px, py, px0, py0) {
  const r = TOOLS.eraser.size / 2 / P.scale;
  let any = false;
  for (let i = P.objects.length - 1; i >= 0; i--) {
    const o = P.objects[i];
    if (o.type !== 'ink') continue;
    const rr = r + (o.width || 3) / 2;
    const b = P.bounds(o);
    if (px + rr < b.x && px0 + rr < b.x) continue;
    let hit = false;
    for (const l of inkPoints(o)) {
      for (let k = 0; k < l.length && !hit; k++) {
        if (segDist(l[k][0], l[k][1], [px0, py0], [px, py]) < rr) hit = true;
      }
      for (let k = 1; k < l.length && !hit; k++) if (segDist(px, py, l[k - 1], l[k]) < rr) hit = true;
      if (hit) break;
    }
    if (hit) { P.objects.splice(i, 1); P.invalidate(P.bounds(o)); any = true; }
  }
  return any;
}

// ---------- The lasso ----------
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function lassoSelect() {
  let poly = lassoPts;
  if (TOOLS.lasso.mode === 'rect') {
    const a = poly[0], b = poly[poly.length - 1];
    poly = [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
  }
  const got = [];
  for (const o of P.objects) {
    if (o._alpha === 0) continue;
    let pts;
    if (o.type === 'ink') pts = inkPoints(o).flat().map(p => P.toView(p[0], p[1]));
    else pts = [P.toView(o.x + o.w / 2, o.y + o.h / 2)];
    const n = pts.filter(p => pointInPoly(p.x, p.y, poly)).length;
    if (n && n >= pts.length / 2) got.push(o);
  }
  select(got);
}

// ---------- Moving and resizing ----------
function startMove() {
  return { kind: 'move', before: beginEdit(), moved: false, last: null };
}
function moveBy(dx, dy) {
  for (const o of S.selection) {
    P.invalidate(P.bounds(o));
    o.x += dx; o.y += dy;
    P.invalidate(P.bounds(o));
  }
}
function startResize(kind, vx, vy) {
  const b = selBox();
  const orig = S.selection.map(o => ({ o, x: o.x, y: o.y, w: o.w, h: o.h, size: o.size }));
  const a = P.toPaper(b.x + 6, b.y + 6), z = P.toPaper(b.x + b.w - 6, b.y + b.h - 6);
  const G = { x: a.x, y: a.y, w: Math.max(1, z.x - a.x), h: Math.max(1, z.y - a.y) };
  // Where the finger took the handle, against the frame's edge it moves: kept for the whole drag, so the
  // handle stays at that spot under the finger (12-12, iPad: it drifted off it, the edge jumping to the
  // finger's exact point at the first move).
  const f = P.toPaper(vx, vy);
  const grab = { x: f.x - (G.x + G.w), y: f.y - (G.y + G.h) };
  return { kind: 'resize', handle: kind, before: beginEdit(), orig, G, grab };
}
// The app's rules (Engine/CanvasView.swift, liftedStretches and the transform's widthFactor): a side's tab
// stretches one way only, whatever is selected; the corner keeps the proportions. A lone text box is only
// the frame its words wrap in: either way its words keep their size.
function resizeTo(g, vx, vy) {
  const f = P.toPaper(vx, vy), G = g.G;
  const ex = f.x - g.grab.x, ey = f.y - g.grab.y;       // where the frame's far edge or corner goes
  let sx = 1, sy = 1;
  if (g.handle === 'corner') {
    // Along the frame's own diagonal: the corner's nearest place to the finger, so it stays under it.
    const dx = ex - G.x, dy = ey - G.y;
    const k = (dx * G.w + dy * G.h) / (G.w * G.w + G.h * G.h);
    sx = sy = Math.max(0.1, k);
  } else if (g.handle === 'right') sx = Math.max(0.1, (ex - G.x) / G.w);
  else sy = Math.max(0.1, (ey - G.y) / G.h);
  const lone = g.orig.length === 1;
  for (const r of g.orig) {
    const o = r.o;
    P.invalidate(P.bounds(o));
    o.x = G.x + (r.x - G.x) * sx; o.y = G.y + (r.y - G.y) * sy;
    if (o.type === 'text' && lone) {
      // The frame only: wrap width from the sides, a taller box from the bottom, never smaller than its words.
      o.w = Math.max(r.size * 1.5, r.w * sx);
      P.fitText(o);
      o.h = Math.max(o.h, r.h * sy);
    } else if (o.type === 'text') {
      // Among other things a text box keeps its shape: its words can't be stretched.
      const k = g.handle === 'corner' ? sx : (g.handle === 'right' ? sx : sy);
      o.w = Math.max(8, r.w * k); o.size = Math.max(6, r.size * k); P.fitText(o);
    } else {
      o.w = Math.max(1, r.w * sx); o.h = Math.max(1, r.h * sy);
    }
    P.invalidate(P.bounds(o));
  }
}

// ---------- The actions popup ----------
let actions = null, colorRowOpen = false, pasteBubble = null;
function colorsOf(objs) {
  const set = new Set();
  for (const o of objs) if (o.color && (o.type === 'ink' || o.type === 'text')) set.add(o.color);
  return [...set];
}
function actButton(name, label, onTap, cls) {
  const b = corner(el('button', 'act' + (cls ? ' ' + cls : ''), (typeof name === 'string' && name.startsWith('<') ? name : glyph(name)) + `<span class="lbl">${label}</span>`));
  b.type = 'button';
  pressable(b);
  b.addEventListener('click', onTap);
  return b;
}
function actionsContent(c) {
  // Keep glass.js's own layer (span.glass-fx); replace only ours.
  for (const k of [...c.children]) if (!k.classList.contains('glass-fx')) k.remove();
  const row = el('div', 'acts');
  if (colorRowOpen) {
    const sw = el('div', 'swatches');
    for (const col of PALETTE) {
      const b = el('button', '', `<span style="background:${P.color(col)}"></span>`);
      b.type = 'button';
      b.setAttribute('aria-label', NAMES[col] || col);
      b.addEventListener('click', () => recolor(col));
      sw.appendChild(b);
    }
    row.appendChild(sw);
  } else {
    row.append(
      actButton('copy', 'Copy', () => { copySel(); refreshActions(); }),
      actButton('cut', 'Cut', () => { copySel(); deleteSel(); }),
      actButton('duplicate', 'Duplicate', duplicateSel),
      actButton('trash', 'Delete', deleteSel, 'destructive'));
    if (S.clipboard) row.appendChild(actButton('paste', 'Paste', () => paste(null)));
    const cols = colorsOf(S.selection);
    if (cols.length) {
      const dot = cols.length === 1 ? `<span class="cdot" style="background:${P.color(cols[0])}"></span>` : '<span class="cdot mix"></span>';
      row.appendChild(actButton(dot, 'Color', () => { colorRowOpen = true; refreshActions(); }));
    }
  }
  c.appendChild(row);
}
function showActions() {
  if (!playing) return;
  if (!actions) {
    actions = el('div', 'callout glass');
    actions.setAttribute('data-glass', 'frosted');
    actions.setAttribute('role', 'menu');
    actions.setAttribute('aria-label', 'Selection');
    chrome.appendChild(actions);
    actionsContent(actions);
    placeActions();
    grow(actions);
  } else refreshActions();
}
function refreshActions() { if (actions) { actionsContent(actions); placeActions(); } }
function hideActions() {
  colorRowOpen = false;
  if (!actions) return;
  const a = actions;
  actions = null;
  shrink(a);
}
function closeColorRow() { if (colorRowOpen) { colorRowOpen = false; refreshActions(); } }
// A callout's place: above the box with its notch pointing down at it, or below it pointing up.
function placeCallout(node, box) {
  const w = node.offsetWidth, h = node.offsetHeight;
  const NOTCH = 11, GAP = 8;
  const top0 = toolbarBottom() + 8;
  let up = false;
  let tipX = box.x + box.w / 2, tipY = box.y - GAP;
  let y = tipY - NOTCH - h;
  if (y < top0) {
    tipY = box.y + box.h + GAP;
    y = tipY + NOTCH;
    up = true;
    if (y + h > innerHeight - 76) { up = false; tipY = Math.max(top0 + h + NOTCH, box.y + 40); y = tipY - NOTCH - h; }
  }
  const x = clamp(tipX - w / 2, 12, innerWidth - 12 - w);
  const at = clamp(tipX - x, 22 + 12, w - 22 - 12);
  node.style.left = x + 'px';
  node.style.top = y + 'px';
  node.setAttribute('data-glass-notch', up ? 'top' : 'bottom');
  node.style.setProperty('--glass-notch-at', at + 'px');
  node.style.transformOrigin = `${at}px ${up ? -NOTCH : h + NOTCH}px`;
}
function placeActions() {
  if (!actions) return;
  const b = selBox();
  if (b) placeCallout(actions, b);
}
function toolbarBottom() {
  const r = (ui.drawer || ui.bar) && (ui.drawer || ui.bar).getBoundingClientRect();
  return r ? r.bottom : 120;
}
function grow(node) {
  const kids = [...node.children].filter(k => !k.classList.contains('glass-fx'));
  if (reduced.matches) {
    for (const k of kids) k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    return;
  }
  const G = window.NotewheelGlass;
  if (G && G.spring) {
    // Inside glass's own loop, so the glass never lags its box by a frame.
    node.style.transform = 'scale(0.1)';
    G.spring({ from: 0.1, to: 1, response: 0.238, damping: 0.82,
      update: v => { if (node.isConnected) node.style.transform = `scale(${v})`; },
      done: () => { node.style.transform = ''; } });
  } else {
    const s = GROW();
    node.animate([{ transform: 'scale(0.1)' }, { transform: 'scale(1)' }], { duration: s.duration, easing: s.easing });
  }
  for (const k of kids) k.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
}
function shrink(node) {
  if (!reduced.matches) {
    node.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.1)' }], { duration: 200, easing: 'cubic-bezier(0.4, 0, 0.9, 0.6)', fill: 'forwards' });
  }
  dismiss(node);
}
function placeSelectionUI() {
  if (S.selection.length) { placeActions(); runLive(); }
}
function setActionsHidden(hidden) {
  if (hidden) hideActions();
  else if (S.selection.length) showActions();
}

function copySel() {
  if (!S.selection.length) return;
  S.clipboard = JSON.stringify(S.selection, (k, v) => (k[0] === '_' || k === 'appear') ? undefined : v);
}
function deleteSel() {
  if (!S.selection.length) return;
  const before = beginEdit();
  for (const o of S.selection) { const i = P.objects.indexOf(o); if (i >= 0) P.objects.splice(i, 1); P.invalidate(P.bounds(o)); }
  select([]);
  commit(before);
}
function cloneObjs(json, dx, dy) {
  return JSON.parse(json).map(o => { o.id = P.newId(); o.x += dx; o.y += dy; return o; });
}
function duplicateSel() {
  if (!S.selection.length) return;
  const before = beginEdit();
  const json = JSON.stringify(S.selection, (k, v) => (k[0] === '_' || k === 'appear') ? undefined : v);
  const copies = cloneObjs(json, 20 / P.scale, 20 / P.scale);
  P.objects.push(...copies);
  for (const o of copies) P.invalidateObject(o);
  commit(before);
  select(copies);
}
function paste(at) {
  if (!S.clipboard) return;
  const before = beginEdit();
  let copies = cloneObjs(S.clipboard, 0, 0);
  // At the tap, or 20 px past where they were copied from.
  let box = null;
  for (const o of copies) box = P.union(box, { x: o.x, y: o.y, w: o.w, h: o.h });
  let dx = 20 / P.scale, dy = 20 / P.scale;
  if (at) { dx = at.x - (box.x + box.w / 2); dy = at.y - (box.y + box.h / 2); }
  for (const o of copies) { o.x += dx; o.y += dy; }
  P.objects.push(...copies);
  for (const o of copies) P.invalidateObject(o);
  commit(before);
  hidePaste();
  select(copies);
}
function recolor(col) {
  const before = beginEdit();
  for (const o of S.selection) if ((o.type === 'ink' || o.type === 'text')) { o.color = col; P.invalidateObject(o); }
  commit(before);
  colorRowOpen = false;
  refreshActions();
}
function showPaste(vx, vy) {
  hidePaste();
  const b = el('div', 'callout glass');
  b.setAttribute('data-glass', 'frosted');
  b.setAttribute('role', 'menu');
  const row = el('div', 'acts');
  const p = P.toPaper(vx, vy);
  row.appendChild(actButton('paste', 'Paste', () => paste(p)));
  b.appendChild(row);
  chrome.appendChild(b);
  placeCallout(b, { x: vx, y: vy, w: 0, h: 0 });
  grow(b);
  pasteBubble = b;
  b._timer = setTimeout(() => { if (pasteBubble === b) hidePaste(); }, 4000);
}
function hidePaste() { if (pasteBubble) { const b = pasteBubble; pasteBubble = null; clearTimeout(b._timer); shrink(b); } }

// ---------- Settings ----------
let settings = null;
function openSettings(btn) {
  if (settings) { closeSettings(); return; }
  const c = el('div', 'card-pop glass glass-card');
  c.setAttribute('data-glass', 'frosted');
  c.setAttribute('role', 'dialog');
  c.setAttribute('aria-label', 'Settings');
  const now = window.NotewheelSite ? window.NotewheelSite.theme() : 'auto';
  c.innerHTML = '<h2>Appearance</h2><div class="seg" role="group" aria-label="Appearance"></div>';
  const seg = corner(c.querySelector('.seg'));
  for (const [k, label] of [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']]) {
    const b = corner(el('button', '', label));
    b.type = 'button';
    b.setAttribute('aria-pressed', String(now === k));
    b.addEventListener('click', () => {
      if (window.NotewheelSite) window.NotewheelSite.setTheme(k);
      for (const x of seg.children) x.setAttribute('aria-pressed', String(x === b));
      repaintCells();
      if (ui.drawer) fillDrawer(true);
      if (actions) refreshActions();
    });
    seg.appendChild(b);
  }
  chrome.appendChild(c);
  const r = btn.getBoundingClientRect();
  const h = c.offsetHeight;
  c.style.left = (r.left - 12 - c.offsetWidth) + 'px';
  c.style.top = clamp(r.top + r.height / 2 - h / 2, NAV_BOTTOM + 8, innerHeight - h - 12) + 'px';
  c.style.transformOrigin = `${c.offsetWidth + 12}px ${r.top + r.height / 2 - parseFloat(c.style.top)}px`;
  grow(c);
  settings = c;
}
function closeSettings() { if (settings) { const c = settings; settings = null; shrink(c); } }
function closeCallouts() { closeSettings(); hidePaste(); }

// ---------- Text ----------
let editor = null;   // { ta, o, before, isNew }
function startTextPlacing(btn) {
  if (S.textPlacing) { stopTextPlacing(); return; }
  S.textPlacing = true;
  btn.setAttribute('aria-pressed', 'true');
  btn.style.color = 'var(--accent)';
  S.textBtn = btn;
  live.style.cursor = 'text';
  tip(btn, 'Tap where the text goes', 'left');
}
function stopTextPlacing() {
  S.textPlacing = false;
  if (soonTipEl) { const t = soonTipEl; soonTipEl = null; dismiss(t); }
  if (S.textBtn) { S.textBtn.removeAttribute('aria-pressed'); S.textBtn.style.color = ''; }
  live.style.cursor = '';
}
function newText(p) {
  stopTextPlacing();
  const before = beginEdit();
  const o = { id: P.newId(), type: 'text', text: '', x: p.x, y: p.y - 14, w: 280, size: 24, weight: 400, color: 'ink', align: 'left', leading: 1.18, tracking: -0.01, h: 28 };
  P.objects.push(o);
  openEditor(o, before, true);
}
function openEditor(o, before, isNew) {
  closeEditor(true);
  select([]);
  const ta = corner(el('textarea', 'text-editor'));
  ta.setAttribute('aria-label', 'Text');
  ta.spellcheck = false;
  ta.value = o.text;
  ui.layer.style.pointerEvents = 'none';
  ta.style.pointerEvents = 'auto';
  ui.layer.appendChild(ta);
  o._editing = true; o._alpha = 0; P.invalidateObject(o);
  editor = { ta, o, before, isNew };
  placeEditor();
  ta.addEventListener('input', () => {
    o.text = ta.value; P.fitText(o); P.invalidateObject(o); placeEditor();
  });
  ta.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeEditor(); } });
  setTimeout(() => ta.focus(), 0);
}
function placeEditor() {
  if (!editor) return;
  const { ta, o } = editor;
  const a = P.toView(o.x, o.y);
  ta.style.left = a.x + 'px'; ta.style.top = a.y + 'px';
  ta.style.width = (Math.max(o.w, 40) * P.scale + 4) + 'px';
  ta.style.fontSize = (o.size * P.scale) + 'px';
  ta.style.fontWeight = o.weight || 400;
  ta.style.lineHeight = (o.leading || 1.18);
  ta.style.letterSpacing = ((o.tracking || 0) * o.size * P.scale) + 'px';
  ta.style.color = P.color(o.color);
  ta.style.height = 'auto';
  ta.style.height = Math.max(o.size * (o.leading || 1.18) * P.scale, ta.scrollHeight) + 'px';
}
function closeEditor(silent) {
  if (!editor) return;
  const { ta, o, before } = editor;
  editor = null;
  ta.remove();
  o._editing = false; o._alpha = 1;
  o.text = o.text.replace(/\s+$/, '');
  if (!o.text) { const i = P.objects.indexOf(o); if (i >= 0) P.objects.splice(i, 1); }
  else P.fitText(o);
  P.invalidate(P.bounds(o));
  commit(before);
  if (!silent && o.text) select([o]);
}

// ---------- Add File: a picture onto the paper ----------
let fileInput = null;
function pickFile() {
  if (!fileInput) {
    fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f || !/^image\//.test(f.type)) return;
      const r = new FileReader();
      r.onload = () => placePicture(String(r.result));
      r.readAsDataURL(f);
    });
  }
  fileInput.click();
}
function placePicture(src) {
  const im = new Image();
  im.onload = () => {
    if (!playing) return;
    const max = Math.min(320, innerWidth * 0.5) / P.scale;
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(24, im.naturalWidth * k), h = Math.max(24, im.naturalHeight * k);
    const c = P.toPaper(innerWidth / 2, innerHeight / 2);
    const before = beginEdit();
    P.image(src);
    const o = { id: P.newId(), type: 'image', src, frame: false, x: c.x - w / 2, y: c.y - h / 2, w, h };
    P.objects.push(o);
    P.invalidateObject(o);
    commit(before);
    select([o]);
  };
  im.src = src;
}

// ---------- The ruler ----------
function toggleRuler() {
  if (S.ruler) {
    const r = S.ruler; S.ruler = null;
    r.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => r.el.remove();
  } else {
    const r = { x: innerWidth / 2, y: innerHeight * 0.56, a: -8 };
    r.el = corner(el('div', 'ruler'));
    r.el.setAttribute('role', 'slider');
    r.el.setAttribute('aria-label', 'Ruler. Drag to move, drag an end to turn.');
    let ticks = '';
    for (let i = 0; i <= 64; i++) {
      const x = i * 10;
      const len = i % 5 === 0 ? 14 : 8;
      ticks += `<line x1="${x}" y1="0" x2="${x}" y2="${len}"/><line x1="${x}" y1="64" x2="${x}" y2="${64 - len}"/>`;
    }
    r.el.innerHTML = `<svg viewBox="0 0 640 64" preserveAspectRatio="none" aria-hidden="true"><g stroke="rgba(80,55,20,0.55)" stroke-width="1">${ticks}</g></svg><span class="deg"></span>`;
    S.ruler = r;
    ui.layer.style.pointerEvents = 'none';
    r.el.style.pointerEvents = 'auto';
    ui.layer.appendChild(r.el);
    placeRuler();
    r.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    rulerDrag(r);
  }
  syncTools(true);
  markUsed();
}
function placeRuler() {
  const r = S.ruler;
  if (!r) return;
  r.el.style.transform = `translate(${r.x}px, ${r.y}px) rotate(${r.a}deg)`;
  const deg = ((Math.round(-r.a) % 180) + 180) % 180;
  r.el.querySelector('.deg').textContent = deg + '°';
  r.el.classList.toggle('snap', deg % 45 === 0);
}
function rulerDrag(r) {
  let g = null;
  r.el.addEventListener('pointerdown', e => {
    e.stopPropagation();
    r.el.setPointerCapture(e.pointerId);
    const c = Math.cos(r.a * DEG), s = Math.sin(r.a * DEG);
    const along = (e.clientX - r.x) * c + (e.clientY - r.y) * s;
    g = { id: e.pointerId, turn: Math.abs(along) > 260, x0: e.clientX, y0: e.clientY, rx: r.x, ry: r.y, a0: r.a, ang0: Math.atan2(e.clientY - r.y, e.clientX - r.x) };
    r.el.style.cursor = 'grabbing';
  });
  r.el.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    if (g.turn) {
      let a = g.a0 + (Math.atan2(e.clientY - r.y, e.clientX - r.x) - g.ang0) / DEG;
      const near = Math.round(a / 15) * 15;
      if (Math.abs(a - near) < 3) a = near;   // lines up on the 15s, and shows it in gold on the 45s
      r.a = a;
    } else { r.x = g.rx + e.clientX - g.x0; r.y = g.ry + e.clientY - g.y0; }
    placeRuler();
  });
  const up = e => { if (g && e.pointerId === g.id) { g = null; r.el.style.cursor = ''; } };
  r.el.addEventListener('pointerup', up);
  r.el.addEventListener('pointercancel', up);
}
// A stroke begun along one of the ruler's long edges runs straight along it.
function rulerEdgeNear(x, y) {
  const r = S.ruler;
  if (!r) return null;
  const c = Math.cos(r.a * DEG), s = Math.sin(r.a * DEG);
  const along = (x - r.x) * c + (y - r.y) * s, across = -(x - r.x) * s + (y - r.y) * c;
  if (Math.abs(along) > 330) return null;
  for (const side of [-32, 32]) if (Math.abs(across - side) < 22) return { r, side };
  return null;
}
function projectOnRuler(edge, x, y) {
  const r = edge.r;
  const c = Math.cos(r.a * DEG), s = Math.sin(r.a * DEG);
  const along = (x - r.x) * c + (y - r.y) * s;
  const off = edge.side + (edge.side > 0 ? 1.5 : -1.5);
  return { x: r.x + along * c - off * s, y: r.y + along * s + off * c };
}

// ---------- Input on the paper ----------
let gesture = null;         // what the pointer on the paper is doing
const touches = new Map();  // pointers down on the paper (for a pinch)
let pinch = null;
const HOLD = 300;
function slopFor(e) { return e.pointerType === 'mouse' ? 4 : 8; }
live.addEventListener('pointerdown', e => {
  if (!playing) return;
  if (e.button === 2) return;
  if (e.pointerType !== 'mouse') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { startPinch(); return; }
    if (touches.size > 2) return;
  }
  try { live.setPointerCapture(e.pointerId); } catch (err) {}
  const vx = e.clientX, vy = e.clientY;
  const p = P.toPaper(vx, vy);
  closeCallouts();
  if (editor) { closeEditor(); return; }
  if (S.textPlacing) { newText(p); return; }
  const g = { id: e.pointerId, type: e.pointerType, x0: vx, y0: vy, t0: e.timeStamp, kind: 'pending', hit: null };
  const h = S.selection.length && handleAt(vx, vy, e.pointerType === 'mouse' ? 14 : 22);
  if (h) { Object.assign(g, startResize(h, vx, vy)); hideActions(); gesture = g; runLive(); return; }
  if (S.selection.length && inSel(vx, vy)) { g.kind = 'pressSel'; g.hit = hitTest(p.x, p.y); gesture = g; armHold(g); return; }
  g.hit = hitTest(p.x, p.y);
  if (S.tool === 'eraser') {
    g.kind = 'erase'; g.before = beginEdit(); g.erased = eraseAt(p.x, p.y, p.x, p.y); g.lp = p;
    eraserAt = { x: vx, y: vy, r: TOOLS.eraser.size / 2 }; runLive();
    if (S.selection.length) select([]);
    gesture = g; armHold(g); return;
  }
  if (S.tool === 'lasso') {
    g.kind = g.hit ? 'pending' : 'lassoWait';
    gesture = g; armHold(g); return;
  }
  // A pen, a pencil or a highlighter.
  if (!g.hit && e.pointerType === 'mouse') {
    if (S.selection.length) select([]);
    hidePaste();
    g.kind = 'draw'; g.before = beginEdit();
    gesture = g;
    startStroke(vx, vy, e);
    return;
  }
  if (!g.hit) {
    // A finger or a Pencil on blank paper draws from its first point; held still, it becomes the wheel.
    g.kind = 'draw'; g.early = true; g.before = beginEdit();
    gesture = g;
    startStroke(vx, vy, e);
    armHold(g);
    return;
  }
  gesture = g;
  armHold(g);
});
function armHold(g) {
  if (g.type === 'mouse') return;
  g.hold = setTimeout(() => {
    if (gesture !== g || g.moved) return;
    // Held still: the tool wheel opens under the finger.
    if (g.kind === 'erase') { eraserAt = null; }
    if (g.kind === 'draw') endStroke(true);
    gesture = null;
    openWheel(g.x0, g.y0, 'hold');
    wheel.pointer = g.id;
  }, HOLD);
}
live.addEventListener('pointermove', e => {
  if (!playing) return;
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) { movePinch(); return; }
  if (wheel && wheel.pointer === e.pointerId) { hoverWheel(e.clientX, e.clientY); return; }
  if (wheel && wheel.mode === 'click') { hoverWheel(e.clientX, e.clientY); return; }
  const g = gesture;
  if (!g || g.id !== e.pointerId) {
    if (!g && e.pointerType === 'mouse' && playing) hoverCursor(e.clientX, e.clientY);
    return;
  }
  const vx = e.clientX, vy = e.clientY;
  const far = Math.hypot(vx - g.x0, vy - g.y0) >= slopFor(e);
  if (far && !g.moved) { g.moved = true; clearTimeout(g.hold); }
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  const pts = evs.length ? evs : [e];
  switch (g.kind) {
    case 'pending':
      if (!g.moved) return;
      if (S.tool === 'lasso') { g.kind = 'lasso'; lassoPts = [{ x: g.x0, y: g.y0 }]; select([]); }
      else { g.kind = 'draw'; g.before = beginEdit(); if (S.selection.length) select([]); startStroke(g.x0, g.y0, null); }
      break;
    case 'lassoWait':
      if (!g.moved) return;
      g.kind = 'lasso'; lassoPts = [{ x: g.x0, y: g.y0 }]; if (S.selection.length) select([]);
      break;
    case 'pressSel':
      if (!g.moved) return;
      Object.assign(g, startMove(), { kind: 'move', last: P.toPaper(g.x0, g.y0) });
      hideActions();
      break;
  }
  if (g.kind === 'draw') {
    if (g.early && g.moved && !g.cleared) { g.cleared = true; if (S.selection.length) select([]); hidePaste(); }
    addStrokePoints(pts, e.getPredictedEvents ? e.getPredictedEvents() : null);
  }
  else if (g.kind === 'lasso') { for (const c of pts) lassoPts.push({ x: c.clientX, y: c.clientY }); runLive(); }
  else if (g.kind === 'move') {
    const p = P.toPaper(vx, vy);
    moveBy(p.x - g.last.x, p.y - g.last.y);
    g.last = p; g.changed = true; runLive();
  } else if (g.kind === 'resize') { resizeTo(g, vx, vy); runLive(); }
  else if (g.kind === 'erase') {
    const p = P.toPaper(vx, vy);
    if (eraseAt(p.x, p.y, g.lp.x, g.lp.y)) g.erased = true;
    g.lp = p;
    eraserAt = { x: vx, y: vy, r: TOOLS.eraser.size / 2 }; runLive();
  }
});
function finish(e, cancelled) {
  touches.delete(e.pointerId);
  if (pinch) { if (touches.size < 2) endPinch(); return; }
  if (wheel && wheel.pointer === e.pointerId) {
    if (!cancelled) pickWheel(e.clientX, e.clientY);
    closeWheel();
    return;
  }
  const g = gesture;
  if (!g || g.id !== e.pointerId) return;
  gesture = null;
  clearTimeout(g.hold);
  const p = P.toPaper(e.clientX, e.clientY);
  switch (g.kind) {
    case 'draw':
      if (g.early && !g.moved && g.type === 'touch') {
        // A finger's tap on blank paper is a tap, not a dot.
        endStroke(true);
        if (cancelled) break;
        if (S.selection.length) select([]);
        else if (S.clipboard) showPaste(e.clientX, e.clientY);
        break;
      }
      endStroke(cancelled);
      if (!cancelled) commit(g.before);
      break;
    case 'lasso':
      if (!cancelled && lassoPts.length > 2) lassoSelect();
      lassoPts = null; runLive();
      break;
    case 'move':
      if (g.changed) commit(g.before);
      showActions(); runLive();
      break;
    case 'resize':
      commit(g.before);
      showActions(); runLive();
      break;
    case 'erase':
      eraserAt = null; runLive();
      if (g.erased) commit(g.before);
      break;
    case 'pressSel': {
      // A tap inside the selection: another object under it takes the selection.
      const hit = hitTest(p.x, p.y);
      if (hit && !S.selection.includes(hit)) select([hit]);
      else if (!actions) showActions();
      break;
    }
    case 'pending':
    case 'lassoWait':
      if (cancelled) break;
      if (g.hit) {
        // A double tap on a text box edits it.
        if (g.hit.type === 'text' && lastTap && lastTap.o === g.hit && e.timeStamp - lastTap.t < 400) { openEditor(g.hit, beginEdit(), false); lastTap = null; break; }
        select([g.hit]);
        lastTap = { o: g.hit, t: e.timeStamp };
      } else if (S.selection.length) select([]);
      else if (S.clipboard) showPaste(e.clientX, e.clientY);
      break;
  }
}
let lastTap = null;
live.addEventListener('dblclick', e => {
  if (!playing) return;
  const p = P.toPaper(e.clientX, e.clientY);
  const hit = hitTest(p.x, p.y);
  if (hit && hit.type === 'text') openEditor(hit, beginEdit(), false);
});
live.addEventListener('pointerup', e => finish(e, false));
live.addEventListener('pointercancel', e => finish(e, true));
function hoverCursor(x, y) {
  let c = '';
  if (S.textPlacing) c = 'text';
  else if (S.selection.length) {
    const h = handleAt(x, y);
    if (h === 'corner') c = 'nwse-resize'; else if (h === 'right') c = 'ew-resize'; else if (h === 'bottom') c = 'ns-resize';
    else if (inSel(x, y)) c = 'move';
  }
  if (!c) { const p = P.toPaper(x, y); if (hitTest(p.x, p.y)) c = 'pointer'; }
  live.style.cursor = c;
}

// Right-click: the tool wheel at the pointer.
live.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (!playing) return;
  if (gesture && gesture.kind === 'draw') { endStroke(true); gesture = null; }
  openWheel(e.clientX, e.clientY, 'click');
  wheel.pointer = null;
  wheel.openedAt = performance.now();
});
// While the wheel is open by a click: a release on a cell (the right button held) or a click picks.
addEventListener('pointerup', e => {
  if (!wheel || wheel.mode !== 'click' || e.button !== 2) return;
  if (performance.now() - (wheel.openedAt || 0) < 250) return;
  if (pickWheel(e.clientX, e.clientY)) closeWheel();
}, true);
addEventListener('pointerdown', e => {
  if (!wheel || wheel.mode !== 'click') return;
  if (e.button === 2) return;
  e.stopPropagation(); e.preventDefault();
  pickWheel(e.clientX, e.clientY);
  closeWheel();
}, true);
addEventListener('pointermove', e => { if (wheel && wheel.mode === 'click') hoverWheel(e.clientX, e.clientY); }, true);
// A tap outside an open card closes it.
addEventListener('pointerdown', e => {
  if (settings && !settings.contains(e.target) && !(e.target.closest && e.target.closest('.util-pill'))) closeSettings();
}, true);

// A pinch: zoom and pan with two fingers.
function startPinch() {
  const g = gesture;
  if (g) {
    clearTimeout(g.hold);
    if (g.kind === 'draw') endStroke(true);
    if (g.kind === 'lasso') { lassoPts = null; }
    gesture = null;
  }
  const [a, b] = [...touches.values()];
  pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, s: P.scale };
}
function movePinch() {
  const [a, b] = [...touches.values()];
  if (!a || !b) return;
  const d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  P.panBy(m.x - pinch.m.x, m.y - pinch.m.y);
  if (!S.zoomLocked) P.zoomTo(pinch.s * d / pinch.d, m.x, m.y);
  pinch.m = m;
}
function endPinch() { pinch = null; }

// Ctrl + wheel (a trackpad's pinch, too) zooms; the wheel alone pans.
live.addEventListener('wheel', e => {
  if (!playing) return;
  e.preventDefault();
  if (e.ctrlKey || e.metaKey) {
    if (S.zoomLocked) return;
    P.zoomTo(P.scale * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  } else P.panBy(-e.deltaX, -e.deltaY);
}, { passive: false });
// Safari's own pinch on a trackpad.
let gestureScale = 1;
live.addEventListener('gesturestart', e => { e.preventDefault(); gestureScale = P.scale; });
live.addEventListener('gesturechange', e => { e.preventDefault(); if (!S.zoomLocked) P.zoomTo(gestureScale * e.scale, e.clientX, e.clientY); });

// Keys.
addEventListener('keydown', e => {
  if (!playing) return;
  const typing = editor && document.activeElement === editor.ta;
  if (e.key === 'Escape') {
    if (typing) return;
    e.preventDefault();
    if (wheel) { closeWheel(); return; }
    if (settings || pasteBubble) { closeCallouts(); return; }
    if (S.textPlacing) { stopTextPlacing(); return; }
    if (S.selection.length) { select([]); return; }
    leave();
    return;
  }
  if (typing) return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 'c' && S.selection.length) { e.preventDefault(); copySel(); refreshActions(); return; }
  if (mod && e.key.toLowerCase() === 'x' && S.selection.length) { e.preventDefault(); copySel(); deleteSel(); return; }
  if (mod && e.key.toLowerCase() === 'v' && S.clipboard) { e.preventDefault(); paste(null); return; }
  if (mod && e.key.toLowerCase() === 'd' && S.selection.length) { e.preventDefault(); duplicateSel(); return; }
  if ((e.key === 'Backspace' || e.key === 'Delete') && S.selection.length) { e.preventDefault(); deleteSel(); return; }
  if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); stepZoom(1); return; }
  if (mod && e.key === '-') { e.preventDefault(); stepZoom(-1); return; }
});

// ---------- Entering and leaving ----------
function waitForTop() {
  return new Promise(res => {
    if (window.scrollY <= 1) { res(); return; }
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
    const t0 = performance.now();
    const check = () => {
      if (window.scrollY <= 1 || performance.now() - t0 > 1500) { window.scrollTo(0, 0); res(); }
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}
let sheetAnim = null;
function slidePaper(dy) {
  if (reduced.matches) { P.panBy(0, dy); return; }
  const t0 = performance.now(); let done = 0;
  const f = now => {
    if (!playing || gesture) return;   // a finger on the paper has it
    const t = Math.min(1, Math.max(0, (now - t0) / 450)), to = dy * (1 - Math.pow(1 - t, 3));
    P.panBy(0, to - done); done = to;
    if (t < 1) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
function pumpPaper(anim) {
  // The paper redraws while the sheet moves over it (it draws only what the sheet leaves showing).
  const f = () => { P.schedule(); if (anim.playState === 'running' || anim.playState === 'pending') requestAnimationFrame(f); };
  requestAnimationFrame(f);
  anim.finished.then(() => P.schedule(), () => P.schedule());
}
async function enter() {
  if (playing || entering) return;
  entering = true;
  placeFsButton();
  await waitForTop();
  playing = true;
  entering = false;
  P.finishAppear();
  P.dropNotes();
  if (innerWidth < 960) slidePaper(92);   // the headline out from under the toolbar
  if (heroLayer) heroLayer.inert = true;
  root.style.overflow = 'hidden';
  body.classList.add('playing');
  body.classList.toggle('tool-lasso', S.tool === 'lasso');
  body.classList.toggle('tool-eraser', S.tool === 'eraser');
  const top = sheet.getBoundingClientRect().top;
  const dist = innerHeight - top + 80;
  if (sheetAnim) sheetAnim.cancel();
  if (reduced.matches) sheetAnim = sheet.animate([{ opacity: 1 }, { opacity: 0, transform: `translateY(${dist}px)` }], { duration: 250, easing: 'ease', fill: 'forwards' });
  else { const s = SHEET(); sheetAnim = sheet.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${dist}px)` }], { duration: s.duration, easing: s.easing, fill: 'forwards' }); }
  pumpPaper(sheetAnim);
  S.undo = []; S.redo = []; S.selection = [];
  sizeLive(); sizeInkLive();
  buildChrome();
  sheet.setAttribute('aria-hidden', 'true');
  sheet.inert = true;
  document.title = 'Notewheel: try it';
}
function leave() {
  if (!playing) return;
  playing = false;
  closeEditor(true);
  closeWheel(true);
  hideWheelTip();
  closeCallouts();
  hideActions();
  if (soonTipEl) { dismiss(soonTipEl); soonTipEl = null; }
  stopTextPlacing();
  if (S.ruler) { S.ruler.el.remove(); S.ruler = null; }
  S.selection = []; lassoPts = null; eraserAt = null; gesture = null;
  runLive();
  if (ui.drawer) { const d = ui.drawer; ui.drawer = null; dismiss(d); }
  for (const n of ui.all || []) dismiss(n);
  const layer = ui.layer;
  setTimeout(() => layer && layer.remove(), 300);
  ui = {};
  body.classList.remove('playing', 'tool-lasso', 'tool-eraser');
  live.style.cursor = '';
  // The sheet comes back; the paper fades back to the home composition.
  if (sheetAnim) {
    const a = sheetAnim;
    a.reverse();
    a.onfinish = () => { if (!playing && sheetAnim === a) { a.cancel(); sheetAnim = null; P.schedule(); } };
    pumpPaper(a);
  }
  sheet.removeAttribute('aria-hidden');
  sheet.inert = false;
  if (heroLayer) heroLayer.inert = false;
  document.title = 'Notewheel: your tools, at the tip';
  const paperEl = document.getElementById('paper');
  const swap = () => {
    P.resetView();
    P.layoutHero(false);
    S.undo = []; S.redo = []; S.clipboard = null;
    root.style.overflow = '';
    placeFsButton();
  };
  if (reduced.matches) { swap(); return; }
  const out = paperEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
  out.onfinish = () => {
    swap();
    out.cancel();
    paperEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  };
}
// The Home tab and the logo leave the playground instead of reloading.
for (const a of document.querySelectorAll('[data-home]')) {
  a.addEventListener('click', e => {
    if (playing) { e.preventDefault(); leave(); }
  });
}
// The sheet's own links stay usable; nothing here keeps state across reloads.
window.NotewheelPlayground = { enter, leave, get playing() { return playing; } };
})();
