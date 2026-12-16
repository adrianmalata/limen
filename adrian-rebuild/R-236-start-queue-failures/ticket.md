<!-- PL: Ticket R-236 (etap 9, część R-082 według D-269): kolejka startów (`src/runtime/queue-reading.ts`,
`start-queue.ts`), roszczenie odzysku (`recovery.ts`), przycinanie (`pruning.ts`) i czytnik strumienia (`stream.ts`)
przestają połykać błędy: każdy z 24 handlerów, które dziś kończą się bez rzutu, rzuca dalej, sprawdza jawny warunek
albo idzie przez `bestEffort` z R-235. Zamyka notatki N3 (nieczytelny wpis kolejki), N15 (pokrętło testowe) i część
N9 (słowo „created” i podział `claimRecovery`). Stan: napisany 16.12 przy `83ebdb2b` (szkic z `0caa3a6f`, sprawdzony po R-234 i R-230); zamknięty 16.12,
PASS w rundzie 2. -->

# R-236 The start queue, recovery, pruning and the stream reader name their failures
Vision: V-3

## Problem

- T-01 (`taste.md`), Rule: "An error on the main path always propagates … A side channel may keep the work going only
  through one best-effort function, which records the failure in the job record or log and makes it visible in `limen
  status`. An expected absence (`ENOENT`, a dead process) is an explicit condition, never a catch-all." Its entry of
  2026-12-14 (D-269 (2)): the scan "counts every catch clause and every rejection handler (`.catch(h)`, `.then(_, h)`)
  that can end without a throw, outside `bestEffort` and outside an explicit absence check; a catch that rethrows or
  wraps the error stays where it is."
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; "R-240 is new and takes the value-handler scan from R-236" (so the inventory's "E2 start" is done);
  (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (5) "`bestEffort` in
  `src/side.ts`"; open point 11: a value handler that is an absence in spirit "needs an explicit `missingPath` check,
  which may surface failures (permissions) that today pass silently on the seat", listed in that part's `outcome.md`.
- `evidence/inventories/R-082.md` §7, row R-236: "`src/runtime/queue-reading.ts`, `start-queue.ts`, `recovery.ts`
  (split, comment `:8`), `pruning.ts` (`:743, 822, 830`), `stream.ts`"; N3, N15 (knob), N9 (recovery); E10 (1 of 7).
  §6: "N3: an unreadable entry is named by the sweep; N15: a folder at the knob's path fails the read".
- R-234's forms (`adrian-rebuild/R-234-hook-delivery-failures/ticket.md` → `## Decisions`): Decision 3 (3), "The scan
  accepts `EEXIST` of an exclusive claim as an explicit condition", so a handler that tests `ENOTEMPTY` or a Limen
  code is no explicit condition; Decision 5, "`bestEffortSync` is for a side channel, never a sorter of a main path's
  errors": a check that returns its refusal as a value (`notMigratedReason`) stands where a handler would sort one.
- The notes of `## Tickets` this ticket takes (the inventory's §0.2):
  - N3: "on the sweep's path each start-queue entry file is still read with `readFile(...).catch(() => undefined)`
    (`src/runtime/start-queue.ts`, `removeDeadEntries`) … R-032 made only the folder's listing strict there, and the
    waiting wrappers and `limen seat queue` keep the listing's catch-all as well."
  - N15: "`knobReading` (`src/runtime/queue-reading.ts` line 178, which `readLoad` calls) as `readFile(path,
    "utf8").then(…, () => undefined)` … makes the read name `ENOENT` as its absence and end on any other failure".
  - N9, its recovery part: "`src/runtime/recovery.ts` line 8 at a0.5.0 still says a recovery claim's directory "is
    published atomically"; the comment takes R-136's word when R-082 changes that function to remove its `split
    pending` suppression (line 10, T-27 (1))." R-136's word (`adrian-rebuild/R-136-one-word-for-publication/ticket.md`):
    "A job folder is "created", the word of its one atomic rename into place".
- At `83ebdb2b`, as at `0caa3a6f` (`THROWLESS_HANDLERS` of `test/structure.test.ts`: `src/runtime/pruning.ts` 9,
  `src/runtime/queue-reading.ts` 6, `src/runtime/recovery.ts` 4, `src/runtime/start-queue.ts` 4,
  `src/runtime/stream.ts` 1; `DEBT_SUPPRESSIONS` holds `src/runtime/recovery.ts:
  lint/complexity/noExcessiveCognitiveComplexity`):
  - `src/runtime/queue-reading.ts`: `knobReading` `:181` (N15: any read failure, `EISDIR` and `EACCES` among them,
    opens the gate); `lastReading` `:221` (any read or parse failure of the queue's `reading`, shown to the jobs
    behind the first, `start-queue.ts:343`); `readEntries` `:253` (the listing: only `strict` readers, the sweep,
    rethrow a failure other than `ENOENT`; the waiting wrappers' `liveEntries` and `limen seat queue`'s
    `queueEntries` read it as an empty queue) and `:265` (N3: any read failure of an entry skips it, neither live nor
    dead); `parseEntry` `:349` (a malformed entry reads as dead); `entryState` `:361` (a `LimenError` of the
    record, damaged or not migrated, reads as a dead job's entry; other errors rethrow).
  - `src/runtime/start-queue.ts`: `pollQueue` `:126` (any failure of `decide` once `stop` aborted reads as
    "stopped") and `:162` (the poll's sleep, `.catch(() => {})`); `diagnose` `:243` (as `:126`); `stepError`
    `:299` (a cleanup step's error becomes words in the failure that `failureAfterCleanup` throws).
  - `src/runtime/recovery.ts` (`claimRecovery`, `:11`, its callers `src/runtime/reap.ts:136` and `:227`):
    `:24` and `:47` (`rmdir(claim).catch(() => {})`), `:26` (a held claim, `EEXIST` or `ENOTEMPTY`; other codes
    rethrow), `:31` (any listing failure of a held claim reads as empty).
  - `src/runtime/pruning.ts`: `deleteLandedBranch` `:211` and `landedBranchDecision` `:249` (a failure keeps the
    branch, its words in the prune's line, `keptFor`); `candidateChanges` `:639` and `unregisteredChanges` `:677`
    (`GIT_FAILED` of a folder Git does not register, D-139, D-146 (6), D-162); `removalCandidates` `:743`,
    `emptyTrash` `:822` (any listing failure reads as empty); `detach` `:802` (any rename failure reads as "gone
    already"); `removeTrash` `:830` ("the next prune tries again"; also called by `src/job/abandoning.ts:85` and
    `src/job/criteria-runs.ts:517`, `:531`); `resolved` `:836` (any `realpath` failure gives the plain path).
  - `src/runtime/stream.ts:26`: a line that starts with `{` and that `JSON.parse` rejects is a log line; callers
    `src/runtime/wrapper.ts:398`, `src/research/engine-run.ts:508`.
  - `src/boundary.ts:165` `parseJson(file, text, validator)` returns `BadData` for a text that is not JSON, with no
    handler at its caller. `src/side.ts` (R-235; R-234 Decisions 1 and 3): `bestEffort(sink, channel, work)`, which awaits a sink's `add`
    that returns a promise, `bestEffortSync(sink, channel, work)` for synchronous work, `SideFailureSink`, `listSink`.
  - Tests: `test/runtime/queue-reading.test.ts`, `test/runtime/start-queue.test.ts`, `test/runtime/pruning.test.ts`,
    `test/runtime/stream.test.ts`, `test/runtime/reap.test.ts` (no test names a recovery claim),
    `test/cli/seat-sweep.test.ts` ("a start-queue folder the sweep cannot list fails the run with its reason").

## Change

1. **The five files reach zero.** Each handler of the facts above becomes one of: (a) a rethrow or a wrap, where the
   failure is the main path; (b) an explicit condition (`missingPath`, a dead process, `EEXIST` of an exclusive create,
   a stop the caller asked for), rethrowing any other failure; a condition read today from `ENOTEMPTY` or a Limen code
   (a held claim's `rmdir`, `entryState`'s damaged record) becomes a read that returns it as a value, as R-234
   Decision 5's, or a form with no handler (a parse through `parseJson`
   whose `BadData` is the value, a sleep that ends on the stop instead of rejecting); (c) a side channel through
   `bestEffort(sink, channel, work)` with the sink of Decision 1. Where the scan misreads a handler form of (b), the
   scan changes with a fixture, as R-234 did (R-240 `ticket.md` → Risk). `THROWLESS_HANDLERS` loses the five entries.
2. **N3.** Every reader of the queue reads a missing entries folder as empty and fails on any other listing failure
   (`strict` goes); an entry file that is gone between the listing and its read is skipped, and any other read
   failure of an entry ends the read, so the sweep's run fails naming the entry, as it does for the folder today.
3. **N15.** `knobReading` reads a missing file as no value and fails on any other read failure (a folder at the
   knob's path); a body that is no JSON object still holds no value (R-212 Decision 1), through `parseJson`.
4. **N9.** `claimRecovery` is split into named steps, so its `biome-ignore` and its `DEBT_SUPPRESSIONS` entry go;
   its comment takes R-136's word ("created"); the claim's own release, and the removal of a stale claim that another
   process holds again, fail on anything but the claim another process holds or a claim that is gone.
5. **Tests**, each failing at the commit this ticket starts from: N3, an unreadable entry file fails the sweep's run
   naming it, and a waiting wrapper's or `limen seat queue`'s read of an unlistable entries folder fails with its
   reason; N15, a folder at the knob's path fails the read; a recovery claim held by a live process is not taken and
   one left by a dead process is, through `reap`; a prune whose trash removal fails names it (Decision 1); a stream
   line that is not JSON stays a log line. One test per file that a side channel's failure reaches its sink. Open point
   11's surfaced failures are listed in `outcome.md`.
6. The ratchets of `test/structure.test.ts` fall by the sites removed (`THROWLESS_HANDLERS`, `DEBT_SUPPRESSIONS`, and
   `JSON_PARSE` and `CASTS` where a parse moves to `parseJson`); none rises.

## Out of scope

- The record reader and the job modules (R-237); Herdr, the status summary and the remaining sites (R-238).
- What the queue decides and when: no gate, order, threshold, advisory or prune rule changes, only how a failure ends.

## Acceptance

- AC-1: `node --test test/runtime/queue-reading.test.ts test/runtime/start-queue.test.ts test/runtime/pruning.test.ts test/runtime/stream.test.ts test/runtime/reap.test.ts test/cli/seat-sweep.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'catch {' -e 'catch(() =>' -e 'biome-ignore' -- src/runtime/queue-reading.ts src/runtime/start-queue.ts src/runtime/recovery.ts src/runtime/pruning.ts src/runtime/stream.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): every new test of Change 5 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); each former handler's new form, (a), (b) or (c), stands
  in `outcome.md`'s table with its reason; no side channel's failure ends a main path, and no main-path failure (a Git
  failure that could hide work, A-001) moved onto `bestEffort`.

## Migration

None: the queue's files, the recovery claim and the prune's lines keep their shape.

## Risk

- A failure that today passes silently (a permission error in the queue folder or the trash, open point 11) becomes
  visible, and a waiting wrapper whose queue cannot be read now fails its start with a recorded kind instead of
  starting out of turn.
- One unreadable entry file fails the sweep's runs until it is removed, which the failure names.

## Rollback

`git revert $(git log --format=%H --grep='^R-236:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-123` under D-183 and D-186, Adrian's to overturn; as R-234 Decision 1) The
   sinks: `removeTrash`'s failure is the caller's side failure, which each caller names where it reports: the prune's
   and the sweep's lines, `limen abandon`'s output, and, for `src/job/criteria-runs.ts`, the job's record
   (`sideFailures`, through `listSink` or `recordSideFailure`); `failureAfterCleanup`'s steps collect into a
   `listSink`-style list whose words join the failure it throws, as today. No new file or field.
2. (2026-12-16, settled by `limen-rebuild-123` under D-183 and D-186, Adrian's to overturn) A waiting wrapper reads the
   queue as the sweep does (Change 2): T-01 makes the queue's listing the main path of the start, and a job failed at
   its start with the failure's words loses no work (V-3), while reading it as empty lets the job start ahead of the
   jobs that wait, with no trace of why.
3. (2026-12-16, the implementer's `BLOCKED`, settled by `limen-rebuild-124` under D-183 and D-186, Adrian's to
   overturn; amends Problem's sentence on `ENOTEMPTY` and Change 1 (b)) **(a)** The handler scan of
   `test/structure.test.ts` accepts the pair `hasCode(error, "EEXIST") || hasCode(error, "ENOTEMPTY")`, in either
   order and in its negated form (`!… && !…` before a rethrow), as one explicit condition, "a folder another process
   filled": rename(2) and rmdir(2) give either code for it (POSIX), and R-234 Decision 6 already names "a rename onto a
   held name" an exclusive create; a lone `ENOTEMPTY` and a Limen code stay counted. Fixtures show the pair uncounted
   and a lone `ENOTEMPTY` counted. `claimRecovery` takes its claim with the pair as today, and its release and the
   removal of a stale claim read the pair and `missingPath` (Change 4). `outcome.md` lists every handler of
   `src/`, `hook/`, `bin/` and `seat/` the scan stops counting by this (`src/project/project-wake.ts` among them),
   each with the operation it guards, as R-234's Deviation 2 did. Why: T-01 makes an expected state an explicit
   condition, and a claim another sweep holds is the expected state of an exclusive claim; (b), a read before the
   rename, leaves the race and ends the second of two sweeps that start together in `STEP_FAILED`, exit 4, which by
   T-02 rings at once where today it backs off; (c), a lock around the claim, adds a mechanism the claim does not need
   (the rebuild prompt: with the same effect, fewer moving parts wins). The implementer's open points stand as it
   proposed: `entryState` reads a damaged record through a read of `src/job/record.ts` that returns the damage as a
   value (as R-234 Decision 5), `readRecord` unchanged; the prune's two `GIT_FAILED` checks read through a variant of
   `src/project/git.ts`'s `worktreeChanges` that returns the failure as a value; `removeTrash` takes its caller's sink
   (Decision 1), which reaches its callers' files; `deleteLandedBranch` and `landedBranchDecision` go through
   `bestEffort`, keeping the branch and naming the failure on the prune's line (a kept branch hides no work, A-001); a
   test of behaviour this ticket keeps (the stream's log line, the claim of a live and a dead process) is coverage and
   may pass at the commit this ticket starts from, listed in `outcome.md` → `## Fails before`.
4. (2026-12-16, review round 1, note 1; settled by `limen-rebuild-124` under D-183, by protocol step 6) Change 5's
   "one test per file that a side channel's failure reaches its sink" holds for every file that passes the trash sink
   through: a test where a criteria run's trash cannot be deleted and the failure reaches the job's log
   (`src/job/criteria-runs.ts`, `recordSideFailure`, open point 1), one where `limen land`'s `cleaned` step names a
   trash it cannot delete and still succeeds (`src/job/landing.ts`), and one where the seat sweep's retire step does
   (`src/runtime/retiring.ts`, `src/runtime/sweeping.ts`), each failing at `83ebdb2b`. A fresh implementer adds them in
   round 2; no other behaviour of round 1 changes. `outcome.md` is updated: Proof, the tests written first, the open
   point on the missing test (gone), and review note 2 as an open point.
