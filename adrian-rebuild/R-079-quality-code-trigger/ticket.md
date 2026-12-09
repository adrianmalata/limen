<!-- PL: Ticket R-079 (G1.13, A-071): przebieg jakości jako moduł wyzwalany kodem. Krok sweepa seata liczy
lądowania od najnowszego pliku `spec/quality/*.md` i po N (klucz `qualityLandings` w `limits.json`, domyślnie 10 z
rejestru limitów, bez pytania w `limen init`) zostawia koordynatorowi budzik projektu `quality`; polecenie
`limen quality start` uruchamia przebieg z zadaniem zbudowanym przez kod. Nazwy z arkusza wariantów czekają na
odpowiedź Adriana; pozostałe decyzje techniczne rozstrzygnięte według D-183. Stan: szkic, jeszcze nie ready. -->

# R-079 The quality pass is a module triggered by code

## Problem

G1.13 (gate 2, `audit.md` → G1): "module, off by default; when on, triggered **by code** after N landings since the
last findings file (N in `limits.json`, asked at `limen init`, default 10) and by `limen quality`; the prose trigger
goes". A-071 (low, determinism, non-compliant): "The quality-pass trigger (ten landings) is prose-only although it is
countable"; its Decision: "fix (via G1.13)". D-214, R-153 1 (b): "`limen init` asks nothing and writes `limits.json`
and `routes.json` with its proposals" (this amends G1.13's "asked at `limen init`"); `src/project/setup.ts` says of
the proposed routes: "the gate command, the round limit and quality's N belong to the tickets that add them (D-214
(2))". T-18 (Structure): "Everything about another or a wider object is a group", and G1.11's research command is
`limen research submit "<question>"`. T-10: every checkable limit is enforced where the artefact is made, its value
from the registry of limits (`src/limit-registry.ts`). The note of R-152 in `## Tickets`: "`templates/modules/quality/
manual.md` still says "using the board's quality choice", while the quality […]". D-142 V-10 (a): the passage marked
`removed by R-079 (G1.13)` is removed by this ticket.

Facts at `154e9d4b`:
1. The trigger is prose: `templates/modules/quality/manual.md` ("After ten proven landings since the last findings
   file under `spec/quality/` […] or when the owner asks, start one unprompted with `--role quality --detached`, using
   the board's quality choice"), marked `removed by R-079 (G1.13)`. `--role` and the board's quality choice no longer
   exist: `limen spawn quality "<task>"` starts a module role's job with the task the coordinator writes
   (`src/registry.ts`, `SPAWN`).
2. `src/project/modules.ts`: "`research` and `quality` have no command yet (R-078, R-079)". The role exists
   (`src/runtime/roles.ts`, `quality`, module `quality`, writes) and so does its route key (`src/project/routes.ts`,
   `ROUTE_ROLES`); `limen init` writes no quality route (`PROPOSED_ROUTES`).
3. The limits file's keys and validators are `LIMITS` in `src/project/limits.ts`; a count is read with
   `limitCount(<key>, <registry default>, root)`; each owner key has its registry entry with `ownerKey`
   (`src/limit-registry.ts`, e.g. `review-rounds` → `maxReviewRounds`). `PROPOSED_LIMITS` writes `maxJobs` and the
   modules only.
4. A project's wake is `leaveProjectWake(root, kind, key)` (`src/project/project-wake.ts`): one folder per kind and
   key, left once; its header is computed by the coordinator's hook at delivery from the table `KINDS`, and a kind's
   `header` returning undefined marks it `gone`. The kinds are `hold`, `check` and `escalation`, each left by a step of
   the seat sweep (`src/runtime/sweeping.ts`).
5. A landing's closing commit is read by `landedJobOf(subject)` (a land's, `Close <codes>: landed by <id>`) and
   `ticketDoneCodes(subject)` (`limen ticket done`'s), both in `src/spec/lanes.ts`.

## Change

1. The limit. `src/limit-registry.ts` gains `quality-landings`: value 10, unit landings, enforced at the quality step
   (Change 3), reason "the seat sweep leaves the coordinator a quality wake once this many landings follow the newest
   findings file", source G1.13, `ownerKey: "qualityLandings"`, its test in `test/runtime/quality-step.test.ts`.
   `src/project/limits.ts`: `LIMITS` gains `qualityLandings`, an integer of at least 1, read with `limitCount`; the
   comment names it with R-079. `PROPOSED_LIMITS` stays (D-214: init writes no optional field); the comment of
   `PROPOSED_ROUTES` in `src/project/setup.ts` drops quality's N.
2. The window. A new module `src/project/quality-window.ts` reads, from the history of `refs/heads/main` of the
   project at `root`, the newest commit that added a file under `spec/quality/` (its path) and every closing commit
   after it, oldest first, a land's or `ticket done`'s by Fact 5, with the ticket codes each closed; with no findings
   file, every closing commit of that history (Decisions 2, 3).
3. The step. A new module `src/runtime/quality-step.ts`: once per sweep and project with the `quality` module on,
   when the window holds at least `qualityLandings` closing commits, it leaves the project's wake of kind `quality`
   keyed by the window's first closing commit (Decision 4); off, or below the limit, it does nothing. The sweep
   (`src/runtime/sweeping.ts`) runs it after the escalation step, as one more `step`, so its failure is named with the
   others.
4. The wake. `src/project/project-wake.ts`: `KINDS` gains `quality` (key `COMMIT`), whose header the hook computes from
   the window at delivery (Decision 5) in the two sentences of Decision 79.3, with the count, the findings file's path
   (or "the project's first landing" when there is none) and the limit; it is undefined, so the wake is `gone`, when the
   module is off, the window's first closing commit is no longer the key, or the count is below the limit.
5. The command `limen quality start` (Decision 79.2). `src/registry.ts`: a group `quality` (`module: true`, so it
   refuses `MODULE_OFF` while the module is off) with one change command `start`, no arguments. A new module
   `src/commands/quality.ts` reads the window and refuses `NOTHING_LANDED` when it holds no closing commit (Decision
   6); otherwise it starts the job as `limen spawn quality "<task>"` does, through the same spawn code, with the task
   built from the window as fact lines (Decision 7): `Since: <path | the project's first landing>`, `Landings: <n>,
   <first sha12>..<last sha12>`, `Tickets: <codes, oldest first>`. `src/project/modules.ts`: the comment names only
   research as having no command.
6. Template (D-142 V-10 (a)): `templates/modules/quality/manual.md` becomes, whole:
   ```
   <!-- source: G1.13, A-071 -->
   **Quality pass.** When Limen's quality wake arrives, or when the owner asks, run `limen quality start`: it starts the pass with the landed work as its task, beside other work, and gates no land. The job writes one findings file under `spec/quality/` and changes nothing else. Turn its findings into planned tickets or one small slice; the quality job does not.
   ```
7. Docs: `docs/setup.md` (the limits file's `qualityLandings`, optional, 10 when the file sets none; the registry
   table if it is generated from the registry), `docs/commands.md` (`limen quality start`, its refusals and the wake),
   `docs/jobs.md` where it lists the project wakes.
8. Tests, failing at `HEAD` where they check new behaviour (T-28 (4)):
   - `test/runtime/quality-step.test.ts` (created): on a fixture repository with the module on, nine closing commits
     after a findings file leave no wake and ten leave one, keyed by the first; an eleventh leaves no second wake; a new
     findings file starts a new window; with the module off, no wake; `qualityLandings` 3 in the limits file leaves the
     wake at three; `ticket done`'s closes count as a land's do.
   - `test/cli/quality.test.ts` (created): `limen quality start` refuses `MODULE_OFF` with the module off and
     `NOTHING_LANDED` with an empty window; with closing commits, it starts a quality job whose task holds the three
     fact lines (on the fake engine).
   - `test/project/project-wake.test.ts`: the `quality` header names the count, the findings file and the limit, and is
     `gone` after a new findings file lands and when the module is off.
   - `test/project/limits.test.ts`: `qualityLandings` reads an integer of at least 1 and ignores another value with its
     typed reason.

## Out of scope

- The quality role's own prompt (`templates/quality.md`) and its route in `limen init`.
- The research module and its command: R-078.

## Acceptance

- AC-1: `node --test test/runtime/quality-step.test.ts` → exit 0.
- AC-2: `node --test test/cli/quality.test.ts` → exit 0.
- AC-3: `node --test test/project/project-wake.test.ts` → exit 0.
- AC-4: `node --test test/project/limits.test.ts` → exit 0.
- AC-5: `node --test test/limit-registry.test.ts` → exit 0.
- AC-6: `node --test test/registry.test.ts` → exit 0.
- AC-7: `node --test test/templates.test.ts` → exit 0.
- AC-8: `npx tsc --noEmit` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/project src/runtime/quality-step.ts src/runtime/sweeping.ts src/commands/quality.ts src/registry.ts src/limit-registry.ts test/runtime/quality-step.test.ts test/cli/quality.test.ts test/project` → exit 0.
- AC-10: `git grep -n "removed by R-079" -- templates` → exit 1.
- AC-11: `git grep -n "R-078, R-079" -- src/project/modules.ts` → exit 1.
- AC-12 (judgment): the trigger is code only: no template or doc of this ticket's scope tells the coordinator to count
  landings itself.

