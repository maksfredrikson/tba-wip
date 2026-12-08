/* The Breathing App: type overlay. What the stylesheet cannot do alone.
   EXPLORATION (7 Dec 2026). Not part of the kit. Load it before kit.js, after motion.js and ground.js.

   - black or white: data-colour="auto" measures how light the ground is under every piece of text and takes the
     colour with the better worst case. The result is written on the frame: data-is, data-contrast, data-under, data-pass.
   - numerals on a canvas: data-ht="screen" (solid at the foot, dots thinning upward) and data-ht="window"
     (a solid band with the numerals cut out). Real transparency, no blend modes, so they survive an export with no background.
   - data-echo="3" on a line of numerals repeats it above itself in lighter screens.
   - canvas.ht-band: a field of dots in the free middle.
   - the three live moves, driven by the breath: tone (the ball's dots swell), level (the solid part of screened
     numerals rises), wdth (the numerals narrow on the exhale and return to their drawn width on the inhale). */
(function () {
  var TG = window.TG = window.TG || {};
  var CELL = 20;                                         // the screen: 20 px cell at 45 degrees, 14 px dot to dot (overlay.css --cell)

  /* dot radius, as a share of the cell, for a tone from 0 (nothing) to 1 (solid) */
  function rf(c) { c = c < 0 ? 0 : c > 1 ? 1 : c; return c <= 0.785 ? Math.sqrt(c / (2 * Math.PI)) : 0.3536 + (c - 0.785) / 0.215 * (0.56 - 0.3536); }
  TG.rf = rf;

  /* ---------- before kit.js runs: echo lines, so the kit fits and checks them like any other type ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.overlay [data-echo]'), function (line) {
    var n = Math.max(1, Math.min(4, parseInt(line.dataset.echo, 10) || 3));
    ({ 1: [0.4], 2: [0.22, 0.5], 3: [0.2, 0.4, 0.6], 4: [0.18, 0.32, 0.48, 0.64] })[n].forEach(function (c) {
      var copy = line.cloneNode(true), r = rf(c).toFixed(4);
      copy.removeAttribute('data-echo'); copy.classList.add('echo', 'ht'); copy.setAttribute('aria-hidden', 'true');
      copy.dataset.rf = r; copy.style.setProperty('--rf', r);
      line.parentNode.insertBefore(copy, line);
    });
  });

  /* ---------- measuring ---------- */
  function own(el) { return Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); }); }
  function part(el) {
    if (el.closest('.hero, .mark')) return 'the numerals'; if (el.closest('.title')) return 'the title'; if (el.closest('.note')) return 'the note';
    if (el.closest('.quotes .q')) return 'a quote'; if (el.closest('.rank')) return 'the list'; if (el.closest('.sub')) return 'the second line';
    if (el.closest('.label')) return 'a label'; return 'the text';
  }
  function setup(frame) {
    var H = frame._ht = { types: [], bands: [], balls: [], wdth: [], blocks: [], n: -1 };
    Array.prototype.forEach.call(frame.querySelectorAll('.hero[data-ht], .mark[data-ht]'), function (el) {
      var cv = document.createElement('canvas'); cv.className = 'ht-type'; cv.setAttribute('aria-hidden', 'true'); frame.appendChild(cv);
      H.types.push({ el: el, cv: cv, ctx: cv.getContext('2d'), kind: el.dataset.ht, level: el.dataset.level ? parseFloat(el.dataset.level) : 0.42, key: '' });
    });
    Array.prototype.forEach.call(frame.querySelectorAll('canvas.ht-band'), function (cv) { H.bands.push({ cv: cv, ctx: cv.getContext('2d'), peak: cv.dataset.peak ? parseFloat(cv.dataset.peak) : 0.62, key: '' }); });
    Array.prototype.forEach.call(frame.querySelectorAll('.ball[data-live]'), function (el) { H.balls.push({ el: el, own: el.classList.contains('ht'), min: el.dataset.min ? parseFloat(el.dataset.min) : 0.16 }); });
    Array.prototype.forEach.call(frame.querySelectorAll('[data-live~="wdth"]'), function (el) { H.wdth.push({ el: el, lo: el.dataset.wdth ? parseFloat(el.dataset.wdth) : 84 }); });
    if (H.types.length) frame.classList.add('ht-ready');
    measure(frame);
  }
  function measure(frame) {
    var H = frame._ht, fr = frame.getBoundingClientRect(); if (!H || !fr.width) return;
    var k = frame.offsetWidth / fr.width, W = frame.offsetWidth;          // k undoes the zoom of the overview
    H.types.forEach(function (T) {
      var lines = T.el.querySelectorAll(':scope > span'); if (!lines.length) lines = [T.el];
      T.lines = Array.prototype.map.call(lines, function (ln) {
        var cs = getComputedStyle(ln), probe = document.createElement('span');
        var ws = ln.style.whiteSpace; ln.style.whiteSpace = 'nowrap';      // or the probe drops to a second line when the numerals are wider than the frame
        probe.style.cssText = 'display:inline-block;width:0;height:0'; ln.appendChild(probe);
        var base = probe.getBoundingClientRect().bottom; ln.removeChild(probe); ln.style.whiteSpace = ws;
        return { ln: ln, x: (ln.getBoundingClientRect().left - fr.left) * k, base: (base - fr.top) * k, size: parseFloat(cs.fontSize), font: cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, ls: cs.letterSpacing };
      });
      var er = T.el.getBoundingClientRect(), pad = T.kind === 'window' ? 0 : Math.round(T.lines[0].size * 0.22);
      T.y = Math.round((er.top - fr.top) * k) - pad; T.h = Math.round(er.height * k) + pad * 2; T.w = W;
      T.cv.width = T.w; T.cv.height = T.h; T.cv.style.top = T.y + 'px'; T.cv.style.width = T.w + 'px'; T.cv.style.height = T.h + 'px';
      T.ctx.font = T.lines[0].font; var m = T.ctx.measureText('H');
      T.cap = m.actualBoundingBoxAscent || T.lines[0].size * 0.7; T.key = '';
    });
    H.bands.forEach(function (B) {
      var r = B.cv.getBoundingClientRect();
      B.x = Math.round((r.left - fr.left) * k); B.y = Math.round((r.top - fr.top) * k); B.w = Math.max(1, Math.round(r.width * k)); B.h = Math.max(1, Math.round(r.height * k));
      B.cv.width = B.w; B.cv.height = B.h; B.key = '';
    });
    /* every piece of real text and where it sits, for the contrast check */
    var rg = document.createRange();
    H.blocks = [];
    Array.prototype.forEach.call(frame.querySelectorAll('*'), function (el) {
      if (!own(el) || el.closest('[aria-hidden="true"], [data-nocheck]')) return;      // numerals on a canvas count too: their text is still in the page, only transparent
      rg.selectNodeContents(el); var r = rg.getBoundingClientRect(); if (!r.width || !r.height) return;
      H.blocks.push({ name: part(el), small: parseFloat(getComputedStyle(el).fontSize) < 60, rect: { x: (r.left - fr.left) * k, y: (r.top - fr.top) * k, w: r.width * k, h: r.height * k } });
    });
  }

  /* ---------- black or white ---------- */
  function worst(frame, st) {
    var out = { white: { s: 99, c: 99, name: '' }, black: { s: 99, c: 99, name: '' } }, any = false;
    frame._ht.blocks.forEach(function (B) {
      var L = TG.ground.luma(frame, B.rect, st); if (!L) return; any = true;
      var need = B.small ? 4.5 : 3, cw = 1.05 / (L.max + 0.05), ck = (L.min + 0.05) / 0.05;
      if (cw / need < out.white.s) out.white = { s: cw / need, c: cw, name: B.name };
      if (ck / need < out.black.s) out.black = { s: ck / need, c: ck, name: B.name };
    });
    return any ? out : null;
  }
  function colour(frame, st) {
    if (!frame._ht) return;
    st = st || TG.state(frame, TG.now());
    var want = (!frame.hasAttribute('data-fixed') && TG.force && TG.force.colour) || frame.dataset.colour || 'white', res = null;
    if (TG.ground && TG.ground.luma && !TG.cfg.bare) {              // any background that can answer luma(frame, rect) will do
      res = worst(frame, st);
      if (res && TG.ground.moving && TG.ground.moving(frame) && !st.still) {            // a drifting ground: the colour has to hold until the next turn of the breath
        var later = worst(frame, TG.state(frame, st.t + TG.cfg.breath * (st.ph === 'in' ? st.share : 1 - st.share) * 0.98));
        if (later) ['white', 'black'].forEach(function (c) { if (later[c].s < res[c].s) res[c] = later[c]; });
      }
    }
    var is = want === 'black' || want === 'white' ? want : res ? (res.white.s >= res.black.s ? 'white' : 'black') : 'white';
    if (frame.dataset.is !== is) { frame.dataset.is = is; frame._ht.types.forEach(function (T) { T.key = ''; }); frame._ht.bands.forEach(function (B) { B.key = ''; }); }
    frame._on = is === 'black' ? '#000000' : '#FFFFFF';
    if (res) { frame.dataset.contrast = res[is].c.toFixed(1); frame.dataset.under = res[is].name; frame.dataset.pass = res[is].s >= 1 ? '1' : '0'; frame.dataset.other = res[is === 'white' ? 'black' : 'white'].c.toFixed(1); }
    else { delete frame.dataset.contrast; delete frame.dataset.under; delete frame.dataset.pass; delete frame.dataset.other; }
  }

  /* ---------- drawing ---------- */
  function text(ctx, T) {
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    T.lines.forEach(function (L) {
      ctx.font = L.font;
      if ('letterSpacing' in ctx) ctx.letterSpacing = L.ls;
      if ('fontKerning' in ctx) ctx.fontKerning = 'normal';
      ctx.fillText(L.ln.textContent.replace(/\s+/g, ' ').trim(), L.x, L.base - T.y);
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  /* adds the dots of one screen to the current path. tone(y) gives the tone at a height, in canvas px.
     The lattice is pinned to the frame, so every screen on a frame lines up with the others. */
  function dots(ctx, w, y0, y1, oy, tone) {
    var half = CELL / 2, m0 = Math.floor((y0 + oy) / half) - 1, m1 = Math.ceil((y1 + oy) / half) + 1;
    for (var m = m0; m <= m1; m++) {
      var y = m * half - oy, r = CELL * rf(tone(y)); if (r < 0.4) continue;
      for (var x = (m & 1) ? half : 0; x <= w + CELL; x += CELL) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); }
    }
  }
  function drawType(frame, T, st, b) {
    var p = T.el._p === undefined ? 1 : TG.ease(T.el._p), out = T.el._kind === 'out';
    var level = b === null ? T.level : 0.1 + 1.02 * b, str = T.lines.map(function (L) { return L.ln.textContent; }).join('|');
    var key = frame._on + '|' + p.toFixed(3) + '|' + (T.kind === 'screen' ? level.toFixed(3) : out) + '|' + str;
    if (key === T.key) return; T.key = key;
    var ctx = T.ctx, w = T.w, h = T.h;
    ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0, 0, w, h); ctx.fillStyle = frame._on;
    if (T.kind === 'window') {                           // the band draws in from the left like a rule, and leaves to the right
      ctx.fillRect(out ? w * (1 - p) : 0, 0, w * p, h);
      ctx.globalCompositeOperation = 'destination-out'; text(ctx, T);
    } else {
      text(ctx, T);
      var top = T.lines[0].base - T.cap - T.y, bot = T.lines[T.lines.length - 1].base - T.y, span = Math.max(1, bot - top);
      var yL = bot - (level * p - (1 - p) * 0.4) * span * 1.06, fade = span * 0.9, tmin = 0.2 * p;
      ctx.globalCompositeOperation = 'destination-in';
      ctx.beginPath();
      if (yL < h) ctx.rect(0, Math.max(0, yL), w, h);
      dots(ctx, w, 0, Math.min(h, yL + CELL), T.y, function (y) {
        var c = y >= yL ? 1 : Math.max(tmin, 1 - (yL - y) / fade * (1 - tmin)) * (p < 1 ? p : 1);
        return c > 0.92 ? 1 : c;                         // no row of pinholes where the solid part ends
      });
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawBand(frame, B, b) {
    var peak = b === null ? B.peak : 0.2 + 0.7 * b, key = frame._on + '|' + peak.toFixed(3);
    if (key === B.key) return; B.key = key;
    var ctx = B.ctx, yc = B.h * 0.5, half = B.h * 0.5;
    ctx.clearRect(0, 0, B.w, B.h); ctx.fillStyle = frame._on; ctx.beginPath();
    dots(ctx, B.w, 0, B.h, B.y, function (y) { var d = 1 - Math.abs(y - yc) / half; return d <= 0 ? 0 : peak * Math.pow(d, 1.3); });
    ctx.fill();
  }

  TG.hooks.push(function (frame, st) {
    var H = frame._ht; if (!H) return;
    var b = st.still ? null : st.b;
    var turn = st.c * 1000 + st.n * 2 + (st.ph === 'out' ? 1 : 0);
    if (b !== null && TG.ground && TG.ground.moving && TG.ground.moving(frame) && turn !== H.n) { H.n = turn; colour(frame, st); document.dispatchEvent(new CustomEvent('tg:colour', { detail: frame })); }   // black or white changes only at the turn of a breath
    H.balls.forEach(function (B) {
      if (b === null) { B.el.style.removeProperty('--rf'); B.el.classList.toggle('ht', B.own); }
      else { B.el.classList.add('ht'); B.el.style.setProperty('--rf', rf(B.min + (1 - B.min) * b).toFixed(4)); }
    });
    H.wdth.forEach(function (Wd) { Wd.el.style.fontStretch = b === null ? '' : (Wd.lo + (100 - Wd.lo) * b).toFixed(2) + '%'; });
    H.types.forEach(function (T) { drawType(frame, T, st, b); });
    H.bands.forEach(function (B) { drawBand(frame, B, b); });
  });

  TG.overlay = {
    colour: colour,
    recolour: function () { (TG.frames || []).forEach(function (f) { colour(f); }); document.dispatchEvent(new CustomEvent('tg:colour')); },
    measure: function () { (TG.frames || []).forEach(measure); }
  };
  TG.force = TG.force || { colour: null };
  TG.ready(function () {
    (TG.frames || []).forEach(setup);
    (TG.frames || []).forEach(function (f) { colour(f); });
  });
})();
