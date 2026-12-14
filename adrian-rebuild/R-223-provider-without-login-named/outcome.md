<!-- PL: Wynik R-223 (14.12, zrobiony): nowy moduł `src/runtime/engine-login.ts` jako jedyne miejsce czyta
pierwszą linię stderr silnika i rozpoznaje oba komunikaty Pi 1.5.1 o braku loginu dostawcy, tnąc ją do nowej granicy
rejestru `engine-line-characters` (200 znaków). Wrapper joba i runner badań kończą taki przebieg `failed`, rodzaj
`launch`, ze szczegółem „the route's provider <dostawca z trasy> has no login for the engine: <linia Pi>”; każdy inny
koniec zostaje jak był. Fałszywy silnik dostał słowo `no-login`; nowe testy padały przed zmianą, bramka 4192/4192 i narzędzia 872/872,
recenzja PASS w rundzie 1. -->

# R-223 outcome

## What was done

1. **The reading** (Change 1, new `src/runtime/engine-login.ts`): one module holds the one reading of Pi's no-login
   end. `noLoginLine(line)` returns the provider and the line when the first stderr line is `No API key found for
   <provider>.` or `Authentication failed for "<provider>". …`; for any other line it returns `undefined`. It cuts the
   line it keeps at a word to the new registry limit `engine-line-characters` (200 characters, `fitted` of
   `src/word-cut.ts`, so the cut ends with a visible `…`). `noLoginFailure(line, routeProvider)` builds the one failure
   that both readers use: `{ kind: "launch", detail: "the route's provider <provider> has no login for the engine:
   <line>" }`. `stderrFirstLine()` keeps the first stderr line as the chunks come. It decodes UTF-8 across chunks,
   stops at the first line break, and keeps at most one character past the bound, so stderr with no line break does
   not grow it and the reading can still see that the line was cut.
2. **The registry** (`src/limit-registry.ts`): a new entry `engine-line-characters`, value 200, enforced at
   `src/runtime/engine-login.ts` `noLoginLine`, source A-116, with its test in `test/runtime/engine-login.test.ts`.
   The generated table of `docs/setup.md` was regenerated from `limitTable()` (one new row).
3. **The wrapper** (Change 2, `src/runtime/wrapper.ts`): the stderr handler also passes each chunk to
   `stderrFirstLine()`, and the log still gets the whole stderr. `engineEnding` takes the kept line. A non-zero exit
   with no failed stop reason, whose first stderr line the module reads as a no-login end, gives `{ state: "failed",
   failure: { kind: "launch", detail } }`, with the provider of the record's route. Every other end is unchanged. A
   hook's refusal in the record still comes first: it turns that `launch` into `engine-error`, as it already did for
   `exit`.
4. **The research runner** (Change 3, `src/research/engine-run.ts`): `watchEngine` keeps the first stderr line in the
   same way and exposes it as `stderrLine()`. `runEngine` passes `noLoginFailure(line, handOff.route.provider)` to
   `ending`. `ending` uses it only in the non-zero-exit branch, which comes after the runner's own end, a spawn error, a
   failed stop reason and a signal, so those keep their order and kinds. The module's header comment now says that the
   end also comes from the first stderr line, for this one case.
5. **The fake engine** (Change 4, `test/fake-engine.mjs`): a new word `no-login`. Its line in the word list names
   fact 2's sources. Pi checks the login in its prompt's preparation, before `before_agent_start` and before any model
   call. So the fake looks for `no-login` anywhere in the task right after `session_start`. It writes `No API key
   found for <--provider>.`, a blank line and Pi's login help to stderr, fires `session_shutdown` (`quit`, as Pi's
   runtime disposal does), records its `exit` event with code 1, and exits 1. To make this possible, the task's
   `lines` (with `script <path>` expanded) are now computed before the extensions load, not after the task's
   preparation. Their content is unchanged.
