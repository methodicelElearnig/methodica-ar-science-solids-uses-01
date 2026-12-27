#!/usr/bin/env node
/* resume-flow.js — a learner leaves in the middle and comes back, on the same tab and on ANOTHER
 * DEVICE. Real Chrome against the library stand-in. Never shipped.
 *
 *   set NODE_PATH=%LOCALAPPDATA%\lomda-test-tf\node_modules
 *   node _test/resume-flow.js [part ...]
 *
 * Per component:
 *   1. device A answers every question screen by a fixed pattern - right / one wrong attempt and
 *      leave it open / right / wrong to the end - opens every gate, and stops on a middle screen;
 *   2. the same tab is reloaded: same screen, and not one answered / requested / completed more;
 *   3. device B is a NEW browser context that gets only the State document (no sessionStorage of
 *      device A: no statement log, no question-series nav, no mirror of anything). It must land on
 *      the saved screen; every question screen must show the attempts, the resolved / open state
 *      and the button label device A left; every gate must be open; nothing may be re-sent;
 *   4. device B finishes: the open questions are answered right and the last button is clicked.
 *      The component result must be the one the rules below give for A's and B's answers together,
 *      which proves the results crossed devices;
 *   5. device C gets the ended document: the end button is disabled and a click sends nothing.
 * The pass rules are WRITTEN HERE (RULES), not read from part.js.
 */
'use strict';
const lib = require('./lib');

const RULES = {   /* units are screens; a unit is right when the screen (all its rows) is */
  '01': { questions: { s6: 1, s8: 3, s9: 3, s10: 1, s11: 1, s12: 1, s17: 1, s18: 1 }, needQuestions: 8 },
  '02': { units: [['s21'], ['s22'], ['s23'], ['s24'], ['s25']], need: 4 },
  '03': { units: [['s29'], ['s30'], ['s31'], ['s32'], ['s34'], ['s35', 's36']], first: 4, firstNeed: 3, restAll: true },
  '04': { units: [['s40']], need: 1 },
  '05': { units: [['s43'], ['s44'], ['s45'], ['s46']], need: 3 },
  '06': { units: [['s50'], ['s51'], ['s52'], ['s53']], need: 3 },
  '07': { units: [['s59'], ['s60'], ['s61']], need: 2 }
};
const MAX = {
  s6: 1, s8: 1, s9: 1, s10: 2, s11: 2, s12: 1, s17: 2, s18: 2, s21: 1, s22: 1, s23: 2, s24: 2, s25: 1,
  s29: 2, s30: 2, s31: 2, s32: 2, s34: 2, s35: 2, s36: 2, s40: 1, s43: 2, s44: 1, s45: 2, s46: 1,
  s50: 2, s51: 2, s52: 2, s53: 2, s59: 2, s60: 2, s61: 2
};
const GUARD = 1150;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 0.0011;

function expectResult(part, right) {            /* right: { screen: bool } final outcome per question screen */
  const R = RULES[part];
  if (R.questions) {
    let ok = 0, all = 0;
    Object.keys(R.questions).forEach(s => { all += R.questions[s]; if (right[s]) ok += R.questions[s]; });
    return { success: ok >= R.needQuestions, scaled: ok / all };
  }
  const unitRight = u => u.every(s => right[s]);
  const n = R.units.filter(unitRight).length;
  if (R.first) return { success: R.units.slice(0, R.first).filter(unitRight).length >= R.firstNeed && R.units.slice(R.first).every(unitRight), scaled: n / R.units.length };
  return { success: n >= R.need, scaled: n / R.units.length };
}

const T = lib.reporter('resume-flow');
const E = (page, fn, ...a) => page.evaluate(fn, ...a);
const verbs = log => log.filter(s => s.verb !== 'initialized').map(s => s.verb + ' ' + s.id.split('/').slice(-2).join('/'));

