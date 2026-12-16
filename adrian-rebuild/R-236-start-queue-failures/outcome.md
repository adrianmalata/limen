<!-- PL: Wynik R-236 (16.12, przy 83ebdb2b, dwie rundy): kolejka startów,
roszczenie odzysku, przycinanie i czytnik strumienia nie mają już żadnego handlera, który kończy się bez rzutu; każdy z
24 dawnych handlerów rzuca dalej, sprawdza jawny warunek albo idzie przez `bestEffort` do zlewu z Decyzji 1, co pokazuje
tabela. Skan handlerów przyjmuje parę EEXIST i ENOTEMPTY jako jeden warunek (Decyzja 3), co zdjęło z licznika też po
jednym handlerze w `src/project/project-wake.ts` i `src/integrations/github-claims.ts`. Runda 2 (Decyzja 4) dodała trzy
testy zlewu kosza: log zadania przy przebiegu kryteriów, linię kroku `cleaned` w `limen land` i linię kroku retire w
`limen seat sweep`; każdy pada przy 83ebdb2b, a kod się nie zmienił. Stan: zamknięty 16.12, PASS w rundzie 2; bramka i `## Fails before` to przebiegi sesji głównej. -->

# R-236 outcome

## What was done

1. **The handler scan** (`test/structure.test.ts`, Decision 3 (a)). A condition is read as a chain of terms joined by
   `||`; `ENOTEMPTY` (`FILLED`) counts as an explicit condition only when another term of the same chain tests
   `EEXIST`, so the pair `hasCode(error, "EEXIST") || hasCode(error, "ENOTEMPTY")`, in either order and beside
   `missingPath`, is one condition, "a folder another process filled"; a lone `ENOTEMPTY`, or one beside another
   condition, stays counted. The negated form `!a && !b …` before a rethrow is read as `!(a || b)` (De Morgan), with
   the same rule (`isNegatedAbsenceCheck`). Fixtures: four uncounted forms (both orders, with `missingPath`, `!… && !…`,
   `!(codeOf … || ….code …)`) and five counted ones (lone `ENOTEMPTY`, `ENOTEMPTY || missingPath`,
   `!ENOTEMPTY && !missingPath`, `!EEXIST && ready`, the pair on another error).
2. **The five files reach zero** (Change 1). `THROWLESS_HANDLERS` lost `src/runtime/pruning.ts` (9),
   `src/runtime/queue-reading.ts` (6), `src/runtime/recovery.ts` (4), `src/runtime/start-queue.ts` (4) and
   `src/runtime/stream.ts` (1); the forms are in the table below.
3. **N3** (Change 2, Decision 2). `readEntries` has no `strict`: every reader (the sweep's `removeDeadEntries`, a
   waiting wrapper's `liveEntries`, `limen seat queue`'s `queueEntries`) reads a missing entries folder as empty and
   throws any other listing failure (`entryNames`); an entry file gone since the listing is skipped, and any other read
   failure throws with the entry's path in its message (`entryText`), so the sweep's run names it as
   `the start queue: EACCES: permission denied, open '…/<entry>.json' (STEP_FAILED)`.
