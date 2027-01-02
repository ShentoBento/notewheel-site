// Notewheel site: the paper under the page.
//
// One dot-grid "paper" fills the window behind everything (canvas#paper), the objects on it (ink,
// text boxes, pictures) drawn into one transparent canvas in PAPER coordinates
// (`inkCanvas`), which the paper canvas lays over its dots. The glass (js/glass.js) reads
// `window.NotewheelPaper` every frame to bend the same dots and ink under its pills.
//
// Paper coordinates: CSS px at zoom 1, (0, 0) the ink canvas's top left. At zoom 1 and no scroll the
// window's top left sits at paper (padX, padY), so there's paper to see when zoomed out to `MIN_ZOOM`.
// On the home page the paper moves at 0.4 of the page's scroll (it lies under the site).
(() => {
'use strict';

const MIN_ZOOM = 1, MAX_ZOOM = 3;
const PARALLAX = 0.4;
const MAX_TEX = 4096;              // the ink canvas's longest side, in device px (a WebGL texture's safe size)
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const paperC = document.getElementById('paper');
if (!paperC) return;
const pctx = paperC.getContext('2d');
const inkCanvas = document.createElement('canvas');
const ictx = inkCanvas.getContext('2d');

// ---------- Colors ----------
function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
function isDark() {
  const t = document.documentElement.getAttribute('data-theme');
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}
const TOKENS = {
  ink: d => d ? '#F2F2F7' : '#1D1D1F',
  muted: d => d ? '#98989D' : '#6E6E73',
  gold: d => d ? '#FFCC29' : '#F5B500',
  accent: d => d ? '#0A84FF' : '#007AFF',
};
// The app's ink palette's black reads white in dark mode, as the app shows it.
function color(c, dark) {
  if (TOKENS[c]) return TOKENS[c](dark);
  if (dark && (c === '#1F1F21' || c === '#1C1C1E')) return '#F2F2F7';
  return c;
}

// ---------- The view ----------
const view = {
  W: 0, H: 0, dpr: 1,
  PW: 0, PH: 0, padX: 0, padY: 0,
  ox: 0, oy: 0,          // paper (0, 0) in the window at no scroll
  scroll: 0,             // the page's scroll, for the parallax
  parallax: true,
};

const P = window.NotewheelPaper = {
  paperColor: '#FBF8F2', dotColor: '#C4CAD3', dotSpacing: 22, dotRadius: 1.3,
  offsetX: 0, offsetY: 0, scale: 1,
  inkCanvas, inkScale: 1, inkVersion: 0, inkDirty: null,
  dark: false,
  occluders() { return occluders(); },
  // ---- the site's own, not glass's ----
  objects: [],
  view,
  edited: false,           // the visitor changed the composition: no relayout on resize
  MIN_ZOOM, MAX_ZOOM, FONT,
  color: c => color(c, P.dark),
  listeners: new Set(),    // called after every view change: f()
};

let sheetEl = null;        // what covers the paper on the home page
P.setSheet = el => { sheetEl = el; };
function occluders() {
  if (!sheetEl) return [];
  const r = sheetEl.getBoundingClientRect();
  if (r.top >= view.H || r.height <= 0) return [];
  return [{ x: r.left, y: r.top, width: r.width, height: r.height, radii: [34, 34, 0, 0] }];
}

// Getters of scrollY (glass.js's contract), so they are current whenever glass draws.
delete P.offsetX; delete P.offsetY;
Object.defineProperty(P, 'offsetX', { enumerable: true, get: () => view.ox });
Object.defineProperty(P, 'offsetY', { enumerable: true, get: () => view.oy - lift() });
function updateOffsets() { view.scroll = window.scrollY; }

P.toPaper = (x, y) => ({ x: (x - P.offsetX) / P.scale, y: (y - P.offsetY) / P.scale });
P.toView = (x, y) => ({ x: P.offsetX + x * P.scale, y: P.offsetY + y * P.scale });

function clampView() {
  const s = P.scale;
  const minX = view.W - view.PW * s, minY = view.H - view.PH * s;
  view.ox = Math.min(0, Math.max(minX, view.ox));
  view.oy = Math.min(0, Math.max(minY, view.oy));
}
function viewChanged() {
  updateOffsets();
  schedule();
  for (const f of P.listeners) f();
}

// The paper is drawn once, as tall as it can ever show, and a scroll only moves the picture: no drawing, and nothing to
// flash while a phone browser's bars come and go. `lift`: how far, on whole device pixels, so its words stay crisp.
const lift = () => { const d = view.dpr || 1; return view.parallax ? Math.round(Math.max(0, window.scrollY) * PARALLAX * d) / d : 0; };
P.lift = lift;
P.setScroll = () => {
  paperC.style.transform = `translate3d(0, ${-lift()}px, 0)`;
  updateOffsets();
  for (const f of P.listeners) f();
  if (window.NotewheelGlass) window.NotewheelGlass.invalidate();
};
P.setParallax = on => { view.parallax = on; viewChanged(); };
P.zoomTo = (s, cx, cy) => {
  s = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, s));
  if (cx == null) { cx = view.W / 2; cy = view.H / 2; }
  const p = P.toPaper(cx, cy);
  P.scale = s;
  view.ox = cx - p.x * s;
  view.oy = cy - p.y * s + (view.parallax ? Math.max(0, window.scrollY) * PARALLAX : 0);
  clampView();
  viewChanged();
  sharpenLater();
};
P.panBy = (dx, dy) => { view.ox += dx; view.oy += dy; clampView(); viewChanged(); };
P.resetView = () => {
  P.scale = 1;
  view.ox = -view.padX; view.oy = -view.padY;
  viewChanged();
  sharpenLater();
};

