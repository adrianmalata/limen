<!-- PL: Recenzja R-278 (scope'y pracy w tle dostają `CPUWeight=20`): jedna runda, PASS, trzy uwagi bez blokujących, wszystkie
zapisane jako punkty otwarte w `outcome.md`. Stan: zamknięta w rundzie 1. -->

# Review of R-278

## Round 1 (2026-12-30, `limen-rebuild-139`)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the main session's `fails-before.mjs` →
  exit 0 and gate → exit 0, 4673/4673, tools 882/882; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **PASS**,
  AC-1 to AC-6 met.

| Finding | Decision |
|---|---|
| note · observed: no test shows that the real systemd applies the weight | open point 1 of `outcome.md`; step 11.3 reads `cpu.weight` on the seat |
| note · observed: no test's title names the weight | open point 3 of `outcome.md` (D-092) |
| note · observed: `docs/jobs.md` repeats the value 20 by hand | open point 4 of `outcome.md`; the paragraph's other constants stand the same way |

Closed: PASS with no blocking finding, and only texts of this folder changed after it.
