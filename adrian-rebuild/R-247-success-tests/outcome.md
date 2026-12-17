<!-- PL: Wynik R-247 (17.12, noc D-274, szkic implementera): dwanaście z trzynastu poleceń listy `WITHOUT_SUCCESS_TEST`
ma test sukcesu `limen <słowa polecenia>: …` w pliku swojego polecenia; odczyty porównują całe wyjście, `picture serve`
całą podaną odpowiedź `/activity.json`, a zmiany sprawdzają kod 0, linię końcową i stan, który zapisały. Lista trzyma
już tylko `github doctor` z powodem i R-253 (Decyzja 3, D-277). Runda 2 (Decyzja 4): test `group share` sprawdza, że
folder zdarzeń grupy ma dokładnie jedno zdarzenie o wypisanym id (padł z drugim zdarzeniem), a żywy proces-zastępca
testów `steer` i `group stop` to jeden pomocnik `liveProcess` w `test/plant.ts`. Stan: zamknięty po rundzie 2 recenzji
(PASS); bramka sesji głównej zielona po obu rundach. -->

# R-247 outcome

## What was done

1. **A success test per command (Change 1).** Twelve commands of the list now have a test named `limen <command
   words>: …` in their command's file. The four of the earlier run (`board`, `show`, `ticket check`, `seat queue`)
   stand as it left them; this run checked them (AC-2 below) and wrote the other eight.
2. **`github doctor` (Change 2, Decisions 1 and 3)**: no test here; R-253 gives it its seat and its success test.
3. **`picture serve` (Change 3, Decision 2)**: its test starts the command, reads its served answer whole and stops it
   (below).
4. **The list (Change 4, Decision 3)**: `WITHOUT_SUCCESS_TEST` (`test/registry.test.ts:779-785`) is `["github doctor"]`;
   its comment gives the reason (the CLI runs the doctor on its default seat, whose root-owned paths and uids no test
   can make) and names R-253, which brings the list to zero. `READS_NOT_RUN` and `READ_REFUSALS` are unchanged.
