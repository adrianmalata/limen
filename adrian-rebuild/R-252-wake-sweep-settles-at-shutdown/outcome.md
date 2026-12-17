<!-- PL: Wynik R-252 (17.12, przy 22dac273, szkic implementera): zamknięcie sesji haka wake'a czeka teraz na przegląd
(sweep) w toku, więc błąd, który ten przegląd napotka, trafia do pliku odmów, zanim obietnica zamknięcia się rozstrzygnie,
i nic nie pisze już pod `.limen/` po niej. Test odtwarzający trzyma odczyt procesu joba w linii statusu, czeka na
zapisy startu sesji, wywołuje zamknięcie, zwalnia odczyt z błędem EIO i czyta folder odmów od razu: przy 22dac273 był
pusty, po zmianie trzyma ten błąd. Stan: zamknięty 17.12 (bramka 4564/4564 w drugim przebiegu po
Decyzji 1, fails-before 1 z 73, recenzja PASS w rundzie 1). -->

# R-252 outcome

## What was done

1. **Reproduction** (Change 1). The test "A-118: once the hook's shutdown has settled, a sweep that was reading as it
   began has written the failure it met to the refusal file" (`test/hook/wake.test.ts:759`, with its helper
   `sessionStartWritten`).
   - The hold: `t.mock.method(platform, "processInfo", …)` answers the read of one pid, the running job's process (the
     test's parent, which runs), only when the test releases it, and then fails it with `EIO`; every other pid reads
     as before. The hook's first sweep, which the session start begins, reads that process for the status line
     (`jobDisplay` → `pulseOf` → `ownerState`) after its check of `hook.active` and the generation, so it waits there,
     in flight past its check.
   - The test then waits with `within` (file events; the kept wait of T-31 (4); no sleep, no retry) until the session
     start's writes have ended: the session in the coordinator's registration and the project in the seat's registry,
     each with its lock file gone. The shutdown awaits those writes (D-136); once they have ended, nothing but the
     sweep can hold the shutdown, so at `22dac273` it settles in the same turn of the event loop.
   - It calls the shutdown, releases the read, awaits the shutdown, and reads `.limen/refusals` synchronously, with no
     turn of the event loop between: the failure the sweep met (`sweep`, `the status line`, `the status line: EIO: i/o
     error, read`) must be there.
2. **The fix** (Change 2): the shutdown's promise waits for the sweep in flight (`hookSettled` includes it).
   `WakeSession.sweepRun` holds the promise of the last `runSweep` that `sweep` started, which `sweep` dropped before
   (`void runSweep(…)`); `hookSettled` awaits the registrations and `sweepRun`, then the Herdr calls, read once the
   sweep has ended. A sweep in flight cannot start another after the shutdown: its `finally` starts the next one only
   while `hook.active`, which the shutdown has cleared.
   - Why this option and not "no sweep writes after the shutdown": a sweep that reads as the session ends meets its
     failure after the shutdown began, so that option would drop it or need a second writer for it, against T-01 and
     R-234 Decision 1; waiting writes it once, through the same `keepFailure`, as the shutdown already waits for the
     session start's writes (D-136, the fix of A-092, the same class).
   - Both callers of `hookSettled` keep their waits: the shutdown's handler on its full path and on its path for a
     hook already stopped (`!hook.active && !hook.sweepTimer`); each now also waits for the sweep.
3. **Doc comments** (Change 3): `hookSettled`, `runSweep` and `hookProject` say that the shutdown awaits the sweep in
   flight with the failures it writes; the new field `sweepRun` says why it is kept.

## The cause the reproduction shows

At `22dac273` nothing held the sweep's promise, and `hookSettled` awaited only `hook.registrations` and
`hook.herdrCalls`. A sweep past its check went on after the shutdown: once its read answered, the `bestEffort` of
`updateStatus` gave the failure to `keepFailure`, which wrote it with `writeCoordinatorRefusal` below
`.limen/refusals` after the shutdown's promise had settled. A diagnostic run of the test against `22dac273`'s
`hook/wake.ts` (a copy in the OS temporary folder that also waited for a file event in `.limen/refusals` after the
shutdown settled; not committed) printed `{"entriesWhenShutdownSettled":[],"refusalWrittenAfterSettle":true,
"entriesAfter":["<pid>-<born>.json"]}`: the refusal file appears after the shutdown has settled, the write of A-118.

