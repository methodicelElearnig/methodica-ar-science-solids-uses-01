#!/usr/bin/env node
/* verify-assets.js — the asset contract of the seven pages (guide §15.3-15.4). No dependencies.
 *
 *   node _test/verify-assets.js
 *
 * Checks, per component page:
 *   a. every reference in index.html (src / href / poster), in css url() and in the js string literals
 *      resolves to a file, with the EXACT case (Windows forgives case, the CDN does not);
 *   b. a reference never leaves the unit root, and shared files are reached one level up from the page
 *      (../unit-js, ../unit-assets) and two levels up from the stylesheet (CSS url() resolves against the stylesheet);
 *   c. every file under the component's assets/ and under unit-assets/ is referenced by some page;
 *   d. one ?v= on every code reference, identical in all pages; media carries no ?v=;
 *   e. no reference to a host outside the allow-list (fonts and code are local);
 *   f. lazy rule: outside the landing screen no raster <img> without loading="lazy", no <video src>
 *      without preload="none"; inside the landing screen no lazy image.
 * Exit code 1 on any failure. Never shipped.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const UNIT = 'methodica-ar-science-solids-uses-01';
const PARTS = ['01', '02', '03', '04', '05', '06', '07'];
const ALLOWED_HOSTS = ['www.youtube.com', 'www.youtube-nocookie.com', 'www.w3.org', 'lomdot.education.gov.il', 'kata.cet.ac.il'];
const MEDIA = /\.(png|jpe?g|svg|mp4|mp3|woff2|ttf|gif|webp)$/i;
/* Names the producer's code carries in a table nothing reads (06/07: const S0_CHARACTER, declared and
   never used; the clip on s48/s56 comes from the markup). Never requested, so not a 404. The check
   below fails if the table starts being used. */
const DEAD_JS_NAMES = {
  '06': { table: 'S0_CHARACTER', refs: ['assets/video/Character-1-Jetpack.mp4', 'assets/video/Character-2-Jetpack.mp4'] },
  '07': { table: 'S0_CHARACTER', refs: ['assets/video/Character-1-Jetpack.mp4', 'assets/video/Character-2-Jetpack.mp4'] },
};

let pass = 0;
const fails = [];
function ok(cond, msg) { if (cond) pass++; else fails.push(msg); }

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

/* case-exact existence: every path segment must be listed by its parent with the same spelling */
function resolveExact(abs) {
  const rel = path.relative(ROOT, abs);
  if (rel.startsWith('..')) return 'outside';
  let cur = ROOT;
  for (const seg of rel.split(path.sep)) {
    if (!fs.existsSync(cur) || !fs.readdirSync(cur).includes(seg)) return 'missing';
    cur = path.join(cur, seg);
  }
  return fs.statSync(cur).isFile() ? 'file' : 'missing';
}

const referenced = new Set();
const versions = new Set();

