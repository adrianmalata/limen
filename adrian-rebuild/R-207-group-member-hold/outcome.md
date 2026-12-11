<!-- PL: Wynik ticketu R-207 (zamknięty po dwóch rundach recenzji, obie PASS): job zespołu z przydziałem workerów dostaje wyniki swoich
workerów bez `limen group wait`, bo hook `group-peer` wstrzymuje koniec przebiegu zdarzeniem Pi `agent_before_settle`,
dopóki żyje worker jego zespołu albo czeka partia, i podaje partię jako ukrytą wiadomość `limen-group-delivery` z
jeszcze jedną turą; `group wait`, jego limit i pole rejestru `movedBy` zniknęły, a stara nazwa odmawia z exit 2. Runda 2
(Decyzje 4 i 5): wstrzymanie ustępuje wiadomości czekającej w kolejce Pi i przerwanemu sygnałowi, a zajętą blokadę grupy
pomija (tryb `skip`) i czyta, czy za nią czeka partia, więc LOCK_TIMEOUT nie wychodzi z handlera. Osiem nowych testów
padało przed poprawką z oczekiwanych powodów; bramka sesji głównej 3952/3952. Otwarte (dla sesji dziennej): `limen steer`
do wstrzymanego joba nadal czeka na następną partię, bo hook steering nic nie wysyła w czasie wstrzymania, a Pi 1.5.1 nie
daje handlerowi sygnału na końcu przebiegu, więc sprawdzenie przerwania tam nic nie widzi. -->

# R-207 outcome

## What was done

- Change 1, the hold (`hook/group-peer.ts`, one more handler function, `onBeforeSettle`): an `agent_before_settle`
  handler registered, as every handler of the hook, only in a group member's session and through `recorded`. In a team
  job's session (the member's role `coordinator`), at the end of a run whose last turn completed and where no earlier
  handler gave entries or asked for a turn, it looks for the job's next batch every 100 ms (`HOLD_POLL_MS`, as
  `waitGroup` polled). Before each look it gives way (`givesWay`, review round 2) when a message waits in Pi's queue
  (`ctx.hasPendingMessages()`) or the run's signal is aborted (`ctx.signal?.aborted`). Each look reads the run fresh and
  returns nothing once the run is stopped or closed or the member's deadline has passed; else it reads whether a worker
  of the team (`run.members`, role `worker`, same team) has a job record that is not terminal, then takes the next
  batch with `acceptBatch(identity, Date.now(), "skip")` (review round 2), which skips a held group lock. A batch it
  returns as one entry `{ type: "custom_message", customType: "limen-group-delivery", content: <the batch's text under
  its fixed header>, display: false }` with `continue: true`, leased as a tool result's batch is. With no batch, it
  looks again while a worker runs or a batch waits (`batchPending`, which tells a batch behind a skipped lock from
  none); else it returns nothing, and the job settles. The workers are read before the batch, so a worker that ended
  before that read has its end in the same batch. The batch is observed by the existing `context` handler (state
  `accepted`, `observedAt`), processed at the answer's `message_end`, released by `session_shutdown` when the session
  ends first. A worker's session never holds.
- `src/job/group-events.ts` (review round 2): `batchPending(identity, now)`, the read `acceptBatch` made first (a
  lifecycle change no sweep shared yet, or an event eligible for the member), exported and now used by `acceptBatch`
  itself, so the rule of what is pending stays in one module (T-25).
- Change 2, the adapter (`src/runtime/pi-api.ts`): `PiBeforeSettleEvent` (`outcome`, `entries` read by their `type`,
  `continue`) in `PiEvents` with its guard in `EVENTS` (so `piEvent("agent_before_settle", raw)` is the checked reader),
  `PiCustomMessageDraft`, `PiBoundaryResult`, and the overload `on("agent_before_settle", …)`; in review round 2 the
  context's two members the hold reads, `signal` (`PiAbortSignal | undefined`, checked as absent or an object whose
  `aborted` is a boolean) and `hasPendingMessages()` (checked as a function), Pi's `ExtensionContext` members
  (`core/extensions/types.d.ts:259-264`). The type contract (`test/runtime/pi-contract.ts`) also compares
  `PiBoundaryResult` with Pi's `BoundaryResult` and `PiCustomMessageDraft` with `CustomMessageEntryDraft`, and checks
  the two context members through its `contextFields` and `contextFits`; its fixture gained the event, the result, the
  overload and the two members.
