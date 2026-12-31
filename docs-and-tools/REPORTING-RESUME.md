# Reporting and resume — methodica-ar-science-solids-uses-01

> **Arabic twin.** Inherited on 27.12.2026 from the Hebrew unit methodica-science-solids-uses-01 (branch vadimr/feat/reporting-resume, `5bc8a60`).
> The code facts hold here; dates, Kata, CDN and test counts below describe the **Hebrew** unit. What differs in Arabic: `CLAUDE.md`.

State 12.12.2026: **reporting and resume work locally against the stub library; nothing is in Kata or on the CDN.**

## How the layer is attached

The component pages are generated, so nothing is written inside a leaf. Three things carry the layer:

| Piece | Where | What |
|---|---|---|
| Shared layer | `unit-js/10-identity`, `20-xapi`, `25-report`, `40-resume`, `50-loader`, `90-boot`, `unit-css/25-report.css` | Copied from methodica-science-gas-uses-01 (`f02e86b`); ids and storage keys retargeted, `RESUME_ENABLED = true`, `RESULT_KEYS = []`, first-screen Back found by position. Library `xapi-720-l.js`, gate regex `[ghijkl]`. |
| Platform pass | `docs-and-tools/platform-pass/apply.py`, steps `t_reflect`, `t_platform` | Reflection tables `window.__L.<screen>.__v / .__f`; head preloads, boot cover, report dialogs, script order; five engine hooks through `__pf()`. |
| Bridge | `unit-js/70-bridge.js` + `<component>/part.js` | Turns the leaves' own state into the layer's calls. |

Script order in every page: `10, 20, 25, 40, 50, js/motion.js, a11y.js, js/main.js, 30-media.js, part.js, 70-bridge.js, 90-boot.js`, one `?v=`.

**Screens are numbers for the layer**: the 0-based index in the page. The engine's `goTo()` accepts an index, so
`40-resume.js` (`goTo(savedScreen)`, `#screen=N`) works unchanged. The page ids (s3 … s62) appear only in `part.js`.

## How an answer is reported

Each question family keeps an attempts counter in its closure. The bridge listens in the capture phase
(`click`, `keydown`, `keyup`, `pointerup`, `touchend`, `change`) and looks again on a 0 ms timer. When the counter
grew, it sends `xapiAnswered` with the selection from the snapshot taken **before** that event (a failed last
attempt repaints the board with the solution). It does not matter how the check was started.

| Family | Screens | Counter / done | Selection | Sent as |
|---|---|---|---|---|
| `sc` single choice | 22 screens | `s6Attempts` / `s6Answered` | `s6Selected` → index among `.scq-opt[data-id]` | `{choices:[index]}` |
| `mc` multi choice | s17, s35 | `s6mcAttempts` / `s6mcDone` | `s6mcSelected` → indexes in `s6mcState.ids` | `{choices:[…]}`, `answers` order |
| `tf` true/false rows | s21 | `s7Attempts` / `s7Answered` | `s7Selections` | one statement per row, `{value: bool}` |
| `lab` yes/no rows | s8, s9 | `answered` | `sel` | one statement per row, `{value: bool}` |
| `dq` dropdowns | s18, s31, s52 | `s5dqState().attempts` / `.done` | `.selections` / `.selection` | s18, s52 `{steps:[…]}`, s31 `{choices:[text]}` |
| `dnd` drag boards | s6, s12, s44, s46 | `attempts` / `done` | `place` | `{pairs:[{source:text,target:text}]}` |

`isLast` = the family's own "done" flag after the attempt. The response string is built by `20-xapi.js` from the
metadata text (guide §6.3c), never from the screen.

- **Hints.** A question screen's `…-hint-overlay` losing `.hidden` sends `requested` once per Kata question of the
  screen (hints ledger). The `…-table-hint-overlay` elements re-show a data table and are not hints.
- **No `answered`:** s4 flip cards, s13/s14 labs, s58 clips, and every text screen. Their items only open and close.
- **YouTube** (s15, s26, s38): the players' own postMessage states feed `xapiYouTubeState` on the screen's item.
  The s10 clip (`<video>`) is not reported.
- **Back never closes an item**; that is the layer's rule and is unchanged.

## Component result and the last click

`PART_RESULT` in each `part.js`: units of questions, a unit is right when all its questions are; `need` units for
success; score = right units / units. The rules are those of [CATALOGUE-MAP.md](CATALOGUE-MAP.md), approved by
Vadim on 12.12.2026 (including 01, 04 and the stop in 03, where the screen promises nothing or less).

| Component | Rule in `part.js` | End of component |
|---|---|---|
| 01 | 8 of 12 questions (60 %) | Continue on s18 |
| 02 | 4 of 5 screens (s21 right only with all 4 rows) | Continue on s26 |
| 03 | below 3 of the first 4: stop on s32 (`success:false`, score right/4); else passed (`success:true`), whatever the last two units give; they count in the score (MOE, 31.12.2026) | Continue on s32 (stop) or s36 |
| 04 | the one question | Continue on s40 |
| 05 | 3 of 4 | Continue on s46 |
| 06 | 3 of 4; the item's `completed` carries the same result | "סיימתי" on s54 |
| 07 | 2 of 3; same | "סיימתי" on s62 |

