#!/usr/bin/env node
/* verify-metadata.js — the maps in <component>/part.js against metadata/, the pages and Kata's
 * patterns, both ways. Static: no browser, no dependencies. Never shipped.
 *
 *   node _test/verify-metadata.js
 *
 * A wrong id is the quietest failure there is: the statement is accepted and attached to nothing.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const lib = require('./lib');

const T = lib.reporter('verify-metadata');
const read = f => fs.readFileSync(path.join(lib.ROOT, f), 'utf8');
const TYPE_OF = {            /* family (+ dropdown mode) -> the questionType Kata must hold */
  sc: ['choice'], mc: ['choice'], tf: ['true-false'], lab: ['true-false'], dnd: ['matching'],
  'dq:choice': ['choice'], 'dq:matching': ['matching'], 'dq:performance': ['performance']
};

const ident = read('unit-js/10-identity.js');
const loader = read('unit-js/50-loader.js');
const unit = JSON.parse(read(`metadata/${lib.UNIT}_unit.json`).replace(/^﻿/, ''));
T.ok(new RegExp(`window\\.XAPI_UNIT_ID = '${unit.id}';`).test(ident), '10-identity.js: XAPI_UNIT_ID is not the id of the unit metadata');
T.ok(/var RESUME_ENABLED = true;/.test(ident), '10-identity.js: RESUME_ENABLED is not true');
T.ok(/RESUME_ENABLED \? 'xapi-720-l\.js' : 'xapi-720-i\.js'/.test(loader), '50-loader.js: the library is not -l (with resume) / -i');
T.ok(/\/xapi-720-\[ghijkl\]\\\.js\//.test(loader), '50-loader.js: the XAPI_USING_G regex does not contain the letter l');

const patterns = lib.kataPatterns();
const seenPatterns = {};

for (const part of lib.PARTS) {
  const P = lib.loadPart(part), cfg = P.cfg, meta = P.meta, tag = part;
  const html = read(`${P.slug}/index.html`);

  /* ids */
  T.ok(cfg.XAPI_COMP_SLUG === P.slug, `${tag}: XAPI_COMP_SLUG is ${cfg.XAPI_COMP_SLUG}`);
  T.ok(cfg.XAPI_COMP_ID === meta.id, `${tag}: XAPI_COMP_ID ${cfg.XAPI_COMP_ID} is not the metadata id ${meta.id}`);
  T.ok(/\/$/.test(cfg.XAPI_COMP_ID), `${tag}: XAPI_COMP_ID does not end in "/"`);
  T.ok(meta.id.replace(/\/$/, '').split('/').pop() === P.slug, `${tag}: the folder name is not the last segment of the metadata id`);
  T.ok(P.slug === P.slug.toLowerCase(), `${tag}: the slug has a capital letter`);
  T.ok(meta.learningUnitId === unit.id, `${tag}: learningUnitId is not the unit id`);
  const mf = /^([^?]+)\?v=(\d+)$/.exec(cfg.XAPI_METADATA_FILE) || [];
  T.ok(!!mf[1] && fs.existsSync(path.join(lib.ROOT, P.slug, mf[1])), `${tag}: XAPI_METADATA_FILE does not resolve, or has no ?v=`);
  T.ok(html.indexOf(`part.js?v=${mf[2]}"`) >= 0, `${tag}: the metadata address carries ?v=${mf[2]}, not the page's version`);

  /* screens */
  const sections = [...html.matchAll(/<section class="screen[^"]*" data-screen="(s\d+)"/g)].map(m => m[1]);
  T.eq(cfg.PART_SCREENS, sections, `${tag}: PART_SCREENS is not the page's screens`);
  T.eq(Object.keys(cfg.PART_ITEMS), sections, `${tag}: PART_ITEMS does not have exactly one entry per screen, in order`);

  /* items: both ways, contiguous, pages 1..n */
  const metaItems = meta.subContent.map(it => it.id.replace(/\/$/, '').slice(-3));
  const mapItems = [...new Set(sections.map(s => cfg.PART_ITEMS[s][0]))];
  T.eq(mapItems, metaItems, `${tag}: items of the map (in screen order) are not the metadata items (in order)`);
  meta.subContent.forEach(it => {
    T.ok(it.id === meta.id + P.slug + '-' + it.id.replace(/\/$/, '').slice(-3) + '/', `${tag}: item id ${it.id} is not <component id><slug>-NNN/`);
  });
  const pages = {};
  let prev = null; const closed = {};
  sections.forEach(s => {
    const [it, pg] = cfg.PART_ITEMS[s];
    if (it !== prev) { T.ok(!closed[it], `${tag} ${s}: item ${it} comes back after another item (an item must be one run of screens)`); if (prev) closed[prev] = 1; prev = it; }
    pages[it] = (pages[it] || 0) + 1;
    T.ok(pg === pages[it], `${tag} ${s}: page ${pg} of item ${it}, expected ${pages[it]}`);
    T.ok(/^\d{3}$/.test(it), `${tag} ${s}: item suffix "${it}" is not three digits`);
  });

  /* questions: every Kata question answered by exactly one screen, nothing else answered */
  const declared = {};
  meta.subContent.forEach(it => (it.questions || []).forEach(q => {
    const key = it.id.replace(/\/$/, '').slice(-3) + '/' + q.questionId.split('/').pop();
    declared[key] = q;
    T.ok(q.questionId === it.id + q.questionId.split('/').pop(), `${tag}: question id ${q.questionId} is not <item id>qN`);
  }));
  const mapped = {};
  Object.keys(cfg.PART_Q).forEach(s => {
    const q = cfg.PART_Q[s];
    T.ok(sections.indexOf(s) >= 0, `${tag}: PART_Q names ${s}, which is not a screen`);
    T.ok(cfg.PART_ITEMS[s] && cfg.PART_ITEMS[s][0] === q.item, `${tag} ${s}: PART_Q item ${q.item} is not the screen's item`);
    const fam = q.kind === 'dq' ? 'dq:' + q.as : q.kind;
    T.ok(!!TYPE_OF[fam], `${tag} ${s}: unknown family ${fam}`);
    q.q.forEach(k => {
      const key = q.item + '/' + k;
      T.ok(!mapped[key], `${tag}: question ${key} is answered by two screens (${mapped[key]} and ${s})`);
      mapped[key] = s;
      const d = declared[key];
      if (!T.ok(!!d, `${tag} ${s}: question ${key} is not in the metadata`)) return;
      T.ok((TYPE_OF[fam] || []).indexOf(d.questionType) >= 0, `${tag} ${s}: family ${fam} answers ${key}, which Kata holds as ${d.questionType}`);
      if (q.kind === 'mc') T.ok(d.correctAnswers.length > 1, `${tag} ${s}: multi choice on ${key}, but one correct answer in the metadata`);
      if (q.kind === 'sc') T.ok(d.correctAnswers.length === 1, `${tag} ${s}: single choice on ${key}, but ${d.correctAnswers.length} correct answers in the metadata`);
    });
    if (q.kind === 'tf' || q.kind === 'lab') T.ok(q.q.length > 1, `${tag} ${s}: a row screen with one question`);
  });
  Object.keys(declared).forEach(key => T.ok(!!mapped[key], `${tag}: Kata question ${key} is answered by no screen (it would stay silent)`));

  /* option order: a single / multi choice is reported by INDEX among the screen's options, so the
     options must stand in the metadata's `answers` order */
  const norm = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/[‎‏ְ-ׇ]/g, '').replace(/[\s"״“”'’׳.,:;!?()\-–—]+/g, '');
  Object.keys(cfg.PART_Q).forEach(s => {
    const q = cfg.PART_Q[s];
    if (q.kind !== 'sc' && q.kind !== 'mc') return;
    const i0 = html.indexOf(`data-screen="${s}"`), i1 = html.indexOf('<!-- ===== s', i0);
    const body = html.slice(i0, i1 < 0 ? html.length : i1);
    const opts = [...body.matchAll(/<button class="scq-opt[^>]*>([\s\S]*?)<\/button>/g)].map(m => norm(m[1]));
    const d = declared[q.item + '/' + q.q[0]];
    if (!d || !Array.isArray(d.answers)) return;
    T.ok(opts.length === d.answers.length, `${tag} ${s}: ${opts.length} options on the screen, ${d.answers.length} answers in the metadata`);
    d.answers.forEach((a, i) => {
      const text = norm(a);
      T.ok(opts[i] !== undefined && (opts[i] === '' || opts[i].indexOf(text) >= 0 || text.indexOf(opts[i]) >= 0),
        `${tag} ${s}: option ${i + 1} on the screen is not answer ${i + 1} of the metadata ("${a.slice(0, 40)}")`);
    });
  });

  /* result rule: every mapped question in exactly one unit */
  const inUnit = {};
  (cfg.PART_RESULT.units || []).forEach(u => u.forEach(k => { T.ok(!inUnit[k], `${tag}: ${k} is in two result units`); inUnit[k] = 1; T.ok(!!mapped[k], `${tag}: result unit names ${k}, which no screen answers`); }));
  Object.keys(mapped).forEach(k => T.ok(!!inUnit[k], `${tag}: question ${k} is in no result unit`));
  T.ok(cfg.PART_RESULT.need >= 1 && cfg.PART_RESULT.need <= cfg.PART_RESULT.units.length, `${tag}: need ${cfg.PART_RESULT.need} of ${cfg.PART_RESULT.units.length} units`);
  if (cfg.PART_RESULT.stop) {
    T.ok(sections.indexOf(cfg.PART_RESULT.stop.after) >= 0 && html.indexOf(`id="${cfg.PART_RESULT.stop.btn}"`) >= 0, `${tag}: the stop screen or its button does not exist`);
  }
  if (cfg.PART_RESULT.itemIsPart) T.ok(mapItems.length === 1 && mapItems[0] === cfg.PART_RESULT.itemIsPart, `${tag}: itemIsPart, but the component has ${mapItems.length} items`);

  /* end button, gates, videos */
  const lastBody = html.slice(html.lastIndexOf('<!-- ===== s'));
  T.ok(lastBody.indexOf(`id="${cfg.PART_END.btn}"`) >= 0, `${tag}: PART_END.btn #${cfg.PART_END.btn} is not on the last screen`);
  Object.keys(cfg.PART_GATE).forEach(s => T.ok(sections.indexOf(s) >= 0 && !cfg.PART_Q[s], `${tag}: gate screen ${s} does not exist or is a question screen`));
  Object.keys(cfg.PART_CLIP || {}).forEach(s => T.ok(cfg.PART_ITEMS[s] && cfg.PART_ITEMS[s][0] === cfg.PART_CLIP[s].item && html.indexOf(`<video id="${cfg.PART_CLIP[s].el}"`) >= 0, `${tag}: clip of ${s} is not on item ${cfg.PART_CLIP[s].item}, or its <video> is missing`));
  Object.keys(cfg.PART_VIDEO).forEach(s => T.ok(sections.indexOf(s) >= 0 && cfg.PART_ITEMS[s][0] === cfg.PART_VIDEO[s].item, `${tag}: video screen ${s} is not on item ${cfg.PART_VIDEO[s].item}`));

  /* page contract */
  const tags = [...html.matchAll(/<script src="([^"?]+)\?v=/g)].map(m => m[1]);
  T.eq(tags, ['../unit-js/10-identity.js', '../unit-js/20-xapi.js', '../unit-js/25-report.js', '../unit-js/40-resume.js', '../unit-js/50-loader.js',
    'js/motion.js', '../unit-js/a11y.js', 'js/main.js', '../unit-js/30-media.js', 'part.js', '../unit-js/70-bridge.js', '../unit-js/90-boot.js'], `${tag}: script order`);
  T.ok(/<link rel="preload" as="script" fetchpriority="high" href="https:\/\/lomdot\.education\.gov\.il\/metodica\/720active\/common\/xapi-720-l\.js">/.test(html), `${tag}: the head does not preload xapi-720-l.js (no ?v=, no crossorigin)`);
  T.ok(/<body[^>]*>\n<div id="boot-cover" style="position:fixed;inset:0;z-index:9999;background:#fff"><\/div>/.test(html), `${tag}: the boot cover is not the first thing in <body>`);
  T.ok(html.indexOf("if (/[?&]registration=/.test(location.search)) window.__resumeInFlight = true;") >= 0, `${tag}: the inline net does not raise __resumeInFlight`);
  ['report-modal', 'report-thanks-modal', 'report-confirm-modal'].forEach(id => {
    T.ok(new RegExp(`<div id="${id}"[^>]*\\bhidden\\b`).test(html.replace(/\n\s*/g, ' ')), `${tag}: #${id} is missing or not hidden`);
  });
  T.ok(html.indexOf('id="report-modal"') > html.lastIndexOf('</section>'), `${tag}: the report dialogs are not after the last screen`);

  /* Kata patterns: one per declared question; equal to the string the layer builds from the repo's metadata */
  Object.keys(declared).forEach(key => {
    const q = declared[key], pk = `${P.slug}/${P.slug}-${key}`;
    seenPatterns[pk] = 1;
    const pat = patterns[pk];
    if (!T.ok(Array.isArray(pat) && pat.length > 0, `${tag}: no Kata pattern for ${key}`)) return;
    let exp;
    if (q.questionType === 'choice') exp = q.answers.filter(a => q.correctAnswers.indexOf(a) >= 0).join('[,]');
    else if (q.questionType === 'true-false') exp = q.correctAnswers[0];
    else if (q.questionType === 'matching') exp = q.correctAnswers.map(c => c.source + '[.]' + c.target).join('[,]');
    else if (q.questionType === 'performance') exp = q.correctAnswers.map(c => c.stepId + '[.]' + c.response).join('[,]');
    T.ok(pat.indexOf(exp) >= 0, `${tag}: ${key}: the repo's metadata gives "${String(exp).slice(0, 60)}", Kata's pattern is "${String(pat[0]).slice(0, 60)}" (Kata changed, or the repo did)`);
  });
}
Object.keys(patterns).forEach(k => T.ok(!!seenPatterns[k], `kata-patterns.json has ${k}, which the metadata does not declare`));

process.exit(T.done());
