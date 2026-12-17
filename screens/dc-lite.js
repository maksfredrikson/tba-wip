/* dc-lite: plays one board of a design canvas outside Claude.
   A board is plain HTML inside <x-dc>, with {{ name }} holes, <sc-if value="{{ name }}"> blocks and on...="{{ name }}"
   handlers, filled by the board's own script (class Component extends DCLogic { renderVals() { ... } }).
   This file gives that script a small DCLogic and draws the markup again after each setState. It patches the page in
   place instead of replacing it, so CSS transitions (the breathing ball) keep running. */
(function () {
  'use strict';
  var root = document.querySelector('x-dc');
  var code = document.querySelector('script[data-dc-script]');
  if (!root) return;
  var helmet = root.querySelector('helmet');
  if (helmet) { while (helmet.firstChild) document.head.appendChild(helmet.firstChild); helmet.remove(); }
  if (!code) return;
  var tpl = document.createElement('template');
  tpl.innerHTML = root.innerHTML;
  root.innerHTML = '';
  root.style.display = 'block';

  var queued = false, inst = null;
  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patch) {
    this.state = Object.assign({}, this.state, typeof patch === 'function' ? patch(this.state) : patch);
    if (!queued) { queued = true; Promise.resolve().then(function () { queued = false; draw(); }); }
  };
  DCLogic.prototype.forceUpdate = function () { draw(); };

  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  function look(vals, key) {
    if (key === 'true') return true;
    if (key === 'false') return false;
    if (key in vals) return vals[key];
    return undefined;
  }
  function fill(str, vals) {
    return str.replace(HOLE, function (m, k) { var v = look(vals, k); return v === undefined || v === null ? '' : String(v); });
  }
  /* the template, filled: sc-if blocks kept or dropped, holes filled, handlers kept as properties */
  function build(node, vals, out) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { out.appendChild(document.createTextNode(fill(c.nodeValue, vals))); continue; }
      if (c.nodeType !== 1) continue;
      if (c.localName === 'sc-if') {
        var m = /\{\{\s*([^}]*?)\s*\}\}/.exec(c.getAttribute('value') || '');
        if (m && look(vals, m[1])) build(c, vals, out);
        continue;
      }
      var el = document.createElementNS(c.namespaceURI, c.localName);
      el.__on = {};
      for (var i = 0; i < c.attributes.length; i++) {
        var a = c.attributes[i], name = a.name, val = a.value;
        if (/^on/i.test(name) && HOLE.test(val)) {
          HOLE.lastIndex = 0;
          var fm = /\{\{\s*([^}]*?)\s*\}\}/.exec(val), fn = fm && look(vals, fm[1]);
          if (typeof fn === 'function') el.__on[name.slice(2).toLowerCase()] = fn;
          continue;
        }
        HOLE.lastIndex = 0;
        if (name === 'hint-placeholder-val') continue;
        el.setAttribute(name, fill(val, vals));
      }
      build(c.content || c, vals, el.content || el);
      out.appendChild(el);
    }
    return out;
  }
  function listen(el, on) {
    el.__fn = on;
    Object.keys(on).forEach(function (ev) {
      if (!el.__bound) el.__bound = {};
      if (el.__bound[ev]) return;
      el.__bound[ev] = true;
      el.addEventListener(ev, function (e) { var f = el.__fn && el.__fn[ev]; if (f) return f.call(inst, e); });
    });
  }
  /* make the live tree look like the fresh one, keeping elements where tag and place agree */
  function morph(live, fresh) {
    var a = live.firstChild, b = fresh.firstChild;
    while (b) {
      var nb = b.nextSibling;
      if (!a) { live.appendChild(adopt(b)); b = nb; continue; }
      var na = a.nextSibling;
      if (a.nodeType === b.nodeType && (a.nodeType !== 1 || a.localName === b.localName)) {
        if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; }
        else {
          for (var i = a.attributes.length - 1; i >= 0; i--) { var n = a.attributes[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
          for (var j = 0; j < b.attributes.length; j++) {
            var at = b.attributes[j];
            if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
          }
          if (a.localName === 'input' && 'value' in b) a.value = b.getAttribute('value') || a.value;
          listen(a, b.__on || {});
          morph(a, b);
        }
      } else {
        live.replaceChild(adopt(b), a);
      }
      a = na; b = nb;
    }
    while (a) { var nx = a.nextSibling; live.removeChild(a); a = nx; }
  }
  function adopt(node) {
    (function walk(n) { if (n.nodeType === 1) { listen(n, n.__on || {}); for (var c = n.firstChild; c; c = c.nextSibling) walk(c); } })(node);
    return node;
  }
  function draw() {
    var vals;
    try { vals = inst.renderVals() || {}; } catch (e) { console.error(e); return; }
    var fresh = build(tpl.content, vals, document.createDocumentFragment());
    var holder = document.createElement('div');
    holder.appendChild(fresh);
    morph(root, holder);
  }

  var props = {};
  try { props = JSON.parse(code.getAttribute('data-props') || '{}'); } catch (e) { props = {}; }
  var Component = new Function('DCLogic', code.textContent + '\n;return Component;')(DCLogic);
  inst = new Component(props);
  if (!inst.props) inst.props = props;
  draw();
  if (typeof inst.componentDidMount === 'function') inst.componentDidMount();
  window.addEventListener('pagehide', function () { if (typeof inst.componentWillUnmount === 'function') inst.componentWillUnmount(); });
})();