The last click sends the open item's `completed`, then the component's, disables the button and navigates nowhere
(guide §6.5). On s54 / s62 the producer's handler does nothing by design, so the bridge reports from the click itself.
The engine's `catalog-next` message still goes out for Noa's QA tool (`?cat=1`).

## Resume

One v5 document per component (the donor layer's shape), addressed by `?registration`. The layer owns reading,
writing, the restore sequence and the hardening contract (no write before the restore, a failed read closes the
writes, leave save through `saveState720OnLeave`). The bridge supplies the payload and puts a screen back.

**Payload** (`capturePartPayload`): `currentScreen` (page index), `qResults`, `hist`, `gates`, `nav`, `stopped`.

- `hist[screen]` = the learner's **submitted** attempts, in order (the selection of each). Nothing unsubmitted is saved.
- **A question screen comes back by replay**: its saved attempts are fed to the screen's own select and check
  functions (`REPLAY` in `70-bridge.js`). Marks, locks, the hint button, the button label, the Retry gate and the
  feedback popup are therefore exactly what the unit itself produces; there is no hand-written painter to drift.
  A leaf is initialised on first entry, so the replay runs the first time the screen is shown after a restore,
  inside `restoreScreenUI`, where the layer keeps statements silent.
- `gates[screen]` = gates that open without a check (`PART_GATE`): `flip` (s4: which cards were revealed),
  `yt` (s15, s26: the clip was watched to the end), `lab` (s13, s14: the lab was completed). A gate that opens by
  itself is saved within a second.
- `nav` = the question-series nav's outcomes. The screens keep them in sessionStorage, which a second device does
  not have; the payload carries them across.
- `stopped` = component 03 ended on s32. With the layer's `done` ledger it keeps that button shut after a reload.

**Known limits, by design**
- Labs (s8, s9, s13, s14): the answers, the verdict and the open Continue come back; the experiment's animation is
  not replayed, so the objects stand where a fresh screen puts them.
- An unfinished lab or an unsubmitted selection starts over.
- A scroll-gated feedback popup must be scrolled again after a reload.

## Verified so far (Chrome, stub library, 12.12)

Reporting:

- 04 end to end: component and item `initialized`, `requested.1`, `answered.last` with the metadata text, item and
  component `completed` (`success:false`), end button disabled.
- One attempt in every family (s6, s8, s12, s17, s18, s21, s31, s44, s46, s52), right and wrong: verbs, question
  ids and response strings as expected; a multi-select clicked in reverse comes out in `answers` order.
- 03: 2 of 4 → stop on s32, component `completed` `success:false` score 0.5, button disabled, screen stays.
- 06: "סיימתי" → item and component `completed`, button disabled.

Resume (answer, reload with the same registration, look):
- 03: lands on the saved screen; s31 (dropdown) resolved with "המשך"; s30 resolved with its mark and feedback;
  s29 after one wrong attempt shows the wrong mark and keeps the check shut for the same answer (Retry gate).
- 01: drag boards s6 (right) and s12 (wrong, solution view), lab s8, multi-choice s17 after one wrong attempt,
  dropdowns s18, flip cards s4 and the watched clip s15 all come back; Continue is open where it was.
- 03 stopped on s32: after a reload the button is disabled, a forced click does not advance, and the component
  `completed` is still sent once.
- In every case: no new `answered`, `requested` or `completed` after the reload, `__dupes()` empty, no console error.

## Suites (12.12.2026)

`_test/README.md` has the commands. On the final code: `verify-assets` 985, `verify-metadata` 969, `verify-report`
351, `resume-flow` 196 (with a second device), 23 of 23 mutations caught, and the reconversion test (Noa's converter
on source `39bd2e7` + the pass) reports IDENTICAL. What the suites do not cover is listed in the README.

## Not done yet

- Package, CDN upload, live Kata rounds (probes, runbook checks, Slow 4G), publishing.
- By hand before the package: one issue report sent from a page; the clips' `played` / `paused` on a live page.

## YouTube `paused` (fixed 13.12.2026, `?v=2026121301`)

Found on the first live Kata rounds: `played` went out, `paused` never did. Two causes in `unit-js/70-bridge.js`:
the layer's `xapiYouTubeState` keeps its played / paused state on the player object it is handed, and the bridge
handed it a new object on every message; and the engine pauses a clip when its screen is left, but that PAUSED
message arrives when another screen is already current. Now there is one player object per YouTube frame for the
life of the page, it remembers its screen and item, and leaving a screen with a clip playing sends `paused` at once,
before the item can close. The suites block YouTube, so `verify-report` (04) now makes the players' messages by hand;
two mutations cover the fix.

## The launch address and YouTube (fixed 13.12.2026, `?v=2026121302`)

Found on the same live rounds (guide §6.9.1, QA D-1): the three clip screens (s15, s26, s38) let the IFrame API build
the player, and the API then puts the whole page address, launch query and token included, into the frame's `src`
(`forigin=`). Pass step `t_youtube` now rewrites each `new YT.Player('sNN-yt', { videoId, host, playerVars, … })` into
`new YT.Player(window.__ytFrame('sNN-yt', ID), { … })`; `__ytFrame` (`unit-js/30-media.js`) builds the frame from the
video id and `location.origin` only. Checked with a canary in the page address on the three real players (178-character
`src`, no canary, no `forigin`); the end of the clip still opens the gate (s26, s38). `verify-report` (04) checks the
frame's address and that every player is attached this way; one mutation covers it.
