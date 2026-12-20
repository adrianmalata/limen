<!-- PL: Recenzja R-271 (testy hooków zamykają sesję hooka przed usunięciem folderu projektu, A-122). Runda 1 (20.12):
PASS, każde z kryteriów AC-1–AC-5 spełnione, trzy uwagi bez blokującej: testy pomocnika `teardown` leżą w pliku testów
pomocników zamiast w pliku nazwanym od `test/environment.ts` (otwarty punkt), krok dodany w trakcie sprzątania nie
biegnie (otwarty punkt) i odwrócona kolejność zamykania koordynatorów (bez działania). Stan: zamknięta w rundzie 1. -->

# Review of R-271

## Round 1 (2026-12-20, `limen-rebuild-133`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md` with its in-tree runs of the order's test failing before
  the change, D-276 (4)); `compare --git` → "within its limits"; the main session's gate → exit 0, 4651/4651, tools
  874/874; `fails-before.mjs` → exit 1 (the four changed test files pass at `86adf9a5`, as for every change of tests
  only); then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-5 met; three notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the tests of `teardown` (`test/environment.ts`) are in `test/test-project.test.ts`, which departs from T-29 (1)'s test file named after its subject; `ticket.md` → Change 2 asked for that place | `outcome.md` → Open points (D-092): a move to `test/environment.test.ts` is a change of tests, work after a1.0.0 (D-285 (8)) |
| 2 | note · guessed: a step given to `teardown` after the test's `after` hook has started is not run, since the hook walks a reversed copy; no test does so | `outcome.md` → Open points (D-092) |
| 3 | note · observed: `hookProject`'s coordinators now shut down last started first; no result changes | no action: the reverse order is the one A-122's fix intends, and each coordinator is its own instance |

Closed in round 1: PASS, and no finding needs a fix before the tag (D-053 (2), D-092).
