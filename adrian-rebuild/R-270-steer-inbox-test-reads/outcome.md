<!-- PL: Wynik R-270 (20.12, przy 84aa53d8, zamknięty): testy czytają skrzynkę steerów joba tylko po nazwach
z samych cyfr, w kolejności ich numerów, jak hook sterujący, przez jednego pomocnika `inboxSteers` w
`test/test-project.ts`, więc plik tymczasowy `atomicWrite` obok wpisu nie liczy się już jako drugi steer (A-121).
Pomocnika czytają `test/cli/spawn.test.ts`, `test/runtime/wrapper.test.ts` (bez własnej kopii) i
`test/hook/wake.test.ts`, w czekaniu i w asercjach. Dwa testy pomocnika w `test/test-project.test.ts` padają przed
zmianą: bez pomocnika na imporcie, a z listowaniem jak przy commicie startowym na asercji `[wpis, wpis, "1\n"]`.
Bramka zielona, recenzja PASS w rundzie 1. -->

# R-270 outcome

## What was done

1. **One helper** (Change 1). `inboxSteers(project, id)` in `test/test-project.ts`, the existing helper module that all
   three files already import from, gives the texts of the entries in the job's `steer/inbox`: the names `/^\d+$/`,
   sorted by `Number(left) - Number(right)`, read whole; `[]` while the job has no inbox (`existsSync`). That is the
   rule of the steering hook's `pendingNames` (`hook/steering.ts:583-594`, the filter and the sort at `:593`), so a
   temp of `atomicWrite` (`<entry>.<pid>.<hex>.tmp`) or any other name in the folder is not an entry. Its doc comment
   gives the reason (the link of the temp before its removal, `src/atomic-write.ts`, A-121), and the file's header
   names it with R-270.
2. **The three readers** (Change 2):
   - `test/cli/spawn.test.ts`, "a spawn from an environment that holds LIMEN_TIMEOUT_MS=1000 …": the local `steers()`
     goes; the wait and the assertion call `inboxSteers(p, id)`.
   - `test/runtime/wrapper.test.ts`: its own `inboxSteers` (the listing of every name) goes, the import of the shared
     one takes its place, so the wait of "a queued job's timeout counts from its engine's start …" reads the shared
     helper; `readdirSync` left the file's imports, and Biome put the shorter `node:fs` import on one line.
   - `test/hook/wake.test.ts`, "stop, timeout and a stalled tool each end a job once …": the wait and the final
     assertion call `inboxSteers(p, ids.timeout)`; the local `inbox` path goes.
3. **The helper's tests** (Change 3), in `test/test-project.test.ts`, written first:
   - "A-121: inboxSteers gives each numbered entry of a job's inbox once, and neither the temp of its write nor another
     name": an inbox with the entry `0001` (a deadline envelope), the temp `temporaryPath(entry)` of
     `src/atomic-write.ts` made as a hard link of the entry (the moment between `atomicWrite`'s link and its removal,
     so the same envelope under the name `TEMPORARY_NAME` matches), and a file `ready`; the folder holds 3 names, and
     the helper gives the one envelope of `0001`.
   - "inboxSteers gives the entries of a job's inbox in the order of their numbers": entries written as `10`, `9`,
     `0002` come back as `0002`, `9`, `10` (deviation 1).
   Three small helpers of that file serve both: `folderProject`, `emptyInbox`, `deadlineEnvelope`. The file's header
   names the steer inbox. Neither test sleeps or retries (T-31).

## Proof

From the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/cli/spawn.test.ts test/runtime/wrapper.test.ts test/hook/wake.test.ts` → exit 0; tests 292,
  pass 292, fail 0.
- The helper's file: `node --test test/test-project.test.ts` → exit 0; tests 16, pass 16, fail 0.
- AC-2 `git grep -n -F 'readdirSync(inbox)' -- test/cli/spawn.test.ts test/runtime/wrapper.test.ts
  test/hook/wake.test.ts` → exit 1, no match.
- AC-3 `npx tsc --noEmit` → exit 0.
- AC-4 `npx biome check --error-on-warnings test` → exit 0 ("Checked 224 files").
- The scans over test names and comments (T-29, T-30): `node --test test/structure.test.ts` → exit 0; tests 134,
  pass 134, fail 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 46 files").
- The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-270.gate` → exit 0,
  tests 4645, pass 4645; the tools' tests 873, pass 873.