6. **Tests** (Change 5, written first):
   - `test/runtime/engine-login.test.ts` (new, 10 tests): it reads both Pi forms; it refuses seven lines of neither
     form; "T-10: a no-login line of 200 characters is kept whole, and a longer one is cut at a word to at most 200,
     the last an ellipsis"; the failure is `launch` with the route's provider; a line of neither form gives no
     failure; a route with no provider takes the provider that the line names; the first line is kept across chunks;
     a letter split across two chunks stays whole; stderr with no line break keeps the bound plus one character.
   - `test/runtime/wrapper.test.ts`: "a job whose engine ends on Pi's no-login line ends failed, kind launch, naming
     its route's provider and Pi's line" (the worker's route is `openai-codex`, published through `writeRoutes` and
     `republish`), and "a job whose engine exits 1 with no no-login line still ends failed, kind exit, worker exited
     with code 1". The file's header comment names the new end.
   - `test/research/engine-run.test.ts`: "a run whose engine ends on Pi's no-login line fails, kind launch, naming its
     route's provider and Pi's line".
   - `test/fake-engine.test.ts`: "no-login writes Pi's no-login line and its login help on stderr and exits 1 before
     the run starts, with no model call". Its task is `tool true\nno-login`, and the test asserts exit 1, the first
     three stderr lines, only `session_start` and `session_shutdown` among the hook events, and no model call.
7. **Docs**: `docs/jobs.md` → Job states. The `exit` kind now leaves out Pi's no-login end. The `launch` kind names
   that end: the two lines, the detail, the 200-character cut (`engine-line-characters`), and the fix, which is a
   login or another route. `docs/seat/README.md` → Research → A run: one sentence says that an engine which exits
   non-zero with Pi's no-login line fails the run, kind `launch`, with the same detail as a job.

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/runtime/wrapper.test.ts` (AC-1) | 0 | 40 tests, 40 pass |
| `node --test test/research/engine-run.test.ts` (AC-2) | 0 | 25 tests, 25 pass |
| `node --test test/fake-engine.test.ts` (AC-3) | 0 | 33 tests, 33 pass |
| `npx tsc --noEmit` (AC-4) | 0 | no output |
| `npx biome check --error-on-warnings src/runtime/wrapper.ts src/research/engine-run.ts test/fake-engine.mjs test/runtime/wrapper.test.ts test/research/engine-run.test.ts` (AC-5) | 0 | 5 files, no fixes |
| `node --test test/runtime/engine-login.test.ts` | 0 | 10 tests, 10 pass |
| `node --test test/limit-registry.test.ts` (the registry's places, proofs and the generated table of `docs/setup.md`) | 0 | 18 tests, 18 pass |
| `node --test test/structure.test.ts` (the tree's scans) | 0 | 84 tests, 84 pass |
| `node --test test/references.test.ts`, `test/templates.test.ts`, `test/word-cut.test.ts` | 0 | 4, 16 and 3 tests, all pass |
| `npx biome check --error-on-warnings src/runtime/engine-login.ts test/runtime/engine-login.test.ts test/fake-engine.test.ts src/limit-registry.ts` | 0 | 4 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-6 (judgment): the two Pi forms are read in one place, `noLoginLine` in `src/runtime/engine-login.ts`, and the
wrapper and the research runner both go through `noLoginFailure`. Each reader passes only the line that
`stderrFirstLine` kept, so only the first stderr line is read. The detail holds the provider of the record's route
(`record.route.provider` in the wrapper, `handOff.route.provider` in the runner) and Pi's line cut to 200 characters.
It holds nothing else of stderr.

## Failing before the change

The tests were written first. Before any change to `src/` or `test/fake-engine.mjs`:

```
node --test test/runtime/engine-login.test.ts
exit 1 · Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/runtime/engine-login.ts'
  imported from …/test/runtime/engine-login.test.ts

