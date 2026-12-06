<!-- PL: Recenzje R-162 (spawn recenzji i wake czekają na przebiegi Limena). Runda 1 (noc 5/6.12): PASS z czterema
uwagami; trzy idą do poprawki (rozdzielenie testu zwolnionego wake'a, powód `not run` poza wake'iem zgodnie z A-008,
test i opis odmowy dla recenzenta bez `--review`), jedna bez zmian (odchylenie 1). Runda 2: PASS z czterema uwagami
potwierdzającymi, bez poprawek. Stan: recenzja zamknięta. -->

# R-162 review

## Round 1 (2026-12-05/06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-162.diff` (the change at HEAD
`29d5352b`), after the main session's gate (exit 0, 3009/3009, tools 745/745) and `fails-before.mjs` (exit 0, 12 of
241 fail at HEAD); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: `requirePassedRun` refuses in validate unless the run at exactly `baseCommit`
passed, each refusal names what A-031 (8) asks; `completionOwed` holds the wake while the run is `pending`;
`criteriaLine` carries IDs, counts and the reason).

Findings and what the main session does with each:
1. note · observed · "a held completion wake is delivered once the job's criteria run ends…" fails at HEAD for two
   reasons, the release and the `Criteria at` line that `test/job/wake-text.test.ts` already pins (T-29 (3)).
   **Fix** (ticket Decision 8 (1)).
2. note · guessed · a `not run` reason reaches the wake whole and uncapped, and it can hold git's stderr, for example
   `the worktree at … could not be made: <thrown text>` (`src/job/criteria-runs.ts:233`), where a path the job
   committed may appear; so text the job can influence reaches the coordinator through `criteriaLine`
   (`src/job/wake-text.ts:558`), against A-008. **Fix** (Decision 8 (2)): the wake names no reason, as an advisory
   wake names its note and never its text (`docs/jobs.md:52`); `limen show` keeps it.
3. note · observed · Change 2's extra condition of `completionEligible` became `completionOwed`'s whole rule through
   `leftFor` (Deviation 1), so landed, abandoned, heard elsewhere and stopped are checked too; the gate is green.
   **No change**: the deviation and its reasons are in `outcome.md`.
4. note · observed · the refusal covers every `--role reviewer` spawn naming `--branch`, one without `--review` (no
   candidate in its record) too, which then waits for a passed run at the branch's tip; untested and unmentioned.
   **Fix** (Decision 8 (3)): the scope stays, since A-031 (7) lets no review of a ticket's job start before its run
   passed; a test pins it and the docs and outcome say it.

Taste questions: T-29 yes but for finding 1; T-30 yes.

## Round 2 (2026-12-06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on the diff after fix round 1 (Decision 8; Decision 9's measurement),
the gate at exit 0 (3011/3011, 745/745) and `fails-before.mjs` at exit 0 (14 of 243 fail at HEAD);
`review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-6 met (AC-6: the wake's `not run` line names `limen show <id>` and never the reason).

Findings, four notes, none to fix:
1. note · observed · Decision 9's wait for the lock in `ticketWorker` covers everything the runner does after the
   outcome: it removes its worktree before it writes the outcome, so after the lock goes it writes nothing a snapshot
   reads. **No change**: it confirms the fix.
2. note · observed · the held test and the release test both fail at HEAD on the wake going at once; each still
   fails for one reason. **No change**.
3. note · observed · `CRITERIA_FAILED` and `CRITERIA_NOT_RUN` carry tails and reasons the job can influence, but only
   as the output of the coordinator's own `limen spawn`, as `limen show` does and as A-031 (8) asks; no wake or alert
   carries them. **No change**.
4. note · observed · `CRITERIA_PENDING`'s `next` is `again`, null for an operation called without one; no reachable
   path loses it. **No change**.

Taste questions: T-29 yes; T-30 yes; T-09 yes (only the full-checks sentence leaves `templates/reviewer.md`); T-38
yes (every refusal in validate, each test compares the snapshots).
