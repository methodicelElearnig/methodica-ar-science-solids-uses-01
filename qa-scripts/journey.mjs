import { open, fr, cur } from './lib.mjs';
import { answer, cont, back, resolved, sleep } from './solve.mjs';
import fs from 'fs';
/* plan: array of { id, ok } where ok overrides correctness for question screens; default ok=true */
export async function run(p, label, wrongSet, until, shots) {
  const trail = [];
  for (let step = 0; step < 80; step++) {
    const id = await cur(p); trail.push(id);
    if (shots) await p.screenshot({ path: shots + '/' + label + '-' + String(step).padStart(2, '0') + '-' + id + '.png' });
    if (id === until) break;
    const f = fr(p, id);
    const ok = !wrongSet.includes(id);
    let r; try { r = await answer(p, id, ok); } catch (e) { trail.push('ERR(' + id + '):' + e.message.slice(0, 80)); break; }
    if (!(await resolved(f))) { trail.push('NOT-RESOLVED(' + id + ' ' + r + ')'); break; }
    const nxt = await cont(p);
    if (nxt === id) { trail.push('STAY(' + id + ')'); break; }
  }
  return trail;
}
if (process.argv[1].endsWith('journey.mjs')) {
  fs.mkdirSync('shots', { recursive: true });
  const { b, p } = await open('?qa=1');
  console.log('PATH A success:', (await run(p, 'A', [], null, 'shots')).join(' '));
  console.log('state', JSON.stringify(await p.evaluate(() => lomdaUnit.getState())));
  console.log('errs', p.errs.filter(e => !/favicon/.test(e)));
  await b.close();
}
