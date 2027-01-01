// Notewheel site: what the demo does under the pointer. Drawing with the app's steadying, holding still
// for a perfect shape, the eraser, the lasso and its handles, the ruler, text, zoom, and the tool wheel.
// A mouse or a stylus is the pencil; without one, a finger is. Lengths in points, the page in millimeters.
(() => {
'use strict';
const D = window.NotewheelDemo, { el, icon, button, PW, PH } = D;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), RAD = Math.PI / 180, GOLD = () => dark() ? '#FFCC29' : '#F5B500';
const V = D.view;
let root = null, paper, over, pg, og, W = 0, H = 0, dpr = 1, need = 3, loop = 0, lastT = 0, alive = false;
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const accent = () => dark() ? '#0A84FF' : '#007AFF';
D.dirty = (k = 3) => { need |= k; if (alive && !loop) loop = requestAnimationFrame(frame); };
const mm = (x, y) => [(x - V.x) / V.s, (y - V.y) / V.s], pt = (x, y) => [V.x + x * V.s, V.y + y * V.s];

// ---------- The frame: paper (2), what floats on it (1) ----------
let live = null, sel = null, loopPts = null, ring = null, guides = [], flash = null, selA = 0, gripA = 0, ringA = 0, guideA = 0, lastGuides = [], gone = null;
function frame(now) {
  loop = 0; if (!alive) return; const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
  const ease = (v, to) => v < to ? Math.min(to, v + dt / 0.2) : Math.max(to, v - dt / 0.2);
  const drag = g && g.sel && g.moved;
  const a0 = selA, b0 = gripA; selA = ease(selA, sel && !(drag && g.h === 'move') ? 1 : 0); gripA = ease(gripA, sel && !drag ? 1 : 0); ringA = ease(ringA, ring && ring.on ? 1 : 0);
  if (guides.length) lastGuides = guides; guideA = ease(guideA, guides.length ? 1 : 0);
  const R = D.ruler, ra = R.alpha; R.alpha = ease(R.alpha, R.on ? 1 : 0);
  if (need & 2) { D.paint(pg, V, W, H, dpr, live && live.hl ? live : null); addPill(pg); }
  need = 0; drawOver(now);
  const busy = selA !== a0 || gripA !== b0 || (ringA > 0 && ringA < 1) || (guideA > 0 && guideA < 1) || R.alpha !== ra || flash || (sel && marches());
  if (busy) D.dirty(1);
}
const marches = () => !D.calm() && !sel.lone && selA > 0;
function drawOver(now) {
  const c = og; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const inPage = f => { c.save(); c.beginPath(); c.rect(V.x, V.y, PW * V.s, PH * V.s * D.pages); c.clip(); c.transform(V.s, 0, 0, V.s, V.x, V.y); f(); c.restore(); };
  if (live && !live.hl) inPage(() => D.draw(c, live));
  if (g && g.sel && g.m && !g.live) inPage(() => { c.transform(...g.m); for (const hl of [true, false]) for (const o of sel.list) if (!!o.hl === hl) { o.hide = false; D.draw(c, o); o.hide = true; } });
  if (g && g.sel && g.live && g.next) inPage(() => { for (const o of g.next) D.draw(c, o); });      // a stretch or an end: the new shape, as it changes
  if (D.ruler.alpha > 0) drawRuler(c);
  if (guideA > 0) for (const q of lastGuides) guide(c, q, guideA);
  if (loopPts && loopPts.length > 2) { c.lineJoin = 'round'; c.beginPath(); loopPts.forEach((v, i) => i % 2 || c[i ? 'lineTo' : 'moveTo'](...pt(v, loopPts[i + 1]))); if (g && g.rect) c.closePath(); dashed(c, 0); }
  if (sel && (selA > 0 || gripA > 0)) drawSel(c, now);
  else if (!sel && gone) { if (selA > 0 || gripA > 0) { sel = gone; drawSel(c, now); sel = null; } else gone = null; }   // let go: it fades where it was
  if (g && g.sel && g.say) pill(c, ...g.say);
  if (flash) { const t = (now - flash.t) / 450; if (t >= 1) flash = null; else { const k = t < 0.18 ? 0.5 + 0.58 * t / 0.18 : 1.08 - 0.08 * Math.min(1, (t - 0.18) / 0.2), a = t < 0.1 ? t / 0.1 : t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45; c.globalAlpha = a; knob(c, ...pt(flash.x, flash.y), 6 * k, GOLD()); c.globalAlpha = 1; } }
  if (ring && ringA > 0) { c.globalAlpha = ringA; c.beginPath(); c.arc(ring.x, ring.y, Math.max(2, D.tool.k === 'eraser' ? D.tool.w / 2 * V.s : ring.r || 2), 0, 7); ring.r = D.tool.k === 'eraser' ? D.tool.w / 2 * V.s : ring.r; c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = 1; }
}
function dashed(c, off) { c.setLineDash([]); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); c.setLineDash([4, 3]); c.lineDashOffset = off; c.strokeStyle = '#000'; c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
function knob(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); }
// A gold guide, 10 points past each end, tapering.
function guide(c, [x0, y0, x1, y1], a) {
  const [ax, ay] = pt(x0, y0), [bx, by] = pt(x1, y1), l = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / l, uy = (by - ay) / l, h = 0.8;
  c.globalAlpha = a * 0.95; c.fillStyle = GOLD(); c.beginPath(); c.moveTo(ax - ux * 10, ay - uy * 10); c.lineTo(ax - uy * h, ay + ux * h); c.lineTo(bx - uy * h, by + ux * h); c.lineTo(bx + ux * 10, by + uy * 10); c.lineTo(bx + uy * h, by - ux * h); c.lineTo(ax + uy * h, ay - ux * h); c.fill(); c.globalAlpha = 1;
}

