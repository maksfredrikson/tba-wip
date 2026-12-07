/* The Breathing App: stand-in grounds for the type overlay.
   EXPLORATION (7 Dec 2026). Not part of the kit, and not the real backgrounds.

   Soft, slowly moving gradients, drawn 96 px wide and scaled up by the browser, so the type has something
   to lie on while the real backgrounds (the fluid layer, the 24-hour sky) are made elsewhere.
   No WebGL, so kit/render.sh can export these frames like any other.

     <section class="slide sleeve overlay" data-ground="night">        one of: night, blue, dusk, dawn, day, paper
     <section ... data-ground="night,day" data-breaths="4">             drifts from the first to the second and back in one loop
     <section ... data-ground="night,day" data-breaths="3" data-turn="3">  holds night, turns to day during breath 3, holds day for the next loop, turns back
     data-band="0.42"   where the bright band of "dusk" sits, as a share of the height (0 top, 1 bottom)

   A real background has to answer one question for the overlay: how light is it under this rectangle?
   Here that is TG.ground.luma(frame, rect). Give the real background the same function and auto colour keeps working. */
(function () {
  var TG = window.TG = window.TG || {};
  var GW = 96;

  /* top to bottom. "dusk" is the app's own sky (tokens.css --sky) with its bright band moved up into the free middle. */
  var RAMPS = {
    night: { stops: [[0, '#050A13'], [0.35, '#0B1626'], [0.72, '#152B49'], [1, '#234A68']], warp: 0.12, lift: 0.04 },
    blue:  { stops: [[0, '#0E2878'], [0.38, '#1D4FD8'], [0.68, '#2B62E8'], [1, '#17389F']], warp: 0.20, lift: 0.05 },
    dusk:  { stops: [[0, '#1A3253'], [0.215, '#2A5576'], [0.33, '#42697F'], [0.435, '#B7987B'], [0.5, '#E9904B'], [0.575, '#E1641F'], [0.71, '#6F130D'], [1, '#3A0B09']], warp: 0.035, lift: 0.025, band: 0.5 },
    dawn:  { stops: [[0, '#F4E9B8'], [0.34, '#F3C777'], [0.66, '#EFA35A'], [1, '#E1641F']], warp: 0.14, lift: 0.05 },
    day:   { stops: [[0, '#4E8FD6'], [0.45, '#86B5E6'], [0.8, '#C2DAF0'], [1, '#E8F0F5']], warp: 0.12, lift: 0.04 },
    paper: { stops: [[0, '#FBFAF7'], [1, '#FBFAF7']], warp: 0, lift: 0 }
  };

  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
  var LUTS = {};
  function lut(name) {                                   // 256 steps of colour and of relative luminance
    if (LUTS[name]) return LUTS[name];
    var R = RAMPS[name] || RAMPS.night, st = R.stops.map(function (s) { return [s[0], rgb(s[1])]; }), c = new Uint8ClampedArray(768), L = new Float32Array(256);
    for (var i = 0; i < 256; i++) {
      var v = i / 255, k = 1;
      while (k < st.length - 1 && v > st[k][0]) k++;
      var a = st[k - 1], b = st[k], u = b[0] > a[0] ? Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))) : 0; u = u * u * (3 - 2 * u);
      for (var j = 0; j < 3; j++) c[i * 3 + j] = a[1][j] + (b[1][j] - a[1][j]) * u;
      L[i] = lum(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    }
    return (LUTS[name] = { c: c, L: L });
  }
  function blend(A, B, w) {
    var c = new Uint8ClampedArray(768), L = new Float32Array(256);
    for (var i = 0; i < 768; i++) c[i] = A.c[i] + (B.c[i] - A.c[i]) * w;
    for (var k = 0; k < 256; k++) L[k] = lum(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]);
    return { c: c, L: L };
  }

  /* value noise */
  var P = new Uint8Array(512), RV = new Float32Array(256), seed = 20261207;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  (function () { var i, j, t; for (i = 0; i < 256; i++) { P[i] = i; RV[i] = rnd() * 2 - 1; } for (i = 255; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = P[i]; P[i] = P[j]; P[j] = t; } for (i = 0; i < 256; i++) P[256 + i] = P[i]; })();
  function vn(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    xi &= 255; yi &= 255;
    var a = RV[P[P[xi] + yi]], b = RV[P[P[xi + 1] + yi]], c = RV[P[P[xi] + yi + 1]], d = RV[P[P[xi + 1] + yi + 1]];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  /* where on the ramp a point of the frame falls: its height, bent by a slow flow, lifted a little by the inhale */
  function field(G, x, y, t, b) {
    var px = x * G.asp * 2 + G.seed, py = y * 2;
    var wx = vn(px * 0.8 + 5.2, py * 0.8 + t * 0.045), wy = vn(px * 0.8 - t * 0.035 + 1.7, py * 0.8 + 8.3);
    var n = vn(px * 1.25 + wx * 0.9, py * 1.25 + wy * 0.9 + t * 0.02);
    return (y - G.cy) * G.zoom + G.c0 + G.warp * (0.7 * n + 0.3 * wx) + G.tilt * (x - 0.5) - G.lift * b;
  }

  function conf(frame) {
    var names = (frame.dataset.ground || '').split(',').map(function (s) { return s.trim(); }).filter(function (s) { return RAMPS[s]; });
    if (!names.length) { frame._gr = null; frame.classList.remove('has-ground'); return null; }
    var G = frame._gr || {}, R = RAMPS[names[0]], w = frame.offsetWidth || 1080, h = frame.offsetHeight || 1350;
    if (!G.cv) {
      G.cv = frame.querySelector(':scope > canvas.ground');
      if (!G.cv) { G.cv = document.createElement('canvas'); G.cv.className = 'ground'; G.cv.setAttribute('aria-hidden', 'true'); frame.insertBefore(G.cv, frame.firstChild); }
      G.seed = (Array.prototype.indexOf.call(document.querySelectorAll('.overlay'), frame) * 7.31) % 97;
    }
    G.names = names; G.asp = w / h; G.gw = GW; G.gh = Math.round(GW * h / w); G.w = w; G.h = h;
    G.warp = R.warp; G.lift = R.lift; G.tilt = ((G.seed * 13) % 2 < 1 ? 1 : -1) * 0.05 * (R.warp ? 1 : 0);
    /* a ramp with a bright band: data-band says where the band sits; on a tall frame the band keeps the height it has on 4:5 */
    G.c0 = R.band !== undefined ? R.band : 0.5;
    G.cy = R.band !== undefined && frame.dataset.band ? parseFloat(frame.dataset.band) : G.c0;
    G.zoom = R.band !== undefined ? Math.max(1, 0.8 / G.asp) : 1;
    if (G.cv.width !== G.gw || G.cv.height !== G.gh) { G.cv.width = G.gw; G.cv.height = G.gh; G.ctx = G.cv.getContext('2d'); G.img = G.ctx.createImageData(G.gw, G.gh); }
    G.turn = parseInt(frame.dataset.turn, 10) || 0;
    G.key = '';
    frame._gr = G; frame.classList.add('has-ground');
    return G;
  }
  function table(G, st) {                               // the colours in use now: one ramp, or two on their way into each other
    if (G.names.length < 2 || st.still) return lut(G.names[0]);
    var w;
    if (G.turn) {                                        // holds the first ramp, turns into the second during one breath, holds that through the next loop, turns back
      var base = st.c % 2, e = st.n < G.turn - 1 ? 0 : st.n > G.turn - 1 ? 1 : (1 - Math.cos(Math.PI * st.u)) / 2;
      w = base ? 1 - e : e;
    } else w = (1 - Math.cos(2 * Math.PI * st.tl / st.loop)) / 2;
    if (w <= 0.001) return lut(G.names[0]); if (w >= 0.999) return lut(G.names[1]);
    return blend(lut(G.names[0]), lut(G.names[1]), w);
  }
  function time(st) { return st.still ? 0 : st.t; }
  function draw(frame, st) {
    var G = frame._gr; if (!G) return;
    var t = time(st), b = st.still ? 0.5 : st.b, key = st.still ? 's' : (Math.round(t * 12) + '|' + b.toFixed(2));   // 12 frames a second is plenty for something this slow
    if (key === G.key) return; G.key = key;
    var T = table(G, st), c = T.c, d = G.img.data, gw = G.gw, gh = G.gh, o = 0;
    for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) {
      var v = field(G, (x + 0.5) / gw, (y + 0.5) / gh, t, b), i = (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255) | 0) * 3;
      d[o++] = c[i]; d[o++] = c[i + 1]; d[o++] = c[i + 2]; d[o++] = 255;
    }
    G.ctx.putImageData(G.img, 0, 0);
  }
  /* lightest and darkest the ground gets under a rectangle (frame px). While it moves, the whole breath is taken into account. */
  function luma(frame, rect, st) {
    var G = frame._gr; if (!G) return null;
    st = st || TG.state(frame, TG.now());
    var T = table(G, st), t = time(st), bs = st.still ? [0.5] : [0, 0.5, 1], lo = 9, hi = -1;
    var x0 = Math.max(0, rect.x / G.w), x1 = Math.min(1, (rect.x + rect.w) / G.w), y0 = Math.max(0, rect.y / G.h), y1 = Math.min(1, (rect.y + rect.h) / G.h);
    var nx = Math.max(2, Math.min(14, Math.ceil((x1 - x0) * G.gw))), ny = Math.max(2, Math.min(14, Math.ceil((y1 - y0) * G.gh)));
    for (var k = 0; k < bs.length; k++) for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var v = field(G, x0 + (x1 - x0) * i / (nx - 1), y0 + (y1 - y0) * j / (ny - 1), t, bs[k]), L = T.L[v <= 0 ? 0 : v >= 1 ? 255 : (v * 255) | 0];
      if (L < lo) lo = L; if (L > hi) hi = L;
    }
    return { min: lo, max: hi };
  }

  /* fine grain over the ground, so the gradient reads as printed and does not band */
  function grain() {
    try {
      var c = document.createElement('canvas'); c.width = c.height = 220;
      var x = c.getContext('2d'), im = x.createImageData(220, 220), d = im.data;
      for (var i = 0; i < d.length; i += 4) { var v = 128 + (rnd() - 0.5) * 120; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 150; }
      x.putImageData(im, 0, 0);
      document.documentElement.style.setProperty('--grain', 'url(' + c.toDataURL('image/png') + ')');
    } catch (e) { /* no grain: the gradients still work */ }
  }

  TG.ground = {
    ramps: RAMPS,
    luma: luma,
    set: function (frame, name) { if (name) frame.dataset.ground = name; else frame.removeAttribute('data-ground'); conf(frame); },
    moving: function (frame) { return !!(frame._gr && frame._gr.names.length > 1); }
  };
  TG.ready(function () {
    grain();
    (TG.frames || []).forEach(function (f) { if (f.dataset.ground) conf(f); });
  });
  TG.hooks.push(draw);
})();
