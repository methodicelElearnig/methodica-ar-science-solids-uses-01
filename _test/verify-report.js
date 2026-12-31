#!/usr/bin/env node
/* verify-report.js — what each component reports, end to end, in real Chrome against the library
 * stand-in. Never shipped.
 *
 *   set NODE_PATH=%LOCALAPPDATA%\lomda-test-tf\node_modules
 *   node _test/verify-report.js [part ...]            e.g.  node _test/verify-report.js 03 06
 *
 * For every component it walks the screens as a learner does (real clicks on the screen's own check /
 * continue buttons) and compares the WHOLE statement log with the log the catalogue demands:
 *   all right   - every `answered.last` carries Kata's own correct-response pattern, character for
 *                 character (_test/kata-patterns.json); items and component complete with success;
 *   all wrong   - every attempt is reported, the last one as answered.last; the component fails;
 *                 component 03 ends on s32;
 *   threshold   - one walk just above and one just below each promised gate. The gates are WRITTEN
 *                 HERE (GATES), never read from the page under test.
 * Plus: hints are requested once per question; Back closes no item; with no library nothing is sent;
 * the end button stays disabled; no `completed` twice; no page error.
 */
'use strict';
const lib = require('./lib');

/* The promises, stated independently of part.js (CATALOGUE-MAP.md, approved 12.12.2026). */
const GATES = {
  '01': { all: 12, cases: [{ wrong: ['s10', 's11', 's17', 's18'], success: true, scaled: 8 / 12 }, { wrong: ['s6', 's10', 's11', 's17', 's18'], success: false, scaled: 7 / 12 }] },
  '02': { all: 5, cases: [{ wrong: ['s21'], success: true, scaled: 4 / 5 }, { wrong: ['s21', 's22'], success: false, scaled: 3 / 5 }] },
  '03': { all: 6, stopAllWrong: { last: 's32', scaled: 0 },
    cases: [{ wrong: ['s29'], success: true, scaled: 5 / 6 }, { wrong: ['s34'], success: true, scaled: 5 / 6 },
            { wrong: ['s29', 's30'], success: false, scaled: 2 / 4, stopsOn: 's32' }, { wrong: ['s29', 's34', 's35'], success: true, scaled: 3 / 6 }] },
  '04': { all: 1, cases: [] },
  '05': { all: 4, cases: [{ wrong: ['s43'], success: true, scaled: 3 / 4 }, { wrong: ['s43', 's44'], success: false, scaled: 2 / 4 }] },
  '06': { all: 4, cases: [{ wrong: ['s50'], success: true, scaled: 3 / 4 }, { wrong: ['s50', 's52'], success: false, scaled: 2 / 4 }] },
  '07': { all: 3, cases: [{ wrong: ['s59'], success: true, scaled: 2 / 3 }, { wrong: ['s59', 's60'], success: false, scaled: 1 / 3 }] }
};
const WAIT_GUARD = 1150;   /* the screens' own double-click guard on Continue (700-900 ms) */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) < 0.0011;

