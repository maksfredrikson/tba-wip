/* The Breathing App: type motion. A proposal, as a working sketch. No dependencies.
   EXPLORATION (7 Dec 2026). Not part of the kit. This copy is the halftone guideline's: it differs from
   explorations/2026-12_type-on-gradient/motion.js only in the house score, which is assembled in beats (see HOUSE).

   One clock   the breath. Time is counted in breaths, not seconds. The ball, the gradient and the type share it.
   One curve   the breath's own, a cosine. No bounce, no overshoot, nothing linear.
   Few moves   one per kind of part:
                 tick     mono labels type in, one character at a time
                 rise     lines of text come up from behind their own line
                 count    numbers count up to their value while they develop
                 develop  halftone dots grow until the shape is solid (and shrink again to leave)
                 draw     rules, bars and lines of dots grow from the left
               and three that never stop, driven by the breath itself (overlay.js): tone, level, wdth.
   Nothing fades: there is no opacity anywhere. A change of tone goes through the halftone.

   On a slide:
     <section class="slide sleeve overlay" data-score data-breaths="2">   the house score, over two breaths
     <p class="note" data-in="rise 1 50-95" data-out="rise 2 68-92">       a part's own cue: move, breath, share of the phase in %
   data-in runs during the inhale of that breath, data-out during its exhale. "none" leaves the part alone.
   data-leave="2" on the slide makes the house score leave on breath 2, so the rest of the loop is an empty interlude.

   Address:  ?t=3.2 freezes time at 3.2 s (one frame of a video)     ?breath=5 seconds per breath (10 is the app's pace)
             ?ratio=4:6 share of in and out                          ?play=1 plays in ?slide=N mode, which otherwise holds the still
             ?bare=1 hides the stand-in ground (export with no background) */
