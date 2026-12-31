/* part.js — component 03 "זמן תרגול 2" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-03.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-03';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026123101';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s28', 's29', 's30', 's31', 's32', 's33', 's34', 's35', 's36'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s28: ['001', 1],
  s29: ['001', 2],
  s30: ['002', 1],
  s31: ['003', 1],
  s32: ['004', 1],
  s33: ['005', 1],
  s34: ['005', 2],
  s35: ['006', 1],
  s36: ['006', 2]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s29: { kind: 'sc', item: '001', q: ['q1'] },
  s30: { kind: 'sc', item: '002', q: ['q1'] },
  s31: { kind: 'dq', item: '003', q: ['q1'], as: 'choice' },
  s32: { kind: 'sc', item: '004', q: ['q1'] },
  s34: { kind: 'sc', item: '005', q: ['q1'] },
  s35: { kind: 'mc', item: '006', q: ['q1'] },
  s36: { kind: 'sc', item: '006', q: ['q2'] }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = {  };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = {};

/* Component result (guide 6.4). A unit is right when all its questions are.
   s28: "4 שאלות... ענו נכון על 3 שאלות לפחות כדי להתקדם" -> below 3 of the first 4 the component ends on s32 (success false, score right/4).
   Past it (s33: "עוד 2 שאלות") the component is already passed: the last two units (s35 + s36 are one unit) count in the score only.
   So need = the stop's need: nobody gets past s32 with fewer. MOE, Monday, 31.12.2026; replaces "both last units too" of 12.12.2026. */
var PART_RESULT = { units: [['001/q1'], ['002/q1'], ['003/q1'], ['004/q1'], ['005/q1'], ['006/q1', '006/q2']], need: 3,
                    stop: { after: 's32', units: 4, need: 3, btn: 's32-check' } };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's36-check' };
