<!-- PL: Ticket R-271 (etap 9, przed tagiem a1.0.0, D-288): testy hooków zamykają sesję hooka, zanim usuną folder
tymczasowego projektu, bo hooki `t.after` biegną w kolejności rejestracji, więc dziś folder znika, gdy watcher i sweep
hooka sterowania jeszcze piszą w `steer/` (`ENOTEMPTY`), a nieudane usunięcie pomija zamknięcie i proces pliku zostaje
otwarty bez końca (znalezisko A-122, medium). Same testy, z testem, który pada przed zmianą. Stan: napisany 20.12
przez `limen-rebuild-133`, gotowy. -->

# R-271 Hook tests shut their session down before their folder is removed
Vision: V-9

## Problem

- A-122 (medium, `audit.md`; Decision: "fix — R-271 (D-288)"): the closing gate at `9dd46fef`
  (`evidence/gate-time-a1.0.0.md`, exit 1, 4648 of 4649) failed "a side failure kept for the next event is recorded once
  when two tool results come at once" (`test/hook/steering.test.ts:369`) in its cleanup: `ENOTEMPTY: directory not
  empty, rmdir '…/.limen/jobs/2026-12-02-steer-1a2b3c4d/steer'`; the file's process then stayed open, idle, for about
  seven hours. Measured: the test alone 20 runs, none failing; the file 40 runs four at a time, one failing in "a
  rejected entry whose move to steer/rejected fails is the job's side failure once, and the next entry ends the tool
  result" with the same `ENOTEMPTY`, its process open until `timeout 120` ended it.
- The order: `jobSession` (`test/hook/steering.test.ts:46-52`) makes its project with `inTemporaryProject`
  (`test/environment.ts:45-56`), whose `t.after` removes the folder; `session` (`test/hook/steering.test.ts:88-98`)
  registers the hook's `session_shutdown` with a later `t.after`. On Node 26.13.1 a test's `after` hooks run in the
  order they were registered, and the first that throws skips the rest; this probe prints `after hooks ran:
  ["first"]`:

  ```js
  import { test } from "node:test";
  const seen = [];
  test("order", (t) => {
  	t.after(() => { seen.push("first"); throw new Error("first after fails"); });
  	t.after(() => { seen.push("second"); });
  });
  test("report", () => { console.log("after hooks ran:", JSON.stringify(seen)); });
  ```

  So the folder is removed while the hook's recursive watcher (`hook/steering.ts:144`) and its 500 ms sweep (`:153`)
  still write in `steer/`, and a failed removal leaves the hook running.
- Why the process stays open: the hook `unref()`s its watcher (`hook/steering.ts:146`), but on Linux Node adds a
  watcher that holds the process for a subfolder made after that call (a probe: an `unref()`ed recursive watch, then
  `mkdir` of a subfolder → `FSEventWrap` in `process.getActiveResourcesInfo()`, no exit within 5 s). A steering session
  never shut down over a job folder that still exists kept its test file open; shut down, or with its folder gone, the
  file exits. Limen's hooks close their watchers at `session_shutdown`, which Pi awaits on every path that ends a
  session (E-22), so only a test can leave one running.
- `test/hook/wake.test.ts` and `test/hook/group-peer.test.ts` also start hook sessions with a `session_shutdown`
  cleanup; the wake hook watches `.limen/jobs` recursively the same way (`hook/wake.ts:650-652`).
- D-029: "A test that failed even once without a change of the code it runs is a finding; nobody runs it again to get
  a green gate (z. 17)." D-288 settles this one by D-133's method.

## Change

1. Each test of `test/hook/` that starts a hook session over a temporary project (`inTemporaryProject`, or a helper
   built on it) shuts that session down before the folder is removed, also when an earlier cleanup step throws. The
   mechanism is the implementer's, in the helpers of `test/` (for example a per-test cleanup list that runs the last
   registered first, used by `inTemporaryProject` and by the session helpers), and `outcome.md` names it and every file
   it covers. `test/hook/steering.test.ts` is covered; the implementer checks `test/hook/wake.test.ts` and
   `test/hook/group-peer.test.ts` and covers each test that has the same order.
2. A test written first and failing at the start commit, in `test/test-project.test.ts` (the tests of the helpers of
   `test/`, as R-270's), shows the order the change gives: in a test that makes a temporary project and then registers
   a shutdown the way the hook tests do, the shutdown has run before the folder's removal, and it still runs when the
   removal throws.

## Out of scope

- `hook/steering.ts`, `hook/wake.ts` and any other code: their watchers close at `session_shutdown` (E-22).
- `rm`'s `maxRetries` in `inTemporaryProject`, which would hide the live writer (D-288).
- A time bound on a test file in `gate.mjs` or `package.json` (D-216 (b)).

## Acceptance

- AC-1: `node --test test/hook/steering.test.ts test/hook/wake.test.ts test/hook/group-peer.test.ts` → exit 0.
- AC-2: `node --test test/test-project.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test` → exit 0.
- AC-5 (judgment): the test of Change 2 fails at the start commit (the implementer's in-tree run, D-276 (4), since
  `fails-before.mjs` copies every changed test over HEAD) and passes after; no test of `test/hook/` removes its project
  folder while a hook session it started is still open; no test of this ticket sleeps or retries (T-31).

## Migration

None: tests only.

## Risk

- A cleanup that now runs in another order could leave the working directory or an environment variable changed for
  the next test; `inTemporaryProject` restores the working directory before the removal, as now.

## Rollback

`git revert $(git log --format=%H --grep='^R-271:' adrian-rebuild --)`.

## Decisions
