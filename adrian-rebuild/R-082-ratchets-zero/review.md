<!-- PL: Recenzja R-082 (koniec `UNTYPED`: błąd systemowy to `SYSTEM_FAILED`, inny zwykły błąd jest wewnętrzny;
`BAD_PRIORITY` usunięty; każdy skan jako asercja zera albo ostateczna lista). Runda 1 (18.12, przebieg 2 nocy D-279):
PASS, trzynaście uwag bez blokujących; trzy z nich (lista `JOB_FOLDER_READERS`, nieprawdziwy komentarz w
`test/job/job.test.ts`, zdanie o liczbie komend w `docs/commands.md`) poszły do rundy poprawek. Runda 2: PASS, pięć
uwag; jedna (błędne odwołanie w tym pliku) poprawiona przez sesję główną. Stan: zamknięta w rundzie 2. -->

# Review of R-082

## Round 1 (2026-12-18, run 2 of the night of D-279's restart)

- Before: the first `rebuild-implementer` stopped `BLOCKED` after the survey (the code of a failed `tar -x`), settled
  as Decision 4 under D-183. The main session ran that run's `compare --git` only after its own edits of `ticket.md`
  and `plan.md`; it named those two reserved paths alone, and `git diff HEAD` of both held only the main session's
  lines (`plan.md` → `## State`). A fresh `rebuild-implementer` checked the draft survey again and finished → `DONE`
  with seven deviations; `compare --git` → "within its limits". The main session's gate → exit 0, tests 4608/4608,
  tools 873/873. `fails-before.mjs` → exit 0, 7 of 382 fail at `c2cca8dd`, each a new test of the ticket. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; thirteen notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the `Promise<unknown>` condition applies to async functions only, its fixture counting the non-async lines | unchanged: a confirmation of Decision 3 (corrected after round 2's note 5) |
| 2 | note · proven: deviation 1 leaves no file behind (`tickets.tar` inside the `mkdtemp` folder the `finally` removes) | unchanged: a confirmation |
| 3 | note · proven: deviation 2 cannot make a large read fail or hang (`maxBuffer` infinite; memory only) | unchanged: a confirmation |
| 4 | note · proven: deviation 4 is safe; both callers of `parsePriority` take parser-checked values | unchanged: a confirmation |
| 5 | note · proven: deviation 5 weakens no guarantee; "T-38: every change command goes through the runner" and `operationHandler` still catch a command off the runner's shape | unchanged: a confirmation |
| 6 | note · proven: deviation 6's two `MATCHER_EXCEPTIONS` entries were stale | unchanged: a confirmation |
| 7 | note · proven: the T-28 (1) test fails at HEAD for `BAD_PRIORITY` and `UNTYPED`; the `UNTYPED` half is an artefact of the renamed test | unchanged: recorded in `outcome.md` → Fails before |
| 8 | note · observed: `JOB_FOLDER_READERS` (`test/structure.test.ts:3379-3386`) fails on a stale entry but its comment does not say it is final and its reasons are prose, not a field per entry | fix: `ticket.md` → Decision 5 (a) |
| 9 | note · proven: `test/job/job.test.ts:30` says in the present tense that the wrapper reads a failure "as UNTYPED, a refusal (exit 1)", no longer true | fix: Decision 5 (b) |
| 10 | note · proven: `docs/commands.md:21` says "Twenty-one change commands share one shape"; the registry has 42 change commands, all of that shape | fix: Decision 5 (c), with the round |
| 11 | note · observed: `gitText` now captures git's stderr on success, so a warning git prints on a successful read is not shown | unchanged: every git read of `src/project/git.ts` captures it the same way (`git()`), and a failing read carries git's words in `GIT_FAILED`; Decision 4 (a) asks for `requireGit` |
| 12 | note · observed: `isSystemError` takes any object with a non-`ERR_` string code as a system error, so a coded non-`Error` value would end `SYSTEM_FAILED` with `[object Object]`; no such throw exists | unchanged in code: the ticket's Change 2 names `isSystemError` as the test; kept in `outcome.md` → Open points (D-092) |
| 13 | note · proven: the Risk holds; no seat unit reads exit 1 as "refused, try later" | unchanged: a confirmation |

## Round 2 (2026-12-18, the same night run)

- Before: a fresh `rebuild-implementer` (D-220 (4)) with `ticket.md`, `review.md`, `outcome.md` and the round-1 diff
  → `DONE`: Decision 5 (a)–(d) done, a new fixture test for a listed reader whose file is gone, deviations 8 and 9;
  `compare --git` → "within its limits". The main session's gate → exit 0, tests 4609/4609, tools 873/873. Round 1's
  `fails-before.mjs` run stands: round 2 changed tests, a comment and `docs/` only.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Decision 5 (a) is done; `JOB_FOLDER_READERS` holds a `reason` per entry, says it is final, and its stale check fails on a gone file | unchanged: a confirmation |
| 2 | note · proven: Decision 5 (b) is done and true | unchanged: a confirmation |
| 3 | note · proven: Decision 5 (c) is done and true against the registry's 42 change commands | unchanged: a confirmation |
| 4 | note · proven: Decision 5 (d) is done; only table rows and quoted commands of `outcome.md` exceed 120 columns | unchanged: a confirmation |
| 5 | note · proven: this file's round-1 row 1 credited the `Promise<unknown>` condition to Decision 4 (b); it is Decision 3 | fixed by the main session in this file (protocol step 6: a PASS round whose fix touches only `review.md`) |
