<!-- PL: Ticket R-130 (z podziału R-050 decyzją D-179): hooki koordynatora ładuje tylko skrypt startowy R-050 z instalacji
Limena, więc stub projektu `templates/limen-extension.ts` i jego kopie znikają: `limen init` go nie kopiuje, kopie
w projektach są pozostałościami (`limen status`, `limen init --drop-leftovers`), a wyjątek środowiska `LIMEN_PACKAGE`
się kończy. Napisany 1.12 w dzień (`limen-rebuild-60`) z inwentarza `evidence/inventories/R-050.md` §5; odczytania
sesji w `## Decisions`. 2.12 (`limen-rebuild-64`) miejsca faktów sprawdzone przy `240f4d9` (Decyzje 3–5). Stan:
`done` (recenzja PASS w rundzie 1). -->
# R-130 Coordinator hooks come only from the Limen install; the project stub is cut

## Problem

Each project carries a stub that loads Limen's hooks from `LIMEN_PACKAGE` or from the first `limen` on `PATH`, both of
which the agents' account can set or replace (A-025); once R-050's start tool passes the hooks by absolute path from
the root-owned install under `--no-extensions`, the stub loads nowhere it should and still loads wherever it should not.

Sources (each quoted as decided):
- D-178 (2): "R-050 cuts the project stub: its start script loads the coordinator's hooks from `/opt/limen` by absolute
  path, `limen init` stops copying the stub, R-050's migration lists each project's `.pi/extensions/limen.ts` as a
  leftover, and the `LIMEN_PACKAGE` exception ends in R-050"; D-179 (1) moves that part to R-130.
- A-025 Decision: "coordinator and jobs start with `--no-extensions` and an explicit extension list from the Limen
  checkout"; D-178 (2): "A-025's part 5 is met by the cut".
