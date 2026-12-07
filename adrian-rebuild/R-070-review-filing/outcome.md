<!-- PL: Wynik R-070 (A-035, D-236), zamknięty 7.12 (bramka 3222/3222, recenzja PASS w rundzie 1). Limen sam
zapisuje recenzję z werdyktem PASS albo FAIL na rundzie ticketu jako `review-<runda>.md` (drugą recenzję tej samej rundy jako `review-<runda>-<token>.md`) w folderze
ticketu na `main`: nagłówek z rekordu i odpowiedź recenzenta, jeden commit przez `commitOnHead` z trailerem
`Limen-Command: file-review FNNN`, który obejmuje reguła pokrycia. Rekord trzyma `filing` (pending, filed, not filed),
pierwszą próbę robi runner we własnym scope'ie po końcu joba, ponowienie sweep, a wake czeka i podaje plik.
Tekst `caller` z Change 2 miał w pomocy 110 znaków wbrew T-10; wersję skróconą do 100 znaków rozstrzygnęła druga
decyzja z 7.12 w `ticket.md` (Deviation 1); pięć punktów otwartych. -->

# R-070 outcome: Limen files a review's verdict on `main`

Done on 2026-12-07: the main session's gate and `fails-before.mjs` exit 0, and the review passed in round 1
(`review.md`). The wording of `file-review`'s `caller`, which T-10 forced, is settled by `ticket.md` → Decisions, the second entry of 2026-12-07 (Deviation 1).

## Done

1. **`src/job/filing.ts` (new, Change 2): the one module of A-035's filing (T-25 (1)).** Its head comment says what is
   filed, where and why (A-035, D-236, Decisions 1–4).
   - `dueFiling(ended)`: `pending`, with a runner `{ unit: runScope(), starts: 1, at }`, for a `done` reviewer whose
     review holds `PASS` or `FAIL` and whose record holds `ticket` and `round`; none for any other end, a record from
     before R-069 (no round) included.
   - `startPendingFiling(jobDir, ended)`: starts `limen file-review <id>` in the filing's scope with
     `endedJobEnvironment()` (`startLimen`), as `startPendingRun` does for a criteria run.
   - `fileReview(cwd, reference, out, again)`, the operation of `limen file-review` (T-38): validate resolves the job;
     apply runs under `.limen/ticket-lanes`, reads the record again and, for a pending filing, checks `notOnMain`
     (`FILING_NOT_ON_MAIN`), finds the ticket's folder by its number at HEAD in any lane (`headFolders`;
     `FILING_NO_TICKET`, `FILING_TICKET_FOLDERS`), records `filed` from a review file directly in it whose header names
     the job (with `lastCommitOf` of that file, no commit), else picks `review-<round>.md` or, when HEAD or the working
     tree holds it, `review-<round>-<token>.md` (`FILING_NAME_TAKEN` when both are held), reads the reply through
     `verdictSource` (`FILING_NO_REPLY`), commits the file through `commitOnHead` with `by: "file-review"`, subject
     `Review FNNN: PASS|FAIL by <id>` and the trailer `Limen-Command: file-review FNNN`, then writes `filed { path,
     commit, endedAt }`. The file: `# Review <round> of <FNNN>`, a blank line, `- Job:`, `- Candidate:`, `- Verdict:`,
     one `- <ID>: <answer>` per recorded answer in the record's order, a blank line, the reply with each line's trailing
     white space removed and one line end. A failed try writes `<message> (<code>)` on the pending filing and to the
     job's log, then fails as a step (`cleanedUp`, `stepFailure`). A run with no pending filing prints `nothing to
     file: …` and exits 0.
   - `recoverFiling(jobDir, record, out)`, the seat sweep's step: a pending filing of a finished record whose runner is
     lost (`runnerLost`) gets one more runner in a new scope it names first (`restarted the filing of the review of
     <id>, start 2 of 2`); after its second start it is `not filed` with the last reason a try recorded, or `its runner
     ended twice with no filing: its scope <unit> is gone`.
2. **`src/commands/file-review.ts` (new) and `src/registry.ts`.** The internal entry `file-review` (object job, kind
   change, `refuses: IN_PROJECT, JOB_WORD`, example `limen file-review a1b2c3d4`), through `operationHandler`.
3. **`src/job/record.ts` (Change 3).** `FILING_OUTCOMES` and the type `Filing` (per outcome: `pending` `{ reason |
   null, runner }`, `filed` `{ path, commit, runner, endedAt }`, `not filed` `{ reason, runner, endedAt }`); the
   optional field `filing` with its validator `filingOf` (an unknown outcome, a missing field of the outcome or a field
   of another one is `BAD_DATA`), read through `afterEndFields` beside `criteriaRuns` (which also keeps `recordOf`
   within 70 lines); the writer `writeFiling`, as `writeCriteriaRun`; and a guard in `changed`: a change that sets
   `filing` and is no terminal transition throws `FILING_OUTSIDE_END` (internal), so only the terminal transition and
   `writeFiling` write it.
4. **`src/job/finalize.ts` (Change 4).** `doneFields` builds a `done` end's `review`, `filing` (`dueFiling` of the
   record with that review) and criteria run in the terminal transition; `afterEnd` starts the filing's runner after
   the criteria run's, its failure to the job's log (`the review's filing could not start: …`).
