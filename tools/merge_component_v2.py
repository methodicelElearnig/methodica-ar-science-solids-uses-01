#!/usr/bin/env python3
"""merge_component_v2.py — convert a nested-leaf Methodika component into ONE QA-tool-shaped page.

Input : <source>/component-NN/sXX/{index.html, css/*.css, js/*.js, assets/**}   (one leaf = one slide)
Output: <out>/component-NN/{index.html, css/style.css, js/{main,motion,a11y}.js, assets/**}
        <out>/_reports/component-NN.json     (asset map, id map, warnings; deterministic, no timestamps)

Derived from Shachar's tools/merge_component.py (branch qa-tool-shape).  What changed and why
(see CHANGES.md next to this file):

  1. ASSETS   every leaf asset is mapped to a destination path; same relative path with different
              bytes -> <dir>/<leaf>/<name>.  Every reference in that leaf's HTML/CSS/JS is rewritten.
  2. CSS      every rule of every leaf stylesheet (style/motion/local, in the leaf's own link order) is
              scoped to its own screen with :where(#sNN, [data-leaf=sNN]) -> ZERO extra specificity, so the
              leaf's internal cascade is unchanged.  Chrome rules (html/body/:root/#app/flag button) are
              emitted once (dedup).  @keyframes / @font-face de-duplicated, colliding keyframes renamed.
  3. HTML     ids that collide between leaves are namespaced (<leaf>-<id>) incl. for=, aria-*, href="#",
              url(#...).  Per-leaf chrome (zoom modal, popups, hint overlays) travels with its leaf in
              <div class="leaf-extra" data-leaf=...>.  Chrome identical in all leaves is kept once.
  4. JS       each leaf's main.js (+ leaf-local scripts such as local-tooltip.js, in original order) is
              wrapped in a lazily-initialised function with a SCOPED `document` (querySelector*/getElementById
              resolve inside the leaf first; document-level key/click listeners only fire while the leaf is
              active; body.appendChild goes to the leaf's own body layer).  Inline handlers are rewritten to
              window.__L.<leaf>.<fn>() so no function name can collide.
  5. QA       window.goTo / data-screen / window.__qaReviewMode kept (review-mode override only when the flag
              is set).  No shell is added, no reporting/xAPI code is touched.
"""
import argparse, hashlib, json, re, shutil, sys
from pathlib import Path

SHELL_FREE_VERSION = "2.0"

# ───────────────────────── HTML helpers ─────────────────────────
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr', 'path_'}
TOKEN = re.compile(
    r'<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<(/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|\'[^\']*\'|[^>"\'])*)>',
    re.S)
TAG_RE = re.compile(r'<[a-zA-Z][\w:-]*(?:"[^"]*"|\'[^\']*\'|[^>"\'])*>')
ATTR_RE = re.compile(r'(\s)([\w:.-]+)(\s*=\s*)("([^"]*)"|\'([^\']*)\')')
IDREF_ATTRS = {'for', 'aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns', 'aria-activedescendant',
               'aria-details', 'aria-flowto', 'list'}


def chunks_between(html, start, end):
    """Top-level chunks of html[start:end] -> list of (kind, tag, text)."""
    out, depth, cur_start, cur_tag = [], 0, None, None
    pos = start
    for m in TOKEN.finditer(html, start, end):
        txt = m.group(0)
        if depth == 0 and m.start() > pos and html[pos:m.start()].strip():
            out.append(('text', None, html[pos:m.start()].strip()))
        pos = m.end()
        if txt.startswith('<!--'):
            if depth == 0:
                out.append(('comment', None, txt))
            continue
        if txt.startswith('<script') or txt.startswith('<style'):
            if depth == 0:
                out.append(('el', 'script' if txt.startswith('<script') else 'style', txt))
            continue
        closing, tag, attrs = m.group(1), m.group(2).lower(), m.group(3)
        if closing:
            depth -= 1
            if depth == 0 and cur_start is not None:
                out.append(('el', cur_tag, html[cur_start:m.end()]))
                cur_start = None
        else:
            selfclose = attrs.rstrip().endswith('/') or tag in VOID
            if depth == 0:
                if selfclose:
                    out.append(('el', tag, txt))
                else:
                    cur_start, cur_tag = m.start(), tag
                    depth = 1
            elif not selfclose:
                depth += 1
    return out


def find_app_range(html):
    m = re.search(r'<div\s+id="app"[^>]*>', html)
    if not m:
        raise RuntimeError('no <div id="app">')
    depth = 1
    for t in TOKEN.finditer(html, m.end()):
        s = t.group(0)
        if s.startswith('<!--') or s.startswith('<script') or s.startswith('<style'):
            continue
        closing, tag, attrs = t.group(1), t.group(2).lower(), t.group(3)
        if tag != 'div':
            continue
        if closing:
            depth -= 1
            if depth == 0:
                return m, m.end(), t.start()
        elif not attrs.rstrip().endswith('/'):
            depth += 1
    raise RuntimeError('unbalanced #app')


def norm_ws(s):
    return re.sub(r'\s+', ' ', s).strip()


def attr_of(open_tag, name):
    m = re.search(r'\s' + re.escape(name) + r'\s*=\s*(?:"([^"]*)"|\'([^\']*)\')', open_tag)
    return (m.group(1) if m.group(1) is not None else m.group(2)) if m else None


def ids_in(frag):
    return re.findall(r'\sid\s*=\s*"([^"]+)"', frag)


def tokens_in(frag):
    """classes and ids used in an HTML fragment"""
    cls = set()
    for c in re.findall(r'\sclass\s*=\s*"([^"]*)"', frag):
        cls.update(c.split())
    return cls, set(ids_in(frag))


# ───────────────────────── CSS parsing / scoping ─────────────────────────
def _skip_str(s, i):
    q = s[i]
    i += 1
    while i < len(s):
        if s[i] == '\\':
            i += 2
            continue
        if s[i] == q:
            return i + 1
        i += 1
    return i


def parse_css(text):
    """-> list of nodes: ('rule', prelude, body) | ('at', name, prelude, body|None)"""
    nodes, i, n = [], 0, len(text)
    while i < n:
        while i < n and text[i].isspace():
            i += 1
        if i >= n:
            break
        if text.startswith('/*', i):
            j = text.find('*/', i + 2)
            i = n if j < 0 else j + 2
            continue
        start, depth = i, 0
        while i < n:
            c = text[i]
            if c in '"\'':
                i = _skip_str(text, i)
                continue
            if text.startswith('/*', i):
                j = text.find('*/', i + 2)
                i = n if j < 0 else j + 2
                continue
            if c in '([':
                depth += 1
            elif c in ')]':
                depth -= 1
            elif depth <= 0 and c in '{;':
                break
            i += 1
        prelude = text[start:i].strip()
        if i >= n:
            break
        if text[i] == ';':
            i += 1
            nodes.append(('at', prelude.split()[0] if prelude else '@', prelude, None))
            continue
        # block
        i += 1
        bstart, d = i, 1
        while i < n and d:
            c = text[i]
            if c in '"\'':
                i = _skip_str(text, i)
                continue
            if text.startswith('/*', i):
                j = text.find('*/', i + 2)
                i = n if j < 0 else j + 2
                continue
            if c == '{':
                d += 1
            elif c == '}':
                d -= 1
            i += 1
        body = text[bstart:i - 1]
        if prelude.startswith('@'):
            m = re.match(r'@[\w-]+', prelude)
            nodes.append(('at', m.group(0).lower(), prelude, body))
        else:
            nodes.append(('rule', prelude, body))
    return nodes


