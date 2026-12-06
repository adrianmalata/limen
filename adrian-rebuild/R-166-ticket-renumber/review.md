<!-- PL: Recenzja R-166 (`limen ticket renumber`). Runda 1 (6.12, `limen-rebuild-83`, tryb pair): PASS z sześcioma
uwagami; cztery poprawia sesja główna w kodzie i testach (folder zostawiony przez pliki ignorowane, testy brakujących
odmów i dwóch decyzji, różne wolne numery dla kilku kolizji), jedna zmienia tylko słowa decyzji, jedna (zgadywana)
odrzucona z powodem. Runda 2: PASS, jedna uwaga (test wyścigu nie sięga sprawdzenia pod blokadą numerów) odrzucona
z powodem i zapisana jako punkt otwarty. Po rundzie 1 sesja pominęła guard i werdykt; zapis to mówi. Stan: recenzja
zamknięta. -->

# R-166 review

## Round 1 (2026-12-06, `limen-rebuild-83`)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-166.diff` (the change at HEAD
`06d5397b`), after the main session's gate (exit 0, 3124/3124, tools 745/745) and `fails-before.mjs` (exit 0, 22 of
223 fail at HEAD). The main session ran neither `review-guard.mjs compare` nor `review-verdict.mjs` after this round,
against protocol step 5, and edited the tree for the fixes before it noticed; the round's snapshot was then replaced
by round 2's. Afterwards: the reply, saved as `node_modules/.rebuild-review/R-166.reply1`, → `review-verdict.mjs` →
consistent; any change the reviewer made would lie in round 2's diff of the whole change, which round 2 reviewed and
`compare` checked (unchanged).

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: every refusal is raised in `planRenumber` inside validate's `view.hold`; the commit
holds the folder's moved entries and the board alone; the coverage rule allows only those, with exactly two
arguments).

Findings and what the main session does with each:
1. note · observed · a renumber that leaves the old folder behind (ignored files) says nothing of it, unlike start and
   drop (`kept <folder>`), and a run again then finds that folder, which holds no `ticket.md`, and refuses `NO_TICKET`
   instead of saying `FNNN is FMMM already`. **Fix** (Decision (11) 1): the success names each folder that stayed, and
   the plan counts only folders that hold a `ticket.md`.
2. note · observed · Change 3's "each refusal": the renumber's `TICKET_CHECK_FAILED` (two planned folders) and
   `TICKETS_UNCOMMITTED` have no test. **Fix** (Decision (11) 2): one test each. The board's refusals are `moveHead`'s,
   which start's tests cover; no renumber test is added for them.
3. note · observed · Decision (6) (a number taken between validate and apply) and Decision (8) (a ticket `main`
   renumbered since the job's base no longer collides) have no test. **Fix** (Decision (11) 3): a race test in
   `test/operation.test.ts`, and a `ticket check` test after `main`'s renumber.
4. note · observed · several colliding tickets of one branch each get the same free number in their fix line; the
   second renumber recovers through `NUMBER_TAKEN`. **Fix** (Decision (11) 4): each fix line takes the next number
   after the previous one.
5. note · observed · in a workspace with no Git the apply takes no ticket-number lock. **Words only** (Decision (11) 5):
   a workspace has no plant, no branch and no job to take a number, so Decision (6) applies to a Git repository; its
   words say so.
6. note · guessed · the renumber does not check that HEAD is `main` or that the checkout is the plant, so in a job's
   worktree it would commit on the job's branch and lock at the worktree. **Rejected**: guessed, and outside the
   ticket's use: Decision (3) makes it `main`'s command, and start and drop behave the same; a check of the checkout's
   branch for the ticket commands would be a ticket of its own.

Taste questions: T-29 yes; T-18 yes; T-30 yes; T-41 yes (the coordinator runs it through the hook on `main`).

## Round 2 (2026-12-06, `limen-rebuild-83`)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-166.diff` (the change after round 1's
fixes, Decision (11)), after the main session's gate (exit 0, 3130/3130, tools 745/745) and `fails-before.mjs` (exit
0, 28 of 229 fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met.

Findings and what the main session does with each:
1. note · proven · round 1's race test passes through the held re-read under the lanes' lock, so it never reaches the
   re-read under the ticket-number lock (`renumberOperation`'s apply), which guards the window in which `ticket new`,
   taking only the number lock, could take the number. **Rejected for this ticket, an open point** (`outcome.md`): a
   test that reaches that check deterministically needs a seam that holds apply between the two locks, a moving part
   for a test alone; a test that creates the branch while apply waits on a lock it holds depends on timing, since a
   branch made before the held re-read ends in the same `STATE_CHANGED` by the other path (z. 17). The check reads the
   same `takenNumbers` the held re-read does, which the race test covers.
2. Taste question T-29: the Decision (8) test asserts the collision before the renumber, the renumber's exit and the
   check after it. **No change**: it is one scenario; the collision before proves the fixture collides, without which
   the passing check after would prove nothing.

Taste questions: T-29 mostly yes (2 above); T-18 yes; T-30 yes; T-41 yes.
