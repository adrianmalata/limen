<!-- PL: Recenzja zmiany `check.mjs` według D-209 (1) (ticket z kolumną API `pi` albo `bridge` wskazuje źródło
z `vendor/`). Runda 1 (3.12): PASS, AC-1–AC-3 spełnione, cztery uwagi bez blokujących: jeden test łączy dwa odczyty
jednego filtra, punkt otwarty 2 w outcome.md przeczył diffowi (poprawione przez sesję główną), ścieżka w polskim
streszczeniu też się liczy, a przebieg na narzędziu z HEAD recenzent potwierdził sam. Stan: recenzja zamknięta. -->

# Review of the `check.mjs` vendored-source rule

## Round 1 (2026-12-03, by day, `limen-rebuild-73`)

- Before: `review-guard.mjs compare --git` after the implementer → "the implementer's run is within its limits"; the
  main session wrote `## Change` 3's sentence into `plan.md` → `## Agents` step 2, D-209 (1) into `check.mjs`'s Polish
  summary and `ticket.md` → Decision 1; it ran the final test file against `HEAD`'s `ticket-rules.mjs`,
  `review-guard.mjs` and `atomic-write.mjs` in its scratchpad (43 tests, 38 pass, 5 fail, the five new D-209 tests),
  AC-1 (43/43), AC-2 (Biome on `adrian-rebuild/tools`, `check.mjs` 0 errors) and AC-3 (exit 0).
- Reply: `rebuild-reviewer` at effort `high` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-3 met; four
  notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: one test covers two readings of one filter (the bare folder, a command span), T-29 (3) | no change (D-092): `outcome.md` → Open point 4 |
| 2 | note · observed: `outcome.md` → Open point 2 says `check.mjs` is unchanged, while the diff changes its Polish summary | fixed by the main session, `outcome.md` only (D-053 (2)) |
| 3 | note · observed: `vendorErrors` reads the whole `ticket.md`, its Polish summary included, so a path there alone counts | no change: inside `## Risk` (the reviewer checks the quote); `outcome.md` → Open point 5 |
| 4 | note · proven: the reviewer ran the five new tests' cases through `21151b3`'s `checkReady`; each fails only for the missing check | no change: confirms `## Fails before` |
