/* Frames on this page are shown small partly with zoom and partly with a transform (tools/scale.py on the team site
   says why). A transform does not change the room an element takes on the page. This gives every frame shrunk by one
   the margins that make it take the room of its small size, and keeps them right when the page mode, the window, the
   frames on the page or a frame's own size change. It is the first script of the page, so the room is right before any
   other script looks at it. */
(function () {
  if (window.__tbaScale) return;
  window.__tbaScale = true;
  var NAME = '--tba-t', root = document.documentElement, own = false, working = false, due = false;

  /* Registered, the factor stays on the frame it is set on. Unregistered, everything inside the frame inherits it. */
  try { CSS.registerProperty({ name: NAME, syntax: '<number>', inherits: false, initialValue: '1' }); own = true; } catch (e) {}

  var sizes = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null;

  /* Safari does not zoom the side margins of a zoomed thing that sits in a flex row. It does everywhere else, and other
     browsers do there too. Asked once, with a small test that is not shown. */
  var quirk = null;
  function sideMarginsNotZoomed() {
    if (quirk === null) {
      var box = document.createElement('div');
      box.style.cssText = 'position:absolute;left:0;top:0;width:300px;display:flex;align-items:flex-start;visibility:hidden;pointer-events:none';
      box.innerHTML = '<i style="display:block;flex:none;width:100px;height:10px;zoom:0.5;margin-right:-40px"></i><i style="display:block;flex:none;width:1px;height:1px"></i>';
      root.appendChild(box);
      quirk = box.lastChild.getBoundingClientRect().left - box.firstChild.getBoundingClientRect().left < 20;   /* 30 if zoomed, 10 if not */
      root.removeChild(box);
    }
    return quirk;
  }

  function factor(el) {
    var z = parseFloat(getComputedStyle(el).getPropertyValue(NAME));
    if (!(z > 0) || z === 1) return 1;
    if (own) return z;
    var up = el.parentElement;
    return up && parseFloat(getComputedStyle(up).getPropertyValue(NAME)) === z ? 1 : z;
  }

  function apply() {
    if (working) return;
    working = true;
    try {
      var all = document.querySelectorAll('.slide'), plan = [], i, el, z, w, h, p, k, up;
      for (i = 0; i < all.length; i++) {                 /* read everything first, then write: one layout, not one per frame */
        el = all[i]; z = factor(el);
        w = z === 1 ? 0 : el.offsetWidth; h = w ? el.offsetHeight : 0;
        k = 1;                                           /* in the frame's own px: its zoom scales the frame and these margins alike */
        if (w && (up = el.parentElement) && /flex/.test((up = getComputedStyle(up)).display) && !/^column/.test(up.flexDirection) && sideMarginsNotZoomed())
          k = parseFloat(getComputedStyle(el).zoom) || 1;
        plan.push(z === 1 ? null : [w ? ((z - 1) * w * k).toFixed(2) + 'px' : '', w ? ((z - 1) * h).toFixed(2) + 'px' : '']);
      }
      for (i = 0; i < all.length; i++) {
        el = all[i]; p = plan[i];
        if (!p) {
          if (el.__tbaRoom !== undefined) { el.style.marginRight = ''; el.style.marginBottom = ''; el.__tbaRoom = undefined; if (sizes) sizes.unobserve(el); }
          continue;
        }
        if (el.__tbaRoom === undefined && sizes) sizes.observe(el);   /* a frame as tall as its content changes height with it */
        if (el.__tbaRoom !== p[0] + ' ' + p[1]) {                     /* write only what has changed */
          el.style.marginRight = p[0]; el.style.marginBottom = p[1];
          el.__tbaRoom = p[0] + ' ' + p[1];
        }
      }
    } finally { working = false; }
  }

  function soon() {                                      /* once, before the next picture of the page is drawn */
    if (due) return;
    due = true;
    requestAnimationFrame(function () { due = false; apply(); });
  }

  if (typeof MutationObserver === 'function') {
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i], j, n;
        if (m.type === 'attributes') {
          if (m.target === root) { apply(); return; }    /* the page mode: kit.js sets it and wraps the frames in one go */
          soon();
          continue;
        }
        for (j = 0; j < m.addedNodes.length; j++) {
          n = m.addedNodes[j];
          if (n.nodeType === 1 && (n.matches('.slide') || n.querySelector('.slide'))) { soon(); break; }
        }
      }
    }).observe(root, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
  }
  window.addEventListener('resize', apply);              /* the factors change with the width of the window */
  window.addEventListener('load', apply);
  document.addEventListener('DOMContentLoaded', apply);
  ['click', 'change', 'input'].forEach(function (name) { document.addEventListener(name, soon, true); });   /* a control may change what is shown */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(apply);
  apply();
})();
