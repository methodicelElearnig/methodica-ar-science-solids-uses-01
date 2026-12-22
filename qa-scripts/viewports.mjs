import { open, fr } from './lib.mjs';
import fs from 'fs';
fs.mkdirSync('vp', { recursive: true });
const VPS = [[1280, 720], [1920, 1080], [1366, 768], [1024, 768], [768, 1024], [820, 1180], [720, 1280], [375, 812]];
for (const [w, h] of VPS) {
  const { b, p } = await open('?qa=1', { width: w, height: h });
  const ids = await p.evaluate(() => lomdaUnit.FLAT.map(s => s.id));
  const bad = [];
  for (const id of ids) {
    await p.evaluate(id => lomdaUnit._go(id), id); await p.waitForTimeout(550);
    const f = fr(p, id);
    const r = await f.evaluate(() => {
      const vw = innerWidth, vh = innerHeight, out = [];
      const cont = [...document.querySelectorAll('.btn-continue,.scq-back,.btn-back')].filter(e => e.offsetParent);
      cont.forEach(e => { const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) out.push('NAV-CLIPPED ' + (e.id || e.className) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); });
      const act = document.querySelector('.screen.active') || document.body;
      [...act.querySelectorAll('*')].forEach(e => { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return; const r = e.getBoundingClientRect(); if (r.width > 0 && (r.right > vw + 2 || r.left < -2) && !e.closest('.hidden,[hidden]') && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0' && !/img-zoom|popup|overlay|ghost/.test(e.className + e.closest('[class]')?.className)) out.push('H-OVERFLOW ' + e.tagName + '.' + (e.className + '').slice(0, 30) + ' ' + Math.round(r.left) + '..' + Math.round(r.right) + '/' + vw); });
      const sc = document.scrollingElement; if (sc.scrollWidth > vw + 2 || sc.scrollHeight > vh + 2) out.push('PAGE-SCROLL ' + sc.scrollWidth + 'x' + sc.scrollHeight + ' vs ' + vw + 'x' + vh);
      return [...new Set(out)].slice(0, 4);
    });
    if (r.length) bad.push(id + ': ' + r.join(' | '));
    if (['s3', 's22', 's12', 's52', 's8', 's58'].includes(id) && (w === 768 || w === 1280 && false)) await p.screenshot({ path: 'vp/' + w + 'x' + h + '-' + id + '.png' });
  }
  console.log(w + 'x' + h, bad.length ? '\n   ' + bad.join('\n   ') : 'OK all 53 (nav in viewport, no horizontal overflow)');
  await b.close();
}