/* Walk one component. plan(id) -> 'right' | 'wrong'. Returns { log, endedOn, endBtn }. */
async function walk(page, P, plan) {
  const { cfg } = P, screens = cfg.PART_SCREENS;
  for (let i = 0; i < screens.length; i++) {
    const id = screens[i];
    const at = await page.evaluate(() => window.__T.cur());
    if (at !== id) return { error: `expected to be on ${id}, the page is on ${at}` };
    const q = cfg.PART_Q[id];
    if (q) {
      const how = plan(id);
      for (let n = 0; n < 4; n++) {
        if (n) await sleep(WAIT_GUARD);                       /* the screen's guard swallows a second check that comes at once */
        const r = await page.evaluate((k, h, nn) => window.__T.attempt(k, h, nn), q.kind, how, n);
        if (r !== 'ok') return { error: `${id}: attempt ${n + 1} (${how}): ${r}` };
        const done = await page.evaluate(sid => window.__bridge.snapOf(sid).done, id);
        if (done) break;
        if (n === 3) return { error: `${id}: not resolved after 4 attempts` };
      }
    } else if (cfg.PART_GATE[id]) {
      await page.evaluate(k => window.__T.openGate(k), cfg.PART_GATE[id]);
    }
    const last = i === screens.length - 1;
    if (q || last) {
      await sleep(WAIT_GUARD);
      await page.evaluate(() => window.__T.clickFwd());      /* the learner's own Continue / סיימתי */
      await sleep(300);
    } else {
      await page.evaluate(() => window.__T.advance());
    }
    const now = await page.evaluate(() => window.__T.cur());
    if (!last && now === id) {                                /* the screen held the learner: a stop */
      return { log: await page.evaluate(() => window.__T.stmts()), endedOn: id, end: await page.evaluate(() => window.__T.fwdState()) };
    }
  }
  return { log: await page.evaluate(() => window.__T.stmts()), endedOn: screens[screens.length - 1], end: await page.evaluate(() => window.__T.fwdState()) };
}

function short(id) { return id.split('/').filter(Boolean).slice(-2).join('/').replace(/methodica-ar-science-solids-uses-01-/g, ''); }
function line(s) {
  return [s.verb, s.type, short(s.id), s.success === undefined ? '-' : s.success, s.scaled === undefined ? '-' : Math.round(s.scaled * 1000) / 1000,
    s.response === undefined ? '' : s.response].join(' | ');
}

/* The log the catalogue demands for an all-right or all-wrong walk. */
function expected(P, patterns, mode, stopOn) {
  const { cfg, meta, slug, prefix } = P, out = [];
  const compId = prefix + slug + '/';
  const itemId = it => compId + slug + '-' + it + '/';
  const unitsRight = mode === 'right' ? cfg.PART_RESULT.units.length : 0;
  out.push({ verb: 'initialized', type: 'onlinelesson', id: '' });
  let cur = null;
  const itemsSeen = [];
  const close = it => {
    const qs = lib.questionsOf(meta, it);
    const evald = Object.values(cfg.PART_Q).some(q => q.item === it);
    if (!evald) return out.push({ verb: 'completed', type: 'question', id: itemId(it) });
    if (cfg.PART_RESULT.itemIsPart === it) return out.push({ verb: 'completed', type: 'question', id: itemId(it), success: mode === 'right', scaled: mode === 'right' ? 1 : 0 });
    out.push({ verb: 'completed', type: 'question', id: itemId(it), success: mode === 'right', scaled: mode === 'right' ? 1 : 0, n: qs.length });
  };
  for (const id of cfg.PART_SCREENS) {
    const it = cfg.PART_ITEMS[id][0];
    if (it !== cur) { if (cur) close(cur); out.push({ verb: 'initialized', type: 'question', id: itemId(it) }); cur = it; itemsSeen.push(it); }
    const q = cfg.PART_Q[id];
    if (q) {
      const max = MAX[P.part][id];
      for (const key of q.q) {
        const qid = itemId(q.item) + key;
        if (mode === 'right') out.push({ verb: 'answered.last', type: 'question', id: qid, success: true, scaled: 1, response: patterns[short2(qid)] });
        else { for (let n = 1; n < max; n++) out.push({ verb: 'answered', type: 'question', id: qid, success: null, scaled: null, response: null }); out.push({ verb: 'answered.last', type: 'question', id: qid, success: null, scaled: null, response: null }); }
      }
    }
    if (stopOn === id) break;
  }
  close(cur);
  out.push({ verb: 'completed', type: 'onlinelesson', id: '', success: mode === 'right', scaled: mode === 'right' ? 1 : 0 });
  return out;
}
function short2(qid) { return qid.split('/01/')[1]; }

