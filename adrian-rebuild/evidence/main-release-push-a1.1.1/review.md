<!-- PL: Recenzja zmiany `Tools:` hooka pre-push (D-314, wyjątek `main` przeniesiony z a1.1.0 na a1.1.1). Runda 1
(30.12): PASS, AC-1–AC-4 spełnione, cztery uwagi, żadna blokująca: numer przebiegu GitHuba i brakujące zdanie dowodu
dopisane, zdanie planu o `main` zmienia commit po pushu, długie linie zostają. Stan: zamknięta w rundzie 1. -->

# Review of the pre-push hook's release exception, moved on to a1.1.1 (D-314)

## Round 1 (2026-12-30, `limen-rebuild-140`)

- Before: the main session's change, test first (`outcome.md`); the installed copy tested; then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer`; `compare` → "unchanged"; `review-verdict.mjs` → consistent. Verdict **PASS**: AC-1–AC-4 met
  (AC-4 also by the reviewer's own run against the old hook); four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: only the ticket names GitHub's run `52821800809` for `e1389bdf` | read again with `gh run view`: `success` at that SHA; named in `plan.md` → `## State`, in this commit |
| 2 | note · proven: Next's introduction still puts GitHub's `main` at `a1.1.0` | true until the push; the commit after the push changes it |
| 3 | note · proven: the outcome did not say that one case also passes against the old hook | added to `outcome.md` (D-053 (2)) |
| 4 | note · proven: long lines in `outcome.md` and line 4 of the test | left: cosmetic |

Closed in round 1: PASS, and no finding needs a fix of the hook or its test (D-053 (2), D-092).
