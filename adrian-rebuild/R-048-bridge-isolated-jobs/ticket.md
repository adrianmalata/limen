<!-- PL: Ticket R-048 (A-025, E-3, E-4, E-15, D-005, D-017, D-166): joby uruchamiają bridge w trybie izolowanym
(`CLAUDE_BRIDGE_ISOLATED=1`, a `AGENTS.md` projektu trafia do wiadomości kontekstu), bez `--approve`, z `--offline`,
z prywatnym `TMPDIR` w folderze joba i z katalogiem agenta Pi należącym do roota (`PI_CODING_AGENT_DIR`), z którego
bridge bierze ścieżkę Claude Code. Brak takiego katalogu daje przy spawnie kod 4. Stan: napisany 1.12 przy `26e5998`,
zaimplementowany w nocy; po rundzie 1 recenzji poprawki F1–F3 (Decision 4) dla świeżego implementera. -->

# R-048 Jobs run the bridge isolated: no `--approve`, `--offline`, a private `TMPDIR`, an explicit Claude Code path

## Problem

A-025 (`audit.md`), Decision `fix`, quoted from gate 2: "All code run by agents comes from root-owned directories,
loaded by absolute paths: Pi and the bridge installed by root, version pinned by the seat script (Pi 1.5.1);
coordinator and jobs start with `--no-extensions` and an explicit extension list from the Limen checkout; …".

Plan decisions (`plan.md` → `## Decisions`), quoted:
- D-005: "jobs run the bridge in isolated mode, so the A-042 fallback applies to them: the project's `AGENTS.md`, if it
  exists, goes into the Limen context message; the job launcher passes the Claude Code executable path and the bridge
  settings explicitly (E-15)."
- D-017: root installs Claude Code in a root directory in a pinned version; "The bridge gets the explicit path to that
  binary." Tickets: R-049 (install, version, refusal), R-048 (explicit path), R-087 (`DISABLE_UPDATES`).
- D-166: "a job's Pi agent directory is a root-owned folder given by `PI_CODING_AGENT_DIR` in the job's environment,
  holding `claude-bridge.json` with the pinned Claude Code path and an empty `auth.json`, made by the seat script
  (R-049, step 5.3), because in isolated mode the bridge reads the executable only from `claude-bridge.json` in Pi's
  agent directory (`bridge@5.0.3/src/config.ts`, `src/package-config.ts`) and D-005 and E-15 require a place the agents'
  account cannot write. A seat check confirms that Pi 1.5.1 starts, works and ends a job with that folder read-only".

Engine facts (`plan.md` → `## Engine facts`), quoted:
- E-3: "`--approve` enables … Only project trust for the run: Pi then reads `<cwd>/.pi/settings.json` (which can install
  packages and change `npmCommand`, `shellPath`, `shellCommandPrefix`), `.pi/skills`, `.agents/skills` and
  `.pi/SYSTEM.md`, and the bridge reads `.pi/claude-bridge.json` (which can set the Claude Code executable path). Pi has
  no tool-call approvals and no `--auto-approve` (OMP had it)."
- E-4: "`--no-extensions` keeps the project stub `.pi/extensions/limen.ts` out of jobs but does not stop settings-listed
  package installs (`--offline` does). Extensions given with `-e` go through jiti's transpile cache in the OS temp
  directory, shared by every process of the account (`JITI_FS_CACHE=0` or a private `TMPDIR` avoids it). The whole Pi
  environment is forwarded to Claude Code."
- E-15: in isolated mode the bridge forwards no `AGENTS*` file, reads no project `.pi/` settings and no
  `.pi/claude-bridge.json`, never searches `PATH` for `claude`; "Its only configuration is `claude-bridge.json` in the Pi
  agent directory (`bridge@5.0.3/src/config.ts#L322-L328`), plus an explicitly configured executable; with none, it
  falls back to the SDK's bundled default binary."
- From the sources read on 2026-11-30 (`## State`, "`limen-rebuild-56`"): the agent directory is `PI_CODING_AGENT_DIR`,
  else `~/.pi/agent` (`bridge@5.0.3/src/package-config.ts#L54-L64`); the bridge has no environment variable for the
  executable's path (`src/config.ts#L322-L328`); with none configured it runs the SDK's bundled binary
  (`src/claude-executable.ts#L22-L30`); Pi 1.5.1 writes `auth.json` there at start when it is missing
  (`pi-coding-agent@1.5.1/dist/core/auth-storage.js#L31-L42`), settings on a change, migrations of old files and a
  crash log.

