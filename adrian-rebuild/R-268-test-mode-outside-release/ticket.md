<!-- PL: Ticket R-268 (etap 9, przed tagiem a1.0.0, D-285 (2)): tryb testowy Limena działa tylko tam, gdzie własny
pakiet Limena nie leży w folderze roota, więc wydanie w `/opt/limen` ignoruje `LIMEN_TEST_MODE` i każdy knob testowy
(znalezisko A-119, high). Zmiana w `src/config.ts` (jeden predykat trybu testowego, czytany przez `testKnob` i
`wrapperEnvironment`), test, który pada przed zmianą, oraz zdanie w `SECURITY.md` i `docs/jobs.md`. Stan: napisany
19.12 przez `limen-rebuild-132`, zamknięty 20.12. -->

# R-268 Test mode holds only outside a root-owned release
Vision: V-5

## Problem

- A-119 (high, `audit.md`; Decision: "fix — R-268 (D-285)"): at `6f365115` test mode is decided only by
  `LIMEN_TEST_MODE` in a process's own environment (`src/config.ts:357-360`), and only in it does `testKnob` read the
  test knobs (`src/config.ts:362-371`); a spawner in test mode passes them into a job's environment
  (`wrapperEnvironment`, `src/config.ts:849`). The knobs relax the walks of root ownership (`rootOwnedUid`,
  `rootOwnedTop`, `rootOwnedNodeTop` in `src/platform/root-owned.ts`, used by the engine's and the extensions' checks),
  drive the clock of Limen's limits (`LIMEN_CLOCK`, R-258) and the GitHub doctor's seat paths and worker uid (R-253),
  and choose the package Limen reads its files from (`LIMEN_PACKAGE_ROOT`, `src/project/limen-package.ts:14-16`). A
  Bash call of the coordinator can set the variable for one `limen` command; the mistake guard does not refuse it and
  is no boundary (A-029). `SECURITY.md:18` states root-owned code as a boundary without this exception.
- A-119's Direction: "test mode holds only where Limen's own package does not lie in a folder of root's, so the
  release in `/opt/limen` ignores every test knob, and `SECURITY.md` says so; a test that fails before the change".
- D-285 (2): "R-268 (S, `delegated`) before the tag makes test mode hold only where Limen's own package does not lie
  in a folder of root's, so the release ignores every knob, and `SECURITY.md` says so. High: a guarantee of G2 (A-025)
  that holds only while no caller sets one variable, so by convention rather than code … Rejected: the fix after
  a1.0.0 …, the risk accepted (Adrian's, not proposed), a guard on the command's text (A-029, z. 14)."
- A-025's Decision: "fix — All code run by agents comes from root-owned directories, loaded by absolute paths …".
- T-03 (`taste.md`): "**Test knobs** are read only in test mode; T1 and the coordinator start script do not pass
  them." Settings "come only from the owner files … and from root-owned seat files; an environment variable never
  overrides them (z. 16)."
- The release is root's checkout: `seat/deploy.ts` deploys to "the checkout above this folder", run as
  `node /opt/limen/seat/deploy.ts <sha>`, and refuses unless "the release folder and every folder above it are root's
  alone" (`seat/deploy.ts:1-5`). No code of `src/`, `seat/`, `bin/` or `hook/` sets `LIMEN_TEST_MODE`; only the tests,
  their fixtures and `adrian-rebuild/tools/role-context.mjs` (a laptop tool, on a fixture outside the release) do
  (`git grep -n LIMEN_TEST_MODE` at `6f365115`).

## Change

1. `src/config.ts`: test mode holds when `LIMEN_TEST_MODE` is `1` in the process's own environment **and** Limen's own
   package folder is not owned by root. The package folder is the one `src/config.ts` lies in, two levels up, taken by
   its real path from the module's own location (`import.meta.url`), never from `packageRoot()`, `LIMEN_PACKAGE_ROOT`
   or any other variable; root is the literal uid 0, never `rootOwnedUid()`, which reads a knob. A stat of that folder
   that fails leaves test mode off (Decision 1). The answer may be computed once per process.
2. One predicate decides test mode, and every reader goes through it: `testKnob`, and `wrapperEnvironment`'s reading of
   the spawner's test mode, so a job spawned by root's release carries no knob and none of the tests' extra names
   (`NODE_OPTIONS`, `NODE_NO_WARNINGS`, `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_NOSYSTEM`). The predicate's owner test takes the
   folder as an argument (or an equivalent seam that no variable reaches), so a test gives it a folder root owns, such
   as `/`, and the repository's folder.
3. Tests in `test/config.test.ts`, written first and failing at `6f365115`: with `LIMEN_TEST_MODE=1` and a package
   folder that root owns, test mode is off, every test knob reads `undefined` and `wrapperEnvironment` passes none of
   them; with the repository's folder (owned by the account that runs the tests) every reader behaves as before.
4. `SECURITY.md`, the bullet **Root-owned code**: one sentence that Limen's test mode, in which tests relax these walks
   and Limen's clock, holds only where Limen's package folder is not root's, so root's release ignores
   `LIMEN_TEST_MODE` and every test knob (`src/config.ts`). `docs/jobs.md`, the bullet **Test mode**: the same
   condition, and that the tests therefore need a checkout that root does not own.
5. The comments that state when test mode holds say the new condition: `src/config.ts`'s header, the entry
   `LIMEN_TEST_MODE`'s `carries`, `testMode`'s and `testKnob`'s doc comments; the header of
   `src/platform/root-owned.ts` only if a sentence there becomes untrue.

## Out of scope

- The mistake guard (`src/runtime/mistake-guard.ts`) and the hook on `main`: no guard on a command's text (A-029,
  D-285 (2)).
