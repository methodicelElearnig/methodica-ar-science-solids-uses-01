# merge_component_v2.py — changes relative to Shachar's tools/merge_component.py (qa-tool-shape @ 50ce1e4)

Base: his script (leaf discovery, one `<section data-screen>` per leaf, `window.goTo`). Everything below is new or replaced.
Rewritten rather than patched, because the failures were structural.

## Defects found in the original output, and the fix
| # | Defect (qa-tool-shape) | Fix in v2 |
|---|---|---|
| 1 | Same-named assets from different leaves overwritten (`question.jpg` x4 etc.) → wrong images | Per-leaf asset map. Same path + same bytes → shared; same path + different bytes → `<dir>/<leaf>/<name>`. All references in that leaf's HTML/CSS/JS rewritten. Map is in `_reports/component-NN.json` (`renamed_assets`). |
| 2 | Leaf CSS concatenated → later leaf overrides earlier (layout drift) | Every rule scoped with `:where(#sNN, [data-leaf="sNN"])` — zero extra specificity, so the leaf's own cascade is unchanged. Handles `@media/@supports` (recursive), `@font-face` (dedup), `@keyframes` (dedup, rename on conflict), `html/body/:root/#app/*` (shared if identical, otherwise gated by `html/body[data-active-leaf]` / `#app[data-active]`). |
| 3 | Template leftovers: each leaf css still contains rules for the OTHER screens of its source template (`#s2`, `#s4`…). After merging, those ids exist (they are other leaves) → rules hit foreign screens | Selectors anchored on a section id that is not this leaf's are dropped (count per leaf in the report: `dropped_foreign_id_selectors`). The same literal ids in JS resolve to nothing (`__foreign`). |
| 4 | `local.css` / `local-tooltip.js` lost or unscoped | All stylesheets in the leaf's own `<link>` order (style, motion, local) are scoped; every leaf-local script runs inside that leaf's wrapper after `main.js` (original order), with the scoped `document`. |
| 5 | Chrome (flag button, zoom modal, sprites) taken from the first leaf only | Each leaf keeps its own chrome in `<div class="leaf-extra" data-leaf>`; shown only while that leaf is active. |
| 6 | Colliding ids (`lab-*`, `dnd-*`, `img-zoom-*`, `bubble-tail-right`…) | Namespaced `<leaf>-<id>` incl. `for`, `aria-*`, `href="#"`, `url(#)`, CSS selectors. Elements keep answering to the ORIGINAL name via `el.id` (leaf code compares it). |
| 7 | Inline handlers broke when function names collided / were hidden by IIFEs | Handlers are rewritten to `window.__L.<leaf>.<fn>()`; names never collide. |
| 8 | All leaves initialised at page load (hidden layout = 0px, timers/videos running off-screen), N keyboard handlers fired together | Lazy init on first entry (layout measurable, state starts at entry). `document` is a scoped Proxy: `querySelector*/getElementById` resolve inside the leaf first; document-level key/click listeners fire only while the leaf is active; `document.body.appendChild` (drag ghosts) goes to the leaf's own body layer. Leaf scaffold (`advanceScreen/goBack/goTo/catalog*`) is rebound to the component navigation only when the leaf declares it. |
| 9 | `<body>` attributes per leaf ignored (`data-subject-theme="math"`, `data-ws-q`) | Applied while the leaf is active. |
| 10 | Review-mode override | Same contract, active only when `window.__qaReviewMode` is truthy. |
| 11 | Two different `motion.js` engines across leaves (revision 2026-10-12 and 2026-10-18) | **No engine is upgraded or dropped.** Identical in all leaves → copied verbatim. Different → every variant is kept as an unmodified copy inside `js/motion.js`, wrapped only so that its `document` sees just its own leaves' popups and its `window.Motion` is captured; the runtime points `window.Motion` at the active leaf's own variant (`MOTION_OF` map). A *different* `a11y.js` is a hard error (no safe way to combine). |
| 12 | The source ran every leaf in its own window; the merged page has ONE window, so `window.lomdaState` (and other data globals) leaked between leaves | Window globals that a leaf writes (`window.X = …`) and that another leaf also references are stashed on leaving a leaf and restored on re-entry (`GLOBALS` in `main.js`; detected by scan, nothing hard-coded). Uniquely named getters (`s6GetResult` …) stay global. |
| 13 | An earlier draft closed every popup/hint overlay when leaving a leaf, and left body-level layers (drag ghost, tooltips) of inactive leaves visible | Both removed: the source shell keeps a left screen alive exactly as it was, so a leaf returns in the state it was left in (answers, attempts, feedback, hints, completion). Body layers of inactive leaves are `display:none`. No blanket reset and no blanket persistence code exists. |
| 14 | `html/body/:root/#app/*` rules that only SOME leaves carry (e.g. `body{color}`, `*{margin:0}`) were applied to all screens; scoping `*` to the section lost the reset for `html/body/#app` (8px body margin) | A global rule is shared only if every leaf of the component carries the identical rule; otherwise it is gated to the leaves that have it. `*` is gated as `:where(html[data-active-leaf=L], html[data-active-leaf=L] *)` (specificity 0). |
| 15 | A leaf's own `advanceScreen`/`goBack` were replaced by component navigation, which broke leaf-specific logic (an END screen whose Continue does nothing, a route trail) | Only the hand-off primitives `catalogNext` / `catalogPrev` are rebound (advance/back inside the component). The leaf's own functions stay. |
| 16 | `window.addEventListener('DOMContentLoaded'/'load')` boot handlers never ran for leaves that are initialised after page load (missing `data-label`, 1px label width) | Late `DOMContentLoaded`/`load` registrations (window or document) are run once right after the leaf's code. `window` key listeners are active only while the leaf is. |
| 17 | The scoped `document` fell back to the whole page when a query found nothing in the leaf, so one leaf could change another leaf's elements (`querySelectorAll('.cue').forEach(remove)` cleared the sand lab's cues) | The fallback now excludes elements that belong to another leaf; `document.body.querySelector*` is scoped the same way. |
| 18 | Names derived from the leaf's old id (`window[SCR + 'DndGetResult']`) changed when the literal was renamed, so a getter the source exposed disappeared | Leaf `window` assignments go through a shim that mirrors a name beginning with the new id under the old id (both names exist, as in the source) and records the names a leaf wrote. |

