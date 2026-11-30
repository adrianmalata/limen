<!-- PL: Ticket R-121 (T-34, D-153, krok 5.21): koordynator na trasie F011 czekał około 16 minut w jednym wywołaniu Bash
(pętla wokół `sleep 20`), które strażnik R-047 przepuszcza, bo ocenia każdy `sleep` osobno. Hook koordynatora ustawia
każdemu wywołaniu Bash `timeout` najwyżej 120 s; wywołanie, które jest jednym poleceniem `limen` i niczym więcej, zachowuje
własny limit, więc `limen land` nie zostaje przerwany w połowie. Stan: napisany 30.11 przy `6422b70`, zrobiony w nocy
30.11/1.12 z poprawką F1 z rundy 1 recenzji (Decision 4: podstawienie w tekście odbiera wyjątek `limen`), z krokiem
5.21 na seacie. -->

# R-121 Every Bash call of the coordinator ends after 120 s; a call of one `limen` command keeps its own timeout

## Problem

D-153 (`plan.md` → `## Decisions`, 2026-11-30, Adrian: "zgodnie z rekomendacjami", Q-115 option 1, the limit at its
default), quoted: "on F011's route the coordinator waited about 16 minutes in one Bash call, a loop around `sleep 20`,
which R-047's guard passes because it judges one `sleep` at a time (z. 14). Every Bash call of the coordinator ends
after 120 s by code: the hook of R-047 sets the call's `timeout` to at most 120 s (Pi 1.5.1 lets a `tool_call` handler
change `event.input`, and its `bash` tool takes `timeout` in seconds with no default); a call that is one `limen`
command and nothing else keeps its own timeout, so `limen land` is never cut half-way. The `sleep` refusal of R-047
stays. This also makes the manual's own-hands bound (checks of about a minute) hold in code." Seat step 5.21
(`## Deployment` → After stage 5): "In the coordinator's Bash, a loop of `sleep 20` that would run 300 s ends at 120 s
with a timeout, while a `limen` command alone keeps its own timeout (D-153; R-121)."

T-34 (1) (`taste.md`): "Code keeps the conversation free […] A mistake guard: a hook in the coordinator's session
refuses a Bash `sleep` of 30 s or more, with that sentence in the message (z. 12, z. 14)." T-25 (1): one module for a
policy, one reader of a shell call. T-01: an expected condition is explicit. T-28 (4): a test that fails before the
change. z. 1: a hard bound ends a loop; z. 14: a guard judges what runs, not prose.

Engine facts (Pi 1.5.1, vendor copy of D-055 in `adrian-rebuild/input/vendor/`, read by the main session):
1. Pi's bash tool takes `{ command: string, timeout?: number }`, "Timeout in seconds (optional, no default timeout)"
   (`pi-coding-agent/package/dist/core/tools/bash.d.ts:6-9`, `bash.js:28-31`). `resolveTimeoutMs` (`bash.js:16-27`)
   throws "Invalid timeout: must be a finite number of seconds" for a value that is not finite or is 0 or below.
2. On the timeout, Pi kills the call's process tree (`bash.js:102-110`, `killProcessTree`) and the result says
   "Command timed out after <n> seconds" (`bash.js:297-299`).
3. `tool_call`: "`event.input` is mutable. Mutate it in place to patch tool arguments before execution. Later
   `tool_call` handlers see earlier mutations. No re-validation is performed after mutation."
   (`core/extensions/types.d.ts:998-1003`). Pi validates the arguments before the handlers run
   (`pi-agent-core/package/dist/agent-loop.js:497-503`), passes that validated object as `event.input`
   (`pi-coding-agent/package/dist/core/agent-session.js:381-392`) and executes the same object
   (`agent-loop.js:532-537`).
