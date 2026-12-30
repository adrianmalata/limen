<!-- PL: Recenzja R-277 (hook budzenia pomija folder `tmp` każdego joba): runda 1 to PASS z czterema uwagami bez
blokujących; dwa nowe komentarze podawały fałszywy koszt (uchwyt inotify na plik) i zostały poprawione; runda 2 to PASS.
Stan: zamknięta w rundzie 2. -->

# Review of R-277

## Round 1 (2026-12-30, `limen-rebuild-139`)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the main session's `fails-before.mjs` →
  exit 0 and gate → exit 0, 4673/4673, tools 882/882; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **PASS**,
  AC-1 to AC-5 met.

| Finding | Decision |
|---|---|
| note · proven: two new comments, and the ticket's Problem, say that each cache file cost a watch; Node holds one per folder | to fix: `ticket.md` → Decision 1; a change in files of code, so round 2 follows (D-053 (2)) |
| note · guessed: M-16's inotify count may fall much less than the comments suggest | accepted: M-16 names the CPU share as the measure of the effect and the count as a side reading |
| note · guessed: the new test fails on Node 24.0 to 24.13 | open point 1 of `outcome.md`; D-311 (1) keeps the floor |
| note · observed: no test covers a job folder named `tmp` | open point 2 of `outcome.md`; a job's id never has that form |

## Round 2 (2026-12-30, `limen-rebuild-139`)

- Before: a fresh `rebuild-implementer` → `DONE`, comments alone; `compare --git` → "within its limits"; the main session's
  gate again → exit 0, 4673/4673, tools 882/882; then `review-guard.mjs snapshot` and `diff`.
- Reply: a fresh `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **PASS**,
  AC-1 to AC-5 met.

| Finding | Decision |
|---|---|
| note · guessed: an older Node 24 may hold one watch per file, so the test's comment may hold for some versions only | open point 3 of `outcome.md` (D-092); no assertion depends on it, and the seat's pinned Node is 26 |
| note · guessed: the new test fails on Node 24.0 to 24.13 | open point 1 of `outcome.md` |
| note · observed: no test covers a job folder named `tmp`; the predicate is right there | open point 2 of `outcome.md` |
| note · observed: `JOBS_WATCH`'s comment has four sentences | accepted: the ticket asks for the cost and the versions, and the typing needs its reason |

Closed: PASS with no blocking finding, and only texts of this folder changed after it.
