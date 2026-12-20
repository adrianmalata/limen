<!-- PL: Recenzja zmiany `Tools:` hooka pre-push (D-290, wyjątek `main` przeniesiony z a1.0.0 na a1.0.1). Runda 1
(20.12): PASS, AC-1–AC-4 spełnione, dwie uwagi bez blokującej: jeden z dwóch nowych przypadków nie mógł paść przed
zmianą, bo na starym hooku jest pustym pushem, a jego miejsce zajmuje linia straży (dopisane jako odchylenie w
`outcome.md`), oraz plik diffu zgadza się z drzewem (bez działania). Stan: zamknięta w rundzie 1. -->

# Review of the pre-push hook's release exception, moved on to a1.0.1 (D-290)

## Round 1 (2026-12-20, `limen-rebuild-134`)

- Before: the main session's change, test first (exit 1 against the old hook: the guard line and "main to the previous
  release by fast-forward" failing; exit 0 after, 20 of 20, `outcome.md`); the hook installed again and its installed
  copy tested; `check.mjs` and Biome exit 0; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-4 met (AC-4 also by the reviewer's own run against a copy of the old hook); two notes, none
  blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: of the two new cases only "main to the previous release by fast-forward" fails against the old hook; "main from the previous release to the release by fast-forward" is a no-op there and passes, and the guard line fails in its place, while `outcome.md` listed no deviation | fixed by the main session in `outcome.md` → Deviations (D-053 (2): a fix of `outcome.md` alone needs no round) |
| 2 | note · observed: the diff file matches the working tree, and nothing outside `## Change` is touched | no action: it confirms the change's scope |

Closed in round 1: PASS, and no finding needs a fix of the hook or its test (D-053 (2), D-092).
