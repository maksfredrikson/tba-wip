/* The Breathing App: the gradient, for the halftone guideline.
   DRAFT (7 Dec 2026). Not part of the kit. It takes the place of ground.js from explorations/2026-12_type-on-gradient
   and keeps its interface (TG.ground.luma, .set, .moving, .ramps), so overlay.js and motion.js work unchanged.

   The gradient is always a block with straight edges that do not move. It can sit in three places:

     <section class="slide sleeve overlay" data-ground="sky-dusk-blue-hour">             the whole frame
     <div class="mid"><canvas class="gblock" data-ground="sky-sunset"></canvas></div>    a band across the free middle
     <span data-fit="320" data-fill="sky-dusk-nautical">837,509</span>                   masked: only inside the numerals
     (for the last two the frame itself is data-ground="paper")

   The gradient is always a real sky, and it always runs top to bottom: never sideways, never at an angle.
   It moves only inside itself: the colours drift slowly, and the horizon lifts a little with the inhale.

   The grounds:
     sky-...   13 moments of one day from the 24-hour sky model (og/sky-gradient: 40 degrees north, March equinox,
               facing west, look "tba"), read with read-sky-stops.cjs on 7 Dec 2026: 25 colours each, from straight up
               to the horizon, most of them low in the sky, where the colour changes fastest.
     paper     plain paper, for frames where the gradient is a band or sits inside the numerals.

   Framing, in the sky model's own words (its view.top, view.curve and view.horizon), with the same arithmetic:
   data-top="32"        the top edge of the frame is 32 degrees above the horizon (default 90, straight up). Most of a sky's
                        change of colour happens low down; a lower top zooms in on it, so the change fills the frame.
   data-curve="2.6"     how much room the low sky gets (default 1.5, the model's own default). Higher stretches the last
                        degrees above the horizon, where a dusk does all its changing, and keeps the top of the frame dark.
   data-horizon="0.36"  puts the horizon at that share of the height (0 top, 1 bottom; default 1). Below it the horizon's
                        colour deepens toward the sky's own top colour, down to the bottom edge (the model's view.ground).
                        Use it to lift a bright horizon into the free middle, away from the text.

   Movement is one filter on the gradient, not a second gradient:
   data-smudge="0.2"    0 to 0.35. The filter moves where each point looks on the sky's ramp: slow ribbons nudge the sky's
                        colours up and down, with grain where they meet. It only moves colours that are already in the frame
                        and adds none of its own, so it works on any sky. It stops at 0.35 (SMUDGE_MAX): past that the ribbons
                        pull the colours into sideways streaks, and the gradient has to keep running top to bottom.
                        Still: ribbons and grain are fixed. Playing: the ribbons drift, the grain is new 12 times a second,
                        and the filter breathes (more of it on the inhale, less on the exhale).
   data-ground="sky-night,sky-noon" data-turn="3"   two skies, as in ground.js: holds one, turns into the other during breath 3. */
