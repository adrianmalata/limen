<!-- PL: Recenzja R-272 (CI przechodzi na runnerze GitHuba, A-123). Runda 1 (20.12): PASS, kryteria AC-1–AC-6
spełnione, cztery uwagi bez blokującej: brak sekcji `## Fails before` sesji głównej w `outcome.md` (poprawione przez
sesję główną), test A-120 porównuje już tylko polecenia `npm` (odrzucone z powodem), krok workflow wystarcza dla
spaceru testów, ale runner to rozstrzygnie (bez działania), linia FIX nieczytelnego pliku sudo nie podaje naprawy
(bez działania, zgodnie z ticketem). Stan: zamknięta w rundzie 1. -->

# Review of R-272

## Round 1 (2026-12-20, `limen-rebuild-134`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md` with its in-tree runs of the doctor's and the workflow's
  new tests failing before the change); `compare --git` → "within its limits"; `fails-before.mjs` → exit 0 (the three
  new tests fail at `3cc6c4a6`); the main session's gate → exit 0, 4654/4654, tools 874/874; then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-6 met; four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `outcome.md` has no `## Fails before` section with the main session's own `fails-before.mjs` run | fixed by the main session in `outcome.md` (D-053 (2): a fix of `outcome.md` alone needs no round) |
| 2 | note · proven: the A-120 test compares only the `run:` values that start with `npm `, so a further step that runs no npm command would pass it, where the old test caught every extra `run:` line | rejected: the test states AU-228's rule, that CI runs the one gate command after an install from the lockfile, which concerns the npm commands, and an extra npm command such as `npm install` still fails it; the one step that runs no npm command is pinned by name, place and effect by the two A-123 tests; a test of every step would make each later CI step a change of this test without guarding AU-228 better |
| 3 | note · observed: the step is enough for the walk the tests set up (`LIMEN_NODE_TOP` is the Node's `bin`, below the step's target), and the runner's refusal was a mode complaint, so its owner can run `chmod`; whether it clears all 505 `ENGINE_UNSAFE` entries waits for the run on GitHub's runner | no action: the run on GitHub's runner for R-272's commit decides it before `main` moves (D-290), as `ticket.md` → Risk and `outcome.md` → Unmeasured say |
| 4 | note · observed: with an unreadable policy file the FIX line names only the read's failure and leaves out the setup's repair | no action: `ticket.md` → Change 3 asks for this form, the settings check's own |

Closed in round 1: PASS, and no finding needs a fix of code or tests (D-053 (2), D-092).