// ---------- The view ----------
// The app's own places: the usable area is all but the top controls; 100% is the page in the window.
const fitS = () => Math.min((W - 52) / PW, (H - 52) / PH), wide = () => W / PW;
const limits = () => [fitS() / 3.5, fitS() * 10];
const area = () => { const y = D.full ? 0 : D.barFoot || 60; return { y, h: Math.max(1, H - y) }; };
const openScale = () => { const u = area(); return PH * wide() <= u.h + 0.5 ? wide() : Math.min((W - 32) / PW, (u.h - 32) / PH); };
// The Add Page button under the last page, sized by the page, each limit eased into.
const eased = (x, lo, hi, a, b) => { if (x < lo + a) x = x <= lo - a ? lo : lo + (x - lo + a) ** 2 / (4 * a); if (x > hi - b) x = x >= hi + b ? hi : hi - (hi - x + b) ** 2 / (4 * b); return x; };
const addBox = () => { const w = PW * V.s, bw = eased(w * 0.3, 96, 360, 40, 120), h = bw * 0.24; return { x: V.x + (w - bw) / 2, y: V.y + PH * V.s * D.pages + h, w: bw, h, near: eased(w * 0.04, 12, 48, 6, 16) }; };
const onAdd = (x, y) => { const b = addBox(); return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; };
function addPill(c) {
  const b = addBox(); if (b.y > H || b.y + b.h < 0) return; const z = b.h * 0.36, d = dark(), held = g && g.add && g.in;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.beginPath(); c.roundRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2, b.h / 2); c.fillStyle = held ? (d ? '#3A3A3C' : '#E9E9EE') : d ? '#2C2C2E' : '#fff'; c.fill(); c.strokeStyle = d ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)'; c.lineWidth = Math.max(0.5, b.h / 56); c.stroke();
  c.font = `600 ${z}px ${D.FONT}`; c.fillStyle = c.strokeStyle = d ? '#A1A1A8' : '#6C6C72'; c.textBaseline = 'middle'; c.textAlign = 'left'; const t = c.measureText('Add Page').width, p = z * 0.9, x = b.x + (b.w - t - p - z * 0.4) / 2, y = b.y + b.h / 2;
  c.lineWidth = z * 0.13; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 0.06 * z, y); c.lineTo(x + p - 0.06 * z, y); c.moveTo(x + p / 2, y - p * 0.43); c.lineTo(x + p / 2, y + p * 0.43); c.stroke(); c.fillText('Add Page', x + p + z * 0.4, y + z * 0.04);
}
function bounds() {
  const w = PW * V.s, h = PH * V.s, u = area(), foot = D.full ? 0 : W < 600 ? 58 : 68, b = addBox(), end = H - 2 * (foot + 16) - 2 * b.near - 2 * b.h - h * D.pages;
  const top = h <= u.h ? u.y + (u.h - h) / 2 : w > W + 1 ? u.y + u.h / 2 : u.y + 16;      // zoomed in, a page's edge may come to the middle
  return [w <= W + 0.5 ? [(W - w) / 2, (W - w) / 2] : [W / 2 - w, W / 2], [Math.min(top, Math.max(end, u.y + u.h / 2 - h * D.pages)), Math.max(top, u.y + 16)]];
}
function keepIn(soft) {
  const [x, y] = bounds(), f = (v, [a, b], room) => { const q = clamp(v, a, b), d = v - q; return soft && d ? q + Math.sign(d) * (0.55 * Math.abs(d) * room) / (0.55 * Math.abs(d) + room) : q; };
  V.x = f(V.x, x, W); V.y = f(V.y, y, H);
}
let fresh0 = true;       // not moved since it opened: it opens again as the window changes
function moved() { D.syncView(Math.round(V.s / fitS() * 100), D.page() + 1); cursor(); if (sel && act) act.place(); placeEditor(); D.dirty(3); }
D.page = () => { const u = area(); return clamp(Math.floor((u.y + u.h / 2 - V.y) / (PH * V.s)), 0, D.pages - 1); };
D.middle = () => { const u = area(), [x, y] = mm(W / 2, u.y + u.h / 2); return [clamp(x, 20, PW - 20), clamp(y, 20, D.pages * PH - 20)]; };
let anim = 0;
function glide(to, ms = 280, done) {        // {s, x, y}
  cancelAnimationFrame(anim); const from = { ...V }, t0 = performance.now(); if (D.calm()) ms = 1;
  const f = now => { const t = clamp((now - t0) / ms, 0, 1), e = t * t * (3 - 2 * t); V.s = from.s * Math.pow(to.s / from.s, e); const k = to.s === from.s ? e : (V.s - from.s) / (to.s - from.s); V.x = from.x + (to.x - from.x) * k; V.y = from.y + (to.y - from.y) * k; moved(); if (t < 1) anim = requestAnimationFrame(f); else done && done(); };
  anim = requestAnimationFrame(f);
}
const settled = to => { const was = { ...V }; Object.assign(V, to); keepIn(); const r = { ...V }; Object.assign(V, was); return r; };
const zoomed = (s, x = W / 2, y = H / 2) => { const [lo, hi] = limits(); s = clamp(s, lo, hi); return { s, x: x - (x - V.x) * s / V.s, y: y - (y - V.y) * s / V.s }; };
const STOPS = [25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000];
// The next stop, the fit zoom among them, at once and about the middle of the view.
D.zoomStep = d => {
  const now = V.s / fitS() * 100, fit = wide() / fitS() * 100, L = STOPS.filter(x => Math.abs(x / fit - 1) > 0.05).concat(fit).sort((a, b) => a - b), to = d > 0 ? L.find(x => x > now * 1.005) || L.at(-1) : L.filter(x => x < now * 0.995).pop() || L[0];
  cancelAnimationFrame(anim); fresh0 = false; Object.assign(V, zoomed(to / 100 * fitS())); keepIn(); moved();
};
D.goPage = (i, soft) => { fresh0 = false; const to = settled({ ...V, y: area().y + 16 - i * PH * V.s }); cancelAnimationFrame(anim); soft ? glide(to, 340) : (Object.assign(V, to), moved()); };
// A page before (0) or after (1) page `at`. What's in view stays; the pill says what came.
D.insertPage = (after, at = D.page(), how = {}) => {
  commitText(); D.unselect(); const k = at + after, here = D.page(); D.turnPage(true, k, how.copy); if (k <= here) V.y -= PH * V.s; fresh0 = false;
  if (!how.quiet) D.notice('pagePlus', 'Added page ' + (k + 1)); if (how.jump) D.goPage(k, true); else { keepIn(); moved(); }
};
D.laidOut = () => {
  if (!root) return; const w = root.clientWidth, h = root.clientHeight, first = !W || fresh0; if (!w) return; const [cx, cy] = first ? [0, 0] : mm(W / 2, H / 2); W = w; H = h; dpr = Math.min(3, devicePixelRatio || 1);
  for (const c of [paper, over]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  if (first) { fresh0 = true; V.s = openScale(); V.y = 1e5; } else { V.x = W / 2 - cx * V.s; V.y = H / 2 - cy * V.s; }
  keepIn(); moved(); if (alive) { cancelAnimationFrame(loop); frame(performance.now()); }
};
D.canvasOff = off => { root.classList.toggle('no-paper', off); };

// ---------- Selection ----------
// frame: center, half sizes and turn, in millimeters. lone: one shape shows its handles on its own line.
function frameOf(list) {
  const o = list.length === 1 && list[0];
  if (o && (o.t === 'text' || o.t === 'img')) { const p = o.p; return { x: (p[2] + p[4]) / 2, y: (p[3] + p[5]) / 2, w: Math.hypot(p[2] - p[0], p[3] - p[1]) / 2, h: Math.hypot(p[4] - p[0], p[5] - p[1]) / 2, a: Math.atan2(p[3] - p[1], p[2] - p[0]) }; }
  if (o && o.t === 'oval') { const p = o.p; return { x: p[0], y: p[1], w: Math.hypot(p[2] - p[0], p[3] - p[1]), h: Math.hypot(p[4] - p[0], p[5] - p[1]), a: Math.atan2(p[3] - p[1], p[2] - p[0]) }; }
  if (o && o.t === 'poly' && o.p.length === 8) { const p = o.p, a = Math.hypot(p[2] - p[0], p[3] - p[1]) / 2, b = Math.hypot(p[4] - p[2], p[5] - p[3]) / 2; return { x: (p[0] + p[4]) / 2, y: (p[1] + p[5]) / 2, w: a, h: b, a: Math.atan2(p[3] - p[1], p[2] - p[0]) }; }
  const b = D.boundsOf(list); return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: (b.x1 - b.x0) / 2, h: (b.y1 - b.y0) / 2, a: 0 };
}
const isLine = o => o.t === 'poly' && o.open && o.p.length === 4;
const isShape = o => o.t === 'poly' || o.t === 'oval';
function select(list, quiet) {
  if (!list.length) return D.unselect(); const o = list.length === 1 && list[0];
  sel = { list, k: 1, f: frameOf(list), lone: o && isShape(o) ? (isLine(o) ? 'line' : o.t === 'poly' && o.p.length === 6 ? 'tri' : 'shape') : null }; selA = gripA = 0; D.dirty(3);
  D.changed && D.changed(); if (!quiet && LT().acts) actions();
}
// The lasso in hand, whose settings say how a selection behaves.
const LT = () => D.tool.k === 'lasso' ? D.tool : D.tools.find(t => t.k === 'lasso') || { acts: true, hideUI: true, dup: true };
D.selNow = () => sel && D.tool.k === 'lasso' ? sel.list : null;
D.select = select;
D.unselect = () => { hideActions(); if (sel) { for (const o of sel.list) o.hide = false; gone = sel; sel = null; D.dirty(3); D.changed && D.changed(); } };
const pad = () => sel.lone ? 0 : 8;
// The box's point (u, v: -1…1, plus points outward), on the screen.
function at(u, v, du = 0, dv = 0) { const f = sel.f, c = Math.cos(f.a), s = Math.sin(f.a), x = u * (f.w * V.s + pad()) + du, y = v * (f.h * V.s + pad()) + dv, [cx, cy] = pt(f.x, f.y); return [cx + x * c - y * s, cy + x * s + y * c]; }
function handles() {
  const f = sel.f, o = sel.list[0], w = 2 * f.w * V.s + 2 * pad(), h = 2 * f.h * V.s + 2 * pad(), L = [];
  const add = (k, p, n) => L.push({ k, x: p[0], y: p[1], n });
  if (sel.lone === 'line' || sel.lone === 'tri') for (let i = 0; i < o.p.length; i += 2) add('end', pt(o.p[i], o.p[i + 1]), i);
  else { add('size', at(1, 1)); if (h >= 48) add('wide', at(1, 0)); if (w >= 48) add('tall', at(0, 1)); if (sel.lone) add('center', at(0, 0)); }
  add('turn', at(0, -1, 0, -30)); add('grip', at(0, 1, 0, 37)); if (sel.lone !== 'line' && LT().dup) add('copy', at(1, -1, 21, 11)); return L;
}
function drawSel(c, now) {
  const f = sel.f, A = accent(), groups = new Set(sel.list.map(o => o.gid)), one = groups.size === 1 && sel.list[0].gid;
  const k = (() => { const d = Math.sqrt(f.w * f.h) * 2 * V.s + 16, t = clamp((d - 24) / 48, 0, 1); return sel.lone ? 1 : 0.5 + 0.5 * t * t * (3 - 2 * t); })();
  if (!sel.lone) { c.globalAlpha = Math.max(selA, 0); c.beginPath(); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.lineTo(...at(u, v)); c.closePath(); if (one) { c.strokeStyle = A; c.lineWidth = 2; c.stroke(); } else dashed(c, D.calm() ? 0 : -(now / 600 * 7) % 7); }
  const shown = h => g && g.sel && g.moved ? (g.h === h.k && h.k !== 'grip' && h.k !== 'copy' ? 1 : 0) : 1;
  const sizing = g && g.sel && g.moved && g.h !== 'move';
  for (const h of handles()) {
    const a = sizing && shown(h) ? 1 : Math.min(gripA, 1); if (!a) continue; c.globalAlpha = a; c.save();
    if (h.k === 'turn') { const [x, y] = at(0, -1); c.strokeStyle = '#34C759'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(h.x, h.y); c.stroke(); knob(c, h.x, h.y, 6, '#34C759'); }
    else if (h.k === 'grip') { const [x, y] = at(0, 1), l = Math.hypot(h.x - x, h.y - y) || 1; c.strokeStyle = A; c.lineWidth = 1.5; c.setLineDash([3, 2.5]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (h.x - x) * (l - 14) / l, y + (h.y - y) * (l - 14) / l); c.stroke(); c.setLineDash([]); chip(c, h, 13, true, A, 'M12 3v18M3 12h18M9.3 5.700L12 3l2.700 2.700M9.300 18.300L12 21l2.700-2.700M5.700 9.300L3 12l2.700 2.700M18.300 9.300L21 12l-2.700 2.700', 14); }
    else if (h.k === 'copy') chip(c, h, 11, false, A, 'M9.800 7.800h9a1.600 1.600 0 0 1 1.600 1.600v9a1.600 1.600 0 0 1-1.600 1.600h-9a1.600 1.600 0 0 1-1.600-1.600v-9a1.600 1.600 0 0 1 1.600-1.600ZM5 16.200a1.400 1.400 0 0 1-1.200-1.400V5.200a1.600 1.600 0 0 1 1.600-1.600H15a1.400 1.400 0 0 1 1.400 1.200M14.300 10.900v6M11.300 13.900h6', 15);
    else if (h.k === 'wide' || h.k === 'tall') { c.translate(h.x, h.y); c.rotate(f.a + (h.k === 'wide' ? Math.PI / 2 : 0)); c.beginPath(); c.roundRect(-9.600 * k, -4.450 * k, 19.200 * k, 8.900 * k, 4.450 * k); c.fillStyle = A; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke(); }
    else knob(c, h.x, h.y, 6 * k, A);
    c.restore();
  }
  c.globalAlpha = 1;
}
function chip(c, h, r, round, A, d, size) {
  c.save(); c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 4 * dpr; c.shadowOffsetY = dpr; c.beginPath(); round ? c.arc(h.x, h.y, r, 0, 7) : c.roundRect(h.x - r, h.y - r, 2 * r, 2 * r, 6.600); c.fillStyle = dark() ? '#3A3A3C' : '#F7F7FA'; c.fill(); c.restore();
  c.strokeStyle = A; c.lineWidth = 2; c.stroke(); c.translate(h.x - size / 2, h.y - size / 2); c.scale(size / 24, size / 24); c.lineWidth = 2.600; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d));
}
const inBox = (x, y, more = 8) => { const f = sel.f, [cx, cy] = pt(f.x, f.y), c = Math.cos(f.a), s = Math.sin(f.a), dx = x - cx, dy = y - cy; return Math.abs(dx * c + dy * s) <= f.w * V.s + Math.max(pad(), more) && Math.abs(-dx * s + dy * c) <= f.h * V.s + Math.max(pad(), more); };
// Puts `next` where the selection was, in one undo step.
function swap(next, f) { const m = new Map(sel.list.map((o, i) => [o, next[i]])); for (const o of sel.list) o.hide = false; D.keep(); D.objects = D.objects.map(o => m.get(o) || o); sel.list = next; sel.f = f || frameOf(next); D.dirty(3); }
const edit = (list, f) => { const keep = sel.f; swap(sel.list.map(f), keep); };
const fresh = list => { const ids = new Map(); return list.map(o => D.with(o, { hide: false, ...(o.gid ? { gid: ids.get(o.gid) || (ids.set(o.gid, Math.random()), ids.get(o.gid)) } : {}) })); };

