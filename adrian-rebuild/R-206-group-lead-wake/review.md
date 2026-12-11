<!-- PL: Recenzja R-206 (lead grupy słyszy grupę raz, przez pobudkę `group`; hook leada, jego timer i prompt przez
Herdr znikają). Runda 1 (noc 11.12): PASS, kryteria AC-1–AC-6 spełnione, sześć uwag bez blokady; cztery (nagłówek
pobudki przy końcowym jobie, który nie skończył `done`; nieograniczony odczyt wyniku końcowego w hooku; brak testów
tekstu `result.md` i ponownego pozostawienia pobudki; nieescapowane pola zdarzeń w `result.md`) idą do rundy poprawek 2
(Decisions 6–9), dwie bez zmian. Runda 2: PASS, dwie uwagi (niesprawdzone `rounds` w nagłówku, uszkodzone `members`
zatrzymujące przegląd pobudek) idą do ostatniej rundy poprawek 3 (Decisions 11 i 12). Runda 3: PASS, cztery uwagi bez
blokady; trzy kodowe trafiają do otwartych punktów `outcome.md` (D-092), jedna bez zmian. Stan: recenzja zamknięta w
rundzie 3. -->

# Review of R-206

## Round 1 (2026-12-11, night run)

- Before: the first `rebuild-implementer` → `BLOCKED` (AC-5 against Change 9, settled as the night default Decision 4);
  `compare --git` → "within its limits"; the gate → exit 1 (3914/3915: `test/cli/old-hosted.test.ts:159`, Decision 5);
  a fresh implementer → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3915/3915, tools 840/840);
  `fails-before.mjs` → exit 0 (82 of 606 tests of the 18 changed files fail at HEAD, 1 cancelled); `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; six notes, none blocking; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a final job that did not end `done` leaves Limen's placeholder "(no final message; the job ended …)" as the result, which `parseSynthesis` reads as a synthesis with 0 open divergences, so the wake says "holds 0 open divergences" and names `limen group land`, which refuses GROUP_NO_FINAL | to fix in round 2 (Decision 6): a header Limen computes that states a false fact about the group's result is the header A-008 and T-35 ask to be true; the ticket made this header |
| 2 | note · observed: the group header reads the final result whole and synchronously in the coordinator's wake hook, with no byte bound, while the wake file's own read is bounded (`WAKE_BYTES`) | to fix in round 2 (Decision 7): a file of the group's folder that a team's message fills sets the hook's read with no bound (priority 1, reliability); the ticket made this read |
| 3 | note · observed: no test covers Change 2's new text of `result.md` (the shared findings' lines, the `Next` line naming `limen group land`) or `advanceOnce` leaving the wake again on a finished run (T-38 (3)) | to fix in round 2 (Decision 8): Change 2 is a mechanism of this ticket, and T-28 (4) asks a test of each |
| 4 | note · observed: the new test "group status of a finished run shows the path of its result" checks a line `HEAD` already printed, and it and two other new tests fail at `HEAD` at the lead's identity before their own mechanism | no change: Change 11 names the status test (Change 7 moved `group status` onto the runner, and the test pins the line there); each test asserts its mechanism at the working tree, which the reviewer confirms; a test that fails at `HEAD` for an earlier step still fails there, as `fails-before.mjs` requires |
| 5 | note · observed: `result.md` writes each finding's `event.team` and `event.author` raw and escapes only `event.text`; a job can write an event file, so a newline there starts a line of `result.md` | to fix in round 2 (Decision 9): every field of an event a job can write goes into `result.md` as the text does (R-204's one `escapedJson`), the form R-204 gave the delivery |
| 6 | note · observed: `bin/limen-group-fixture.mjs` still says the group-peer hook registers the lead, and `test/job/group-events.test.ts` still takes a `lead-<session>` recipient no path makes | no change: both are already `outcome.md` → Open points; the fixture is R-208's (Out of scope), and the event test's subject (the delivery's form) holds for any recipient |

## Round 2 (2026-12-11, night run)

- Fixes: Decisions 6–9 by a fresh `rebuild-implementer`; its open point (a `done` final job with no final message
  still counted as 0 open divergences, against Decision 6's own sentence) added to the round before its review as
  Decision 10, made by a second fresh implementer. Each run: `compare --git` → "within its limits". The gate → exit 0
  (3925/3925, tools 840/840); `fails-before.mjs` → exit 0 (92 of 617 tests of the 19 changed files fail at HEAD, 1
  cancelled); `review-guard.mjs snapshot` and `diff`. The round-2 implementer ran `fails-before.mjs` itself over two
  files (a main-session tool by `## Commands`; its output went to an ignored file, and `compare --git` passed); the
  Decision 10 implementer was told not to.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (AC-3 and AC-4 from the main session's gate file, the reviewer's own `tsc` and Biome calls
  refused by the permissions); two notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the header of a run with no final round prints `run.rounds.length` from `run.json` unchecked; `runJson` casts the object and `runOf` only defaults a missing `rounds`, so a `rounds` object with a text `length` puts that text into the header | to fix in round 3, the last (Decision 11): a job can write the run file, and A-008 and this ticket's AC-6 keep a job's text out of a header Limen computes |
