<!-- PL: Ticket R-272 (etap 9, poprawka a1.0.1, D-290): pierwszy przebieg CI na runnerze GitHuba padł z trzech przyczyn
(znalezisko A-123): Node z `actions/setup-node` ma tryb 777, więc zabezpieczenie A-025 go odrzuca; trzy asercje
oczekują komunikatu `EISDIR` Node 26, a CI ma wspierany Node 24; doctor GitHuba czyta plik sudo poza własną regułą
T-01 i przy `EACCES` kończy się `SYSTEM_FAILED`. Workflow, testy i kod doctora, z testami, które padają przed zmianą;
dowodem końcowym jest zielony przebieg na runnerze przed ruchem `main`. Stan: napisany 20.12 przez `limen-rebuild-133`,
gotowy. -->

# R-272 CI passes on GitHub's runner
Vision: V-9

## Problem

- A-123 (medium, `audit.md`; Decision: "fix — R-272 (D-290)"): the repository's first CI run (`50631257302`, the push
  of `4e102f44`, D-289) ended `failure` at `npm run check`, not on the time limit: tests 4651, pass 4117, fail 518,
  cancelled 7.
- D-290 (Adrian, Q-196 (c)): "a fix of stage 9 … R-272 … fixes the three in R-269's order: its commit on
  `adrian-rebuild`, the laptop's gate and review, then a green run of the check on GitHub's runner before `main` moves;
  then the PATCH close".
- Cause 1, 505 of 527 entries of the log: `ENGINE_UNSAFE`, "the Node that runs Limen,
  /opt/hostedtoolcache/node/24.24.0/x64/bin/node, is not root's alone: … writable by its group or by others (mode
  777)". `nodeWriter` (`src/runtime/engine.ts:107-123`) walks the Node's real path up to `rootOwnedNodeTop()`
  (`src/platform/root-owned.ts:60-62`), and `writer` (`:98-110`) refuses a part that its group or others can write
  (A-025, G2). `.github/workflows/check.yml` installs Node 24 with `actions/setup-node@v4` (`node-version: 24`) and runs
  `npm run check` with no step between them.
- Cause 2, three assertions: `test/outcome.test.ts:324`, `test/seat/owner-channel.test.ts:598` and `:1053` expect
  Node 26's `EISDIR: illegal operation on a directory, read '<path>'`; Node 24 gives `EISDIR: illegal operation on a
  directory, read` without the path. `package.json`'s `engines` names `>=24`.
- Cause 3, three tests of the GitHub doctor (`test/cli/github.test.ts`, `test/integrations/github-doctor.test.ts`):
  `EACCES: permission denied, stat '/etc/sudoers.d/limen-github'`. `src/integrations/github-doctor.ts:395` reads the
  sudo policy file with `info` (`:109-111`, a `stat` that spares only `ENOENT`), outside the file's own T-01 rule,
  `checkRead` (`:119-135`): "one read that fails ends no other check of the report (T-01)". The runner's account cannot
  search `/etc/sudoers.d`; the laptop's can (mode 755), so the tests pass there.
- T-01 (`taste.md`): every failure has a recorded kind and a fix line; z. 31: a gate that holds on every machine that
  runs it.

## Change

1. `.github/workflows/check.yml`: a step after `actions/setup-node` and before `npm run check` takes the group's and
   others' write right from the Node that `setup-node` installed, its folder found from `node`'s real path, so the
   tests' Node passes `nodeWriter` as root's Node does on the seat; a comment names A-025 and A-123. `test/structure.test.ts`
   gains a test, with the workflow reader R-269 added, that this step stands between the setup and `npm run check`.
2. The three assertions of cause 2 hold for the `EISDIR` message of Node 24 and of Node 26: the path is matched when
   Node gives it and not required when it does not; nothing else than that message passes.
3. `src/integrations/github-doctor.ts`: the sudo policy file is read through `checkRead`; a read that fails in the
   environment is named on that check's FIX line (`cannot read <path>: <Node's words>`, as the settings check names
   its own) and the doctor goes on with its other checks, so such a run ends `GITHUB_DOCTOR_FAILED`, not
   `SYSTEM_FAILED`. A test written first and failing at the start commit: a doctor run in test mode whose sudo policy
   file lies below a folder the test's account cannot search reports that check with the read's `EACCES` and still
   reports the checks after it (skipped as root, who reads it whatever its mode).

## Out of scope

- `nodeWriter`, `writer` and every root-owned check: none is relaxed for CI (A-025).
- `node-version` of the workflow: it stays 24, the lowest Node `engines` supports.
- The other reads of the doctor, which already go through `checkRead` or name their failure.

## Acceptance

- AC-1: `node --test test/integrations/github-doctor.test.ts test/cli/github.test.ts` → exit 0.
- AC-2: `node --test test/outcome.test.ts test/seat/owner-channel.test.ts` → exit 0.
- AC-3: `node --test test/structure.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): the doctor's new test fails at the start commit and passes after; the three assertions accept Node
  24's and Node 26's message and no other; the workflow step changes only the mode of the installed Node, before `npm
  run check`; no root-owned check is relaxed; no test of this ticket sleeps or retries (T-31).

## Migration

None: the workflow, tests, and a doctor's report line.

## Risk

- A runner whose Node `setup-node` places elsewhere: the step finds the folder from `node`'s real path, not a fixed
  one.
- The final proof, a green run on GitHub's runner, can only come after the commit; a failure there is a second
  failure of the same step, which goes to Adrian (z. 1).

## Rollback

`git revert $(git log --format=%H --grep='^R-272:' adrian-rebuild --)`.

## Decisions
