/* part.js — component 02 "זמן תרגול" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-02.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-02';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026122801';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s20', 's21', 's22', 's23', 's24', 's25', 's26'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s20: ['001', 1],
  s21: ['001', 2],
  s22: ['002', 1],
  s23: ['003', 1],
  s24: ['004', 1],
  s25: ['005', 1],
  s26: ['005', 2]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s21: { kind: 'tf', item: '001', q: ['q1', 'q2', 'q3', 'q4'] },
  s22: { kind: 'sc', item: '002', q: ['q1'] },
  s23: { kind: 'sc', item: '003', q: ['q1'] },
  s24: { kind: 'sc', item: '004', q: ['q1'] },
  s25: { kind: 'sc', item: '005', q: ['q1'] }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = { s26: { item: '005' } };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = { s26: 'yt' };

/* Component result (guide 6.4). A unit is right when all its questions are.
   s20: "5 שאלות, צריך לענות נכון על 4 לפחות". A unit is a screen: s21 is right only when its 4 rows are (as the source shell counted it). */
var PART_RESULT = { units: [['001/q1', '001/q2', '001/q3', '001/q4'], ['002/q1'], ['003/q1'], ['004/q1'], ['005/q1']], need: 4 };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's26-continue' };
