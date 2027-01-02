// Notewheel site: the demo's paper, an infinite note. Objects in millimeters from its origin, drawn as the app draws them: even ink,
// the highlighter's flat nib under the ink, pencil grain, shapes, text and pictures. Also what acts on
// them without any UI: hit tests, the eraser's cuts, hold-to-perfect's shapes, undo.
// Every object keeps its geometry as points `p`, so moving, turning and stretching are one matrix.
(() => {
'use strict';
const TAU = Math.PI * 2;
// view: points per millimeter, and where the origin is. unit: points per millimeter at 100%.
const D = window.NotewheelDemo = { objects: [], view: { s: 6, x: 0, y: 0 }, unit: 6 };
D.paper = { color: '#fff', dot: '#ccc', gap: 3.3, r: 0.2 };

// ---------- The note ----------
D.loadNote = objects => { D.objects = objects; past.length = future.length = 0; };

// ---------- Undo: each step keeps the list as it was. An edited object is always a new one ----------
// A step: the objects (o) and, while the lasso is in hand, what was selected (s). Selecting is a step of its own.
const past = [], future = [];
const snap = () => ({ o: D.objects, s: D.selNow ? D.selNow() : null });
const same = (a, b) => (a ? a.length : 0) === (b ? b.length : 0) && (!a || a.every((o, i) => o === b[i]));
const differs = t => t.o !== D.objects || (D.tool.k === 'lasso' && !same(t.s, D.selNow()));
const told = () => D.changed && D.changed();
D.keep = () => { past.push(snap()); if (past.length > 200) past.shift(); future.length = 0; D.objects = D.objects.slice(); told(); };
D.keepSel = () => { past.push(snap()); if (past.length > 200) past.shift(); future.length = 0; told(); };
const swap = (from, to) => { while (from.length) { const now = snap(), t = from.pop(); if (!differs(t)) continue; to.push(now); D.objects = t.o; told(); return t; } told(); return null; };
D.undo = () => swap(past, future);
D.redo = () => swap(future, past);
D.drop = () => { if (past.length) { D.objects = past.pop().o; told(); } };   // a step that did nothing
D.canUndo = () => past.some(differs);
D.canRedo = () => future.some(differs);

// ---------- Paths ----------
// Centripetal Catmull-Rom through the points, as cubic Béziers.
function smooth(path, p) {
  const n = p.length / 2;
  path.moveTo(p[0], p[1]);
  if (n === 1) { path.lineTo(p[0] + 0.001, p[1]); return; }
  if (n === 2) { path.lineTo(p[2], p[3]); return; }
  for (let i = 0; i < n - 1; i++) {
    const a = Math.max(i - 1, 0) * 2, b = i * 2, c = b + 2, d = Math.min(i + 2, n - 1) * 2;
    const t1 = Math.sqrt(Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1])), t2 = Math.sqrt(Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1])), t3 = Math.sqrt(Math.hypot(p[d] - p[c], p[d + 1] - p[c + 1]));
    const q = [0, 0, 0, 0];
    for (const k of [0, 1]) {
      q[k] = t1 > 1e-4 ? (t1 * t1 * p[c + k] - t2 * t2 * p[a + k] + (2 * t1 * t1 + 3 * t1 * t2 + t2 * t2) * p[b + k]) / (3 * t1 * (t1 + t2)) : p[b + k];
      q[2 + k] = t3 > 1e-4 ? (t3 * t3 * p[b + k] - t2 * t2 * p[d + k] + (2 * t3 * t3 + 3 * t3 * t2 + t2 * t2) * p[c + k]) / (3 * t3 * (t3 + t2)) : p[c + k];
    }
    path.bezierCurveTo(q[0], q[1], q[2], q[3], p[c], p[c + 1]);
  }
}
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = [];
  for (const dir of [pts, pts.slice().reverse()]) {
    const from = h.length;
    for (const q of dir) { while (h.length - from >= 2 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); }
    h.pop();
  }
  return h;
}
// Corners cut twice: a swept nib follows a curve, not a polyline.
function dense(p) {
  for (let k = 0; k < 2 && p.length > 4 && p.length < 4000; k++) { const q = [p[0], p[1]]; for (let i = 0; i < p.length - 2; i += 2) q.push(p[i] * 0.75 + p[i + 2] * 0.25, p[i + 1] * 0.75 + p[i + 3] * 0.25, p[i] * 0.25 + p[i + 2] * 0.75, p[i + 1] * 0.25 + p[i + 3] * 0.75); q.push(p[p.length - 2], p[p.length - 1]); p = q; }
  return p;
}
// The highlighter: a flat nib held upright, `w` tall and .22 w thick, its tips rounded, swept along the stroke.
// The calligraphy pen: the same, its nib held at 38 degrees and a third as thick as long.
function swept(path, raw, w, thin = 0.22, turn = 0) {
  const p = dense(raw), hx = w * thin / 2, hy = w / 2, r = hx, nib = [], tc = Math.cos(turn), ts = Math.sin(turn);
  for (const [cx, cy, a0] of [[hx - r, -hy + r, -90], [hx - r, hy - r, 0], [-hx + r, hy - r, 90], [-hx + r, -hy + r, 180]])
    for (let a = 0; a <= 90; a += 30) { const q = (a0 + a) * Math.PI / 180; const nx = cx + r * Math.cos(q), ny = cy + r * Math.sin(q); nib.push([nx * tc - ny * ts, nx * ts + ny * tc]); }
  for (let i = 0; i < p.length; i += 2) {
    const j = Math.max(i - 2, 0), all = [];
    for (const [x, y] of nib) { all.push([p[i] + x, p[i + 1] + y]); if (i) all.push([p[j] + x, p[j + 1] + y]); }
    const h = hull(all);
    h.forEach((q, k) => k ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]));
    path.closePath();
  }
}
// A line's ends, in the app's order: none, open, open at both, filled, filled at both, filled at its start.
const arrow = (P, p, w, filled) => {
  const n = p.length, x = p[n - 2], y = p[n - 1]; let i = n - 4; while (i > 0 && Math.hypot(x - p[i], y - p[i + 1]) < w * 3) i -= 2;
  const a = Math.atan2(y - p[i + 1], x - p[i]), l = Math.max(w * 3.8, 1);
  if (filled) { const q = 1.15 * l, c = Math.cos(a), s = Math.sin(a), tx = x + w * 0.5 * c, ty = y + w * 0.5 * s; P.moveTo(tx, ty); P.lineTo(tx - q * c - q * 0.5 * s, ty - q * s + q * 0.5 * c); P.lineTo(tx - q * c + q * 0.5 * s, ty - q * s - q * 0.5 * c); P.closePath(); return; }
  P.moveTo(x - l * Math.cos(a - 0.52), y - l * Math.sin(a - 0.52)); P.lineTo(x, y); P.lineTo(x - l * Math.cos(a + 0.52), y - l * Math.sin(a + 0.52));
};
D.pathOf = o => {
  if (o._path) return o._path;
  const P = new Path2D(), p = o.p;
  if (o.t === 'ink') { if (o.hl && !o.round) swept(P, p, o.w); else if (o.nib) swept(P, p, o.w * 1.2, 0.3, 52 * Math.PI / 180); else smooth(P, p); }
  else if (o.t === 'poly') { for (let i = 0; i < p.length; i += 2) i ? P.lineTo(p[i], p[i + 1]) : P.moveTo(p[i], p[i + 1]); if (!o.open) P.closePath(); if (o.head) { const back = () => { const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); return q; }; if (o.head < 3) { arrow(P, p, o.w); if (o.head === 2) arrow(P, back(), o.w); } else { const T = o._tips = new Path2D(); if (o.head < 5) arrow(T, p, o.w, true); if (o.head > 3) arrow(T, back(), o.w, true); } } }
  else if (o.t === 'oval') {
    const a = Math.atan2(p[3] - p[1], p[2] - p[0]);
    P.ellipse(p[0], p[1], Math.hypot(p[2] - p[0], p[3] - p[1]), Math.hypot(p[4] - p[0], p[5] - p[1]), a, 0, TAU); P.closePath();
  } else { const x = p[2] + p[4] - p[0], y = p[3] + p[5] - p[1]; P.moveTo(p[0], p[1]); P.lineTo(p[2], p[3]); P.lineTo(x, y); P.lineTo(p[4], p[5]); P.closePath(); }
  return o._path = P;
};
// An object's outline as points, for hit tests and cuts.
D.outline = o => {
  if (o._line) return o._line;
  let p = o.p;
  if (o.t === 'poly' && !o.open) p = [...p, p[0], p[1]];
  if (o.t === 'oval') { p = []; const q = o.p; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, c = Math.cos(a), s = Math.sin(a); p.push(q[0] + (q[2] - q[0]) * c + (q[4] - q[0]) * s, q[1] + (q[3] - q[1]) * c + (q[5] - q[1]) * s); } }
  if (o.t === 'text' || o.t === 'img' ) { const q = o.p; p = [q[0], q[1], q[2], q[3], q[2] + q[4] - q[0], q[3] + q[5] - q[1], q[4], q[5], q[0], q[1]]; }
  if (o.t !== 'ink') {   // a point every 1.5 mm at most
    const d = [p[0], p[1]];
    for (let i = 2; i < p.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) / 1.5)); for (let k = 1; k <= n; k++) d.push(p[i - 2] + (p[i] - p[i - 2]) * k / n, p[i - 1] + (p[i + 1] - p[i - 1]) * k / n); }
    p = d;
  }
  return o._line = p;
};
D.bounds = o => {
  if (o._box) return o._box;
  const p = D.outline(o);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  const e = o.t === 'ink' || o.t === 'poly' || o.t === 'oval' ? (o.w || 0) / 2 : 0;
  return o._box = { x0: x0 - (o.hl ? o.w * 0.11 : e), y0: y0 - e, x1: x1 + (o.hl ? o.w * 0.11 : e), y1: y1 + e };
};
D.boundsOf = list => list.reduce((b, o) => { const q = D.bounds(o); return b ? { x0: Math.min(b.x0, q.x0), y0: Math.min(b.y0, q.y0), x1: Math.max(b.x1, q.x1), y1: Math.max(b.y1, q.y1) } : { ...q }; }, null);