5. **`src/runtime/sweeping.ts` (Change 5).** `recoverFilings`, a minute step right after `recoverCriteriaRuns`.
   **`src/job/criteria-runs.ts`:** the grace and the two starts are exported from one place (`RUNNER_STARTS`,
   `runnerLost(runner, what)`, which `recoverRuns` now uses too), and so are `projectOf` and `repositoryOf`.
6. **`src/project/coverage-rule.ts`, `src/config.ts` (Change 6).** `COMMANDS["file-review"]`: the board, or a file
   directly in a folder of the ticket in any of the four lanes whose name is `review-<n>.md` or
   `review-<n>-<token>.md` (`isReviewFileName`, the token by `TOKEN` of `src/job/id.ts`); its comment says what it
   covers. `"file-review"` in `MAIN_MOVERS`, with its comment.
7. **Wake and `limen show` (Change 7).** `src/job/wake-delivery.ts`: `completionOwed` is false while `filing` is
   `pending`. `src/job/wake-text.ts`: `filedLine` after `Verdict:`, `Filed: <path> in <sha12>` or `Filed: no; limen show
   <id> prints why`, none while pending or with no filing. `src/job/listing.ts`, `src/job/view.ts`: a `filing` section
   in the detail, `Filed: <path> in <commit>`, `Filed: no: <reason>`, or `Filed: not yet, its runner started <n>
   time(s)` with the last try's reason; the detail-only sections moved into `detailSections`, which keeps `jobBlocks`
   within Biome's cognitive complexity.
8. **`src/job/criteria.ts`, `src/project/git.ts` (Change 8).** `lastCommitOf(cwd, commit, folder, except?)` leaves
   out a commit that changed only files directly in the folder matching `except`, by the pathspec
   `:(exclude,glob)<folder>/<except>` with the folder's glob characters escaped; `copiedCriteria` passes `review-*.md`.
9. **`src/spec/lanes.ts`, `src/spec/ticket-moves.ts`.** `headFolders` moved from `ticket-moves.ts` to `lanes.ts`,
   unchanged, and `ticket-moves.ts` imports it: `ticket-moves.ts` imports `ticket-check.ts` and with it
   `src/spec/map-check.ts`, the Picture seam, which a job's end may not reach (test/structure.test.ts, gate 2 §7 D3).
10. **Templates (Change 9).** `templates/manual.md`: line 28 lost the clause on `review-N.md`; step 6's filing sentences
    gave way to "Limen files each review with a verdict in the ticket's folder on `main` as `review-<round>.md`, and
    the wake names the file; a job's branch does not hold it, so a task names it as `main:<path>`, which `git show`
    reads."; "file the notes with the verdict" became "the filed review keeps the notes"; the repair and re-review
    examples name `main:spec/features/active/FNNN-slug/review-1.md`. `templates/reviewer.md`: line 18 reads the
    earlier findings file "with `git show main:<path>`, since the checkout is the candidate's"; line 20 is "Limen files
    the message verbatim as `review-<round>.md` in the ticket's folder on `main`.". `templates/judge.md`,
    `templates/researcher.md`: `removed by R-078 (A-046)`. The three references of `test/runtime/context-message/`
    that hold these passages were rewritten with `node --test test/rewrite-references.ts` (reviewer.md +94 bytes,
    reviewer-continuation.md +94, owner-facing-coordinator.md −229).
