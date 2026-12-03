<!-- PL: Wynik R-149 (szkic implementera, 3.12, przy `cabafe9`): hook sterowania nie wysyła już wpisu ze skrzynki
przy przeglądzie; wpis trafia na koniec najbliższego wyniku narzędzia, po jego własnej treści, a gdy tura kończy się bez
wywołania narzędzia, idzie jako steer, z pominięciem wyniku `finish` oraz tury zakończonej błędem albo przerwaniem
(Decyzje 3 i 4). Rejestr joba, instrukcja koordynatora i dwie strony `docs/` mówią, gdzie korekta się pojawia, adapter
Pi deklaruje `turn_end`, a kontrola 5.14 bloku coordinator czyta najnowszy job ze steerem i przyjmuje korektę w wyniku
narzędzia. Nowe testy padały przed zmianą; dwa testy spoza listy zmiany (s3 i pomocnik `twoRuns` w testach spawn)
zależały od wysyłki steera w bezczynnej sesji i zostały dostosowane; testy zakresu, `tsc`, Biome i `check.mjs`
przechodzą; bramkę, `fails-before` i recenzję robi sesja główna. Stan: szkic. -->

# R-149 outcome

## Done

1. Change 1, `hook/steering.ts`.
   - The sweep no longer sends an entry. The watcher (50 ms after a change of `steer/`) and the 500 ms timer still run
     the sweep. The sweep now only removes an entry a claim shows delivered, moves an entry that is not to be delivered
     to `steer/rejected/` with its log line, and recovers stale claims (`walkInbox` without a hand-over).
   - A `tool_result` handler (`resultWithSteers`) claims every pending entry, in the inbox's order. It returns
     `{ content }`: the result's own parts unchanged, then one text part `<origin prefix> <text>` per entry. It returns
     nothing when no entry was handed over.
     - When the event has `structuredContent`, the handler returns it beside the new content, as
       `hook/communication.ts` does (Decision 4 (4), R-043 Decision 10).
     - The result of `finish` gets no entry, and the entry stays in the inbox (Decision 3).
     - The guard reads the event before any claim, so a refused event drops no entry.
   - A `turn_end` handler (`steerAtTurnEnd`) sends every pending entry with
     `pi.sendUserMessage(sent, { deliverAs: "steer" })`. It does so only when `toolResults` is empty and
     `message.stopReason` is neither `error` nor `aborted` (Decision 4 (2), `ENDING_STOPS`).
     - Pi's loop returns after such a turn and polls no steering queue (`pi-agent-core@1.5.1/dist/agent-loop.js`, lines
       148-158). Pi 1.5.1 runs the extension `turn_end` handlers inside `finishTurn`, which the loop awaits before its
       steering poll (`agent-loop.js:184-191`, `core/agent-session.js:542-588`).
   - Each delivered entry keeps the claim, `accepted`, `delivered/`, the inbox removal and the `steered: …` log line, as
     before (`settle`).
     - The order in `settle` changed in one respect. The hand-over and the write of `accepted` share one `try`, whose
       failure removes the claim and stops the walk.
     - The text is added to the handed-over list right after `accepted`, before the rename to `delivered/`, the inbox
       removal and the log line. If one of those three steps then fails, the claim with `accepted` is recovered as
       delivered (`recoverClaim`, unchanged), and the text still ends the tool result. So no entry ends the content
       without being recorded as delivered, and none is recorded without ending it.
   - The comments say where delivery happens and why: the bridge's tool results, Pi's steering poll, and an entry left
     in the inbox after the last turn's end.
   - The count of `catch {` stays at 7. The sweep's catch moved into `walkInbox`.
   - Lines 1-31 are unchanged, so `seat-check.mjs`'s citation `hook/steering.ts:29-30` holds.
2. Pi's `turn_end` in the adapter (Decision 4 (3), T-32 (1)), in `src/runtime/pi-api.ts`.
   - `PiTurnEndEvent` (`message`, `toolResults`).
   - The `turn_end` entry in `PiEvents` and its guard: `message`, and `toolResults` as a list of messages.
   - An `on("turn_end", PiHandler)` overload.
   - The contract fixture of `test/runtime/pi-contract.test.ts` gained `TurnEndEvent` and its `on` overload. The vendor
     contract against Pi 1.5.1's own types passes (35/35, none skipped).
