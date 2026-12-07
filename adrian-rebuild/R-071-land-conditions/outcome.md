<!-- PL: Wynik R-071 (A-012, A-013, D-243 (2)), szkic implementera z 7.12 z poprawkami rundy 1 recenzji. Moduł
`src/job/land-conditions.ts` czyta rekordy projektu raz przez widok walidacji land i zwraca "met" albo pierwszy
niespełniony warunek jako odmowę z następnym krokiem: przebieg przy czubku, najnowsza recenzja na gałęzi (FAIL i brak
werdyktu odmawiają przy każdej zmianie; poza `spec/` potrzebny PASS przy czubku lub przy commicie, od którego zmienił
się tylko `spec/`) i `met` dla każdego Judgmentu joba. Runda 1: ścieżki joba w odmowach przez `shownField`, spawn
recenzji przyjmuje ten sam przebieg co land, wspólne funkcje zamiast kopii, recenzja bez `candidate` bez pustego SHA,
`docs/jobs.md`. Stan: zamknięty 7.12; bramka sesji głównej zielona (3376/3376), recenzja PASS w rundzie 2. -->

# R-071 outcome: `limen land` passes only on code-checked conditions

Drafted by the implementer on 2026-12-07 (D-161 (a)): the tests of the ticket's scope, `npx tsc --noEmit`, `check.mjs`
and Biome; the full gate (AC-7), the main session's `fails-before.mjs` run and the review are the main session's.
Updated the same day by the fix round of review round 1 (`ticket.md` → Decisions, round 1 (1)–(5); `## Review round
1` below), and completed by the main session (`limen-rebuild-93`) after its gate, its `fails-before.mjs` runs and
review round 2 (`PASS`, `review.md`), with one sentence of `docs/jobs.md` fixed by it (Open points 1).

## Done

