/* 70-bridge.js — the glue between the generated component pages and the 720 platform layer.
 * methodica-ar-science-solids-uses-01 (2026-12-12). Shared by the seven pages; loaded after js/main.js and
 * <component>/part.js, before 90-boot.js.
 *
 * Why it looks unlike a sibling's 70-platform.js. The pages are GENERATED (tools/merge_component_v2.py):
 * every screen ("leaf") runs in a closure of its own and is initialised on first entry. Nothing is
 * edited inside that code. The bridge reaches it through three doors the platform pass opens:
 *   1. window.__L.<screen>.__v / .__f  — accessors for the leaf's own variables and functions
 *      (platform pass, step t_reflect);
 *   2. window.PLATFORM callbacks the engine calls (step t_platform): onShow, onLeafInit,
 *      beforeAdvance, onPartEnd;
 *   3. the DOM of the active screen.
 *
 * How an answer is seen. Each question family keeps an attempts counter. A capture-phase listener
 * runs before the leaf's own handler and a 0 ms timer runs after it: when the counter grew, the
 * learner's selection is taken from the snapshot made BEFORE that event (a failed last attempt
 * repaints the board with the solution). So it does not matter whether the check was started by a
 * click, the keyboard, or a call from inside the closure.
 *
 * Screens are NUMBERS for the layer: the 0-based index in the page (the engine's goTo() accepts an
 * index), so 40-resume.js / 50-loader.js work unchanged. The page's own ids (s3 ... s62) stay in
 * part.js, where the map is written.
 *
 * Reads from part.js: PART_SCREENS, PART_ITEMS, PART_Q, PART_VIDEO, PART_CLIP (optional), PART_GATE, PART_RESULT, PART_END.
 */

/* The layer reads these as bare identifiers (40-resume.js, 50-loader.js, 25-report.js). */
var currentScreen = 0;
var TOTAL_SCREENS = 0;

var SCREEN_TO_SUBCONTENT = {};
var XAPI_EVAL_ITEMS = {};
var XAPI_ITEM_RESULT = {};
var XAPI_END_BTN = null;

