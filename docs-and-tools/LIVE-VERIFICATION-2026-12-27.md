# Live verification - 2026-12-27

Package `2026-12-27` (commit `ca7ff94`, `?v=2026122701`) on the CDN; 7 Arabic components, drafts in Kata inside the Hebrew unit.

- Rounds: **23 of 23 pass**, 442 statements, all accepted, no console error, no Hebrew on any page.
- Responses: 95 of 95 correct answers equal Kata's pattern; every one of the 39 questions was answered right at least once.
  The 13 "not answered" lines and the 2 missing `completed` of `check-responses.py` are by design: 03-STOP and the two partial Slow 4G rounds.
- Multi-select questions were clicked in reverse order; the response is the same.

| Round | Component `completed` |
|---|---|
| 01 RIGHT / K / K1 | true 1 / true 0.667 / false 0.583 |
| 02 RIGHT / K / K1 | true 1 / true 0.8 / false 0.6 |
| 03 RIGHT / K / LAST / STOP | true 1 / true 0.833 / false 0.833 / false 0.5 (stops on s32) |
| 04 RIGHT / WRONG | true 1 / false 0 |
| 05 RIGHT / K / K1 | true 1 / true 0.75 / false 0.5 |
| 06 RIGHT / K / K1 | true 1 / true 0.75 / false 0.5 |
| 07 RIGHT / K / K1 | true 1 / true 0.667 / false 0.333 |
| 01, 03 SLOW4G | resume on the same screen, answers back, nothing re-sent |

- Reload part-way in every RIGHT round and after the end in every full round: state back, nothing re-sent, end button shut.
- The real YouTube clips of s15 and s26 played, and their own end opened the button (the rounds jump to the last seconds).
  The table in the s15 clip equals what item 01-006 tells the bot.
- Issue form: every type picked on the live page, no Hebrew. No real report was sent.
- Two first tries (02 and 07 RIGHT) failed on a wrong check in the round script (a restored screen is painted only when entered); the unit was right.

Kata: read back equal to the repo; the Hebrew components equal the snapshot from before; only the `ar` unit title was added. Nothing changed during the rounds.
Ministry checker (`Check-Unit720.ps1`, Hebrew key): critical 1, high 0, medium 0, low 2.
- No Arab sectors: expected, the Ministry adds them.
- Low: components 06 and 07 have the same title, in both languages.

Network: the rounds were pinned to the CDN's IPv4 address.
