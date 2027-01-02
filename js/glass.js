/*
 * Notewheel Liquid Glass (glass.js) — one vanilla module, no dependencies.
 *
 * Turns every element with class `glass` into the app's iOS 26 glass, as measured from it: the
 * dotted paper under it heavily blurred and faintly bent (WebGL, drawn from numbers, never from a
 * screenshot), frosted by backdrop-filter where something else (the white sheet) covers the paper,
 * with a crisp white sheen along the top and bottom, a hairline just outside the edge and a soft
 * shadow. Every shape has Apple's continuous corners (js/corners.js: load it first). Glass controls
 * answer a touch as the app's do: they grow, light up, lean after the finger and stretch with it.
 *
 * ── HOW IT IS BUILT ─────────────────────────────────────────────────────────────────────────────
 * • One WebGL canvas, `#glass-overlay`, fixed over the whole viewport and stacked BETWEEN the paper
 *   and the page's content. Under each glass it draws the paper blurred (a gaussian of sigma
 *   --glass-blur: the dots analytically, the ink in 13 taps) and bent a little by a convex bezel at
 *   the rim. The shape is the continuous-cornered box (a fitted superellipse per corner, within
 *   0.2 px of corners.js's curve). Because the sheet sits ABOVE the canvas, the browser itself
 *   hides the paper's glass wherever the sheet scrolls over it: no lag between the two.
 * • Inside each `.glass` element glass.js adds one `span.glass-fx` (z-index -1, under the element's
 *   own children, never taking pointer events) holding:
 *     – frost spans: `backdrop-filter: blur() saturate()`, each sized to exactly the part of the
 *       glass an occluder covers and clipped to the glass's shape (∩ the occluder's continuous
 *       corner where one falls inside), moved every frame;
 *     – a 2D "skin" canvas: tint, the touch's light, the glow under the top and bottom sheen, the
 *       hairline (outside the edge, darkest along the sides) and the sheen (top and bottom, fading
 *       round the ends; a hovering cursor leans it its way);
 *     – a shadow span: box-shadow clipped (evenodd) to outside the glass's continuous outline.
 *   A notched callout's shadow is drawn in its skin instead.
 * • Fallback (no WebGL, lost context, `prefers-reduced-transparency: reduce`, `?fallback` in the
 *   URL, or `window.NotewheelGlassOptions = { fallback: true }`): no canvas; every glass frosts
 *   whole, with the same skin and shadow. A lost context recovers on `webglcontextrestored`.
 *
 * ── THE CONTRACT ────────────────────────────────────────────────────────────────────────────────
 * 1. The page owns `window.NotewheelPaper`, read every frame glass.js runs:
 *      paperColor, dotColor   CSS color strings (dotColor may carry alpha)
 *      dotSpacing, dotRadius  CSS px. Dots sit at paper points (i·dotSpacing, j·dotSpacing).
 *      offsetX, offsetY       where paper point (0, 0) is, in viewport CSS px, after parallax.
 *                             Make them getters of scrollY (or set them in a scroll listener) so
 *                             they are current when glass.js draws.
 *      scale                  1 for now (paper px → CSS px).
 *      inkCanvas              canvas in PAPER coordinates, transparent background, ink and placed
 *                             objects, at `inkScale` canvas px per paper CSS px. May be null.
 *      inkVersion             bump on every change, at most once per frame.
 *      inkDirty               {x, y, width, height} in paper CSS px changed by the last bump, or
 *                             null for "all". Used when inkVersion advanced by exactly 1 since
 *                             glass.js last read it (then a texSubImage2D of that rect); anything
 *                             else re-uploads the whole canvas.
 *      occluders()            viewport rects (DOMRect-likes) of things covering the paper, e.g.
 *                             the sheet; optional `radius` (all corners) or `radii` [tl, tr, br, bl].
 *                             Under them, glass frosts.
 *      dark                   boolean (informational; colors come from paperColor/dotColor).
 *    Changes that come with no scroll, resize, pointer, DOM or CSS-transition event (an inertial
 *    pan driven from your own rAF, say) need `NotewheelGlass.invalidate()`.
 * 2. Glass elements: any element with class `glass`.
 *      Shape: its own box and computed border-radius (capsule, circle, rounded rect), clamped to
 *      half the short side, drawn with continuous corners (keep border-radius: it is the radius
 *      read, and the no-JS fallback). A callout's notch: `data-glass-notch="top|bottom|left|right"`, with
 *      `--glass-notch-at` (px from the left or top edge; default the middle), `--glass-notch-width`
 *      (24) and `--glass-notch-height` (11); the notch stands OUTSIDE the element's box.
 *      `data-glass="clear"` (default) refracts; `data-glass="frosted"` always frosts.
 *      Tracked every frame while anything moves (CSS transforms and scale too); idle at zero.
 *      The element's own children stay on top, crisp and clickable; glass never takes pointer events.
 *      TOUCH (the app's, measured): on every glass control (an element that is, or holds, a button,
 *      link, [role=button|tab], input or select; never a notched callout, a .glass-card or a glass
 *      with `data-glass-static`; `data-glass-interactive` forces it on). Pointer down (any type):
 *      within ~0.1 s the control grows 9%, content and all (at most 16 px wider, 8 px taller), and
 *      lights up (a flash, then ~0.6 while held, more while moving fast); the shadow strengthens.
 *      Dragged: it leans up to 8 px after the finger (rubber band), and the glass alone stretches
 *      3.5% along the drag and narrows 3.5% across. Released: back in ~0.25 s, a whisper of
 *      overshoot. Mouse hover: grows ~3.4%, lights a little, the sheen leans toward the cursor.
 *      Reduce Motion: it only lights up. Visual only: no event is delayed, cancelled or captured.
 *      glass.js owns the element's CSS `scale` and `translate` properties (they compose with the
 *      page's own `transform`, which it reads so the control grows about its visual center): don't
 *      set those two on a .glass. Class `pressed` presses it as a touch at its middle would.
 *      New glass fades in (0.25 s). To make glass leave, add class `glass-hidden` (fades out in
 *      0.25 s), then remove the element. Don't fade a .glass with `opacity`, `filter`, `mask` or
 *      `clip-path` on it or an ancestor: those cut the frost's backdrop in Chrome.
 *      No .glass inside another .glass.
 * 3. LAYERING the page must follow:
 *      paper (and its ink display)        position: fixed, z-index ≤ 0
 *      #glass-overlay                     z-index 1 (glass.js inserts it as body's first child, or
 *                                         put `<canvas id="glass-overlay">` there yourself)
 *      the sheet and any content that     positioned, z-index ≥ 2 (a non-positioned sheet would
 *        covers the paper                 paint UNDER the overlay); list it in occluders()
 *      every .glass                       above all of that: e.g. inside `#chrome`
 *                                         { position: fixed; inset: 0; z-index: 10;
 *                                           pointer-events: none } with pointer-events: auto on
 *                                         each child. .glass elements must be positioned.
 *    Anything else drawn over the paper but not listed in occluders() shows crisp through clear
 *    glass (not bent, not frosted): put it in inkCanvas or occluders().
 *
 * API: window.NotewheelGlass = { invalidate(), refresh(), spring(opts), springEasing(response,
 *      damping), onFrame(cb), stats(), touchState(el), tick(), mode, setFallback(bool) }.
 *      spring({ from, to, response, damping, update(v), done() }) runs a damped spring inside the
 *      glass loop, before glass measures anything, so glass you move with it never lags a frame
 *      (use it for the callout's grow: response 0.238, damping 0.82). springEasing() gives a CSS
 *      linear() easing and duration for the same spring, for things that aren't glass.
 * Optics after the public write-ups (kube.io, "Liquid Glass in the browser"); the code is our own,
 * except one GLSL distance function (sdTri) after Inigo Quilez, credited where it is.
 */