(function () {
  var TG = window.TG = window.TG || {};
  var GW = 96, GW_FINE = 240;                            // how many points across a block is drawn with: plain, and with the filter's grain
  var VMAX = 1.75;                                       // the colour table runs past the horizon (1) to here
  var READ = 3;                                          // the sky model's view.curve when the stops were read: a place v on a sky's ramp is 90 * (1 - v) ^ READ degrees above the horizon
  var CURVE = 1.5;                                       // the model's own default view.curve, used when a frame gives none
  var TAIL = 0.72;                                       // how dark the bottom edge gets below a lifted horizon: this share of the sky's top colour
  function ix(v) { v = v / VMAX; return v <= 0 ? 0 : v >= 1 ? 255 : (v * 255) | 0; }

  var SKY = {
    'sky-night':          { clock: '00:00', label: 'Night',                stops: '0b2334 0b2334 0b2434 0b2435 0b2435 0c2435 0c2536 0c2637 0d2738 0d283a 0e293b 0f2a3d 0f2b3e 102c40 102d41 112e42 112e43 112e43 112e43 112e43 112e43 112e42 112e42 112e42 112e42' },
    'sky-dawn-blue-hour': { clock: '05:24', label: 'Dawn, blue hour',      stops: '114466 114365 114365 114365 104366 0f4466 0e4467 0b4467 094568 074669 08476a 0d486a 144a69 1c4a67 234b65 2a4b62 2f4a5e 33495b 364859 374758 374757 374657 374657 374657 374657' },
    'sky-dawn-civil':     { clock: '05:45', label: 'Dawn',                 stops: '426184 446185 476386 4b6688 50698a 556c8c 5a6e8e 5f708e 64728e 69728c 6d7188 706e83 6f687c 63627a 505e7a 475e79 455f78 4b5e75 505e72 525d71 535d70 545c6f 545c6f 535c6f 535c6f' },
    'sky-sunrise':        { clock: '06:03', label: 'Sunrise',              stops: '587995 597a95 5c7c98 61809a 67859e 6d89a1 748ea4 7c93a6 8397a8 8b9ba8 949ea7 9da1a4 a7a29e b0a293 b79e84 bd9673 bd8c68 b57f6a a9786e 977674 897678 837579 817579 817679 817679' },
    'sky-morning-golden': { clock: '06:26', label: 'Morning, golden hour', stops: '467695 467796 497a99 4d7e9d 5384a2 5a8aa7 6190ac 6a97b1 739eb5 7ca4b9 87aabb 92b0bc 9eb5bb aab9b8 b4bab1 bebaa6 c3b699 c4af8c c2a884 bba181 b59c80 b29a80 b09980 ae9880 ae9880' },
    'sky-morning':        { clock: '07:46', label: 'Morning',              stops: '38769e 34749c 34759d 3678a1 3b7da6 4184ac 488cb4 5194bb 5b9dc2 67a6c9 74afcf 82b8d3 92c0d7 a1c7d8 b0ccd8 bccfd6 c4cfd2 c7cccc c7c9c8 c2c4c5 bec1c2 bcbfc1 babec1 b9bdc1 b9bdc1' },
    'sky-noon':           { clock: '12:00', label: 'Noon',                 stops: '4a84ad 4a84ad 4885ae 4785af 4787b1 488ab4 4b8db7 4f92bb 5597c0 5c9dc4 65a4c9 70abcd 7db2d0 8bb9d3 99bed3 a7c2d2 b0c4d0 b7c4cd bac2cb b9c0c9 b7bec7 b7bdc7 b6bdc6 b5bcc6 b5bcc6' },
    'sky-afternoon':      { clock: '16:14', label: 'Afternoon',            stops: '38769e 3f7ba2 4882a8 548aaf 6194b7 6e9dbe 7ba7c5 88b0cc 93b8d1 9fc0d7 aac8db b6cfde c1d5e1 cddbe3 d7e0e3 e0e3e2 e6e5e1 eae6df ede5dd ede4db eee4d9 eee3d8 ede3d8 ede2d8 ede2d8' },
    'sky-evening-golden': { clock: '17:34', label: 'Evening, golden hour', stops: '467695 4a7997 507d9b 5883a0 628aa5 6e91aa 7a99ae 87a0b3 94a8b7 a0afbb abb6bd b7bdbf c2c3be ccc8bc d6cbb7 decdae e5cea4 e9cc98 ebc98e ebc687 ebc382 ebc180 ebc17f eac07f eac07f' },
    'sky-sunset':         { clock: '17:57', label: 'Sunset',               stops: '587995 5a7a96 5e7d99 64819c 6b86a0 738ca3 7c91a7 8596aa 8f9cac 99a1ad a3a6ae adaaac b7aea9 c1b0a1 cbb195 d3af81 d9a96c dc9e54 db9249 d6854d d07d54 cc7958 c8775c c5775e c4775f' },
    'sky-dusk-civil':     { clock: '18:15', label: 'Dusk',                 stops: '426184 436286 466589 4b698c 506e91 567395 5d799a 647e9e 6c84a1 758aa4 7f8fa6 8a95a6 9699a3 a29c9c af9d90 ba9b7c c09366 c28550 bb774a aa6a55 9a6260 8e6064 846068 7e616a 7c606a' },
    'sky-dusk-blue-hour': { clock: '18:36', label: 'Dusk, blue hour',      stops: '114466 134568 15486b 194b6f 1e5074 24557a 2b5b80 336286 3d698d 487294 567c9a 6686a0 7890a3 8c99a2 a1a09b b5a18a c39b6b cc8c36 ca7718 bd5d18 ae4d24 a04731 92463d 8a4644 874546' },
    'sky-dusk-nautical':  { clock: '18:57', label: 'Late dusk',            stops: '15364d 15374e 163850 163951 173b54 183d56 193f59 1a415c 1b4460 1d4865 224f6d 2b5979 3d6685 57758d 75838f 938d87 ab8e72 b98553 b87343 a65941 914741 7d3e42 6c3943 623743 5e3643' }
  };

  /* top to bottom */
  var RAMPS = {
    paper:  { label: 'Paper', stops: [[0, '#FBFAF7'], [1, '#FBFAF7']], warp: 0, lift: 0 }
  };
  Object.keys(SKY).forEach(function (name) {
    var hex = SKY[name].stops.split(' ');
    RAMPS[name] = { label: SKY[name].label, clock: SKY[name].clock, sky: true, warp: 0.012, lift: 0.03,      // warp: how far the slow drift can push a colour, as a share of the frame's height. Small, so the sky stays level and top to bottom
     
      stops: hex.map(function (h, i) { return [i / (hex.length - 1), '#' + h]; }) };
  });

  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function lum(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
  var LUTS = {};
  function lut(name) {                                   // 256 steps of colour and of relative luminance
    if (LUTS[name]) return LUTS[name];
    var R = RAMPS[name] || RAMPS.paper, st = R.stops.map(function (s) { return [s[0], rgb(s[1])]; }), c = new Uint8ClampedArray(768), L = new Float32Array(256);
    for (var i = 0; i < 256; i++) {
      var v = i / 255 * VMAX, k = 1, deep = 0;
      if (v > 1) { if (R.sky) { var d = (v - 1) / (VMAX - 1); deep = 1 - (1 - d) * (1 - d); } v = 1; }   // below a lifted horizon: the horizon's colour deepens toward the sky's own top colour, as dusk falls back into night. It leaves the horizon's colour at once: no flat band of it
      while (k < st.length - 1 && v > st[k][0]) k++;
      var a = st[k - 1], b = st[k], u = b[0] > a[0] ? Math.min(1, Math.max(0, (v - a[0]) / (b[0] - a[0]))) : 0;
      if (!R.sky) u = u * u * (3 - 2 * u);               // the sky's own stops are close together: straight lines between them keep its curve
      for (var j = 0; j < 3; j++) { var col = a[1][j] + (b[1][j] - a[1][j]) * u; c[i * 3 + j] = col + (st[0][1][j] * TAIL - col) * deep; }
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
  var JIT = new Float32Array(8192); (function () { for (var i = 0; i < JIT.length; i++) JIT[i] = rnd() - 0.5; })();

  /* where a point of the block looks.
     sky:    a height in the frame (0 top edge, 1 bottom edge), moved a little by a slow flow and by the breath (the
             horizon lifts with the inhale), then by the filter. place() turns that height into a place on the ramp. */
  function ribbon(G, x, y, t) {                         // the filter's flow: ribbons across the block, about 0 to 1
    var qx = x * G.asp, u = qx * G.ca - y * G.sa, w = qx * G.sa + y * G.ca;
    var n1 = vn(u * 0.85 + G.seed + t * 0.028, w * 2.7 + 4.7);
    var n2 = vn(u * 1.9 - t * 0.02 + 9.1, w * 5.1 + G.seed * 0.37 + n1 * 0.9);
    return 0.5 + 0.36 * n1 + 0.2 * n2;
  }
  var SWELL = 0.3;                                       // the filter breathes: this much more of it at the top of the inhale, this much less at the end of the exhale
  var REACH = 0.7;                                       // at strength 1 a ribbon would drag a colour this far: a share of the sky's height in the frame
  var SMUDGE_MAX = 0.35;                                 // as far as data-smudge goes. Past it the ribbons read as sideways streaks, and the sky has to stay top to bottom
  function strength(G, b) { var s = G.smudge * (1 + SWELL * (2 * b - 1)); return s > 1 ? 1 : s; }
  function field(G, x, y, t, b) {
    var h = height(G, x, y, t, b);
    if (G.smudge) {                                      // the filter: each ribbon drags the colours up or down the frame
      var w = h + strength(G, b) * G.reach * (ribbon(G, x, y, t) - 0.5) / 0.56;
      h = w < 0 ? (h < 0 ? h : 0) : w > 1 ? (h > 1 ? h : 1) : w;      // it only moves colours that are in the frame: none from above the top edge, none from below the bottom edge
    }
    return h;
  }
  function height(G, x, y, t, b) {
    var px = x * G.asp * 2 + G.seed, py = y * 2;
    var wx = vn(px * 0.8 + 5.2, py * 0.8 + t * 0.045), wy = vn(px * 0.8 - t * 0.035 + 1.7, py * 0.8 + 8.3);
    var n = vn(px * 1.25 + wx * 0.9, py * 1.25 + wy * 0.9 + t * 0.02);
    return y + G.warp * (0.7 * n + 0.3 * wx) + G.lift * (b - 0.5);
  }
  /* a height in the frame -> a place on the ramp (0 straight up, 1 the horizon, past 1 below it).
     The sky model draws: elevation = top * (share of the sky's height above the horizon) ^ curve. This is the same line. */
  function place(G, y) {
    if (G.hz < 1 && y >= G.hz) return 1 + (y - G.hz) / (1 - G.hz) * (VMAX - 1);      // below a lifted horizon: on to the bottom edge
    var up = 1 - y / G.hz;
    return up <= 0 ? 1 : 1 - (1 - G.from) * Math.pow(up, G.pow);                     // a horizon on the bottom edge has nothing below it
  }

  function names(el) { return (el.dataset.ground || '').split(',').map(function (s) { return s.trim(); }).filter(function (s) { return RAMPS[s]; }); }
  function setup(G, el, list, w, h, frame) {
    var R = RAMPS[list[0]];
    if (G.seed === undefined) G.seed = (Array.prototype.indexOf.call(document.querySelectorAll('.overlay, canvas.gblock'), el) * 7.31) % 97;
    G.names = list; G.w = w; G.h = h; G.asp = w / h;
    G.warp = R.warp; G.lift = R.lift;
    G.hz = Math.max(0.2, Math.min(1, parseFloat(el.dataset.horizon) || 1));
    /* data-top: degrees of sky above the horizon at the top edge (default 90). G.from is that elevation's place on the ramp. */
    G.from = at(parseFloat(el.dataset.top) > 0 ? Math.max(5, parseFloat(el.dataset.top)) : 90);
    /* data-curve: how much room the low sky gets (default 1.5, as in the model) */
    G.pow = Math.max(0.5, Math.min(8, parseFloat(el.dataset.curve) || CURVE)) / READ;
    G.smudge = R.sky ? Math.max(0, Math.min(SMUDGE_MAX, parseFloat(el.dataset.smudge) || 0)) : 0;
    G.reach = REACH * G.hz;
    G.grain = G.smudge ? 0.13 * (0.4 + 0.6 * G.smudge) * G.hz : 0;      // the grain's reach, in frame heights. A light filter still has grain to show
    var ang = -0.24; G.ca = Math.cos(ang); G.sa = Math.sin(ang);      // the ribbons lie almost level, so they only lift and lower the colours
    G.gw = G.smudge ? GW_FINE : GW; G.gh = Math.max(2, Math.round(G.gw * h / w));
    if (G.cv.width !== G.gw || G.cv.height !== G.gh) { G.cv.width = G.gw; G.cv.height = G.gh; G.ctx = G.cv.getContext('2d'); G.img = G.ctx.createImageData(G.gw, G.gh); }
    G.turn = parseInt((frame || el).dataset.turn, 10) || 0;
    G.key = '';
    return G;
  }
  function conf(frame) {
    /* blocks inside the frame: a band of gradient in the free middle */
    frame._blocks = Array.prototype.map.call(frame.querySelectorAll('canvas.gblock'), function (cv) {
      var list = names(cv); if (!list.length) return null;
      var G = cv._gr || { cv: cv };
      cv.setAttribute('aria-hidden', 'true');
      return (cv._gr = setup(G, cv, list, cv.offsetWidth || 1080, cv.offsetHeight || 400, frame));
    }).filter(Boolean);
    /* the frame's own ground */
    var list = names(frame);
    if (!list.length) { frame._gr = null; frame.classList.remove('has-ground'); return null; }
    var G = frame._gr || {};
    if (!G.cv) {
      G.cv = frame.querySelector(':scope > canvas.ground');
      if (!G.cv) { G.cv = document.createElement('canvas'); G.cv.className = 'ground'; G.cv.setAttribute('aria-hidden', 'true'); frame.insertBefore(G.cv, frame.firstChild); }
    }
    frame._gr = setup(G, frame, list, frame.offsetWidth || 1080, frame.offsetHeight || 1350);
    frame.classList.add('has-ground');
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
  function paint(G, st) {
    var t = time(st), b = st.still ? 0.5 : st.b, key = st.still ? 's' : (Math.round(t * 12) + '|' + b.toFixed(2));   // 12 frames a second is plenty for something this slow
    if (key === G.key) return; G.key = key;
    var T = table(G, st), c = T.c, d = G.img.data, gw = G.gw, gh = G.gh, o = 0, grain = G.grain;
    var j = ((G.seed * 131) | 0) + (st.still ? 0 : Math.round(t * 12) * 2909);     // still: the same grain every time. Playing: new grain 12 times a second
    for (var y = 0; y < gh; y++) for (var x = 0; x < gw; x++) {
      var v = field(G, (x + 0.5) / gw, (y + 0.5) / gh, t, b);
      if (grain) v += JIT[(j++) & 8191] * grain;         // the filter's grain: where ribbons meet, the edge breaks up into noise
      var i = ix(place(G, v)) * 3;
      d[o++] = c[i]; d[o++] = c[i + 1]; d[o++] = c[i + 2]; d[o++] = 255;
    }
    G.ctx.putImageData(G.img, 0, 0);
  }
  function draw(frame, st) {
    if (frame._gr) paint(frame._gr, st);
    if (frame._blocks) frame._blocks.forEach(function (G) { paint(G, st); });
    if (frame._fills) frame._fills.forEach(function (el) { el.style.backgroundPosition = '0 ' + ((st.still ? 0.5 : st.b) * 100).toFixed(1) + '%'; });
  }
  /* lightest and darkest the ground gets under a rectangle (frame px). While it moves, the whole breath is taken into account. */
  function luma(frame, rect, st) {
    var G = frame._gr; if (!G) return null;
    st = st || TG.state(frame, TG.now());
    var T = table(G, st), t = time(st), bs = st.still ? [0.5] : [0, 0.5, 1], lo = 9, hi = -1, pad = G.grain / 2, s = G.smudge;
    var reach = s ? (st.still ? s : Math.min(1, s * (1 + SWELL))) * G.reach : 0;      // the ribbons travel and the filter breathes: take everything a point can show over time
    var x0 = Math.max(0, rect.x / G.w), x1 = Math.min(1, (rect.x + rect.w) / G.w), y0 = Math.max(0, rect.y / G.h), y1 = Math.min(1, (rect.y + rect.h) / G.h);
    var nx = Math.max(2, Math.min(14, Math.ceil((x1 - x0) * G.gw))), ny = Math.max(2, Math.min(14, Math.ceil((y1 - y0) * G.gh)));
    for (var k = 0; k < bs.length; k++) for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var px = x0 + (x1 - x0) * i / (nx - 1), py = y0 + (y1 - y0) * j / (ny - 1);
      var a, z;
      if (st.still) a = z = height(G, px, py, t, bs[k]);                           // a still is one fixed picture
      else { a = z = py + G.lift * (bs[k] - 0.5); a -= G.warp; z += G.warp; }   // playing: the slow flow never stops, so take as far as it can ever push a colour, not where it is this second
      var top = Math.min(0, a), foot = Math.max(1, z);
      a -= reach; z += reach;
      if (s) { a = Math.max(a, top); z = Math.min(z, foot); }                      // the filter only moves colours that are in the frame
      a = place(G, a - pad); z = place(G, z + pad);                                // the grain reaches a little further each way
      for (var q = ix(a), qz = ix(z); q <= qz; q++) { var Lq = T.L[q]; if (Lq < lo) lo = Lq; if (Lq > hi) hi = Lq; }
    }
    return { min: lo, max: hi };
  }
  /* a sky as a plain CSS gradient, the whole sky in the model's default view. a and z: where straight up and the horizon sit, as shares of the box (default 0 and 1) */
  function css(name, a, z) {
    var R = RAMPS[name] || RAMPS.paper; a = a || 0; z = z === undefined ? 1 : z;
    return 'linear-gradient(180deg, ' + R.stops.map(function (s) {
      var p = R.sky ? 1 - Math.pow(1 - s[0], READ / CURVE) : s[0];
      return s[1] + ' ' + ((a + p * (z - a)) * 100).toFixed(1) + '%';
    }).join(', ') + ')';
  }
  /* the place on a sky's ramp of an elevation in degrees (90 straight up, 0 the horizon) */
  function at(deg) { return 1 - Math.pow(Math.max(0, Math.min(90, deg)) / 90, 1 / READ); }
  /* the lightest and darkest a ramp gets between two places on it (0 straight up, 1 the horizon; see at()), as relative luminance */
  function range(name, from, to) {
    var T = lut(name), lo = 9, hi = -1, a = ix(from || 0), z = ix(to === undefined ? 1 : to);
    for (var i = a; i <= z; i++) { if (T.L[i] < lo) lo = T.L[i]; if (T.L[i] > hi) hi = T.L[i]; }
    return { min: lo, max: hi };
  }
  function fills(frame) {
    frame._fills = Array.prototype.filter.call(frame.querySelectorAll('[data-fill]'), function (el) {
      if (!RAMPS[el.dataset.fill]) return false;
      /* the whole sky has to show inside the digits: its top at their top edge, its horizon on their baseline.
         A fitted line is a block 0.9 em tall; Archivo's digits run from 11% to 87% of it. The picture is 112% tall
         and slides by 12% with the breath, so in the still (half way) those two points are 15.2% and 83% of the picture. */
      el.style.backgroundImage = css(el.dataset.fill, 0.152, 0.83);
      el.style.backgroundSize = '100% 112%';
      el.style.backgroundRepeat = 'no-repeat';
      el.style.webkitBackgroundClip = 'text'; el.style.backgroundClip = 'text';
      el.style.webkitTextFillColor = 'transparent';
      el.classList.add('is-fill');
      return true;
    });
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
    css: css,
    range: range,
    at: at,
    set: function (frame, name) { if (name) frame.dataset.ground = name; else frame.removeAttribute('data-ground'); conf(frame); },
    moving: function (frame) { return !!(frame._gr && frame._gr.names.length > 1); }
  };
  TG.ready(function () {
    grain();
    (TG.frames || []).forEach(function (f) { if (f.dataset.ground || f.querySelector('canvas.gblock')) conf(f); fills(f); });
  });
  TG.hooks.push(draw);
})();
