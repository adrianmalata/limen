<!-- PL: Recenzje R-066 (generowana tablica). Runda 1 (noc 5/6.12): PASS z pięcioma uwagami; cztery idą do poprawki
(rada naprawy odmowy przy edycji tablicy w każdym stanie, tablica liczona po hooku `pre-commit`, komunikat `behind`
przy `ticket commit`, test linii jobów `limen board`), jedna odrzucona z powodem. Runda 2: PASS z dwiema uwagami (krok
`migrate` bez odmowy tablicy do R-164, przesunięty cytat do zmiany `Tools:`). Stan: recenzja zamknięta. -->

# R-066 review

## Round 1 (2026-12-06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-066.diff` (the change at HEAD
`84eb20bd`, with Decisions (6) and (7)), after the main session's gate (exit 0, 3092/3092, tools 745/745) and
`fails-before.mjs` (exit 0, 46 of 549 fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` →
consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: one generator, called by `commitObject`, `writeBoardInPlace`, `limen init`, `limen
board` and `spec fix`; every `commitOnHead` commit carries the board; lines within 100 characters, a cut title ends in
`…` before its number; no path writes over an old prose board or an uncommitted edit).

Findings and what the main session does with each:
1. note · observed · the refusal's fix `git restore spec/build.md` does not clear every state that triggers it:
   `dirtyPaths` lists staged and untracked entries too (`src/project/git.ts:361`–`:372`); a staged edit survives a plain
   `git restore`, and an untracked board makes it fail, as after `limen init` in a repository with commits
   (`src/project/setup.ts:144`) until the owner commits init's files. **Fix** (ticket Decision (8) (1)).
2. note · proven · the board is added to the index before the `pre-commit` hook runs (`src/spec/lanes.ts:677`, then
   `:680`), so a hook that changes ticket files in the index commits a board that no longer matches its tree. **Fix**
   (Decision (8) (2)).
3. note · observed · `ticket commit`'s catch-up of the checkout now also moves the board (`followCommit`), but when it
   fails the `behind` message still names only the ticket's paths and `git update-index -q --refresh`, which does not
   bring the board (`src/spec/ticket-moves.ts:438`, `:441`). **Fix** (Decision (8) (3)).
4. note · observed · no test reads `limen board`'s job lines under Now with the new `NOW_TICKET` pattern
   (`src/spec/board-jobs.ts:16`; the one `limen board` read, `test/s6-keeper.test.ts:110`, checks the count line).
   **Fix** (Decision (8) (4)).
5. note · observed · `BOARD_NOT_GENERATED`, declared by land, `ticket drop`, `ticket done`, `ticket commit` and `spec
   fix`, has refusal tests for `ticket start` and `spec fix` only. **Rejected**: every one of them refuses through the
   one function `boardRefusal` before any write, and T-28's scan asks a test per code, which holds; a test per command
   would test one function five times.

Taste questions: T-18 yes; T-19 yes (the board header's sentence on `ticket check` is true with R-165, T-23's words);
T-29 yes; T-30 mostly; T-09 the manual only loses sentences and gains Change 9's three, the budgets pass; T-10 the new
limits are registry entries, enforced where the artefact is made.

## Round 2 (2026-12-06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on the diff after fix round 1 (Decision (8)), the gate at exit 0
(3098/3098, 745/745) and `fails-before.mjs` at exit 0 (48 of 551 fail at HEAD); `review-guard.mjs compare` →
unchanged; `review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: `commitObject` adds the board after `pre-commit`; `boardRefusal` before any write in
the close, start, drop, commit and `spec fix` plans).

Findings, two notes, none fixed in this ticket:
1. note · observed · `limen migrate`'s tickets step writes the board but calls no `boardRefusal`; its only check is
   `uncommittedTickets`, which reads ticket files (`src/spec/ticket-migration.ts:115`, `:383`), so with an uncommitted
   edit of a generated board its commit moves `main` and `followCommit` then ends it in `CHECKOUT_BEHIND` after the
   write, the edit kept. **To R-164**: its board step of `limen migrate` is where this refusal belongs; R-164's
   `ticket.md` → `## Decisions` holds the note.
2. note · proven · `seat-check.mjs`'s citation `hook/communication.ts:54-60`, moved with its lines, keeps HEAD's
   one-line skew (from the `assistantStopReason` import to just before `NOTICE_TYPE`). **No change here**: the skew
   predates R-066; it joins R-160's Open point 7 list of stale citations for the day's `Tools:` change.

Taste questions: T-18 yes; T-29 yes; T-30 yes, mostly; T-41 `spec fix` is public and in `MAIN_MOVERS`.
