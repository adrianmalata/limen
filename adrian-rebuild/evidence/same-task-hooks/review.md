<!-- PL: Recenzja zmiany `Tools:` narzędzia same-task.mjs (D-196 (3)). Runda 1 (20.12): PASS, AC-1–AC-4 spełnione,
trzy uwagi bez blokującej: test startu sprawdza dwie rzeczy jednej zmiany, hooki podane też w argumentach silnika
doszłyby do Pi dwa razy (zapis dla runbooka 9.1), a most silnika przychodzi z argumentów silnika jak dotąd. Stan:
zamknięta w rundzie 1. -->

# Review of the same-task runner's hooks (D-196 (3))

## Round 1 (2026-12-20, `limen-rebuild-132`)

- Before: the main session's change, test first (76 of 78 before, 78 of 78 after, `outcome.md`); `check.mjs` and Biome
  exit 0; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-4 met; three notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the start test asserts the `--extension` words and the absence of the two removed names, two assertions of one change | no action: both are D-196 (3)'s one change of how the coordinator gets its hooks, and the test already held the environment's assertions before it |
| 2 | note · guessed: hook entries also named in the engine arguments after `--` would reach Pi twice | no action here: the a1.0.0 runbook's same-task command for 9.1 names no hook after `--`, only the route's provider, model and the bridge, which the main session writes at the close |
| 3 | note · observed: the start tool also passes the bridge as an `--extension`, the runner does not | no action: the bridge stays an engine argument of the attempt, as at B.2 and 4.8, and the ticket names only the hooks |

Closed in round 1: PASS, and no finding needs a fix (D-053 (2), D-092).
