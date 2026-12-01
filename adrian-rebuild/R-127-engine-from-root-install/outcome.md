<!-- PL: Wynik R-127 (szkic implementera, 1.12, przy `6f8918c`): nowy moduł `src/platform/engine-install.ts` nazywa
korzeń instalacji `/opt/limen-engine`, plik CLI Pi, folder bridge'a i folder agenta joba, z jednym knobem testów
`LIMEN_ENGINE_DIR` w miejsce `LIMEN_JOB_AGENT_DIR`. Joby uruchamiają Pi jako `process.execPath` z plikiem CLI (wrapper
i `capturedVersions`), preflight i wymaganie `pi` sprawdzają ścieżki instalacji roota zamiast `PATH` i `~/.pi/agent/npm`,
a `onPath`, `herdrBinary` i `hunkBinary` dzielą jedną funkcję adaptera platformy `programOnPath`. Bramka sesji
głównej 1854/1854, `fails-before.mjs` exit 0, recenzja PASS w jednej rundzie. Stan: zrobiony, `unmeasured` (kroki
5.3, 5.10 i 5.20 na seacie). -->

# R-127 outcome

## Done

1. `src/platform/engine-install.ts` (new, Change 1): the one module of the engine's install. `INSTALL_ROOT`
   (`/opt/limen-engine`) and below it `PI_CLI` (`node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`),
   `BRIDGE_FOLDER` (`node_modules/@vanillagreen/pi-claude-bridge`) and `AGENT_FOLDER` (`pi-agent`);
   `engineInstallAt(root)` gives the four paths below a root, `engineInstall()` the install in use (the constant, or in
   test mode the knob `LIMEN_ENGINE_DIR`); `ENGINE_SETUP` is the seat step's command `node /opt/limen/seat/engine.ts
   install`, which the refusals name (the pattern of `SETUP` in `src/integrations/github-settings.ts`).
   `src/platform/job-agent-folder.ts` takes its folder from `engineInstall().agentFolder`; its constant is gone.
2. Registry (`src/config.ts`): `LIMEN_ENGINE_DIR` is a test knob ("a folder in place of /opt/limen-engine, root's
   install of Pi and the bridge with the job agent folder every job runs Pi with"); `LIMEN_JOB_AGENT_DIR` is `removed`
   with the replacement "LIMEN_ENGINE_DIR, whose pi-agent folder is the job agent folder"; `LIMEN_JOB_AGENT_UID` stays.
   `LIMEN_PI`'s replacement "pi on PATH" became "Pi's CLI file in /opt/limen-engine" (Deviation 1).
3. The engine (Change 2, `src/runtime/engine.ts`): `EngineProfile.binary` gave way to `cli`, a function that reads Pi's
   CLI file from `engineInstall()` at each use; `engineCommand(profile)` gives `[process.execPath, cli]`;
   `argvFor` returns that pair followed by Pi's words (`readonly [string, ...string[]]`). `preflightEngine` refuses
   `BRIDGE_MISSING` on a bridged route when the bridge's folder is missing ("--model … needs the Claude bridge, whose
   folder <path> is missing. Root installs it with node /opt/limen/seat/engine.ts install.") and `ENGINE_MISSING` when
   Pi's CLI file is missing ("Pi's CLI file <path> is missing. Root installs it with …"), both class `environment`
   (exit 4), codes unchanged (Decision 3), no ticket ID; then `checkJobAgentFolder()` as before. `bridgePath()` returns
   `engineInstall().bridge`. The file no longer imports `homedir`, `readdirSync` or `join`, and no `PATH` walk is left
   in it.
4. The wrapper (`src/runtime/wrapper.ts`) spawns `argvFor`'s first word (this process's Node) with the rest, so Pi
   starts as `process.execPath <cli.js> …` in the job's worktree and environment. `capturedVersions`
   (`src/job/spawning.ts`) probes `engineCommand(profile)` with `--version`; `probeVersion` takes a program and its
   first words, and Herdr and Hunk pass `[binary]`.
5. The requirement `pi` (Change 3, `src/platform/requirements.ts`): `piFailure` checks Pi's CLI file at
   `engineInstall().piCli`; a missing file is `MISSING_TOOL` (exit 4) with "Pi's CLI file <path> is missing; every job
   runs on Pi 1.5.1 (@earendil-works/pi-coding-agent) from root's install. Root installs it with node
   /opt/limen/seat/engine.ts install." The version refusal is left to R-049.
6. One `PATH` walk (Change 4): `programOnPath(name)` is a member of the platform adapter's interface
   (`src/platform/platform.ts`), implemented in `src/platform/linux.ts` (the first folder of `PATH` that holds the
   program, an empty entry skipped, `${folder}/${name}` as the two integrations built it); `present` in
   `requirements.ts`, `herdrBinary` and `hunkBinary` call it, and `onPath` is gone. Their messages and knobs are
   unchanged. The headers of `platform.ts` and `linux.ts` name the lookup.
7. Tests (Change 5):
   - `test/platform/engine-install.test.ts` (new): the constant's paths, also with the knob set outside test mode
     (T-03); the knob's paths in test mode; the two package paths lie below the packages `PI` and `BRIDGE` of the
     requirements declare.
   - `test/plant.ts`: `engineInstallRoot(parent, name, without)` builds an install root (Pi's CLI file a link to
     `test/fake-engine.mjs`; the bridge's folder a package whose `package.json` lists `./index.js`, an extension that
     adds nothing; a safe job agent folder), and `folderWithPi(parent, name)` a folder with a working `pi` for the
     refusal tests. Every plant has its root `engine` under `LIMEN_ENGINE_DIR`, no `pi` in its `bin/` and no bridge in
     its home; `Plant.pi` names its Pi CLI file. `installBridge` is gone; `agentFolder` takes the folder's path.
   - `test/fake-engine.mjs`: a folder given as `--extension` loads as Pi resolves one
     (`core/extensions/loader.js:602-630`, `:695-703`): its `package.json`'s `pi.extensions`, else `index.ts` or
     `index.js` (Deviation 4).
   - `test/s1-spawn.test.ts`: the refusal table's `ENGINE_MISSING` row runs with an install root without Pi's CLI file
     and a working `pi` first on `PATH`, its `BRIDGE_MISSING` row with a root without the bridge's folder, that `PATH`
     and a home holding `~/.pi/agent/npm/node_modules/pi-claude-bridge`; each names its path, exits 4 and leaves the
     snapshot identical. The `JOB_AGENT_FOLDER` cases each get an install root whose job agent folder has the case's
     shape (`installWith`); the plant's names list `LIMEN_ENGINE_DIR`; the D-005 test needs no `installBridge`.
   - `test/runtime/engine.test.ts`: the argv starts with `process.execPath` and Pi's CLI file; a `pi-claude` route names
     the bridge's folder of the install as its one extension, with a bridge in the home; `ENGINE_MISSING` and
     `BRIDGE_MISSING` from `preflightEngine` name the path and `ENGINE_SETUP`, with a `pi` on `PATH` and a home bridge.
     The bridged-argv test of `test/u5-engine-stream.test.ts` moved here (Deviation 2).
   - `test/platform/requirements.test.ts`: the `pi` probe passes with the CLI file and refuses without it, naming the
     file and `ENGINE_SETUP`, with a `pi` on `PATH`. `test/cli/init.test.ts`: `limen init` exits 4 with
     `MISSING_TOOL` naming Pi's CLI file when the install root lacks it, a `pi` first on `PATH`, and writes nothing;
     the first test's name says "in its place" instead of "on PATH".
   - `test/config.test.ts` follows the registry (inventory, the two replacements, its comment).
   - `test/cli/continue.test.ts` and `test/cli/group.test.ts`: the missing job agent folder is an install root without
     one; the bridged continuation needs no `installBridge`.
   - `test/job/spawning.test.ts` (new): `capturedVersions` gives `pi 0.0.0-test` with no `pi` and no `node` on `PATH`
     (Deviation 5). `test/platform/linux.test.ts`: `programOnPath`'s first match, its skip of an empty entry and its
     `undefined`.
   - The tests that start a coordinator's fake Pi (`test/cli/old-hosted.test.ts`, `test/cli/old-names.test.ts`,
     `test/fake-engine.test.ts`, `test/hook/wake.test.ts`, `test/runtime/pi-api.test.ts`, `test/s3-finish-wake.test.ts`,
     `test/s4-steering.test.ts`, `test/s8-groups.test.ts`, `test/s9-housekeeping.test.ts`) start `p.pi` in place of
     `p.bin/pi`; `test/bin/limen-group-fixture.test.ts` gives the fixture `LIMEN_ENGINE_DIR`; `test/plant.test.ts`'s
     plant literal has `pi` (Deviation 3).
8. Docs (Change 6): `docs/setup.md` gains "The engine's install" under Package fallbacks (the root, the three paths,
   the seat step's command, `limen init`'s check and the two refusals), and its bridge paragraph says Pi loads the
   bridge's folder of root's install by its package.json; `docs/jobs.md` gains "The engine's program" (Pi's CLI file run
   by the Node that runs Limen, the bridge's folder, no part for the job's `PATH` or the account's home), and its job
   agent folder paragraph places the folder in the same `/opt/limen-engine`; `docs/commands.md`'s exit-code table names
   the two refusals by what they check. Further lines that this change made false: Deviation 6.

## Proof

All from the repository root, at `HEAD` `6f8918c` with this run's tree, under D-161 (a): the tests of the scope,
`npx tsc --noEmit`, `check.mjs` and Biome; not the gate (AC-10) and not `fails-before.mjs` (AC-9), which the main
session runs.

- AC-1 `node --test test/platform/engine-install.test.ts`: exit 0; tests 3, pass 3, fail 0.
- AC-2 `node --test test/runtime/engine.test.ts`: exit 0; tests 9, pass 9, fail 0.
- AC-3 `node --test test/s1-spawn.test.ts`: exit 0; tests 12, pass 12, fail 0.
- AC-4 `node --test test/platform/requirements.test.ts`: exit 0; tests 7, pass 7, fail 0.
- AC-5 `node --test test/cli/init.test.ts`: exit 0; tests 14, pass 14, fail 0.
- AC-6 `node --test test/cli/continue.test.ts`: exit 0; tests 31, pass 31, fail 0.
- AC-7 `node --test test/cli/group.test.ts`: exit 0; tests 23, pass 23, fail 0.
- AC-8 `node --test test/config.test.ts`: exit 0; tests 20, pass 20, fail 0.
- `node --test test/job/spawning.test.ts`: exit 0; tests 1, pass 1. `node --test test/platform/linux.test.ts`: exit 0;
  tests 29, pass 29. `node --test test/u5-engine-stream.test.ts`: exit 0; tests 4, pass 4.
- The other changed test files and the helpers' users, in one run (`node --test --test-concurrency=4
  --test-timeout=180000` of `test/cli/old-hosted.test.ts test/cli/old-names.test.ts test/fake-engine.test.ts
  test/hook/wake.test.ts test/runtime/pi-api.test.ts test/s3-finish-wake.test.ts test/s4-steering.test.ts
  test/s8-groups.test.ts test/s9-housekeeping.test.ts test/bin/limen-group-fixture.test.ts test/plant.test.ts
  test/group-extensions.test.ts`): exit 0; tests 178, pass 178, fail 0.
- The tests of the changed modules beyond those: `test/runtime/wrapper.test.ts test/integrations/herdr.test.ts
  test/runtime/launcher.test.ts test/s2-herdr.test.ts test/structure.test.ts test/cli/workspace.test.ts` (the run also
  named a `test/cli/diff.test.ts` that does not exist): exit 0, tests 136, pass 136; `test/cli/spawn.test.ts
  test/cli/sweep.test.ts test/runtime/resuming.test.ts test/job/continuation.test.ts test/job/group-control.test.ts`
  with AC-1, AC-2 and AC-4: exit 0, tests 128, pass 128; `test/references.test.ts test/help.test.ts
  test/structure.test.ts` after the last docs edit: exit 0, tests 91, pass 91; with `test/registry.test.ts
  test/templates.test.ts test/fake-engine.test.ts test/plant.test.ts`: exit 0, tests 165, pass 165.
- `npx tsc --noEmit`: exit 0, no output.
- AC-11 `npx biome check --error-on-warnings .`: exit 0. `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0. The last three ran after this file was written.
- AC-12 `git grep -n -e 'homedir' -e 'is not on PATH' -- src/runtime/engine.ts`: exit 1.
- AC-13 `git grep -n -e 'agent/npm' -- src docs/setup.md`: exit 1; `grep -rn 'agent/npm' src docs/setup.md`, which also
  reads the untracked `src/platform/engine-install.ts`: no line.