- Review: PASS in round 1, two notes, none blocking (`review.md`).

## The test that failed before the change

Both runs are in the tree, with the two tests of Change 3 in `test/test-project.test.ts` as they are now (D-276 (4):
`fails-before.mjs` copies every changed test over HEAD, so it cannot show a failure of a test of a test helper).

1. Before the helper existed, `test/test-project.ts` as at the start commit `84aa53d8`:
   `node --test --test-name-pattern='inboxSteers' test/test-project.test.ts` → exit 1:

   ```text
   …/test/test-project.test.ts:33
   	inboxSteers,
   	^^^^^^^^^^^
   SyntaxError: The requested module './test-project.ts' does not provide an export named 'inboxSteers'
   ✖ test/test-project.test.ts (371.291433ms)
   ℹ tests 1
   ℹ pass 0
   ℹ fail 1
   ```

2. For the reason of A-121: the same command with the helper holding the listing the three files had at the start
   commit (`readdirSync(inbox).map(…)` of every name, `test/runtime/wrapper.test.ts:111-115`, moved as it was) →
   exit 1; tests 2, pass 0, fail 2:

   ```text
   ✖ A-121: inboxSteers gives each numbered entry of a job's inbox once, and neither the temp of its write nor another name (5.679991ms)
     AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
     + actual - expected
       [
         3,
         [
           '{"from":"limen-deadline","text":"18 min left before the timeout."}\n',
     +     '{"from":"limen-deadline","text":"18 min left before the timeout."}\n',
     +     '1\n'
         ]
       ]
   ✖ inboxSteers gives the entries of a job's inbox in the order of their numbers (1.869806ms)
     AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
     + actual - expected
       [
         '{"from":"limen-deadline","text":"steer 0002"}\n',
     +   '{"from":"limen-deadline","text":"steer 10"}\n',
         '{"from":"limen-deadline","text":"steer 9"}\n',
     -   '{"from":"limen-deadline","text":"steer 10"}\n'
       ]
   ```

   The first is the failure of `test/cli/spawn.test.ts` in R-268's gate: the temp counted as a second steer, here with
   the other name counted too. After the change the same command → exit 0; tests 2, pass 2, fail 0.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-270.fails` → exit 1 at `84aa53d8`: tests 308, pass 308, fail 0. The tool copies every
new and changed file of `test/` over HEAD, `test/test-project.ts` with its helper included, so for this change of tests
only no test fails in the copy; the proof that the helper's test fails before it is the implementer's in-tree run
above (D-276 (4)).

## Deviations from the ticket

1. **A second test of the helper, for its order.** Change 3 names one test; Change 1 and AC-5 also ask for the
   entries in the order of their numbers, which no test of Change 3 shows. Node's `readdirSync` gives the names sorted
   as text (observed: `0010`, `0002`, `0009` written in that order list as `0002`, `0009`, `0010`), and Limen writes
   four digits, whose text order is their number order, so the test uses names of other widths, which the hook's rule
   takes (`/^\d+$/`, sorted by number), to tell the two orders apart; with the start commit's listing it fails (above).
2. **The fixture's other name.** The steering hook's ready mark is `steer/ready`, beside the inbox
   (`hook/steering.ts`, `readyInbox`), not inside it; the test's file `ready` in the inbox stands for "a folder's ready
   mark or any other name" of Change 3.

## Open points

- No change here needs a measurement on the seat (no `## Measurement` ID): it changes tests only.
- Review note 2: the helper reads each listed entry after the listing, so an entry the hook delivered between the two
  would fail the read with `ENOENT`; none of the three tests has a delivery while it reads (the jobs make no tool call,
  R-149), the same as before this ticket. Work after a1.0.0 (D-285 (8)) if a test that reads during a delivery comes.
