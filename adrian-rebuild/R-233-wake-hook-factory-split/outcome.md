<!-- PL: Wynik R-233 (szkic wykonawcy, noc D-273, 16.12): fabryka hooka wake `limenWake` ma 14 linii i rejestruje
siedem handlerów oraz komendę `limen` przez nazwane funkcje, w tej samej kolejności co przy `e2f7d7f3`. Stan sesji to
jeden typ `WakeSession`, przekazywany przez referencję jako `hook`; około 30 dawnych zmiennych `let` i zbiorów to jego
pola, czytane w chwili wywołania. Wszystkie części zostają w `hook/wake.ts` (żaden plik `src/` się nie zmienia), więc
z ratchetów zmienia się tylko `DEBT_SUPPRESSIONS`, który traci wpis `hook/wake.ts`. Stan: zamknięty 16.12, bramka
4316/4316 z testami hooka bez zmian, recenzja PASS w rundzie 1. -->

# R-233 outcome

## What was done

1. **The factory is 14 lines** (Change 1). `export default function limenWake(pi)` keeps its name, its signature and
   its default export (`hook/wake.ts:310`). It calls `markHookStart("wake")`, makes the state (`wakeSession(pi)`), and
   registers the handlers through named functions in the order of `e2f7d7f3`:

   | Order | Pi event | Named function | At `e2f7d7f3` |
   |---|---|---|---|
   | 1 | `session_start` | `startInSession` (`:381`), with `beginSession`, `resetSession`, `watchJobs` | `:1139` |
   | 2 | `message_start` | `enterWakes` (`:508`) | `:1228` |
   | 3 | `message_end` | `answerWakes` (`:540`) | `:1253` |
   | 4 | `before_agent_start` | `sweepAtRunStart` (`:571`) | `:1280` |
   | 5 | `agent_settled` | `settleWakes` (`:588`) | `:1293` |
   | 6 | `session_shutdown` | `stopAtShutdown` (`:614`) | `:1312` |
   | – | the return in a job's session (`LIMEN_JOB`) | the factory | `:1335` |
   | 7 | `tool_call` | `refuseLongSleeps` (`:648`) | `:1344` |
   | 8 | the `limen` command | `registerLimenCommand` (`:672`) | `:1364` |

2. **The session's state is one type** (Change 2). `type WakeSession` (`hook/wake.ts:225`) holds each `let` of the
   factory and each `Set` and `Map` it shared (the watcher and the timers, the session and its generation, the jobs
   folder, the Herdr pane and its metadata, the status line, the listing and its cache, the sweep's flags, the pending
   and active deliveries, the limit end, the project's wakes), each with its comment of `e2f7d7f3`, plus `readonly pi:
   Pick<PiApi, "sendMessage">`, through which `injectWake` sends each wake. `wakeSession(pi)` (`:327`) gives each field
   the value its declaration had, `herdrSeq: Date.now()` included. `PendingDelivery`, a type inside the factory before,
   is a type of the module (`:200`). The factory keeps no `let`; each handler, the command, and each part they call
   take the one object and read its fields when they run, so no former `let` is copied into a local at registration
   (the ticket's Risk). The watcher's `error` listener closes `hook.watcher`, the watcher of that moment, as the old
   closure closed the `let` of that moment.
3. **Behaviour does not change** (Change 3). Each former inner function is a function of the module, in the order of
   `e2f7d7f3`, from `hookSettled` (`:714`) to `projectToWake` (`:1577`); each takes the state as its first parameter
   `hook`, and each body is the old one with `hook.` before a field of the state and `hook` passed to the parts it
   calls. `oweWake` read no field of the state and takes none. The `session_start` handler's body, 86 lines, is cut in
   order at three points: `startInSession` checks the session and makes the jobs folder; `beginSession` registers the
   project and the session, raises the generation, and starts the deliveries once the registration holds;
   `resetSession` holds the 29 resets of the state between the generation and the `started` promise, in their order;
   `watchJobs` starts the watcher, the timer and the first sweep. Every `catch` and rejection handler is the same code in
   the same file. No function needs a `biome-ignore`; `git grep -n -e 'biome-ignore' -- hook/wake.ts` finds none.
4. **The ratchets** (Change 4). `DEBT_SUPPRESSIONS` loses `"hook/wake.ts: lint/complexity/noExcessiveLinesPerFunction"`
   (`test/structure.test.ts`, one line removed). No handler moves to another file, so `THROWLESS_HANDLERS` keeps
   `"hook/wake.ts": 20` and every other count. The scans that name places in `hook/wake.ts` still find them:
   `WRITE_EXCEPTIONS`' `dropFooter` (a function declaration of that name now), `JOB_FOLDER_READERS`' `jobFoldersSync`,
   and the limit registry's `SUMMARY_ABOVE` and `jobDisplay` (`test/limit-registry.test.ts`). No other test file
   changes.

Choices `taste.md` leaves open (the ticket's `## Change` and Decision 1 let the implementer choose):

- **No part moves to `src/`.** Change 2 allows a move by subject and Decision 1 allows `hook/wake.ts`; every part stays
  there, so no ratchet entry changes its file (the write exception of `dropFooter`, the job folder reader, the two
  places of the limit registry, the 20 handlers, the Herdr variables read from `process.env`). The file grows from 1696
  to 1886 lines, by the state's type, its initial value and the functions' signatures.
- **The state's type is `WakeSession`, its parameter `hook`.** The type follows `SteeringSession`. The parameter is not
  named `state`, since three moved bodies name a job's state `state` (`notifyHerdr` and `sendCompletion` take it as a
  parameter, `sendSummary` holds it in a local), and a rename there would change those bodies.
