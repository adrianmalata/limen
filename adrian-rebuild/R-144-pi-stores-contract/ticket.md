<!-- PL: Ticket R-144 (D-203, D-202, D-205, D-055; R-147 Decision 1): test kontraktowy uruchamia moduły magazynów Pi
1.5.1 z kopii w `adrian-rebuild/input/vendor/` (logowania, zaufanie, katalog modeli) na układzie folderów agentów,
który robi instalacja Limena: folder agenta tylko do odczytu, `auth.json` jako link do magazynu poza drzewem. Bez CLI,
bez modelu, bez sieci i bez tokenów. Test pada, gdy Pi potrzebuje zapisu w folderze agenta. Stan: napisany 4.12 przez
`limen-rebuild-77`, gdy zależności npm Pi leżały już w `vendor/node_modules/` ze sprawdzonymi skrótami; `ready`. -->

# R-144 A contract test runs Pi's own store of logins on the agent folders the install makes, with no model call

## Problem

D-203 (Adrian, 2026-12-03), quoted: "tests in the repository may execute chosen modules of the Pi and bridge packages
in `adrian-rebuild/input/vendor/` under `node --test`, with no CLI, no model call, no login and no network, so no test
spends tokens; a module's npm dependencies come by `npm pack` into that folder, each checked by its integrity hash as
D-055 checks Pi's. The aim is the engine's behaviour on files and folders, which the fake engine does not show and
which cost D-202's PATCH. R-144 …: a contract test runs Pi 1.5.1's own store of logins on the layout of the agent
folders that the install makes (root's folder read-only, the link to the agents' store) and fails if Pi needs a write
outside the store's folder."

Two seat failures came from Pi's locks in a folder the agents' account cannot write, and the fake engine showed
neither:
- D-202 (a0.5.0, step 5.4): "Pi 1.5.1 takes `proper-lockfile`'s lock on its store of logins at every read, a folder
  `auth.json.lock` beside the file, and the coordinator agent folder is root's alone (A-094), so `mkdir` fails with
  `EACCES`"; fixed by R-143 (each `auth.json` is root's link to a store of the agents' account outside the tree).
