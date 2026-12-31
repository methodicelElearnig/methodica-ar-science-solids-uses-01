# Catalogue map — methodica-ar-science-solids-uses-01

> **Arabic twin.** Inherited on 27.12.2026 from the Hebrew unit methodica-science-solids-uses-01 (branch vadimr/feat/reporting-resume, `5bc8a60`).
> The code facts hold here; dates, Kata, CDN and test counts below describe the **Hebrew** unit. What differs in Arabic: `CLAUDE.md`.

Screen ↔ item ↔ question, built 12.12.2026 from `metadata/` (as supplied) and the seven pages.
7 components, 52 screens, 26 items, 39 questions (23 choice, 10 true-false, 4 matching, 2 performance).

**How the map was fixed.** Each item's `informationToBot` lists its screens ("מסך 1 — …"); items with no list are
one screen. The counts add up to the component's screens exactly, in order, in all seven components.
**Texts checked.** 128 answer texts (options, sources, targets, step values) from the metadata were looked up on
their screen or in that screen's script: 128 found.

## Map

Hints: "start" = shown with the question (sends no `requested`); "after wrong" = revealed by the first wrong answer;
"—" = not established yet. The attempts and hints columns come from a first reading of the screen code; the
reporting phase re-derives them per screen before any hook is written.

### 01 בואו נלמד משהו חדש — instruction, required, order 1

| Item | Title | Screens | Question → screen | Kind on screen | Attempts |
|---|---|---|---|---|---|
| 001 | התכונות המשותפות לכל המוצקים | s3, s4 | — | opening; 3 flip cards (gate: all flipped) | — |
| 002 | איזו בדיקה מתאימה לכל תכונה? | s6 | q1 matching | drag 3 tests to 3 properties | 1 |
| 003 | מעבדה: מתכת ופלסטלינה | s7, s8, s9 | q1–q3 true-false → s8; q4–q6 → s9 | lab: 3 drags, then 3 yes/no, one check | 1 |
| 004 | חול – מוצק או לא? | s10 | q1 choice | single choice, with a clip | 2 |
| 005 | מהי שאלת חקר? | s11, s12 | q1 choice → s11; q2 matching → s12 | single choice; sort 8 sentences into 2 bins | 2; 1 |
| 006 | בדיקת חול: ערימה וגרגר בודד | s13, s14, s15 | — | two labs (gate: lab done); YouTube (gate: watched) | — |
| 007 | שאלת חימום: התכונות המשותפות | s16, s17 | q1 choice (3 correct) → s17 | multi choice | 2 |
| 008 | שאלת חימום: חול | s18 | q1 performance (matching until 22.12.2026) | 2 dropdowns | 2 |

### 02 זמן תרגול — practice, required, order 2 — "5 שאלות, צריך לענות נכון על 4 לפחות"

| Item | Title | Screens | Question → screen | Kind | Attempts | Hint |
|---|---|---|---|---|---|---|
| 001 | האם החומר מוצק? | s20, s21 | q1–q4 true-false → s21 | 4 rows yes/no, one check | 1 | start |
| 002 | המלח של רוני | s22 | q1 choice | single choice | 1 | — |
| 003 | שאלת חקר על אבקת קמח | s23 | q1 choice | single choice | 2 | — |
| 004 | הפלסטלינה של מירה ויסמין | s24 | q1 choice | single choice | 2 | after wrong |
| 005 | הבצק שמשנה צורה | s25, s26 | q1 choice → s25 | single choice; s26 YouTube (gate: watched) | 1 | start |

### 03 זמן תרגול 2 — practice, not required, order 3, recommendedAfterFail → 02 — "4 שאלות… ענו נכון על 3 שאלות לפחות כדי להתקדם"; s33 "עוד 2 שאלות"

| Item | Title | Screens | Question → screen | Kind | Attempts | Hint |
|---|---|---|---|---|---|---|
| 001 | הסוכר שנשפך | s28, s29 | q1 choice → s29 | single choice | 2 | start |
| 002 | גרגר אורז בודד | s30 | q1 choice | single choice | 2 | start |
| 003 | נפח מוצק במעבר בין כלים | s31 | q1 choice | 1 dropdown | 2 | — |
| 004 | האם חימר הוא מוצק? | s32 | q1 choice | single choice | 2 | start |
| 005 | אבקת כביסה | s33, s34 | q1 choice → s34 | single choice | 2 | after wrong |
| 006 | האם קמח הוא מוצק? | s35, s36 | q1 choice (3 correct) → s35; q2 choice → s36 | multi choice; single choice | 2; 2 | — |

### 04 זווית המנוחה — both, required, order 4

| Item | Title | Screens | Question → screen | Kind | Attempts | Hint |
|---|---|---|---|---|---|---|
| 001 | זווית המנוחה והארינמל (`video`) | s38, s40 | q1 choice → s40 | s38 YouTube (not gated); single choice | 1 | start |