- **The state holds `pi`.** `injectWake` is the end of a chain of nine calls from `sweep`; a field keeps `pi` out of
  each signature on the way.
- **One function per handler,** each named for what it does, as `steerInToolResults` and `steerWhileHeld` of
  `hook/steering.ts`; each takes `Pick<PiApi, "on">` (`"registerCommand"` for the command) and the state.

## Proof

All from the repository root, by D-161 (a) without the full gate; plain `node --test`, no private TMPDIR.

| Command | Exit | Counts |
|---|---|---|
| Baseline at HEAD before the change: `node --test test/hook/wake.test.ts` | 0 | 69 / 69 pass |
| AC-1: `node --test test/hook/wake.test.ts test/cli/group.test.ts test/runtime/pi-api.test.ts test/fake-engine.test.ts test/old-names.test.ts` | 0 | 284 / 284 pass |
| AC-2: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 139 / 139 pass |
| AC-3: `git grep -n -e 'biome-ignore' -- hook/wake.ts` | 1 | no line |
| AC-4: `npx biome check --error-on-warnings hook src` | 0 | 234 files |
| AC-5: `npx tsc --noEmit` | 0 | |
| AC-6: `git diff --stat -- test` | | `test/structure.test.ts` only, 1 deletion |
| `node --test --test-name-pattern="a killed wrapper is reaped at once" test/cli/seat-sweep.test.ts` (the seat sweep's test that loads `hook/wake.ts`) | 0 | 1 / 1 pass |
| `node --test test/limit-registry.test.ts` (the places `SUMMARY_ABOVE` and `jobDisplay`) | 0 | 19 / 19 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

AC-1 ran before the last edit of the factory's doc comment; AC-2, AC-4 and AC-5 ran after it. In AC-2,
"T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's",
"T-25: outside src/atomic-write.ts no file … except the listed sites", "T-25: the readers of job folders … only
through src/job/record.ts", "T-32: every handler, tool, command and event-bus listener a hook registers goes through
recorded …" (AC-1, `test/runtime/pi-api.test.ts`) and "T-27: the biome-ignore comments … whose reason holds a debt word
are the listed ones" pass.

## Fails before

None, by AC-6: no mechanism of Limen changes and no test but the ratchet changes, so no test fails at `e2f7d7f3`'s code
for this change, and `fails-before.mjs` was not run. The main session's gate, run alone: `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-233.gate` → exit 0, 4316/4316, tools 872/872, the
same count as R-226's, with every test of the wake hook unchanged. The tests of the wake hook are the proof, unchanged: 69 / 69 of
`test/hook/wake.test.ts` before the change and after it.

## Deviations from the ticket

1. **The formatter wrapped four statements differently.** With the `hook` argument and one tab less of indentation,
   Biome's formatter puts `notifyHerdr`'s `headline` on one line, and splits the last `notify` of the `limen` command,
   `stampSweep`'s `atomicWriteSync` call and `sendSummary`'s `injectWake` call (with a trailing comma, review round 1
   note 3) over several lines; the expressions are those of `e2f7d7f3`.
2. **The new functions and `PendingDelivery` have doc comments, and each part has a declared return type** (`void`,
   `boolean`, `Promise<void>` …) where the closure's was inferred; the reviewer reads both as declarations, not as
   changed bodies.

## Unmeasured

None: the change has no behaviour of its own, and the tests above run every handler.

## Open points

- The comparison of each moved body with `e2f7d7f3` was by reading: this run could not execute an inline script that
  diffs the normalised lines, so the reviewer's comparison (AC-6) is the check. `git diff -U0 -- hook/wake.ts` shows no
  hunk before line 198 or after the factory's end, so the code outside the factory is unchanged. Closed by review
  round 1: a word diff ignoring whitespace against `e2f7d7f3` shows only the `hook.` prefix, `hook` passed as an
  argument, arrow constants become functions with return types, and the formatter's wraps.
- The 20 handlers of `hook/wake.ts` in `THROWLESS_HANDLERS` and its `catch {}` blocks stay for R-234, which depends on
  this ticket.
