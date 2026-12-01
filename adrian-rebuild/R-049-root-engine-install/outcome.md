<!-- PL: Wynik R-049 (1.12, przy `9d8601b`, zamknięty): nowe narzędzie roota `seat/engine-setup.ts install`
buduje drzewo obok `/opt/limen-engine` przez npm z `--ignore-scripts` (pierwsza instalacja albo `npm ci` z lockfile'a i
najnowszy Claude Code), sprawdza integralność Pi i bridge'a, robi folder agenta joba z `claude-bridge.json`
(`settingSources` = `["project"]`) i `auth.json`, ustawia całe drzewo jako roota i podmienia je, zostawiając jedno
poprzednie. Spawn i `limen init` odmawiają innej wersji Pi i bridge'a (`ENGINE_VERSION`), sprawdzają drzewo i folder
agenta do `/`, rekord zapisuje trzy wersje z `package.json`, a deploy sprawdza właściciela `/opt/limen`. Stan: szkic po
zmianie nazwy narzędzia (Decyzja 11); dwa nieśledzone pliki pierwszej wersji usunięte przez sesję główną (D-190);
bramka 1962/1962, `fails-before` exit 0. Runda 1 recenzji: FAIL, poprawki F1–F8 z Decyzji 12 zrobione (pierwsza
instalacja bez sprawdzania jobów, drugie sprawdzenie przed podmianą, blokada jednego przebiegu, powrót drzewa po
nieudanej podmianie, para `package.json` i lockfile z `--save-exact`, npm roota w fazie 4); po nich bramka 1971/1971 i
`fails-before` exit 0; runda 2 recenzji PASS z pięcioma uwagami (dokument poprawiony, trzy do R-050); `unmeasured` (5.3, 5.20). -->

# R-049 outcome

## Done