Notes of `## Tickets` for R-048: (1) R-040 builds the `AGENTS.md` part from a launcher flag and R-048 turns isolation on,
so the file never arrives twice; neither project has an `AGENTS.md` (gate 2 §1). (2) R-110 Decision 21: a continuation
whose route's isolation differs from its parent's gets a false notice on its first run; R-048 makes the comparison take
the isolation the frozen message was built with, or shows that a parent and its continuation never differ in it. (3)
`adrian-rebuild/tools/role-context.mjs` builds each job's message with `bridgeIsolated: false`; once isolation is on, M-01
measures a job's message as its route builds it, in the same ticket.

T-01, T-03 (a test knob only in test mode), T-12 and T-32 (3) (a missing system requirement exits with code 4 naming
it), T-25 (1), T-28 (4), T-29.

Facts at `26e5998`:
1. `src/runtime/engine.ts`: `EngineProfile` has `projectTrust` and `toolYolo` (`:15-16`), `pi` sets `true` and `false`
   (`:39-40`); the arguments push `--approve` behind `projectTrust` and `--auto-approve` behind `toolYolo`
   (`:104-109`), then `--no-extensions` (`:110`); the bridge is loaded by `--extension <bridgePath()>` for a bridged
   route (`:124-135`); no `--offline`. `BRIDGE_ISOLATED = false` (`:168`) and `runsBridgeIsolated(route)` =
   `route.bridged && BRIDGE_ISOLATED` (`:174-176`), used by `jobAudience` (`src/runtime/roles.ts:111`) for the
   `AGENTS.md` part (`src/runtime/context-message.ts:138`).
2. `src/config.ts`: `JOB_PASSES` passes `TMPDIR` from the spawner, "the spawner's until R-048 gives a job one of its
   own" (`:323`); `JOB_SETS` sets names from the job folder (`value: (jobDir) => string`, `:351-354`), among them
   `DISABLE_UPDATES` (`:355`); no `PI_CODING_AGENT_DIR` and no `CLAUDE_BRIDGE_ISOLATED`, and `PI_*` of the spawner
   stays out (`:309`).
3. The fake engine reports isolation from `CLAUDE_BRIDGE_ISOLATED === "1"` (`test/fake-engine.mjs:524`); the bridge
   view test covers the isolated append (`test/runtime/bridge-view.test.ts:68`); the job environment's always-passed
   names include `TMPDIR` (`test/config.test.ts:348`, `:371`; `test/s1-spawn.test.ts:127`).
4. Docs: `docs/jobs.md:232` lists `TMPDIR` among the names passed from the spawner; `docs/remote.md:183` and
   `SECURITY.md` say a job runs `pi --approve`.
5. `adrian-rebuild/tools/role-context.mjs:213` builds a job's message with `bridgeIsolated: false`.

## Change

1. `src/runtime/engine.ts`: `projectTrust` and `toolYolo` and their arguments go (E-3: no project trust; Pi has no
   `--auto-approve`); the arguments carry `--offline` (E-4). Isolation is on for every bridged route
   (`runsBridgeIsolated` is `route.bridged`), and the job's environment carries `CLAUDE_BRIDGE_ISOLATED=1` exactly when
   `runsBridgeIsolated` holds for its route, so the one value decides the variable and the `AGENTS.md` part (D-005).
2. `src/config.ts`: `TMPDIR` moves from `JOB_PASSES` to `JOB_SETS` as `<jobDir>/tmp`, which the launcher makes 0700
   before the engine starts (E-4: no shared transpile cache); `PI_CODING_AGENT_DIR` joins `JOB_SETS` with the job agent
   folder (D-166).
3. The job agent folder: one constant in the platform adapter (`src/platform/`), `/opt/limen-engine/pi-agent`
   (Decision 1), with a test knob read only in test mode (T-03). Spawn and continue refuse with exit code 4 before
   anything is written (T-32 (3)) when the folder is missing, is not owned by root, is writable by group or others, or
   holds no `claude-bridge.json`, naming the folder and that the seat script makes it (step 5.3, R-049).
4. A continuation's notice (R-110 Decision 21): with isolation on for every bridged route, a parent and its
   continuation on bridged routes build the same isolation; a test pins it (Decision 2).
5. `adrian-rebuild/tools/role-context.mjs`: a job's message is built with `runsBridgeIsolated` of its route, so M-01
   measures the `AGENTS.md` part when the project has one.
6. Docs: `docs/jobs.md` (the job environment: `TMPDIR`, `PI_CODING_AGENT_DIR`, `CLAUDE_BRIDGE_ISOLATED`, the agent
   folder and the exit 4), `docs/remote.md:183` and `SECURITY.md` (no `--approve`); the comment at `src/config.ts:323`.
