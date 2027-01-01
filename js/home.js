// Notewheel site: the home page's scroll. The paper, the iPad and the full-screen button move together;
// the button opens the demo (js/demo*.js), which grows out of the iPad and shrinks back into it.
(() => {
'use strict';
const P = window.NotewheelPaper, D = window.NotewheelDemo; if (!P) return;
const $ = s => document.querySelector(s), sheet = $('#sheet'), btn = $('#fs-btn'), layer = $('#hero-layer'), pad = $('#hero-ipad');
let trying = false, frame = 0;
P.setSheet(sheet); P.start();
function place() {
  const up = Math.max(0, scrollY) * 0.4; P.setScroll(scrollY);
  if (layer) layer.style.transform = `translate3d(0, ${-up.toFixed(1)}px, 0)`;
  if (!btn) return; const y = P.TRY_TOP - up; btn.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  const on = y > P.TRY_TOP - 14 && sheet.getBoundingClientRect().top > y + 60 && !trying; if (on === btn.on) return; btn.on = on;
  btn.classList.toggle('glass-hidden', !on); btn.tabIndex = on ? 0 : -1; btn.style.pointerEvents = on ? '' : 'none';
  const s = btn.querySelector('svg'); s && s.animate([{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], { duration: 220, fill: 'forwards' });
}
addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); }); }, { passive: true });
addEventListener('resize', () => requestAnimationFrame(place)); place();
if (window.ResizeObserver && $('#hero')) new ResizeObserver(place).observe($('#hero'));
if (!btn || !D) return;
btn.addEventListener('pointerdown', () => { btn.classList.add('pressed'); const up = () => { btn.classList.remove('pressed'); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); }; addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); });
btn.addEventListener('click', () => {
  const r = pad && pad.getBoundingClientRect(); trying = true; place(); document.body.classList.add('demo-open'); for (const n of [$('.page'), $('#chrome'), layer]) if (n) n.inert = true;
  D.enter(r && r.width ? r : btn.getBoundingClientRect(), when => {
    if (when === 'start') return; trying = false; document.body.classList.remove('demo-open'); for (const n of [$('.page'), $('#chrome'), layer]) if (n) n.inert = false; place(); btn.focus({ preventScroll: true });
  });
});
})();
