import { open, fr } from './lib.mjs';
import { answer, resolved } from './solve.mjs';
for (const [w, h] of [[768, 1024], [1024, 768], [1920, 1080]]) {
  const { b, p } = await open('?qa=1', { width: w, height: h });
  const res = [];
  for (const id of ['s4', 's6', 's8', 's9', 's12', 's13', 's14', 's17', 's18', 's21', 's22', 's31', 's35', 's44', 's46', 's52', 's58']) {
    await p.evaluate(id => lomdaUnit._go(id), id); await p.waitForTimeout(1000);
    try { await answer(p, id, true); res.push(id + ':' + ((await resolved(fr(p, id))) ? 'ok' : 'NOT-RESOLVED')); } catch (e) { res.push(id + ':ERR ' + e.message.split('\n')[0].slice(0, 50)); }
  }
  console.log(w + 'x' + h, res.join(' '), 'errs', p.errs.filter(e => !/favicon/.test(e)).length);
  await b.close();
}
