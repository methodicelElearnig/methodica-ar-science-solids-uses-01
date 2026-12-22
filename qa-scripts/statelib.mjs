import { open, fr, cur } from './lib.mjs';
import { answer, cont, back, resolved, sleep, drag } from './solve.mjs';
export const fp = f => f.evaluate(() => [...document.querySelectorAll('button,[role=radio],[role=checkbox],select,.dnd-chip,.dnd-target,.scq-popup,.dq-btn,.lab-q,.lab-obj,.frc-card')].map(e => {
  const cls = (e.className + '').split(/\s+/).filter(c => /correct|wrong|selected|picked|is-(shown|tilted|spun|on|up|retry|correct|wrong)|done|resolved|placed|flipped|played|hidden|has-/.test(c)).sort().join('.');
  const vis = (e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.hidden,[hidden]')) ? 'V' : 'h';
  return (e.id || e.dataset.id || e.dataset.value || (e.textContent || '').trim().slice(0, 14)) + '|' + vis + (e.disabled ? 'D' : '') + (e.getAttribute('aria-checked') || '') + (e.getAttribute('aria-expanded') || '') + '|' + cls;
}).join('\n'));
export function diff(a, b) { const A = a.split('\n'), B = b.split('\n'); const sb = new Set(B), sa = new Set(A); return A.filter(x => !sb.has(x)).map(x => '- ' + x).concat(B.filter(x => !sa.has(x)).map(x => '+ ' + x)); }
const log = (ok, msg, extra) => console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '\n     ' + extra : ''));