- AC-10, the main session's run (protocol step 4): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-127.gate` → exit 0; tests 1854, pass 1854, fail 0 (451.1 s).
- AC-9, the main session's run: `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-127.fails` → exit 0 (below).

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-127.fails` → exit 0; at `HEAD` (`6f8918c`) with the 22 changed and new test files laid
over it: tests 44 (one per file and the tests of the files that load), pass 22, fail 22. 21 files fail to load with
`ERR_MODULE_NOT_FOUND` for `src/platform/engine-install.ts`, which `test/plant.ts`, the engine's and the requirement's
tests import: `test/bin/limen-group-fixture.test.ts`, `test/cli/continue.test.ts`, `test/cli/group.test.ts`,
`test/cli/init.test.ts`, `test/cli/old-hosted.test.ts`, `test/cli/old-names.test.ts`, `test/fake-engine.test.ts`,
`test/hook/wake.test.ts`, `test/plant.test.ts`, `test/platform/linux.test.ts`, `test/platform/requirements.test.ts`,
`test/runtime/engine.test.ts`, `test/runtime/pi-api.test.ts`, `test/s1-spawn.test.ts`, `test/s3-finish-wake.test.ts`,
`test/s4-steering.test.ts`, `test/s8-groups.test.ts`, `test/s9-housekeeping.test.ts`, `test/u5-engine-stream.test.ts`,
`test/job/spawning.test.ts`, `test/platform/engine-install.test.ts`. `test/config.test.ts` loads and fails one test,
"each exception names the ticket that ends it …": `LIMEN_PI`, actual `'pi on PATH'`, expected `/^Pi's CLI file in
\/opt\/limen-engine$/`. A load failure shows only that the tests need the new module; the implementer's runs below,
with the module present, show the mechanism's failures.

The implementer's runs: the change of mechanism's tests, run before the change. The engine's tests ran in the working tree after
`src/platform/engine-install.ts` and the knob existed and before `src/runtime/engine.ts` and
`src/platform/requirements.ts` changed; the rest ran in a copy of `HEAD` (`git archive HEAD` in the session's
scratch folder) with this run's `test/plant.ts`, `test/fake-engine.mjs`, the new and changed test files and the new
`src/platform/engine-install.ts` laid over it, every other file at `HEAD`.

- `node --test test/platform/engine-install.test.ts` before the module existed: exit 1, `Error
  [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/platform/engine-install.ts'`. In the `HEAD` copy with the module:
  exit 1, tests 3, fail 3, `Error: LIMEN_ENGINE_DIR is not a test knob of src/config.ts`.
- `node --test test/runtime/engine.test.ts`: exit 1; tests 9, pass 5, fail 4 (the same 4 in the `HEAD` copy):
  - "the argv starts with this process's Node and Pi's CLI file in root's install": actual `[ '--mode', 'json' ]`,
    expected `[ <process.execPath>, '/fixture/engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js' ]`.
  - "a pi-claude route names the bridge's folder in root's install as its one extension, whatever the account's home
    holds": actual `[ '/tmp/limen-engine-…/home/.pi/agent/npm/node_modules/pi-claude-bridge' ]`, expected
    `[ '/fixture/engine/node_modules/@vanillagreen/pi-claude-bridge' ]`.
  - "ENGINE_MISSING: …": actual `[ 'environment', 'JOB_AGENT_FOLDER', false, false ]` (the `pi` on `PATH` passed the
    old check), expected `[ 'environment', 'ENGINE_MISSING', true, true ]`.
  - "BRIDGE_MISSING: …": actual `[ 'environment', 'ENGINE_MISSING', false, false ]` with "pi is not on PATH; install
    it" (the home's bridge passed the old check), expected `[ 'environment', 'BRIDGE_MISSING', true, true ]`.
- `node --test test/platform/requirements.test.ts` (`HEAD` copy): exit 1; tests 7, pass 6, fail 1: "MISSING_TOOL: the pi
  probe passes …": `AssertionError: the probe found no failure`, actual `[ undefined, false, undefined, undefined ]`,
  expected `[ undefined, [ 'environment', 'MISSING_TOOL' ], true, true ]` (the `pi` on `PATH` met the old probe).
- `node --test test/job/spawning.test.ts` (`HEAD` copy): exit 1; tests 1, fail 1: actual `'pi unavailable\n'`,
  expected `'pi 0.0.0-test\n'`.
- `node --test --test-timeout=180000 test/s1-spawn.test.ts` (`HEAD` copy): exit 1; tests 13, pass 0, fail 13: the
  plant's `limen init` refuses, `Error: limen init failed: pi is not on PATH; every job runs on Pi 1.5.1
  (@earendil-works/pi-coding-agent). Install it.`, since the plant keeps Pi only in its install root. The same holds
  for every test that builds a plant.

## Deviations from the ticket

1. `LIMEN_PI`'s replacement text "pi on PATH" (`src/config.ts`) would be false after this change; it now reads "Pi's
   CLI file in /opt/limen-engine", and `test/config.test.ts`'s pattern follows.
2. The bridged-route argv test moved from `test/u5-engine-stream.test.ts` to `test/runtime/engine.test.ts`, the file of
   its subject (T-29 (1)), since it had to change anyway (it read the bridge from `HOME`); u5 keeps the stream tests
   and its header says where the argv is tested.
3. Beyond the tests the ticket lists, nine test files that start a coordinator's fake Pi by `p.bin/pi` now start
   `p.pi`, `test/bin/limen-group-fixture.test.ts` passes `LIMEN_ENGINE_DIR` to the fixture's `limen init`, and
   `test/plant.test.ts`'s plant literal gained `pi`: with no `pi` on the plant's `PATH` (Change 5) they could not run.
   The coordinator's own start stays R-050's; only the test's way to reach the fake changed.
4. `test/fake-engine.mjs` loads a folder given as `--extension` as Pi 1.5.1 does, because the bridge is now its package
   folder (before, the plant linked a single module file). A folder with no listed entry and no index file loads
   nothing in the fake, where Pi would scan it for files; no test gives such a folder.
5. Two tests the ticket does not name: `test/job/spawning.test.ts` (new) proves `capturedVersions` runs Pi's CLI file
   with this process's Node, which no other test checks (a regression would only record `pi unavailable`); and
   `test/platform/linux.test.ts` tests the new `programOnPath`.
6. Docs lines outside the ticket's list that this change made false: `docs/setup.md:12` (the requirement "Pi 1.5.1
   (`pi`) on `PATH`") and `:113` ("the `pi` binary on the seat"); `docs/jobs.md:242` ("A job runs `pi --mode json …`")
   and `:179`, `docs/commands.md:319` and `docs/seat/README.md:56` and `:62`, which listed `pi` among the programs a
   resumed job finds on the sweep's `PATH`: they now name `node` and `herdr` and say Pi comes from root's install. The
   sweep's `PATH` itself is unchanged (R-128).
7. Shape choices the ticket leaves open: `preflightEngine` keeps its `profile` argument, whose `cli` it checks;
   `programOnPath` is a member of the `Platform` interface with the Linux implementation (the colon-separated `PATH`
   is the operating system's), not a free function; the install module's paths are literal strings, and a test ties
   them to `PI.package` and `BRIDGE.package`, since importing `requirements.ts` would make an import cycle
   (`requirements.ts` imports the install module for the `pi` probe).

## Unmeasured

No metric of `plan.md` → `## Measurement` (M-01–M-13) measures this change. What only the seat shows is in
`## Deployment`: 5.3 confirms Pi's install path in `/opt/limen-engine` (`PI_CLI` is the `bin` of Pi 1.5.1's
`package.json` in the vendor copy, `adrian-rebuild/input/vendor/pi-coding-agent/package/package.json:9-11`), 5.10 a
job's module resolution, jiti cache and compile cache with Pi run from there on root's Node 24 (Risk), and 5.20 the
removal of the account's own Pi and `~/.pi/agent/npm`. Each is `unmeasured` here, with no M-NN.

