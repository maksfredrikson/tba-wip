/* The Breathing App: fluid gradient layer for kit working files.
   EXPLORATION (7 Dec 2026). Not part of the kit or the guide yet.

   Put <canvas class="fx" data-fx="band"> inside a kit slide and this script draws a moving gradient into it.
   One WebGL shader draws every canvas; the slide's type, rule and circle stay ordinary kit HTML on top.

   data-fx      which composition: rule, band, type, tide, stream, ground (see FX below)
   data-colour  ink | sky | ember        (optional: overrides the composition's own colour)
   data-finish  smooth | grain | steps | dots
   data-ratio   5:5 | 4:6                (seconds in : seconds out; the circle and the gradient follow it)
   data-floor   baseline                 (tide only: the level stands on the baseline of the numerals, not on the rule)

   Address parameters, for stills and frame export:
   ?t=4.2            freezes time at 4.2 s and draws once (with ?slide=N this gives one exact frame)
   ?colour= ?finish= ?ratio= ?ball=still     the same switches as the buttons

   The circle: every composition keeps the gradient off the circle. It sits beside it (rule, band, tide),
   runs around it and leaves a ring of paper (stream), or shows only inside the numerals (type).
   In "ground" the circle sits on top of the gradient by design. The page checks this and reports it. */
