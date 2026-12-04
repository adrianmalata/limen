<!-- PL: Wynik R-144 (5.12, przy `167bb5bf`, zamknięty: bramka zielona, review PASS): nowy test kontraktowy `test/runtime/pi-stores.test.ts`
uruchamia magazyny Pi 1.5.1 z kopii w `vendor/` (logowania, zaufanie, modele, ścieżka ustawień) na folderach agentów,
które robi sama instalacja (`runEngine` z fikstury przeniesionej do `test/seat/engine-setup-fixture.ts`), z folderami
bez bitu zapisu właściciela. 8 testów przechodzi bez pominięć; dwie mutacje pokazują, że testy widzą zapis w folderze
agenta. `cli/args.js` nie ładuje się z dostarczonymi pakietami (chalk, undici, pi-ai). Stan: zamknięty. -->

# R-144 outcome

## Done

1. Change 2, the layout from the install's own code (the first option of the ticket).
   - The fixture of `test/seat/engine-setup.test.ts` moved, unchanged, to the new `test/seat/engine-setup-fixture.ts`:
     `fixture`, the fake npm (`npmWith`, `fakeNpm` and its helpers) and `input`, with the constants the tests share.
   - `test/seat/engine-setup.test.ts` imports them from there. Its 38 tests are unchanged and pass.
   - The new test runs `runEngine` with that fixture, so the agent folders, the `auth.json` links and the stores are the
     ones `makeAgentFolders`, `makeStores` and `makeRootsAlone` make. No production file changed.
   - `readOnly` removes the owner's write bit (mode 0555) from both agent folders while a test runs Pi, and gives each
     folder its mode back after the test. Its comment says why: the test runs as one account that owns its fixture.
2. Change 1, `test/runtime/pi-stores.test.ts`.
   - It imports `core/auth-storage.js`, `core/trust-manager.js`, `core/models-store.js` and `config.js` of the vendored
     Pi by file URL, and passes an explicit path to each call. Only the settings tests set `PI_CODING_AGENT_DIR`.
   - It runs no CLI, makes no model call, opens no network and does no login.
   - The members it calls are declared as local types and filled from `import()`, with no cast.
3. Change 3, the tests (8, one mechanism each):
   - The pins: "the vendored proper-lockfile and cross-spawn are the versions that Pi's package.json pins". A different
     version fails with both versions named, for example `proper-lockfile: Pi's package.json pins 4.1.2, the vendored
     copy is 4.1.3`.
   - a, b. "D-202: Pi's store of logins reads, saves a login and reads it back through the link in the read-only
     {job, coordinator} agent folder, and leaves no lock".
     - One test runs per agent folder. Each read and write passes an `AbortSignal`: without a signal,
       `AuthStorage.read` returns its last data when the locked read fails (`core/auth-storage.js`, `readLatestData`).
     - It checks the first read (`undefined`), the read back (the login), the store outside the tree (`{ "limen-test":
       <login> }`), the agent folder's entries (as before) and the `.lock` entries of the agent folder and of the
       stores' folder (none).
   - c. "D-202: a store of logins that is a plain file in the read-only job agent folder fails Pi's read with EACCES on
     its lock". It expects `code: EACCES`, `syscall: mkdir`, `path: <agent folder>/auth.json.lock`.
   - d. "D-205: Pi's trust store of the read-only job agent folder throws EACCES on its lock at a read". It expects
     `path: <agent folder>/trust.json.lock`. The second test of d is not written, because `cli/args.js` does not load
     (see "cli/args.js" below).
   - e. "R-147: Pi's models store in the read-only job agent folder rejects a read with EACCES and makes nothing there".
     It expects `code: EACCES` at `<agent folder>/models-store.json` and the same entries in the folder after the read.
   - f. "R-147: the {job, coordinator} agent folder that the install makes holds no settings file of Pi's, which Pi
     would lock at every start". The path comes from Pi's own `getSettingsPath()` with `PI_CODING_AGENT_DIR` set to
     that folder. The test checks that the path lies in that folder and does not exist.
4. Change 4, skips.
   - Without `vendor/pi-coding-agent/package/package.json` every test skips with "no vendor copy of Pi at
     adrian-rebuild/input/vendor/pi-coding-agent; a fresh clone has none".
   - Without `vendor/node_modules` every test skips with "no npm packages of Pi's stores at
     adrian-rebuild/input/vendor/node_modules; a fresh clone has none".
   - As uid 0, the five tests of a read-only folder (a, b, c, d, e) skip with "run as uid 0, which writes a folder of
     mode 0555, so no folder is read-only".
   - A copy that is present but has another version of `proper-lockfile` or `cross-spawn` fails the pins test.

## Proof

