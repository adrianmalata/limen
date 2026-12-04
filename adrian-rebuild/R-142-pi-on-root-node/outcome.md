<!-- PL: Wynik R-142 (noc 3–4.12, przy `d0c93d1`). Kontrola silnika sprawdza najpierw Node, na
którym działa Limen (`nodeWriter` w `src/runtime/engine.ts`, wołany pierwszy przez `engineWriter`), i odmawia
`ENGINE_UNSAFE` albo `ENGINE_MISSING` (kod 4), nazywając jego ścieżkę i `/usr/bin/node` (`ROOT_NODE`); narzędzie startu
koordynatora sprawdza go osobnym krokiem z następnym poleceniem startu przez Node roota, a `COORDINATOR_START` zaczyna
się od `/usr/bin/node`. W testach spacer Node kończy się na nowym pokrętle `LIMEN_NODE_TOP`. Bramka sesji głównej
2668/2668, `fails-before` 9 z 99; recenzja PASS w jednej rundzie; stan: zamknięty. -->

# R-142 outcome: the coordinator's start, a spawn and a continuation run Pi only on root's Node

## What was done

1. The Node's check (Change 1), `src/runtime/engine.ts`:
   - `nodeWriter()` walks `process.execPath` with `rootOwnedProblem` up to `rootOwnedNodeTop()`, which is `/` outside test
     mode. A missing part gives `ENGINE_MISSING`; any other problem gives `ENGINE_UNSAFE`; both are environment failures
     (exit 4) with `next` null.
   - The message names the Node's path and the part, and says what to do. For example: `the Node that runs Limen,
     <path>, is not root's alone: <part> is owned by uid 1000, not by root, so an account other than root could change
     the program that runs Pi for every job and the coordinator. Start Limen with root's Node, /usr/bin/node, by its
     absolute path.` It does not name the engine's install command.
   - `engineWriter` calls `nodeWriter` first, then checks the install root, Pi's CLI file and the bridge's folder as
     before. So spawn, continue and group start (all through `preflightEngine`) refuse before anything starts or is
     written. The comments of `engineCommand`, `preflightEngine` and `engineWriter` say so.
2. Root's Node, one constant: `ROOT_NODE = "/usr/bin/node"` in `src/platform/engine-install.ts` (Deviation 4). The
   module's header says why it is there.
3. The start tool, `seat/coordinator.ts`: a new step `checkNode` (it calls `nodeWriter`) runs after the published copy
   and before the install's check. Its `next` is the retry, `/usr/bin/node /opt/limen/seat/coordinator.ts start
   <folder>`, not the engine's install (Deviation 3). The header comment names the step and the new usage line.
4. `COORDINATOR_START` (`src/runtime/coordinator-registration.ts`) is now `${ROOT_NODE} /opt/limen/seat/coordinator.ts
   start`. So the start tool's usage and retry, `NOT_COORDINATOR`, the GitHub doctor and the group refusals all name the
   start by root's Node (Deviation 2).
5. The test knob (Change 2): `LIMEN_NODE_TOP` in `src/config.ts`'s table, kind `test`. It is read only by
   `rootOwnedNodeTop()` in `src/platform/root-owned.ts`, whose header names the third knob (R-142 Decision 1).
   `test/plant.ts` sets it to the folder of `process.execPath`. `testKnob` reads it only in test mode, and the
   coordinator's environment passes no `LIMEN_*` name.
6. Tests (Change 3), written first:
   - `test/runtime/engine.test.ts`:
     - "ENGINE_UNSAFE: the engine's check refuses a Node that the uid accepted as root's does not own, naming its path
       and /usr/bin/node, before the install's parts". `LIMEN_ROOT_UID` is the test's uid + 1, so the install's parts
       fail too. The refusal must name the Node, not the install root, and not `ENGINE_SETUP`.
     - "ENGINE_MISSING: the engine's check refuses a Node that is missing, naming its path, its first missing part and
       /usr/bin/node". In this process, `process.execPath` is set to a missing path for one synchronous call and then
       restored.
     - `installWithOpen` sets `LIMEN_NODE_TOP`, so the existing install tests still reach the install's parts.
   - `test/seat/coordinator.test.ts`:
     - "ENGINE_UNSAFE: a Node that the uid accepted as root's does not own exits 4 naming it and /usr/bin/node, with the
       start by root's Node next, and runs and registers nothing".
     - The fixture sets `LIMEN_NODE_TOP`.
     - The usage test and the `PI_SIGNALLED` test assert `/usr/bin/node /opt/limen/seat/coordinator.ts start`.
   - `test/s1-spawn.test.ts`:
     - "ENGINE_UNSAFE: spawn exits 4 on a Node that is not root's alone, naming it and /usr/bin/node, makes no job folder
       and leaves the snapshot identical" (Deviation 1).
     - `PLANT_NAMES` lists `LIMEN_NODE_TOP`, which a job's environment carries in the plant's test mode.
   - `test/platform/root-owned.test.ts`: "in test mode LIMEN_NODE_TOP names the top of the Node's walk in place of /, and
     without it the top is /" and "outside test mode the top of the Node's walk is /, whatever LIMEN_NODE_TOP says"
     (AC-7's first half).
   - `test/config.test.ts`: the inventory holds `LIMEN_NODE_TOP`.
7. Docs (Change 4):
   - `docs/jobs.md` → The engine's checks: the Node first, the refusal and its text, and refused rather than replaced.
   - `docs/setup.md`:
     - The start tool's step 4: the Node, with the start by root's Node as the next step, then the install.
     - The quick start's command and the code block of "Start a coordinator in a Herdr pane".
     - The spawn refusals under Package fallbacks.
     - The engine sentence after step 9.
   - `docs/seat/README.md`: step 7 and Coordinator (the command, "What it does" and "When it refuses").
   - `docs/seat/agent-setup.md`: phases 7, 12 and 13 and Upgrade item 2 start with `/usr/bin/node`. Phase 7 says that the
     account's own `node` exits 4 with `ENGINE_UNSAFE` naming `/usr/bin/node`.
   - `docs/groups.md` and `docs/remote.md` (Deviation 5).

The index is untouched: no `git rm` or `git mv` was needed.

## Proof

The implementer's runs after the change (D-161 (a): scope tests, `tsc`, `check.mjs` and Biome; the gate is not run here):

- AC-1: `node --test test/runtime/engine.test.ts` → exit 0, 15 tests, 15 pass, 0 fail.
- AC-2: `node --test test/seat/coordinator.test.ts` → exit 0, 38 tests, 38 pass, 0 fail.
- `node --test test/platform/root-owned.test.ts test/config.test.ts` → exit 0, 49 tests, 49 pass.
- `node --test test/s1-spawn.test.ts` → exit 0, 19 tests, 19 pass, 0 skipped.
- `node --test test/runtime/engine.test.ts test/seat/coordinator.test.ts test/platform/root-owned.test.ts
  test/config.test.ts test/structure.test.ts test/references.test.ts test/registry.test.ts
  test/runtime/coordinator-registration.test.ts` → exit 0, 235 tests, 235 pass. This run covers the scans of T-25, the
  comment references of T-30 and the registry.
- `node --test test/cli/group.test.ts test/runtime/resuming.test.ts` → exit 0, 46 tests, 46 pass. These are group start's
  and the sweep's resume through `preflightEngine`.
- `node --test test/structure.test.ts test/references.test.ts test/registry.test.ts
  test/runtime/coordinator-registration.test.ts test/job/spawning.test.ts test/job/continuation.test.ts
  test/platform/engine-install.test.ts test/integrations/github-doctor.test.ts test/plant.test.ts` → exit 1, 158 tests,
  157 pass, 1 fail. The failure is `test/integrations/github-doctor.test.ts`, "the private poller state line passes a
  root of the state at 0710 or 0700 and asks to repair one at 0750". This run used the shell's TMPDIR, `/tmp` (Open
  point 3). It was not run again.
- On the finished tree, after the last comment and format edits: `node --test test/s1-spawn.test.ts
  test/seat/coordinator.test.ts test/runtime/engine.test.ts` → exit 0, 72 tests, 72 pass.
- `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings .` → exit 0, "Checked 397 files". `node adrian-rebuild/tools/check.mjs` →
  exit 0, "0 errors".
- AC-6: `git grep -n -e 'LIMEN_NODE_TOP' -- src/config.ts test/plant.ts` → exit 0, `src/config.ts:122:	LIMEN_NODE_TOP: {`
  and `test/plant.ts:720:		LIMEN_NODE_TOP: nodeFolder,`.
- AC-3 and AC-4 are the main session's runs (`fails-before.mjs` and the gate), under `## Fails before`: the gate →
  exit 0, 2668 / 2668, 567.8 s; `fails-before.mjs` → exit 0.
- AC-7 (judgment):
  - `rootOwnedNodeTop` reads the knob only through `testKnob`, which is undefined outside test mode. The new test of
    `test/platform/root-owned.test.ts` shows `/` there.
  - Only spawn (`src/job/spawning.ts`) and continue (`src/job/continuation.ts`) call `launchWrapper`, the one start of a
    job's Pi. Both call `preflightEngine` in their validate step first, and so does group start for each team.
  - The start tool runs `checkNode` before it registers or runs anything.

## Fails before

The main session's run (AC-3) after the gate (AC-4: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-142.gate` → exit 0, 2668 tests, 2668 pass, 567.8 s, `test/cli/github.test.ts` included
in its private `TMPDIR`): `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-142.fails`
→ exit 0: at `d0c93d1` with the changed files under `test/` laid over it, the 5 changed test files fail as one run
(exit 1): 99 tests, 90 pass, 9 fail:
- the Node's check: `ENGINE_UNSAFE` and `ENGINE_MISSING` of `engineWriter` (`test/runtime/engine.test.ts`), the start
  tool's `ENGINE_UNSAFE` with the start by root's Node next (`test/seat/coordinator.test.ts`), and a spawn's
  `ENGINE_UNSAFE` with no job folder (`test/s1-spawn.test.ts`);