node --test --test-name-pattern="no-login|no no-login" test/runtime/wrapper.test.ts test/research/engine-run.test.ts test/fake-engine.test.ts
exit 1 · tests 4 · pass 1 · fail 3
```

- fake engine: actual `{ status: 0, stderr: [''], seen: ['session_start', 'before_agent_start', 'agent_start',
  'session_shutdown'], calls: 2 }`. The word did not exist, so the run went on.
- wrapper: `'done' !== 'failed'`. Research: the failure was `null`. Without the word, the fake ran the task to `done`.
- The `fail 1` test passed. It guards "every other end stays as today", so it passes before the change by design.

Then, with the fake's `no-login` word in place and before the reading (`src/` unchanged), the two mechanism tests
failed with A-116's symptom:

```
exit 1 · tests 4 · pass 2 · fail 2
research: actual { kind: 'exit', detail: 'the engine exited with code 1' }
wrapper:  actual { kind: 'exit', detail: 'worker exited with code 1', resetAt: null }
expected  { kind: 'launch', detail: "the route's provider openai-codex has no login for the engine: No API key found for openai-codex." }
```

At `HEAD`, `fails-before.mjs` runs the new test files with the new `test/fake-engine.mjs`, so the fake's own `no-login`
test passes there; the module test (no module) and the wrapper's and the runner's `no-login` tests fail, and the
`fail 1` test passes (`## Fails before`).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-223.fails`
(2026-12-14) → exit 0: the four changed test files at `HEAD` `fe734a6f` (`test/fake-engine.test.ts`,
`test/research/engine-run.test.ts`, `test/runtime/wrapper.test.ts`, `test/runtime/engine-login.test.ts`) → 99 tests,
96 pass, 3 fail: the wrapper's "a job whose engine ends on Pi's no-login line ends failed, kind launch, naming its
route's provider and Pi's line", the research runner's "a run whose engine ends on Pi's no-login line fails, kind
launch, …", and `test/runtime/engine-login.test.ts`, which does not load (`ERR_MODULE_NOT_FOUND` for
`src/runtime/engine-login.ts`). The main session's gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-223.gate` → exit 0 (4192/4192, tools 872/872).

## Deviations from the ticket

1. **Files beyond `## Change`.** (a) `src/limit-registry.ts` gets the entry `engine-line-characters`. Change 1 asks for
   "a bound of the limit registry", and no existing limit fits this text: each one has its own reason and place. (b)
   `docs/setup.md` gets the one generated row, because `test/limit-registry.test.ts` (A-084) requires it. (c)
   `docs/jobs.md` and `docs/seat/README.md` get one clause each, because without them those pages would describe
   `exit` and `launch` without the new end. The main session can drop (c) if it wants it in another ticket.
   `test/fake-engine.test.ts` gets one test of the new word (AC-3 runs that file).
2. **Where `no-login` acts.** The fake checks the word before the task's run, wherever it stands in the task, and does
   not act at its own place in the script. This is how Pi works: the auth check is in `_preparePrompt`, before
   `_startRun` emits `before_agent_start` (`core/agent-session.js:1766-1775` against `:1552`). A positional word would
   let `before_agent_start` hooks run, which Pi does not do.
3. **A route with no provider.** The ticket's detail names "the provider of the job's route". A record from before
   R-152's routes can hold `provider: null` (`src/job/record.ts`, `Route`). For that case the detail uses the provider
   that Pi's line names, which is the "provider it names" that Change 1's reading returns. Current spawns and every
   research run always record a provider.
4. **`runInternalJob`'s debt suppression stays.** The change adds three lines to `runInternalJob`
   (`src/runtime/wrapper.ts`), which carries `split pending` suppressions. T-27 (1) asks the ticket that changes such a
   function to remove them. The plan leaves the split of the debt suppressions to R-082 (`## Tickets`, stage 9), and
   splitting the wrapper is outside this ticket. Earlier tickets that changed this function made the same choice.

Not touched (`## Out of scope`): no start check of the routes' providers, no change to route validation, the
coordinator's own session, and the alerts' reading of failure kinds.

## Unmeasured

- `unmeasured`: that the seat's real Pi 1.5.1, on a route to a provider with no login, writes one of the two lines as
  the first line of its stderr and exits 1, so the job ends `launch` with the detail above and not "worker exited with
  code 1". The fake reproduces the vendored source (fact 2) but cannot show this. It is seat step 9.3 (D-268), and its
  failure kind is counted by M-11 (failure kinds and rounds per ticket, A-016). The ticket's `## Risk` covers a later
  Pi with different wording: such an end falls back to `exit`.
