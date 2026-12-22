import { open, fr, cur } from './lib.mjs';
import { run } from './journey.mjs';
const sc = [
  { n: 'B 02 fail(3/5) -> 03 -> g03a pass,g03b pass -> 04.. -> 06 pass END', start: 's20', wrong: ['s21', 's22'], until: 's54', expect: ['s26', 's28', 's29', 's32', 's33', 's34', 's35', 's36', 's38', 's54'] },
  { n: 'B2 02 boundary 4/5 passes -> 04', start: 's20', wrong: ['s21'], until: 's38', expect: ['s26', 's38'] },
  { n: 'C g03a fail (2/4) -> STOP at s32', start: 's28', wrong: ['s29', 's30'], until: null, expect: ['s32'], stop: 's32' },
  { n: 'C2 g03a boundary 3/4 -> s33', start: 's28', wrong: ['s29'], until: 's34', expect: ['s32', 's33', 's34'] },
  { n: 'D g03b fail (q2 wrong via s35) -> STOP at s36', start: 's34', wrong: ['s35'], until: null, expect: ['s36'], stop: 's36' },
  { n: 'D2 g03b fail (s34 wrong, s35+s36 right = 1/2)', start: 's34', wrong: ['s34'], until: null, expect: ['s36'], stop: 's36' },
  { n: 'E g06 fail (2/4) -> 07 s56 -> 07 pass END s62', start: 's48', wrong: ['s50', 's51'], until: 's62', expect: ['s53', 's56', 's57', 's58', 's59', 's60', 's61', 's62'] },
  { n: 'E2 g06 boundary 3/4 -> s54', start: 's48', wrong: ['s50'], until: 's54', expect: ['s53', 's54'] },
  { n: 'F g06 fail + g07 fail -> STOP s61', start: 's48', wrong: ['s50', 's51', 's59', 's60'], until: null, expect: ['s56', 's61'], stop: 's61' },
  { n: 'F2 g07 boundary 2/3 -> s62', start: 's56', wrong: ['s59'], until: 's62', expect: ['s61', 's62'] }
];
for (const s of sc) {
  const { b, p } = await open('?qa=1');
  await p.evaluate(id => lomdaUnit._go(id), s.start); await p.waitForTimeout(900);
  const tr = await run(p, 'g', s.wrong, s.until, null);
  const last = tr[tr.length - 1], pos = await cur(p), st = await p.evaluate(() => lomdaUnit.getState());
  const passed = s.expect.every(e => tr.includes(e)) && (!s.stop || (pos === s.stop && /STAY/.test(last))) && !(!s.stop && /ERR|NOT-RES|STAY/.test(last) && pos !== 'END' && s.until !== pos);
  console.log((passed ? 'PASS ' : 'FAIL ') + s.n, '\n    trail:', tr.join(' '), '\n    gates:', JSON.stringify(st.gates), 'errs:', p.errs.filter(e => !/favicon/.test(e)).length);
  await b.close();
}