- the knob: `test/platform/root-owned.test.ts` does not load at `HEAD` (no `rootOwnedNodeTop`), counted as one
  failing test, and the registry's inventory lacks `LIMEN_NODE_TOP` (`test/config.test.ts`);
- the start command `/usr/bin/node /opt/limen/seat/coordinator.ts start` (Deviation 2): the start tool's usage and its
  `PI_SIGNALLED` next (`test/seat/coordinator.test.ts`);
- A-004's spawn environment (`test/s1-spawn.test.ts`): the changed plant sets `LIMEN_NODE_TOP`, which `HEAD`'s
  registry does not know, so the spawn drops it as a name of the spawner.

The implementer's own runs, after the tests were written and before any change under `src/` or `seat/`:

- `node --test test/runtime/engine.test.ts` → exit 1, 15 tests, 13 pass, 2 fail:
  - "ENGINE_UNSAFE: … a Node that the uid accepted as root's does not own …": the refusal named the install root, not the
    Node: `the engine's install folder /tmp/limen-engine-Ytm2WB/engine is not root's alone: … is owned by uid 1000, not
    by uid 1001, … with node /opt/limen/seat/engine-setup.ts install --account <agents>.` (actual `[ 'environment',
    'ENGINE_UNSAFE', false, true, false, true, true ]` against `[ …, true, true, true, false, false ]`).
  - "ENGINE_MISSING: … a Node that is missing …": `engineWriter` returned `undefined` (the assertion in `writerOf`).
