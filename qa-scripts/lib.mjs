import { chromium } from 'playwright-core';
export const BASE = 'http://127.0.0.1:8751/index.html';
export async function open(qs = '?qa=1', vp = { width: 1280, height: 720 }) {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
  const ctx = await b.newContext({ viewport: vp });
  const p = await ctx.newPage();
  p.errs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) p.errs.push(m.type() + ': ' + m.text() + ' @' + (m.location().url || '').split('/').slice(-3).join('/')); });
  p.on('pageerror', e => p.errs.push('PAGEERR ' + e.message));
  await p.goto(BASE + qs); await p.waitForTimeout(700);
  return { b, ctx, p };
}
export const fr = (p, id) => p.frames().find(f => new RegExp('/s' + id.replace('s', '') + '/index.html').test(f.url()));
export const cur = async p => p.evaluate(() => lomdaUnit._S().pos);
export async function vis(f) {
  return f.evaluate(() => [...document.querySelectorAll('button,select,[role=radio]')].filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && cs.visibility !== 'hidden' && !e.closest('.hidden,[hidden]'); }).map(b => (b.tagName[0] + '.' + (b.className + '').split(' ')[0] + (b.id ? '#' + b.id : '') + (b.disabled ? '(dis)' : '') + ':' + b.textContent.trim().slice(0, 14)).slice(0, 44)).join(' | '));
}
