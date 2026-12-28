# Metadata review — 27.12.2026

Supplied 27.12.2026 (kept as received in commit `2cc3e75`). Structure equals the Hebrew unit: 7 components, 26 items, 39 questions.
All Arabic answers were found on their screens; option and pair order equals the page.

## Changes made
1. Ids and file names: the Arabic identity.
2. `correctXapiResponsesPattern` and `xapiInteractionComponents`: added by Kata's rule (it rebuilds 39 of 39 Hebrew patterns byte for byte).
3. 28.12.2026, colleague note (components 06 and 07 had the same title and the same `order` 6): `-06` title `السؤال الأكبر` -> `سؤال التحدّي` (the unit's term for שאלת שיא), `-07` title -> `سؤال التحدّي 2` and `order` 6 -> 7. The Hebrew metadata still has both at 6. `?v=` 2026122701 -> 2026122702 (`pass-config.json`, 7 pages, 7 `part.js`). Page `<title>` of 06 and 07 still reads `السؤال الأكبر` (generated text, not changed).
4. 28.12.2026: `?v=` 2026122801; the platform pass now writes the page `<title>` of 06 and 07 from these titles. In Hebrew, 07 became `order` 7, "שאלת שיא 2".


## informationToBot against the screens
Checked on 27.12.2026 in Chrome: attempts, hint timing, pictures and buttons of every question. The same claims stand in the Hebrew unit.
Corrections, exact texts in `bot-fixes.py`. **State: approved and applied (Arabic only), commit `8e19985`.**

| Item | The text says | The screen |
|---|---|---|
| 01-001 | volume card: a picture of a stone | two measuring vessels with water and a stone in each |
| 01-004, 01-005 (screen 1) | hint after the first wrong answer | no hint |
| 01-008 | sand poured into a second measuring cup | into a glass jar |
| 02-005 | the question is marked "א." | no mark |
| 03-001 to 03-004 | hint after the first wrong answer | hint open from the start |
| 06-001 screen 3 | the learner clicks a table row | four buttons beside the table |
| 06-001 screen 4 | cocoa poured from a spoon onto a heap | from a glass jar into a beaker |
| 06-001 screen 6 | researchers looking at test vessels | a machine filling jars with cocoa |
| 07-001 part 3 | hint after the first wrong answer | hint open from the start |

The table inside the YouTube clip of s15 was checked on 27.12.2026: it equals what 01-006 says.
