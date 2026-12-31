/* verify-nav.js — the question-series nav ("question 1 … N") always agrees with the questions on screen.
 *   node _test/verify-nav.js
 * 02, 03, 05: answer some questions, open the page again in the same tab, look at the bar.
 *   refresh - no reporting library: the questions come back empty, so the bar must be empty too;
 *   fresh   - reporting, a new launch with no saved state: the same;
 *   resume  - reporting, the same launch: the answers come back, so the bar must show them;
 *   mixed   - reporting, the saved document holds outcomes of questions with no attempts (saved before the fix): dropped.
 * MOE, Monday 13876639974, 31.12.2026. */
'use strict';
const lib = require('./lib');
const SERIES = { '02': ['s21', 's22', 's23', 's24', 's25'], '03': ['s29', 's30', 's31', 's32'], '05': ['s43', 's44', 's45', 's46'] };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const T = lib.reporter('verify-nav');

async function one(browser, base, part, mode) {
  const P = lib.loadPart(part), screens = P.cfg.PART_SCREENS, S = SERIES[part], done = S.slice(0, 3), tag = `${part} ${mode}`;
  const page = await lib.openPart(browser, base, part, mode === 'refresh' ? { noLib: true } : { reg: 'NAV' + part + mode });
  for (const id of done) {
    await page.evaluate(n => window.__T.go(n), screens.indexOf(id));
    const r = await page.evaluate(k => window.__T.attempt(k, 'right', 0), P.cfg.PART_Q[id].kind);
    T.ok(r === 'ok', `${tag}: ${id} was not answered (${r})`);
    await sleep(1200);
  }
  await sleep(1500);                                   /* the bar's own tick, then the debounced save */
  if (mode !== 'refresh') await page.evaluate((m, ids) => {
    Object.keys(sessionStorage).filter(k => /^__test_state/.test(k)).forEach(k => {
      if (m === 'fresh') return sessionStorage.removeItem(k);
      if (m === 'mixed') { const d = JSON.parse(sessionStorage.getItem(k)); if (d && d.payload) { ids.slice(1).forEach(id => { delete d.payload.hist[id]; }); sessionStorage.setItem(k, JSON.stringify(d)); } }
    });
  }, mode, done);
  /* leave through a blank page: the closing save of the old page must not write the state back */
  const keep = mode === 'refresh' ? null : await page.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).filter(k => /^__test_state/.test(k)).map(k => [k, sessionStorage.getItem(k)])));
  if (keep) await page.evaluateOnNewDocument(st => {
    if (sessionStorage.getItem('__navset')) return;
    sessionStorage.setItem('__navset', '1');
    Object.keys(sessionStorage).filter(k => /^__test_state/.test(k)).forEach(k => sessionStorage.removeItem(k));
    Object.keys(st).forEach(k => sessionStorage.setItem(k, st[k]));
  }, keep);
  await lib.reload(page);
  await sleep(900);                                    /* the restored screen records its outcome on the bar's 400 ms tick */
  const at = mode === 'resume' ? S[3] : S[0];
  await page.evaluate(n => window.__T.go(n), screens.indexOf(at));
  await sleep(900);
  const bar = await page.evaluate(() => [...document.querySelectorAll('.screen.active .progress-question__item')].map(e =>
    ((e.querySelector('.progress-question__icon').className.match(/icon--([\w-]+)/) || [])[1] || 'empty') + (e.getAttribute('role') === 'button' ? '*' : '')));
  const want = S.map((id, i) => mode === 'resume' ? (i < 3 ? 'correct*' : i === 3 ? 'current' : 'empty') : mode === 'mixed' ? (i ? 'empty' : 'correct') : (i ? 'empty' : 'current'));
  T.eq(bar, want, `${tag}: the bar on ${at} (* = can be clicked)`);
  T.ok(page.__errors.length === 0, `${tag}: page errors: ${page.__errors.join(' || ')}`);
  await page.__ctx.close();
}

(async () => {
  const srv = await lib.startServer(), base = 'http://127.0.0.1:' + srv.address().port, browser = await lib.launch();
  try {
    for (const part of Object.keys(SERIES)) await Promise.all(['refresh', 'fresh', 'resume', 'mixed'].map(m => one(browser, base, part, m)));
  } finally { await browser.close(); srv.close(); }
  process.exit(T.done());
})().catch(e => { console.error(e); process.exit(1); });