function check(part, from, ref, baseDir, isCode) {
  const m = /^([^?#]*)(?:\?v=([^#]*))?/.exec(ref);
  const clean = m[1];
  const abs = path.resolve(baseDir, clean);
  const state = resolveExact(abs);
  ok(state === 'file', `${part} ${from}: "${ref}" -> ${state}`);
  if (state === 'file') referenced.add(path.relative(ROOT, abs).split(path.sep).join('/'));
  if (isCode) { ok(!!m[2], `${part} ${from}: code reference "${ref}" has no ?v=`); if (m[2]) versions.add(m[2]); }
  else ok(!m[2], `${part} ${from}: media reference "${ref}" carries ?v= (a changed asset gets a new name)`);
}

for (const part of PARTS) {
  const dir = path.join(ROOT, `${UNIT}-${part}`);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(dir, 'css', 'style.css'), 'utf8');
  const jsFiles = ['js/main.js', 'js/motion.js'];

  // a/b/d — html attributes
  for (const m of html.matchAll(/\b(src|href|poster)="([^"]+)"/g)) {
    const ref = m[2];
    if (/^(https?:)?\/\//.test(ref)) {
      const host = new URL(ref.startsWith('//') ? 'https:' + ref : ref).host;
      ok(ALLOWED_HOSTS.includes(host), `${part} index.html: external host ${host}`);
      continue;
    }
    if (/^(#|data:|javascript:|mailto:)/.test(ref) || ref === '') continue;
    const isCode = /\.(js|css)(\?|$)/.test(ref);
    check(part, 'index.html', ref, dir, isCode);
    if (/unit-(assets|js|css)\//.test(ref)) ok(/^\.\.\/unit-/.test(ref), `${part} index.html: shared file not reached as ../unit-*: "${ref}"`);
  }
  // a/b — css url()
  for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
    const ref = m[2];
    if (/^data:/.test(ref)) continue;
    if (/^(https?:)?\/\//.test(ref)) { ok(false, `${part} css: external url ${ref}`); continue; }
    check(part, 'css/style.css', ref, path.join(dir, 'css'), false);
    if (/unit-assets\//.test(ref)) ok(/^\.\.\/\.\.\/unit-assets\//.test(ref), `${part} css: shared file not reached as ../../unit-assets: "${ref}"`);
  }
  // a — js string literals that name a media file (resolved against the page)
  for (const f of jsFiles) {
    const js = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of js.matchAll(/(['"`])((?:\.\.\/unit-assets|assets)\/[^'"`\s]+)\1/g)) {
      if (!MEDIA.test(m[2])) continue;
      const dead = DEAD_JS_NAMES[part];
      if (dead && dead.refs.includes(m[2])) {
        ok(js.split('\n').filter(l => !l.includes('platform pass: reflection')).join('\n').split(dead.table).length - 1 === 1, `${part} ${f}: ${dead.table} is used now, and it names the missing ${m[2]}`);
        continue;
      }
      check(part, f, m[2], dir, false);
    }
    for (const m of js.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
      ok(ALLOWED_HOSTS.includes(m[1].toLowerCase()), `${part} ${f}: external host ${m[1]}`);
    }
  }
  // f — lazy rule
  const marks = [...html.matchAll(/^<!-- ===== (s\d+) /gm)];
  const cut = marks.length > 1 ? marks[1].index : html.length;
  const landing = html.slice(0, cut), rest = html.slice(cut);
  ok(!/<img\b[^>]*loading="lazy"/.test(landing), `${part}: a lazy image inside the landing screen`);
  for (const m of rest.matchAll(/<img\b[^>]*>/g)) {
    if (/\bsrc="[^"]+\.(png|jpe?g)"/.test(m[0])) ok(/ loading="lazy"/.test(m[0]), `${part}: raster image without loading="lazy" off the landing screen: ${m[0].slice(0, 90)}`);
    else ok(!/ loading="lazy"/.test(m[0]), `${part}: an SVG icon marked lazy: ${m[0].slice(0, 90)}`);
  }
  for (const m of rest.matchAll(/<video\b[^>]*\bsrc="[^"]+"[^>]*>/g)) {
    ok(/ preload="none"/.test(m[0]) && / data-preload="/.test(m[0]), `${part}: <video src> without preload="none" off the landing screen: ${m[0].slice(0, 90)}`);
  }
  ok(html.includes('unit-js/30-media.js?v='), `${part}: 30-media.js is not loaded`);
}

// c — no orphan under assets/ or unit-assets/
const shipped = [
  ...PARTS.flatMap(p => walk(path.join(ROOT, `${UNIT}-${p}`, 'assets'))),
  ...walk(path.join(ROOT, 'unit-assets')),
].map(f => path.relative(ROOT, f).split(path.sep).join('/'));
for (const f of shipped) ok(referenced.has(f), `orphan: ${f} is referenced by no page`);

// d — one version
ok(versions.size === 1, `?v= values across the pages: ${[...versions].join(', ') || 'none'}`);

console.log(`verify-assets: ${pass} passed, ${fails.length} failed` + (versions.size === 1 ? ` (?v=${[...versions][0]}, ${shipped.length} asset files)` : ''));
for (const f of fails) console.log('  FAIL ' + f);
process.exit(fails.length ? 1 : 0);