// A copy with changes; what was worked out from the old geometry goes.
D.with = (o, more) => { const n = { ...o, ...more }; delete n._path; delete n._line; delete n._box; delete n._lines; delete n._tips; return n; };
// m: [a, b, c, d, e, f], as a canvas transform.
D.mapped = (o, m, k = 1) => {
  const p = new Array(o.p.length);
  for (let i = 0; i < p.length; i += 2) { const x = o.p[i], y = o.p[i + 1]; p[i] = m[0] * x + m[2] * y + m[4]; p[i + 1] = m[1] * x + m[3] * y + m[5]; }
  return D.with(o, { p, ...(o.w ? { w: o.w * k } : {}), ...(o.size ? { size: o.size * k, z: (o.z || 1) * k } : {}), ...(o.given ? { given: o.given * k } : {}) });
};
D.mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];

// ---------- Drawing ----------
// Pencil grain: paper tooth fixed to the page. By grade, as the app's: how gray, how dark at most, how strong, how much tooth shows.
const GRADES = [[0.5, 0.8, 0.72, 0.95], [0.3, 0.89, 0.86, 0.9], [0.03, 0.97, 1, 0.85], [-0.1, 0.975, 1.13, 0.7], [-0.2, 0.98, 1.26, 0.55]];
let tooth = null;
const grains = new Map();
function grain(c, soft = 2) {
  const key = c + soft, [gray, most, tone, bite] = GRADES[soft]; if (grains.has(key)) return grains.get(key);
  if (!tooth) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = 128, a = Float32Array.from({ length: n * n }, rnd);
    tooth = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const [i, j, k] of [[0, 0, 4], [1, 0, 2], [n - 1, 0, 2], [0, 1, 2], [0, n - 1, 2]]) s += a[((y + j) % n) * n + (x + i) % n] * k; tooth[y * n + x] = s / 12; }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d'), im = g.createImageData(128, 128), v = parseInt(c.slice(1), 16), ch = [v >> 16, v >> 8 & 255, v & 255], plain = Math.max(...ch) - Math.min(...ch) < 12, rgb = ch.map(x => gray < 0 ? x * (1 + gray) : plain ? x + (150 - x) * gray * 0.5 : x);
  for (let i = 0; i < 128 * 128; i++) {
    const t = Math.min(1, Math.max(0, (tooth[i] - 0.353 * bite) / 0.34));
    for (const j of [0, 1, 2]) im.data[i * 4 + j] = rgb[j]; im.data[i * 4 + 3] = 255 * Math.min(most, (0.28 + 0.66 * t) * tone);
  }
  g.putImageData(im, 0, 0);
  const pat = g.createPattern(cv, 'repeat'); pat.setTransform(new DOMMatrix([0.13, 0, 0, 0.13, 0, 0]));
  grains.set(key, pat);
  return pat;
}
function dashes(g, o) {
  if (o.dash === 1) { g.lineCap = 'butt'; g.setLineDash([Math.max(3.2 * o.w, 1.4), Math.max(2.2 * o.w, 1)]); }
  else if (o.dash === 2) { g.lineCap = 'round'; g.setLineDash([0.001, o.w + Math.max(1.3 * o.w, 0.6)]); }
}
// The palette's black, and the page's own grays, read light on dark paper, as the app shows them.
const NIGHT = { '#1F1F21': '#F2F2F7', '#1D1D1F': '#F2F2F7', '#000000': '#F2F2F7', '#6E6E73': '#98989D' };
D.shown = c => D.root && D.dark() && NIGHT[c] || c;
D.FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif';
// A text box: its type in points at 100%, so the letters are the ones a page shows at that size.
// `z`: how far it has been scaled with a selection. The letters are set at the size they had and drawn larger or smaller, so
// lines break where they did (a system font spaces its letters by their size).
const set = o => o.size / (o.z || 1);
const type = (g, o) => { const px = set(o) * D.unit; g.textAlign = 'left'; g.font = `${o.weight || 400} ${px}px ${D.FONT}`; if ('letterSpacing' in g) g.letterSpacing = (o.track || 0) * px + 'px'; };
D.lead = o => o.lh || 1.2;
D.base = o => o.lh ? (o.lh - 1) / 2 + 0.817 : 0.95;      // a line's baseline, in its size
D.lines = (g, o) => {
  if (o._lines) return o._lines;
  const w = o.label ? 1e9 : Math.hypot(o.p[2] - o.p[0], o.p[3] - o.p[1]) / (o.z || 1) * (o.card ? 0.84 : 1) * D.unit + 0.5, out = [];      // a label's lines never wrap
  g.save(); type(g, o);
  for (const para of o.str.split('\n')) {
    let line = '';
    for (const word of para.split(/(?<=\s)/)) { if (line && g.measureText((line + word).trimEnd()).width > w) { out.push(line); line = word; } else line += word; }
    out.push(line);
  }
  g.restore();
  return o._lines = out;
};
// How wide its longest line is, in millimeters.
D.wordsWide = (g, o) => { g.save(); type(g, o); const w = Math.max(...D.lines(g, o).map(l => g.measureText(l.trimEnd()).width)) / D.unit * (o.z || 1); g.restore(); return w; };
// A new color. A label's card takes it, its words white, or a deep shade on a light card; a sticky note's card a soft one. Pictures have none.
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), hex = v => '#' + v.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
D.colorOf = o => o.label || o.card || o.c;
D.recolored = (o, c) => {
  if (!D.colorOf(o)) return o; const v = rgb(c);
  if (o.label) { const [r, g, b] = v.map(x => x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return D.with(o, { label: c, c: 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5 ? '#FFFFFF' : hex(v.map(x => x * 0.35)) }); }
  if (o.card) return D.with(o, { card: 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2] >= 0.82 ? c : hex(v.map(x => x + (1 - x) * 0.6)) });
  return D.with(o, { c: o.hl ? D.pale(c) : c });
};
D.draw = (g, o) => {
  if (o.hide) return;
  const P = D.pathOf(o);
  g.save();
  g.globalAlpha = o.a == null ? 1 : o.a;
  if (o.t === 'img') {
    const p = o.p; const e = o.edge || 0, w = o.img.width - 2 * e, h = o.img.height - 2 * e;      // edge: room round the picture for its shadow
    g.transform((p[2] - p[0]) / w, (p[3] - p[1]) / w, (p[4] - p[0]) / h, (p[5] - p[1]) / h, p[0], p[1]);
    g.imageSmoothingQuality = 'high'; g.drawImage(o.img, -e, -e);
  } else if (o.t === 'text') {
    const p = o.p, a = Math.atan2(p[3] - p[1], p[2] - p[0]);
    g.translate(p[0], p[1]); g.rotate(a);
    if (o.card) {
      const w = Math.hypot(p[2] - p[0], p[3] - p[1]), h = Math.hypot(p[4] - p[0], p[5] - p[1]), t = g.getTransform(), k = Math.hypot(t.a, t.b);
      g.save(); g.shadowColor = 'rgba(0,0,0,.16)'; g.shadowBlur = 1.8 * k; g.shadowOffsetY = 0.35 * k; g.fillStyle = o.card; g.fill(new Path2D(D.shape(w, h, Math.min(7, w * 0.09)))); g.restore();
      g.translate(w * 0.08, w * 0.08);
    }
    let mid = 0;
    if (o.label) { const w = Math.hypot(p[2] - p[0], p[3] - p[1]), h = Math.hypot(p[4] - p[0], p[5] - p[1]); g.fillStyle = o.label; g.fill(new Path2D(D.shape(w, h, h / 2))); mid = w / 2; g.translate(0, (h - D.lines(g, o).length * D.lead(o) * o.size) / 2 + 0.038 * o.size); }
    const k = (o.z || 1) / D.unit; g.fillStyle = o.label ? o.c : D.shown(o.c); g.textBaseline = 'alphabetic'; g.scale(k, k); type(g, o);
    D.lines(g, o).forEach((l, i) => { l = l.trimEnd(); g.fillText(l, mid ? mid / k - g.measureText(l).width / 2 : 0, (i * D.lead(o) + D.base(o)) * set(o) * D.unit); });
  } else if (((o.hl && !o.round) || o.nib) && o.t === 'ink') { g.fillStyle = D.shown(o.c); g.fill(P); }
  else {
    if (o.fill) { g.save(); g.globalAlpha *= o.fill === 1 ? 0.25 : 1; g.fillStyle = D.shown(o.c); g.fill(P); g.restore(); }
    if (o.w) {
      g.strokeStyle = o.pencil ? grain(D.shown(o.c), o.soft) : D.shown(o.c); g.lineWidth = o.w; g.lineCap = 'round'; g.lineJoin = o.t === 'ink' ? 'round' : 'miter';
      dashes(g, o); g.stroke(P);
      if (o._tips && o.head > 2) { g.fillStyle = D.shown(o.c); g.fill(o._tips); }
    }
  }
  g.restore();
};
// One dot in a tile, drawn at the device's resolution for this zoom and laid through the origin: the page's own paper.
let tile = null, tileKey = '';
function dots(g, v, dpr) {
  const q = D.paper, step = q.gap * v.s * dpr, res = Math.max(8, Math.round(step)), key = [res, q.dot, v.s, dpr].join();
  if (key !== tileKey) { tileKey = key; const c = document.createElement('canvas'), t = c.getContext('2d'); c.width = c.height = res; t.fillStyle = q.dot; t.beginPath(); t.arc(res / 2, res / 2, Math.max(0.6, q.r * v.s * dpr * res / step), 0, TAU); t.fill(); tile = g.createPattern(c, 'repeat'); }
  tile.setTransform(new DOMMatrix([step / res, 0, 0, step / res, v.x * dpr - step / 2, v.y * dpr - step / 2])); return tile;
}
// The paper and all that's on it, for the view `v`. Dots run edge to edge; a faint one marks the origin.
D.paint = (g, v, W, H, dpr, extra) => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = D.paper.color; g.fillRect(0, 0, W * dpr, H * dpr); g.fillStyle = dots(g, v, dpr); g.fillRect(0, 0, W * dpr, H * dpr);
  g.save();
  g.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.x * dpr, v.y * dpr);
  g.globalAlpha = 0.22; g.fillStyle = D.shown('#000000'); g.beginPath(); g.arc(0, 0, Math.max(0.5, 0.4 / v.s), 0, TAU); g.fill(); g.globalAlpha = 1;
  const top = -v.y / v.s, foot = (H - v.y) / v.s, left = -v.x / v.s, right = (W - v.x) / v.s;
  const seen = o => { const b = D.bounds(o), e = o.edge ? (b.x1 - b.x0) * 0.2 : 0; return b.y1 + e > top && b.y0 - e < foot && b.x1 + e > left && b.x0 - e < right; };
  const under = o => o.hl && !o.over;      // a highlighter lies behind the ink, unless it was set over it
  for (const o of D.objects) if (under(o) && seen(o)) D.draw(g, o);
  if (extra && under(extra)) D.draw(g, extra);
  for (const o of D.objects) if (!under(o) && seen(o)) D.draw(g, o);
  if (extra && !under(extra)) D.draw(g, extra);
  g.restore();
};

