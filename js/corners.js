/*
 * Notewheel continuous corners (corners.js) — no dependencies.
 *
 * The website's strict rule: every rounded corner is Apple's continuous corner (the "squircle"
 * corner of iOS), never a circular arc. CSS border-radius only draws circular arcs, so shapes are
 * clipped with an SVG path built here.
 *
 * The curve is Figma's "corner smoothing" construction at 0.6, the usual match for iOS: each corner
 * occupies (1 + smoothing) × radius along its edges; a cubic eases out of the straight edge, a
 * circular arc of the corner's radius turns the middle, a cubic eases into the next edge. When an
 * edge is too short for the smoothing (a capsule's ends, a circle), the smoothing gives way on THAT
 * edge only, as UIKit's continuous corners do: a capsule keeps its smooth run-in along its long
 * sides and turns its ends on the arc. A circle stays a circle. Checked against the app's own
 * capsules (a 2x screenshot): the outline fits within 0.4 px rms, inside the pixel grid's error.
 *
 * API (window.NotewheelCorners):
 *   path(w, h, r, opts?)    SVG path data, origin top-left. r: a number or [tl, tr, br, bl] in px.
 *                           opts.smoothing (0.6), opts.x / opts.y (offset the path).
 *   commands(w, h, r, opts?) the same as [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], …, ['Z']]
 *                           (only M, L, C, Z: easy to transform); glass.js builds on these.
 *   apply(el, opts?)        clip a non-glass element to its continuous shape, kept current with one
 *                           shared ResizeObserver. The radius comes from the custom property
 *                           `--corner` ("28px", or per corner "28px 28px 0 0"), else from the
 *                           element's computed border-radius (keep that too: it is the fallback).
 *                           opts: { radius, shadow } override the element's own.
 *   applyAll(root?)         apply() to every [data-corner] element under root (default document).
 *   refresh(el?)            re-read radii (after changing --corner); no argument: every element.
 *   remove(el)              undo apply().
 *
 * Shadows: clip-path cuts an element's own box-shadow. For a shadow, give the element
 * `data-corner-shadow="0 -10px 30px rgba(0,0,0,.06)"` (drop-shadow() arguments; several separated
 * by "|"). Then the element itself is NOT clipped: corners.js moves its background into a generated
 * first child (span.corner-bg, z-index -1, aria-hidden) that is clipped, and puts the shadow on that
 * child's wrapper with filter: drop-shadow(), so the shadow follows the continuous outline. The
 * element gets isolation: isolate (and position: relative if it was static); its content is not
 * clipped, so keep content clear of the corners (padding), as the sheet does. A theme change (on
 * <html>: class or data-theme, or prefers-color-scheme) re-copies the element's background.
 *
 * The smoothing math follows Figma's "Desperately seeking squircles" and figma-squircle:
 *   The MIT License. Copyright (c) 2021 Tien Pham. Permission is hereby granted, free of charge, to
 *   any person obtaining a copy of this software and associated documentation files (the
 *   "Software"), to deal in the Software without restriction, including without limitation the
 *   rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the
 *   Software, and to permit persons to whom the Software is furnished to do so, subject to the
 *   following conditions: The above copyright notice and this permission notice shall be included
 *   in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
 *   WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
 * This file is our own code: per-edge smoothing budgets, cubic arcs and the DOM helpers are new.
 */
