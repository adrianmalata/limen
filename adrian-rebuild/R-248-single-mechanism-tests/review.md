<!-- PL: Recenzja R-248 (każdy wskazany test sprawdza jeden mechanizm, a pliki otwiera jedna linia). Runda 1 (17.12,
przebieg nocny D-274): PASS, AC-1–AC-8 spełnione, cztery uwagi bez blokujących; uwaga 1 (test wyścigu bez nagłówka
`STATE_CHANGED:`) i uwaga 4 (cztery odmowy wciąż w całym biegu grupy) idą do poprawki w rundzie 2 (Decyzja 4), uwagę 3
poprawiła sesja główna w `outcome.md`, uwaga 2 potwierdza odchylenia. Runda 2: FAIL, bo usunięta kontrola
`GROUP_ALLOWANCE` była jedynym testem slotów recenzji i kontynuacji; noc rozstrzyga to rundą 3 (Decyzja 5, D-183 i
D-227 (3)). Runda 3: PASS, kontrola wróciła, a słowa obu odmów `GROUP_EXTENSIONS` sprawdzają ich testy `CODE:`.
Stan: zamknięta w rundzie 3. -->

# Review of R-248

## Round 1 (2026-12-17, the night run of D-274)

- Before: `rebuild-implementer` → `DONE` with four deviations and two open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4527/4527, tools 872/872. `fails-before.mjs` not run (`ticket.md`
  → Decision 3: the tool copies every changed file of `test/`); the implementer's in-tree runs are the evidence. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking; T-29, T-30 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the renamed race test of `test/job/spawning.test.ts` (`:625`) lost its identifier head and has no `STATE_CHANGED:` head, though it is T-38's race test and 26 others start so (T-29 (2)) | fix in round 2 (`ticket.md` → Decision 4 (1)): its name starts with `STATE_CHANGED: `, the head T-28's readers and T-29 (2) expect |
| 2 | note · observed: Deviations 1 and 2 hold (no spawn-level test covered the four table rows; the continuation's `GROUP_EXTENSIONS` had no test of its own) | unchanged: it confirms `outcome.md` → Deviations 1 and 2 |
| 3 | note · observed: `outcome.md` cites `github-doctor.test.ts:450`, the HEAD line, where the test is at `:448`, and its bite-run heading names Decision 2 where Decision 3 governs | the main session corrected both lines of `outcome.md` (D-053 (2)) |
| 4 | note · observed: "Pi teams keep common and private selections …" (`test/cli/group.test.ts`) still checks four refusals inline (parent does not match, a review of `main`, the allowance, a team job's continuation), each with its own `CODE:` test | fix in round 2 (`ticket.md` → Decision 4 (2)): the same reason R-239's note gave for `GROUP_EXTENSIONS` holds for these four, so they leave the whole run, which then checks one mechanism (Change 1's "which keep one mechanism each"); `outcome.md` → Open point 1 asked the main session to decide |

Taste answers: T-29 yes; T-30 yes; T-18 not touched by a help line, and no "team's coordinator" is left in `test/`.

## Round 2 (2026-12-17, the night run of D-274)

- Before: a fresh `rebuild-implementer` made Decision 4's fixes → `DONE` (three inline refusals left the group's whole
  run, `GROUP_EXTENSIONS_PARENT`'s stayed for its words); `compare --git` → "within its limits". The main session's
  gate → exit 0, tests 4527/4527, tools 872/872. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **FAIL**: AC-1–AC-7 met, AC-8 not met; one blocking finding, two notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the removed `GROUP_ALLOWANCE` check was the only test that a team job's review and a worker's continuation each take a slot of the team's allowance (at HEAD, `f.resume(continuedId).status === 1` after the worker, its continuation and a review, `--workers 3`); its `CODE:` test fills the one slot with the worker alone, so Decision 4 (2) kept the check, and the round removed it | fix in round 3 (`ticket.md` → Decision 5 (1)), settled by the night under D-183 and D-227 (3): the main session checked the evidence (`git show HEAD:test/cli/group.test.ts`, the line "continuation uses the total launch allowance" after the review's launch); the inline check returns to the run |
| 2 | note · proven: round 1 removed `GROUP_EXTENSIONS`'s words check (`/^2 .*recorded team extensions/`) with the check, and no test checks those words now, while round 2 kept `GROUP_EXTENSIONS_PARENT`'s for its words | fix in round 3 (`ticket.md` → Decision 5 (2)): `GROUP_EXTENSIONS`'s `CODE:` test (`test/cli/spawn.test.ts`) also checks the words, so no assertion of the old run is lost (AC-8) |
| 3 | note · observed: the other removals and the kept check hold; `outcome.md` → `## Round 2`'s references check out | unchanged |

## Round 3 (2026-12-17, the night run of D-274; settled under D-183 and D-227 (3), `ticket.md` → Decision 5)

- Before: a fresh `rebuild-implementer` stopped at `BLOCKED` before any edit (HEAD's run checked the extension words
  twice; whether fix 2 covers the continuation's test too), settled as Decision 5 (3); a second fresh implementer →
  `DONE`, both bite runs of the words failing on the wrong word alone; `compare --git` → "within its limits" after
  each. The main session's gate → exit 0, tests 4527/4527, tools 872/872. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-8 met; three notes, none blocking; T-29, T-30, T-18, T-28 and T-38 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the restored check is HEAD's word for word and in its place, and the run lost no other assertion | unchanged: it confirms Decision 5 (1) |
| 2 | note · proven: both new comments of the group run are true | unchanged |
| 3 | note · proven: `outcome.md` → `## Round 3`, Round 2's corrected row and Open point 1 match the tree | unchanged |
