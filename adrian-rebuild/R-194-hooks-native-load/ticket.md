<!-- PL: Ticket R-194 (D-247 (1), A-107): start koordynatora trwa na seacie 16–18 s, a pierwsza tura joba 12 s, bo
Pi ładuje każdy hook Limena osobnym jiti bez pamięci modułów, więc każdy hook od nowa transpiluje wspólny kod Limena
(ok. 2 s na hook, 5–6 s hook komunikacji). Zmiana: Pi dostaje cienkie pliki wejściowe hooków, które ładują kod hooka
natywnie przez Node (usuwanie typów, jedna pamięć modułów procesu), bez żadnej pamięci podręcznej na dysku. Stan:
aktywny, tryb delegated; efekt mierzy krok seata 8.4 (M-14). -->

# R-194 A coordinator's start and a job's first turn drop the seconds of the hooks' load

## Problem

A-107 (low, cost), its Decision: "fix — R-176 (D-234)"; its Direction: "each step of a start is timed on the seat, the
step that takes the seconds is named, and it is cut or the bound is set from the measurement (R-176, D-234)". R-176's
Decisions, 2026-12-07: "the cut of the step that takes the seconds, or 5.10's bound when no step can be cut, is a
ticket the session files from 7.9's numbers". D-247 (1), quoted from `plan.md`: "none of the problems blocks Limen on
the seat, so no PATCH a0.7.1: the five that need a change of the release are stage 8's first tickets, added before it
starts, R-192–R-196".

7.9's numbers (a0.7.0's window, 2026-12-09, block `coordinator`, LOOK 5.10, as the seat printed them): "steps of
ledger's start: registration → process 0.0 s, process → wake 4.0 s, wake → communication 6.6 s, communication →
statusline 1.8 s, statusline → handoff 1.7 s, handoff → group-peer 2.2 s, group-peer → session start 2.1 s, session
start → context message 0.0 s" (limen-scratch and synchronizer alike, 16.4–16.5 s in all); "steps of job …-f011-…'s
start: spawn → process 3.2 s, process → finish 2.1 s, finish → steering 1.2 s, steering → communication 5.2 s,
communication → rate-limit 0.0 s, rate-limit → session start 0.6 s, session start → first turn 0.0 s" (12.4 s).