5. **Openings (Change 5)**: every test file this change writes opens with one line. Four had more:
   `cli/board.test.ts` (2 lines), `cli/ticket.test.ts` (10, also on R-248's list), `cli/workspace.test.ts` (2) and
   `cli/picture.test.ts` (3); `cli/show`, `cli/stop`, `cli/steer`, `cli/group`, `cli/github`, `registry.test.ts` and
   the new `cli/seat-queue.test.ts` already had one. Round 2 also changes `test/plant.ts`, the shared helpers and no
   test file, whose opening paragraph lists its helpers; it names the new one (`liveProcess`).

### The tests

Read commands compare their whole `stdout` inline (§4 item 8); none needs a reference file, the longest being the
board's 30 lines. Change commands check exit 0, the final line and the state they wrote.

| Command | Kind | File:line, test name | What it compares or checks |
| --- | --- | --- | --- |
| `board` | read | `cli/board.test.ts:26` "limen board: the board of the ticket folders at HEAD, an active ticket with its running job and a planned one" | the whole stdout: the generated board with the running job's line under F001's Now line and F002 under Next, then the final line |
| `show` | read | `cli/show.test.ts:560` "limen show: the detail of a finished job, by its token, with its branch's diff, its log and its scope" | the whole stdout; the commit in the land line is read from the plant's branch `limen/demo` |
| `ticket check` | read | `cli/ticket.test.ts:297` "limen ticket check: a branch that adds a planned ticket with typed criteria passes against main" | the whole stdout (its pass line and the final line) |
| `seat queue` | read | `cli/seat-queue.test.ts:9` "limen seat queue: the open gate with its reading, and two waiting jobs of the plant, the higher priority first" | the whole stdout; job folders from `jobDir(p, …)`, waits from the test's own clock |
| `github ensure` | read | `cli/github.test.ts:321` "limen github ensure: a bound project's live registered coordinator in its Herdr pane is named with its pid, its pane and the repository" | the whole stdout: `live coordinator pid <this test's pid> in Herdr coord:p1 for acme/widget` and the final line |
| `picture serve` | read | `cli/picture.test.ts:192` "limen picture serve: it says where it serves, and /activity.json answers the activity of the project's jobs whole" | the whole output (its URL line and the final line) and the whole body of `/activity.json` (below) |
| `stop` | change | `cli/stop.test.ts:103` "limen stop: a running job's stop records its reason as the job's stop request and ends the job stopped with it" | exit 0, the final line, the record's `stopRequested` and `failure`, the log's one terminal line |
| `steer` | change | `cli/steer.test.ts:133` "limen steer: a steer of a running worker writes the correction as its inbox's first entry and names that entry" | exit 0, the final line, the text `steered <id> · 0001`, the inbox's one entry `0001` and its envelope `{"from":"coordinator","text":…}` whole |
| `workspace init` | change | `cli/workspace.test.ts:40` "limen workspace init: a folder outside Git gets the templates' files, its board, its jobs folder and its line in the seat's registry" | exit 0, the whole stdout (one `created` line per file in the setup's order, `ready .limen/jobs`, the final line), each copied file's text against its template's, the board against the one its empty ticket folders generate, `.limen/jobs`, and the seat's `projects` file whole |
| `group share` | change | `cli/group.test.ts:1937` "limen group share: the coordinator's finding is one event of its group with a queued receipt for its member, and the share prints its id" | exit 0, the whole stdout (the event's id, then the final line), the group's events folder whole (the one file the printed id names), the event file whole, its time within the test's clock, and the member's queued receipt whole |
| `group stop` | change | `cli/group.test.ts:916` "limen group stop: the run is stopped, its live member and its reserved slot end stopped, and the stop reports no failure" | exit 0, the whole stdout (the member's stop line, the group's line, the final line), `stopped` in `run.json`, the live member's record stopped with the group's reason, the reserved slot's record stopped with its group and team, and `stop-report.json`'s empty failures |
| `group advance` | change | `cli/group.test.ts:2061` "limen group advance: a run whose final round's job ended done gets its round result and its result, is marked finished, and leaves its wake" | exit 0, the whole stdout (the final line), the round's `team-1.md`, the group's `result.md` whole, `finishedAt` within the test's clock, and the coordinator's wake file whole |

### `picture serve`'s served read

The plant has the picture module on and one job, written by hand: done a minute before the test, label `F001 worker`,
role `worker`, route `pi p/m high`. The test spawns `limen picture serve --port 0` with both streams going to one file
beside the plant, so each line the command writes is a file event; `until(p.parent, …, t.signal)` waits for a final
line (or for an exit with none, which the re-check of `until` finds). The output is compared whole, which gives the
port the system chose. Then `fetch(<url>activity.json, { signal: t.signal })`, and the answer is compared whole:
status 200, `content-type: application/json; charset=utf-8`, and the body
`{"at":…,"jobs":[{"id":…,"label":"F001 worker","work":["F001"],"engine":"pi","model":"","state":"done","doing":"",
"detail":"","lastEventAt":…,"startedAt":…,"finishedAt":…,"tools":0,"role":"worker","parent":null,"group":null,
"team":null}],"groups":[]}` and a newline. `startedAt` and `finishedAt` are the record's; `lastEventAt` is the
record file's change time, since the job wrote no progress, log or session; `at` is the server's own read time, taken
from the body and held between the spawn and the end of the fetch. `t.after` kills the server.

### Technical choices (inside `## Change`, not settled by `taste.md`)

1. **`stop`**: the test that already proved a running job's stop (`cli/stop.test.ts:103`, "limen stop of a running job
   records …") is renamed to the `limen stop: …` form and gains the final-line check, instead of a near-duplicate. Its
   line of text is not compared: it names the end of whichever finisher won (A-019), the wrapper or the stop.
2. **`group advance`**: the test is the advance that finishes a group whose final round's job ended done (the existing
   `finishedRun` fixture with `finishedAt` unset). An advance that starts a next round needs a whole group run, which
   the three-round test of the same file makes through the teams' own ends.
3. **`group stop`**: the live member is an idle child of the test in a process group of its own (`liveProcess` of
   `test/plant.ts`, round 2), with a running record and no wrapper, so only the stop ends it and the whole stdout is
   fixed; team-2's member is a reserved slot with no record. The stop runs through `start` (asynchronous): the child
   is the test's, which only the test's event loop reaps, and a stop through the blocking `limen` would find the exited
   child still in its process group.
4. **`group share`**: on `partialRun` by the coordinator. The event's id (its sequence number of 8 digits, then a
   UUID) and its time are the command's own; the id is read from the share's first stdout line, and the group's
   events folder must hold exactly the one file it names, `<id>.json` (round 2); the time is held within the test's
   clock.
5. **`steer`**: on the refusal tests' `steeredPlant` (a hand-written running worker with a ready inbox, no engine, its
   process from `liveProcess` since round 2), so the envelope stays in the inbox to be read; its delivery to the model
   is the tests below it.
