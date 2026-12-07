<!-- PL: Wynik R-176 (A-107, D-234 (5)), z 7.12; bramka sesji głównej zielona, recenzja PASS w rundzie 1. Każdy hook Limena zaznacza początek swojej fabryki
znacznikiem wydajności procesu (src/runtime/start-times.ts), hook komunikacji przy `session_start` z powodem `startup`
dopisuje przed wiadomością kontekstową jeden wpis `limen-start-times`, a linia LOOK 5.10 kontroli seata rozpisuje start
koordynatorów i najnowszego joba na kroki. Nowe testy padają przed zmianą z oczekiwanego powodu i przechodzą po niej;
odstępstwa: porażkę wpisu hook zapisuje jak porażkę cen (T-01), a atrapa Pi dostała `appendEntry`. -->

# R-176 outcome: each step of a coordinator's and a job's start is timed on the seat

## Done

1. **`src/runtime/start-times.ts` (new, Change 2).** `START_TIMES_TYPE` (`"limen-start-times"`), `markHookStart(hook)`
   (a `performance.mark` from `node:perf_hooks` named with the prefix `limen-hook-start:` and the hook's name) and
   `startTimes()`, which gives `{ process, hooks: [{ hook, at }] }`: `process` is `performance.timeOrigin`, `at` is the
   origin plus the mark's start time, both rounded to whole milliseconds, the hooks in the order of their marks, and
   only marks with the prefix. The module imports nothing but `node:perf_hooks`, so the jiti of each hook loads little
   more. Its head comment says what the entry is for (A-107, step 5.10) and why a process mark: Pi loads each hook by a
   jiti of its own with its module cache off (fact 4), while Node's performance timeline is one per process (T-38: no
   trace outside the process and the entry).
2. **The eight hooks (Change 3).** The first statement of each default export of `hook/wake.ts`, `communication.ts`,
   `statusline.ts`, `handoff.ts`, `group-peer.ts`, `finish.ts`, `steering.ts` and `rate-limit.ts` is
   `markHookStart("<its name in hookSet>")`, before any gate that returns early, so a hook that registers nothing in a
   session still marks its start.
3. **`src/runtime/pi-api.ts` (Change 4).** `PiApi` gains `appendEntry(customType: string, data?: unknown): void`, with a
   doc comment that cites Pi's `core/extensions/types.d.ts:1316-1317` and E-11.
4. **`hook/communication.ts` (Change 5).** The factory takes `Pick<PiApi, "on" | "sendMessage" | "appendEntry">`. The
   `session_start` handler reads the event's `reason`; for `startup` only it first appends
   `pi.appendEntry(START_TIMES_TYPE, startTimes())`, then builds and sends the context message as before, then runs the
   price capture. Both the entry and the price capture are side channels: `sideWork` runs each and collects its
   failure instead of throwing it, and once the message is sent `keepFailures` keeps them, in order, where
   `limen status` names them: in a job as a side failure of its record and a log line (channel `start-times` or
   `prices`), in a coordinator's session in the refusal file of its process (field `pi.appendEntry` or
   `context.modelRegistry`). A failure that cannot be kept goes on to Pi as an environment error,
   `START_TIMES_NOT_RECORDED` or `PRICES_NOT_RECORDED`, never as a guard's refusal. The price capture keeps its
   behaviour and its messages; only where its failure is kept moved into the shared functions (Deviation 1).
5. **`adrian-rebuild/tools/seat-check.mjs` (Change 6).** 5.10's `startTimes` LOOK keeps its two totals and adds, before
   the jiti sentence, `steps of <project>'s start: …` for each coordinator and `steps of job <id>'s start: …` for the
   newest job, in seconds with one decimal. A coordinator's steps come from the first `limen-start-times` entry of its
   session files since the registration's start: registration → process, process → first hook, each hook → the next,
   last hook → session start (the entry's own time), session start → context message (the first `limen-context` at or
   after the entry). A job's come from the first such entry at or after `record.startedAt`, so an entry that a continued
   session copies from its parent does not count: spawn → process, the same Pi steps, session start → first turn (the
   first `message` entry at or after the entry). A session without such an entry gives "no start times (a session
   started before R-176)". An entry whose data has no process start and hook starts fails the line with its data. The
   line stays a LOOK with no bound. The tool imports `START_TIMES_TYPE` from the module, so the type has one source.