| 2 | note · observed: a finished run file whose `members` is no array makes `groupHeader` throw a TypeError, which neither `unlessRunUnread` nor `observeProjectWakes` turns into a `gone`; the sweep's catch swallows it, so every sweep stops at that wake, later wakes and `updateStatus` are skipped, and no log line names the cause | to fix in round 3 (Decision 12): one damaged file stopping every later wake with no trace is a failure without recovery (priority 1), on the read this ticket added |

## Round 3 (2026-12-11, night run)

- Fixes: Decisions 11 and 12 by a fresh `rebuild-implementer` (`runOf` refuses GROUP_RECORD for `rounds`, `round`,
  `members`, `finishedAt`, `closed` and `teams` beside `teamExtensions` not of Limen's form); `compare --git` →
  "within its limits". The gate → exit 0 (3928/3928, tools 840/840); `fails-before.mjs` → exit 0 (94 of 679 tests of
  the 20 changed files fail at HEAD, 1 cancelled); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (AC-1–AC-4 from the main session's gate file, no file newer than it); four notes, none
  blocking; T-18, T-29 and T-30 answered. Both rounds of fixes are spent, so no note opens another round (D-092).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the `group` header's run read (`readRunSync`, a plain `readFileSync`) passes a read error that is not ENOENT (ENOTDIR, EISDIR, EACCES) up raw, which the sweep swallows, so later wakes and `updateStatus` stop with no log line; a FIFO at `run.json` blocks the coordinator's process, since the read takes no `READ_FLAGS` and no bound | no further round (D-092): non-blocking, it needs code, and no ticket rewrites the run reader, so it goes to `outcome.md` → Open points for R-208 to weigh; the group module is off on the seat (G1.10) and the projects stay paused (D-113) |
| 2 | note · observed: `finalJobEnd` turns only BAD_DATA into no record, so a final job folder with an older state file (NOT_MIGRATED) takes the same swallowed path | as note 1: `outcome.md` → Open points |
| 3 | note · observed: `limen migrate`'s `groupLines` names a run file that does not read only for a LimenError, so EISDIR or EACCES on `run.json` aborts the whole run, the dry run too | as note 1: `outcome.md` → Open points |
| 4 | note · observed: the first test of `test/s8-groups.test.ts` asserts the concurrent start, the appended final round and the single wake in one test | no change: the story file's existing style, which Change 11 keeps (the reviewer's T-29 answer says the same); Change 6 has its own test in `test/cli/group.test.ts` |

The reviewer's T-30 answer (the doc comments of `groupHeader` and the module restate Decisions 6, 7 and 10–12 case by
case) is no finding; it goes with note 1 to whichever ticket next rewrites that header.
