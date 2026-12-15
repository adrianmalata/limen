<!-- PL: Wynik R-220 (15.12, szkic implementera): po kompakcji członek grupy i przebieg badawczy dostają ponownie stały
tekst zadania z pliku `fixed.md` w folderze joba, który zapisuje kod budujący zadanie (spawn członka: cały pakiet;
kontynuacja rundy: miejsce członka i cały `roundPrompt`; kontynuacja workera: plik rodzica; przebieg badawczy:
preambuła, u sędziego z regułą syntezy). Nowy hook `fixed-text` wysyła go jako ukrytą wiadomość `limen-fixed-text`
z opcjami z jednej funkcji `compactionResend`, której używa też `communication`. Runda 2 (Decyzja 3): hook czyta
`fixed.md` raz, w swojej fabryce przy starcie sesji, i po kompakcji wysyła tamten tekst, więc tekst zapisany przez
sesję w jej folderze nie wraca jako wiadomość Limena; nowy test przez fałszywy silnik padał przed poprawką. Testy
zakresu, `tsc`, Biome i `check.mjs` przechodzą, bramka zielona. Stan: zamknięty, recenzja PASS w obu rundach. -->

# R-220 outcome

## What was done

1. **Tests first** (Change 1), written and run on the unchanged tree before any code changed (see Failing before the
   change).
   - `test/hook/fixed-text.test.ts` (new), the hook's own:
     - through the fake engine, with the real hook entry and a job folder whose `fixed.md` holds a packet: after a
       `compact threshold` in the task's run the transcript holds one hidden `limen-fixed-text` message with the file's
       text after the compaction entry, and a later call's model view holds that text as a message of its own;
     - E-13 on a fake `pi`: `{ triggerTurn: false }` between `agent_end` and `agent_settled`; no options after the run
       settled (a manual `/compact`) and after an `agent_end` that Pi retries (`willRetry: true`);
     - nothing sent when the compacted context still holds a `limen-fixed-text` message, and nothing when the job
       folder holds no `fixed.md`;
     - `FIXED_TEXT_UNREADABLE`: a `fixed.md` that is a folder fails the handler, naming the file, and sends nothing (round 1; since round 2 the hook's load fails, see Round 2);
     - outside a job the hook registers no handler;
     - T-25 (2): `hook/fixed-text.ts` and `hook/communication.ts` both import `compactionResend` from
       `src/runtime/compaction.ts`.
   - `test/s8-groups.test.ts`: a fourth group, `F004-compact`, one team with one worker, rounds `draft,final`. The
     team's approach note, which every member's packet holds and the fake engine runs, spawns the worker and then
     compacts the session in the task's run, so the worker, whose spawn there refuses, compacts too.
     - The team's draft job: its `fixed.md` is its packet (the task starts with it, then the coordinator's line), it
       starts with the contract and ends with the round line, and the model's view after the compaction holds it.
     - The worker: its task is its `fixed.md` and its own task; the file holds no round line; the view holds it.
     - The final round's continuation: its `fixed.md` is the draft's place (its packet before `Round 1 of 2`), a blank
       line and its whole task, the synthesis rule included.
   - `test/research/engine-run.test.ts`: a researcher's and a judge's run whose question compacts the session; the job
     folder's `fixed.md` is the researcher's preamble, and the judge's preamble and the synthesis rule, and the model's
     view after the compaction holds it.
   - `test/job/group-packet.test.ts`: a team's first packet is its place (`memberPlace`), a blank line and its round;
     a worker's is its place alone; neither place holds a round line.
   - `test/job/continuation.test.ts` (Deviation 1): a continuation carries its parent's `fixed.md` byte for byte, and
     none when its parent holds none; a continuation whose caller gives a fixed text holds that text instead.
   - `test/runtime/hook-set.test.ts`: the sets of Change 4.
   - `test/plant.ts`: `viewedAlone(dir, text)`, whether a call of the fake engine gave the model `text` as a user
     record of its own, or at its end after a blank line, where the bridge joins it to the request it sends again
     after a compaction in a run (E-13).
2. **`src/runtime/compaction.ts`** (new; Change 2 and Change 3): `FIXED_FILE` (`fixed.md`), and
   `compactionResend(pi)`, the one choice of the send's options after a compaction (E-13, D-114 (1)) with the
   `agent_start`, `agent_end` and `agent_settled` handlers that keep its window, moved out of `deliverContext`.
3. **`hook/communication.ts`**: `deliverContext` sends the context message again through `compactionResend`; its own
   window and the three handlers are gone. `test/hook/communication.test.ts` passes as it is.
