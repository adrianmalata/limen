<!-- PL: Ticket R-234 (etap 9, część R-082 według D-269): hooki dostarczania (`hook/wake.ts`, `hook/steering.ts`,
`hook/finish.ts`) i `src/job/wake-delivery.ts` przestają połykać błędy: każdy z 40 handlerów, które dziś kończą się bez
rzutu, rzuca dalej, sprawdza jawny warunek albo idzie przez `bestEffort` z R-235 do zlewu widocznego w `limen status`
(rekord joba albo plik odmów procesu koordynatora). Zamyka notatki N8 (uszkodzenie jednego joba nie zatrzymuje budzenia
pozostałych), N9 (odrzucenie wpisu sterowania i rekursywny `watch`) i część N12 (`registerProject`). Stan: napisany
16.12 przy `610ffb19` (szkic z 16.12 przy `f6f5ca8b`, sprawdzony po R-235, który dodał `src/side.ts`), sprawdzony
ponownie przy `c61ac6f7` po R-227; zamknięty 16.12 (PASS w rundzie 2), z decyzją 3 o
synchronicznym `bestEffortSync` po pytaniu implementera i poprawkami rundy 1 w decyzjach 4–6. -->

# R-234 The hook delivery names every failure: wake, steering, finish and wake delivery
Vision: V-3

## Problem

- T-01 (`taste.md`), Rule: "An error on the main path always propagates … A side channel may keep the work going only
  through one best-effort function, which records the failure in the job record or log and makes it visible in `limen
  status`. An expected absence (`ENOENT`, a dead process) is an explicit condition, never a catch-all." Its entry of
  2026-12-14 (D-269 (2)): the scan "counts every catch clause and every rejection handler that can end without a throw,
  outside `bestEffort` and outside an explicit absence check, and brings that count to zero; a catch that rethrows or
  wraps the error stays where it is."
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended … 4 by §4 4 (`bestEffort` in
  `src/side.ts`)". §4 item 4: "moving `failLog`, finalize's `sideFailure` collection and the hooks' side writes onto
  it; the T-01 scan then allows a swallowing handler only there". Open point 11: a value handler that is an absence in
  spirit "needs an explicit `missingPath` check, which may surface failures (permissions) that today pass silently on
  the seat", listed in that part's `outcome.md`.
- `evidence/inventories/R-082.md` §7, row R-234: "`hook/wake.ts` (9 `catch {}`, `registerProject`, `watch`,
  `undamaged`), `hook/steering.ts` (7), `hook/finish.ts` (1), `src/job/wake-delivery.ts` (10)"; N8, N9 (steer,
  `EACCES`), N12 (`registerProject`); 4(b)4; after R-233. §6, Hook delivery: "N8: an `EACCES` on one job's `result`
  still wakes the next job and names the first; N9: a failing `reject` logs and later entries go; `registerProject`
  failure is visible".
