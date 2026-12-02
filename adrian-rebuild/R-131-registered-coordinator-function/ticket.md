<!-- PL: Ticket R-131 (z podziału R-050 decyzją D-179): jedna funkcja „wywołujący jest zarejestrowanym koordynatorem”
(proces poza scope'em joba i potomek PID z rejestracji R-050) zastępuje sprawdzanie `LIMEN_COORDINATOR`, `HERDR_ENV`
i panelu z `binding.json` w poleceniach GitHub i w linii zlecającego; `LIMEN_COORDINATOR` znika, hook dopisuje ID sesji
do rejestracji, a zapis odmów koordynatora odmawia linku. Napisany 1.12 w dzień (`limen-rebuild-60`) z inwentarza
`evidence/inventories/R-050.md` §2, §4, §8; odczytania sesji w `## Decisions`. 2.12 (`limen-rebuild-64`): funkcja trafia
do modułu rejestracji R-050 w `src/runtime/` (bez kolizji nazwy testu), miejsca faktów sprawdzone przy `b393e36`
(Decyzje 3–6). Stan: `done` (recenzja PASS w rundzie 2, poprawki F1–F4 w Decyzji 7). -->
# R-131 Coordinator-only commands ask the registration, not the environment

## Problem

Coordinator-only commands decide who the coordinator is from environment variables any process of the account can
set (`LIMEN_COORDINATOR`, `HERDR_ENV`, `HERDR_PANE_ID`) and from a pane id stored in the GitHub binding, so a job or
a stray shell passes the check by exporting them (A-061, §2).

Sources (each quoted as decided):
- §2 (gate 2, copied in `plan.md`): "One function, 'the caller is the registered coordinator', used by every
  coordinator-only command …: the caller's process is in no job's systemd scope (`/proc/self/cgroup`) and descends
  from the PID of the registered coordinator (A-033). Environment variables (`LIMEN_JOB`, `LIMEN_COORDINATOR`,
  `HERDR_PANE_ID`) no longer decide."
- A-061 Decision: "The registered-coordinator function (§2) replaces every environment-variable check for
  coordinator-only commands. The Herdr pane binding goes with hosted mode."
- A-033 Decision: "the hook adds the current session ID at `session_start` (`/new` changes the session, not the
  process)."
- D-052 (1): `LIMEN_COORDINATOR` stays readable "until R-050", an exception of the registry; D-179 (1) moves its end
  to R-131 and the refusal writer's link check here (R-102 `outcome.md` → Open point 7, option (a)).
- T-03: "Transport between Limen's processes is environment set by Limen only, read as a location hint, never as a
  permission (A-061)."

Facts at `bba2899` (from `evidence/inventories/R-050.md` §2, §4 and §8, checked by the main session):
- `insideCoordinator` = `HERDR_ENV` + `LIMEN_COORDINATOR` + `HERDR_PANE_ID === binding.coordinator`
  (`src/integrations/github-claims.ts:118-125`), used by `github resolve` and `github work`; `connectDoorbell` checks
  the same names and writes `HERDR_PANE_ID` into `binding.json` (`:703-707`, `:735`); `ensureGithubCoordinator` asks
  Herdr's `agent get` for the bound pane's `agent_status` (`:90-116`); the bound pane is where the doorbell prompts
  (`:603`) and what `github-doctor.ts:548` and `github-poller.ts:423` compare.
- `spawnerLine` writes `coordinator` into a spawn's origin line when `LIMEN_COORDINATOR=1` (`src/job/publication.ts:28-37`).
- `LIMEN_COORDINATOR` (`src/config.ts:127-132`, `kind: "exception"`, `crosses: false`; R-050 sets it at start and
  names R-131 as its `until`); texts name it in `src/job/group-control.ts:165`, `:269`, `:275`, `docs/groups.md:29`,
  `docs/remote.md:146`, `docs/commands.md:196` and `docs/seat/coordinator-handoff.ts:16`, `:68`; tests set it in
  `test/cli/github.test.ts`, `test/integrations/github-claims.test.ts`, `test/s10-doorbell.test.ts`,
  `test/s8-groups.test.ts` and `test/config.test.ts`.