4. **`hook/fixed-text.ts`** and **`hook/entry/fixed-text-entry.ts`** (new; Change 3). Outside a job it registers
   nothing. On `session_compact` it reads `fixed.md` of its job's folder (round 1; since round 2 it reads the file once, at its load, see Round 2) (`LIMEN_CONTEXT_ROOT`, `LIMEN_JOB_ID`); a
   missing file (`missingPath`) sends nothing; any other read error throws `FIXED_TEXT_UNREADABLE` with the file's path,
   which Pi reports (T-01). It sends nothing when the compacted context holds a `limen-fixed-text` message, else
   `{ customType: "limen-fixed-text", content, display: false }` through `compactionResend`. It asks for no hook set,
   since `ownHooks` cannot tell a research run from a job.
5. **`src/runtime/hook-set.ts`** (Change 4): a member's set ends with `group-peer`, `fixed-text`; a research run's is
   `steering`, `rate-limit`, `fixed-text`. `fixed-text` loads after `communication`, so after a compaction the context
   message comes first. The module comment says why.
6. **The fixed text, written with the task from the same functions** (Change 2):
   - `src/job/group-packet.ts`: `memberPlace(run, team, role)` is the packet without its round; `memberPacket` is that
     place, and for a team's first job a blank line and its round (`roundInstruction`, `roundEnd`). Its output is
     unchanged.
   - `src/job/spawning.ts`: `createSpawn` builds the packet once; `jobTaskBody` puts it before the task, and
     `createSpawnedJob` gives it to `createJob` as `fixed`.
   - `src/job/creation.ts`: `NewJob.fixed`, written as `fixed.md` in the creation folder, in the same rename as the
     record.
   - `src/job/group-rounds.ts`: `startRound` builds `roundPrompt` once and gives the continuation `fixed`:
     `memberPlace(run, team, TEAM_ROLE)`, a blank line and that prompt.
   - `src/job/continuation.ts`: `ContinueRequest.fixed`, which only the round driver gives; any other continuation
     carries its parent's `fixed.md` byte for byte (`carriedFixed`), none when the parent holds none (Deviation 1).
   - `src/research/engine-run.ts`: `jobFolder` builds the part before the question once, the preamble and for the judge
     the synthesis rule, writes the task from it and writes it as `fixed.md` (mode 0600).
   - Every other job gets no `fixed.md`.
7. **`docs/`** (Change 5): `docs/seat/README.md` → Research named the run's hooks `steering` and `rate-limit`, which
   is false now; it names `fixed-text`, `fixed.md` beside the task, and that the role text comes back after a
   compaction while the question and the reports do not. `docs/setup.md` → Hooks and `docs/jobs.md` → The job record
   say what a session holds after a compaction (Deviation 4).

## Proof

Run from the repository root on the working tree, `HEAD` `03820d53`. Per D-161 (a) the full gate is the main
session's.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/hook/fixed-text.test.ts test/hook/communication.test.ts test/hook/entry.test.ts` (AC-1) | 0 | 129 tests, 129 pass |
| `node --test test/job/group-packet.test.ts test/job/group-rounds.test.ts test/research/engine-run.test.ts test/s8-groups.test.ts` (AC-2) | 0 | 53 tests, 53 pass |
| `node --test test/structure.test.ts test/templates.test.ts test/fake-engine.test.ts` (AC-3) | 0 | 143 tests, 143 pass |
| `npx tsc --noEmit` (AC-4) | 0 | no output |
| `npx biome check --error-on-warnings hook src/runtime/hook-set.ts src/job/spawning.ts src/job/group-packet.ts src/job/group-rounds.ts src/research/engine-run.ts` (AC-5) | 0 | 23 files, no fixes |
| `npx biome check --error-on-warnings .` | 0 | 522 files, no fixes |
| `node --test test/runtime/hook-set.test.ts test/job/continuation.test.ts test/runtime/pi-api.test.ts test/job/creation.test.ts test/job/spawning.test.ts` (the other tests of the changed modules) | 0 | 87 tests, 87 pass |
| `node --test --test-concurrency=4 test/cli/group.test.ts test/cli/continue.test.ts test/cli/spawn.test.ts` (the commands whose jobs now get `fixed.md`) | 0 | 252 tests, 252 pass |
| `node --test test/references.test.ts test/boundary.test.ts` (the comment-reference scan over the new comments) | 0 | 46 tests, 46 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