Facts at the commit before this ticket:
1. Pi 1.5.1 loads every extension with a jiti of its own and no module cache
   (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/extensions/loader.js`, `loadExtensionModule`):
   "const jiti = createJitiImpl(import.meta.url, { moduleCache: false, ...resolutionOptions }); const module = await
   jiti.import(canonicalizePath(extensionPath), { default: true });"; for the bundled Pi that Limen runs
   (`dist/bundle/cli.js`, `PI_CLI` of `src/platform/engine-install.ts`) the options are "{ virtualModules: await
   getVirtualModules(), tryNative: false }". So each Limen hook transpiles its whole import graph of `src/` anew, and the
   graph the hooks share is transpiled once per hook: the steps of 7.9 are each hook's load.
2. Limen keeps jiti's transpile cache and Node's compile cache off in the coordinator (`JITI_FS_CACHE=0`,
   `NODE_DISABLE_COMPILE_CACHE=1`, `COORDINATOR_SETS` in `src/config.ts`), since their default folders lie in the
   temporary folder every process of the account shares, where a job could plant code (E-4: "Extensions given with -e
   go through jiti's transpile cache in the OS temp directory, shared by every process of the account
   (`JITI_FS_CACHE=0` or a private `TMPDIR` avoids it)").
3. Node runs Limen's TypeScript natively, by type stripping: every seat tool and the CLI run `.ts` files with
   `node` alone (`node /opt/limen/seat/usage-poll.ts run`, `bin/limen`), on root's Node 26 since step 7.11 (≥ 24 in
   `## System requirements`); a native `require` of an ES module is supported there when its graph holds no top-level
   `await`.
4. The hooks import no Pi or bridge package at run time: Pi's API reaches each hook as its factory's argument
   (`git grep -n '^import .*from "@earendil' -- hook src` finds none). The hook files Pi gets are built in two places,
   `src/runtime/coordinator-session.ts` (`hookSet(...).map((hook) => join(PACKAGE_ROOT, "hook", \`${hook}.ts\`))`) and
   `src/runtime/wrapper.ts` (`${HOOK}/${hook}.ts`), from `hookSet` of `src/runtime/hook-set.ts`; each hook marks its
   load with `markHookStart` (`src/runtime/start-times.ts`, R-176).

Rules: z. 40 (measured before and after), T-25 (1) (one place for one rule), T-28 (4).

## Change

1. One entry file per hook in a new folder `hook/entry` (for instance `hook/entry/wake.ts`): it imports only
   `node:module`, makes a `createRequire(import.meta.url)` and exports as its default the default export of the hook
   module `hook/<name>.ts` loaded by that native `require`, so jiti transpiles only the entry's few lines and Node
   loads the hook and the whole `src/` graph natively, once per process for every hook. A comment says why (fact 1,
   fact 2: no cache on disk). The hook modules themselves do not move.
2. The path of the file Pi gets for a hook is built in one place (a function of `src/runtime/hook-set.ts`, used by
   `src/runtime/coordinator-session.ts` and `src/runtime/wrapper.ts`), naming the entry of fact 4's hook.
3. The tests, failing before the change, in `test/hook/entry.test.ts`: for every hook of `hookSet` of each session kind,
   its entry file exists, imports nothing but `node:module`, and a fresh Node process that `require`s the entry
   natively gets the same function as the hook module's default export; the path function of Change 2 names the entry
   for each hook; the coordinator's and the job's engine arguments name only entries.
4. Docs: where `docs/setup.md`, `docs/jobs.md` and `docs/seat/README.md` name the hooks Pi loads from `/opt/limen/hook/`,
   the entries and why; the engine fact's sentence of fact 2 stays.

## Out of scope

- A transpile cache of any kind, on disk or root's: fact 2 stands.
- The bridge's own load after the last hook (`group-peer → session start`, `rate-limit → session start`) and Pi's own
  start (`spawn → process`): neither is Limen's code.
- 5.10's bound in seat-check: 8.4 reads the new times first (M-14).

## Acceptance

- AC-1: `node --test test/hook/entry.test.ts` → exit 0.
- AC-2: `node --test test/hook/wake.test.ts test/hook/communication.test.ts test/hook/finish.test.ts` → exit 0.
- AC-3: `node --test test/runtime/hook-set.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-194.gate` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-194.fails` → exit 0.
- AC-6: `npx biome check --error-on-warnings hook src/runtime test/hook` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n "createRequire" -- hook/entry` → exit 0.
- AC-8 (judgment): no hook is loaded through jiti beyond its entry; nothing writes a cache; the entries and the path
  function are the one place of each rule.

## Migration

None: the files Pi gets change with the release; a coordinator started before the deployment keeps the old paths until
its next start, as at every deployment (`## Deployment` 0.2).

## Risk

- A hook or a module of its graph that Node cannot strip or `require` natively (a top-level `await`, a TypeScript
  form type stripping refuses) fails the hook's load, so the coordinator or the job does not start: AC-1 loads every
  hook natively in a fresh process, as Pi would through the entry.
- jiti's own handling of `createRequire` inside an entry is jiti's behaviour, not vendored (jiti is no Pi package):
  `unmeasured` until seat step 8.4, which reads M-14 after a fresh start of each coordinator and one job against 7.9's
  numbers; the expected result is the hooks' steps below a second each.

## Rollback

`git revert $(git log --format=%H --grep='^R-194:' adrian-rebuild)`; coordinators started after the revert's deployment
load the hooks as before.

## Decisions

Settled when the ticket was written (2026-12-09, by day, `limen-rebuild-99`, under D-183; Adrian may overturn any):
1. The cut, not a bound: 7.9 names the step (each hook's load, fact 1) and the cut keeps fact 2's guard, since nothing
   is cached on disk. Rejected: a root-owned jiti cache warmed at deployment (a cache Limen must keep in step with each
   release, and jiti's cache rules are not vendored); one extension file for all hooks (Pi would see one extension, and
   each factory would still be loaded through one jiti with no module cache).
2. Entries beside the hooks rather than moved hooks: the hook modules, their tests and their history stay where they
   are; only the paths Pi gets change.

`BLOCKED` of the first implementer (2026-12-09, `limen-rebuild-99`):
3. Its first naming left eight untracked files `hook/entry/<hook>.ts`, which the sessions cannot remove (`rm` and `mv`
   are denied), and which broke the unique basenames of `test/structure.test.ts`. Adrian removed them himself (about
   17:35, "zrobione"), option (a). The entries are `hook/entry/<hook>-entry.ts` (the implementer's Deviation 1), since
   every TypeScript basename in the repository is unique.
4. 2026-12-09, about 17:50 (Adrian: "zgodnie z rekomendacją"): the resumed run's `compare --git` exited 1 on this
   `ticket.md` alone, whose change was the main session's Decision 3, appended without the new `snapshot --git` that
   D-035 asks for after a change of a reserved path; the file without that block hashes to the snapshot's
   `243325cd…`, so the implementer changed no reserved path. Adrian accepts the run; the session takes a new
   `snapshot --git` after every change of `ticket.md` from now on.
5. Settled by the main session under D-183, for a fresh `rebuild-implementer` (the first run's Open point 1): after
   this change a coordinator's process keeps the hook code it loaded at its start, so every text that says `/reload`
   loads a new Limen says to start the coordinator again with its start tool: the `next` line of `seat/deploy.ts`
   (step 0.3 of `## Deployment` already restarts the coordinators), `README.md` ("To update Limen … `/reload`"),
   `docs/remote.md` and `GROUP_NO_LEAD`'s text in `src/job/group-control.ts` ("or after updating the package"); a
   module switch still takes effect at `/reload`, as the factories run again. Each text's test, where one pins it,
   follows.