// ---------- What can be done with a selection ----------
let board = null, shelf = false, act = null;
function hideActions(now) { if (act) { const a = act; act = null; a.close(now); } }
D.hideActions = hideActions;
const selRect = () => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = at(u, v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const r = root.getBoundingClientRect(); return { left: x0 + r.left, right: x1 + r.left, top: y0 + r.top, bottom: y1 + r.top }; };
function card(body, o) { hideActions(); D.closePopups(); const p = D.popup(selRect, body, { gap: 8 + (sel.lone ? 8 : 8), side: 'above', keep: true, ...o, onclose: () => { if (act === p) act = null; o.onclose && o.onclose(); } }); act = p; return p; }
function paste(x, y) { if (!board) return; const b = D.boundsOf(board), m = [1, 0, 0, 1, x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2]; D.add(fresh(board).map(o => D.mapped(o, m))); }
const nudge = 6, copyNow = () => { board = sel.list.slice(); };
const remove = () => { const s = new Set(sel.list); D.keep(); D.objects = D.objects.filter(o => !s.has(o)); D.unselect(); D.dirty(3); };
const duplicate = () => { const d = 24 / V.s; D.add(fresh(sel.list).map(o => D.mapped(o, [1, 0, 0, 1, d, d]))); };
function actions() {
  if (!sel) return; const list = sel.list, o = list[0], text = list.length === 1 && o.t === 'text', pic = list.length === 1 && o.t === 'img', colors = [...new Set(list.filter(x => x.c).map(x => x.c))], grouped = list.every(x => x.gid) && new Set(list.map(x => x.gid)).size === 1;
  const body = el('d-acts'), cell = (ic, name, f, o = {}) => { const b = button('d-act' + (o.cls || ''), `<i>${o.html || icon(ic, 19, 2.200)}</i><span>${name}</span>`, name, f); b.disabled = !!o.off; return b; }, done = f => () => { hideActions(); f(); };
  const row = el('d-acts-row'), low = el('d-shelf'), inn = el('d-acts-row'), clip = el('d-shelf-in'); low.append(clip); clip.append(inn);
  row.append(cell('cut', 'Cut', done(() => { copyNow(); remove(); })), cell('copy', 'Copy', done(copyNow)), cell('paste', 'Paste', done(() => { const f = sel.f; paste(f.x + nudge, f.y + nudge); }), { off: !board }), cell('duplicate', 'Duplicate', done(duplicate)),
    cell(text ? 'text' : 'sliders', 'Edit', () => text ? (hideActions(), editText(o)) : editCard()), cell('', 'Color', colorCard, { off: !colors.length, html: `<b class="dot${colors.length > 1 ? ' all' : ''}" style="${colors.length === 1 ? 'background:' + colors[0] : ''}"></b>` }), cell('trash', 'Delete', done(remove), { cls: ' bad' }));
  const open = button('d-arrow', icon('up', 16, 2.600), 'More actions', () => { shelf = !shelf; body.classList.toggle('open', shelf); inn.inert = !shelf; open.setAttribute('aria-expanded', shelf); });
  inn.append(cell('image', 'Create Image', () => {}, { off: true }), cell('group', grouped ? 'Edit Group' : 'Group', grouped ? done(() => D.notice('group', 'Edit Group opens a group, in the app')) : done(() => { const id = Math.random(); edit(list, x => D.with(x, { gid: id })); }), { off: list.length < 2 && !grouped }), cell('ungroup', 'Ungroup', done(() => edit(list, x => D.with(x, { gid: undefined }))), { off: !list.some(x => x.gid) }), cell('function', 'Solve', done(() => D.notice('function', 'Solve reads your handwriting, in the app'))), cell('layers', 'Layers', layersCard));
  body.classList.toggle('open', shelf); inn.inert = !shelf; open.setAttribute('aria-expanded', shelf);
  const main = el('d-acts-main'); main.append(row, open); body.append(low, main); card(body, { key: 'acts', corner: 28, cls: 'acts', label: 'Actions', ms: 200 });
}
function colorCard() {
  const body = el('d-cgrid'), now = new Set(sel.list.map(o => o.c)), set = c => { edit(sel.list, o => o.c ? D.with(o, { c: o.hl ? D.pale(c) : c }) : o); for (const b of body.children) b.classList.toggle('on', b.dataset.c === c); };
  for (const c of [...D.INK.slice(1), '#000000', '#FFFFFF']) { const b = button('d-cg' + (now.has(c) ? ' on' : ''), `<i style="background:${c}"></i>`, 'Color ' + c, () => set(c)); b.dataset.c = c; body.append(b); }
  body.append(button('d-cg', '<i class="all"></i>', 'Any color', (e, b) => D.openKey('picker') || D.colorPicker(() => b.getBoundingClientRect(), [...now].find(Boolean) || '#F54236', set))); card(body, { key: 'color', w: 280, label: 'Color' });
}
function layersCard() {
  // One step: past the nearest thing above it, or below it, that it overlaps.
  const past1 = (l, d) => { const all = D.objects, m = new Set(l), b = D.boundsOf(l), at = l.map(o => all.indexOf(o)), edge = d > 0 ? Math.max(...at) : Math.min(...at); let i = edge + d; const over = o => { const q = D.bounds(o); return !m.has(o) && q.x1 > b.x0 && q.x0 < b.x1 && q.y1 > b.y0 && q.y0 < b.y1; }; while (i >= 0 && i < all.length && !over(all[i])) i += d; if (i < 0 || i >= all.length) return all; const to = all[i], rest = all.filter(o => !m.has(o)), j = rest.indexOf(to) + (d > 0 ? 1 : 0); return [...rest.slice(0, j), ...l, ...rest.slice(j)]; };
  const m = el('d-menu'), s = new Set(sel.list), go = f => { hideActions(); D.keep(); D.objects = f(D.objects.filter(o => !s.has(o)), sel.list); D.dirty(3); };
  for (const [ic, n, f] of [['up', 'Bring to Front', (r, l) => [...r, ...l]], ['up', 'Bring Forward', (r, l) => past1(l, 1)], ['down', 'Send Backward', (r, l) => past1(l, -1)], ['down', 'Send to Back', (r, l) => [...l, ...r]]]) m.append(button('d-mrow row', `${icon(ic, 21)}<span>${n}</span>`, n, () => go(f))); card(m, { key: 'layers', w: 230, label: 'Layers' });
}
const PIC = d => `<svg width="44" height="14" viewBox="0 0 44 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
function editCard() {
  const body = el('d-card tight'), L = sel.list, ws = L.filter(o => o.w).map(o => o.w), sec = (...n) => { const s = el('d-sec'); s.append(...n); body.append(s); return s; }, T = v => String(+v.toFixed(1)), head = (n, v = '') => el('d-h', `<b>${n}</b><span class="v">${v}</span>`);
  if (ws.length) { const lo = Math.min(...ws), hi = Math.max(...ws), h = head('Width', hi - lo < 0.05 ? T(lo) + ' mm' : T(lo) + '–' + T(hi) + ' mm'); sec(h, D.sizeTiles({ c: L.find(o => o.w).c }, [0.2, 0.3, 0.5, 0.7, 0.9, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8], hi - lo < 0.05 ? +lo.toFixed(2) : -1, w => { edit(sel.list, o => o.w ? D.with(o, { w }) : o); h.lastChild.textContent = T(w) + ' mm'; })); }
  const a = Math.max(...L.map(o => o.a == null ? 1 : o.a)), ha = head('Opacity', Math.round(a * 100) + '%'); let first = true;
  if (!L.some(o => o.pencil)) sec(ha, D.opacityBar(L.find(o => o.c) ? L.find(o => o.c).c : '#8E8E93', a, 0.05, v => { ha.lastChild.textContent = Math.round(v * 100) + '%'; const go = l => l.map(o => D.with(o, { a: v })); if (first) { first = false; swap(go(sel.list), sel.f); } else { const n = go(sel.list), m = new Map(sel.list.map((o, i) => [o, n[i]])); D.objects = D.objects.map(o => m.get(o) || o); sel.list = n; D.dirty(3); } }));
  if (L.some(o => o.w && !o.hl)) sec(head('Line'), D.chips([['Solid', PIC('<path d="M4 7H40"/>')], ['Dashed', PIC('<path d="M4 7H40" stroke-dasharray="4.500 5"/>')], ['Dotted', PIC('<path d="M4 7H40" stroke-dasharray=".1 4.500"/>')]], ['Solid', 'Dashed', 'Dotted'][L.find(o => o.w).dash || 0], v => edit(sel.list, o => o.w ? D.with(o, { dash: ['Solid', 'Dashed', 'Dotted'].indexOf(v) }) : o), 'pic'));
  if (L.every(o => o.t === 'poly' && o.open)) { const S = '<path d="M6 7H38"/>', R = '<path d="M33 2L38 7L33 12"/>', B = '<path d="M11 2L6 7L11 12"/>', FR = '<path d="M30 2.500L38 7L30 11.500Z" fill="currentColor"/>', FB = '<path d="M14 2.500L6 7L14 11.500Z" fill="currentColor"/>', E = [['No Arrows', S], ['Open Arrow', S + R], ['Open Arrows at Both Ends', S + R + B], ['Filled Arrow', S + FR], ['Filled Arrows at Both Ends', S + FR + FB], ['Filled Arrow at Start', S + FB]]; sec(head('Ends'), D.chips(E.map(([n, d]) => [n, PIC(d), n]), E[L[0].head || 0][0], v => edit(sel.list, o => D.with(o, { head: E.findIndex(e => e[0] === v) })), 'pic six')); }
  else if (L.every(isShape)) sec(head('Fill'), D.chips([['None', PIC('<path d="M14.500 1.200H29.500A2.500 2.500 0 0 1 32 3.700V10.300A2.500 2.500 0 0 1 29.500 12.800H14.500A2.500 2.500 0 0 1 12 10.300V3.700A2.500 2.500 0 0 1 14.500 1.200Z"/>')], ['Tint', PIC('<path d="M14.500 1.200H29.500A2.500 2.500 0 0 1 32 3.700V10.300A2.500 2.500 0 0 1 29.500 12.800H14.500A2.500 2.500 0 0 1 12 10.300V3.700A2.500 2.500 0 0 1 14.500 1.200Z" fill="currentColor" fill-opacity=".35"/>')], ['Solid', PIC('<path d="M14.500 1.200H29.500A2.500 2.500 0 0 1 32 3.700V10.300A2.500 2.500 0 0 1 29.500 12.800H14.500A2.500 2.500 0 0 1 12 10.300V3.700A2.500 2.500 0 0 1 14.500 1.200Z" fill="currentColor"/>')]], ['None', 'Tint', 'Solid'][L[0].fill || 0], v => edit(sel.list, o => D.with(o, { fill: ['None', 'Tint', 'Solid'].indexOf(v) })), 'pic'));
  if (!L.every(isShape)) { const b = button('d-wide row', icon('box', 18) + '<span>Add Box</span>', 'Add Box', () => { const f = D.boundsOf(sel.list), e = 3, c = (L.find(o => o.c) || {}).c || D.INK[0]; hideActions(); D.keep(); const box = { t: 'poly', c, w: 0.7, a: 1, p: [f.x0 - e, f.y0 - e, f.x1 + e, f.y0 - e, f.x1 + e, f.y1 + e, f.x0 - e, f.y1 + e] }; D.objects.push(box); select([...sel.list, box]); }); D.clip(b, 12); sec(b); }
  card(body, { key: 'edit', w: 280, label: 'Edit' });
}
D.add = list => { commitText(); D.keep(); D.objects.push(...list); const l = D.tools.find(t => t.k === 'lasso'); if (l) D.pick(l); D.unselect(); select(list); };
D.lassoDone = () => { D.unselect(); D.closePopups(); D.pick(D.beforeLasso && D.tools.includes(D.beforeLasso) ? D.beforeLasso : D.tools.find(t => t.c) || D.tools[0]); };

// ---------- Snapping a moved selection to the shapes, text and pictures round it ----------
function align(list, dx, dy) {
  const b0 = D.boundsOf(list), b = { x0: b0.x0 + dx, x1: b0.x1 + dx, y0: b0.y0 + dy, y1: b0.y1 + dy }, r = (g.snapped ? 6 : 4) / V.s, me = new Set(list), out = { dx, dy, lines: [] }; let bx = r, by = r, lx = null, ly = null;
  const xs = [b.x0, (b.x0 + b.x1) / 2, b.x1], ys = [b.y0, (b.y0 + b.y1) / 2, b.y1];
  for (const o of D.objects) { if (me.has(o) || o.t === 'ink') continue; const q = D.bounds(o), v = V.s; if (q.y1 * v + V.y < 0 || q.y0 * v + V.y > H) continue;
    for (const X of [q.x0, (q.x0 + q.x1) / 2, q.x1]) for (const x of xs) if (Math.abs(X - x) < bx) { bx = Math.abs(X - x); lx = [X, X - x, q]; }
    for (const Y of [q.y0, (q.y0 + q.y1) / 2, q.y1]) for (const y of ys) if (Math.abs(Y - y) < by) { by = Math.abs(Y - y); ly = [Y, Y - y, q]; } }
  if (lx) out.dx += lx[1]; if (ly) out.dy += ly[1];
  if (lx) out.lines.push([lx[0], Math.min(b.y0 + out.dy - dy, lx[2].y0), lx[0], Math.max(b.y1 + out.dy - dy, lx[2].y1)]); if (ly) out.lines.push([Math.min(b.x0 + out.dx - dx, ly[2].x0), ly[0], Math.max(b.x1 + out.dx - dx, ly[2].x1), ly[0]]);
  g.snapped = out.lines.length > 0; return out;
}

// ---------- The ruler ----------
D.ruler = { on: false, x: 0, y: 0, a: 0, alpha: 0 };
const RL = 165.4, RD = 32;
D.toggleRuler = () => { const R = D.ruler; R.on = !R.on; if (R.on) { const [x, y] = mm(W / 2, H / 2), b = R.seen && pt(R.x, R.y); if (!b || b[0] < 0 || b[0] > W || b[1] < 100 || b[1] > H) { R.x = x; R.y = y; if (!R.seen) R.a = 0; } R.seen = 1; } D.dirty(1); };
const onRuler = (x, y) => { const R = D.ruler; if (!R.on) return null; const [X, Y] = mm(x, y), c = Math.cos(R.a), s = Math.sin(R.a), dx = X - R.x, dy = Y - R.y; return { u: dx * c + dy * s, v: -dx * s + dy * c }; };
function drawRuler(c) {
  const R = D.ruler, s = V.s, u = s; c.save(); c.globalAlpha = R.alpha; c.translate(...pt(R.x, R.y)); c.rotate(R.a); const L = RL * u, h = RD * u, shape = new Path2D(); shape.roundRect(-L / 2, -h / 2, L, h, 2 * u);
  c.save(); c.shadowColor = 'rgba(0,0,0,.24)'; c.shadowBlur = 8 * dpr; c.shadowOffsetY = dpr; const hole = new Path2D(); hole.rect(-L, -L, 2 * L, 2 * L); hole.addPath(shape); c.clip(hole, 'evenodd'); c.fillStyle = '#fff'; c.fill(shape); c.restore();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(shape); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1; c.stroke(shape);
  c.fillStyle = 'rgba(0,0,0,.8)'; const t = clamp(0.18 * u, 0.6, 2), ends = RL / 2 - 6.5;
  for (let i = 0; i <= 96; i++) { const d = i % 16 === 0 ? 8 : i % 8 === 0 ? 6 : i % 4 === 0 ? 4.5 : i % 2 === 0 ? 3.2 : 2.2; if (i % 2 && u < 1.7) continue; c.fillRect((-ends + i * 25.4 / 16) * u - t / 2, -h / 2, t, d * u); }
  for (let i = 0; i <= 152; i++) { const d = i % 10 === 0 ? 8 : i % 5 === 0 ? 5.5 : 3.2; if (i % 5 && u < 1.7) continue; c.fillRect((ends - i) * u - t / 2, h / 2 - d * u, t, d * u); }
  c.fillStyle = 'rgba(0,0,0,.85)'; c.textAlign = 'center'; c.textBaseline = 'middle'; const num = (x, y, z, str, up) => { c.save(); c.translate(x * u, y * u); if (!up) c.rotate(Math.PI); c.font = `500 ${z * u}px ${D.FONT}`; c.fillText(str, 0, 0); c.restore(); };
  for (let i = 0; i <= 6; i++) num(-ends + i * 25.4, -RD / 2 + 10.2, 3.4, i, true); num(-ends + 12.7, -RD / 2 + 10.2, 2.2, 'inch', true); for (let i = 0; i <= 15; i++) num(ends - i * 10, RD / 2 - 10.2, 3.4, i, false); num(ends - 5, RD / 2 - 10.2, 2.2, 'cm', false);
  if (live && live.along) { const e = live.along; c.fillStyle = accent(); const q = clamp(0.45 * u, 1.5, 3); c.fillRect(e.u * u - q / 2, e.side < 0 ? -h / 2 : h / 2 - 8 * u, q, 8 * u); }
  c.restore();
  if (R.say) { const d = Math.round(((R.a / RAD) % 360 + 360) % 360), x = V.x + R.x * s + Math.sin(R.a) * (h / 2 + 30) * (Math.cos(R.a) > 0 ? 1 : -1), y = V.y + R.y * s - Math.abs(Math.cos(R.a)) * (h / 2 + 30); pill(c, x, y, (d > 180 ? d - 360 : d) + '°'); }
}
function pill(c, x, y, str) { const w = 9 * str.length + 20; c.save(); c.shadowColor = 'rgba(0,0,0,.15)'; c.shadowBlur = 6 * dpr; c.shadowOffsetY = dpr; c.beginPath(); c.roundRect(x - w / 2, y - 13, w, 26, 13); c.fillStyle = '#fff'; c.fill(); c.restore(); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 0.5; c.stroke(); c.fillStyle = '#000'; c.font = `600 14px ${D.FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(str, x, y + 0.5); }