AC-6 (judgment):
- A group member's session gets again what its task holds of Limen's: a spawned member its packet (`fixed.md` is the
  string `memberPacket` gave the task), a round's continuation its member's place and its whole `roundPrompt`, the
  synthesis rule included in `final` (both from the strings the task took), a continued worker its parent's file. A
  research run gets its preamble, the judge's with the synthesis rule, from the one string the task starts with. The
  question, a run's inputs and a coordinator's task text are no part of it.
- The text comes from the file the task's builder wrote (`fixed.md`, z. 4), and the send's options from
  `compactionResend`, the one function both hooks call.
- No other session changes: a non-member job, a coordinator and every other set load no new hook; the context
  message's sends are unchanged (`test/hook/communication.test.ts` as it was).

## Failing before the change

All new and changed tests were written first and run on the unchanged tree (`HEAD` `03820d53`); `<repo>` is the
repository and `<tmp>` the OS temporary folder:

```
$ node --test test/hook/fixed-text.test.ts                                  # exit 1
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<repo>/hook/fixed-text.ts' imported from
<repo>/test/hook/fixed-text.test.ts
ℹ tests 1  ℹ pass 0  ℹ fail 1

$ node --test test/runtime/hook-set.test.ts                                 # exit 1
✖ a job gets finish, steering, communication and rate-limit, and group-peer and fixed-text only as a group's member
✖ a research run gets steering, rate-limit and fixed-text, each but fixed-text in a job's set too, and nothing else
ℹ tests 5  ℹ pass 3  ℹ fail 2

$ node --test test/job/group-packet.test.ts                                 # exit 1
SyntaxError: The requested module '../../src/job/group-packet.ts' does not provide an export named 'memberPlace'
ℹ tests 1  ℹ pass 0  ℹ fail 1

$ node --test --test-name-pattern='R-220' test/research/engine-run.test.ts test/job/continuation.test.ts   # exit 1
✖ R-220: a continuation is created with its parent's fixed.md byte for byte, and with none when its parent holds none
    actual: [ null, null ], expected: [ null, <Buffer 23 20 47 72 6f 75 70 …> ]
✖ R-220: a continuation whose caller gives a fixed text holds that text in its fixed.md, not its parent's
    actual: undefined, expected: 'The place.\n\nRound 2 of 2: final.'
✖ R-220: a researcher's run whose session compacts gets the researcher's preamble again, which its job folder's fixed.md holds
    Error: ENOENT: no such file or directory, open '<tmp>/…/.limen/jobs/2026-12-15-researcher-c58ebd2b/fixed.md'
✖ R-220: a judge's run whose session compacts gets the judge's preamble and the synthesis rule again, and no report
    Error: ENOENT: no such file or directory, open '<tmp>/…/.limen/jobs/2026-12-15-judge-42f80dfa/fixed.md'
ℹ tests 4  ℹ pass 0  ℹ fail 4

$ node --test --test-name-pattern='R-220' test/s8-groups.test.ts           # exit 1
✖ R-220: after a compaction a team's job gets its packet again, the group contract, its place and its round, as its fixed.md holds it
    Error: ENOENT: no such file or directory, open '<tmp>/…/.limen/jobs/2026-12-15-f004-team-1-fake-1-draft-c64af447/fixed.md'
✖ R-220: after a compaction a group's worker gets its contract and place again, and no round
    Error: ENOENT: no such file or directory, open '<tmp>/…/.limen/jobs/2026-12-15-say-worker-done-worker-55e1f59f/fixed.md'
✖ R-220: the final round's continuation keeps its member's place and its whole task, the synthesis rule included, as its fixed text
    Error: ENOENT: no such file or directory, open '<tmp>/…/.limen/jobs/2026-12-15-f004-team-1-fake-1-draft-c64af447/fixed.md'
ℹ tests 3  ℹ pass 0  ℹ fail 3
```

In the s8 run the group's three jobs had ended `done` before the first read: the tests fail only because no
`fixed.md` exists.

## Deviations from the ticket

1. **A continuation carries its parent's `fixed.md`.** Change 2 names the spawn, the round's continuation and the
   research run. A worker of a group continued with `limen continue` is a group member's job whose session copies its
   parent's transcript, so it holds the parent's packet in its task, and a compaction removes it; it carries the
   parent's file byte for byte, as it carries `context.md` (A-079). A parent with none (every job but a member) gives
   none, so "every other job: no `fixed.md`" holds. `src/job/continuation.ts` and `src/job/creation.ts` change for
   it and for the round's file, which the round driver hands through `ContinueRequest.fixed`.