4. **N15** (Change 3). `knobReading` reads a missing file as no value and throws any other read failure (`EISDIR` for
   a folder at the knob's path); a body that is no JSON object still holds no value, through `parseJson`.
5. **N9** (Change 4). `claimRecovery` is split into `prepareClaim`, `createClaim`, `claimHeld`, `claimEntries`,
   `entryHolds`, `releaseClaim` and `removeClaimFolder`; its `biome-ignore` and its `DEBT_SUPPRESSIONS` entry are gone.
   The module comment takes R-136's word ("created by one rename of that folder into place"). The take keeps the pair
   (Decision 3); the release and the removal of a stale claim go through `removeClaimFolder`, which returns on the pair
   or `missingPath` and throws anything else; the listing of a held claim reads a gone claim as no entries and throws
   any other failure. What the claim decides (a live process's entry holds it, a young entry without a pid holds it, two
   tries) is unchanged.
6. **The start queue's stop** (Change 1 (b)). `pause(ms, stop)` (`src/runtime/queue-reading.ts`) is a sleep that ends on
   the stop instead of rejecting. `readLoad(stop)` samples through it and returns undefined once the stop came (an
   overload keeps `readLoad()` of `limen seat queue` typed `Reading`); `decide` returns undefined then, which
   `pollQueue` reads as `stopped` as before; the poll's sleep is `pause`; `diagnose` reads `stop.aborted` after the
   diagnosis and writes nothing then. A failure of `decide` or of the diagnosis after a stop is no longer read as
   "stopped".
7. **The queue's reading** (`lastReading`). A missing `reading` is none ("no reading yet"), any other read failure
   throws, and a body that is no JSON object is parsed through `parseJson`, whose `BadData` `readingText` shows in the
   reading's place: `no reading: <file>: expected JSON, got …`.
8. **The entry's record** (`entryState`, Decision 3's open point). `src/job/record.ts` gains
   `recordOrDamage(jobDir)`, which gives the `NOT_MIGRATED` or `BAD_DATA` that `readRecord` throws as a value
   (`guardedRead`, `openFailure` and `fileRefusal` return the typed error, `recordValue` returns it, and `thrown`
   throws it for `readRecord`, `readRecordSync`, `readRecordOf`, `readProgress` and `jobFolderFileStart`, whose
   behaviour is unchanged). `entryState` reads a damaged or older record as a dead job's entry, with no handler.
9. **The prune's `GIT_FAILED`** (Decision 3's open point). `src/project/git.ts` gains `worktreeChangesOrFailure`,
   which returns `worktreeChanges`'s `GIT_FAILED` as a value; `worktreeChanges` throws it as before.
   `candidateChanges` throws it for a registered worktree and returns it for a folder Git does not register;
   `unregisteredChanges` returns undefined for one of `unregistered` and throws it otherwise.
10. **The trash's sinks** (Decision 1). `removeTrash(path, trash)` runs the delete through `bestEffort` (channel
    `moved worktree`); `emptyTrash`, `pruneFinishedWorktrees(root, trash)`, `deleteLandedBranches(root, landed, trash)`
    and `retireMarkedJobs(root, trash)` take the caller's sink. `trashLine` is the line:
    `kept moved worktree: <message, escaped>; the next daily prune deletes it`. The sweep's prune and retire steps
    (`listSink`), `limen land`'s `cleaned` step and `limen abandon`'s output print it; a criteria run's worktree
    (`makePlace`, `removePlace`) goes to `recordSideFailure` of its job (`jobSink`). A failed delete keeps the step a
    success, as the next daily prune deletes the trash again.
11. **Landed branches** (Decision 3's open point). `deleteLandedBranch` and `landedBranchDecision` run their step
    through `onLandedBranch`, a `bestEffort` whose `listSink` keeps the failure's words for the branch's `kept` line,
    as `keptFor` did; the branch stays.
12. **`failureAfterCleanup`** (Decision 1). Its two steps run through `bestEffort` with a `listSink`, whose entries join
    the failure's message as `<channel>: <message>`, the words `stepError` gave.
13. **`stream.ts`**. A line that starts with `{` is parsed through `parseJson` (name "the engine's stream", any value);
    its `BadData` makes the line a log line.
14. **Ratchets** (Change 6). `THROWLESS_HANDLERS` lost the five files and `src/integrations/github-claims.ts`
    (1 → gone), and `src/project/project-wake.ts` fell 5 → 4 (Decision 3, below); `DEBT_SUPPRESSIONS` lost
    `src/runtime/recovery.ts`; `JSON_PARSE` 9 → 6 (`lastReading`, `parseEntry`, `stream.ts`); `CASTS.runtime`
    15 → 11 (the two casts of the removed `JSON.parse` calls and the two `[] as string[]` of the removed listing
    handlers). None rose.
15. **Round 2: the trash sink's tests** (Decision 4). Three tests make the delete of a moved worktree fail on a folder
    of mode 0500 that holds a file, one for each file that passes the trash sink through and had no such test: a
    criteria run's (`src/job/criteria-runs.ts`; its Check leaves the folder in the run's worktree), whose failure is a
    line of the job's log while the run still passes; `limen land`'s `cleaned` step (`src/job/landing.ts`), whose line
    names it while the land exits 0; and the seat sweep's retire step (`src/runtime/retiring.ts`,
    `src/runtime/sweeping.ts`), whose line names it while the run deletes the landed branch, exits 0 and writes the
    stamp. The daily prune runs before the retire and removes every finished worktree it may remove, so the retire moves
    a landed branch's worktree only where the prune takes none: the test moves the job's worktree outside the worktree
    root (`git worktree move`), merges its branch by hand and writes its `landed` marker 25 hours back, a record with
    `landed` and no `land`, as `limen ticket done` or the migration leave one. Each test passed on round 1's code, so no
    code changed in round 2.

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other failure rethrown, or a value with no handler; (c) side channel
through `bestEffort`. Lines are those of `83ebdb2b`.

