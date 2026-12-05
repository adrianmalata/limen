<!-- PL: Ticket R-161 (A-099, D-218): czekanie `limen spawn` i `continue` na handshake wrappera padło dwa razy
z `WRAPPER_NOT_READY` w biegu `fails-before.mjs` przy współbieżności 11, a 20 z 20 biegów tych plików w pojedynkę
przeszło. Komunikat „it ended with SIGTERM” powstaje po własnym TERM Limena na granicy 10 s, więc nie odróżnia
handshake'u po limicie od TERM z zewnątrz. Ticket: reprodukcja obu przyczyn, komunikat, który je nazywa, ustalenie,
która zakończyła te dwa testy, i poprawka u przyczyny. Od D-221 poszukiwanie przyczyny obejmuje też
`test/cli/land.test.ts`, gdzie A-099 wystąpiło dwa razy w R-065. Stan: `ready` od 4.12 (`limen-rebuild-78`);
noc 5/6.12 dopisała miejsca faktów przy `93fb851a` (fakt 6) i ticket jest `active`. -->

# R-161 A spawn's wait for the wrapper's handshake names its cause, and holds under load

## Problem

A-099: R-158's `fails-before.mjs` run (22 test files at Node's default concurrency, 11 on the laptop's 12 cores) failed
two tests with `WRAPPER_NOT_READY`, "detached wrapper did not start (it ended with SIGTERM)", each in its helper's spawn
before any wait (`R-158-test-runs-without-force-exit/outcome.md` → Fails before). R-158's gate (concurrency 4) passed
both, and 10 runs of each file alone at `ad0ab96` passed 20 of 20 (D-218 (1)). The failure appears under load, and its
message cannot say why.

Facts at `ad0ab96`:
1. `spawn` and `continue` wait for the handshake through `waitForHandshake(jobDir, wrapper)`
   (`src/job/spawning.ts:1002`; called at `src/job/spawning.ts:721` and `src/job/continuation.ts:628`). It polls the
   record every 20 ms (`HANDSHAKE_POLL_MS`) until the job leaves `starting`, until `HANDSHAKE_MS` (10,000 ms, "a
   constant, as no setting chooses it (R-015)", `src/job/spawning.ts:122-124`) has passed, or until the wrapper's
   process ends (`wrapper.ended`). After a final read of the record it sends the wrapper's process group a TERM, waits
   up to 1 s, then a KILL, and only then builds the message's "(it ended with …)" from the wrapper's end, which its
   own TERM may have caused; the job ends `failed`, kind `launch`, "detached wrapper did not become ready …".
2. The wrapper's handshake is its one transition from `starting` to `running` (`src/runtime/wrapper.ts:173-177`),
   after its process has started, read the record and entered the start queue's record (`enterStartQueue`, which does
   not wait); the start queue's wait comes after the handshake.
3. `src/config.ts` lists the old `LIMEN_HANDSHAKE_MS` as removed, "a constant (spawn waits 10 s for the wrapper's
   handshake)"; `test/config.test.ts` checks that line.
4. The tests start wrappers through the tests' `systemd-run` of `test/plant.ts` (a shell script that logs its
   arguments and runs the command in a scope folder of its own).
5. The coordinator's Bash calls end at 120 s (D-153), so a `limen spawn` the coordinator runs must return well within it.
6. Places at `93fb851a` (the night run of 2026-12-05/06; facts 1–5 hold): `waitForHandshake` is
   `src/job/spawning.ts:1097`, called at `src/job/spawning.ts:816` and `src/job/continuation.ts:657`;
   `HANDSHAKE_POLL_MS` and `HANDSHAKE_MS` are `src/job/spawning.ts:129`–`:131`; the wrapper's transition from
   `starting` to `running` is `src/runtime/wrapper.ts:196`–`:197`; `test/config.test.ts:216` checks the removed
   variable's line. R-160's registry of limits (`src/limit-registry.ts`) leaves `HANDSHAKE_MS` out as Limen's own
   timing (R-160 Decision 8 (2)), so Change 3 changes the constant where it stands.

Rules: z. 2 (a message names its cause), z. 17 (a failure is measured, not rerun), z. 1, T-29; D-029, D-133, D-218.

## Change

