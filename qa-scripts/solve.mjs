import { fr, vis, cur } from './lib.mjs';
export const sleep = (p, ms) => p.waitForTimeout(ms);
export async function drag(p, f, fromSel, toSel) {
  const a = await f.locator(fromSel).first().boundingBox(), b = await f.locator(toSel).first().boundingBox();
  if (!a || !b) throw new Error('drag box missing ' + fromSel + ' ' + toSel);
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
  await p.mouse.move((a.x + b.x) / 2 + 20, (a.y + b.y) / 2, { steps: 6 });
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await p.mouse.up(); await sleep(p, 350);
}
const contBtn = f => f.locator('.screen.active .btn-continue, .btn-continue').first();
export async function resolved(f) { return f.evaluate(() => { const b = [...document.querySelectorAll('.btn-continue')].find(x => x.offsetParent); return !!b && !b.disabled && !/צדקתי/.test(b.textContent); }); }
async function popupRetry(p, f) {
  const a = f.locator('.popup-action:visible').first();
  if (await a.count()) { const t = await a.textContent(); await a.click(); await sleep(p, 400); return t; }
  return null;
}
export async function kindOf(f) {
  return f.evaluate(() => {
    const t = n => { try { return typeof eval(n) !== 'undefined'; } catch (e) { return false; } };
    if (document.querySelector('.scq-opt[role=checkbox]')) return 'mc'; if (t('S5DQ')) return 'dq'; if (t('S7') && document.querySelector('.tf-opt')) return 'tf';
    if (t('CFG') && CFG.items && document.querySelector('.dnd-chip')) return 'dnd';
    if (t('S6') && document.querySelector('.scq-opt')) return 'scq';
    if (document.querySelector('.lab-obj')) return 'lab'; if (document.querySelector('.frc-card')) return 'flip';
    if (document.querySelector('.fc-pic')) return 'flow'; if (document.querySelector('.vid-ph-play')) return 'video';
    return 'plain';
  });
}
/* answer a question (ok = correct on first attempt; else wrong on every attempt). Leaves the screen resolved, Continue NOT pressed. */
export async function answer(p, id, ok) {
  const f = fr(p, id), kind = await kindOf(f), log = [kind];
  for (let attempt = 0; attempt < 4; attempt++) {
    if (kind === 'scq') {
      const c = await f.evaluate(() => S6.correctId);
      const wr = await f.evaluate(c => [...document.querySelectorAll('.scq-opt')].map(o => o.dataset.id).filter(x => x !== c), c);
      const target = ok ? c : wr[attempt % wr.length];
      await f.click('.scq-opt[data-id="' + target + '"]');
    } else if (kind === 'tf') {
      const corr = await f.evaluate(() => S7.correct);
      for (const [row, v] of Object.entries(corr)) { const val = ok ? v : (v === 'true' ? 'false' : 'true'); await f.click('[onclick="s7Toggle(' + row + ",'" + val + "')\"]"); }
    } else if (kind === 'mc') {
      const MC = { s17: ['o1','o2','o4'], s35: ['o1','o2','o5'] }; const c = MC[id]; const all = ['o1','o2','o3','o4','o5'];
      const wrs = all.filter(x => !c.includes(x)); const picks = ok ? c : (attempt === 0 ? [wrs[0]] : [wrs[1] || wrs[0]]);
      for (const o of picks) await f.click('.scq-opt[data-id="' + o + '"]');
    } else if (kind === 'dq') {
      const cfg = await f.evaluate(() => ({ c: S5DQ.correct, slots: S5DQ.slots || null }));
      const slots = cfg.slots || [null];
      for (const s of slots) {
        const btn = s == null ? '#s5dq-btn' : '#s5dq-btn-' + s;
        const want = s == null ? cfg.c : cfg.c[s];
        await f.click(btn); await sleep(p, 200);
        let val = want;
        if (!ok) { val = await f.evaluate(([b, w, att]) => { const l = document.querySelector(b).closest('.dq-field,.dq-row,li,div').querySelectorAll('.dq-option'); const all = [...document.querySelectorAll('.dq-option')].filter(o => o.offsetParent); const wl = all.filter(o => o.dataset.value !== w); return (wl[att % wl.length] || {}).dataset?.value; }, [btn, want, attempt]); }
        await f.evaluate(v => [...document.querySelectorAll('.dq-option')].find(o => o.offsetParent && o.dataset.value === v).focus(), val); await p.keyboard.press('Enter'); await sleep(p, 200);
      }
    } else if (kind === 'dnd') {
      const cfg = await f.evaluate(() => ({ id: CFG.id, items: CFG.items.map(i => ({ id: i.id, t: i.target })), ts: CFG.targets.map(t => t.id), feed: CFG.feed }));
      const tgt = (i, k) => (ok || (attempt > 0 && k === 0)) ? i.t : cfg.ts[(cfg.ts.indexOf(i.t) + 1) % cfg.ts.length];
      if (attempt > 0) {
        const cur0 = await f.evaluate(() => document.querySelector('.dnd-chip--placed.wrong').closest('.dnd-target').id);
        const other = cfg.ts.map(x => cfg.id + '-t-' + x).find(x => x !== cur0);
        await drag(p, f, '.dnd-chip--placed.wrong', '#' + other);
      } else
      for (let k = 0; k < cfg.items.length; k++) {
        const it = await f.evaluate(() => { const rem = CFG.items.map(i => i.id).filter(d => place[d] === 'source'); return CFG.feed && feedOrder ? feedOrder.find(d => place[d] === 'source') : rem[0]; });
        if (!it) break;
        const item = cfg.items.find(x => x.id === it);
        await drag(p, f, '#' + cfg.id + '-d-' + it, '#' + cfg.id + '-t-' + tgt(item, k));
      }
    } else if (kind === 'video') { await f.click('.vid-ph-play'); }
    else if (kind === 'flow') { for (const c of await f.locator('.fc-pic').all()) { await c.click(); await sleep(p, 500); } } else if (kind === 'lab') { log.push(await lab(p, id, ok)); break; } else if (kind === 'flip') { for (const c of await f.locator('.frc-card').all()) { await c.click(); await sleep(p, 300); } }
    await sleep(p, 250);
    if (kind === 'video' || kind === 'flip' || kind === 'plain' || kind === 'lab' || kind === 'flow') break;
    const chk = f.locator('.btn-continue:visible').first(); await chk.click(); await sleep(p, 700);
    if (await resolved(f)) break;
    const pr = await popupRetry(p, f); log.push('retry:' + pr);
    if (await resolved(f)) break;
  }
  return log.join(',');
}
/* Continue / Back */
export async function cont(p) { const id = await cur(p), f = fr(p, id); await f.locator('.btn-continue:visible').first().click(); await sleep(p, 900); return cur(p); }
export async function back(p) { const id = await cur(p), f = fr(p, id); await f.locator('.scq-back:visible, .btn-back:visible').first().click(); await sleep(p, 900); return cur(p); }
export async function popupClose(p, f) { const a = f.locator('.popup-action:visible, .scq-popup button:visible').first(); if (await a.count()) { await a.click(); await sleep(p, 300); } }
/* labs: drag the object to each enabled station in turn; answer yes/no where asked (ok => follow config answers if present) */
export async function lab(p, id, ok, trace) {
  const f = fr(p, id);
  const L = await f.evaluate(() => typeof LAB !== 'undefined' ? LAB.correct : null);
  if (L) {
    for (const k of [1, 2, 3]) {
      await drag(p, f, '#lab-obj', '#lab-z' + k); await sleep(p, 1400);
      if (k === 2) { await f.click('#st-bowl'); await sleep(p, 2600); } if (k === 3) { await sleep(p, 600); await f.click('#lab-obj'); await sleep(p, 1400); }
      const v = L[k] === 'yes' ? (ok ? 'yes' : 'no') : (ok ? 'no' : 'yes');
      await f.click('#lab-q' + k + ' button[data-v="' + v + '"]'); await sleep(p, 600);
    }
    await f.click('#lab-check'); await sleep(p, 900);
    return 'lab-yn resolved=' + await resolved(f);
  }
  for (let i = 0; i < 14; i++) {
    if (await resolved(f)) return 'resolved after ' + i;
    const st = await f.evaluate(() => { const s = cur(); return s ? { kind: s.kind, target: s.target } : null; });
    trace && trace(id, i, JSON.stringify(st));
    if (!st) { await sleep(p, 600); continue; }
    if (st.kind === 'drop') await drag(p, f, '#obj', '#' + st.target);
    else if (st.kind === 'tilt') await f.click('#' + st.target);
    else if (st.kind === 'rotate') await f.click('#obj');
    await sleep(p, 2600);
  }
  return 'not resolved';
}
