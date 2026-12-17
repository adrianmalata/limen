<!-- PL: Recenzja R-247 (każde polecenie rejestru ma test sukcesu). Runda 1 (17.12, przebieg nocny D-274): PASS,
AC-1–AC-7 spełnione, pięć uwag bez blokujących; uwagi 1 i 2 (test `group share` nie liczy zdarzeń, powielony
pomocnik żywego procesu-zastępcy) idą do poprawki w rundzie 2 (Decyzja 4), uwaga 3 odrzucona z powodem, uwagi 4 i 5
potwierdzają `outcome.md`. Runda 2: PASS, obie poprawki działają, jedna poprawka opisu w `outcome.md`, trzecia kopia
pomocnika w `test/job/steer-delivery.test.ts` zostaje w punkcie otwartym 5. Stan: zamknięta w rundzie 2. -->

# Review of R-247

## Round 1 (2026-12-17, the night run of D-274)

- Before: the first `rebuild-implementer` run → `BLOCKED` on `github doctor`, settled by the night under D-183 and
  D-186 (`ticket.md` → Decision 3, `plan.md` D-277); a fresh implementer → `DONE`; `compare --git` → "within its
  limits" after each. The main session's gate → exit 0, tests 4511/4511, tools 872/872. `fails-before.mjs` not run:
  no change of mechanism, and the tool's copy holds every changed file of `test/` (`outcome.md` → `## Fails before`).
  Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; five notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the `limen group share:` test's name says "one event of its group", but it reads the first entry of `readdirSync(events)` and never checks how many there are, so a share that wrote two events could pass | fix in round 2 (`ticket.md` → Decision 4 (1)): the test asserts the events folder holds exactly the one event it names |
| 2 | note · proven: the live stand-in child with its identity is copied in `test/cli/steer.test.ts` and `test/cli/group.test.ts`; T-25 (2) moves shared code to `test/plant.ts` at its second user | fix in round 2 (`ticket.md` → Decision 4 (2)): one helper in `test/plant.ts`, both tests use it |
| 3 | note · observed: the `group advance` test adds a local named `cabinet`, a word T-18 retires | rejected: the word is still the name of `src/job/group-cabinet.ts` and of the file's `cabinetOf`, used across seven modules of `src/job/`; T-18's rename goes with that module, not one local of a test, and a local named otherwise would make two words for one thing in the same file (T-18) |
| 4 | note · observed: every value of an expected output that no plant value fixes is read back and bounded (`picture serve`'s `at` and `lastEventAt`, `group share`'s time and id, the port, `seat queue`'s waits) | unchanged: it confirms `outcome.md` → Open point 2 and the Risk |
| 5 | note · observed: each technical choice of `outcome.md` still proves its command's success, and `## Fails before`'s claim holds | unchanged: it confirms `outcome.md` → Technical choices and `## Fails before` |

Taste answers: T-29 yes; T-30 yes (the `// D-076: the golden test of the whole output.` lines point to their source).

## Round 2 (2026-12-17, the night run of D-274)

- Before: a fresh `rebuild-implementer` made Decision 4's two fixes → `DONE`; `compare --git` → "within its limits";
  fix 1 failed with a second event in the folder (`outcome.md` → `## Round 2`). The main session's gate → exit 0,
  tests 4511/4511, tools 872/872. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; five notes, none blocking; T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the steer fixture's precondition `assert.ok(info.kind === "present", …)` is now `liveProcess`'s thrown error, so `outcome.md`'s "No test's assertion changed" holds of the tests' own assertions only | the main session corrected `outcome.md` → `## Round 2` (D-053 (2)); the condition and the failure are the same |
| 2 | note · proven: a third copy of the idle stand-in is in `test/job/steer-delivery.test.ts:41-45`, from before R-247 | unchanged: it confirms `outcome.md` → Open point 5 (D-092); Decision 4 (2) named the two copies this change wrote, and the third can call `liveProcess` in a change of that file |
| 3 | note · proven: both fixes hold | unchanged: it confirms Decision 4 |
| 4 | note · proven: the T-31 (4) scan counts nothing new | unchanged |
| 5 | note · observed: `outcome.md` → `## Round 2` and the lines the fixes touched match the code | unchanged |