// ---------- Text, edited where it lies ----------
let ed = null;
const fitText = o => { const c = og, n = D.lines(c, o).length; if (o.card) { let s = o.size, q = o; const h = Math.hypot(o.p[4] - o.p[0], o.p[5] - o.p[1]) * 0.84; while (s > 1.5 && D.lines(c, q).length * s * 1.2 > h) { s *= 0.94; q = D.with(o, { size: s }); } return q; } const h = Math.max(1, n) * o.size * 1.2, a = Math.atan2(o.p[3] - o.p[1], o.p[2] - o.p[0]); return D.with(o, { p: [...o.p.slice(0, 4), o.p[0] - h * Math.sin(a), o.p[1] + h * Math.cos(a)] }); };
function editText(o, isNew) {
  commitText(); D.unselect(); const t = el('d-text', null, 'textarea'); t.value = o.str; t.spellcheck = false; t.setAttribute('aria-label', 'Text'); root.querySelector('.d-stage').append(t); o.hide = true; ed = { o, t, isNew, cur: o };
  t.oninput = () => { ed.cur = fitText(D.with(o, { str: t.value, size: o.card ? 4.94 : o.size, hide: false })); placeEditor(); }; t.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') commitText(); }; placeEditor(); D.dirty(3); t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length);
}
function placeEditor() { if (!ed) return; const o = ed.cur, p = o.p, s = V.s, i = o.card ? 0.08 : 0, w = Math.hypot(p[2] - p[0], p[3] - p[1]), h = Math.hypot(p[4] - p[0], p[5] - p[1]), [x, y] = pt(p[0], p[1]), t = ed.t, k = Math.min(1, o.size * s / 16), z = s / k; /* under 16px Safari zooms the page in on it */ t.style.cssText = `left:${x}px;top:${y}px;width:${w * z}px;height:${h * z}px;padding:${i * w * z}px;font-size:${o.size * z}px;color:${o.c};background:${o.card || 'transparent'};transform:rotate(${Math.atan2(p[3] - p[1], p[2] - p[0])}rad) scale(${k})`; }
function commitText() {
  if (!ed) return; const { o, t, isNew, cur } = ed; ed = null; t.remove(); o.hide = false; if (isNew && !o.card && !t.value.trim()) { D.objects = D.objects.filter(x => x !== o); D.drop(); D.dirty(3); return; }
  if (t.value !== o.str) { if (!isNew) D.keep(); D.objects = D.objects.map(x => x === o ? cur : x); } D.dirty(3);
}
D.addText = () => { const [x, y] = D.middle(), w = 84, o = fitText({ t: 'text', str: '', size: 4.94, c: D.INK[0], p: [x - w / 2, y - 3, x + w / 2, y - 3, x - w / 2, y + 3] }); commitText(); D.unselect(); D.keep(); D.objects.push(o); editText(o, true); };

// ---------- A picture from the visitor's own device; it never leaves the page ----------
D.pickPicture = () => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = async () => { const f = i.files[0]; if (!f) return; try { const b = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); if (!alive) return; const [x, y] = D.middle(), w = Math.min(95, 120 * c.width / c.height) / 2, h = w * c.height / c.width; D.add([{ t: 'img', img: c, p: [x - w, y - h, x + w, y - h, x - w, y + h] }]); } catch { D.notice('photo', 'That picture couldn’t be opened'); } };
  i.click();
};

// ---------- Undo ----------
// A step brings back what was selected too. One whose change is all out of sight does nothing, as in the app.
D.step = d => {
  commitText(); hideActions(); D.closePopups(); const was = D.objects, t = d < 0 ? D.undo() : D.redo(); if (!t) return;
  const a = new Set(was), b = new Set(D.objects), diff = [...was.filter(o => !b.has(o)), ...D.objects.filter(o => !a.has(o))], seen = o => { const q = D.bounds(o); return q.y1 * V.s + V.y > 0 && q.y0 * V.s + V.y < H && q.x1 * V.s + V.x > 0 && q.x0 * V.s + V.x < W; };
  if (diff.length && !diff.some(seen)) { d < 0 ? D.redo() : D.undo(); return; }
  if (sel) for (const o of sel.list) o.hide = false; if (t.s && t.s.length && D.tool.k === 'lasso') select(t.s, true); else if (sel) { gone = sel; sel = null; } D.dirty(3); D.changed();
};

