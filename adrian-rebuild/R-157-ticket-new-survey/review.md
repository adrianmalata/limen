<!-- PL: Recenzja R-157 (`limen ticket new --survey`, bramka pominięta dla zmiany tylko w `spec/`). Runda 1 (noc
5/6.12): PASS z czterema uwagami bez poprawek — catch-all `mergeBase` (oba przypadki uruchamiają bramkę), znane
odchylenie 1, długa linia komentarza testu i drugi stały `MAIN` (oba do punktów otwartych). Stan: recenzja zamknięta. -->

# R-157 review

## Round 1 (2026-12-06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-157.diff` (the change at HEAD
`5a2ddb77`, with Decision (6)), after the main session's gate (exit 0, 3023/3023, tools 745/745) and
`fails-before.mjs` (exit 0, 16 of 124 fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` →
consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: both criteria written by `criterionLine` alone; the skip only when at least one path
changed and every one is under `spec/`, false with no merge base; its reason goes through the same `reasons.push` as a
missing gate command).

Findings and what the main session does with each:
1. note · observed · `mergeBase` reads every non-zero exit of `git merge-base` as no merge base, a fatal 128 too, with
   no trace of the failure (T-01); the gate then runs, so no change escapes it. **Rejected**: an absence and a failure
   lead to the one safe action, the gate's run, whose own result the record keeps, so no reader needs them apart and
   no result is silently wrong; `outcome.md` → Open point 5 keeps the note.
2. note · observed · Change 2's "the ticket at once passes `limen ticket check`" holds for `## Acceptance` only: the
   template's one-item `## Scope` and `## Out of scope` fail T-22's count for every new ticket since R-155; Deviation 1
   records it, and the success words say nothing of it (Open point 3). **No change**: the words are listed for gate 5.6.
3. note · proven · the header comment of `test/cli/ticket.test.ts` grew to a 167-character line 3 against the file's
   120. **Not fixed in a round**: no rule or tool sets a comment's width, and a round for one comment's reflow costs a
   gate and a review; the next change of that header reflows it (`outcome.md` → Open point 6).
4. note · observed · `const MAIN = "refs/heads/main"` (`src/job/criteria-runs.ts:63`) is a second copy beside
   `src/project/main-move.ts:24`, with the literal in `src/project/project-wake.ts:193`; T-25 (2) allows a local pure
   constant. **Not fixed in a round**: `outcome.md` → Open point 7 names one exported name for the next ticket that
   reads `main`'s ref.

Taste questions: T-14 mostly yes ("for want of" and "them" come word for word from Change 4, listed for gate 5.6); T-18
yes; T-29 yes; T-30 yes; T-40 no new step waits for the owner; T-41 no new command, a switch the coordinator may use.
