/* part.js — component 01 "בואו נלמד משהו חדש" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-01.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-01';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026123101';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s3', 's4', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s3: ['001', 1],
  s4: ['001', 2],
  s6: ['002', 1],
  s7: ['003', 1],
  s8: ['003', 2],
  s9: ['003', 3],
  s10: ['004', 1],
  s11: ['005', 1],
  s12: ['005', 2],
  s13: ['006', 1],
  s14: ['006', 2],
  s15: ['006', 3],
  s16: ['007', 1],
  s17: ['007', 2],
  s18: ['008', 1]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s6: { kind: 'dnd', item: '002', q: ['q1'] },
  s8: { kind: 'lab', item: '003', q: ['q1', 'q2', 'q3'] },
  s9: { kind: 'lab', item: '003', q: ['q4', 'q5', 'q6'] },
  s10: { kind: 'sc', item: '004', q: ['q1'] },
  s11: { kind: 'sc', item: '005', q: ['q1'] },
  s12: { kind: 'dnd', item: '005', q: ['q2'] },
  s17: { kind: 'mc', item: '007', q: ['q1'] },
  s18: { kind: 'dq', item: '008', q: ['q1'], as: 'performance' }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = { s15: { item: '006' } };

/* Content clips that are a plain <video> of the page (not YouTube) -> the item and the element's id.
   Only content: the character clips are decoration and never report. */
var PART_CLIP = { s10: { item: '004', el: 's10-video' } };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = { s4: 'flip', s13: 'lab', s14: 'lab', s15: 'yt' };

/* Component result (guide 6.4). A unit is right when all its questions are.
   No threshold on screen. Vadim, 12.12.2026: the 60 % rule over all 12 questions -> 8 of 12 (warm-up s17 / s18 counted). */
var PART_RESULT = { units: [['002/q1'], ['003/q1'], ['003/q2'], ['003/q3'], ['003/q4'], ['003/q5'], ['003/q6'], ['004/q1'], ['005/q1'], ['005/q2'], ['007/q1'], ['008/q1']], need: 8 };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's5dq-check' };
