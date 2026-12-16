<!-- PL: Recenzja R-229 (pliki pollera GitHuba przez walidatory granicy). Runda 1 (16.12, dzień,
`limen-rebuild-123`): PASS, AC-1–AC-6 spełnione, cztery uwagi bez blokujących; trzy bez zmian z powodem, jedna
przeniesiona do notatki R-238. Stan: zamknięta w rundzie 1. -->

# Review of R-229

## Round 1 (2026-12-16, by day, `limen-rebuild-123`)

- Before: `rebuild-implementer` → `DONE` with eight deviations and two open points; `compare --git` → "within its
  limits". The main session's gate → exit 0 (`npm run check` 4400/4400, tools 872/872); `fails-before.mjs` → exit 0
  (13 of 268 fail at `2c769b52`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; four notes, none blocking; T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the 404 test passes at `2c769b52`, so Change 5's "each failing" does not hold for it | unchanged: it guards behaviour the change keeps ("a 404 still ends a handoff quietly"); `outcome.md` → Deviation 5 |
| 2 | note · observed: `GITHUB_BINDING` is removed, and a damaged binding exits 4 with `BAD_DATA` where it exited 1, which `## Change` does not name | unchanged: it follows from Change 1 and Decision 1 (a damaged file is `BAD_DATA` at every boundary, T-02's class 4); `outcome.md` → Deviation 3, and `docs/commands.md` changed in this commit (D-269 (5) open point 10) |
| 3 | note · observed: the two cursor files are written with milliseconds (`…T01:00:00.000Z`), while `## Migration` says the files keep their shape | unchanged: the poller is their only reader and its validators read both forms, so no migration is needed; `outcome.md` → Deviation 6 |
| 4 | note · observed: the repository answer passes the identity validator `anyAnswer`, so it has no shape validator, though `readVisibility` narrows it without a cast | to `## Tickets` → the note of R-238 (D-092), which takes the remaining parses |