/* Attempts each screen allows, stated here from CATALOGUE-MAP.md (not read from the page). */
const MAX = {
  '01': { s6: 1, s8: 1, s9: 1, s10: 2, s11: 2, s12: 1, s17: 2, s18: 2 },
  '02': { s21: 1, s22: 1, s23: 2, s24: 2, s25: 1 },
  '03': { s29: 2, s30: 2, s31: 2, s32: 2, s34: 2, s35: 2, s36: 2 },
  '04': { s40: 1 },
  '05': { s43: 2, s44: 1, s45: 2, s46: 1 },
  '06': { s50: 2, s51: 2, s52: 2, s53: 2 },
  '07': { s59: 2, s60: 2, s61: 2 }
};

function compare(T, tag, got, exp, mode) {
  /* the wrong walk interleaves several questions answered by one check (rows): compare as multisets
     per position block is overkill - order within one check is by question, attempt by attempt */
  const g = got.map(s => ({ ...s })), e = exp.map(s => ({ ...s }));
  if (mode === 'wrong') {
    /* a row screen sends all its rows per attempt: [q1 a1, q2 a1, ...] - and with one attempt allowed that is the same order as expected */
    g.forEach(s => { if (/^answered/.test(s.verb)) { s.response = null; } });
  }
  T.ok(g.length === e.length, `${tag}: ${g.length} statements, expected ${e.length}\n      got      ${g.map(line).join('\n               ')}\n      expected ${e.map(line).join('\n               ')}`);
  for (let i = 0; i < Math.min(g.length, e.length); i++) {
    const a = g[i], b = e[i];
    let same = a.verb === b.verb && a.type === b.type && a.id === b.id;
    if (same && b.success !== undefined && b.success !== null) same = a.success === b.success;
    if (same && typeof b.scaled === 'number') same = near(a.scaled, b.scaled);
    if (same && b.success === undefined && b.verb === 'completed') same = a.success === undefined;
    if (same && mode === 'wrong' && /^answered/.test(b.verb)) same = a.success === false && a.scaled === 0;
    if (same && typeof b.response === 'string') same = a.response === b.response;
    if (same && b.response === undefined && mode === 'right' && /^answered/.test(b.verb)) same = false;   /* no Kata pattern for a question */
    T.ok(same, `${tag} #${i + 1}:\n      got      ${line(a)}\n      expected ${line(b)}`);
  }
}

