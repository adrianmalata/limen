<!-- PL: Recenzja zmiany `Tools:` hooka pre-push (D-282 (3), D-286 (1)). Runda 1 (20.12): PASS, AC-1–AC-4 spełnione,
pięć uwag bez blokującej: próby recenzenta nie przepuściły do main niczego poza SHA a1.0.0, założenie main na tym SHA
przechodzi jak założenie adrian-rebuild, pięć odmów przechodziło już przed zmianą, test potrzebuje obiektów a1.0.0
w klonie, a dwa przypadki są ponad listę z ticketu. Żadna nie wymaga poprawki. Stan: zamknięta w rundzie 1. -->

# Review of the pre-push hook's release exception (D-282 (3), D-286 (1))

## Round 1 (2026-12-20, `limen-rebuild-133`)

- Before: the main session's change, test first (exit 1 against the old hook, and against a copy with only the
  `release_sha` line the two exit-0 cases failing; exit 0 after, 18 of 18, `outcome.md`); the hook installed again and
  its installed copy tested; `check.mjs` and Biome exit 0; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-4 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: no probe let a commit other than the release SHA reach `main` (a real fast-forward from `3b5edd7c` and the no-op pass; the release's parent, a 41-character SHA, a fifth field and `refs/heads/Main` are refused) | no action: it confirms AC-4 |
| 2 | note · observed: creating `main` at the release SHA passes, by the same rule as creating `adrian-rebuild` | no action: GitHub's `main` exists (`3b5edd7c`, an ancestor of `a1.0.0`), and a created `main` could only hold the release itself |
| 3 | note · observed: five of the seven new cases are refusals that passed against the old hook too | no action: they guard the exception's bounds; the two exit-0 cases show the change, as `outcome.md` records |
| 4 | note · observed: the test needs `a1.0.0` and its grandparent in the repository's objects, so it fails at once in a shallow clone | no action: the commit is on `adrian-rebuild`, so every full clone holds it, and the rebuild's clone is full |
| 5 | note · observed: "release sha to main" and "main to the release over the upstream URL" are beyond `## Change`'s list | no action: they add coverage without widening the hook, and `outcome.md` lists all seven |

Closed in round 1: PASS, and no finding needs a fix (D-053 (2), D-092).