- The notes of `## Tickets` this ticket takes (the inventory's §0.2):
  - N8: "in the wake hook (`hook/wake.ts`) a failure that is not `BAD_DATA` (an `EACCES` on a job's `result` or
    `record.json`) passes the `undamaged` guards and ends the sweep's `observeEach` in `finishSweep`'s `catch {}`, so
    the jobs after it get no wake and nothing names it; the first sweep's `observeAdvisories` runs outside the guard.
    The guard names every failure of one job as that job's damage and goes on with the others (T-01)."
  - N9, its hook part (Pi's exit was R-225's, `recovery.ts` R-236's): "When the move to `steer/rejected/` throws, the
    sweep's catch-all ends the loop with no log line and the entries after it wait (T-01). A folder below `.limen/jobs`
    that the coordinator's account cannot read makes the wake hook's `session_start` throw `EACCES` (Node's recursive
    `watch`); the guard of the note of R-051 Round 3 above names it as that job's damage (T-01)."
  - N12, its `registerProject` part: "The wake hook's `session_start` (`hook/wake.ts`) runs
    `registerProject(root).catch(() => {})` (`src/project/seat.ts`), so a failed write of the seat's project registry,
    `keepAcl`'s `REGISTRY_ACL` among them, leaves no trace (the registry stays as it was); R-082 makes it visible (T-01)."
- At `610ffb19`, as at the draft's `f6f5ca8b` and at `c61ac6f7` after R-227 (R-235 and R-227 changed none of the four files; `THROWLESS_HANDLERS` of `test/structure.test.ts:655`: `hook/wake.ts` 20, `hook/steering.ts` 8,
  `hook/finish.ts` 1, `src/job/wake-delivery.ts` 11; no `DEBT_SUPPRESSIONS` entry for them):
  - `hook/wake.ts`: `coordinatorSession` `:161`, `:166`; `keepStartFailure` `:192`; `startInSession` `:401`
    (`mkdirSync` of the jobs folder, then no start and no message); `beginSession` `:424` (N12), `:440`;
    `stopAtShutdown` `:626`; `herdrCall` `:727`; `dropFooter` `:815`; `setStatus` `:825`; `toast` `:1029`; `oweWake`
    `:1241`; `stampSweep` `:1310`; `nameProjectWake` `:1390`; `observeProjectWakes` `:1442`, `:1455`; `finishSweep`
    `:1528` (N8: "Display and delivery are advisory"); `notMigratedReason` `:1620`; `undamaged` `:1649` (only
    `BAD_DATA`, `:1650`); `finishedJobs` `:1788`. `observeAdvisories` (`:1326`) calls `observe` at `:1329` outside
    `undamaged`; `watchJobs`'s recursive `watch` (`:490`) runs in `beginSession` (`:442`) outside any `try`, after
    `hook.active` is set (`:427`); `hook.watcher.on("error", () => {})` (`:492`). A job's damage is named only in the
    chat (`damagedFiles` `:1676`, `ui.notify` `:1526`).
  - `hook/steering.ts`: `limenSteering` `:130`, `:143` (and `watcher.on("error", () => {})` `:139`); `walkInbox`
    `:273` (N9: `reject`, `:384-393`, throws into it, and the entries after it wait); `settle` `:320`, `:326`;
    `inboxEntry` `:359`; `pendingNames` `:405` (any `readdir` failure reads as no entries); `recoverClaim` `:428`.
  - `hook/finish.ts:47`: the `result` write's failure is lost ("only the handoff text is lost").
  - `src/job/wake-delivery.ts`: `claimDelivery` `:129`, `:135`, `:170`, `:175`; `recoverClaim` `:200`; `refreshClaim`
    `:208`; `recordUnconfirmed` `:249`, `:253`; `confirmClaim` `:282`; `claimMarker` `:326` (any failure of an exclusive
    write, not only `EEXIST`); `enrollLegacyRunning` `:356`.
  - `src/side.ts` (R-235): `bestEffort(sink, channel, work)`, whose body holds no named function (the scan's exclusion
    reads the innermost function, `test/structure.test.ts:584`); `SideFailureSink` with a synchronous `add(failure)`;
    `sideFailure`, the record's entry of a failure; `listSink`, for a writer that writes the list later.
  - Sinks that exist: `recordSideFailure` (`src/job/record.ts:1717`) adds a running job's side failure to its record,
    which `limen show` and `limen status --all` name, and its line to the job's log (used by `hook/communication.ts:502`);
    `writeCoordinatorRefusal` (`src/integrations/coordinator-refusals.ts:49`) writes a coordinator process's
    `.limen/refusals/<pid>-<born>.json`, one line of `limen status` each (`refusalLines`, `src/project/summary.ts:487`),
    which `keepStartFailure` (`hook/wake.ts:182`) already uses.

## Change

1. **The four files reach zero.** Each handler of the facts above, and the two `watcher.on("error")` handlers, becomes
   one of: (a) a rethrow or a wrap, where the failure is the hook's main path; (b) an explicit condition (`missingPath`,
   a dead process, or `EEXIST` of an exclusive claim that another process took), rethrowing any other code; (c) a side
   channel through `bestEffort(sink, channel, work)` of `src/side.ts` (R-235) with the sink of Decision 1. Where the scan
   misreads a handler form of (b), the scan changes with a fixture (R-240 `ticket.md` → Risk). `THROWLESS_HANDLERS`
   loses the four entries.
2. **N8.** `undamaged` names every failure of one job, not only `BAD_DATA`, as that job's damage and the sweep goes
   on with the next job; `observeAdvisories` calls `observe` inside it; `finishSweep`'s `catch {}` goes, the sweep's
   display and notice run through `bestEffort`. A job's damage reaches the coordinator's refusal file as well as the
   chat, so `limen status` names it.
