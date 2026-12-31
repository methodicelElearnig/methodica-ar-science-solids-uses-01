/* part.js — component 04 "זווית המנוחה" of methodica-ar-science-solids-uses-01.
 * Hand-written (the platform pass never writes this file; it is listed under hand_written in
 * docs-and-tools/platform-pass/pass-config.json). Loaded after js/main.js, before ../unit-js/70-bridge.js,
 * which turns these tables into the layer's own maps. Source of the map: docs-and-tools/CATALOGUE-MAP.md.
 * Every id must equal metadata/methodica-ar-science-solids-uses-01-04.json (the harness checks both ways). */

var XAPI_COMP_SLUG = 'methodica-ar-science-solids-uses-01-04';
var XAPI_COMP_ID = XAPI_ID_PREFIX + XAPI_COMP_SLUG + '/';
var XAPI_METADATA_FILE = '../metadata/' + XAPI_COMP_SLUG + '.json?v=2026123101';   // ?v= = the pages' (pass-config.json "v")

/* The page's screens, in order. Must equal the generated engine's list (the bridge compares). */
var PART_SCREENS = ['s38', 's40'];

/* screen -> [item suffix, page within the item] */
var PART_ITEMS = {
  s38: ['001', 1],
  s40: ['001', 2]
};

/* question screens: family (70-bridge.js FAMILY), item, and the Kata question(s) the one check answers */
var PART_Q = {
  s40: { kind: 'sc', item: '001', q: ['q1'] }
};

/* YouTube screens -> the item played / paused are reported on */
var PART_VIDEO = { s38: { item: '001' } };

/* Screens whose Continue opens without a check; the open gate is saved and restored (70-bridge.js GATE). */
var PART_GATE = {};

/* Component result (guide 6.4). A unit is right when all its questions are.
   No threshold on screen; one question. Vadim, 12.12.2026: success = the question is right. */
var PART_RESULT = { units: [['001/q1']], need: 1 };

/* The component's last forward button: `completed` goes out on it and it stays disabled (guide 6.5). */
var PART_END = { btn: 's40-check' };