### 05 בואו נאתגר את עצמנו — practice, not required, order 5 — "4 שאלות מתקדמות", no threshold on screen

| Item | Title | Screens | Question → screen | Kind | Attempts | Hint |
|---|---|---|---|---|---|---|
| 001 | הבדיקה של נועם | s42, s43 | q1 choice → s43 | single choice | 2 | — |
| 002 | ניסוי באבקת סוכר | s44 | q1 matching | drag to 3 labels | 1 | start |
| 003 | המבנה הפנימי של הג'לי | s45 | q1 choice | single choice | 2 | — |
| 004 | החיטה באונייה | s46 | q1 matching | drag into a 2-column table | 1 | — |

### 06 שאלת שיא — practice, assessment, required, order 6 — "4 סעיפים. עליכם להצליח ב-3 לפחות"

| Item | Title | Screens | Question → screen | Kind | Attempts |
|---|---|---|---|---|---|
| 001 | אבקת הקקאו במפעל המזון | s48–s54 | q1 choice → s50; q2 choice → s51; q3 performance → s52; q4 choice → s53 | single choice ×3; 5 dropdowns | 2 each |

### 07 שאלת שיא 2 — practice, assessment, required, order 6 — "3 סעיפים. עליכם להצליח ב-2 לפחות"

| Item | Title | Screens | Question → screen | Kind | Attempts |
|---|---|---|---|---|---|
| 001 | צעצוע הג'לי | s56–s62 | q1 choice → s59; q2 choice → s60; q3 choice → s61 | s58 four result clips (not gated); single choice ×3 | per screen |

## Gates — approved by Vadim, 12.12.2026

Guide §6.4: a threshold the screen promises is enforced in code; below it the component sends `completed` with
`success:false` and navigates nowhere (Kata routes). The source's `shell/unit.js` `GATES` table (dropped by the
converter) is the reference for what the producer meant.

| Component | On screen | Source shell | Rule (in `part.js`) |
|---|---|---|---|
| 01 | no promise | no gate | the 60 % rule over **all 12 questions** (8 of 12); warm-up s17/s18 counted (they are Kata questions). |
| 02 | 4 of 5 | `g02` need 4 of s21–s25 | **4 of 5**, where the unit is the screen: s21 counts as right only when all 4 rows are right (as the shell did). Kata still gets 4 `answered` for s21. Score = right screens / 5. |
| 03 | 3 of 4 "כדי להתקדם", then 2 more | `g03a` need 3 of s29–s32 else STOP; `g03b` need 2 of {s34, s35+s36} else STOP | **stop after s32** below 3 of 4 (`completed`, `success:false`, score right/4, s33 not reached), as materials-climate-01 did on S22. Past the stop: success needs both of the last two as well (s35 and s36 count as one). |
| 04 | no promise | no gate | one question: success = it is right. |
| 05 | no threshold | no gate | **60 %** of 4 (3 of 4), the family rule where the screen promises nothing. |
| 06 | 3 of 4 | `g06` need 3 of s50–s53 | **3 of 4**. |
| 07 | 2 of 3 | `g07` need 2 of s59–s61 | **2 of 3**. |

After every component's last forward click: component `completed`, button disabled, no navigation. The shell's
routes (02 pass → 04, 02 fail → 03, 06 fail → 07, 18 → 20 …) are Kata's business now.

## Open points

1. **01 and 04 result rule** — settled 12.12.2026 (table above).
2. **06 q3, one order only.** The sentence reads "שומר על ___ ועל ___" (menus 2 and 3: נפחו, צורתו). Checked in the
   screen code: s52 compares each menu with its own value, so "צורתו … נפחו" is marked wrong although it is equally
   true. The report follows the screen. For Noa / Vadim: a content decision, not a reporting one.
3. **31.12.2026: 07 is back to `order: 6`, as 06, both required (MOE, Monday); the title stays "שאלת שיא 2".** History: settled 28.12.2026, 07 was `order: 7`, titled "שאלת שיא 2"** (as "זמן תרגול 2"). Before: 06 and 07 both `order: 6`, both `isRequired: true`, both "שאלת שיא". In the shell 07 was the route after
   failing 06, but 07's `recommendedAfterFail` is empty. Left as supplied (materials-climate-01 kept two `order: 6`).
   For Nimrod.
4. **03 `recommendedAfterFail` → 02** while 03 is the route *after failing* 02. The field reads "recommended after
   failing …", so it looks right; listed so that it is confirmed once.
5. **04 `componentPurpose: both`**, one video and one question. Left as supplied.
6. **s10** carries the hidden text "סרטון חסר — תמונה זמנית" next to a clip that exists. For Noa.
7. **s21 / s8 / s9: one check, several Kata questions.** One `answered` per Kata question, all sent on the same click.
