/* The Breathing App content kit: what frames need from the guideline's own script (guideline.js), on its own.
   Load after motion.js, grounds.js, overlay.js and plate-flute.js, before kit.js.
   - a frame on paper prints in black, also when it holds no text to measure
   - a photograph printed as dots: <canvas class="ht-photo" data-photo="flute" data-fy="0.3"></canvas> in the free middle */
(function () {
  var TG = window.TG;
  function all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  all('.overlay[data-ground="paper"]').forEach(function (f) { if (!f.dataset.colour || f.dataset.colour === 'auto') f.dataset.colour = 'black'; });
  /* ---------- a photograph as dots ---------- */
  var CELL = 20;
  function plate(name) {
    var P = (window.TG_PLATES || {})[name]; if (!P) return null;
    if (!P.px) { var s = atob(P.d); P.px = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) P.px[i] = s.charCodeAt(i); }
    return P;
  }
  function drawPhoto(cv, frame, b) {
    var P = plate(cv.dataset.photo); if (!P) return;
    var w = cv.offsetWidth, h = cv.offsetHeight; if (!w || !h) return;
    var white = frame.dataset.is !== 'black', swell = b === null || b === undefined ? 1 : 0.86 + 0.14 * b;
    var key = w + 'x' + h + '|' + white + '|' + swell.toFixed(2); if (cv._key === key) return; cv._key = key;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var ctx = cv.getContext('2d'); ctx.clearRect(0, 0, w, h); ctx.fillStyle = white ? '#FFFFFF' : '#000000';
    var sc = Math.max(w / P.w, h / P.h), fx = cv.dataset.fx ? parseFloat(cv.dataset.fx) : 0.5, fy = cv.dataset.fy ? parseFloat(cv.dataset.fy) : 0.35;
    var ox = (P.w - w / sc) * fx, oy = (P.h - h / sc) * fy, lo = 18, hi = 226, top = cv.dataset.top ? parseFloat(cv.dataset.top) : 0.74;
    function light(x, y) {                                 // 0 dark to 1 light, between four values of the plate
      var u = ox + x / sc - 0.5, v = oy + y / sc - 0.5;
      u = u < 0 ? 0 : u > P.w - 1.001 ? P.w - 1.001 : u; v = v < 0 ? 0 : v > P.h - 1.001 ? P.h - 1.001 : v;
      var x0 = u | 0, y0 = v | 0, a = u - x0, c = v - y0, i = y0 * P.w + x0;
      var g = (P.px[i] * (1 - a) + P.px[i + 1] * a) * (1 - c) + (P.px[i + P.w] * (1 - a) + P.px[i + P.w + 1] * a) * c;
      g = (g - lo) / (hi - lo); return g < 0 ? 0 : g > 1 ? 1 : g;
    }
    ctx.beginPath();
    for (var k = 0; k < 2; k++) {                          // the screen: two square grids, one shifted half a cell: round dots at 45 degrees
      var off = k * CELL / 2;
      for (var y = (h / 2) % CELL - CELL + off; y < h + CELL; y += CELL) for (var x = (w / 2) % CELL - CELL + off; x < w + CELL; x += CELL) {
        var L = light(x, y), tone = (white ? L : 1 - L) * top * swell, r = TG.rf(tone) * CELL;
        if (r < 0.7) continue;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832);
      }
    }
    ctx.fill();
  }
  function photos(frame, b) { all('canvas.ht-photo', frame).forEach(function (cv) { drawPhoto(cv, frame, b); }); }
  TG.hooks.push(function (frame, st) { if (frame.querySelector('canvas.ht-photo')) photos(frame, st.still ? null : st.b); });
  document.addEventListener('DOMContentLoaded', function () { all('section.slide.overlay').forEach(function (s) { photos(s, null); }); });
})();
