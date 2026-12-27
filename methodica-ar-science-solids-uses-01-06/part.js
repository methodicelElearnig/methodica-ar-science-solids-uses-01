/* part.js — component 06 "שאלת שיא" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-06.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-06';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026122701';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s48', 's49', 's50', 's51', 's52', 's53', 's54'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s48: ['001', 1],
  s49: ['001', 2],
  s50: ['001', 3],
  s51: ['001', 4],
  s52: ['001', 5],
  s53: ['001', 6],
  s54: ['001', 7]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s50: { kind: 'sc', item: '001', q: ['q1'] },
  s51: { kind: 'sc', item: '001', q: ['q2'] },
  s52: { kind: 'dq', item: '001', q: ['q3'], as: 'performance' },
  s53: { kind: 'sc', item: '001', q: ['q4'] }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = {  };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = {};

/* Component result (guide 6.4). A unit is right when all its questions are.
   s48: "4 סעיפים. עליכם להצליח ב-3 לפחות". */
var PART_RESULT = { units: [['001/q1'], ['001/q2'], ['001/q3'], ['001/q4']], need: 3, itemIsPart: '001' };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's54-continue', click: true };
