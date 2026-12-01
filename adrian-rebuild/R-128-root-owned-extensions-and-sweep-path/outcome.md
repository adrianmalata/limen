<!-- PL: Wynik R-128 (szkic implementera, 1.12, przy `fc781ea`): nowy moduł `src/platform/root-owned.ts` to jedno
sprawdzenie ścieżki roota (ona i każdy folder nad nią do szczytu: właściciel root, bez zapisu dla grupy i innych;
wynik nazywa pierwszą złą część, dowiązanie rozwiązane najpierw), z knobami testów `LIMEN_ROOT_UID` i `LIMEN_ROOT_TOP`
(Decyzja 4). Wybrane rozszerzenia spoza folderów roota odmawiają `BAD_EXTENSION` (exit 2 z wiersza poleceń, 1 z
rekordu), folder agenta joba używa tej samej funkcji, a unit sweepa pisze zadeklarowany `SWEEP_PATH` zamiast `PATH`
instalującego; `NO_PATH` znika. Stan: zrobiony, bramka 1865/1865, recenzja PASS w jednej rundzie; seat: krok 5.6. -->

# R-128 outcome

## Done

1. `src/platform/root-owned.ts` (new, Change 1, Decisions 1 and 4): `rootOwnedProblem(path, top)` resolves `path`
   and `top` to their real paths, then walks from the path's real path up to `top`, or up to `/` when `top` is not
   above it, and returns the first part that root does not own or that its group or others can write, as
   "`<part>` is owned by uid N, not by root" or "`<part>` is writable by its group or by others (mode NNN)";
   `undefined` when every part is root's alone. `rootOwnedTop()` is `/`, or in test mode the knob `LIMEN_ROOT_TOP`.
   The uid accepted as root's is 0, or in test mode the knob `LIMEN_ROOT_UID` (the message then says "not by uid N").
   A part that cannot be read propagates its error (T-01).
