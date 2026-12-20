<!-- PL: Recenzja R-268 (tryb testowy tylko poza wydaniem roota, A-119). Runda 1 (20.12): PASS, każde z kryteriów
AC-1–AC-7 spełnione, trzy uwagi bez blokującej: jedna asercja sprawdza dwie gałęzie predykatu, błąd odczytu folderu inny
niż brak kończy polecenie (odchylenie 1, przyjęte decyzją 2), a testy wymagają checkoutu, którego nie posiada root
(Risk). Stan: zamknięta w rundzie 1. -->

# Review of R-268

## Round 1 (2026-12-20, `limen-rebuild-132`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md` with its run of the two new tests against the start
  commit's `src/config.ts`); `compare --git` → "within its limits"; `fails-before.mjs` → exit 0 (2 of 34 fail at
  `6f365115`); the main session's first gate → exit 1, 4642/4643, tools 873/873, the race of A-121 in
  `test/cli/spawn.test.ts` (D-287, `ticket.md` → Decision 2); its second gate → exit 0, 4643/4643, tools 873/873; then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-7 met; three notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the first A-119 test asserts the root-owned and the missing folder in one `deepEqual`, so a regression of either branch fails the same assertion without saying which | `outcome.md` → Open points (D-092): a split of the assertion is a change of tests, which needs a round (D-053 (2)), and no ticket of stage 9 rewrites `test/config.test.ts`; the failure output still names the folder by its position |
| 2 | note · observed: a failed stat of the package folder other than a missing one ends any command that reads a knob, where Change 1 says it turns test mode off; only under `LIMEN_TEST_MODE=1` | no action: deviation 1, accepted by Decision 2 (T-01 forbids the catch-all; neither path turns test mode on) |
| 3 | note · observed: every test that reads a knob needs a checkout that root does not own | no action: the ticket's Risk, stated in `docs/jobs.md` |

The answer to T-30 names the comment on `OUTSIDE_ROOT` (`src/config.ts:369`) as one that says what the map does, not
why: `outcome.md` → Open points, with note 1.

Closed in round 1: PASS, and no finding needs a fix in this ticket (D-053 (2), D-092).