// ---------- The pointer ----------
let g = null, penSeen = false, penId = null, hold = 0;
const fingers = new Map();
const where = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function down(e) {
  const pen = e.pointerType === 'pen';
  if (penId != null && !pen) return;   // the pen is writing: a palm is nothing
  if (pen && (pinch || (g && fingers.has(g.id)))) { dropped(); pinch = null; fingers.clear(); }
  if (wheel && !(g && g.wheel)) { e.preventDefault(); closeWheel(); g = { eat: 1, id: e.pointerId }; return; }
  const [x, y] = where(e), touch = e.pointerType === 'touch'; if (pen) { penSeen = true; penId = e.pointerId; } cancelAnimationFrame(anim);
  if (D.wake(x, y)) { stage.setPointerCapture(e.pointerId); g = { eat: 1, id: e.pointerId }; return; }
  const hadPop = [...D.popups].some(p => !p.keep); D.closePopups();
  if (touch) { fingers.set(e.pointerId, [x, y]); if (fingers.size >= 2) return pinchStart(); }
  if (g) return; stage.setPointerCapture(e.pointerId); if (ed) { commitText(); g = { eat: 1, id: e.pointerId }; return; }
  if (e.button === 2 || (e.button === 0 && e.ctrlKey)) { g = { wheel: 1, id: e.pointerId, t: performance.now(), x, y }; openWheel(x, y); return; }
  if (e.button === 1 || (touch && penSeen)) { g = { pan: 1, id: e.pointerId, x, y, v: [0, 0], t: performance.now() }; return; }
  if (e.button) return; e.preventDefault(); if (onAdd(x, y) && !sel) { g = { add: 1, in: 1, id: e.pointerId }; return D.dirty(3); } const [X, Y] = mm(x, y), t = D.tool; g = { id: e.pointerId, x0: x, y0: y, x, y, sx: x, sy: y, t0: performance.now(), touch };
  const R = onRuler(x, y), near = R && Math.abs(R.u) < RL / 2 + 2 ? (Math.abs(Math.abs(R.v) - RD / 2) * V.s < 16 && Math.abs(Math.abs(R.v) - RD / 2) < 9 ? 'edge' : Math.abs(R.v) < RD / 2 ? 'body' : null) : null;
  if (near === 'body' || (near === 'edge' && !t.c && Math.abs(R.v) < RD / 2)) { g.ruler = [D.ruler.x - X, D.ruler.y - Y]; return; }
  if (t.k !== 'lasso' || !sel) hold = setTimeout(held, 500);
  if (t.c) {
    live = { t: 'ink', p: [X, Y], c: t.c, w: t.w, a: t.k === 'pencil' ? 1 : t.a, hl: t.k === 'highlighter', pencil: t.k === 'pencil', nib: t.k === 'calligraphy' }; if (live.pencil) live.soft = t.soft; if (live.hl) { live.over = t.over; live.round = t.round; } g.ink = t; g.raw = [X, Y];
    if (near === 'edge') { const side = Math.sign(R.v), off = side * (RD / 2 + t.w / 2); live.along = { u: clamp(R.u, -RL / 2, RL / 2), side }; g.edge = { u: live.along.u, off }; live.p = edgeLine(R.u); }
    D.dirty(t.k === 'highlighter' ? 3 : 1);
  } else if (t.k === 'eraser') { g.rub = new Set(); ring = { x, y, on: true }; rub(x, y); }
  else if (t.k === 'lasso') {
    if (sel) {
      let best = null, d = 24; for (const h of handles()) { const q = Math.hypot(h.x - x, h.y - y); if (q < d) { d = q; best = h; } }
      const box = inBox(x, y); if (best && !(box && d > 14 && (best.k !== 'size'))) { g.h = best.k === 'grip' || best.k === 'center' ? 'move' : best.k; g.grip = best.k; g.n = best.n; g.dot = [best.x - x, best.y - y]; } else if (box) g.h = 'move';
      if (g.h) { g.sel = 1; g.f = { ...sel.f }; g.was = !!act; return; } g.off = 1; if (!LT().add) { D.keepSel(); D.unselect(); } }
    loopPts = [X, Y]; g.rect = t.mode === 'Rectangle'; g.loop = [X, Y];
  }
}
function edgeLine(u) { const R = D.ruler, e = g.edge, c = Math.cos(R.a), s = Math.sin(R.a), q = clamp(u, -RL / 2, RL / 2), f = v => [R.x + v * c - e.off * s, R.y + v * s + e.off * c]; if (live) live.along.u = q; return [...f(e.u), ...f(q)]; }
// Held still: before any line, the wheel opens; after one, the shape it was meant as.
function held() {
  if (!g || g.sel || g.pan) return;
  if (!g.moved) { if (live) live = null; if (g.rub) { if (g.rub.size) return; ring.on = false; } if (loopPts) { loopPts = null; if (board) { const [x, y] = [g.x, g.y]; g = { eat: 1, id: g.id }; return pasteBubble(x, y); } } const { id, x, y } = g; g = { wheel: 1, id, t: performance.now(), x, y }; D.dirty(3); return openWheel(x, y); }
  if (!live || g.shape || g.edge || live.t !== 'ink') return; const s = D.perfect(g.raw, 1 / V.s); if (!s || (live.nib && s.kind !== 'line')) return;
  const o = D.with(live, { p: s.p }); if (s.kind === 'line') { if (!o.hl && !o.nib) { o.t = 'poly'; o.open = 1; } } else { o.t = s.kind === 'oval' ? 'oval' : 'poly'; o.nib = false; if (o.hl) { o.fill = 2; o.w = 0; } }
  const p = s.p, [x, y] = mm(g.x, g.y); g.shape = { s, x, y, p: p.slice() }; live = o;
  if (s.kind === 'rect') {       // near a corner it moves two sides, along a side only that one
    const u = (x - p[0]) / (p[2] - p[0]), v = (y - p[1]) / (p[5] - p[1]), q = t => t < 0.25 ? -1 : t > 0.75 ? 1 : 0; let kx = q(u), ky = q(v);
    if (!kx && !ky) { const d = [[u, -1, 0], [1 - u, 1, 0], [v, 0, -1], [1 - v, 0, 1]].sort((a, b) => a[0] - b[0])[0]; kx = d[1]; ky = d[2]; } g.shape.kx = kx; g.shape.ky = ky;
  }
  g.note = D.notice({ Line: 'line', Rectangle: 'box', Circle: 'ring', Oval: 'ring', Triangle: 'tri' }[s.name], s.name, { hold: true, edit: () => { const o = g ? null : lastShape; D.hush(); if (!o || !D.objects.includes(o)) return; const l = D.tools.find(t => t.k === 'lasso'); if (l) { D.pick(l); select([o]); } } });
  D.dirty(3);
}
let lastShape = null;
function reshape(x, y) {
  const q = g.shape, p = q.p, dx = x - q.x, dy = y - q.y; let n; guides = [];
  if (q.s.kind === 'line') { n = D.level([p[0], p[1], p[2] + dx, p[3] + dy]); const a = Math.atan2(n[3] - n[1], n[2] - n[0]) / RAD / 15; if (Math.abs(a - Math.round(a)) < 1e-6) { const e = 0.35; guides = [[n[0] - (n[2] - n[0]) * e, n[1] - (n[3] - n[1]) * e, n[2] + (n[2] - n[0]) * e, n[3] + (n[3] - n[1]) * e]]; } }
  else if (q.s.kind === 'rect') { const one = 1, [x0, y0, x1, , , y1] = p, L = q.kx < 0 ? Math.min(x0 + dx, x1 - one) : x0, R = q.kx > 0 ? Math.max(x1 + dx, x0 + one) : x1, T = q.ky < 0 ? Math.min(y0 + dy, y1 - one) : y0, B = q.ky > 0 ? Math.max(y1 + dy, y0 + one) : y1; n = [L, T, R, T, R, B, L, B]; }
  else { const cx = q.s.kind === 'oval' ? p[0] : (p[0] + p[2] + p[4]) / 3, cy = q.s.kind === 'oval' ? p[1] : (p[1] + p[3] + p[5]) / 3, k = Math.max(0.1, Math.hypot(x - cx, y - cy) / Math.max(1, Math.hypot(q.x - cx, q.y - cy))); n = p.map((v, i) => i % 2 ? cy + (v - cy) * k : cx + (v - cx) * k); }
  live = D.with(live, { p: n });
}
function rub(x, y) {
  const t = D.tool, [X, Y] = mm(x, y), r = t.w / 2, loose = 1 - (t.fine == null ? 100 : t.fine) / 100, ok = o => o.t !== 'text' && o.t !== 'img' && (t.takes === 'All' || (t.takes === 'Ink') === !o.hl); let did = false, out = [];
  for (const o of D.objects) {
    const partial = t.mode === 'Partial';
    if (!ok(o) || !D.near(o, X, Y, r)) { out.push(o); continue; } if (!partial) { did = true; continue; } const c = D.cut(o, X, Y, r, loose); if (!c) { out.push(o); continue; } did = true; out.push(...c);
  }
  if (did) { if (!g.rub.size) { D.keep(); g.rub.add(1); } D.objects = out; D.dirty(3); } else D.dirty(1);
}
function move(e) {
  const [x, y] = where(e);
  if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, [x, y]); if (pinch) return pinchMove(); }
  if (!g) { if (wheel) return wheelHover(x, y); if (D.tool.k === 'eraser' && e.pointerType !== 'touch') { ring = { x, y, on: true }; D.dirty(1); } return; }
  if (g.id !== e.pointerId || g.eat) return; if (g.add) { const q = onAdd(x, y); if (q !== !!g.in) { g.in = q; D.dirty(3); } return; } if (g.wheel) return wheelHover(x, y, true);
  if (g.pan) { fresh0 = false; const now = performance.now(), dt = Math.max(1, now - g.t); g.v = [0.7 * (x - g.x) / dt + 0.3 * g.v[0], 0.7 * (y - g.y) / dt + 0.3 * g.v[1]]; V.x += x - g.x; V.y += y - g.y; g.x = x; g.y = y; g.t = now; keepIn(true); return moved(); }
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [], [X, Y] = mm(x, y); g.x = x; g.y = y;
  if (g.ruler) { g.moved = 1; D.ruler.x = X + g.ruler[0]; D.ruler.y = Y + g.ruler[1]; return D.dirty(1); }
  if (!g.moved && Math.hypot(x - g.x0, y - g.y0) > 4) g.moved = 1;
  if (Math.hypot(x - g.sx, y - g.sy) > 4) { g.sx = x; g.sy = y; clearTimeout(hold); if (!g.sel && !loopPts && !g.shape) hold = setTimeout(held, 500); }
  if (g.sel) return dragSel(x, y, X, Y);
  if (g.shape) { reshape(X, Y); return D.dirty(3); }
  for (const q of evs.length ? evs : [e]) {
    const [a, b] = where(q), [A, B] = mm(a, b);
    if (g.ink) {
      if (g.edge) { live = D.with(live, { p: edgeLine(onRuler(a, b).u) }); continue; } g.raw.push(A, B);
      const p = live.p, n = p.length, lx = g.lx == null ? p[0] : g.lx, ly = g.ly == null ? p[1] : g.ly, d = Math.hypot(A - lx, B - ly) * V.s, k = d / (d + 33 * g.ink.st / 25 + 1e-6); g.lx = lx + (A - lx) * k; g.ly = ly + (B - ly) * k;
      if (Math.hypot(g.lx - p[n - 2], g.ly - p[n - 1]) * V.s > (live.hl ? 0.4 * V.s : 0.35)) p.push(g.lx, g.ly);
    } else if (g.rub) { const d = Math.hypot(a - ring.x, b - ring.y), n = Math.max(1, Math.ceil(d / Math.max(2, D.tool.w * V.s / 3))), { x: px, y: py } = ring; for (let i = 1; i <= n; i++) rub(px + (a - px) * i / n, py + (b - py) * i / n); ring = { x: a, y: b, on: true }; }
    else if (loopPts) { if (g.rect) loopPts = [g.loop[0], g.loop[1], A, g.loop[1], A, B, g.loop[0], B]; else loopPts.push(A, B); }
  }
  if (g.ink && live) { delete live._path; delete live._line; delete live._box; }
  D.dirty(live && live.hl ? 3 : 1);
}
function dragSel(x, y, X, Y) {
  // A handle follows at once; the selection itself allows a landing 6 points, or .12 s.
  if (!g.go) { const far = Math.hypot(x - g.x0, y - g.y0), now = g.grip && g.grip !== 'copy'; if (now ? far < 0.5 : far < 6 && !(performance.now() - g.t0 > 120 && far > 1)) return; }
  if (!g.go) { g.go = g.moved = 1; if (LT().hideUI) hideActions(); D.closePopups(); if (g.h === 'copy') { const c = fresh(sel.list); D.keep(); g.kept = 1; D.objects.push(...c); sel.list = c; g.h = 'move'; } if (!g.stretch) for (const o of sel.list) o.hide = true; D.dirty(3); }
  const f = g.f, [X0, Y0] = mm(g.x0, g.y0); let dx = X - X0, dy = Y - Y0; guides = []; const c = Math.cos(f.a), s = Math.sin(f.a);
  if (g.h === 'move') { const q = align(sel.list, dx, dy); guides = q.lines; g.m = [1, 0, 0, 1, q.dx, q.dy]; g.k = 1; sel.f = { ...f, x: f.x + q.dx, y: f.y + q.dy }; }
  else if (g.h === 'turn') { const [cx, cy] = [f.x, f.y]; let a = Math.atan2(Y - cy, X - cx) - Math.atan2(Y0 - cy, X0 - cx); const o = sel.list[0], line = sel.lone === 'line', base = line ? Math.atan2(o.p[3] - o.p[1], o.p[2] - o.p[0]) : f.a; let d = (base + a) / RAD; const turned = ((a / RAD) % 360 + 540) % 360 - 180;
    if (line) { const near = Math.round(d / 15) * 15, reach = Math.min(4 / Math.max(1, Math.hypot(o.p[2] - o.p[0], o.p[3] - o.p[1]) / 2 * V.s) / RAD, 2); g.caught = Math.abs(d - near) <= reach * (g.caught ? 1.5 : 1); if (g.caught) d = near; } else if (Math.abs(((d % 360) + 540) % 360 - 180) <= 1) d = 0; else if (Math.abs(turned) <= 1) d = base / RAD;      // straight, or as it was; else free
    a = d * RAD - base; if (line) d = (f.a + a) / RAD; const C = Math.cos(a), S = Math.sin(a); g.m = [C, S, -S, C, cx - C * cx + S * cy, cy - S * cx - C * cy]; g.k = 1; sel.f = { ...f, a: d * RAD }; const q = at(0, -1, 0, -60); const t = Math.round(line ? (base + a) / RAD : d); g.say = [...q, ((t + 180) % 360 + 360) % 360 - 180 + '°']; }
  else if (g.h === 'size') { const ox = f.x - f.w * c + f.h * s, oy = f.y - f.w * s - f.h * c, ux = f.w * 2 * c - f.h * 2 * s, uy = f.w * 2 * s + f.h * 2 * c, k = Math.max(0.05, ((X + g.dot[0] / V.s - ox) * ux + (Y + g.dot[1] / V.s - oy) * uy) / (ux * ux + uy * uy)); g.m = [k, 0, 0, k, ox * (1 - k), oy * (1 - k)]; g.k = k; sel.f = { ...f, w: f.w * k, h: f.h * k, x: ox + (f.x - ox) * k, y: oy + (f.y - oy) * k }; g.say = [...at(1, 0, 44), Math.round(k * sel.k * 100) + '%']; }
  else if (g.h === 'wide' || g.h === 'tall') {
    const wide = g.h === 'wide', u = wide ? [c, s] : [-s, c], half = wide ? f.w : f.h, d = dx * u[0] + dy * u[1], k = Math.max(0.05, 1 + d / (2 * half)), ax = f.x - u[0] * half, ay = f.y - u[1] * half, q = k - 1, m = [1 + q * u[0] * u[0], q * u[0] * u[1], q * u[0] * u[1], 1 + q * u[1] * u[1]];
    m.push(ax - m[0] * ax - m[2] * ay, ay - m[1] * ax - m[3] * ay); g.m = m; g.live = 1; sel.f = { ...f, ...(wide ? { w: f.w * k } : { h: f.h * k }), x: f.x + u[0] * half * q, y: f.y + u[1] * half * q }; live = null; g.next = sel.list.map(o => { const n = D.mapped(D.with(o, { hide: false }), m); return o.t === 'text' && !o.card && wide ? fitText(n) : n; });
  } else if (g.h === 'end') { const o = sel.list[0], p = o.p.slice(); p[g.n] += dx; p[g.n + 1] += dy; let q = p; if (isLine(o)) { const r = D.level(g.n ? p : [p[2], p[3], p[0], p[1]]); q = g.n ? r : [r[2], r[3], r[0], r[1]]; } g.live = 1; g.m = 1; g.next = [D.with(o, { p: q, hide: false })]; sel.f = frameOf(g.next); g.endP = q; }
  if (act) act.place(); D.dirty(3);
}
// What a drag, or two fingers, did to the selection: kept in one step, or put back.
function commitSel(q, off) {
  const next = q.live ? q.next : sel.list.map(o => D.mapped(D.with(o, { hide: false }), q.m, q.k)), f = sel.f;
  if (off) { for (const o of sel.list) o.hide = false; sel.f = q.f; } else { if (q.kept) { for (const o of sel.list) o.hide = false; const m = new Map(sel.list.map((o, i) => [o, next[i]])); D.objects = D.objects.map(o => m.get(o) || o); sel.list = next; } else swap(next, f); sel.f = q.h === 'wide' || q.h === 'tall' || q.h === 'end' ? frameOf(sel.list) : f; sel.k *= q.k || 1; }
  selA = q.h === 'move' ? 0 : 1; gripA = 0; g = null; D.dirty(3); if (q.was && !act) actions();
}
function up(e) {
  if (e.pointerId === penId) penId = null;
  fingers.delete(e.pointerId); if (pinch) { if (!fingers.size) pinchEnd(); return; } if (!g || g.id !== e.pointerId) return; clearTimeout(hold); const q = g, [x, y] = where(e), off = e.type === 'pointercancel';
  if (q.wheel) { g = null; return wheelUp(x, y, q); } if (q.eat) { g = null; return; } if (q.add) { g = null; D.dirty(3); return q.in && onAdd(x, y) && !off ? D.insertPage(1, D.pages - 1, { jump: true }) : undefined; }
  if (q.pan) { g = null; const t = performance.now(); let [vx, vy] = t - q.t < 60 ? q.v : [0, 0], last = t; const f = now => { const dt = Math.min(40, now - last); last = now; const k = Math.pow(0.998, dt); V.x += vx * dt; V.y += vy * dt; vx *= k; vy *= k; const a = V.x, b = V.y; keepIn(true); if (a !== V.x) vx *= 0.8; if (b !== V.y) vy *= 0.8; moved(); if (Math.hypot(vx, vy) > 0.03) anim = requestAnimationFrame(f); else glide(settled(V), 250); }; anim = requestAnimationFrame(f); return; }
  if (q.sel) {
    guides = []; if (!q.moved || !q.go) { g = null; const now = performance.now(), o = sel.list.length === 1 && sel.list[0]; if (q.grip === 'copy') { hideActions(); return duplicate(); } if (q.grip) return D.dirty(1); if (o && o.t === 'text' && now - (tapT || 0) < 350) { tapT = 0; hideActions(); return editText(o); } tapT = now; q.was ? hideActions() : actions(); return D.dirty(1); }
    return commitSel(q, off);
  }
  g = null; guides = [];
  if (q.ink && live) {
    const o = live; live = null; if (!q.shape && !q.edge && q.lx != null) { const n = q.raw.length; o.p.push(q.raw[n - 2], q.raw[n - 1]); } delete o.along; const done = D.with(o, {}); if (!off) { D.keep(); D.objects.push(done); } if (q.shape) { lastShape = done; if (q.note) D.hushIn(q.note, 2.5); if (q.s === 'line') flash = null; }
    D.dirty(3);
  } else if (q.rub) { if (e.pointerType === 'touch') ring.on = false; D.dirty(1); }
  else if (loopPts) {
    const p = loopPts, takes = D.tool.takes, kind = o => o.t === 'ink' ? (o.hl ? 'Highlighter' : 'Ink') : o.t === 'text' ? 'Text' : o.t === 'img' ? 'Images' : 'Shapes', may = o => !takes || takes.has(kind(o)), more = l => sel && LT().add ? [...new Set([...sel.list, ...l])] : l, take = l => { D.keepSel(); select(more(l)); };
    loopPts = null; D.dirty(1); if (off) return;
    if (Math.hypot(x - q.x0, y - q.y0) <= 3 && performance.now() - q.t0 < 500) {      // a tap: all the ink there, else the highlights, else the picture or text on top
      if (q.off && !LT().add) { if (LT().prev) D.lassoDone(); return; } const [X, Y] = mm(x, y), hit = D.objects.filter(o => may(o) && D.near(o, X, Y, 5 / V.s)), flat = o => o.t === 'text' || o.t === 'img', ink = hit.filter(o => !o.hl && !flat(o)), hl = hit.filter(o => o.hl), got = ink.length ? ink : hl.length ? hl : hit.slice(-1);
      if (got.length) take(D.whole(got)); else if (sel) { D.keepSel(); D.unselect(); } return;
    }
    const got = D.caught(p).filter(may); if (got.length) take(got);
  }
}
let tapT = 0;
function pasteBubble(x, y) { const r = root.getBoundingClientRect(), [X, Y] = mm(x, y), b = button('d-paste row', icon('paste', 19, 2.200) + '<span>Paste</span>', 'Paste', () => { D.closePopups(); paste(X, Y); }), p = D.popup(() => ({ left: x + r.left, right: x + r.left, top: y + r.top, bottom: y + r.top }), b, { key: 'paste', side: 'above', corner: 20, label: 'Paste', gap: 4 }); setTimeout(() => p.close(), 4000); }

