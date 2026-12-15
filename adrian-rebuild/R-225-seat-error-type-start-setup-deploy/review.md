<!-- PL: Recenzja R-225 (narzędzia seata startu, konfiguracji GitHuba, wdrożenia i pozostałe z zakresu kończą się
błędem Limena z linią końcową T-02; jeden renderer w `seat/tool-outcome.ts`; N6, N9, N12). Runda 1 (15.12, dzień):
PASS, AC-1–AC-8 spełnione, pięć uwag bez blokujących; uwaga 2 (opis konstruktora `PATH_UNREADABLE` w `outcome.md`)
poprawiona w tekście wyniku, uwagi 1, 3, 4 i 5 bez zmian, z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-225

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE` with eight deviations from the ticket and two open points (`outcome.md`);
  Adrian changed the Claude account at the safe point after the run; `compare --git` → "within its limits". The main
  session's gate → exit 0 (4306/4306, tools 872/872); its `fails-before.mjs` run → exit 0 (457 tests, 73 fail at HEAD,
  each new test among them), recorded in `outcome.md` → `## Fails before`. The ticket folder entered the index as an
  intent to add after `compare --git` (D-271), then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; five notes, none blocking; T-29 answered (each new test checks one mechanism; the
  start tool's N12 test reads the step through the final line, as Change 6 words it).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: an unreadable routes file ends with two steps in one message, the read's "the owner changes it through the owner channel's land-owner" (`src/project/routes.ts:389`) and Change 5's root write of the copy; for `EACCES` the first names the wrong person | unchanged: Decision 3 keeps the read's words, since a folder at the file's path (`EISDIR`) is fixed only by the owner's change of `main`, and the root write of the copy fixes a mode; each step serves one of the causes the reason names, and the start tool tells them apart only by the cause, never by words |
| 2 | note · proven: `outcome.md` calls `unreadablePath` "the one constructor of `PATH_UNREADABLE`", while `seat/main-watch.ts:785-788` builds the code with its own words | fixed in `outcome.md` → What was done 1: it names that site; the code and its class are the same, and the watch folder's own words ("cannot read the watch folder …") say more than the shared form would |
| 3 | note · observed: inside deploy's checkout switch, a git that cannot start loses the step on root's `PATH` and gets `returned`'s general step (`seat/deploy.ts:488`, `:503-511`) | unchanged: the ticket's Risk accepts one step on the rollback's last line, and the message still says git could not run; a second step inside the switch would print two steps after the rollback's state lines (Deviation 3) |
| 4 | note · observed: Decision 2 asks a `src/` code to be reused for the same failure, and `docs/commands.md:24` names `CHECK_FAILED` for a failed read of a command's checks; the setup's validate reads use `PATH_UNREADABLE` | unchanged: `CHECK_FAILED` is the runner's wrap of any plain error in a change command's validate (`src/operation.ts:147-162`), a code for a failure no site named; the seat tools name each failure where it is thrown, a failed read of a path by Decision 2's one code for every "cannot read `<path>`", and keep `CHECK_FAILED` for the two check programs that fail (`systemctl is-active`, `id -nG`), as the reviewer notes |
| 5 | note · observed: at HEAD the start tool's N12 test fails first on the missing final line, before it reaches the step | unchanged: the cause is tested alone in `test/project/routes.test.ts` (fails at HEAD, `undefined` vs `EISDIR`), and Change 6 words the start tool's test as the exit, the code and the step together |