(function () {
  'use strict';
  var C = window.__C;
  if (!C || !C.screens) { console.error('[bridge] the generated engine (window.__C) is missing'); return; }
  var SCREENS = C.screens;
  var PQ = (typeof PART_Q !== 'undefined' && PART_Q) || {};
  var PV = (typeof PART_VIDEO !== 'undefined' && PART_VIDEO) || {};
  var PR = (typeof PART_RESULT !== 'undefined' && PART_RESULT) || { units: [], need: 0 };
  var PE = (typeof PART_END !== 'undefined' && PART_END) || {};
  var ITEMS = (typeof PART_ITEMS !== 'undefined' && PART_ITEMS) || {};

  TOTAL_SCREENS = SCREENS.length;
  currentScreen = Math.max(0, SCREENS.indexOf(C.current()));

  /* ---- the layer's maps, derived from part.js (one place to write them) ---- */
  if (typeof PART_SCREENS === 'undefined' || PART_SCREENS.join() !== SCREENS.join()) {
    console.error('[bridge] part.js PART_SCREENS does not match the page: ' + SCREENS.join());
  }
  SCREENS.forEach(function (id, i) { SCREEN_TO_SUBCONTENT[i] = ITEMS[id] || null; });
  Object.keys(PQ).forEach(function (id) { XAPI_EVAL_ITEMS[PQ[id].item] = 1; });
  XAPI_END_BTN = PE.btn || null;

  function leaf(id) { return (window.__L && window.__L[id]) || null; }
  function V(id) { var l = leaf(id); return l && l.__v; }
  function F(id) { var l = leaf(id); return l && l.__f; }
  function roots(id) {
    var out = [], s = document.getElementById(id);
    if (s) out.push(s);
    var ex = document.querySelectorAll('[data-leaf="' + id + '"]');
    for (var i = 0; i < ex.length; i++) out.push(ex[i]);
    return out;
  }
  function copy(o) { var r = {}; if (o) Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
  function plain(o) { return o ? (o.plain || o.text || o.name || o.html || '') : ''; }

  /* =====================================================================================
     Question families. snap(id) -> { count, done, sel, ... } read from the leaf's own state;
     report(id, cfg, pre, post) -> [{ q, correct, spec }] for the attempt that just happened.
     ===================================================================================== */
  var FAMILY = {
    /* single choice — s6Select / s6Check */
    sc: {
      snap: function (id) { var v = V(id); return { count: v.s6Attempts, done: !!v.s6Answered, sel: v.s6Selected }; },
      report: function (id, cfg, pre) {
        var v = V(id), ids = [];
        roots(id).forEach(function (r) {
          var o = r.querySelectorAll('.scq-opt[data-id]');
          for (var i = 0; i < o.length; i++) if (ids.indexOf(o[i].getAttribute('data-id')) < 0) ids.push(o[i].getAttribute('data-id'));
        });
        var idx = ids.indexOf(pre.sel);
        if (idx < 0) console.warn('[bridge] ' + id + ': selected option "' + pre.sel + '" is not on the screen');
        return [{ q: cfg.q[0], correct: pre.sel === v.S6.correctId, spec: { choices: idx < 0 ? [] : [idx] } }];
      }
    },
    /* multi choice — s6mcToggle / s6mcCheck */
    mc: {
      snap: function (id) {
        var v = V(id), sel = [];
        if (v.s6mcSelected) v.s6mcSelected.forEach(function (x) { sel.push(x); });
        return { count: v.s6mcAttempts, done: !!v.s6mcDone, sel: sel };
      },
      report: function (id, cfg, pre) {
        var v = V(id), ids = v.s6mcState.ids, right = v.s6mcState.correct;
        var ok = pre.sel.length === right.length && right.every(function (x) { return pre.sel.indexOf(x) >= 0; });
        return [{ q: cfg.q[0], correct: ok, spec: { choices: pre.sel.map(function (x) { return ids.indexOf(x); }).sort(function (a, b) { return a - b; }) } }];
      }
    },
    /* true / false rows, one check — s7Check. One Kata question per row. */
    tf: {
      snap: function (id) { var v = V(id); return { count: v.s7Attempts, done: !!v.s7Answered, sel: copy(v.s7Selections) }; },
      report: function (id, cfg, pre) {
        var v = V(id);
        return v.S7_ROWS.map(function (r, i) {
          return { q: cfg.q[i], correct: pre.sel[r] === v.S7.correct[r], spec: { value: pre.sel[r] === 'true' } };
        });
      }
    },
    /* lab with three yes / no rows, one check, one attempt — labCheck */
    lab: {
      snap: function (id) { var v = V(id); return { count: v.answered ? 1 : 0, done: !!v.answered, sel: copy(v.sel) }; },
      report: function (id, cfg, pre) {
        var v = V(id);
        return [1, 2, 3].map(function (k, i) {
          return { q: cfg.q[i], correct: pre.sel[k] === v.LAB.correct[k], spec: { value: pre.sel[k] === 'yes' } };
        });
      }
    },
    /* dropdowns — s5dqCheck. cfg.as: 'choice' (one menu), 'matching' (menu label -> value), 'performance' (steps) */
    dq: {
      snap: function (id) {
        var st = F(id).s5dqState();
        return { count: st.attempts, done: !!st.done, sel: st.selections ? copy(st.selections) : st.selection };
      },
      report: function (id, cfg, pre) {
        var v = V(id), right = v.S5DQ.correct, slots = v.S5DQ.slots;
        if (!slots) return [{ q: cfg.q[0], correct: pre.sel === right, spec: { choices: [pre.sel] } }];
        var ok = slots.every(function (n) { return pre.sel[n] === right[n]; });
        var spec = cfg.as === 'performance'
          ? { steps: slots.map(function (n) { return pre.sel[n]; }) }
          : { pairs: slots.map(function (n, i) { return { source: i, target: pre.sel[n] }; }) };
        return [{ q: cfg.q[0], correct: ok, spec: spec }];
      }
    },
    /* drag boards — check() / finish() */
    dnd: {
      snap: function (id) { var v = V(id); return { count: v.attempts, done: !!v.done, sel: copy(v.place), outcome: v.outcome }; },
      report: function (id, cfg, pre, post) {
        var v = V(id), targets = {}, pairs = [];
        v.CFG.targets.forEach(function (t) { targets[t.id] = plain(t); });
        v.CFG.items.forEach(function (it) {
          if (pre.sel[it.id] && pre.sel[it.id] !== 'source') pairs.push({ source: plain(it), target: targets[pre.sel[it.id]] });
        });
        var ok = v.CFG.items.every(function (it) { return pre.sel[it.id] === it.target; });
        return [{ q: cfg.q[0], correct: ok, spec: { pairs: pairs } }];
      }
    }
  };

  /* =====================================================================================
     Answer detection
     ===================================================================================== */
  var last = {};        /* screen id -> the snapshot after the previous event */
  var hist = {};        /* screen id -> the learner's SUBMITTED attempts, in order (selection of each) */
  var replaying = false;
  function snapOf(id) {
    var cfg = PQ[id];
    if (!cfg || !leaf(id)) return null;
    try { return FAMILY[cfg.kind].snap(id); } catch (e) { console.error('[bridge] snapshot ' + id, e); return null; }
  }
  function settle() {
    var id = C.current(), cfg = PQ[id];
    if (!cfg) return;
    var post = snapOf(id);
    if (!post) return;
    var pre = last[id];
    last[id] = post;
    if (!pre || !(post.count > pre.count)) return;
    if (replaying || (typeof resumeIsPainting === 'function' && resumeIsPainting())) return;
    (hist[id] = hist[id] || []).push(pre.sel);      /* the submitted attempt: what a resume replays */
    var rows;
    try { rows = FAMILY[cfg.kind].report(id, cfg, pre, post); } catch (e) { console.error('[bridge] report ' + id, e); return; }
    rows.forEach(function (r) {
      try { xapiAnswered(cfg.item, r.q, r.correct, post.done, r.spec); } catch (e) { console.error('[bridge] xapiAnswered ' + id, e); }
    });
    try { if (typeof flushResumeSave === 'function') flushResumeSave(); } catch (e) {}
    /* and once more a moment later: the question-series nav records this outcome on its own 400 ms tick */
    setTimeout(function () { try { if (typeof scheduleResumeSave === 'function') scheduleResumeSave(); } catch (e) {} }, 600);
  }
  var pending = false;
  function later() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; settle(); checkHints(); }, 0);
  }
  ['click', 'keydown', 'keyup', 'pointerup', 'touchend', 'change'].forEach(function (t) {
    window.addEventListener(t, later, true);
  });

  /* =====================================================================================
     Hints: the learner opened the hint of a question screen (its overlay lost .hidden).
     One `requested` per question through the layer's hints ledger. The "table" overlays re-show
     the data table and are not hints.
     ===================================================================================== */
  function hintOpen(id) {
    var open = false;
    roots(id).forEach(function (r) {
      var ov = r.querySelectorAll('[id$="-hint-overlay"]');
      for (var i = 0; i < ov.length; i++) {
        if (/table-hint-overlay$/.test(ov[i].id)) continue;
        if (!ov[i].classList.contains('hidden')) open = true;
      }
    });
    return open;
  }
  var hintWas = {};
  function checkHints() {
    var id = C.current(), cfg = PQ[id];
    if (!cfg) return;
    var open = hintOpen(id);
    if (open && !hintWas[id] && !(typeof resumeIsPainting === 'function' && resumeIsPainting())) {
      cfg.q.forEach(function (q) { try { xapiRequestedHint(cfg.item, q); } catch (e) { console.error('[bridge] hint ' + id, e); } });
    }
    hintWas[id] = open;
  }

  /* =====================================================================================
     Component result (guide 6.4). PART_RESULT = { units: [[ 'item/q', ... ], ...], need: n,
     stop: { after: 'sNN', units: k, need: m } }. A unit is right when all its questions are.
     ===================================================================================== */
  function unitRight(u) { return u.every(function (k) { return XAPI_Q_RESULTS[k] === true; }); }
  function rightIn(units) { return units.filter(unitRight).length; }
  function partResult(stopped) {
    var units = PR.units || [];
    if (!units.length) return { success: true };
    if (stopped) {
      var first = units.slice(0, PR.stop.units);
      return { success: false, score: { scaled: rightIn(first) / first.length } };
    }
    var right = rightIn(units);
    return { success: right >= PR.need, score: { scaled: right / units.length } };
  }
  window.xapiPartResult = partResult;

  var ended = false;
  /* The ended button stays shut (guide 6.5, painter rule 12), whatever tries to open it again: the
     leaves re-enable their Continue from their own code - the clip of s26 ending (or failing to load)
     a second time, a card flipped again - and none of that code can be edited. So the button itself
     is watched: once the component has ended, `disabled` is put back the moment it is removed. */
  var guarded = {};
  function keepShut(btn) {
    if (!btn || !btn.id || guarded[btn.id]) return;
    guarded[btn.id] = true;
    var shut = function () { if (!btn.disabled) { btn.disabled = true; btn.setAttribute('aria-disabled', 'true'); } };
    shut();
    new MutationObserver(shut).observe(btn, { attributes: true, attributeFilter: ['disabled'] });
  }
  function partFinish(btn, stopped) {
    if (ended) return;
    ended = true;
    settle();
    btn = btn || (XAPI_END_BTN && document.getElementById(XAPI_END_BTN)) || null;
    try { xapiEndComponent(partResult(stopped), btn); }
    catch (e) { console.error('[bridge] partFinish', e); }
    keepShut(btn);
    try { if (typeof flushResumeSave === 'function') flushResumeSave(); } catch (e) {}
  }
  window.partFinish = partFinish;

  /* One item spans the whole component in 06 / 07: its `completed` carries the component's result. */
  if (PR.itemIsPart) XAPI_ITEM_RESULT[PR.itemIsPart] = function () { return partResult(false); };

  /* =====================================================================================
     Engine callbacks
     ===================================================================================== */
  window.PLATFORM = {
    onLeafInit: function (id) { if (!todo[id]) last[id] = snapOf(id); hintWas[id] = false; },
    onShow: function (i, id, was) {
      if (typeof was === 'number' && was >= 0 && was !== i) { ytLeave(SCREENS[was]); clipLeave(SCREENS[was]); }
      currentScreen = i;
      if (!last[id] && !todo[id]) last[id] = snapOf(id);
      try { if (typeof repaintScreen === 'function') repaintScreen(i); } catch (e) { console.error('[bridge] repaint', e); }
      try { if (typeof xapiOnScreen === 'function') xapiOnScreen(i); } catch (e) { console.error('[bridge] xapiOnScreen', e); }
      try { if (typeof scheduleResumeSave === 'function') scheduleResumeSave(); } catch (e) {}
    },
    /* false = stay on this screen. The stop the screen promises ("3 of 4 to go on"), guide 6.4. */
    beforeAdvance: function (i, id) {
      settle();
      if (PR.stop && id === PR.stop.after && !DEV_NAV) {
        if (rightIn(PR.units.slice(0, PR.stop.units)) < PR.stop.need) {
          stopped = true;
          partFinish(document.getElementById(PR.stop.btn), true);
          return false;
        }
      }
      if (ended && (i === SCREENS.length - 1 || (stopped && PR.stop && id === PR.stop.after))) return false;
      return true;
    },
    onPartEnd: function (i, id) { partFinish(null, false); }
  };

  /* The closing screens of 06 / 07 keep an enabled "סיימתי" whose own handler does nothing
     (producer's END rule), so the engine never reports the end: the click itself does. */
  if (PE.click) {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#' + PE.btn);
      if (b && C.current() === SCREENS[SCREENS.length - 1]) partFinish(b, false);
    }, true);
  }

  /* =====================================================================================
     YouTube (guide 6.9). The leaves build their own players; the engine already listens to the
     players' postMessage state. The same messages feed xapiYouTubeState, on the item of the screen.
     ===================================================================================== */
  var ytTime = new WeakMap();
  /* One player object per YouTube frame, kept for the life of the page: xapiYouTubeState keeps its
     played / paused state ON the object it is handed. (Until 13.12.2026 a fresh object went in on every
     message, so the state was lost: `played` went out on every PLAYING and `paused` never - found on the
     live Kata rounds.) The object also remembers the screen it plays on: the engine pauses a clip when its
     screen is left, and that PAUSED message arrives when another screen is already the current one. */
  var ytPlayer = new WeakMap();
  var ytOpen = {};          /* screen id -> the player objects seen on it */
  function ytOf(src, id) {
    var p = ytPlayer.get(src);
    if (!p && PV[id]) {
      p = { screen: id, item: PV[id].item, getCurrentTime: function () { return ytTime.get(src) || 0; } };
      ytPlayer.set(src, p);
      (ytOpen[id] = ytOpen[id] || []).push(p);
    }
    return p;
  }
  /* Leaving a screen with a clip still playing: `paused` goes out now, before the item can close
     (guide 6.9). The player's own PAUSED message, which follows, then finds nothing open. */
  function ytLeave(id) {
    if (!ytOpen[id] || typeof xapiYouTubeState !== 'function' || !window.YT || !YT.PlayerState) return;
    ytOpen[id].forEach(function (p) {
      if (!p.__xapiPlaying) return;
      try { xapiYouTubeState({ data: YT.PlayerState.PAUSED, target: p }, p.item); } catch (x) { console.error('[bridge] youtube leave', x); }
    });
  }
  /* Content clips that are a plain <video> (PART_CLIP): the mark xapiWireVideos looks for, set before the
     loader calls it. The engine pauses a clip when its screen is left, but that `pause` event arrives after
     the next item has opened, so the leave reports it now, as for YouTube. */
  var PC = (typeof PART_CLIP !== 'undefined' && PART_CLIP) || {};
  Object.keys(PC).forEach(function (id) {
    var v = document.getElementById(PC[id].el);
    if (v) v.setAttribute('data-xapi-report', PC[id].item); else console.error('[bridge] no clip ' + PC[id].el);
  });
  function clipLeave(id) {
    var v = PC[id] && document.getElementById(PC[id].el);
    if (v && typeof v.__xapiLeave === 'function') v.__xapiLeave();
  }
  window.addEventListener('message', function (e) {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    var d = e.data;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { return; } }
    if (!d || typeof d !== 'object' || !e.source || !d.info) return;
    if (d.info && typeof d.info.currentTime === 'number') ytTime.set(e.source, d.info.currentTime);
    if (d.event !== 'onStateChange') return;
    if (typeof xapiYouTubeState !== 'function' || !window.YT) return;
    var p = ytOf(e.source, C.current());
    if (!p) return;
    /* a clip does not start on a screen that is not shown: a PLAYING for another screen is the engine's own business */
    if (p.screen !== C.current() && d.info === YT.PlayerState.PLAYING) return;
    try { xapiYouTubeState({ data: d.info, target: p }, p.item); } catch (x) { console.error('[bridge] youtube', x); }
  });

  /* =====================================================================================
     Resume (guide 8, hardening doc 6). One document per component; the layer owns reading,
     writing and the restore sequence. This part says WHAT is saved and how a screen comes back.

     A question screen comes back by REPLAY: the learner's submitted attempts are fed to the
     screen's own select / check functions, so marks, locks, hint button, button label and the
     feedback popup are exactly what the unit itself produces (painter rules 1-9 hold by
     construction; only submitted state is restored, rule 10). A leaf is initialised on first
     entry, so its replay happens the first time it is shown after a restore (rule 11: every
     navigation), inside restoreScreenUI, where the layer keeps statements silent.

     Gates that open without a check are saved as values (PART_GATE in part.js):
       flip  - which cards were revealed (s4)            -> revealed again, Continue opens
       yt    - the clip was watched to the end           -> the leaf's own finish function
       lab   - the lab was completed (s13, s14)          -> Continue opens; the animation is not replayed
     ===================================================================================== */
  var PG = (typeof PART_GATE !== 'undefined' && PART_GATE) || {};
  var gates = {};       /* screen id -> saved gate value */
  var todo = {};        /* screen id -> true: saved state not yet put back on the screen */
  var stashed = false, stopped = false;
  var NAV_KEY = (function () {
    var m = document.querySelector('meta[name="unit-build"]');
    return 'methodica-ar-science-solids-uses-01_progress_' + ((m && m.content) || '') + (/[?&]qa=1\b/.test(location.search) ? '_qa' : '');
  })();

  /* The page has just opened and every question is empty, so the outcomes an earlier visit in this tab left for the
     question-series nav are dropped: they showed answered questions and let the learner jump past empty ones
     (MOE, Monday, 31.12.2026). A restore writes its own below. */
  try { window.sessionStorage.removeItem(NAV_KEY); } catch (e) {}

  var GATE = {
    flip: {
      read: function (id) { return V(id).frcRevealed.slice(); },
      open: function (id, val) { var v = V(id); val.forEach(function (on, i) { if (on) v.frcRevealed[i] = true; }); F(id).frcCheckUnlock(); },
      isOpen: function (val) { return !!val && val.some(Boolean); }
    },
    yt: {
      read: function (id) { return !!V(id)[id + 'Done']; },
      open: function (id) { F(id)[id + 'Finish'](); },
      isOpen: function (val) { return val === true; }
    },
    lab: {
      read: function (id) { return !!V(id).labState.done; },
      open: function (id) {
        var v = V(id);
        v.labState.done = true; v.labState.tests = v.labState.tests.map(function () { return true; });
        roots(id).forEach(function (r) { var b = r.querySelector('.btn-continue'); if (b) b.disabled = false; });
      },
      isOpen: function (val) { return val === true; }
    }
  };
  function readGate(id) {
    if (!PG[id] || !leaf(id) || todo[id]) return gates[id];
    try { return GATE[PG[id]].read(id); } catch (e) { console.error('[bridge] gate ' + id, e); return gates[id]; }
  }

  var REPLAY = {
    sc: function (id, h) { var f = F(id); h.forEach(function (sel) { f.s6Select(sel); f.s6Check(); }); },
    mc: function (id, h) {
      var f = F(id), v = V(id);
      h.forEach(function (sel) {
        v.s6mcState.ids.forEach(function (x) { if (v.s6mcSelected.has(x) !== (sel.indexOf(x) >= 0)) f.s6mcToggle(x); });
        f.s6mcCheck();
      });
    },
    tf: function (id, h) {
      var f = F(id), v = V(id);
      h.forEach(function (sel) { v.S7_ROWS.forEach(function (r) { f.s7Toggle(r, sel[r]); }); f.s7Check(); });
    },
    dq: function (id, h) {
      var f = F(id), slots = V(id).S5DQ.slots;
      h.forEach(function (sel) {
        if (slots) slots.forEach(function (n) { f.s5dqSelect(n, sel[n]); }); else f.s5dqSelect(sel);
        f.s5dqCheck();
      });
    },
    dnd: function (id, h) { var f = F(id); h.forEach(function (p) { f.setBoard(p); f.render(); f.check(); }); },
    /* The lab's three questions appear one by one as the learner works the experiment. The answers
       come back and the check is replayed; the experiment's animation is not. */
    lab: function (id, h) {
      var f = F(id), v = V(id), sel = h[0];
      [1, 2, 3].forEach(function (k) {
        v.phase = 'q' + k; f.showQ(k);
        var b = v.$('lab-q' + k).querySelector('button[data-v="' + sel[k] + '"]');
        if (b) b.click();
      });
      v.phase = 'check'; f.labCheck();
    }
  };

  function putBack(id) {
    if (!todo[id] || !leaf(id)) return;
    todo[id] = false;
    replaying = true;
    try {
      var cfg = PQ[id], h = hist[id];
      if (cfg && h && h.length) {
        REPLAY[cfg.kind](id, h);
        var now = snapOf(id);
        if (!now || now.count !== h.length) console.warn('[bridge] replay of ' + id + ': ' + h.length + ' attempts saved, ' + (now && now.count) + ' on screen');
      }
      if (PG[id] && GATE[PG[id]].isOpen(gates[id])) GATE[PG[id]].open(id, gates[id]);
    } catch (e) { console.error('[bridge] put back ' + id, e); }
    replaying = false;
    last[id] = snapOf(id);
    hintWas[id] = hintOpen(id);
  }

  window.capturePartPayload = function () {
    var g = {};
    Object.keys(PG).forEach(function (id) { var val = readGate(id); if (val !== undefined) g[id] = val; });
    var nav = null;
    try { nav = JSON.parse(window.sessionStorage.getItem(NAV_KEY) || 'null'); } catch (e) {}
    return { currentScreen: currentScreen, qResults: copy(XAPI_Q_RESULTS), hist: JSON.parse(JSON.stringify(hist)), gates: g, nav: nav, stopped: stopped };
  };
  /* Called twice by the restore (before and after its goTo): the stash is taken once. */
  window.applyResumeVars = function (st) {
    if (!st || stashed) return;
    stashed = true;
    if (st.qResults) Object.keys(st.qResults).forEach(function (k) { XAPI_Q_RESULTS[k] = st.qResults[k]; });
    hist = st.hist ? JSON.parse(JSON.stringify(st.hist)) : {};
    gates = st.gates || {};
    stopped = !!st.stopped;
    SCREENS.forEach(function (id) { if ((hist[id] && hist[id].length) || gates[id] !== undefined) todo[id] = true; });
    /* The question-series nav reads other screens' outcomes from sessionStorage, which a new device does not have.
       Only questions whose attempts come back: a document saved before 31.12.2026 may hold outcomes of an earlier visit. */
    try {
      var nav = {};
      Object.keys(st.nav || {}).forEach(function (id) { if (hist[id] && hist[id].length) nav[id] = st.nav[id]; });
      window.sessionStorage.setItem(NAV_KEY, JSON.stringify(nav));
    } catch (e) {}
  };
  window.applyResumeDom = function () {};
  window.restoreScreenUI = function (n) {
    var id = SCREENS[n];
    if (!id) return;
    putBack(id);
    try { if (typeof xapiComponentEnded === 'function' && xapiComponentEnded()) ended = true; } catch (e) {}
    if (ended && stopped && PR.stop && id === PR.stop.after) keepShut(document.getElementById(PR.stop.btn));
    if (ended && !stopped && id === SCREENS[SCREENS.length - 1] && XAPI_END_BTN) keepShut(document.getElementById(XAPI_END_BTN));
  };
  window.resetScreenState = function () {};

  /* A gate that opens by itself (the clip ends, the lab's last animation finishes) is saved at once:
     nothing else would write before the learner leaves. Looked at once a second on gate screens only. */
  var gateSeen = {};
  setInterval(function () {
    var id = C.current();
    if (!PG[id] || !leaf(id) || todo[id]) return;
    var val;
    try { val = JSON.stringify(GATE[PG[id]].read(id)); } catch (e) { return; }
    if (gateSeen[id] !== undefined && gateSeen[id] !== val) { try { if (typeof flushResumeSave === 'function') flushResumeSave(); } catch (e) {} }
    gateSeen[id] = val;
  }, 1000);

  /* Dev only: ?dev=1 without a registration (10-identity.js DEV_NAV). */
  window.__bridge = { settle: settle, partResult: partResult, snapOf: snapOf, families: Object.keys(FAMILY), hist: function () { return hist; }, todo: function () { return todo; } };
})();
