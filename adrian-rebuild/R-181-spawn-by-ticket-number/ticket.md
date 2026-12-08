<!-- PL: Ticket R-181 (T-07, A-073; D-238 (2)): koordynator pisze zadanie joba ręcznie, z wskaźnikiem `Ticket:` w
tekście, a spawn przyjmuje zadanie bez ticketu albo z kilkoma. Zmiana: `limen spawn <role> <FNNN>` dla ról worker i
reviewer, ticket z `planned/` przenoszony operacją `ticket start`, dokładnie jeden ticket na job, wolny tekst zadania i
`--task-file` odrzucane dla tych ról (exit 2 z `next`), `--note` do 120 słów (przeniesione z R-182), a ticket joba
czytany z rekordu, nie z tekstu zadania. Stan: zrobiony w nocy 7/8.12 (delegated; bramka padła raz na teście, który
nie czekał na blokadę przebiegu kryteriów, poprawione przez świeżego implementera). -->

# R-181 A ticket's job is spawned by its number

## Problem

T-07, quoted from `taste.md`: "Code builds a job's task from a fixed template: the ticket's Outcome, Scope and Out of
scope sections from the base commit on `main`, the criteria from the record verbatim (A-031, A-044), the owner's
decisions for the ticket (A-034), and the prior-findings path for a repair (A-035). The coordinator gives only an
optional `--seam <path>` (code checks that it exists at the base commit) and an optional `--note` with a hard limit of
120 words, inserted as a section "Lead from the coordinator (a lead, not a fact)"."

A-073's Decision, quoted from `audit.md`: "fix — Worker and repair spawns require exactly one `Ticket:` pointer; every
`spec/…` path named in the task must exist at the base commit, or the spawn refuses with the path and the base. Limen
supplies the prior-findings path itself (A-035)." R-063 Decision 4: "A-073's 'exactly one' for worker and repair
spawns, which also refuses none, stays R-067's"; R-065: "Spawn moving a `planned/` ticket and requiring `Ticket:`:
R-067".

