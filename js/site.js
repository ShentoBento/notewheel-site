// Notewheel site: the theme, the nav, and the line glyphs every page draws.
// Loaded in <head> (sync) so the theme is set before the first paint.
(() => {
'use strict';
const root = document.documentElement;

// ---------- Theme: auto (the system's), or light or dark for this visit ----------
const THEME_KEY = 'notewheel.theme';
function storedTheme() { try { return sessionStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; } }
function applyTheme(t) {
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
  else root.removeAttribute('data-theme');
}
applyTheme(storedTheme());

// ---------- Glyphs: our own simple line drawings on a 24 grid ----------
function gear() {
  // Eight teeth round a ring, and a hole.
  const pts = [];
  const n = 8, ro = 9.2, ri = 7.1;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const w = 0.2;
    for (const [r, da] of [[ri, -0.5 + 0.08], [ro, -w], [ro, w], [ri, 0.5 - 0.08]]) {
      const b = a + da * (Math.PI * 2 / n) * (Math.abs(da) > 0.3 ? 1 : 1);
      pts.push([12 + r * Math.cos(b), 12 + r * Math.sin(b)]);
    }
  }
  return 'M' + pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L') + 'Z M15 12a3 3 0 1 1 -6 0a3 3 0 1 1 6 0Z';
}
const G = {
  expand: 'M20 10V4h-6M20 4l-6.2 6.2M4 14v6h6M4 20l6.2-6.2',
  contract: 'M14 3.5V10h6.5M14 10l6.2-6.2M10 20.5V14H3.5M10 14l-6.2 6.2',
  undo: 'M8 4.5L3.5 9 8 13.5M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  redo: 'M16 4.5L20.5 9 16 13.5M20 9H10a5.5 5.5 0 0 0 0 11h3',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  lock: 'M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11ZM8 11V8a4 4 0 0 1 8 0v3',
  scan: 'M3.5 8.5a2 2 0 0 1 2-2h2.2l1.6-2.2h5.4l1.6 2.2h2.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2ZM15.5 13a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0Z',
  addFile: 'M3.5 7a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2ZM12 10.5v6M9 13.5h6',
  text: 'M4.5 5.5h11M10 5.5v14M18.5 9v10.5M17 9h3M17 19.5h3',
  export: 'M8.5 9.5h-2a1.5 1.5 0 0 0-1.5 1.5v7.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V11a1.5 1.5 0 0 0-1.5-1.5h-2M12 3.5V14M8.5 7L12 3.5 15.5 7',
  calculator: 'M7.5 3.5h9a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM8.75 7.5h6.5M9 11.75h0M12 11.75h0M15 11.75h0M9 15.25h0M12 15.25h0M15 15.25h0',
  settings: gear(),
  photo: 'M4.5 6.5h9M3.5 9a2 2 0 0 1 2-2M3.5 9v8a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4.5M3.8 16.2l4-4 3.4 3.4 2-2 4.6 4.6M18.5 3v6M15.5 6h6',
  page: 'M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8ZM14 3.5V8h4.5M12 10.5v6.5M8.75 13.75h6.5',
  copy: 'M10 8h8a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 18 20h-8a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 10 8ZM5 15.5V5.5A1.5 1.5 0 0 1 6.5 4h8',
  cut: 'M9.6 17a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0ZM19.6 17a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0ZM8.6 15.1L17 3.5M15.4 15.1L7 3.5',
  duplicate: 'M10 8h8a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 18 20h-8a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 10 8ZM5 15.5V5.5A1.5 1.5 0 0 1 6.5 4h8M14 11v6M11 14h6',
  trash: 'M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 12.6a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-12.6M10 10.5v6M14 10.5v6',
  paste: 'M8.5 5h-1A1.5 1.5 0 0 0 6 6.5v13A1.5 1.5 0 0 0 7.5 21h9a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 16.5 5h-1M9 3.5h6v3H9ZM9.5 11h5M9.5 14.5h5M9.5 18h3',
  wheel: 'M20.5 12a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM14.1 9.9l3.9-3.9M9.9 9.9L6 6M9.9 14.1L6 18M14.1 14.1L18 18',
  shapes: 'M12 4.5L20 18.5H4Z',
  connected: 'M4 17.5L10 7l10 9.5',
  connectedDot: 'M10 7h0',
  borrow: 'M14.2 4.3l5.5 5.5-9.2 9.2H6.2L3.5 16.3a1.4 1.4 0 0 1 0-2ZM9 9.5l5.5 5.5M11 19h9',
  ruler: 'M3.5 16.5L16.5 3.5l4 4-13 13ZM7 13l1.5 1.5M9.5 10.5L11.5 12.5M12 8l1.5 1.5M14.5 5.5l2 2',
  record: 'M5 10v4M8 7v10M11 9v6M14 5v14M17 8v8M20 10.5v3',
  folder: 'M3.5 7a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2ZM3.5 10h17',
  link: 'M10.3 13.7a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1.2 1.2M13.7 10.3a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1.2-1.2',
  utilities: 'M12 3a3.5 3.5 0 0 1 3.5 3.5v11a3.5 3.5 0 0 1-7 0v-11A3.5 3.5 0 0 1 12 3ZM12 7.5h0M12 12h0M12 16.5h0',
  lasso: 'M12 4.5c4.4 0 8 2.3 8 5.2s-3.6 5.2-8 5.2-8-2.3-8-5.2 3.6-5.2 8-5.2ZM8.4 14.3c-1.3 1.6-1.2 3.7 1 5.7',
  import: 'M12 3.5v11M8.5 11L12 14.5 15.5 11M4.5 14v4a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4',
  pen: 'M15.5 4.5l4 4L9 19l-5 1 1-5Z',
};
function glyph(name, extra) {
  const d = G[name] || '';
  const sw = extra && extra.width || 1.8;
  let s = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${d}"/>`;
  if (name === 'connected') s += `<circle cx="10" cy="7" r="2.2" fill="currentColor" stroke="none"/>`;
  if (name === 'calculator' || name === 'utilities') s = s.replace('<path d="' + d + '"/>', `<path d="${d.replace(/M[\d.]+ [\d.]+h0/g, '')}"/><path d="${(d.match(/M[\d.]+ [\d.]+h0/g) || []).join('')}" stroke-width="2.6"/>`);
  return s + '</svg>';
}
window.NotewheelGlyphs = { paths: G, svg: glyph };

// ---------- On load ----------
function ready() {
  // Glyphs named in the markup.
  // Added, never set as innerHTML: a .glass carries glass.js's own layer inside it.
  for (const el of document.querySelectorAll('[data-glyph]')) if (!el.querySelector(':scope > svg')) el.insertAdjacentHTML('beforeend', glyph(el.getAttribute('data-glyph')));
  // Continuous corners on everything marked for them (js/corners.js).
  // Elements added later (a page's popups) are clipped as they join the page, before it paints.
  if (window.NotewheelCorners) {
    window.NotewheelCorners.applyAll(document);
    new MutationObserver(list => {
      for (const m of list) for (const n of m.removedNodes) {
        if (n.nodeType !== 1 || n.isConnected) continue;
        if (n.hasAttribute('data-corner')) window.NotewheelCorners.remove(n);
        for (const k of n.querySelectorAll('[data-corner]')) window.NotewheelCorners.remove(k);
      }
      for (const m of list) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.hasAttribute('data-corner')) window.NotewheelCorners.apply(n);
        if (n.firstElementChild) window.NotewheelCorners.applyAll(n);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (/[?&]corners\b/.test(location.search)) {
    addEventListener('load', () => setTimeout(checkCorners, 600));
  }
}

// ---------- Dev check: ?corners ----------
// Every rounded corner on this site is Apple's continuous curve (Website/README.md). This lists each
// visible element whose computed border-radius is above 0 but has no continuous clip (a clip-path
// path()), and outlines it in red. Glass draws its own continuous shape (glass.js), and a circle
// or a half-height capsule has no corner to make continuous, so those pass.
function checkCorners(root) {
  const bad = [];
  for (const el of (root || document).querySelectorAll('body *')) {
    if (!el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map(k => parseFloat(cs[k]) || 0);
    if (!r.some(v => v > 0)) continue;
    if (el.classList.contains('glass') || el.closest('.glass-fx')) continue;
    const w = el.offsetWidth, h = el.offsetHeight;
    if (el instanceof SVGElement && el.ownerSVGElement) continue;   // a border radius does nothing there
    if (r.every(v => v >= Math.min(w, h) / 2 - 0.5)) continue;
    // A layer that draws nothing but a blurred shadow, behind a plate that is cut right (`.sh`).
    if (el.classList.contains('sh') && !el.childNodes.length && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.backgroundImage === 'none' && cs.borderTopWidth === '0px') continue;
    const clipped = n => { const c = getComputedStyle(n); return /^path\(/.test(c.clipPath) || /^path\(/.test(c.webkitClipPath || ''); };
    if (clipped(el)) continue;
    // With a shadow, corners.js clips a generated background layer instead (data-corner-shadow).
    const bg = el.querySelector(':scope > .corner-bg');
    if (bg && [bg, ...bg.querySelectorAll('*')].some(clipped)) continue;
    bad.push(el);
    el.style.outline = '2px solid red';
    el.style.outlineOffset = '-1px';
  }
  const label = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  if (bad.length) console.warn(`Corners: ${bad.length} element(s) with circular corners`, bad.map(label).join(", "));
  else console.info('Corners: every rounded corner is continuous.');
  return bad.map(label);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
else ready();

window.NotewheelSite = {
  checkCorners,
  theme: storedTheme,
  setTheme(t) {
    try { if (t === 'auto') sessionStorage.removeItem(THEME_KEY); else sessionStorage.setItem(THEME_KEY, t); } catch (e) {}
    applyTheme(t);
  },
};
})();

// ---------- A hidden readout for testing on a device ----------
// Hold the logo for a second (or open the page with ?debug) to show what the glass and the canvases are
// doing, with a split test: the glass drawn by WebGL or by plain CSS frost. A screenshot of it during a
// glitch says more than a description (12-12: the glass flickered on the iPad, not on the Mac).
(() => {
  let box = null, text = null, timer = 0, frames = 0, last = performance.now(), raf = 0;
  const count = () => { frames++; raf = requestAnimationFrame(count); };
  const mb = (w, h) => (w * h * 4) / 1048576;
  const size = el => { if (!el) return '-'; const r = el.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; };
  function report() {
    const now = performance.now();
    const fps = Math.round(frames * 1000 / (now - last)); frames = 0; last = now;
    const G = window.NotewheelGlass, P = window.NotewheelPaper;
    const st = G && G.stats ? G.stats() : {};
    let total = 0;
    const cans = [...document.querySelectorAll('canvas')].map(c => { total += mb(c.width, c.height); return `${c.id || c.className || 'canvas'} ${c.width}x${c.height}`; });
    if (P && P.inkCanvas) { total += mb(P.inkCanvas.width, P.inkCanvas.height); cans.push(`ink ${P.inkCanvas.width}x${P.inkCanvas.height}`); }
    const vv = window.visualViewport;
    text.textContent = [
      `glass ${st.mode || 'none'}  switches ${st.switches || 0}  lost ${st.lost || 0}  restored ${st.restored || 0}  ${fps} fps`,
      `glass frame avg ${(st.avgMs || 0).toFixed(2)} ms  max ${(st.maxMs || 0).toFixed(1)} ms`,
      `on screen: glass canvas ${size(document.getElementById('glass-overlay'))}  paper ${size(document.getElementById('paper'))}`,
      `window ${innerWidth}x${innerHeight}  dpr ${devicePixelRatio}  page zoom ${vv ? vv.scale.toFixed(2) : '-'}  offset ${vv ? Math.round(vv.offsetLeft) + ',' + Math.round(vv.offsetTop) : '-'}`,
      `paper zoom ${P ? (P.scale || 1).toFixed(3) : '-'}  ink scale ${P ? (P.inkScale || 0).toFixed(3) : '-'}`,
      `canvases ${total.toFixed(0)} MB: ${cans.join(', ')}`,
      navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 100),
    ].join('\n');
    if (box) for (const b of box.querySelectorAll('button')) b.style.background = b.dataset.mode === st.mode ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.12)';
  }
  function toggle() {
    if (box) { box.remove(); box = null; clearInterval(timer); cancelAnimationFrame(raf); return; }
    box = document.createElement('div');
    box.id = 'debug-readout';
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;max-width:calc(100vw - 16px);padding:8px 10px;color:#fff;background:rgba(0,0,0,.72);border-radius:10px;font:11px/1.35 ui-monospace,Menlo,monospace';
    text = document.createElement('pre');
    text.style.cssText = 'margin:0 0 6px;white-space:pre-wrap;pointer-events:none';
    box.appendChild(text);
    for (const [label, m] of [['Glass: WebGL', 'webgl'], ['Glass: CSS frost', 'fallback'], ['Close', '']]) {
      const b = document.createElement('button');
      b.textContent = label; b.dataset.mode = m;
      b.style.cssText = 'margin:0 6px 0 0;padding:6px 10px;border:0;border-radius:8px;color:#fff;font:inherit;background:rgba(255,255,255,.12)';
      b.addEventListener('click', e => {
        e.stopPropagation();
        if (!m) { toggle(); return; }
        if (window.NotewheelGlass) window.NotewheelGlass.setFallback(m === 'fallback');
        setTimeout(report, 50);
      });
      box.appendChild(b);
    }
    document.body.appendChild(box);
    frames = 0; last = performance.now(); count();
    report(); timer = setInterval(report, 500);
  }
  if (/[?&]debug\b/.test(location.search)) addEventListener('load', toggle);
  // site.js runs in the head, before the logo exists.
  const hook = () => {
  const logo = document.querySelector('.logo');
  if (logo) {
    let hold = 0, held = false;
    logo.style.webkitTouchCallout = 'none';   // no link preview on iOS while it's held
    logo.style.webkitUserSelect = 'none'; logo.style.userSelect = 'none';
    logo.addEventListener('pointerdown', () => { held = false; hold = setTimeout(() => { held = true; toggle(); }, 900); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) logo.addEventListener(t, () => clearTimeout(hold));
    // On the window, in capture, so it runs before a page's own Home handler on the logo.
    window.addEventListener('click', e => { if (held && logo.contains(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); held = false; } }, true);
    logo.addEventListener('contextmenu', e => e.preventDefault());
  }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