1. **The module (Change 2).** `src/job/land-conditions.ts`: `landReading(reader, place)` reads every record of
   `.limen/jobs/` once through `reader`, land's validate's view, each through `countedRecord` (a record that does not
   read ends in `BAD_DATA` with the folder's remedy, as the round count does, Risk), and returns `{ met: true }` or
   `{ met: false, refusal }`, the first unmet condition as a typed refusal with its code, its reason in words and its
   `next`. `landReadingSync(place, read)` gives the same reading with no wait, for the wake (R-185). The order is the one
   a job's work meets them:
   - **Run** (A-031 (7), D-243 (5), (7), (8)): the run at the held tip of the newest writing record on the branch (a
     review left out, as `newestOnBranch` reads it; the landed job's own record when it is the newest) passed, or is
     `not run` with exactly the reason `AC-gate not run: the change touches only spec/` and no failed result
     (`countsAsPassed`, `src/job/spec-only.ts`, which the review spawn reads too, round 1 (2)); a record with no ticket
     and no run needs none. Else `RUN_NOT_PASSED`: failed → each failed ID with its command, its end and the tail the
     record holds (A-031 (8)), `next` the writing job's continuation with an instruction built from those IDs, both by
     `failedRunText` (`src/job/criteria-output.ts`), which `CRITERIA_FAILED` calls too (round 1 (3)); pending, or a writing job that has not ended → `next` the land again; not run, or none
     at the tip → `next` `limen show <id>`, the message naming the continuation that reruns it (as `CRITERIA_NOT_RUN`).
   - **Review** (A-013, D-243 (2), (3), D-152): the newest reviewer record on the branch by `startOrder` governs
     whatever the change (round 1 (2)). A FAIL refuses (`REVIEW_FAILED`): at the tip, `next` the continuation that
     fixes the filed review's findings (`main:<path>`) once Limen filed it, else `limen show <review> --result`; at an
     older commit, or with no recorded `candidate`, the review of the tip. No verdict refuses (`NO_VERDICT`): a running
     review, `next` the land again; a finished one, its reason and the review of the tip. Then a change from the merge
     base of the tip and `main` that touches only `spec/`, with no review or a PASS at any commit, needs nothing more
     (A-013 V2, D-224 (2)). Otherwise: none → `NO_REVIEW`; a PASS at another commit → met when the change from it to
     the tip touches only `spec/` (D-152), else `REVIEW_NOT_AT_TIP` (also for a candidate Git no longer holds, an empty
     change, or a record with no `candidate`). A review record with no `candidate` is named "at no recorded commit",
     never with an empty SHA (round 1 (4)). A path outside `spec/` that `NO_REVIEW` or `REVIEW_NOT_AT_TIP` names goes
     through `shownField` (`src/boundary.ts`), as `OWNER_FILES`'s do (round 1 (1)).
   - **Judgments** (D-243 (4), T-06): every Judgment ID of the landed job's criteria has `met` among the PASS's answers,
     carried ones included, compared by ID; else `JUDGMENT_NOT_MET`, naming each. None for a change only in `spec/`.
   - The `next` that names a review is today's spawn form, pinned to the tip:
     `limen spawn 'Review job <id> at its tip <sha12>.' --review --branch <branch> --head <tip>` (`--repo` for a
     workspace job), which R-181 changes with spawn's other callers.
2. **The spec-only rule (Change 3).** `src/job/spec-only.ts` holds `ONLY_SPEC`, the run's reason `ONLY_SPEC_RUN`,
   `onlySpec`, `outsideSpec`, `branchChange` (the change from the merge base of the tip and `refs/heads/main`, D-230),
   `touchesOnlySpec(repository, tip)` and, since round 1 (2), `countsAsPassed(run)`, the one predicate of a run that
   land and the review spawn take as passed (D-243 (5), T-25 (2)); `src/job/criteria-runs.ts` reads them, its meaning
   unchanged. The module imports `repositoryOf` from `src/job/criteria-runs.ts` instead of a copy (round 1 (3)).
   `requirePassedRun` (`src/job/criteria.ts`) lets a review of a ticket's job start on a run `countsAsPassed` accepts,
   so the review of the tip that a land's refusal names for a change only in `spec/` is no dead end in
   `CRITERIA_NOT_RUN`, and builds its `CRITERIA_FAILED` lines and instruction with `failedRunText`.
3. **Land (Change 4).** `src/job/landing.ts`: `mergeChecks` holds `checkLandConditions` on the held tip after
   `NOTHING_TO_LAND` and `HELD_COMMIT` and before the owner files, so it runs only while the record holds no `merged`
   step and a land run again after its merge goes on without it (R-184 review note 5). `closingTickets` and the
   after-merge path take the ticket from the record's `ticket` alone (`recordedTickets`, D-243 (7), the note of R-067);
   `NOTE_WITHOUT_CLOSE` says "the job's record names no ticket". `src/job/rounds.ts` exports `countedRecord` for the
   reading. `src/registry.ts`: land declares `JUDGMENT_NOT_MET`, `NO_REVIEW`, `NO_VERDICT`, `REVIEW_FAILED`,
   `REVIEW_NOT_AT_TIP` and `RUN_NOT_PASSED`, with a comment. Comments that named land's old reading of tickets changed in
   `src/job/job.ts` (`jobFeatures`) and `test/plant.ts` (`landable`).
4. **Docs (Change 5).** `docs/commands.md` → Land and clean up: the new codes in the list of refusals before the merge,
   a paragraph **Conditions** with the conditions as code checks them, their `next` and their order (since round 1:
   the newest review governs whatever the change, the escaped path, a review with no recorded commit), and the close
   of the ticket the record names (also in the `--note`, `TICKET_NOT_ACTIVE` and closing-commit sentences).
   `docs/jobs.md` (round 1 (5)): Reviews opens with land's need of a PASS at the tip for a change outside `spec/`,
   pointing to the conditions; its review-spawn paragraph says a run `not run` only for a change of `spec/` alone lets
   a review start; the Land bullet names the conditions and the close of the ticket the job's record names.
5. **Tests (Change 1).**
   - `test/job/land-conditions.test.ts` (new, 27 tests since round 1) over planted records in a temporary Git
     project: met with a passed run and a PASS at the tip; `NO_REVIEW`; `REVIEW_FAILED` (newest FAIL over an older
     PASS; the filed review's continuation; a FAIL at an older commit; a FAIL of a change only in `spec/`); `NO_VERDICT` (ended with no verdict;
     still running); `REVIEW_NOT_AT_TIP`; met for a PASS at an older commit with only `spec/` since; `RUN_NOT_PASSED`
     (failed with ID, command, exit code and tail; pending; none at the tip; not run for another reason); met for a run
     `not run` only for `ONLY_SPEC`, with no review and no Judgment answered; `JUDGMENT_NOT_MET`; a carried `met`
     counts; a job with no recorded ticket met on a PASS at its tip with no run, and `NO_REVIEW` with none; the run of a
     continuation that moved the tip; the sync reading equals the async one; `BAD_DATA` with the folder's remedy. Round
     1 added five: `NO_VERDICT` for a change only in `spec/` whose newest review ended with no verdict, and one whose
     newest review still runs (round 1 (2)); a FAIL and a PASS whose records hold no `candidate`, named "at no recorded
     commit" (round 1 (4)); `REVIEW_NOT_AT_TIP` naming a path that holds a newline escaped (round 1 (1)).
   - `test/cli/land-refusals.test.ts`: one `CODE:` test per new code through `limen land`: exit 1, the final line, the
     whole text of the refusal and the snapshot before and after. The refusal tests whose job must get past the new
     conditions call `landable` first (`OUTCOME_EXISTS`, `NOTE_WITHOUT_CLOSE`, `TICKET_NOT_ACTIVE`,
     `TICKET_CHECK_FAILED` of the picture module, `TEST_LINE_CAP` ×2, `NO_PUBLISHED_COPY`, `OWNER_FILES` ×3,
     `BRANCH_CHANGES_BOARD`, `BOARD_DIFFERS` ×2); `TICKET_NOT_ACTIVE` now plants a record that names the planned
     ticket, `OUTCOME_EXISTS` spawns a job with `Ticket:` after a publication, and the fast-forward test's second job
     names `Ticket:`. Round 1 (1) added "NO_REVIEW: the refusal names a path outside spec/ that holds a newline
     escaped, on the refusal's one line", which compares the refusal's whole text, as the `OWNER_FILES` test of such a
     path does.
   - `test/cli/spawn.test.ts` (round 1 (2)): "a review of a ticket's job whose change touches only spec/, pinned to its
     tip, whose run is not run only for the gate it skips, starts": a worker of a published ticket commits only its
     `notes.md`, Limen's run at the tip is `not run` for `ONLY_SPEC`, and the review spawn in land's form (`--review
     --branch <branch> --head <tip>`) starts and ends done.
   - `test/cli/land.test.ts`: "T-34: a land of a survey's notes, a change only in spec/ whose run skipped the gate,
     passes with no review and closes the survey" (end to end: `ticket new --survey`, `commit`, `start`, a worker that
     commits only `notes.md`, Limen's run `not run` for `ONLY_SPEC`, `limen land` exit 0, `Close F002`); "a land of a
     job whose ticket's title names another ticket closes only the ticket the job's record names"; "a land of a job
     whose record names no ticket closes none, though its label names the plant's ticket". `ticketJob` spawns with
     `Ticket:`, and both `TICKETS_UNCOMMITTED` tests call `landable`.
   - `test/job/landing.test.ts`: `LAND_CANCELLED` calls `landable`; a new test: a review that fails the tip between
     land's checks and its lock ends the land in `STATE_CHANGED` with no merge (T-38).
   - `test/project/main-guard.test.ts`: the coordinator's land test spawns with `Ticket:`, so its land still makes a
     closing commit.

## Review round 1

The fixes of `ticket.md` → Decisions, review round 1, each with the test that failed before it (`## Fails before` →
Review round 1):

| Item | Fix | Files | Test |
|---|---|---|---|
| (1) | `NO_REVIEW`'s and `REVIEW_NOT_AT_TIP`'s path outside `spec/` through `shownField` | `src/job/land-conditions.ts` | `test/cli/land-refusals.test.ts` (`NO_REVIEW`), `test/job/land-conditions.test.ts` (`REVIEW_NOT_AT_TIP`) |
| (2) | the newest review governs whatever the change; the review spawn takes the run land takes (`countsAsPassed`) | `src/job/land-conditions.ts`, `src/job/spec-only.ts`, `src/job/criteria.ts`, `src/registry.ts` (comment), `docs/commands.md`, `docs/jobs.md` | two module tests, one `test/cli/spawn.test.ts` test |
| (3) | `repositoryOf` imported; `failedRunText` shared by `CRITERIA_FAILED` and `RUN_NOT_PASSED` | `src/job/land-conditions.ts`, `src/job/criteria-output.ts`, `src/job/criteria.ts` | none (no change of behaviour) |
| (4) | a review with no `candidate` named "at no recorded commit" | `src/job/land-conditions.ts` | two module tests |
| (5) | `docs/jobs.md` → Reviews' opening sentence and the Land bullet | `docs/jobs.md` | `test/help.test.ts` |
| (6) | rejected, no change | — | — |

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-071.fails
test/job/land-conditions.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts` → exit 0 ("fail at HEAD (exit
1)"), the main session's run after review round 1: 78 tests, 67 pass, 11 fail, each for the expected reason (round 1
added the NO_REVIEW newline test of `test/cli/land-refusals.test.ts`, which HEAD fails by landing; the first run, before
the round, had 77 and 10):

- `test/job/land-conditions.test.ts`: `ERR_MODULE_NOT_FOUND: Cannot find module '…/src/job/land-conditions.ts'`.
- `NO_REVIEW`, `REVIEW_FAILED`, `NO_VERDICT`, `REVIEW_NOT_AT_TIP`, `RUN_NOT_PASSED`, `JUDGMENT_NOT_MET`: HEAD lands,
  e.g. for `NO_REVIEW` `+ 0, { class: 'ok', code: null, next: null }, 'Updating …\nFast-forward …'` where the test
  expects `- 1, { class: 'refused', code: 'NO_REVIEW', next: "limen spawn 'Review job … at its tip ….' --review --branch
  limen/… --head …" }`.
- `TICKET_NOT_ACTIVE`: HEAD reads no ticket from the record that names the planned one, so it merges (exit 0).
- "… whose ticket's title names another ticket closes only …": HEAD closes F001 too.
- "… whose record names no ticket closes none …": HEAD closes F001 from the label: `+ '14dc4b13…', false, 'Close F001:
  landed by …'` against `- null, true, 'fake commit'`.

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-071.fails-spawn
test/cli/spawn.test.ts` → exit 0 ("fail at HEAD (exit 1)"): 99 tests, 98 pass, 1 fails, the new "a review of a
ticket's job whose change touches only spec/, … starts", refused at HEAD with CRITERIA_NOT_RUN (round 1 (2)).

The T-34 test passes at HEAD, since HEAD reads no condition at all: it is T-34 (2)'s owed Check, which proves that the
new conditions let a survey's land pass (review round 1, finding 6: rejected, no change).

### Review round 1

Each new test of the fix round was run against the round-1 code in the working tree, before its fix, and failed for
the expected reason (`fails-before.mjs` runs at HEAD, before all of R-071, so it cannot show a failure against the
round-1 code, which is uncommitted):

- `node --test test/job/land-conditions.test.ts` → exit 1, 27 tests, 22 pass, 5 fail:
  - "… refuse a change only in spec/ whose newest review ended with no verdict as NO_VERDICT …" and "… whose newest
    review is still running as NO_VERDICT …" (round 1 (2)): `actual: 'met'` against `expected: { code: 'NO_VERDICT',
    … }`.
  - "… name a newest FAIL whose record holds no candidate as one at no recorded commit …" (round 1 (4)): `actual`
    `"… job 2026-12-07-review-5e6f7a8b, is a FAIL at , and no land overrides a FAIL; the branch moved to 4cc3eef133ea
    since, so review that commit"`.
  - "… refuse a newest PASS whose record holds no candidate as REVIEW_NOT_AT_TIP …" (round 1 (4)): `actual` `"… is a
    PASS at , and this land merges 4cc3eef133ea, and the repository no longer holds the PASS's commit; …"`.
  - "… name a path outside spec/ that holds a newline escaped in REVIEW_NOT_AT_TIP …" (round 1 (1)): `actual` `"…
    touches src/x\ninjected line.ts outside spec/; …"` (a real line break) against `src/x\\ninjected line.ts`.
- `node --test --test-name-pattern="NO_REVIEW: the refusal names a path outside spec/ that holds a newline"
  test/cli/land-refusals.test.ts` → exit 1, 1 of 1 fails (round 1 (1)): the refusal's text holds `touches src/x\ninjected
  line.ts outside spec/` with a real line break, so `injected line.ts outside spec/, …` stood on a line of its own.
- `node --test --test-name-pattern="a review of a ticket's job whose change touches only spec/" test/cli/spawn.test.ts`
  → exit 1, 1 of 1 fails (round 1 (2)): `Error: spawn failed (1): Limen's run of the criteria of job
  2026-12-07-f002-a-ticket-of-the-test-worker-da7927d8 at the candidate 8a0196756e56 is not run, and a review starts
  only once the run at its candidate passed; …` with `{"class":"refused","code":"CRITERIA_NOT_RUN",…}`.

Round 1 (3) moves code without a change of behaviour (`repositoryOf` imported, `failedRunText` shared), so it has no
test that fails before it: the `RUN_NOT_PASSED` tests of the module and the CLI and the `CRITERIA_FAILED` tests of
`test/cli/spawn.test.ts` hold the words it keeps. Round 1 (5) is a change of `docs/jobs.md`, read by no test beyond
`test/help.test.ts`. The existing "… ended with no verdict as NO_VERDICT …" test of the module now takes its review
from the file's `NO_VERDICT` constant instead of an equal one of its own; what it asserts is unchanged.

## Proof

From the repository root, on the final tree of the fix round of review round 1.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/land-conditions.test.ts` (AC-1) | 0 | 27 / 27 pass |
| `node --test test/cli/land.test.ts` (AC-2) | 0 | 38 / 38 pass |
| `node --test test/cli/land-refusals.test.ts` (AC-3) | 0 | 39 / 39 pass |
| `node --test test/job/land-conditions.test.ts test/job/criteria-runs.test.ts test/job/landing.test.ts test/help.test.ts` (AC-1, AC-5, AC-4, round 1 (5)) | 0 | 57 / 57 pass (27 + 12 + 3 + 15) |
| `node --test test/cli/spawn.test.ts` (AC-10) | 0 | 99 / 99 pass |
| `node --test --test-concurrency=4 test/registry.test.ts test/structure.test.ts test/references.test.ts test/final-line.test.ts test/job/rounds.test.ts` | 0 | 162 / 162 pass |
| `node --test --test-concurrency=2 test/plant.test.ts test/project/main-guard.test.ts` | 0 | 39 / 39 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on AC-8's seven files | 0 | 7 files |
| `npx biome check --error-on-warnings src/job/criteria.ts test/cli/spawn.test.ts` (AC-10) | 0 | 2 files |
| `npx biome check --error-on-warnings` on `src/job/spec-only.ts src/job/criteria-output.ts src/job/rounds.ts src/job/job.ts test/job/landing.test.ts test/project/main-guard.test.ts test/plant.ts` | 0 | 7 files |
| `node adrian-rebuild/tools/check.mjs` (AC-8) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-071.fails …` (AC-6), the main session's run after round 1 | 0 | 11 of 78 fail at HEAD |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-071.fails-spawn test/cli/spawn.test.ts`, the main session's | 0 | 1 of 99 fails at HEAD |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-071.gate` (AC-7), the main session's run after round 1 | 0 | 3376 / 3376 pass, tools 800 / 800, 981 s |
| `node --test test/help.test.ts test/references.test.ts test/structure.test.ts`, after the main session's fix of `docs/jobs.md` | 0 | 103 / 103 pass |

AC-7, the gate, is the main session's run (D-161 (a)): exit 0 before round 1 (3369 / 3369, tools 800 / 800) and after
it (above).

AC-9 (judgment), as checked here: the module reads only records and Git (no result file, no task text, no label); a
change outside `spec/` lands only on a PASS whose candidate is the held tip, or a commit from which only `spec/`
changed, and no change lands while the newest review is a FAIL or holds no verdict; each refusal names the unmet
condition and a `next` that `checkNext` reads as a command `main` runs, in the unit tests and the CLI tests alike, and a
review of the tip that such a `next` names can start (round 1 (2)).

## Deviations

1. **The place in `mergeChecks`.** Change 4 says "after `NOTHING_TO_LAND` and before the owner files"; between them
   stands `HELD_COMMIT`, and the conditions go after it, since its mend is an abandon, which no review mends: a review
   spawned for a branch that must be abandoned would be spent. The `HELD_COMMIT` tests (here and in
   `test/cli/replay.test.ts`) stay as they were.
2. **The newest review governs a change only in `spec/` too** (no longer a deviation: `ticket.md` → Decisions, round
   1 (2), settles it). Round 1's draft refused a newest FAIL of such a change but let one with no verdict pass; since
   round 1 a FAIL and a review with no verdict refuse it, and no review, or a PASS at any commit, lets it pass. The
   tests "… a newest review that failed a change only in spec/ as REVIEW_FAILED" and the two `NO_VERDICT` tests of a
   change only in `spec/` record the reading.
3. **The `next` of `REVIEW_FAILED` at the tip.** "A continue of the job" names the filed review on `main` when Limen
   filed it; with no file, as for a job of no ticket, `next` is `limen show <review> --result`, since a continuation's
   instruction cannot name findings that no file holds and the reply's text is not passed on (z. 15).
4. **`RUN_NOT_PASSED` for a run not run or none at the tip** names `limen show <id>` in `next` and the continuation in
   its words, as `requirePassedRun`'s `CRITERIA_NOT_RUN` does (D-243 (8)): a run not run for a missing `gateCommand` is
   not mended by a continuation.
5. **Files beyond Change's list:** `src/job/spec-only.ts` (the one place of Change 3), `src/job/rounds.ts`
   (`countedRecord` exported, for the Risk's `BAD_DATA`), comment-only edits in `src/job/job.ts` and `test/plant.ts`,
   and `test/project/main-guard.test.ts` and `test/job/landing.test.ts` (their lands meet the new conditions or close
   from the record). Round 1 adds `src/job/criteria-output.ts` (below), and the files its Decisions name:
   `src/job/criteria.ts`, `test/cli/spawn.test.ts` and `docs/jobs.md`.
6. **Where round 1's shared code lives** (the ticket names no place). `failedRunText`, the failed run's lines and its
   continuation's instruction (round 1 (3)), is in `src/job/criteria-output.ts`, whose header already makes it the one
   place that says how an ID ended and its tail for `limen show` and a review's refusal (R-162, T-25). `countsAsPassed`
   (round 1 (2)) is in `src/job/spec-only.ts`, beside `ONLY_SPEC_RUN`, whose meaning it is. The words that frame a
   failed run in each refusal (`… failed, and a review starts only once …` and `… failed, and land merges only …`)
   stay each caller's, as they differ.
7. **A review record with no `candidate`** (round 1 (4), which names only the words): a FAIL with none refuses
   `REVIEW_FAILED` with the review of the tip in `next`, as a FAIL at an older commit does, since no commit tells the
   continuation which findings hold at the tip; a PASS with none refuses `REVIEW_NOT_AT_TIP` with "a land needs a PASS
   at the commit it merges" in place of the change since the PASS, which no commit gives. For a change only in `spec/`,
   such a PASS lets the land pass, as a PASS at any commit does.

## Unmeasured

- M-08 (owner touchpoints per landed ticket) and M-05 (owner commands outside owner-channel actions): land no longer
  needs the owner's word once code checks its conditions; only the seat measures it (seat step 7.5, a route with one
  refusal).

## Open points

1. **`docs/jobs.md`**: fixed in round 1 (5) (Reviews' opening sentence, its review-spawn paragraph and the Land
   bullet). Its "Neither state is approval" paragraph said the coordinator merges "under the review policy of the
   project"; the main session made it say that `limen land` lands only while its conditions hold (D-053 (2): a
   `PASS` round's fix of `docs/`); "or asks you" stays for R-185, whose land asks nothing.
2. **The wake (R-185)** gets `landReadingSync`; its default reader is `readRecordSync`, so a record that does not read
   throws `BAD_DATA` there without the folder's remedy, which the hook decides how to show. Placed in `plan.md` →
   `## Tickets` → Notes of R-071 (D-092).
3. **The review's spawn form in `next`** puts the task first, as `limenCommand` writes every command; the manual's
   example puts the flags first. Both parse the same; R-181 changes the form with spawn's other callers (`ticket.md`
   → Out of scope).
4. **The module's header** (`src/job/land-conditions.ts`, lines 1–13) restates D-243's readings more than it gives
   the local reason and a pointer (T-30 (1); review rounds 1 and 2): to R-185, which makes the wake state the
   module's reading (`plan.md` → Notes of R-071).
