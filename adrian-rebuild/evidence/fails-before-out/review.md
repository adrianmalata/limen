<!-- PL: Recenzja zmiany `fails-before.mjs --out` (D-146 (7)). Runda 1 (29.11): FAIL z jednym znaleziskiem
blokującym: ścieżka testu podana pomyłkowo po `--out` była usuwana i nadpisywana wyjściem biegu; poprawka F1 sesji
głównej (plik `--out` tylko poza checkoutem albo ignorowany przez git) i trzy uwagi F2–F4. Runda 2: PASS z dwiema
uwagami; ostatnie poprawki G1 (w checkoucie tylko pod `node_modules/`) i G2 (test niezależny od kolejności).
Runda 3: PASS z dwiema uwagami (dowód na HEAD dla dwóch testów, dopisany; katalog po `--out`, do outcome.md).
Stan: recenzja zamknięta. -->

# Review of `fails-before.mjs --out` (D-146 (7))

## Round 1 (2026-11-29, by day, `limen-rebuild-47`)

- Before: the main session's gate on the change (before the exit-2 form of `--out` without a file, which touches only
  the tool): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/fails-before-out.gate` → exit 0,
  1613/1613; `node --test adrian-rebuild/tools/test-fails-before.mjs` → 10/10; `node --test
  adrian-rebuild/tools/test-ticket-rules.mjs` → 37/37; Biome on `adrian-rebuild` and `check.mjs` → exit 0.
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/fails-before-out.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **FAIL**: AC-1–AC-5 met; one
  blocking finding and three notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `--out test/x.test.ts` (the file forgotten) removes that test, runs the changed tests and renames the run onto its path, so an untracked test is lost; `HEAD`'s tool stopped with `ENOENT` | fix (F1): the `--out` file must lie outside the checkout or among its ignored files, else exit 2 before anything is removed or run; wider than the proposed test-path rule, so it protects every file of the working tree; two tests, each failing under a mutation |
| 2 | note · proven: the ticket-rules case is a new test, not a line of the existing one as `## Change` says, and Deviations says none | fix (F2): `outcome.md` → Deviations (a test of its own, T-29 (3)) |
| 3 | note · observed: with `--out` the console's tail comes from the file in the run's order; without it, stdout then stderr | fix (F3): `outcome.md` says the form is the same and the order may differ |
| 4 | note · observed: the earlier-file test's check for a temporary file cannot fail, since the run ends before the write | fix (F4): the check is removed; the cleanup rests on `writeAtomicWith`'s own tests |

## Round 2 (2026-11-29, by day, `limen-rebuild-47`)

- Before: F1–F4; `node --test adrian-rebuild/tools/test-fails-before.mjs` → 12/12; `node --test
  adrian-rebuild/tools/test-ticket-rules.mjs` → 37/37; Biome on `adrian-rebuild` and `check.mjs` → exit 0; F1's two
  mutations each fail one test (`outcome.md` → Fails before).
- Reply: a fresh `rebuild-reviewer` with the same three paths; `review-guard.mjs compare` → "unchanged";
  `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met; two notes, none blocking. Their fixes touch
  code and tests, so they are the last round of fixes (two rounds, the rebuild prompt's limit) and round 3 reviews them.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: F1's rule still lets `--out` replace an ignored file that only this laptop holds (`adrian-rebuild/input/**`, `.claude/settings.local.json`), against Decision 2's "every file of the working tree" | fix (G1): inside the checkout the `--out` file must lie below `node_modules/`; the `git check-ignore` call is gone; the refusal test adds an ignored `local/keep.txt` |
| 2 | note · proven: the test of a file outside the checkout runs the first `--out` test's file, so run alone it fails on `ENOENT` (T-29 (3)) | fix (G2): it writes its own failing test file; each new test passes run alone |

## Round 3 (2026-11-29, by day, `limen-rebuild-47`)

- Before: G1 and G2; `node --test adrian-rebuild/tools/test-fails-before.mjs` → 12/12, each new test alone 1/1;
  Biome on `adrian-rebuild` and `check.mjs` → exit 0; three mutations of `replaceable` (`outcome.md` → Fails before).
- Reply: a fresh `rebuild-reviewer` with the same three paths; `review-guard.mjs compare` → "unchanged";
  `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met; two notes, none blocking. The rounds of fixes
  are spent, so an `outcome.md` fix closes the first and the second, which needs code, goes to the open points (D-053
  (2), D-092).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the two tests added after round 1 have mutation evidence only, no run at `HEAD` | fix in `outcome.md`: the final test file against `HEAD`'s tool, 7 of 12 fail, exactly the seven D-146 (7) tests |
| 2 | note · guessed: `--out` naming a folder below `node_modules/` reaches `rmSync` without `recursive`, so exit 1 with a stack instead of exit 2; nothing is lost | no change: `outcome.md` → Open point 5 |