(function () {
  'use strict';
  var root = document.documentElement, q = new URLSearchParams(location.search);
  var canvases = Array.prototype.slice.call(document.querySelectorAll('canvas.fx[data-fx]'));
  if (!canvases.length) return;

  /* ---------- colours: each set has a ramp that starts at paper, one that covers fully, one for dark grounds ---------- */
  var PAPER = '#FBFAF7';
  var RAMPS = {
    ink: {   /* the one ink and the blues of Figma study B */
      dot: '#1D4FD8', night: '#0B2278',
      paper:  [[PAPER, 0], ['#DEEBFC', 0.24], ['#5C8FED', 0.62], ['#1D4FD8', 0.86], ['#0F2E99', 1]],
      solid:  [['#0F2E99', 0], ['#1D4FD8', 0.36], ['#5C8FED', 0.66], ['#DEEBFC', 1]],
      ground: [['#0B2278', 0], ['#0F2E99', 0.3], ['#1D4FD8', 0.44], ['#5C8FED', 0.52], ['#1D4FD8', 0.62], ['#0F2E99', 0.8], ['#0B2278', 1]]
    },
    sky: {   /* the app's sky, stops from radialHome in app_colors.dart */
      dot: '#1A3253', night: '#1A3253',
      paper:  [[PAPER, 0], ['#CFD9DE', 0.22], ['#42697F', 0.55], ['#2A5576', 0.8], ['#1A3253', 1]],
      solid:  [['#1A3253', 0], ['#2A5576', 0.375], ['#42697F', 0.49], ['#B7987B', 0.661], ['#E9904B', 0.734], ['#E1641F', 0.818], ['#6F130D', 0.96]],
      ground: [['#1A3253', 0], ['#2A5576', 0.26], ['#42697F', 0.38], ['#B7987B', 0.46], ['#E9904B', 0.52], ['#E1641F', 0.58], ['#6F130D', 0.74]]
    },
    ember: { /* the warm end of the app's sky */
      dot: '#E1641F', night: '#3A0A06',
      paper:  [[PAPER, 0], ['#F4DEC8', 0.24], ['#E9904B', 0.6], ['#E1641F', 0.84], ['#6F130D', 1]],
      solid:  [['#B7987B', 0], ['#E9904B', 0.36], ['#E1641F', 0.64], ['#6F130D', 1]],
      ground: [['#3A0A06', 0], ['#6F130D', 0.3], ['#E1641F', 0.45], ['#E9904B', 0.52], ['#E1641F', 0.6], ['#6F130D', 0.78], ['#3A0A06', 1]]
    }
  };

  /* ---------- compositions, from least to most gradient ----------
     mode 0 = drifting field, 1 = an ordered ramp along one axis (a sky), 2 = a level that rises from a floor.
     p(b, g) returns what follows the breath: b runs 0 (empty) to 1 (full), g is the measured layout. */
  var FX = {
    rule: {   /* the rule thickens into a bar; its length follows the breath */
      ramp: 'solid', colour: 'sky', finish: 'smooth', mode: 1, axis: 1, scale: 1.3, warp: 0.8, dir: [1, 0], lo: 0, hi: 1,
      p: function (b) { return { h: 0.5, span: 1.0, wave: 0.35, len: 0.03 + 0.97 * b }; }
    },
    band: {   /* a full-bleed strip in the free middle; the horizon inside it rises with the inhale */
      ramp: 'solid', colour: 'sky', finish: 'grain', mode: 1, axis: 0, scale: 1.0, warp: 0.9, dir: [1, 0.15], lo: 0, hi: 1,
      p: function (b) { return { h: 0.58 - 0.14 * b, span: 1.0, wave: 0.5 }; }
    },
    type: {   /* only inside the numerals; the deep colour rises inside them with the inhale */
      ramp: 'solid', colour: 'ink', finish: 'smooth', mode: 1, axis: 0, flip: 1, scale: 1.2, warp: 1.0, dir: [1, 0.3], lo: 0, hi: 0.66,
      knock: true, avoid: 1, gap: 10,
      p: function (b, g) { var m = g.hero || { mid: 0.7, h: 0.4 }; return { h: m.mid + (0.5 - b) * m.h * 0.6, span: m.h * 1.1, wave: 0.5 }; }
    },
    tide: {   /* a level of tint that stands on the rule and rises until the number is under */
      ramp: 'paper', colour: 'ink', finish: 'steps', mode: 2, scale: 1.5, warp: 0.9, dir: [1, 0], lo: 0.2, hi: 0.7,
      floor: true, avoid: 1, gap: 24,
      p: function (b, g) {
        var m = g.hero || { mid: 0.7, h: 0.24 }, top = m.mid - m.h / 2, bottom = m.mid + m.h / 2;
        return { level: (bottom - 0.2 * m.h) + ((top + 0.02 * m.h) - (bottom - 0.2 * m.h)) * b, soft: 0.34, wave: 0.06 };
      }
    },
    stream: { /* pale ribbons that run across the whole frame and pass around the circle, the way water passes a stone */
      ramp: 'paper', colour: 'ink', finish: 'grain', mode: 0, scale: 1.5, warp: 0.45, stretch: [0.3, 3.0], dir: [0.97, 0.24], lo: 0, hi: 0.36,
      avoid: 2, gap: 22, ratio: '4:6',
      p: function (b) { return { hi: 0.24 + 0.12 * b }; }        /* the tint deepens a little with the inhale */
    },
    ground: { /* the sleeve turned inside out: the sky as ground, white circle and type; the flow bends around the circle */
      ramp: 'ground', colour: 'sky', finish: 'grain', mode: 1, axis: 0, scale: 1.0, warp: 1.0, dir: [1, 0.1], lo: 0, hi: 1,
      avoid: 3, gap: 0,
      p: function (b) { return { h: 0.38 - 0.03 * b, span: 0.95, wave: 0.17 }; }
    }
  };
  var FINISH = { smooth: 0, grain: 1, steps: 2, dots: 3 };
  var STEPS = 5, PITCH = 15, GRAIN = 0.06;      /* flat tints per ramp, dot pitch in slide px, grain strength */
  var BREATH_MIN = 0.86;                        /* the circle at the end of the exhale, as a share of its drawn size */

  /* ---------- state ---------- */
  var pick = function (name, allowed, fallback) { var v = q.get(name); return allowed.indexOf(v) >= 0 ? v : fallback; };
  var state = {
    colour: pick('colour', ['ink', 'sky', 'ember'], 'design'),
    finish: pick('finish', ['smooth', 'grain', 'steps', 'dots'], 'design'),
    ratio: pick('ratio', ['5:5', '4:6'], 'design'),
    ball: pick('ball', ['still'], 'breathe'),
    play: true
  };
  var fixedT = q.get('t') !== null && !isNaN(parseFloat(q.get('t'))) ? parseFloat(q.get('t')) : null;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce && fixedT === null) state.play = false;

  /* ---------- WebGL: one context, one program, drawn once per canvas and copied across ---------- */
  var VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';
  var FRAG = [
    'precision highp float;',
    'uniform vec2 u_res; uniform float u_unit, u_t, u_seed;',
    'uniform int u_mode, u_axis, u_avoid, u_finish, u_n;',
    'uniform float u_flip, u_scale, u_warp, u_lo, u_hi, u_h, u_span, u_wave, u_level, u_soft, u_len;',
    'uniform vec2 u_dir, u_stretch; uniform vec4 u_ball; uniform float u_feather;',
    'uniform float u_steps, u_pitch, u_grain, u_solid, u_night;',
    'uniform vec3 u_col[7]; uniform float u_pos[7]; uniform vec3 u_dot;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }',
    /* flow noise: gradient noise whose gradients turn with time, so shapes churn in place like a liquid */
    'float fnoise(vec2 p, float t){',
    '  vec2 i = floor(p), f = fract(p);',
    '  vec2 u = f*f*f*(f*(f*6.0 - 15.0) + 10.0);',
    '  float h00 = hash(i), h10 = hash(i + vec2(1.0, 0.0)), h01 = hash(i + vec2(0.0, 1.0)), h11 = hash(i + vec2(1.0, 1.0));',
    '  float a = 6.2831853*h00 + t*(0.6 + 0.8*fract(h00*7.31)), b = 6.2831853*h10 + t*(0.6 + 0.8*fract(h10*7.31));',
    '  float c = 6.2831853*h01 + t*(0.6 + 0.8*fract(h01*7.31)), d = 6.2831853*h11 + t*(0.6 + 0.8*fract(h11*7.31));',
    '  float va = dot(vec2(cos(a), sin(a)), f), vb = dot(vec2(cos(b), sin(b)), f - vec2(1.0, 0.0));',
    '  float vc = dot(vec2(cos(c), sin(c)), f - vec2(0.0, 1.0)), vd = dot(vec2(cos(d), sin(d)), f - vec2(1.0, 1.0));',
    '  return mix(mix(va, vb, u.x), mix(vc, vd, u.x), u.y);',
    '}',
    'float field(vec2 p){',
    '  vec2 q = p*(u_scale/1000.0) + u_seed - u_dir*u_t*0.03;',
    '  if (u_stretch.x != 1.0 || u_stretch.y != 1.0) {',               /* ribbons: long along the flow, narrow across it */
    '    vec2 f = vec2(dot(p, u_dir), dot(p, vec2(-u_dir.y, u_dir.x)));',
    '    q = f*u_stretch*(u_scale/1000.0) + u_seed - vec2(u_t*0.03, 0.0);',
    '  }',
    '  vec2 w = vec2(fnoise(q*0.8 + vec2(3.1, 5.7), u_t*0.30), fnoise(q*0.8 + vec2(8.3, 1.9), u_t*0.30));',
    '  q += u_warp*w;',
    '  float v = 0.64*fnoise(q, u_t*0.42) + 0.36*fnoise(q*1.9 + 17.0, u_t*0.6);',
    '  return clamp(0.5 + 1.05*v, 0.0, 1.0);',
    '}',
    'vec3 ramp(float x){',
    '  vec3 c = u_col[0];',
    '  for (int i = 1; i < 7; i++) { if (i < u_n) c = mix(c, u_col[i], clamp((x - u_pos[i-1])/max(u_pos[i] - u_pos[i-1], 0.0001), 0.0, 1.0)); }',
    '  return c;',
    '}',
    'void main(){',
    '  vec2 fc = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);',     /* device px, y down */
    '  vec2 uv = fc/u_res;',
    '  vec2 p = fc/u_unit;',                                            /* slide px */
    '  float aa = 0.75, hard = 1.0, softm = 1.0;',
    '  vec2 ps = p;',
    '  if (u_ball.z > 0.0) {',
    '    vec2 c = u_ball.xy/u_unit; float a = (u_ball.z + u_ball.w)/u_unit;',
    '    vec2 z = p - c; float d = length(z);',
    '    if (u_avoid >= 2) {',                                          /* flow past a cylinder: sample along the streamlines */
    '      float ang = atan(u_dir.y, u_dir.x), cs = cos(ang), sn = sin(ang);',
    '      vec2 zr = vec2(cs*z.x + sn*z.y, -sn*z.x + cs*z.y);',
    '      float r2 = max(dot(zr, zr), a*a*0.36);',
    '      vec2 wv = vec2(zr.x + a*a*zr.x/r2, zr.y - a*a*zr.y/r2);',
    '      ps = c + vec2(cs*wv.x - sn*wv.y, sn*wv.x + cs*wv.y);',
    '    }',
    '    if (u_avoid == 1 || u_avoid == 2) {',                          /* the ring of paper around the circle */
    '      hard *= smoothstep(a - aa/u_unit, a + aa/u_unit, d);',
    '      if (u_feather > 0.0) softm *= smoothstep(a, a + u_feather, d);',
    '    }',
    '  }',
    '  float v = field(ps);',
    '  float tone;',
    '  if (u_mode == 0) { tone = v; }',
    '  else if (u_mode == 1) {',
    '    float s = (u_axis == 1) ? uv.x : uv.y;',
    '    tone = clamp(0.5 + (s - u_h)/u_span + u_wave*(v - 0.5), 0.0, 1.0);',
    '    if (u_flip > 0.5) tone = 1.0 - tone;',
    '  } else {',
    '    float depth = (uv.y - u_level - u_wave*(v - 0.5))/u_soft;',
    '    tone = clamp(depth, 0.0, 1.0);',
    '    hard *= smoothstep(0.0, 2.0*aa/(u_res.y*u_soft), depth);',
    '  }',
    '  if (u_len < 0.999) hard *= 1.0 - smoothstep(u_len*u_res.x - aa, u_len*u_res.x + aa, fc.x);',
    '  float T = mix(u_lo, u_hi, tone);',
    '  float g = hash(floor(fc/max(1.0, 1.5*u_unit)) + 31.7) - 0.5;',
    '  vec3 col; float alpha;',
    '  if (u_finish == 3) {',                                           /* one-ink halftone, 45 degrees */
    '    float lum = dot(ramp(T), vec3(0.299, 0.587, 0.114));',
    '    float cov = T;',
    '    if (u_solid > 0.5) cov = (u_night > 0.5) ? clamp(1.25*lum - 0.05, 0.04, 0.9) : clamp(1.12*(1.0 - lum), 0.1, 0.96);',
    '    cov *= softm;',
    '    float pitch = u_pitch*u_unit;',
    '    vec2 r = vec2(0.70710678*(fc.x - fc.y), 0.70710678*(fc.x + fc.y));',
    '    vec2 cell = (fract(r/pitch) - 0.5)*pitch;',
    '    float rad = 0.7072*pitch*sqrt(clamp(cov, 0.0, 1.0));',
    '    float k = 1.0 - smoothstep(rad - aa, rad + aa, length(cell));',
    '    if (rad < 0.35) k = 0.0;',
    '    col = u_dot; alpha = k*hard;',
    '  } else {',
    '    if (u_finish == 1) T += g*u_grain;',
    '    if (u_finish == 2) {',                                         /* flat tints with clean edges */
    '      float x = T*u_steps, i = floor(x), fr = x - i;',
    '      float w = 0.02;',
    '#ifdef HAS_DERIV',
    '      w = clamp(fwidth(x)*0.8, 0.002, 0.3);',
    '#endif',
    '      T = (i + smoothstep(0.5 - w, 0.5 + w, fr))/u_steps;',
    '    }',
    '    alpha = hard;',
    '    if (u_solid > 0.5) alpha *= softm; else T *= softm;',
    '    col = ramp(clamp(T, 0.0, 1.0)) + g*0.012;',
    '  }',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0)*alpha, alpha);',
    '}'
  ].join('\n');

  var glc = document.createElement('canvas'), gl = null, U = {}, hasDeriv = false;
  function initGL() {
    try { gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); } catch (e) { gl = null; }
    if (!gl) return false;
    hasDeriv = !!gl.getExtension('OES_standard_derivatives');
    var head = hasDeriv ? '#extension GL_OES_standard_derivatives : enable\n#define HAS_DERIV\n' : '';
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { root.dataset.fxError = (gl.getShaderInfoLog(s) || 'shader').slice(0, 300); return null; }
      return s;
    }
    var vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, head + FRAG);
    if (!vs || !fs) { gl = null; return false; }
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { root.dataset.fxError = (gl.getProgramInfoLog(pr) || 'link').slice(0, 300); gl = null; return false; }
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['u_res', 'u_unit', 'u_t', 'u_seed', 'u_mode', 'u_axis', 'u_avoid', 'u_finish', 'u_n', 'u_flip', 'u_scale', 'u_warp', 'u_lo', 'u_hi',
      'u_h', 'u_span', 'u_wave', 'u_level', 'u_soft', 'u_len', 'u_dir', 'u_stretch', 'u_ball', 'u_feather', 'u_steps', 'u_pitch', 'u_grain', 'u_solid',
      'u_night', 'u_col[0]', 'u_pos[0]', 'u_dot'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    return true;
  }

  function rgb(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function breath(t, ratio) {
    var a = ratio[0], b = ratio[1], c = a + b, x = ((t % c) + c) % c;
    var e = function (u) { return 0.5 - 0.5 * Math.cos(Math.PI * u); };
    return x < a ? e(x / a) : 1 - e((x - a) / b);
  }

  /* ---------- one record per canvas ---------- */
  var tiles = canvases.map(function (cv, i) {
    var slide = cv.closest('section.slide');
    return { cv: cv, ctx: cv.getContext('2d'), slide: slide, name: cv.dataset.fx, preset: FX[cv.dataset.fx] || FX.band,
      seed: 3.7 + i * 1.913, visible: true, w: 0, h: 0, unit: 1, ball: null, hero: null, night: slide.classList.contains('night') };
  });

  function choice(T) {
    var colour = state.colour === 'design' ? (T.cv.dataset.colour || T.preset.colour) : state.colour;
    var finish = state.finish === 'design' ? (T.cv.dataset.finish || T.preset.finish) : state.finish;
    var ratio = (state.ratio === 'design' ? (T.cv.dataset.ratio || T.preset.ratio || '5:5') : state.ratio).split(':').map(Number);
    return { colour: colour, finish: finish, ratio: ratio, set: RAMPS[colour] || RAMPS.ink };
  }

  /* the type composition: a paper layer over the gradient with the numerals cut out of it.
     The layer holds a copy of the numerals only, placed exactly where the real ones stand. */
  function knockout(T) {
    var slide = T.slide, hero = slide.querySelector(':scope > .bottom .hero'); if (!hero) return;
    var layer = slide.querySelector(':scope > .fx-knock');
    if (!layer) {
      layer = document.createElement('div'); layer.className = 'fx-knock'; layer.setAttribute('aria-hidden', 'true'); layer.setAttribute('data-nocheck', '');
      layer.appendChild(hero.cloneNode(true));
      slide.insertBefore(layer, T.cv.nextSibling);
      slide.classList.add('fx-knocked');
    }
    var sr = slide.getBoundingClientRect(), hr = hero.getBoundingClientRect(); if (!sr.width) return;
    var k = slide.offsetWidth / sr.width, copy = layer.firstElementChild;   /* k undoes the overview's zoom */
    copy.style.left = ((hr.left - sr.left) * k).toFixed(2) + 'px'; copy.style.top = ((hr.top - sr.top) * k).toFixed(2) + 'px';
    copy.style.width = (hr.width * k).toFixed(2) + 'px';
  }

  /* the baseline of the numerals, in slide px from the top of the slide (0 if there are none) */
  function baseline(slide) {
    var hero = slide.querySelector(':scope > .bottom .hero'); if (!hero) return 0;
    var fits = hero.querySelectorAll('[data-fit]'), line = fits.length ? fits[fits.length - 1] : hero;
    var probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    line.appendChild(probe);
    var sr = slide.getBoundingClientRect(), y = sr.width ? (probe.getBoundingClientRect().bottom - sr.top) * slide.offsetWidth / sr.width : 0;
    var size = parseFloat(getComputedStyle(line).fontSize) || 0;
    line.removeChild(probe);
    return y ? Math.round(y + size * 0.012) : 0;                       /* a little under the baseline: round figures overshoot it */
  }

  function measure(T) {
    var cv = T.cv, slide = T.slide;
    if (!slide.offsetWidth) { T.w = 0; return; }                       /* hidden, e.g. another slide in ?slide=N */
    if (T.preset.knock) knockout(T);
    var zf = parseFloat(((parseFloat(getComputedStyle(slide)['zoom']) || 1) * (parseFloat(getComputedStyle(slide).getPropertyValue('--tba-t')) || 1))) || 1, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (T.preset.floor) {                                              /* where the level stands: on the rule, or on the baseline of the numerals */
      var rule = slide.querySelector(':scope > .rule'), base = cv.dataset.floor === 'baseline' ? baseline(slide) : 0;
      cv.style.height = (base || (rule ? rule.offsetTop : slide.offsetHeight)) + 'px';
    }
    T.unit = zf * dpr;
    T.w = Math.max(2, Math.round(cv.offsetWidth * T.unit)); T.h = Math.max(2, Math.round(cv.offsetHeight * T.unit));
    if (cv.width !== T.w || cv.height !== T.h) { cv.width = T.w; cv.height = T.h; }
    var prev = slide.style.getPropertyValue('--b'); slide.style.setProperty('--b', '1');
    var cr = cv.getBoundingClientRect(), ball = slide.querySelector(':scope > .head .ball'), hero = slide.querySelector(':scope > .bottom .hero');
    T.ball = null; T.hero = null;
    if (ball && cr.width) { var br = ball.getBoundingClientRect(); T.ball = { x: (br.left + br.width / 2 - cr.left) / cr.width, y: (br.top + br.height / 2 - cr.top) / cr.height, r: br.width / 2 / cr.width }; }
    if (hero && cr.height) { var hr = hero.getBoundingClientRect(); T.hero = { mid: (hr.top + hr.height / 2 - cr.top) / cr.height, h: hr.height / cr.height }; }
    if (prev) slide.style.setProperty('--b', prev);
    if (T.night) slide.style.background = choice(T).set.night;
  }

  function draw(T, t) {
    if (T.w < 3) return;
    var P = T.preset, c = choice(T), b = breath(t, c.ratio);
    var scaleB = state.ball === 'still' ? 1 : BREATH_MIN + (1 - BREATH_MIN) * b;
    T.slide.style.setProperty('--b', state.ball === 'still' ? '1' : b.toFixed(4));
    var w = T.w, h = T.h;
    if (!gl) { still(T, c); return; }
    var stops = c.set[P.ramp] || c.set.solid, cols = new Float32Array(21), pos = new Float32Array(7), i;
    for (i = 0; i < 7; i++) { var s = stops[Math.min(i, stops.length - 1)], k = rgb(s[0]); cols[i * 3] = k[0]; cols[i * 3 + 1] = k[1]; cols[i * 3 + 2] = k[2]; pos[i] = s[1]; }
    var dyn = P.p(b, T), dl = Math.hypot(P.dir[0], P.dir[1]) || 1, fin = FINISH[c.finish] || 0, solid = P.ramp !== 'paper';
    var dot = rgb(T.night && solid ? PAPER : c.set.dot);
    gl.viewport(0, 0, w, h); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.u_res, w, h); gl.uniform1f(U.u_unit, T.unit); gl.uniform1f(U.u_t, t); gl.uniform1f(U.u_seed, T.seed);
    gl.uniform1i(U.u_mode, P.mode); gl.uniform1i(U.u_axis, P.axis || 0); gl.uniform1i(U.u_avoid, P.avoid || 0);
    gl.uniform1i(U.u_finish, fin); gl.uniform1i(U.u_n, stops.length); gl.uniform1f(U.u_flip, P.flip ? 1 : 0);
    gl.uniform1f(U.u_scale, P.scale); gl.uniform1f(U.u_warp, P.warp); gl.uniform1f(U.u_lo, P.lo); gl.uniform1f(U.u_hi, dyn.hi === undefined ? P.hi : dyn.hi);
    gl.uniform1f(U.u_h, dyn.h === undefined ? 0.5 : dyn.h); gl.uniform1f(U.u_span, dyn.span || 1); gl.uniform1f(U.u_wave, dyn.wave || 0);
    gl.uniform1f(U.u_level, dyn.level === undefined ? 0.7 : dyn.level); gl.uniform1f(U.u_soft, dyn.soft || 0.3);
    gl.uniform1f(U.u_len, dyn.len === undefined ? 1 : dyn.len); gl.uniform2f(U.u_dir, P.dir[0] / dl, P.dir[1] / dl);
    gl.uniform2f(U.u_stretch, P.stretch ? P.stretch[0] : 1, P.stretch ? P.stretch[1] : 1);
    if (T.ball) gl.uniform4f(U.u_ball, T.ball.x * w, T.ball.y * h, T.ball.r * w * scaleB, (P.gap || 0) * T.unit); else gl.uniform4f(U.u_ball, 0, 0, 0, 0);
    gl.uniform1f(U.u_feather, fin === 3 ? PITCH * 3 : 0);
    gl.uniform1f(U.u_steps, STEPS); gl.uniform1f(U.u_pitch, PITCH); gl.uniform1f(U.u_grain, GRAIN);
    gl.uniform1f(U.u_solid, solid ? 1 : 0); gl.uniform1f(U.u_night, T.night ? 1 : 0);
    gl.uniform3fv(U['u_col[0]'], cols); gl.uniform1fv(U['u_pos[0]'], pos); gl.uniform3f(U.u_dot, dot[0], dot[1], dot[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    T.ctx.clearRect(0, 0, w, h);
    T.ctx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
  }

  /* without WebGL: one still gradient per canvas, so the page still shows where the colour would sit */
  function still(T, c) {
    var P = T.preset, ctx = T.ctx, w = T.w, h = T.h, stops = c.set[P.ramp] || c.set.solid;
    var g = P.axis === 1 ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createLinearGradient(0, 0, 0, h);
    stops.forEach(function (s) { g.addColorStop(Math.min(1, P.ramp === 'paper' ? 0.45 + 0.55 * s[1] : s[1]), s[0]); });
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    if (T.ball && (P.avoid === 1 || P.avoid === 2)) {
      ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath();
      ctx.arc(T.ball.x * w, T.ball.y * h, T.ball.r * w + (P.gap || 0) * T.unit, 0, 6.2832); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }
  }

  /* ---------- the check: is any gradient drawn on the circle? ---------- */
  function circleCheck() {
    var clear = 0, onTop = [], covered = [];
    tiles.forEach(function (T) {
      if (T.w < 3) return;
      var hit = false;
      if (T.ball) {
        var cx = T.ball.x * T.w, cy = T.ball.y * T.h, r = T.ball.r * T.w * 0.94, n;
        for (n = 0; n < 24 && !hit; n++) {
          var ang = n * 2.399963, rr = r * Math.sqrt((n + 0.5) / 24), x = Math.round(cx + rr * Math.cos(ang)), y = Math.round(cy + rr * Math.sin(ang));
          if (x < 0 || y < 0 || x >= T.w || y >= T.h) continue;
          try { if (T.ctx.getImageData(x, y, 1, 1).data[3] > 8) hit = true; } catch (e) { /* canvas not readable: leave as clear */ }
        }
      }
      if (!hit) clear++; else if (T.preset.avoid === 3) onTop.push(T.slide.dataset.name || T.name); else covered.push(T.slide.dataset.name || T.name);
    });
    var total = clear + onTop.length + covered.length;
    root.dataset.fxCircle = clear + '/' + total + (covered.length ? ' covered: ' + covered.join(', ') : '') + (onTop.length ? ' on top: ' + onTop.join(', ') : '');
    return 'Circle check: the gradient stays off the circle in ' + clear + ' of ' + total + ' pieces.' +
      (onTop.length ? ' In ' + onTop.join(', ') + ' the circle sits on top of the gradient by design.' : '') +
      (covered.length ? ' PROBLEM: gradient drawn over the circle in ' + covered.join(', ') + '.' : '');
  }

  /* ---------- clock and loop ---------- */
  var t0 = performance.now(), held = 3.4, raf = 0, last = 0;        /* held: where time stands while paused; starts mid-breath */
  function clock() { return fixedT !== null ? fixedT : (state.play ? held + (performance.now() - t0) / 1000 : held); }
  function renderAll() { var t = clock(); tiles.forEach(function (T) { if (T.visible || fixedT !== null) draw(T, t); }); }
  function loop(now) {
    raf = 0;
    if (!state.play || fixedT !== null) return;
    if (now - last >= 30) { last = now; renderAll(); }                 /* about 30 frames a second is plenty for this pace */
    raf = requestAnimationFrame(loop);
  }
  function setPlay(on) {
    if (on === state.play) return;
    if (on) { t0 = performance.now(); state.play = true; if (!raf) raf = requestAnimationFrame(loop); }
    else { held = clock(); state.play = false; }
  }
  function remeasure() {
    tiles.forEach(measure);
    var mw = 2, mh = 2; tiles.forEach(function (T) { mw = Math.max(mw, T.w); mh = Math.max(mh, T.h); });
    if (gl && (glc.width < mw || glc.height < mh)) { glc.width = mw; glc.height = mh; }
    renderAll();
  }

  /* ---------- page: notes under the pieces, the switches, the report ---------- */
  function page() {
    Array.prototype.forEach.call(document.querySelectorAll('aside.fx-note'), function (n) {
      var fig = n.previousElementSibling; if (fig && fig.classList.contains('kit-fig')) fig.appendChild(n);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-set]'), function (btn) {
      var kv = btn.dataset.set.split('='), key = kv[0], val = kv[1];
      var sync = function () {
        var on = key === 'play' ? (val === 'on') === state.play : state[key] === val;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      };
      btn.addEventListener('click', function () {
        if (key === 'play') setPlay(val === 'on'); else state[key] = val;
        Array.prototype.forEach.call(document.querySelectorAll('[data-set^="' + key + '="]'), function (b) { b.dispatchEvent(new Event('fx-sync')); });
        tiles.forEach(function (T) { if (T.night) T.slide.style.background = choice(T).set.night; });
        renderAll();
      });
      btn.addEventListener('fx-sync', sync); sync();
    });
  }
  function report(line) {
    var rep = document.getElementById('kit-report'); if (rep) rep.textContent += '\n' + line;
    root.dataset.fxReport = line;
  }

  function start() {
    var ok = initGL();
    page();
    remeasure();
    var wasBall = state.ball; state.ball = 'still'; renderAll();        /* check with the circle at its largest */
    var line = circleCheck(); state.ball = wasBall; renderAll();
    report('Fluid layer: ' + tiles.filter(function (T) { return T.w > 2; }).length + ' canvases, ' +
      (ok ? 'WebGL' : 'WebGL is not available here, so the gradients are shown as stills') + '. ' + line);
    root.dataset.fx = ok ? 'webgl' : 'still';
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { var T = tiles[canvases.indexOf(e.target)]; if (T) T.visible = e.isIntersecting; }); }, { rootMargin: '200px' });
      canvases.forEach(function (cv) { io.observe(cv); });
    }
    var rt = 0; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(remeasure, 120); });
    if (state.play && fixedT === null) raf = requestAnimationFrame(loop);
    root.dataset.fxReady = '1';
  }

  /* kit.js lays the slides out first (fonts, fitted numbers, page mode) and then marks <html data-ready> */
  (function wait(n) {
    if (root.dataset.ready === '1' || n > 600) start(); else requestAnimationFrame(function () { wait(n + 1); });
  })(0);
})();
