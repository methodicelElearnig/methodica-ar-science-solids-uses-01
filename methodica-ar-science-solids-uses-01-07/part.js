/* part.js — component 07 "שאלת שיא 2" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-07.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-07';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026123101';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s56', 's57', 's58', 's59', 's60', 's61', 's62'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s56: ['001', 1],
  s57: ['001', 2],
  s58: ['001', 3],
  s59: ['001', 4],
  s60: ['001', 5],
  s61: ['001', 6],
  s62: ['001', 7]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s59: { kind: 'sc', item: '001', q: ['q1'] },
  s60: { kind: 'sc', item: '001', q: ['q2'] },
  s61: { kind: 'sc', item: '001', q: ['q3'] }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = {  };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = {};

/* Component result (guide 6.4). A unit is right when all its questions are.
   s56: "3 סעיפים. עליכם להצליח ב-2 לפחות". */
var PART_RESULT = { units: [['001/q1'], ['001/q2'], ['001/q3']], need: 2, itemIsPart: '001' };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's62-continue', click: true };