6. **`workspace init`**: each copied file is compared with its template's text, and the board with `generateBoard` of
   the workspace, the generator the setup itself runs; the board's format has its own golden test (`limen board:`).
7. **`github ensure`**: the `connecting` fixture of the same file (origin `acme/widget`, this process registered in
   pane `coord:p1`, stubs of `getent`, `id` and `sudo`) with a binding written as the file's `poller` writes it, run
   with the root argument, as the poller runs it.
8. **`picture serve`**: Decision 2's `until` waits on a file, not a pipe, so the wait ends on the write's file event
   and not on the one-second re-check.

### The list's rule before the change (Change 4, in-tree run)

With the eight new tests in the tree and `WITHOUT_SUCCESS_TEST` still holding the 13 names:

```
node --test --test-name-pattern="T-28: every registry command has a success test" test/registry.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ T-28: every registry command has a success test named limen <command words>: …, except the listed ones, and no listed one has
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    [
  -   'board',
      'github doctor',
  -   'github ensure',
  -   'group advance',
  -   'group share',
  -   'group stop',
  -   'picture serve',
  -   'seat queue',
  -   'show',
  -   'steer',
  -   'stop',
  -   'ticket check',
  -   'workspace init'
    ]
    actual: [ 'github doctor' ],
```

## Proof

Run from the repository root on the working tree with plain `node --test` (no gate environment); no test failed or was
skipped for the temporary folder's mode. Per D-161 (a) the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/registry.test.ts` | 0 | 38 tests, 38 pass, 11.0 s |
| AC-2: `node --test test/cli/board.test.ts test/cli/show.test.ts test/cli/ticket.test.ts test/cli/seat-queue.test.ts test/cli/github.test.ts` | 0 (fail 0; output read through `tail`) | 276 tests, 276 pass, 208.7 s |
| AC-3: `node --test test/cli/picture.test.ts test/cli/steer.test.ts test/cli/stop.test.ts test/cli/group.test.ts test/cli/workspace.test.ts` | 0 (fail 0; output read through `tail`) | 135 tests, 135 pass, 235.0 s |
| `node --test test/structure.test.ts test/final-line.test.ts` (T-31's waiting scan, T-30's comments, T-29's placement and identifiers, T-27's casts, the final-line reader) | 0 (fail 0; output read through `tail`) | 148 tests, 148 pass |
| AC-5: `npx tsc --noEmit` | 0 | no output |
| AC-6: `npx biome check --error-on-warnings test` | 0 | 217 files, no fixes (after `npx biome format --write` of the five files this run wrote) |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

The new tests alone, first runs: `node --test --test-name-pattern="^limen (steer|workspace init|picture serve|github
ensure): " …` → 4 pass (1.8–1.9 s each); `node --test --test-name-pattern="^limen (group (share|stop|advance)|stop): "
…` → 4 pass (1.1–2.8 s each).

## Deviations from the ticket

None in scope or mechanism. Notes:

