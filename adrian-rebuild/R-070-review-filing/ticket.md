<!-- PL: Ticket R-070 (A-035, D-236): werdykt recenzji żyje tylko w wyniku joba recenzenta, a zapis `review-<n>.md`
jest prozą dla koordynatora (krok 6 podręcznika, commit na gałęzi kandydata). Zmiana: Limen sam zapisuje recenzję
z werdyktem jako `review-<runda>.md` w folderze ticketu na `main` (nagłówek z rekordu i odpowiedź recenzenta), jednym
commitem `spec/` z trailerem `Limen-Command: file-review FNNN` objętym regułą pokrycia; pierwsza próba to runner we
własnym scope'ie po końcu joba, ponowienie robi sweep, rekord trzyma `filing`, a budzenie czeka na wynik i podaje
plik. Podręcznik i prompt recenzenta tracą zdania o ręcznym zapisie. Stan: aktywny od 7.12, tryb delegated. -->

# R-070 Limen files a review's verdict on `main`

## Problem

A-035 (`adrian-rebuild/audit.md`), its Decision: "fix — When a review job reaches a terminal state with a verdict,
Limen itself writes `review-<n>.md` into the ticket folder on `main`: a header (job id, reviewed SHA, verdict,
judgments from the record) and the reviewer's final message verbatim; `n` = round number. The write is an atomic
`spec/`-only commit (A-021 mechanics, A-006 coverage (2)). Repair and re-review spawns get the prior-findings path in
their task automatically. Record field `filed` (commit SHA); a failed write gives a wake reason and a `limen-sweep`
retry; retire waits for `filed`. Step 6 of the manual loses "file the verdict" and "commit on the candidate branch"
(that would change the tip after PASS, against V3)." Its Evidence: a reviewer's `result` was the only copy of a FAIL
verdict, which a retire would have removed.

D-236 (`plan.md`, settled by `limen-rebuild-88` under D-183): "R-070 keeps one behaviour, 'Limen files a review's
verdict on `main`' (A-035: `review-<round>.md` with a header and the reviewer's final message, one `spec/`-only commit
of a new mover with its coverage entry, the record's `filed`, a first try after the end and a sweep retry, the
manual's and `templates/reviewer.md`'s filing sentences out), and its two other parts move: (1) the prior-findings
path in a repair's and a re-review's task goes to R-067 … (2) the filing of `report-<n>.md` and `judgment.md`
(A-046's fix) goes to R-078 … A reviewer's record is never retired at HEAD (no `landed` or `abandoned` marker), so
A-035's 'retire waits for `filed`' holds by construction."

Other plan decisions it relies on: D-079 ("a record keeps refusing a field it does not know, as `BAD_DATA`"; from R-021
a new field is optional for older records, `## Stages` → conventions); D-051 (the coordinators use the deployed Limen,
`/opt/limen`, which the owner channel runs too); D-224 (1) (`LIMEN_MAIN_BY` names the Limen command that moves `main`,
which the hook on `main` lets pass only for a mover of `MAIN_MOVERS`).

Facts at `f5afe663` (read in `adrian-rebuild/evidence/inventories/R-070.md` at `d025ad43` and checked again here):
1. One end: `finalizeJob` (`src/job/finalize.ts`); its terminal `transition` is the commit point, and a reviewer that
   ends `done` gets `review` (`src/job/verdict.ts`, `Review`: `verdict` `PASS`/`FAIL` with `sha`, or `null` with a
   reason; `answers`; `findings`) in that transition. After it, `afterEnd` starts the criteria run's runner, the group
   steps and the tab settle; failures go to the job's log. The reviewer's final message is its `result`, read bounded
   by `verdictSource` (`src/job/result.ts`).
2. The pattern of work after an end (R-159): the terminal transition writes a criteria run `pending` with a runner
   `{ unit, starts, at }` (`dueRun`, `src/job/criteria-runs.ts`), `afterEnd` starts `limen criteria <id>` in that unit
   with `endedJobEnvironment()` (`startPendingRun`, `startLimen`), the internal command claims the run in its own scope,
   and the seat sweep (`recoverCriteriaRuns` in `src/runtime/sweeping.ts`, `recoverRuns`) starts a runner whose scope
   is gone once more after `RUNNER_START_GRACE_MS` (60 s) and records `not run` after `RUNNER_STARTS` (2). The
   completion wake is not owed while the newest run is `pending` (`completionOwed`, `src/job/wake-delivery.ts`, which
   the wake hook reads through `leftFor`), and the record's change reopens it.
3. One builder of a `spec/` commit on `main`: `commitOnHead` (`src/spec/lanes.ts`): a temporary index from `head`, the
   hooks of `git commit -m`, the board from the tree, the branch moved by compare-and-swap (`moveHead`, with `by`, a
   `MainMover`; else STATE_CHANGED), then the checkout follows (`followCommit` by default; CHECKOUT_BEHIND). `limen
   ticket commit` calls it under the lock `.limen/ticket-lanes` (`src/spec/ticket-moves.ts`). The sweep's movers first
   refuse a checkout whose HEAD is not `main` (`notOnMain`, `src/project/main-move.ts`); `commitOnHead` does not.
4. Coverage: `COMMANDS` (`src/project/coverage-rule.ts`) maps a trailer command to the paths its commit may change,
   with `inTicketFolder(path, code, lanes)` and `commandTrailer`; its comment says "R-070 adds its command here".
   `MAIN_MOVERS` and `mainMoveEnvironment` (`src/config.ts`). The owner channel publishes only covered commits.
5. A spawn of a ticket's job reads the ticket from the published copy and refuses TICKET_NOT_PUBLISHED while the last
   commit on HEAD that changed the ticket's folder is not in the copy (`copiedCriteria`, `src/job/criteria.ts`, with
   `lastCommitOf`, `src/project/git.ts`), so a filing commit would make the repair after a FAIL wait for the owner
   channel's next run (about a minute).