(async () => {
  const only = process.argv.slice(2).filter(a => /^\d\d$/.test(a));
  const parts = only.length ? only : lib.PARTS;
  const T = lib.reporter('verify-report');
  const patterns = lib.kataPatterns();
  const P1 = {};
  Object.keys(patterns).forEach(k => { P1[k] = patterns[k][0]; });
  const srv = await lib.startServer();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const browser = await lib.launch();
  try {
    for (const part of parts) {
      const P = lib.loadPart(part);
      const G = GATES[part];

      /* ---- all right ---- */
      let page = await lib.openPart(browser, base, part);
      let r = await walk(page, P, () => 'right');
      if (T.ok(!r.error, `${part} right walk: ${r.error}`)) {
        compare(T, `${part} right`, r.log, expected(P, P1, 'right'), 'right');
        T.ok(r.end.disabled === true, `${part} right: the end button is not disabled after the last click`);
        const comp = r.log.filter(s => s.verb === 'completed' && s.type === 'onlinelesson');
        T.ok(comp.length === 1 && comp[0].success === true && near(comp[0].scaled, 1), `${part} right: component result ${JSON.stringify(comp)}`);
        /* a second click on the ended button sends nothing */
        await sleep(WAIT_GUARD);
        await page.evaluate(() => { const b = document.querySelector('.screen.active .btn-continue'); if (b) { b.disabled = false; b.click(); } });
        await sleep(300);
        const after = await page.evaluate(() => window.__T.stmts());
        T.ok(after.length === r.log.length, `${part} right: a click after the end sent ${after.length - r.log.length} more statement(s)`);
        T.ok((await page.evaluate(() => window.__dupes())).length === 0, `${part} right: duplicate completed`);
      }
      T.ok(page.__errors.length === 0, `${part} right: page errors: ${page.__errors.join(' || ')}`);
      await page.__ctx.close();

      /* ---- all wrong ---- */
      page = await lib.openPart(browser, base, part);
      r = await walk(page, P, () => 'wrong');
      if (T.ok(!r.error, `${part} wrong walk: ${r.error}`)) {
        const stop = G.stopAllWrong;
        compare(T, `${part} wrong`, r.log, expected(P, P1, 'wrong', stop && stop.last), 'wrong');
        if (stop) T.ok(r.endedOn === stop.last, `${part} wrong: ended on ${r.endedOn}, expected the stop on ${stop.last}`);
        T.ok(r.end.disabled === true, `${part} wrong: the end button is not disabled`);
      }
      T.ok(page.__errors.length === 0, `${part} wrong: page errors: ${page.__errors.join(' || ')}`);
      await page.__ctx.close();

      /* ---- thresholds ---- */
      for (const c of G.cases) {
        page = await lib.openPart(browser, base, part);
        r = await walk(page, P, id => (c.wrong.indexOf(id) >= 0 ? 'wrong' : 'right'));
        const tag = `${part} gate [wrong: ${c.wrong.join(', ')}]`;
        if (T.ok(!r.error, `${tag}: ${r.error}`)) {
          const comp = r.log.filter(s => s.verb === 'completed' && s.type === 'onlinelesson');
          T.ok(comp.length === 1 && comp[0].success === c.success && near(comp[0].scaled, c.scaled),
            `${tag}: component result ${JSON.stringify(comp)}, expected success ${c.success} scaled ${Math.round(c.scaled * 1000) / 1000}`);
          if (c.stopsOn) T.ok(r.endedOn === c.stopsOn, `${tag}: ended on ${r.endedOn}, expected ${c.stopsOn}`);
          else T.ok(r.endedOn === P.cfg.PART_SCREENS[P.cfg.PART_SCREENS.length - 1], `${tag}: ended early on ${r.endedOn}`);
        }
        await page.__ctx.close();
      }
    }

    /* ---- hints: one `requested` per question, however often the hint is opened (02 s24 after a wrong answer; 04 s40 from the start) ---- */
    if (!only.length || only.indexOf('04') >= 0) {
      const page = await lib.openPart(browser, base, '04');
      await page.evaluate(() => window.__T.go(1));
      const a = await page.evaluate(() => window.__T.hint(true)); await sleep(80);
      await page.evaluate(() => window.__T.hint(false)); await sleep(80);
      const b = await page.evaluate(() => window.__T.hint(true)); await sleep(120);
      const log = await page.evaluate(() => window.__T.stmts());
      T.ok(a === 'open' && b === 'open', `hints: the s40 hint did not open (${a}, ${b})`);
      T.ok(log.filter(s => /^requested/.test(s.verb)).length === 1, `hints: ${log.filter(s => /^requested/.test(s.verb)).length} requested statements after opening the s40 hint twice, expected 1`);
      T.ok(log.filter(s => /^requested/.test(s.verb)).every(s => /-04-001\/q1$/.test(s.id)), 'hints: requested is not on 04-001/q1');
      await page.__ctx.close();
    }

    /* ---- Back closes no item (02: s22 -> back to s21 is another item) ---- */
    if (!only.length || only.indexOf('02') >= 0) {
      const page = await lib.openPart(browser, base, '02');
      await page.evaluate(() => window.__T.advance());                 // s21, item 001
      await page.evaluate(() => window.__T.attempt('tf', 'right', 0)); await sleep(WAIT_GUARD);
      await page.evaluate(() => window.__T.clickFwd()); await sleep(300);   // s22, item 002
      const before = await page.evaluate(() => window.__T.stmts());
      await page.evaluate(() => window.__T.back()); await sleep(200);        // back to s21
      const after = await page.evaluate(() => window.__T.stmts());
      T.ok((await page.evaluate(() => window.__T.cur())) === 's21', 'back: did not return to s21');
      T.ok(after.filter(s => s.verb === 'completed').length === before.filter(s => s.verb === 'completed').length, 'back: going Back sent a completed');
      T.ok(before.filter(s => s.verb === 'completed' && /-02-001\/$/.test(s.id)).length === 1, 'back: item 001 was not completed when left forward');
      await page.__ctx.close();
    }

    /* ---- the sand clip, a plain <video> (01 s10): played on start, paused on stop, at the end and when the screen is left ---- */
    if (!only.length || only.indexOf('01') >= 0) {
      const page = await lib.openPart(browser, base, '01');
      const vids = () => page.evaluate(() => window.__T.stmts().filter(s => /^(played|paused)/.test(s.verb)).map(s => s.verb + ' ' + s.id.split('/').filter(Boolean).pop().slice(-3)));
      const idx = lib.loadPart('01').cfg.PART_SCREENS.indexOf('s10');
      await page.evaluate(n => window.__T.go(n), idx);
      const V = f => page.evaluate(new Function('const v = document.getElementById("s10-video"); ' + f));
      const until = (n) => page.waitForFunction(k => window.__T.stmts().filter(s => /^(played|paused)/.test(s.verb)).length >= k, { timeout: 8000 }, n).catch(() => {});
      T.eq(await vids(), [], 'clip: something was sent before the clip was started');
      await V('return v.play();'); await until(1); await sleep(300);
      await V('v.pause();'); await until(2);
      T.eq(await vids(), ['played 004', 'paused 004'], 'clip: start and stop');
      await V('v.playbackRate = 8; return v.play();');   /* the test server has no byte ranges, so no seeking */
      await until(4); await sleep(400);
      T.ok(await V('return v.ended;'), 'clip: it did not reach its end');
      T.eq(await vids(), ['played 004', 'paused 004', 'played 004', 'paused 004'], 'clip: watched to the end');
      await V('v.playbackRate = 1; return v.play();'); await until(5);
      await page.evaluate(n => window.__T.go(n), idx + 1); await sleep(500);
      const tail = (await page.evaluate(() => window.__T.stmts())).map(s => s.verb), at = tail.lastIndexOf('played');
      T.ok(tail[at + 1] === 'paused' && tail.slice(at + 2).indexOf('paused') < 0, `clip: after leaving the screen the log goes ${tail.slice(at).join(', ')}`);
      T.ok(page.__errors.length === 0, `clip: page errors: ${page.__errors.join(' || ')}`);
      await page.__ctx.close();
    }

    /* ---- YouTube (04 s38): played once per viewing, paused on the learner's pause, and paused when the screen is left
            with the clip playing - before anything else is sent. The players are blocked here, so their messages are
            made by hand: the same postMessage events, from a frame of the screen, with YouTube's origin. ---- */
    if (!only.length || only.indexOf('04') >= 0) {
      const page = await lib.openPart(browser, base, '04');
      await page.evaluate(() => {
        window.YT = window.YT || { PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3 } };
        const f = document.createElement('iframe'); f.id = '__yt'; f.style.display = 'none'; document.body.appendChild(f);
        window.__ytSay = (st, t) => window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube.com', source: f.contentWindow,
          data: JSON.stringify({ event: 'onStateChange', info: st }) })) || t;
      });
      /* the launch address must never reach YouTube (guide 6.9.1): the frame is built from the video id alone */
      const yt = await page.evaluate(() => { const f = window.__ytFrame('s38-yt', 'VIDEOID'); return { tag: f && f.tagName, src: f && f.src, id: f && f.id, cls: f && f.className, same: document.getElementById('s38-yt') === f }; });
      T.ok(yt.tag === 'IFRAME' && yt.same && yt.id === 's38-yt' && yt.cls === 's1-yt', 'youtube frame: not an <iframe id="s38-yt" class="s1-yt"> in place: ' + JSON.stringify(yt));
      T.ok(/^https:\/\/www\.youtube-nocookie\.com\/embed\/VIDEOID\?/.test(yt.src) && /[?&]enablejsapi=1(&|$)/.test(yt.src), 'youtube frame: src ' + yt.src);
      T.ok(!/registration|slxapi|xapiLib|forigin|widget_referrer|index\.html/.test(yt.src), 'youtube frame: the page address is in the src: ' + yt.src);
      const mains = ['01', '02', '04'].map(p => require('fs').readFileSync(require('path').join(lib.ROOT, `${lib.UNIT}-${p}`, 'js', 'main.js'), 'utf8'));
      T.ok(mains.every(m => (m.match(/new YT\.Player\(/g) || []).length === 1 && /new YT\.Player\(window\.__ytFrame\('s\d+-yt', S\d+_YT_ID\), \{\n    events:/.test(m)), 'youtube frame: a player is not attached to a frame built by __ytFrame');
      const vids = async () => (await page.evaluate(() => window.__T.stmts())).filter(s => /^(played|paused)/.test(s.verb)).map(s => s.verb);
      await page.evaluate(() => { __ytSay(1); __ytSay(3); __ytSay(1); }); await sleep(80);
      T.eq(await vids(), ['played'], 'youtube: PLAYING, BUFFERING, PLAYING must be one played');
      await page.evaluate(() => { __ytSay(2); __ytSay(2); }); await sleep(80);
      T.eq(await vids(), ['played', 'paused'], "youtube: the learner's pause must send one paused");
      await page.evaluate(() => { __ytSay(1); }); await sleep(80);
      const n0 = (await page.evaluate(() => window.__T.stmts())).length;
      await page.evaluate(() => window.__T.advance()); await sleep(200);
      const log = await page.evaluate(() => window.__T.stmts());
      T.eq(await vids(), ['played', 'paused', 'played', 'paused'], 'youtube: leaving the screen with the clip playing must send paused');
      T.ok(log[n0] && log[n0].verb === 'paused' && /-04-001\/$/.test(log[n0].id), 'youtube: paused must be the first statement after leaving, on item 04-001: ' + JSON.stringify(log[n0]));
      await page.evaluate(() => { __ytSay(2); __ytSay(1); }); await sleep(80);          /* the engine's own pause arrives late; a PLAYING for a hidden screen */
      T.eq(await vids(), ['played', 'paused', 'played', 'paused'], 'youtube: messages of a screen that is not shown must send nothing');
      T.ok(page.__errors.length === 0, `youtube: page errors: ${page.__errors.join(' || ')}`);
      await page.__ctx.close();
    }

    /* ---- regression gate: the library never arrives -> nothing is sent, nothing throws, the unit works ---- */
    {
      const page = await lib.openPart(browser, base, '04', { noLib: true });
      await page.evaluate(() => window.__T.go(1));
      await page.evaluate(() => window.__T.attempt('sc', 'right', 0)); await sleep(200);
      const n = await page.evaluate(() => (typeof window.__stmts === 'function' ? window.__stmts().length : 0));
      T.ok(n === 0, `no library: ${n} statements were sent`);
      T.ok((await page.evaluate(() => window.__T.fwdState())).label === 'متابعة', "no library: the question did not resolve (reporting must never be in the learner's way)");
      await sleep(WAIT_GUARD);
      await page.evaluate(() => window.__T.clickFwd()); await sleep(300);
      T.ok(page.__errors.length === 0, `no library: page errors: ${page.__errors.join(' || ')}`);
      await page.__ctx.close();
    }
  } catch (e) {
    T.ok(false, 'suite crashed: ' + (e && e.stack || e));
  } finally {
    await browser.close(); srv.close();
  }
  process.exit(T.done());
})();