- `node --test test/seat/coordinator.test.ts` → exit 1, 38 tests, 35 pass, 3 fail:
  - The new Node test: `ENGINE_UNSAFE: the engine's install folder /tmp/limen-coordinator-tool-4A4Xrs/engine is not
    root's alone: …` with `next: as root: node /opt/limen/seat/engine-setup.ts install --account <agents>, then run node
    /opt/limen/seat/coordinator.ts start …`.
  - `PI_SIGNALLED`: `next: node /opt/limen/seat/coordinator.ts start …`.
  - The usage test: `usage: node /opt/limen/seat/coordinator.ts start …`.
- `node --test test/platform/root-owned.test.ts test/config.test.ts` → exit 1, 27 tests, 25 pass, 2 fail:
  - `test/platform/root-owned.test.ts` did not load: `SyntaxError: The requested module '../../src/platform/root-owned.ts'
    does not provide an export named 'rootOwnedNodeTop'`.
  - "the registry holds every name of R-015's inventory …": the registry had no `LIMEN_NODE_TOP`.
- `node --test test/s1-spawn.test.ts` → exit 1, 19 tests, 17 pass, 2 fail:
  - The new spawn test: exit `0` and code `null`, against `4` and `ENGINE_UNSAFE`. A job folder
    `.limen/jobs/2026-12-04-say-never-2ab4a0be` was made.
  - "A-004: …": the job's environment did not hold `LIMEN_NODE_TOP`, an unregistered name then.

