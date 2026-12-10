<!-- PL: Ticket R-203 (etap 8, pierwsza część podziału R-077 według D-254 (1)): `limen land` odmawia joba, którego
rekord nazywa grupę (`LAND_IN_GROUP`), z każdej powłoki, także lidera, bo praca grupy ląduje tylko przez grupę. Każdy
strażnik grup oparty na zmiennej środowiskowej albo nazwie narzędzia dostaje komentarz, że chroni przed pomyłką, a nie
jest granicą, i nazywa warunek stanu, który odmawia bez zmiennej (albo mówi, że takiego nie ma, co G2 akceptuje). Testy
z usuniętą zmienną: land po rekordzie (pada przed zmianą), sloty `maxJobs` i rejestracja haka lidera. Stan: napisany
10.12, aktywny. -->

# R-203 A group's job lands only through its group: land refuses a member by its record, and the environment checks are mistake guards

## Problem

- A-029 (`audit.md`, Decision, quoted): "fix — Guards keyed on environment variables or tool names are documented in
  code and `docs/groups.md` as mistake guards, not boundaries. Real limits are state conditions: `land` refuses a job
  with group membership in its record (group work lands through `limen group land`, see A-045), the keeper refuses
  while a member runs, the helper allowance is a sub-limit of `maxJobs`. A test per guard removes the variable and
  checks that the state condition still refuses. […] `accepted-risk` (G2): a process deliberately moved to another
  cgroup." The finding's scenario: "A group member that strips one variable from a child process, or starts an agent
  through Bash, can land, start keepers, steer other teams or launch helpers beyond its allowance."
- The scope and sweep parts of that Decision are done (R-026, R-050, R-060, R-148, R-150); the keeper is cut (R-165,
  `adrian-rebuild/R-165-board-check-keeper-cut/ticket.md:112`), so "the keeper refuses while a member runs" is moot.
- D-254 (1) (plan, settled under D-183): "R-203 (S) land refuses a group's job by its record, the environment checks
  kept as mistake guards (A-029)". D-254 (2): "The prompt texts and refusal texts are R-077's sheet and each part's
  `ticket.md`."
