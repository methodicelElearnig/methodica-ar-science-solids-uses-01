/* lib.js — shared by the browser suites (verify-report.js, resume-flow.js). Never shipped.
 *
 * The component pages are generated, lean on Proxies, pointer events, video and real layout, and are
 * initialised screen by screen; they are tested in real Chrome (puppeteer-core), not jsdom.
 *
 *   set NODE_PATH=%LOCALAPPDATA%\lomda-test-tf\node_modules     (puppeteer-core lives outside OneDrive)
 *   set CHROME=<path to chrome.exe>                              (optional)
 *
 * Every page is opened as Kata would open it, but against the local library stand-in:
 *   <component>/index.html?slxapi=1&registration=<id>&xapiLib=../_test/xapi-720-l.js
 * The stand-in keeps the statement log and the State document in sessionStorage, so a reload in the
 * same tab is a resume, and a NEW tab seeded only with the document is a second device.
 */
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');

const ROOT = process.env.UNIT_ROOT ? path.resolve(process.env.UNIT_ROOT) : path.resolve(__dirname, '..');
const UNIT = 'methodica-ar-science-solids-uses-01';
const PARTS = ['01', '02', '03', '04', '05', '06', '07'];
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2' };

function startServer() {
  return new Promise(resolve => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

/* part.js read without a browser: the tables the bridge reads, plus the metadata. */
function loadPart(part) {
  const ident = fs.readFileSync(path.join(ROOT, 'unit-js', '10-identity.js'), 'utf8');
  const prefix = /var XAPI_ID_PREFIX = '([^']+)'/.exec(ident)[1];
  const ctx = { XAPI_ID_PREFIX: prefix };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, `${UNIT}-${part}`, 'part.js'), 'utf8'), ctx);
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'metadata', `${UNIT}-${part}.json`), 'utf8').replace(/^\uFEFF/, ''));
  return { part, slug: `${UNIT}-${part}`, cfg: ctx, meta, prefix };
}
function kataPatterns() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, '_test', 'kata-patterns.json'), 'utf8')).patterns;
}
function questionsOf(meta, item) {
  const it = meta.subContent.find(x => x.id.replace(/\/$/, '').endsWith('-' + item));
  return it ? (it.questions || []) : [];
}

/* ---------------------------------------------------------------------------------------------
   In-page driver. Selections are made the way the screen offers them (clicks for options and rows;
   the screen's own select / place functions for dropdowns, drag boards and the lab, whose pointer
   gestures are not reproducible), and every CHECK is a real click on the screen's own button, so
   the bridge sees it exactly as it sees a learner.
   --------------------------------------------------------------------------------------------- */
