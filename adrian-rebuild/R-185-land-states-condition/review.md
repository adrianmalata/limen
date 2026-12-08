<!-- PL: Recenzja R-185 (land bez pytania i bez `--yes`; wake, toast, Herdr i `limen show` podają warunek land
liczony kodem; linie `Checks:`, `Verdict:`, `Rounds:` w `outcome.md`). Runda 1 (dzień 8.12, `limen-rebuild-95`): PASS,
AC-1–AC-14 spełnione, pięć uwag bez blokujących; uwagi 1, 2 i 4 do poprawki (F1–F3, `ticket.md` → Decisions (6)),
uwaga 5 poprawiona w `docs/herdr-status.md` przez sesję główną, uwaga 3 przyjęta. Runda 2: PASS, trzy uwagi
przyjęte bez zmian (otwarte punkty `outcome.md`). Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-185

## Round 1 (2026-12-08, `limen-rebuild-95`)

- Before: `rebuild-implementer` returned `DONE`; `compare --git` → "within its limits"; the main session's gate → exit 1
  (3548/3549: this ticket's new A-012 test failed in its teardown, `ENOTEMPTY` on the project's `herdr` folder),
  recorded as `ticket.md` → Decisions (5); a fresh implementer found the race in the code (the hook's `session_shutdown`
  did not wait for its last Herdr call, the pane's release) and fixed it there, with a test (`outcome.md` → Deviations
  6); `compare --git` → "within its limits"; the gate → exit 0 (3550/3550, tools 800/800); `fails-before.mjs` → exit 0
  (183 tests, 20 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; the first reply was rejected by `review-verdict.mjs` (its fifth finding had no ` · <evidence>` part) and
  restated by the same reviewer with only that form changed, as R-129's was; `compare` → "unchanged";
  `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-14 met; five notes, none blocking; T-18, T-19, T-29,
  T-30, T-40, T-04 and T-01 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a land run again after its merge says `unknown` for `Checks:` and `Verdict:` of a change only in `spec/`, since after the merge the merge base is the tip and the change reads as empty | fix (F1, Decisions (6)): a run again reads no condition, its two lines say `unknown`, and no read for the outcome lines stops the close; with it the main session's own point, that a record of another job that does not read now kept a merged land from closing (`outcome.md` → Deviations 1) |
| 2 | note · observed: the shutdown waits for every Herdr call the hook started, without a bound if a Herdr child ignores the SIGTERM of `execFile`'s 2 s timeout | fix (F2): the wait has a bound that holds then too, with a test (priority 1: a session's end must not hang) |
| 3 | note · observed: `branchLandSync` states only `BAD_DATA` and environment-class git failures; others (`NOT_MIGRATED`, `EACCES`) still throw out of the hook's `statedLand` and `limen show` | accepted: the hook's existing `undamaged` and `roundLine` paths have the same reach, and the ticket's case, a record that does not read, is covered; such a throw is loud (T-01) |
| 4 | note · proven: a 175-character line in the header comment of `test/hook/wake.test.ts` breaks its 120-column wrapping | fix (F3) |
| 5 | note · observed: `docs/herdr-status.md` still says "inspect each one before you land it" | fixed by the main session (D-053 (2), docs only): the line says that `limen land` refuses each candidate until its conditions hold and `limen show <id>` prints the unmet one |

## Round 2 (2026-12-08, `limen-rebuild-95`)

- Before: a fresh `rebuild-implementer` made F1–F3 (`ticket.md` → Decisions (6)), each with a test seen failing first;
  `compare --git` → "within its limits"; the gate → exit 0 (3552/3552, tools 800/800); `fails-before.mjs` with
  `test/cli/land.test.ts` added → exit 0 (225 tests, 25 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-14 met; three notes, none blocking; T-29, T-30, T-18, T-19, T-40, T-01 and
  T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: in the main session's `fails-before` run F2's test fails at HEAD on `herdr.pids is not a function`, not on its mechanism, which only the implementer's run before the fix shows | accepted: the fake Herdr's `pids` comes with the fix, so no HEAD run can reach the assertion; `outcome.md` → Proof names it and Fails before holds the implementer's run with `settled: false` and the three running pids |
| 2 | note · observed: `closingAgain` gives `Rounds: unknown` only for a `LimenError` of class environment; another error still stops the close | accepted: the read failures of records (`BAD_DATA`, `NOT_MIGRATED`) are of that class and covered; any other error is a defect that stays loud (T-01) |
| 3 | note · observed: in the damaged-record run again the ticket closes, but the `cleaned` step still ends in `BAD_DATA`, exit 4, without the folder's remedy | accepted: `outcome.md` → Open point 4 and Deviation 7 record it; the failure is loud, the close is written, and a run again after the folder is set aside cleans up; no ticket of the plan rewrites `deleteLandedBranches` |