- An ancestry walk exists for the group lead (`leadSession`, `ppid` up to 32 hops, `src/job/group-cabinet.ts:183-206`);
  `ownCgroup()` reads the process's cgroup (`src/platform/platform.ts:150-151`); job scopes are
  `limen-job-<id>.scope` (`src/runtime/launcher.ts:72-91`).
- `writeCoordinatorRefusal` `mkdir`s `.limen/refusals` and writes without a link check
  (`src/integrations/coordinator-refusals.ts:45-59`), while both readers refuse a link (`:148-167`).
- R-050 writes `<project root>/.limen/coordinator.json` with the root, PID, `born`, `bootId` and the Herdr pane id, and
  gives one read function for the live registration (R-050 `ticket.md` → Change 2).

## Change

1. One function of R-050's registration module `src/runtime/coordinator-registration.ts` (T-25, Decision 3): the
   caller is the registered coordinator of the project at `cwd` when
   the project has a live registration, the caller's cgroup is no `limen-job-*` scope, and the caller descends from
   the registration's PID (an ancestry walk shared with `leadSession`, bounded as there); its refusal names which of
   the three failed.
2. Consumers: `github resolve`, `github work` and `github connect` ask the function; `ensureGithubCoordinator` checks
   the live registration instead of Herdr's `agent_status`; the doorbell prompts the pane the registration names,
   and the doctor and the poller compare against it; `binding.json` no longer holds a pane (an old binding's field is
   ignored on read and dropped at the next write); `spawnerLine` writes `coordinator` when the function holds.
3. `LIMEN_COORDINATOR` ends: R-050's start tool stops setting it, its registry entry becomes `kind: "removed"` (listed
   by `limen status` for removal), and the texts above say what decides instead.
4. The wake hook, at `session_start` in a session that the function holds for, adds the Pi session ID to the
   registration under its lock (A-033); `/new` adds the new one.
