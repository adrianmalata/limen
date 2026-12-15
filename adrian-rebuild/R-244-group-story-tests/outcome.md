<!-- PL: Wynik R-244 (15.12): piętnaście testów z `s8-groups` przeszło do plików swoich podmiotów
(`cli/group`, `cli/spawn`, `cli/old-names`, `hook/group-peer`, `hook/fixed-text`), każdy z własną rośliną i własnym
przebiegiem grupy albo z przebiegiem `before` swojego `describe`, który tylko czyta; wspólne przygotowanie grupy stoi w
`test/plant.ts`, a plik s8 zniknął przez `git rm` i z list UNPLACED i NUMBERED. Pauza 12 s, pętla bez ograniczenia i dwa
`delay` ustąpiły `until` i sygnałowi testu, a każdy z piętnastu testów przechodzi uruchomiony sam (1 test, 1 pass).
Według Decyzji 4 moduł blokad w trybie testowym zostawia znak czekania na żywego właściciela (pokrętło
`LIMEN_LOCK_WAITERS`), więc test w `cli/spawn` otwiera bramkę dopiero, gdy oba wyścigowe uruchomienia czekają na blokadę
uruchomień grupy; nowy test modułu blokad pada na `src/lock.ts` z HEAD.
Stan: zrobione; bramka zielona, recenzja PASS w rundzie 1. -->

# R-244 outcome

## What was done

