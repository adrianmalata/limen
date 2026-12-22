<!-- PL: Recenzja zmiany `Tools:` z D-301 (2). Runda 1 (22.12): PASS, AC-1–AC-4 spełnione, cztery uwagi, żadna
blokująca. Commit zmiany poszedł przed zapisem recenzji: sesja przepisała odpowiedź bez ostatniej sekcji, a odrzucenie
przez `review-verdict.mjs` nie zatrzymało commitu; pełna odpowiedź przechodzi. Stan: zamknięta. -->

# Review of the context warning of `check.mjs`

## Round 1 (2026-12-22, `limen-rebuild-138`)

- Before: the tools' tests 882 of 882, `check.mjs` and Biome exit 0; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer`; `compare` → "unchanged". Verdict **PASS**: AC-1–AC-4 met, AC-4 also by the reviewer's own
  comparison with HEAD's module on both branches.
- **The order was wrong.** The session saved the reply without its last section, `review-verdict.mjs` rejected that copy,
  and the commit `Tools: check.mjs warns …` went out all the same, since its command did not hang on that exit code: the
  fault of D-301 (1) again. The reply as the reviewer gave it, saved whole, passes: "consistent". The change needed no fix.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: no test reaches the check that an entry's commit carries `changes.md` | an open point of `outcome.md`: it had none before either, and a new test needs a round (D-092) |
| 2 | note · proven: for a merge commit the two ways of listing files can differ | no action: no ticket commit is a merge, by the one-commit rule of D-009 |
| 3 | note · observed: the fail-before run is the main session's own, not `fails-before.mjs`'s | no action: that tool copies files of `test/` alone, so for a tool's test the in-tree run is the proof |
| 4 | note · proven: a header line of `changes-entries.mjs` is over 120 columns | no action: cosmetic |

Closed in round 1 (D-053 (2), D-092).