// ---------- Sizes ----------
// On a phone or an iPad the window grows and shrinks as the browser's bars slide. The paper takes the tallest it can be, and
// keeps it until the width changes.
const touch = matchMedia('(pointer: coarse)');
function tallest(W) {
  const H = window.innerHeight; if (!touch.matches) return H;
  const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), full = W === a ? b : W === b ? a : 0;
  return Math.max(H, full, W === view.W ? view.H : 0);
}
function size() {
  const W = document.documentElement.clientWidth, H = tallest(W);
  const dpr = Math.min(window.devicePixelRatio || 1, W < 1000 ? 3 : 2);
  const changed = W !== view.W || H !== view.H || dpr !== view.dpr;
  if (!changed && paperC.width) return false;
  // Keep the paper point at the window's middle in the middle.
  const mid = view.W ? P.toPaper(view.W / 2, view.H / 2) : null;
  const oldPad = { x: view.padX, y: view.padY };
  view.W = W; view.H = H; view.dpr = dpr;
  paperC.width = Math.round(W * dpr); paperC.height = Math.round(H * dpr);
  paperC.style.width = W + 'px'; paperC.style.height = H + 'px';
  view.PW = Math.ceil(W / MIN_ZOOM); view.PH = Math.ceil(H / MIN_ZOOM);
  view.padX = Math.round((view.PW - W) / 2); view.padY = Math.round((view.PH - H) / 2);
  // Objects keep their place relative to the window's top left.
  const dx = view.padX - oldPad.x, dy = view.padY - oldPad.y;
  if (mid && (dx || dy)) for (const o of P.objects) { o.x += dx; o.y += dy; }
  if (P.scale === 1 || !mid) { view.ox = -view.padX; view.oy = -view.padY; }
  else { view.ox = W / 2 - (mid.x + dx) * P.scale; view.oy = H / 2 - (mid.y + dy) * P.scale; clampView(); }
  sizeInk();
  updateOffsets();
  return true;
}
function sizeInk() {
  const want = view.dpr * Math.max(1, P.scale);
  const s = Math.max(1, Math.min(want, MAX_TEX / view.PW, MAX_TEX / view.PH));
  const iw = Math.round(view.PW * s), ih = Math.round(view.PH * s);
  if (inkCanvas.width !== iw || inkCanvas.height !== ih) { inkCanvas.width = iw; inkCanvas.height = ih; }
  P.inkScale = iw / view.PW;
  inkAll = true;
}
let sharpenTimer = 0;
function sharpenLater() {
  clearTimeout(sharpenTimer);
  sharpenTimer = setTimeout(() => {
    const before = P.inkScale;
    sizeInk();
    if (P.inkScale === before) inkAll = false; else schedule();
  }, 180);
}

// ---------- Drawing the objects ----------
function fontOf(o) { return `${o.weight || 400} ${o.size}px ${FONT}`; }