5. `writeCoordinatorRefusal` refuses a `.limen/refusals` that is a link or holds one, as its readers do (R-102 OP 7 (a)).
6. Tests: the function's table (no registration, a dead one, a caller in a job scope, a caller outside the ancestry,
   the coordinator itself and a grandchild) in `test/runtime/coordinator-registration.test.ts` (R-050's, Decision 3); the GitHub
   tests and `test/s10-doorbell.test.ts` through a registration instead of the variables, and an old binding with a
   pane; `test/config.test.ts` (the removed entry); `test/hook/wake.test.ts` (the session IDs);
   `test/integrations/coordinator-refusals.test.ts` (a linked folder refused).

## Out of scope

- `limen steer`'s check (R-053), `limen decide` (a0.7.0); the sweep's report of engines outside the coordinator
  (R-060); wake delivery and the cut of per-session subscriptions (R-132).

## Acceptance

- AC-1: `node --test test/runtime/coordinator-registration.test.ts` → exit 0.
- AC-2: `node --test test/cli/github.test.ts test/integrations/github-claims.test.ts test/s10-doorbell.test.ts` → exit 0.
- AC-3: `node --test test/config.test.ts test/s8-groups.test.ts` → exit 0.
- AC-4: `node --test test/hook/wake.test.ts test/integrations/coordinator-refusals.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-131.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-131.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8: `git grep -n 'LIMEN_COORDINATOR' -- src/integrations src/job hook seat bin templates docs
  ':!docs/seat/coordinator-handoff.ts'` → exit 1 (the registry's removed entry in `src/config.ts` is the one mention
  left in `src`; the handoff extension goes with R-052, Decision 5).
- AC-9 (judgment): no coordinator-only decision reads an environment variable or a stored pane id as a permission;
  the Herdr pane is used only as the place a doorbell prompt goes.

## Migration

`binding.json` drops its pane: an old binding still reads, and the next `github connect` or poller write leaves the
field out (a fixture test, Change 6). On the seat the doorbell, if on, prompts the pane of the coordinator started at
step 5.4; `limen status` lists a leftover `LIMEN_COORDINATOR` in a pane's environment for removal; step 5.4 runs
`limen github resolve` in the coordinator and outside it.

## Risk

- A coordinator started before R-050's tool has no registration, so its GitHub commands refuse until it is restarted
  through the tool (step 5.4); the refusal names the tool.

## Rollback

`git revert $(git log --format=%H --grep='^R-131:' adrian-rebuild --)`; a binding written meanwhile has no pane, so the
reverted code needs one `github connect` in the coordinator's pane.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. The doorbell keeps prompting the coordinator's Herdr pane, taken from the registration as a location (T-03), not
   from `binding.json`: A-061's "pane binding goes" removes the pane as a permission and as stored binding state, and
   no source moves the doorbell's delivery to another channel; the liveness that `agent_status` gave comes from the
   registration, so Herdr's own extension is not needed (D-179 (5)).
2. The session ID joins the registration here, not in R-132, because it is identity (A-033's first sentence) and
   needs the function; R-132 only reads the registration.

Added 2026-12-02 by day (`limen-rebuild-64`), when the ticket became `active` (protocol step 2); settled by the session
under D-183 and D-186 (technical, no taste):
3. The function lives in R-050's registration module `src/runtime/coordinator-registration.ts`, beside
   `liveRegistration`, which it reads (T-25: one module of the registration), and its table joins that module's test
   `test/runtime/coordinator-registration.test.ts`; a new `test/integrations/coordinator-registration.test.ts` would
   repeat that test's basename, which `test/structure.test.ts` refuses (D-189's rule). The GitHub modules import it
   from there.
4. The facts' places at `b393e36` (R-050, R-055, R-060, R-125, R-130 and R-136 moved them; what they say holds):
   `insideCoordinator` `src/integrations/github-claims.ts:120-125`, `connectDoorbell` `:704-706`,
   `ensureGithubCoordinator` `:91`; `spawnerLine` is `src/job/creation.ts:32-37` (R-136 moved it from
   `publication.ts`); `LIMEN_COORDINATOR`'s registry entry `src/config.ts:152` and the start tool's value of it
   `src/config.ts:544` (R-050's table of the coordinator's environment, which Change 3 removes), with the comment at
   `:369`; `leadSession` `src/job/group-cabinet.ts:183`; the process's cgroup is read in `src/platform/linux.ts:400`;
   job scopes are `JOB_SCOPE_PREFIX` (`src/runtime/launcher.ts:72`); `writeCoordinatorRefusal`
   `src/integrations/coordinator-refusals.ts:45`; the registration's fields are `root`, `pid` (the start tool's
   process, the parent of the coordinator's scope), `born`, `bootId`, `startedAt` and `pane`. The texts that name the
   variable at `HEAD`, all within AC-8's paths: `src/job/spawning.ts:813`, `src/job/group-control.ts:165`, `:269`,
   `bin/limen-group-fixture.mjs:82`, `docs/seat/README.md:37`, `:39`, `docs/seat/agent-setup.md:202`,
   `docs/setup.md:163`, `docs/jobs.md:238`, `docs/remote.md:143`, `docs/groups.md:29` and `docs/commands.md:196`.
5. `docs/seat/coordinator-handoff.ts` keeps its `LIMEN_COORDINATOR` check: since R-050 the start tool runs Pi with
   `--no-extensions` and its own hook list, so the account's copy of that extension loads in no coordinator, and R-052
   removes the file (A-009, R-052 `ticket.md` → Change); AC-8 leaves it out.
6. `test/seat/coordinator.test.ts` sets `LIMEN_COORDINATOR` among the hostile names the start tool must not pass on;
   it stays, as R-130 Decision 4 kept `LIMEN_PACKAGE` there.
7. Review round 1 (`review.md`), the findings to fix (2026-12-02, `limen-rebuild-64`):
   F1: one owner of "the calling process is in a job's scope" (T-25): a function beside `jobOfScope` that both
   `registeredCoordinator` and the sweep's `SWEEP_IN_JOB` check call, in place of the two copies.
   F2: spawn and continue compute the spawner line in their validate step, before any write, so a damaged registration
   refuses with `BAD_DATA` having written nothing (T-38); a test that fails before the fix.
   F3: the old-binding test of `test/cli/github.test.ts` split into one test per mechanism: `github status` reads an
   old binding with a pane; `github connect` writes it again without one (T-29 (3)).
   F4: `addCoordinatorSession` refuses a session id that is no `SESSION_ID` before it takes the lock, with a test.
