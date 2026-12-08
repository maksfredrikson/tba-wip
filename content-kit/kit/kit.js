/* The Breathing App: content kit page script. No dependencies.
   - page modes: overview (default), ?slide=N (one slide at exact size), ?sheet=1 (contact sheet)
   - data-fit="320": shrinks a number or word until it fits the width (320 = largest size in px)
   - data-motif on <body>: the ball grows to the middle of the sequence and settles again
   - canvas[data-halftone]: draws a one-ink halftone field
   - self-check: lists type that leaves the safe area or touches the ball, and any face that did not load.
     The result is shown at the top of the overview and written on <html> as data-issues, data-report, data-fonts
     (render.sh reads these before it exports). */
(function () {
  var q = new URLSearchParams(location.search);
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="kit-size"]');
  var size = (meta ? meta.content : '1080x1350').split('x').map(Number);
  var W = size[0], H = size[1];
  root.style.setProperty('--w', W + 'px');
  root.style.setProperty('--h', H + 'px');
  var slides = Array.prototype.slice.call(document.querySelectorAll('section.slide'));
  var N = slides.length;
  var motif = document.body.hasAttribute('data-motif');

  slides.forEach(function (s, i) {
    var k = s.dataset.k;
    if (k === undefined) k = (motif && N > 1) ? Math.sin(Math.PI * i / (N - 1)) : 0.5;
    s.style.setProperty('--k', (+k).toFixed(4));
  });

  function fit(el) {
    var max = parseFloat(el.dataset.fit) || 320, min = parseFloat(el.dataset.min) || 40;
    el.style.whiteSpace = 'nowrap';
    el.style.display = 'block';
    el.style.width = 'max-content';
    var avail = el.parentElement.clientWidth;
    el.style.fontSize = max + 'px';
    if (el.offsetWidth <= avail) return;
    var lo = min, hi = max;
    for (var i = 0; i < 14; i++) {
      var mid = (lo + hi) / 2;
      el.style.fontSize = mid + 'px';
      if (el.offsetWidth <= avail) lo = mid; else hi = mid;
    }
    el.style.fontSize = Math.floor(lo) + 'px';
  }

  function halftone(c) {
    var w = c.width = c.clientWidth || W, h = c.height = c.clientHeight || H;
    var pitch = parseFloat(c.dataset.pitch) || 18;
    var ang = (parseFloat(c.dataset.angle) || 45) * Math.PI / 180;
    var stops = (c.dataset.stops || '0:1, 1:0.05').split(',').map(function (p) { var a = p.split(':'); return [parseFloat(a[0]), parseFloat(a[1])]; });
    function tone(y) {
      var t = y / h;
      if (t <= stops[0][0]) return stops[0][1];
      for (var i = 1; i < stops.length; i++) {
        if (t <= stops[i][0]) {
          var u = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
          u = u * u * (3 - 2 * u);
          return stops[i - 1][1] + (stops[i][1] - stops[i - 1][1]) * u;
        }
      }
      return stops[stops.length - 1][1];
    }
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(c).color;
    var D = Math.sqrt(w * w + h * h) / 2 + pitch, cx = w / 2, cy = h / 2, cos = Math.cos(ang), sin = Math.sin(ang);
    for (var u = -D; u <= D; u += pitch) {
      for (var v = -D; v <= D; v += pitch) {
        var x = cx + u * cos - v * sin, y = cy + u * sin + v * cos;
        if (x < -pitch || x > w + pitch || y < -pitch || y > h + pitch) continue;
        var r = 0.7072 * pitch * Math.sqrt(Math.max(0, Math.min(1, tone(y))));
        if (r < 0.4) continue;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      }
    }
  }

  function check() {
    var issues = [];
    slides.forEach(function (s, i) {
      var sr = s.getBoundingClientRect();
      var cs = getComputedStyle(s);
      var safe = { l: sr.left + 46, r: sr.right - 52, t: sr.top + Math.max(52, parseFloat(cs.paddingTop) - 8), b: sr.bottom - Math.max(52, parseFloat(cs.paddingBottom) - 8) };
      var ball = s.querySelector('.ball');
      var br = ball ? ball.getBoundingClientRect() : null;
      var seen = 0;
      s.querySelectorAll('*').forEach(function (el) {
        if (el.closest('[data-nocheck]')) return;
        var hasText = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
        if (!hasText) return;
        var range = document.createRange(); range.selectNodeContents(el);
        var r = range.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var what = el.textContent.trim().replace(/\s+/g, ' ').slice(0, 28);
        var out = [];
        if (r.left < safe.l) out.push('left ' + Math.round(safe.l - r.left));
        if (r.right > safe.r) out.push('right ' + Math.round(r.right - safe.r));
        if (r.top < safe.t - 30) out.push('top ' + Math.round(safe.t - r.top));
        if (r.bottom > safe.b + 12) out.push('bottom ' + Math.round(r.bottom - safe.b));
        if (out.length) { issues.push('slide ' + (i + 1) + ': "' + what + '" leaves the safe area (' + out.join(', ') + ' px)'); seen++; }
        if (br && !ball.contains(el) && r.left < br.right - 6 && r.right > br.left + 6 && r.top < br.bottom - 6 && r.bottom > br.top + 6) {
          issues.push('slide ' + (i + 1) + ': "' + what + '" touches the ball'); seen++;
        }
      });
      if (seen) s.dataset.issue = '1';
    });
    return issues;
  }

  /* Fonts: every face a slide asks for must really be there. Archivo and IBM Plex Mono come from
     Google Fonts, so without a connection the browser quietly falls back to another face. */
  function missingFonts() {
    if (!document.fonts || !document.fonts.forEach) return { missing: [], slanted: [] };
    var generic = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-[a-z-]+|-apple-system|BlinkMacSystemFont|inherit|initial)$/i;
    var strip = function (s) { return s.trim().replace(/^["']|["']$/g, ''); };
    var used = {};
    slides.forEach(function (s) {
      s.querySelectorAll('*').forEach(function (el) {
        var hasText = Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
        if (!hasText) return;
        var cs = getComputedStyle(el), fam = strip(cs.fontFamily.split(',')[0]);
        if (!fam || generic.test(fam)) return;
        used[fam + '|' + (parseInt(cs.fontWeight, 10) || 400) + '|' + (cs.fontStyle === 'italic' ? 'i' : 'n')] = 1;
      });
    });
    var ctx = document.createElement('canvas').getContext('2d');
    function installed(fam, w, it) {                      // a face installed on this computer
      var probe = 'mmmmmmmmlli10OQ@Ww', pre = (it ? 'italic ' : '') + w + ' 72px ';
      return ['monospace', 'serif', 'sans-serif'].some(function (g) {
        ctx.font = pre + g; var a = ctx.measureText(probe).width;
        ctx.font = pre + '"' + fam + '", ' + g; return Math.abs(ctx.measureText(probe).width - a) > 0.5;
      });
    }
    var miss = {}, slant = {};
    Object.keys(used).forEach(function (key) {
      var p = key.split('|'), fam = p[0], w = +p[1], it = p[2] === 'i', faces = [];
      document.fonts.forEach(function (f) { if (strip(f.family) === fam) faces.push(f); });
      if (!faces.length) { if (!installed(fam, w, it)) miss[fam] = 1; return; }
      var loaded = faces.filter(function (f) {            // faces of this weight that really loaded
        var r = String(f.weight).replace('normal', '400').replace('bold', '700').split(/\s+/).map(Number);
        return f.status === 'loaded' && w >= r[0] && w <= (r[1] || r[0]);
      });
      if (!loaded.length) miss[fam] = 1;
      else if (it && !loaded.some(function (f) { return f.style === 'italic'; })) slant[fam] = 1;
    });
    return { missing: Object.keys(miss), slanted: Object.keys(slant) };
  }

  function mode(issues) {
    var n = parseInt(q.get('slide'), 10);
    if (n >= 1 && n <= N) {
      root.classList.add('single');
      slides[n - 1].classList.add('is-current');
      return;
    }
    if (q.get('sheet')) { root.classList.add('sheet'); return; }
    root.classList.add('overview');
    slides.forEach(function (s, i) {
      var f = document.createElement('figure'); f.className = 'kit-fig' + (s.dataset.issue ? ' has-issue' : '');
      s.parentNode.insertBefore(f, s); f.appendChild(s);
      var c = document.createElement('figcaption');
      c.textContent = String(i + 1).padStart(2, '0') + (s.dataset.name ? '  ' + s.dataset.name : '') + (s.dataset.issue ? '  check' : '');
      f.appendChild(c);
    });
    var rep = document.createElement('pre'); rep.id = 'kit-report';
    rep.textContent = N + ' slides, ' + W + ' x ' + H + ' px. ' + (issues.length ? issues.length + ' thing(s) to check:\n' + issues.join('\n') : 'Self-check: fonts loaded, nothing leaves the safe area.');
    document.body.insertBefore(rep, document.body.firstChild);
  }

  function run() {
    slides.forEach(function (s) { Array.prototype.forEach.call(s.querySelectorAll('[data-fit]'), fit); });
    Array.prototype.forEach.call(document.querySelectorAll('canvas[data-halftone]'), halftone);
    var issues = check();
    var fonts = missingFonts(), miss = fonts.missing;
    root.dataset.fonts = miss.length ? 'missing: ' + miss.join(', ') : 'ok';
    if (fonts.slanted.length) issues.push('fonts: the kit has no italic of ' + fonts.slanted.join(', ') + ', so the browser slants the upright face. Fine for a draft.');
    if (miss.length) issues.unshift('FONTS: ' + miss.join(', ') + ' did not load, so this page shows a fallback face. Do not export. Connect to the internet (the faces come from Google Fonts) or add the font files to kit/fonts.');
    root.dataset.issues = issues.length;
    root.dataset.report = issues.join(' | ');
    mode(issues);
    root.dataset.ready = '1';
  }

  void document.body.offsetHeight;                      // lay out once so the fonts in use start loading
  var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  ready.then(run, run);
})();