(function () {
  'use strict';
  if (window.NotewheelCorners) return;
  var SMOOTHING = 0.6;
  var DEG = Math.PI / 180;

  // One side of one corner: how far it reaches along its edge (p), where its run-in cubic's second
  // control sits on the edge (u3), where it meets the arc (uE along the edge, vE in from it), and
  // the angle the arc starts at (beta).
  function side(R, smoothing, budget) {
    var xi = Math.max(0, Math.min(smoothing, budget / R - 1));
    var p = Math.min((1 + smoothing) * R, budget);
    var beta = 45 * xi * DEG;
    var t = Math.tan(beta / 2);
    var uE = R * (1 - Math.sin(beta)), vE = R * (1 - Math.cos(beta));
    var u3 = uE + R * t * Math.cos(beta);
    p = Math.max(p, u3);
    return { p: p, u1: p - 2 * (p - u3) / 3, u3: u3, uE: uE, vE: vE, beta: beta };
  }

  function radii(r) {
    if (typeof r === 'number') return [r, r, r, r];
    if (r && r.length === 4) return r.map(function (v) { return +v || 0; });
    if (r && r.length === 2) return [r[0], r[1], r[0], r[1]];
    return [0, 0, 0, 0];
  }

  function commands(w, h, r, opts) {
    opts = opts || {};
    var sm = opts.smoothing == null ? SMOOTHING : opts.smoothing;
    var ox = opts.x || 0, oy = opts.y || 0;
    var R = radii(r);
    // Corners clockwise from top-left: K corner point, e1 the incoming edge's direction (toward K),
    // e2 the outgoing edge's direction (away from K); the lengths of the two edges and the radius of
    // the corner at their far ends.
    var C = [
      { K: [0, 0], e1: [0, -1], e2: [1, 0], Lin: h, Nin: R[3], Lout: w, Nout: R[1] },
      { K: [w, 0], e1: [1, 0], e2: [0, 1], Lin: w, Nin: R[0], Lout: h, Nout: R[2] },
      { K: [w, h], e1: [0, 1], e2: [-1, 0], Lin: h, Nin: R[1], Lout: w, Nout: R[3] },
      { K: [0, h], e1: [-1, 0], e2: [0, -1], Lin: w, Nin: R[2], Lout: h, Nout: R[0] }
    ];
    var corners = C.map(function (c, i) {
      var rad = Math.max(0, R[i]);
      if (rad <= 0) return { c: c, zero: true };
      var bIn = c.Nin > 0 ? c.Lin / 2 : c.Lin, bOut = c.Nout > 0 ? c.Lout / 2 : c.Lout;
      rad = Math.min(rad, bIn, bOut);
      return { c: c, R: rad, a: side(rad, sm, bIn), b: side(rad, sm, bOut) };
    });
    function pt(c, along, inward, out) {
      // out = false: a point `along` back from K on the incoming edge, `inward` into the shape;
      // out = true: `along` forward on the outgoing edge, `inward` into the shape.
      var K = c.K, e1 = c.e1, e2 = c.e2;
      if (!out) return [K[0] - e1[0] * along + e2[0] * inward + ox, K[1] - e1[1] * along + e2[1] * inward + oy];
      return [K[0] + e2[0] * along - e1[0] * inward + ox, K[1] + e2[1] * along - e1[1] * inward + oy];
    }
    var cmds = [];
    var first = corners[0];
    var start = first.zero ? [first.c.K[0] + ox, first.c.K[1] + oy] : pt(first.c, first.b.p, 0, true);
    cmds.push(['M', start[0], start[1]]);
    for (var k = 1; k <= 4; k++) {
      var cr = corners[k % 4], c = cr.c;
      if (cr.zero) { cmds.push(['L', c.K[0] + ox, c.K[1] + oy]); continue; }
      var A = cr.a, B = cr.b, Rr = cr.R;
      var S = pt(c, A.p, 0, false);
      cmds.push(['L', S[0], S[1]]);
      var Ein = pt(c, A.uE, A.vE, false), Eout = pt(c, B.uE, B.vE, true);
      if (A.p - A.u3 > 1e-6) {
        var c1 = pt(c, A.u1, 0, false), c2 = pt(c, A.u3, 0, false);
        cmds.push(['C', c1[0], c1[1], c2[0], c2[1], Ein[0], Ein[1]]);
      }
      // The arc, as one cubic: from the incoming tangent turned by beta_in to the outgoing tangent.
      var th = Math.PI / 2 - A.beta - B.beta;
      if (th > 1e-6) {
        var hl = 4 / 3 * Math.tan(th / 4) * Rr;
        var tin = [c.e1[0] * Math.cos(A.beta) + c.e2[0] * Math.sin(A.beta), c.e1[1] * Math.cos(A.beta) + c.e2[1] * Math.sin(A.beta)];
        var tout = [c.e1[0] * Math.sin(B.beta) + c.e2[0] * Math.cos(B.beta), c.e1[1] * Math.sin(B.beta) + c.e2[1] * Math.cos(B.beta)];
        cmds.push(['C', Ein[0] + tin[0] * hl, Ein[1] + tin[1] * hl, Eout[0] - tout[0] * hl, Eout[1] - tout[1] * hl, Eout[0], Eout[1]]);
      }
      if (B.p - B.u3 > 1e-6) {
        var d1 = pt(c, B.u3, 0, true), d2 = pt(c, B.u1, 0, true), Sx = pt(c, B.p, 0, true);
        cmds.push(['C', d1[0], d1[1], d2[0], d2[1], Sx[0], Sx[1]]);
      }
    }
    cmds.push(['Z']);
    return cmds;
  }

  function toD(cmds, digits) {
    var f = digits == null ? 2 : digits, s = '';
    for (var i = 0; i < cmds.length; i++) {
      var c = cmds[i];
      s += c[0];
      for (var j = 1; j < c.length; j++) s += (j > 1 ? ' ' : '') + (+c[j].toFixed(f));
    }
    return s;
  }

  function path(w, h, r, opts) { return toD(commands(w, h, r, opts)); }

  // ── DOM helpers ─────────────────────────────────────────────────────────────────────────────
  var tracked = new Map(), STRIP = 160;
  var ro = window.ResizeObserver ? new ResizeObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var st = tracked.get(entries[i].target);
      if (!st) continue;
      var bs = entries[i].borderBoxSize && (entries[i].borderBoxSize[0] || entries[i].borderBoxSize);
      st.w = bs && bs.inlineSize ? bs.inlineSize : st.el.offsetWidth;
      st.h = bs && bs.blockSize ? bs.blockSize : st.el.offsetHeight;
      update(st);
    }
  }) : null;

  function readRadii(el) {
    var cs = getComputedStyle(el);
    var v = cs.getPropertyValue('--corner').trim();
    var w = el.offsetWidth, h = el.offsetHeight;
    var px = function (s) {
      s = String(s).trim();
      var n = parseFloat(s) || 0;
      return s.indexOf('%') > 0 ? n / 100 * Math.min(w, h) : n;
    };
    if (v) {
      var parts = v.split(/\s+/).map(px);
      if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
      if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
      if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
      return parts.slice(0, 4);
    }
    return [px(cs.borderTopLeftRadius), px(cs.borderTopRightRadius), px(cs.borderBottomRightRadius), px(cs.borderBottomLeftRadius)];
  }

  function update(st) {
    if (!st.w || !st.h) return;
    // Only the top is round on something tall (a sheet as long as its page): a short strip has the corners and the shadow,
    // a plain square fill the rest. A clip and a filter over the whole would be a picture of the whole page.
    var strip = st.fill && !st.r[2] && !st.r[3] && st.h > 2 * STRIP;
    if (st.rest) { st.rest.style.display = strip ? '' : 'none'; st.wrap.style.bottom = strip ? 'auto' : '0'; st.wrap.style.height = strip ? STRIP + 'px' : ''; }
    var d = 'path("' + path(st.w, strip ? STRIP : st.h, st.r) + '")';
    if (d === st.d) return;
    st.d = d;
    var target = st.fill || st.el;
    target.style.clipPath = d;
    target.style.webkitClipPath = d;
  }

  function apply(el, opts) {
    if (!el || el.nodeType !== 1) return;
    var st = tracked.get(el);
    if (!st) {
      st = { el: el, w: el.offsetWidth, h: el.offsetHeight, r: [0, 0, 0, 0], d: '', fill: null, wrap: null };
      tracked.set(el, st);
      if (ro) ro.observe(el);
    }
    st.r = (opts && opts.radius != null) ? radii(opts.radius) : readRadii(el);
    var shadow = (opts && opts.shadow) || el.getAttribute('data-corner-shadow');
    if (shadow && !st.wrap) {
      var cs = getComputedStyle(el);
      var wrap = document.createElement('span');
      wrap.className = 'corner-bg';
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;z-index:-1;pointer-events:none;';
      wrap.style.filter = shadow.split('|').map(function (s) { return 'drop-shadow(' + s.trim() + ')'; }).join(' ');
      var fill = document.createElement('span');
      fill.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;';
      wrap.appendChild(fill);
      el.insertBefore(wrap, el.firstChild);
      var rest = document.createElement('span');
      rest.className = 'corner-rest'; rest.setAttribute('aria-hidden', 'true');
      rest.style.cssText = 'position:absolute;left:0;top:' + (STRIP - 1) + 'px;right:0;bottom:0;z-index:-1;pointer-events:none;display:none;';
      wrap.after(rest);
      st.saved = { bg: el.style.background, iso: el.style.isolation, pos: el.style.position, bs: el.style.boxShadow };
      st.wrap = wrap; st.fill = fill; st.rest = rest;
      syncBg(st);
      el.style.boxShadow = 'none';
      el.style.isolation = 'isolate';
      if (cs.position === 'static') el.style.position = 'relative';
    } else if (st.wrap) syncBg(st);
    st.d = '';
    update(st);
  }

  // The element's own background (its stylesheet's, which a theme can change) moves to the fill.
  function syncBg(st) {
    var el = st.el;
    el.style.background = st.saved.bg;
    var cs = getComputedStyle(el);
    st.fill.style.backgroundColor = cs.backgroundColor;
    st.fill.style.backgroundImage = cs.backgroundImage;
    st.rest.style.backgroundColor = cs.backgroundColor;
    el.style.background = 'transparent';
  }
  function onTheme() { tracked.forEach(function (st) { if (st.wrap) syncBg(st); }); }
  new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onTheme); else if (mq.addListener) mq.addListener(onTheme); }

  function remove(el) {
    var st = tracked.get(el);
    if (!st) return;
    if (ro) ro.unobserve(el);
    tracked.delete(el);
    el.style.removeProperty('clip-path');
    el.style.removeProperty('-webkit-clip-path');
    if (st.wrap) {
      st.wrap.remove(); st.rest.remove();
      el.style.background = st.saved.bg; el.style.isolation = st.saved.iso;
      el.style.position = st.saved.pos; el.style.boxShadow = st.saved.bs;
    }
  }

  function applyAll(root) {
    var list = (root || document).querySelectorAll('[data-corner]');
    for (var i = 0; i < list.length; i++) apply(list[i]);
  }

  function refresh(el) {
    if (el) { apply(el); return; }
    tracked.forEach(function (st) { apply(st.el); });
  }

  window.NotewheelCorners = {
    smoothing: SMOOTHING, path: path, commands: commands, toD: toD,
    apply: apply, applyAll: applyAll, refresh: refresh, remove: remove
  };
})();
