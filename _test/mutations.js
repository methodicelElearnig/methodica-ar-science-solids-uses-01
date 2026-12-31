#!/usr/bin/env node
/* mutations.js — negative test of the suites (guide 10.4): break the code on purpose and require a
 * suite to notice. A suite that stays green over a broken unit proves nothing. Never shipped.
 *
 *   set NODE_PATH=%LOCALAPPDATA%\lomda-test-tf\node_modules
 *   node _test/mutations.js [number ...]
 *
 * Works on a COPY of the shipped tree in the system temp folder (the repo is never touched). Each
 * mutation must (a) apply - its anchor is found exactly once - and (b) make the named suite fail.
 * Anchors are code, never a ?v= value.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const U = 'methodica-ar-science-solids-uses-01';
const B = 'unit-js/70-bridge.js';

const M = [
  { name: 'single choice: verdict inverted', file: B, find: 'correct: pre.sel === v.S6.correctId', put: 'correct: pre.sel !== v.S6.correctId', suite: 'verify-report', args: ['04'] },
  { name: 'every attempt reported as the last', file: B, find: 'xapiAnswered(cfg.item, r.q, r.correct, post.done, r.spec)', put: 'xapiAnswered(cfg.item, r.q, r.correct, true, r.spec)', suite: 'verify-report', args: ['04', '03'] , expectIn: '03' },
  { name: 'the selection is read after the check, not before', file: B, find: 'rows = FAMILY[cfg.kind].report(id, cfg, pre, post)', put: 'rows = FAMILY[cfg.kind].report(id, cfg, post, post)', suite: 'verify-report', args: ['05'] },
  { name: 'youtube: a fresh player object per message (paused never sent)', file: B, find: 'var p = ytPlayer.get(src);', put: 'var p = null;', suite: 'verify-report', args: ['04'] },
  { name: 'youtube: no paused when the screen is left', file: B, find: 'ytLeave(SCREENS[was]); ', put: '', suite: 'verify-report', args: ['04'] },
  { name: 'the sand clip: no paused when the screen is left', file: B, find: 'clipLeave(SCREENS[was]); ', put: '', suite: 'verify-report', args: ['01'] },
  { name: 'youtube: the page address handed to the frame', file: 'unit-js/30-media.js', find: "q.push('origin=' + encodeURIComponent(window.location.origin));", put: "q.push('origin=' + encodeURIComponent(window.location.href));", suite: 'verify-report', args: ['04'] },
  { name: '01: the sand clip not wired', file: `${U}-01/part.js`, find: "var PART_CLIP = { s10: { item: '004', el: 's10-video' } };", put: 'var PART_CLIP = {};', suite: 'verify-report', args: ['01'] },
  { name: 'nothing sent on the last click', file: B, find: 'try { xapiEndComponent(partResult(stopped), btn); }', put: 'try { }', suite: 'verify-report', args: ['04'] },
  { name: 'a dropdown paragraph reported as pairs, not steps', file: B, find: "cfg.as === 'performance'", put: "cfg.as === 'nothing'", suite: 'verify-report', args: ['06'] },
  { name: 'true/false sent as its opposite', file: B, find: "spec: { value: pre.sel[r] === 'true' } };", put: "spec: { value: pre.sel[r] !== 'true' } };", suite: 'verify-report', args: ['02'] },
  { name: 'lab rows sent as their opposite', file: B, find: "spec: { value: pre.sel[k] === 'yes' } };", put: "spec: { value: pre.sel[k] !== 'yes' } };", suite: 'verify-report', args: ['01'] },
  { name: '02: gate lowered to 3 of 5', file: `${U}-02/part.js`, find: "['005/q1']], need: 4 }", put: "['005/q1']], need: 3 }", suite: 'verify-report', args: ['02'] },
  { name: '03: stop lowered to 2 of 4', file: `${U}-03/part.js`, find: "units: 4, need: 3, btn: 's32-check'", put: "units: 4, need: 2, btn: 's32-check'", suite: 'verify-report', args: ['03'] },
  { name: '03: the last two units required again', file: `${U}-03/part.js`, find: 'need: 3,\n', put: 'need: 5,\n', suite: 'verify-report', args: ['03'] },
  { name: '07: gate raised to 3 of 3', file: `${U}-07/part.js`, find: "['001/q3']], need: 2,", put: "['001/q3']], need: 3,", suite: 'verify-report', args: ['07'] },
  { name: '06: two questions swapped in the map', file: `${U}-06/part.js`, find: "s50: { kind: 'sc', item: '001', q: ['q1'] },\n  s51: { kind: 'sc', item: '001', q: ['q2'] },", put: "s50: { kind: 'sc', item: '001', q: ['q2'] },\n  s51: { kind: 'sc', item: '001', q: ['q1'] },", suite: 'verify-metadata', args: [] },
  /* ^ verify-report cannot see this one: both questions have their correct answer at the same option index, so each
       still reports the other's correct text. The option-order check of verify-metadata is what catches it. */
  { name: '01: a screen moved to the next item', file: `${U}-01/part.js`, find: "s6: ['002', 1]", put: "s6: ['003', 1]", suite: 'verify-metadata', args: [] },
  { name: '05: a question left out of the map', file: `${U}-05/part.js`, find: "  s45: { kind: 'sc', item: '003', q: ['q1'] },\n", put: '', suite: 'verify-metadata', args: [] },
  { name: 'id prefix changed', file: 'unit-js/10-identity.js', find: '720/ar/science/solids-uses/01/', put: '720/ar/science/solids-uses/1/', suite: 'verify-metadata', args: [] },
  { name: '04: 90-boot.js not loaded', file: `${U}-04/index.html`, find: /  <script src="\.\.\/unit-js\/90-boot\.js\?v=\d+"><\/script>\n/, put: '', suite: 'verify-metadata', args: [] },
  { name: 'a Kata pattern drifted', file: '_test/kata-patterns.json', find: '"true"', put: '"TRUE"', first: true, suite: 'verify-metadata', args: [] },
  { name: 'resume: attempts not replayed', file: B, find: '        REPLAY[cfg.kind](id, h);\n', put: '', suite: 'resume-flow', args: ['04'] },
  { name: 'resume: attempts not saved', file: B, find: 'hist: JSON.parse(JSON.stringify(hist)), gates: g', put: 'hist: {}, gates: g', suite: 'resume-flow', args: ['04'] },
  { name: 'resume: gates not reopened', file: B, find: 'if (PG[id] && GATE[PG[id]].isOpen(gates[id])) GATE[PG[id]].open(id, gates[id]);', put: '', suite: 'resume-flow', args: ['01'] },
  /* ^ on component 01 (flip cards): the clip gates of 02 open by themselves in the suite, where YouTube is blocked. */
  { name: 'resume: results do not cross devices', file: B, find: 'if (st.qResults) Object.keys(st.qResults).forEach(function (k) { XAPI_Q_RESULTS[k] = st.qResults[k]; });', put: '', suite: 'resume-flow', args: ['05'] },
  /* Not a mutation here: removing the `replaying` guard in settle(). It is redundant by construction - a replay
     calls the leaf's functions without an event, and the screen's snapshot is refreshed right after it - so the
     suites rightly stay green. Kept in the code as a second lock. */
  { name: 'resume: the ended button can be opened again', file: B, find: "new MutationObserver(shut).observe(btn, { attributes: true, attributeFilter: ['disabled'] });", put: '', suite: 'resume-flow', args: ['02'] },
  { name: 'question bar: old outcomes kept over empty questions', file: B, find: 'try { window.sessionStorage.removeItem(NAV_KEY); } catch (e) {}', put: '', suite: 'verify-nav', args: [] },
  { name: 'resume switched off', file: 'unit-js/10-identity.js', find: 'var RESUME_ENABLED = true;', put: 'var RESUME_ENABLED = false;', suite: 'resume-flow', args: ['04'] },
  { name: '01: the two menus of s18 mapped as pairs again', file: `${U}-01/part.js`, find: "s18: { kind: 'dq', item: '008', q: ['q1'], as: 'performance' }", put: "s18: { kind: 'dq', item: '008', q: ['q1'], as: 'matching' }", suite: 'verify-metadata', args: [] },
  { name: '01: the metadata address without ?v=', file: `${U}-01/part.js`, find: /\.json\?v=\d+'/, put: ".json'", suite: 'verify-metadata', args: [] }
];

