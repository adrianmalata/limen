<!-- PL: Recenzje zmiany same-task.mjs (odczyt record.json) przez rebuild-reviewer: runda 1 z werdyktem FAIL przez
jeden test, który nie padał na HEAD, i sześć uwag; wszystkie poprawione przez sesję główną. Strażnik recenzji bez zmian,
werdykt spójny. Stan: runda 2 PASS z trzema uwagami zapisanymi bez dalszej rundy. -->

# Review: the same-task runner reads a job's `record.json`

## Round 1 (2026-11-30)

Guard: `review-guard.mjs compare` → `unchanged`; `review-verdict.mjs` → `consistent`. Verdict: **FAIL**.

- AC-1 met (64/64); AC-2 not met; AC-3 met; AC-4 met.
- blocking · proven · the time-limit test passed at `HEAD` (a record job reads `state: null` there, which also counts
  as running). Fixed: a done record job beside the running one; only the running one is stopped (fails at `HEAD`,
  which stops both).
- note · proven · a record that does not parse also blocked every stop after the failure. Fixed: the stops read it
  leniently as a job of unknown state; the test asserts the stop of that job.
- note · guessed · the fake wrote records in place, so a read could see an empty file. Fixed: `writeAtomic`.
- note · observed · two tests checked more than one mechanism (T-29). Fixed: split into five, each failing at `HEAD`.
- note · observed · comments named only `rebuild-base`'s files; the exit-4 cause was not named; one comment line was
  129 columns. Fixed.
- note · observed · `recordTip` ran git with the process environment. Fixed: `readJobs(dir, { env })` from every
  caller.
- note · proven · the plan said a job folder "holds only `record.json`". Fixed: "one `record.json` and no `state`,
  `pid` or `tip` file".

## Round 2 (2026-11-30)

Guard: `review-guard.mjs compare` → `unchanged`; `review-verdict.mjs` → `consistent`. Verdict: **PASS** (AC-1 to AC-4
met; the reviewer ran `HEAD`'s runner in memory with the new tests: 57 pass, the nine new tests fail). The gate after
the fixes of round 1: `gate.mjs --out …gate2` → exit 0, 1618/1618, 382.1 s.

Notes, kept without a further round (a code or test fix would need one, D-053 (2)):
- note · proven · the parse test checks two things, the exit 4 and the stop of the job (T-29 (3)). Kept: both are the
  one failure path of a record that does not parse; recorded here.
- note · observed · at a0.4.1 `limen stop` itself fails on a damaged record, so the job read as unknown waits out the
  state wait (10 minutes) and is named as lacking its `state` before the exit 4. Kept: Limen writes a record only by
  rename (`src/job/record.ts:691` at `a0.4.1`), so the path needs damage from outside; the wait ends with the command
  named (R-088), and the cause text is the only inexact part.
- note · observed · no test gives an abbreviated hash the clone cannot resolve. Kept: the runner reads the records
  right after the attempt, in the clone that holds every object of it (no `gc` runs there), so the fallback is a
  defensive path.