3. Change 2 and Decision 4 (6): the texts.
   - `templates/registers/job.md:6` is exactly Decision 2's line: 212 bytes against 208.
   - `templates/manual.md:47`: "which arrives between its tool calls" became "which the job reads at the end of its next
     tool result".
   - Both sections' source comments gained `D-207`.
   - `docs/jobs.md:115` says that a running job reads a steer at the end of its next tool result, after the tool's own
     output, or as a message when it made no tool call. It also says that an entry left in the inbox when the job calls
     `finish` stays there, and the wake counts it as never delivered.
   - `docs/commands.md:227` says the same in its sentence.
   - The 16 references in `test/runtime/context-message/` were rewritten with `node --test test/rewrite-references.ts`
     (Decision 4 (5)): 15 job-role references, which change the register line, and `owner-facing-coordinator.md`, which
     changes the manual line. The diff holds exactly these two lines.
4. Change 3, `adrian-rebuild/tools/seat-check.mjs`, block `coordinator`, 5.14.
   - `steered()` takes the newest job by start whose `steer/delivered/` holds a claim (`findLast` over `allJobs`, which
     is sorted oldest first).
   - The check is now named `that job's session holds the correction "Coordinator correction: …" in what the model
     received`. It accepts a `toolResult` or a `user` entry whose text holds `Coordinator correction: `.
   - The citation of the log line moved to `:222-273`, and the Polish summary is updated.
   - `adrian-rebuild/tools/test-seat-check.mjs` takes the new check name in both failing cases (as `CORRECTION_CHECK`),
     and its Polish summary is updated. It adds two tests:
     - "5.14: the checks read the newest steered job, so an older steered job's log line does not pass it". An older
       job of alpha, steered with full evidence, stands beside JOB_DONE, whose log lacks the line.
     - "5.14: a correction at the end of a tool result in the steered job's session passes".
5. Change 4, the tests.
   - `test/hook/steering.test.ts` has 15 tests on a fake `pi` with handlers:
     - the origin prefixes, in order, at the end of a tool result;
     - an entry ends the result after its own text and image part, with no message sent, delivered and logged;
     - the sweep at the session's start sends nothing;
     - two entries pending at a turn's end with no tool call go as two steers, in order, and none before that end;
     - no steer at the end of a turn with tool results;
     - no steer after a turn that stopped for `error` or `aborted` (two tests);
     - no entry in the result of `finish`;
     - the structured content comes back with the content;
     - an entry is delivered once, and a result with nothing pending is left as it is;
     - plain-text and forged entries are rejected, and neither a tool result nor a turn's end carries them;
     - a rejected entry does not hold the next one;
     - an unreadable entry is rejected;
     - a review job's notice takes the tool-result way, and its coordinator entry is rejected;
     - the coordinator-session test is unchanged.
   - `test/s4-steering.test.ts`, on the fake engine:
     - The new test "a steer sent while a worker works reaches its model at the end of its next tool result, with no
       message". Its script is `tool true` / `block` / `tool true`, and the steer is sent during `block`. The model's
       last call views the second tool's record as `["(no output)", "Coordinator correction: one"]` under the bridge
       (T-31 (1)), and the fake records no steer.
     - The two existing steer tests (script `block`, no tool call) no longer wait for each delivery while the job
       blocks. They get both steers at the end of the job's one turn.
   - `test/runtime/pi-api.test.ts` adds "piEvent returns a turn_end with its message and tool results, and refuses one
     whose tool results are no list".
   - `test/runtime/pi-contract.test.ts` adds "the contract fails Pi types whose turn_end lacks toolResults, and names
     the field".

## Proof