1. `seat/engine-setup.ts` (new; first written as `seat/engine.ts`, renamed by Decision 11, see Open point 1),
   `node /opt/limen/seat/engine-setup.ts install`, in the pattern of `seat/alerts.ts` (injected `Runner` and `move`,
   `SeatFailure`, one entry point that compares the real path): (a) refuses unless root (exit 1); takes the install's
   lock, `/opt/limen-engine.lock`, through `src/lock.ts` in `skip` mode, so a second run exits 4 naming the holder's pid
   and changes nothing (F3); when the installed tree exists, refuses while any job of a registered project runs (exit 1,
   the deployment's check, moved into `seat/running-jobs.ts` so both tools run one module; exit 4 when no registry names
   a project), and a first install, with no installed tree, checks no job (F1); probes `npm --version` (exit 4 when npm
   cannot run); removes a staging tree a run that did not end left, only under the lock. (b) Builds
   `/opt/limen-engine.new` (the root from `src/platform/engine-install.ts`). A first install writes a `package.json`
   with Pi 1.5.1, the bridge 5.0.3 and Claude Code `latest` and runs `npm install --prefix <staging> --ignore-scripts
   --no-audit --no-fund --save-exact` of the three by name, so npm writes their exact versions; a next install copies
   the installed tree's `package.json` and lockfile as the pair npm wrote (one without the other: exit 4), runs
   `npm ci --prefix <staging> --ignore-scripts --no-audit --no-fund`, then `npm install … --save-exact
   @anthropic-ai/claude-code@latest` (F8). (c) Reads the staging lockfile's `packages["node_modules/<name>"]` of Pi and
   the bridge and refuses (exit 4) a version or integrity other than the declared one, naming both. (d) Makes
   `pi-agent/` with `claude-bridge.json` (`provider.pathToClaudeCodeExecutable` = the final path of the `claude` entry
   of Claude Code's installed `bin`, inside its package; `provider.settingSources` = `["project"]`) and `auth.json`
   = `{}`. (e) `lchown`s every entry to root and sets each mode to its `0755` bits plus read for everyone (and enter for
   folders), then checks the tree with `rootOwnedTreeProblem` up to `/`; when a tree is installed, runs the running-job
   check again (F2). (f) Removes the old `/opt/limen-engine.previous`, renames the installed tree there, renames the
   staging tree in; when that rename fails, renames the installed tree back, so the root is never left empty, and exits
   4 naming both trees (F6). (g) Prints the three versions and the previous tree's place. Any failure before the swap
   removes the staging tree; the installed tree is untouched.
2. Versions (Change 8 with 2): `PI` and `BRIDGE` (package, version, integrity from
   `evidence/engine-sources/{pi-1.5.1,bridge-5.0.3}.md`) and `CLAUDE_CODE` (package) are declared once in
   `src/platform/engine-install.ts`; its paths (`pi`, `piCli`, `bridge`, `claudeCode`, `agentFolder`) are built from
   the names; `installedVersion(folder)` reads a `package.json` version through `parseJson` (missing → `undefined`,
   damaged → `BAD_DATA`). `src/platform/requirements.ts` imports them and exports `versionFailure`: another version is
   `ENGINE_VERSION` (exit 4) naming both versions, the file and `ENGINE_SETUP`. `limen init` checks Pi and the bridge
   (`pi` probe and a new `bridge` probe; a missing `package.json` is `MISSING_TOOL`); `preflightEngine` checks Pi, and
   the bridge on a bridged route (a missing `package.json` is `ENGINE_MISSING` / `BRIDGE_MISSING`). Claude Code has
   no version check.
3. `capturedVersions()` (no profile argument any more) writes `@earendil-works/pi-coding-agent 1.5.1`,
   `@vanillagreen/pi-claude-bridge 5.0.3` and `@anthropic-ai/claude-code <version>` from the three `package.json`
   files, `unavailable` for a missing or damaged one, then Herdr and Hunk as before; no process starts for the engine.
4. `checkJobAgentFolder(bridged)`: the folder, its `claude-bridge.json` and every folder above them up to
   `rootOwnedTop()`; on a bridged route the file must parse, `provider.settingSources` must be exactly `["project"]`
   and `provider.pathToClaudeCodeExecutable` (trimmed, as the bridge trims it) absolute, present and root's alone up to
   `/`. `preflightEngine` then checks the install root, Pi's CLI file and, bridged, the bridge's folder up to `/`
   (`ENGINE_UNSAFE`, or `ENGINE_MISSING` / `BRIDGE_MISSING` for a missing part), then the versions. Every message names
   `ENGINE_SETUP`. Order: `BRIDGE_MISSING`, `ENGINE_MISSING`, `JOB_AGENT_FOLDER`, `ENGINE_UNSAFE`, `ENGINE_VERSION`.
5. `seat/deploy.ts`: `refuseSharedRelease` refuses (exit 4) after the running-job check and before the fetch when the
   release folder or a folder above it is not root's alone, naming the part and root's `chown`/`chmod` step; it repairs
   nothing.
6. Texts: `LIMEN_PACKAGE`'s `until` is R-130 (`src/config.ts`, `test/config.test.ts`, `docs/commands.md`); no
   `R-049` is left in `src seat test docs`; `JOB_AGENT_FOLDER`'s message names `ENGINE_SETUP`; "the pinned Claude
   Code" is gone (`src/platform/job-agent-folder.ts`, `docs/jobs.md`). `docs/setup.md` (requirements, the engine's
   install, extensions), `docs/jobs.md` (the job agent folder, the engine's checks, selected extensions),
   `docs/commands.md` (exit-code table, extensions), `docs/seat/README.md` (new `## Engine`: the tool, the previous
   tree, steps 5.3 and 5.20) and `docs/seat/agent-setup.md` (phase 4 runs the tool; Upgrade items 4 and 5).
   Decision 11: `ENGINE_SETUP` is `node /opt/limen/seat/engine-setup.ts install`, so every refusal that names it, the
   docs and the comments name the new path; the basename rule keeps no exception.
7. Tests: `test/seat/engine-setup.test.ts` (new, 19 tests through a fake npm runner that writes `package.json` on
   `--save-exact` and records the pair `npm ci` meets); `test/platform/requirements.test.ts` (+2),
   `test/cli/init.test.ts` (+1), `test/s1-spawn.test.ts` (+6: one test each for a folder above the job agent folder, a
   missing or foreign Claude Code executable and `provider.settingSources` other than `["project"]` (F4),
   `ENGINE_VERSION`, the record's versions, a selected folder's contents), `test/seat/deploy.test.ts` (+2),
   `test/config.test.ts`, `test/runtime/engine.test.ts` (+1, `ENGINE_UNSAFE`), `test/job/spawning.test.ts` (rewritten,
   2), `test/system-error.test.ts` (+1, `missingPath`).
8. `test/platform/engine-install.test.ts` keeps literal paths of a fixture root (now with `pi` and `claudeCode`),
   drops the tie to `requirements.ts`, and tests the declarations and `installedVersion`.
9. `rootOwnedProblem` returns `{ kind: "missing" | "writable", part, text }`: a path that does not resolve names its
   first missing part, a part removed during the walk is `missing`; only `ENOENT`/`ENOTDIR` are absorbed, any other
   error propagates. `normalizeWorkerExtensions` maps `missing` to `EXTENSION_GONE` and `writable` to `BAD_EXTENSION`
   (through its existing `bad`, so an argument stays exit 2); the agent folder, the engine and deploy give their own.
10. `rootOwnedTreeProblem(folder, top)`: the folder up to `top`, then every entry below it by `lstat` (owner, no group
    or other write); a link is checked at its target as the folder is, each real folder walked once.
    `normalizeWorkerExtensions` uses it for a folder.
11. Review round 1 (Decision 12), besides F1–F3, F6 and F8 in item 1: F5 adds `missingPath` (`ENOENT` or `ENOTDIR`)
    to `src/system-error.ts`, which `seat/registries.ts` (its `absent` is gone, and `seat/alerts.ts`, `seat/deploy.ts`,
    `seat/github-setup.ts` and `seat/main-watch.ts` call `missingPath`), `src/platform/root-owned.ts`,
    `src/platform/engine-install.ts`, `src/platform/job-agent-folder.ts` and the tool use; `missingPackage` is one
    function of `src/platform/requirements.ts`, which `versionFailure` calls with the caller's code (`MISSING_TOOL`,
    `ENGINE_MISSING` or `BRIDGE_MISSING`). F6: `docs/seat/README.md` → Engine names the exits (1 for root and a running
    job, 4 for a named cause, 5 for an unexpected error) and what stays after each failure, and the lock, the first
    install and the second check. F7: `docs/seat/agent-setup.md` phase 4 extracts the release's
    `lib/node_modules/npm` into `/usr/local/lib/node_modules/npm`, links `/usr/local/bin/npm` to its `npm-cli.js`, and
    checks `command -v npm` before it runs the tool.