| Handler | Form | Reason |
| --- | --- | --- |
| `src/runtime/queue-reading.ts:181` `knobReading` | (b) | N15: `missingPath` is no value; any other read failure throws; a body that is no JSON object is `parseJson`'s `BadData`, no value (R-212 Decision 1). |
| `src/runtime/queue-reading.ts:221` `lastReading` | (b) | `missingPath` is no reading yet; any other read failure throws (the queue's main path, Decision 2); a damaged body is `parseJson`'s `BadData`, shown in the reading's place. |
| `src/runtime/queue-reading.ts:253` `readEntries`, the listing | (b) | N3, Decision 2: `entryNames`, `missingPath` is an empty queue for every reader; `strict` goes. |
| `src/runtime/queue-reading.ts:265` `readEntries`, an entry | (b) | N3: `entryText`, `missingPath` is an entry gone since the listing; any other failure throws with the entry's path. |
| `src/runtime/queue-reading.ts:349` `parseEntry` | (b) | No handler: `parseJson`'s `BadData` is a malformed entry, removed as a dead one, as before. |
| `src/runtime/queue-reading.ts:361` `entryState` | (b) | No handler: `recordOrDamage` gives the record's `LimenError` as a value (as R-234 Decision 5); any other failure throws, as before. |
| `src/runtime/start-queue.ts:126` `pollQueue`, `decide` after a stop | (b) | A stop the caller asked for: `readLoad`'s sample ends on the stop (`pause`) and `decide` returns undefined; no failure reads as "stopped". |
| `src/runtime/start-queue.ts:162` `pollQueue`, the poll's sleep | (b) | A sleep that ends on the stop instead of rejecting (`pause`); the loop reads `stop.aborted`. |
| `src/runtime/start-queue.ts:243` `diagnose` | (b) | As `:126`: the sample ends on the stop, and `diagnose` reads `stop.aborted` before it writes. |
| `src/runtime/start-queue.ts:299` `stepError` | (c) | Decision 1: `bestEffort` into a `listSink` whose entries join the failure `failureAfterCleanup` throws. |
| `src/runtime/recovery.ts:24` release's `rmdir` | (b) | Change 4: `removeClaimFolder`, the pair (another process filled the claim, Decision 3) or `missingPath`; anything else throws. |
| `src/runtime/recovery.ts:26` the take's rename | (b) | Decision 3: `createClaim`, the pair is a claim another process holds; anything else throws, as before. |
| `src/runtime/recovery.ts:31` listing of a held claim | (b) | `claimEntries`: `missingPath` is a claim gone since; any other failure throws. |
| `src/runtime/recovery.ts:47` stale claim's `rmdir` | (b) | Change 4: `removeClaimFolder`, as `:24`. |
| `src/runtime/pruning.ts:211` `deleteLandedBranch` | (c) | Cleanup of a land or a retire: `onLandedBranch`, the branch stays with the failure's words, as `keptFor` did; a kept branch hides no work (A-001). |
| `src/runtime/pruning.ts:249` `landedBranchDecision` | (c) | As `:211`: a Git failure of the check keeps the branch and its worktree, named on the line. |
| `src/runtime/pruning.ts:639` `candidateChanges` | (b) | No handler: `worktreeChangesOrFailure` gives `GIT_FAILED` as a value, returned only for a folder Git does not register (D-139); thrown for a registered worktree (A-001). |
| `src/runtime/pruning.ts:677` `unregisteredChanges` | (b) | No handler: as `:639`, the value read as no checkout only for one of `unregistered` (D-146 (6), D-162); thrown otherwise. |
| `src/runtime/pruning.ts:743` `removalCandidates` | (b) | `namesIn`: `missingPath` is an empty worktree root; any other listing failure ends the prune. |
| `src/runtime/pruning.ts:802` `detach` | (b) | `missingPath` is a worktree gone already; any other failure of the rename (or its folder sync) throws. |
| `src/runtime/pruning.ts:822` `emptyTrash` | (b) | `namesIn`, as `:743`. |
| `src/runtime/pruning.ts:830` `removeTrash` | (c) | Decision 1: `bestEffort` with the caller's sink, named on the prune's, the sweep's, the land's and the abandon's lines, or in a criteria run's job record. |
| `src/runtime/pruning.ts:836` `resolved` | (b) | `missingPath` gives the plain path, as while nothing is there; any other `realpath` failure throws. |
| `src/runtime/stream.ts:26` | (b) | No handler: `parseJson`'s `BadData` is a log line, as before. |

No side channel's failure ends a main path: `removeTrash` keeps every step a success, `onLandedBranch` keeps the
branch, and `failureAfterCleanup` still throws the record check's failure. No main-path failure moved onto
`bestEffort`: the two prune reads whose `GIT_FAILED` could hide work stay thrown for a registered worktree, and the two
landed-branch steps on `bestEffort` keep the branch and the worktree when they fail (A-001).

## Handlers the scan stopped counting by Decision 3

Each was counted at `83ebdb2b` only for its `ENOTEMPTY`; each pair guards a folder another process may fill.

| Handler | Function | Operation it guards | What the pair means there |
| --- | --- | --- | --- |
| `src/runtime/recovery.ts:26` (now `createClaim`) | `claimRecovery` | `atomicRename(prepared, claim)`, a populated folder renamed onto the claim | Another process holds the claim. |
| `src/project/project-wake.ts:167` | `leaveProjectWake` | `mkdir(made)`, an exclusive `atomicWrite`, `atomicRename(made, place)` | Another sweep left the same wake first. |
| `src/integrations/github-claims.ts:594` | `removeEmptyFolder` | `rmdir(path)` of `.limen/github/inflight`, `!… && !…` before the rethrow | Another claim's entry is in the folder, which stays. |

## Tests written first

Each was written and run at `83ebdb2b`'s code before the change (`node --test`, `TMPDIR` a private 0700 folder):

- `node --test --test-name-pattern="EISDIR|holds no JSON|cannot be listed" test/runtime/queue-reading.test.ts` → exit 1:
  - "a folder at the start reading's path fails the read with EISDIR, which a missing file does not": `Missing
    expected rejection`, expected `{ code: 'EISDIR' }`.
  - "the reading the jobs behind the first show names a reading file that holds no JSON": actual `'no reading yet'`.
  - "the reading the jobs behind the first show fails when its path is a folder, with EISDIR": `Missing expected
    exception`.
  - "the queue's entries as seat queue reads them fail with the reason of an entries folder that cannot be listed":
    `Missing expected rejection`, expected `{ code: 'EACCES' }`.
- `node --test --test-name-pattern="entries folder cannot be listed" test/runtime/start-queue.test.ts` → exit 1: "a
  queued job whose queue's entries folder cannot be listed ends its wait with the listing's failure": `still waiting`
  (the wait read the queue as empty and went on).
- `node --test --test-name-pattern="start-queue entry the sweep cannot read|moved worktree it cannot delete"
  test/cli/seat-sweep.test.ts` → exit 1:
  - "a start-queue entry the sweep cannot read fails the run, naming the entry": actual `[ 0, { class: 'ok', code:
    null, next: null } ]`, expected `[ 4, { class: 'environment', code: 'STEP_FAILED', next: 'limen seat sweep' } ]`.
  - "the daily prune names a moved worktree it cannot delete on its line, and the run writes the stamp": actual `{
    line: false, stamp: true, left: true }`.
- `node --test --test-name-pattern="EEXIST and ENOTEMPTY|ENOTEMPTY without EEXIST" test/structure.test.ts` → exit 1:
  "the handler scan does not count a handler whose way out is under EEXIST and ENOTEMPTY together, in either order or
  negated": each of the four forms counted 1 (expected 0). Its counted twin passed there, as it should.
- `node adrian-rebuild/tools/fails-before.mjs --out <scratch file> test/cli/abandon.test.ts` → exit 0 (the file fails at
  `83ebdb2b`, 27 tests, 26 pass, 1 fail): "abandon names a moved worktree it cannot delete on a line of its output, and
  still exits 0" (the abandon's sink of Decision 1): its output held only `saved job …` and `removed its worktree …`,
  no `kept moved worktree:` line.
- Coverage of behaviour this ticket keeps (Decision 3: may pass at `83ebdb2b`): "a recovery claim held by a live process
  keeps the reaper off its job, and one left by a dead process does not" (`test/runtime/reap.test.ts`) and "a line that
  starts with { and holds no JSON is a log line, whole" (`test/runtime/stream.test.ts`) pass there.

Round 2 (Decision 4): each test was written on round 1's code, where it passes, then run at `83ebdb2b`'s code with
`node adrian-rebuild/tools/fails-before.mjs --out <scratch file> test/job/criteria-runs.test.ts test/cli/land.test.ts
test/cli/seat-sweep.test.ts` → exit 0 (the three files fail at `83ebdb2b`: tests 187, pass 182, fail 5; the other two
failures are round 1's seat-sweep tests above):

- "a run whose moved worktree cannot be deleted names it in the job's log, and its outcome stands"
  (`test/job/criteria-runs.test.ts`): actual `{ outcome: 'passed', line: false }`, expected `line: true`; the job's log
  held no `moved worktree:` line.
- "land names a moved worktree its cleaned step cannot delete on a line of its output, and still exits 0"
  (`test/cli/land.test.ts`): the output ended with `deleted branch limen/…` and held no `kept moved worktree:` line.
- "the daily retire names a moved worktree it cannot delete on its line, and the run writes the stamp"
  (`test/cli/seat-sweep.test.ts`): actual `{ line: false, stamp: true, branch: '' }`, expected `line: true`.

## Fails before

The main session's run of round 2, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-236.fails` → exit 0: the new and changed test files of both rounds run against
`83ebdb2b`'s code (under the gate's private `TMPDIR`), and `test/cli/abandon.test.ts`, `test/cli/land.test.ts`,
`test/cli/seat-sweep.test.ts`, `test/job/criteria-runs.test.ts`, `test/runtime/pruning.test.ts`,
`test/runtime/queue-reading.test.ts`, `test/runtime/reap.test.ts`, `test/runtime/retiring.test.ts`,
`test/runtime/start-queue.test.ts`, `test/runtime/stream.test.ts` and `test/structure.test.ts` fail there (tests 401, pass 386, fail 15). The failing tests:

```
✖ abandon names a moved worktree it cannot delete on a line of its output, and still exits 0 (8469.984492ms)
✖ land names a moved worktree its cleaned step cannot delete on a line of its output, and still exits 0 (9732.60623ms)
✖ a start-queue entry the sweep cannot read fails the run, naming the entry (3222.01483ms)
✖ the daily prune names a moved worktree it cannot delete on its line, and the run writes the stamp (3103.659929ms)
✖ the daily retire names a moved worktree it cannot delete on its line, and the run writes the stamp (9050.383415ms)
✖ a run whose moved worktree cannot be deleted names it in the job's log, and its outcome stands (7279.268959ms)
✖ a folder at the start reading's path fails the read with EISDIR, which a missing file does not (10.930571ms)
✖ the reading the jobs behind the first show names a reading file that holds no JSON (11.432641ms)
✖ the reading the jobs behind the first show fails when its path is a folder, with EISDIR (16.568046ms)
✖ the queue's entries as seat queue reads them fail with the reason of an entries folder that cannot be listed (34.579519ms)
✖ a queued job whose queue's entries folder cannot be listed ends its wait with the listing's failure (5208.69375ms)
✖ T-27: JSON.parse appears in src/, hook/, bin/ and seat/ outside src/boundary.ts as often as its baseline count (88.319561ms)
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count (972.768796ms)
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's (990.055273ms)
✖ T-27: the biome-ignore comments in src/, hook/, bin/, seat/ and test/ whose reason holds a debt word are the listed ones (5714.778674ms)
```

Passing there, as Decision 3 allows for coverage: the recovery claim through reap, the stream's log line, and the scan's
two pair fixtures, whose scan lives in `test/structure.test.ts` itself, so the copy runs the new scan:

```
✔ a recovery claim held by a live process keeps the reaper off its job, and one left by a dead process does not (303.808478ms)
✔ a line that starts with { and holds no JSON is a log line, whole (0.382855ms)
✔ the handler scan does not count a handler whose way out is under EEXIST and ENOTEMPTY together, in either order or negated (0.857532ms)
✔ the handler scan counts a handler whose way out is under ENOTEMPTY without EEXIST, or under a negated condition joined to another (1.063749ms)
```

The main session's gate of round 2, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-236.gate`
→ exit 0: `npm run check` tests 4432, pass 4432, fail 0; the tools' tests 872, pass 872, fail 0.

## Proof

Run from the repository root (D-161 (a): no full gate), with `TMPDIR` set to a private folder (mode 0700) outside the
repository, as the gate's is.

Round 2 (Decision 4), after the three tests:

- AC-1, AC-2 and the files of the three tests: `node --test test/job/criteria-runs.test.ts test/cli/land.test.ts
  test/cli/seat-sweep.test.ts test/runtime/queue-reading.test.ts test/runtime/start-queue.test.ts
  test/runtime/pruning.test.ts test/runtime/stream.test.ts test/runtime/reap.test.ts test/structure.test.ts
  test/registry.test.ts` → exit 0, 407 tests, 407 pass.
- AC-3: the `git grep` below → exit 1 (no source changed in round 2).
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0 (433 files).
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

Round 1:

- AC-1: `node --test test/runtime/queue-reading.test.ts test/runtime/start-queue.test.ts test/runtime/pruning.test.ts
  test/runtime/stream.test.ts test/runtime/reap.test.ts test/cli/seat-sweep.test.ts` → exit 0, 149 tests, 149 pass.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0, 145 tests, 145 pass.
- AC-3: `git grep -n -e 'catch {' -e 'catch(() =>' -e 'biome-ignore' -- src/runtime/queue-reading.ts
  src/runtime/start-queue.ts src/runtime/recovery.ts src/runtime/pruning.ts src/runtime/stream.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0 (433 files).
- The other users of the changed modules: `node --test test/registry.test.ts test/runtime/retiring.test.ts
  test/cli/abandon.test.ts test/cli/land.test.ts test/job/landing.test.ts test/job/criteria-runs.test.ts
  test/job/record.test.ts test/project/git.test.ts test/runtime/queue-report.test.ts
  test/runtime/queue-diagnosis.test.ts test/runtime/wrapper.test.ts test/research/engine-run.test.ts
  test/cli/spawn.test.ts test/project/project-wake.test.ts
  test/side.test.ts` → exit 0, 581 tests, 581 pass (before the abandon test was added); after it, `node --test
  test/cli/abandon.test.ts test/runtime/retiring.test.ts` → exit 0, 30 tests, 30 pass. AC-1 run again at the end → exit
  0, 149 tests, 149 pass.
- `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors); `npx biome check --error-on-warnings adrian-rebuild` → exit
  0 (46 files).

## Deviations

1. **Files outside the five**, each named by Decision 1 or Decision 3's open points: `src/job/record.ts`
   (`recordOrDamage`, the reader's typed errors as values; `readRecord` unchanged, its handler count unchanged at 7),
   `src/project/git.ts` (`worktreeChangesOrFailure`), and the callers of the trash's sink: `src/job/abandoning.ts`,
   `src/job/criteria-runs.ts`, `src/job/landing.ts`, `src/runtime/retiring.ts`, `src/runtime/sweeping.ts`.
2. **Signatures.** `pruneFinishedWorktrees`, `deleteLandedBranches`, `retireMarkedJobs` and `removeTrash` take a
   required `SideFailureSink` (T-01: the sink is required). The tests of the prune and the retire pass a sink that
   throws (`STRICT_TRASH`), so a failed trash delete fails those tests instead of passing unseen. `readLoad` has two
   overloads; `readingText` takes a `BadData`; `lastReading` returns it; `queue-reading.ts` exports `pause`.
3. **The queue's detail for a damaged `reading`** reads `no reading: <BadData message>` where it read "no reading yet".
4. **One more test than Change 5 listed** (round 1): the abandon's trash line, since `limen abandon`'s output is a sink
   of Decision 1. Decision 4 reads Change 5 as one test for every file that passes the trash sink through, which takes
   this test in, so it is a deviation no longer. Round 2 has no deviation.
5. **Two baselines of other files fell** by Decision 3 (above): `src/integrations/github-claims.ts` 1 → gone,
   `src/project/project-wake.ts` 5 → 4.

## Failures that now surface (open point 11)

Each passed silently at `83ebdb2b`:

- The start queue: an entries folder that cannot be listed (`EACCES`), for a waiting wrapper (its wait ends with the
  failure, through the wrapper's path for a wait that throws, as `QUEUE_RECORD_UNREADABLE` does) and for `limen seat
  queue`; an entry file that cannot be read (`EACCES`, `EISDIR`), for every reader, the sweep's run among them, until
  it is removed; a `reading` file that cannot be read for another reason than its absence, for the jobs behind the
  first; a damaged `reading`, now named in their detail; a failure of `decide` or of the diagnosis that came after a
  stop.
- The test knob `LIMEN_START_READING` (tests and manual checks only): a path that cannot be read, a folder among them.
- The recovery claim: a held claim that cannot be listed, and a claim folder whose removal fails for another reason than
  another process filling it or its absence (`EACCES`, `EBUSY`), each the failure of that job's reap in the sweep's run.
- The prune: a worktree root or a trash folder that cannot be listed, a worktree whose move aside fails (`EACCES`,
  `EBUSY`; before, "gone already"), and a `realpath` that fails for another reason than a missing path (`EACCES`,
  `ELOOP`), which end the daily prune, `limen land`'s `cleaned` step or `limen abandon` (a failure inside a landed
  branch's step stays that branch's `kept` line); a moved worktree whose delete fails, now a line.

## Unmeasured

- How many of these failures surface on the seat, and how often (open point 11): unmeasured; no metric of `plan.md` →
  `## Measurement` counts them.

## Open points

1. `recordSideFailure` writes a finished job's side failure to its log alone (its record's last side failures were
   written at its end), so a criteria run's failed trash delete, which runs after the job ended, is a log line of the
   job and no record entry. Decision 1 names `recordSideFailure` for `src/job/criteria-runs.ts`; whether a run's side
   failure should reach the run's own record (`criteriaRuns`) is a new field, which Decision 1 rules out.
2. Review round 1, note 2 (guessed): the claim's release in reap's `finally` (`src/runtime/reap.ts:148`, `:240`)
   throws on an `rmdir` failure other than the pair or a missing path, and such a failure would replace an error that
   `endDeadJob` or `terminateScope` threw. The release has just removed its own entry from the folder, so no failure of
   it is known to occur, and a fix needs a test that makes it fail; the next ticket that edits `src/runtime/reap.ts`
   joins the two failures as `cleanedUp` of `src/operation.ts` does (D-092).
3. Observed in round 2: `trashLine` ends with "the next daily prune deletes it", which holds for a moved worktree in the
   worktree root only. The daily prune empties that root alone (`emptyTrash`, `src/runtime/pruning.ts:534`), while the
   delete of a landed branch empties the folder of the worktree that held it (`:207`, `:242`), so a worktree that lay
   outside the root, as in round 2's retire test, stays until a later land or retire moves another worktree out of the
   same folder. Decision 4 changes no behaviour of round 1, so the line stays; a later ticket either names that folder's
   next delete in the line or has the daily prune empty it too.