`plan.md` → `## Stages`, the stage 7 row: "`limen spawn <role> <FNNN>` (`FNNN`: the ticket's number) builds the task
and the label (`--label` and free task text refuse)." D-238 (2): "R-181 (M) "A ticket's job is spawned by its number":
`limen spawn <role> <FNNN>` (the stage 7 table), a `planned/` ticket moved by the ticket-move operation, exactly one
ticket for a worker and a repair (A-073, R-063 Decision 4), free task text refused for the ticket roles, and the
record's `ticket` read where the task's `Ticket:` pointer is read now (R-068's check, the job cue)." D-238 (3) gives the
task's template to R-182, and (4) the findings path of a repair and a re-review to R-183.

Facts at `d982cc3a` (`adrian-rebuild/evidence/inventories/R-067.md` → 2, read again at this commit):
1. `limen spawn` (`src/registry.ts`, the `spawn` entry): the positional `task` (free text, `dropsDashes`), `--task-file`
   in its place, `--role <role>` (`templates/<role>.md`), `--review` (a reviewer that reads `--branch`), `--branch`,
   `--base` and `--head` (a review's range), `--repo`, `--prepare`, `--priority`; `--label` is removed already (R-067,
   `LABEL_REMOVED`, exit 2). Its example: `limen spawn "Implement F012. Ticket: spec/features/active/F012-demo/ticket.md"`.
2. The task's ticket: `taskTicket` (`src/job/criteria.ts`) reads the task's `Ticket:` pointers through
   `ticketPointers` (`src/project/planning.ts`) and refuses two (`SEVERAL_TICKETS`); a task with none records no
   criteria and is not refused (R-063 Decision 5); `assertTicketsAtBase` (`src/job/spawning.ts`) checks each pointer
   under `spec/` at the base commit; `taskCriteria` takes a worker's criteria from the published copy and a reviewer's
   from the reviewed job (`reviewCriteria`, found on `--branch`).
3. A repair today is a worker spawn on the reviewed branch, which takes over the finished job's unlanded work
   (`takeover` in `src/job/spawning.ts`, beside the `UNLANDED_WORK` refusal), or a `limen continue` of that job
   (`templates/manual.md`, "Default loop" step 6).
4. Spawn never moves a ticket: `startOperation` (`src/spec/ticket-moves.ts`) is `limen ticket start`'s, a Limen commit
   on `main` with its trailer.
5. The job cue's `Ticket:` line reads the first pointer of the job's `task.md` (`jobTicket`, `hook/communication.ts`);
   `limen ask` of a job takes the job's ticket from its record (`ASK_TICKET`, `src/owner/question-changes.ts`).
6. Jobs with no ticket spawn through their own code, not through the CLI's task words: GitHub claims
   (`src/integrations/github-claims.ts`), group teams (`src/job/group-rounds.ts`), the sweep's quota resume
   (`src/runtime/resuming.ts`); the module roles `researcher`, `judge` and `quality` take a task (stage 8 tickets
   R-077–R-079).
7. Tests: `spawnJob` (`test/plant.ts`) runs `limen spawn <flags> <task>` with free task text in about 205 calls; the fake
   engine (`test/fake-engine.mjs`) runs the task text as its script, line by line, and ignores a line whose first word
   is none of its script words.

Rules: z. 14, z. 21 (a deterministic input is a script's job), T-07, T-18 (an old CLI form exits 2 and names the new
one in `next`), T-19, A-073.

## Change

1. Tests first, failing at `d982cc3a`:
   - `test/cli/spawn.test.ts`: `limen spawn worker F012` with F012 in `active/` starts a job whose record's `ticket` is
     F012's path and whose criteria are F012's; with F012 in `planned/` it first moves F012 to `active/` by the commit
     `limen ticket start` makes (its trailer), then starts the job; a number with no open ticket exits 1
     (`NO_TICKET`), two numbers or a number and free text exit 2; `limen spawn worker "<free text>"` and
     `--task-file` with a ticket role exit 2 (`TICKET_ROLE_TASK`), its `next` naming `limen spawn worker <FNNN>`;
     `--role` and `--review` exit 2, their `next` naming `limen spawn <role> <FNNN>`; `limen spawn reviewer F012` reviews
     the branch and tip of F012's newest finished writing job with unlanded work, as `--review --branch` did, and with
     none exits 1 (`NO_CANDIDATE`); `limen spawn worker F012` while F012's finished job holds unlanded work works on
     that job's branch, taking it over (a repair); `--note` of 1 to 120 words stands in the task under "Lead from the
     coordinator (a lead, not a fact)", and 0 or 121 words exit 1 (`BAD_NOTE`); a module role keeps its task words.
   - `test/hook/communication.test.ts`: the job cue's `Ticket:` line comes from the job's record, so a task with no
     pointer still gets it, and a job with no ticket gets none.
   - `test/cli/old-names.test.ts` or the registry's tests: the removed flags' `next`.
2. `src/registry.ts`, the `spawn` entry: the positional `role` first, then `FNNN` for the ticket roles `worker` and
   `reviewer`, or the task words for a role that takes a task (fact 6); `--role` and `--review` removed (exit 2, `next`
   the new form); `--note <text>` (T-07's 120 words: the `note-words` entry of `src/limit-registry.ts`, land's already, which
   gains spawn's `enforcedAt` and test); the summary and the example `limen spawn worker F012`. Every `next` and message
   in `src/` that names `limen spawn --review`, `--role` or a spawn's task words names the new form (R-071's refusals
   among them).
3. `src/job/spawning.ts`: a ticket role's spawn resolves the number to its one open ticket, moves a `planned/` ticket
   through `startOperation` before the job exists (one operation's validate holds both, T-38), writes the task as the
   pointer `Ticket: <path>` and the note's section (R-182 builds the full template around them), and records `ticket`
   from the number, never from task text; a reviewer's candidate and a repair's branch come from the ticket's newest
   finished writing job with unlanded work (Decision (2)); `taskTicket`'s reading of free text and `SEVERAL_TICKETS`
   remain only for the roles that take a task, if any reader needs them. `src/spec/ticket-moves.ts`: its header
   comment, which says `startOperation` is the move "which R-067's spawn takes", names this spawn (the note of
   `## Tickets` → "Notes of R-067").
4. `hook/communication.ts`: `jobTicket` reads the job's record's `ticket`, not `task.md`.
5. `test/plant.ts`: `spawnJob` keeps its call form; for a ticket role it writes a ticket into the plant once (or
   reuses the test's), spawns `<role> <FNNN>` and passes the script by `--note`, so the fake engine runs it; tests that
   assert a task's words read the new task.
6. `templates/manual.md`, "Default loop" steps 2 and 5, and `templates/worker.md`, `templates/reviewer.md` where they
   show a spawn: the command form `limen spawn worker FNNN` and `limen spawn reviewer FNNN`; the passages marked
   `removed by R-182 (T-07)` stay for R-182; the context message stays within its budget (T-09).
7. `docs/commands.md` (`limen spawn`), `docs/jobs.md` (how a job gets its ticket), `docs/setup.md` where it shows a
   spawn.

## Out of scope

- The task's fixed template (Outcome, Scope, Out of scope, criteria with A-044's sentence, `--seam`) and T-07's golden
  test: R-182. The findings path in a repair's and a re-review's task: R-183.
- The label (R-067, done) and land's reading of a job's tickets (R-071).
- The module roles' own forms: R-077–R-079.

## Acceptance

- AC-1: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts` → exit 0.
- AC-3: `node --test test/cli/old-names.test.ts` → exit 0.
- AC-4: `node --test test/job/spawning.test.ts` → exit 0.
- AC-5: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-181.fails
  test/cli/spawn.test.ts test/hook/communication.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-181.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings src/registry.ts src/job/spawning.ts src/job/criteria.ts
  src/limit-registry.ts hook/communication.ts test/plant.ts test/cli/spawn.test.ts test/hook/communication.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): a ticket job's ticket comes from its number and its record, never from task text; a worker and a
  repair have exactly one ticket; the old forms refuse with the new form in `next`; no production path exists only for
  tests.

## Migration

The old CLI forms (`limen spawn "<task>"` for a worker, `--role`, `--review`, `--task-file` for a ticket role) exit 2
with the new form in `next`, tested on the plant (T-18). Records are unchanged: `ticket` is the field R-063 added.

## Risk

- A fake script over 120 words no longer fits `--note`: the plant then writes it as a fixture file the test names in
  the note, or the test is about a role that takes a task; the implementer counts the scripts first.
- The coordinator's sessions on the seat use the old form until the tag is deployed with the manual's new words; the
  refusal's `next` names the form, so a session recovers in one call.

## Rollback

`git revert $(git log --format=%H --grep='^R-181:' adrian-rebuild)`; no format on disk changes.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-92` under D-183, how a decided fix is built, Adrian's to overturn; the
  inventory's "Not settled" points 4–7 of `evidence/inventories/R-067.md`):
  (1) The form is `limen spawn <role> <FNNN>` for the ticket roles `worker` and `reviewer` (the stage 7 row), with the
  role the first positional word for every role, so a role that takes a task reads `limen spawn <role> "<task>"`;
  `--role` and `--review` exit 2 with that form in `next` (T-18).
  (2) A reviewer's candidate is the branch and tip of the ticket's newest finished writing job with unlanded work, as
  `--review --branch` resolved them (`--base` and `--head` stay); a worker spawned while such a job exists works on its
  branch and takes it over, which is today's repair (fact 3), so R-069 counts it and R-183 adds its findings path; a
  repair by `limen continue` stays (T-05 3a).
  (3) The role words of the label are R-067's, done; no new role word or front-matter key is added.
  (4) Jobs with no ticket keep their paths (fact 6): GitHub claims, group teams and the quota resume spawn through their
  own code, and the module roles keep their task words until their stage 8 tickets.
  (5) Free task text and `--task-file` refuse for the ticket roles with exit 2 and the form in `next`; the coordinator's
  lead is `--note`, which T-07 bounds to 120 words. `--note` moves here from R-182 (D-238 (3)), since without it a ticket
  job could take no lead before R-182's template, and the tests' fake engine, which runs the task as its script (fact
  7), takes its script through it; R-182 keeps its place in the template ("Lead from the coordinator (a lead, not a
  fact)"), which R-181 already writes as the note's heading.
- 2026-12-08, the main session's gate after the first implementer's `DONE` (protocol step 4; the night run):
  `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-181.gate` → exit 1, 3462 tests, 3461 pass,
  1 fail: `test/cli/land-refusals.test.ts` "BAD_NOTE: land --note of more than 120 words exits 1 before its merge,
  counts them, and leaves the snapshot identical": status, outcome and text as expected, but the snapshot taken before
  the land holds `.limen/jobs/<the worker>/.lock` and the one after it does not. The change makes every plant worker a
  job of F001, so its end starts a criteria run whose lock clears while the test runs (the first implementer's open
  point: "Tests that compare snapshots after a finished job now wait for that run's lock to clear first"); this test
  takes its snapshot right after `done(…)` without that wait. Fix: the test waits as the others do (or through
  `landable`, as the test above it), and every other test that snapshots after `done(…)` is checked for the same wait;
  no change of the land's code.
