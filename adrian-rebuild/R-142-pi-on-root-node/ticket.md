<!-- PL: Ticket R-142 (A-025, D-201): narzędzie startu koordynatora, spawn i kontynuacja uruchamiają Pi na tym Node,
na którym działa Limen (`process.execPath`), i nie sprawdzają, czy to Node roota; start wpisany w powłoce konta
agentów uruchamia więc koordynatora na Node, który każdy job może podmienić. Zmiana: kontrola silnika
(`engineWriter`) obejmuje też Node i odmawia (`ENGINE_UNSAFE`, kod 4), gdy nie należy on wyłącznie do roota, wskazując
`/usr/bin/node`. Stan: napisany 3.12 przez `limen-rebuild-74`; zrobiony w nocy 3–4.12 (miejsca faktów odświeżone po
R-062 i R-141, Decyzja 2; odchylenia przyjęte po rundzie 1 recenzji, Decyzja 3), zamknięty. -->

# R-142 The coordinator's start, a spawn and a continuation run Pi only on root's Node

## Problem

D-201 (settled by the session under D-183 and D-186, before a0.5.0's step 5.4), quoted: "the coordinator's start tool
runs Pi with the Node that runs the tool (`coordinatorArgv` → `engineCommand` in `src/runtime/engine.ts`,
`process.execPath`) and checks only Pi, the bridge, the agent folder and the route as root's, so `node
/opt/limen/seat/coordinator.ts start …` typed in the agents' shell, whose `node` is the account's own
(`~/.local/node/bin/node` on the seat), runs the coordinator on a Node any job can replace, which A-025 forbids for
code a coming session loads. (1) Until R-142 is deployed, step 5.4 starts each coordinator with root's Node by its
absolute path, `/usr/bin/node /opt/limen/seat/coordinator.ts start …`. (2) R-142 …: the start tool, and a spawn or
continuation, refuse to start Pi on a Node that is not root's alone, naming root's, as an extension that is not root's
is refused (R-128 Decision 3), never replaced in silence."

Facts at `3cb3e0a` (gathered by the main session, D-161 (b)):
1. `engineCommand` (`src/runtime/engine.ts:52-54`) returns `[process.execPath, profile.cli()]`; a job's argv
   (`argvFor`, `:152-211`) and the coordinator's (`coordinatorArgv`, `src/runtime/coordinator-session.ts:85-97`) start
   with it (R-127 Decision 2: Pi runs on the Node that runs Limen, never a `node` of the job's `PATH`).
2. `engineWriter(install, bridged)` (`src/runtime/engine.ts:126-149`) checks the install root, Pi's CLI file and, when
   bridged, the bridge's folder with `rootOwnedProblem(path, rootOwnedTop())`, each up to `/`: a missing part is
   `ENGINE_MISSING` or `BRIDGE_MISSING`, any other `ENGINE_UNSAFE` (exit 4, `environmentError`). Spawn
   (`src/job/spawning.ts:293` at `6430845`), continue (`src/job/continuation.ts:271`) and group start
   (`src/job/group-control.ts:200`) reach it through `preflightEngine` (`:95-117`); the coordinator's start tool
   through `checkEngine` (`seat/coordinator.ts:256-261`). The Node is in none of them.
3. `rootOwnedProblem` (`src/platform/root-owned.ts:106-125`) resolves the path's links first and walks from its real
   path up to `top`, or up to `/` when `top` is not above it; the uid accepted as root's and the top are the test knobs
   `LIMEN_ROOT_UID` and `LIMEN_ROOT_TOP` in test mode (`:40-49`, `src/config.ts:120-121`), which `test/plant.ts:715-717`
   (at `6430845`) sets to the test account's uid and the plant's folder.
4. The gate's Node lies outside every fixture (on this laptop below the user's home), so with `LIMEN_ROOT_TOP` alone
   a walk of `process.execPath` would reach `/home`, uid 0's, and every spawn in the tests would be refused.
5. Root's Node on the seat is `/usr/bin/node`: the units run it (`seat/units.ts:30-31`, `:128`), root's GitHub setup
   requires it (`seat/github-setup.ts:58`, `:182`), and `docs/seat/agent-setup.md:132` installs it.

Rules: A-025 (what a coming session loads is root's alone), D-201, R-128 Decision 3 (refuse, never ignore or
replace), T-01 (a refusal names the part and the fix), T-03 (a test knob is read only in test mode), z. 2.

## Change

1. `src/runtime/engine.ts`, `engineWriter`: one more part, "the Node that runs Limen", the path `process.execPath`,
   checked first, by the same `rootOwnedProblem` walk up to `/`; its refusal (`ENGINE_UNSAFE`, or `ENGINE_MISSING` for a
   missing part, exit 4) names the Node's path and the part, and says to start Limen with root's Node, `/usr/bin/node`
   (one constant, which `seat/coordinator.ts` and the docs name), not the engine's install command. So spawn, continue,
   group start and the coordinator's start tool refuse alike, before anything starts or is written.
2. In test mode the Node's walk stops at a test knob of its own, `LIMEN_NODE_TOP` (`src/config.ts`'s table, kind
   `test`), in place of `/` (Decision 1); `test/plant.ts` sets it to the folder of `process.execPath`; outside test mode
   it is not read.
3. Tests first, failing at `3cb3e0a`: in `test/runtime/engine.test.ts`, `engineWriter` refuses a Node that the uid
   accepted as root's does not own, naming its path and `/usr/bin/node`, before the install's parts; in
   `test/seat/coordinator.test.ts`, the start tool exits 4 with `ENGINE_UNSAFE` on such a Node and runs and registers
   nothing; one spawn test shows the same refusal with no job folder made.
4. `docs/jobs.md` → The engine's checks, `docs/setup.md` → the start tool's step 4, `docs/seat/README.md` and
   `docs/seat/agent-setup.md` (each `node /opt/limen/seat/coordinator.ts start` becomes `/usr/bin/node
   /opt/limen/seat/coordinator.ts start`, and the refusal is named).

## Out of scope

- Checking every file Node loads (its own modules, `NODE_OPTIONS`): the job's environment is R-127's and R-128's.
- `plan.md` → `## Deployment` 5.4's "until R-142" (the main session's, at the commit).
- The root-owned walk itself (`src/platform/root-owned.ts`) beyond reading the new knob.

## Acceptance

- AC-1: `node --test test/runtime/engine.test.ts` → exit 0.
- AC-2: `node --test test/seat/coordinator.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-142.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-142.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'LIMEN_NODE_TOP' -- src/config.ts test/plant.ts` → exit 0 (exit 1 at `3cb3e0a`).
- AC-7 (judgment): outside test mode nothing but `/` ends the Node's walk, and no path of spawn, continue, group start
  or the start tool starts Pi before the Node's check.

## Migration

No format on disk changes. On the seat, step 5.4 after a0.6.0's deployment: each coordinator started with
`/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>`; the same command with the account's `node`
must exit 4 with `ENGINE_UNSAFE` naming `/usr/bin/node` (a `LOOK` line).

## Risk

- A seat whose root's Node is elsewhere than `/usr/bin/node` gets a refusal that names the wrong path; the refusal
  still names the Node it found and the part, and the seat's docs install it there.
- A unit or tool that runs Limen on another Node stops with exit 4; the seat's units run `/usr/bin/node` already.

## Rollback

`git revert $(git log --format=%H --grep='^R-142:' adrian-rebuild --)`; on the seat, the deployment of the tag before,
and D-201 (1)'s `/usr/bin/node` by hand.

## Decisions

- Decision 1 (2026-12-03, settled by the main session under D-183 when writing the ticket; D-186's test: technical, no
  answer turns on what only Adrian knows or values; he may overturn it): the Node's walk gets a test knob of its own,
  `LIMEN_NODE_TOP`, as R-128 Decision 4 gave `LIMEN_ROOT_TOP`, since the gate's Node lies outside every fixture (fact
  4); a test that needs the refusal sets `LIMEN_ROOT_UID` to a uid that does not own the Node. Rejected: skipping the
  check in test mode (the refusal would be untested), and a copy of Node in each fixture (≈150 MB per plant).
