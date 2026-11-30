<!-- PL: Wynik R-121 (noc 30.11/1.12, przy `65c2521`): hook koordynatora ustawia każdemu wywołaniu Bash, które
przepuści odmowa `sleep`, `timeout` najwyżej 120 s; wywołanie będące dokładnie jednym poleceniem `limen` bez
podstawienia polecenia ani procesu w tekście zachowuje własny limit, także jego brak (poprawka F1, Decision 4). Czysta
funkcja `callTimeout` czyta polecenie przez `simpleCommands` i przeniesiony tam predykat `runsLimen`; adapter Pi daje
jedyny zapis `setBashTimeout`. Bramka sesji głównej 1653/1653, `fails-before.mjs` exit 0, recenzja PASS w dwóch
rundach; skutek na prawdziwym Pi sprawdza krok 5.21 na seacie. -->

# R-121 outcome

## Done

1. `src/runtime/mistake-guard.ts` (Change 1):
   - New constant `CALL_SECONDS = 120`, module-private like `REFUSED_SECONDS`, with a comment citing D-153 and the
     manual's own-hands bound (`templates/manual.md:163`).
   - New exported pure function `callTimeout<T>(command: string, timeout: T): T | number`. When `simpleCommands(command)`
     is exactly one simple command and `runsLimen` holds for it (and, since F1, its text holds no substitution; item 6),
     it returns `timeout` as given (none stays none);
     otherwise it returns `timeout` when it is a number above 0 and at most 120, else 120 (0, below 0, NaN, Infinity and a
     non-number included; R-121 Decision 2). The generic keeps the given value's type for the limen case and adds
     `number` for the bound.
   - The head comment now says that the guard also bounds the length of every Bash call that is not one limen command
     (D-153), and that both functions read the call through the one reader of a shell call (T-25 (1)). The module's
     one import is `src/job/session-commands.ts`, which imports nothing, so the guard still starts no process, reads no
     file and writes nothing (T-38).
2. `src/job/session-commands.ts` (Change 2): `RUNS_LIMEN` moved here unchanged from `hook/communication.ts:97`, and the
   new exported predicate `runsLimen(command)` tests it. The head comment names the mistake guard as a third user.
   `hook/communication.ts` imports `runsLimen` and calls `simpleCommands(command).filter(runsLimen)` in
   `createsPlannedTicket`; its behaviour is unchanged (`test/hook/communication.test.ts` passes, AC-3).
3. `src/runtime/pi-api.ts` (Change 3):
   - `PiBashInput` is now `{ readonly command: string; readonly timeout?: unknown }`. Its comment cites Pi's schema
     (`core/tools/bash.d.ts:6-9`, seconds, no default) and Pi's validation before the handlers run. The guard checks
     only `command` (`BASH_INPUT = shape<Pick<PiBashInput, "command">>`), so `timeout` is declared as any value and gets
     no new runtime check; `callTimeout` accepts any value.
   - `piBashCommand(event): string` became `piBashInput(event): PiBashInput`. It runs the same guard (BAD_DATA on
     `input.command`) and returns the input object itself, as `piEvent` and `piToolInput` do, so a hook can read the
     command and the timeout through one guard.
   - New `setBashTimeout(input: PiBashInput, seconds: number): void`, the one way a hook writes Pi's input
     (`Object.assign(input, { timeout: seconds })`). `PiToolCallEvent.input` stays `Readonly<…>`, so a hook cannot write
     without a cast except through this function. A write the object refuses throws a `TypeError`, and Pi blocks a call
     whose `tool_call` handler throws, so the guard fails closed (T-01). `PiEvents` and `PiToolCallEvent` did not change,
     so the type contract (`test/runtime/pi-contract.ts`) did not change either.