// Words wrapped to `o.w` (a text box's lines), cached on the object till its text, size or width change.
function lines(o, ctx = ictx) {
  const key = o.text + '|' + o.size + '|' + o.weight + '|' + Math.round(o.w);
  if (o._lk === key) return o._lines;
  ctx.save();
  ctx.font = fontOf(o);
  if ('letterSpacing' in ctx) ctx.letterSpacing = (o.tracking || 0) * o.size + 'px';
  const out = [];
  for (const para of String(o.text).split('\n')) {
    const words = para.split(/(\s+)/);
    let line = '';
    for (const w of words) {
      const t = line + w;
      if (line && ctx.measureText(t.trimEnd()).width > o.w + Math.max(0.5, o.size * 0.1) && w.trim()) { out.push(line.trimEnd()); line = w.trimStart(); }
      else line = t;
    }
    out.push(line.trimEnd());
  }
  const widths = out.map(l => ctx.measureText(l).width);
  ctx.restore();
  o._lk = key; o._lines = out; o._widths = widths;
  return out;
}
P.textLayout = o => { const l = lines(o); return { lines: l, widths: o._widths, lineHeight: o.size * (o.leading || 1.18) }; };
P.fitText = o => { const l = lines(o); o.h = Math.max(o.size * (o.leading || 1.18), l.length * o.size * (o.leading || 1.18)); };

