<!-- PL: Wynik R-237 (16.12, przy 7415ef0b, szkic implementera): BAD_DATA uszkodzonego `record.json` niesie jeden krok,
ten sam dla każdego polecenia: worktree i gałąź z listy worktree Gita bez rekordu (albo że lista żadnego nie podaje lub
nie dała się odczytać) i naprawę rekordu ręcznie z logu zadania, nigdy przeniesienia folderu; `countedRecord` zniknął.
`notOpened` zachowuje komunikat i `next` błędu commita, cztery gołe `throw new Error(` mają kody, a 28 handlerów siedmiu
plików przyjęło formy R-236, co pokazuje tabela. Linia kosza poza katalogiem worktree obiecuje już tylko to, co się
dzieje. Stan: zamknięty w rundzie 1 recenzji (PASS); `## Fails before` z przebiegu sesji głównej, uwagi recenzenta 1, 5
i 6 w punktach otwartych. -->

# R-237 outcome

## What was done

1. **One step for a damaged record** (Change 1). `src/job/record.ts` gives every read of `record.json` that the read
   rule refuses or the validator does not take (`readRecord`, `recordOrDamage`, `readRecordSync`, `readRecordOf`, all
   through `recordOrStep`) one `BAD_DATA` with the same file, field and expectation and `next` null, whose message ends
   with the one step (`damageStep`):
   `<the record's BAD_DATA>; <where the work is>; repair <dir>/record.json by hand from the job's log <dir>/log, and leave the job folder <dir> where it is`.
   Where the work is comes from Git's worktree list without the record (`recordlessWork`, `jobWorktrees`): each
   worktree of the project's repositories (the project's own, or a workspace's children) whose folder is named after the
   job's id, as a spawn names it, or that holds the branch `limen/<id>`, as
   `the worktree <path> on the branch <branch> holds the job's work` (`with a detached HEAD` for none), escaped by
   `shownField`. Otherwise it says `git's worktree list names no worktree of job <id>`,
   `git's worktree list could not be read, so no worktree of job <id> is named: <git's words>` (the list runs through
   `bestEffortSync`, a side channel of the `BAD_DATA`, so a Git failure keeps the `BAD_DATA` whole: the Risk),
   `another account owns <root>, so git's worktree list is not read`, or
   `no project's .limen/ holds <dir>, so git's worktree list is not read`. The step never asks to move or remove the
   folder. `countedRecord` (`src/job/rounds.ts`) is gone; its callers (`ticketJobRecords`, `landReading`,
   `madeLandJob`, `ticketWork`) read the record through their reader and add no step, so "out of .limen/" left `src/`.
2. **The commands that read a damaged record** (Change 2): see the table below.
3. **`notOpened`** (Change 3, N14). A failure of the recording ticket's commit keeps its own message and `next` after
   the decision's words: `D-NNN is recorded and Q-NNN is closed by it; ticket FNNN, which records it in docs/, is
   written in <path>, and its commit did not finish: <the failure's message>`. A `CHECKOUT_BEHIND` keeps `next` null
   and names Git's two commands; a `HOOK_REJECTED` keeps its own `next`, `limen ticket commit FNNN`. A failure of the
   ticket's write keeps its words and `next` null, as before. `docs/commands.md` says so.
