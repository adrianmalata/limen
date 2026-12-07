<!-- PL: Ticket R-176 (A-107, low; D-234 (5)): start koordynatora trwa 15–18 s do wiadomości kontekstowej, a job
11 s do pierwszej tury, i nie wiadomo, który krok zabiera ten czas. Zmiana: każdy hook Limena zaznacza początek swojej
fabryki znacznikiem wydajności procesu, hook komunikacji przy pierwszym `session_start` dopisuje do sesji Pi jeden wpis
z czasem startu procesu i tymi znacznikami, a krok 5.10 kontroli seata rozpisuje start na kroki. Skrócenie wolnego
kroku dostaje osobny ticket po pomiarze 7.9 (D-183). Stan: aktywny od 7.12, tryb delegated, API pi. -->

# R-176 Each step of a coordinator's and a job's start is timed on the seat

## Problem

A-107 (low), its Decision `fix — R-176 (D-234)`; its Evidence, quoted from `audit.md`: "block `coordinator` at a0.6.1
(2026-12-07, twice), LOOK 5.10: from the start tool's registration to the session's context message, ledger 17.9 s,
limen-scratch 14.6 s, synchronizer 15.8 s; from a spawn to the job's first turn 10.6 s (the review of F007) and 11.0 s
(the worker of 5.11). The hook sends the context message at Pi's `session_start` (`hook/communication.ts` at HEAD), so
the time is the start tool, Pi's start, the hooks' load with jiti's cache off and the bridge's start. 5.10's bound
(`plan.md` → Deployment) is "a few seconds"; R-065 measured the hook's load alone on the laptop at a median of 333.4
ms." Its Direction: "each step of a start is timed on the seat, the step that takes the seconds is named, and it is cut
or the bound is set from the measurement (R-176, D-234)."

Facts at `2ce23b20`:
1. 5.10 (`adrian-rebuild/tools/seat-check.mjs`, `startTimes` and `coordinatorStart`) prints two totals only: from the
   registration's `startedAt` to the first `limen-context` entry of the coordinator's session files since the start,
   and from the newest job's `record.startedAt` to the first `message` entry of its session.
2. The coordinator: `seat/coordinator.ts`, `start`, registers (`registerCoordinator`, `startedAt`), then names the tab
   (`nameTab`), makes the sessions folder and runs Pi in its scope (`platform.scopedCommand`, `input.run`). A job:
   `src/job/creation.ts`, `createJob`, writes `startedAt` into the starting record before the worktree is made; the
   worktree, the wrapper, the scope and Pi follow.
3. The hooks each session loads, in order (`src/runtime/hook-set.ts`, `hookSet`): the coordinator's `wake`,
   `communication`, `statusline`, `handoff` and, with groups on, `group-peer`; a job's `finish`, `steering`,
   `communication`, `rate-limit` and, for a member, `group-peer`. Both pass `--no-extensions` and name the bridge last
   (`src/runtime/coordinator-session.ts`, `coordinatorArgv`; `src/runtime/engine.ts`, the `--extension` loop), so these
   and the bridge are all the extensions Pi loads.
4. Pi 1.5.1 loads the extensions one after another, each module by a new jiti with `moduleCache: false`, and calls each
   factory right after its import (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/extensions/loader.js`,
   `loadExtensionModule`, lines 470–498: `createJitiImpl(import.meta.url, { moduleCache: false, … })`;
   `initializeExtension` and `loadExtension`, lines 519–546; `loadExtensionsInternal`, lines 559–583: `for (const
   extPath of paths) { … await loadExtension(…) … }`). So no module of one hook is shared with another, while Node's
   performance timeline (`performance.mark`, `performance.timeOrigin`) is one per process.
5. Pi emits `session_start` once the extensions are bound
   (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js`, lines 2775–2776:
   `this._applyExtensionBindings(this._extensionRunner); await this._extensionRunner.emit(this._sessionStartEvent);`),
   to each extension's handlers in load order; its reason is `startup` unless the config names another (line 226).