- D-121: a text says only what is true at its commit.
- Facts at `bd42110d` (the inventory `evidence/inventories/R-077.md` §1.4, checked again by `git grep` at HEAD):
  1. `src/job/landing.ts:237-238`, in `landOperation`'s validate, before the job is resolved:
     `if (transport("LIMEN_GROUP_ID")) { throw refused("LAND_IN_GROUP", "group members cannot land; the owner-facing
     lead owns landing"); }`. No check reads the record's `group`: `mergeChecks` (`:363`) starts with `JOB_NOT_DONE`.
     The record's `group` is `string | null` (`src/job/record.ts:354`), written once at creation
     (`src/job/creation.ts:186`). `ownsLandedWork` (`:977`) already leaves a record with a group out of the close's
     `landed` markers.
  2. The other guards keyed on the environment or a tool name:
     - `GROUP_LEAD_ONLY` at group start, `src/job/group-control.ts:166-171` (`LIMEN_GROUP_ID` or `LIMEN_JOB === "1"`);
       the start then needs a live lead (`liveGroupLead`, `:283-300`: `GROUP_NO_LEAD` without a declared or registered
       session, `GROUP_LEAD_HOOK` when `.limen/group-leads/<session>` names no live process refreshed in 30 s).
     - `GROUP_LEAD_ONLY` of `leadGroup`, `src/job/group-control.ts:532-541`, through `selectedGroup` and
       `groupIdentity` (`src/job/group-cabinet.ts:148-180`), which reads `LIMEN_JOB_ID`, `LIMEN_GROUP_ID`,
       `LIMEN_TEAM_ID` and `LIMEN_CONTEXT_ROOT`; without them a caller that names a group is its lead when
       `leadSession` (`:184`, `PI_SESSION_ID` or a registered ancestor) equals the run's `lead` (`GROUP_OTHER_LEAD`
       otherwise).
     - `GROUP_WAIT_MEMBERS_ONLY`, `src/commands/group-wait.ts:84-92` (`LIMEN_GROUP_ID`); `docs/groups.md:67` already
       calls it a guard against mistakes.
     - `JOB_OTHER_TEAM`, `src/job/reference.ts:63-73` (`LIMEN_GROUP_ID`, `LIMEN_TEAM_ID`).
     - `GROUP_WORKER_SPAWN`, `src/job/spawning.ts:788-790` (`groupIdentity`). Every job of the project whose state is
       starting or running holds a slot of `maxJobs` (`src/job/job-slots.ts`, `holdJobSlots`), a group's jobs
       included, and every start asks that check.
     - `GROUP_NOT_ALLOWED`, `src/job/continuation.ts:563-583` (`groupIdentity`).
     - The `task` tool block of `hook/group-peer.ts:107-119` (`LIMEN_GROUP_ID` in Pi's process and the tool name).
     - `JOB_IN_GROUP` (`src/job/abandoning.ts:135-139`) reads the record's standing: a state condition already.
  3. Tests: `test/cli/land-refusals.test.ts:124-132` sets `LIMEN_GROUP_ID: "g1"`; `test/cli/group.test.ts:330`
     (`GROUP_NO_LEAD`) runs with no group variable and no lead; no test is named `GROUP_LEAD_HOOK: …`, which
     `WITHOUT_CODE_TEST` lists (`test/registry.test.ts:680`), and a new `CODE: …` test of a change command compares
     the shared snapshot (`WITHOUT_SNAPSHOT`, T-38 Check, `test/registry.test.ts:721`).
  4. `docs/groups.md:53` ("They cannot stop, steer, continue, watch, or land another team's job. This is process
     isolation, not a hostile-code sandbox.") and `:101` ("The lead lands a group's result through `limen group land`,
     a command that is not built yet; until it is, the group module stays off in every project, so no group runs.
     Members cannot land.") say nothing of the record; `docs/commands.md:349` lists "a group member
     (`LAND_IN_GROUP`)".

## Change

1. **Land by the record** (`src/job/landing.ts`): the first check of `mergeChecks`, before `JOB_NOT_DONE`, refuses a
   job whose record names a group with `LAND_IN_GROUP`, exit 1, `next` null, the message of Decision 2, from any shell,
   the lead's included. It is a merge check, so a land that recorded its merge does not make it again (as
   `docs/commands.md:349` says of every merge check). The environment check of validate stays where it is, before the
   job is resolved, with its message.
2. **One comment per guard** of Problem, fact 2, and at the environment check of `landing.ts`: each holds the words
   `a mistake guard, not a boundary (A-029)` and names the state condition that refuses without the variable, or says
   that none does and that one account's processes can reach each other's files and variables, which G2 accepts.
   Files: `src/job/landing.ts`, `src/job/group-control.ts` (both guards), `src/commands/group-wait.ts`,
   `src/job/reference.ts`, `src/job/spawning.ts`, `src/job/continuation.ts`, `hook/group-peer.ts` and
   `src/job/group-cabinet.ts` (`groupIdentity`, the source of the environment-keyed identity). No guard's behaviour
   changes.
3. **Tests**, each named `CODE: …` and comparing the shared snapshot before and after:
   - `test/cli/land-refusals.test.ts`: a land, from a shell with no group variable, of a done job whose record names a
     group refuses `LAND_IN_GROUP` with `next` null, names the group, and leaves the snapshot identical. It fails
     before Change 1.
   - `test/cli/spawn.test.ts`: with `maxJobs` 1 and a running job whose record names a group and a team, a spawn from
     a shell with no group variable (a worker that dropped it) refuses `MAX_JOBS`, naming that job as the slot's
     holder, and leaves the snapshot identical: the allowance is a part of `maxJobs`.
   - `test/cli/group.test.ts`: a group start from a shell with no `LIMEN_JOB` and no group variable that declares a
     well-formed session of its own (`PI_SESSION_ID`) with no registration under
     `.limen/group-leads` refuses `GROUP_LEAD_HOOK` and leaves the snapshot identical. `GROUP_LEAD_HOOK` leaves
     `WITHOUT_CODE_TEST` in `test/registry.test.ts`.
   The last two pass before the change: they hold conditions the code holds already (A-029: "the state condition
   still refuses").
4. **Docs**: `docs/groups.md` says once, in `## How it works`, which checks read the job's environment or a tool name
   and that they guard against mistakes, not a boundary, and names the state conditions that hold without them (the
   record's group at land, the job slots of `maxJobs`, the lead's live registration at group start, the record's
   standing at abandon) and those that have none (G2); `:53` and `:101` say that land refuses a job whose record
   names a group, from any shell; `docs/commands.md:349` names that refusal by the record and by a member's shell.

## Out of scope

- `limen group land` and a `next` that names it on the record's refusal: R-205.
- The lead hook, `GROUP_NO_LEAD`, `GROUP_LEAD_HOOK` and the 30 s heartbeat, which the registered coordinator replaces:
  R-206. `limen group wait`: R-207.
- A state condition for `JOB_OTHER_TEAM`, `GROUP_NOT_ALLOWED`, `GROUP_LEAD_ONLY` of `leadGroup` or the `task` block:
  A-029 names none, and one account's processes reach each other's files (G2).
- Any change of a guard's behaviour or message other than Change 1's new refusal.

## Acceptance

- AC-1: `node --test test/cli/land-refusals.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/cli/group.test.ts test/registry.test.ts` → exit 0.
- AC-4: `node --test test/job/reference.test.ts test/hook/group-peer.test.ts test/cli/continue.test.ts test/cli/abandon.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/job/landing.ts src/job/group-control.ts src/commands/group-wait.ts src/job/reference.ts src/job/spawning.ts src/job/continuation.ts hook/group-peer.ts src/job/group-cabinet.ts test/cli/land-refusals.test.ts test/cli/spawn.test.ts test/cli/group.test.ts test/registry.test.ts` → exit 0.
- AC-7: `git grep -c "a mistake guard, not a boundary (A-029)" -- src/job/landing.ts src/job/group-control.ts src/commands/group-wait.ts src/job/reference.ts src/job/spawning.ts src/job/continuation.ts hook/group-peer.ts src/job/group-cabinet.ts` → exit 0, one line per file, 8 lines, `src/job/group-control.ts` with 2 (exit 1 at `bd42110d`).
- AC-8: `git grep -n "mistake guard" -- docs/groups.md` → exit 0, a line of `## How it works` among the matches (exit 1 at
  `bd42110d`).
- AC-9 (judgment): each comment of Change 2 names a state condition that the code holds, or says none holds; the
  docs name the same conditions, and no text says `limen group land` exists.

## Migration

None: no format on disk changes. A record that names a group, written by any Limen since groups existed, is read as
it is.

## Risk

- An unlanded job of an old group in a seat project can no longer be landed with `limen land` by the lead; its work
  stays on its branch, and `limen abandon` keeps it once the group is closed. The module is off in every project
  (`docs/groups.md:101`); whether a seat project holds `.limen/groups/` is not known (the inventory's open point 1).

## Rollback

`git revert $(git log --format=%H --grep='^R-203:' adrian-rebuild)`; no migration to reverse.

## Decisions

Settled by `limen-rebuild-105` under D-183 and D-186, each Adrian's to overturn (2026-12-10):
1. The record's check is the first merge check, so it comes before `JOB_NOT_DONE`, and a land that recorded its merge
   skips it with the other merge checks; the environment check stays before the job is resolved, so the existing test
   (`test/cli/land-refusals.test.ts:124`) keeps its "before it resolves the job".
2. Its message: `job <id> belongs to group <group>; a member's job never lands on its own, only its group's result
   does`, with `next` null until R-205 builds `limen group land` (T-37: no command that does not exist).
3. A test per guard where a state condition exists (Change 3): land's record, the job slots, the lead's live
   registration; `JOB_IN_GROUP` reads the record already and keeps its test (`test/cli/abandon.test.ts:479`). The
   guards with no state condition get only their comment (Out of scope).
4. The gate's failure of a test this ticket does not touch (D-256, 2026-12-10): the first gate
   (`node_modules/.rebuild-review/R-203.gate`, 3849 of 3850) failed "a queued job's timeout counts from its engine's
   start, so a job that waited longer than it in the queue runs for the whole timeout" (`test/runtime/wrapper.test.ts`)
   with the job failed, kind `internal`, before its queue started it. 10 runs of `node --test
   test/runtime/wrapper.test.ts` alone on this ticket's tree passed 10 of 10 (38 of 38 each, 84–113 s). Finding A-112,
   fix ticket R-212. The gate runs once more; a failure of this test in it goes to Adrian (z. 1).