2. Registry (`src/config.ts`): `LIMEN_JOB_AGENT_UID` is gone, with no `removed` entry (Decision 4 (a)); new test
   knobs `LIMEN_ROOT_UID` ("the uid accepted as root's, in place of 0") and `LIMEN_ROOT_TOP` ("the folder where a
   root-owned check stops, in place of /").
3. The job agent folder (`src/platform/job-agent-folder.ts`): its owner and mode checks are the shared function, for
   the folder (`rootOwnedProblem(folder, folder)`) and for its `claude-bridge.json` (`rootOwnedProblem(file, folder)`),
   so the walk stops at the folder; the folders above it stay R-049's. The messages name the first part that fails
   (Decision 4 (b)): "the job agent folder `<folder>` is not root's alone: `<part>` …", and "… holds
   claude-bridge.json, which is not root's alone: `<part>` …", where a linked settings file names its target's part.
   "is missing", "is no folder" and "holds no claude-bridge.json" are unchanged.
4. Selected extensions (`src/runtime/worker-extensions.ts`, Change 2, Decision 3): after `realpath` and `stat`,
   `normalizeWorkerExtensions` refuses a path that is not root's alone up to `rootOwnedTop()` with `BAD_EXTENSION`
   through its `bad`: a usage error (exit 2) from the command line, a refusal (exit 1) from a record (Decision 4 (c)).
   The message names the path, the first part that is not root's alone, and the next step: "put the extension in a
   folder that only root writes, as every folder above it, or drop it". Spawn, continue, group start and a group
   launch call it before their first write, and the wrapper's `readWorkerExtensions` at launch goes through it too;
   a record keeps its `extensions` unchanged.
5. The sweep's `PATH` (`src/platform/systemd-units.ts`, Change 3, Decision 2): `SWEEP_PATH =
   "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"`, exported, is the service's `Environment="PATH=…"`;
   `sweepUnits(packageRoot, proxy)` and `installSweepUnits(packageRoot, proxy)` lost their `path` argument.
   `src/runtime/sweeping.ts` lost `installingPath()` and `NO_PATH`. `seat/sweep-units.ts` lost its input's `path`,
   so deploy's verification renders the same text as the install. The proxy names still come from the installing
   shell (R-056).
6. Docs (Change 4): `docs/commands.md` (the exit-code table's row 4 without `NO_PATH`; "Pi extensions": a selected
   extension must be root's alone up to `/`, refused with `BAD_EXTENSION`, which names the first part; the record's
   paths are checked again at a continuation or a group launch; "Seat sweep": the declared PATH, and an install from
   the same proxy names writes nothing whatever its PATH); `docs/setup.md` ("Personal model routes and Pi
   extensions": an extension goes under a folder root makes, never into the agents' home); `docs/seat/README.md`
   (`:56` the declared PATH, and each project's toolchain must resolve to a root-owned path within it; `:62` the
   install writes the declared PATH whatever the shell holds, without "run it again after `node` or `herdr` moves" and
   without `NO_PATH`); `docs/jobs.md:179` (Deviation 3).
7. Tests (Change 5):
   - `test/platform/root-owned.test.ts` (new, 8 tests), each under `LIMEN_ROOT_UID`: a file and its folders up to the
     top that pass; a file another uid owns; a group- and an other-writable file; a writable folder above, the top
     itself included; a link resolved first (a link in a 0777 folder to a safe file passes, a link in a safe folder to a
     file in a 0777 folder names that folder); a path outside the top walked past it; the knobs ignored outside test
     mode; `LIMEN_ROOT_TOP` in test mode.
   - `test/s1-spawn.test.ts`: the refusal table gains `--extension` of a file in a 0777 folder of the plant → exit 2,
     `BAD_EXTENSION`, the folder named, the snapshot identical; the job agent folder's nine cases use `LIMEN_ROOT_UID`
     and the new messages; the plant's names a job sees list `LIMEN_ROOT_UID` and `LIMEN_ROOT_TOP`.
   - `test/group-extensions.test.ts`: new "BAD_EXTENSION: a group start that selects an extension in a folder others
     can write, for every team or one, exits 2 naming the folder and leaves the snapshot identical".
   - `test/cli/continue.test.ts`: new "BAD_EXTENSION: a continuation whose parent's record names an extension in a
     folder others can write exits 1 naming the folder and leaves the snapshot identical".
   - `test/platform/systemd-units.test.ts`: the golden service holds the declared PATH; a test that the service's PATH
     lines are the declared one whatever `PATH` the rendering process holds, deleted included; a test that the line
     is `SWEEP_PATH`'s; the quoting test now quotes a proxy value.
   - `test/cli/sweep.test.ts`: "--install from any PATH writes the declared PATH into the service, and an install from
     another PATH writes nothing" replaces the test of the installing PATH; the `NO_PATH` test is gone.
   - `test/seat/deploy.test.ts`: the check's expected texts are rendered with no PATH, so its own PATH does not reach
     them.
   - `test/config.test.ts`: the inventory follows the registry.
   - `test/plant.ts`: every plant sets `LIMEN_ROOT_UID` to the test's uid and `LIMEN_ROOT_TOP` to its own folder.
   - `test/group-extensions.test.ts`, `test/s4-steering.test.ts`, `test/cli/continue.test.ts`: the extension
     fixtures get explicit modes (0755 folders, 0644 files), so a umask of 002 does not make them group-writable.

## Proof

All from the repository root, at `HEAD` `fc781ea` with this run's tree, under D-161 (a): the tests of the scope,
`npx tsc --noEmit`, `check.mjs` and Biome; not the gate (AC-12) and not `fails-before.mjs` (AC-11), which the main
session runs.

- AC-1 `node --test test/platform/root-owned.test.ts`: exit 0; tests 8, pass 8, fail 0.
- AC-2 `node --test test/s1-spawn.test.ts`: exit 0; tests 12, pass 12, fail 0.
- AC-3 `node --test test/group-extensions.test.ts`: exit 0; tests 5, pass 5, fail 0.
- AC-4 `node --test test/cli/continue.test.ts`: exit 0; tests 32, pass 32, fail 0 (before a comment's rewrap only).
- AC-5 `node --test test/s4-steering.test.ts`: exit 0; tests 7, pass 7, fail 0.
- AC-6 `node --test test/cli/migrate.test.ts`: exit 0; tests 31, pass 31, fail 0.
- AC-7 `node --test test/platform/systemd-units.test.ts`: exit 0; tests 19, pass 19, fail 0.
- AC-8 `node --test test/cli/sweep.test.ts`: exit 0; tests 46, pass 46, fail 0 (again, after Biome's formatting, in
  the run below).
- AC-9 `node --test test/seat/deploy.test.ts`: exit 0; tests 35, pass 35, fail 0.
- AC-10 `node --test test/config.test.ts`: exit 0; tests 20, pass 20, fail 0.
- The tests of the modules the change touches, in one run (`node --test --test-concurrency=4 --test-timeout=180000`
  of `test/cli/group.test.ts test/s8-groups.test.ts test/runtime/wrapper.test.ts test/job/continuation.test.ts
  test/job/group-control.test.ts test/cli/spawn.test.ts test/seat/alerts.test.ts test/seat/units.test.ts
  test/runtime/resuming.test.ts test/job/spawning.test.ts test/cli/sweep.test.ts`): exit 0; tests 245, pass 245.
- The scans: `node --test test/structure.test.ts test/references.test.ts test/help.test.ts
  test/runtime/engine.test.ts test/registry.test.ts test/boundary.test.ts`: first exit 1, tests 177, pass 176, fail
  1, "T-28 (1): every declared code has a test named CODE: …, except the listed ones, and no listed one has" (the list
  still held `BAD_EXTENSION`, Deviation 3); after the list's edit and the last test edits, the same six files with
  `test/platform/root-owned.test.ts`: exit 0; tests 185, pass 185, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-13 `npx biome check --error-on-warnings .`: exit 0. `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- AC-14 `git grep -n -e 'NO_PATH' -e 'LIMEN_JOB_AGENT_UID' -- src seat test docs`: exit 1, no line.
- AC-12, the main session's run (protocol step 4): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-128.gate` → exit 0; tests 1865, pass 1865, fail 0 (576.3 s).
- AC-11, the main session's run: `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-128.fails` → exit 0 (below).

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-128.fails` → exit 0; at `HEAD` (`fc781ea`) with the changed and new tests laid over it:
tests 148, pass 94, fail 54, in ten files: `test/cli/continue.test.ts`, `test/cli/sweep.test.ts`, `test/config.test.ts`,
`test/group-extensions.test.ts`, `test/platform/systemd-units.test.ts`, `test/registry.test.ts`, `test/s1-spawn.test.ts`,
`test/s4-steering.test.ts`, `test/seat/deploy.test.ts`, `test/platform/root-owned.test.ts` (the last fails to load
without `src/platform/root-owned.ts`). Most of the 51 named tests fail with `JOB_AGENT_FOLDER`, because the plant sets
`LIMEN_ROOT_UID`, which `HEAD` does not read; the mechanism's own failures among them are the two `BAD_EXTENSION`
cases (a continuation from a record, a group start), the `JOB_AGENT_FOLDER` table, "R-032: the sweep units' check
verifies …" and "the registry holds every name of R-015's inventory …". The implementer's runs below separate the
knob's rename from the mechanism.

The implementer's runs. Two layers, as for R-127:

1. The working tree with the new and changed tests and every source file at `HEAD` (`fc781ea`), before any source
   change, `node --test` of each file (`--test-timeout=180000` for the plant-based ones):
   - `test/platform/root-owned.test.ts`: exit 1; tests 1, fail 1: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
     '…/src/platform/root-owned.ts'`.
   - `test/platform/systemd-units.test.ts`: exit 1; tests 1, fail 1: `SyntaxError: The requested module
     '../../src/platform/systemd-units.ts' does not provide an export named 'SWEEP_PATH'`. `test/cli/sweep.test.ts`:
     exit 1, the same load failure.
   - `test/config.test.ts`: exit 1; tests 20, pass 19, fail 1: "the registry holds every name of R-015's inventory …":
     actual `LIMEN_JOB_AGENT_UID: 'test'`, expected `LIMEN_ROOT_TOP: 'test'` and `LIMEN_ROOT_UID: 'test'`.
   - `test/seat/deploy.test.ts`: exit 1; tests 35, pass 34, fail 1: "R-032: the sweep units' check verifies …":
     `TypeError: value.replaceAll is not a function` in `environmentLine`, `sweepUnits`'s old `path` argument.
   - `test/s1-spawn.test.ts` (tests 12, fail 12), `test/group-extensions.test.ts` (tests 5, pass 1, fail 4),
     `test/cli/continue.test.ts` (tests 32, pass 3, fail 29), `test/s4-steering.test.ts` (tests 7, pass 4, fail 3):
     exit 1; every spawn exits 4 with `JOB_AGENT_FOLDER`, "the job agent folder …/engine/pi-agent is owned by uid 1000,
     not by root", since the plant no longer sets `LIMEN_JOB_AGENT_UID`. This shows only the knob's rename.
2. To show the mechanisms, a copy of `HEAD` (`git archive HEAD` in the session's scratch folder) with the new and
   changed test files and `test/plant.ts` laid over it, and only the knob renamed: the new `src/config.ts` registry,
   `LIMEN_ROOT_UID` in place of `LIMEN_JOB_AGENT_UID` in `src/platform/job-agent-folder.ts`, and an unused `export
   const SWEEP_PATH` appended to `src/platform/systemd-units.ts` so that the tests load. Every other source file is
   `HEAD`'s. The copy is no git repository, so the scans that list files with git fail there (`test/config.test.ts`'s
   T-03 scan); that failure is the copy's, not the mechanism's.
   - `test/s1-spawn.test.ts`: exit 1; tests 12, pass 10, fail 2. "each spawn refusal exits with its class's code …":
     for `--engine pi --extension /tmp/limen-plant-…/shared-extensions/entry.ts work` actual `[0, null, <a new job
     folder .limen/jobs/2026-12-01-work-…>]`, expected `[2, 'BAD_EXTENSION', <the clean snapshot>]`: the spawn took an
     extension in a 0777 folder. "JOB_AGENT_FOLDER: …": the old message "the job agent folder … is owned by uid 1000,
     not by uid 1001" lacks the expected "is not root's alone: <folder> is owned by uid 1000, not by uid 1001".
   - `test/group-extensions.test.ts`: exit 1; tests 5, pass 4, fail 1: "BAD_EXTENSION: a group start that selects an
     extension in a folder others can write …": actual `[0, null, <.limen/groups written>]`, expected `[2,
     'BAD_EXTENSION', <the clean snapshot>]`.
   - `node --test --test-name-pattern=BAD_EXTENSION test/cli/continue.test.ts`: exit 1; tests 1, fail 1: actual `[0,
     null, …]`, expected `[1, 'BAD_EXTENSION', …]`: the continuation loaded the record's extension.
   - `test/cli/sweep.test.ts`: exit 1; tests 46, pass 42, fail 4. "--install from any PATH writes the declared PATH into
     the service, and an install from another PATH writes nothing": the service held `Environment="PATH=/tmp/limen-
     plant-…/home/.local/bin:/tmp/limen-plant-…/user-manager-0-false:…"`, the installing process's PATH with the
     account's own folder first, and the second install rewrote it, where `Environment="PATH=/usr/local/sbin:
     /usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"` and no rewrite were expected. The other three call the new
     `sweepUnits(root, proxy)` and fail on the old signature.
   - `test/platform/systemd-units.test.ts`: exit 1; tests 19, pass 12, fail 7, each on the old signature
     (`value.replaceAll is not a function`), the golden service and "the sweep's service holds the declared PATH
     whatever PATH the process that renders it holds, also with none" among them. `test/seat/deploy.test.ts`: exit 1,
     tests 35, fail 1, the same. `test/platform/root-owned.test.ts`: exit 1, the module is missing.

