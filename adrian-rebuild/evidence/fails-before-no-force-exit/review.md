<!-- PL: Recenzja zmiany narzędzi według D-216 (3): `fails-before.mjs` bez `--test-force-exit` i prawdziwy komentarz
`gate.mjs` o biegu narzędzi. Runda 1 (4.12): PASS, AC-1–AC-5 spełnione, dwie uwagi bez blokujących: brak szkicu
outcome.md (zapisany przez sesję główną) i nazwa testu, która mówi o skutku, a nie o tym, co sprawdza (odrzucona
z powodem). Stan: recenzja zamknięta. -->

# Review of `fails-before.mjs` without `--test-force-exit` (D-216 (3))

## Round 1 (2026-12-04, by day, `limen-rebuild-78`)

- Before: the main session wrote the test first and ran it against `c3b6d58`'s `fails-before.mjs` three times (exit 1
  each, only the new test failing, the probe missing), then the change; AC-1 (13/13), AC-3 (exit 1), AC-4 (689/689),
  AC-5 (Biome, `check.mjs` 0 errors); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met (AC-2
  and AC-4 on the main session's runs and the code: the reviewer's own rerun of AC-2 in its scratchpad was refused by
  the permission layer, and AC-4 is the gate's run); two notes, none blocking; T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: no draft `outcome.md` yet, so the AC-2 runs are on file nowhere | done: the main session writes `outcome.md` (protocol step 7), with the AC-2 runs under `## Fails before` |
| 2 | note · observed: the test's name says "so its reports all reach the run", while it asserts only that the file's process ends by itself | no change: the name's "so" clause states the consequence R-158 measured (a process that ends by itself delivered every report, 24 of 24 runs, `R-158-test-runs-without-force-exit/outcome.md` → Cause), and Decision 1 says why the test checks the condition and not a count; the reviewer found the test fails for exactly one reason (T-29) |
