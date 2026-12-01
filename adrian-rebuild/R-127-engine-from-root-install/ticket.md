<!-- PL: Ticket R-127 (z podziału R-049 decyzją D-178): joby uruchamiają Pi i bridge ze ścieżek instalacji roota w
`/opt/limen-engine`, zadeklarowanych w jednym module, a nie z `PATH` i z `~/.pi/agent/npm` konta agentów; Pi startuje
tym samym Node co Limen, a trzy przejścia po `PATH` łączą się w jedno. Napisany 1.12 w dzień (`limen-rebuild-59`) z
inwentarza `evidence/inventories/R-049.md`; odczytania sesji w `## Decisions`. Stan: `ready` na noc. -->
# R-127 Jobs run Pi and the bridge from root's install paths, not from `PATH`

## Problem

A job starts the first `pi` on its `PATH` and loads the bridge from the agents' own `~/.pi/agent/npm`, so code that
the agents' account can replace runs every job; A-025 wants code run by agents to come from root-owned directories,
loaded by absolute paths.

Sources (each quoted as decided):
- A-025 Decision: "All code run by agents comes from root-owned directories, loaded by absolute paths: Pi and the
  bridge installed by root, version pinned by the seat script (Pi 1.5.1)".
- D-017: "root installs Claude Code in a root directory in a pinned version … The bridge gets the explicit path to that
  binary." (the pin withdrawn for Claude Code by D-178 (4)).
- D-178 (1): R-127 "Jobs run Pi and the bridge from root's install paths, not from `PATH`" (the inventory's change 3;
  "it declares the install paths in one module"); (3): "one root seat tool, `seat/engine.ts install`, installs into
  `/opt/limen-engine` by npm".
- T-12 (2): system requirements "are declared in the platform adapter (A-083), checked at `limen init` and at
  coordinator start".
- R-048 `outcome.md` → Open point 4: the bridge package under the account's `~/.pi/agent/npm`, "R-049 moves it to
  root's install" (now R-127, D-178).
- R-020 `outcome.md` and `review.md`: the merge of the `PATH` walks was left to R-049 (now R-127).

Facts at `260616b` (from `evidence/inventories/R-049.md` §2, §5, §6, checked by the main session):
- `ENGINES.pi.binary = "pi"`, "found on PATH; no variable names another one (R-015)" (`src/runtime/engine.ts:12-16`,
  `:34-40`); `preflightEngine` refuses `BRIDGE_MISSING` when `bridgePath()` finds nothing and `ENGINE_MISSING` when no
  `PATH` folder holds `pi` (`:78-90`), then runs `checkJobAgentFolder()`; `bridgePath()` searches
  `homedir()/.pi/agent/npm/node_modules`, scoped or not (`:167-177`); `argvFor` passes it as `--extension` on a bridged
  route (`:119-130`).
- The wrapper spawns `profile.binary` by name (`src/runtime/wrapper.ts:317`) in the job's environment, whose `PATH`
  passes from the spawner (`src/config.ts:359`); `capturedVersions` runs `<binary> --version`
  (`src/job/spawning.ts:924-931`).
- Pi 1.5.1's package declares `"bin": { "pi": "dist/bundle/cli.js" }` (the vendor copy's `package.json:9-11`), a file
  that starts with `#!/usr/bin/env node`, so `pi` by name runs on the first `node` of `PATH`.
- Every start of Limen's own CLI already runs `process.execPath` with the package's `bin/limen`
  (`src/runtime/launcher.ts:19`, `:42-56`, `:113-118`).
- The job agent folder is the constant `/opt/limen-engine/pi-agent`, "R-049 may rename it, in this one place"
  (`src/platform/job-agent-folder.ts:16-17`), with the test knobs `LIMEN_JOB_AGENT_DIR` and `LIMEN_JOB_AGENT_UID`
  (`:28-37`; `src/config.ts:109-116`).
- Three `PATH` walks: `onPath` (`src/platform/requirements.ts:61-64`), `preflightEngine`'s (`src/runtime/engine.ts:86`)
  and `herdrBinary` (`src/integrations/herdr.ts:541-555`); `hunkBinary` is a fourth (`src/integrations/hunk.ts:85-100`).
  The requirement `pi` is presence on `PATH` (`src/platform/requirements.ts:139`).
- Tests: `test/plant.ts` puts `pi` → `test/fake-engine.mjs` in a plant `bin/` on `PATH` (`:433-470`) and links a fake
  bridge into `<home>/.pi/agent/npm/node_modules/pi-claude-bridge` (`installBridge`, `:414-426`);
  `test/s1-spawn.test.ts:46-65` holds the refusal table (`ENGINE_MISSING` with `PATH=/usr/bin:/bin`,
  `BRIDGE_MISSING`); `test/runtime/engine.test.ts`, `test/platform/requirements.test.ts`, `test/cli/init.test.ts:33-70`.
- Docs: `docs/setup.md:117` (the bridge under `~/.pi/agent/npm`), `docs/jobs.md:244` (the job agent folder).

## Change