## Deviations from the ticket

1. The "or none" of Change 5's `test/cli/sweep.test.ts` ("`--install` from a process with any `PATH`, or none") is
   proven where the text is made, in `test/platform/systemd-units.test.ts` (the service's PATH lines with the
   rendering process's `PATH` deleted). An `--install` with no `PATH` cannot reach the tests' user manager: the
   platform adapter starts `systemd-analyze` and `systemctl` by name, so with an empty `PATH` neither starts, and with
   none Node's spawn falls back to `/usr/bin:/bin`, the host's real systemd. The CLI test covers "any `PATH`": an
   install from a `PATH` with the account's own folder first, then one from the plant's `PATH`, which writes nothing.
2. `docs/jobs.md:179` ("Where the tools come from") is not in Change 4's list; it said the resumed job takes the
   installing shell's PATH and told the owner to install from the login shell, which this change makes false.
3. `test/registry.test.ts`: `BAD_EXTENSION` leaves `WITHOUT_CODE_TEST`, since two tests are now named `BAD_EXTENSION:
   …` and the T-28 (1) test refuses a listed code that has one; the list's comment said "Six of them are proved inside
   a test of other mechanisms (…, the parser's `--help`)", already stale (`JOB_NOT_FINISHED` had left the list), and
   now says "Four" with the group extensions test in place of the parser's `--help`.
4. The extension fixtures of `test/group-extensions.test.ts`, `test/s4-steering.test.ts` and
   `test/cli/continue.test.ts` (`GROUP_EXTENSIONS_PARENT`) get explicit modes (0755, 0644): with a umask of 002, which
   some Ubuntu logins set, their default modes would be group-writable and the new check would refuse them.
5. `src/config.ts`'s comment on `proxyValues` said the install writes "that shell's PATH"; it now says the PATH is
   declared.

## Unmeasured

No metric of `plan.md` → `## Measurement` (M-01–M-13) measures this change. What only the seat shows, each
`unmeasured` here with no M-NN: `limen seat sweep --install` on the agents' account rewrites `limen-sweep.service` with
the declared PATH (the Migration; the fixture test is "--install from any PATH …"); step 5.6, each project's toolchain
(synchronizer's `npm`, ledger's `java` and `mvn`) resolves to a root-owned path within that PATH, so a job the sweep
resumes finds it (Risk 1); and an extension the owner selected from the account's folders now refuses with
`BAD_EXTENSION` (Risk 2).

## Open points

1. A selected package folder is checked as a path, with the folders above it, not its contents: a root-owned folder
   that holds a file or a folder the agents' account can write passes, and Pi loads from it. Change 1 defines the
   check that way; a walk over the tree, as `rootOwnedRelease` in `src/integrations/github-doctor.ts` does for the
   release, would close it. R-049, which checks root's install tree with this function, is a natural place, or a new
   finding.
2. Three older walks of the same kind remain: `safeParents` (`src/integrations/github-doctor.ts:78`), `privatePath`
   (`src/integrations/github-poller.ts:232`) and `rootOnly` (`seat/github-setup.ts:257`), each with its own uid list
   and top. T-25 (1) wants one module for a policy; they are outside this ticket's scope (the GitHub module and its seat
   setup).
3. `SWEEP_PATH` is exported from `src/platform/systemd-units.ts`, beside the unit it serves. D-179 (4) gives the
   coordinator's start "R-128's declared PATH"; R-050 may import it from there or move it to a module that both use.
4. On a laptop, where selected extensions sit in the owner's home, every `--extension` and every record that names
   one now refuses outside test mode; `docs/setup.md` says where an extension must go. A job record that names such a
   path keeps it, and its continuation refuses with the next step (the Migration).
