import { open, fr, cur } from './lib.mjs';
import { answer, cont, back } from './solve.mjs';
import { fp, diff } from './statelib.mjs';
const log = (ok, msg, extra) => console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '\n     ' + extra : ''));
/* T1/T2: Back restores answered screens, incl. across components */
{
  const { b, p } = await open('?qa=1');
  await p.evaluate(() => lomdaUnit._go('s20')); await p.waitForTimeout(900);
  const fps = {};
  for (const [id, ok] of [['s20', true], ['s21', false], ['s22', true], ['s23', false], ['s24', true], ['s25', true], ['s26', true]]) {
    if (id !== 's20') await answer(p, id, ok);
    fps[id] = await fp(fr(p, id));
    await cont(p);
  }
  log(await cur(p) === 's38' || await cur(p) === 's28', 'T2 02 end routed', await cur(p));   // 3/5 wrong => s28
  const route = await cur(p);
  let path = [];
  for (let k = 0; k < 7; k++) { const at = await back(p); path.push(at); const id = at; const now = await fp(fr(p, id)); const d = diff(fps[id], now); log(d.length === 0, 'T1/T2 Back -> ' + id + ' state identical', d.slice(0, 3).join(' ;; ')); }
  log(path.join(',') === 's26,s25,s24,s23,s22,s21,s20', 'T2 Back order across screens', path.join(','));
  const b0 = await back(p); log(b0 === 's20', 'T2 Back at first screen of 02 (trail has s3? no: started via _go, trail empty) stays', b0);
  await b.close();
}
/* T6: first screen Back hidden; Back across 01->02 */
{
  const { b, p } = await open('?qa=1');
  const f = fr(p, 's3');
  const disp = await f.evaluate(() => getComputedStyle(document.querySelector('.scq-back')).display);
  log(disp === 'none', 'T6 Back hidden on very first screen (s3)', disp);
  await answer(p, 's3', true); await cont(p); // s4
  const vis4 = await fr(p, 's4').evaluate(() => getComputedStyle(document.querySelector('.scq-back')).display);
  log(vis4 !== 'none', 'T6 Back visible on s4', vis4);
  await b.close();
}
console.log('ERRS-none-check done');