- The coordinator's environment, which already carries no knob (`coordinatorEnvironment`).
- `adrian-rebuild/tools/role-context.mjs` and every other tool of `adrian-rebuild/tools/`: unchanged.
- Which knobs exist, and what each relaxes.

## Acceptance

- AC-1: `node --test test/config.test.ts` → exit 0.
- AC-2: `node --test test/platform/root-owned.test.ts test/runtime/wrapper.test.ts test/clock.test.ts test/integrations/github-doctor.test.ts` → exit 0.
- AC-3: `node --test test/structure.test.ts` → exit 0.
- AC-4: `git grep -n -F 'test mode' -- SECURITY.md` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/config.ts test/config.test.ts` → exit 0.
- AC-7 (judgment): the check of the package's owner reads no environment variable and no test knob, uses uid 0 and the
  module's own location, and fails closed; one predicate decides test mode for `testKnob` and `wrapperEnvironment`; the
  new tests of Change 3 fail at `6f365115` (the main session's `fails-before.mjs` run in `outcome.md`) and prove both
  sides (a root-owned folder: off; the repository's: on); `SECURITY.md` and `docs/jobs.md` state the condition.

## Migration

None: no on-disk format, command, file name or hook changes. On the seat the release already lies in root's
`/opt/limen`, where no Limen process sets `LIMEN_TEST_MODE`, so nothing it runs changes.

## Risk

- A checkout that root owns, such as one tests run in as root in a container, has test mode off, so every test that
  sets a knob fails there; the tests need a checkout that root does not own, and `docs/jobs.md` says so. GitHub's
  runner and the laptop run as ordinary accounts.
- A test fixture that copies Limen's package elsewhere keeps its owner, the account that runs the tests.

## Rollback

`git revert $(git log --format=%H --grep='^R-268:' adrian-rebuild --)`.

## Decisions

1. (2026-12-19, settled by `limen-rebuild-132` under D-183 and D-186; Adrian's to overturn) The release is told by
   the owner of the package folder alone: uid 0 turns test mode off, and a stat that fails turns it off too (priority
   1). Rejected: a full walk of "root's alone" (`rootOwnedProblem`), since a release with one part writable by a group
   would then turn test mode back on, the weaker side; a check of the path `/opt/limen` by name, a seat detail that a
   copy elsewhere escapes; a guard on the command's text (A-029, D-285 (2)).
2. (2026-12-20, D-287, settled by `limen-rebuild-132` under D-183 and D-186; Adrian's to overturn) The main session's
   gate (`node_modules/.rebuild-review/R-268.gate`, 4642 of 4643, tools 873 of 873) failed "a spawn from an environment
   that holds LIMEN_TIMEOUT_MS=1000 starts a job on its route's time limit, which outlives 1 s"
   (`test/cli/spawn.test.ts:137`): `[ 'running', undefined, '1h30m', [ true, true ] ]` for `[ …, [ true ] ]`. Not rerun
   for a green result (D-029). Measured: `test/cli/spawn.test.ts` alone on this ticket's tree, 10 runs, 8 with 172 of
   172 and 2 with 171 of 172 (about 355 s each); the test alone (`--test-name-pattern='outlives 1 s'`), 20 runs on this
   tree, 1 failure (`[ true, true ]`), and 20 on a copy of `6f365115`'s tree without this ticket's change, 3 failures
   (two `[ true, true ]`, one whose assertion the measurement did not keep). The cause is A-121, fixed by R-270: the test
   lists an entry's temp beside the entry. This ticket's gate runs once more; a failure of that test in it goes to
   Adrian (z. 1). The deviations 1–3 of `outcome.md` stand: a missing folder turns test mode off and any other failure
   of the read ends the command, so neither turns it on, as T-01 requires.