Each command was run from the repository root on the final tree. By D-161 (a) the implementer did not run the full
gate.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/hook/steering.test.ts` | 0 | 15 / 15 |
| AC-2 `node --test test/s4-steering.test.ts` | 0 | 9 / 9 |
| AC-3 `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 280 / 280 |
| `node --test test/runtime/pi-api.test.ts` | 0 | 55 / 55 |
| `node --test test/runtime/pi-contract.test.ts` (with the vendor copy) | 0 | 35 / 35, 0 skipped |
| `node --test test/s3-finish-wake.test.ts` | 0 | 9 / 9 |
| `node --test test/runtime/context-message.test.ts` (T-09 budgets included) | 0 | 56 / 56 |
| `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/templates.test.ts test/structure.test.ts test/help.test.ts test/group-extensions.test.ts test/fake-engine.test.ts test/runtime/hook-set.test.ts test/job/finalize.test.ts test/job/wake-text.test.ts test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts test/runtime/bridge-view.test.ts test/hook/communication.test.ts test/hook/group-peer.test.ts test/registry.test.ts` | 0 | 314 / 314 |
| `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/status.test.ts test/cli/init.test.ts test/project/leftovers.test.ts test/runtime/wrapper.test.ts` | 0 | 196 / 196 |
| `npx tsc --noEmit` | 0 | — |
| AC-6 `npx biome check --error-on-warnings .` | 0 | 394 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 38 files |
| AC-6 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| AC-7 `git grep -n -e '"tool_result"' -- hook/steering.ts` | 0 | lines 146, 166 |
| AC-8 `git grep -n -e 'between tool calls' -- templates docs` | 1 | none |

The T-09 sizes with every module on, in ≈tokens (a scratch copy of the budget test), before and after the change:

| Role | Before | After | Budget |
|---|---|---|---|
| worker | 2,802 | 2,803 | 2,804 |
| reviewer | 2,199 | 2,200 | 2,202 |
| judge | 1,449 | 1,450 | 1,451 |
| keeper | 3,061 | 3,062 | 3,063 |
| researcher | 1,466 | 1,467 | 1,468 |
| quality | 1,549 | 1,550 | 1,551 |
| group team | 1,544 | 1,545 | 1,546 |
| coordinator | 11,509 | 11,514 | 11,832 |

AC-4 and AC-5 (`fails-before.mjs` and the gate) are the main session's runs.

## Fails before

The implementer ran each test file with the new tests in place and the source unchanged (`cabafe9`):

- `node --test test/hook/steering.test.ts`: exit 1, tests 15, pass 2, fail 13. Every new or changed delivery test
  fails. The two that pass are the coordinator-session test and the rejection of plain-text and forged entries, which
  the change keeps. For example:

  ```
  ✖ an entry pending when a tool result comes ends that result, after its own text and image, and no message is sent
    + undefined
    - { content: [ { text: 'a', type: 'text' }, { data: 'aGk=', mimeType: 'image/png', type: 'image' },
    -   { text: 'Coordinator correction: fix the test first', type: 'text' } ] }
  ✖ the sweep at the session's start sends no entry: it stays in the inbox
  ✖ no entry goes into the result of finish: the result stays as it is and the entry stays in the inbox
  ```

- `node --test test/s4-steering.test.ts`: exit 1, tests 9, pass 6, fail 3.
  - The new tool-result test fails: the second tool's record is `["(no output)"]`, with no correction.
  - The two steer tests, which no longer wait for each delivery while the job blocks, fail as well. They get one steer
    or none: the sweep's delivery races the job's end, which is the D-207 class.
- `node --test test/runtime/pi-api.test.ts`: exit 1, tests 55, fail 1: the `turn_end` guard test, with `EVENTS[name]
  is not a function`.
- `node --test test/runtime/pi-contract.test.ts`: exit 1, tests 35, fail 1: "the contract fails Pi types whose
  turn_end lacks toolResults, and names the field".
- `node --test adrian-rebuild/tools/test-seat-check.mjs`: exit 1, tests 280, fail 4.
  - The two new 5.14 tests fail. With the older steered job, the log check passed: no FAIL, against the expected
    one. The tool-result correction gave `FAIL 5.14 that job's session holds a user message …: its session holds
    none`.
  - So do the two cases that name the renamed check.

`fails-before.mjs` copies only the changed files under `test/`. So its run covers the hook, s4, spawn, s3, pi-api and
pi-contract files, and the rewritten references, but not `test-seat-check.mjs`.

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-149.fails` → exit 0: at HEAD 19 tests fail in six files, `test/cli/spawn.test.ts` (1:
the spawn's reference context message), `test/hook/steering.test.ts` (13), `test/runtime/pi-api.test.ts` (1),
`test/runtime/pi-contract.test.ts` (1), `test/s3-finish-wake.test.ts` (1: "stop, timeout and a stalled tool each end a
job once and wake its session once; 80% of a timeout steers once") and `test/s4-steering.test.ts` (1 in this run: "a
steer sent while a worker works reaches its model at the end of its next tool result, with no message", where HEAD's
fake engine got the correction as a message and none in the result). The gate on the final tree:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-149.gate` → exit 0, 2584/2584 (808.9 s).