4. E-5 (`plan.md` → `## Engine facts`): Pi's tools are served to Claude through the bridge as
   `mcp__custom-tools__<name>`, and Pi's `tool_call` event sees only Pi tool names, so the coordinator's Bash reaches
   the handler as `toolName === "bash"` (as R-047's guard already relies on).

Facts at `6422b70`:
1. `hook/wake.ts:1131-1146`: after the job return (`LIMEN_JOB === "1"`), the coordinator's `tool_call` handler reads a
   bash call's command through `piBashCommand` (`src/runtime/pi-api.ts:491-495`) and blocks it with
   `sleepRefusal` (`src/runtime/mistake-guard.ts:34-44`); otherwise it returns undefined and leaves the input as Pi
   gave it, so a call without `timeout` has no bound.
2. `src/runtime/pi-api.ts:69-71`: `PiToolCallEvent.input` is `Readonly<Record<string, unknown>>` and `PiBashInput` is
   `{ readonly command: string }`, checked by `BASH_INPUT` (`:400`, `:482-484`); Pi's built-in tool inputs come from
   typebox, which the type contract (`test/runtime/pi-contract.ts:4-8`) cannot check, so that guard is the one check
   of the field.
3. `src/job/session-commands.ts:17-21`: `simpleCommands`, the one reader of a shell call's simple commands (R-115);
   `hook/communication.ts:97` holds `RUNS_LIMEN = /^(?:\S*\/)?limen(?: |$)/`, a limen call being one whose first word
   is `limen` or a path ending in `/limen` (`:499-511`).
4. `src/runtime/mistake-guard.ts:1-7`: the coordinator's mistake guard, a pure function of the call's text (T-34 (1),
   R-047); "R-060 adds T-42's timers to this module".
5. `test/hook/wake.test.ts:140-162`: the handler's tests (`toolCallHandler`, `bashCall`); `:858`: the fake-engine test
   of the refusal. `test/runtime/mistake-guard.test.ts`: the guard's tests. `test/job/session-commands.test.ts`: the
   tests of `simpleCommands`.
6. `templates/manual.md:163`: "do it yourself when […] the native checks that cover it run in about a minute".

## Change

1. `src/runtime/mistake-guard.ts`: a pure function of a bash call's command and its `timeout` value that returns the
   timeout the call runs with: a call whose simple commands (`simpleCommands`) are exactly one limen call keeps its
   value as given (none stays none); any other call gets its value when it is a finite number above 0 and at most 120,
   otherwise 120. The bound is a named constant (seconds) with a comment citing D-153; the module's head comment says
   the guard now also bounds the call's length.
2. `src/job/session-commands.ts`: the limen-call test (`RUNS_LIMEN`, fact 3) moves here as an exported predicate,
   next to `simpleCommands`; `hook/communication.ts` imports it, with no change of its behaviour (T-25 (1)).
3. `src/runtime/pi-api.ts`: the adapter declares the bash input's optional `timeout` and gives the one way a hook
   writes it, so no hook mutates Pi's input with a cast; Pi's validation (engine fact 3) has run, so no new runtime
   check of `timeout` is needed beyond what the function of item 1 tolerates.
4. `hook/wake.ts`: the coordinator's `tool_call` handler, after `sleepRefusal` passes a bash call, sets the call's
   `timeout` to the value of item 1; a job registers no such handler, as before. The comment cites D-153.
5. Tests, failing at `HEAD` (T-28 (4)):
   - `test/runtime/mistake-guard.test.ts`: none and 300 become 120; 60 stays 60; 0, -5 and a non-number become 120;
     `limen land f1`, `/opt/limen/bin/limen land f1` and `CI=1 limen status` keep their value, none included;
     `cd x && limen land f1`, `limen land f1 | tee log`, `limen land $(sleep 300)` and `while true; do sleep 20; done`
     get 120.
   - `test/hook/wake.test.ts`: in a coordinator's session the handler leaves a bash call of `while true; do sleep 20;
     done` with `timeout` 120 and returns undefined, and leaves `limen land f1` without `timeout`; `sleep 240` is still
     blocked with the guard's reason (passes at `HEAD`, a guard).
   - `test/job/session-commands.test.ts`: the moved predicate's cases, `limen land f1` and `/x/limen status` in,
     `limen-x`, `echo limen` and `xlimen` out.

## Out of scope

- A job's Bash calls: the handler stays the coordinator's (R-047 Decision 2); a job's stall is the wrapper's.
- The text of Pi's timeout result (engine fact 2): no `tool_result` patch.
- `sleepRefusal` and its 30 s bound (D-153: "The `sleep` refusal of R-047 stays").
- The fake engine running bash commands: it runs none, so the bound's effect on a running command is seat step 5.21.

## Acceptance

- AC-1: `node --test test/runtime/mistake-guard.test.ts` → exit 0.
- AC-2: `node --test test/hook/wake.test.ts` → exit 0.
- AC-3: `node --test test/job/session-commands.test.ts test/hook/communication.test.ts` → exit 0.
- AC-4: `git grep -q 'D-153' -- src/runtime/mistake-guard.ts hook/wake.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-121.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-121.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): only a call that is exactly one limen command keeps its timeout; every other coordinator bash call
  runs at most 120 s; a job's calls and the `sleep` refusal are unchanged; the input is written only through the
  adapter.

## Migration

None: no format on disk changes. Seat step 5.21 checks the bound on the real Pi and bridge (API `pi`).

## Risk

- A compound call that holds `limen land` (`cd x && limen land f1`) ends at 120 s like any other, by D-153's letter,
  and Pi kills its tree (engine fact 2); the manual's examples run `limen land <id>` alone.
- A long check the coordinator runs in its own hands (`npm test` past 120 s) ends with Pi's timeout; by the manual's
  own-hands bound such work is a job (fact 6).

## Rollback

`git revert $(git log --format=%H --grep='^R-121:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-153, not a night default):
1. "One `limen` command and nothing else" is read through `simpleCommands`: exactly one simple command, and it is a
   limen call by the communication hook's existing test, which moves next to `simpleCommands` so one module decides
   what a limen call is (T-25 (1)).
2. A `timeout` that Pi would reject (0, below 0, not finite) becomes 120 rather than being passed on: the guard fails
   closed (R-047 Decision 4), and the call runs bounded instead of failing on its argument.
3. The bound is set in the same handler as the `sleep` refusal, after it, so a refused call is not also rewritten.

Review round 1 (2026-12-01, night; `review.md`), the finding to fix:
4. F1 (note 1): a limen call whose text holds a command substitution inside double quotes or in a heredoc body is
   still one simple command for `simpleCommands`, so `limen status "$(while true; do sleep 20; done)"` keeps no
   timeout, against D-153's "one `limen` command and nothing else" and the guard's fail-closed rule (R-047 Decision 4,
   T-01). `callTimeout` keeps a limen call's own timeout only when the call's text also holds no command or process
   substitution anywhere, quoted or not, heredoc body included: no `$(`, no backtick, no `<(` and no `>(`; any such
   call gets the bound like every other call. `simpleCommands` does not change (its other users read it as today).
   The comment of `callTimeout` says it. Tests in `test/runtime/mistake-guard.test.ts`: `limen status "$(while true;
   do sleep 20; done)"`, ``limen land "`sleep 300`" `` and a `limen ticket new` call with an unquoted heredoc whose body
   holds `$(sleep 300)` get 120 with none given; `limen land f1` still keeps none. A quoted heredoc whose body holds
   Markdown backticks also gets 120, which is harmless, since such a call ends well inside the bound.