Each command was run from the repository root on the final tree, at `HEAD` `167bb5bf`.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/runtime/pi-stores.test.ts` | 0 | tests 8, pass 8, fail 0, `ℹ skipped 0` |
| `node --test test/seat/engine-setup.test.ts` | 0 | tests 38, pass 38 |
| `node --test --test-concurrency=4 --test-timeout=180000 test/runtime/pi-stores.test.ts test/seat/engine-setup.test.ts test/runtime/pi-contract.test.ts test/platform/engine-install.test.ts test/platform/job-agent-folder.test.ts test/structure.test.ts test/registry.test.ts` | 0 | tests 206, pass 206, skipped 0 |
| `npx tsc --noEmit` | 0 | — |
| AC-3 `npx biome check --error-on-warnings .` | 0 | 422 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 42 files |
| AC-3 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

AC-2, the gate, is the main session's run (D-161 (a)): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-144.gate` → exit 0 (product tests 2884, pass 2884, skipped 0; `adrian-rebuild/tools`
722/722). No `fails-before.mjs` run (ticket Decision 2).

## Failing before

None was run (Decision 2): the ticket adds a contract of today's behaviour, not a fix. Instead, two mutations of the
new test, each run and then reverted, show that the tests see a write in a read-only agent folder:

1. With `READ_ONLY = 0o755` (the folders stay writable), `node --test test/runtime/pi-stores.test.ts` gave tests 8,
   pass 5, fail 3. c, d and e failed:
   ```
   ✖ D-202: a store of logins that is a plain file in the read-only job agent folder fails Pi's read with EACCES on its lock
     AssertionError [ERR_ASSERTION]: Missing expected rejection.
   ✖ D-205: Pi's trust store of the read-only job agent folder throws EACCES on its lock at a read
     AssertionError [ERR_ASSERTION]: Missing expected exception.
   ✖ R-147: Pi's models store in the read-only job agent folder rejects a read with EACCES and makes nothing there
     AssertionError [ERR_ASSERTION]: Missing expected rejection.
   ```
2. With the install's `auth.json` link replaced by a plain file `{}` in a and b, the same command gave tests 8, pass
   6, fail 2. a and b failed with D-202's error:
   ```
   ✖ D-202: Pi's store of logins reads, saves a login and reads it back through the link in the read-only job agent folder, and leaves no lock
     [Error: EACCES: permission denied, mkdir '/tmp/limen-engine-tool-…/engine/pi-agent/auth.json.lock'] { errno: -13, code: 'EACCES', syscall: 'mkdir', … }
   ✖ D-202: Pi's store of logins reads, saves a login and reads it back through the link in the read-only coordinator agent folder, and leaves no lock
     [Error: EACCES: permission denied, mkdir '/tmp/limen-engine-tool-…/engine/coordinator-agent/auth.json.lock'] { … }
   ```

## cli/args.js

The vendored packages alone do not load `cli/args.js`, so the second test of Change 3d is not written. This is
`observed` from its import lines and from the folder listing, not from a run. The ten packages of
`vendor/node_modules/` do not include these imports:
- `chalk`: `cli/args.js:4`.
- `undici`: `core/http-dispatcher.js:2`, imported by `core/settings-manager.js:8`, which `cli/args.js:6` imports.
- `@earendil-works/pi-ai/utils/retry`: `core/settings-defaults.js:1`, imported by `core/settings-manager.js:9`.

`--no-approve` stays covered by R-147's E-3 test of the job's argv and by `cli/args.js:232-233` as read.

## Deviations

1. Change 3f is two tests, one per agent folder, like a and b. Each test sets `PI_CODING_AGENT_DIR` once through
   `withEnvironment`; two settings in one test would not be restored in the right order.
2. f takes the settings file's path from Pi's `config.js` (`getSettingsPath`), a module that the three stores already
   import (fact 1), so the test checks the file Pi would lock and not a name copied from it.
3. The pins test and f skip only without the vendored copy, not as uid 0: neither depends on the read-only mode. The
   uid-0 skip of Change 4 covers the five tests that do.
4. Test e's `EACCES` comes from Pi creating `models-store.json` (`ensureFileExists`, a `writeFileSync`) inside
   `withLockAsync` before any lock is taken (`core/auth-storage.js:40-44`, `:124-127`; `core/models-store.js:32`,
   `:47`), not from the lock that the ticket's fact 4 names (`review.md` round 1, note 2). The test pins the path to
   `models-store.json`, so it still checks R-147 Decision 1's attempt to create and lock the store in the agent folder,
   and fails for one reason.

## Unmeasured

Nothing: the change is a test and a moved fixture, and no metric of `plan.md` → `## Measurement` names this ticket.
