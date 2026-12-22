<!-- PL: Recenzja zmiany `Tools:` hooka pre-push (D-300, wyjątek `main` przeniesiony z a1.0.1 na a1.1.0). Runda 1
(22.12): PASS, AC-1–AC-4 spełnione, trzy uwagi, żadna blokująca: za mocne zdanie o ryzyku w tickecie i nieaktualne
zdanie w planie poprawione, długa linia komentarza w teście zostaje. Stan: zamknięta w rundzie 1. -->

# Review of the pre-push hook's release exception, moved on to a1.1.0 (D-300)

## Round 1 (2026-12-22, `limen-rebuild-138`)

- Before: the main session's change, test first (`outcome.md`); the installed copy tested; then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer`; `compare` → "unchanged"; `review-verdict.mjs` → consistent. Verdict **PASS**: AC-1–AC-4 met
  (AC-4 also by the reviewer's own run against the old hook); three notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the ticket's Risk said that a wrong SHA lets no other commit through, but it would let that one | fixed in `ticket.md` (D-053 (2)) |
| 2 | note · proven: `## State` → Next 2 still named `a1.0.1`'s SHA | fixed in `plan.md`, in this commit |
| 3 | note · proven: one comment line of the test is longer than its neighbours | left: cosmetic, and a change of the test would need another round; the next move of the exception rewraps it |

Closed in round 1: PASS, and no finding needs a fix of the hook or its test (D-053 (2), D-092).