## Deviations from the ticket

1. The spawn test does not use Decision 1's method, "sets `LIMEN_ROOT_UID` to a uid that does not own the Node". In
   `preflightEngine` the job agent folder's check (`checkJobAgentFolder`) runs before `engineWriter`. A uid that owns
   nothing therefore refuses with `JOB_AGENT_FOLDER` first, and the existing `JOB_AGENT_FOLDER` test relies on that
   order (its `LIMEN_ROOT_UID: uid + 1` case).
   - What the test does instead: the spawn runs with `LIMEN_NODE_TOP=/`, the top outside test mode. The walk of the
     tests' Node then reaches a folder the test account does not own (fact 4: `/home`, uid 0's, on this laptop). The
     test is skipped when the tests run as root, as other tests of the suite are.
   - Rejected: moving the Node's check ahead of the job agent folder's in `preflightEngine`. That would change the
     existing test's case and drop its "owned by another uid" coverage for spawn.
   - The engine test and the start tool test follow Decision 1 as written.
2. `COORDINATOR_START` changes, though `src/runtime/coordinator-registration.ts` is not named in the ticket. Without the
   change, the start tool's own `next` after a Node refusal would repeat the refused command (`node /opt/…`), and so
   would every other text that tells how to start a coordinator (T-01, z. 12). Two assertions of
   `test/seat/coordinator.test.ts` changed with it. `test/cli/github.test.ts` and
   `test/runtime/coordinator-registration.test.ts` match a substring of the new text and are unchanged.
3. The start tool checks the Node in its own step, `checkNode`, with its own `next`. The ticket only says that the start
   tool reaches the check through `checkEngine`. One step could name only one `next`, and the Node's fix is the start by
   root's Node, not the engine's install. `checkEngine` still calls `engineWriter`, which checks the Node first again, so
   the start walks the Node twice: a few `stat` calls.
4. `ROOT_NODE` lives in `src/platform/engine-install.ts`, not in `src/runtime/engine.ts`. `COORDINATOR_START` needs it
   when its module loads, and `engine.ts` is in an import cycle (`engine.ts` → `requirements.ts` →
   `integrations/herdr.ts` → `launcher.ts` → `engine.ts`). `engine-install.ts` imports only leaf modules.
   `src/platform/systemd-units.ts` and `seat/units.ts` keep their own `/usr/bin/node` (Out of scope).
5. More docs than the four named:
   - `docs/groups.md` and `docs/remote.md` print the same start command, which the account's `node` would now make
     refuse, so they name `/usr/bin/node` too.
   - In `docs/setup.md`, besides step 4, the Package fallbacks list of spawn's refusals and the engine sentence after
     step 9 name the Node.
