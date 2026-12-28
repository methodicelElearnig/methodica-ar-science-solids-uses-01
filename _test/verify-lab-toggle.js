/* verify-lab-toggle.js - s8 and s9 of component 01 both build a feedback button with the id lab-toggle.
 * After a wrong s8 AND a wrong s9, the button of each screen must carry its text and switch the view.
 * Until 28.12.2026 s9 looked the button up in the whole page, found the one of s8 and left its own empty and dead. */
'use strict';
const lib = require('./lib.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const T = lib.reporter('verify-lab-toggle');
  const srv = await lib.startServer();
  const browser = await lib.launch();
  try {
    const P = lib.loadPart('01');
    const page = await lib.openPart(browser, 'http://127.0.0.1:' + srv.address().port, '01');
    /* the popups stand outside their screens; the button in question is the one the learner sees */
    const act = click => page.evaluate(c => {
      const b = [...document.querySelectorAll('.popup-actions .popup-action')].filter(x => x.offsetParent !== null);
      if (b.length !== 1) return null;
      if (c) b[0].click();
      return b[0].textContent.trim();
    }, click);
    const button = () => act(false);
    for (const id of ['s8', 's9']) {
      await page.evaluate(i => window.__T.go(i), P.cfg.PART_SCREENS.indexOf(id));
      T.ok((await page.evaluate(() => window.__T.cur())) === id, id + ': the screen did not open');
      await page.evaluate(() => window.__T.attempt('lab', 'wrong', 0));
      await sleep(1200);
      const before = await button();
      T.ok(!!before, id + ': the feedback button is ' + (before === null ? 'missing' : 'empty'));
      await act(true);
      await sleep(200);
      const after = await button();
      T.ok(!!after && after !== before, id + ': a click on the feedback button changed nothing (' + before + ' -> ' + after + ')');
      await act(true);
      await sleep(200);
      T.ok((await button()) === before, id + ': the second click did not return to the first view');
    }
    T.ok(page.__errors.length === 0, 'page errors: ' + page.__errors.join(' || '));
  } finally { await browser.close(); srv.close(); }
  process.exit(T.done());
})().catch(e => { console.error(e); process.exit(1); });