// ---------- Hit tests ----------
const segD = (x, y, a, b, c, d) => { const u = c - a, v = d - b, L = u * u + v * v, t = L ? Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / L)) : 0; return Math.hypot(x - a - u * t, y - b - v * t); };
D.inside = (x, y, q) => { let c = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > y !== q[j + 1] > y && x < (q[j] - q[i]) * (y - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
const solid = o => o.t === 'text' || o.t === 'img' || o.fill;
D.near = (o, x, y, r) => {
  const b = D.bounds(o);
  if (x < b.x0 - r || x > b.x1 + r || y < b.y0 - r || y > b.y1 + r) return false;
  const p = D.outline(o);
  if (solid(o) && D.inside(x, y, p)) return true;
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= r + o.w / 2;
  for (let i = 2; i < p.length; i += 2) if (segD(x, y, p[i - 2], p[i - 1], p[i], p[i + 1]) <= r + (o.w || 0) / 2) return true;
  return false;
};
// Caught by a loop: any one point of it inside is enough, as in the app.
D.caught = loop => whole(D.objects.filter(o => {
  const p = D.outline(o);
  for (let i = 0; i < p.length; i += 2) if (D.inside(p[i], p[i + 1], loop)) return true;
  return solid(o) && D.inside(loop[0], loop[1], p);
}));
// A group comes whole.
const whole = D.whole = list => { const g = new Set(list.map(o => o.gid).filter(Boolean)); return g.size ? D.objects.filter(o => list.includes(o) || g.has(o.gid)) : list; };
// Partial eraser: what the ring covers goes, leaving the pieces.
D.cut = (o, x, y, r, loose = 0) => {
  const line = D.outline(o), fine = [line[0], line[1]], R = r + (o.w || 0) / 2 + loose * (r + (o.w || 0));
  for (let i = 2; i < line.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]) / 0.4)); for (let k = 1; k <= n; k++) fine.push(line[i - 2] + (line[i] - line[i - 2]) * k / n, line[i - 1] + (line[i + 1] - line[i - 1]) * k / n); }
  const parts = []; let cur = [], hit = false;
  for (let i = 0; i < fine.length; i += 2) { if (Math.hypot(fine[i] - x, fine[i + 1] - y) < R) { hit = true; if (cur.length) parts.push(cur); cur = []; } else cur.push(fine[i], fine[i + 1]); }
  if (!hit) return null;
  if (cur.length) parts.push(cur);
  return parts.filter(p => p.length > 2).map(p => D.with(o, { t: 'ink', p: thin(p, 0.03), fill: 0, open: undefined }));
};
function thin(p, e) {
  if (p.length < 6) return p;
  let m = 0, k = 0; const n = p.length;
  for (let i = 2; i < n - 2; i += 2) { const d = segD(p[i], p[i + 1], p[0], p[1], p[n - 2], p[n - 1]); if (d > m) { m = d; k = i; } }
  return m > e ? [...thin(p.slice(0, k + 2), e).slice(0, -2), ...thin(p.slice(k), e)] : [p[0], p[1], p[n - 2], p[n - 1]];
}

