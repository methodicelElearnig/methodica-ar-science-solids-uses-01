/* part.js — component 05 "בואו נאתגר את עצמנו" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-05.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-05';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026122801';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s42', 's43', 's44', 's45', 's46'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s42: ['001', 1],
  s43: ['001', 2],
  s44: ['002', 1],
  s45: ['003', 1],
  s46: ['004', 1]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s43: { kind: 'sc', item: '001', q: ['q1'] },
  s44: { kind: 'dnd', item: '002', q: ['q1'] },
  s45: { kind: 'sc', item: '003', q: ['q1'] },
  s46: { kind: 'dnd', item: '004', q: ['q1'] }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = {  };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = {};

/* Component result (guide 6.4). A unit is right when all its questions are.
   No threshold on screen ("4 שאלות מתקדמות"): the family's 60 % rule -> 3 of 4. */
var PART_RESULT = { units: [['001/q1'], ['002/q1'], ['003/q1'], ['004/q1']], need: 3 };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's46-check' };