2. **The module of Change 3's one function.** `compactionResend` and `FIXED_FILE` live in a new
   `src/runtime/compaction.ts`, named after what both serve (what a session gets again after a compaction); the
   function also takes the three window handlers, so neither hook keeps its own window.
3. **An unreadable `fixed.md` is a typed error**, `FIXED_TEXT_UNREADABLE` (class `environment`) with the file's path,
   since Node's `EISDIR` names no path (T-01, z. 12).
4. **Docs.** Besides the one false sentence (`docs/seat/README.md`, the research run's hooks), `docs/setup.md` →
   Hooks gains the sentences on `fixed-text` and `limen-fixed-text`, and `docs/jobs.md` names `fixed.md` among a job
   folder's files; `docs/groups.md` is unchanged.
5. **The round's continuation is checked by its file.** The fake engine runs only its task's words, and a round's
   task is Limen's `roundPrompt`, with no word of its script, so no compaction runs in a continuation's session. Its
   `fixed.md` is checked against its task, and the hook's delivery of a job folder's file is the fake-engine test of
   `test/hook/fixed-text.test.ts` and the team's and the worker's tests.
6. **Tests beyond Change 1's list**: `test/job/continuation.test.ts` for Deviation 1 (its first test now calls the
   shared `plainShell`), and the helper `viewedAlone` in `test/plant.ts`.

## Unmeasured

- Whether the bridge carries `limen-fixed-text` into the resumed Claude Code session for every trigger (a manual
  `/compact`, a threshold and an overflow, in a run and after one) is engine-side: seat step 9.2 (`plan.md` →
  `## Deployment`). No metric of `plan.md` → `## Measurement` names it: unmeasured, no M-NN.

## Open points

1. Closed in round 2 (Decision 3). The hook read `fixed.md` at each compaction, as Change 3 said, from a folder the job's account can write (a
   research run's work folder is the engine's own), so a session could change the text it gets back. The
   communication hook reads `context.md` once, at the session's start, and keeps the bytes; reading `fixed.md` once in
   the factory would freeze it the same way. Not done: the ticket names the read on `session_compact`.
2. After a compaction inside a run the bridge also sends the run's pending request again (E-13); in the fake view of a
   research run the preamble then reaches the model twice, the task's and the fixed text's. Seat step 9.2 shows what
   the real bridge does.

## Round 2 (Decision 3)

### What was done

1. **Test first**, in `test/hook/fixed-text.test.ts`, written and run before the fix (see Failing before the fix):
   "R-220: a session that writes its job folder's fixed.md before a compaction gets the text of its start again".
   Through the fake engine with the real hook entry (T-31): the job folder's `fixed.md` holds the packet, the task's
   run makes a `write` tool call on `.limen/jobs/<id>/fixed.md` (the fake writes `fake write\n` there, as a session
   that writes its own folder), then compacts; the test asserts that the file holds the session's text and that the
   one `limen-fixed-text` message after the compaction holds the packet. The fake-engine run of the first test moved
   into a helper, `runFake`, that both tests call.
2. **`hook/fixed-text.ts`**: the factory reads `fixed.md` once, when Pi loads the hook at the session's start, before
   any run, and the `session_compact` handler sends that text, never the file's later version (Decision 3, V-5,
   A-008). Decision 3 leaves the moment to the factory or `session_start`; the factory is taken, since no event of the
   session, a tool call included, can come before it, and the hook then needs no state shared between two handlers.
   What follows from it:
   - a job folder with no `fixed.md` at the start gets no handler at all (before: a handler that found no file at each
     compaction); a file written later is never read;
   - a `fixed.md` that does not read throws `FIXED_TEXT_UNREADABLE` from the factory. Pi 1.5.1 reports a factory's
     error as the startup diagnostic `Failed to load extension "<path>": <message>`, and in print mode, which Limen
     runs (E-17), exits 1 before the session's first run (`dist/main.js` lines 704-707, 765 and 798-806 of the vendored
     copy; read, not run). Before, the compaction's handler failed, Pi reported it as an extension error, and the run
     went on.
   The module's comment says when it reads and why.