0. **The sign of a wait** (Decision 4, the answer to this run's `BLOCKED` on Decision 3), written test first:
   - `test/lock.test.ts`: two tests with the helpers `waitedTwice` and `signs`. "a call that waits for a live owner
     writes the lock's path once in its process's file in the folder of LIMEN_LOCK_WAITERS, and a call that takes a
     free lock writes none": a call on a free lock leaves the folder empty; a call of this process that waits twice
     for a lock a child process holds (the child's own call took it free) leaves one file, named by this process's
     pid, holding the lock's path once. "waitWhileHeld on a live owner writes …": the same for the reading wait of
     D-164.
   - `src/lock.ts`: `waiting(path, waits, options)` is the one wait on a live owner of `acquire` and `waitWhileHeld`:
     at a call's first wait, and only in test mode with `LIMEN_LOCK_WAITERS` set, it makes the folder and appends the
     lock's path to the file named by its pid (`appendFile`), then the `busy` pause and the 25 ms interval as before.
     No other path writes there. The module's opening paragraph names the sign.
   - `src/config.ts`: `LIMEN_LOCK_WAITERS`, kind `test`, with what it carries; `test/config.test.ts`: the name in
     R-015's inventory list and its doc comment.
   - `docs/jobs.md` is unchanged: its test-mode line names three knobs "and the others of `src/config.ts`", which
     stays true.

1. **The ratchets** (Change 4). `test/structure.test.ts`: `test/s8-groups.test.ts` leaves `UNPLACED` and `NUMBERED`,
   and the doc comment of `UNPLACED` says that R-245 brings it to zero. `src/limit-registry.ts`: the test of
   `share-characters` names `test/cli/group.test.ts`, with the same title.
2. **The shared setup** (Decision 2, `test/plant.ts`), for the setups that more than one target file needs:
   - `TEAM_ROUTE` (s8's `TEAM`) and `GROUP_SETTINGS` (s8's `SETTINGS`);
   - `groupMembers(p, id)`, `groupsOn(p, feature)` and `memberEnv(p, group, id, team)` (s8's `members`, `groupsOn`
     and `as`), which `cli/group`, `cli/spawn`, `hook/group-peer` and `hook/fixed-text` read;
   - `commitGroupPacket(p)`: s8's packet of the plant's own feature (a brief, team-1's `FINAL` draft, team-2), its
     commit, and a team list of two teams on `TEAM_ROUTE`;
   - `commitFeature(p, feature, files)`: a feature `F00N-<name>` beside the plant's own with a typed ticket and its
     group files, committed (s8's `F002-rounds`, `F003-hold`, `F004-compact`);
   - `ranGroup(p)`: the packet, `limen group start` with `GROUP_SETTINGS`, and the waits until the two draft jobs and
     the final round's job ended `done` and the finish left the coordinator's wake, its last step
     (`src/job/group-rounds.ts`), so no process of the group writes in its cabinet any more. It replaces the state
     that s8's `:139` left for `:186`, `:227`, `:287`, `:303`, `:398` and `:415`;
   - `groupFinished(p, id)`: the wait for that wake, through `within` with the plant's `WAIT_MS`, which a `describe`'s
     `before` may use too.
   The file's opening paragraph names `commitGroupPacket`, `ranGroup` and `commitFeature`.
3. **The moves** (Change 1, Decision 1), each with its name (`:186`'s by Decision 3), its comment and its assertions:
   - `:139`, `:227`, `:287`, `:303`, `:334`, `:374`, `:383`, `:398`, `:415` → the end of `test/cli/group.test.ts`.
     `:139`, `:334` and `:415` start a session of the registered coordinator with the real `hook/wake.ts` of their
     own (`heldCoordinator`, s8's `before` session) and end it at their end. `:227`, `:287`, `:303`, `:398` and
     `:415` take a group of their own from `ranGroup`; `:227` spawns its `block` worker in it as team-1, where s8 read
     the slow launch's worker of `:186`. `:334` and the `describe` of `:374` and `:383` start a three-round group with
     `threeRoundGroup`; the `describe`'s `before` makes one run that its two tests only read.
   - `:186` → `test/cli/spawn.test.ts`, after its `GROUP_WORKER_SPAWN` test, on a group from `ranGroup`.
   - `:317` → `test/cli/old-names.test.ts`, after the `REMOVED: group start with --team` test.
   - `:426` → the end of `test/hook/group-peer.test.ts`, on a plant of its own.
   - `:500` → `test/hook/fixed-text.test.ts` with a compaction group of its own; `:539` and `:555` in a `describe`
     whose `before` makes one compaction group (`compactionGroup`) that the two tests only read.
4. **No real waiting** (Change 3):
   - `:207`'s `delay(12_000)` is gone (Decision 3). `:186` gives the two racing launches alone `LIMEN_LOCK_WAITERS`, a
     folder of its plant, and writes its gate only once `until` sees there two files that name
     `<group>/launch`'s lock (Decision 4): both passed their checks and wait behind the slow launch, so the second
     one's apply finds the slot taken (`STATE_CHANGED`), as the assertions expect.
   - `:262-264`'s spin is a wait through `until` on the cabinet: the check runs `limen group status` and reads the
     events again at each file event below the cabinet, among them the release of a lock a live member held, bounded
     by the test's signal.
   - `test/hook/group-peer.test.ts`: the import of `node:timers/promises` is gone. A test signal, `looking(root,
     signal)`, counts the hold's looks through Pi's `hasPendingMessages`, which the hold reads at the start of each
     look (`givesWay`, `hook/group-peer.ts:241-243`). The abort test aborts once the hold's first look began; the lock
     test frees the lock once the second look began, so the first look ran wholly under the held lock and skipped it.
     `firstOf` races the look against the hold's end, so a hold that ends first (a LOCK_TIMEOUT under
     `LIMEN_LOCK_WAIT_MS` 100, for one) fails the assertion instead of holding the test.
   - The FIFO of `:186` is opened `r+` and kept open until the launches ended (R-242's form); the Git hook reads one
     line (`read -r go`) instead of `cat` to an end of file, which the test's open would hold back.
5. **The openings** (Change 5), one line each: `test/cli/group.test.ts` (10 lines before), `test/hook/group-peer.test.ts`
   (3), `test/hook/fixed-text.test.ts` (2). `test/cli/spawn.test.ts` and `test/cli/old-names.test.ts` already had one.
6. **The s8 file**: `git rm test/s8-groups.test.ts`, the only staged change.

## Proof

Run from the repository root on the working tree. Per D-161 (a) the main session runs the full gate. "Gate env" is the
private `TMPDIR` of `adrian-rebuild/tools/gate-env.mjs`, set by a runner in the session's scratch folder.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/cli/group.test.ts` (gate env) | 0 | 71 tests, 71 pass, 189.2 s |
| AC-2: `node --test test/hook/group-peer.test.ts test/hook/fixed-text.test.ts` (gate env) | 0 | 40 tests, 40 pass, 23.0 s |
| AC-3: `node --test test/cli/spawn.test.ts test/cli/old-names.test.ts test/structure.test.ts test/limit-registry.test.ts` (gate env), with the sign | 0 | 315 tests, 315 pass, 401.9 s (412.8 s before the sign) |
| AC-4: `git ls-files --error-unmatch test/s8-groups.test.ts` | 1 | "did not match any file(s) known to git" |
| AC-5: `git grep -n -e 's8-groups' -- <the seven files of AC-5>` | 1 | no line |
| AC-6: `git grep -n -e 'timers/promises' -e 'delay(' -e 'while (seen' -- <the five files of AC-6>` | 1 | no line |
| AC-7: `npx tsc --noEmit` | 0 | no output |
| AC-8: `npx biome check --error-on-warnings <the seven files of AC-8> test/plant.ts src/lock.ts src/config.ts test/lock.test.ts test/config.test.ts` | 0 | 12 files, no fixes |
| AC-9: the fifteen runs below (gate env) | 0 each | 1 test, 1 pass each |
| AC-10: `node --test test/lock.test.ts test/config.test.ts` (gate env) | 0 | 59 tests, 59 pass, 2.9 s |
| `node --test --test-name-pattern='LIMEN_LOCK_WAITERS' test/lock.test.ts` (gate env) | 0 | 2 tests, 2 pass |
| `:186` alone with the sign: `node --test --test-name-pattern='^launches queued behind a slow sibling wait for it, and one slot makes one member$' test/cli/spawn.test.ts`, five times (gate env; the last two after `waiting` read the knob at the first wait only, an edit of the same behaviour, which AC-3's run overlapped) | 0 each | 1 test, 1 pass each, 7.7–7.9 s |
| `:186` alone before the sign, its gate written at once, five times (gate env) | 0 each | 1 test, 1 pass each, 7.8–8.9 s |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

At `HEAD` (`bc402291`, gate env): `test/s8-groups.test.ts` 15 tests, 15 pass, 50.9 s, `:186` alone 14.5 s of it;
`test/cli/group.test.ts` 62 tests, 62 pass, 144.7 s; `test/hook/group-peer.test.ts` with
`test/hook/fixed-text.test.ts` 36 tests, 36 pass, 4.0 s. The two hold tests whose `delay` went take 0.19 s and 0.21 s
(0.42 s and 0.45 s at `HEAD`).

### Failing before the change

The new `test/lock.test.ts` against `src/lock.ts` at `HEAD`, in a copy of `HEAD` (`git archive HEAD` into the
session's scratch folder, as a git repository of its own; its `src/lock.ts` is `HEAD`'s byte for byte; gate env), the
pid and the temporary folder shortened:

```
node --test --test-name-pattern='LIMEN_LOCK_WAITERS' test/lock.test.ts
exit 1 · tests 2 · pass 0 · fail 2
✖ a call that waits for a live owner writes the lock's path once in its process's file in the folder of
  LIMEN_LOCK_WAITERS, and a call that takes a free lock writes none
    actual: [ {}, {} ],
    expected: [ {}, { '<pid>': '…/limen-lock-…/registry.lock\n' } ]
✖ waitWhileHeld on a live owner writes the lock's path once in its process's file in the folder of LIMEN_LOCK_WAITERS
    actual: {},
    expected: { '<pid>': '…/limen-lock-…/registry.lock\n' }
```

With the sign (working tree, gate env): the same command → exit 0, 2 tests, 2 pass.

The new `test/structure.test.ts` on the same copy of `HEAD` (gate env):

```
node --test --test-name-pattern='^T-29: ' test/structure.test.ts
exit 1 · tests 3 · pass 1 · fail 2
✖ T-29: every test file sits at its subject, except the listed ones
  +   'test/s8-groups.test.ts',     (actual has it; UNPLACED does not)
✖ T-29: no test file is named s<N>- or u<N>-, except the listed ones
  +   'test/s8-groups.test.ts',     (actual has it; NUMBERED does not)
✔ T-29: a test name holds at most one identifier, except the listed ones
```

N1 at `HEAD`: two s8 tests that read a state an earlier one left, each run alone in the s8 file (gate env; the plant's
path shortened):

```
node --test --test-name-pattern="^group share refuses a finding of more than 4000 characters" test/s8-groups.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ group share refuses a finding of more than 4000 characters, names the bound, and writes no event
  Error: ENOENT: no such file or directory, scandir '…/limen-plant-…/repo/.limen/groups/events'
      at events (test/s8-groups.test.ts:304:23)   (group is "")

node --test --test-name-pattern="^R-220: after a compaction a group's worker gets its contract and place again" test/s8-groups.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ R-220: after a compaction a group's worker gets its contract and place again, and no round
  Error: ENOENT: no such file or directory, open '…/limen-plant-…/repo/.limen/jobs/fixed.md'
      at jobText (test/s8-groups.test.ts:495:47)   (compacted.worker is "")
```

The moved tests pass at `HEAD` in the s8 file run whole, by design: they check what they checked.

### AC-9: each moved test alone

`node --test --test-name-pattern='^<name>$' <file>` with the name's regular-expression characters escaped (gate env):

| s8 | File | Test | Tests | Pass | Time |
| --- | --- | --- | --- | --- | --- |
| `:139` | `test/cli/group.test.ts` | two concurrent activations by the coordinator start one roster in one cabinet, with a final round, and the coordinator hears the group once, by its wake | 1 | 1 | 5.9 s |
| `:186` | `test/cli/spawn.test.ts` | launches queued behind a slow sibling wait for it, and one slot makes one member | 1 | 1 | 7.7 s (with the sign) |
| `:227` | `test/cli/group.test.ts` | a member's finish completes while another process holds the cabinet; its lifecycle event follows once the lock frees | 1 | 1 | 8.1 s |
| `:287` | `test/cli/group.test.ts` | each recipient reads a finding once, and a share queues no receipt for the coordinator | 1 | 1 | 5.9 s |
| `:303` | `test/cli/group.test.ts` | group share refuses a finding of more than 4000 characters, names the bound, and writes no event | 1 | 1 | 5.9 s |
| `:317` | `test/cli/old-names.test.ts` | REMOVED: group publish exits 2, says it was renamed, writes nothing and names group share with the same words in next | 1 | 1 | 1.1 s |
| `:334` | `test/cli/group.test.ts` | a second group runs two routes through draft, critique and final, and the coordinator hears it once, by its wake, and no other message of it | 1 | 1 | 8.0 s |
| `:374` | `test/cli/group.test.ts` | a team's continuation into the critique round ends with the line of its round 2 result | 1 | 1 | `before` |
| `:383` | `test/cli/group.test.ts` | the final round's continuation holds its instruction, the synthesis rule, then the team results, and no round line | 1 | 1 | `before` |
| `:398` | `test/cli/group.test.ts` | close refuses a member with uncommitted work until it is clean | 1 | 1 | 7.6 s |
| `:415` | `test/cli/group.test.ts` | no step of the two groups wrote the owner's questions | 1 | 1 | 16.1 s |
| `:426` | `test/hook/group-peer.test.ts` | a team's job with a worker allowance gets each worker's end once, the last after its run would have ended, and runs no wait | 1 | 1 | 8.3 s |
| `:500` | `test/hook/fixed-text.test.ts` | R-220: after a compaction a team's job gets its packet again, the group contract, its place and its round, as its fixed.md holds it | 1 | 1 | 6.6 s |
| `:539` | `test/hook/fixed-text.test.ts` | R-220: after a compaction a group's worker gets its contract and place again, and no round | 1 | 1 | `before` |
| `:555` | `test/hook/fixed-text.test.ts` | R-220: the final round's continuation keeps its member's place and its whole task, the synthesis rule included, as its fixed text | 1 | 1 | `before` |

"`before`": the test itself takes under 2 ms; its `describe`'s `before` makes the run it reads, 7.5 s for the
three-round group and 7.3 s for the compaction group in the files' whole runs.

AC-9 (judgment), evidence: every test of the s8 file stands in the file of Decision 1 under its name (`:186` under
Decision 3's), with its comment and assertions. The differences are the setup lines (a plant and its cleanup, the
registration, `ranGroup`, `heldCoordinator`, `threeRoundGroup`, `compactionGroup`, `commitFeature`), the group and job
ids as local constants for s8's file-level `group`, `roster` and `compacted`, `memberEnv` for `as`, `groupMembers` and
`rolesOf` for `members` and `roles`, and the lines of Deviations 2–6. No moved test reads a value another test sets:
none reads a file-level variable (`test/cli/spawn.test.ts`'s shared `p`, `herdr`, `fake` and `env` serve its last
tests only), and the only `let`s they read are the two `describe` blocks' `p`, `second` and `compacted`, which only
their own `before` sets.

## Deviations from the ticket

1. **Decision 3's sign did not exist; resolved by Decision 4.** This run first returned `BLOCKED`: a spawn's validate
   writes nothing (T-38 (1)), and the wait of the launch lock, `groupLock(…, "wait")` (`src/job/spawning.ts:249`),
   read the lock file every 25 ms and wrote nothing while a live owner held it (`acquire`, `src/lock.ts` at `HEAD`);
   the in-process `pause("busy")` of D-029 was the only hook there. Decision 4 settled it with option (a), so this
   ticket changes Limen code beside its tests: `src/lock.ts` and `src/config.ts`, with `test/lock.test.ts` and
   `test/config.test.ts` (What was done, item 0). Before the sign, `:186` wrote its gate as soon as the two racing
   launches started; that form passed 5 of 5 runs alone and once in AC-3, but its outcome depended on load.
2. **`:415` runs two whole groups.** Decision 2 lists a start, a share, the rounds and wake, a stop and a close of
   "the group"; the name, which stays, says "the two groups", so its run holds a group of the plant's feature (start,
   a share, rounds, wake delivered to its coordinator session, stop, close) and the three-round group (start, rounds,
   wake delivered). It asserts the exit 0 of the share, the stop and the close, so that a step that did not run cannot
   leave the claim true by default.
3. **Lines that only served the story went** (Change 2): `:186`'s `roster.worker1 = startedJob(first)`; `:398`'s
   removal of worker 2's `.git` (its run has no workers) and its release of the coordinator's session (its run has
   none). `:227` spawns its own `block` worker, where s8 used `:186`'s slow launch.
4. **Test data lost the s8 mark**: "s8 first finding" → "first finding", "s8 later finding" → "later finding", "s8
   renamed finding" → "renamed finding", the session `s8-coordinator` → `group-coordinator`, as R-243 dropped `-s4`
   from its markers. `commitFeature` writes one `opened:` date for the three features, which no assertion reads.
5. **`:186`'s Git hook reads one line** (`read -r go`) instead of `cat` to an end of file: the `r+` open that Change 3
   asks for keeps a writer on the FIFO until the launches end, so `cat` never ended (the first run hung until the
   180-second test timeout; its plant's cleanup stopped its processes).
6. **Helper names**: `ranGroup`, `heldCoordinator` and `deliveries`, since `test/project/project-wake.test.ts` has a
   `finishedGroup`, `test/hook/communication.test.ts` a `coordinatorSession` and `test/cli/stats.test.ts` a
   `delivered` (R-243 review note 1).

## Open points

1. **The sign's file holds one line per waiting call**, so a process that waits for two locks, or twice, appends a
   line each time; `:186` looks for the launch lock's line, not for the file alone. A call signs at its first wait
   only, so the 25 ms re-reads of one wait add no line.
2. **Time.** `test/cli/group.test.ts` takes 189–211 s alone (144.7 s at `HEAD`): nine moved tests with their own
   groups, about 5–8 s each and 16 s for `:415`, where s8 shared one plant (50.9 s with the 12-second hold). The
   gate runs files four at a time, so the file's length adds to the gate's wall time only where it is the longest.
3. **`:334`'s name** says "a second group"; its run now holds that group alone. The name stays (Change 1).
4. **`heldCoordinator`'s end** awaits the session's exit with no bound of its own, as s8's `once(session, "exit")`
   did; the suite's 180-second test timeout bounds it.
5. **For `fails-before.mjs`**: with `test/lock.test.ts`, the two tests of the sign fail at `HEAD`; with
   `test/structure.test.ts`, the two T-29 scans fail at `HEAD`. The moved tests pass at `HEAD` by design.

## Measurement

No change of this ticket is unmeasured: every criterion is a command run above, and the gate measures the tests. No
metric of `plan.md` → `## Measurement` concerns test files.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-244.fails
test/lock.test.ts test/structure.test.ts` (2026-12-15) → exit 0: "test/lock.test.ts, test/structure.test.ts fail at
HEAD (exit 1)"; at `bc402291` 121 tests, 117 pass, 4 fail: the two new tests of `LIMEN_LOCK_WAITERS` ("a call that
waits for a live owner writes the lock's path once in its process's file in the folder of LIMEN_LOCK_WAITERS, and a
call that takes a free lock writes none" and "waitWhileHeld on a live owner writes the lock's path once in its
process's file in the folder of LIMEN_LOCK_WAITERS") and the two T-29 scans, since `test/s8-groups.test.ts` still
stands there. The moved tests pass at HEAD by design; the failures of two s8 tests run alone at HEAD are in
`## Proof`. The main session's gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-244.gate` → exit 0 (4293/4293, tools 872/872).

## Review

Round 1: PASS with four notes (`review.md`): note 1, the write scan's gap for `appendFile`, goes to R-240's notes and
note 4, `heldCoordinator`'s unbounded end, to R-246's notes in `plan.md` → `## Tickets` (D-092); notes 2 and 3
unchanged, with reasons (note 3 refuted by a run).