6. Tests not named in Change 3, beyond the knob lists:
   - The `ENGINE_MISSING` branch of the Node's check.
   - Two tests of the knob's reader, which show AC-7's first half.

## Open points

1. Portability of the plant: the knob bounds the top of the Node's walk, but the Node file itself is always checked.
   - The risk: on a host where the tests run as an ordinary account and the Node belongs to root, or its folder can be
     written by a group, `LIMEN_ROOT_UID` = the test's uid would refuse every spawn of the plant. Examples are a
     distribution's `/usr/bin/node` and a CI tool cache.
   - On this laptop the Node is the account's own (below its home, by nvm), and its file and folder pass.
   - The GitHub workflow (`.github/workflows/check.yml`, `actions/setup-node`) is not run here. Who owns its tool cache
     is not known here.
2. `adrian-rebuild/tools/seat-check.mjs` is reserved, so it is unchanged here:
   - Its 5.4 `LOOK` line (`:1953`, "a second node /opt/limen/seat/coordinator.ts start <project> outside the pane exits
     1: COORDINATOR_LIVE …") and the 5.10 text (`:2142`) still name `node`.
   - From R-142, that second start typed with the account's `node` exits 4 with `ENGINE_UNSAFE` before it reaches
     `COORDINATOR_LIVE`, so the line needs `/usr/bin/node`. It is the main session's.
3. The neighbour run's one failure is `test/integrations/github-doctor.test.ts`'s private poller state line.
   - The failure comes from the environment: `checkPollerState` requires `safeParents(state, [0, uid])`, and the state
     folder lay below `/tmp`, mode 1777. `.github/workflows/check.yml` sets `TMPDIR` for the same reason ("The GitHub
     poller refuses a key or state dir below a world-writable directory; Linux /tmp is one"), and the gate sets a
     private TMPDIR.
   - The check does not read `COORDINATOR_START`, the one change in the modules it loads. It was not run again
     (D-029).
4. The check is a guard against mistakes, not a boundary (z. 14). A Node that is already replaced runs the check itself.
   The guarantee is that the seat's units, the docs and `COORDINATOR_START` name `/usr/bin/node` by its absolute path.
   The check refuses the honest mistake of a start typed with the account's `node`.
5. The coordinator's `PATH` (`SWEEP_PATH`) puts `/usr/local/bin` first, where the seat's setup installs a root-owned
   copy of Node too (`docs/seat/agent-setup.md`, phase 4). So a `limen` the coordinator runs (`#!/usr/bin/env node`)
   runs on `/usr/local/bin/node`. That copy passes, being root's alone, though the refusal names `/usr/bin/node` (the
   ticket's first Risk).
6. `plan.md` → `## Deployment` 5.4's "until R-142" stays the main session's (Out of scope). Done at the commit: 5.4
   names `/usr/bin/node /opt/limen/seat/coordinator.ts start` and the refusal on any other Node.
7. Review round 1, note 3: `ROOT_NODE` serves this refusal and `COORDINATOR_START`, while `seat/github-setup.ts`,
   `src/platform/systemd-units.ts`, `src/integrations/github-doctor.ts`, `seat/units.ts`, `seat/egress.ts` and
   `seat/owner-channel.ts` keep their own `/usr/bin/node` literals; if root's Node moves, all change together. For the
   ticket that next rewrites the seat's units.

## Unmeasured

- `unmeasured`: on the seat, at step 5.4 after a0.6.0's deployment, `/usr/bin/node /opt/limen/seat/coordinator.ts start
  <project root>` starts the coordinator, and the same command with the account's `node` exits 4 with `ENGINE_UNSAFE`
  naming `/usr/bin/node` (Migration, a `LOOK` line). No metric of `plan.md` → `## Measurement` (M-NN) covers it.