4. **Typed throws** (Change 4): see the table below.
5. **Handlers** (Change 5): the 28 counted handlers of `continuation.ts`, `finalize.ts`, `listing.ts`, `record.ts`,
   `spawning.ts`, `stopping.ts` and `unlanded.ts` take R-236's forms; see the table below. `src/job/record.ts` gains
   `progressOrDamage` (the progress file's `BAD_DATA` as a value, for the job views) and the read rule's
   `guardedLook`/`guardedOpen`/`guardedOpenSync`/`guardedReadSync`: an `lstat` that throws no error for an absent path
   gives absence and a symbolic link as values, the open's `ENOENT` (gone between the look and the open) is the absence
   check, and `O_NOFOLLOW` still refuses a link put there after the look, as a failure of the open that goes on.
6. **The trash line** (Change 6, the R-236 note). `deleteLandedBranches` records, for each folder it moved a worktree
   into, whether that folder is the repository's worktree root (`trashChannel`). A failed delete there keeps the channel
   `moved worktree` and the line `kept moved worktree: <message>; the next daily prune deletes it`; one outside it gets
   the channel `moved worktree outside the worktree root` and the line
   `kept moved worktree outside the worktree root: <message>; the daily prune does not empty its folder, so it stays until a land or retire moves another worktree out of that folder, or a person deletes it`.
   `removeTrash` and `emptyTrash` take the channel, `moved worktree` by default (abandon and criteria runs, whose
   worktrees lie in the root).
7. **Tests** (Change 7): see "Tests written first".
8. **Ratchets** (Change 8): `UNTYPED_THROWS` 16 → 12; `THROWLESS_HANDLERS` lost `src/job/continuation.ts` (3),
   `src/job/finalize.ts` (6), `src/job/listing.ts` (6), `src/job/record.ts` (7), `src/job/spawning.ts` (4),
   `src/job/stopping.ts` (1) and `src/job/unlanded.ts` (1). `CASTS` and `JSON_PARSE` are unchanged: no removed site
   held a cast or a `JSON.parse`. None rose; `DEBT_SUPPRESSIONS` and `WRITE_EXCEPTIONS` are untouched.

## The commands that read a damaged record (Change 2)

Each ends with exit 4 and the final line `{"class":"environment","code":"BAD_DATA","next":null}`, and its text line
before it is the message of item 1, e.g. for a live job with its own worktree:
`<root>/.limen/jobs/<id>/record.json: expected JSON, got "{ not json\n"; the worktree <worktree root>/<id> on the branch limen/<id> holds the job's work; repair <root>/.limen/jobs/<id>/record.json by hand from the job's log <root>/.limen/jobs/<id>/log, and leave the job folder <root>/.limen/jobs/<id> where it is`.

| Command | Where it reads the record | What it prints |
| --- | --- | --- |
| `limen continue <id>` | the jobs on the parent's worktree (`worktreeJobs`, `src/job/unlanded.ts`), then the round count of a ticket's job | the message above, before any write (test: `BAD_DATA: continue whose project holds another job's live record …`; the archive's record: `git's worktree list names no worktree of job <id>`) |
| `limen spawn reviewer <FNNN>` (review) | the candidate (`ticketWork`, `newestWork`), the reviewed job (`newestOnBranch`), the round count | the message, before any write (tests in `test/cli/spawn.test.ts`) |
| `limen spawn worker <FNNN>` | the round count, `ticketWork` | the message, before any write |
| `limen ticket new` | the numbering, each job's label (`src/spec/series.ts`, `readRecordSync`) | the message, before any write (test: `BAD_DATA: ticket new in a project whose live job record does not parse …`) |
| `limen land <id>` | land's conditions (`landReading`), and the `cleaned` step's delete of landed branches (`branchUses`) | the message; a land run again after its merge ends its `cleaned` step with it (`test/cli/land.test.ts`) |
| `limen seat sweep` | the daily prune (`archiveUnstarted`, `worktreeClaims`, the unlanded work) and the retire's delete of landed branches (`deleteLandedBranches`) | the step's failure with the message, named once every other step is done, as `docs/commands.md` says of a record that does not read |
| `limen abandon <id>`, `limen ticket done`, `limen group land` | the job standings (`jobStanding`, `jobStandings`), `madeLandJob` | the message |
| `limen status --all`, `limen show <id>` | the job views (`recordOrDamage`) | the row `INVALID <id> · <message>`, and the rest prints, as before, now with the step |
| the owner channel's coverage rule | `landedMarkers`, as another account | `<dir>: <message>` among the records not read, its step `another account owns <root>, so git's worktree list is not read` |
| hooks (`readRecordSync`) | the wake, steering and communication hooks | the same message where a hook names a damaged record |

## New codes and typed throws (Change 4)

| Site at `240d0f48` | Now | Class | Why |
| --- | --- | --- | --- |
| `src/job/job.ts:69` `parseJob`, an empty id, label or branch | `JOB_FIELD_EMPTY` (new) | `internal`, exit 5 | the view checks a record with no branch before it parses one, and the id and label are never empty, so this is Limen's fault |
| `src/job/job.ts:93` `parseJob`, an unknown state | `JOB_STATE_UNKNOWN` (new) | `internal`, exit 5 | the record's validator takes only the known states, so another state here is Limen's fault |
| `src/job/finalize.ts:375` `countedCommits`, the worktree is gone | `WORKTREE_MISSING` (existing, `src/job/read-only.ts`) | `environment`, exit 4 | the same condition already has this code (T-18: one word per thing); it stays the side failure `commit count` |
| `src/job/finalize.ts:380` `countedCommits`, `git log` failed | `GIT_FAILED` (existing) | `environment`, exit 4 | Limen's code of a failed git command; it stays the side failure `commit count` |

Each new code has its `CODE:` test in `test/job/job.test.ts`. Neither is a refusal or a usage error, so neither joins a
registry entry's `refuses`, and `docs/commands.md` lists no internal code to add.

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other failure rethrown, or a value with no handler; (c) side channel
through `bestEffort`/`bestEffortSync`. Lines are those of `240d0f48`.

| Handler | Form | Reason |
| --- | --- | --- |
| `src/job/record.ts:830` `landedMarkers` | (b) | `recordOrDamage` gives `NOT_MIGRATED` and `BAD_DATA` as values, named in `unreadable`; any other read failure throws, as before. |
| `src/job/record.ts:948` `readJobFile` | (b) | `guardedOpen`: absence and a link are values of the look, `ENOENT` at the open is the absence check; any other open failure throws (was: read as empty). |
| `src/job/record.ts:979` `jobFolderFileStart` | (b) | `guardedOpenSync` gives absence and a link's `BAD_DATA` as values, thrown for its callers as before. |
| `src/job/record.ts:1017` `guardedRead` | (b) | `guardedOpen`, as `:948`. |
| `src/job/record.ts:1031` `guardedTextSync` | (b) | `guardedReadSync` with `guardedOpenSync`; `guardedTextSync` throws its value. |
| `src/job/record.ts:1703` `knownZone` | (b) | No handler: a zone is known when `Intl.supportedValuesOf("timeZone")` lists it, or it is `UTC`. |
| `src/job/record.ts:1792` `textFile` | (b) | `missingPath` is ""; any other read failure throws (was: ""). |
| `src/job/listing.ts:46` `orderedJobs` | (b) | `recordOrDamage`: a `BAD_DATA` orders as no record (`shownRecord`); `NOT_MIGRATED` and any other failure throw, as before. |
| `src/job/listing.ts:103` `renderJobDirectory`, record and progress | (b) | `recordOrDamage` and `progressOrDamage`: a `BAD_DATA` is the `INVALID` row; any other failure throws, as before. |
| `src/job/listing.ts:121` `renderJobDirectory`, the view | (b) | A record with no branch is the `INVALID` row before `parseJob` (an explicit condition); any other failure of the view throws (was: an `INVALID` row). |
| `src/job/listing.ts:587` `text` | (b) | `optionalStat` and `isFile()`: a missing file or a folder in its place is ""; then `textFile`; any other failure throws. |
| `src/job/listing.ts:590` `optionalStat` | (b) | `missingPath` is undefined; any other failure throws. |
| `src/job/listing.ts:610` `readLog` | (b) | `missingPath` at the open and `isFile()` after it give an empty tail (a job can put a folder in its log's place, R-235's test); any other failure throws. |
| `src/job/finalize.ts:164` the steer inbox's count | (c) | The count is a word of the terminal log line: `bestEffort` into the end's `listSink`, which the transition writes into `sideFailures`; the listing (`undeliveredSteers`) reads a missing inbox by `missingPath`. |
| `src/job/finalize.ts:332` the criteria run's start | (c) | After the terminal record nothing writes the record: `bestEffort` with `logSink`, the job's log, as before; a failed append fails the finisher (R-234 Decision 1). |
| `src/job/finalize.ts:335` the filing's start | (c) | As `:332`. |
| `src/job/finalize.ts:341` the group's events | (c) | As `:332`. |
| `src/job/finalize.ts:346` the group's advance | (c) | As `:332`. |
| `src/job/finalize.ts:352` the listing of leftover temps | (c) | As `:332`; the deletes of the temps still throw, as before. |
| `src/job/continuation.ts:671` the parent's session folder | (b) | `missingPath` is no transcript (`JOB_NO_SESSION`); any other listing failure throws. |
| `src/job/continuation.ts:885` versions, launch failure | (c) | `recordVersions` runs on `bestEffort` with `recordSideFailure` (R-234 Decision 1), so the caller awaits it with no handler. |
| `src/job/continuation.ts:903` versions | (c) | As `:885`. |
| `src/job/spawning.ts:1284` versions, launch failure | (c) | As `:885`. |
| `src/job/spawning.ts:1299` versions, a job not running | (c) | As `:885`. |
| `src/job/spawning.ts:1304` versions | (c) | As `:885`. |
| `src/job/spawning.ts:1736` `versionWord` | (c) | The versions are a side channel of the spawn: `bestEffortSync` whose sink keeps the failure for the word `unreadable (<code>)`, which the record keeps, as before. |
| `src/job/stopping.ts:151` the TERM grace | (c) | The scope's end kills what the grace leaves (A-029): `bestEffort` with `recordSideFailure`; the grace is awaited in both ways out, so it is never left unhandled. |
| `src/job/unlanded.ts:362` `openGroup` | (b), (a) | `presentRun` gives a gone run as a value and the roster is checked as a value, so both still count the job's work (z. 29); a run file that does not read throws its `GROUP_RECORD`, as the prune's `retainedGroupJob` already did. |

No main-path failure moved onto `bestEffort`: each (c) site is a side channel of an end, a start or a stop whose own
result does not depend on it, and its sink's failed write is the caller's failure. `bestEffortSync` in
`recordlessWork` serves only the words of the step; the `BAD_DATA` it belongs to is thrown or returned as before.

## Tests written first

Each was run at `7415ef0b`'s code (the ticket's `240d0f48` plus state commits) before the change, with `node --test`
and the default `TMPDIR`, which none of them needs private:

- `node --test --test-reporter=tap --test-name-pattern="JOB_FIELD_EMPTY|JOB_STATE_UNKNOWN|repository git cannot read|damaged live record" test/job/job.test.ts test/job/record.test.ts test/job/rounds.test.ts`
  → exit 1, tests 4, pass 0, fail 4:
  - `JOB_FIELD_EMPTY: parseJob of a job with an empty id, label or branch throws an internal error with no next`:
    actual `[ 'Error: job id, label, and branch must not be empty', … ×3 ]`.
  - `JOB_STATE_UNKNOWN: parseJob of a state no job has throws an internal error that names the job and the state`:
    the validation returned false, actual `Error: job 2026-12-16-demo-0a1b2c3d has unknown state "paused"`.
  - `BAD_DATA: a damaged record of a project whose repository git cannot read keeps its BAD_DATA, and its step names
    git's words and the repair from the job's log`: the message ended after the record's words (no step part).
  - `BAD_DATA: a ticket's round count over a damaged live record names the job's worktree and branch from git's
    worktree list and the repair from its log, and the folder stays`: actual `…; move the job folder <dir> out of
    .limen/, then run the command again`.
- `node --test --test-reporter=tap --test-name-pattern="outside the worktree root|another job's live record|one step of a damaged record|live job record does not parse|board's edit leaves behind" test/runtime/pruning.test.ts test/cli/continue.test.ts test/cli/ticket.test.ts test/cli/decide.test.ts`
  → exit 1, tests 5, pass 0, fail 5:
  - `BAD_DATA: continue of a ticket's job whose project's job archive holds a record that does not read exits 4,
    names the record and the one step of a damaged record, …` (changed): the text held the old step.
  - `BAD_DATA: continue whose project holds another job's live record that does not read exits 4, names that job's
    worktree and branch and the repair from its log, …`: exit 4 and `BAD_DATA` held, the message with the step did not
    (`+ false - true`).
  - `CHECKOUT_BEHIND: decide --answers whose ticket commit the board's edit leaves behind keeps that failure's message
    and its next null …`: actual `next: 'limen ticket commit F002'`, expected `null`.
  - `BAD_DATA: ticket new in a project whose live job record does not parse exits 4, …`: exit 4 and `BAD_DATA` held,
    the message with the step did not.
  - `the line of a landed branch's moved worktree outside the worktree root whose delete fails says the daily prune
    does not empty its folder`: `lines` and `ends` false (the line was `kept moved worktree: …; the next daily prune
    deletes it`).
- Changed tests whose expected words changed with the step or the trash line, not run at the old code by me:
  the three `BAD_DATA:` tests of `test/cli/spawn.test.ts`, the land run again in `test/cli/land.test.ts`, land's
  conditions in `test/job/land-conditions.test.ts`, and the retire's trash line in `test/cli/seat-sweep.test.ts`.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-237.fails`
→ exit 0: the new and changed test files run against `7415ef0b`'s code (under the gate's private `TMPDIR`), and
`test/cli/continue.test.ts`, `test/cli/decide.test.ts`, `test/cli/land.test.ts`, `test/cli/seat-sweep.test.ts`,
`test/cli/spawn.test.ts`, `test/cli/ticket.test.ts`, `test/job/job.test.ts`, `test/job/land-conditions.test.ts`,
`test/job/record.test.ts`, `test/job/rounds.test.ts`, `test/runtime/pruning.test.ts` and `test/structure.test.ts` fail
there (tests 824, pass 807, fail 17). The failing tests:

```
✖ BAD_DATA: continue of a ticket's job whose project's job archive holds a record that does not read exits 4, names the record and the one step of a damaged record, and leaves the snapshot identical
✖ BAD_DATA: continue whose project holds another job's live record that does not read exits 4, names that job's worktree and branch and the repair from its log, and leaves the job folder and the snapshot as they were
✖ CHECKOUT_BEHIND: decide --answers whose ticket commit the board's edit leaves behind keeps that failure's message and its next null after the decision's words, and names no limen ticket commit
✖ a land run again after its merge, beside a job record that does not read, closes its ticket and says the ticket's rounds are unknown
✖ the daily retire names a moved worktree it cannot delete on its line, and the run writes the stamp
✖ BAD_DATA: a review of a ticket's candidate whose project's job archive holds a record that does not read exits 4, names the record and the one step of a damaged record, and leaves the snapshot identical
✖ BAD_DATA: a worker spawn naming a ticket whose project's job archive holds a record that does not read exits 4, names the record and the one step of a damaged record, and leaves the snapshot identical
✖ BAD_DATA: a worker spawn naming a ticket whose project holds a live job record that does not read exits 4, names the record and the one step of a damaged record, and leaves the snapshot identical
✖ BAD_DATA: ticket new in a project whose live job record does not parse exits 4, names the job's worktree and branch and the repair from its log, and leaves the snapshot identical
✖ JOB_FIELD_EMPTY: parseJob of a job with an empty id, label or branch throws an internal error with no next
✖ JOB_STATE_UNKNOWN: parseJob of a state no job has throws an internal error that names the job and the state
✖ land's conditions end in BAD_DATA with the one step of a damaged record when a record of the project cannot be read
✖ BAD_DATA: a damaged record of a project whose repository git cannot read keeps its BAD_DATA, and its step names git's words and the repair from the job's log
✖ BAD_DATA: a ticket's round count over a damaged live record names the job's worktree and branch from git's worktree list and the repair from its log, and the folder stays
✖ the line of a landed branch's moved worktree outside the worktree root whose delete fails says the daily prune does not empty its folder
✖ T-01: the untyped throw new Error( sites in src/ and hook/ are as many as their baseline count
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's
```

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-237.gate`: tests
4440, pass 4440; the tools' tests 872, pass 872; exit 1 only for D-105's check, which named two new ignored files the
day session wrote into `adrian-rebuild/.night/drafts/` while the gate ran (D-102 (1) lets it draft there), none of them
the gate's own. Its second run, on the tree that is committed after the review (only this ticket's `outcome.md` and
`review.md` changed in between), as R-217's did → exit 0: tests 4440, pass 4440; the tools' tests 872, pass 872.

## Proof

Run from the repository root (D-161 (a): no full gate), with the default `TMPDIR`; the GitHub poller's tests passed
under it too.

- AC-1: `node --test test/job/record.test.ts test/job/rounds.test.ts test/runtime/pruning.test.ts
  test/job/finalize.test.ts test/job/job.test.ts test/job/continuation.test.ts test/job/spawning.test.ts
  test/job/listing.test.ts test/cli/continue.test.ts test/cli/ticket.test.ts test/cli/decide.test.ts` → exit 0,
  tests 419, pass 419.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0, tests 145, pass 145.
- AC-3: `git grep -n -e 'throw new Error(' -e 'out of .limen/' -- src/job src/owner/decision-changes.ts
  src/runtime/pruning.ts` → no match (exit 1).
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test docs` → exit 0 (435 files).
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The other users of the changed modules, each `node --test` → exit 0: `test/cli/spawn.test.ts test/cli/land.test.ts
  test/job/land-conditions.test.ts` (278 / 278); `test/cli/seat-sweep.test.ts test/cli/abandon.test.ts
  test/cli/stop.test.ts test/runtime/retiring.test.ts test/job/criteria-runs.test.ts` (134 / 134);
  `test/cli/status.test.ts test/cli/show.test.ts test/runtime/wrapper.test.ts test/runtime/resuming.test.ts
  test/research/engine-run.test.ts test/job/landing.test.ts test/job/filing.test.ts` (212 / 212); the hooks'
  `communication`, `steering`, `wake`, `finish`, `group-peer` and `test/integrations/github-review.test.ts
  test/integrations/github-poller.test.ts` (270 / 270); `test/seat/alerts.test.ts test/seat/owner-channel.test.ts
  test/cli/group.test.ts test/job/group-control.test.ts test/job/migration.test.ts test/cli/stats.test.ts
  test/job/statistics.test.ts` (323 / 323); `test/cli/forecast.test.ts test/project/project-wake.test.ts
  test/project/owner-view.test.ts test/job/wake-text.test.ts test/job/wake-delivery.test.ts test/side.test.ts
  test/boundary.test.ts test/cli/steer.test.ts` (179 / 179).