function copyTree(dst) {
  const want = [...['01', '02', '03', '04', '05', '06', '07'].map(n => `${U}-${n}`), 'unit-js', 'unit-css', 'unit-assets', 'metadata', '_test'];
  want.forEach(d => fs.cpSync(path.join(ROOT, d), path.join(dst, d), { recursive: true }));
}

const only = process.argv.slice(2).map(Number).filter(n => n > 0);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'solids-uses-mut-'));
copyTree(tmp);
let caught = 0, missed = 0, broken = 0;
M.forEach((m, i) => {
  if (only.length && only.indexOf(i + 1) < 0) return;
  const f = path.join(tmp, m.file), orig = fs.readFileSync(f, 'utf8');
  const count = m.find instanceof RegExp ? (orig.match(new RegExp(m.find.source, 'g')) || []).length : orig.split(m.find).length - 1;
  if (count !== 1 && !(m.first && count >= 1)) { console.log(`  ${String(i + 1).padStart(2)} NOT APPLIED (anchor found ${count} times): ${m.name}`); broken++; return; }
  fs.writeFileSync(f, orig.replace(m.find, m.put));
  const r = spawnSync(process.execPath, [path.join(tmp, '_test', m.suite + '.js'), ...m.args], { env: { ...process.env, UNIT_ROOT: tmp }, encoding: 'utf8' });
  fs.writeFileSync(f, orig);
  const out = (r.stdout || '') + (r.stderr || '');
  const failed = r.status !== 0 && /\d+ failed/.test(out) && !/suite crashed: .*(Cannot find module|ECONN)/.test(out);
  if (failed) { caught++; console.log(`  ${String(i + 1).padStart(2)} caught  ${m.name}  (${m.suite} ${m.args.join(' ')}: ${(/(\d+) failed/.exec(out) || [])[1]} failed)`); }
  else { missed++; console.log(`  ${String(i + 1).padStart(2)} MISSED  ${m.name}  (${m.suite} ${m.args.join(' ')} stayed green or did not run)\n${out.split('\n').slice(0, 4).join('\n')}`); }
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`mutations: ${caught} caught, ${missed} missed, ${broken} not applied`);
process.exit(missed || broken ? 1 : 0);