- D-205 (a0.5.1, the first job): "`EACCES … mkdir '/opt/limen-engine/pi-agent/trust.json.lock'`: with neither
  `--approve` nor `--no-approve`, Pi 1.5.1 reads its trust store, and every read takes `proper-lockfile`'s lock";
  fixed by R-147 (a job's argv carries `--no-approve`). "R-144's contract test covers the trust store too."
- R-147 Decision 1: Pi's attempt to create and lock `models-store.json` in the agent folder at each model refresh fails
  there with `EACCES` and is caught (accepted); "R-144's contract test … also asserts that a model refresh survives a
  read-only agent folder, and that no `settings.json` lies in either agent folder, since Pi would lock it at every
  start (`core/settings-manager.js:155-158`)".

Facts at `c965a68` (gathered by the main session, D-161 (b); Pi paths relative to
`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/`):
1. The vendored copy. Pi 1.5.1 lies in `adrian-rebuild/input/vendor/pi-coding-agent/package/` (D-055). Since
   2026-12-04 the ten npm packages of the three modules below lie in `adrian-rebuild/input/vendor/node_modules/<name>/`
   (Decision 1): `proper-lockfile` 4.1.2, `graceful-fs` 4.2.12, `retry` 0.12.0, `signal-exit` 3.0.7, `cross-spawn`
   7.0.6, `which` 2.0.2, `isexe` 2.0.0, `path-key` 3.1.1, `shebang-command` 2.0.0, `shebang-regex` 3.0.0. Each
   tarball's SHA-512 matched the list in `plan.md` → `## State` ("Act 5, R-144's packages"). A dynamic `import()` of
   `core/auth-storage.js`, `core/trust-manager.js` and `core/models-store.js` loads all three. `createRequire` from
   `core/auth-storage.js` resolves `proper-lockfile` and `cross-spawn` to `vendor/node_modules/`.
   - Of npm, the three import only those two packages, through `config.js`, `utils/child-process.js`,
     `utils/paths.js`, `utils/text.js`, `utils/abort.js`, `core/resolve-config-value.js` and `utils/shell.js`.
   - The folder is untracked, so a fresh clone has none. `test/runtime/pi-contract.test.ts:578-585` skips its vendor
     test with a reason when the folder is missing; this ticket follows that precedent.
2. The store of logins: `FileAuthStorageBackend` (`core/auth-storage.js:29-164`).
   - `ensureParentDir` makes the folder with mode 0700 (`:34-38`); `ensureFileExists` writes `{}` when the file is
     missing (`:40-44`).
   - `withLock` takes `lockfile.lockSync(path)` (`:51`); `withLockAsync` takes `lockfile.lock` (`:93`). With the
     default `realpath: true`, the `.lock` folder lies beside the file a link names (R-143's outcome).
   - `AuthStorage.create(authPath)` is at `:290`. `getAgentDir()` reads `PI_CODING_AGENT_DIR` (`config.js:510-516`).
3. The trust store: `ProjectTrustStore(agentDir)` (`core/trust-manager.js:177-…`) keeps `trust.json` in the agent
   folder.
   - Its lock is `lockfile.lockSync(trustDir, { realpath: false, lockfilePath: … })` with the path `trust.json.lock`
     (`:120`), a folder in the agent folder.
   - A job passes `--no-approve` (R-147, `argvFor` of `src/runtime/engine.ts`). `cli/args.js:232-233` parses it as
     `projectTrustOverride = false`, and then `main.js:652` never reads the store (R-147 `outcome.md` → "Skipped by
     this change").
4. The models store: `FileModelsStore(path = join(getAgentDir(), "models-store.json"))` (`core/models-store.js:26-…`)
   reads through `FileAuthStorageBackend.withLockAsync`, so in a read-only agent folder it fails with `EACCES`.
   - The catch is pi-ai's (`models.js:212-222`, R-147 Decision 1).
   - pi-ai's npm dependencies are not vendored, so its refresh cannot run here (Out of scope).
5. Settings: `core/settings-manager.js:155-158` locks `settings.json` when it exists (R-147 Open point 1).
6. The layout. It comes from these functions:
   - `engineInstallAt(root, stores)` (`src/platform/engine-install.ts:109`).
   - `storeLinks(install)` (`src/platform/job-agent-folder.ts:75-80`), the one place for the two links.
   - The install's `makeAgentFolders` (`seat/engine-setup.ts:550-562`, not exported) gives each agent folder the
     bridge's settings file and makes `auth.json` a link to its store.
   - `makeStores` (`:572-604`) makes the stores' folder with mode 0700 and each store as `{}` with mode 0600.
   - `makeRootsAlone` (`:621-633`).
   - `runEngine(input)` (`:133`) is exported. `test/seat/engine-setup.test.ts` runs it with a local fixture (`fixture`
     `:59`, `npmWith` `:93`, `input` `:241-254`, a fake npm).
   - On the seat the agent folders are root's, and the agents' account cannot write them.
   - A test that runs as an ordinary user owns its fixture. Only a mode without the owner's write bit (0555 for a
     folder) stands for "not the agents' to write". R-143 Open point 6: the fixture's uids of root and of the agents
     are one in tests.

Rules: z. 14 and z. 31 (a guarantee shown by a test, not by a seat incident), T-28 (5) (behaviour that depends on Pi:
a test, and a seat step where the fake engine cannot show it), T-29 (one mechanism per test), T-25 (the layout has
one place).

## Change

1. A test file named after its subject (T-29), beside `test/runtime/pi-contract.test.ts` (for example
   `test/runtime/pi-stores.test.ts`). It imports the three modules of fact 1 by path from the vendored copy, with
   `PI_CODING_AGENT_DIR` or an explicit path per call. It runs no CLI, makes no model call, opens no network and does
   no login (D-203).
2. The layout comes from the install's own code, not from a copy (T-25): `runEngine` with the fixture of
   `test/seat/engine-setup.test.ts` moved to a shared helper, or an export of `makeAgentFolders` with `storeLinks` and
   the stores as `makeStores` makes them. The test then removes the owner's write bit from each agent folder (fact 6),
   and states why in a comment.
3. The tests, one mechanism each:
   - a. The job agent folder, read-only. `AuthStorage` on its `auth.json` (the link) reads, sets one credential and
     reads it back, with no error. The store outside the tree holds the credential. The agent folder's entries are as
     before. No `.lock` is left in either folder.
   - b. The same for the coordinator agent folder.
   - c. The negative control. An `auth.json` that is a plain file in a read-only agent folder fails with `EACCES` on
     the lock: the failure of D-202, so the test shows it can see a write in the agent folder.
   - d. The trust store. `ProjectTrustStore(<job agent folder>).get(<cwd>)` in the read-only folder throws `EACCES`
     (D-205's hazard, the reason a job passes `--no-approve`). If `cli/args.js` loads with the vendored packages
     alone, a second test: its parse of `--no-approve` sets `projectTrustOverride` to false. If it does not load,
     `outcome.md` names what it imports.
   - e. The models store. `FileModelsStore(join(<job agent folder>, "models-store.json"))` rejects a read in the
     read-only folder with `EACCES` and makes nothing there (R-147 Decision 1's attempt; the catch is pi-ai's, fact
     4).
   - f. Neither agent folder the install makes holds `settings.json` (fact 5).
4. Skips and refusals. Without the vendored copy or its `node_modules`, every test skips with a reason that names the
   folder, as `pi-contract.test.ts` does. As uid 0 the read-only mode holds nothing, so the tests skip with a reason.
   A copy whose `proper-lockfile` or `cross-spawn` version differs from Pi's `package.json` pins (4.1.2, 7.0.6) fails,
   naming both versions: a copy that is present but wrong is a failure, not a skip.

## Out of scope

- Pi's CLI, the bridge, and pi-ai's model refresh: pi-ai's npm dependencies are not vendored (D-203: no CLI).
- Any change to the install's layout or to `--no-approve`.
- The seat's own copy: the seat's root install resolves the transitive versions through npm (Risk 1).

## Acceptance

- AC-1: `node --test test/runtime/pi-stores.test.ts` → exit 0, with `ℹ skipped 0` in its summary while the vendored
  copy is present (the file's name as Change 1 sets it).
- AC-2: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-144.gate` → exit 0.
- AC-3: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment): the layout comes from the install's own code. The negative control of Change 3c fails when the
  store is a plain file in the read-only folder. Each test checks one mechanism. Nothing runs Pi's CLI or calls a
  model.

## Migration

None: no format on disk, command or file name changes.

## Risk

1. The seat's root install resolves the transitive packages through npm and its lockfile. Their patch versions may
   differ from the vendored ones (the highest in each range on 2026-12-04). Pi pins `proper-lockfile` and
   `cross-spawn` exactly, and Change 4 fails on a different version of either.
2. A test run as root sees no read-only folder; Change 4 skips there rather than pass on nothing.

## Rollback

`git revert $(git log --format=%H --grep='^R-144:' adrian-rebuild --)`.

## Decisions

- Decision 1 (2026-12-04, `limen-rebuild-77`, settled by the session under D-183 and D-186): the ten packages lie in
  `adrian-rebuild/input/vendor/node_modules/<name>/`, npm's flat layout, unpacked with `--strip-components=1`. Pi's
  `dist/` is an ES module, and its bare imports resolve only through `node_modules` folders above the importing file
  (`NODE_PATH` is read by CommonJS alone), so the folder above Pi's copy is the one place where the vendored Pi finds
  them unchanged. Checked: fact 1's imports and resolutions. Rejected: `vendor/<name>/package/` beside Pi's packages,
  which would need a loader hook or a copy of Pi inside a `node_modules` tree.
- Decision 2 (2026-12-04, `limen-rebuild-77`, settled by the session under D-183 and D-186): no `fails-before.mjs`
  run. The ticket adds a contract of today's behaviour, not a fix, and T-28 (4) asks a failing-first test of a fix.
  Change 3c's negative control proves instead that the test sees the failure D-202 saw.