def split_top(s, sep=','):
    out, depth, cur, i = [], 0, [], 0
    while i < len(s):
        c = s[i]
        if c in '"\'':
            j = _skip_str(s, i)
            cur.append(s[i:j])
            i = j
            continue
        if c in '([':
            depth += 1
        elif c in ')]':
            depth -= 1
        if c == sep and depth == 0:
            out.append(''.join(cur).strip())
            cur = []
        else:
            cur.append(c)
        i += 1
    if ''.join(cur).strip():
        out.append(''.join(cur).strip())
    return out


def tokenize_selector(sel):
    """-> list of ('c', compound) / ('s', combinator-text)"""
    toks, cur, depth, i = [], [], 0, 0
    while i < len(sel):
        c = sel[i]
        if c in '"\'':
            j = _skip_str(sel, i)
            cur.append(sel[i:j])
            i = j
            continue
        if c in '([':
            depth += 1
        elif c in ')]':
            depth -= 1
        if depth == 0 and (c.isspace() or c in '>+~'):
            if cur:
                toks.append(('c', ''.join(cur)))
                cur = []
            j = i
            comb = ''
            while j < len(sel) and (sel[j].isspace() or sel[j] in '>+~'):
                comb += sel[j]
                j += 1
            comb = comb.strip() or ' '
            toks.append(('s', ' ' if comb == ' ' else ' ' + comb + ' '))
            i = j
            continue
        cur.append(c)
        i += 1
    if cur:
        toks.append(('c', ''.join(cur)))
    return toks


GLOBAL_LEAD = re.compile(r'^(html|body|:root|\*|#app\b|\[data-subject-theme|::)')


class Scoper:
    def __init__(self, leaf, oldid, section_classes, chrome_tokens, idmap, idfallback, asset_rewrite, kf_rename, global_seen,
                 warnings, own_ids_extra=(), global_seen_owner=None):
        self.leaf, self.oldid = leaf, oldid
        self.sec_classes = section_classes
        self.chrome = chrome_tokens
        self.idmap = idmap
        self.idfallback = idfallback
        self.asset_rewrite = asset_rewrite
        self.kf_rename = kf_rename
        self.global_seen = global_seen
        self.global_owner = global_seen_owner
        self.warn = warnings
        self.scope = ':where(#%s, [data-leaf="%s"])' % (leaf, leaf)
        self.dropped = 0
        self.raw_ids = set('#' + i for i in own_ids_extra)
        self.own_ids = set(idmap.values()) | {leaf} | {i for i in own_ids_extra}

    # --- id / asset / keyframe rewriting
    def map_id(self, name):
        if name in self.idmap:
            return self.idmap[name]
        return self.idfallback(name)

    def rewrite_selector_ids(self, sel):
        return re.sub(r'#(-?[A-Za-z_][\w-]*)', lambda m: '#' + self.map_id(m.group(1)), sel)

    def rewrite_body(self, body):
        body = self.asset_rewrite(body)
        body = re.sub(r'url\(\s*#([\w-]+)\s*\)', lambda m: 'url(#%s)' % self.map_id(m.group(1)), body)
        if self.kf_rename:
            def fix(m):
                prop, val = m.group(1), m.group(2)
                for old, new in self.kf_rename.items():
                    val = re.sub(r'(?<![\w-])' + re.escape(old) + r'(?![\w-])', new, val)
                return prop + ':' + val
            body = re.sub(r'(animation(?:-name)?)\s*:([^;}]*)', fix, body)
        return body

    # --- selector scoping
    def section_matching(self, compound):
        if compound.startswith('section') or '[data-screen' in compound:
            return True
        return any(('.' + c) in compound for c in self.sec_classes)

    def has_chrome(self, compound):
        for t in re.findall(r'[.#](-?[A-Za-z_][\w-]*)', compound):
            if t in self.chrome:
                return True
        return False

    def scope_selector(self, sel):
        """-> ('global', text) | ('scoped', [variants])"""
        # Template leftovers (judged on the ORIGINAL text, before the leaf's own id is renamed): the leaf css still carries rules for the OTHER screens of the source part (#s2, #s4 ...).
        # They never matched in the standalone leaf, but in the merged page those ids belong to other leaves.
        for m in re.finditer(r'#(s\d+)(?:-[\w-]*)?(?![\w-])', sel):
            if m.group(1) != self.oldid and m.group(0) not in self.raw_ids:
                self.dropped += 1
                return 'drop', None
        sel = self.rewrite_selector_ids(sel)
        toks = tokenize_selector(sel)
        ci = [k for k, t in enumerate(toks) if t[0] == 'c']
        if not ci:
            return 'global', sel
        first = None
        for k in ci:
            if not GLOBAL_LEAD.match(toks[k][1]):
                first = k
                break
        if first is None:
            return 'global', sel
        comp = toks[first][1]
        if self.has_chrome(comp):
            return 'global', sel
        m_id = re.match(r'#(-?[A-Za-z_][\w-]*)', comp)
        if m_id and m_id.group(1) in self.own_ids:
            return 'scoped', [sel]          # already anchored on an id that belongs to this leaf
        head = ''.join(t[1] for t in toks[:first])
        tail = ''.join(t[1] for t in toks[first + 1:])
        variants = [head + self.scope + ' ' + comp + tail]
        if self.section_matching(comp):
            variants.insert(0, head + self.scope + comp + tail)
        return 'scoped', variants

    def gate_global(self, sel):
        """Gate an html/body/#app/* rule to this leaf: #app and body/html carry data-active(-leaf) = active leaf id."""
        if sel.startswith('#app'):
            return '#app[data-active="%s"]' % self.leaf + sel[4:]
        m = re.match(r'(html|body)', sel)
        if m:
            return '%s[data-active-leaf="%s"]' % (m.group(1), self.leaf) + sel[len(m.group(1)):]
        if sel.startswith('*'):
            # `*` also matches html/body/#app and the chrome outside the section: zero-specificity :where() keeps the cascade
            a = 'html[data-active-leaf="%s"]' % self.leaf
            return ':where(%s, %s *)' % (a, a) + sel[1:]
        return None

    def scope_nodes(self, nodes, ctx=''):
        out = []
        for nd in nodes:
            if nd[0] == 'rule':
                _, prelude, body = nd
                gl, sc = [], []
                for s in split_top(prelude):
                    kind, val = self.scope_selector(s)
                    if kind == 'drop':
                        continue
                    if kind == 'global':
                        gl.append(val)
                    else:
                        sc.extend(val)
                body = self.rewrite_body(body)
                for gsel in gl:
                    # html/body/:root/#app/* rules apply to every screen only if EVERY leaf carries the identical rule;
                    # otherwise they are gated to the leaves that have them (decided after all leaves are read, see resolve_globals)
                    key = (ctx, norm_ws(gsel), norm_ws(body))
                    if (self.leaf, key) in self.global_seen:
                        continue
                    self.global_seen.add((self.leaf, key))
                    self.global_owner.append({'leaf': self.leaf, 'key': key, 'gsel': gsel, 'body': body, 'scoper': self})
                    out.append('/*@@G%d@@*/' % (len(self.global_owner) - 1))
                if sc:
                    out.append('%s{%s}' % (', '.join(sc), body))
            else:
                _, name, prelude, body = nd
                if body is None:
                    key = ('stmt', norm_ws(prelude))
                    if key not in self.global_seen:
                        self.global_seen.add(key)
                        out.append(prelude + ';')
                elif name in ('@media', '@supports', '@container', '@layer'):
                    inner = self.scope_nodes(parse_css(body), ctx + '|' + norm_ws(prelude))
                    if inner:
                        out.append('%s{\n%s\n}' % (prelude, '\n'.join(inner)))
                elif name == '@font-face':
                    text = '@font-face{%s}' % self.asset_rewrite(body)
                    key = ('ff', norm_ws(text))
                    if key not in self.global_seen:
                        self.global_seen.add(key)
                        out.append(text)
                elif name.endswith('keyframes'):
                    kname = prelude.split(None, 1)[1].strip() if ' ' in prelude else ''
                    newname = self.kf_rename.get(kname, kname)
                    text = '%s %s{%s}' % (prelude.split()[0], newname, body)
                    key = ('kf', norm_ws(text))
                    if key not in self.global_seen:
                        self.global_seen.add(key)
                        out.append(text)
                else:
                    out.append('%s{%s}' % (prelude, self.rewrite_body(body)))
        return out