Test fixture: `test/plant.ts`'s install root holds Pi's, the bridge's and Claude Code's `package.json` at the declared
versions (Claude Code `2.0.0-test`), Pi's CLI file is now a file of the root that imports the fake engine (a link
would lead the root-owned check out of the plant), every folder is made `0755`, and the job agent folder's
`claude-bridge.json` is written out in the bridge's nested shape. `test/structure.test.ts`'s list of job-folder readers
names `seat/running-jobs.ts` in place of `seat/deploy.ts`.

## Proof

D-161 (a): the tests of the scope, `npx tsc --noEmit`, `check.mjs` and Biome; no full gate.

- After review round 1's fixes (Decision 12): `node --test --test-concurrency=4 --test-timeout=180000
  --test-force-exit test/seat/engine-setup.test.ts test/system-error.test.ts test/platform/requirements.test.ts
  test/cli/init.test.ts test/s1-spawn.test.ts test/cli/continue.test.ts test/seat/deploy.test.ts test/config.test.ts
  test/platform/root-owned.test.ts test/platform/engine-install.test.ts test/group-extensions.test.ts
  test/job/spawning.test.ts test/runtime/engine.test.ts test/cli/group.test.ts test/structure.test.ts
  test/seat/alerts.test.ts test/seat/github-setup.test.ts test/seat/main-watch.test.ts` → exit 0, 405 tests, 405 pass
  (the last three for F5's callers of `missingPath`). After the last edit, which changed only comments,
  `test/seat/engine-setup.test.ts test/structure.test.ts test/system-error.test.ts` → 99 tests, 99 pass.
  `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings .` → exit 0; `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0; AC-11's `git grep` → exit 1.
- After the rename (Decision 11): `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit
  test/seat/engine-setup.test.ts test/platform/requirements.test.ts test/cli/init.test.ts test/s1-spawn.test.ts
  test/cli/continue.test.ts test/seat/deploy.test.ts test/config.test.ts test/platform/root-owned.test.ts
  test/platform/engine-install.test.ts test/group-extensions.test.ts test/job/spawning.test.ts
  test/runtime/engine.test.ts test/cli/group.test.ts test/structure.test.ts` → exit 1, 280 tests, 279 pass, 1 fail:
  the basename test, which counts the two untracked files of the first draft still in the tree (Open point 1).
  The same files without `test/structure.test.ts`, before the rename → exit 0, 204 tests, 204 pass.