6. **`docs/setup.md` (Change 7).** After the sentence on when the communication hook sends the context message, one
   sentence names the `limen-start-times` entry, what it holds, and that Pi keeps it out of the model's context.
7. **Tests (Change 1).**
   - `test/runtime/start-times.test.ts` (new): two tests. After `markHookStart("a")` and `markHookStart("b")`,
     `startTimes()` gives `process` equal to `Math.round(performance.timeOrigin)` and the hooks `a`, `b` in order,
     every time a whole number, none before the process or after now. A mark that is not a hook's start is left out.
   - `test/runtime/hook-set.test.ts`: "A-107: every hook of a coordinator's and a job's session, group-peer included,
     first marks its start with its own name". It reads each hook that `hookSet` names for both sessions with
     `group-peer` through the TypeScript syntax tree and requires that the first statement of the default export calls
     the `markHookStart` imported from `src/runtime/start-times.ts` with the hook's name. The fake `pi` of the existing
     group-peer test gains `appendEntry() {}`, which the factory's type now requires.
   - `test/hook/communication.test.ts`: `loadHook` records the entries and the order of `appendEntry` and
     `sendMessage` calls and takes an optional `appendEntry`. Four new tests: at `startup` one `limen-start-times`
     entry whose data equals `startTimes()`, before the `limen-context` message; at `reload`, `new`, `resume` and `fork`
     no entry; when `appendEntry` throws, a coordinator sends its context message and keeps the failure in its refusal
     file, and a job sends its `context.md` and keeps a `start-times` side failure in its record and log.
   - `adrian-rebuild/tools/test-seat-check.mjs`: two tests of 5.10's LOOK line. One gives alpha's coordinator a session
     since a later registration and the running job's session each a `limen-start-times` entry and checks the exact
     line with every step; beta, without an entry, gets the "no start times" text. The other checks that the passing
     seat, whose sessions hold no entry, names both coordinators and the job that way.
   - `test/runtime/pi-contract.test.ts`: the fixture's `ExtensionAPI` gains Pi's `appendEntry`, and a new test fails
     the contract when it lacks it (Deviation 3).
   - `test/fake-engine.mjs` and `test/fake-session.mjs`: the fake's `pi` gains `appendEntry`, which appends Pi's
     `custom` entry to the fake session (Deviation 2).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-176.fails
test/runtime/start-times.test.ts test/hook/communication.test.ts test/runtime/hook-set.test.ts` → exit 0, with the line
"test/runtime/start-times.test.ts, test/hook/communication.test.ts, test/runtime/hook-set.test.ts fail at HEAD (exit
1)". It counted 6 tests: 3 pass and 3 fail. `start-times.test.ts` and `communication.test.ts` fail at their import,
since `src/runtime/start-times.ts` is new (`ERR_MODULE_NOT_FOUND`). In `hook-set.test.ts` the three existing tests
pass and the new scan fails for the expected reason, no hook marks its start:

```
✖ A-107: every hook of a coordinator's and a job's session, group-peer included, first marks its start with its own name
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +   'group-peer': 'if (!ownHooks(process.cwd()).includes("group-peer")) {\n\t\treturn;\n\t}',
  +   'rate-limit': 'const root = transport("LIMEN_CONTEXT_ROOT");',
  +   communication: 'let lastTouch: string | undefined;',
  …
  -   'group-peer': 'markHookStart("group-peer")',
  -   'rate-limit': 'markHookStart("rate-limit")',
  -   communication: 'markHookStart("communication")',