// A stroke's line: `pts` [[x, y, w], …] relative to its box at its base size (bw x bh), drawn at its
// box's size: the ink keeps its width, the points stretch.
function strokeXY(o) {
  const sx = o.w / (o.bw || 1), sy = o.h / (o.bh || 1);
  return (p) => [o.x + p[0] * sx, o.y + p[1] * sy];
}
function drawInk(ctx, o, alpha) {
  const at = strokeXY(o);
  const c = color(o.color, P.dark);
  const prog = o._prog == null ? 1 : o._prog;  // drawing on: how much of it shows
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = c; ctx.fillStyle = c;
  if (o.tool === 'highlighter') {
    ctx.globalAlpha = alpha * (P.dark ? 0.42 : 0.34);
    ctx.lineCap = 'butt';
    if (!P.dark) ctx.globalCompositeOperation = 'multiply';
  } else if (o.tool === 'pencil') {
    ctx.globalAlpha = alpha * 0.82;
  } else ctx.globalAlpha = alpha;
  let total = 0;
  for (const line of o.lines) total += line.length;
  let budget = Math.max(1, Math.round(total * prog));
  for (const line of o.lines) {
    if (budget <= 0) break;
    const n = Math.min(line.length, budget);
    budget -= line.length;
    const p = line.slice(0, n).map(q => { const [x, y] = at(q); return [x, y, q[2] || o.width]; });
    if (p.length === 1 || (p.length === 2 && Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) < 0.5)) {
      ctx.beginPath(); ctx.arc(p[0][0], p[0][1], p[0][2] / 2, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (o.tool === 'highlighter') {
      ctx.lineWidth = o.width;
      ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
      ctx.stroke();
      continue;
    }
    penSegments(ctx, p, 1, inkClip);
  }
  ctx.restore();
}

// Quadratic midpoints, a width per segment (pressure). Draws segments `from`… to the end, skipping any
// outside `clip` (paper rect): a live stroke redraws only its new stretch, never all of it.
let inkClip = null;
function penSegments(ctx, p, from, clip) {
  for (let i = Math.max(1, from); i < p.length; i++) {
    const a = p[i - 1], b = p[i], z = i > 1 ? p[i - 2] : a;
    if (clip) {
      const r = Math.max(a[2], b[2]);
      const x0 = Math.min(z[0], a[0], b[0]) - r, x1 = Math.max(z[0], a[0], b[0]) + r;
      const y0 = Math.min(z[1], a[1], b[1]) - r, y1 = Math.max(z[1], a[1], b[1]) + r;
      if (x1 < clip.x || y1 < clip.y || x0 > clip.x + clip.w || y0 > clip.y + clip.h) continue;
    }
    ctx.lineWidth = b[2];
    ctx.beginPath();
    if (i === 1) { ctx.moveTo(a[0], a[1]); ctx.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
    else {
      ctx.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2);
      ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    ctx.stroke();
  }
  if (p.length > 1) {
    const a = p[p.length - 2], b = p[p.length - 1];
    ctx.lineWidth = b[2];
    ctx.beginPath(); ctx.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
}
P.penSegments = penSegments;

function drawText(ctx, o, alpha) {
  const l = lines(o, ctx);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = fontOf(o);
  if ('letterSpacing' in ctx) ctx.letterSpacing = (o.tracking || 0) * o.size + 'px';
  ctx.fillStyle = color(o.color, P.dark);
  ctx.textBaseline = 'alphabetic';
  const lh = o.size * (o.leading || 1.18);
  const asc = o.size * 0.95;
  l.forEach((line, i) => {
    let x = o.x;
    const w = o._widths[i];
    if (o.align === 'center') x = o.x + (o.w - w) / 2;
    else if (o.align === 'right') x = o.x + o.w - w;
    ctx.fillText(line, x, o.y + i * lh + (lh - o.size) / 2 + asc * 0.86);
  });
  ctx.restore();
}

const images = new Map();   // src -> HTMLImageElement
function image(src) {
  let im = images.get(src);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.onload = () => { P.invalidate(null); };
    im.src = src;
    images.set(src, im);
  }
  return im;
}
P.image = image;
// Every rounded shape on a canvas is Apple's continuous corner (js/corners.js), as a Path2D at (x, y).
function contPath(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  const C = window.NotewheelCorners, p = new Path2D();
  if (C && C.path) p.addPath(new Path2D(C.path(w, h, r)), new DOMMatrix([1, 0, 0, 1, x, y]));
  else p.rect(x, y, w, h);
  return p;
}
P.contPath = contPath;
function drawImage(ctx, o, alpha) {
  const im = image(o.src);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (o.frame) {
    // A white photo print: a border, a deeper bottom, a soft shadow on the paper.
    const b = Math.max(4, Math.min(o.w, o.h) * 0.06);
    ctx.save();
    ctx.shadowColor = P.dark ? 'rgba(0,0,0,0.6)' : 'rgba(40,30,10,0.18)';
    ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
    ctx.fillStyle = P.dark ? '#EDEDED' : '#FFFFFF';
    ctx.fill(contPath(o.x, o.y, o.w, o.h, 2));
    ctx.restore();
    const iw = o.w - 2 * b, ih = o.h - b - o.h * 0.2;
    if (im.complete && im.naturalWidth) {
      ctx.save();
      ctx.clip(contPath(o.x + b, o.y + b, iw, ih, 1));
      const k = Math.max(iw / im.naturalWidth, ih / im.naturalHeight);
      const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
      ctx.drawImage(im, o.x + b + (iw - dw) / 2, o.y + b + (ih - dh) / 2, dw, dh);
      ctx.restore();
    }
    if (o.caption) {
      ctx.fillStyle = '#3A3A3C';
      ctx.font = `500 ${Math.round(o.h * 0.075)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(o.caption, o.x + o.w / 2, o.y + o.h - o.h * 0.07);
    }
  } else if (im.complete && im.naturalWidth) {
    ctx.drawImage(im, o.x, o.y, o.w, o.h);
  } else {
    ctx.fillStyle = P.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(o.x, o.y, o.w, o.h);
  }
  ctx.restore();
}

const DRAW = { ink: drawInk, text: drawText, image: drawImage };
P.drawObject = (ctx, o) => {
  const a = o._alpha == null ? 1 : o._alpha;
  if (a <= 0) return;
  const f = DRAW[o.type];
  if (f) f(ctx, o, a);
};

// What an object covers on the paper, its ink's width and shadows included.
P.bounds = o => {
  if (o._bb) {   // a stroke being drawn: its points are absolute; its box grows as it goes
    const b = o._bb, pad = (o.width || 3) * 0.8 + 3;
    return { x: b.x0 - pad, y: b.y0 - pad, w: b.x1 - b.x0 + 2 * pad, h: b.y1 - b.y0 + 2 * pad };
  }
  let pad = 2;
  if (o.type === 'ink') pad += (o.width || 3) / 2 + 1;
  else if (o.type === 'image' && o.frame) pad += 22;
  else if (o.type === 'text') pad += o.size * 0.3;
  return { x: o.x - pad, y: o.y - pad, w: o.w + 2 * pad, h: o.h + 2 * pad };
};

// ---------- Rendering ----------
let inkAll = true;
let dirty = null;           // the paper rect to redraw in the ink canvas
let frame = 0;
function union(a, b) {
  if (!a) return b && { ...b };
  if (!b) return a;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}
P.union = union;
function hits(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
P.invalidate = rect => {
  if (!rect) inkAll = true;
  else dirty = union(dirty, rect);
  schedule();
};
P.invalidateObject = o => P.invalidate(P.bounds(o));
function schedule() { if (!frame) frame = requestAnimationFrame(render); }
P.schedule = schedule;

function renderInk() {
  let rect = null, dev = null;
  const s = P.inkScale;
  if (inkAll) {
    ictx.setTransform(1, 0, 0, 1, 0, 0);
    ictx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
  } else if (dirty) {
    // Cleared and clipped on whole device pixels. At a zoom the ink's scale isn't whole, and a clear or a
    // clip on a fractional edge leaves a pale row half cleared, half redrawn: on the iPad (12-12) every
    // frame of a stroke left one across all the ink under it.
    const x0 = Math.max(0, Math.floor((dirty.x - 1) * s)), y0 = Math.max(0, Math.floor((dirty.y - 1) * s));
    const x1 = Math.min(inkCanvas.width, Math.ceil((dirty.x + dirty.w + 2) * s));
    const y1 = Math.min(inkCanvas.height, Math.ceil((dirty.y + dirty.h + 2) * s));
    if (x1 <= x0 || y1 <= y0) { dirty = null; return; }
    dev = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    rect = { x: x0 / s, y: y0 / s, w: dev.w / s, h: dev.h / s };
    ictx.setTransform(1, 0, 0, 1, 0, 0);
    ictx.clearRect(dev.x, dev.y, dev.w, dev.h);
  } else return;
  ictx.save();
  if (dev) { ictx.setTransform(1, 0, 0, 1, 0, 0); ictx.beginPath(); ictx.rect(dev.x, dev.y, dev.w, dev.h); ictx.clip(); }
  ictx.setTransform(s, 0, 0, s, 0, 0);
  inkClip = rect;
  for (const o of P.objects) if (!rect || hits(P.bounds(o), rect)) P.drawObject(ictx, o);
  inkClip = null;
  ictx.restore();
  P.inkDirty = inkAll ? null : { x: rect.x, y: rect.y, width: rect.w, height: rect.h };
  P.inkVersion++;
  inkAll = false; dirty = null;
}

let dotTile = null, dotKey = '';
function dotPattern() {
  // One dot in a tile drawn at the device's resolution for this zoom; the pattern is moved to the paper.
  const step = P.dotSpacing * P.scale * view.dpr;
  const res = Math.max(8, Math.round(step));
  const key = res + '|' + P.dotColor + '|' + P.dotRadius + '|' + P.scale;
  if (key !== dotKey) {
    dotKey = key;
    dotTile = document.createElement('canvas');
    dotTile.width = dotTile.height = res;
    const g = dotTile.getContext('2d');
    g.fillStyle = P.dotColor;
    g.beginPath();
    g.arc(res / 2, res / 2, Math.max(0.6, P.dotRadius * P.scale * view.dpr * (res / step)), 0, Math.PI * 2);
    g.fill();
    dotTile._pat = pctx.createPattern(dotTile, 'repeat');
  }
  const pat = dotTile._pat;
  const k = step / dotTile.width;
  const half = step / 2;
  if (pat.setTransform) pat.setTransform(new DOMMatrix([k, 0, 0, k, view.ox * view.dpr - half, view.oy * view.dpr - half]));
  return pat;
}

function render() {
  frame = 0;
  renderInk();
  const d = view.dpr, w = paperC.width, h = paperC.height;
  pctx.setTransform(1, 0, 0, 1, 0, 0);
  pctx.fillStyle = P.paperColor; pctx.fillRect(0, 0, w, h);
  pctx.fillStyle = dotPattern(); pctx.fillRect(0, 0, w, h);
  pctx.imageSmoothingQuality = 'high';
  pctx.drawImage(inkCanvas, view.ox * d, view.oy * d, view.PW * P.scale * d, view.PH * P.scale * d);
  for (const f of afterRender) f();
  if (window.NotewheelGlass) window.NotewheelGlass.invalidate();
}
const afterRender = new Set();
P.afterRender = afterRender;

// ---------- Theme ----------
function readTheme() {
  P.dark = isDark();
  P.paperColor = cssVar('--paper', P.dark ? '#141416' : '#FBF8F2');
  P.dotColor = cssVar('--paper-dot', P.dark ? '#3A3D44' : '#C4CAD3');
  dotKey = '';
  P.invalidate(null);
}
P.readTheme = readTheme;
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);
new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

// ---------- The hero ----------
// Hand-made ink: polylines from cubic curves, a little width change along them as a pen would leave.
function cubic(p0, p1, p2, p3, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
              u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
  }
  return out;
}
// A path in a tiny SVG-like language: [['M', x, y], ['C', x1, y1, x2, y2, x, y], ['L', x, y]], one line each 'M'.
function handLines(cmds, scale, width) {
  const linesOut = [];
  let cur = null, at = [0, 0];
  for (const c of cmds) {
    if (c[0] === 'M') { cur = [[c[1] * scale, c[2] * scale]]; linesOut.push(cur); at = [c[1], c[2]]; }
    else if (c[0] === 'L') { const n = 6; for (let i = 1; i <= n; i++) cur.push([(at[0] + (c[1] - at[0]) * i / n) * scale, (at[1] + (c[2] - at[1]) * i / n) * scale]); at = [c[1], c[2]]; }
    else if (c[0] === 'C') {
      const seg = cubic(at, [c[1], c[2]], [c[3], c[4]], [c[5], c[6]], 14);
      for (let i = 1; i < seg.length; i++) cur.push([seg[i][0] * scale, seg[i][1] * scale]);
      at = [c[5], c[6]];
    }
  }
  // Width: full in the middle of each line, a touch thinner at its ends.
  return linesOut.map(l => l.map((p, i) => {
    const t = l.length < 2 ? 0.5 : i / (l.length - 1);
    return [p[0], p[1], width * (0.78 + 0.32 * Math.sin(Math.PI * Math.min(1, t * 1.15)))];
  }));
}
function inkObject(linesIn, colorName, width, extra) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of linesIn) for (const p of l) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  return Object.assign({
    type: 'ink', tool: 'pen', color: colorName, width,
    x: x0, y: y0, w, h, bw: w, bh: h,
    lines: linesIn.map(l => l.map(p => [p[0] - x0, p[1] - y0, p[2] == null ? width : p[2]])),
  }, extra || {});
}
P.inkObject = inkObject;
const shift = (linesIn, dx, dy) => linesIn.map(l => l.map(p => [p[0] + dx, p[1] + dy, p[2]]));

// "try it", in a hand: baseline at y 20, x-height 11.
const TRY_IT = [
  ['M', 4, 1], ['C', 4, 7, 3.4, 14, 4.6, 19], ['C', 5.6, 21.2, 8, 20.8, 9.4, 18.6],
  ['M', 0.4, 7.6], ['C', 3, 7.2, 6.5, 7, 9.2, 6.8],
  ['M', 12.4, 9.4], ['C', 12.8, 13, 12.7, 16.5, 12.4, 20],
  ['M', 12.6, 13.6], ['C', 14, 10.4, 16.4, 8.8, 19, 9.6],
  ['M', 21.4, 9.4], ['C', 21.2, 14.4, 22.6, 17.8, 25.6, 17.2], ['C', 28, 16.6, 28.6, 12.6, 28.8, 9.4],
  ['C', 28.9, 16, 29, 22.8, 27.4, 27], ['C', 26, 30.4, 21.8, 30.6, 21, 27.4],
  ['M', 37.2, 10], ['C', 37.3, 13.6, 37, 17, 37.6, 20],
  ['M', 37.4, 4.4], ['L', 37.7, 5.2],
  ['M', 44, 1.6], ['C', 44, 7.6, 43.4, 14.4, 44.8, 19], ['C', 45.8, 21.2, 48.2, 20.8, 49.6, 18.6],
  ['M', 40.4, 7.8], ['C', 43, 7.4, 46.4, 7.2, 49.2, 7],
];
// The visible paper band at load (window coordinates), less the nav and the sheet.
function band() {
  const hero = document.getElementById('hero');
  const sheetTop = hero ? hero.getBoundingClientRect().height : view.H * 0.8;
  const navBottom = 64;
  return { top: navBottom + 8, bottom: sheetTop - 24, W: view.W, H: view.H, sheetTop };
}
P.band = band;

function text(t, x, y, w, size, weight, colorName, align, extra) {
  const o = Object.assign({ type: 'text', text: t, x, y, w, size, weight, color: colorName, align: align || 'left', leading: 1.12, tracking: size > 30 ? -0.022 : -0.01 }, extra || {});
  P.fitText(o);
  // Balanced lines (no orphan word): the narrowest width that keeps the line count.
  const n = P.textLayout(o).lines.length;
  if (n > 1) {
    const full = o.w, cx = o.x + o.w / 2;
    let lo = full / n, hi = full;
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      o.w = mid; o._lk = null;
      if (P.textLayout(o).lines.length > n) lo = mid; else hi = mid;
    }
    o.w = Math.ceil(hi); o._lk = null;
    if (o.align === 'center') o.x = cx - o.w / 2;
    P.fitText(o);
  }
  // The box hugs its words.
  const l = P.textLayout(o);
  const most = Math.ceil(Math.max(...l.widths)) + 2;
  if (most < o.w) {
    if (o.align === 'center') o.x += (o.w - most) / 2;
    else if (o.align === 'right') o.x += o.w - most;
    o.w = most;
    o._lk = null;
    P.fitText(o);
  }
  return o;
}

// The hero: a large headline and its subhead on the paper, the iPad beside them (under them when the
// window is narrow), cut off by the sheet, and an inked "try it" with an arrow to the full-screen button at
// the top right, under the tabs (the user, 2026-12-31). The words and the ink are drawn with
// the paper; the iPad and the Join button are page elements over the paper (#hero-layer), placed here too.
const TRY_TOP = 72;                                   // the full-screen button's top, 16 under the tabs
const IPAD = { ratio: 1355 / 1319, wheel: 0.565 };    // the picture's shape, and where the tool wheel is across it
P.TRY_TOP = TRY_TOP;
function layoutHero() {
    const b = band(), W = b.W, phone = W < 600, stacked = W < 960;
    const hs = phone ? 46 : stacked ? 60 : Math.min(104, Math.max(56, W * 0.06));
    const L = phone ? 24 : Math.max(32, W * 0.07);
    const C = [W - 24 - 22, TRY_TOP + 22];            // the button's middle
    const tw = stacked ? C[0] - 22 - 12 - L : hs * 7.6;
    const head = text('Your tools, at the tip.', L, 0, tw, hs, 700, 'ink', 'left', { leading: 1.04 });
    const sub = text('A note-taking app for iPad. Squeeze or hold your pencil, and your tools open around it.', L, 0,
      stacked ? Math.min(W - L - 24 - 60, 480) : Math.min(W * 0.34, 480), phone ? 18 : 21, 400, 'muted', 'left', { leading: 1.3 });
    const block = head.h + 18 + sub.h + 26 + 48;
    head.y = stacked ? b.top + 10 : b.top + Math.max(8, (b.bottom - b.top - block) * 0.42);
    sub.y = head.y + head.h + 18;
    head.appear = { at: 0.1, dur: 0.6 }; sub.appear = { at: 0.3, dur: 0.6 };
    placeHeroLayer(W, b.sheetTop, L, sub.y + sub.h + 26, stacked);

    // "try it": left of the button with the arrow running right, or under it with the arrow up when stacked.
    const k = stacked ? 1.05 : 1.35, TW = 50 * k, TH = 31 * k, HEAD_GAP = 10;
    let tx, ty, s0, p1, p2, end;
    if (stacked) {
      tx = Math.min(C[0] - TW / 2, W - 16 - TW); ty = C[1] + 22 + HEAD_GAP + 34;
      s0 = [C[0] + 2, ty - 6]; end = [C[0], C[1] + 22 + HEAD_GAP];
      p1 = [s0[0] - 5, s0[1] - 9]; p2 = [end[0] - 3, end[1] + 11];
    } else {
      tx = C[0] - 22 - HEAD_GAP - 62 - TW; ty = C[1] - TH * 0.42;
      s0 = [tx + TW + 10, C[1] + 7]; end = [C[0] - 22 - HEAD_GAP, C[1] + 1];
      p1 = [s0[0] + 15, s0[1] + 7]; p2 = [end[0] - 18, end[1] + 5];
    }
    const tryIt = inkObject(shift(handLines(TRY_IT, k, 2.6), tx, ty), 'ink', 2.6, { note: true, appear: { at: 0.9, dur: 0.7, draw: true } });
    const arrow = handLines([['M', s0[0], s0[1]], ['C', p1[0], p1[1], p2[0], p2[1], end[0], end[1]]], 1, 2.8);
    // Its head: two short strokes back along the end's direction.
    const ang = Math.atan2(end[1] - p2[1], end[0] - p2[0]), hl = stacked ? 9 : 12;
    const h1 = [end[0] - hl * Math.cos(ang - 0.55), end[1] - hl * Math.sin(ang - 0.55)];
    const h2 = [end[0] - hl * Math.cos(ang + 0.55), end[1] - hl * Math.sin(ang + 0.55)];
    const head2 = handLines([['M', h1[0], h1[1]], ['L', end[0], end[1]], ['L', h2[0], h2[1]]], 1, 2.8);
    const arrowObj = inkObject(arrow.concat(head2), 'ink', 2.8, { note: true, appear: { at: 1.5, dur: 0.5, draw: true } });
    return [head, sub, tryIt, arrowObj];
}
function placeHeroLayer(W, sheetTop, L, y, stacked) {
  const go = document.getElementById('hero-go'), pad = document.getElementById('hero-ipad');
  if (!go || !pad) return;
  go.style.left = L + 'px'; go.style.top = y + 'px';
  go.style.maxWidth = (stacked ? W - L - 16 : W * 0.38) + 'px';
  // As large as leaves the tool wheel clear of the sheet (it ends 0.62 down the picture).
  const top = stacked ? y + 48 + 24 : sheetTop < 540 ? 124 : 104,   // a short window's smaller iPad: under the note
    most = (sheetTop - top) / 0.62 * IPAD.ratio;
  const w = Math.max(stacked ? 320 : 480, Math.min(W * (stacked ? 1.5 : 0.62), most));
  pad.style.width = w + 'px'; pad.style.top = top + 'px';
  const left = stacked ? W * 0.6 - w * IPAD.wheel : W - w * 0.96, shade = document.getElementById('hero-shade');
  pad.style.left = left + 'px';
  if (shade) { shade.style.width = w * 1.35424 + 'px'; shade.style.left = left - w * 0.17712 + 'px'; shade.style.top = top - w / IPAD.ratio * 0.14832 + 'px'; }
}
// The "try it" note goes as the paper opens: it points at a button that isn't there then.
P.dropNotes = () => {
  const notes = P.objects.filter(o => o.note), t0 = performance.now();
  if (!notes.length) return;
  const f = now => {
    const a = reduced.matches ? 0 : Math.max(0, 1 - (now - t0) / 220);
    for (const o of notes) { o._alpha = a; P.invalidateObject(o); }
    if (a > 0) { requestAnimationFrame(f); return; }
    P.objects = P.objects.filter(o => !o.note);
  };
  requestAnimationFrame(f);
};

let nextId = 1;
P.newId = () => nextId++;
let appearStart = 0;
P.layoutHero = (animate) => {
  let objs = layoutHero();
  for (const o of objs) {
    o.id = nextId++;
    o.x += view.padX; o.y += view.padY;
    if (o.type === 'ink') { /* lines are relative to x, y already */ }
  }
  P.objects = objs;
  P.edited = false;
  if (animate) startAppear(); else for (const o of objs) { delete o.appear; o._alpha = 1; o._prog = null; o._t = null; }
  P.invalidate(null);
};

// ---------- The first appearance ----------
let appearFrame = 0;
function startAppear() {
  appearStart = performance.now();
  for (const o of P.objects) if (o.appear) step(o, 0);
  cancelAnimationFrame(appearFrame);
  appearFrame = requestAnimationFrame(tick);
}
function ease(t) { return 1 - Math.pow(1 - t, 3); }
function step(o, t) {
  const a = o.appear;
  const f = Math.max(0, Math.min(1, (t - a.at) / a.dur));
  if (a.draw && !reduced.matches) { o._prog = ease(f); o._alpha = f > 0 ? 1 : 0; }
  else o._alpha = ease(f);
  return f >= 1;
}
function tick(now) {
  const t = (now - appearStart) / 1000;
  let live = false;
  for (const o of P.objects) {
    if (!o.appear) continue;
    const done = step(o, t);
    P.invalidateObject(o);
    if (done) { delete o.appear; o._prog = null; o._t = null; o._alpha = 1; }
    else live = true;
  }
  if (live) appearFrame = requestAnimationFrame(tick);
}
P.finishAppear = () => {
  cancelAnimationFrame(appearFrame);
  for (const o of P.objects) if (o.appear) { delete o.appear; o._prog = null; o._t = null; o._alpha = 1; }
  P.invalidate(null);
};

// ---------- Snapshots (undo, reset) ----------
P.snapshot = () => JSON.stringify(P.objects, (k, v) => (k[0] === '_' || k === 'appear') ? undefined : v);
P.restore = s => { P.objects = JSON.parse(s); for (const o of P.objects) nextId = Math.max(nextId, o.id + 1); P.invalidate(null); };

// ---------- Start ----------
// Drawn again in the same turn: a canvas given a new size is blank until it is.
let heroW = 0;
function holdHero() {   // the sheet stays where it is while the bars slide
  const hero = document.getElementById('hero'), W = document.documentElement.clientWidth; if (!hero || !touch.matches || W === heroW) return;
  heroW = W; hero.style.height = ''; hero.style.height = hero.getBoundingClientRect().height + 'px';
}
addEventListener('resize', () => {
  holdHero();
  if (!size()) return;
  if (!P.edited) { const animating = P.objects.some(o => o.appear); P.layoutHero(false); if (animating) P.finishAppear(); }
  P.invalidate(null); P.setScroll();
  cancelAnimationFrame(frame); render();
});
P.start = () => {
  holdHero(); size();
  readTheme();
  P.layoutHero(true);
  viewChanged();
};
})();