- Change 2, the fake engine (`test/fake-engine.mjs`): at the end of a run with nothing queued, `beforeSettle` records
  `agent_before_settle` in `fake-events.jsonl` (only when a handler is registered), awaits each handler with the
  `outcome` of the last turn, the drafts and the continue the handlers before it gave (a handler's `entries` replace
  them, as Pi's runner does), appends the custom messages and custom entries with no `message_end`, flushes held custom
  messages, and with a `continue` and a context that ends in no model message (or a queued message) runs one more
  turn, whose view in `fake-view.jsonl` holds the delivered text as a user record; a `continue` with no runnable
  context is reported on the extension error channel, as Pi reports it. `continuation` gives the next loop's messages
  as pi-agent-core's `continue` does. In review round 2 its context gives Pi's `hasPendingMessages` (a user message in
  its steer or follow-up queue) and Pi's `signal`: the abort signal of the loop that runs (`withLifecycle`, as
  pi-agent-core's `runWithLifecycle`), aborted by an abort, none between loops, so none at a run's end. The header
  lists the new behaviour.
- Change 3: `git rm src/commands/group-wait.ts`; the registry entry `group wait`, the field `movedBy` and its sentence in
  the doc comment of `Entry` (`src/registry.ts`); the limit `group-wait-seconds` (`src/limit-registry.ts`) and its row
  of `docs/setup.md`'s generated table; `test/registry.test.ts`: `MOVED` and the moved-list test become "every registry
  entry holds only the fields an entry declares" (no field `movedBy` can stand), the T-18 test is the plain rule, the
  R-014 field check loses its `movedBy` clause, the R-032 and R-101 tests read the names (`sweep`; `prune`, `close`)
  instead of the field, and the two `group wait` titles leave `WITHOUT_SNAPSHOT`; `test/structure.test.ts`: the T-38
  ratchet without its `movedBy` clause, `movedCommandFiles` gone and `commandImports` and `printCalls` without their
  `moved` parameter (their unit tests without the moved fixture).
- Change 4: `src/old-names.ts` holds `group wait` (R-207, `next` null): `limen group wait was removed with Limen's
  delivery of workers' results (R-207); a member's turn stays open while its workers run, and their results reach it as
  messages`.
- Change 5: the last sentence of `templates/group-member.md` line 6 with its `<!-- limit: group-wait-seconds -->` is
  deleted, no word added, the `removed by R-077` marker kept; `docs/groups.md` (the two example lines, the paragraphs of
  lines 67 and 71 rewritten to say how the hold works, line 140's guard list), `docs/commands.md` (line 11's sentence,
  line 15's clause, the internal commands' generated list, line 117's "team members", line 427) and `src/parser.ts`'s
  comment say what is true at this commit; `CONTRIBUTING.md` line 19's sentence on `movedBy` too (Deviations 4). In
  review round 2, `docs/groups.md`'s paragraph on the hold (line 69) says that it gives way to a message in Pi's queue,
  skips a look at a held cabinet lock, and that a steer to the held job waits in its inbox (Deviations 9).
- Change 6, tests (each named after its subject): `test/hook/group-peer.test.ts` 14 new tests (no handler in a job of
  no group; the hold's batch with continue while a worker runs; the wait for a worker that ends while it holds; nothing
  once none runs and no batch waits, past the deadline, after a stop, after a failed turn, where an earlier handler
  decided, in a worker's session; processed after the next answer; released at shutdown; in round 2, nothing at once
  while a message waits in Pi's queue, an aborted signal ending the hold at its next check, and the batch of the last
  worker's end returned with no error after ticks at which the group's lock was held), and its earlier hold tests call
  the handler with Pi's context at a run's end (`settling`); `test/fake-engine.test.ts` 4; `test/s8-groups.test.ts`:
  the finding test reads batches in-process instead of with `group wait`, and the story of a third group (one team, two
  workers, round `final`) whose team job never runs a wait and gets each worker's end once, the second worker's after
  its run reached its end; `test/cli/old-names.test.ts` 1; `test/cli/group.test.ts` its five `group wait` tests and
  their helpers go; `test/limit-registry.test.ts` 1; `test/templates.test.ts` 1; `test/runtime/pi-api.test.ts` 3;
  `test/runtime/pi-contract.test.ts` 4.

## Proof

Run from the repository root at the working tree after review round 2 (D-161 (a): the scope's tests, not the full
gate); these runs replace round 1's table. A `node --test` whose output was piped through `tail` has its exit code read
from its counts.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/hook/group-peer.test.ts test/s8-groups.test.ts` | 0 (0 fail) | 30 / 30 pass |
| AC-2 `node --test test/registry.test.ts test/structure.test.ts test/cli/old-names.test.ts test/cli/group.test.ts` | 0 (0 fail) | 221 / 221 pass |
| AC-3 `node --test test/limit-registry.test.ts test/templates.test.ts test/help.test.ts test/fake-engine.test.ts` | 0 (0 fail) | 77 / 77 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings hook src/registry.ts src/old-names.ts src/runtime/pi-api.ts src/limit-registry.ts test` | 0 | 232 files, no error |
| AC-6 `git grep -n -w -e movedBy -e group-wait-seconds -e groupWaitCommand -- src hook templates test` | 1 | no line |
| AC-7 `git grep -n -e "limen group wait" -- templates docs/groups.md` | 1 | no line |
| `node --test test/runtime/pi-api.test.ts test/runtime/pi-contract.test.ts test/fake-engine.test.ts` (with the vendor copy of Pi 1.5.1: "passes the real types") | 0 (0 fail) | 132 / 132 pass |
| `node --test test/job/group-events.test.ts test/job/group-rounds.test.ts test/job/group-packet.test.ts test/group-extensions.test.ts test/runtime/hook-set.test.ts test/runtime/context-message.test.ts test/references.test.ts test/project/project-wake.test.ts` | 0 (0 fail) | 119 / 119 pass |
| `node --test test/cli/continue.test.ts test/cli/migrate.test.ts test/project/routes.test.ts test/cli/old-hosted.test.ts test/cli/spawn.test.ts` (the other files that start groups, whose team jobs load the hold) | 0 (0 fail) | 283 / 283 pass |
| `node --test test/hook/handoff.test.ts test/hook/communication.test.ts test/hook/steering.test.ts` (the fake's abort and steer paths) | 0 (0 fail) | 140 / 140 pass |
| `npx biome check --error-on-warnings src hook test bin` | 0 | 437 files, no error |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| after the last comment-only edits: `node --test test/hook/group-peer.test.ts test/fake-engine.test.ts test/runtime/pi-api.test.ts`, then `npx tsc --noEmit` and the Biome run above | 0 (0 fail) | 110 / 110 pass |

## Fails before

The main session's runs (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-207.gate` → exit 0, 3944 / 3944, tools 840 / 840. `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-207.fails` → exit 0, the 11 new and
changed test files at `HEAD` (`3046ebf9`) with the code of `HEAD`: 404 tests, 377 pass, 26 fail; the tool names
every file as failing: `test/cli/group.test.ts`, `test/cli/old-names.test.ts`, `test/fake-engine.test.ts`,
`test/hook/group-peer.test.ts`, `test/limit-registry.test.ts`, `test/registry.test.ts`, `test/runtime/pi-api.test.ts`,
`test/runtime/pi-contract.test.ts`, `test/s8-groups.test.ts`, `test/structure.test.ts`, `test/templates.test.ts`. Its
output shows no failing test line of `test/fake-engine.test.ts` or `test/cli/group.test.ts` (review round 1, note 3):
the tool keeps the whole test tree, so the changed `test/fake-engine.mjs` runs at `HEAD` and the three new
fake-engine tests pass there; their failure before the change is the implementer's run below, at the working tree
with the old fake engine.

The implementer's runs at the working tree before the code change, the new tests already written:

- `node --test --test-reporter=spec test/hook/group-peer.test.ts`: 17 tests, 7 pass, 10 fail; every new hold test with
  `AssertionError [ERR_ASSERTION]: the hook handles agent_before_settle` (`actual: false`), since the hook registered
  no such handler. The one new test that passed then, "in a job that is no group's member the hook registers no
  handler", pins behaviour that held already.
- `node --test --test-reporter=spec --test-name-pattern="agent_before_settle" test/fake-engine.test.ts`: 3 / 3 fail:
  `actual: { seen: [ 'system', 'user', 'assistant' ], prompts: [ [Object] ] }` against `seen: [ 'system', 'user',
  'assistant', [Object], 'assistant', [Object] ], prompts: [ [Object], [Object] ]`; `actual: { calls: 1, errors: '' }`
  against the boundary's error line; `actual: []` against `[ 'error' ]`: the fake never emitted the event.
- `node --test --test-reporter=spec --test-name-pattern="R-207|group wait|D-039: every registry entry" test/templates.test.ts test/limit-registry.test.ts test/registry.test.ts test/cli/old-names.test.ts`:
  4 / 4 fail: the three forms of `limen group wait` gave other results than the removal's (the diff showed them as
  `[Array]`; the command was still registered); `actual: [ 'group-wait-seconds' ]`; `actual: [ 'group wait: movedBy' ]`; `actual: [
  'templates/group-member.md:6: limen group wait' ]`.
- `node --test --test-reporter=spec --test-timeout=180000 test/s8-groups.test.ts`: 10 tests, 9 pass, 1 fail, the new
  story: `AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /group wait/`,
  the team job's task holding "keeps its turn open while they run (`limen group wait` returns within 20 seconds)".

### Review round 2 (Decisions 4 and 5)

The implementer's runs at the working tree of round 1 (the code of `node_modules/.rebuild-review/R-207.fix1.diff`), the
round's eight new tests already written and the earlier hold tests already calling the handler with `settling(root)`:

- `node --test --test-reporter=spec test/hook/group-peer.test.ts` → exit 1: 20 tests, 17 pass, 3 fail, the three new
  ones:
  - "the hold returns nothing at once while a message waits in Pi's queue, and leaves the batch for the next end of the
    run": `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal`, `actual: { entries: [ [Object] ],
    continue: true }` (the batch of the finding and the worker's start) against `expected: undefined`.
  - "an aborted signal ends the hold at its next check, before the team job's deadline, though a worker of its team
    runs" (3059 ms): `AssertionError [ERR_ASSERTION]: the hold ended before the deadline`, `actual: false`: the hold
    ran to the deadline 3 s after the start, the abort at 250 ms unseen.
  - "the hold skips the ticks at which the group's lock is held, and returns the batch of its last worker's end once
    the lock is free, with no error": `actual: LimenError: <cabinet>/.lock is still held after 0.1 s by pid <pid> …`,
    class `transient`, code `LOCK_TIMEOUT`, thrown `at async heldBatch (hook/group-peer.ts:184:17)`, against
    `expected: undefined`.
- `node --test --test-reporter=spec --test-name-pattern="signal|hasPendingMessages" test/runtime/pi-api.test.ts test/runtime/pi-contract.test.ts test/fake-engine.test.ts`
  → exit 1: 5 tests, 0 pass, 5 fail:
  - "an agent_before_settle handler gets no signal, and hasPendingMessages once an owner's steer waits, which the run
    then takes": `seen` holds one `{ signal: 'undefined' }` against `{ signal: 'boolean' }` and the three lines after
    it, and `prompts` lacks the steer: the fake gave no signal in a loop and no `hasPendingMessages`, whose call threw
    in the handler.
  - "piContext takes a context with no signal or with an abort signal, and refuses a signal without its aborted flag"
    and "piContext refuses a context whose hasPendingMessages is not a function": `TypeError [Error]: CONTEXT[name] is
    not a function` at `assertContext (src/runtime/pi-api.ts:746:30)`: the adapter checked neither member.
  - "the contract fails Pi types whose context lacks hasPendingMessages, and names it" and "… lacks signal, and names
    it": `AssertionError [ERR_ASSERTION]`, `actual: false`: with the members removed from the fixture the contract gave
    no diagnostic, since the adapter declared neither.

### Review round 2, the main session's runs

`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-207.gate` → exit 0, 3952 / 3952, tools 840 /
840. `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-207.fails` → exit 0, the same 11
test files at `HEAD` with the code of `HEAD`: 412 tests, 378 pass, 33 fail; the tool names every file as failing.

## Deviations from the ticket

1. The fake engine appends the hold's entry with no `message_end` (Change 2 says "custom messages that the hooks'
   `context` and `message_end` handlers see"). Pi 1.5.1 commits a boundary's drafts with `_applyBoundaryDrafts` and
   emits only `entry_appended` to its public listeners (`core/agent-session.js:633-658`, `:689-695`), never
   `message_end` to the extensions; the ticket's own rule for the fake is "as Pi 1.5.1 does … (the lines quoted
   above)", and T-31 asks the fake to reproduce the engine. A test pins it ("… with no message_end of its own"). The
   hook does not depend on it: its `context` handler marks the batch `accepted` and observed in the next call, its
   `message_end` of the answer marks it processed; a real `message_end` of the entry would only write `accepted` once
   more. The ticket's Risk names this point for seat step 8.1.
2. The hold holds only in a team job's session (role `coordinator`), never in a worker's. A worker is itself a worker
   of its team with a running record, so the condition of Change 1 read literally would hold a worker until its
   deadline; a worker has no workers, and the title and D-042 speak of "a team member with a worker allowance".
3. Two conditions beyond Change 1's: the hold returns nothing after a run whose last turn ended `error` or `aborted`
   (the job ends with that failure, as an errored turn ended a `group wait` turn; T-01), and where an earlier handler
   of the same end gave entries or asked for a turn (Pi's runner keeps the last `entries` a handler returns in place
   of the earlier ones, `core/extensions/runner.js:767-787`, so the hold's entry would drop theirs; it holds at the next
   end of the run instead). Each has a test.
4. `CONTRIBUTING.md` line 19 lost its sentence "The command whose registry entry names a later ticket in `movedBy`
   (`group wait`) keeps its own logic and prints as it goes until that ticket moves it", false at this commit (D-121);
   Change 5 does not name the file. `docs/commands.md` line 117's "team members and team jobs" became "team jobs", as
   no internal command is run by team members any more.
5. Files outside Change's list that the adapter's new event needs: `test/runtime/pi-contract.ts` (two field checks and
   `boundaryFits`) and its test's fixture (the event, the result, the overload, two tests), and one guard test in
   `test/runtime/pi-api.test.ts` (T-32 (2), (4)); without the fixture's event the contract test that passes Pi's types
   would fail.
6. `test/cli/group.test.ts`'s `group wait` tests went rather than becoming the old name's, which
   `test/cli/old-names.test.ts` now proves (Change 6 allows either).
7. The s8 story counts each worker's end by its delivery's token, not by the records of the views: a call that
   rebuilds the bridge's session repeats the earlier records in its view.
8. Review round 2: `src/job/group-events.ts`, which Change does not name, exports `batchPending`. With Decision 5's
   `"skip"`, `acceptBatch` returns nothing both when no batch waits and when another process holds the lock; read as
   "no batch", a skipped look with no worker running would end the hold, and the team job would settle before its last
   worker's end, the failure Decision 5 exists to remove. The read is the one `acceptBatch` made first, now shared, and
   it is Change 1's own condition, "or a batch for the member is pending".
9. Review round 2: `docs/groups.md` line 69 (Change 5 names other lines of the file) gained three sentences, so that it
   is true at this commit (D-121): the hold gives way to a message in Pi's queue; it skips a look at a held cabinet
   lock; a steer to the held job waits in its inbox until the next batch has started a turn, and one after the last
   batch is never delivered (Open points). It does not name the abort, which ends no hold under Pi 1.5.1 (Open points).
10. Review round 2: Decision 5's test holds the group's lock from the test process, not from a child process. The lock
    module counts any live owner alike, its own process's pid too (`src/lock.ts` has no case for it), as
    `test/s8-groups.test.ts` and `test/runtime/coordinator-registration.test.ts` hold a lock. Its worker has already
    ended, so the test also proves the pending read of Deviation 8: with a worker running, a skipped look would look
    again anyway.
11. Review round 2: Decision 4's abort test is a test of the hook with a signal it makes; no fake-engine test aborts a
    hold, since the fake, as Pi 1.5.1, gives a handler at a run's end no signal.

## Unmeasured

- `unmeasured`: the engine's side of the hold under the real Pi and the bridge (a boundary handler's long await, the
  entry's continuation, whether a `message_end` comes for it): seat step 8.1 (Decision 1); no metric of
  `plan.md` → `## Measurement` covers it.
- `unmeasured` (M-09): a held team job keeps its job slot until its workers end or its deadline, as `group wait` did;
  the time two projects could not both run a job is M-09's.

## Open points

- The steer delay stays for `limen steer` (review round 1, note 1; Decision 4). The hold now gives way to a message
  in Pi's queue, and Pi then goes on with it (`canContinue` holds for a queued message after the model's reply,
  `core/agent-session.js:683-686`, so `_runBeforeSettleBoundary` returns true, `:1642-1648`). But `limen steer` writes
  the job's inbox, and `hook/steering.ts` hands an inbox entry to Pi only in a tool result or as a steer at the end of
  a turn with no tool call; its watcher and timer deliver nothing (its doc comment, `hook/steering.ts:46-60`). A held
  run has neither, so nothing enters Pi's queue, `hasPendingMessages()` stays false, and the steer waits for the turn
  the next batch starts; one that comes after the last batch is never delivered. `hasPendingMessages()` also counts
  only user messages (`core/agent-session.js:2056-2058`), not a custom message a hook steers. So in Limen's sessions at
  this commit no message reaches Pi's queue during a hold, and Decision 4's check sees none; with `group wait`, a steer
  came within 20 s in its tool result. Options for the main session: (a) accept it, as `docs/groups.md` now says;
  (b) a ticket in which the steering hook hands an inbox entry to Pi as a steer while a run's end is held
  (`sendUserMessage(…, { deliverAs: "steer" })`, which Pi queues while the run is active), which the hold's check then
  sees within 100 ms and Pi's run takes, with Decision 4's code unchanged; it changes `hook/steering.ts`, outside this
  ticket's Change; (c) the hold reads the inbox and gives the steer as its entry, which puts steering into the group
  hook. I recommend (b): the steering hook stays the one deliverer of steers, and this round's check is already its
  other half.
