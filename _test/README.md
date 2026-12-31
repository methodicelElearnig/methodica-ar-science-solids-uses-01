# _test — methodica-ar-science-solids-uses-01

Nothing here ships (the package allowlist leaves `_test/` out).

## Why real Chrome, not jsdom

The component pages are generated: every screen runs in a closure behind Proxies, is initialised on first entry,
and leans on pointer events, video and real layout. The suites therefore drive the real pages in Chrome through
`puppeteer-core`, against the local library stand-in, opened the way Kata opens them:

```
<component>/index.html?slxapi=1&registration=<id>&xapiLib=../_test/xapi-720-l.js
```

The stand-in keeps the statement log and the State document in sessionStorage. A reload in the same tab is a
resume; a **new browser context seeded only with the document** is a second device.

## Setup

`puppeteer-core` lives outside OneDrive, shared with the sibling units:

```powershell
$env:NODE_PATH = "$env:LOCALAPPDATA\lomda-test-tf\node_modules"
$env:CHROME = "C:\Program Files\Google\Chrome\Application\chrome.exe"   # optional, this is the default
```

No network is needed: YouTube and Kata are blocked, and the CDN's `xapiwrapper.min.js` is answered locally.

## Suites

| Command | What it proves | Time | Arabic, 27.12.2026 |
|---|---|---|---|
| `node _test/verify-assets.js` | every reference resolves with exact case, no orphan asset, one `?v=`, no foreign host, lazy rule | 1 s | 982 passed |
| `node _test/verify-metadata.js` | `part.js` ↔ `metadata/` ↔ pages ↔ Kata patterns, both ways: ids, items, pages, every Kata question answered by exactly one screen, family ↔ `questionType`, option order = `answers` order, result units, end buttons, page contract | 1 s | 976 passed |
| `node _test/verify-arabic.js` | no Hebrew outside comments, Arabic identity, the Arabic screen fixes, metadata in Arabic | 1 s | 197 passed |
| `node _test/verify-report.js [part …]` | per component: an all-right walk whose whole log equals the catalogue's (every `answered.last` = Kata's pattern, character for character); an all-wrong walk; one walk just above and one just below each gate; hints once; Back closes nothing; no library → nothing sent and the unit works; the end button stays shut | 6 min | 376 passed |
| `node _test/verify-lab-toggle.js` | 01: after a wrong s8 and a wrong s9, the feedback button of each has its text and switches the view | 10 s | 28.12.2026 |
| `node _test/resume-flow.js [part …]` | per component: device A answers by a fixed pattern and leaves; same-tab reload; device B (document only) shows every screen as A left it and re-sends nothing; B finishes and the result counts both devices' answers; device C finds the ended button shut | 2 min | 196 passed |
| `node _test/mutations.js [n …]` | 28 deliberate breaks, each must turn a suite red | 13 min | 28 of 28 caught (Hebrew, 22.12.2026) |

Rules the suites keep:
- **The promises are written in the suite** (`GATES` in `verify-report.js`, `RULES` in `resume-flow.js`, attempts per
  screen in `MAX`), never read from `part.js` or the page under test.
- Every **check** is a real click on the screen's own button, so the bridge sees it as it sees a learner. Options and
  rows are clicked; dropdowns, drag boards and the lab's steps are set through the screen's own functions, because
  their pointer gestures cannot be reproduced.
- The screens' own double-click guard swallows a second click on Continue within about 0.9 s; the driver waits 1.15 s.

## What the suites found (12.12.2026)

- **The ended button could be opened again.** After component 02 had ended, the clip screen's own "finished" handler
  (which also runs when the clip fails to load) re-enabled Continue. No statement was re-sent, but the button looked
  live. Fixed in `70-bridge.js`: once a component has ended, its button is watched and shut again the moment
  anything opens it.
- **The converter's build stamp depends on the machine.** It hashes its output as written, with the platform's line
  endings, so the same source gave another stamp on Windows than on Noa's Mac. The pass now replaces it with the same
  hash over LF text (`t_build_stamp`).
- Two mutations first survived, and showed where a suite cannot see: two questions swapped in the map of 06 report
  each other's correct text (same option index), so only `verify-metadata`'s option-order check catches it; the clip
  gates of 02 open by themselves when YouTube is blocked, so the gate mutation runs on 01's flip cards.

## Not covered by a suite

- YouTube `played` / `paused` statements and the clip gate's saving (the suites block YouTube).
- The issue dialog's submission (it posts to the shared Google Form).
- The keyboard path, and real pointer drags on the drag boards and labs.
- The layer's own write-guard behaviour (no write before the restore, a failed read closes the writes): the layer is
  methodica-science-gas-uses-01's, unchanged, and is covered by that unit's `write-guard.js`; it is not re-proved here.
- A slow line (Slow 4G, cache off) and the real library: the live Kata rounds.

## The reconversion test

Proves that Noa's converter plus the platform pass reproduces the branch (see `docs-and-tools/PLATFORM-PASS.md`):

```bash
git -c core.autocrlf=false archive 39bd2e7 | tar -x -C <scratch>/src      # the per-screen source of build 2b27e2ef33
python tools/convert_unit.py <scratch>/src --out <scratch>/out             # run from <scratch>
python -I docs-and-tools/platform-pass/apply.py --in <scratch>/out --check # -> IDENTICAL
```

Run 12.12.2026 on Windows: 7 components converted, the pass reports IDENTICAL (105 files).

## Stand-ins

`xapi-720-l.js` (current library letter) and `xapi-720-k.js`, from methodica-science-gas-uses-01, keys retargeted.
Console helpers in a page opened with the stand-in: `__stmts()`, `__state()`, `__setState(doc)`, `__dupes()`,
`__reset()`, `__failWrites(bool|status)`, `__lastState()`.

## Live Kata rounds

`node _test/kata-probe.mjs <steps.txt> [out.json]` plays one round on live Kata through a fresh launch link (a copy of
the siblings' probe). The round files are written by `kata-rounds/<date>/make-rounds.js`, beside the repo; the learner
is this folder's own driver (`lib.js` DRIVER) plus a walk over `PART_SCREENS`.

Live Kata rounds: `_test/kata-rounds/` (how to run: top of `make-rounds.js`). Last run: `docs-and-tools/LIVE-VERIFICATION-2026-12-27.md`.

`verify-nav.js`: the question bar agrees with the questions on screen after a refresh, a new launch and a resume (02, 03, 05).
