<!-- PL: Wynik R-221 (15.12, szkic implementera): hold na końcu tury joba zespołu podaje w wiadomości
`limen-group-delivery` tylko linie cyklu życia i ustalenia koordynatora oraz nowe pole `findingsForToolResult` z liczbą
czekających ustaleń zespołów i workerów, które zostają w kolejce do następnego wyniku narzędzia. Wiadomość z samą liczbą
pada tylko wtedy, gdy czeka ustalenie, którego hold tej sesji jeszcze nie policzył (pułapka 1), a ustalenia
nieprzeczytane przez job trafiają do wyniku jego rundy, poza rundą finałową (Decyzja 2; pułapka 2). Bramka sesji
głównej zielona (4289/4289), recenzja PASS w rundzie 1 z czterema uwagami. Stan: zamknięty 15.12. -->

# R-221 outcome

## What was done

1. **Tests first** (Change 1), written and run on the unchanged tree before any code changed (see Failing before the
   change).
   - `test/hook/group-peer.test.ts`:
     - The hold gives the lifecycle line and the coordinator's finding, and `findingsForToolResult` 2 for a finding of
       another team and one of a worker of its own team, with neither finding's text in the message.
     - The findings the hold counted stay `queued` with no token, and the team job's next tool result carries them
       whole.
     - With only another team's finding waiting and no worker running, the hold gives one count-only message (`events`
       empty, `findingsForToolResult` 1) with `continue: true`.
     - Trap 1: at the run's next end, with the same finding waiting and nothing new, the hold gives nothing and the
       finding stays `queued` with no token.
     - A finding shared after the count gives one more count-only message, counting both (2).
     - R-207 OP 4 (Decision 3 (1)): the test "the hold waits for a worker of its team that ends while it holds …"
       counts the hold's calls to `hasPendingMessages()`, which `givesWay` makes once per look. It writes the worker's
       `done` only on the second call, racing that against the handler's promise, so it cannot hang.
     - Changed because the hold no longer gives a peer's finding (see Deviations 2): three existing tests now use the
       coordinator's finding.
   - `test/job/group-events.test.ts`:
     - A hold's delivery (`acceptBatch(…, "hold")`) is the header and one JSON line, with the coordinator's finding
       alone in `events` and `findingsForToolResult: 1` for a worker's finding.
     - `unreadFindings` of a continued team job returns only the findings that reach it and that neither it nor the
       job it continues processed. A finding delivered twice and not processed is included, and so is the
       coordinator's. A finding processed by the parent, one processed by the job itself, the parent's own finding, a
       lifecycle line and a finding aimed at another team are left out.
   - `test/job/group-rounds.test.ts`:
     - Trap 2: in a round that is not the final one, team-1's job did not read team-2's finding. Team-1's round result
       is its final message, then `Findings team-1's job did not read (1), each team, job and text a JSON string:` and
       the finding's line as `findingLines` writes it. Team-2 read team-1's finding, and its round result is its final
       message alone.
     - Decision 2: the final round's result is the final job's message alone, even though the final job left a finding
       in a divergence's form (`D-2: open: …`) unread.
2. **`src/job/group-events.ts`** (Change 2):
   - `acceptBatch` gains `scope: BatchScope` (`"tool-result"`, the default, or `"hold"`). A hold's batch leases only
     lifecycle events and findings whose author is `COORDINATOR_RECIPIENT`, within the same bounds. It counts the
     eligible findings of teams and workers, gives their ids in `EventBatch.waiting`, and leaves them `queued` with no
     token. When only those wait, the batch has no events and only the count.
   - The hold's text gains `"findingsForToolResult":N` after `omitted`. A tool result's batch and text are unchanged,
     and its `waiting` is empty.
   - `holdPending(identity)` is the lock-free read for the hold (Decision 3 (4)). It says whether a lifecycle change
     that no sweep shared yet, or an eligible held event, may wait, and gives the ids of the eligible findings of teams
     and workers.
   - `unreadFindings(identity)` is the round result's read (Decision 3 (3)).
   - `reaches`, `heldKind` and `memberFinding` are small local predicates that `eligibleEvents` and the new functions
     share.
   - `batchPending` is now module-local, since only `acceptBatch` reads it.
3. **`hook/group-peer.ts`** (Change 3):
   - The session keeps a `counted` set of finding ids next to its leases.
   - Each look of `heldBatch` reads `holdPending` without the lock. It takes the lock (`acceptBatch(…, "skip",
     "hold")`) only when a held event or a finding missing from `counted` waits.
   - It returns a batch that has events, or a count-only batch only when one of its waiting findings is uncounted.
   - It keeps holding while a worker of its team runs or something it would give waits, and returns nothing otherwise.
   - When it gives a batch, the handler adds the batch's `waiting` ids to `counted`, and leases the batch only when it
     has events. A count-only message has a token in its header but no receipt.
