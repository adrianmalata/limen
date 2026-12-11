<!-- PL: Wynik ticketu R-213 (zamknięty 11.12 w nocy, bramka 4073/4073, recenzja PASS w rundzie 1): hook sterowania w sesji
członka grupy oznacza koniec ukończonego przebiegu joba zespołu jako wstrzymany na `agent_before_settle` i do
`agent_start` albo `agent_settled` podaje wpisy skrzynki do Pi jako steer, z handlera oraz z obserwatora i timera, więc
`limen steer` do wstrzymanego joba dociera w ciągu pół sekundy, a wstrzymanie ustępuje mu przez `hasPendingMessages()`
bez zmiany jego kodu. Po `finish`, po przebiegu z błędem lub przerwanym, w jobie workera i w jobie spoza grupy nic się
nie zmienia. Trzy nowe testy padały przed zmianą z oczekiwanego powodu; testy zakresu, tsc, Biome i check.mjs przechodzą. -->

# R-213 outcome

## What was done

- Change 1 (`hook/steering.ts`):
  - The session's state is one object, `SteeringSession` (`jobDir`, `role`, `held`, `finished`). The hold handlers are
    in the new `steerWhileHeld`, which the factory registers only when the session's hook set holds `group-peer`
    (`ownHooks()`, the group's member sessions). In any other session, Pi's end of a run has no handler of this hook,
    as before.
  - `agent_before_settle`: when the job folder is ready, the record's role is `team` (`TEAM_ROLE`), the event's
    `outcome` is `completed` and the job did not call `finish`, the handler sets `held` and hands each pending entry to
    Pi with `sendUserMessage(sent, { deliverAs: "steer" })`. It uses the same `walkInbox` claim, accept, delivered and
    log steps as a turn's end. It returns nothing. `agent_start` and `agent_settled` clear `held`. `stop()`, which
    `session_start` and `session_shutdown` run, clears `held` and `finished`.
  - The sweep of the watcher and of the timer hands entries over as steers only while `held` is set. Otherwise it gives
    no hand-over, as before.
  - `finish`: the tool-result handler (now `steerInToolResults`) reads the event. For `finish`, it sets `finished` for
    the rest of the session and returns nothing, as before. Every other tool result goes to `resultWithSteers`, which
    now takes the parsed event.
  - `steerTo(pi)` is the one hand-over as a steer. Both `steerAtTurnEnd` (which now takes that function instead of
    `pi`) and the held end use it.
  - The hook's doc comment names three points of delivery. The doc comment of `walkInbox` names the held end.
- Change 2 (`hook/group-peer.ts`): comment only. The doc comment of `givesWay` says that the message in Pi's queue is a
  steer that `hook/steering.ts` hands Pi while the end is held, and that the hold reads no inbox (D-258 (1)).
- Change 3 (docs, D-121):
  - `docs/groups.md`: the sentence on the hold's steer delay is replaced. A steer to a held team job arrives while the
    run is held: the steering hook finds it within half a second and hands it to Pi as a message, the hold gives way to
    it, and the job reads it in one more turn, a steer after the last batch included. A steer after `finish` stays in
    the inbox.
  - `docs/commands.md` → `limen steer` does not name the delay, so it is unchanged (Change 3's condition).
- Change 4, tests first:
  - `test/hook/steering.test.ts`, 9 new tests:
    - entries pending at a team job's completed end go as steers, in order, and the hook returns nothing;
    - an entry written while the end is held goes as a steer at the timer's next sweep (mocked timers, one tick of
      500 ms), with its log line;
    - after `agent_start` and after `agent_settled`, no entry is sent (2 tests);
    - a worker of a group and a job of no group send nothing at their run's end or at the sweep after it (2 tests);
    - a team job whose run called `finish` marks no held end;
    - a team job whose run ended for `error` or `aborted` marks no held end (2 tests).
    `jobSession` takes an optional group, and `Session` has `settle` and `runEvent`.
  - `test/hook/group-peer.test.ts`, 1 story on the fake engine. It spawns `test/fake-engine.mjs` as team-1's job with
    the steering and group hooks (their `hook/entry/` files, in a team job's order), while a worker of its team runs.
    Once the run reached `agent_before_settle`, the test gives a steer with `enqueueSteer`. Within 10 s the engine makes
    a second model call, whose last record is the user record `Coordinator correction: fix the test first` and which
    holds no end of the worker. Then the worker ends. Its end comes in the third call, and the engine exits 0.

## Proof

Run from the repository root at the working tree (D-161 (a): the scope's tests, `npx tsc --noEmit`, `check.mjs` and
Biome; the main session runs the full gate).

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/hook/steering.test.ts test/hook/group-peer.test.ts` | 0 (0 fail) | 46 / 46 pass |
| AC-2 `npx tsc --noEmit` | 0 | — |
| AC-3 `npx biome check --error-on-warnings hook test/hook` | 0 | 24 files, no error |
| `node --test test/hook/steering.test.ts test/hook/group-peer.test.ts test/references.test.ts test/structure.test.ts test/runtime/pi-api.test.ts` | 0 (0 fail) | 192 / 192 pass |
| `node --test test/runtime/pi-api.test.ts test/s4-steering.test.ts test/s8-groups.test.ts` (the T-32 `recorded` scan over every hook, the steering stories, the R-207 hold story) | 0 (0 fail) | 77 / 77 pass |
| `node --test test/cli/group.test.ts test/group-extensions.test.ts test/fake-engine.test.ts test/runtime/hook-set.test.ts test/research/engine-run.test.ts` (the other files whose group or research sessions load the steering hook) | 0 (0 fail) | 121 / 121 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no error |

The new fake-engine story passed in each of 5 runs after the change (about 0.47 s each).

AC-4 (judgment):
- `walkInbox` with a hand-over runs only in `hook/steering.ts`, so the steering hook is the only code that hands an
  inbox entry to Pi. The code of `hook/group-peer.ts` does not change, and it reads no inbox.
- The sweep hands entries over only while `held` is set. Only the `agent_before_settle` handler sets it: in a member's
  session, for a team job's completed run, before `finish`. `agent_start`, `agent_settled`, `session_start` and
  `session_shutdown` clear it.
- The tool-result and turn-end paths behave as before.

## Fails before

The main session's runs (protocol step 4, D-146 (7)), round 1:
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-213.gate` → exit 0, 4073 / 4073, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-213.fails` → exit 0. It ran the 2
  changed test files, `test/hook/group-peer.test.ts` and `test/hook/steering.test.ts`, with the code of `HEAD`
  (`c220ccd5`): 46 tests, 43 pass, 3 fail, the same three as below: "a steer given while a team job's run is held at
  its end reaches its model in the next turn, while a worker of its team still runs" (10277 ms), "a team job's entries
  pending when its completed run reaches its end go as steers in their order, and the hook returns nothing" and "a
  team job's entry written while its run's end is held goes as a steer at the timer's next sweep, with its log line".

The implementer's run at the working tree before the code change, with the new tests written and `hook/steering.ts` as
at `HEAD`:

`node --test test/hook/steering.test.ts test/hook/group-peer.test.ts` → exit 1: 46 tests, 43 pass, 3 fail:

- "a steer given while a team job's run is held at its end reaches its model in the next turn, while a worker of its
  team still runs" (10572 ms): `AssertionError [ERR_ASSERTION]: the held run took one more turn: ` with
  `actual: false`, `expected: true`. The steer stayed in the inbox, nothing entered Pi's queue, and the hold went on
  until the test's 10 s bound.
- "a team job's entries pending when its completed run reaches its end go as steers in their order, and the hook
  returns nothing": `actual: { returned: undefined, sent: [], delivered: [], inbox: [ '0001', '0002' ] }`, against
  `sent` with the two steers, `delivered: [ '0001', '0002' ]`, `inbox: []`.
- "a team job's entry written while its run's end is held goes as a steer at the timer's next sweep, with its log
  line": `actual: { sent: [], delivered: [], inbox: [ '0001' ], log: [] }`, against one steer, `delivered:
  [ '0001' ]`, `inbox: []`, `log: [ 'steered: fix the test first' ]`.

The other 6 new tests check what the hook must not send: after `agent_start` or `agent_settled`, in a worker's or
ordinary job, after `finish`, after an `error` or `aborted` run. At `HEAD` they pass, because nothing was sent then.
They fail against an implementation that sets or keeps the held mark in those cases.

## Deviations from the ticket

None that changes the ticket's behaviour. Three choices within it:

1. The `agent_before_settle`, `agent_start` and `agent_settled` handlers register only in a session whose hook set
   holds `group-peer`, and the handler also checks the record's role `team`. A held end exists only where the group
   hook loads. An ordinary job or a research run therefore gets no boundary handler, Pi's end of a run stays as it was
   (`hasHandlers("agent_before_settle")` stays false there), and the fake engine records no new event for those jobs.
   This is "Any other job … as today" (Change 1, AC-4).
2. A `finish` call marks the rest of the session, not only its own turn. After `finish`, the model can answer once
   more with no tool call, and that turn would be the run's last. A per-turn flag would then hold the end and send a
   steer to a job that has ended, which is against R-149 Decision 3's reason ("the job ended"). An error result of
   `finish` sets the mark too (review round 1, note 1): in Pi 1.5.1 such a result reaches the hook only when
   `finish`'s `execute` throws, a `BAD_DATA` of the adapter's guards, since a call refused before execution skips
   `afterToolCall`, which emits `tool_result` (`review.md`); a steer to such a job then waits as at `HEAD`.
3. The factory's local variables became one state object, and the tool-result handler moved to its own function.
   Without that, the factory was 95 lines, over Biome's limit of 70 (T-27). Behaviour is unchanged. AC-1 and the
   existing steering tests and stories pass.

## Unmeasured

- `unmeasured`: the real Pi 1.5.1 and bridge side, seat step 8.1 (T-28 (5); out of scope here). This covers whether
  the steer queued during a held end reaches the model in the turn Pi then runs, and whether Pi refuses it silently
  (`emitError`, Risk). No metric of `plan.md` → `## Measurement` covers it.

## Open points

- Risk 1 holds as the ticket says. A steer handed over at a team job's run end, when no worker runs and no batch waits,
  starts one more turn. `sendUserMessage` queues it a few microtasks after the steering handler returns. The group
  hook's handler, which Pi awaits next, does file reads before its first `givesWay`, so the steer is in Pi's queue by
  then. This is reasoned from the code at `agent-session.js:1695-1760` and `:1879-1889` and is not tested on the real
  engine: seat step 8.1.
- The fake-engine story waits up to 30 s for the run's end and up to 10 s for the steered turn (`within`). At `HEAD` it
  fails after the 10 s bound.