(function () {
  'use strict';
  if (window.NotewheelGlass) return;
  var W = window, D = document;

  // ── Options ─────────────────────────────────────────────────────────────────────────────────
  var userOpts = W.NotewheelGlassOptions || {};
  var forceFallback = /[?&]fallback\b/.test(location.search) || userOpts.fallback === true;
  var mqTransp = W.matchMedia ? W.matchMedia('(prefers-reduced-transparency: reduce)') : null;
  var mqMotion = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var MAX_DPR = userOpts.maxDpr || 2;
  var FADE = 0.25;                         // s, glass in and out
  // Touch: measured from the app's own glass (a 176 x 44 pt pill, 2026-12 recording).
  var TOUCH = {
    grow: 0.09,            // the whole control, its content too, while held (352 → 383 px at 2x)
    growMaxW: 16, growMaxH: 8,   // … but never more than this many px wider / taller (wide bars)
    hoverGrow: 0.38,       // hover grows this share of the press growth (~3.5%)
    follow: 8,             // px the glass leans toward a dragging finger at most (rubber band)
    followSoft: 2.5,       // the band: lean = follow * tanh(distance / (follow * followSoft))
    stretch: 0.035,        // the glass (not its content) stretches along the drag …
    squash: 0.035,         // … and narrows across it, at most
    stretchAt: 40,         // px of drag (or the speed / 25) for ~76% of that
    flash: 0.15,           // s at full brightness after touch-down, then it settles
    held: 0.62,            // brightness while held (1 = the flash), more while moving fast
    hover: 0.22,           // brightness under a hovering cursor
    down: { response: 0.2, damping: 0.8 },        // touch-down: grows within ~0.1 s
    up: { response: 0.3, damping: 0.74 },         // release: back in ~0.3 s, a whisper of overshoot
    lean: { response: 0.16, damping: 0.86 },      // following the finger
    light: { response: 0.14, damping: 1 }         // brightness
  };
  var INTERACTIVE = 'button, a[href], [role=button], [role=tab], input, select, textarea, summary';
  var NOTCH = { w: 24, h: 11, base: 5, tip: 5.5 };

  var glasses = new Map();                 // element -> state
  var mode = 'none';                       // 'webgl' | 'fallback'
  var overlay = null, gl = null, P = null; // P: GL program bits
  var glLost = false;
  var rafId = 0, aliveUntil = 0, lastNow = 0;
  var needScan = true, transitions = 0, lastTransitionEvt = 0, pointerDown = false;
  var springs = [], frameHooks = [];
  var lastDrawKey = '', inkState = { src: null, w: 0, h: 0, version: -1, ok: false };
  var view = { w: 0, h: 0, dpr: 1 };
  var stat = { times: new Float32Array(240), i: 0, n: 0, drawn: 0, frames: 0, lost: 0, restored: 0, switches: 0 };
  var clipPathOK = !!(W.CSS && CSS.supports && (CSS.supports('clip-path', 'path("M0 0L1 0L1 1Z")') ||
                                                CSS.supports('-webkit-clip-path', 'path("M0 0L1 0L1 1Z")')));

  // ── Small helpers ───────────────────────────────────────────────────────────────────────────
  var colorCache = Object.create(null), colorCtx = null;
  function parseColor(str) {
    if (!str) return [0, 0, 0, 0];
    var hit = colorCache[str];
    if (hit) return hit;
    if (!colorCtx) colorCtx = D.createElement('canvas').getContext('2d');
    colorCtx.fillStyle = '#000'; colorCtx.fillStyle = str;
    var s = colorCtx.fillStyle, out;
    if (s[0] === '#') {
      out = [parseInt(s.substr(1, 2), 16) / 255, parseInt(s.substr(3, 2), 16) / 255, parseInt(s.substr(5, 2), 16) / 255, 1];
    } else {
      var m = s.match(/[\d.]+/g) || [0, 0, 0, 1];
      out = [m[0] / 255, m[1] / 255, m[2] / 255, m.length > 3 ? +m[3] : 1];
    }
    colorCache[str] = out;
    return out;
  }
  function num(cs, name, dflt) {
    var v = parseFloat(cs.getPropertyValue(name));
    return isFinite(v) ? v : dflt;
  }
  function str(cs, name, dflt) {
    var v = cs.getPropertyValue(name).trim();
    return v || dflt;
  }
  function wake(ms) {
    var now = performance.now();
    aliveUntil = Math.max(aliveUntil, now + (ms || 250));
    if (!rafId && !D.hidden) rafId = requestAnimationFrame(frame);
  }

  // ── Shape: a rounded box with an optional notch, built in a "notch on top" frame ─────────────
  // Map canonical (notch-on-top) points to the element's local box (w × h).
  function mapper(side, w, h) {
    if (side === 'bottom') return { cw: w, ch: h, f: function (x, y) { return [x, h - y]; }, det: -1 };
    if (side === 'left') return { cw: h, ch: w, f: function (x, y) { return [y, x]; }, det: -1 };
    if (side === 'right') return { cw: h, ch: w, f: function (x, y) { return [w - y, x]; }, det: 1 };
    return { cw: w, ch: h, f: function (x, y) { return [x, y]; }, det: 1 };
  }
  // The notch's key points in the canonical frame, or null. n.lo / n.hi: the straight run of the
  // edge it stands on (between the two corners' smoothing).
  function notchGeo(n, cw) {
    if (!n) return null;
    var half = n.w / 2, f = NOTCH.base;
    var at = n.at == null ? cw / 2 : n.at;
    var lo = n.lo + half + f, hi = n.hi - half - f;
    at = lo <= hi ? Math.min(Math.max(at, lo), hi) : cw / 2;
    var len = Math.hypot(half, n.h);
    var ux = half / len, uy = n.h / len;                      // along the slant, base → tip (x+, y-)
    var t = Math.min(NOTCH.tip, len / 2 - 1), fb = Math.min(f, len / 2 - 1);
    return {
      at: at,
      a: [at - half - f, 0], b: [at - half, 0], c: [at - half + ux * fb, -uy * fb],
      d: [at - ux * t, -n.h + uy * t], tip: [at, -n.h], e: [at + ux * t, -n.h + uy * t],
      g: [at + half - ux * fb, -uy * fb], hh: [at + half, 0], i: [at + half + f, 0]
    };
  }
  // A rounded box as path commands (M, L, C, Z): Apple's continuous corners from corners.js (the
  // website's rule), or circular ones if corners.js didn't load.
  var warnedCorners = false;
  function boxCmds(w, h, r) {
    var NC = W.NotewheelCorners;
    if (NC && NC.commands) return NC.commands(w, h, r);
    if (!warnedCorners) { warnedCorners = true; console.warn('[glass] js/corners.js not loaded: circular corners'); }
    r = Math.max(0, Math.min(r && r.length ? Math.max.apply(null, r) : r, w / 2, h / 2));
    var k = 0.5523 * r;
    return [['M', r, 0], ['L', w - r, 0], ['C', w - r + k, 0, w, r - k, w, r], ['L', w, h - r],
            ['C', w, h - r + k, w - r + k, h, w - r, h], ['L', r, h], ['C', r - k, h, 0, h - r + k, 0, h - r],
            ['L', 0, r], ['C', 0, r - k, r - k, 0, r, 0], ['Z']];
  }
  // The glass's shape (box w × h, corner r, optional notch) as commands in local px, and where the
  // notch ended up (clamped clear of the corners), in the canonical frame's px.
  function shapeCmds(w, h, r, notch) {
    var side = notch ? notch.side : 'top';
    var M = mapper(side, w, h), cw = M.cw, ch = M.ch;
    r = Math.max(0, Math.min(r, cw / 2, ch / 2));
    var cmds = boxCmds(cw, ch, r), at = 0;
    if (notch) {
      var x0 = cmds[0][1], x1 = cmds[1][1];
      var g = notchGeo({ w: notch.w, h: notch.h, at: notch.at, lo: x0, hi: x1 }, cw);
      at = g.at;
      var q2c = function (p0, q, p1) {
        return ['C', p0[0] + 2 / 3 * (q[0] - p0[0]), p0[1] + 2 / 3 * (q[1] - p0[1]),
                p1[0] + 2 / 3 * (q[0] - p1[0]), p1[1] + 2 / 3 * (q[1] - p1[1]), p1[0], p1[1]];
      };
      cmds.splice(1, 0, ['L', g.a[0], g.a[1]], q2c(g.a, g.b, g.c), ['L', g.d[0], g.d[1]], q2c(g.d, g.tip, g.e),
                  ['L', g.g[0], g.g[1]], q2c(g.g, g.hh, g.i));
    }
    var out = cmds.map(function (c) {
      var o = [c[0]];
      for (var i = 1; i < c.length; i += 2) { var q = M.f(c[i], c[i + 1]); o.push(q[0], q[1]); }
      return o;
    });
    out.notchAt = at;
    return out;
  }
  function cmdsToD(cmds, dx, dy) {
    var s = '';
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i];
      s += c[0];
      for (var j = 1; j < c.length; j += 2) s += (j > 1 ? ' ' : '') + (c[j] + dx).toFixed(2) + ' ' + (c[j + 1] + dy).toFixed(2);
    }
    return s;
  }
  // The outline as a dense polyline (local px), for the rim's lighting.
  function cmdsToPoly(cmds, lineStep) {
    lineStep = lineStep || 4;
    var pts = [], cur = [0, 0], first = null;
    var add = function (x, y) { pts.push(x, y); };
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i];
      if (c[0] === 'M') { cur = [c[1], c[2]]; first = cur; add(cur[0], cur[1]); }
      else if (c[0] === 'L' || c[0] === 'Z') {
        var to = c[0] === 'L' ? [c[1], c[2]] : first;
        var n = Math.max(1, Math.ceil(Math.hypot(to[0] - cur[0], to[1] - cur[1]) / lineStep));
        for (var k = 1; k <= n; k++) add(cur[0] + (to[0] - cur[0]) * k / n, cur[1] + (to[1] - cur[1]) * k / n);
        cur = to;
      } else {
        var len = Math.hypot(c[1] - cur[0], c[2] - cur[1]) + Math.hypot(c[3] - c[1], c[4] - c[2]) + Math.hypot(c[5] - c[3], c[6] - c[4]);
        var m = Math.max(2, Math.ceil(len / 1.5));
        for (var t = 1; t <= m; t++) {
          var u = t / m, v = 1 - u;
          add(v * v * v * cur[0] + 3 * v * v * u * c[1] + 3 * v * u * u * c[3] + u * u * u * c[5],
              v * v * v * cur[1] + 3 * v * v * u * c[2] + 3 * v * u * u * c[4] + u * u * u * c[6]);
        }
        cur = [c[5], c[6]];
      }
    }
    // Drop repeats (the closing point, zero-length runs).
    var out = [], lx = NaN, ly = NaN;
    for (var p = 0; p < pts.length; p += 2) {
      if (Math.abs(pts[p] - lx) < 0.05 && Math.abs(pts[p + 1] - ly) < 0.05) continue;
      out.push(pts[p], pts[p + 1]); lx = pts[p]; ly = pts[p + 1];
    }
    if (out.length > 4 && Math.abs(out[0] - lx) < 0.05 && Math.abs(out[1] - ly) < 0.05) out.length -= 2;
    return new Float32Array(out);
  }
  // The shape of glass g at its current swell, cached.
  function shapeOf(g, S) {
    var n = S.n;
    var key = S.w.toFixed(2) + ',' + S.h.toFixed(2) + ',' + S.r.toFixed(2) + (n ? ',' + n.side + n.at + ',' + n.w + ',' + n.h : '');
    if (g.shape && g.shape.key === key) return g.shape;
    var cmds = shapeCmds(S.w, S.h, S.r, n);
    g.shape = { key: key, cmds: cmds, d: cmdsToD(cmds, 0, 0), poly: null, notchAt: cmds.notchAt };
    return g.shape;
  }
  // The shader's stand-in for a continuous corner: a superellipse corner with extents (ex, ey) and
  // exponent n, fitted to corners.js's curve (within 0.2 px for corners up to 34 px; a capsule's
  // ends, where the smoothing gives way, fit as well).
  function cornerModel(w, h, r) {
    r = Math.max(1e-3, Math.min(r, w / 2, h / 2));
    var sm = W.NotewheelCorners ? (W.NotewheelCorners.smoothing || 0.6) / 0.6 : 0;
    var ta = Math.max(0, Math.min(1, (w / 2 / r - 1) / 0.6)) * sm, tb = Math.max(0, Math.min(1, (h / 2 / r - 1) / 0.6)) * sm;
    return [(1 + 0.08 * ta + 0.1 * ta * tb) * r, (1 + 0.08 * tb + 0.1 * ta * tb) * r, 2 + 0.1 * (ta + tb) + 0.25 * ta * tb];
  }

  // ── Per-glass state ─────────────────────────────────────────────────────────────────────────
  function attach(el) {
    var fx = D.createElement('span');
    fx.className = 'glass-fx';
    fx.setAttribute('aria-hidden', 'true');
    var shadow = D.createElement('span');     // the shadow, outside the (swollen) glass only
    shadow.className = 'glass-shadow';
    fx.appendChild(shadow);
    var skin = D.createElement('canvas');
    skin.className = 'glass-skin';
    fx.appendChild(skin);
    el.insertBefore(fx, el.firstChild);
    el.classList.add('glass-on');
    var g = {
      el: el, fx: fx, skin: skin, shadow: shadow, frosts: [], cs: getComputedStyle(el),
      w: el.offsetWidth, h: el.offsetHeight, styleDirty: true, skinKey: '',
      fade: 0, alpha: 0, aKey: '', swx: 0, swy: 0, scale: 1, lean: [0, 0], pc: null, shadowKey: '', ixKey: '', shape: null,
      radius: 0, notch: null, frosted: false, lens: null, frostKey: '', vis: null, interactive: false,
      ix: { held: null, hover: null, classPress: false, pressAt: 0, base: null,
            v: { grow: 0, bright: 0, ox: 0, oy: 0, st: 0, ux: 1, uy: 0 }, dv: { grow: 0, bright: 0, ox: 0, oy: 0, st: 0 } }
    };
    if (ro) ro.observe(el);
    glasses.set(el, g);
    return g;
  }
  function detach(g, keepNode) {
    if (ro) ro.unobserve(g.el);
    if (!keepNode && g.fx.parentNode) g.fx.parentNode.removeChild(g.fx);
    g.el.classList.remove('glass-on', 'glass-fading');
    g.el.style.removeProperty('scale');
    g.el.style.removeProperty('translate');
    g.el.style.removeProperty('--glass-shadow-k');
    g.el.style.removeProperty('--glass-r');
    g.el.style.removeProperty('--glass-a');
    glasses.delete(g.el);
  }
  function scan() {
    needScan = false;
    var list = D.querySelectorAll('.glass'), seen = new Set();
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.closest('.glass-fx')) continue;
      seen.add(el);
      if (!glasses.has(el)) attach(el);
    }
    glasses.forEach(function (g, el) { if (!seen.has(el)) detach(g, !el.isConnected); });
  }

  // Read the element's style: shape, mode and look. Only when marked dirty.
  function readStyle(g) {
    g.styleDirty = false;
    var cs = g.cs, el = g.el;
    var rr = cs.borderTopLeftRadius || '0';
    var rv = parseFloat(rr) || 0;
    if (rr.indexOf('%') > 0) rv = rv / 100 * Math.min(g.w, g.h);
    g.radius = rv;
    el.style.setProperty('--glass-r', Math.min(rv, g.w / 2, g.h / 2) + 'px');
    g.frosted = el.getAttribute('data-glass') === 'frosted';
    // Touch: every glass control (a button or link, or a pill holding them); never a callout, a
    // card, a tip or a disc, and never with data-glass-static. data-glass-interactive forces it on.
    var was = g.interactive;
    g.interactive = !el.hasAttribute('data-glass-static') && (el.hasAttribute('data-glass-interactive') ||
      (!el.hasAttribute('data-glass-notch') && !el.classList.contains('glass-card') &&
       (el.matches(INTERACTIVE) || !!el.querySelector(INTERACTIVE))));
    if (was && !g.interactive) { g.ix.held = null; g.ix.hover = null; }
    var side = el.getAttribute('data-glass-notch');
    if (side === 'top' || side === 'bottom' || side === 'left' || side === 'right') {
      var at = cs.getPropertyValue('--glass-notch-at').trim();
      g.notch = {
        side: side, at: at ? parseFloat(at) : null,
        w: num(cs, '--glass-notch-width', NOTCH.w), h: num(cs, '--glass-notch-height', NOTCH.h)
      };
    } else g.notch = null;
    var bez = cs.getPropertyValue('--glass-bezel').trim();
    g.lens = {
      bezel: bez && bez !== 'auto' ? parseFloat(bez) : 0,
      refraction: num(cs, '--glass-refraction', 0.45),
      magnify: num(cs, '--glass-magnify', 1.02),
      shade: num(cs, '--glass-edge-shade', 0),
      blur: num(cs, '--glass-blur', 4.5)
    };
    g.look = {
      tint: str(cs, '--glass-tint', 'rgba(255,255,255,0.1)'),
      outline: parseColor(str(cs, '--glass-outline', 'rgba(0,0,0,0.22)')),
      outlineW: num(cs, '--glass-outline-width', 0.5),
      rim: num(cs, '--glass-rim', 0.8), rimBack: num(cs, '--glass-rim-back', 0.72),
      rimW: num(cs, '--glass-rim-width', 1.5), rimColor: str(cs, '--glass-rim-color', '255,255,255'),
      glow: num(cs, '--glass-glow', 0.45), glowW: num(cs, '--glass-glow-width', 5),
      glowB: num(cs, '--glass-glow-back', 0.5), glowBW: num(cs, '--glass-glow-width-back', 10),
      light: num(cs, '--glass-press-light', 0.92), lightRGB: str(cs, '--glass-press-rgb', '255,255,255'),
      shOp: num(cs, '--glass-shadow-opacity', 0.07), shR: num(cs, '--glass-shadow-radius', 8) * num(cs, '--glass-shadow-blur', 2) / 2,
      shY: num(cs, '--glass-shadow-y', 2), shRGB: str(cs, '--glass-shadow-rgb', '0,0,0')
    };
  }

  // The glass's shape in the element's local px: its box grown by the stretch on each axis (the
  // glass only: the touch's uniform growth scales the element, content and all, with CSS `scale`).
  function swollen(g) {
    var sx = g.swx || 0, sy = g.swy || 0, n = g.notch, w = g.w + 2 * sx, h = g.h + 2 * sy;
    var ns = n ? (n.side === 'top' || n.side === 'bottom' ? sx : sy) : 0;
    return {
      sx: sx, sy: sy, w: w, h: h, r: Math.max(0, Math.min(g.radius + Math.min(sx, sy), w / 2, h / 2)),
      n: n ? { side: n.side, at: n.at == null ? null : n.at + ns, w: n.w, h: n.h } : null
    };
  }

  // ── The skin: tint, the touch's light, the inner glow, the hairline and the sheen ───────────
  // The app's glass (measured at 2x on its paper): a hairline just OUTSIDE the edge, darkest along
  // the sides (~22% black), faint where the sheen runs; inside it a crisp white sheen ~1.5 px wide
  // along the top and the bottom (~0.75 white), fading round the ends; a soft glow 5-6 px deep
  // under both; the interior barely whiter than the paper.
  function drawSkin(g) {
    var S = swollen(g), w = S.w, h = S.h, n = S.n, L = g.look, ix = g.ix.v;
    if (!g.w || !g.h || !L) return;
    var dpr = Math.min(W.devicePixelRatio || 1, 3);
    var res = dpr * (g.scale > 1.02 ? 1 + TOUCH.grow : 1);   // crisp while the control is grown
    var bright = Math.max(0, ix.bright), lean = g.lean || [0, 0];
    var key = [w.toFixed(2), h.toFixed(2), S.r.toFixed(2), n ? n.side + n.at + n.w + n.h : '', res, L.tint, L.outline.join(), L.outlineW, L.rim, L.rimBack,
               L.rimW, L.rimColor, L.glow, L.glowW, L.glowB, L.glowBW, L.light, L.shOp, L.shR, L.shY, bright.toFixed(3), lean[0].toFixed(2), lean[1].toFixed(2)].join('|');
    if (key === g.skinKey) return;
    g.skinKey = key;
    // The canvas keeps one size through a touch (room for the whole stretch), so a touch only redraws.
    var slack = g.interactive ? Math.ceil(Math.max(g.w, g.h) * TOUCH.stretch / 2) + 2 : 0;
    var m = (n ? Math.ceil(Math.max(n.h, L.shR * 2 + Math.abs(L.shY)) + 4) : 2) + slack + 1;
    var c = g.skin, cw = g.w + 2 * m, ch = g.h + 2 * m;
    var bw = Math.max(1, Math.round(cw * res)), bh = Math.max(1, Math.round(ch * res));
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    c.style.left = -m + 'px'; c.style.top = -m + 'px';
    c.style.width = cw + 'px'; c.style.height = ch + 'px';
    var x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, bw, bh);
    x.setTransform(res, 0, 0, res, (m - S.sx) * res, (m - S.sy) * res);
    var shp = shapeOf(g, S);
    var path = new Path2D(shp.d);

    if (n && L.shOp > 0) {                     // a notched callout casts its own shadow
      var far = 4 * (cw + ch);
      x.save();
      x.shadowColor = 'rgba(' + L.shRGB + ',' + L.shOp + ')';
      x.shadowBlur = L.shR * 2 * res; x.shadowOffsetX = far * res; x.shadowOffsetY = L.shY * res;
      x.translate(-far, 0); x.fillStyle = '#000'; x.fill(path);
      x.restore();
      x.save(); x.globalCompositeOperation = 'destination-out'; x.fill(path); x.restore();
    }
    x.fillStyle = L.tint; x.fill(path);         // tint
    if (bright > 0.001 && L.light > 0) {        // the touch's light
      x.fillStyle = 'rgba(' + L.lightRGB + ',' + Math.min(1, bright * L.light).toFixed(3) + ')';
      x.fill(path);
    }
    if (L.glow > 0 || L.glowB > 0) {            // the soft glow under the top and over the bottom sheen
      var gt = Math.min(L.glowW, h * 0.3) / h, gb = Math.min(L.glowBW, h * 0.4) / h, gr = x.createLinearGradient(0, 0, 0, h);
      var gc = function (a) { return 'rgba(' + L.rimColor + ',' + Math.max(0, a).toFixed(3) + ')'; };
      gr.addColorStop(0, gc(L.glow)); gr.addColorStop(gt * 0.4, gc(L.glow * 0.45)); gr.addColorStop(gt, gc(0));
      gr.addColorStop(1 - gb, gc(0)); gr.addColorStop(1 - gb * 0.5, gc(L.glowB * 0.45)); gr.addColorStop(1, gc(L.glowB));
      x.fillStyle = gr; x.fill(path);
    }

    var poly = shp.poly || (shp.poly = cmdsToPoly(shp.cmds)), N = poly.length / 2;
    var area = 0, i;
    for (i = 0; i < N; i++) { var j = (i + 1) % N; area += poly[2 * i] * poly[2 * j + 1] - poly[2 * j] * poly[2 * i + 1]; }
    var sgn = area > 0 ? 1 : -1;                // y-down: positive area = clockwise on screen
    var px = 1 / res;
    // Vertex normals (outward).
    var nx = new Float32Array(N), ny = new Float32Array(N);
    for (i = 0; i < N; i++) {
      var a = (i - 1 + N) % N, b = (i + 1) % N;
      var tx = poly[2 * b] - poly[2 * a], ty = poly[2 * b + 1] - poly[2 * a + 1];
      var l = Math.hypot(tx, ty) || 1;
      nx[i] = sgn * ty / l; ny[i] = -sgn * tx / l;
    }
    // A stroke along the outline, offset `inset` inward, its alpha per segment from fn(mx, my) (the
    // segment's normal). Consecutive segments of one brightness are one sub-path (butt caps): no
    // bright dots where segments would overlap.
    var BUCKETS = 32;
    var runs = function (fn, inset, width, rgb) {
      var lv = new Array(N);
      for (var k = 0; k < N; k++) {
        var k2 = (k + 1) % N;
        var mx = (nx[k] + nx[k2]) / 2, my = (ny[k] + ny[k2]) / 2, ml = Math.hypot(mx, my) || 1;
        lv[k] = Math.min(BUCKETS, Math.max(0, Math.round(Math.min(fn(mx / ml, my / ml), 1) * BUCKETS)));
      }
      var st = 0;
      while (st < N && lv[st] === lv[(st - 1 + N) % N]) st++;   // begin at a change
      if (st === N) st = 0;
      var px0 = function (q) { return poly[2 * q] - nx[q] * inset; }, py0 = function (q) { return poly[2 * q + 1] - ny[q] * inset; };
      var paths = {};
      for (var c2 = 0; c2 < N; c2++) {
        var k0 = (st + c2) % N, k1 = (k0 + 1) % N, bk = lv[k0];
        if (!bk) continue;
        var pth = paths[bk] || (paths[bk] = new Path2D());
        if (c2 === 0 || lv[(k0 - 1 + N) % N] !== bk) pth.moveTo(px0(k0), py0(k0));
        pth.lineTo(px0(k1), py0(k1));
      }
      x.lineCap = 'butt'; x.lineJoin = 'round'; x.lineWidth = width;
      for (var bkt in paths) {
        x.strokeStyle = 'rgba(' + rgb + ',' + (bkt / BUCKETS).toFixed(3) + ')';
        x.stroke(paths[bkt]);
      }
    };
    // The hairline, just outside the edge: full along the sides, faint under the sheen.
    var oc = L.outline, ow = Math.max(L.outlineW, px);
    if (oc[3] > 0) {
      runs(function (mx, my) { return oc[3] * (1 - 0.7 * my * my); }, -ow / 2,
           ow, Math.round(oc[0] * 255) + ',' + Math.round(oc[1] * 255) + ',' + Math.round(oc[2] * 255));
    }
    // The sheen: top and bottom, fading round the ends; a hovering cursor leans it its way, a touch
    // brightens it a little.
    var rw = Math.max(L.rimW, px), boost = 1 + 0.25 * Math.min(1, bright);
    runs(function (mx, my) {
      var v = Math.abs(my), base = (my < 0 ? L.rim : L.rimBack) * Math.max(0, (Math.pow(v, 1.6) - 0.04) / 0.96);
      var toward = lean[0] * mx + lean[1] * my;   // > 0 on the cursor's side
      var tilt = Math.max(0.3, Math.min(1.8, 1 + 0.8 * toward));
      return base * tilt * boost + L.rim * 0.5 * Math.max(0, toward);
    }, rw / 2, rw, L.rimColor);
  }

  // ── Frost: backdrop-filter spans over exactly the covered part of each glass ────────────────
  function frostSpan(g, i) {
    while (g.frosts.length <= i) {
      var s = D.createElement('span');
      s.className = 'glass-frost';
      g.fx.insertBefore(s, g.skin);
      g.frosts.push({ el: s, key: '' });
    }
    return g.frosts[i];
  }
  function setFrost(g, pieces, sx, sy, rect) {
    // pieces: [{x, y, w, h, radii}] in viewport px. Convert to the element's local px.
    var S = swollen(g), r = S.r, shp = pieces.length ? shapeOf(g, S) : null;
    for (var i = 0; i < pieces.length; i++) {
      var pc = pieces[i], f = frostSpan(g, i);
      var lx = (pc.x - rect.left) / sx, ly = (pc.y - rect.top) / sy, lw = pc.w / sx, lh = pc.h / sy;
      var key = lx.toFixed(2) + ',' + ly.toFixed(2) + ',' + lw.toFixed(2) + ',' + lh.toFixed(2) + ',' + pc.radii + ',' + shp.key;
      if (key === f.key) continue;
      f.key = key;
      var st = f.el.style;
      st.display = 'block';
      st.width = lw + 'px'; st.height = lh + 'px';
      st.transform = 'translate(' + lx + 'px,' + ly + 'px)';
      var rad = pc.radii ? pc.radii.map(function (v) { return v / Math.min(sx, sy); }) : [0, 0, 0, 0];
      if (!clipPathOK) {   // no clip-path: path(): round the corners the piece shares with the glass
        var e = 0.05, R = r, x0 = lx + S.sx, y0 = ly + S.sy;
        if (Math.abs(x0) < e && Math.abs(y0) < e) rad[0] = R;
        if (Math.abs(x0 + lw - S.w) < e && Math.abs(y0) < e) rad[1] = R;
        if (Math.abs(x0 + lw - S.w) < e && Math.abs(y0 + lh - S.h) < e) rad[2] = R;
        if (Math.abs(x0) < e && Math.abs(y0 + lh - S.h) < e) rad[3] = R;
      }
      var cp = null;
      if (clipPathOK && pc.occ) {
        // An occluder's (continuous) corner falls inside this piece: clip to glass ∩ occluder.
        var o = pc.occ, oc = cmdsToPoly(boxCmds(o.w, o.h, o.r), 1e9);
        for (var q = 0; q < oc.length; q += 2) { oc[q] = (oc[q] + o.x - rect.left) / sx; oc[q + 1] = (oc[q + 1] + o.y - rect.top) / sy; }
        var gp = shp.poly || (shp.poly = cmdsToPoly(shp.cmds)), sub = new Float32Array(gp.length);
        for (q = 0; q < gp.length; q += 2) { sub[q] = gp[q] - S.sx; sub[q + 1] = gp[q + 1] - S.sy; }
        cp = 'path("' + polyD(clipConvex(sub, oc), -lx, -ly) + '")';
        rad = [0, 0, 0, 0];
      } else if (clipPathOK) {
        cp = 'path("' + cmdsToD(shp.cmds, -lx - S.sx, -ly - S.sy) + '")';
      }
      st.borderRadius = rad.map(function (v) { return v + 'px'; }).join(' ');
      if (cp) { st.clipPath = cp; st.webkitClipPath = cp; }
    }
    for (; i < g.frosts.length; i++) {
      if (g.frosts[i].key !== 'off') { g.frosts[i].key = 'off'; g.frosts[i].el.style.display = 'none'; }
    }
  }
  // Sutherland–Hodgman: polygon `sub` (flat x, y pairs) clipped by the convex polygon `clip`.
  function clipConvex(sub, clip) {
    var n = clip.length / 2, area = 0, i;
    for (i = 0; i < n; i++) { var j = (i + 1) % n; area += clip[2 * i] * clip[2 * j + 1] - clip[2 * j] * clip[2 * i + 1]; }
    var sg = area > 0 ? 1 : -1, pts = Array.prototype.slice.call(sub);
    for (i = 0; i < n && pts.length >= 6; i++) {
      var ax = clip[2 * i], ay = clip[2 * i + 1], bx = clip[(2 * i + 2) % clip.length], by = clip[(2 * i + 3) % clip.length];
      var ex = bx - ax, ey = by - ay;
      if (Math.abs(ex) + Math.abs(ey) < 1e-6) continue;
      var side = function (x, y) { return sg * (ex * (y - ay) - ey * (x - ax)); };
      var out = [], m = pts.length / 2;
      for (var k = 0; k < m; k++) {
        var px = pts[2 * k], py = pts[2 * k + 1], k2 = (k + 1) % m, qx = pts[2 * k2], qy = pts[2 * k2 + 1];
        var sp = side(px, py), sq = side(qx, qy);
        if (sp >= 0) out.push(px, py);
        if ((sp >= 0) !== (sq >= 0)) { var t = sp / (sp - sq); out.push(px + (qx - px) * t, py + (qy - py) * t); }
      }
      pts = out;
    }
    return pts;
  }
  function polyD(pts, dx, dy) {
    if (pts.length < 6) return 'M0 0Z';
    var s = 'M';
    for (var i = 0; i < pts.length; i += 2) s += (i ? 'L' : '') + (pts[i] + dx).toFixed(2) + ' ' + (pts[i + 1] + dy).toFixed(2);
    return s + 'Z';
  }
  // The parts of box b (viewport) under the occluders, each with the occluder's rounded corners
  // where they fall inside the piece.
  function occludedPieces(b, occ) {
    var out = [];
    for (var i = 0; i < occ.length; i++) {
      var o = occ[i];
      var ox = o.left != null ? o.left : o.x, oy = o.top != null ? o.top : o.y;
      var ow = o.width, oh = o.height;
      var x0 = Math.max(b.x, ox), y0 = Math.max(b.y, oy);
      var x1 = Math.min(b.x + b.w, ox + ow), y1 = Math.min(b.y + b.h, oy + oh);
      if (x1 - x0 < 0.01 || y1 - y0 < 0.01) continue;
      var rad = o.radii || (o.radius ? [o.radius, o.radius, o.radius, o.radius] : null), radii = null;
      if (rad) {
        var e = 0.01;
        var tl = Math.abs(x0 - ox) < e && Math.abs(y0 - oy) < e ? rad[0] : 0;
        var tr = Math.abs(x1 - ox - ow) < e && Math.abs(y0 - oy) < e ? rad[1] : 0;
        var br = Math.abs(x1 - ox - ow) < e && Math.abs(y1 - oy - oh) < e ? rad[2] : 0;
        var bl = Math.abs(x0 - ox) < e && Math.abs(y1 - oy - oh) < e ? rad[3] : 0;
        if (tl || tr || br || bl) radii = [tl, tr, br, bl];
      }
      out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, radii: radii, occ: radii ? { x: ox, y: oy, w: ow, h: oh, r: rad } : null });
    }
    return out;
  }

  // ── The shadow: a box-shadow outside the continuous shape only ─────────────────────────────
  // box-shadow follows a circular border-radius and a clip-path would cut it, so the shadow span
  // sits a little inside the glass (its spread makes up the difference: the blur hides the corner's
  // curve) and is clipped (evenodd) to everything OUTSIDE the glass's continuous outline.
  var clipEvenOdd = !!(W.CSS && CSS.supports && (CSS.supports('clip-path', 'path(evenodd, "M0 0L1 0L1 1Z")') ||
                                                 CSS.supports('-webkit-clip-path', 'path(evenodd, "M0 0L1 0L1 1Z")')));
  function setShadow(g, S) {
    if (g.notch) return;                        // drawn in the skin
    var k = Math.min(4, S.r * 0.3), B = 160;
    var key = g.shape ? g.shape.key + k : '';
    if (key === g.shadowKey || !g.shape) return;
    g.shadowKey = key;
    var st = g.shadow.style, L = -S.sx + k, T = -S.sy + k, w = S.w - 2 * k, h = S.h - 2 * k;
    st.left = L + 'px'; st.top = T + 'px'; st.width = Math.max(0, w) + 'px'; st.height = Math.max(0, h) + 'px';
    st.borderRadius = Math.max(0, Math.min(S.r * 1.12 - k, w / 2, h / 2)) + 'px';
    st.setProperty('--glass-shadow-spread', k + 'px');
    if (clipEvenOdd) {
      var cp = 'path(evenodd, "M' + (-B) + ' ' + (-B) + 'H' + (w + B) + 'V' + (h + B) + 'H' + (-B) + 'Z' + cmdsToD(g.shape.cmds, -L - S.sx, -T - S.sy) + '")';
      st.clipPath = cp; st.webkitClipPath = cp;
    }
  }

  // ── Touch: the glass grows, brightens, leans after the finger and stretches with the drag ─────
  // Pointer events only feed targets; the motion runs in the glass frame. Nothing waits on it:
  // clicks fire as usual, and the element's own hit area simply moves with it.
  var held = new Map();                        // pointerId -> glass
  var hovered = null;
  function interactiveGlass(t) {
    var el = t && t.closest ? t.closest('.glass') : null;
    var g = el && glasses.get(el);
    if (g && g.styleDirty) readStyle(g);
    return g && g.interactive ? g : null;
  }
  function onDown(e) {
    pointerDown = true;
    if (e.button > 0) { wake(); return; }
    var g = interactiveGlass(e.target);
    if (g) {
      g.ix.held = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, vx: 0, vy: 0, t: performance.now() };
      g.ix.pressAt = performance.now(); g.ix.base = null;
      held.set(e.pointerId, g);
    }
    wake();
  }
  function onMove(e) {
    var g = held.get(e.pointerId);
    if (g && g.ix.held) {
      var h = g.ix.held, now = performance.now(), dt = Math.max(1, now - h.t) / 1000;
      var a = Math.min(1, dt / 0.05);           // speed, smoothed over ~50 ms
      h.vx += ((e.clientX - h.x) / dt - h.vx) * a; h.vy += ((e.clientY - h.y) / dt - h.vy) * a;
      h.x = e.clientX; h.y = e.clientY; h.t = now;
    }
    if (e.pointerType === 'mouse' || (e.pointerType === 'pen' && !e.buttons)) {
      var hg = interactiveGlass(e.target);
      if (hg !== hovered) { if (hovered) hovered.ix.hover = null; hovered = hg; }
      if (hg) hg.ix.hover = { x: e.clientX, y: e.clientY };
    }
    wake();
  }
  function onUp(e) {
    var g = held.get(e.pointerId);
    if (g) { g.ix.held = null; held.delete(e.pointerId); }
    if (!held.size) pointerDown = false;
    if (e.type === 'pointercancel' || e.pointerType === 'touch') { if (hovered) hovered.ix.hover = null; hovered = null; }
    wake();
  }
  function onLeave(e) {
    if (!e.relatedTarget && hovered) { hovered.ix.hover = null; hovered = null; wake(); }
  }
  // One critically-ish damped spring step for value k of a glass's touch state.
  function stepV(ix, k, to, p, dt) {
    var w0 = 2 * Math.PI / p.response, steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
    var x = ix.v[k], v = ix.dv[k];
    for (var i = 0; i < steps; i++) { v += (-w0 * w0 * (x - to) - 2 * p.damping * w0 * v) * h; x += v * h; }
    if (Math.abs(x - to) < 1e-4 && Math.abs(v) < 1e-3) { x = to; v = 0; }
    ix.v[k] = x; ix.dv[k] = v;
    return x !== to || v !== 0;
  }
  // The page's own transform: k, the vector from the transform-origin to the box's center after
  // that transform (so CSS `scale` can grow the control about its visual center, the page's
  // translate(-50%) and all).
  function pageCenter(g) {
    var cs = g.cs, t = cs.transform, o = (cs.transformOrigin || '').split(' ');
    var ox = parseFloat(o[0]) || 0, oy = parseFloat(o[1]) || 0, cx = g.w / 2 - ox, cy = g.h / 2 - oy;
    if (!t || t === 'none') return [cx, cy];
    var m = t.match(/-?[\d.]+(?:e-?\d+)?/g);
    if (!m) return [cx, cy];
    m = m.map(Number);
    if (t.indexOf('matrix3d') === 0) m = [m[0], m[1], m[4], m[5], m[12], m[13]];
    return [m[0] * cx + m[2] * cy + m[4], m[1] * cx + m[3] * cy + m[5]];
  }
  // Steps the touch state and writes the element's `scale` and `translate` (before anything is
  // measured). Returns true while it moves.
  function interact(g, dt, now) {
    var ix = g.ix, el = g.el, live = false;
    var still = mqMotion && mqMotion.matches;
    var pressing = !!ix.held || ix.classPress;
    if (pressing && !ix.pressAt) ix.pressAt = now;
    if (!pressing) ix.pressAt = 0;
    var gMax = Math.min(TOUCH.grow, TOUCH.growMaxW / Math.max(1, g.w), TOUCH.growMaxH / Math.max(1, g.h));
    var growTo = still ? 0 : pressing ? gMax : ix.hover ? gMax * TOUCH.hoverGrow : 0;
    var h = ix.held, ox = 0, oy = 0, st = 0;
    var speed = h ? Math.hypot(h.vx, h.vy) : 0;
    var brightTo = pressing ? (now - ix.pressAt < TOUCH.flash * 1000 ? 1 : TOUCH.held + 0.3 * Math.min(1, speed / 1200))
                 : ix.hover ? TOUCH.hover : 0;
    if (h && !still) {
      // How far the finger has come from where it touched, less how far the control itself moved
      // (a pill the page drags along keeps its lean small).
      var base = ix.base, cur = g.baseCenter;
      if (!base && cur) base = ix.base = cur.slice();
      var dx = h.x - h.x0 - (cur && base ? cur[0] - base[0] : 0), dy = h.y - h.y0 - (cur && base ? cur[1] - base[1] : 0);
      var d = Math.hypot(dx, dy);
      if (d > 0.01) {
        var lean = TOUCH.follow * Math.tanh(d / (TOUCH.follow * TOUCH.followSoft));
        ox = dx / d * lean; oy = dy / d * lean;
      }
      var drive = Math.max(d, speed / 25);
      st = Math.tanh(drive / TOUCH.stretchAt);
      var ux = d > 0.5 ? dx / d : speed > 1 ? h.vx / speed : ix.v.ux, uy = d > 0.5 ? dy / d : speed > 1 ? h.vy / speed : ix.v.uy;
      ix.v.ux = ux; ix.v.uy = uy;
    }
    var p = pressing ? TOUCH.down : TOUCH.up;
    live = stepV(ix, 'grow', growTo, p, dt) || live;
    live = stepV(ix, 'bright', brightTo, TOUCH.light, dt) || live;
    var pl = h ? TOUCH.lean : TOUCH.up;
    live = stepV(ix, 'ox', ox, pl, dt) || live;
    live = stepV(ix, 'oy', oy, pl, dt) || live;
    live = stepV(ix, 'st', st, pl, dt) || live;
    if (pressing) live = true;                  // the flash settles on the clock
    var v = ix.v, s = 1 + v.grow;
    g.scale = s;
    // The stretch is the glass's alone (its swell), so the content never distorts.
    var a = v.st, cx2 = v.ux * v.ux, cy2 = v.uy * v.uy;
    g.swx = g.w * (TOUCH.stretch * a * cx2 - TOUCH.squash * a * cy2) / 2;
    g.swy = g.h * (TOUCH.stretch * a * cy2 - TOUCH.squash * a * cx2) / 2;
    // Hover leans the sheen toward the cursor, fading in and out with the hover's growth.
    var hv = ix.hover;
    if (hv && g.baseCenter) {
      ix.lastLean = [Math.max(-1, Math.min(1, (hv.x - g.baseCenter[0]) / Math.max(1, g.w / 2))),
                     Math.max(-1, Math.min(1, (hv.y - g.baseCenter[1]) / Math.max(1, g.h / 2)))];
    }
    var hk = pressing || !ix.lastLean ? 0 : Math.max(0, Math.min(1, v.grow / Math.max(1e-4, gMax * TOUCH.hoverGrow)));
    g.lean = hk && ix.lastLean ? [ix.lastLean[0] * hk, ix.lastLean[1] * hk] : [0, 0];
    // CSS: grow about the visual center, then the lean.
    var tx = 0, ty = 0;
    if (Math.abs(s - 1) > 1e-4) { var k = g.pc || pageCenter(g); tx = (1 - s) * k[0]; ty = (1 - s) * k[1]; }
    tx += v.ox; ty += v.oy;
    var key = s.toFixed(4) + ',' + tx.toFixed(2) + ',' + ty.toFixed(2);
    if (key !== g.ixKey) {
      g.ixKey = key;
      if (Math.abs(s - 1) > 1e-4) el.style.scale = s.toFixed(4); else el.style.removeProperty('scale');
      if (Math.abs(tx) > 0.005 || Math.abs(ty) > 0.005) el.style.translate = tx.toFixed(2) + 'px ' + ty.toFixed(2) + 'px';
      else el.style.removeProperty('translate');
      var shk = (1 + 0.35 * Math.min(1, v.grow / Math.max(1e-3, gMax))).toFixed(3);
      if (shk !== g.shk) { g.shk = shk; el.style.setProperty('--glass-shadow-k', shk); }
    }
    return live;
  }

  // ── Springs (run inside the frame, before anything is measured, so glass never lags them) ───
  function spring(o) {
    var s = {
      x: o.from != null ? o.from : 0, v: o.velocity || 0, to: o.to != null ? o.to : 1,
      response: o.response || 0.3, damping: o.damping == null ? 0.8 : o.damping,
      update: o.update, done: o.done, live: true,
      stop: function () { s.live = false; },
      retarget: function (to, params) {
        s.to = to;
        if (params) { s.response = params.response || s.response; s.damping = params.damping == null ? s.damping : params.damping; }
        if (!s.live) { s.live = true; springs.push(s); }
        wake();
      }
    };
    springs.push(s);
    if (s.update) s.update(s.x);
    wake();
    return s;
  }
  function stepSprings(dt) {
    if (!springs.length) return;
    var list = springs.slice();
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s.live) continue;
      var w0 = 2 * Math.PI / s.response, steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
      for (var k = 0; k < steps; k++) {
        var acc = -w0 * w0 * (s.x - s.to) - 2 * s.damping * w0 * s.v;
        s.v += acc * h; s.x += s.v * h;
      }
      var settled = Math.abs(s.x - s.to) < 0.0005 && Math.abs(s.v) < 0.005;
      if (settled) { s.x = s.to; s.v = 0; s.live = false; }
      if (s.update) s.update(s.x);
      if (settled && s.done) s.done();
    }
    springs = springs.filter(function (s) { return s.live; });
  }
  // A CSS linear() easing for a spring, for pages that animate in CSS (sampled at 60 points).
  function springEasing(response, damping) {
    var w0 = 2 * Math.PI / response, x = 0, v = 0, pts = [], T = 0, dt = 1 / 600;
    var hist = [];
    for (var t = 0; t < 3; t += dt) {
      var acc = -w0 * w0 * (x - 1) - 2 * damping * w0 * v; v += acc * dt; x += v * dt;
      hist.push(x);
      if (t > 0.05 && Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) { T = t; break; }
    }
    if (!T) T = 3;
    var n = 60;
    for (var i = 0; i <= n; i++) {
      var idx = Math.min(hist.length - 1, Math.round(i / n * (hist.length - 1)));
      pts.push(i === n ? 1 : +hist[idx].toFixed(4));
    }
    return { easing: 'linear(0, ' + pts.slice(1).join(', ') + ')', duration: T };
  }

  // ── WebGL ───────────────────────────────────────────────────────────────────────────────────
  var VS = [
    'attribute vec2 aPos;',
    'uniform vec4 uQuad; uniform vec2 uView;',
    'void main(){ vec2 p = uQuad.xy + aPos * uQuad.zw; vec2 c = p / uView * 2.0 - 1.0;',
    '  gl_Position = vec4(c.x, -c.y, 0.0, 1.0); }'
  ].join('\n');
  // sdTri below follows Inigo Quilez's 2D distance functions:
  //   The MIT License. Copyright © Inigo Quilez. Permission is hereby granted, free of charge, to any
  //   person obtaining a copy of this software and associated documentation files (the "Software"),
  //   to deal in the Software without restriction, including without limitation the rights to use,
  //   copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
  //   to permit persons to whom the Software is furnished to do so, subject to the following
  //   conditions: The above copyright notice and this permission notice shall be included in all
  //   copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT
  //   WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
  function fsSource(derivs) {
    return [
      derivs ? '#extension GL_OES_standard_derivatives : enable' : '',
      'precision highp float;',
      'uniform float uBufH; uniform float uDpr;',
      'uniform vec4 uBox; uniform vec3 uCorner; uniform vec4 uNotch; uniform vec4 uLens; uniform float uAlpha; uniform float uShade; uniform float uBlur;',
      'uniform vec4 uGrid; uniform float uScale; uniform vec3 uPaper; uniform vec4 uDot;',
      'uniform sampler2D uInk; uniform vec3 uInk3;',
      // A box with continuous corners: each corner a superellipse (extents uCorner.xy, exponent
      // uCorner.z) fitted to corners.js's curve; the distance from its first-order estimate.
      'float sdCont(vec2 p, vec2 b, vec3 cm){',
      '  vec2 a = abs(p); float box = max(a.x - b.x, a.y - b.y);',
      '  vec2 q = a - (b - cm.xy);',
      '  if (q.x <= 0.0 || q.y <= 0.0) return length(max(a - b, 0.0)) + min(box, 0.0);',
      '  vec2 u = q / cm.xy; float n = cm.z;',
      '  float S = pow(u.x, n) + pow(u.y, n);',
      '  float f = pow(S, 1.0 / n) - 1.0;',
      '  vec2 gr = vec2(pow(u.x, n - 1.0), pow(u.y, n - 1.0)) / cm.xy * pow(S, 1.0 / n - 1.0);',
      '  return max(f / max(length(gr), 1e-4), box); }',
      // Isosceles triangle, tip at the origin, base at y = q.y (Inigo Quilez, MIT: see above).
      'float sdTri(vec2 p, vec2 q){ p.x = abs(p.x);',
      '  vec2 a = p - q * clamp(dot(p, q) / dot(q, q), 0.0, 1.0);',
      '  vec2 b = p - q * vec2(clamp(p.x / q.x, 0.0, 1.0), 1.0);',
      '  float s = -sign(q.y);',
      '  vec2 d = min(vec2(dot(a, a), s * (p.x * q.y - p.y * q.x)), vec2(dot(b, b), s * (p.y - q.y)));',
      '  return -sqrt(d.x) * sign(d.y); }',
      'float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }',
      'float shape(vec2 css){',
      '  vec2 lp = css - uBox.xy; vec2 bw = uBox.zw; float side = uNotch.x;',
      '  float d = sdCont(lp - bw * 0.5, bw * 0.5, uCorner);',
      '  if (side > 0.5) {',
      '    vec2 c = lp;',
      '    if (side > 2.5) { c = side < 3.5 ? vec2(lp.y, lp.x) : vec2(lp.y, bw.x - lp.x); }',
      '    else if (side > 1.5) { c = vec2(lp.x, bw.y - lp.y); }',
      '    float nw = uNotch.z * 0.5, nh = uNotch.w, rr = min(2.5, nh * 0.3);',
      '    float s = nw / length(vec2(nw, nh)); float sh = rr / s; float qh = nh - sh + 6.0;',
      '    float t = sdTri(c - vec2(uNotch.y, -nh + sh), vec2(nw * qh / nh, qh)) - rr;',
      '    d = smin(d, t, 6.0);',
      '  }',
      '  return d; }',
      // The paper, sharp (no blur): dots antialiased over fw paper px, then the ink.
      'vec3 paperAt(vec2 css, float fw){',
      '  vec2 q = (css - uGrid.xy) / uScale;',
      '  vec2 cell = floor(q / uGrid.z + 0.5) * uGrid.z;',
      '  float dist = length(q - cell);',
      '  float a = clamp((uGrid.w - dist) / fw + 0.5, 0.0, 1.0) * uDot.a;',
      '  vec3 col = mix(uPaper, uDot.rgb, a);',
      '  if (uInk3.z > 0.0) {',
      '    vec2 uv = q * uInk3.z / uInk3.xy;',
      '    if (uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0) { vec4 k = texture2D(uInk, uv); col = k.rgb + col * (1.0 - k.a); }',
      '  }',
      '  return col; }',
      // The paper seen through frosted glass, blurred by a gaussian of sigma uBlur: each dot (a disk)
      // as the gaussian of the same ink (its own spread added), the nine nearest summed; the ink
      // by 13 taps on a golden-angle spiral, weighted by the same gaussian.
      'vec4 inkTap(vec2 q){ vec2 uv = q * uInk3.z / uInk3.xy;',
      '  float inside = step(0.0, uv.x) * step(0.0, uv.y) * step(uv.x, 1.0) * step(uv.y, 1.0);',
      '  return texture2D(uInk, uv) * inside; }',
      'vec3 paperBlur(vec2 css){',
      '  vec2 q = (css - uGrid.xy) / uScale;',
      '  float s = uBlur / uScale, r = uGrid.w, s2 = s * s + r * r * 0.25;',
      '  float amp = min(1.0, r * r / (2.0 * s2));',
      '  vec2 base = floor(q / uGrid.z + 0.5) * uGrid.z; float acc = 0.0;',
      '  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {',
      '    vec2 dd = q - base - vec2(float(i), float(j)) * uGrid.z; acc += exp(-dot(dd, dd) / (2.0 * s2)); }',
      '  vec3 col = mix(uPaper, uDot.rgb, clamp(acc * amp, 0.0, 1.0) * uDot.a);',
      '  if (uInk3.z > 0.0) {',
      '    vec4 sum = inkTap(q); float tw = 1.0;',
      '    for (int k = 0; k < 12; k++) {',
      '      float fk = float(k) + 0.5; float rr = sqrt(fk / 12.0) * 2.2 * s; float an = fk * 2.39996;',
      '      float wk = exp(-rr * rr / (2.0 * s * s));',
      '      sum += inkTap(q + vec2(cos(an), sin(an)) * rr) * wk; tw += wk; }',
      '    sum /= tw; col = sum.rgb + col * (1.0 - sum.a);',
      '  }',
      '  return col; }',
      'void main(){',
      '  vec2 css = vec2(gl_FragCoord.x, uBufH - gl_FragCoord.y) / uDpr;',
      '  float d = shape(css);',
      '  float cov = clamp(0.5 - d * uDpr, 0.0, 1.0);',
      '  if (cov <= 0.0) discard;',
      '  float e = 0.5;',
      '  vec2 n = vec2(shape(css + vec2(e, 0.0)) - shape(css - vec2(e, 0.0)), shape(css + vec2(0.0, e)) - shape(css - vec2(0.0, e)));',
      '  n = n / max(length(n), 1e-5);',
      '  float x = clamp(-d / uLens.x, 0.0, 1.0);',
      '  float hgt = pow(1.0 - pow(1.0 - x, 4.0), 0.25);',  // convex squircle height of the bezel
      // How far the paper is pulled in from outside: steep at the rim (the squircle's curve), a
      // smooth tail across the bezel. Subtle now: the frost blurs most of it away.
      '  float u = 1.0 - x;',
      '  float rim = 0.55 * u * u * u + 0.45 * (1.0 - hgt);',
      '  vec2 ctr = uBox.xy + uBox.zw * 0.5;',
      '  vec2 sG = ctr + (css - ctr) / uLens.z + n * uLens.y * rim;',
      '  vec3 col;',
      '  if (uBlur > 0.3) col = paperBlur(sG);',
      '  else {',
      derivs ? '  float fw = max(length(fwidth(sG)) * 0.7071 / uScale, 0.35 / uDpr);'
             : '  float fw = (1.0 + 6.0 * rim * rim) / uDpr / uScale;',
      '    col = paperAt(sG, fw);',
      '  }',
      // The bezel's thickness: a touch darker (light) or lighter (dark) toward the rim.
      '  float sh = uShade * pow(rim, 1.2);',
      '  col = sh > 0.0 ? col * (1.0 - sh) : col + (1.0 - col) * (-sh);',
      '  float a = cov * uAlpha;',
      '  gl_FragColor = vec4(col * a, a);',
      '}'
    ].join('\n');
  }
  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.warn('[glass] shader:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  function initGLResources() {
    var derivs = !!gl.getExtension('OES_standard_derivatives');
    var vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, fsSource(derivs));
    if (!vs || !fs) return false;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[glass] link:', gl.getProgramInfoLog(prog)); return false; }
    P = { prog: prog, u: {} };
    ['uQuad', 'uView', 'uBufH', 'uDpr', 'uBox', 'uCorner', 'uNotch', 'uLens', 'uAlpha', 'uShade', 'uBlur', 'uGrid', 'uScale', 'uPaper', 'uDot', 'uInk', 'uInk3']
      .forEach(function (k) { P.u[k] = gl.getUniformLocation(prog, k); });
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    P.inkTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, P.inkTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    P.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    gl.useProgram(prog);
    gl.uniform1i(P.u.uInk, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    inkState = { src: null, w: 0, h: 0, version: -1, ok: false };
    lastDrawKey = '';
    return true;
  }
  function initGL() {
    overlay = D.getElementById('glass-overlay');
    if (!overlay) {
      overlay = D.createElement('canvas');
      overlay.id = 'glass-overlay';
      D.body.insertBefore(overlay, D.body.firstChild);
    }
    overlay.setAttribute('aria-hidden', 'true');
    var attrs = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
    gl = overlay.getContext('webgl', attrs) || overlay.getContext('experimental-webgl', attrs);
    if (!gl) return false;
    overlay.addEventListener('webglcontextlost', function (e) {
      e.preventDefault(); glLost = true; P = null; stat.lost++; setMode('fallback');
    }, false);
    overlay.addEventListener('webglcontextrestored', function () {
      glLost = false; stat.restored++;
      if (initGLResources()) setMode('webgl');
    }, false);
    return initGLResources();
  }
  function resizeOverlay() {
    // As tall as the paper keeps itself: a new size wipes a canvas, and a phone browser's bars would do it every frame.
    var Pv = W.NotewheelPaper && W.NotewheelPaper.view, tall = Pv && Pv.H ? Pv.H + 'px' : '';
    if (overlay.style.height !== tall) overlay.style.height = tall;
    var cw = overlay.clientWidth || W.innerWidth, ch = overlay.clientHeight || W.innerHeight;
    var dpr = Math.min(W.devicePixelRatio || 1, MAX_DPR);
    var bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
    if (overlay.width !== bw || overlay.height !== bh) { overlay.width = bw; overlay.height = bh; lastDrawKey = ''; }
    view.w = cw; view.h = ch; view.dpr = bw / cw;
  }
  var scratch = null;
  function syncInk(Pp) {
    var c = Pp && Pp.inkCanvas;
    if (!c || !c.width || !c.height) { inkState.ok = false; return; }
    if (c.width > P.maxTex || c.height > P.maxTex) { inkState.ok = false; return; }
    var v = Pp.inkVersion | 0;
    var sizeChanged = c !== inkState.src || c.width !== inkState.w || c.height !== inkState.h;
    if (!sizeChanged && v === inkState.version && inkState.ok) return;
    gl.bindTexture(gl.TEXTURE_2D, P.inkTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    var dirty = Pp.inkDirty, s = Pp.inkScale || 1;
    if (!sizeChanged && inkState.ok && dirty && v === inkState.version + 1) {
      var x0 = Math.max(0, Math.floor(dirty.x * s) - 2), y0 = Math.max(0, Math.floor(dirty.y * s) - 2);
      var x1 = Math.min(c.width, Math.ceil((dirty.x + dirty.width) * s) + 2), y1 = Math.min(c.height, Math.ceil((dirty.y + dirty.height) * s) + 2);
      if (x1 > x0 && y1 > y0) {
        if (!scratch) scratch = D.createElement('canvas');
        var sw = x1 - x0, sh = y1 - y0;
        if (scratch.width < sw || scratch.height < sh) { scratch.width = Math.max(sw, scratch.width); scratch.height = Math.max(sh, scratch.height); }
        var sc = scratch.getContext('2d');
        sc.clearRect(0, 0, sw, sh);
        sc.drawImage(c, x0, y0, sw, sh, 0, 0, sw, sh);
        if (sw === scratch.width && sh === scratch.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, gl.RGBA, gl.UNSIGNED_BYTE, scratch);
        else gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, gl.RGBA, gl.UNSIGNED_BYTE, sc.getImageData(0, 0, sw, sh));
      }
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    inkState.src = c; inkState.w = c.width; inkState.h = c.height; inkState.version = v; inkState.ok = true;
    lastDrawKey = '';
  }

  // ── Mode ────────────────────────────────────────────────────────────────────────────────────
  function setMode(m) {
    if (m !== mode && mode !== 'none') stat.switches++;
    mode = m;
    D.documentElement.classList.toggle('glass-fallback', m === 'fallback');
    D.documentElement.classList.toggle('glass-webgl', m === 'webgl');
    if (overlay) overlay.style.display = m === 'webgl' ? '' : 'none';
    glasses.forEach(function (g) { g.frostKey = ''; g.frosts.forEach(function (f) { f.key = ''; }); });
    lastDrawKey = '';
    wake(400);
  }
  function wantFallback() { return forceFallback || (mqTransp && mqTransp.matches); }

  // ── The frame ───────────────────────────────────────────────────────────────────────────────
  function frame(now) {
    rafId = 0;
    var t0 = performance.now();
    var dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60;
    lastNow = now;
    var busy = false;

    stepSprings(dt);
    if (springs.length) busy = true;
    if (needScan) scan();

    var Pp = W.NotewheelPaper || null;
    var occ = (Pp && typeof Pp.occluders === 'function') ? (Pp.occluders() || []) : [];
    var webgl = mode === 'webgl' && gl && P && !glLost;
    if (webgl) resizeOverlay();

    var drawList = [], key = '', list = [];
    // Pass 0, reads only: the page's own transform of every glass a touch may grow.
    glasses.forEach(function (g) {
      var ix = g.ix;
      g.pc = g.interactive && (g.scale !== 1 || ix.held || ix.hover || g.el.classList.contains('pressed')) ? pageCenter(g) : null;
    });
    // Pass 1, writes only: style, fade, touch (the element's scale and translate), skin, shadow.
    glasses.forEach(function (g) {
      var el = g.el;
      if (!el.isConnected) { needScan = true; return; }
      if (g.styleDirty) readStyle(g);
      if (!g.w || !g.h) { g.w = el.offsetWidth; g.h = el.offsetHeight; }
      // Fade toward shown, or hidden with .glass-hidden.
      var target = el.classList.contains('glass-hidden') ? 0 : 1;
      if (g.fade !== target) {
        var step = dt / FADE;
        g.fade = target > g.fade ? Math.min(target, g.fade + step) : Math.max(target, g.fade - step);
        busy = true;
      }
      var eased = g.fade * g.fade * (3 - 2 * g.fade);
      var fading = g.fade !== 1;
      if (fading !== g.fading) { g.fading = fading; el.classList.toggle('glass-fading', fading); }
      var aKey = eased.toFixed(3);
      if (aKey !== g.aKey) {
        g.aKey = aKey;
        // The frost and the skin fade by their own opacity (glass.css reads --glass-a): opacity on
        // .glass-fx, their parent, would cut the frost's backdrop in Chrome.
        el.style.setProperty('--glass-a', aKey);
      }
      g.eased = eased;
      // Class `pressed` (the page's hook) presses the glass as a touch at its middle would.
      g.ix.classPress = g.interactive && el.classList.contains('pressed');
      if (g.interactive || g.scale !== 1 || g.swx || g.swy) { if (interact(g, dt, now)) busy = true; }
      else { g.scale = 1; g.swx = 0; g.swy = 0; }
      var S = swollen(g);
      shapeOf(g, S);
      drawSkin(g);
      setShadow(g, S);
      list.push(g);
    });
    // Pass 2, reads only.
    for (var li = 0; li < list.length; li++) {
      var gg = list[li], cs0 = gg.cs;
      gg.rect = gg.el.getBoundingClientRect();
      var op = cs0.visibility === 'hidden' || cs0.display === 'none' ? 0 : parseFloat(cs0.opacity);
      gg.alpha = gg.eased * (isFinite(op) ? op : 1);
      gg.baseCenter = [gg.rect.left + gg.rect.width / 2 - gg.ix.v.ox, gg.rect.top + gg.rect.height / 2 - gg.ix.v.oy];
    }
    // Pass 3: frost, and the lens's draw list.
    list.forEach(function (g) {
      var rect = g.rect, alpha = g.alpha;
      if (rect.width < 0.5 || rect.height < 0.5 || alpha <= 0.001) { g.vis = null; setFrost(g, [], 1, 1, rect); return; }
      var sx = rect.width / g.w, sy = rect.height / g.h, sm = Math.min(sx, sy);
      var SW = swollen(g), n = SW.n;
      // The glass's box in viewport px: the element's, grown by the stretch.
      var gx = rect.left - SW.sx * sx, gy = rect.top - SW.sy * sy, gw = rect.width + 2 * SW.sx * sx, gh = rect.height + 2 * SW.sy * sy;
      var r = Math.min(SW.r * sm, gw / 2, gh / 2);
      // Bounds including a notch that stands outside the box.
      var bx = gx, by = gy, bw = gw, bh = gh;
      if (n) {
        var nh = n.h * (n.side === 'top' || n.side === 'bottom' ? sy : sx);
        if (n.side === 'top') { by -= nh; bh += nh; } else if (n.side === 'bottom') bh += nh;
        else if (n.side === 'left') { bx -= nh; bw += nh; } else bw += nh;
      }
      var bounds = { x: bx, y: by, w: bw, h: bh };
      var pieces = (!webgl || g.frosted) ? [{ x: bx, y: by, w: bw, h: bh, radii: null }] : occludedPieces(bounds, occ);
      setFrost(g, pieces, sx, sy, rect);

      if (webgl && !g.frosted) {
        var fully = pieces.length === 1 && pieces[0].w >= bw - 0.01 && pieces[0].h >= bh - 0.01 && !pieces[0].radii;
        if (!fully) {
          var short = Math.min(rect.width, rect.height);
          var bez = g.lens.bezel ? g.lens.bezel * sm : Math.min(14, Math.max(4, short * 0.27));
          var nSide = n ? ({ top: 1, bottom: 2, left: 3, right: 4 })[n.side] : 0;
          var horiz = n && (n.side === 'top' || n.side === 'bottom');
          var ns = horiz ? sx : sy;
          var item = {
            box: [gx, gy, gw, gh], corner: cornerModel(gw, gh, r), alpha: alpha, shade: g.lens.shade, blur: g.lens.blur * sm,
            notch: [nSide, n ? g.shape.notchAt * ns : 0, n ? n.w * ns : 0, n ? n.h * (horiz ? sy : sx) : 0],
            lens: [bez, bez * 1.35 * g.lens.refraction, g.lens.magnify, 0],
            quad: [bx - 2, by - 2, bw + 4, bh + 4]
          };
          drawList.push(item);
          key += item.box.map(function (v) { return v.toFixed(2); }).join(',') + r.toFixed(2) + alpha.toFixed(3) + item.notch.join(',') + item.lens.join(',') + item.shade + ',' + item.blur + ';';
        }
      }
    });

    var drew = false;
    if (webgl) {
      syncInk(Pp);
      var paper = Pp ? [Pp.offsetX || 0, Pp.offsetY || 0, Pp.dotSpacing || 24, Pp.dotRadius || 1.3, Pp.scale || 1, Pp.paperColor || '#FBFAF7', Pp.dotColor || '#C4CAD3'] : [0, 0, 24, 1.3, 1, '#FBFAF7', '#C4CAD3'];
      key += paper.join(',') + '|' + view.w + 'x' + view.h + '@' + view.dpr + '|' + (inkState.ok ? inkState.version : -1);
      if (!drawList.length) key = 'none';      // nothing on the paper: clear it once, then leave it be
      if (key !== lastDrawKey) {
        lastDrawKey = key;
        busy = true;
        draw(drawList, paper, Pp);
        drew = true;
      }
    }

    var t1 = performance.now();
    stat.times[stat.i] = t1 - t0; stat.i = (stat.i + 1) % stat.times.length; stat.n = Math.min(stat.n + 1, stat.times.length);
    stat.frames++; if (drew) stat.drawn++;

    for (var h = 0; h < frameHooks.length; h++) { try { frameHooks[h](now); } catch (err) { console.warn('[glass] onFrame:', err); } }
    if (transitions > 0 && now - lastTransitionEvt < 3000) busy = true;
    if (pointerDown) busy = true;
    if (busy) aliveUntil = Math.max(aliveUntil, now + 120);
    if (now < aliveUntil && !D.hidden) rafId = requestAnimationFrame(frame);
    else lastNow = 0;
  }

  function draw(list, paper, Pp) {
    var u = P.u;
    gl.viewport(0, 0, overlay.width, overlay.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!list.length) return;
    gl.useProgram(P.prog);
    gl.uniform2f(u.uView, view.w, view.h);
    gl.uniform1f(u.uBufH, overlay.height);
    gl.uniform1f(u.uDpr, view.dpr);
    gl.uniform4f(u.uGrid, paper[0], paper[1], paper[2], paper[3]);
    gl.uniform1f(u.uScale, paper[4]);
    var pc = parseColor(paper[5]), dc = parseColor(paper[6]);
    gl.uniform3f(u.uPaper, pc[0], pc[1], pc[2]);
    gl.uniform4f(u.uDot, dc[0], dc[1], dc[2], dc[3]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, P.inkTex);
    gl.uniform3f(u.uInk3, inkState.w || 1, inkState.h || 1, inkState.ok ? (Pp.inkScale || 1) : 0);
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      gl.uniform4f(u.uQuad, it.quad[0], it.quad[1], it.quad[2], it.quad[3]);
      gl.uniform4f(u.uBox, it.box[0], it.box[1], it.box[2], it.box[3]);
      gl.uniform3f(u.uCorner, it.corner[0], it.corner[1], it.corner[2]);
      gl.uniform1f(u.uBlur, it.blur);
      gl.uniform4f(u.uNotch, it.notch[0], it.notch[1], it.notch[2], it.notch[3]);
      gl.uniform4f(u.uLens, it.lens[0], it.lens[1], it.lens[2], it.lens[3]);
      gl.uniform1f(u.uAlpha, it.alpha);
      gl.uniform1f(u.uShade, it.shade);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  // ── Wiring ──────────────────────────────────────────────────────────────────────────────────
  var ro = W.ResizeObserver ? new ResizeObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var g = glasses.get(entries[i].target);
      if (!g) continue;
      var bs = entries[i].borderBoxSize && (entries[i].borderBoxSize[0] || entries[i].borderBoxSize);
      g.w = bs && bs.inlineSize ? bs.inlineSize : g.el.offsetWidth;
      g.h = bs && bs.blockSize ? bs.blockSize : g.el.offsetHeight;
    }
    wake();
  }) : null;

  // Our own nodes, and anything the page marks `data-glass-ignore` (a live readout, say), never wake us.
  function ours(node) {
    return node && node.nodeType === 1 && (node.classList.contains('glass-fx') || node.classList.contains('glass-frost') ||
      node.classList.contains('glass-skin') || node.classList.contains('glass-shadow') || node.id === 'glass-overlay' || !!node.closest('[data-glass-ignore]'));
  }
  var mo = new MutationObserver(function (records) {
    var hit = false;
    for (var i = 0; i < records.length; i++) {
      var rec = records[i], t = rec.target;
      if (ours(t)) continue;
      if (rec.type === 'childList') {
        var mine = true, k;
        for (k = 0; k < rec.addedNodes.length; k++) if (!ours(rec.addedNodes[k])) mine = false;
        for (k = 0; k < rec.removedNodes.length; k++) if (!ours(rec.removedNodes[k])) mine = false;
        if (mine) continue;
        needScan = true;
      } else if (rec.type === 'attributes') {
        // A style write on a .glass (the page moving it, or our own scale/--glass-a) just wakes the
        // loop; when nothing changes, it settles again within a few frames.
        if (rec.attributeName === 'class' || rec.attributeName === 'data-glass') {
          needScan = true;
          var g = glasses.get(t); if (g) g.styleDirty = true;
        } else if (rec.attributeName === 'data-theme') {
          glasses.forEach(function (g2) { g2.styleDirty = true; });
        } else if (rec.attributeName === 'data-glass-notch') {
          var g3 = glasses.get(t); if (g3) g3.styleDirty = true;
        }
      }
      hit = true;
    }
    if (hit) wake();
  });

  function onTransition(e) {
    if (ours(e.target)) return;
    lastTransitionEvt = performance.now();
    if (e.type === 'transitionrun' || e.type === 'animationstart') transitions++;
    else transitions = Math.max(0, transitions - 1);
    wake();
  }

  function start() {
    var useGL = !wantFallback() && initGL();
    setMode(useGL ? 'webgl' : 'fallback');
    if (!useGL && overlay) overlay.style.display = 'none';
    mo.observe(D.documentElement, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'data-glass', 'data-glass-notch', 'data-theme']
    });
    var o = { passive: true, capture: true };
    W.addEventListener('scroll', function () { wake(); }, o);
    W.addEventListener('resize', function () { glasses.forEach(function (g) { g.styleDirty = true; }); wake(); }, o);
    W.addEventListener('pointerdown', onDown, o);
    W.addEventListener('pointermove', onMove, o);
    W.addEventListener('pointerup', onUp, o); W.addEventListener('pointercancel', onUp, o);
    D.addEventListener('pointerout', onLeave, o);
    W.addEventListener('wheel', function () { wake(); }, o);
    ['transitionrun', 'transitionend', 'transitioncancel', 'animationstart', 'animationend', 'animationcancel']
      .forEach(function (t) { D.addEventListener(t, onTransition, o); });
    D.addEventListener('visibilitychange', function () { if (!D.hidden) { lastDrawKey = ''; wake(); } });
    var themeChange = function () { glasses.forEach(function (g) { g.styleDirty = true; }); wake(); };
    var mqDark = W.matchMedia && W.matchMedia('(prefers-color-scheme: dark)');
    [mqDark, mqTransp].forEach(function (mq) {
      if (!mq) return;
      if (mq.addEventListener) mq.addEventListener('change', themeChange); else if (mq.addListener) mq.addListener(themeChange);
    });
    if (mqTransp) {
      var tr = function () {
        if (wantFallback()) setMode('fallback');
        else if (gl && P && !glLost) setMode('webgl');
        else if (initGL()) setMode('webgl');
      };
      if (mqTransp.addEventListener) mqTransp.addEventListener('change', tr); else if (mqTransp.addListener) mqTransp.addListener(tr);
    }
    needScan = true;
    wake(600);
  }

  W.NotewheelGlass = {
    invalidate: function () { wake(); },
    refresh: function () { needScan = true; glasses.forEach(function (g) { g.styleDirty = true; }); lastDrawKey = ''; wake(); },
    spring: spring,
    springEasing: springEasing,
    // Runs one frame now, synchronously (for probes: timing without the browser's frame clock).
    tick: function () { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } frame(performance.now()); },
    // Called at the end of every frame glass.js runs (for tests and probes); returns an unsubscribe.
    onFrame: function (cb) { frameHooks.push(cb); return function () { frameHooks = frameHooks.filter(function (f) { return f !== cb; }); }; },
    stats: function () {
      var a = Array.prototype.slice.call(stat.times, 0, stat.n).sort(function (x, y) { return x - y; });
      var sum = a.reduce(function (s, v) { return s + v; }, 0);
      return {
        frames: stat.frames, drawn: stat.drawn, idle: !rafId,
        avgMs: a.length ? sum / a.length : 0, p95Ms: a.length ? a[Math.floor(a.length * 0.95)] : 0,
        maxMs: a.length ? a[a.length - 1] : 0, glasses: glasses.size, mode: mode,
        lost: stat.lost || 0, restored: stat.restored || 0, switches: stat.switches || 0, overlay: overlay ? overlay.width + 'x' + overlay.height : '-'
      };
    },
    // A glass's touch state (for probes and the lab): scale, brightness, lean (px), stretch (0-1).
    touchState: function (el) {
      var g = glasses.get(el);
      if (!g) return null;
      var v = g.ix.v;
      return { interactive: g.interactive, held: !!g.ix.held || g.ix.classPress, hover: !!g.ix.hover, scale: g.scale, bright: v.bright,
               lean: [v.ox, v.oy], stretch: v.st, glassW: g.w + 2 * g.swx, glassH: g.h + 2 * g.swy };
    },
    get mode() { return mode; },
    setFallback: function (on) {
      forceFallback = !!on;
      if (wantFallback()) setMode('fallback');
      else if (gl && P && !glLost) setMode('webgl');
      else if (initGL()) setMode('webgl');
    }
  };

  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