// ---------- Hold to perfect ----------
// What a rough stroke is meant as: { kind, name, obj }, or null. `px` is a point in mm.
D.perfect = (p, px) => {
  const n = p.length / 2; if (n < 3) return null;
  let L = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { if (i) L += Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]); x0 = Math.min(x0, p[2 * i]); x1 = Math.max(x1, p[2 * i]); y0 = Math.min(y0, p[2 * i + 1]); y1 = Math.max(y1, p[2 * i + 1]); }
  const ex = p[p.length - 2], ey = p[p.length - 1], chord = Math.hypot(ex - p[0], ey - p[1]), w = x1 - x0, h = y1 - y0;
  if (chord > L * 0.93 && L > 20 * px) return { kind: 'line', name: 'Line', p: D.level([p[0], p[1], ex, ey]) };
  if (chord > Math.max(L * 0.22, 10 * px) || Math.min(w, h) < 12 * px) return null;
  const H = hull(Array.from({ length: n }, (_, i) => [p[2 * i], p[2 * i + 1]]));
  let area = 0; H.forEach((a, i) => { const b = H[(i + 1) % H.length]; area += a[0] * b[1] - b[0] * a[1]; }); area = Math.abs(area) / 2;
  let ink = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ink += p[2 * i] * p[2 * j + 1] - p[2 * j] * p[2 * i + 1]; }
  if (Math.abs(ink) / 2 < area * 0.72) return null;       // not one clean loop
  // The largest triangle in it: nearly all of it, and it was meant as one.
  let best = 0, tri = null;
  for (let a = 0; a < H.length; a++) for (let b = a + 1; b < H.length; b++) for (let c = b + 1; c < H.length; c++) {
    const q = Math.abs((H[b][0] - H[a][0]) * (H[c][1] - H[a][1]) - (H[c][0] - H[a][0]) * (H[b][1] - H[a][1])) / 2;
    if (q > best) { best = q; tri = [...H[a], ...H[b], ...H[c]]; }
  }
  if (best / area > 0.8) return { kind: 'tri', name: 'Triangle', p: tri };
  const share = area / (w * h), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (share < 0.875) {
    const round = Math.max(w, h) / Math.min(w, h) < 1.28, r = (w + h) / 4;
    return { kind: 'oval', name: round ? 'Circle' : 'Oval', p: round ? [cx, cy, cx + r, cy, cx, cy + r] : [cx, cy, x1, cy, cx, y1] };
  }
  return { kind: 'rect', name: 'Rectangle', p: [x0, y0, x1, y0, x1, y1, x0, y1] };
};
// A line caught on a 15° step within 2°.
D.level = q => {
  const a = Math.atan2(q[3] - q[1], q[2] - q[0]), step = Math.PI / 12, b = Math.round(a / step) * step;
  if (Math.abs(a - b) > 2 * Math.PI / 180) return q;
  const l = Math.hypot(q[2] - q[0], q[3] - q[1]);
  return [q[0], q[1], q[0] + l * Math.cos(b), q[1] + l * Math.sin(b)];
};
})();