(function () {
  var TG = window.TG = window.TG || {};
  var q = new URLSearchParams(location.search), root = document.documentElement;
  var single = parseInt(q.get('slide'), 10) >= 1, sheet = !!q.get('sheet');
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function ratio(s) { if (!s) return null; var a = String(s).split(':').map(Number); return (a.length === 2 && a[0] > 0 && a[1] > 0) ? a : null; }
  var cfg = TG.cfg = {
    breath: Math.max(1, parseFloat(q.get('breath')) || 10),
    ratio: ratio(q.get('ratio')) || [5, 5],
    frozen: q.has('t') ? (parseFloat(q.get('t')) || 0) : null,
    playing: q.has('t') ? false : q.has('play') ? q.get('play') !== '0' : !(single || sheet || reduced),
    bare: q.get('bare') === '1', single: single, sheet: sheet, reduced: reduced
  };
  if (cfg.bare) root.classList.add('bare');
  TG.parseRatio = ratio;

  var clamp = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  var ease = TG.ease = function (x) { return (1 - Math.cos(Math.PI * clamp(x))) / 2; };   // the one curve

  /* ---------- the clock ---------- */
  var t0 = performance.now(), held = 0;
  TG.now = function () { return cfg.frozen !== null ? cfg.frozen : cfg.playing ? (performance.now() - t0) / 1000 : held; };
  TG.still = function () { return cfg.frozen === null && !cfg.playing; };       // the still: every part in place, as designed

  /* where a frame is in its loop: breath number n, phase in or out, progress p, breath value b (0 empty, 1 full),
     and tau, the same thing as one number counted in phases: 0 to 1 is the first inhale, 1 to 2 the first exhale, and so on */
  TG.state = function (frame, t) {
    var breaths = Math.max(1, parseInt(frame.dataset.breaths, 10) || 1), r = ratio(frame.dataset.ratio) || cfg.ratio, B = cfg.breath;
    if (TG.still()) return { still: true, breaths: breaths, b: null, tau: null, n: 0, c: 0, ph: 'in', p: 1, loop: breaths * B, tl: 0, t: 0, share: r[0] / (r[0] + r[1]) };
    var loop = breaths * B, tl = ((t % loop) + loop) % loop, n = Math.min(breaths - 1, Math.floor(tl / B)), u = tl / B - n, share = r[0] / (r[0] + r[1]);
    var ph = u < share ? 'in' : 'out', p = ph === 'in' ? u / share : (u - share) / (1 - share), e = ease(p);
    return { still: false, t: t, tl: tl, loop: loop, c: Math.floor(t / loop), breaths: breaths, n: n, u: u, ph: ph, p: p, share: share, b: ph === 'in' ? e : 1 - e, tau: n * 2 + (ph === 'in' ? p : 1 + p) };
  };

  /* ---------- the loop: every script adds a hook(frame, state); only frames on screen are redrawn ---------- */
  var frames = [], visible = new Set(), raf = 0, hooks = TG.hooks = [], queue = [], started = false;
  function run(list) {
    var t = TG.now();
    list.forEach(function (f) {
      var st = TG.state(f, t);
      for (var i = 0; i < hooks.length; i++) { try { hooks[i](f, st); } catch (e) { if (!root.dataset.overlayError) root.dataset.overlayError = String(e && e.stack || e).slice(0, 400); } }
    });
  }
  function loop() { raf = 0; if (!cfg.playing) return; run(visible); raf = requestAnimationFrame(loop); }
  TG.refresh = function () { if (!started) return; run(frames); if (cfg.playing && !raf) raf = requestAnimationFrame(loop); };
  TG.play = function (on) {
    if (cfg.frozen !== null) return;
    if (on && !cfg.playing) t0 = performance.now() - held * 1000;
    if (!on && cfg.playing) held = (performance.now() - t0) / 1000;
    cfg.playing = !!on; TG.refresh();
  };
  TG.ready = function (fn) { if (started) fn(); else queue.push(fn); };
  function go() {
    if (started) return; started = true;
    frames = Array.prototype.slice.call(document.querySelectorAll('.overlay')).filter(function (f) { return !single || f.classList.contains('is-current'); });
    TG.frames = frames;
    frames.forEach(parse);
    queue.forEach(function (fn) { try { fn(); } catch (e) { root.dataset.overlayError = String(e && e.stack || e).slice(0, 400); if (window.console) console.error(e); } });
    if ('IntersectionObserver' in window && !single && !sheet) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); }); }, { rootMargin: '240px' });
      frames.forEach(function (f) { io.observe(f); });
    } else frames.forEach(function (f) { visible.add(f); });
    TG.refresh();
    root.dataset.overlay = '1';
  }
  /* kit.js sets data-ready on <html> once the fonts are in and the slides are fitted. Wait for that. */
  if (root.dataset.ready) go();
  else {
    var mo = new MutationObserver(function () { if (root.dataset.ready) { mo.disconnect(); go(); } });
    mo.observe(root, { attributes: true, attributeFilter: ['data-ready'] });
    setTimeout(go, 9000);
  }

  /* ---------- the moves. Each takes its part and a progress from 0 (not there) to 1 (in place, untouched). ---------- */
  var MOVES = TG.moves = {};

  /* wrap every word in its own little mask, and note which line it is on */
  function split(el) {
    if (el._mo) return el._mo;
    var html = el.innerHTML, h0 = el.offsetHeight, tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [], n;
    while ((n = tw.nextNode())) if (n.nodeValue.trim()) nodes.push(n);
    var before = [], rg = document.createRange();
    nodes.forEach(function (node) {                      // the line of every word before anything is touched
      var re = /\S+/g, m;
      while ((m = re.exec(node.nodeValue))) { rg.setStart(node, m.index); rg.setEnd(node, m.index + m[0].length); var r = rg.getClientRects()[0]; before.push(r ? r.top : 0); }
    });
    var words = [];
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (s) {
        if (!s) return;
        if (/^\s+$/.test(s)) { frag.appendChild(document.createTextNode(' ')); return; }
        var o = document.createElement('span'), i = document.createElement('span');
        o.className = 'mo-w still'; i.textContent = s; o.appendChild(i); frag.appendChild(o); words.push({ o: o, i: i });
      });
      node.parentNode.replaceChild(frag, node);
    });
    function lines(tops) { var out = [], line = -1, last = null; tops.forEach(function (t) { if (last === null || Math.abs(t - last) > 3) { line++; last = t; } out.push(line); }); return out; }
    var want = lines(before), got = lines(words.map(function (w) { return w.o.getBoundingClientRect().top; }));
    if (want.join() !== got.join()) {                    // the wrapping moved: pin the lines where they were
      el.style.textWrap = 'wrap';
      words.forEach(function (w, i) { if (i && want[i] !== want[i - 1] && !(w.o.previousSibling && w.o.previousSibling.nodeName === 'BR')) w.o.parentNode.insertBefore(document.createElement('br'), w.o); });
      got = lines(words.map(function (w) { return w.o.getBoundingClientRect().top; }));
    }
    if (Math.abs(el.offsetHeight - h0) > 1) { el.innerHTML = html; el.style.textWrap = ''; return (el._mo = { whole: true }); }
    words.forEach(function (w, i) { w.line = got[i]; });
    return (el._mo = { words: words, lines: (got[got.length - 1] || 0) + 1 });
  }

  MOVES.rise = function (el, q) {
    var S = split(el);
    if (S.whole) { el.style.clipPath = q >= 1 ? '' : 'inset(0 0 ' + ((1 - ease(q)) * 100).toFixed(2) + '% 0)'; return; }
    var g = 0.12, span = 1 + (S.lines - 1) * g;           // each next line starts a little later
    S.words.forEach(function (w) {
      var lp = q >= 1 ? 1 : ease(q * span - w.line * g), done = lp > 0.9995;
      w.i.style.transform = done ? '' : 'translateY(' + ((1 - lp) * 145).toFixed(2) + '%)';
      if (w.done !== done) { w.o.classList.toggle('still', done); w.done = done; }
    });
  };

  MOVES.tick = function (el, q) {
    if (el._tick === undefined) {
      el._tick = 0;
      if (!el.children.length && el.getClientRects().length && el.offsetHeight < parseFloat(getComputedStyle(el).fontSize) * 2) {
        var rg = document.createRange(); rg.selectNodeContents(el);
        var tr = rg.getBoundingClientRect(), br = el.getBoundingClientRect(), k = br.width ? el.offsetWidth / br.width : 1, len = el.textContent.length;
        if (len && tr.width) { el._tick = len; el._tx = (tr.left - br.left) * k; el._adv = tr.width * k / len; }
      }
    }
    if (!el._tick) return MOVES.rise(el, q);
    if (q >= 1) { el.style.clipPath = ''; return; }
    var n = Math.floor(clamp(q) * el._tick + 0.001);
    el.style.clipPath = 'inset(-20% ' + Math.max(0, el.offsetWidth - el._tx - n * el._adv).toFixed(2) + 'px -20% -4px)';
  };

  MOVES.draw = function (el, q, kind) {
    if (el.classList.contains('rule')) {
      el.style.transformOrigin = kind === 'out' ? '100% 50%' : '0 50%';
      el.style.transform = q >= 1 ? '' : 'scaleX(' + ease(q).toFixed(4) + ')';
      return;
    }
    Array.prototype.forEach.call(el.querySelectorAll('.label'), function (l) { MOVES.tick(l, q); });   // a bar: its labels type in; the bar and its dots follow --p
  };

  /* dots grow until the shape is solid. A part designed as a screen (data-rf) comes to rest on that screen instead. */
  MOVES.develop = function (el, q) {
    if (el.dataset.ht) return;                           // numerals drawn on a canvas read their progress themselves (overlay.js)
    var parts = el.querySelector(':scope > .echo') ? Array.prototype.slice.call(el.children) : [el];
    parts.forEach(function (p) {
      var rest = parseFloat(p.dataset.rf) || 0;
      if (q >= 1) {
        if (rest) { p.classList.add('ht'); p.style.setProperty('--rf', rest); }
        else { p.classList.remove('ht'); p.style.removeProperty('--rf'); }
      } else { p.classList.add('ht'); p.style.setProperty('--rf', (ease(q) * (rest || 0.58)).toFixed(4)); }
    });
  };

  function countPrep(el) {
    var lines = el.querySelectorAll(':scope > span'); if (!lines.length) lines = [el];
    return Array.prototype.map.call(lines, function (ln) {
      var node = null;
      Array.prototype.forEach.call(ln.childNodes, function (c) { if (!node && c.nodeType === 3 && c.nodeValue.trim()) node = c; });
      var m = node && node.nodeValue.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/);
      if (!m) return null;
      return { ln: ln, node: node, last: node.nodeValue, pre: m[1], suf: m[3], dec: (m[2].split('.')[1] || '').length, comma: m[2].indexOf(',') > -1, value: parseFloat(m[2].replace(/,/g, '')), max: ln.parentElement.clientWidth };
    }).filter(Boolean);
  }
  function fmt(c, v) {
    var s = v.toFixed(c.dec);
    if (c.comma) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); s = p.join('.'); }
    return c.pre + s + c.suf;
  }
  /* the number keeps its own format (commas, decimals, M, +, %) and ends on exactly the text that was written */
  MOVES.count = function (el, q) {
    var C = el._count || (el._count = countPrep(el)), e = ease(q);
    C.forEach(function (c) {
      var s = q >= 1 ? c.last : fmt(c, c.value * e);
      if (c.node.nodeValue !== s) c.node.nodeValue = s;
      var w = q < 1 ? c.ln.offsetWidth : 0;              // wide digits on the way must not push past the margin
      c.ln.style.transformOrigin = '0 50%';
      c.ln.style.transform = w > c.max ? 'scaleX(' + (c.max / w).toFixed(4) + ')' : '';
    });
    MOVES.develop(el, Math.min(1, q / 0.4));
  };

  function apply(el, move, q, kind) {
    if (q >= 1) el.style.removeProperty('--p'); else el.style.setProperty('--p', ease(q).toFixed(4));
    MOVES[move](el, q, kind);
  }

  /* ---------- the house score: every sleeve slide moves the same way, because it is built the same way ----------
     name, which parts, the move in and its share of the inhale, the move out and its share of the exhale */
  /* Assembled, not a wave (Maksim, 7 Dec 2026: "a few movements for key elements and then some nuances, rather than
     all appearing as a wave"). Three key beats, one after the other with a breath of space between them, each fast at
     the start and settling (snap): the numeral, then the title, then the rule. Then the nuances, small and quick,
     close together: labels, note, rows, tag. They leave in the opposite order: nuances first, the numeral last. */
  var HOUSE = TG.house = [
    { name: 'numeral', sel: '.hero, .mark',                                  i: ['count', 0, .34],   o: ['develop', .80, 1],  key: 1 },
    { name: 'title',   sel: '.title',                                        i: ['rise', .40, .58],  o: ['rise', .66, .80],   key: 1 },
    { name: 'rule',    sel: ':scope > .rule',                                i: ['draw', .60, .70],  o: ['draw', .74, .86],   key: 1 },
    { name: 'label',   sel: '.top .label',                                   i: ['tick', .72, .86],  o: ['tick', .50, .62] },
    { name: 'sub',     sel: '.sub',                                          i: ['rise', .74, .88],  o: ['rise', .50, .62] },
    { name: 'note',    sel: '.note',                                         i: ['rise', .76, .90],  o: ['rise', .50, .62] },
    { name: 'caption', sel: '.ratios .label',                                i: ['tick', .76, .90],  o: ['tick', .50, .62] },
    { name: 'row',     sel: '.rows .row, .rank li, .quotes li, .tracks li',  i: ['rise', .80, 1],    o: ['rise', .50, .64] },
    { name: 'bar',     sel: '.bar',                                          i: ['draw', .80, 1],    o: ['draw', .50, .64] },
    { name: 'tag',     sel: '.tag',                                          i: ['tick', .88, 1],    o: ['tick', .52, .64] }
  ];
  function numeric(el) {
    var lines = el.querySelectorAll(':scope > span:not(.echo)'); if (!lines.length) lines = [el];
    return Array.prototype.every.call(lines, function (l) { return /^\s*\d[\d,]*(\.\d+)?\s?[A-Za-z%+]{0,4}\s*$/.test(l.textContent); });
  }
  function win(kind, k, w) { var base = (k - 1) * 2 + (kind === 'in' ? 0 : 1); return [base + w[0], base + Math.max(w[0] + 0.01, w[1])]; }
  function cue(str, kind, breaths, dflt) {              // "rise 2 50-90": move, breath, share of the phase in %
    var a = String(str).trim().split(/\s+/), move = a[0], k = kind === 'in' ? 1 : breaths, w = dflt || (kind === 'in' ? [0.1, 0.7] : [0.7, 0.95]);
    for (var j = 1; j < a.length; j++) {
      if (/^\d+$/.test(a[j])) k = Math.min(breaths, Math.max(1, +a[j]));
      else if (/^\d+(\.\d+)?-\d+(\.\d+)?$/.test(a[j])) { var p = a[j].split('-'); w = [p[0] / 100, p[1] / 100]; }
    }
    if (!MOVES[move]) return null;
    var t = win(kind, k, w);
    return { move: move, a: t[0], b: t[1] };
  }
  function parse(frame) {
    var breaths = Math.max(1, parseInt(frame.dataset.breaths, 10) || 1), cues = [], seen = new Set();
    var leave = Math.min(breaths, Math.max(1, parseInt(frame.dataset.leave, 10) || breaths));   // data-leave="2": the parts go on breath 2 and the rest of the loop is empty
    function skip(el) { return !!el.closest('[aria-hidden="true"], [data-nocue]'); }
    function add(el, name, i, o, key) {                       // i and o: [move, from, to] from the house score, or null
      if (seen.has(el) || skip(el)) return;
      seen.add(el);
      var ci = null, co = null, t;
      if (el.dataset.in !== 'none') {
        if (el.dataset.in) ci = cue(el.dataset.in, 'in', breaths, i && [i[1], i[2]]);
        else if (i) { t = win('in', 1, [i[1], i[2]]); ci = { move: i[0], a: t[0], b: t[1] }; }
      }
      if (el.dataset.out !== 'none') {
        if (el.dataset.out) co = cue(el.dataset.out, 'out', breaths, o && [o[1], o[2]]);
        else if (o) { t = win('out', leave, [o[1], o[2]]); co = { move: o[0], a: t[0], b: t[1] }; }
      }
      if (ci || co) cues.push({ el: el, name: name, i: ci, o: co, key: !!key });
    }
    if (frame.hasAttribute('data-score')) HOUSE.forEach(function (h) {
      var els = Array.prototype.filter.call(frame.querySelectorAll(h.sel), function (el) { return !skip(el); }), N = els.length;
      els.forEach(function (el, j) {
        var i = h.i.slice(), o = h.o.slice();
        if (h.name === 'numeral' && !numeric(el)) i[0] = 'rise';
        if (N > 1) {                                     // a group arrives one after the other, and leaves in the opposite order
          var li = (i[2] - i[1]) * 0.55, lo = (o[2] - o[1]) * 0.7, i0 = i[1] + (i[2] - i[1] - li) * j / (N - 1), o0 = o[1] + (o[2] - o[1] - lo) * (N - 1 - j) / (N - 1);
          i = [i[0], i0, i0 + li]; o = [o[0], o0, o0 + lo];
        }
        add(el, h.name, i, o, h.key);
      });
    });
    Array.prototype.forEach.call(frame.querySelectorAll('[data-in], [data-out]'), function (el) { add(el, el.dataset.part || (el.className || '').split(' ')[0] || el.nodeName.toLowerCase(), null, null); });
    frame._cues = cues.length ? cues : null;
  }
  /* the score of a frame as plain data, for drawing it */
  TG.score = function (frame) {
    return (frame._cues || []).map(function (c) { return { name: c.name, text: (c.el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22), i: c.i, o: c.o }; });
  };

  /* the progress q that makes the breath's own curve land where a fast-then-settle curve would: ease(snap(p)) = 1 - (1 - p)^3 */
  function snap(p) { var y = 1 - Math.pow(1 - p, 3); return Math.acos(1 - 2 * y) / Math.PI; }

  hooks.push(function (frame, st) {
    var C = frame._cues; if (!C) return;
    for (var j = 0; j < C.length; j++) {
      var c = C[j], el = c.el, move = c.i ? c.i.move : c.o.move, kind = 'in', p = 1;
      if (!st.still) {
        var tau = st.tau;
        if (c.i) p = tau <= c.i.a ? 0 : tau >= c.i.b ? 1 : (tau - c.i.a) / (c.i.b - c.i.a);
        if (c.o && tau > c.o.a) { move = c.o.move; kind = 'out'; p = tau >= c.o.b ? 0 : 1 - (tau - c.o.a) / (c.o.b - c.o.a); }
      }
      if (c.key && p > 0 && p < 1) p = snap(p);         // a key beat: fast at the start, then it settles. Still no bounce
      if (el._p === p && el._mv === move) continue;
      if (el._mv && el._mv !== move) apply(el, el._mv, 1, 'in');     // leave the last move in place before the next one starts
      el._p = p; el._mv = move; el._kind = kind;
      apply(el, move, p, kind);
    }
  });
})();