- One run failed for this change's own code, then passed after its fix: `node --test test/cli/status.test.ts
  test/cli/show.test.ts test/runtime/wrapper.test.ts test/runtime/queue-reading.test.ts test/runtime/reap.test.ts
  test/runtime/start-queue.test.ts test/job/group-rounds.test.ts` → exit 1, tests 200, pass 199: "a job whose engine
  exits 0 while the end's sample read and the log append both fail ends done, …" (`shown: false`), since `readLog`
  threw `EISDIR` for the folder that test puts in the log's place; `readLog` and `text` now take a file that is no
  regular file as holding nothing, and the test passed alone and in the 212-test run above.

## Deviations

1. **Files outside Problem's list.** `src/job/group-land.ts` and `src/job/land-conditions.ts` (callers of the removed
   `countedRecord`); `docs/jobs.md` (the round count's step) and `docs/commands.md` (`decide`'s failure); the tests
   whose expected words changed (`test/cli/spawn.test.ts`, `test/cli/land.test.ts`, `test/job/land-conditions.test.ts`,
   `test/cli/seat-sweep.test.ts`) and `test/plant.ts`, whose `setAsideMessage` became `damageMessage`, `workAt`,
   `noWorktreeOf` and `damagedLiveJob`.
2. **Two existing codes, not new ones, for `finalize.ts`** (Change 4 lets the implementer name the codes): the missing
   worktree is `WORKTREE_MISSING` and the failed `git log` is `GIT_FAILED`, each the code Limen already gives that
   condition (T-18). So only the two `parseJob` codes are new.
3. **Git runs for the step only as the project's owner** (a choice beyond the ticket's words): another account's read,
   such as the owner channel's coverage rule or the alerts, names no worktree, since Git's ownership check would refuse
   it and A-063 keeps the GitHub poller, which reads records through `src/integrations/github-review.ts`, from
   starting Git.
4. **The worktree is found by its folder's name or its branch**, not by `worktreeRootOf`: a spawn names the folder
   after the job's id in the worktree root, and a worktree moved out of the root keeps that name or the branch
   `limen/<id>`, so the match finds both. A continuation's worktree, its parent's, is named after the parent, so its
   step says the list names none.
5. **`knownZone`** reads Intl's list of zones instead of catching Intl's `RangeError`: a name Intl takes but does not
   list (an older alias) now gives no reset, and the usage reading takes over (A-016 (4)), as for an unknown zone.
6. **`limen stop` awaits the TERM grace also when another finisher won** the transition, so the grace's promise is
   never left unhandled; that finisher ended the job's scope, so the group the grace waits for is gone by then.
7. **`notOpened`**: a commit failure with no `next` of its own (`GIT_FAILED` of the commit, for instance) no longer gets
   `limen ticket commit FNNN`; its message still names the ticket written and that its commit did not finish.

## Failures that now surface

Each passed silently, or as an empty value or an `INVALID` row, at `240d0f48`:

- `readJobFile` (the GitHub poller's reads of a worker's files): an open that fails for another reason than absence or
  a link (`EACCES`, `EIO`).
- `textFile`: a claim entry, the queue's `last-start`, a member's file, a job's `task.md` (landing) or its `result`
  (the wrapper's end) that cannot be read for another reason than absence, a folder in its place included; for the
  wrapper's `result` that ends the job `failed`, kind `internal`, through `failInternalJob`.
- `limen status --all` and `limen show`: a failure of a job's view after its record read (Git in the diffstat or the
  land's line, the owner's liveness, a `task.md` or log that cannot be read for another reason than absence) ends the
  command instead of making the row `INVALID`.
- The job's end: a steer inbox that cannot be listed is a side failure in `sideFailures`; a job folder that cannot be
  listed for leftover temps is a line of the job's log.
- `limen continue`: a parent's session folder that cannot be listed ends with that failure instead of `JOB_NO_SESSION`.
- The unlanded work (prune, spawn, status, abandon, `ticket done`): a group run file that does not read ends the
  reading with `GROUP_RECORD` instead of counting the job's work.
- The versions of a spawn or a continue, and the stop's TERM grace: a failure is the job's side failure or log line.

## Unmeasured

- How often these failures and the step's Git read happen on the seat: unmeasured; no metric of `plan.md` →
  `## Measurement` counts them.