7. Tests (each fails at `HEAD` where it checks a changed mechanism): a job's arguments hold `--offline` and neither
   `--approve` nor `--auto-approve`; a job's environment holds `TMPDIR=<jobDir>/tmp` (made 0700),
   `PI_CODING_AGENT_DIR` and, on a bridged route, `CLAUDE_BRIDGE_ISOLATED=1`, and not the spawner's `TMPDIR` or
   `PI_*`; a bridged job's message carries the project's `AGENTS.md` and the fake engine reports isolation; spawn
   refuses with exit 4 for each unsafe folder (missing, not root's, group-writable, no `claude-bridge.json`), writing
   no job folder; a continuation builds its parent's isolation.

## Out of scope

- Making the folder and installing Pi, the bridge and Claude Code under root (R-049, step 5.3); the coordinator's own
  start and its checks (R-049, R-050).
- The egress allow-list (R-056).

## Acceptance

- AC-1: `node --test test/runtime/engine.test.ts` → exit 0.
- AC-2: `node --test test/config.test.ts` → exit 0.
- AC-3: `node --test test/s1-spawn.test.ts` → exit 0.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-5: `node --test test/runtime/bridge-view.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-048.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-048.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9: `git grep -n -e '"--approve"' -e '"--auto-approve"' -e 'BRIDGE_ISOLATED = false' -- src/runtime/engine.ts` →
  exit 1.
- AC-10 (judgment): no job runs with project trust or a writable bridge configuration; a job's temporary files and
  Claude Code path come from places the change names; an unsafe agent folder stops a spawn with exit 4 and no trace;
  `AGENTS.md` reaches a bridged job once, through the context message.

## Migration

None on disk: records and job folders keep their format; a job folder gains `tmp/`, which goes with the folder. The agent
folder is a seat step (5.3, R-049); until it exists every spawn exits 4 naming it, so step 5.3 runs before the first job
of a0.5.0 (`## Deployment`). Neither project has an `AGENTS.md`, so no job's message changes today.

## Risk

- A parent frozen before the deployment and continued after it differs in isolation; with an `AGENTS.md` in the project
  its first run gets one notice naming that file (none today).
- A job folder's `tmp/` can grow with what Claude Code and Pi leave there until the job folder is archived or pruned.
- Pi's behaviour with a read-only agent folder is D-166's seat check (step 5.8, 5.9); the fake engine cannot show it.

## Rollback

`git revert $(git log --format=%H --grep='^R-048:' adrian-rebuild --)`; jobs then run with `--approve`, the spawner's
`TMPDIR` and the account's `~/.pi/agent`, as before.

## Decisions

Settled when the ticket was written (2026-12-01, by day; the main session's readings, `## State` → handover act 4):
1. Where the launcher takes the folder's path: a constant in the platform adapter, since code under `/opt/limen` is
   root-owned (A-025) while every file or variable the agents' account can set would let a job point the bridge at
   another program (D-166's rejected option); `/opt/limen-engine/pi-agent` sits beside the root directory where R-049
   installs Pi, the bridge and Claude Code (D-017), and R-049 may rename it in that one place.
2. What a job does before R-049 has made the folder: spawn exits 4 naming it, as a missing system requirement does
   (T-32 (3), D-017's version refusal), instead of falling back to `~/.pi/agent`, which the agents' account writes.
3. R-110 Decision 21: no recorded isolation, since every bridged route is isolated after this ticket and the seat has
   only bridged routes (Max only); the deployment boundary is the ticket's `## Risk`.

Review round 1 (2026-12-01, night; `review.md` → Round 1), findings to fix, for a fresh `rebuild-implementer`:
4. F1 (note 1): `checkJobAgentFolder` also refuses with `JOB_AGENT_FOLDER` when `claude-bridge.json` is not owned by
   the folder's required owner (root, or the test knob's uid) or is writable by its group or by others, naming the
   file and the problem, because AC-10's "no writable bridge configuration" covers the file, not only its folder.
   `test/plant.ts`'s `agentFolder` sets the settings file's mode itself (0644), so the umask does not decide it, and
   the spawn refusal test gains the file's two cases (a file writable by its group or others; a file not the required
   owner's, where the test can make one). F2 (note 3): a test in `test/cli/group.test.ts`: group start with a missing
   job agent folder exits 4 with `JOB_AGENT_FOLDER`, names the folder and leaves the snapshot identical, as its other
   exit-4 tests do. F3 (note 6): `test/plant.ts:5` and `adrian-rebuild/tools/role-context.mjs:32` are rewrapped to at
   most 120 columns. `outcome.md` follows (Done, Proof, Open point 2, the deviations).
