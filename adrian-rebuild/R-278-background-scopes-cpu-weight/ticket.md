<!-- PL: Ticket R-278 (etap 11, a1.1.1, z D-310): praca, którą Limen uruchamia w tle we własnym scope (job, przebieg
kryteriów i ich runner), dostaje niższą wagę CPU niż scope koordynatora, więc przy pełnym obciążeniu ustępuje mu
procesora, a przy wolnych rdzeniach nic nie traci. To priorytet, nie budżet z T-43. Stan: napisany 30.12 przez
`limen-rebuild-139`, gotowy. -->

# R-278 Background scopes give way to the coordinators on the CPU
Vision: none — the seat's response to Adrian while a job's tests run (D-309, D-310)

## Problem

- D-309 (1), 2026-12-30: "the load was 6–9 on 6 cores, with a worker's browser tests running beside it"; (2): "a job's
  scope runs at the same priority as the coordinators, since T-43 refuses a budget per job. A priority is no budget: it
  takes nothing from a job while a core is free."
- D-310 (2): "R-278, a job's and a criteria run's scope gets a lower CPU weight than the coordinators', a priority and not
  T-43's budget, since the load was 6–9 on 6 cores under a job's browser tests (S)."
- T-43 (`taste.md`): "Limen sets no CPU or memory budget per job scope now: `rejected`." It holds: no quota and no limit is
  set here.
- The scopes: `startInScope` (`src/platform/linux.ts`) starts every scope Limen starts in the background: a job's
  (`limen-job-<id>.scope`), and by `startOutsideJob` a criteria run's runner, each criterion, a review's filing, a group's
  next round and the closer of a job's tab (`limen-run-<token>.scope`). `scopedCommand` gives the argv of the coordinator's
  own scope (`seat/coordinator.ts`, `limen-coordinator-<id>.scope`) and of nothing else. Both take their words from
  `scopeWords`. All these scopes are siblings below the user manager's `app.slice`, where systemd divides a contended CPU
  by `CPUWeight`, 100 by default.
- **systemd** (a probe on the laptop, systemd 249, 2026-12-30): `systemd-run --user --scope … --property=CPUWeight=20 --
  <command>` runs the command with exit 0 also where the user manager lacks the `cpu` controller (its
  `cgroup.controllers` read `memory pids`); the weight then has no effect and nothing is printed. A value systemd cannot
  parse exits 1. The seat runs systemd 259, and its user manager has `cpu` (step 11.0, read by
  Adrian on 2026-12-30: `cpu memory pids`, at load 13.84 with a worker's and a review's job running).

## Change

1. `src/platform/linux.ts`: a scope of `startInScope` starts with `--property=CPUWeight=20`; the words of `scopedCommand`
   stay as they are, so a coordinator keeps systemd's default of 100. The number is one named constant whose comment says
   that it is a priority under contention and no budget (T-43, D-310). The comments of `src/platform/platform.ts` on both
   functions say which has the lower weight.
2. `test/test-project.ts`: the tests' systemd-run takes `--property=CPUWeight=<n>`, and its comment names the form.
3. Tests: `test/runtime/launcher.test.ts` expects the property on a job's scope, and it fails before the change;
   `test/job/criteria-runs.test.ts` expects it on the runner's and on each criterion's scope;
   `test/seat/coordinator.test.ts`, unchanged, keeps the coordinator's argv without it. The two expressions that spell
   the words in full (`test/cli/group.test.ts`, `test/cli/spawn.test.ts`) follow.
4. `docs/jobs.md`, "The job's scope": one or two sentences on the weight: what gives way to what, when, and that it needs
   the user manager's `cpu` controller and changes nothing without it.

## Out of scope

- Any quota, limit or per-role value, and a setting for the number (T-43, z. 38).
- The research runner, a unit of root's.
- `probeUserScope`, which checks that a scope starts.
- Delegation of the `cpu` controller to the user manager: the seat has it.

## Acceptance

- AC-1: `node --test test/runtime/launcher.test.ts test/seat/coordinator.test.ts test/platform/linux.test.ts` → exit 0.
- AC-2: `node --test test/job/criteria-runs.test.ts` → exit 0.
- AC-3: `node --test test/cli/group.test.ts test/cli/spawn.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): only the coordinator's scope keeps the default weight; no quota or limit is set; the documentation
  states no effect on a host without the `cpu` controller.

## Migration

None: a running job keeps the scope it has; a new one takes the weight.

## Risk

- The stall rule ends a job whose scope's CPU time grows by less than 2 % of the wall time for 3 minutes while a tool is
  pending (`stall-idle-percent`). A weight of 20 beside the seat's few coordinators, each mostly one thread, leaves a
  busy job far above that on six cores.
- Limen's own background work (a filing, a group's next round) also gives way under load; it is short.

## Rollback

`git revert $(git log --format=%H --grep='^R-278:' limen-a1.1.0 --)`.

## Decisions
