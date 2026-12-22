# Translation Export Report — יעד 18 במדעים (solids uses)

**Module:** methodica-science-solids-uses-01
**Export type:** first export (no earlier translation export existed for this unit)
**Date:** 2026-12-03 (re-exported; first export was 2026-12-02)
**Source state:** git commit `39bd2e7` (branch `source-fixes-2026-11-24`, unit build stamp `2b27e2ef33`), which includes the 2026-12-03 metadata-review text fixes.
**Languages:** Hebrew (he) → Arabic (ar). All `<target>` cells are empty.
**Regenerate:** `python3 translation/tools/extract_translations.py` (read-only against the build)
**Method:** same as the earlier units (`methodica-gas-uses-01`, `methodica-science-volume-solid-01`), adapted to this unit's file layout. No production file was changed.

## Files

| File | What it is |
|---|---|
| `methodica-science-solids-uses-01-he-ar.xlsx` | Handoff for the translator: one row per string, a yellow column for the Arabic, and a second sheet listing the screens |
| `methodica-science-solids-uses-01-he-ar.xlf` | The same units as XLIFF 1.2, for a CAT tool |
| `translation-screen-manifest.csv` | One row per screen: id, DOM id, title, type, file, number of units |
| `translation-excluded-js.csv` | Hebrew strings found in code but deliberately not exported (see below) |
| `tools/extract_translations.py` | The extractor |

## Totals

| | Count |
|---|---|
| Units | **1660** |
| Screens in the manifest | 52 |
| JS strings that the code joins with `+` (marked in the notes) | 77 |

Units per part: 00 → 12, 01 → 503, 02 → 197, 03 → 276, 04 → 40, 05 → 163, 06 → 289, 07 → 180.

## What differs from the gas unit

- Every screen is its own folder `component-NN/sXX/` with its own `index.html` and `js/`. The unit shell (`index.html` + `shell/unit.js`) joins them. The parts and their screen lists are read from `PARTS` in `shell/unit.js` (7 components, 52 screens; `s39` is not a screen).
- Because each screen has its own JS files, **JS strings are assigned to their own screen**, so there is no screen 99 for JS (the gas unit had one).
- `data-screen` inside the screen files is a leftover from the templates and is not unique (for example `s15` says 0, `s4` says 2, `s6` and `s17` both say 6). IDs use the **folder number** (`sXX`) instead. The manifest's `dom_id` column still shows the section's own `id`.
- `screen_type` comes from the `Template:` line in each screen's `VARIANT.md` (for example `single-choice/image`). Screens built outside a template are marked `local variant`.

## IDs

`18-PP-SS-NNN`: target 18, part (00–07), screen (folder number), running number.

- **Part 00, screen 00** is the unit shell `index.html` (page title, restore message, reset button label).
- **Part 00, screen 99** is `shell/unit.js`: the part titles, the "שקף"/progress labels and the like.
- Page titles (`page-title`) read "מוצקים — רכיב NN, שקף NN (…)". Keep the numbers; translate the words.

## Notes for the translator

1. **HTML tags:** translate the text and keep the tags in place (`<strong>`, `<br>`, `<span …>`).
2. **Repeated strings:** the same Hebrew ("צדקתי?", "שנתחיל?", "המשך", nav labels, hint buttons) appears as many units, one per screen. Translate them the same way every time.
3. **Joined strings:** JS strings that the code joins with `+` are marked in the notes column. Translate them so they still read correctly when joined.
4. Units of measure and science terms (מוצק, נוזל, גרגר, נפח, צפיפות, …) need the Arabic convention the curriculum uses; consistency matters more than variety.

## Needs an engineering decision before Arabic is integrated

Some exported strings are not only display text; the code compares them as keys. They are exported because they hold Hebrew, but translating them in place could break behaviour, or the two sides must be translated **identically**:

- **Dropdown options, `data-value`** (26 units): `li.dq-option[data-value]` on s18 (8), s31 (4) and s52 (14). The JS compares them with the correct-answer strings, for example `S5DQ.correct = { 1: 'מוצק', 2: 'אוסף גרגרים' }` in `component-01/s18/js/main.js:339`, and `o.dataset.value === value` at lines 409 and 421. The visible option text and the `data-value` and the JS answer string must all get the same Arabic.
- **`'נשאר קבוע'`** in `shell/unit.js:43` (the gate for s31) is compared with the option the learner picked on s31 (`data-value="נשאר קבוע"`, `component-03/s31/index.html:109`). If the option is translated, the gate must be updated with it.
- **`data-label`** on `span.nav-label` (about 140 units) is the visible label of the Continue/Back/check button, copied from the label by the JS (`wrap.dataset.label = label`). It should match the label text on the same screen.
- JS strings with a `:key` suffix in `role` (`label`, `action`, `announce`, `t`, …) were not checked one by one against the code.

None of this was checked or changed in this export.

## Excluded on purpose

`translation-excluded-js.csv` lists 11 strings in `shell/unit.js`: the QA-mode bar (`?qa=1`, free navigation) and the "open via a local server" message. They are not shown to learners.

## Not covered by this export (needs separate localization)

- **Video and audio:** the demonstration clips under the screens' `assets/` (for example the sand video on s38) were not examined for narration or burned-in Hebrew.
- **Raster images and SVGs** under `component-NN/sXX/assets/img` were not scanned for burned-in Hebrew; check by eye.
- **Engine and dev files:** `js/motion.js`, `js/a11y.js` and the per-component `component-NN/index.html` QA pages are not part of the learner experience and were excluded. `click-guard.js` and `progress-nav.js` are scanned (the latter holds the question-nav labels).
- **CSS:** Hebrew in `css/*.css` occurs only in comments; nothing exported.
- **Docs and `*.md` files** in the screen folders, `qa-scripts/` and `build-tools/` are not exported.
- **Content open questions** recorded in `VARIANT.md` / `content.todo.md` (for example text the content developer still has to confirm) are exported as they stand in the code. No wording was changed. If copy changes before translation starts, rerun the extractor and compare.
- **Reporting / xAPI:** not part of this unit's code, nothing exported.

## Verification (run on 2026-12-02)

| Check | Result |
|---|---|
| XML well-formed | ✅ |
| Duplicate ids | ✅ 0 (1660 unique) |
| Id shape `^18-\d\d-\d\d-\d{3}$` | ✅ |
| xlsx rows = xlf units | ✅ 1660 = 1660 |
| All `<target>` empty | ✅ |
| Every screen in the manifest is unique and has units | ✅ 52 screens, 52 unique ids |
| Reverse coverage sweep, written independently of the extractor: every Hebrew word run in the in-scope HTML (comments, `<script>`, `<style>` removed) and JS (comments removed) is inside some unit's source or in the excluded list | ✅ 1715 runs checked, 0 uncovered |
| Line-by-line comparison of every unit against its `source-location` | ⚠️ not done; the sweep above checks coverage per file, not the exact line |
| Production files unchanged | ✅ `git status` shows only the new untracked `translation/` folder |