In A-118's own test the failure its sweep keeps is a damage of its fixture (Open point 1), written by `nameDamage`
after the status line; the path to the refusal file is the same `keepFailure`.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-252.fails`
→ exit 0: the changed test file runs against `22dac273`'s code (under the gate's private `TMPDIR`), and
`test/hook/wake.test.ts` fails there (tests 73, pass 72, fail 1):

```
✖ A-118: once the hook's shutdown has settled, a sweep that was reading as it began has written the failure it met to the refusal file
```

The implementer's own run of the final test against `22dac273`'s `hook/wake.ts` (copies under the gate's private
`TMPDIR`, `--test-name-pattern='^A-118'`) exited 1, 1 test, 1 fail: the refusal file read at once after the settled
shutdown held `kept: []`, where the failure `the status line: EIO: i/o error, read` was expected; a one-off check on
the same old code saw the refusal file appear only after the shutdown had settled, A-118's late write.

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-252.gate`: the first
run → exit 1, tests 4564, pass 4563, one `WRAPPER_NOT_READY` in `test/cli/status.test.ts`, measured and settled as
`ticket.md` → Decision 1; the run after it on the same code → exit 0, tests 4564, pass 4564; tools 872, pass 872.

## Proof

Each command once, from the repository root, after the change; the test runs with `TMPDIR` set to the gate's private
TMPDIR (`adrian-rebuild/tools/gate-env.mjs`). The full gate and `fails-before.mjs` are the main session's (D-161 (a)).

| Command | Exit | Count |
| --- | --- | --- |
| `node --test --test-timeout=180000 test/hook/wake.test.ts` (AC-1) | 0 | tests 73, pass 73, fail 0 |
| `node --test --test-timeout=180000 test/structure.test.ts` (AC-2) | 0 | tests 116, pass 116, fail 0 |
| `npx tsc --noEmit` (AC-3) | 0 | — |
| `npx biome check --error-on-warnings hook test` (AC-4) | 0 | 235 files checked |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files checked |

## Deviations

1. The reproduction waits for the session start's writes before it calls the shutdown, which Change 1 does not name.
   Without it the shutdown at `22dac273` also waits for those writes, whose file operations race the sweep's write of
   the refusal file, so the test would fail before the change only when the writes came last. The wait is `within` on
   file events, which T-31 (4) keeps; the sweep itself is held by a promise the test releases.
2. `hookSettled` reads the Herdr calls after the sweep has ended, where it read them at once: a sweep that started a
   Herdr call before it ended has that call awaited too. Today a sweep starts none once the hook is inactive
   (`updateStatus` checks `hook.active` first), so the order changes no current wait.

## Unmeasured

- `unmeasured`: whether A-118's cleanup failure stops in gate and `fails-before.mjs` runs; one run is an anecdote
  (z. 17). No M-NN of `plan.md` → `## Measurement` counts such failures.
- `unmeasured`: how much longer a coordinator's session end waits on the seat (Risk). No M-NN measures it. The wait
  adds at most the rest of one sweep: its reads of job files and `/proc`, the write of the refusal file and of a job's
  side failure (`recordSideFailure`, a transition under the job's lock, which waits at most the lock's bound).

## Open points

1. Five tests of `test/hook/wake.test.ts` (lines 733, 803, 816, 833 and 836) write `progress.json` as
   `{"activity":"think","toolCalls":0}`, without the `lastTool` that the progress validator requires
   (`src/job/record.ts:2521`), so each of their sweeps names a damage and writes it to the refusal file; in A-118's run
   that write met the folder's removal. The shutdown now waits for it, so it no longer races, but those fixtures plant a
   damaged file where their tests mean a valid running job. Not changed: outside the ticket's scope.
2. The steering hook's sweep runs synchronously (`bestEffortSync` in its `sweep`), so none of it is in flight when its
   shutdown runs; the reproduction reaches neither it nor the group peer, and neither was changed (Out of scope).

Open point 1 goes to R-082's note of the tests' waits as its item (5) (review round 1 note 3; D-092), so it does not
stay here alone.