1. Tests first, each failing at `ad0ab96`, in `test/job/spawning.test.ts` or a new `test/job/handshake.test.ts`:
   - a wrapper whose handshake comes after the bound (for example the tests' `systemd-run` or the wrapper's start held
     past it by the test): the error and the job's failure detail name the bound ("did not leave starting within
     <n> s"), not the wrapper's end;
   - a wrapper's group ended by a TERM from outside before the bound: the message names that end ("ended with
     SIGTERM before its handshake");
   - the existing test of a wrapper that exits before its handshake keeps its message.
2. `waitForHandshake` records which of its exits applied before it signals anything, and builds the message from that;
   the job's failure detail says the same.
3. The cause of A-099's failures: run the 22 files of R-158's `fails-before.mjs` run and `test/cli/land.test.ts`
   (Decision 3) at Node's default concurrency, with the change of 2 in place, until one `WRAPPER_NOT_READY` appears or for 5 runs, and record each
   run's count and messages in `outcome.md` → Cause. Then:
   - if the message names the bound, record how long the wrappers took to hand shake under that load (each record's
     `transitions` carry their times, `at`, from `null` → `starting` to `starting` → `running`), and raise `HANDSHAKE_MS` to 60 s (Decision 1) with the
     measurement in a comment; `src/config.ts`'s line and its test follow the new value;
   - if it names a TERM from outside, find the sender (a test's cleanup or a sweep of another plant) and fix it there;
     the bound stays;
   - if no run fails, keep the bound, and record the runs: the message of 2 names the cause the next time (Decision 2).
4. No other change of the wrapper's start.

## Out of scope

- The start queue's wait (after the handshake) and its gate.
- The test runner's concurrency in `package.json` (the gate's 4) and in `fails-before.mjs` (Node's default).

## Acceptance

- AC-1: `node --test test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/config.test.ts`
  → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-161.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-161.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): `outcome.md` → Cause records Change 3's runs and the branch taken, and the change matches that
  branch; each message of Change 1 has a test that fails at `ad0ab96` for that reason alone.

## Migration

None: no file on disk changes its form.

## Risk

- A bound of 60 s holds a coordinator's `limen spawn` up to 60 s on a wrapper that is alive and stuck before its
  handshake; one that dies is still caught at once (fact 1), and 60 s stays below the coordinator's 120 s (fact 5).
- Change 3 may show no failure in 5 runs; the bound then stays and the next failure names its cause.

## Rollback

`git revert` of the R-161 commit.

## Decisions

Settled by the main session under D-183 and D-186 on 2026-12-04 (`limen-rebuild-78`); each is Adrian's to overturn.

- Decision 1: if the bound is the cause, `HANDSHAKE_MS` becomes 60 s. The bound only matters for a wrapper that is
  alive but has not handed shake, since one that ends is caught as it ends (fact 1); a slow start under load is no
  defect of the wrapper, and 60 s keeps a coordinator's spawn within its 120 s Bash bound (D-153). Rejected: a bound
  per load reading (a moving part with no use on the seat's one job at a time, A-014), and a setting (R-015 removed it).
- Decision 2: Change 3 is bounded at 5 runs (about 10 minutes each at concurrency 11), so the ticket ends even when
  the failure does not recur; the message of Change 2 is then the fix that lets the next one be named (z. 17).
- Decision 3 (2026-12-04, Adrian, D-221 (1)): R-065's two `WRAPPER_NOT_READY` of its review round 2 (in
  `test/cli/land.test.ts`, lines 497 and 695, SIGKILL and SIGTERM, while a review ran its tests beside the gate) are
  this ticket's data, with no measurement of their own; Change 3's runs also take `test/cli/land.test.ts`, which the
  22 files of R-158's run lack.
- Decision 4 (2026-12-05/06, the night run; night default, for Adrian to confirm, by D-221 (1)'s reading and D-225):
  in each of Change 3's five runs (through `fails-before.mjs` with the change in the copy) "T-10: every line of an open
  question in limen status is at most 100 characters, a word of 150 characters cut across lines"
  (`test/cli/status.test.ts`) failed with the alerts' install hint, A-100's symptom, in code R-161 does not change.
  These five failures are R-168's data, with no measurement of their own, as D-221 (1) made R-065's
  `WRAPPER_NOT_READY` R-161's; they stop neither Change 3 nor R-161. The test's five of five under that runner, against
  ten of ten alone (D-225 (1)), goes into R-168's `ticket.md`.
