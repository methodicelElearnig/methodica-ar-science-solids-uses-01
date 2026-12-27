/* NOT DEPLOYED. Writes the live Kata round files of methodica-ar-science-solids-uses-01. The learner is lib.js's DRIVER plus
   __live.walk below: every answer goes through the page's own check button, every move through its own forward button.
     node _test/kata-rounds/make-rounds.js [day, default 1227]   -> rounds/*.txt
     M720_LINK_TOOL=<New-KataLaunchLinks.ps1> M720_KATA_KEYFILE=<key file> [M720_HOST_RULES="MAP host ipv4"]
       node _test/kata-rounds/run-rounds.mjs <out folder> [round prefix ...]
   A re-run needs a new day (new learner ids), otherwise the learner has already finished. */
'use strict';
const fs = require('fs'), path = require('path'), lib = require('../lib');
const LIVE = function () {
  const W = ms => new Promise(r => setTimeout(r, ms));
  window.__live = {
    /* the real clip: play, jump close to its end, and wait for YouTube's own "ended" to open the gate */
    async clip(id) {
      const f = () => document.querySelector('#' + id + ' iframe, [data-leaf="' + id + '"] iframe');
      const cmd = (func, args) => f().contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), '*');
      let len = 0; const on = e => { try { const d = JSON.parse(e.data); if (d.info && d.info.duration) len = d.info.duration; } catch (x) {} };
      window.addEventListener('message', on);
      for (let i = 0; i < 120 && !f(); i++) await W(250);
      for (let i = 0; i < 60 && !len; i++) { cmd('playVideo'); await W(500); }
      await W(2500); cmd('seekTo', [Math.max(1, len - 3), true]); cmd('playVideo');
      const b = document.querySelector('.screen.active .btn-continue');
      for (let i = 0; i < 80 && b.disabled; i++) await W(500);
      window.removeEventListener('message', on);
      window.__clip = (window.__clip || []).concat([[id, len, !b.disabled]]);
      if (!len || b.disabled) throw new Error('clip ' + id + ': length ' + len + ', gate open ' + !b.disabled);
    },
    async walk(plans, until, realClip) {
      plans = plans || {};
      for (let g = 0; g < 40; g++) {
        const id = __T.cur(); if (id === until) return id;
        const q = PART_Q[id];
        if (q) {
          const p = (plans[id] || 'R').split('');
          for (let i = 0; i < p.length && !__bridge.snapOf(id).done; i++) {
            const r = await __T.attempt(q.kind, p[i] === 'R' ? 'right' : 'wrong', i); if (r !== 'ok') throw new Error(id + ': ' + r);
            await W(1300);
          }
          if (!__bridge.snapOf(id).done) throw new Error(id + ' is still open');
        } else if (PART_GATE[id]) {
          if (PART_GATE[id] === 'yt' && realClip) await this.clip(id); else await __T.openGate(PART_GATE[id]);
          await W(1300);
        }
        let t = 0; while (__T.fwdState().disabled && t++ < 60) await W(250);
        __T.clickFwd(); await W(900);
        if (__T.cur() === id) return id;
      }
    }
  };
};
const B64 = Buffer.from(`(${lib.DRIVER})();(${LIVE})();`, 'utf8').toString('base64');
const LOAD = `(0, eval)(decodeURIComponent(escape(atob("${B64}"))))`;
const BASE = 'https://lomdot.education.gov.il/metodica/720/ar/science/solids-uses/01/methodica-ar-science-solids-uses-01-';
const DAY = process.argv[2] || '1227', OUT = path.join(__dirname, 'rounds'); fs.mkdirSync(OUT, { recursive: true });
const walk = (p, until, clip) => `await __live.walk(${JSON.stringify(p || {})}, ${JSON.stringify(until || null)}, ${!!clip})`;
const shut = id => `@expect __T.cur() === '${id}' && __T.fwdState().disabled === true`;
const END = id => ['@wait 1500', shut(id), '@mark', '@reload', LOAD, '@nonew', shut(id)];
/* a restored screen is painted when the learner enters it: step back into the answered one, look, and return */
const LOOKBACK = (id, prev) => `@expect (async () => { const i = __T.idx(), at = __T.cur(); await __T.go(i - 1); const s = __bridge.snapOf('${prev}'); const ok = __T.cur() === '${prev}' && !!s && s.done === true; await __T.go(i); return at === '${id}' && ok; })()`;
const BACK = (id, prev) => ['@wait 1500', '@mark', '@reload', LOAD, prev ? LOOKBACK(id, prev) : `@expect __T.cur() === '${id}'`, '@wait 1200', '@nonew'];
const LAST = { '01': 's18', '02': 's26', '03': 's36', '04': 's40', '05': 's46', '06': 's54', '07': 's62' };
const full = (c, expect, plans, o) => { o = o || {};
  return { c, expect, steps: [LOAD, ...(o.at ? [walk(plans, o.at, o.clip), ...BACK(o.at, o.prev)] : []), walk(plans, null, o.clip), ...(o.clip ? ['@print window.__clip || "none"'] : []), ...END(o.end || LAST[c])] }; };