1. `src/platform/engine-install.ts` (new), the one module of the engine's install (Decision 1): the install root
   `/opt/limen-engine`, and below it Pi's CLI `node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`, the
   bridge's folder `node_modules/@vanillagreen/pi-claude-bridge` and the job agent folder `pi-agent`; one test knob
   `LIMEN_ENGINE_DIR` ("a folder in place of /opt/limen-engine", `kind: "test"`) in place of `LIMEN_JOB_AGENT_DIR`,
   whose entry becomes `kind: "removed"`; `src/platform/job-agent-folder.ts` takes its folder from this module.
2. The engine: Pi starts as `process.execPath` with Pi's CLI file (Decision 2), in the wrapper and in
   `capturedVersions`; `EngineProfile.binary` gives way to that argv; `preflightEngine` refuses `ENGINE_MISSING` when
   Pi's CLI file is missing and `BRIDGE_MISSING` when the bridge's folder is missing on a bridged route, each naming
   the path and the seat step's command `node /opt/limen/seat/engine.ts install` (no ticket ID in a message); `bridgePath()` returns the bridge's
   folder; nothing in `src/runtime/engine.ts` reads `homedir()` or the job's `PATH` to find the engine.
3. The requirement `pi` of `src/platform/requirements.ts` checks Pi's CLI file at the install path, not `PATH`; its
   message names the path and the seat step. The version refusal is R-049's.
4. One `PATH` walk: `onPath`, `herdrBinary` and `hunkBinary` share one function of the platform adapter, which
   returns the found path or `undefined`; their behaviour and messages stay.
5. Tests: `test/platform/engine-install.test.ts` (new): the paths under the knob and the constant without it;
   `test/plant.ts` builds a fake install root (Pi's CLI file → `test/fake-engine.mjs`, a fake bridge folder, the
   job agent folder) under the knob, and no longer puts `pi` on `PATH` or a bridge in the home; the refusal table of
   `test/s1-spawn.test.ts` gains a missing CLI file and a missing bridge folder with `PATH` holding a working `pi`
   (it must still refuse); `test/runtime/engine.test.ts` checks the argv starts with `process.execPath` and Pi's CLI
   file; `test/platform/requirements.test.ts` and `test/cli/init.test.ts` check the requirement at the install path;
   `test/config.test.ts` follows the registry.
6. Docs: `docs/setup.md:117` and `docs/jobs.md:244` describe the install root and its paths (made by step 5.3);
   `docs/commands.md` where it lists the refusal codes, if it names them.

## Out of scope

- The seat tool that installs Pi, the bridge and Claude Code, `claude-bridge.json`'s Claude Code path, the version
  refusal, the folders above the job agent folder and `/opt/limen`'s owner: R-049.
- The coordinator's own start (its Pi, its extensions, its environment): R-050.
- Selected extensions and the sweep's `PATH`: R-128.

## Acceptance

- AC-1: `node --test test/platform/engine-install.test.ts` → exit 0.
- AC-2: `node --test test/runtime/engine.test.ts` → exit 0.
- AC-3: `node --test test/s1-spawn.test.ts` → exit 0.
- AC-4: `node --test test/platform/requirements.test.ts` → exit 0.
- AC-5: `node --test test/cli/init.test.ts` → exit 0.
- AC-6: `node --test test/cli/continue.test.ts` → exit 0.
- AC-7: `node --test test/cli/group.test.ts` → exit 0.
- AC-8: `node --test test/config.test.ts` → exit 0.
- AC-9: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-127.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-10: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-127.gate` → exit 0.
- AC-11: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-12: `git grep -n -e 'homedir' -e 'is not on PATH' -- src/runtime/engine.ts` → exit 1.
- AC-13: `git grep -n -e 'agent/npm' -- src docs/setup.md` → exit 1.
- AC-14 (judgment): no job finds Pi, the bridge or the Node that runs Pi through `PATH` or the agents' home; the
  install paths are named in one module; the three `PATH` walks are one.

## Migration

None on disk: no record, job folder or project file changes. On the seat, step 5.3 runs R-049's tool before the first
job of a0.5.0, as it already must for R-048's job agent folder (until then every spawn exits 4); the account's own Pi
and `~/.pi/agent/npm` are no longer used by jobs and are removed by a documented seat step (5.20).

## Risk

- Pi's CLI path is a fact of Pi 1.5.1's package; another version may move it. Pi's version is declared and refused
  otherwise (R-049, T-32 (3)), and an update of Pi is a ticket that checks the path.
- Pi then runs on the Node that runs Limen, root's by step 5.6 (24 on the seat, against the account's 26 today); step
  5.10 checks a job's module resolution and caches on the seat.

## Rollback

`git revert $(git log --format=%H --grep='^R-127:' adrian-rebuild --)`; jobs then find `pi` on `PATH` and the bridge in
the account's home again, which stay until step 5.20 removes them.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-59`; the main session's readings, none of them
taste):
1. The paths follow D-178 (3)'s npm install with `/opt/limen-engine` as its prefix (packages under its
   `node_modules`), beside R-048's job agent folder in the same root, so one constant and one test knob place them
   all; R-049's tool installs to exactly these paths and imports them from this module.
2. Pi starts as `process.execPath` with its CLI file, not as `pi` by name or through `node_modules/.bin`: its shebang
   would take the first `node` of `PATH`, and Limen already starts its own CLI this way, so Pi runs on the same,
   root-owned Node (the inventory's open point 11, settled by step 5.6).
3. Refusals keep their codes (`ENGINE_MISSING`, `BRIDGE_MISSING`, class 4) and only change what they check and name.
