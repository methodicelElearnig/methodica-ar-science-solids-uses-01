import { open, fr, cur } from './lib.mjs';
import { answer, cont, back, resolved } from './solve.mjs';
const log = (ok, msg, extra) => console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '\n     ' + extra : ''));
const { b, p } = await open('?qa=1');
await p.evaluate(() => lomdaUnit._go('s20')); await p.waitForTimeout(900);
for (const [id, ok] of [['s20', true], ['s21', true], ['s22', false], ['s23', false], ['s24', true], ['s25', true], ['s26', true]]) { if (id !== 's20') await answer(p, id, ok); await cont(p); }
let st = await p.evaluate(() => lomdaUnit.getState());
log(st.gates.g02.correct === 3 && st.gates.g02.dest === 's28', 'T5 g02 first crossing 3/5 -> s28', JSON.stringify(st.gates.g02));
// back to s26, forward again x3 : gate must not be re-evaluated nor re-counted; route replayed
for (let k = 0; k < 3; k++) { await back(p); const at = await cur(p); const nx = await cont(p); log(at === 's26' && nx === 's28', 'T5 re-cross #' + (k + 1) + ' replays recorded route', at + '->' + nx); }
st = await p.evaluate(() => lomdaUnit.getState());
log(Object.keys(st.results).length === 3 && JSON.stringify(st.gates.g02) === JSON.stringify({ correct: 3, need: 4, total: 5, pass: false, dest: 's28' }), 'T5 results set unchanged (3 correct units, no double counting)', JSON.stringify(st.results));
// answered screens cannot be re-scored: go back to s21 and try to change the answer
await p.evaluate(() => lomdaUnit._go('s23')); await p.waitForTimeout(500);
const dis = await fr(p, 's23').evaluate(() => [...document.querySelectorAll('.scq-opt')].every(o => o.disabled));
log(dis, 'T5 answered question is locked on return (no re-answer)', 'all options disabled=' + dis);
// refresh after crossing then walk forward: same destination, counts unchanged
await p.evaluate(() => lomdaUnit._go('s26')); await p.waitForTimeout(500);
await p.reload(); await p.waitForTimeout(500); await p.evaluate(() => lomdaUnit.frames[lomdaUnit._S().pos]._ready);
const nx2 = await cont(p); st = await p.evaluate(() => lomdaUnit.getState());
log(nx2 === 's28' && st.gates.g02.correct === 3, 'T5 after refresh + re-cross: still s28, still 3/5', nx2 + ' ' + JSON.stringify(st.gates.g02));
await b.close();
