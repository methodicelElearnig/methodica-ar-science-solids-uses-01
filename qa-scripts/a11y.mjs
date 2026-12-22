import { open, fr } from './lib.mjs';
import fs from 'fs';
const axe = fs.readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const { b, p } = await open('?qa=1');
const failed = [];
p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) failed.push(r.status() + ' ' + r.url().replace(/.*solids-uses-01\//, '')); });
p.on('requestfailed', r => failed.push('FAILED ' + r.url().slice(-80)));
const ids = await p.evaluate(() => lomdaUnit.FLAT.map(s => s.id));
const rows = [];
for (const id of ids) {
  await p.evaluate(id => lomdaUnit._go(id), id); await p.waitForTimeout(900);
  const f = fr(p, id);
  await f.evaluate(axe);
  const r = await f.evaluate(async () => { const x = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }); return x.violations.map(v => v.id + '(' + v.impact + ')x' + v.nodes.length + ':' + v.nodes.slice(0, 2).map(n => (n.target[0] + '').slice(0, 60)).join(',')); });
  const tabs = await f.evaluate(() => [...document.querySelectorAll('button,a,input,select,[tabindex]')].filter(e => e.offsetParent && !e.disabled && e.tabIndex >= 0).length);
  rows.push(id + ' tabbable=' + tabs + ' ' + (r.length ? r.join(' | ') : 'axe: no violations'));
}
console.log(rows.join('\n'));
console.log('NETWORK-FAILS', [...new Set(failed)]);
await b.close();