# ───────────────────────── JS helpers ─────────────────────────
CLASS_CTX = re.compile(r"""(?:class(?:Name)?\s*=\s*|classList\s*\.\s*\w+\s*\(\s*(?:(?:'[^']*'|"[^"]*")\s*,\s*)*|\bclass(?:Name)?\s*[:=]\s*)$""")


def rewrite_js_old_ids(js, old, new):
    """Quoted literals equal to / prefixed by the leaf's original section id (CFG = {id:'s6'}, '#s6 .x', 's6-check').
    A literal in a CLASS context (class="s6-li", className = 's6-li', classList.add('s6-li')) names a CSS class, and class
    names are never renamed (the CSS keeps them), so it is left alone."""
    if old == new:
        return js

    def in_class_ctx(src, pos):
        return bool(CLASS_CTX.search(src[max(0, pos - 160):pos]))

    for q in ("'", '"'):
        pats = (
            (r'(?<!\w)%s%s%s' % (q, re.escape(old), q), lambda m, q=q: q + new + q),
            (r'%s(#?)%s-' % (q, re.escape(old)), lambda m, q=q: '%s%s%s-' % (q, m.group(1), new)),
            (r'%s#%s(?=[ .\[:>+~])' % (q, re.escape(old)), lambda m, q=q: q + '#' + new),
        )
        for pat, fn in pats:
            js = re.sub(pat, lambda m, fn=fn, js_=js: m.group(0) if in_class_ctx(js_, m.start()) else fn(m), js)
    return js


def top_level_names(js):
    names = set()
    for m in re.finditer(r'(?m)^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(', js):
        names.add(m.group(1))
    for m in re.finditer(r'(?m)^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=', js):
        names.add(m.group(1))
    return names


HANDLER_ATTR = re.compile(r'''(\son[a-z]+\s*=\s*)(\\?)(["'])(.*?)\2\3''', re.S)
CALL_RE = re.compile(r'(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(')
JS_KEYWORDS = {'if', 'for', 'while', 'switch', 'return', 'function', 'typeof', 'catch', 'new', 'void', 'event', 'alert'}


def namespace_handlers(text, leaf, defined, used):
    def sub_attr(m):
        pre, esc, q, val = m.group(1), m.group(2), m.group(3), m.group(4)

        def sub_call(c):
            nm = c.group(1)
            if nm in defined and nm not in JS_KEYWORDS:
                used.add(nm)
                return 'window.__L.%s.%s(' % (leaf, nm)
            return c.group(0)
        return pre + esc + q + CALL_RE.sub(sub_call, val) + esc + q
    return HANDLER_ATTR.sub(sub_attr, text)


