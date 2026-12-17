<!-- PL: Ticket R-252 (etap 9, z D-276 i znaleziska A-118): sprzątanie testu wake'a trafiło na plik odmów, który hook
zapisał po swoim zamknięciu, bo zamknięcie nie czeka na trwający przegląd (sweep). Ticket najpierw odtwarza ten wyścig
testem, który pada przed zmianą, a potem naprawia przyczynę, którą test pokaże. Stan: napisany 17.12 przy `2732ad41`,
`active`. -->

# R-252 A wake test's folder removal waits for the hook's last sweep
Vision: V-3

## Problem

- A-118 (`audit.md`, medium), Decision: "fix — R-252 (D-276)". On 2026-12-17 R-246's `fails-before.mjs` run failed
  "the status line names three of five running jobs and counts the other two" (`test/hook/wake.test.ts`) in its
  cleanup: `ENOTEMPTY: directory not empty, rmdir '…/limen-wake-five-…/.limen/refusals'`; 10 runs of the file alone
  passed 10 of 10.
- D-276 (3), quoted from `plan.md`: "a reproduction that has the sweep fail a read during the removal after the
  shutdown and fails before the change, then the fix at the cause it shows". D-276 (2), the session's reading: "the
  hook's sweep runs from `setInterval` without an await, the `session_shutdown` handler waits for no sweep already
  running, and a sweep's side failure writes the process's refusal file through `keepFailure` (R-234 Decision 1)".
- The code at HEAD (`hook/wake.ts`):
  - `sweep` starts `void runSweep(hook, …)`: nobody holds the sweep's promise; `hook.sweeping` is only a flag.
  - `runSweep` awaits `finishSweep` and then `keepFailures(hook, root, ui, SWEEP_EVENT)`; `finishSweep` checks
    `hook.active` and the generation once, after `await Promise.resolve()`, and then awaits the status line
    (`updateStatus`) and `nameDamage`, which writes each damage through `keepFailure` to the refusal file
    (`writeCoordinatorRefusal`, `src/integrations/coordinator-refusals.ts`).
  - `stopAtShutdown`'s handler returns `keepFailures(…).then(() => hookSettled(hook))`, and `hookSettled` awaits only
    `hook.registrations` and `hook.herdrCalls` (D-136, R-185's gate): a sweep past its check goes on after the
    shutdown has settled and can write below the project's `.limen/`.
  - `hookProject`'s `t.after` (`test/hook/wake.test.ts`) awaits every coordinator's `shutdown()` and then removes the
    folder, so a write after the settled shutdown meets the removal.
- A-092 is the same class (a hook that wrote after the test removed its folder), fixed by R-112 for the Herdr calls.
- T-01 (no error vanishes) and R-234 Decision 1 (side failures go to the refusal file once) hold: the fix may not drop
  a failure the sweep kept before the shutdown.

## Change

1. **Reproduction.** A test in `test/hook/wake.test.ts` holds a sweep in flight past its check (for example a status
   line or a read that answers only when the test releases it), has that sweep meet a failure it keeps, calls the
   shutdown, and asserts that once the shutdown's promise has settled the hook writes nothing more below the project's
   `.limen/` (the refusal folder's entries do not change after it, or its removal succeeds). It fails at the commit
   this ticket starts from.
2. **The fix at the cause the reproduction shows**: the shutdown's promise waits for a sweep that runs (`hookSettled`
   includes it), or no sweep writes after the shutdown, keeping the failures it kept before; `outcome.md` names which
   and why. No other caller of `hookSettled` loses its wait.
3. The doc comments of `hookSettled`, `runSweep` and `hookProject` say what the shutdown now waits for.

## Out of scope

- The steering hook's sweep (`hook/steering.ts`) and the group peer's shutdown, unless the reproduction shows the same
  race there; then `outcome.md` names it as an open point.
- Any retry or rerun of the wake test file for a green result (z. 17).

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings hook test` → exit 0.
- AC-5 (judgment): the reproduction of Change 1 fails at the start commit for the race A-118 names, not for another
  cause, and passes after the change without a sleep or a retry (T-31 (4)); no failure a sweep kept before the shutdown
  is lost.

## Migration

None: no on-disk format changes.

## Risk

- A shutdown that waits for a sweep waits for the sweep's slowest step (a Herdr call, a status line); Pi awaits the
  shutdown's promise (E-22), so a hung step would hold the session's end. The sweep's steps already run under the
  timeouts they had.

## Rollback

`git revert $(git log --format=%H --grep='^R-252:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, settled by `limen-rebuild-126` under D-183 and D-186 by D-133's method, as D-276 was; Adrian's to
   overturn) The main session's gate (`node_modules/.rebuild-review/R-252.gate`, exit 1, 4563 of 4564) failed "limen
   status in a workspace lists the abandon branch of a workspace repository after retire moved its job"
   (`test/cli/status.test.ts`) in its first spawn: `WRAPPER_NOT_READY`, "detached wrapper did not start (it did not
   leave starting within 10 s)", after 14.6 s, a test this ticket does not change, in code it does not change (the
   spawn's handshake, `src/job/spawning.ts`). Not rerun for a green result (D-029, z. 17): (1) 10 runs of the file alone
   on this ticket's tree, 10 of 10 pass (69 of 69 each); 10 runs at HEAD through `fails-before.mjs` with the file as its
   path (`node_modules/.rebuild-review/R-252.status-head-0` to `-9`), the test passes 10 of 10, and each copy fails only
   "A-066: limen status warns that limen-alerts.timer is not active …", by its copy's path length, as R-202 recorded;
   (2) it is A-099's class: a handshake past its 10 s bound under the gate's own load, whose message R-161 made name the
   bound, the bound kept (`HANDSHAKE_MS`), so no new finding: the spawn's handshake bound joins R-082's note of Limen's
   wall-clock limits that tests wait out (R-246 Open point 1, an injectable clock or a test bound, T-31 (3)); (3) the gate
   runs once more on the same code, and a failure of it is again a D-029 finding, which goes to Adrian as the same step
   failed twice (z. 1).
