<!-- PL: Recenzja R-084 (komentarze rozwiązują identyfikatory i nie nazywają osób). Runda 1 (14.12, dzień): FAIL,
kryteria AC-1–AC-8 spełnione, jedno znalezisko blokujące (przepisany komentarz `test/templates.test.ts` nazywa osobę,
bo skan komentarzy nie sprawdzał nazwisk, choć Check T-30 tego chce) i pięć uwag; poprawki jako Decyzje 3–5 ticketu
dla świeżego implementera. Runda 2: PASS, trzy uwagi bez zmian. Stan: zamknięta w rundzie 2. -->

# Review of R-084

## Round 1 (2026-12-14, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The main session staged the new
  `test/identifiers.ts`. The gate → exit 0 (4205/4205, tools 872/872). `fails-before.mjs` with `test/structure.test.ts`
  and `test/identifiers.ts` → exit 0: 1 of 94 tests fails at HEAD (the T-30 scan). Then `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-8 met; one blocking finding, five notes; T-30 and T-29 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the rewritten comment of `test/templates.test.ts` (line 153) names a person ("a rule of Adrian's taste"), against T-30 (4) | fix: Decision 3 |
| 2 | note · observed: T-30's Check asks the comment scan to refuse the names of T-21's list, and the scan of Change 1 (a) checks none, so names in `test/` comments go unseen | fix: Decision 4, a gap of the ticket's own Change 1 |
| 3 | note · proven: `ATTRIBUTION` holds seven entries, not one, and the T-21 scan passes at HEAD, against Change 1's "each failing" | settled: Decision 5 (fact 5 missed the `adrian-rebuild/` pointers and the old keys) and Decision 4's token list |
| 4 | note · observed: 967ab4b and 7e43d23 became `// regression: <sha>` lines inside the test body | no change: T-30 (3) allows that form in tests, both commits are the author's fixes with no ticket or finding to name, the placement has precedent (`test/s1-spawn.test.ts`, `test/s8-groups.test.ts`), and R-242 moves that test |
| 5 | note · observed: `src/project/project-wake.ts`'s head comment drops "No step removes a delivered wake's folder" | no change: T-30 (1) keeps the local reason and a pointer, and the pointer names R-206, whose Decisions hold the fact |
| 6 | note · observed: `plan.md` gains a note for R-081 that `## Change` does not name | no change: the main session's hand-off note (D-025, `## Out of scope`), not the implementer's work |

## Round 2 (2026-12-14, by day)

- Before: a fresh `rebuild-implementer` with `ticket.md` (Decisions 3–5), `review.md`, `outcome.md` and the diff →
  `DONE`. `compare --git` → exit 1, only for `A test/identifiers.ts` in the index, which the main session had staged in
  round 1 before it took round 2's snapshot; after `git restore --staged test/identifiers.ts` → "within its limits"
  (`plan.md` D-271). The main session staged the file again. The gate → exit 0 (4205/4205, tools 872/872).
  `fails-before.mjs` with `test/structure.test.ts` and `test/identifiers.ts` → exit 0: 1 of 94 tests fails at HEAD,
  the comment scan, at eight sites (seven hex strings and the name of `test/templates.test.ts`). Then `snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-8 met (AC-1–AC-7 run by the reviewer); three notes, none blocking; T-30, T-29, T-25 and T-21
  answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `HEX` matches lowercase hex only, so a SHA in capitals passes | no change: Change 1 (a) names the letters `a`–`f`, and git writes SHAs in lowercase |
| 2 | note · observed: `namesIn` blanks a token anywhere in a line and only in its exact case | no change: the scan errs strict (a capitalised token is refused), and Decision 4's tokens are matched as written |
| 3 | note · observed: the `plan.md` note for R-081 is 126 columns wide | no change: round 1 note 6 settled it as the main session's hand-off, and no rule bounds the plan's lines |