3. **N9.** A failed `reject` (or a failed step after the hand-over in `settle`) is that entry's side failure, and the
   walk goes on with the next entry; a failed recursive `watch` of the jobs folder (`EACCES` below `.limen/jobs`) is
   named, the hook starts without the watcher and its sweep timer still runs, so `session_start` no longer throws.
4. **N12.** `registerProject`'s failure (`REGISTRY_ACL` among them) goes through `bestEffort` to the coordinator's
   refusal file, so `limen status` names it; the registry stays as it was.
5. **Tests**, each failing at the commit this ticket starts from: N8, an `EACCES` on one job's `result` (or its
   `record.json`) still wakes the next job and names the first, in the chat and in `limen status`; a damaged job seen
   first by `observeAdvisories` does not stop the sweep; N9, a failing `reject` leaves a side failure in the job's
   record and the next entry is delivered; a jobs folder holding an unreadable folder starts the wake hook, which names
   it; N12, a failing `registerProject` shows in `limen status`; `finish`'s failed `result` write is a side failure in
   the job's record (`test/hook/finish.test.ts:72`'s "writes no line to the job's log" holds for a write that passes);
   one test per file that a side channel's failure reaches its sink. Open point 11's surfaced failures (a permission
   error that passed silently) are listed in `outcome.md`.
6. The ratchets of `test/structure.test.ts` fall by the sites removed; none rises.

## Out of scope

- The wrapper's side channels and `bestEffort` itself (R-235); `hook/communication.ts` and the other hooks (R-238).
- What the hooks deliver: no wake, steer, finish or claim changes its text, timing or file.

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts test/hook/steering.test.ts test/hook/finish.test.ts test/job/wake-delivery.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'catch {' -- hook/wake.ts hook/steering.ts hook/finish.ts src/job/wake-delivery.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src hook test` → exit 0.
- AC-6 (judgment): every new test of Change 5 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); each former handler's new form, (a), (b) or (c), stands
  in `outcome.md`'s table with its reason; no side channel's failure ends a hook's main path, and no main-path failure
  moved onto `bestEffort`.

## Migration

None: `sideFailures` of `record.json` and the refusal files exist and keep their shape.

## Risk

- A failure that today passes silently (a permission error on the seat, open point 11) becomes visible, and a rethrow
  on a path that was silent can stop a hook: (a) only where the hook's own work cannot go on.
- `recordSideFailure` writes a running job's record through the transition function; a hook of a job that has ended
  keeps the log line alone, as that function says.

## Rollback

`git revert $(git log --format=%H --grep='^R-234:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-122` under D-183 and D-186, Adrian's to overturn) The sinks of T-01 for the
   hooks: a failure tied to one job (the steering and finish hooks, a wake delivery of a job) goes to
   `recordSideFailure`, the record's `sideFailures` and the job's log, which `limen show` and `limen status --all` name,
   as `hook/communication.ts` does; a failure of the coordinator's process (the registry, the status line, a notice, the
   watcher, a job's damage seen by the sweep) goes to that process's refusal file through `writeCoordinatorRefusal`,
   which `limen status` lists and the seat sweep removes with the process, and to the chat where the session has one, as
   `keepStartFailure` does. No new file or field. Revisit when: one process's refusal file, which keeps its latest
   entry, hides a failure Adrian needs. A sink that writes has no handler of its own: `SideFailureSink`'s `add` may
   return a promise that `bestEffort` awaits (a change of `src/side.ts` with its test), so a failed write of the sink
   is the hook's main-path failure, as a failed write of the transition is in T-01.
