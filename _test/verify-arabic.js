#!/usr/bin/env node
/* verify-arabic.js — static checks of the Arabic twin (model: methodica-ar-science-temp-volume-01). Never shipped.
   - no Hebrew character outside comments in the shipped code; Hebrew the code needs is written as \u escapes and is
     allowed only in _xapiNorm (20-xapi.js) and in the issue-report type values (25-report.js, the shared form's values);
   - every page is lang="ar" dir="rtl"; no Hebrew unit slug, storage key or id prefix;
   - the measuring cylinder of s14 is not the picture with the Hebrew label; the s9 / s18 fixes are in place;
   - metadata: Arabic only, ids under /720/ar/, no Arab sector (the Ministry adds them), Hebrew only in informationToBot.
   Run from the unit root: node _test/verify-arabic.js */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = process.env.UNIT_ROOT || path.join(__dirname, '..');
const SLUG = 'methodica-ar-science-solids-uses-01';
const PREFIX = 'https://lomdot.education.gov.il/metodica/720/ar/science/solids-uses/01/';
const HEB = /[\u0590-\u05FF\uFB1D-\uFB4F]/, ESC = /\\u05[0-9a-fA-F]{2}/;
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const blank = m => m.replace(/[^\n]/g, '');
/* comments out, strings kept; a regex literal is not lexed, so a quote inside one may hide a comment: that can only add findings */
function strip(src, css) {
  let out = '', i = 0, q = null;
  while (i < src.length) {
    const c = src[i];
    if (q) { out += c; if (c === '\\') { out += src[i + 1] || ''; i += 2; continue; } if (c === q || (c === '\n' && q !== '`')) q = null; i++; continue; }
    if (c === '"' || c === "'" || (c === '`' && !css)) { q = c; out += c; i++; continue; }
    if (src.startsWith('/*', i)) { let j = src.indexOf('*/', i + 2); j = j < 0 ? src.length : j + 2; out += blank(src.slice(i, j)); i = j; continue; }
    if (!css && src.startsWith('//', i) && src[i - 1] !== ':') { const j = src.indexOf('\n', i); i = j < 0 ? src.length : j; continue; }
    out += c; i++;
  }
  return out;
}
const stripHtml = s => s.replace(/<!--[\s\S]*?-->/g, blank)
  .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g, (m, a, b, c) => a + strip(b) + c)
  .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, (m, a, b, c) => a + strip(b, true) + c);

const comps = fs.readdirSync(ROOT).filter(d => new RegExp('^' + SLUG + '-0\\d$').test(d)).sort();
ok(comps.length === 7, 'seven component folders, found ' + comps.length);
ok(!fs.readdirSync(ROOT).some(d => /^methodica-science-solids-uses-01-0\d$/.test(d)), 'a component folder still has the Hebrew name');
const files = fs.existsSync(path.join(ROOT, 'index.html')) ? ['index.html'] : [];
comps.forEach(c => ['index.html', 'part.js', 'js/main.js', 'js/motion.js', 'css/style.css'].forEach(f => files.push(c + '/' + f)));
['unit-js', 'unit-css'].forEach(d => fs.readdirSync(path.join(ROOT, d)).filter(f => /\.(js|css)$/.test(f)).forEach(f => files.push(d + '/' + f)));

for (const f of files) {
  const src = read(f), body = f.endsWith('.html') ? stripHtml(src) : strip(src, f.endsWith('.css'));
  const bad = body.split('\n').map((l, i) => [i + 1, l]).filter(x => HEB.test(x[1]));
  ok(!bad.length, `${f}: Hebrew outside comments, line(s) ${bad.map(b => b[0]).slice(0, 8).join(', ')}`);
  const esc = body.split('\n').some(l => ESC.test(l));
  ok(!esc || f === 'unit-js/20-xapi.js' || f === 'unit-js/25-report.js', `${f}: Hebrew as \\u escapes outside the two allowed files`);
  ok(!/methodica-science-solids-uses-01|720(active)?\/science\/solids/.test(src), `${f}: the Hebrew unit slug or id prefix`);
  if (f.endsWith('.html')) ok(/<html[^>]*\blang="ar"/.test(src) && /<html[^>]*\bdir="rtl"/.test(src), `${f}: lang="ar" dir="rtl"`);
}
const id = read('unit-js/10-identity.js');
ok(id.includes(PREFIX), '10-identity: the Arabic id prefix');
ok(/_XAPI_BIDI/.test(read('unit-js/20-xapi.js')), '20-xapi: the invisible direction marks are stripped');
const one = SLUG + '-01/';
ok(crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, one + 'assets/img/microscopic-cylinder.png'))).digest('hex')
  !== 'c1e1636eaa687998f0e83546907b298fa203da4d', 's14: the measuring cylinder still carries the Hebrew label');
ok(!read(one + 'js/main.js').includes("$('lab-toggle')"), 's9: the answer button is looked up by a shared id (stays empty after a wrong s8)');
ok(/#s18\.screen \.dq-blank-line--two \.dq-btn/.test(read(one + 'css/style.css')), 's18: the menus cover the picture');

const unit = JSON.parse(read(`metadata/${SLUG}_unit.json`));
ok(unit.id === SLUG, 'unit id');
ok(!(unit.targetSectors || []).some(s => /arab|druze|bedouin/i.test(s)), 'an Arab sector was added by us');
for (const c of comps) {
  const m = JSON.parse(read(`metadata/${c}.json`));
  ok(m.id === PREFIX + c + '/', c + ': id'); ok(m.subContent.every(it => it.id.startsWith(PREFIX + c + '/')), c + ': every item under its component'); ok(m.learningUnitId === SLUG, c + ': learningUnitId');
  ok(JSON.stringify(m.languages) === '["Arabic"]', c + ': languages');
  ok((JSON.stringify(m).match(/https:\/\/lomdot[^"]*/g) || []).every(u => u.startsWith(PREFIX + SLUG + '-0')), c + ': every address under the Arabic prefix');
  const rest = JSON.stringify(m, (k, v) => k === 'informationToBot' ? undefined : v).match(/"[^"]*[\u0590-\u05FF][^"]*"/g) || [];
  ok(!rest.length, `${c}: Hebrew outside informationToBot: ${rest.slice(0, 3).join(' | ')}`);
}
console.log(`verify-arabic: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