## Open points

1. Until R-049's `seat/engine.ts install` exists and step 5.3 runs it, every spawn, continuation and group start on a
   host without `/opt/limen-engine` exits 4 (`ENGINE_MISSING`, or `JOB_AGENT_FOLDER` as since R-048), and now `limen
   init` and `limen workspace init` exit 4 (`MISSING_TOOL` for Pi's CLI file) as well; the messages name a command that
   arrives with R-049. On a laptop without root's install, `limen init` refuses where before it needed only a `pi` on
   `PATH`.
2. `JOB_AGENT_FOLDER`'s message still ends "(step 5.3, R-049)", a ticket ID in a message, while `ENGINE_MISSING` and
   `BRIDGE_MISSING` name `node /opt/limen/seat/engine.ts install`; R-049, which builds the tool that makes the folder,
   is the natural place to name the command there too (R-048's text, out of this ticket's scope).
3. `docs/jobs.md:244` still says the job agent folder's `claude-bridge.json` gives "the pinned Claude Code"; D-178 (4)
   withdrew the pin, and that file's Claude Code path is R-049's.
4. `bin/limen-group-fixture.mjs`, the manual group fixture, runs `limen init` in test mode, so on a host without
   `/opt/limen-engine` it now refuses unless `LIMEN_ENGINE_DIR` names an install root; the lead command it prints still
   starts the coordinator's `pi` by name (R-050's).
5. `test/runtime/resuming.test.ts:382` injects an `ENGINE_MISSING` error with the old text "pi is not on PATH" as
   fixture data; the test does not depend on the text, so it was left as it is.
