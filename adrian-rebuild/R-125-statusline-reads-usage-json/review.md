<!-- PL: Recenzja ticketu R-125 (polski status line jako hook koordynatora czytający `usage.json`). Runda 1 (noc 2.12,
przebieg 2, recenzent na effort high): PASS z pięcioma uwagami, bez znaleziska blokującego; trzy poprawia świeży
implementer jako F1–F3 (decyzja 6 ticketu: nazwany raz błąd nieczytelnego `usage.json`, komentarz kontraktu o
niesprawdzanym komponencie stopki, zawinięte linie `outcome.md`), dwie bez zmian (`check.mjs` uruchamia sesja główna;
limit 100 znaków T-10 dotyczy stopki wiadomości z T-15). Runda 2: PASS z czterema uwagami, wszystkie bez zmian. Stan:
recenzja zamknięta po dwóch rundach. -->

# R-125 review

## Round 1 (2026-12-02, in the night run 2)

- Before: a fresh `rebuild-implementer` replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0.
  The main session's `gate.mjs` → exit 0, 2164/2164 (427.8 s), and `fails-before.mjs` → exit 0 (12 of 163 tests fail
  at `HEAD`), put into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 44 tool calls, 324 s, 144,116 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; five notes, no blocking finding. Taste questions: T-29 yes (three guard tests
  each check one guard's success and refusal), T-30 mostly yes, T-40 no step waits.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: `usageReading` drops `readUsage`'s typed `BAD_DATA` or `USAGE_UNREADABLE`, so a file that does not read shows `?` and its reason nowhere, while `readUsage`'s contract says a caller "names it" (`hook/statusline.ts:155-158`, `src/project/provider-usage.ts:50-53`) | fix F1 (`ticket.md` → Decision 6): the line still shows `?`, and the hook names the error once until the file reads again (T-01, never a silent skip) |
| 2 | note, proven: the type contract compares neither the footer's return (`PiFooter`) with Pi's `Component` nor `PiTui` with `TUI`, both `any` without `@earendil-works/pi-tui` in the vendor copy, and the contract's comment names only the terminal UI as unchecked (`test/runtime/pi-contract.ts:11-13`) | fix F2: the comment names both as unchecked; seat step 5.18 shows the footer drawing (`outcome.md` → Open points) |
| 3 | note, observed: the reviewer could not run `node adrian-rebuild/tools/check.mjs` | no change: the main session runs it before the commit (protocol step 7) |
| 4 | note, proven: four lines of the draft `outcome.md` pass 120 columns (lines 51, 70, 105, 146) | fix F3: wrapped |
| 5 | note, guessed: the first line runs to about 108 characters at full width, while T-10 limits "the footer" to 100 | no change: T-10's "the footer" is T-15's footer of an owner message (Done / In progress / Waiting for you), as the reviewer reads it; the Pi footer is cut to the terminal's width by the hook (Change 4), and D-178 (6) keeps today's first line |

The fixes touch code and tests, so round 2 reviews the new diff (protocol step 6, D-053 (2)).

## Round 2 (2026-12-02, in the night run 2), the first round of fixes

- Before: a fresh `rebuild-implementer` made F1–F3 (`ticket.md` → Decision 6; F1 with two tests, the second for "until
  the file reads again", both seen failing first) and replied `DONE`; `review-guard.mjs compare --git` → within its
  limits, exit 0. The main session's `gate.mjs` → exit 0, 2166/2166 (426.8 s), and `fails-before.mjs` → exit 0 (the
  same seven files).
- Reply: `rebuild-reviewer` at effort `high`: 22 tool calls, 136 s, 97,965 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; four notes, no blocking finding. Taste questions: T-29 yes (each F1 test fails for
  one cause, as the implementer's two mutations showed), T-30 yes, T-40 no step waits.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: F1 is done as Decision 6 says (`take` and `note` in `statusFooter`) | no change: a confirmation |
| 2 | note, observed: the "one warning over two reads" test relies on `recorded` calling its handler synchronously, so only the redraw after the file read ends the wait | no change: the order is the adapter's (`src/runtime/pi-api.ts:805-813`), and the mutation that warns on every failure failed the test |
| 3 | note, guessed: two usage reads could overlap if one `readFile` took longer than `USAGE_READ_MS`, and the older result would hold until the next read | no change: guessed, with no practical effect on a small local file, as the note says; the next read corrects it |
| 4 | note, observed: F2's comment is accurate; `PiFooter` against `Component` is compared only indirectly and vacuously while `Component` is `any` | no change: what F2 states; seat step 5.18 is the check (`outcome.md` → Open point 5) |

Review closed after round 2: no finding to fix (protocol step 6).
