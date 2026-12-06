<!-- PL: Recenzja R-165 (kontrola tablicy w `ticket check` i landzie, cięcie keepera). Runda 1 (6.12, przebieg nocny
po 08:30, kończący bieżący ticket): PASS z pięcioma uwagami bez rundy poprawek — trzy o warunkach landu idą do R-071,
który je przepisuje, stary override `biome.jsonc` i linia naprawy przy nietypowanym `## Acceptance` do punktów
otwartych. Stan: recenzja zamknięta. -->

# R-165 review

## Round 1 (2026-12-06, the night run, finishing its last ticket after 08:30)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-165.diff` (the change at HEAD
`b0cf91bb`, with Decision (5)), after the main session's gate (exit 0, 3109/3109, tools 745/745) and
`fails-before.mjs` (exit 0, 28 of 677 fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` →
consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: `checkBranchBoard` and `checkBoard` run in land's `mergeChecks` through
`view.hold`, their tests assert an unchanged snapshot; no text tells a role to start or expect a keeper; an archived
keeper record reads as a row of its role).

Findings and what the main session does with each:
1. note · observed · land's `BOARD_NOT_GENERATED` can no longer happen: a prose board on HEAD differs from the
   generated one, so `checkBoard` refuses `BOARD_DIFFERS` first; the land entry still declares the code and its
   comment (`src/registry.ts:909`–`:916`). **To R-071** (stage 7, land's conditions rewritten): its note names the
   declared code to drop; `outcome.md` → Open point 3.
2. note · observed · a land that merges ticket changes with no closing commit (`--keep-open`, a job naming no ticket)
   leaves `main`'s board stale, and every later land and `ticket check` refuses until `limen spec fix`, which the
   refusal names; the ticket's Risk names only commits made outside Limen. **To R-071**: whether such a land carries
   the board in its merge; `outcome.md` → Open point 2 already holds it.
3. note · observed · a job that runs `limen ticket commit`, `start` or `drop` in its own worktree commits the board on
   its branch, which land then refuses `BRANCH_CHANGES_BOARD`, though the message says only Limen's commands write
   the board. **No change here**: no job role's prompt names a ticket command (`git grep` of `templates/worker.md`,
   `reviewer.md`, `coordinator.md`, `group-member.md`, `quality.md` finds none), so this is a mistake path the refusal
   catches, and its `next` (`limen continue <id> …`) repairs it; whether ticket commands refuse inside a job, as
   `SWEEP_IN_JOB` does for the sweep, is `outcome.md` → Open point 4 for R-071.
4. note · proven · `biome.jsonc` keeps an override whose only include is the deleted `src/commands/keeper.ts`, and a
   comment that gives "the keeper command" as a reason (`biome.jsonc:30`, `:67`). **Not fixed in a round**: Biome
   passes, the file is outside `## Change`; `outcome.md` → Open point 1, for the next change of the lint config.
5. note · observed · `landTicketCheck` now gives the fix line when the only failure is an untyped `## Acceptance`, a
   deviation the outcome records. **No change**: the line names `limen continue <job>`, which a job can do for an
   untyped Acceptance as for any other failure; the old exclusion existed only because the keeper could not.

Taste questions: T-18 yes; T-19 yes; T-29 yes (one routes test asserts three facts of one mechanism, at the edge);
T-30 yes.