- D-052 (1): `LIMEN_PACKAGE` is an exception "with its end ticket in the registry of `src/config.ts`, and `limen
  status` names it"; R-049 renames its `until` to R-130 (R-049 `ticket.md` → Decision 7).

Facts at `b2fdac1` (from `evidence/inventories/R-050.md` §5, checked by the main session):
- `templates/limen-extension.ts:6-26` imports `wake`, `communication`, `steering` and `group-peer` from
  `process.env.LIMEN_PACKAGE?.trim() || findPackage()`, the first `limen` on `PATH`, with no owner check; the
  repository's own `.pi/extensions/limen.ts` is tracked and byte-identical to it.
- `limen init` copies the template to `.pi/extensions/limen.ts` when it is absent, else prints `kept`
  (`src/project/setup.ts:66-86`); `test/cli/init.test.ts:102-111` asserts the copy; `test/cli/status.test.ts:34`,
  `:94-105` use the template as the OMP leftover's content.
- `LEFTOVERS` (`src/project/leftovers.ts:56-93`) holds the precedent `.omp/extensions/limen.ts`, "The stub `limen init`
  copied for OMP coordinators; the folders around it may hold the project's own files" (`:66-67`); `limen status`
  lists leftovers and `limen init --drop-leftovers` removes them (`src/project/setup.ts:20-32`).
- `LIMEN_PACKAGE` (`src/config.ts:159-164`, `kind: "exception"`) is read by the stub and by `packageRoot()`
  (`src/project/inherit.ts:6-8`), which the context message's package texts, the leftovers and the alerts hint use
  (`src/runtime/context-message.ts:209`, `:218`; `src/project/leftovers.ts:102`; `src/project/summary.ts:206`); texts
  name it in `src/job/spawning.ts:812`, `docs/jobs.md:234`, `docs/commands.md:196` and `bin/limen-group-fixture.mjs:76`,
  which also starts its lead with the stub; tests set it in `test/runtime/context-message.test.ts`,
  `test/hook/communication.test.ts`, `test/s4-steering.test.ts` and `test/config.test.ts`.
- `src/runtime/hook-set.ts:1-5` says the stub "stays the same file (R-044 Decision 7)"; docs name the stub in
  `docs/setup.md:60`, `:78`, `:179`, `docs/seat/agent-setup.md:148` and `docs/groups.md:29`.

## Change

1. The stub goes: the template `templates/limen-extension.ts` and the repository's own `.pi/extensions/limen.ts` are
   removed; `limen init` no longer writes or reports a stub.
2. `LEFTOVERS` gains `.pi/extensions/limen.ts`, a plain entry like the OMP one (Decision 1), feature "the project stub
   (R-130)": `limen status` lists a project's copy and `limen init --drop-leftovers` removes that file only.
3. `LIMEN_PACKAGE` ends: its registry entry becomes `kind: "removed"` with the text that hooks load from the Limen
   install the start tool belongs to, so `limen status` lists it for removal; `packageRoot()` is the package of the
   running module; a test that needs another package uses a `kind: "test"` knob read only in test mode (T-03).
4. Texts: `src/job/spawning.ts:812` and `docs/jobs.md:234` stop telling anyone to export it; `src/runtime/hook-set.ts`'s
   header says the start tool passes every coordinator hook, each gating itself; `docs/setup.md`,
   `docs/seat/agent-setup.md`, `docs/groups.md` and `docs/commands.md` name the start tool, not the stub;
   `bin/limen-group-fixture.mjs` starts its lead with one `--extension` per coordinator hook of the candidate package
   and exports no `LIMEN_PACKAGE`.
5. Tests: `test/cli/init.test.ts` (init writes no stub; an existing copy is listed as a leftover and dropped by
   `--drop-leftovers`), `test/project/leftovers.test.ts` (the entry), `test/cli/status.test.ts` (the OMP leftover's
   content written inline), `test/config.test.ts` (the removed entry), the context-message, communication and steering
   tests on the knob or the running package, `test/bin/limen-group-fixture.test.ts` (the lead's argv); the comment of
   `test/hook/wake.test.ts` that names the stub's template (its `fakeCoordinator`) says how the start tool orders the
   hooks instead.

## Out of scope

- The start tool and its hook list (R-050); the registered-coordinator function and `LIMEN_COORDINATOR` (R-131).
- The group lead's registration under `.limen/group-leads` (unchanged).

## Acceptance

- AC-1: `node --test test/cli/init.test.ts` → exit 0.
- AC-2: `node --test test/project/leftovers.test.ts` → exit 0.
- AC-3: `node --test test/cli/status.test.ts` → exit 0.
- AC-4: `node --test test/config.test.ts` → exit 0.
- AC-5: `node --test test/bin/limen-group-fixture.test.ts` → exit 0.
- AC-6: `node --test test/runtime/context-message.test.ts test/hook/communication.test.ts test/s4-steering.test.ts` →
  exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-130.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-130.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10: `git grep -n 'limen-extension' -- src seat hook bin templates docs test` → exit 1.
- AC-11 (judgment): no code path loads Limen's hooks from a place the agents' account chooses (`LIMEN_PACKAGE`, `PATH`,
  a project file); a project's old stub is reported and removable, never loaded by the start tool.

## Migration

Each project's `.pi/extensions/limen.ts` becomes a leftover: `limen status` names it and step 5.4 runs `limen init
--drop-leftovers` in each project after its coordinator runs through the start tool; a hand-edited copy is removed the
same way, since nothing loads it under `--no-extensions`. The `LIMEN_PACKAGE` line, if the seat's pane still sets it,
is listed by `limen status` for removal (step 5.6). The leftover entry is tested on a fixture (Change 5).

## Risk

- A coordinator started by hand, without the start tool, loses Limen's hooks once its project's stub is dropped; that
  is A-029's intent, and R-060's sweep reports such an engine.

## Rollback

`git revert $(git log --format=%H --grep='^R-130:' adrian-rebuild --)`; projects that kept their copy load it again in
a session started by hand.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. A plain leftover entry, not the byte-identical rule: the template the rule would compare with is gone, and under
   `--no-extensions` no copy loads, edited or not (the inventory's open point 18).
2. The group fixture keeps proving a lead by hand on a laptop, so it passes the hooks itself; the start tool needs the
   root-owned install, which a fixture does not have.

Added 2026-12-02 by day (`limen-rebuild-64`), when the ticket became `active` (protocol step 2); settled by the session
under D-183 and D-186 (technical, no taste):
3. The facts' places at `240f4d9`: 11 of the cited files changed since `b2fdac1` (R-127, R-128, R-049, R-050, R-055,
   R-060, R-125), moving places without changing what the facts say: `LIMEN_PACKAGE`'s entry is `src/config.ts:153`
   (`until: "R-130"`), the spawn refusal's text `src/job/spawning.ts:813`, the job environment's list `docs/jobs.md:238`
   ("the two settings that a job's own commands still read from the environment, `LIMEN_PACKAGE` and
   `LIMEN_WORKER_MODEL`"), init's copy `src/project/setup.ts:77`, the OMP leftover `src/project/leftovers.ts:66-67`,
   `packageRoot()` `src/project/inherit.ts:6-8` with its users `src/runtime/context-message.ts:220`, `:229`,
   `src/project/leftovers.ts:94` and `src/project/summary.ts:206`, the hook set's header `src/runtime/hook-set.ts:1-7`,
   and the docs `docs/setup.md:60-61`, `:197`, `docs/seat/agent-setup.md:153` and `docs/groups.md:29`. AC-10's
   `git grep` finds 6 lines at `HEAD`, each one the ticket removes or rewrites, `test/hook/wake.test.ts:611` among them
   (a comment, now in Change 5).
4. `test/seat/coordinator.test.ts:114` sets `LIMEN_PACKAGE` among the hostile names the start tool must not pass on
   (R-050); it stays, since a removed name in a pane's environment is exactly what that test drops.
5. The group fixture's lead keeps its test exports, which the start tool does not pass (T-03; R-130's note in
   `## Tickets`, moved from R-050 by R-050 `ticket.md` → Decision 12); `docs/setup.md:61`'s "so that they cannot load
   next to the stub" loses its stub, since `removeHookCopies` stays.
6. Added after the implementer's `DONE` (its Open point 1): two more texts name the stub and follow Change 4:
   `CONTRIBUTING.md:24` ("Installed project stubs and job launches name these paths": the start tool and job launches
   name them) and the comment `test/hook/steering.test.ts:9-10` ("would otherwise stop the project stub before the
   hooks after it load": the start tool's hook list).
