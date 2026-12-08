<!-- PL: Recenzja R-183 (zadanie naprawy i ponownej recenzji nazywa złożone ustalenia jako `## Prior findings` z
`main:<ścieżka>`, odmowy FINDINGS_NOT_FILED i FINDINGS_NOT_ON_MAIN, linia przy `limen continue` po złożonym FAIL,
`--seam` ticketu z `planned/` w commicie startu). Runda 1 (dzień 8.12, `limen-rebuild-94`): PASS, AC-1–AC-8 spełnione,
pięć uwag bez blokujących; uwaga 3 trafia do notatek R-185, który przepisuje teksty warunków land (D-092), reszta do
otwartych punktów `outcome.md` albo przyjęta. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-183

## Round 1 (2026-12-08, `limen-rebuild-94`)

- Before: `rebuild-implementer` made the change (`DONE`, five deviations, four open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3482/3482, tools 800/800); `fails-before.mjs` → exit 0 (192
  tests, 8 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; five notes, none blocking; T-29,
  T-30 and T-14 answered (each new test fails at HEAD only on its own mechanism; the new comments say why; the replaced
  texts are literal and the coordinator's message shrank from 25,489 to 25,347 bytes).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a `not filed` review blocks its branch for good (null `next`, `limen file-review` files only a pending filing), while the ticket's `## Risk` says the wait is bounded by R-070's runner, which holds only for `pending` | accepted: Decision (2) and D-242 (3) settle the refusal; `outcome.md` → Open point 1 names the dead end and now says the Risk holds for a pending filing only; no ticket of the plan retries a `not filed` filing |
| 2 | note · guessed: the reason given for a review with a verdict and no filing ("Limen files only a review whose record holds a round") would be wrong for a reviewer record with a round written before R-070's filing | to `outcome.md` → Open point 5: such records end before a0.7.0's deployment, and the refusal stays right (no filing exists); only its reason's words would mislead |
| 3 | note · observed: land's `REVIEW_FAILED` and continue's `REVIEW_GIVEN` still write `main:<path>` in their `next` instruction, so that continuation's task names the file twice (T-09) | to R-185's notes (`ticket.md` → Decisions), which rewrites land's condition texts in `src/job/land-conditions.ts` next (D-092): the instruction drops the path, since the line names it |
| 4 | note · observed: for a start whose ticket folder was moved to `active/` by hand (`MovePlan.byHand`), `startHolds` builds the start's tree from the base's `planned/` contents, so a seam inside a file only the checkout holds is refused | to `outcome.md` → Open point 6: an edge of R-182 note 3's fix; the refusal names the base, and the coordinator can spawn without that seam |
| 5 | note · observed: each FINDINGS_* test runs a repair and a re-review in one test (T-29 (3)) | accepted: both go through the one reader `spawnFindings` → `priorFindings`, one mechanism, as the reviewer's T-29 answer says |
