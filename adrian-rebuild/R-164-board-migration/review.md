<!-- PL: Recenzja R-164 (krok tablicy w `limen migrate`). Runda 1 (noc 5/6.12): PASS z czterema uwagami bez rundy
poprawek — wydruk tracony przy późniejszym błędzie `migrate` (krok 6.4 planu mówi, jak odczytać starą tablicę z gita),
fałszywy alarm bloku 5.1 `seat-check.mjs` do dziennej zmiany `Tools:`, brak testu wyścigu kroku i tekst nad pierwszym
`##` w punktach otwartych. Stan: recenzja zamknięta. -->

# R-164 review

## Round 1 (2026-12-06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-164.diff` (the change at HEAD
`1d107548`, with Decisions (5) and (6)), after the main session's gate (exit 0, 3112/3112, tools 745/745) and
`fails-before.mjs` (exit 0, 15 of 90 fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` →
consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-5 met (AC-5: every `##` section but NOW and PROVEN printed whole under `old section <name>, as
held by <sha12>:` before the line of the generated board; dry run and second run leave the snapshot identical).

Findings and what the main session does with each:
1. note · proven · the printout reaches the output only after the board's commit and only when the whole run
   succeeds (`src/job/migration.ts:300`–`:302`, `:237`): a failure after `migrateBoard` (the checkout's catch-up,
   `installMainGuard`, a job-folder step) prints no section, and a rerun says `already generated`; the old text stays
   only in Git, as the commit's parent. **Not fixed in a round**: no data is lost, and the main session's `## Deployment`
   6.4 now gives the command that reads the old board from that parent; printing before the commit is `outcome.md` →
   Open point 6 for the next change of the step.
2. note · observed · `seat-check.mjs:1306` (block 5.1) reads a `limen migrate --dry-run` line that starts with
   `differs from ` or `owner files: not compared` as drift, and printed prose can start so. **No change here**: the
   seat check is a `Tools:` change by day (the night's `## State`).
3. note · observed · no race test of the board step's own `STATE_CHANGED` (the board moved between plan and commit),
   which T-38's `Check` asks. **Not fixed in a round**: the check is in `commitBoard`, and its commit goes through
   `commitOnHead`; the test is `outcome.md` → Open point 7, for the next change of the step.
4. note · observed · text above the first `##` heading is not printed, as Change 1's "each `##` section" says; it
   stays in `<sha12>`. **No change** (Open point 2).

Taste questions: T-29 mostly yes (one test checks the refusal's words and the later print; Open point 7 names it);
T-30 yes; T-18 the `migrate` help summary does not name the board (Open point 4, the help's words at gate 5.6).