- The abort check ends no hold under Pi 1.5.1. The context's `signal` is its agent's (`core/agent-session.js:2914`),
  which pi-agent-core holds only while a loop runs (`pi-agent-core/dist/agent.js:217-219`, cleared by `finishRun`,
  `:385-391`); at `agent_before_settle` the loop has returned, so a handler gets none. Pi's `abort()` during a hold sets
  `_abortDuringBeforeSettle`, aborts no signal, and waits for the hold (`core/agent-session.js:2073-2084`), which ends
  at the next batch, when no worker runs and no batch waits, or at the deadline; then Pi settles. `limen stop` is not
  affected, since print mode exits on SIGTERM (E-17). The check holds for an engine that keeps the run's signal at its
  end; the fake gives none there, as Pi 1.5.1.
- The main session's gate and `fails-before.mjs` after round 2: Fails before → "Review round 2, the main session's
  runs".
- Review round 2, note 3: the test "the hold waits for a worker of its team that ends while it holds"
  (`test/hook/group-peer.test.ts`) writes the worker's `done` at the same time as the hold's first look, so it may pass
  without the loop; the loop is proven by the s8 story and the lock test. For the ticket that next changes the hold.
- The steer delay above is for the day session to settle (`review.md` round 2, note 1; `plan.md` → `## State`): its
  fix is in `hook/steering.ts`, outside this ticket's Change.