# ───────────────────────── runtime (generated js/main.js prelude) ─────────────────────────
RUNTIME = r"""'use strict';
/* =============================================================================================
   Merged component runtime — generated by merge_component_v2.py (do not edit by hand).
   QA contract: <section data-screen="sNN">, window.goTo(idOrIndex), window.__qaReviewMode.
   Screens : __SCREENS__
   ============================================================================================= */
(function () {
  var SCREENS = __SCREEN_LIST__;
  var IDMAPS = __IDMAPS__;
  var MOTION_OF = __MOTION_OF__;   /* leaf -> motion engine variant (only when the leaves ship different motion.js files) */
  var GLOBALS = __GLOBALS__;       /* window globals written by 2+ leaves: in the source each leaf had its own window, so each leaf keeps its own value */
  var COLLIDE = __COLLIDE__;       /* ... of which these are assigned by 2+ leaves (also swapped when function-valued) */
  var GSTORE = {};
  var BODYATTRS = __BODYATTRS__;   /* per-leaf <body> attributes (theme, data-ws-q ...) applied while the leaf is active */
  var fns = {}, inited = {}, apis = {}, cur = -1;
  window.__L = window.__L || {};

  /* ---- 1280x710 design grid (identical to every leaf's scaleApp) ---- */
  function scaleApp() {
    var app = document.getElementById('app');
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 710);
    app.style.width = (window.innerWidth / scale) + 'px';
    app.style.height = (window.innerHeight / scale) + 'px';
    app.style.transform = 'scale(' + scale + ')';
    app.style.left = '0px'; app.style.top = '0px';
  }
  window.addEventListener('resize', scaleApp); scaleApp();
  window.addEventListener('load', scaleApp);
  window.addEventListener('pageshow', function (e) { if (e.persisted) scaleApp(); });

  function inCatalog() { return /[?&]cat=1(&|$)/.test(location.search); }
  function catalog(type) { if (inCatalog()) window.parent.postMessage({ type: type }, '*'); }

  /* ---- scoped document: a leaf only sees its own screen (+ its extras / body layer) first ---- */
  var GUARDED = { keydown: 1, keyup: 1, keypress: 1, click: 1, dblclick: 1, mousedown: 1, mouseup: 1, mousemove: 1,
    pointerdown: 1, pointerup: 1, pointermove: 1, pointercancel: 1, touchstart: 1, touchend: 1, touchmove: 1,
    contextmenu: 1, input: 1, change: 1, focusin: 1, focusout: 1 };
  function makeDoc(id) {
    var real = document, idx = SCREENS.indexOf(id), map = IDMAPS[id] || { ids: {}, old: id, neu: id };
    function mapId(x) {
      if (Object.prototype.hasOwnProperty.call(map.ids, x)) return map.ids[x];
      if (x === map.old) return map.neu;
      if (x.indexOf(map.old + '-') === 0) return map.neu + x.slice(map.old.length);
      if (map.own[x] || x === map.neu || x.indexOf(map.neu + '-') === 0) return x;
      if (/^s\d+(-|$)/.test(x)) return x + '__foreign';   /* another screen of the source part: never exists in this leaf */
      return x;
    }
    function mapSel(s) { return typeof s === 'string' ? s.replace(/#(-?[A-Za-z_][\w-]*)/g, function (m, n) { return '#' + mapId(n); }) : s; }
    function roots() {
      var r = [], s = real.getElementById(id);
      if (s) r.push(s);
      var ex = real.querySelectorAll('[data-leaf="' + id + '"]');
      for (var i = 0; i < ex.length; i++) r.push(ex[i]);
      return r;
    }
    function one(sel) {
      sel = mapSel(sel);
      var rs = roots();
      for (var i = 0; i < rs.length; i++) {
        try { if (rs[i].matches(sel)) return rs[i]; var f = rs[i].querySelector(sel); if (f) return f; } catch (e) { break; }
      }
      return pickGlobal(sel);
    }
    /* global fallback (chrome outside the leaf, <body>-level nodes): never an element that belongs to ANOTHER leaf */
    function foreign(e) {
      var h = e.closest ? e.closest('section[data-screen], [data-leaf]') : null;
      return !!h && h.id !== id && h.getAttribute('data-leaf') !== id;
    }
    function pickGlobal(sel) {
      var l;
      try { l = real.querySelectorAll(sel); } catch (e) { return real.querySelector(sel); }
      for (var i = 0; i < l.length; i++) if (!foreign(l[i])) return l[i];
      return null;
    }
    function pickGlobalAll(sel) {
      var l = real.querySelectorAll(sel), o = [];
      for (var i = 0; i < l.length; i++) if (!foreign(l[i])) o.push(l[i]);
      return o;
    }
    function all(sel) {
      sel = mapSel(sel);
      var out = [], rs = roots();
      try {
        for (var i = 0; i < rs.length; i++) {
          if (rs[i].matches(sel)) out.push(rs[i]);
          var l = rs[i].querySelectorAll(sel);
          for (var j = 0; j < l.length; j++) out.push(l[j]);
        }
      } catch (e) { return pickGlobalAll(sel); }
      return out.length ? out : pickGlobalAll(sel);
    }
    function layer() {
      var l = real.querySelector('.leaf-layer[data-leaf="' + id + '"]');
      if (!l) { l = real.createElement('div'); l.className = 'leaf-layer'; l.setAttribute('data-leaf', id); real.body.appendChild(l); }
      return l;
    }
    var wraps = new WeakMap();
    var bodyProxy = new Proxy(real.body, {
      get: function (t, p) {
        if (p === 'appendChild') return function (n) { return layer().appendChild(n); };
        if (p === 'append') return function () { var l = layer(); return l.append.apply(l, arguments); };
        if (p === 'prepend') return function () { var l = layer(); return l.prepend.apply(l, arguments); };
        if (p === 'querySelectorAll') return all;
        if (p === 'querySelector') return one;
        var v = t[p]; return typeof v === 'function' ? v.bind(t) : v;
      },
      set: function (t, p, v) { t[p] = v; return true; }
    });
    return new Proxy(real, {
      get: function (t, p) {
        if (p === 'querySelector') return one;
        if (p === 'querySelectorAll') return all;
        if (p === 'getElementById') return function (x) { return t.getElementById(mapId(x)); };
        if (p === 'body') return bodyProxy;
        if (p === 'addEventListener') return function (type, fn, opt) {
          if (lateEvent(type, fn)) return;
          if (GUARDED[type] && typeof fn === 'function') {
            var w = function (e) { if (cur === idx) return fn.call(this, e); };
            wraps.set(fn, w); return t.addEventListener(type, w, opt);
          }
          return t.addEventListener(type, fn, opt);
        };
        if (p === 'removeEventListener') return function (type, fn, opt) { return t.removeEventListener(type, wraps.get(fn) || fn, opt); };
        var v = t[p]; return typeof v === 'function' ? v.bind(t) : v;
      },
      set: function (t, p, v) { t[p] = v; return true; }
    });
  }

  /* ---- navigation ---- */
  function getEl(id) { return document.getElementById(id); }
  function closeOverlays(id) {
    var rs = document.querySelectorAll('[data-leaf="' + id + '"]');
    for (var i = 0; i < rs.length; i++) {
      var ov = rs[i].querySelectorAll('[id$="-popup"], [id$="-hint-overlay"]');
      for (var j = 0; j < ov.length; j++) ov[j].classList.add('hidden');
    }
  }
  /* QA review mode: NOT used.  The flag window.__qaReviewMode is part of the contract and stays defined by the QA tool, but nothing here
     reads it: a reviewer walks the screens with goTo() (arrows / tree / dropdown of the QA tool), and the buttons of a question screen keep
     the unit's own logic (answer check, attempts, feedback, hints, locks).  Removed in this trial build (was: re-enable every button and
     rewire .btn-continue / .scq-back to advanceScreen / goBack when the flag was set). */
  function applyBodyAttrs(id) {
    var keys = {}, k, themeParam = /[?&]theme=/.test(location.search);
    for (var L in BODYATTRS) for (k in BODYATTRS[L]) keys[k] = 1;
    for (k in keys) {
      if (k === 'data-subject-theme' && themeParam) continue;
      if (Object.prototype.hasOwnProperty.call(BODYATTRS[id] || {}, k)) document.body.setAttribute(k, BODYATTRS[id][k]);
      else document.body.removeAttribute(k);
    }
  }
  /* ids renamed only to avoid a collision keep answering to their ORIGINAL name through el.id (leaf code compares el.id) */
  function presentOriginalIds(id) {
    var coll = (IDMAPS[id] || {}).coll || {};
    Object.keys(coll).forEach(function (orig) {
      var el = document.getElementById(coll[orig]);
      if (!el) return;
      try { Object.defineProperty(el, 'id', { configurable: true, get: function () { return orig; }, set: function (v) { el.setAttribute('id', v); } }); } catch (e) {}
    });
  }
  /* A leaf that is initialised AFTER the page finished loading never sees DOMContentLoaded / load again.  Its boot handlers
     (window.addEventListener('DOMContentLoaded', ...)) are therefore run right after the leaf's code, once, as the source page did. */
  var LOADQ = null;
  function lateEvent(type, fn) {
    var late = (type === 'DOMContentLoaded' && document.readyState !== 'loading') || (type === 'load' && document.readyState === 'complete');
    if (!late || typeof fn !== 'function') return false;
    var run = function () { try { fn.call(window, new Event(type)); } catch (e) { console.error('[merge] ' + type + ' handler failed', e); } };
    if (LOADQ) LOADQ.push(run); else setTimeout(run, 0);
    return true;
  }
  var WRITTEN = {};
  /* the leaf's `window` shim for property ASSIGNMENTS (window.X = ... / window[expr] = ...): writes through to the real window,
     remembers which names this leaf wrote, and mirrors a name that starts with the leaf's new id under the id it was authored with
     (the source page exposed e.g. s6DndGetResult next to the production name; the converter renamed the literal). */
  function makeWin(id) {
    var map = IDMAPS[id] || { old: id, neu: id }, old = map.old, neu = map.neu, written = WRITTEN[id] = WRITTEN[id] || {};
    var idx = SCREENS.indexOf(id), wraps = new WeakMap();
    return new Proxy({}, {
      get: function (t, k) {
        if (k === 'addEventListener') return function (type, fn, opt) {
          if (lateEvent(type, fn)) return;
          if (GUARDED[type] && typeof fn === 'function') { var w = function (e) { if (cur === idx) return fn.call(this, e); }; wraps.set(fn, w); return window.addEventListener(type, w, opt); }
          return window.addEventListener(type, fn, opt);
        };
        if (k === 'removeEventListener') return function (type, fn, opt) { return window.removeEventListener(type, wraps.get(fn) || fn, opt); };
        return window[k];
      },
      has: function (t, k) { return k in window; },
      deleteProperty: function (t, k) { return delete window[k]; },
      set: function (t, k, v) {
        window[k] = v; written[k] = 1;
        if (typeof k === 'string' && old !== neu && k.indexOf(neu) === 0) { var a = old + k.slice(neu.length); window[a] = v; written[a] = 1; }
        return true;
      }
    });
  }
  function stashGlobals(id) {
    var st = GSTORE[id] = GSTORE[id] || {};
    var keys = GLOBALS.slice(); Object.keys(WRITTEN[id] || {}).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
    keys.forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(window, k)) return; var v = window[k]; if (typeof v === 'function' && COLLIDE.indexOf(k) < 0) return; st[k] = v; try { delete window[k]; } catch (e) { window[k] = undefined; } });
  }
  function restoreGlobals(id) {
    var st = GSTORE[id]; if (!st) return;
    Object.keys(st).forEach(function (k) { window[k] = st[k]; });
  }
  /* Media follows the active screen: leaving a screen pauses its videos / audio / YouTube players, returning resumes
     exactly those that were playing when we left (from the same position, never restarted, never started if they were
     paused or had ended).  Generic: it only looks at <video>, <audio> and YouTube iframes inside the leaf. */
  var YT_STATE = new WeakMap();
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    var d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { return; } }
    if (!d || typeof d !== 'object' || !e.source) return;
    var st = d.event === 'onStateChange' ? d.info : (d.event === 'infoDelivery' && d.info && typeof d.info.playerState === 'number' ? d.info.playerState : null);
    if (st !== null && st !== undefined) YT_STATE.set(e.source, st);
  });
  function mediaOf(id) {
    var roots = [getEl(id)];
    Array.prototype.forEach.call(document.querySelectorAll('[data-leaf="' + id + '"]'), function (r) { roots.push(r); });
    var out = [];
    roots.forEach(function (r) { if (r) Array.prototype.forEach.call(r.querySelectorAll('video, audio, iframe[src*="youtube"]'), function (m) { if (out.indexOf(m) < 0) out.push(m); }); });
    return out;
  }
  function ytCmd(f, func) { try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: [] }), '*'); } catch (x) {} }
  function pauseMedia(id) {
    mediaOf(id).forEach(function (m) {
      if (m.tagName === 'IFRAME') {
        var st = m.contentWindow && YT_STATE.get(m.contentWindow);
        if (st === 1 || st === 3) { m.__qaResume = true; ytCmd(m, 'pauseVideo'); }
      } else if (!m.paused && !m.ended) { m.__qaResume = true; m.pause(); }
    });
  }
  function resumeMedia(id) {
    mediaOf(id).forEach(function (m) {
      if (!m.__qaResume) return;
      m.__qaResume = false;
      if (m.tagName === 'IFRAME') ytCmd(m, 'playVideo'); else { var pr = m.play(); if (pr && pr.catch) pr.catch(function () {}); }
    });
  }
  function show(i) {
    var id = SCREENS[i], el = getEl(id);
    if (!el) return;
    if (cur >= 0 && cur !== i) {
      var prev = getEl(SCREENS[cur]);
      if (prev && MOTION_OF[SCREENS[cur]] && window.__MOTIONS) window.Motion = window.__MOTIONS[MOTION_OF[SCREENS[cur]]];
      if (prev) { window.Motion && Motion.cancel(prev); prev.classList.remove('active'); }
      if (prev) pauseMedia(SCREENS[cur]);
      /* no overlay reset: the source shell keeps a left screen alive exactly as it was (open popups included) */
    }
    if (cur >= 0 && cur !== i) stashGlobals(SCREENS[cur]);
    if (cur !== i) restoreGlobals(id);
    var was = cur; cur = i;
    if (MOTION_OF[id] && window.__MOTIONS) window.Motion = window.__MOTIONS[MOTION_OF[id]];   /* each leaf keeps the engine variant it shipped with */
    document.getElementById('app').setAttribute('data-active', id);
    applyBodyAttrs(id);
    document.body.setAttribute('data-active-leaf', id); document.documentElement.setAttribute('data-active-leaf', id);
    el.classList.add('active');
    if (!inited[id]) {
      inited[id] = true;
      apis[id] = makeApi(id);
      presentOriginalIds(id);
      LOADQ = [];
      try { fns[id](makeDoc(id), apis[id], makeWin(id)); } catch (e) { console.error('[merge] init failed for ' + id, e); }
      var q = LOADQ; LOADQ = null; q.forEach(function (f) { f(); });
    }   /* re-entry: nothing is reset or re-initialised - the source shell re-shows a left screen exactly as it was */
    if (was >= 0 && was !== i) resumeMedia(id);
    window.Motion && Motion.reveal(el);
  }
  function makeApi(id) {
    var api = {
      exports: function (o) { window.__L[id] = o; },
      advance: function () { if (SCREENS[cur] !== id) return; if (cur + 1 < SCREENS.length) show(cur + 1); else catalog('catalog-next'); },
      back: function () { if (SCREENS[cur] !== id) return; if (cur > 0) show(cur - 1); else catalog('catalog-prev'); },
      noop: function () {},
      enter: null
    };
    return api;
  }
  window.goTo = function (target) {
    if (target == null) return;
    var s = String(target), i = /^-?\d+$/.test(s) ? Number(s) : SCREENS.indexOf(s);
    if (i >= 0 && i < SCREENS.length) show(i);
  };
  window.advanceScreen = function () { if (cur + 1 < SCREENS.length) show(cur + 1); else catalog('catalog-next'); };
  window.goBack = function () { if (cur > 0) show(cur - 1); else catalog('catalog-prev'); };
  window.__C = { leaf: function (id, fn) { fns[id] = fn; }, screens: SCREENS, current: function () { return SCREENS[cur]; } };

  /* leaf code is registered below; the first screen is shown when the registrations are done */
  window.__C.start = function () { show(0); };
})();
"""