- Plant users (Pi's CLI file changed), before the rename: `node --test … test/hook/wake.test.ts
  test/s3-finish-wake.test.ts test/s4-steering.test.ts test/s8-groups.test.ts test/s9-housekeeping.test.ts
  test/cli/old-hosted.test.ts test/structure.test.ts` → exit 1, 140 tests, 139 pass, 1 fail (the basename test);
  `… test/registry.test.ts test/cli/group.test.ts test/fake-engine.test.ts test/runtime/pi-api.test.ts
  test/cli/old-names.test.ts test/structure.test.ts` → 245 tests, 243 pass, 2 fail (the basename test, and the
  job-folder readers' list, since fixed).
- `npx tsc --noEmit` → exit 0. `npx biome check --error-on-warnings .` → exit 0.
  `npx biome check --error-on-warnings adrian-rebuild` → exit 0. `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-11: `git grep -n 'R-049' -- src seat test docs` → exit 1; the untracked new files hold none either (`grep`).
- AC-8, AC-9 (the main session's runs, after D-190): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-049.gate` → exit 0, 1962/1962 (394.6 s); `node adrian-rebuild/tools/fails-before.mjs
  --out node_modules/.rebuild-review/R-049.fails` → exit 0 (`## Fails before`). After review round 1's fixes F1–F8:
  `gate.mjs` → exit 0, 1971/1971 (410.9 s); `fails-before.mjs` → exit 0 (12 test files fail at `HEAD`).

## Fails before

The main session's run after review round 1's fixes, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-049.fails` → exit 0 (the new and changed tests on the tree at `9d8601b`):
"test/cli/init.test.ts, test/config.test.ts, test/job/spawning.test.ts, test/platform/engine-install.test.ts,
test/platform/requirements.test.ts, test/platform/root-owned.test.ts, test/runtime/engine.test.ts,
test/s1-spawn.test.ts, test/seat/deploy.test.ts, test/structure.test.ts, test/system-error.test.ts,
test/seat/engine-setup.test.ts fail at HEAD (exit 1)"; its run before the fixes named the same files without
`test/system-error.test.ts`. The failing tests it names:

- `test/system-error.test.ts` at import: no export `missingPath` from `src/system-error.ts` (F5).

- `test/config.test.ts:190` "each exception names the ticket that ends it and whether it crosses into a job, and each
  removed name the place that replaces it" (`LIMEN_PACKAGE`: `R-049` at HEAD, `R-130` expected).
- `test/structure.test.ts:1772` "T-25: the readers of job folders and of the job archive list them only through
  src/job/record.ts" (the list names `seat/running-jobs.ts`, which HEAD lacks).
- `test/seat/engine-setup.test.ts` at import: `ERR_MODULE_NOT_FOUND` for `seat/engine-setup.ts`.
- `test/platform/root-owned.test.ts` at import: no export `rootOwnedTreeProblem`.
- `test/platform/engine-install.test.ts` at import: no export `BRIDGE` from `src/platform/engine-install.ts`.
- `test/cli/init.test.ts`, `test/job/spawning.test.ts`, `test/platform/requirements.test.ts`,
  `test/runtime/engine.test.ts`, `test/s1-spawn.test.ts` and `test/seat/deploy.test.ts` at import, each through
  `test/plant.ts`, which builds its install root from the declarations this ticket adds (`BRIDGE`). The behaviour of
  the new spawn, init, engine and deploy tests is therefore shown failing only at import, not at their assertions.

The implementer's run under the tool's first name (`test/seat/engine.test.ts`, removed by D-190) failed the same way.

Review round 1 (Decision 12), the implementer's runs with the new tests written first:
- `node --test --test-force-exit test/seat/engine-setup.test.ts test/system-error.test.ts` on the round's tree before
  any fix → exit 1, 20 tests, 2 pass, 18 fail; `test/system-error.test.ts` at import: `The requested module
  '../src/system-error.ts' does not provide an export named 'missingPath'` (F5); the tool's tests on the first
  install's npm words (F8: `--save-exact` and the three packages by name).
- After F8 alone, `node --test --test-force-exit test/seat/engine-setup.test.ts` → exit 1, 19 tests, 14 pass, 5 fail,
  each on its own assertion: "a first install, with no installed tree, runs where no project registry exists" (exit 4,
  `no project registry under any home directory …`; F1) and "a next install where no project registry exists refuses
  with exit 4 …" (its first install refused the same way; F1); "a job that starts while a next install builds stops the
  swap with exit 1 …" (`0 !== 1`: the tree was swapped; F2); "a run while another run holds the install refuses with
  exit 4 …" (exit 0, and npm ran; F3); "a failed rename of the staging tree into the install root puts the installed
  tree back …" (exit 0: the injected `move` was not used; F6).
- After every fix the same two files → exit 0, 23 tests, 23 pass.
- F4 splits a test and F7 is a document, so neither has a failing run.

## Deviations from the ticket

1. `seat/running-jobs.ts` (new): deploy's running-job check moved there, with the refusal's reason as a parameter,
   so the engine tool reuses it as one module (T-25) instead of importing a deployment file.
2. Replaced by F8 (Decision 12): a next install takes the installed `package.json` and lockfile as the pair npm wrote,
   and every install runs with `--save-exact`; the first install's `package.json` names Claude Code `latest`, which
   npm replaces with the exact version it took.
3. "An empty `auth.json`" is the empty object `{}`: Pi parses the file as JSON
   (`pi-coding-agent@1.5.1/dist/core/auth-storage.js#L176`), so zero bytes would end every job; `{}` is what Pi writes
   when the file is missing (`#L41-L42`).
4. The tool also makes every entry readable by everyone (files `+0444`, folders `+0555`), so a strict root umask cannot
   leave a file the agents' account must read unreadable.
5. New codes `ENGINE_VERSION` and `ENGINE_UNSAFE` (exit 4); the ticket names the refusals but not their codes.
6. `test/structure.test.ts` (one map entry) and `test/runtime/engine.test.ts` (one test) are changed though the ticket
   does not name them; `docs/commands.md` beyond line 196 (exit-code table, extensions) too.
7. F6's test needs a rename that fails, so `EngineInput` takes `move` (the entry point gives `atomicRename`), as it
   takes the npm `Runner`. F5 touched `seat/alerts.ts`, `seat/github-setup.ts` and `seat/main-watch.ts`, which imported
   the registries' `absent`, and F3's lock is `src/lock.ts`'s `{ file: <install root> }`, so its file is the install
   root's name with the lock module's suffix.

## Unmeasured

No metric of `plan.md` → `## Measurement` covers this ticket; the seat shows what the tests here cannot:
- `unmeasured` (step 5.3): whether npm's `@anthropic-ai/claude-code` gives a working `claude` with `--ignore-scripts`;
  phase 4's npm from the Node release on root's `PATH`; the Max login and the project's `CLAUDE.md` with
  `settingSources` = `["project"]`, and a test hook in `~/.claude/settings.json` not running.
- `unmeasured` (steps 5.9, 5.20): Pi running a job with the root-owned agent folder (D-166), the coordinator and a job
  on root's Claude Code, and the removal of the account's copies.

## Open points

1. Closed: the two files of the first draft, `seat/engine.ts` and `test/seat/engine.test.ts`, were untracked, so no
   `git mv` applied, and `rm` is denied to the sessions; the main session removed them with `git add` and `git rm -f`
   (D-190, Adrian's consent), after which the basename test passes in the gate.
2. Closed by F7: `docs/seat/agent-setup.md` phase 4 installs the npm of the same Node release for root before the
   tool runs; the tool still exits 4 and says so when npm cannot run.
3. A Pi or bridge update (a ticket changing `PI`/`BRIDGE`) meets the kept pair: `npm ci` installs the old version it
   holds, and the version and integrity check refuses it (exit 4), so that ticket also decides how the tool takes a
   new declared version (a first install with the old tree moved aside is the simplest).
4. The job agent folder check accepts other keys of `claude-bridge.json` (the bridge's own options) and checks only the
   two it needs; root writes the file, which must be root's alone.
5. Review round 2's notes 2–4 (`review.md`), code or tests left for R-050, which extends `seat/engine-setup.ts` with
   the coordinator agent folder (its notes in `plan.md` → `## Tickets`): a Claude Code `package.json` without a valid
   `version` still installs and records `unavailable`, where the staging check could refuse it as bad data; a read
   error of Claude Code's `package.json` other than a missing file escapes `installedVersion` inside the async
   `capturedVersions` and could surface as an unhandled rejection (guessed; the tool makes every entry readable);
   `test/runtime/engine.test.ts:90` and `test/seat/engine-setup.test.ts:237` each hold a second mechanism (T-29 (3)).
6. For gate 5.5: step 5.3 is the first run of the tool on the seat; whether npm's `@anthropic-ai/claude-code` gives a
   working `claude` with `--ignore-scripts`, and whether the Max login and the project's `CLAUDE.md` hold with
   `settingSources` = `["project"]`, are `unmeasured` above.