11. **Docs (Change 10).** `docs/jobs.md`: the record's `filing`, the wake's `Filed:` line and its wait, and a
    **Filing.** paragraph in Reviews (the runner, the file, the commit, the spawn that does not wait, the failures and
    the sweep's step). `docs/commands.md`: the `filing` section of `limen show`, the commit and trailer of
    `file-review FNNN` and what the owner channel publishes, and the regenerated internal registry section.
    `docs/seat/README.md`: the owner channel's list of trailers.
12. **Tests (Change 1).**
    - `test/job/filing.test.ts` (new): the end-to-end filing of a spawned reviewer's PASS (pending filing in the
      terminal claim; one commit on `main` whose parent is the old `main`, subject, trailer, the one path, the file's
      text, the checkout holds it, the coverage rule covers it as `command`); a second review of round 1 filed as
      `review-1-<token>.md`; a run again says nothing to file; a try after one that committed and recorded nothing;
      `FILING_NOT_ON_MAIN` on another branch and with `MERGE_HEAD`; `dueFiling` for the ends that get none.
    - `test/cli/sweep.test.ts`: a lost runner started once more, the review filed; after a second start, `not filed`
      with the recorded reason or the lost runner's.
    - `test/project/coverage-rule.test.ts`: `file-review F001` covers `review-2.md` and `review-2-<token>.md` in the
      four lanes, with or without the board; it holds as uncovered another ticket's folder, `ticket.md`, `notes.md`,
      `review-2-notes.md`, a file below the folder and a file outside `spec/`.
    - `test/project/main-guard.test.ts`: `limen file-review` of a coordinator session passes the hook on `main`.
    - `test/job/wake-delivery.test.ts`, `test/job/wake-text.test.ts`, `test/cli/show.test.ts`,
      `test/cli/spawn.test.ts`, `test/job/record.test.ts`: as Change 1 lists them; spawn also has a
      `TICKET_NOT_PUBLISHED` test where a filing commit follows a ticket change the copy lacks.
    - `test/plant.ts`: `waitJob` waits for a pending filing as for a pending criteria run; `reviewToFile`,
      `reviewReply` and `LOST_FILER` plant a done reviewer of F001 with a pending filing.
    - `test/structure.test.ts`: `writeFiling` among the state-transition functions of T-04's walk, and T-20 (4)'s count
      of commands that take a job, 9 → 10 with `file-review`.

## Fails before

AC-12, as the ticket writes it:
`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-070.fails test/job/filing.test.ts
test/cli/sweep.test.ts test/project/coverage-rule.test.ts test/job/wake-delivery.test.ts test/job/wake-text.test.ts
test/cli/spawn.test.ts` → exit 0, `fail at HEAD (exit 1)` for all six files; 160 tests, 152 pass, 8 fail:

