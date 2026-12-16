<!-- PL: Recenzja R-236 (kolejka startów, odzysk, przycinanie i czytnik strumienia bez połykanych błędów). Runda 1
(16.12, dzień, `limen-rebuild-124`): PASS, AC-1–AC-6 spełnione, trzy uwagi bez blokujących; uwaga 1 (brak testów
ujścia kosza w trzech plikach, których żąda Change 5) idzie do rundy 2 jako Decyzja 4, uwaga 2 do punktów otwartych
`outcome.md`, uwaga 3 bez zmian. Runda 2 (testy z Decyzji 4): PASS, dwie uwagi bez blokujących; zdanie linii kosza idzie do notatki R-237. Stan:
zamknięta w rundzie 2. -->

# Review of R-236

## Round 1 (2026-12-16, by day, `limen-rebuild-124`)

- Before: `rebuild-implementer` → `BLOCKED` (the recovery claim's form), settled as Decision 3 and resumed, then
  `DONE` with five deviations and three open points; `compare --git` → "within its limits". The main session's gate →
  exit 0 (`npm run check` 4429/4429, tools 872/872); `fails-before.mjs` → exit 0 (12 of 288 fail at `83ebdb2b`).
  Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; three notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: no test makes a criteria run's trash delete fail, so its sink is never exercised; the trash lines of `limen land`'s `cleaned` step and of the sweep's retire step have no test either, while Change 5 asks for one test per file that a side channel's failure reaches its sink | to fix in round 2 by a fresh implementer: `ticket.md` → Decision 4 |
| 2 | note · guessed: the claim's release in reap's `finally` throws on an `rmdir` failure other than the pair or a missing path, and such a failure would replace an error `endDeadJob` or `terminateScope` threw | to `outcome.md` → Open points (D-092): the release has just removed its own entry from the folder, so no failure of it is known to occur, and a fix needs a test that makes it fail; the next ticket that edits `src/runtime/reap.ts` joins the two failures as `cleanedUp` does |
| 3 | note · observed: Decision 3's list of handlers the scan stops counting is complete (three `ENOTEMPTY` sites) | unchanged: it confirms `outcome.md` |

## Round 2 (2026-12-16, by day, `limen-rebuild-124`)

- Before: a fresh `rebuild-implementer` (Decision 4) → `DONE`: three tests, no source change, open point 3 new (the
  trash line's "the next daily prune deletes it" holds only inside the worktree root); `compare --git` → "within its
  limits". The main session's gate → exit 0 (`npm run check` 4432/4432, tools 872/872); `fails-before.mjs` → exit 0
  (15 of 401 fail at `83ebdb2b`). Then `review-guard.mjs snapshot` and `diff` of both rounds.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; two notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the trash line promises "the next daily prune deletes it", false for a moved worktree outside the worktree root, which only a landed-branch delete of the same folder empties | to `## Tickets` → a note of R-237 (D-092), which rewrites `src/runtime/pruning.ts`; it is `outcome.md` → Open point 3 |
| 2 | note · guessed: a failed write of a criteria run's trash sink (`recordSideFailure`) ends the run's main path, as R-234 Decision 1 intends; no test covers it | unchanged: it is R-234 Decision 1's rule ("a failed write of the sink is the hook's main-path failure"), which the reviewer confirms |