```

To show that the communication tests fail for their own reason too, I ran them in the working tree after I wrote
`src/runtime/start-times.ts` and before I changed the hook:
`node --test --test-name-pattern="A-107|appendEntry throws" test/hook/communication.test.ts` → exit 1, 4 tests, 1 pass
(no entry at the other reasons, as at `HEAD`), 3 fail. The `startup` test got `[["message limen-context"], []]` where it
expected `[["entry limen-start-times", "message limen-context"], [{ customType: "limen-start-times", data: … }]]`; the two
`appendEntry throws` tests found no refusal file (`ENOENT … .limen/refusals`) and no job log (`ENOENT … /log`), since
nothing was kept. At the same point `node --test --test-name-pattern="R-176" adrian-rebuild/tools/test-seat-check.mjs`
→ exit 1, 2 tests, both failing: the 5.10 line ended after the two totals with the jiti sentence and had no `steps of …`
parts.

## Proof

All commands ran from the repository root on the final tree. The implementer did not run the full gate (D-161 (a));
the main session ran it (AC-7): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-176.gate` →
exit 0, the product's tests 3176/3176 and the rebuild's tools 800/800. Review round 1: PASS (`review.md`).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/runtime/start-times.test.ts` (AC-1) | 0 | 2 / 2 pass |
| `node --test test/hook/communication.test.ts` (AC-2) | 0 | 82 / 82 pass |
| `node --test test/runtime/hook-set.test.ts` (AC-3) | 0 | 4 / 4 pass |
| `node --test test/runtime/pi-contract.test.ts` (AC-4) | 0 | 36 / 36 pass, the vendor-copy test of Pi 1.5.1 included (0 skipped) |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (AC-5) | 0 | 354 / 354 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-176.fails test/runtime/start-times.test.ts test/hook/communication.test.ts test/runtime/hook-set.test.ts` (AC-6) | 0 | 6 at `HEAD`: 3 pass, 3 fail |
| `node --test --test-concurrency=4 --test-timeout=180000 test/fake-engine.test.ts test/s1-spawn.test.ts test/s3-finish-wake.test.ts test/s4-steering.test.ts test/s8-groups.test.ts test/hook/*.test.ts test/runtime/*.test.ts test/structure.test.ts test/references.test.ts test/cli/status.test.ts test/cli/show.test.ts test/cli/stats.test.ts test/cli/continue.test.ts test/job/continuation.test.ts test/job/usage.test.ts test/seat/coordinator.test.ts test/limit-registry.test.ts test/project/owner-files.test.ts test/cli/init.test.ts` (every hook, the runtime, the fake engine and the scenarios that run the real hooks on it, the scans of `src/` and `hook/`, the comment identifiers, and the reads that show side failures and refusals) | 0 | 1043 / 1043 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/runtime/start-times.ts src/runtime/pi-api.ts hook test/runtime/start-times.test.ts test/hook/communication.test.ts test/runtime/hook-set.test.ts adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs` (AC-8) | 0 | 15 files |
| `npx biome check --error-on-warnings test/fake-engine.mjs test/fake-session.mjs test/runtime/pi-contract.test.ts` | 0 | 3 files |
| `node adrian-rebuild/tools/check.mjs` (AC-8) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

AC-9 (judgment). The entry is a Pi `custom` entry in the session file only: `src/runtime/start-times.ts` writes no
file, and no Limen record gains a field (the record changes only when the entry fails, by the existing side-failure
list, Deviation 1). Pi keeps it out of the model's context: `sessionEntryToContextMessages` in the vendored
`core/session-manager.js` returns no message for a plain custom entry ("Plain custom entries are display/state entries
and do not participate in context"). I read every vendored line the ticket quotes, and each says what the ticket relies
on: `core/extensions/loader.js` 470–498 (`createJitiImpl(import.meta.url, { moduleCache: false, … })` per module), 519–546
(`initializeExtension` calls the factory right after `loadExtensionModule`), 559–583 (the `for (const extPath of paths)`
loop awaits each `loadExtension`); `core/agent-session.js` 2775–2776 (`_applyExtensionBindings`, then
`emit(this._sessionStartEvent)`), 226 (`reason: "startup"` unless the config names another), 2879–2883 (`appendEntry`
calls `sessionManager.appendCustomEntry`); `core/extensions/types.d.ts` 1316–1317 ("not sent to LLM");
`core/session-manager.js` 913–925 (`type: "custom"`, `customType`, `data`, `timestamp`) and 795–814 (`_persist` writes
nothing before `_hasConversation()`, which holds once a user or assistant message exists). Neither Pi's bundle nor the
bridge 5.0.3 calls `performance.clearMarks`, so no one removes the marks before `startTimes()` reads them.

## Deviations

1. **The entry's failure is kept, as T-01 requires.** The ticket says a throw of `appendEntry` "is caught and the
   handler goes on". A silent catch would make the error vanish (T-01: a side channel keeps the work going only by
   recording its failure where `limen status` shows it). So the failure is kept exactly as the price capture's in the
   same handler already was. To keep both in order, the handler collects the failures of both side channels
   (`sideWork`) and keeps them after the message (`keepFailures`), and `keptFailure` takes the channel's name, field and
   code instead of the price capture's constants. The price capture's messages, field, channel and code are unchanged,
   and its existing tests pass unchanged. New: the channel `start-times`, the refusal field `pi.appendEntry`, and the
   error code `START_TIMES_NOT_RECORDED` when the failure cannot be kept. A start that fails before its message (for
   example `NO_PUBLISHED_COPY`) keeps no side failure, since its own error reaches Pi; the doc comment says so.
2. **The fake engine has `appendEntry` (`test/fake-engine.mjs`, `test/fake-session.mjs`).** Neither file is named in the
   ticket's Change. Without it, every scenario that runs the real communication hook on the fake would record a
   `start-times` side failure in its job's record, and the fake would not offer the Pi API the hook uses (T-31). It
   appends Pi's `custom` entry, which no model call of the fake holds, as in Pi.
3. **`test/runtime/pi-contract.test.ts`.** Its fixture's `ExtensionAPI` gains Pi's own declaration
   `appendEntry<T = unknown>(customType: string, data?: T): void`, without which AC-4's passing case fails, and one test
   that the contract names a Pi without `appendEntry`, like the existing test for `getCommands`.
4. **`process` is rounded.** Change 1 says `process` equals `performance.timeOrigin`; Change 2 says both times are
   rounded to whole milliseconds. The test compares `process` with `Math.round(performance.timeOrigin)`, which follows
   Change 2 and keeps every step on one whole-millisecond clock.
5. **The scan test is in `test/runtime/hook-set.test.ts`**, one of the two places the ticket allows, so that each of
   the three files of AC-6 fails at `HEAD` by itself.

## Unmeasured

- The breakdown of a real start on the seat: `unmeasured` here. No metric of `plan.md` → `## Measurement` (M-01–M-13)
  covers start time; seat step 7.9 (`## Deployment`) reads the steps that 5.10 now prints, and the ticket that cuts the
  slow step or sets 5.10's bound follows from those numbers (Decisions, first entry).
- The cost of the marks themselves: one `performance.mark` per hook factory and one `appendEntry` per process start;
  not measured, expected to be far below the 0.1 s that 5.10 shows.

## Open points

From review round 1 (`review.md`), none blocking:
1. In a coordinator, when the entry and the price capture both fail at one start, the refusal file of the process keeps
   the newest, the price failure; the missing entry still shows in 5.10 as a start without start times.
2. `keepFailures` stops at the first failure it cannot keep; the second goes to the same place, so it would fail for the
   same reason, and the error that reaches Pi names the first.
3. 5.10 prints the hook names of a job's `limen-start-times` entry checked only as strings; a job can write its session
   file, as it can the other session data the LOOK lines quote. The main session reads seat output as data.