## Migration

None: `qualityLandings` is optional and a limits file without it reads as before (10); the new wake kind and command
add to the formats, and no file on disk changes.

## Risk

- A wake for a project whose owner has no quality route: the spawn then refuses as for any role without a route, and
  its refusal names the routes file.
- The count reads `refs/heads/main`'s history once a sweep per project with the module on; the module is off on every
  project.

## Rollback

`git revert $(git log --format=%H --grep='^R-079:' adrian-rebuild)`.

## Decisions

Adrian's answers to the variants sheet (sent 2026-12-09; PENDING, the ticket is not `ready` until they are here):
- 79.1 recommended (a): the limits key is `qualityLandings`.
- 79.2 recommended (a): the command is `limen quality start`, a group with one verb, by T-18's structure.
- 79.3 recommended (a): the wake's header is two sentences: `Limen counted <n> landings since <path>, the quality
  limit of .agents/limen/limits.json.` and `Run limen quality start to start a quality pass; it runs beside other work
  and gates no land.`

Settled on 2026-12-09 by `limen-rebuild-101` while writing this ticket, under D-183, each Adrian's to overturn:
1. The size is M, not S: a limit, a window reader, a sweep step, a wake kind, a command and a template.
2. The trigger is a step of the seat sweep, as the other project wakes are, not land: a land stays one operation, and
   the count reads one history.
3. A landing is a closing commit of `refs/heads/main`, a land's or `ticket done`'s; the window starts after the newest
   commit that added a file under `spec/quality/`.
4. The wake's key is the window's first closing commit, so a window leaves one wake whatever lands after the limit.
5. The header is computed at delivery from the window, as `hold`'s and `escalation`'s are, so a stale wake is `gone`.
6. `limen quality start` refuses only `NOTHING_LANDED` beyond the module switch; one job at a time is `maxJobs`'s.
7. The task is fact lines, as R-065 65.1 (a) chose for the generated `outcome.md` (D-214).
