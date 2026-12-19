<!-- PL: Recenzja R-262 (dokumenty jobów i poleceń poza sekcjami generowanymi mówią to, co ostateczny kod; test linków).
Runda 1 (19.12): FAIL, jedno znalezisko blokujące (zdanie o kontynuacji w docs/jobs.md fałszywe dla recenzenta) i cztery
uwagi; poprawki 1–3 w decyzji 2 ticketu, uwaga o teście fikstury do otwartych punktów. Runda 2: PASS, dwie uwagi;
uwaga o linku wokół obrazka do R-081. Stan: zamknięta w rundzie 2. -->

# Review of R-262

## Round 1 (2026-12-19, `limen-rebuild-130`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md`); `compare --git` → "within its limits"; the main
  session's gate → exit 0, 4635/4635, tools 873/873 (1606 s and 27 s); `fails-before.mjs` → exit 0 (1 of 2 fails at
  `dd078b91`: the link test on the start commit's broken link); then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **FAIL**: AC-1–AC-5 met, AC-6 not met; one blocking finding, four notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the new sentence of the Ticket acceptance paragraph says every continuation reads the criteria again from the published copy and can refuse with `TICKET_NOT_PUBLISHED` or `ACCEPTANCE_INVALID`; a reviewer's continuation reads none, keeps its parent's record criteria with the fixed judgments and refuses on neither (`docs/jobs.md:71` against `src/job/continuation.ts:427-431`) | fix: Decision 2 (1) |
| 2 | note · observed: "a fault of its front matter refuses with `TICKET_CHECK_FAILED`" is narrower than the code, which refuses on any error `checkTicketText` finds outside the body rules (`src/job/criteria.ts` `copiedCriteria`) | fix: Decision 2 (2), a sentence of the same paragraph |
| 3 | note · observed: "The coordinator asks you a decision" is unidiomatic (`docs/jobs.md:17`) | fix: Decision 2 (3) |
| 4 | note · observed: the fixture test checks four kinds of broken link and three kinds of skipped text in one `deepEqual`, so a failure does not say which case broke (`test/doc-links.test.ts:30-51`) | `outcome.md` → Open points (D-092): one function under test, as the reviewer says, and its diff names the case |
| 5 | note · observed: the added sentences about removed commands and flags are right (checked with `node bin/limen`) | no action: a confirmation |

## Round 2 (2026-12-19, `limen-rebuild-130`)

- Before: a fresh `rebuild-implementer` with `ticket.md` (Decision 2), `review.md`, `outcome.md` and round 1's diff →
  `DONE`, the three fixes in `docs/jobs.md` only; `compare --git` → "within its limits"; the main session's gate →
  exit 0, 4635/4635, tools 873/873 (1653 s and 28 s); `fails-before.mjs` not run again, since the round changed no test
  (round 1's run stands); then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-6 met; two notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the link pattern skips the outer target of a linked image (`[![b](a.gif)](missing.md)` gives only `a.gif`); no file of `docs/` holds one, but a root file R-081 adds might | R-081's `ticket.md` → `## Decisions` (D-092): R-081 adds the root files to the check |
| 2 | note · observed: round 1's note 4 still stands | no action: `outcome.md` → Open points holds it |

Closed in round 2: PASS.