- `test/cli/spawn.test.ts`, 2 fail: "a worker spawn of a ticket right after a filing commit on main that the published
  copy lacks starts its job" → `spawn failed (1): ticket spec/features/active/F002-typed/ticket.md changed in
  <filing commit> on main, which the published copy of main at <copy> does not hold yet` (`TICKET_NOT_PUBLISHED`);
  "TICKET_NOT_PUBLISHED: … also when a filing commit followed the change …" → the refusal names the filing commit, not
  the ticket's change (`outputText(run).includes(changed)` is `false`).
- `test/job/wake-delivery.test.ts`, 1 fails: `actual: [ true, true, true, true ]`, `expected: [ false, false, true,
  true ]` (the wake is owed while the filing is pending).
- `test/job/wake-text.test.ts`, 2 fail: the record refuses the field it does not know (D-079): `record.json: filing:
  expected one of the fields version, id, …, question or criteriaRuns, got {"outcome":"filed",…}` (`BAD_DATA`).
- `test/project/coverage-rule.test.ts`, 1 fails: `actual` 8 × `'uncovered'`, `expected` 8 × `'covered'`.
- `test/cli/sweep.test.ts` and `test/job/filing.test.ts` fail as files: with the paths named, the tool copies only
  those files, so `test/plant.ts` at HEAD has no `LOST_FILER` (`SyntaxError: The requested module '../plant.ts' does
  not provide an export named 'LOST_FILER'`).

The same two files with `test/plant.ts` copied too, to show what they check:
`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-070.fails-plant test/plant.ts
test/job/filing.test.ts test/cli/sweep.test.ts` → exit 0, both fail at HEAD; 71 tests, 63 pass, 8 fail, all of them
the new ones:

- sweep, 2 fail: the run exits 4, `the sweep did not finish one step: …/2026-12-07-review-1a2b3c4d/record.json:
  filing: expected one of the fields …` (`BAD_DATA`), and the second test's read of the record throws the same.
- filing, 6 fail: the end-to-end test's reviewer ends done and files nothing (`git show
  main:spec/features/active/F001-demo/review-1.md` → `fatal: path … does not exist in 'main'`); the hand-planted
  reviewers' records refuse `filing` (`BAD_DATA`), and `limen file-review` is no command (`2 !== 0`); `dueFiling`'s
  test: `ERR_MODULE_NOT_FOUND` for `src/job/filing.ts` (imported inside that test alone, so the others fail by what
  they check).

`test/project/main-guard.test.ts`, `test/cli/show.test.ts` and `test/job/record.test.ts` are outside AC-12; their new
tests need the new command or field too.

## Proof

All from the repository root, on the final tree but where a row says otherwise; the full gate is the main session's
(D-161 (a)).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/filing.test.ts test/cli/sweep.test.ts test/project/coverage-rule.test.ts test/project/main-guard.test.ts test/job/wake-delivery.test.ts test/job/wake-text.test.ts test/cli/show.test.ts test/cli/spawn.test.ts test/job/record.test.ts test/runtime/context-message.test.ts test/templates.test.ts test/registry.test.ts` (AC-1 to AC-11) | 0 | 451 / 451 pass |
| `node --test test/structure.test.ts test/help.test.ts test/job/finalize.test.ts test/job/criteria-runs.test.ts test/references.test.ts test/config.test.ts test/cli/ticket.test.ts test/project/lanes.test.ts test/hook/wake.test.ts test/cli/continue.test.ts test/job/listing.test.ts test/job/view.test.ts test/project/git.test.ts test/seat/owner-channel.test.ts test/cli/status.test.ts test/job/rounds.test.ts test/s3-finish-wake.test.ts test/cli/land.test.ts test/runtime/hold-step.test.ts test/runtime/owner-step.test.ts test/operation.test.ts test/limit-registry.test.ts` (what the change reaches beyond the ACs) | 0 | 587 / 587 pass |
| `node --test test/job/filing.test.ts test/job/record.test.ts test/structure.test.ts`, after the two test files' type fixes for `npx tsc --noEmit` | 0 | 160 / 160 pass |
| `node --test test/rewrite-references.ts` (rewrote the three references; runs `test/runtime/context-message.test.ts` and `test/cli/continue.test.ts`) | 0 | 102 / 102 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-070.fails …` (AC-12) | 0 | 8 of 160 fail at HEAD, all six files |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on the AC-14 files | 0 | 14 files |
| `npx biome check --error-on-warnings` on the other changed sources and tests | 0 | 14 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `git grep -n -e "File the verdict first" -e "on the candidate branch" -e "The coordinator files the message" -- templates/manual.md templates/reviewer.md` (AC-15) | 1 | no match |
| `git grep -n "removed by R-070" -- templates` (AC-15) | 1 | no match |
| The main session: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-070.fails …` (AC-12, protocol step 4) | 0 | 8 of 160 fail at HEAD, all six files, as above |
| The main session: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-070.gate` (AC-13) | 0 | 3222 / 3222 pass, tools 800 / 800 |
| `rebuild-reviewer`, round 1 (`review.md`) | — | PASS, AC-1–AC-16 met, four notes |

During the work, one run of `test/structure.test.ts` failed one test, "T-20 (4): the module of every handler that takes
an argument of type job, …", on its count of such commands, 10 for 9: the new `file-review` takes a job, and resolves
it through `src/job/reference.ts` (`unresolved: []`); the count is now 10. `test/help.test.ts` failed T-10's width
test on the caller of Change 2 (Deviation 1).

## Deviations

1. **The registry's `caller` of `file-review` is "a reviewer's end with a verdict on a ticket, and limen seat sweep for
   a lost runner"**, not Change 2's "the done end of a reviewer with a verdict on a ticket, and limen seat sweep for a
   lost runner": with the latter, the line `internal: run by …` of `limen file-review --help` is 110 characters, and
   T-10's width test (`test/help.test.ts`, "T-10: no line of the general help or of any command's help is wider than 100
   characters") fails. Only a reviewer that ends `done` has a verdict, so "done" is implied; the line is 100
   characters. A comment in `src/registry.ts` says why. Settled by `ticket.md` → Decisions, the second entry of
   2026-12-07 (the implementer's `BLOCKED`, option (a)): this wording in `src/registry.ts` and `docs/commands.md`
   alike, and `src/help.ts` stays as it is.
2. **`headFolders` moved from `src/spec/ticket-moves.ts` to `src/spec/lanes.ts`** (not named in Change): the filer
   needs it, `src/job/finalize.ts` imports the filer, and `ticket-moves.ts` imports `ticket-check.ts`, which imports
   `src/spec/map-check.ts`, the Picture seam that a job's end may not reach (`test/structure.test.ts`, "a job's end
   reaches the Picture seam of the ticket checks through none of its imports"). The function is unchanged.
3. **The two template sections name `A-035` as a source** (`templates/manual.md` → Default loop, `templates/reviewer.md`)
   besides losing `removed by R-070 (A-035)`, since their new sentences on the filing come from it (T-09: every
   section names its source); R-069 did the same with `A-015`.
4. **`src/job/criteria-runs.ts` changed beyond its two constants**: `runnerLost(runner, what)` holds the grace, the
   scope's state and `RUNNER_UNREAD` for both runners, and `recoverRuns` calls it (its message for a criteria run is the
   same text); `projectOf` and `repositoryOf` are exported for the filer.
5. **A guard Change 3 does not name**: a change of the record that sets `filing` and is no terminal transition throws
   `FILING_OUTSIDE_END` (internal, exit 5), so "only the terminal transition and the filing's one writer write
   `filing`" (AC-16) holds in code (z. 14), with a test in `test/job/record.test.ts`.
6. **Test support beyond Change 1**: `test/plant.ts` (`waitJob` waits for a pending filing, Risk 3; `reviewToFile`,
   `reviewReply`, `LOST_FILER`), and `test/structure.test.ts` (as Done 12 says).
7. **The manual's "file the notes with the verdict and move on"** reads "the filed review keeps the notes, so move on",
   since Change 9's words alone do not join the rest of the clause.

## Unmeasured

- The coordinator no longer files reviews by hand, so the turns and tokens it spent on filing go: unmeasured here,
  M-03 (coordinator cache-read tokens per landed ticket) and M-05 (same-task runs).
- The role sizes: the reviewer's reference grew 94 bytes (≈23 tokens), the coordinator's shrank 229 bytes; the budget
  tests of `test/runtime/context-message.test.ts` pass; the final budgets are R-086's (M-13).

## Open points

1. **A workspace project with no Git at its root** keeps its tickets outside every repository, while the filer
   commits in the job's repository (`repositoryOf`, the checkout `copiedCriteria` reads for the ticket, as Change 2
   says): a review there with a verdict on a ticket's round finds no folder (`FILING_NO_TICKET`), is tried twice and
   ends `not filed`, and its wake waits for the sweep's retry until then. The workspace module is off by default.
   Leaving such a review unfiled from the start (no `filing` for a record with `repo`) would be a departure from
   Change 2's `dueFiling`, so it is not done.
2. **A commit whose checkout cannot follow** (`CHECKOUT_BEHIND`, a file of the commit's paths changed in the working
   tree) leaves the filing pending with that reason, though the commit is on `main`; the sweep's second try, at least
   a minute later, records `filed` from the file's header, and the wake waits until then. The checkout stays behind
   on those paths after `filed` too: the step that brings it (move the changed file aside, then the read-tree that
   CHECKOUT_BEHIND names, R-037) is only in the job's log, and the wake says `Filed: …` (review round 1, note 1).
5. **The coverage entry is a rule of paths** (review round 1, note 2): a commit with the trailer `file-review FNNN`
   that rewrites or deletes a filed `review-<n>.md` is covered as one that adds it, as every ticket command's entry
   covers any change of its paths; the trailer is a mistake guard (A-006 coverage (2)), and no ticket rewrites the
   rule's form.
3. **Deployment (Migration, D-051):** the owner channel must run a tag with the `file-review` entry of `COMMANDS`
   before the first filing commit, or that commit holds publication as `uncovered`; both ship in one tag.
4. **R-067** builds the prior-findings path into a repair's and a re-review's task from the record's `filing.path`
   (D-236 (1)); until then the manual's examples name `main:<path>` by hand.