3. **The two unit tests whose read moment changed**: the missing file ("a job whose folder holds no fixed.md at its
   session's start gets no handler, so a compaction sends nothing") and the unreadable file ("FIXED_TEXT_UNREADABLE: a
   fixed.md that is a folder at the session's start fails the hook's load, naming the file") now assert at the hook's
   load. Every other test of the file is unchanged and writes `fixed.md` before it loads the hook.
4. **`docs/seat/README.md`** → Research (Change 5): "`fixed-text` sends the text of `fixed.md` again" becomes "sends
   again the text `fixed.md` held at the run's start", since a run's work folder is the engine's own and the hook no
   longer sends what the file holds at the compaction. `docs/setup.md` ("sends it again", the text the task's builder
   wrote) and `docs/jobs.md` stay true and are unchanged.
5. Round 1's Open point 1 is closed by this fix.

### Proof

Run from the repository root on the working tree, `HEAD` `03820d53`, round 1's change in place. Per D-161 (a) the full
gate is the main session's.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/hook/fixed-text.test.ts test/hook/communication.test.ts test/hook/entry.test.ts` (AC-1) | 0 | 130 tests, 130 pass |
| `node --test test/job/group-packet.test.ts test/job/group-rounds.test.ts test/research/engine-run.test.ts test/s8-groups.test.ts` (AC-2) | 0 | 53 tests, 53 pass |
| `node --test test/structure.test.ts test/templates.test.ts test/fake-engine.test.ts` (AC-3) | 0 | 143 tests, 143 pass |
| `npx tsc --noEmit` (AC-4) | 0 | no output |
| `npx biome check --error-on-warnings hook src/runtime/hook-set.ts src/job/spawning.ts src/job/group-packet.ts src/job/group-rounds.ts src/research/engine-run.ts test/hook/fixed-text.test.ts` (AC-5 and the changed test) | 0 | 24 files, no fixes |
| `node --test test/references.test.ts test/boundary.test.ts test/seat/coordinator.test.ts test/runtime/hook-set.test.ts` (the comment scan, the docs of the seat, the sets) | 0 | 94 tests, 94 pass |
| `node --test test/runtime/pi-api.test.ts test/runtime/start-times.test.ts` (`recorded` and `markHookStart`) | 0 | 60 tests, 60 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

### Failing before the fix

The new test, written first and run with round 1's hook, which read `fixed.md` at each compaction (`<repo>` is the
repository):

```
$ node --test test/hook/fixed-text.test.ts                                  # exit 1
✖ R-220: a session that writes its job folder's fixed.md before a compaction gets the text of its start again
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    {
      file: 'fake write\n',
      messages: [
        {
  +       content: 'fake write\n',
  -       content: '# Group contract\n' +
  -         '\n' +
  -         'The contract.\n' +
  -         '\n' +
  -         'Group: run-1 · team-1\n' +
  -         '\n' +
  -         'Round 1 of 2: draft. Work alone.',
          display: false
        }
      ],
      status: 0
    }
      at TestContext.<anonymous> (file://<repo>/test/hook/fixed-text.test.ts:137:9)
ℹ tests 10  ℹ pass 9  ℹ fail 1
```

The text the session wrote came back as the hook's hidden message; the other nine tests passed. At `HEAD` the whole
file fails, since `hook/fixed-text.ts` does not exist there.

### Deviations from the ticket

None beyond round 1's. The two unit tests of item 3 changed with the read moment Decision 3 sets, and the docs
sentence of item 4 is Change 5's for this round.

### Unmeasured

- That a real Pi job whose `fixed.md` does not read ends at its start with exit 1 is read from Pi 1.5.1's source
  (item 2), not run; the fake engine, whose extension load is a top-level `await`, also ends with exit 1. No metric of
  `plan.md` → `## Measurement` names it: unmeasured, no M-NN.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-220.fails
test/hook/fixed-text.test.ts test/runtime/hook-set.test.ts test/job/group-packet.test.ts test/job/continuation.test.ts
test/research/engine-run.test.ts test/s8-groups.test.ts` (2026-12-15) → exit 0: "… fail at HEAD (exit 1)"; at
`03820d53` 12 tests, 4 pass, 8 fail (the new hook's file fails on its import). Its gate, `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-220.gate` → exit 0 (4273/4273, tools 872/872).
Round 2's run of the main session, the same command → exit 0, 12 tests, 4 pass, 8 fail; its gate → exit 0
(4274/4274, tools 872/872). Review: PASS in round 1 with five notes (note 1 fixed by Decision 3), PASS in round 2 with
four notes (`review.md`; Decision 4).

## Measurement

unmeasured (`plan.md` → `## Measurement`: M-02): whether the bridge carries `limen-fixed-text` into the resumed
Claude Code session for every trigger, read at seat step 9.2 with `CLAUDE_BRIDGE_DEBUG=1`; the fixed text's size
counts in each role's fixed context, which R-086 budgets (M-13).