6. A reviewer's record holds `ticket`, `criteria`, `candidate` and, since R-069, `round` (`src/job/rounds.ts`: two
   reviewers of one ticket spawned before either has a verdict share a round; a quota resume keeps its parent's
   round; a record from before R-069 has none). Job ids are `JOB_ID` (`src/job/id.ts`), with a token (`tokenOf`).
7. Prose today: `templates/manual.md` line 28 ("… `limen land <id>`, which brings the `review-N.md` that step 6 commits
   on the candidate branch, …"), line 87 (the source comment, `removed by R-070 (A-035)`) and step 6, line 96 ("File
   the verdict first: save the reviewer's final message verbatim … commit `review-N.md` on the candidate branch before
   any repair spawn", "file the notes with the verdict", the repair and re-review examples naming
   `spec/features/active/FNNN-slug/review-1.md`); `templates/reviewer.md` line 2 (`removed by R-070 (A-035)`), line 18
   (a re-review reads the findings file its task names) and line 20 ("The coordinator files the message verbatim as
   `review-<n>.md`."); its golden `test/runtime/context-message/reviewer-continuation.md` lines 29 and 31;
   `templates/judge.md` line 2 and `templates/researcher.md` line 2 (`removed by R-070 (A-046)`, which D-236 (2) gives
   to R-078). The owner channel's trailers are listed in `docs/seat/README.md` line 73 and per command in
   `docs/commands.md`.

Rules: z. 14 and z. 21 (a guarantee in code, not prose), z. 19 (state in files), z. 1 (a retry with a hard limit),
T-25 (1) (one builder of `spec/` commits, one pattern of work after an end), T-01 (a failure is kept and named), T-38
(3) (a failure after the first write is a step's), A-008 (a wake carries no text a job wrote), T-09 (the manual's
budget).

## Change

1. Tests first, failing at `f5afe663`:
   - `test/job/filing.test.ts` (new), on a plant project: a reviewer of ticket F001 with a record holding a `round`,
     ended `done` with a `PASS` or `FAIL` reply, gets `filing` `pending` with a runner in its terminal record, and
     `limen file-review <id>` then makes one commit on `main`, whose only parent is the `main` before it, that adds
     `review-<round>.md` directly in F001's folder in its lane (and the board only if HEAD's board was stale), subject
     `Review F001: <PASS|FAIL> by <id>`, message ending with the trailer `Limen-Command: file-review F001`; the file is
     the header of Change 2 and the reply below it; the checkout holds the file; the record's `filing` is `filed` with
     the path and the commit. Also: a second reviewer of the same round, filed after the first, gets
     `review-<round>-<token>.md`; a run again after `filed` prints that there is nothing to file, exit 0, no commit; a run
     whose earlier try committed the file but recorded nothing records `filed` from that file with no second commit; a
     checkout whose HEAD is not `main` (or holds a merge) moves nothing and leaves `filing` `pending` with that reason; a
     reviewer whose reply gives no verdict, whose record has no `ticket`, or no `round`, and a worker, get no `filing`.
   - `test/cli/sweep.test.ts`: a `pending` filing whose runner's scope is gone and whose start is older than the grace
     is started once more and ends `filed`; after its second start it ends `not filed` with the last reason its runner
     recorded (or the lost runner's when none).
   - `test/project/coverage-rule.test.ts`: `file-review F001` covers a commit that adds `review-2.md` or
     `review-2-<token>.md` directly in F001's folder in each of the four lanes, with or without the board; it does not
     cover a file of another ticket's folder, another name in F001's folder (`ticket.md`, `notes.md`), or a file below
     it.
   - `test/project/main-guard.test.ts`: the hook on `main` lets a move with `LIMEN_MAIN_BY=file-review` pass.
   - `test/job/wake-delivery.test.ts`: a finished reviewer's completion wake is not owed while its `filing` is
     `pending`, and is owed once it is `filed` or `not filed`.
   - `test/job/wake-text.test.ts`: goldens of the header line `Filed: <path> in <sha12>` and `Filed: no; limen show
     <id> prints why`; no `Filed:` line for a job with no `filing`.
   - `test/cli/show.test.ts`: `limen show <id>` prints the filing line, and for `not filed` its reason.
   - `test/cli/spawn.test.ts`: a worker spawn of the ticket right after a filing commit that the published copy does
     not hold yet starts, since that commit changed only a review file of the folder; a ticket commit the copy lacks
     still refuses TICKET_NOT_PUBLISHED.
   - `test/job/record.test.ts`: a record with `filing` reads and writes back; an unknown `outcome`, or a field missing
     for its outcome, refuses as `BAD_DATA`; a record without it reads.
   - `test/registry.test.ts`: whatever the registry's own tests require of a new internal command.
2. `src/job/filing.ts` (new), the one module of A-035's filing (T-25 (1)), its head comment saying what is filed, where,
   and why (A-035, D-236):
   - `dueFiling(record)`: the `filing` a terminal transition writes, `pending` with a runner `{ unit, starts: 1, at }`
     (the criteria run's runner shape and `runScope()`), only for a `done` reviewer whose `review.verdict` is `PASS` or
     `FAIL` and whose record holds `ticket` and `round`; none otherwise. A record from before R-069 holds no round, and
     its coordinator filed its review by hand, so it is never filed again.
   - The filer, run by `limen file-review <id>` (an internal command, `src/commands/file-review.ts` (new), declared in
     `src/registry.ts` as `criteria` is, its caller "the done end of a reviewer with a verdict on a ticket, and limen
     seat sweep for a lost runner"): in the project's checkout (the one `copiedCriteria` reads for the ticket), under
     the lock `.limen/ticket-lanes`, it refuses a checkout `notOnMain` names; finds the ticket's folder by its number at
     HEAD in any lane; when a file directly in it already holds this job's filing (its header names the job), records
     `filed` from it with the last commit that changed it and commits nothing; else picks `review-<round>.md`, or
     `review-<round>-<token>.md` when HEAD or the checkout's working tree already holds that path; and commits the file
     through `commitOnHead` with `by: "file-review"`, then records `filed { path, commit, at }`. The file: `# Review
     <round> of <FNNN>`, a blank line, the list `- Job: <id>`, `- Candidate: <sha>`, `- Verdict: <PASS|FAIL>` and one
     `- <ID>: <answer>` per recorded answer in the record's order, a blank line, then the reply as `verdictSource` reads
     it, each line's trailing whitespace removed and one newline at the end (as the manual's filing stripped it).
   - A try that fails writes its reason (Limen's message, with the code) on the `pending` filing and to the job's log,
     and exits as a step's failure (T-38 (3)); nothing else writes the record.
   - The sweep's step for a finished record (as `recoverRuns`, sharing its grace and its two starts, exported from one
     place): a `pending` filing whose runner started more than the grace ago and whose scope is gone gets its runner
     started once more in a new scope it names first; after its second start it is `not filed` with the last recorded
     reason, or "its runner ended twice with no filing: its scope <unit> is gone".
3. `src/job/record.ts`: the optional field `filing` (A-035's `filed`; named for its three outcomes), `{ outcome:
   "pending" | "filed" | "not filed", path, commit, reason, runner, endedAt }` with the values each outcome needs,
   validated as the record's other fields (D-079), written only by the terminal transition and by one writer after it
   (as `writeCriteriaRun`), never in any other state change.
4. `src/job/finalize.ts`: the terminal transition sets `filing: dueFiling(…)` beside `review`; `afterEnd` starts the
   filer's runner after the criteria run's start, its failure to the job's log.
5. `src/runtime/sweeping.ts`: the filing's recovery among the minute steps, after the criteria runs' recovery.
6. `src/project/coverage-rule.ts`: `COMMANDS["file-review"]`, `(path, code) => path === BOARD ||` a file directly in a
   folder of `code` in any of the four lanes named `review-<n>.md` or `review-<n>-<token>.md`; its comment's "R-070
   adds its command here" becomes the sentence of what it covers. `src/config.ts`: `"file-review"` in `MAIN_MOVERS`,
   with its comment.
7. `src/job/wake-delivery.ts`: `completionOwed` is false while the record's `filing` is `pending` (the record's change
   reopens it, as for a pending criteria run). `src/job/wake-text.ts`: after `Verdict:`, `Filed: <path> in <sha12>` or
   `Filed: no; limen show <id> prints why` (no reason in the wake, A-008, as R-162's runs). `src/job/listing.ts`:
   `limen show` prints the filing's outcome, path, commit and reason.
8. `src/job/criteria.ts` and `src/project/git.ts`: the commit `copiedCriteria` compares with the copy is the last one
   that changed the ticket's folder outside its review files (`review-*.md`), so a filing commit makes no spawn wait.
9. Templates (T-09's budget kept):
   - `templates/manual.md`: line 28 loses "which brings the `review-N.md` that step 6 commits on the candidate branch";
     step 6's "File the verdict first: … before any repair spawn." gives way to one sentence: Limen files each review
     with a verdict in the ticket's folder on `main` as `review-<round>.md`, and the wake names the file; a job's branch
     does not hold it, so a task names it as `main:<path>`, which `git show` reads. "file the notes with the verdict"
     becomes "the filed review keeps the notes"; the repair and re-review examples name the findings file as
     `main:spec/features/active/FNNN-slug/review-1.md`; the source comment loses `removed by R-070 (A-035)`.
   - `templates/reviewer.md`: line 20's sentence becomes "Limen files the message verbatim as `review-<round>.md` in
     the ticket's folder on `main`."; line 18 says that an earlier findings file is read with `git show main:<path>`,
     since the checkout is the candidate's; line 2 loses `removed by R-070 (A-035)`.
   - `templates/judge.md` and `templates/researcher.md` line 2: `removed by R-070 (A-046)` → `removed by R-078 (A-046)`
     (D-236 (2)).
   - The goldens of `test/runtime/context-message/` that hold these passages.
10. `docs/`: `docs/jobs.md` (the filing, the record's `filing`, the wake's `Filed:` line, the sweep's step);
    `docs/commands.md` (`limen show`'s filing line, the trailer `Limen-Command: file-review FNNN` and what it may
    change); `docs/seat/README.md` line 73 (the owner channel's list of trailers).

## Out of scope

- The prior-findings path in a repair's and a re-review's task built by code, and A-073's base check of it: R-067
  (D-236 (1)).
- The filing of `report-<n>.md` and `judgment.md`: R-078 (D-236 (2)).
- A reviewer's retirement: a reviewer's record gets no `landed` or `abandoned` marker, so retire never moves it and
  A-035's "retire waits for `filed`" holds by construction (D-236).
- A-026's secret scan of the filed text: the coordinator files the same text by hand today, and the scan serves posts
  to GitHub.
- A continued reviewer's candidate and criteria: R-177. `outcome.md`'s `Verdict:` line.

## Acceptance

- AC-1: `node --test test/job/filing.test.ts` → exit 0.
- AC-2: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-3: `node --test test/project/coverage-rule.test.ts` → exit 0.
- AC-4: `node --test test/project/main-guard.test.ts` → exit 0.
- AC-5: `node --test test/job/wake-delivery.test.ts` → exit 0.
- AC-6: `node --test test/job/wake-text.test.ts` → exit 0.
- AC-7: `node --test test/cli/show.test.ts` → exit 0.
- AC-8: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-9: `node --test test/job/record.test.ts` → exit 0.
- AC-10: `node --test test/runtime/context-message.test.ts` → exit 0; `node --test test/templates.test.ts` → exit 0.
- AC-11: `node --test test/registry.test.ts` → exit 0.
- AC-12: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-070.fails
  test/job/filing.test.ts test/cli/sweep.test.ts test/project/coverage-rule.test.ts test/job/wake-delivery.test.ts
  test/job/wake-text.test.ts test/cli/spawn.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-13: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-070.gate` → exit 0.
- AC-14: `npx biome check --error-on-warnings src/job/filing.ts src/commands/file-review.ts src/job/finalize.ts
  src/job/record.ts src/runtime/sweeping.ts src/project/coverage-rule.ts src/config.ts src/job/wake-delivery.ts
  src/job/wake-text.ts src/job/listing.ts src/job/criteria.ts src/project/git.ts src/registry.ts
  test/job/filing.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-15: `git grep -n -e "File the verdict first" -e "on the candidate branch" -e "The coordinator files the message"
  -- templates/manual.md templates/reviewer.md` → exit 1 (no match); `git grep -n "removed by R-070" -- templates` →
  exit 1 (no match; `templates/judge.md`'s own "The coordinator files the message verbatim as `judgment.md`." stays
  for R-078).
- AC-16 (judgment): the filed file is the record's header and the reply, nothing a model chose; the wake names the
  file and never the reply's or a failure's text; the coverage entry admits only a review file directly in the
  named ticket's folder and the board; only the terminal transition and the filing's one writer write `filing`; a
  failed try moves nothing it cannot finish (`commitOnHead`'s compare-and-swap) and is retried once by the sweep.

## Migration

None: `filing` is optional (D-079, `## Stages` → conventions); a record from before R-069 holds no `round`, so its
review, which its coordinator filed by hand, is never filed again. The coverage entry and the new mover reach the
owner channel and the sessions with one tag's deployment, since both run `/opt/limen` (D-051).

## Risk

1. A project's pre-commit hook that rejects the file: two tries, then `not filed`; the wake says so, the reply stays in
   the record (`limen show <id> --result`), and the coordinator tells the owner.
2. A filing moves `main` while a land or a ticket command reads it: the other one ends STATE_CHANGED with its own
   command again in `next`, as with any concurrent mover; the filer holds `.limen/ticket-lanes`, as ticket commands
   and the close do.
3. A reviewer's wake comes after its filing (a commit with the project's hooks, usually seconds; at worst the sweep's
   grace and a second try). Tests whose reviewer ends `done` with a verdict on a ticket with a round see the wake held
   until then.
4. A rollback after records hold `filing`: the older reader refuses them as `BAD_DATA` (D-079), as R-068's fields;
   the rollback of that format is the snapshot of `## Deployment` 0.1.

## Rollback

`git revert $(git log --format=%H --grep='^R-070:' adrian-rebuild --)`; filed reviews stay on `main` as ordinary files;
Risk 4 for records.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-89` under D-183, how a decided fix is built; the inventory's "Not settled"
  points, `limen-rebuild-88`'s readings weighed): (1) two reviewers of one round: the second filed gets
  `review-<round>-<token>.md`, so no verdict is lost and no spawn is refused; (2) the first try is a runner in a scope
  of its own after the end with `endedJobEnvironment()`, as the criteria run's (R-159), since the finisher may be the
  wrapper in the job's scope, the reaper or `limen stop`, each with another environment, and a project hook must run
  in one; the record holds `filing` `pending` with its runner, so the sweep's retry and the wake read one field, not a
  rule repeated in two places; (3) the wake waits for the filing as it waits for a pending criteria run (R-162
  Decision 4) and names the file, or that it is not filed, with no reason (A-008); (4) the filer refuses a checkout
  whose HEAD is not `main` or holds a merge (`notOnMain`), as the sweep's movers do, and the sweep retries; (5) the
  secret scan stays out; (6) retirement stays out (D-236); (7) research filing: R-078; (8) the coverage entry and the
  mover ship in one tag with the code (D-051), and `copiedCriteria` skips a commit that changed only review files, so
  the repair after a FAIL does not wait for the owner channel. The trailer names the ticket, `file-review FNNN`, not
  the job, since the coverage rule limits the paths by the ticket's number and the owner channel reads no record; the
  file's header names the job.
- 2026-12-07 (the implementer's `BLOCKED`, settled by `limen-rebuild-89` under D-183: the wording of an internal
  command's help, which only the sessions read): Change 2's `caller` of `file-review` made the help line `internal: run
  by …` 110 characters long, over T-10's 100; it reads "a reviewer's end with a verdict on a ticket, and limen seat
  sweep for a lost runner" (option (a), 100 characters: only "done" goes, which a verdict implies), in `src/registry.ts`
  and `docs/commands.md` alike; `src/help.ts` stays as it is.