// Two fingers: pan, zoom, turn the ruler; a tap of two undoes, of three redoes.
let pinch = null;
const spread = () => { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
// What one finger had begun is let go, as if it never touched.
function dropped() { clearTimeout(hold); if (g && g.sel) { for (const o of sel ? sel.list : []) o.hide = false; if (sel) sel.f = g.f; } if (g && ((g.rub && g.rub.size) || g.kept)) { const was = g.kept && sel; D.drop(); if (was) { sel = null; hideActions(); } } g = null; live = null; loopPts = null; if (ring) ring.on = false; guides = []; if (wheel) closeWheel(); D.dirty(3); }
function pinchStart() {
  dropped();
  const s = spread(), r = onRuler(s.x, s.y), on = sel && D.tool.k === 'lasso' && sel.lone !== 'line' && [...fingers.values()].every(q => inBox(...q, 24)); pinch = { sel: on, was: !!act, t: performance.now(), n: Math.max(fingers.size, pinch ? pinch.n : 0), at: s, from: s, s: V.s, far: 0, ruler: r && Math.abs(r.u) < RL / 2 && Math.abs(r.v) < RD / 2 + 4 ? { ...D.ruler } : null }; D.dirty(3);
}
function pinchMove() {
  if (fingers.size < 2) return; const s = spread(), p = pinch; p.far = Math.max(p.far, Math.hypot(s.x - p.from.x, s.y - p.from.y), Math.abs(s.d - p.from.d));
  if (p.sel && sel) {       // both on the selection: they carry it, size it and turn it
    let k = s.d / Math.max(1, p.from.d), a = ((s.a - p.from.a) / RAD % 360 + 540) % 360 - 180; if (!p.k0 && Math.abs(k - 1) > 0.04) p.k0 = k > 1 ? 1.04 : 0.96; if (!p.a0 && Math.abs(a) > 4) p.a0 = a > 0 ? 4 : -4;
    if (!p.go) { if (p.far < 6 && !p.k0 && !p.a0) return; p.go = 1; if (LT().hideUI) hideActions(); D.closePopups(); for (const o of sel.list) o.hide = true; g = { sel: 1, h: 'two', moved: 1, go: 1, id: -1, was: p.was, f: { ...sel.f } }; }
    k = p.k0 ? Math.max(0.05, k / p.k0) : 1; if (Math.abs(k - 1) < 0.01) k = 1; a = (p.a0 ? a - p.a0 : 0) * RAD; const C = Math.cos(a) * k, S = Math.sin(a) * k, [fx, fy] = mm(p.from.x, p.from.y), [tx, ty] = mm(s.x, s.y), f = g.f;
    g.k = k; g.m = [C, S, -S, C, tx - C * fx + S * fy, ty - S * fx - C * fy]; sel.f = { x: C * f.x - S * f.y + g.m[4], y: S * f.x + C * f.y + g.m[5], w: f.w * k, h: f.h * k, a: f.a + a }; if (act) act.place(); return D.dirty(3);
  }
  if (p.far < 6) return; fresh0 = false;
  if (p.ruler) { const R = D.ruler, a = Math.round((p.ruler.a + s.a - p.from.a) / RAD) * RAD, c = Math.cos(a - p.ruler.a), q = Math.sin(a - p.ruler.a), [fx, fy] = mm(p.from.x, p.from.y), [tx, ty] = mm(s.x, s.y), dx = p.ruler.x - fx, dy = p.ruler.y - fy; R.a = a; R.x = tx + dx * c - dy * q; R.y = ty + dx * q + dy * c; R.say = 1; return D.dirty(1); }
  const [lo, hi] = limits(), ns = D.locked ? V.s : clamp(p.s * s.d / p.from.d, lo, hi), k = ns / V.s; V.x = s.x - (p.at.x - V.x) * k; V.y = s.y - (p.at.y - V.y) * k; V.s = ns; p.at = s; keepIn(true); moved();
}
function pinchEnd() { const p = pinch; pinch = null; D.ruler.say = 0; if (p.go) return g && commitSel(g, false); if (p.far < 8 && performance.now() - p.t < 300) return D.step(p.n > 2 ? 1 : -1); if (!p.ruler) { const near = Math.abs(V.s / wide() - 1) <= 0.08 && !D.locked; near ? glide(settled(zoomed(wide(), p.at.x, p.at.y)), 350) : glide(settled(V), 250); } D.dirty(1); }
let turnT = 0, wheelT = 0;
function onWheel(e) {
  e.preventDefault(); if (wheel) return; const [x, y] = where(e), k = e.deltaMode === 1 ? 18 : 1, r = onRuler(x, y); cancelAnimationFrame(anim); D.closePopups(); fresh0 = false;
  if (r && !e.ctrlKey && Math.abs(r.u) < RL / 2 && Math.abs(r.v) < RD / 2) { turnT += e.deltaY * k; const d = Math.trunc(turnT / 8); if (d) { turnT -= d * 8; D.ruler.a = Math.round(D.ruler.a / RAD + d) * RAD; } D.ruler.say = 1; clearTimeout(wheelT); wheelT = setTimeout(() => { D.ruler.say = 0; D.dirty(1); }, 700); return D.dirty(1); }
  if (e.ctrlKey || e.metaKey) { if (!D.locked) Object.assign(V, zoomed(V.s * Math.exp(-e.deltaY * k * (Math.abs(e.deltaY) > 40 ? 0.003 : 0.011)), x, y)); } else { V.x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; V.y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; } keepIn(); moved();
}

// ---------- The tool wheel ----------
const RING = [{ r0: 32, r1: 83.7, mid: 57.85, step: 45, n: 6 }, { r0: 86.5, r1: 126.65, mid: 106.575, step: 22.5, n: 12 }], WT = ['pen', 'pencil', 'highlighter', 'eraser', 'lasso', 'ruler'], WC = ['#1F1F21', '#8F8F94', '#FFFFFF', '#F54236', '#FF9400', '#FFED40', '#B8EB59', '#4DB04F', '#59C7FA', '#337AFF', '#9457D1', '#F56699'];
function cellPath(r0, r1, from, to, inset = 0, c = 5, gap = 2.8) {
  const d = gap / 2 + c + inset, R0 = r0 + c + inset, R1 = r1 - c - inset, as = x => Math.asin(clamp(x, -0.999, 0.999)) / RAD, o0 = from + as(d / R1), o1 = to - as(d / R1), i0 = from + as(d / R0), i1 = to - as(d / R0), a = (r, t) => [r * Math.cos(t * RAD), r * Math.sin(t * RAD)], nrm = ([ax, ay], [bx, by]) => { const l = Math.hypot(bx - ax, by - ay); return [(by - ay) / l * c, -(bx - ax) / l * c]; }, P = (r, t, n = [0, 0]) => a(r, t).map((v, k) => (v + n[k]).toFixed(3)).join(' ');
  const nT = nrm(a(R1, o1), a(R0, i1)), nF = nrm(a(R0, i0), a(R1, o0)), C = `A${c} ${c} 0 0 1 `, Ro = R1 + c, Ri = R0 - c;
  return `M${P(Ro, o0)}A${Ro} ${Ro} 0 0 1 ${P(Ro, o1)}${C}${P(R1, o1, nT)}L${P(R0, i1, nT)}${C}${P(Ri, i1)}A${Ri} ${Ri} 0 0 0 ${P(Ri, i0)}${C}${P(R0, i0, nF)}L${P(R1, o0, nF)}${C}${P(Ro, o0)}Z`;
}
let wheel = null; const spare = {};
const toolOf = k => D.tools.find(t => t.k === k) || (k === D.tool.k ? D.tool : spare[k]);
function openWheel(x, y) {
  closeWheel(true); hideActions(true); D.hush(); wheelTold = true; const k = clamp(Math.round(44 * Math.min(W, H) / 834), 39, 49) / 44, R = 129 * k; x = clamp(x, Math.min(R, W / 2), Math.max(W - R, W / 2)); y = clamp(y, Math.min(R, H / 2), Math.max(H - R * 0.9, H / 2));
  const n = el('d-wheel', '<svg viewBox="-170 -170 340 340"><g></g></svg>'), G = n.querySelector('g'), cells = []; n.style.cssText = `left:${x}px;top:${y}px;--k:${k}`; const under = el('d-under'); under.style.cssText = n.style.cssText; root.querySelector('.d-stage').append(under, n); under.animate([{ opacity: 0 }, { opacity: 1 }], 200); n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', 'Tool wheel');
  const shadow = D.svg('g', { class: 'glassy' }, G), cur = D.tool, ink = cur.c ? cur : D.lastInk;
  RING.forEach((r, ri) => { for (let i = 0; i < r.n; i++) {
    const f = 135 + i * r.step, t = f + r.step, mid = (f + t) / 2 * RAD, cx = r.mid * Math.cos(mid), cy = r.mid * Math.sin(mid), tool = ri === 0 && toolOf(WT[i]), q = D.svg('g', { class: 'wc' + (ri ? ' color' : '') }, ri ? G : shadow); q.style.transformOrigin = `${cx}px ${cy}px`; if (!ri && !tool) { q.remove(); continue; }
    D.svg('path', { d: cellPath(r.r0, r.r1, f, t), class: ri ? 'paint' : 'glassfill', ...(ri ? { fill: WC[i] } : {}) }, q); const c = { ri, i, q, cx, cy, tool, color: ri ? WC[i] : null, mid: (f + t) / 2 }; cells.push(c);
    if (ri) { if (cur.c && cur.c === WC[i]) { const d = cellPath(r.r0, r.r1, f, t, 4); D.svg('path', { d, class: 'mk a' }, q); D.svg('path', { d, class: 'mk b' }, q); } }
    else { const a = el('', D.artOf(tool, 36.24)).firstChild; a.setAttribute('x', cx - 36.24 * 0.3); a.setAttribute('y', cy - 18.12); a.setAttribute('width', 36.24 * 0.6); a.setAttribute('height', 36.24); q.append(a); if (tool === cur || (tool.k === 'ruler' && D.ruler.on)) D.svg('path', { d: cellPath(r.r0, r.r1, f, t), class: 'inuse' }, q); }
  } });
  const hub = D.svg('circle', { r: 29.2, class: 'glassfill hub' }, shadow); D.svg('g', { class: 'top' }, G); wheel = { n, under, G, cells, x, y, k, hub, lit: null, top: G.querySelector('.top'), ink }; n.animate(D.calm() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'scale(.86)', opacity: 0 }, { opacity: 1, offset: 0.27 }, { transform: 'scale(1)', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.42,0,.58,1)' }); stage.style.cursor = 'default';
}
function closeWheel(now) { if (!wheel) return; const w = wheel; wheel = null; clearTimeout(w.rest); cursor(); if (now) { w.under.remove(); return w.n.remove(); } w.under.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = () => w.under.remove(); w.n.animate(D.calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.86)', opacity: 0 }], { duration: 200, easing: 'cubic-bezier(0,0,.58,1)', fill: 'forwards' }).onfinish = () => w.n.remove(); }
function hitWheel(x, y) {
  const w = wheel, dx = (x - w.x) / w.k, dy = (y - w.y) / w.k, r = Math.hypot(dx, dy); if (r < 32) return 'hub'; const a0 = Math.atan2(dy, dx) / RAD;
  if (w.modes && r > 85 && r < 137) { const d = ((a0 - w.modes.mid) % 360 + 540) % 360 - 180; if (Math.abs(d) < 22.5) return w.modes.list[d < 0 ? 0 : 1]; } const ri = r < 85.1 ? 0 : r < 136.65 ? 1 : -1; if (ri < 0) return null; const a = ((a0 - 135) % 360 + 360) % 360, i = Math.floor(a / RING[ri].step); return w.cells.find(c => c.ri === ri && c.i === i) || null;
}
function wheelHover(x, y, press) {
  const w = wheel; if (!w) return; if (w.grab) { const q = w.grab; if (q.on || Math.hypot(x - q.x, y - q.y) > 8) { q.on = 1; w.x = clamp(q.wx + x - q.x, 32, W - 32); w.y = clamp(q.wy + y - q.y, 32, H - 32); w.n.style.left = w.x + 'px'; w.n.style.top = w.y + 'px'; w.under.style.left = w.n.style.left; w.under.style.top = w.n.style.top; } return; }
  const s = g && g.tap && g.first; if (s && !g.chain && Math.hypot(x - g.px, y - g.py) > 8) chain(s);
  const c = hitWheel(x, y), h = c === 'hub' || (c && w.ok && !c.mode && !w.ok(c)) ? null : c; if (h === w.lit) return; if (w.lit) w.lit.q.classList.remove('lit'); w.lit = h; clearTimeout(w.rest); if (w.modes && !w.ok && !(h && (h.mode || h.tool === w.modes.tool))) noModes();
  if (h) { h.q.classList.add('lit'); if (press && !w.ok && h.tool && /eraser|lasso/.test(h.tool.k) && !h.mode && !w.modes) w.rest = setTimeout(() => s === h ? chain(h) : showModes(h), 300); }
}
function noModes() { const m = wheel && wheel.modes; if (m) { wheel.modes = null; m.g.remove(); } }
// A press that goes on from its cell to a second one: only what goes with the first stays lit.
function chain(c) {
  const w = wheel; if (!w || !g || g.chain) return; clearTimeout(w.rest); g.chain = 1; const mine = D.tool.c ? D.tool : D.lastInk;
  w.ok = q => q === c || (c.tool ? !!c.tool.c && !!q.color : q.tool === mine); for (const q of w.cells) q.q.classList.toggle('ok', w.ok(q)); w.G.classList.add('chain'); if (c.tool && /eraser|lasso/.test(c.tool.k) && !w.modes) showModes(c);
}
function unchain() { const w = wheel; if (!w) return; w.ok = null; w.G.classList.remove('chain'); noModes(); if (w.lit) { w.lit.q.classList.remove('lit'); w.lit = null; } }
function showModes(c) {
  const w = wheel; if (!w) return; const t = c.tool, names = t.k === 'eraser' ? ['Partial', 'Object'] : ['Freehand', 'Rectangle'], gr = D.svg('g', { class: 'modes' }, w.top), list = names.map((m, i) => { const f = c.mid - 22.5 + i * 22.5, q = D.svg('g', { class: 'wc' + (t.mode === m ? ' now' : '') }, gr), a = (f + 11.25) * RAD, x = 106.575 * Math.cos(a), y = 106.575 * Math.sin(a); q.style.transformOrigin = `${x}px ${y}px`; D.svg('path', { d: cellPath(86.5, 126.65, f, f + 22.5), class: 'glassfill' }, q); if (t.mode === m) D.svg('path', { d: cellPath(86.5, 126.65, f, f + 22.5), class: 'inuse' }, q);
    if (t.k === 'eraser') { const s = D.svg('text', { x, y: y + 4, 'text-anchor': 'middle' }, q); s.textContent = m; } else { const s = el('', icon(i ? 'rectLasso' : 'lasso', 19)).firstChild; s.setAttribute('x', x - 9.5); s.setAttribute('y', y - 9.5); q.append(s); } return { q, tool: t, mode: m }; });
  const a = c.mid * RAD; if (!D.calm()) gr.animate([{ opacity: 0, transform: `translate(${-14 * Math.cos(a)}px,${-14 * Math.sin(a)}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' }); w.modes = { g: gr, list, tool: t, mid: c.mid };
}
function choose(c, first) {
  const set = h => { if (h.color) { const t = D.tool.c ? D.tool : D.lastInk; t.c = h.color; if (t !== D.tool) D.pick(t); } else if (h.tool.k === 'ruler') D.toggleRuler(); else { if (h.mode) h.tool.mode = h.mode; if (!D.tools.includes(h.tool)) { D.tools.splice(D.tools.findIndex(t => t.act), 0, h.tool); D.refill(); } D.pick(h.tool); } };
  if (first && first !== c) set(first); set(c); closeWheel(); D.refresh();
}
function wheelDown(e) { if (!wheel || g) return; const [x, y] = where(e), c = hitWheel(x, y); if (!c) return; e.stopImmediatePropagation(); e.preventDefault(); stage.setPointerCapture(e.pointerId); g = { wheel: 1, tap: 1, id: e.pointerId, t: performance.now(), px: x, py: y, first: c === 'hub' ? null : c }; if (wheel.lit) { wheel.lit.q.classList.remove('lit'); wheel.lit = null; } wheelHover(x, y, true); if (c === 'hub') { wheel.grab = { x, y, wx: wheel.x, wy: wheel.y }; wheel.hub.classList.add('held'); } }
function wheelUp(x, y, q) {
  const w = wheel; if (!w) return; if (w.grab) { const on = w.grab.on; w.grab = null; w.hub.classList.remove('held'); if (!on) closeWheel(); return; }
  const c = hitWheel(x, y); if (q.tap) { clearTimeout(w.rest); const good = c && c !== 'hub' && (c.mode || (q.chain ? w.ok(c) : c === q.first)); if (good) choose(c, c !== q.first && !c.mode ? q.first : null); else unchain(); return; } if (c && c !== 'hub' && performance.now() - q.t > 200) choose(c);
}

// ---------- Cursor, keys ----------
let stage = null;
function cursor() {
  if (!stage || wheel) return; const t = D.tool; if (t.k === 'eraser') { stage.style.cursor = 'none'; return; } if (ring) ring.on = false; if (!t.c) { stage.style.cursor = 'crosshair'; return; }
  const d = clamp(t.w * V.s, 3, 60), R = Math.ceil(d / 2) + 2, svg = t.k === 'highlighter' ? `<svg xmlns='http://www.w3.org/2000/svg' width='${R * 2}' height='${R * 2}'><rect x='${R - d * 0.11}' y='${R - d / 2}' width='${d * 0.22}' height='${d}' rx='${d * 0.1}' fill='${t.c}' stroke='rgba(0,0,0,.35)' stroke-width='.7'/></svg>` : `<svg xmlns='http://www.w3.org/2000/svg' width='${R * 2}' height='${R * 2}'><circle cx='${R}' cy='${R}' r='${d / 2}' fill='${t.c}' stroke='white' stroke-width='.8'/></svg>`, c = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${R} ${R}, crosshair`; if (stage.cur !== c) { stage.cur = c; } stage.style.cursor = c;
}
const baseRefresh = D.refresh; D.refresh = () => { baseRefresh(); cursor(); };
function keys(e) {
  if (!alive || e.target.matches && e.target.matches('input, textarea')) return; const c = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), eat = () => { e.preventDefault(); e.stopPropagation(); };
  if (g && !g.wheel && !g.eat) { if (c || /^(escape|backspace|delete|arrow)/.test(k)) eat(); return; }   // a drag in hand finishes first
  if (k === 'escape') { eat(); if (wheel) closeWheel(); else if (D.closePopups()) ; else if (D.pagesOpen()) D.pagesMenu(false); else if (sel) D.unselect(); else if (D.full) D.fullScreen(false); else D.leave(); return; }
  if (D.pagesOpen()) { if (c && k === 'z') { eat(); D.pagesStep(e.shiftKey ? 1 : -1); } return; } if (c && k === 'z') { eat(); D.step(e.shiftKey ? 1 : -1); } else if (c && (k === '=' || k === '+')) { eat(); D.zoomStep(1); } else if (c && k === '-') { eat(); D.zoomStep(-1); }
  else if (sel && (k === 'backspace' || k === 'delete')) { eat(); remove(); } else if (sel && c && (k === 'c' || k === 'x')) { eat(); copyNow(); if (k === 'x') remove(); } else if (sel && c && k === 'd') { eat(); duplicate(); } else if (c && k === 'v' && board) { eat(); paste(...D.middle()); }
  else if (!c && k.startsWith('arrow') && e.target === root) { const d = 80; eat(); V.y += k === 'arrowup' ? d : k === 'arrowdown' ? -d : 0; V.x += k === 'arrowleft' ? d : k === 'arrowright' ? -d : 0; fresh0 = false; keepIn(); moved(); }
}

// ---------- Opening and leaving: the page grows to its place, and shrinks back ----------
let wheelTold = false, from = null;
D.enter = (rect, done) => {
  if (root) return; W = 0; fresh0 = true; root = D.root = el('', '<div class="d-stage"><canvas class="d-paper"></canvas><canvas class="d-over"></canvas></div><div class="d-pops"></div>'); root.id = 'demo'; root.tabIndex = -1; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Try Notewheel: a note you can write in');
  document.body.append(root); [paper, over] = root.querySelectorAll('canvas'); stage = root.querySelector('.d-stage'); pg = paper.getContext('2d'); og = over.getContext('2d'); if (!D.pages) D.loadNote(); alive = true; D.ruler.alpha = 0; D.full = D.locked = false; from = rect; D.onleave = done;
  for (const k of ['eraser', 'lasso', 'ruler']) spare[k] = D.tools.find(t => t.k === k) || spare[k]; stage.addEventListener('pointerdown', wheelDown); stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move); stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('pointerleave', () => { if (ring) { ring.on = false; D.dirty(1); } }); stage.addEventListener('wheel', onWheel, { passive: false }); root.addEventListener('contextmenu', e => { if (!e.target.closest('textarea, input')) e.preventDefault(); }); root.addEventListener('gesturestart', e => e.preventDefault()); root.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false }); addEventListener('keydown', keys, true);
  D.buildUI(); root.querySelector('.d-chrome').after(root.querySelector('.d-pops')); D.laidOut(); D.refresh(); root.focus({ preventScroll: true }); fly(true);
  setTimeout(() => { if (alive && !wheelTold) { D.notice('wheel', matchMedia('(pointer: coarse)').matches ? 'Hold still for the tool wheel' : 'Right-click or hold still for the tool wheel', { s: 5, hint: true }); } }, 900);
};
function fly(inn) {
  const calm = D.calm(), ms = inn ? 280 : 340, ch = root.querySelector('.d-chrome'), v = V, w = PW * v.s, x = v.x, y = v.y, r = from, k = r ? Math.max(0.08, r.width / w) : 0.4, far = r ? `translate(${r.left}px,${r.top}px) scale(${k}) translate(${-x}px,${-y}px)` : 'scale(.4)', o = { duration: calm ? 200 : ms, easing: 'cubic-bezier(.42,0,.58,1)', fill: inn ? 'none' : 'forwards' }, seq = (a, b) => inn ? [a, b] : [b, a];
  ch.animate(seq({ opacity: 0 }, { opacity: 1 }), { duration: inn ? 250 : 200, fill: inn ? 'none' : 'forwards' }); root.animate(seq({ backgroundColor: 'transparent' }, {}), { ...o, duration: 200, delay: inn ? 0 : calm ? 0 : 140 });
  return stage.animate(calm ? seq({ opacity: 0 }, { opacity: 1 }) : inn ? [{ transform: far, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }] : [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.65 }, { transform: far, opacity: 0 }], { ...o });
}
D.leave = () => {
  if (!root || !alive) return; commitText(); clearTimeout(hold); closeWheel(true); D.unselect(); D.closePopups(null, true); for (const p of [...D.popups]) p.close(true); D.pagesGone(); D.hush(); g = null; live = null; fingers.clear(); pinch = penId = gone = null; cancelAnimationFrame(anim); if (D.calm() || true) D.onleave && D.onleave('start');
  const r = root; r.inert = true; removeEventListener('keydown', keys, true); const a = fly(false); a.onfinish = () => { alive = false; cancelAnimationFrame(loop); loop = 0; r.remove(); root = null; D.onleave && D.onleave('end'); };
};
})();
