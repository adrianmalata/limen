<!-- PL: Recenzja R-210 (jednostka runnera konta research uruchamia po kolei dwóch badaczy pytania z kolejki,
w piaskownicy systemd, i zapisuje plik końca). Runda 1 (11.12, dzień): PASS, kryteria AC-1–AC-8 spełnione, osiem
uwag bez blokady; pięć (szerokość komentarzy, przesunięty komentarz typu, plik końca przed przejściem rekordu, B12
z rozwiązaniem dowiązań, podział dwóch testów) idzie do rundy poprawek 2 (Decyzja 12), dwie do otwartych punktów,
jedna bez zmian. Runda 2: PASS, cztery uwagi bez blokady, trzy do otwartych
punktów. Stan: zamknięta w rundzie 2. -->

# Review of R-210

## Round 1 (2026-12-11, by day)

- Before: `rebuild-implementer` → `BLOCKED` on Change 7 (settled as Decisions 9 and 10), then `DONE`; `compare --git` →
  "within its limits". The gate → exit 1 (4019/4020; the B12 test's root lay under `/home` with the gate's `TMPDIR`,
  Decision 11), fixed by a fresh `rebuild-implementer` (`compare --git` → "within its limits"); the gate again → exit
  0 (4020/4020, tools 842/842). `fails-before.mjs` → exit 0: 15 of 225 tests of the 12 changed files fail at HEAD.
  Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; eight notes, none blocking; T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: new comment lines past 120 columns, `seat/deploy.ts:4`, `src/runtime/hook-set.ts:2`, `test/platform/linux.test.ts:3` (T-27) | to fix in round 2 (Decision 12 (1)) |
| 2 | note · proven: `CgroupProcesses` sits between `CgroupContent`'s doc comment and its type, so that comment documents the wrong declaration (`src/platform/platform.ts:115-125`) | to fix in round 2 (Decision 12 (2)) |
| 3 | note · observed: `runHandOff` moves the record (`transition`, from `running`) before it writes the end file, and the record lies in the work folder the engine can write; a rewritten `record.json` makes `transition` throw, so the real end is lost and the next run records `reaped` (`src/research/engine-run.ts:221-226`) | to fix in round 2 (Decision 12 (3)): the end file is the run's one result (B8), and losing it to the engine's write is the failure priority 1 rules out |
| 4 | note · observed: `refuseWhileResearchRuns` asks once, before the fetch, while the runner's timer stays enabled, so a run the timer starts during the checkout or the units step loads two releases | no change: it is B17 as the ticket words it and the running-job check's shape; `outcome.md` → Open points, for the seat steps of 8.2 |
| 5 | note · observed: the B12 check compares the registered text with `/home` and `/root` and resolves no link; a root registered under `/home` that links outside both passes, and its repository stays readable to a research run (`seat/research-account.ts:641`, `src/project/seat.ts:59`) | to fix in round 2 (Decision 12 (4)): B12 exists so that no repository is readable to a run (B2c), and a link defeats it by the registered text alone |
| 6 | note · guessed: a researcher may put its report in `finish`'s handoff and say nothing more, so the run ends `exit` with no report | no change: Decision 3 settles the report as the stream's last assistant text and the researcher's prompt asks for the final message; `outcome.md` → Open points, for the question run of step 8.2 |
| 7 | note · observed: two tests combine more than one mechanism (T-29 (3)): the scan's test of a rejected end and an end of another role, and `test/research/engine-run.test.ts:320` (a collected run's work folder, a stray folder, no rerun) | to fix in round 2 (Decision 12 (5)) |
| 8 | note · observed: `test/runtime/wrapper.test.ts`'s one changed test passes at HEAD; it follows the signature of Decision 10 (2) only | no change: a test that follows a refactor of a signature checks no new mechanism (T-28 (4) asks it of a mechanism's test) |

## Round 2 (2026-12-11, by day)

- Fixes: Decision 12 (1)–(5) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (4026/4026, tools 842/842; its first run exited 1 only for a decision sheet the main session wrote into
  `.night/sheets/` while it ran, D-105); `fails-before.mjs` → exit 0 (15 of 225 tests of the 12 changed files fail at
  HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-8 met; four notes, none blocking; T-29, T-30, T-38, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the five notes of Decision 12 are fixed | no change |
| 2 | note · observed: three tests still combine mechanisms (T-29 (3)): `test/research/engine-run.test.ts:246`, `test/seat/research-account.test.ts:672`, `test/research/runs.test.ts:171` | no change: a fix of tests gets a round (D-053 (2)), and the course check of 11.12 puts the research module's future to Adrian; `outcome.md` → Open points (D-092) |
| 3 | note · observed: three rewrapped comments end on a short line (`src/config.ts:14`, `src/job/job-slots.ts:6`, `seat/engine-setup.ts:307`) | no change: cosmetic; `outcome.md` → Open points |
| 4 | note · guessed: the runner reads `cgroup.procs` once at Pi's exit, so a tool child that exits a moment later makes a timeout end `reaped` | no change: B8 asks exactly this, and `cgroup.procs` after a real run is step 8.2's (`outcome.md` → Unmeasured); `outcome.md` → Open points |
