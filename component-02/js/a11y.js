/* ═══════════════════════════════════════════════════════════
   a11y.js — shared keyboard / screen-reader behaviour for the
   catalog pages (added 2026-10-13, producer-approved; findings
   from the QA audit, WCAG 2.1 AA 2.1.1 / 2.4.3 / 4.1.3).

   Source of truth: tools/a11y/a11y.js. Pages carry a copy in
   js/a11y.js — edit here, then run tools/a11y/sync-a11y.js.

   Page-independent on purpose: it observes the DOM that every
   page already produces and adds no state of its own.

   1. Feedback popups (.scq-popup) are polite live regions, as in
      the DropdownQuestion markup contract (role="status"
      aria-live="polite"), so a feedback message is announced.
   2. Dialogs (hint overlay, image-zoom modal): when one opens,
      focus moves to its close/back button; when it closes, focus
      returns to the control that opened it. NO focus trap, no
      Tab interception, no inert (720-templates → _global-
      components.md → Long-feedback variant: "No keyboard trap").
   3. Radio groups ([role=radiogroup]): one Tab stop (roving
      tabindex) and ArrowUp / ArrowDown / Home / End move focus
      between the options. Selection stays on Enter / Space /
      click — moving focus never answers a question. ArrowLeft and
      ArrowRight keep their 720 meaning (screen navigation).
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── 1. Feedback popups are live regions ───────────────── */
  document.querySelectorAll('.scq-popup').forEach(function (p) {
    if (!p.hasAttribute('role'))      p.setAttribute('role', 'status');
    if (!p.hasAttribute('aria-live')) p.setAttribute('aria-live', 'polite');
  });

  /* ── 2. Dialog focus: move in on open, restore on close ── */
  var lastTrigger = null;
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('button, [role="button"], a');
    if (t) lastTrigger = t;
  }, true);

  function isShown(el) { return !el.classList.contains('hidden') && el.getBoundingClientRect().width > 0; }
  function focusable(el) { return el && el.isConnected && !el.disabled && el.getBoundingClientRect().width > 0; }

  var DIALOGS = '.scq-hint-overlay, .img-zoom-modal';
  document.querySelectorAll(DIALOGS).forEach(function (dlg) {
    var opener = null;
    var wasShown = !dlg.classList.contains('hidden');
    new MutationObserver(function () {
      var nowShown = !dlg.classList.contains('hidden');
      if (nowShown === wasShown) return;
      wasShown = nowShown;
      if (nowShown) {
        var active = document.activeElement;
        opener = (active && active !== document.body && !dlg.contains(active)) ? active : lastTrigger;
        var target = dlg.querySelector('.scq-hint-close, .img-zoom-close-btn, [data-zoom-close]:is(button), button');
        if (target) setTimeout(function () { if (focusable(target)) target.focus(); }, 0);
      } else {
        var back = opener; opener = null;
        if (back) setTimeout(function () { if (focusable(back)) back.focus(); }, 0);
      }
    }).observe(dlg, { attributes: true, attributeFilter: ['class'] });
  });

  /* ── 3. Radio groups: roving tabindex + arrow keys ─────── */
  function options(group) {
    return Array.prototype.filter.call(group.querySelectorAll('[role="radio"]'), function (r) {
      return !r.disabled && r.getAttribute('aria-disabled') !== 'true';
    });
  }
  function rove(group, preferred) {
    var items = options(group);
    if (!items.length) return;
    var active = preferred && items.indexOf(preferred) > -1 ? preferred
      : items.filter(function (r) { return r.getAttribute('aria-checked') === 'true'; })[0] || items[0];
    items.forEach(function (r) { r.setAttribute('tabindex', r === active ? '0' : '-1'); });
  }
  var groups = document.querySelectorAll('[role="radiogroup"]');
  groups.forEach(function (g) {
    rove(g);
    new MutationObserver(function () { rove(g, document.activeElement); })
      .observe(g, { subtree: true, attributes: true, attributeFilter: ['aria-checked', 'disabled', 'aria-disabled'] });
  });
  document.addEventListener('focusin', function (e) {
    var r = e.target.closest && e.target.closest('[role="radio"]');
    var g = r && r.closest('[role="radiogroup"]');
    if (g) rove(g, r);
  });
  document.addEventListener('keydown', function (e) {
    var r = e.target.closest && e.target.closest('[role="radio"]');
    var g = r && r.closest('[role="radiogroup"]');
    if (!g || e.altKey || e.ctrlKey || e.metaKey) return;
    var items = options(g), i = items.indexOf(r), n = items.length, next = -1;
    if (i < 0 || !n) return;
    if (e.key === 'ArrowDown') next = (i + 1) % n;
    else if (e.key === 'ArrowUp') next = (i - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    rove(g, items[next]);
    items[next].focus();
  });
})();