4. `hook/wake.ts` (Change 4): the coordinator's `tool_call` handler reads the bash input with `piBashInput`. When
   `sleepRefusal` refuses, the handler returns the block as before and writes nothing (R-121 Decision 3). Otherwise it
   computes `callTimeout(input.command, input.timeout)` and, when that is a number, writes it with `setBashTimeout`. It
   returns undefined. So `limen land f1` with no timeout stays without one, and a limen call with its own number keeps
   that number (the same value is written back). The comment cites D-153 and R-121 Decision 3. A job still registers no
   `tool_call` handler: the `LIMEN_JOB === "1"` return comes before the registration, as before.
5. Tests (Change 5):
   - `test/runtime/mistake-guard.test.ts`: four new tests with the ticket's cases: none and 300 → 120, 60 stays 60; 0,
     -5, NaN and `"60"` → 120; `limen land f1`, `/opt/limen/bin/limen land f1` and `CI=1 limen status` keep none and
     600; `cd x && limen land f1`, `limen land f1 | tee log`, `limen land $(sleep 300)` and
     `while true; do sleep 20; done` → 120. The existing import test is adapted (see Deviations 1).
   - `test/hook/wake.test.ts`: new test: the loop of `sleep 20` leaves the handler with `timeout: 120` and the handler
     returns undefined. New guard: `limen land f1` keeps an input with no `timeout` key (strict deep equality). New guard
     for Decision 3: a refused `sleep 240` keeps its input as Pi gave it. The existing test "T-34: … blocks a bash sleep
     240 with the guard's reason" is unchanged and passes.
   - `test/job/session-commands.test.ts`: new test of `runsLimen`: `limen land f1` and `/x/limen status` hold;
     `limen-x`, `echo limen` and `xlimen` do not.
   - `test/runtime/pi-api.test.ts`: the `piBashCommand` test now tests `piBashInput` (it returns the input object itself
     and refuses a non-string command with BAD_DATA on `input.command`); two new tests: `setBashTimeout` writes into the
     input object itself, and it throws a `TypeError` on a frozen input (see Deviations 2).
