<!-- PL: Recenzja naprawy `seat-check.mjs` po R-152 i R-142 (narzędzie znów się ładuje, bez kontroli pliku trasy
koordynatora roota, linie LOOK 5.4 i 5.10 ze stałej COORDINATOR_START). Runda 1 (4.12): FAIL z dwoma blokującymi
znaleziskami (osierocony komentarz ROUTE_FIELDS, opis bloku engine nadal z plikiem trasy), oba poprawione przez sesję
główną jako F1–F2. Runda 2: PASS, trzy uwagi bez zmian (niezręczne zdanie komentarza w teście trafia do punktów
otwartych outcome.md, D-092). Stan: recenzja zamknięta. -->

# Review of the `seat-check.mjs` repair after R-152

## Round 1 (2026-12-04, by day, `limen-rebuild-75`)

- Before: the main session wrote the tests first; with only the import replaced by the old literal, 24 of 299 tests
  failed, the two new ones among them; after the change AC-1 (299/299), AC-2 (Biome on `adrian-rebuild/tools`,
  `check.mjs` 0 errors), AC-3 and AC-4 (exit 1 each); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **FAIL**: AC-1–AC-4 met; two
  blocking findings, two notes; T-29, T-30 and T-13 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `ROUTE_FIELDS` went, its JSDoc stayed, orphaned above `OLD_EXTENSIONS`, citing lines that hold no route fields (T-30) | fixed as F1 (`ticket.md` → Decision 2) |
| 2 | blocking · proven: the engine block's coverage text, which the usage prints, and its JSDoc still name the route file | fixed as F2 (`ticket.md` → Decision 2) |
| 3 | note · observed: no `outcome.md` yet; the run before the change in `ticket.md` → Decision 1 matches the code | no change: `outcome.md` → `## Fails before` |
| 4 | note · observed: `plan.md` → `## Deployment`, stage 5's block `engine` still "checks … the route file" | no change: it describes a0.5.x's tool, which the seat runs from its own tag (`ticket.md` → Decision 2) |

## Round 2 (2026-12-04, by day, `limen-rebuild-75`)

- Before: F1 and F2 made (`ticket.md` → Decision 2); AC-1 (299/299), AC-2 (Biome, `check.mjs` 0 errors), AC-3 and
  AC-4 again; a new `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-4 met; three notes, none blocking; T-29, T-30, T-25 and T-13 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: F1 and F2 are fixed; nothing else in the tool names a route file | no change |
| 2 | note · observed: no `outcome.md` yet; the run before the change in `ticket.md` → Decision 1 matches the code at `518dabc` | no change: `outcome.md` → `## Fails before` |
| 3 | note · observed: `READ_ALONE`'s new JSDoc reads awkwardly ("left them") | no change (D-092: a non-blocking note on a test file, no third round): `outcome.md` → Open point 2 |