# ───────────────────────── build ─────────────────────────


def resolve_globals(css_text, items, names, warnings):
    """Shared only when every leaf of the component has the identical global rule; else gated to its own leaf."""
    groups = {}
    for it in items:
        groups.setdefault(it['key'], []).append(it['leaf'])
    first_done = set()

    def rep(m):
        it = items[int(m.group(1))]
        key, leaf, gsel, body = it['key'], it['leaf'], it['gsel'], it['body']
        if set(groups[key]) >= set(names):
            if key in first_done:
                return ''
            first_done.add(key)
            return '%s{%s}' % (gsel, body)
        if norm_ws(gsel) == ':root':
            g = 'html[data-active-leaf="%s"]' % leaf
        else:
            g = it['scoper'].gate_global(gsel)
        if g is None:
            warnings.append('%s: global rule "%s" exists only in some leaves and cannot be scoped; emitted globally' % (leaf, gsel[:60]))
            return '%s{%s}' % (gsel, body)
        return '%s{%s}' % (g, body)
    out = re.sub(r'/\*@@G(\d+)@@\*/', rep, css_text)
    n_gated = sum(1 for it in items if not set(groups[it['key']]) >= set(names))
    if n_gated:
        warnings.append('%d html/body/:root/#app/* rule occurrence(s) exist in only some leaves -> gated to those leaves' % n_gated)
    return out


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def revision_of(p):
    m = re.search(r'Engine revision:\s*(\d{4}-\d{2}-\d{2})', Path(p).read_text(encoding='utf-8'))
    return m.group(1) if m else '0000-00-00'