1. `stop`'s success test is the renamed existing test (choice 1), so the inventory's line for it (`R-083.md:287`, "no
   colon") names the old title.
2. `github ensure`'s test, like the file's other tests on `connecting`, needs an account that is not root:
   `assertUnprivileged` refuses uid 0 before it runs the stub of `id` (`READ_REFUSALS`' note in `registry.test.ts`).

## Open points

1. `github doctor` keeps the list's one entry until R-253 (Decision 3).
2. Two values in the golden tests are the command's own and no plant value fixes them: `picture serve`'s `at` and
   `group share`'s event time; each is read from the answer and held between the test's clock readings. The share's
   event id (a sequence number and a UUID) is read from its stdout and names the one file of its events folder.
3. `workspace init`'s board is compared with the generator the setup runs, so a change of the generator alone does not
   fail that test; `limen board:` holds the format.
4. `group stop`'s test depends on this process reaping its child while it awaits the stop (choice 3).
5. A third copy of the live child with its identity stands in `test/job/steer-delivery.test.ts:41-45` (`runningJob`),
   at HEAD before R-247; round 2 left it, as Decision 4 (2) names the two tests of `cli/steer` and `cli/group`. It can
   use `liveProcess` of `test/plant.ts` as they do, with no change of its assertions; the main session decides.

## Measurement

`unmeasured` (M-10): the gate's run time at the stage tag. The eight new tests took 1.1–2.8 s each in the runs above
(the renamed `stop` test adds none); the four of the earlier run were not timed alone.

## Fails before

Not run by the main session: this ticket changes no mechanism. Its success tests prove behaviour that holds at HEAD,
so they pass there by design (D-076), and the one rule it changes, the T-28 list, cannot fail in the tool's copy
either, since `fails-before.mjs` copies every new and changed file of `test/` over HEAD (`test/registry.test.ts` with
its one-entry list and the new tests together), as R-246's `## Fails before` records. The evidence that the rule
fails before its list's change is the implementer's in-tree run above ("The list's rule before the change").

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-247.gate` → exit 0:
tests 4511, pass 4511; tools 872, pass 872; after round 2's fixes, the same command → exit 0, tests 4511, pass 4511;
tools 872, pass 872.

## Round 2

The two fixes of Decision 4, from review round 1's notes 1 and 2; only `test/` and this file changed.

1. **`limen group share:` counts its events (note 1).** The test reads the event's id from the share's first stdout
   line, and its assertion holds `events: readdirSync(events)` against ``[`${shared}.json`]``: the group's events folder
   holds exactly the one event the share printed. The event file, the receipt and the folder are read by that id; the
   test's name, its comment and its other fields are unchanged. The `basename` import that round 1 added for the old
   read leaves `cli/group.test.ts` again.
2. **One live stand-in (note 2, T-25 (2)).** `liveProcess(t)` of `test/plant.ts` spawns the idle child in a process
   group of its own, kills it after the test `t`, and returns it with its identity; its one-line doc comment: "A job's
   live process that a stop or a steer finds, with no wrapper: an idle child in its own process group." A child that
   is not present throws, as `own()` beside it does. `steeredPlant` of `cli/steer.test.ts` and `stoppable` of
   `cli/group.test.ts` call it in place of their five lines each; `cli/steer.test.ts` drops its `spawn` and `platform`
   imports and types its child as `ChildProcess`. No test's own assertion changed; the steer fixture's precondition
   (`assert.ok(info.kind === "present", …)`) is now the helper's thrown error on the same condition (review round 2
   note 1). The child's code is the same idle
   `setInterval` with an empty function, which the T-31 (4) scan does not count, and the scan stays at zero (below).

### Fix 1 bites

With one line added after the share for one run, `writeFileSync(join(cabinetOf(p, id), "events",
"ffffffff-ffff-4fff-8fff-ffffffffffff.json"), "{}\n");` (a share that left a second event), then removed:

```
node --test --test-name-pattern="limen group share" test/cli/group.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ limen group share: the coordinator's finding is one event of its group with a queued receipt for its member, and the share prints its id
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  ...
        '00000001-2984d0e3-c4d7-47ea-90d4-46e7726d1507.json',
  +     'ffffffff-ffff-4fff-8fff-ffffffffffff.json'
      ],
  ...
    actual: { …, events: [ '00000001-2984d0e3-c4d7-47ea-90d4-46e7726d1507.json', 'ffffffff-ffff-4fff-8fff-ffffffffffff.json' ], … },
    expected: { …, events: [ '00000001-2984d0e3-c4d7-47ea-90d4-46e7726d1507.json' ], … },
```

Round 1's read took the first entry of `readdirSync`, in the order the file system lists, and counted none, so by its
code the same second event would fail it only when listed first (not run). The test passes again after the removal,
in every run of the table below.

### Proof of round 2

Run from the repository root on the working tree with plain `node --test`; per D-161 (a) the main session runs the full
gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/cli/group.test.ts test/cli/steer.test.ts test/plant.test.ts test/structure.test.ts` | 0 | 228 tests, 228 pass, 230.6 s; `limen group share:`, `limen group stop:`, `limen steer:` and "T-31: no file of test/ waits in real time …" among them |
| `node --test test/cli/group.test.ts` (before the run above) | 0 | 94 tests, 94 pass, 213.4 s |
| `node --test test/cli/steer.test.ts test/plant.test.ts` (before the run above) | 0 | 21 tests, 21 pass |
| `node --test test/structure.test.ts` (before the run above) | 0 | 113 tests, 113 pass |
| `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings test adrian-rebuild` | 0 | 263 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