6. `appendEntry(customType, data)`: "Append a custom entry to the session for state persistence (not sent to LLM)"
   (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/extensions/types.d.ts`, lines 1316–1317);
   `agent-session.js`, lines 2879–2883, calls `sessionManager.appendCustomEntry`, which makes an entry `type: "custom"`
   with its `customType`, `data` and `timestamp` (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/session-manager.js`,
   lines 913–925); `_persist` (lines 795–814) writes the entries held so far once the session holds a conversation
   (D-207 (3)), so an entry appended at `session_start` reaches the file with the first turn.
7. Limen's `PiApi` (`src/runtime/pi-api.ts`) has no `appendEntry`; `test/runtime/pi-contract.ts` (`apiMembers`,
   `apiFits`) checks it against Pi's `ExtensionAPI`. No hook appends an entry today.
8. `hook/communication.ts`, `deliverContext`: the `session_start` handler reads the event (`piEvent`), builds the
   context message and sends it when the session holds none.
9. Pi's own `PI_TIMING=1` (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/timings.js`) prints its
   startup steps to stderr before the mode runs (`dist/main.js`, lines 826–865): the coordinator's stderr is its pane,
   and it ends before `session_start` and knows nothing of Limen's steps, so it is not used.

Rules: z. 40 (measure before a change of the cost), z. 31, T-25 (1) (one module for the start times), T-38 (a mark
leaves no trace outside the process and the session).

## Change

1. Tests first, failing at `2ce23b20`:
   - `test/runtime/start-times.test.ts` (new): after `markHookStart("a")` and `markHookStart("b")`, `startTimes()` gives
     `process` equal to `performance.timeOrigin` and `hooks` as `[{ hook: "a", at }, { hook: "b", at }]` in that
     order, each `at` an epoch time in whole milliseconds, not before `process`; a performance mark that is not
     Limen's is not among them.
   - The same file, or `test/runtime/hook-set.test.ts`: every hook that `hookSet` names, for both sessions and with
     `group-peer`, marks its start with its own name as the first statement of its default export (a scan of the
     hook's source with `typescript`, as `test/runtime/mistake-guard.test.ts` reads imports).
   - `test/hook/communication.test.ts`: at `session_start` with reason `startup` the hook appends one entry of custom
     type `limen-start-times` whose data is `startTimes()`'s, before it sends the context message; with reason
     `reload`, `new`, `resume` or `fork` it appends none; when `appendEntry` throws, the context message is sent as
     before.
   - `adrian-rebuild/tools/test-seat-check.mjs`: 5.10's LOOK names the steps of a coordinator and of the newest job
     from their `limen-start-times` entries (a fixture session of each), and says "no start times (a session started
     before R-176)" for a session without one.