const DRIVER = function () {
  const W = ms => new Promise(r => setTimeout(r, ms));
  const L = id => window.__L[id];
  const sec = id => document.getElementById(id);
  const fwd = id => {
    const lf = L(id);
    if (lf && lf.__v && typeof lf.__v.$ === 'function') { try { const b = lf.__v.$('lab-check'); if (b) return b; } catch (e) {} }
    return sec(id).querySelector('.btn-continue');
  };
  const poke = () => document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));   /* lets the bridge snapshot a function-made selection */
  const T = {
    cur: () => window.__C.current(),
    idx: () => window.currentScreen,
    async go(i) { window.goTo(i); await W(250); },
    async advance() { window.advanceScreen(); await W(250); },
    async back() { window.goBack(); await W(250); },
    /* one attempt on the active screen. how: 'right' | 'wrong' (n = which wrong variant, 0-based) */
    async attempt(kind, how, n) {
      const id = T.cur(), v = L(id).__v, f = L(id).__f;
      n = n || 0;
      if (kind === 'sc') {
        const ids = [...sec(id).querySelectorAll('.scq-opt[data-id]')].map(o => o.dataset.id);
        const pick = how === 'right' ? v.S6.correctId : ids.filter(x => x !== v.S6.correctId)[n];
        sec(id).querySelector('.scq-opt[data-id="' + pick + '"]').click();
      } else if (kind === 'mc') {
        const ids = v.s6mcState.ids, right = v.s6mcState.correct;
        const want = how === 'right' ? right.slice().reverse() : [ids.filter(x => right.indexOf(x) < 0)[n], right[0]];
        ids.forEach(x => { if (v.s6mcSelected.has(x)) f.s6mcToggle(x); });
        for (const x of want) sec(id).querySelector('.scq-opt[data-id="' + x + '"]').click();
      } else if (kind === 'tf') {
        v.S7_ROWS.forEach((r, i) => {
          let val = v.S7.correct[r];
          if (how === 'wrong') val = val === 'true' ? 'false' : 'true';          /* every row wrong */
          f.s7Btn(r, val).click();
        });
      } else if (kind === 'lab') {
        [1, 2, 3].forEach((k, i) => {
          let val = v.LAB.correct[k];
          if (how === 'wrong') val = val === 'yes' ? 'no' : 'yes';               /* every row wrong */
          v.phase = 'q' + k; f.showQ(k);
          v.$('lab-q' + k).querySelector('button[data-v="' + val + '"]').click();
        });
        v.phase = 'check'; f.updateBar();
      } else if (kind === 'dq') {
        const c = v.S5DQ.correct, slots = v.S5DQ.slots;
        if (slots) {
          /* the menus' own values, from the markup: onclick="...s5dqSelect(<slot>, '<value>')" */
          const menu = {};
          [...sec(id).querySelectorAll('[onclick*="s5dqSelect("]')].forEach(o => {
            const m = /s5dqSelect\((\d+),\s*'([^']*)'\)/.exec(o.getAttribute('onclick'));
            if (m) (menu[m[1]] = menu[m[1]] || []).push(m[2]);
          });
          /* wrong: one menu wrong, a different menu on each attempt (the Retry gate refuses the same answer twice) */
          const bad = slots[n % slots.length];
          slots.forEach(s => f.s5dqSelect(s, how === 'wrong' && s === bad ? (menu[s] || []).filter(x => x !== c[s])[0] : c[s]));
        } else {
          const all = [...new Set([...sec(id).querySelectorAll('[data-value]')].map(o => o.dataset.value))].filter(x => x !== c);
          f.s5dqSelect(how === 'right' ? c : all[n]);
        }
        poke();
      } else if (kind === 'dnd') {
        const tg = v.CFG.targets.map(t => t.id);
        const items = v.CFG.items, a = n % items.length, b = (n + 1) % items.length;
        items.forEach((it, i) => {
          let t = it.target;
          if (how === 'wrong') {
            if (v.CFG.capacity) { if (i === a) t = items[b].target; else if (i === b) t = items[a].target; }   /* one chip per target: swap two */
            else if (i === a) t = tg[(tg.indexOf(it.target) + 1) % tg.length];
          }
          f.setPlace(it.id, t);
        });
        f.render(); if (f.updateCheck) f.updateCheck();
        poke();
      }
      await W(40);
      const b = fwd(id);
      if (b.disabled) return 'check button disabled';
      b.click();
      await W(120);
      return 'ok';
    },
    /* open a gate the way the unit would, without the animation */
    async openGate(kind) {
      const id = T.cur(), v = L(id).__v, f = L(id).__f;
      if (kind === 'flip') [...sec(id).querySelectorAll('[data-index]')].forEach(c => c.click());
      else if (kind === 'yt') f[id + 'Finish']();
      else if (kind === 'lab') { v.labState.done = true; sec(id).querySelector('.btn-continue').disabled = false; }
      await W(80);
    },
    hint(open) {
      const id = T.cur(), ov = [...document.querySelectorAll('[data-leaf="' + id + '"] [id$="-hint-overlay"], #' + id + ' [id$="-hint-overlay"]')]
        .filter(o => !/table-hint-overlay$/.test(o.id))[0];
      const btn = [...document.querySelectorAll('[data-leaf="' + id + '"] [id$="-hint"], #' + id + ' [id$="-hint"]')][0];
      if (!ov || !btn) return 'no hint';
      if (open) btn.click(); else ov.classList.add('hidden');
      document.body.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
      return ov.classList.contains('hidden') ? 'closed' : 'open';
    },
    fwdState() { const b = fwd(T.cur()); return { disabled: b.disabled, label: b.textContent.trim() }; },
    clickFwd() { fwd(T.cur()).click(); },
    stmts() {
      return window.__stmts().map(s => ({
        verb: s.verb, type: s.objectType,
        id: String((s.opts && s.opts.questionId) || s.objectId || (s.opts && s.opts.objectId) || ''),
        success: s.result ? s.result.success : undefined,
        scaled: s.result && s.result.score ? s.result.score.scaled : undefined,
        response: s.result ? s.result.response : undefined
      }));
    }
  };
  window.__T = T;
};

