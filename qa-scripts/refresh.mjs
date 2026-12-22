import { open, fr, cur } from './lib.mjs';
import { answer, cont, back, resolved, sleep } from './solve.mjs';
import { fp, diff } from './statelib.mjs';
const log = (ok, msg, extra) => console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '\n     ' + extra : ''));
const { b, p } = await open('?qa=1');
const WRONG = ['s6', 's12', 's17', 's21', 's23', 's30', 's44', 's46'];   // wrong answers on drag, mc, tf, scq, dq screens
const fps = {}, order = [];
let guard = 0;
while (guard++ < 60) {
  const id = await cur(p);
  if (id === 's36') break;
  if (id === 's28' || await p.evaluate(() => false)) { /* continue */ }
  await answer(p, id, !WRONG.includes(id));
  fps[id] = await fp(fr(p, id)); order.push(id);
  await cont(p);
  if (id === 's20' && false) break;
}
const before = await p.evaluate(() => lomdaUnit.getState());
console.log('before refresh: pos', before.position, 'results', JSON.stringify(before.results), 'gates', JSON.stringify(before.gates), 'trail len', before.trail.length);
fps[before.position] = await fp(fr(p, before.position));
// refresh mid-path
await p.reload(); await p.waitForTimeout(500); await p.evaluate(() => lomdaUnit.frames[lomdaUnit._S().pos]._ready);
const after = await p.evaluate(() => lomdaUnit.getState());
log(after.position === before.position, 'T3 position restored after refresh', after.position);
log(JSON.stringify(after.results) === JSON.stringify(before.results) && JSON.stringify(after.gates) === JSON.stringify(before.gates), 'T3 results+gates restored (no recount)', JSON.stringify(after.results));
log(JSON.stringify(after.trail) === JSON.stringify(before.trail), 'T3 back trail restored', after.trail.length + ' entries');
// walk back through everything: each screen replayed lazily, compare to its pre-refresh fingerprint
const mism = [];
let id = after.position;
const cp = await fp(fr(p, id)); const dcur = diff(fps[id], cp); log(dcur.length === 0, 'T3 current screen (' + id + ') identical after replay', dcur.slice(0, 4).join(' ;; '));
for (let k = 0; k < after.trail.length; k++) {
  const at = await back(p); await p.evaluate(id => lomdaUnit.frames[id]._ready, at); await p.waitForTimeout(300);
  const f = fr(p, at); const now = await fp(f); const d = diff(fps[at], now);
  if (d.length) mism.push(at + ': ' + d.slice(0, 3).join(' ;; '));
}
log(mism.length === 0, 'T3 all ' + after.trail.length + ' previous screens restored identically after refresh', mism.join('\n     '));
console.log('warnings', JSON.stringify(await p.evaluate(() => window.__warnings)));
console.log('errs', p.errs.filter(e => !/favicon/.test(e)));
await b.close();
