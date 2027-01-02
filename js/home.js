// Notewheel site: the home page's scroll. The paper, the iPad and the full-screen button move together;
// the button opens the page itself as an infinite note (js/demo*.js): its headline, iPad and button become
// things to move, edit and draw on, the sheet slides away, and the app's controls come in.
(() => {
'use strict';
const P = window.NotewheelPaper, D = window.NotewheelDemo; if (!P) return;
const $ = s => document.querySelector(s), sheet = $('#sheet'), btn = $('#fs-btn'), layer = $('#hero-layer'), pad = $('#hero-ipad');
let trying = false, frame = 0;
P.setSheet(sheet); P.start();
function place() {
  P.setScroll(); const up = P.lift(), top = sheet.getBoundingClientRect().top, off = !trying && top < -1.5 * innerHeight;
  if (off !== place.off) { place.off = off; for (const n of [$('#paper'), layer]) if (n) n.style.visibility = off ? 'hidden' : ''; }      // long covered by the sheet: nothing to keep ready
  if (layer) layer.style.transform = `translate3d(0, ${-up}px, 0)`;
  if (!btn) return; const y = P.TRY_TOP - up; btn.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  const on = y > P.TRY_TOP - 14 && top > y + 60 && !trying; if (on === btn.on) return; btn.on = on;
  btn.classList.toggle('glass-hidden', !on); btn.tabIndex = on ? 0 : -1; btn.style.pointerEvents = on ? '' : 'none';
  const s = btn.querySelector('svg'); s && s.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 220, fill: 'forwards' });
}
addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); }); }, { passive: true });
addEventListener('resize', () => requestAnimationFrame(place)); place();
if (window.ResizeObserver && $('#hero')) new ResizeObserver(place).observe($('#hero'));
if (!btn || !D) return;
btn.addEventListener('pointerdown', () => { btn.classList.add('pressed'); const up = () => { btn.classList.remove('pressed'); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); }; addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); });

// The page's parts as the note's objects, each exactly where the page shows it. Points to millimeters by the
// note's 100%: a Letter page's width across the window. The origin is the page's dot nearest the middle.
function pageNote() {
  const W = innerWidth, H = innerHeight, s = Math.min(7, Math.max(4, W / 215.9)), gap = P.dotSpacing, near = (v, o) => o + Math.round((v - o) / gap) * gap;
  const x0 = near(W / 2, P.offsetX), y0 = near((H + 60) / 2, P.offsetY), objects = [];
  const box = (x, y, w, h) => [x, y, x + w, y, x, y + h].map((v, i) => (v - (i % 2 ? y0 : x0)) / s), up = 0.038;      // a page's line sits this much of its size lower than the paper's
  const words = (str, x, y, w, h, size, o) => objects.push({ t: 'text', str, size: size / s, p: box(x, y, w, h), ...o });
  for (const o of P.objects) if (o.type === 'text') { const [v, l] = [P.toView(o.x, o.y), P.textLayout(o)]; words(o.text, v.x, v.y, Math.max(o.w, ...l.widths) + 1, l.lines.length * l.lineHeight, o.size, { weight: o.weight, track: o.tracking, lh: o.leading, c: o.color === 'ink' ? '#1D1D1F' : '#6E6E73' }); }
  const go = $('#hero-go .button'), say = $('#hero-go span');
  if (pad && pad.complete && pad.naturalWidth) {
    const r = pad.getBoundingClientRect(), k = Math.min(2710, r.width * Math.min(3, devicePixelRatio || 1) * 1.5) / r.width, u = r.width / 794, edge = Math.round(130 * u * k), c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = Math.round(r.width * k) + 2 * edge; c.height = Math.round(r.height * k) + 2 * edge; g.imageSmoothingQuality = 'high'; g.shadowColor = 'rgba(40,36,28,.24)'; g.shadowBlur = 68 * u * k; g.shadowOffsetY = 26 * u * k; g.drawImage(pad, edge, edge, c.width - 2 * edge, c.height - 2 * edge);
    objects.push({ t: 'img', img: c, edge, p: box(r.left, r.top, r.width, r.height) });
  }
  if (go && say) {
    const r = go.getBoundingClientRect(), q = say.getBoundingClientRect(), m = document.createRange(), font = e => parseFloat(getComputedStyle(e).fontSize), f = font(go);
    m.selectNodeContents(go); const t = [...m.getClientRects()].pop();      // the button is a label: words on a card that takes its color and scales with it
    words(go.textContent.trim(), r.left, r.top, r.width, r.height, f, { label: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(), pad: [(r.width - t.width) / 2 / f, (r.height / f - 1.2) / 2], weight: 600, track: -0.01, lh: 1.2, c: '#FFFFFF' });
    const z = font(say); words(say.innerText.trim(), q.left, q.top + up * z, q.width + 1, q.height, z, { lh: 1.35, c: '#6E6E73' });
  }
  return { objects, view: { s, x: x0, y: y0 }, clear: Math.min(...objects.filter(o => o.t === 'text').map(o => o.p[1] * s + y0)) };
}
D.paper = { get color() { return P.paperColor; }, get dot() { return P.dotColor; }, get gap() { return P.dotSpacing / D.unit; }, get r() { return P.dotRadius / D.unit; } };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const top = async () => { if (scrollY < 2) return; scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); const t = performance.now(); while (scrollY > 1 && performance.now() - t < 1500) await new Promise(requestAnimationFrame); scrollTo(0, 0); };
let slide = null;
btn.addEventListener('click', async () => {
  if (trying) return; trying = true; const body = document.body, parts = [$('.page'), $('#chrome'), layer].filter(Boolean);
  for (const n of parts) n.inert = true; await top(); P.finishAppear(); P.dropNotes(); for (const a of layer.getAnimations()) a.finish(); place();
  const down = innerHeight - sheet.getBoundingClientRect().top + 80; body.classList.add('demo-open', 'demo-moving');
  slide = sheet.animate(calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: `translateY(${down}px)` }], { ...(calm() ? { duration: 250 } : D.spring(0.45, 0.9)), fill: 'forwards' });
  slide.finished.then(() => body.classList.remove('demo-moving'), () => {});
  D.enter(pageNote(), when => {
    if (when === 'start') { P.resetView(); P.layoutHero(false); body.classList.add('demo-moving'); slide.updatePlaybackRate(-1); slide.play(); return; }
    const done = () => { slide.cancel(); body.classList.remove('demo-open', 'demo-moving'); for (const n of parts) n.inert = false; trying = false; place(); btn.focus({ preventScroll: true }); };
    slide.finished.then(done, done);
  });
});
})();