- Decision 2 (2026-12-04, in the night, at `6430845`, protocol step 2, settled by the session under D-183 and D-186):
  the facts are `6430845`'s. Of the files the ticket names, `src/job/spawning.ts`, `src/job/continuation.ts`,
  `src/job/group-control.ts` and `test/plant.ts` changed after `3cb3e0a` by R-062 (the job limit, the fixture's limits
  file) and `docs/seat/agent-setup.md` by R-141 (the native binary); the call sites of fact 2 and the knobs of fact 3
  moved by a few lines, rewritten above, and what they say holds. AC-6's grep at `6430845` finds nothing, as at
  `3cb3e0a`.
- Decision 3 (2026-12-04, in the night, review round 1: `PASS` with four notes, `review.md`; settled by the session
  under D-183 and D-186): the implementer's deviations are accepted: (1) the spawn test sets `LIMEN_NODE_TOP=/` rather
  than Decision 1's foreign uid, since a spawn checks the job agent folder before the engine and a foreign uid would
  refuse there first; (2) `COORDINATOR_START` (`src/runtime/coordinator-registration.ts`) begins with `/usr/bin/node`,
  so no hint prints the command now refused; (3) the start tool's own `checkNode` step, so its `next` is the start by
  root's Node; (4) `ROOT_NODE` in `src/platform/engine-install.ts`, outside `engine.ts`'s import cycle; (5)
  `docs/groups.md`, `docs/remote.md` and the extra tests of the missing Node and the knob. The four notes need no
  change (two to `outcome.md` → Open points, the stale `seat-check.mjs` line to a `Tools:` change by day). The
  implementer's one failure of `test/integrations/github-doctor.test.ts` with `TMPDIR` at `/tmp` is the known
  environment condition the gate's private `TMPDIR` exists for (`GITHUB_CONFIG` refuses a world-writable parent), not a
  D-029 finding; the gate passed it.