6. Review round 1, F1 (`ticket.md` → Decision 4), in `src/runtime/mistake-guard.ts` and its test only:
   - New module-private constant ``SUBSTITUTION = /\$\(|`|[<>]\(/``: a command or process substitution anywhere in the
     call's text (`$(`, a backtick, `<(`, `>(`), read as plain text, so quotes and heredoc bodies count, and `$((` and
     Markdown backticks count too. Its comment says the guard fails closed.
   - `callTimeout` keeps a call's own timeout only when its simple commands are exactly one limen call and
     `SUBSTITUTION` does not match the whole text; any other call gets the bound as before. Its comment says why the
     text check is apart from `simpleCommands` (a substitution in double quotes or a heredoc body leaves one simple
     command, yet runs a command of its own) and that a quoted heredoc with Markdown backticks then also runs bounded,
     which such a call ends well inside. `simpleCommands` and `runsLimen` did not change, so their other users read as
     before.
   - `test/runtime/mistake-guard.test.ts`: new test "D-153: a limen call whose text holds a command or process
     substitution runs at most 120 s, quoted or in a heredoc body", with `limen status "$(while true; do sleep 20;
     done)"`, ``limen land "`sleep 300`"``, `limen ticket new "Title"` with an unquoted heredoc whose body holds
     `$(sleep 300)`, `limen ticket new "Title" < <(sleep 300)` and `limen land f1 > >(tee log)`: each gets 120 with none
     given. `limen land f1` still keeps none: the existing test "D-153: a call that is exactly one limen command keeps
     its own timeout, none included" covers it and passes after the fix.

## Proof

All commands run from the repository root on the final tree, at `HEAD` `65c2521`. As D-161 (a) says, the implementer
ran the tests of its scope, the type check, `check.mjs` and Biome; the gate (AC-6) is the main session's run. The
counts below are those of the tree with F1 (2026-12-01); the round-1 counts are named where they differ.

- F1's test before its fix, on the tree with the round-1 change and the new test only: `node --test
  --test-name-pattern=substitution test/runtime/mistake-guard.test.ts` → exit 1; tests 1, pass 0, fail 1. Each of the
  five calls kept its timeout of none:

  ```
  ✖ D-153: a limen call whose text holds a command or process substitution runs at most 120 s, quoted or in a heredoc body
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ undefined, undefined, undefined, undefined, undefined ],
    expected: [ 120, 120, 120, 120, 120 ],
  ```

  After the fix the same command exits 0 (tests 1, pass 1). At `HEAD` the whole file fails to load (`callTimeout`
  missing), as `## Fails before` shows.
- `node --test test/runtime/mistake-guard.test.ts` (AC-1): exit 0; tests 13, pass 13, fail 0 (round 1: 12).
- `node --test test/runtime/mistake-guard.test.ts test/hook/wake.test.ts test/job/session-commands.test.ts
  test/hook/communication.test.ts test/runtime/pi-api.test.ts`, the five scope files (AC-1, AC-2, AC-3 and the adapter):
  exit 0; tests 148, pass 148, fail 0, cancelled 0, skipped 0 (round 1: 147). Of these, `test/hook/wake.test.ts`
  (AC-2) holds 29, `test/job/session-commands.test.ts` and `test/hook/communication.test.ts` (AC-3) 65, and
  `test/runtime/pi-api.test.ts` 41, each unchanged by F1.
- Further checks of the scans and modules near the change: `node --test test/structure.test.ts test/references.test.ts
  test/boundary.test.ts test/runtime/pi-contract.test.ts test/fake-engine.test.ts test/job/statistics.test.ts` (the
  last the other user of `simpleCommands`): exit 0; tests 168, pass 168, fail 0, skipped 0.
- `git grep -q 'D-153' -- src/runtime/mistake-guard.ts hook/wake.ts` (AC-4): exit 0 (round 1; F1 removed no line that
  cites it).
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-121.fails` (AC-5, the main
  session): exit 0 in round 1 and again on the tree with F1, with the same counts; see `## Fails before`. The round-1
  implementer ran it too, though the tool is the main session's (`plan.md` → `## Commands`); the main session's runs
  count.
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-121.gate` (AC-6, the main session): round 1,
  exit 0, tests 1652, pass 1652, fail 0 (364.4 s); on the tree with F1, exit 0, tests 1653, pass 1653, fail 0
  (366.0 s).
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings .` (AC-7): exit 0 (314 files).
- `node adrian-rebuild/tools/check.mjs` (AC-7): exit 0 ("0 errors").
- AC-8 (judgment), for the reviewer: only a call whose `simpleCommands` is exactly one command for which `runsLimen`
  holds, and whose text holds no command or process substitution, keeps its timeout (`callTimeout`). Every other bash
  call the guard passes gets a number in (0, 120]. A job
  registers no `tool_call` handler (`hook/wake.ts`, the `LIMEN_JOB` return before `pi.on("tool_call", …)`).
  `sleepRefusal` and its 30 s bound did not change. The input is written only in `setBashTimeout`
  (`src/runtime/pi-api.ts`); `PiToolCallEvent.input` stays `Readonly`.

## Fails before

The main session's run (AC-5) on the tree with F1, the same as its round-1 run (F1's test sits in
`test/runtime/mistake-guard.test.ts`, which fails to load at `HEAD` either way): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-121.fails` → exit 0 (`fails-before: test/hook/wake.test.ts,
test/job/session-commands.test.ts, test/runtime/mistake-guard.test.ts, test/runtime/pi-api.test.ts fail at HEAD (exit
1)`); from the file: `ℹ tests 32`, `ℹ pass 28`, `ℹ fail 4`. At `HEAD` three files fail to load because the new exports
are missing, and the wake file's new test (`test/hook/wake.test.ts:167`) fails on its assertion:

```
SyntaxError: The requested module '../../src/job/session-commands.ts' does not provide an export named 'runsLimen'
SyntaxError: The requested module '../../src/runtime/mistake-guard.ts' does not provide an export named 'callTimeout'
SyntaxError: The requested module '../../src/runtime/pi-api.ts' does not provide an export named 'piBashInput'

✖ D-153: in a coordinator's session the hook's tool_call handler gives a bash loop of sleep 20 a timeout of 120 s and returns nothing
    actual: [ undefined, { command: 'while true; do sleep 20; done' } ],
    expected: [ undefined, { command: 'while true; do sleep 20; done', timeout: 120 } ],
```

Before the change, the same tests also failed in the working tree, with the same reasons (`node --test
test/runtime/mistake-guard.test.ts test/job/session-commands.test.ts`: both files failed to load, `callTimeout` and
`runsLimen` missing; `node --test --test-name-pattern='D-153' test/hook/wake.test.ts`: the loop test failed with the
output above). The two new wake guards (`limen land f1` without a timeout, the refused `sleep 240` unchanged) pass at
`HEAD`, as the ticket expects of a guard.

## Deviations from the ticket

1. `test/runtime/mistake-guard.test.ts`'s existing test "the mistake guard's module imports no module, …" (R-047,
   T-38) would fail once Change 1 makes the guard use `simpleCommands`. It now asserts that the module's one import is
   `import { runsLimen, simpleCommands } from "../job/session-commands.ts";` and that `src/job/session-commands.ts`
   imports nothing. So the guarantee stays: the guard starts no process, reads no file and writes nothing.
2. `test/runtime/pi-api.test.ts` is not in Change 5's list. It changes because Change 3's reader now returns the input
   (`piBashCommand` → `piBashInput`), and two tests back the new writer `setBashTimeout`: it writes into the object Pi
   runs, and it throws on a frozen object. The throw backs the claim in its comment that a failed write fails closed.
3. Details the ticket left open: the names `callTimeout`, `CALL_SECONDS`, `runsLimen`, `piBashInput` and
   `setBashTimeout`; `CALL_SECONDS` is not exported (the tests use the literal 120, as the ticket's cases do); NaN is a
   test case next to the ticket's "0, -5 and a non-number" (`"60"`), because Decision 2 names "not finite".
4. F1 (Decision 4): the new test holds two cases beyond the three the decision lists, `limen ticket new "Title" <
   <(sleep 300)` and `limen land f1 > >(tee log)`, because the decision's rule names `<(` and `>(` too, and both kept
   their timeout of none before the fix (`simpleCommands` reads a `(` after `<` or `>` as a redirect, so each stays one
   simple command). The name `SUBSTITUTION` is the implementer's. The quoted heredoc with Markdown backticks that the
   decision says also gets 120 has no test case: the decision gives it as a harmless consequence, and the comment of
   `callTimeout` says it.

## Unmeasured

- `unmeasured`: the bound's effect on a running command under the real Pi and bridge. The fake engine runs no bash
  command (Out of scope), so seat step 5.21 checks that a loop of `sleep 20` ends at 120 s with Pi's timeout result and
  that a `limen` command alone keeps its own timeout. No M-NN measures the bound itself; M-05 counts the coordinator's
  `sleep` calls (T-34), which this change does not count.

## Open points

1. A limen call with a heredoc stays one simple command (`simpleCommands` drops the body), so `limen ticket new …
   <<'EOF'` keeps its own timeout when its text holds no `$(`, backtick, `<(` or `>(`; since F1 a body with any of them,
   quoted or not, gets 120 s. An unquoted `$(` was several simple commands already in round 1 (`limen land
   $(sleep 300)` → `limen land $`, `sleep 300`).
2. A limen call run in the background (`limen land f1 &`) is still one simple command, so it keeps its own timeout, by
   D-153's letter.
3. Review round 2, note 1: a here-string followed by a line break (`limen status <<<EOF`, then `while true; do sleep
   20; done` on the next line) keeps no timeout. `simpleCommands`'s heredoc pattern (`src/job/session-commands.ts:8`)
   also matches the last two `<` of `<<<`, and with no terminator line the body runs to the end, so one limen call is
   left and `SUBSTITUTION` finds nothing. The gap is the reader's and predates this ticket; Decision 4 keeps
   `simpleCommands` unchanged for its other users, and no ticket of `## Tickets` rewrites it (D-092).