const slow = (c, plans, at, prev) => ({ c, net: 1, expect: 'none', steps: [LOAD, walk(plans, at), '@wait 6000', ...BACK(at, prev)] });
const R = {
  '01-RIGHT': full('01', 'true 1', {}, { at: 's11', prev: 's10', clip: 1 }),
  '01-K': full('01', 'true 0.667', { s8: 'W', s10: 'WW', s11: 'WR' }),
  '01-K1': full('01', 'false 0.583', { s8: 'W', s10: 'WW', s18: 'WW' }),
  '02-RIGHT': full('02', 'true 1', {}, { at: 's24', prev: 's23', clip: 1 }),
  '02-K': full('02', 'true 0.8', { s21: 'W', s23: 'WR' }),
  '02-K1': full('02', 'false 0.6', { s21: 'W', s25: 'W' }),
  '03-RIGHT': full('03', 'true 1', {}, { at: 's32', prev: 's31' }),
  '03-K': full('03', 'true 0.833', { s29: 'WW', s35: 'WR' }),
  '03-LAST': full('03', 'false 0.833', { s36: 'WW' }),
  '03-STOP': full('03', 'false 0.5', { s29: 'WW', s31: 'WW' }, { end: 's32' }),
  '04-RIGHT': full('04', 'true 1', {}, { at: 's40' }),
  '04-WRONG': full('04', 'false 0', { s40: 'W' }),
  '05-RIGHT': full('05', 'true 1', {}, { at: 's45', prev: 's44' }),
  '05-K': full('05', 'true 0.75', { s44: 'W', s43: 'WR' }),
  '05-K1': full('05', 'false 0.5', { s44: 'W', s46: 'W' }),
  '06-RIGHT': full('06', 'true 1', {}, { at: 's52', prev: 's51' }),
  '06-K': full('06', 'true 0.75', { s52: 'WW', s50: 'WR' }),
  '06-K1': full('06', 'false 0.5', { s50: 'WW', s53: 'WW' }),
  '07-RIGHT': full('07', 'true 1', {}, { at: 's60', prev: 's59' }),
  '07-K': full('07', 'true 0.667', { s59: 'WW', s61: 'WR' }),
  '07-K1': full('07', 'false 0.333', { s59: 'WW', s60: 'WW' }),
  '01-SLOW4G': slow('01', { s6: 'W' }, 's10', 's9'),
  '03-SLOW4G': slow('03', { s29: 'WW' }, 's31', 's30')
};
for (const k of Object.keys(R)) { const r = R[k];
  fs.writeFileSync(path.join(OUT, `ar-su01-${k}.txt`), [`# comp ${BASE}${r.c}/`, `# student M720-QA-SU01-AR${k.replace('-', '')}-${DAY}`, `# expect ${r.expect}`, ...(r.net ? ['# net slow4g'] : []), ...r.steps].join('\n') + '\n'); }
console.log(Object.keys(R).length + ' rounds, learners -' + DAY);