(async () => {
  const only = process.argv.slice(2).filter(a => /^\d\d$/.test(a));
  const parts = only.length ? only : lib.PARTS;
  const srv = await lib.startServer();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await lib.launch();
  try {
    for (const part of parts) {
      const P = lib.loadPart(part), cfg = P.cfg, screens = cfg.PART_SCREENS;
      const qScreens = screens.filter(s => cfg.PART_Q[s]);
      const plan = {}, right = {}, saved = {};
      const pattern = ['right', 'open', 'right', 'wrong'];
      qScreens.forEach((s, i) => { let p = pattern[i % 4]; if (p === 'open' && MAX[s] < 2) p = 'right'; plan[s] = p; });

      /* ---- 1. device A ---- */
      const A = await lib.openPart(browser, base, part, { reg: 'RF' + part });
      for (let i = 0; i < screens.length; i++) {
        const id = screens[i];
        await E(A, n => window.__T.go(n), i);
        if (cfg.PART_Q[id]) {
          const kind = cfg.PART_Q[id].kind, p = plan[id];
          if (p === 'right') { await E(A, k => window.__T.attempt(k, 'right', 0), kind); right[id] = true; }
          else if (p === 'open') { await E(A, k => window.__T.attempt(k, 'wrong', 0), kind); }
          else { for (let n = 0; n < MAX[id]; n++) { if (n) await sleep(GUARD); await E(A, (k, nn) => window.__T.attempt(k, 'wrong', nn), kind, n); } right[id] = false; }
          saved[id] = await E(A, sid => ({ snap: window.__bridge.snapOf(sid), fwd: window.__T.fwdState() }), id);
          T.ok(saved[id].snap.done === (p !== 'open'), `${part} ${id} device A: plan "${p}" but done=${saved[id].snap.done} after ${saved[id].snap.count} attempt(s)`);
        } else if (cfg.PART_GATE[id]) {
          await E(A, k => window.__T.openGate(k), cfg.PART_GATE[id]);
          await sleep(1200);                               /* a gate that opens by itself is saved within a second */
        }
      }
      const mid = Math.max(1, screens.indexOf(qScreens[Math.floor(qScreens.length / 2)]));
      await E(A, n => window.__T.go(n), mid);
      await sleep(1300);                                   /* debounced save + the nav's own tick */
      const docA = await E(A, () => window.__state());
      const logA = await E(A, () => window.__T.stmts());
      T.ok(docA && docA.payload && docA.payload.currentScreen === mid, `${part}: the saved document is on screen ${docA && docA.payload && docA.payload.currentScreen}, expected ${mid}`);
      T.ok(A.__errors.length === 0, `${part} device A: page errors: ${A.__errors.join(' || ')}`);

      /* ---- 2. same tab, reload ---- */
      await lib.reload(A);
      await sleep(300);
      const logA2 = await E(A, () => window.__T.stmts());
      T.ok((await E(A, () => window.__T.idx())) === mid, `${part} reload: landed on ${await E(A, () => window.__T.cur())}, expected screen index ${mid}`);
      T.eq(verbs(logA2), verbs(logA), `${part} reload: statements other than initialized changed`);
      await A.__ctx.close();

      /* ---- 3. device B: a new context with the document only ---- */
      const B = await lib.openPart(browser, base, part, { reg: 'RF' + part, seedState: docA });
      await sleep(300);
      T.ok((await E(B, () => window.__T.idx())) === mid, `${part} device B: landed on ${await E(B, () => window.__T.cur())}, expected screen index ${mid}`);
      let logB = await E(B, () => window.__T.stmts());
      T.ok(logB.length === 2 && logB.every(s => s.verb === 'initialized'), `${part} device B: boot log is ${logB.map(s => s.verb + ' ' + s.type).join(', ')}; expected the component and the landing item initialized`);
      for (let i = 0; i < screens.length; i++) {
        const id = screens[i];
        if (!cfg.PART_Q[id] && !cfg.PART_GATE[id]) continue;
        await E(B, n => window.__T.go(n), i);
        if (cfg.PART_Q[id]) {
          const now = await E(B, sid => ({ snap: window.__bridge.snapOf(sid), fwd: window.__T.fwdState() }), id);
          T.ok(now.snap.count === saved[id].snap.count && now.snap.done === saved[id].snap.done,
            `${part} ${id} device B: attempts ${now.snap.count} done ${now.snap.done}; device A left attempts ${saved[id].snap.count} done ${saved[id].snap.done}`);
          T.ok(now.fwd.label === saved[id].fwd.label && now.fwd.disabled === saved[id].fwd.disabled,
            `${part} ${id} device B: button "${now.fwd.label}" disabled ${now.fwd.disabled}; device A left "${saved[id].fwd.label}" disabled ${saved[id].fwd.disabled}`);
        } else {
          const f = await E(B, () => window.__T.fwdState());
          T.ok(f.disabled === false, `${part} ${id} device B: the gate (${cfg.PART_GATE[id]}) is shut again`);
        }
      }
      await sleep(900);
      logB = await E(B, () => window.__T.stmts());
      T.eq(verbs(logB), [], `${part} device B: visiting the restored screens sent statements`);

      /* ---- 4. device B finishes ---- */
      let answeredB = 0;
      for (const id of qScreens) {
        if (plan[id] !== 'open') continue;
        await E(B, n => window.__T.go(n), screens.indexOf(id));
        await sleep(GUARD);
        const r = await E(B, k => window.__T.attempt(k, 'right', 0), cfg.PART_Q[id].kind);
        T.ok(r === 'ok', `${part} ${id} device B: could not answer the open question (${r})`);
        right[id] = true; answeredB += cfg.PART_Q[id].q.length;
      }
      await E(B, n => window.__T.go(n), screens.length - 1);
      if (cfg.PART_GATE[screens[screens.length - 1]]) await E(B, k => window.__T.openGate(k), cfg.PART_GATE[screens[screens.length - 1]]);
      await sleep(GUARD);
      await E(B, () => window.__T.clickFwd());
      await sleep(1300);
      logB = await E(B, () => window.__T.stmts());
      const comp = logB.filter(s => s.verb === 'completed' && s.type === 'onlinelesson');
      const exp = expectResult(part, right);
      T.ok(comp.length === 1 && comp[0].success === exp.success && near(comp[0].scaled, exp.scaled),
        `${part} device B end: component ${JSON.stringify(comp.map(c => [c.success, c.scaled]))}, expected success ${exp.success} scaled ${Math.round(exp.scaled * 1000) / 1000} (answers of both devices)`);
      T.ok(logB.filter(s => /^answered/.test(s.verb)).length === answeredB, `${part} device B end: ${logB.filter(s => /^answered/.test(s.verb)).length} answered statements, expected ${answeredB}`);
      T.ok((await E(B, () => window.__T.fwdState())).disabled === true, `${part} device B end: the end button is not disabled`);
      const docB = await E(B, () => window.__state());
      T.ok(B.__errors.length === 0, `${part} device B: page errors: ${B.__errors.join(' || ')}`);
      await B.__ctx.close();

      /* ---- 5. device C: the component has ended ---- */
      const Cp = await lib.openPart(browser, base, part, { reg: 'RF' + part, seedState: docB });
      await sleep(300);
      const fC = await E(Cp, () => window.__T.fwdState());
      T.ok((await E(Cp, () => window.__T.idx())) === screens.length - 1 && fC.disabled === true, `${part} device C: on screen ${await E(Cp, () => window.__T.cur())}, end button disabled ${fC.disabled}`);
      await E(Cp, () => { const b = document.querySelector('.screen.active .btn-continue'); b.disabled = false; b.click(); });
      await sleep(400);
      T.eq(verbs(await E(Cp, () => window.__T.stmts())), [], `${part} device C: a click on the ended button sent statements`);
      await Cp.__ctx.close();
    }
  } catch (e) {
    T.ok(false, 'suite crashed: ' + (e && e.stack || e));
  } finally {
    await browser.close(); srv.close();
  }
  process.exit(T.done());
})();
