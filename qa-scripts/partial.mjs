import { open, fr, cur } from './lib.mjs';
import { answer, cont, drag, resolved } from './solve.mjs';
import { fp, diff } from './statelib.mjs';
const log = (ok, msg, extra) => console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '\n     ' + extra : ''));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wrongOpt = async f => f.evaluate(() => { const c = S6.correctId; return [...document.querySelectorAll('.scq-opt')].map(o => o.dataset.id).find(x => x !== c); });
const cases = {
  s29: async (p, f) => { const w = await wrongOpt(f); await f.click('.scq-opt[data-id="' + w + '"]'); await f.click('.btn-continue:visible'); await sleep(900); },   // 1st wrong attempt: retry popup, attempts=1
  s24: async (p, f) => { await f.click('#s6-hint'); await sleep(700); },                                   // hint overlay OPEN
  s30: async (p, f) => { await f.click('#s6-hint'); await sleep(600); await f.click('.scq-hint-close:visible'); await sleep(500); const w = await wrongOpt(f); await f.click('.scq-opt[data-id="' + w + '"]'); },   // hint used + selection w/o check
  s17: async (p, f) => { await f.click('.scq-opt[data-id="o3"]'); await f.click('.btn-continue:visible'); await sleep(900); },   // mc wrong attempt 1
  s35: async (p, f) => { await f.click('.scq-opt[data-id="o1"]'); await f.click('.scq-opt[data-id="o5"]'); },   // mc partial selection
  s18: async (p, f) => { await f.click('#s5dq-btn-1'); await sleep(200); await f.evaluate(() => [...document.querySelectorAll('.dq-option')].find(o => o.offsetParent).focus()); await p.keyboard.press('Enter'); await sleep(300); },   // one slot filled
  s52: async (p, f) => { for (const s of [1, 2]) { await f.click('#s5dq-btn-' + s); await sleep(200); await f.evaluate(() => [...document.querySelectorAll('.dq-option')].find(o => o.offsetParent).focus()); await p.keyboard.press('Enter'); await sleep(300); } },
  s4: async (p, f) => { for (const c of (await f.locator('.frc-card').all()).slice(0, 2)) { await c.click(); await sleep(400); } },
  s6: async (p, f) => { await drag(p, f, '#s6-d-shape', '#s6-t-shape'); await drag(p, f, '#s6-d-flow', '#s6-t-vol'); },
  s12: async (p, f) => { await drag(p, f, '#s12-d-n1', '#s12-t-need'); await drag(p, f, '#s12-d-x1', '#s12-t-need'); await drag(p, f, '#s12-d-n2', '#s12-t-need'); },
  s13: async (p, f) => { await drag(p, f, '#obj', '#st-plate'); await sleep(2500); await drag(p, f, '#obj', '#st-upper'); await sleep(2500); },
  s8: async (p, f) => { await drag(p, f, '#lab-obj', '#lab-z1'); await sleep(1500); await f.click('#lab-q1 button[data-v="no"]'); await sleep(700); await drag(p, f, '#lab-obj', '#lab-z2'); await sleep(1500); },
  s21: async (p, f) => { await f.click('[onclick="s7Toggle(1,\'true\')"]'); await f.click('[onclick="s7Toggle(2,\'true\')"]'); },
  s15: async (p, f) => { await f.click('.vid-ph-play'); await sleep(300); }
};
for (const id of (process.argv[2] ? process.argv[2].split(',') : Object.keys(cases))) {
  const { b, p } = await open('?qa=1');
  await p.evaluate(id => lomdaUnit._go(id), id); await p.waitForTimeout(1200);
  const f = fr(p, id);
  try { await cases[id](p, f); } catch (e) { console.log(id, 'SETUP-ERR', e.message.slice(0, 120)); await b.close(); continue; }
  await p.waitForTimeout(600);
  const before = await fp(f);
  await p.reload(); await p.waitForTimeout(500); await p.evaluate(() => lomdaUnit.frames[lomdaUnit._S().pos]._ready); await p.waitForTimeout(300);
  const d = diff(before, await fp(fr(p, id)));
  log(d.length === 0, 'T4 mid-state refresh ' + id, d.slice(0, 4).join(' ;; ') + ' warnings=' + JSON.stringify(await p.evaluate(() => window.__warnings)));
  await b.close();
}