## Kept (QA contract)
`<section data-screen="sNN" id="sNN">`, `window.goTo(idOrIndex)`, `window.__qaReviewMode`, `catalog-next/prev` postMessage hand-off.
No shell, no reporting/xAPI code added or modified (identifier counts for xapi/sessionStorage/lomdaState are equal before/after).

## Deterministic
No timestamps; identical source → byte-identical output (verified twice).

## 2026-11-24 (final-source run)
19. `rewrite_js_old_ids` no longer renames literals in a CSS-class context (`class="x-li"`, `className = ...`, `classList.add('x-li')`).
    A class name in JS was being treated like an id literal naming the leaf (here `s11-li` became `s11__foreign-li`, so a bullet style from the leaf's own CSS stopped applying).
    Found by `fulltest.mjs` after the source was refreshed with the last visual fixes; generic (no slide names).

## Media follows the active screen (2026-11-26)
Runtime (`show()`): leaving a screen pauses its `<video>`, `<audio>` and YouTube iframes (YouTube via the postMessage `pauseVideo` command; the player state is tracked from the iframe's own `onStateChange`/`infoDelivery` messages). Returning resumes exactly the media that was playing when the screen was left, from the same position (`playVideo` / `play()`); media the learner had paused, or that had ended, is not started or rewound. Generic (no slide numbers). Tests: `tool/mediatest.mjs` (HTML5 video, 5 screens + learner-paused case), `tool/yttest.mjs` (4 YouTube screens).

## 2026-11-26 (trial converter promoted into this branch's tools/ copy)
No review-mode override on answer buttons (`__qaReviewMode` flag stays defined, nothing reads it); `<meta name="unit-build">`, `unit-source-build`, `window.__UNIT_BUILD` and `?v=` on css/js of every component page. Source: methodica-science-solids-uses-01 @ bdaff37. The main converter in the working workspace is unchanged.

## 2026-11-29 (reconversion, handover of target 18)
Clean conversion (read straight from the unit working tree) of source `methodica-science-solids-uses-01` @ 0541f37 (branch source-fixes-2026-11-24, build stamp 84463c1c4e). Converter unchanged since the 2026-11-26 entry above. Differences in the output: the question-series progress nav ("שאלה 1…N", rendered by the screens, components 02, 03, 05 only) with click-to-navigate, and the new build stamp. No nav in warm-up (01), single-question (04) or peak (06, 07).

## 2026-11-30 (reconversion, approved unit)
Clean conversion of source `methodica-science-solids-uses-01` @ cff4661 (branch source-fixes-2026-11-24, build stamp d470a24062). Converter unchanged since 2026-11-26. Differences in the output: progress nav also on warm-up screens (component 01, s17/s18), spacing under the nav, Back always visible, text colour unification, s39 folder removed (52 screens), new build stamp.