2. `src/runtime/start-times.ts` (new): `START_TIMES_TYPE` (`"limen-start-times"`), `markHookStart(hook)` (a
   `performance.mark` with Limen's prefix and the hook's name, from `node:perf_hooks`) and `startTimes()` (`{ process:
   performance.timeOrigin, hooks: [{ hook, at }] }` from the marks with that prefix, in the order made, `at` the
   origin plus the mark's start time, both rounded to whole milliseconds). Its head comment says what the entry is
   for (A-107, 5.10) and why a process mark: Pi loads each hook with its own module cache (fact 4).
3. `hook/wake.ts`, `hook/communication.ts`, `hook/statusline.ts`, `hook/handoff.ts`, `hook/group-peer.ts`,
   `hook/finish.ts`, `hook/steering.ts`, `hook/rate-limit.ts`: the first statement of each default export is
   `markHookStart("<its name in hookSet>")`.
4. `src/runtime/pi-api.ts`: `PiApi` gains `appendEntry(customType: string, data?: unknown): void`, as Pi types it
   (fact 6).
5. `hook/communication.ts`: the `session_start` handler, for reason `startup` only, first appends
   `pi.appendEntry(START_TIMES_TYPE, startTimes())`, then builds and sends the context message as today; a throw of
   `appendEntry` is caught and the handler goes on, since a measurement never stops a session's start. The entry's own
   `timestamp` is the session's start as this hook sees it.
6. `adrian-rebuild/tools/seat-check.mjs`, 5.10's `startTimes` LOOK: beside today's two totals, the steps of each
   coordinator's newest start and of the newest job, in seconds with one decimal: for a coordinator, registration →
   Pi's process start (the tab, the scope, Node's start), process → first hook (Pi's own start and the first hook's
   load), each hook → the next (that hook's load and the factory before it), last hook → session start (the bridge's
   load, Pi's session, and the `session_start` handlers of the hooks before `communication`), session start → context
   message; for a job, `record.startedAt` → Pi's process start (the worktree, the wrapper, the scope), the same Pi
   steps, and session start → first turn. It stays a LOOK, with no bound.
7. `docs/setup.md`: where it says what the communication hook does at a session's start, one sentence names the
   `limen-start-times` entry and that the model never reads it.

## Out of scope

- The cut of the slow step, or 5.10's bound: a ticket the session files from 7.9's numbers (Decisions, first entry).
- Pi's `PI_TIMING` (fact 9), and `limen stats` reading the entry.
- The times of the start tool's checks before the registration: they precede A-107's interval.

## Acceptance

- AC-1: `node --test test/runtime/start-times.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts` → exit 0.
- AC-3: `node --test test/runtime/hook-set.test.ts` → exit 0.
- AC-4: `node --test test/runtime/pi-contract.test.ts` → exit 0.
- AC-5: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-176.fails
  test/runtime/start-times.test.ts test/hook/communication.test.ts test/runtime/hook-set.test.ts` → exit 0; its run in
  `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-176.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings src/runtime/start-times.ts src/runtime/pi-api.ts hook
  test/runtime/start-times.test.ts test/hook/communication.test.ts test/runtime/hook-set.test.ts
  adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): the entry adds no file and no field to Limen's records, the model never reads it (fact 6), and every
  quoted line of the vendored Pi code says what the ticket relies on.

## Migration

None: a new custom entry in Pi's session file, which no reader of Limen requires; a session started before this
release holds none, and 5.10 says so.

## Risk

- A hook that is no longer first in its factory's work, or a new hook without its mark: the scan of Change 1 fails.
- A start whose session never gets a turn writes no entry (fact 6); 5.10 then names the session as one without start
  times.

## Rollback

`git revert $(git log --format=%H --grep='^R-176:' adrian-rebuild)`.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-88` under D-183, a ticket split): R-176 times the steps; the cut of the step that
  takes the seconds, or 5.10's bound when no step can be cut, is a ticket the session files from 7.9's numbers, since
  no design of a cut can be checked before the step is named (A-107's Direction allows either). R-176's title drops
  "and the slow step is cut", and 7.9 reads the breakdown 5.10 prints.
- 2026-12-07 (settled by `limen-rebuild-88` under D-183, how a decided fix is built): one process mark per hook and one
  custom entry, not a field in the registration or the job's record, so no on-disk record of Limen changes and the
  hooks' load, which the record cannot see, is timed in the same place as Pi's start; the entry's own `timestamp`
  stands for the session's start, so its data holds only the process start and the marks.
- 2026-12-07 (review round 1, finding 1, accepted by `limen-rebuild-88`): Change 5's caught failure of `appendEntry` is
  kept where `limen status` names it, as the price capture's in the same handler (channel `start-times`, field
  `pi.appendEntry`, code `START_TIMES_NOT_RECORDED`), since T-01 forbids a failure that vanishes (`outcome.md` →
  Deviation 1).