def build(src_comp, out_root):
    comp = src_comp.name
    warnings = []
    leaves = sorted([p for p in src_comp.iterdir() if p.is_dir() and re.match(r'^s\d+$', p.name)],
                    key=lambda p: int(p.name[1:]))
    if not leaves:
        raise SystemExit('no leaves in %s' % src_comp)
    out = out_root / comp
    if out.exists():
        shutil.rmtree(out)
    (out / 'css').mkdir(parents=True)
    (out / 'js').mkdir()

    # ---- 1. parse leaves
    L = {}
    for leaf in leaves:
        name = leaf.name
        html = (leaf / 'index.html').read_text(encoding='utf-8')
        am, a_end, a_close = find_app_range(html)
        kids = chunks_between(html, a_end, a_close)
        sec_i = [k for k, c in enumerate(kids) if c[0] == 'el' and c[1] == 'section']
        if len(sec_i) != 1:
            raise SystemExit('%s: expected exactly 1 <section>, found %d' % (name, len(sec_i)))
        si = sec_i[0]
        sec = kids[si][2]
        open_tag = re.match(r'<section[^>]*>', sec).group(0)
        pre = [c[2] for c in kids[:si] if c[0] == 'el']
        post = [c[2] for c in kids[si + 1:] if c[0] == 'el']
        outside = re.sub(r'<!--.*?-->', '', html[:am.start()] + html[a_close:], flags=re.S)   # comments may mention <body>/<script>
        links = [m.group(1) for m in re.finditer(r'<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"', outside)] + \
                [m.group(1) for m in re.finditer(r'<link[^>]+href="([^"]+)"[^>]+rel="stylesheet"', outside)]
        links = []
        for m in re.finditer(r'<link\b[^>]*>', outside):
            t = m.group(0)
            if 'stylesheet' in t:
                links.append(attr_of(t, 'href'))
        ext_links = [m.group(0) for m in re.finditer(r'<link\b[^>]*>', outside)
                     if re.search(r'href="https?://', m.group(0))]
        scripts = []
        for m in re.finditer(r'<script\b([^>]*)>(.*?)</script>', outside, re.S):
            src = attr_of('<script' + m.group(1) + '>', 'src')
            scripts.append(('src', src) if src else ('inline', m.group(2).strip()))
        body_open = re.search(r'<body\b[^>]*>', outside)
        _bm = re.search(r'<meta name="unit-build" content="([0-9a-f]+)"', html)
        L[name] = dict(build=(_bm.group(1) if _bm else None), dir=leaf, html=html, sec=sec, open_tag=open_tag, pre=pre, post=post, links=links,
                       ext_links=ext_links, scripts=scripts, body_open=body_open.group(0) if body_open else '<body>',
                       body_attrs={m.group(2): (m.group(5) if m.group(5) is not None else m.group(6)) for m in ATTR_RE.finditer(body_open.group(0))} if body_open else {},
                       oldid=attr_of(open_tag, 'id'), olds=attr_of(open_tag, 'data-screen'),
                       classes=(attr_of(open_tag, 'class') or '').split())

    names = list(L)

    # ---- 2. global (identical-in-all-leaves) pre-chrome chunks
    def chunk_key(c):
        # an id on the chrome root (e.g. id="flag-btn", used by no css/js) must not split the family
        return norm_ws(re.sub(r'^(<button class="flag-btn")\s+id="[^"]*"', r'\1', c.strip()))
    first_pre = [chunk_key(c) for c in L[names[0]]['pre']]
    # DESIGN: no chrome is shared between leaves.  Each leaf's own pre-section chrome (flag button, zoom modal, sprite)
    # travels with the leaf (its CSS variant differs per leaf: the template evolved), and is only displayed while the
    # leaf is the active screen (#app[data-active]).  Sharing the first leaf's chrome silently changed other leaves.
    global_keys = []
    global_chunks = [c for c in L[names[0]]['pre'] if chunk_key(c) in global_keys]
    chrome_cls, chrome_ids = set(), set()
    for c in global_chunks:
        a, b = tokens_in(c)
        chrome_cls |= a
        chrome_ids |= b
    for n in names:
        L[n]['extra_pre'] = [c for c in L[n]['pre'] if chunk_key(c) not in global_keys]
    # chrome-only tokens (not used by any leaf-owned fragment)
    leaf_cls, leaf_ids = set(), set()
    for n in names:
        for frag in [L[n]['sec']] + L[n]['extra_pre'] + L[n]['post']:
            a, b = tokens_in(frag)
            leaf_cls |= a
            leaf_ids |= b
    chrome_tokens = (chrome_cls | chrome_ids) - (leaf_cls | leaf_ids)

    # ---- 3. id map per leaf
    own_ids = {}
    for n in names:
        s = set()
        for frag in [L[n]['sec']] + L[n]['extra_pre'] + L[n]['post']:
            s.update(ids_in(frag))
        own_ids[n] = s
    count = {}
    for n in names:
        for i in own_ids[n]:
            count[i] = count.get(i, 0) + 1
    for n in names:
        old, new = L[n]['oldid'], n
        m = {}
        for i in sorted(own_ids[n]):
            if i == old:
                m[i] = new
            elif old and i.startswith(old + '-'):
                m[i] = new + i[len(old):]
            elif i == 'app' or i in chrome_ids:
                continue
            elif count[i] > 1:
                m[i] = '%s-%s' % (n, i)
        L[n]['idmap'] = {k: v for k, v in m.items() if k != v}

        def fallback(x, old=old, new=new):
            if x == old:
                return new
            if old and x.startswith(old + '-'):
                return new + x[len(old):]
            return x
        L[n]['idfallback'] = fallback

    # ---- 4. assets
    asset_dest, hash_at, asset_log = {}, {}, {}
    for n in names:
        adir = L[n]['dir'] / 'assets'
        asset_dest[n] = {}
        if not adir.exists():
            continue
        for f in sorted(adir.rglob('*')):
            if not f.is_file():
                continue
            rel = f.relative_to(adir).as_posix()
            h = sha(f)
            dest = rel
            if dest in hash_at and hash_at[dest] != h:
                parts = rel.split('/')
                dest = '/'.join(parts[:-1] + [n, parts[-1]]) if len(parts) > 1 else '%s/%s' % (n, rel)
                while dest in hash_at and hash_at[dest] != h:
                    dest = dest.replace('/' + n + '/', '/' + n + '_/')
            hash_at.setdefault(dest, h)
            asset_dest[n][rel] = dest
            if dest != rel:
                asset_log.setdefault(n, {})[rel] = dest
            tgt = out / 'assets' / dest
            if not tgt.exists():
                tgt.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, tgt)

    def make_asset_rewriter(n):
        changed = asset_log.get(n, {})
        if not changed:
            return lambda s: s
        pats = sorted(changed, key=len, reverse=True)
        rx = re.compile(r'(?<![\w/.-])((?:\.\./|\./)?)assets/(%s)(?![\w.-])' % '|'.join(re.escape(p) for p in pats))
        return lambda s: rx.sub(lambda m: '%sassets/%s' % (m.group(1), changed[m.group(2)]), s)

    # ---- 5. shared scripts (motion/a11y).  The converter never upgrades or merges engines: a script that is
    #         byte-identical in every leaf is copied verbatim; when leaves carry DIFFERENT motion.js variants, each
    #         variant is kept as-is, wrapped (only its `document` is narrowed to its own leaves' popups, its
    #         `window.Motion` captured) and the runtime points window.Motion at the active leaf's own variant.
    shared = {}
    motion_of = {}
    for fname in ('motion.js', 'a11y.js'):
        variants = {}
        for n in names:
            p = L[n]['dir'] / 'js' / fname
            if p.exists():
                variants.setdefault(sha(p), []).append(n)
        if not variants:
            continue
        first = lambda h: names.index(variants[h][0])
        order = sorted(variants, key=first)
        shared[fname] = {'variants': {h[:8]: variants[h] for h in order}}
        if len(variants) == 1:
            shutil.copy2(L[variants[order[0]][0]]['dir'] / 'js' / fname, out / 'js' / fname)
            continue
        if fname != 'motion.js':
            raise SystemExit('ERROR: %s differs between leaves %s; this engine cannot be combined safely' %
                             (fname, {h[:8]: variants[h] for h in order}))
        parts = []
        for k, h in enumerate(order):
            key = 'v%d' % (k + 1)
            for n in variants[h]:
                motion_of[n] = key
            code = (L[variants[h][0]]['dir'] / 'js' / fname).read_text(encoding='utf-8')
            parts.append("/* ---- motion engine %s (sha256 %s), used by leaves %s: original file, unmodified ---- */\n"
                         "(function () {\n  var __leaves = %s;\n"
                         "  var __d = new Proxy(document, {\n"
                         "    get: function (t, p) {\n"
                         "      if (p === 'querySelectorAll') return function (s) {\n"
                         "        var r = t.querySelectorAll(s);\n"
                         "        if (s !== '.m-popup') return r;\n"
                         "        return Array.prototype.filter.call(r, function (e) { var h = e.closest('[data-leaf],section[data-screen]'); return h && __leaves.indexOf(h.getAttribute('data-leaf') || h.id) >= 0; });\n"
                         "      };\n"
                         "      var v = t[p]; return typeof v === 'function' ? v.bind(t) : v;\n"
                         "    },\n    set: function (t, p, v) { t[p] = v; return true; }\n  });\n"
                         "  var __prev = window.Motion;\n  (function (document) {\n%s\n  })(__d);\n"
                         "  (window.__MOTIONS = window.__MOTIONS || {})['%s'] = window.Motion; window.Motion = __prev;\n})();\n"
                         % (key, h[:8], variants[h], json.dumps(variants[h]), code, key))
        (out / 'js' / fname).write_text('\n'.join(parts), encoding='utf-8')
        warnings.append('motion.js has %d variants %s; each leaf keeps its own engine (wrapped, not upgraded)' %
                        (len(variants), {h[:8]: variants[h] for h in order}))

    # ---- 6. CSS
    global_seen = set()
    global_owner = []
    css_out, kf_texts = [], {}
    kf_global = {}
    for n in names:
        # keyframes collision detection (same name, different body)
        kf_rename = {}
        for link in L[n]['links']:
            if link.startswith('http'):
                continue
            p = L[n]['dir'] / link.split('?')[0]
            if not p.exists():
                warnings.append('%s: missing stylesheet %s' % (n, link))
                continue
            for nd in parse_css(p.read_text(encoding='utf-8')):
                if nd[0] == 'at' and nd[1].endswith('keyframes') and nd[3] is not None:
                    kname = nd[2].split(None, 1)[1].strip()
                    body = norm_ws(nd[3])
                    if kname in kf_global and kf_global[kname][0] != body and kf_global[kname][1] != n:
                        kf_rename[kname] = '%s__%s' % (n, kname)
                    else:
                        kf_global.setdefault(kname, (body, n))
        sc = Scoper(n, L[n]['oldid'], set(L[n]['classes']), chrome_tokens, L[n]['idmap'], L[n]['idfallback'],
                    make_asset_rewriter(n), kf_rename, global_seen, warnings,
                    own_ids_extra=sorted(own_ids[n]), global_seen_owner=global_owner)
        L[n]['kf_rename'] = kf_rename
        L[n]['sc'] = sc
        css_out.append('/* ===== %s ===== */' % n)
        for link in L[n]['links']:
            if link.startswith('http'):
                continue
            p = L[n]['dir'] / link.split('?')[0]
            if not p.exists():
                continue
            css_out.append('/* %s/%s */' % (n, link.split('?')[0]))
            css_out.extend(sc.scope_nodes(parse_css(p.read_text(encoding='utf-8'))))
    css_out.append('/* ===== merge layer ===== */\n' + '\n'.join('#app[data-active="%s"] > .leaf-extra[data-leaf="%s"] { display: contents; }' % (n, n) for n in names) + '\n.leaf-extra { display: none; }\n.leaf-layer { display: none; }\n' + '\n'.join('body[data-active-leaf="%s"] .leaf-layer[data-leaf="%s"] { display: contents; }' % (n, n) for n in names) + '\n\n/* a leaf whose css is conditional on a <body> attribute (data-ws-q) loses its own .screen{display:none} while another leaf is active */\n#app > .screen:not(.active) { display: none !important; }')
    css_text = '\n'.join(css_out)
    css_text = resolve_globals(css_text, global_owner, names, warnings)
    (out / 'css' / 'style.css').write_text(css_text + '\n', encoding='utf-8')

    # ---- 7. HTML fragments + JS per leaf
    def rewrite_html(frag, n):
        idmap, fb, ar = L[n]['idmap'], L[n]['idfallback'], make_asset_rewriter(n)

        def mp(x):
            return idmap.get(x, fb(x))

        def tag_sub(tm):
            tag = tm.group(0)

            def attr_sub(am):
                lead, nm, eq, quoted = am.group(1), am.group(2), am.group(3), am.group(4)
                q = quoted[0]
                val = quoted[1:-1]
                ln = nm.lower()
                if ln == 'id':
                    val = mp(val)
                elif ln in IDREF_ATTRS:
                    val = ' '.join(mp(v) for v in val.split())
                elif ln in ('href', 'xlink:href') and val.startswith('#'):
                    val = '#' + mp(val[1:])
                if 'url(#' in val:
                    val = re.sub(r'url\(\s*#([\w-]+)\s*\)', lambda m: 'url(#%s)' % mp(m.group(1)), val)
                return lead + nm + eq + q + val + q
            return ATTR_RE.sub(attr_sub, tag)
        frag = TAG_RE.sub(tag_sub, frag)
        return ar(frag)

    sec_html, js_blocks, residual = [], [], {}
    leaf_code = {}
    for n in names:
        d = L[n]
        old, new = d['oldid'], n
        ar = make_asset_rewriter(n)
        # section
        sec = d['sec']
        sec = re.sub(r'(<section\b[^>]*?\bdata-screen=")[^"]*(")', lambda m: m.group(1) + new + m.group(2), sec, count=1)
        sec = rewrite_html(sec, n)
        if n != names[0]:
            sec = sec.replace('class="screen active"', 'class="screen"', 1)
        pre_x = ''.join('\n' + rewrite_html(c, n) for c in d['extra_pre'])
        post_x = ''.join('\n' + rewrite_html(c, n) for c in d['post'])
        # JS
        js_parts = []
        for kind, val in d['scripts']:
            if kind == 'src':
                base = val.split('?')[0]
                if base in ('js/motion.js', 'js/a11y.js'):
                    continue
                if base.startswith('http'):
                    continue
                p = d['dir'] / base
                if not p.exists():
                    warnings.append('%s: missing script %s' % (n, val))
                    continue
                js_parts.append((base, p.read_text(encoding='utf-8')))
            else:
                if 'data-subject-theme' in val and 'URLSearchParams' in val:
                    continue   # the shared theme preview-override, emitted once
                warnings.append('%s: unique inline <script> kept inside the leaf wrapper' % n)
                js_parts.append(('inline', val))
        code = '\n'.join('/* --- %s/%s --- */\n%s' % (n, b, ar(t)) for b, t in js_parts)
        if old != new and not any(i == new or i.startswith(new + '-') for i in own_ids[n]):
            # literals that name THIS leaf's new id but come from another screen of the source template are dead code
            # in the standalone leaf (the element never existed): keep them dead instead of letting them hit the leaf
            code = rewrite_js_old_ids(code, new, new + '__foreign')
        code = rewrite_js_old_ids(code, old, new)
        defined = top_level_names(code)
        used = set()
        # inline handlers in the leaf's HTML and in JS-generated markup
        sec = namespace_handlers(sec, n, defined, used)
        pre_x = namespace_handlers(pre_x, n, defined, used)
        post_x = namespace_handlers(post_x, n, defined, used)
        code = namespace_handlers(code, n, defined, used)
        # leaf-assigned window properties go through the leaf's window shim (tracks per-leaf globals; mirrors names derived from the old id)
        code = re.sub(r'\bwindow\[', '__w[', code)
        code = re.sub(r'\bwindow\.(addEventListener|removeEventListener)\(', r'__w.\1(', code)
        code = re.sub(r'\bwindow\.([A-Za-z_$][\w$]*)(\s*(?:\|\|)?=(?![=>]))', r'__w.\1\2', code)
        leaf_code[n] = code
        # scaffold names that the epilogue rebinds must be exported too if handlers use them (rare)
        exports = ', '.join('%s: %s' % (u, u) for u in sorted(used))
        epilogue = '\n/* --- merge epilogue (generated) --- */\n__api.exports({ %s });\n' % exports
        # Only the hand-off primitives are rebound (catalog-next/prev = "leave this screen" in the single-screen source page; here:
        # advance/back inside the component).  The leaf's OWN advanceScreen/goBack stay untouched, so leaf-specific behaviour
        # (an END screen whose Continue does nothing, a route trail, a gate) is preserved.  goTo only moved the leaf's own
        # `.screen` between data-screen numbers that no longer exist, so it is a no-op.
        for fn_name, target in (('goTo', '__api.noop'), ('catalogNext', '__api.advance'), ('catalogPrev', '__api.back')):
            if fn_name not in defined:      # never touch the runtime's own window.goTo/advanceScreen/goBack
                continue
            epilogue += "try { %s = %s; } catch (e) { console.warn('[merge] cannot rebind %s in %s'); }\n" % (
                fn_name, target, fn_name, n)
        js_blocks.append("__C.leaf('%s', function (document, __api, __w) {\n%s%s});\n" % (n, code, epilogue))
        # residual references to the old ids (informational)
        if old != new:
            rx = re.compile(r'(?<![\w-])%s(?![\w-])' % re.escape(old))
            hits = len(rx.findall(code))
            if hits:
                residual.setdefault(n, {})['old_id_tokens_in_js'] = hits
        # dynamic asset paths that cannot be rewritten
        if asset_log.get(n):
            dyn = re.findall(r'assets/[\w/-]*/[\'"`]\s*\+|assets/[\w/-]*\$\{', code)
            if dyn:
                warnings.append('%s: dynamic asset path building %s while this leaf has renamed assets %s' % (n, dyn[:3], list(asset_log[n])[:3]))
        sec_html.append('<!-- ===== %s (was #%s data-screen="%s") ===== -->%s\n%s%s' % (
            n, old, d['olds'], pre_x, sec, post_x))
        sec_html[-1] = (('<div class="leaf-extra" data-leaf="%s">%s</div>\n' % (n, pre_x) if pre_x.strip() else '')
                        + sec + ('\n<div class="leaf-extra" data-leaf="%s">%s</div>' % (n, post_x) if post_x.strip() else ''))
        sec_html[-1] = '<!-- ===== %s (was #%s data-screen="%s") ===== -->\n' % (n, old, d['olds']) + sec_html[-1]

    # window globals assigned by more than one leaf (e.g. window.lomdaState): the source ran each leaf in its own window
    gw = {}
    for n in names:
        for k in set(re.findall(r'\b__w\.([A-Za-z_$][\w$]*)\s*(?:\|\|)?=(?![=>])', leaf_code[n])):
            gw.setdefault(k, set()).add(n)
    # every window global some leaf assigns is private to that leaf (its own window in the source); function-valued ones
    # (uniquely named result getters such as s6GetResult) stay reachable unless two leaves assign the same name
    shared_globals = sorted(gw)
    collide_globals = sorted(k for k, v in gw.items() if len(v) > 1)

    # ---- 8. index.html
    ext = []
    for n in names:
        for t in L[n]['ext_links']:
            if t not in ext:
                ext.append(t)
    theme = re.search(r'data-subject-theme="([^"]+)"', L[names[0]]['body_open'])
    theme_inline = None
    for kind, val in L[names[0]]['scripts']:
        if kind == 'inline' and 'data-subject-theme' in val and 'URLSearchParams' in val:
            theme_inline = val
    layers = ''.join('<div class="leaf-layer" data-leaf="%s"></div>\n' % n for n in names)
    html_out = '<!DOCTYPE html>\n<html lang="he" dir="rtl">\n<head>\n  <meta charset="UTF-8">\n' \
               '  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>%s</title>\n' % comp
    for t in ext:
        html_out += '  ' + t + '\n'
    src_builds = sorted({L[n]['build'] for n in names if L[n]['build']})
    if len(src_builds) > 1:
        warnings.append('leaves carry different unit-build ids: %s' % src_builds)
    src_build = src_builds[0] if len(src_builds) == 1 else ''
    html_out += '  <meta name="unit-build" content="__OUT_BUILD__">\n  <meta name="unit-source-build" content="%s">\n' % src_build
    html_out += '  <script>window.__UNIT_BUILD="__OUT_BUILD__";window.__UNIT_SOURCE_BUILD="%s";</script>\n' % src_build
    html_out += '  <link rel="stylesheet" href="css/style.css?v=__OUT_BUILD__">\n</head>\n'
    html_out += '<body data-subject-theme="%s">\n' % (theme.group(1) if theme else 'science')
    if theme_inline:
        html_out += '<script>%s</script>\n' % theme_inline
    html_out += '\n  <div id="app">\n%s\n\n%s\n\n  </div>\n%s' % (
        '\n'.join(global_chunks), '\n\n'.join(sec_html), '')
    html_out += '  <script src="js/motion.js?v=__OUT_BUILD__"></script>\n'
    if 'a11y.js' in shared:
        html_out += '  <script src="js/a11y.js?v=__OUT_BUILD__"></script>\n'
    html_out += '  <script src="js/main.js?v=__OUT_BUILD__"></script>\n</body>\n</html>\n'
    (out / 'index.html').write_text(html_out, encoding='utf-8')

    # ---- 9. main.js
    idmaps = {n: {'ids': L[n]['idmap'], 'old': L[n]['oldid'], 'neu': n, 'coll': {k: v for k, v in L[n]['idmap'].items() if v == '%s-%s' % (n, k)}, 'own': {i: 1 for i in sorted(own_ids[n]) if re.match(r's\d+(-|$)', i)}} for n in names}
    runtime = RUNTIME.replace('__SCREENS__', ', '.join(names)).replace('__SCREEN_LIST__', json.dumps(names)).replace(
        '__IDMAPS__', json.dumps(idmaps, sort_keys=True, ensure_ascii=False)).replace(
        '__MOTION_OF__', json.dumps(motion_of, sort_keys=True)).replace(
        '__GLOBALS__', json.dumps(shared_globals)).replace('__COLLIDE__', json.dumps(collide_globals)).replace(
        '__BODYATTRS__', json.dumps({n: L[n]['body_attrs'] for n in names}, sort_keys=True, ensure_ascii=False))
    (out / 'js' / 'main.js').write_text(runtime + '\n' + '\n'.join(js_blocks) + '\n__C.start();\n', encoding='utf-8')
    import hashlib
    _h = hashlib.sha1()
    for _p in ['index.html', 'css/style.css', 'js/motion.js', 'js/a11y.js', 'js/main.js']:
        _f = out / _p
        if _f.exists():
            _h.update(_p.encode() + b'\0' + _f.read_bytes() + b'\0')
    out_build = _h.hexdigest()[:10]
    html_out = html_out.replace('__OUT_BUILD__', out_build)
    (out / 'index.html').write_text(html_out, encoding='utf-8')

    # ---- 10. checks on the produced page
    ids_all = re.findall(r'\sid="([^"]+)"', html_out)
    dups = sorted({i for i in ids_all if ids_all.count(i) > 1})
    if dups:
        warnings.append('duplicate ids remain in output: %s' % dups[:20])
    missing = []
    for ref in re.findall(r'(?:src|href)="(assets/[^"]+)"', html_out) + re.findall(r"url\(['\"]?\.\./(assets/[^'\")]+)", (out / 'css' / 'style.css').read_text(encoding='utf-8')):
        if not (out / ref).exists():
            missing.append(ref)
    if missing:
        warnings.append('referenced asset files missing in output: %s' % sorted(set(missing))[:20])

    report = dict(component=comp, tool_version=SHELL_FREE_VERSION, leaves=names,
                  global_chrome_chunks=len(global_chunks), chrome_only_tokens=sorted(chrome_tokens),
                  renamed_assets=asset_log, renamed_ids={n: L[n]['idmap'] for n in names},
                  renamed_keyframes={n: L[n]['kf_rename'] for n in names if L[n]['kf_rename']},
                  dropped_foreign_id_selectors={n: L[n]['sc'].dropped for n in names},
                  shared_scripts=shared, residual=residual, warnings=warnings)
    (out_root / '_reports').mkdir(exist_ok=True)
    (out_root / '_reports' / ('%s.json' % comp)).write_text(json.dumps(report, indent=1, sort_keys=True, ensure_ascii=False) + '\n', encoding='utf-8')
    print('%s: %d leaves -> %s | css %d B | js %d B | %d warnings' % (
        comp, len(names), out, (out / 'css' / 'style.css').stat().st_size, (out / 'js' / 'main.js').stat().st_size, len(warnings)))
    for w in warnings:
        print('  WARN', w)
    return 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('component_dir', type=Path, help='source component dir, e.g. source/component-04')
    ap.add_argument('--out', type=Path, required=True, help='output root (component written to <out>/<component>)')
    a = ap.parse_args()
    sys.exit(build(a.component_dir.resolve(), a.out.resolve()))