## Open points

1. Deviation 3's guard rests on the account that reads: whether the poller's account on the seat can read every file
   of a worker's job folder it opens (`readJobFile` now throws `EACCES`) is a seat fact this repository does not show.
2. A hook that reads a damaged record (`readRecordSync`) runs `git worktree list` once per read until the record is
   repaired, and so does every other caller that builds the `BAD_DATA` and then drops it, the job-reference resolver
   (`src/job/reference.ts`) and the summary among them (review round 1, note 5); a cost only while a record is
   damaged.
3. `limen show` of a job whose record names a workspace repository that is gone ends with exit 2 `BAD_REPO`, the usage
   error `workspaceRepository` (`src/project/git.ts`) gives, which the removed catch-all used to show as an `INVALID`
   row (review round 1, note 1). A gone repository is the environment's, not a usage error of a `show` with no
   `--repo`: the ticket that next edits that reading gives it its own code. The non-Git workspace is a module off by
   default (G1.9, G1.10).
4. The step names worktrees only: a job whose worktree is gone while its branch `limen/<id>` still holds work gets
   "git's worktree list names no worktree of job <id>", with no branch named, Change 1's words rather than D-269 (4)
   (b)'s "the worktree and the branch that hold the work" (review round 1, note 6). Naming such a branch is one more
   read of git in `damageStep`; meanwhile no work is lost, since the prune's and land's deletes of branches end on the
   same `BAD_DATA` first.