2. (2026-12-16, settled by `limen-rebuild-122` under D-183, Adrian's to overturn) R-234 depends on R-235, which writes
   `bestEffort` in `src/side.ts` (the inventory's 4(b)4 puts the hooks' side writes on it); `## Tickets` row R-234
   gains the dependency.
3. (2026-12-16, the implementer's `BLOCKED`, settled by `limen-rebuild-123` under D-183 and D-186, Adrian's to
   overturn; amends Decision 1 and Out of scope's "`bestEffort` itself") Handlers that Change 1 (c) and Changes 2 and 3
   put on the best-effort function run in synchronous code: `undamaged` (`hook/wake.ts:1646`), whose value about a
   dozen callers take synchronously, among them `claimDelivery`'s `eligible` (`src/job/wake-delivery.ts:143`) and the
   synchronous `WakeReads` of `src/job/wake-text.ts`; steering's `walkInbox`, whose texts the `tool_result` handler
   returns as its patch; `claimDelivery`'s log line, `recordUnconfirmed`, and the wake hook's `setStatus`, `toast`,
   `dropFooter` and `stampSweep`. (1) **(a)** `src/side.ts` gains `bestEffortSync(sink, channel, work): T | undefined`,
   whose sink's `add` is synchronous, with its tests in `test/side.test.ts`; the scan counts no handler in either
   function, with a fixture. A synchronous step's failures collect in memory (the wake hook's `damaged` map, the
   walk's list), and the hook's next asynchronous step writes them to Decision 1's sink and awaits the write. `taste.md`
   → T-01 records it, dated. Rejected: (b) the chains made asynchronous, which puts await points in every sweep and
   walk, so a Pi event or a timer can run inside one and the time of a wake or a steer changes, and reaches
   `src/job/wake-text.ts`, against Out of scope; (c) the synchronous guards kept as counted handlers, which leaves
   Change 1 and AC-3 unmet; (d) one `bestEffort` whose return is a value or a promise by its work's kind, a union
   return and a branch on the work in the one function. Why (a): T-01's reasons for the shape (a required sink, a
   helper that writes nothing, no `{ ok }` result) hold for both functions, and swallowing stays in the one module the
   scan names. (2) A promise the hooks start and do not await (the sweep timer's `finishSweep`, `hook/wake.ts:1323`;
   the start chain) ends in `bestEffort` with the coordinator process's sink of Decision 1 (its refusal file and the
   chat, as `keepStartFailure` does), and that sink's write of the refusal file goes through `bestEffort` with the chat
   (`ui.notify`) as its only sink, as `keepStartFailure` names a refusal file it cannot write today. So a failure of a
   sweep, or of the write that would record it, is named and the next sweep runs; none reaches Pi's
   `uncaughtException` handler (`uncaughtCrash` in
   `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/modes/interactive/interactive-mode.js`), which ends the
   owner's session (V-2, V-3). Decision 1's "a failed write of the sink is the hook's main-path failure" holds for a
   job's record, where the hook's step has a caller. (3) The scan accepts `EEXIST` of an exclusive claim as an explicit
   condition, as Change 1 (b) names it, and R-240's fixture of it (`test/structure.test.ts:602`) moves from the counted
   cases to the uncounted ones.
4. (2026-12-16, review round 1, finding 1, blocking, proven; settled by `limen-rebuild-123` under D-183) Once the
   steering walk has handed an entry over (moved it to `steer/delivered/`), the `tool_result` handler returns that
   patch whatever fails after it: a later step's failure ends the walk and is kept with the walk's other failures. The
   kept failures are written at the start of the job's next steering event, before its walk hands anything over, and
   at the session's end, so a failed write of Decision 1's sink throws before a hand-over, never after one, and the
   entries wait in the inbox until it succeeds. A test that fails at the round's start: a job's log that cannot be
   appended still gets the handed entry's text in the patch, and the next event throws before it hands over another.
5. (2026-12-16, review round 1, finding 4; settled by `limen-rebuild-123` under D-183) `bestEffortSync` is for a side
   channel, never a sorter of a main path's errors: `notMigratedReason` (`hook/wake.ts`) reads the older Limen's
   folder from a check that returns its `NOT_MIGRATED` refusal as a value, the check that `checkedFolders`
   (`src/job/record.ts`) throws, so no handler stands there and the listing's other failures throw as before; a change
   of `src/job/record.ts` beyond Change 1's files. `inboxEntry` keeps `bestEffortSync`: an unreadable entry is a side
   failure that the entry's rejection names in the job's log (R-053 Decision 7).
6. (2026-12-16, review round 1, finding 5; settled by `limen-rebuild-123` under D-183) `outcome.md` lists the nine
   `EEXIST` handlers the scan stopped counting (Deviation 2), each with the operation it guards; one that guards no
   exclusive create (`wx`, `mkdir` without `recursive`, a rename onto a held name) goes back to the count, by a
   narrower scan or a listed exception with its reason.