4. **`src/job/group-rounds.ts`** (Change 4, Decision 2):
   - `saveRoundResults` appends `unreadLines` to every round's result except the final round's.
   - `unreadLines` gives Limen's line with the count, then one `findingLine` per unread finding.
   - `findingLine` is now the one line form for both the group's result (`findingLines`) and the round results.
5. **`docs/groups.md`** (Change 5):
   - The hold's paragraphs say what the hold's message holds, that findings of teams and workers reach a team's job
     only in a tool result, and when a count-only message comes and when it does not.
   - They say that unread findings go into the team's round result, the final round's excepted, and that a count marks
     nothing.
   - **Delivery evidence** says which events each delivery takes, and describes `findingsForToolResult` and an empty
     `events` list.

## Proof

Run from the repository root on the working tree, `HEAD` `88e210e3`. Per D-161 (a), the full gate is the main
session's to run.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/hook/group-peer.test.ts test/job/group-events.test.ts test/job/group-rounds.test.ts` (AC-1) | 0 | 41 tests, 41 pass |
| `node --test test/s8-groups.test.ts test/structure.test.ts` (AC-2) | 0 | 109 tests, 109 pass |
| `npx tsc --noEmit` (AC-3) | 0 | no output |
| `npx biome check --error-on-warnings hook/group-peer.ts src/job/group-events.ts src/job/group-rounds.ts test/hook/group-peer.test.ts` (AC-4) | 0 | 4 files, no fixes |
| `npx biome check --error-on-warnings test/job/group-events.test.ts test/job/group-rounds.test.ts` | 0 | 2 files, no fixes |
| `npx biome check --error-on-warnings .` | 0 | 522 files, no fixes |
| `node --test test/cli/group.test.ts test/group-extensions.test.ts test/hook/steering.test.ts test/job/group-packet.test.ts test/project/project-wake.test.ts test/runtime/hook-set.test.ts test/limit-registry.test.ts` (the other tests of the changed modules, and the limit registry's `enforcedAt: acceptBatch`) | 0 | 177 tests, 177 pass |
| `node --test test/references.test.ts test/registry.test.ts test/templates.test.ts test/help.test.ts` (comment references and docs scans) | 0 | 73 tests, 73 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

AC-5 (judgment, with its last clause as Decision 2 reads it):
- No text a team or a worker wrote reaches a team job outside a tool result. The hold's batch takes only `lifecycle`
  events, whose text Limen writes (`sweepLifecycle`), and findings whose author is `coordinator`. A finding of a team
  or a worker appears in the hold's message only as a number. The tool result's batch is unchanged.
- No count-only turn repeats without a new finding. A count-only message needs a waiting finding that `counted` lacks,
  and every message of the hold adds its waiting ids to `counted` (tests 4 and 5 above).
- A finding a job did not read is in its round's result for every round but the final one. For the final round it is
  in the group's result, which lists every finding the teams shared (`findingLines`, unchanged).

## Failing before the change

All new and changed tests were written first and run on the unchanged tree (`HEAD` `88e210e3`). `<repo>` stands for
the repository.

```
$ node --test test/hook/group-peer.test.ts test/job/group-events.test.ts test/job/group-rounds.test.ts   # exit 1
ℹ tests 36  ℹ pass 29  ℹ fail 7

✖ the hold gives the lifecycle line and the coordinator's finding, and counts the 2 findings of another team and of a worker of its team without their text
    events: [ 'finding: coordinator checkpoint', + 'finding: team two finding', + 'finding: worker finding',
              'lifecycle: worker team-1-worker: state running' ]
    + findingText: true, + findingsForToolResult: undefined   - findingText: false, - findingsForToolResult: 2
✖ the findings the hold counted stay queued with no lease, and the team job's next tool result carries them whole
    AssertionError [ERR_ASSERTION]: the hook gave no patch: undefined
✖ with only a finding of another team waiting and no worker running, the hold gives one count-only message with one more turn
    actual: [ true, 1, [ { author: 'team-2', job: 'team-2-coordinator', kind: 'finding', length: 16, text: 'team two finding' } ], undefined, true ]
    expected: [ true, 1, [], 1, false ]
✖ at the run's next end with the same finding waiting and nothing new, the hold gives nothing, and the finding stays queued
    actual: [ undefined, 'queued', '748290fe-4692-4f94-a6d6-2b62781454f9' ]   expected: [ undefined, 'queued', undefined ]
✖ a finding shared after the hold's count gives one more count-only message at the run's next end, counting both
    actual: [ true, [ { …, text: 'team two second finding' } ], undefined ]   expected: [ true, [], 2 ]
✖ test/job/group-events.test.ts
    SyntaxError: The requested module '../../src/job/group-events.ts' does not provide an export named 'unreadFindings'
✖ the round result of a team job that did not read a finding holds its final message, then Limen's line with their count and one line per finding
    actual: [ 'D-1: resolved: npm test passes\n', 'D-1: resolved: npm test passes\n' ]
    expected: [ "D-1: resolved: npm test passes\nFindings team-1's job did not read (1), each team, job and text a JSON string:\n- \"team-2\" (\"2026-12-09-f012-team-2-5e6f7a8b\"): \"the lexer\\nskips tabs\"\n", 'D-1: resolved: npm test passes\n' ]
```

The second test fails because at `HEAD` the hold leased both findings, so the tool result's batch had none. The
fourth fails because at `HEAD` the hold leased the finding (its receipt has a token).

Two tests pass at `HEAD` by design and guard a mechanism:
- The R-207 OP 4 test (Decision 3 (1)): `88e210e3`'s hold already loops. Run with the loop removed, it fails. The run
  replaced the loop's `await delay(HOLD_POLL_MS);` with `return undefined;` (line 229 of the changed hook), then put
  the hook back from a copy, byte for byte (`cmp`):

  ```
  $ node --test --test-name-pattern="the hold waits for a worker of its team that ends while it holds" test/hook/group-peer.test.ts   # exit 1
  ✖ the hold waits for a worker of its team that ends while it holds, and returns the batch of the worker's end
    AssertionError [ERR_ASSERTION]: The input did not match the regular expression /worker team-1-worker: state done/. Input:
    ''
  ℹ tests 1  ℹ pass 0  ℹ fail 1
  ```
- "the final round's result is the final job's message alone, though the final job did not read a finding"
  (Decision 2). It guards against option (c), adding the findings to the final round's result.

## Deviations from the ticket

1. **The final round's result keeps the final message alone**, as `ticket.md` → Decision 2 settles it, and AC-5's
   last clause is read as that decision reads it.
2. **Three existing tests now share the coordinator's finding instead of a peer's**:
   - "the hold returns the team job's pending batch as one hidden limen-group-delivery message with continue while a
     worker of its team runs";
   - "a batch the hold gave is marked processed once the team job's next turn answers it";
   - "a batch the hold gave is released when the session ends before the team job's next turn reads it".

   A peer's finding no longer comes in the hold's message, so it was no longer the batch these tests check. Their
   mechanism is unchanged.
3. **The shape of Change 2's API**:
   - `acceptBatch` takes a scope, so the delivery bounds stay where the limit registry names them (`enforcedAt:
     acceptBatch`).
   - `EventBatch` gains `waiting`, which is empty in a tool result's batch.
   - The lock-free read is `holdPending`.
   - `batchPending` is no longer exported.
4. **Change 1's group-events part has two tests**: the hold's JSON, and the definition of unread. The group-rounds
   part also pins Decision 2.

## Unmeasured

- The real Pi under the bridge: whether a team model given a count-only message calls a tool and so reads the
  findings. This is model and engine behaviour, checked at seat step 9.2 (`plan.md` → `## Deployment`). No metric of
  `plan.md` → `## Measurement` names it, so it is unmeasured, with no M-NN.

## Open points

1. No template sentence tells a team's model what `findingsForToolResult` means. The field's name says where the
   findings come from (z. 11), and T-09 sets a prompt sentence last. The round result carries unread findings, so if
   the model does not call a tool, nothing is lost.
2. While only counted findings wait and a worker of the team runs, each look of the hold reads lock-free (the run, the
   members' records, the events and the receipts) and takes the cabinet's lock only for a held event or a new
   finding. The reads cost about what `batchPending`'s did before.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-221.fails`
(2026-12-15) → exit 0: "test/hook/group-peer.test.ts, test/job/group-events.test.ts, test/job/group-rounds.test.ts
fail at HEAD (exit 1)"; at `88e210e3` 36 tests, 29 pass, 7 fail: the five hold tests (the lifecycle line and the
coordinator's finding with the count; the counted findings queued with no lease; the count-only message; no second
count-only turn; a count again after a new finding), the round result with its unread findings, and
`test/job/group-events.test.ts` on its import (`unreadFindings`). The R-207 OP 4 test and the guard of Decision 2 pass
at HEAD by design (Decision 3 (1)). Its gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-221.gate` → exit 0 (4289/4289, tools 872/872).

## Review

Round 1: PASS with four notes (`review.md`): note 1, two line ranges of the ticket's Pi quotes, fixed by the main
session in `ticket.md`; notes 2–4 unchanged, with their reasons.

## Measurement

unmeasured (`plan.md` → `## Measurement`: M-02): whether a real team job under the bridge reads its peers' findings
in a tool result after a count, and the hold's lines and count, are seat step 9.2's (`ticket.md` → Risk).
