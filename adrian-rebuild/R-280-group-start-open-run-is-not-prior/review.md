<!-- PL: Recenzja R-280 (start grupy nie bierze otwartego uruchomienia za wcześniejsze, A-127): jedna runda, PASS, trzy
uwagi, żadna blokująca, zapisane jako punkty otwarte w `outcome.md`. Stan: zamknięta w rundzie 1. -->

# Review of R-280

## Round 1 (2026-12-30, `limen-rebuild-140`)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the main session's gate → exit 0,
  4676/4676, tools 882/882, and `fails-before.mjs` → exit 0; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **PASS**,
  AC-1 to AC-5 met.

| Finding | Decision |
|---|---|
| note · proven (by reading): a run open at the second list and stopped before the groups lock is taken is seen by neither read of the held fact, so a second run starts while the stopped one's members may still be ending | open point 3 of `outcome.md`: it needs two starts and a stop within one start's checks, and the gap was there for a run written after the second list |
| note · observed: after a step back of the clock an open run can sort before a stopped one | open point 2 of `outcome.md` |
| note · observed: the second start can still end in `MAX_JOBS` | open point 1 of `outcome.md`; the test of two concurrent activations cannot meet it, since the fixture's `maxJobs` is 100 (`PROJECT_MAX_JOBS`) |

Closed: PASS with no blocking finding, and only texts of this folder changed after it.
