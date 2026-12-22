import { open, fr, cur } from './lib.mjs';
import { resolved } from './solve.mjs';
const log = (ok, msg, extra) => console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '\n     ' + extra : ''));
const { b, p } = await open('?qa=1');
const k = async (key, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(key); await p.waitForTimeout(120); } };
await p.evaluate(() => lomdaUnit._go('s20')); await p.waitForTimeout(1200);
// focus the iframe document then ArrowLeft = Continue (per templates), ArrowRight = Back
await p.evaluate(() => lomdaUnit.frames.s20.contentWindow.focus());
await k('ArrowLeft'); await p.waitForTimeout(800);
log(await cur(p) === 's21', 'KBD ArrowLeft = Continue (s20 -> s21)', await cur(p));
await k('ArrowRight'); await p.waitForTimeout(800);
log(await cur(p) === 's20', 'KBD ArrowRight = Back (s21 -> s20)', await cur(p));
await k('ArrowLeft'); await p.waitForTimeout(800);
// answer s21 by keyboard only: Tab through options with Space, then Tab to check + Enter
const f = fr(p, 's21');
await f.evaluate(() => document.activeElement && document.activeElement.blur());
const seq = [];
for (let i = 0; i < 14; i++) { await k('Tab'); seq.push(await f.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.className.split(' ')[0] || a.tagName) + (a.dataset && a.dataset.value ? ':' + a.dataset.value : '') : 'none'; })); }
console.log('     focus order s21:', seq.join(' > '));
await b.close();