## Deviations from the ticket

1. `test/s3-finish-wake.test.ts`, which `## Change` does not name, changed in one assertion. In "stop, timeout and a
   stalled tool each end a job once and wake its session once; 80% of a timeout steers once", the review job's fake
   script is `block`, which makes no tool call before its 3 s timeout. So the 80 % notice is no longer delivered, and
   the log has no `steered:` line.
   - The assertion now reads the wrapper's entry in that job's inbox: exactly one, the reviewer's `limen-deadline`
     text. That still proves D-121, the text taken from the record's role.
   - The delivery itself is the hook's, tested in `test/hook/steering.test.ts`.
2. `test/cli/spawn.test.ts`, which `## Change` does not name, changed in its helper `twoRuns`. Two tests use it: "A-051:
   each model call of a job's two runs holds its context message once, the bytes of its context.md" and "after compact
   manual the job's next model call holds its context message again, once, after the summary".
   - The helper made a job's second run with `limen steer` while the fake job waited idle before its task's run. It then
     waited for that run's model call. After the change a steer is never sent while the session is idle, so both tests
     timed out at 180 s (`--test-timeout`).
   - The helper now loads a test extension, `again.ts` in the plant's parent folder with mode 0644. Its command
     `again` sends its argument as a user message. The script starts with `/again steered`, which starts the same
     first run while the task waits.
   - The tests' assertions are unchanged, and both pass.
   - The import `registerThisProcess`, now unused, went.
3. Decision 4's points (2)-(6) are carried out as listed there. They are not deviations, but they reach beyond the
   files `## Change` names: `src/runtime/pi-api.ts`, `test/runtime/pi-api.test.ts`,
   `test/runtime/pi-contract.test.ts`, `templates/manual.md` and the 16 references.

## Unmeasured

- Whether the model on the seat acts on a correction at the end of a tool result is `unmeasured` here. It is seat step
  5.14's worker half (`## Deployment`, block `coordinator`) and no M-NN metric. The fake engine shows only what the
  model receives (T-28 (5)).
- The context message's size moved by +1 ≈token per job role and +5 for the coordinator (table above). M-01 and M-13
  are measured by the main session at the stage's close.

## Open points

1. Decision 3's named risk stays. When the model calls `finish` and another tool in one message, Pi runs them in
   parallel (E-19). A pending entry then ends the other tool's result, though the session ends after that turn. The
   hook keeps only `finish`'s own result free of entries.
2. An entry that arrives after the job's last turn ends is never delivered. It stays in the inbox, and the wake counts
   it ("Steers never delivered"). `limen steer` still prints `steered <id> · <n>` when it queues the entry. That line
   is unchanged here and says the entry was queued, not delivered.
3. On the `turn_end` path, an entry can still go twice if `pi.sendUserMessage` succeeds and the write of `accepted`
   then fails. Before the change, the same happened when that write failed after the send. On the tool-result path the
   hand-over cannot fail, so the text ends the content only after `accepted` is written.
4. The new name of the 5.14 check goes into `plan.md` → `## Deployment` (Decision 4 (7), the main session's).
5. R-043's reminders, which the communication hook appends after the steering hook (`src/runtime/hook-set.ts:35`,
   `hook/communication.ts:197`), can follow a correction in the same tool result, so the register's "ends a tool
   result" is not always literal; the correction still comes after the tool's own output (review round 1, note 2).
6. The test "a tool result with no entry pending is left as it is, and an entry delivered once is not delivered again"
   covers two mechanisms (T-29 (3)); R-083, which renames and splits test files, can split it (review round 1, note 3).
7. The test of `test/s3-finish-wake.test.ts` is still named "…; 80% of a timeout steers once", while it now asserts
   that the wrapper's entry stays in the inbox (review round 1, note 4); R-083 renames it.