async function launch() {
  const puppeteer = require('puppeteer-core');
  return puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--window-size=1280,760'] });
}

/* Open a component. opts: { reg, noLib, seedState (a State document: second device), query, context } */
async function openPart(browser, base, part, opts) {
  opts = opts || {};
  const ctx = opts.context || await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() !== 'error' || /favicon|youtube|ERR_|Failed to load resource/i.test(m.text())) return;
    if (opts.noLib && /^\[xAPI\] (failed to load|load)/.test(m.text())) return;   /* the loader says so, and goes on: that is the point */
    errors.push('console: ' + m.text().slice(0, 300));
  });
  /* YouTube is not part of what is tested, and a suite must not depend on the network. */
  await page.setRequestInterception(true);
  page.on('request', r => {
    const u = r.url();
    if (/youtube|ytimg|googlevideo|doubleclick|google\.com|kata\.cet\.ac\.il/.test(u)) return r.abort();
    if (/lomdot\.education\.gov\.il/.test(u)) {
      /* the ADL wrapper is fetched from the CDN even beside the stand-in, which defines ADL itself: answer it locally */
      if (!opts.noLib && /xapiwrapper\.min\.js/.test(u)) return r.respond({ status: 200, contentType: 'text/javascript', body: '/* local */' });
      return r.abort();
    }
    r.continue();
  });
  if (opts.seedState) {
    await page.evaluateOnNewDocument((slug, doc) => {
      if (location.pathname.indexOf(slug) < 0 || sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      sessionStorage.setItem('__test_state::execution-state::' + slug, JSON.stringify(doc));   /* the stand-in's own key */
    }, `${UNIT}-${part}`, opts.seedState);
  }
  /* noLib: a plain launch whose library never arrives (the CDN is blocked above): the page must simply work. */
  const q = opts.noLib ? 'nolib=1'
    : 'slxapi=1&registration=' + (opts.reg || ('T' + part + Date.now())) + '&xapiLib=../_test/xapi-720-l.js' + (opts.query ? '&' + opts.query : '');
  const url = `${base}/${UNIT}-${part}/index.html?${q}`;
  await page.goto(url, { waitUntil: 'load' });
  await ready(page);
  page.__errors = errors; page.__url = url; page.__ctx = ctx;
  return page;
}
async function ready(page) {
  await page.waitForFunction(() => window.__C && window.__bridge && !document.getElementById('boot-cover') &&
    (typeof window.__stmts !== 'function' || !/[?&]slxapi=/.test(location.search) || window.__stmts().length > 0), { timeout: 15000 });
  await page.evaluate(DRIVER);
  await new Promise(r => setTimeout(r, 150));
}
async function reload(page) { await page.goto(page.__url, { waitUntil: 'load' }); await ready(page); }

function reporter(name) {
  let pass = 0; const fails = [];
  return {
    ok(cond, msg) { if (cond) pass++; else fails.push(msg); return !!cond; },
    eq(a, b, msg) { const same = JSON.stringify(a) === JSON.stringify(b); if (same) pass++; else fails.push(msg + '\n      got      ' + JSON.stringify(a) + '\n      expected ' + JSON.stringify(b)); return same; },
    done() {
      console.log(`${name}: ${pass} passed, ${fails.length} failed`);
      fails.slice(0, 40).forEach(f => console.log('  FAIL ' + f));
      return fails.length ? 1 : 0;
    }
  };
}

module.exports = { ROOT, UNIT, PARTS, startServer, loadPart, kataPatterns, questionsOf, launch, openPart, reload, reporter, DRIVER };
