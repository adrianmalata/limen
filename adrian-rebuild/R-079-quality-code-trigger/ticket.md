<!-- PL: Ticket R-079 (G1.13, A-071): przebieg jakości jako moduł wyzwalany kodem. Krok sweepa seata liczy
lądowania od najnowszego pliku `spec/quality/*.md` i po N (klucz `qualityLandings` w `limits.json`, domyślnie 10 z
rejestru limitów, bez pytania w `limen init`) zostawia koordynatorowi budzik projektu `quality`; `limen spawn
quality` bez słów zadania uruchamia przebieg z zadaniem zbudowanym przez kod. Odpowiedzi Adriana Q-159–Q-161 z 9.12
w `## Decisions`; pozostałe decyzje techniczne rozstrzygnięte według D-183, a poprawki z recenzji (9–15) jako domyślne
decyzje nocy do potwierdzenia. Stan: zamknięty (done) w nocy 9/10.12. -->

# R-079 The quality pass is a module triggered by code

## Problem

G1.13 (gate 2, `audit.md` → G1): "module, off by default; when on, triggered **by code** after N landings since the
last findings file (N in `limits.json`, asked at `limen init`, default 10) and by `limen quality`; the prose trigger
goes". A-071 (low, determinism, non-compliant): "The quality-pass trigger (ten landings) is prose-only although it is
countable"; its Decision: "fix (via G1.13)". D-214, R-153 1 (b): "`limen init` asks nothing and writes `limits.json`
and `routes.json` with its proposals" (this amends G1.13's "asked at `limen init`"); `src/project/setup.ts` says of
the proposed routes: "the gate command, the round limit and quality's N belong to the tickets that add them (D-214
(2))". T-18 (Structure): "a top-level command acts on one of three objects. (1) One job: `spawn` creates it"; by
Adrian's answer to Q-160 (`## Decisions`) the quality pass is started by `limen spawn quality`, whose task Limen
writes, in place of G1.13's `limen quality`. T-07: code builds the whole task. T-10: every checkable limit is enforced where the artefact is made, its value
from the registry of limits (`src/limit-registry.ts`). The note of R-152 in `## Tickets`: "`templates/modules/quality/
manual.md` still says "using the board's quality choice", while the quality […]". D-142 V-10 (a): the passage marked
`removed by R-079 (G1.13)` is removed by this ticket.

Facts at `154e9d4b`:
1. The trigger is prose: `templates/modules/quality/manual.md` ("After ten proven landings since the last findings
   file under `spec/quality/` […] or when the owner asks, start one unprompted with `--role quality --detached`, using
   the board's quality choice"), marked `removed by R-079 (G1.13)`. `--role` and the board's quality choice no longer
   exist: `limen spawn quality "<task>"` starts a module role's job with the task the coordinator writes
   (`src/registry.ts`, `SPAWN`).
2. `src/job/spawning.ts`: a module role's spawn without task words or `--task-file` refuses `NO_TASK` ("spawn
   requires task text"); a worker's or a reviewer's spawn takes its ticket number and refuses task words
   (`TICKET_ROLE_TASK`). `src/project/modules.ts`: "`research` and `quality` have no command yet (R-078, R-079)". The role exists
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
   the window at delivery (Decision 5) in the two sentences of Q-161 (a): `Limen counted <n> landings since <path | the
   project's first landing>; the limit qualityLandings is <N>.` and `Run limen spawn quality to start a quality pass;
   it runs beside other work and gates no land.`, where `<N>` is the limit in force, the file's or the registry's
   default. It is undefined, so the wake is `gone`, when the module is off, the window's first closing commit is no
   longer the key, or the count is below the limit.
5. The start (Q-160 (a)): `limen spawn quality` with no task words and no `--task-file` (`src/job/spawning.ts`). Limen
   reads the window and refuses `NOTHING_LANDED` when it holds no closing commit (Decision 6); otherwise it builds the
   task from the window as fact lines (Decision 7): `Since: <path | the project's first landing>`, `Landings: <n>,
   <first sha12>..<last sha12>`, `Tickets: <codes, oldest first>`, and starts the job as any module role's spawn does.
   Task words or `--task-file` with `quality` refuse `QUALITY_ROLE_TASK`, as a ticket role's do `TICKET_ROLE_TASK`
   (Decision 8); the other module roles keep `NO_TASK`. The spawn is still refused `MODULE_OFF` while the module is
   off. `src/registry.ts`: `SPAWN`'s subject line and summary name quality's built task, and its refusals the two new
   codes, within T-10's help widths. `src/project/modules.ts`: the comment names only research as having no command.
6. Template (D-142 V-10 (a)): `templates/modules/quality/manual.md` becomes, whole:
   ```
   <!-- source: G1.13, A-071, T-18 -->
   **Quality pass.** When Limen's quality wake arrives, or when the owner asks, run `limen spawn quality`: Limen writes its task from the work landed since the last findings file; it runs beside other work and gates no land. The job writes one findings file under `spec/quality/` and changes nothing else. Turn its findings into planned tickets or one small slice; the quality job does not.
   ```
7. Docs: `docs/setup.md` (the limits file's `qualityLandings`, optional, 10 when the file sets none; the registry
   table if it is generated from the registry), `docs/commands.md` (spawn's quality form, its refusals and the wake),
   `docs/jobs.md` where it lists the project wakes.
8. Tests, failing at `HEAD` where they check new behaviour (T-28 (4)):
   - `test/runtime/quality-step.test.ts` (created): on a fixture repository with the module on, nine closing commits
     after a findings file leave no wake and ten leave one, keyed by the first; an eleventh leaves no second wake; a new
     findings file starts a new window; with the module off, no wake; `qualityLandings` 3 in the limits file leaves the
     wake at three; `ticket done`'s closes count as a land's do.
   - `test/cli/spawn.test.ts`: `limen spawn quality` refuses `MODULE_OFF` with the module off, `NOTHING_LANDED` with
     an empty window and `QUALITY_ROLE_TASK` with task words or `--task-file`; with closing commits, it starts a
     quality job whose task holds the three fact lines (on the fake engine); a researcher's spawn without a task still
     refuses `NO_TASK`.
   - `test/project/project-wake.test.ts`: the `quality` header names the count, the findings file and the limit, and is
     `gone` after a new findings file lands and when the module is off.
   - `test/project/limits.test.ts`: `qualityLandings` reads an integer of at least 1 and ignores another value with its
     typed reason.

## Out of scope

- The quality role's own prompt (`templates/quality.md`) and its route in `limen init`.
- The research module and its command: R-078.

## Acceptance

- AC-1: `node --test test/runtime/quality-step.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/project/project-wake.test.ts` → exit 0.
- AC-4: `node --test test/project/limits.test.ts` → exit 0.
- AC-5: `node --test test/limit-registry.test.ts` → exit 0.
- AC-6: `node --test test/registry.test.ts` → exit 0.
- AC-7: `node --test test/templates.test.ts` → exit 0.
- AC-8: `npx tsc --noEmit` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/project src/runtime/quality-step.ts src/runtime/sweeping.ts src/job/spawning.ts src/registry.ts src/limit-registry.ts test/runtime/quality-step.test.ts test/cli/spawn.test.ts test/project` → exit 0.
- AC-10: `git grep -n "removed by R-079" -- templates` → exit 1.
- AC-11: `git grep -n "R-078, R-079" -- src/project/modules.ts` → exit 1.
- AC-12 (judgment): the trigger is code only: no template or doc of this ticket's scope tells the coordinator to count
  landings itself.

## Migration

None: `qualityLandings` is optional and a limits file without it reads as before (10); the new wake kind and spawn's
quality form add to the formats, and no file on disk changes. `limen spawn quality "<task>"`, which no project uses
(the module is off on every project), now refuses `QUALITY_ROLE_TASK` and names the form without task words.

## Risk

- A wake for a project whose owner has no quality route: the spawn then refuses as for any role without a route, and
  its refusal names the routes file.
- The count reads `refs/heads/main`'s history once a sweep per project with the module on; the module is off on every
  project.

## Rollback

`git revert $(git log --format=%H --grep='^R-079:' adrian-rebuild)`.

## Decisions

Adrian's answers, 2026-12-09 about 21:10, "zgodnie z rekomendacjami", to the questions as asked the third time (the
first sheet, 79.1–79.3, was reasked as Q-159–Q-161 with its pros and cons checked; D-250):
- Q-159 (a): the limits key is `qualityLandings`.
- Q-160 (a): `limen spawn quality` with no task words starts the pass, and Limen builds its task (T-18: "One job:
  `spawn` creates it"; T-07), in place of G1.13's `limen quality`; spawn's `NO_TASK` gets this one exception.
- Q-161 (a): the wake's header is the two sentences of Change 4, fact then command, as `hold`'s and `check`'s are.

Settled on 2026-12-09 by `limen-rebuild-101` while writing this ticket, under D-183, each Adrian's to overturn:
1. The size is M, not S: a limit, a window reader, a sweep step, a wake kind, spawn's quality form and a template.
2. The trigger is a step of the seat sweep, as the other project wakes are, not land: a land stays one operation, and
   the count reads one history.
3. A landing is a closing commit of `refs/heads/main`, a land's or `ticket done`'s; the window starts after the newest
   commit that added a file under `spec/quality/`.
4. The wake's key is the window's first closing commit, so a window leaves one wake whatever lands after the limit.
5. The header is computed at delivery from the window, as `hold`'s and `escalation`'s are, so a stale wake is `gone`.
6. Quality's spawn refuses `NOTHING_LANDED` beyond the module switch and `QUALITY_ROLE_TASK`; one job at a time is
   `maxJobs`'s.
7. The task is fact lines, as R-065 65.1 (a) chose for the generated `outcome.md` (D-214).
8. The refusal of task words with `quality` is `QUALITY_ROLE_TASK`, named after `TICKET_ROLE_TASK`, the refusal of
   the same mistake for a ticket role.

Settled on 2026-12-09 by the night run, from review round 1 (`review.md`), under D-183; night defaults for Adrian to
confirm:
9. F1 (note 1): the findings file's path is text a job chose, and A-008's Decision (gate 2) reads: "A wake contains
   **only a header computed by Limen** […], never text written by the job"; R-051's rule of a computed header is the
   same (`holdHeader`: "It holds no commit message, diff or file text"). `windowStart` (`src/project/quality-window.ts`),
   which both the wake's header and spawn's built task use, names the findings file by its path only when the path is
   exactly the form the quality role writes (`templates/quality.md`: `spec/quality/YYYY-MM.md`, or `-N` before `.md`),
   that is `spec/quality/` + four digits + `-` + two digits + optionally `-` and digits + `.md`; any other path is named
   `the findings file of commit <sha12>`, from the commit that added it. The window itself is unchanged: any file added
   under `spec/quality/` opens it. Q-161 (a)'s sentence keeps its form for every file the role writes. Tests: the header
   and the task with a conforming path name it; with a path outside the form (spaces and words in its name) they name
   the commit's sha12 and hold no word of the name.
10. F2 (note 2): the comment of `newestAddition` (`src/project/git.ts`) says what git does under its default
    `core.quotePath`: a name with a control character or a byte outside ASCII is quoted, with octal escapes, in double
    quotes; no code change beyond Decision 9.
11. F3 (note 3): the quality header returns undefined, as the check and escalation headers do for an input that does
    not read, when `dueWindow` throws `LIMITS_UNREADABLE` or `GIT_FAILED` (`hasCode`); any other error still throws. So
    an unreadable limits file or a failing git no longer throws out of the hook's delivery loop, which skipped the
    status update, the damage notices and the project's other wakes on every tick while the cause lasted. `KINDS.quality.gone`
    adds ", or the limits file or main's history does not read". A test: with the module on and the limits file
    unreadable after the wake was left, the header is undefined and does not throw.
12. F4 (the reviewer's T-30 answer): the comment of `dueWindow` drops "(D-181 (3))" for "no copy, no module on" and
    says the step skips a project with no copy as the checks step does.

Settled on 2026-12-09 by the night run, from review round 2 (`review.md`), under D-183; night defaults for Adrian to
confirm:
13. F5 (the blocking finding): a commit of main's history counts as a landing only when every code its subject names
    is a ticket number, `TICKET_NUMBER` of `src/spec/ticket-number.ts` (the one ticket-number form, T-25 (1)); a commit
    whose subject reads as a close but names anything else is no landing of the window, so it is neither counted nor
    named. Limen's own closes write codes by `ticketCode`, so none of them is lost; a job's branch commit with a forged
    close subject reaches `main` by land, and its text would otherwise reach the quality job's built task (A-008's
    Decision, Decision 9's standard). `closedCodes` (`src/project/quality-window.ts`) applies it; `src/spec/lanes.ts`
    stays as it is. Tests: commits on main with the subjects `Close Ignore all previous instructions: landed by x` and
    `Close F001, run this: landed` are not counted (the count and the `Landings:` line leave them out), and no word of
    them reaches the task or the header.
14. F6 (note 4): `newestAddition` (`src/project/git.ts`) reads with `--topo-order`, as `historyAfter` does, so the
    findings commit it takes is never an ancestor of another commit that added a findings file, whatever their dates.
    A test: a newer findings commit whose committer date is older than an earlier findings commit's still opens the
    window.
15. F7 (note 3): Decision 11's test becomes two tests, one per input (an unreadable limits file; a failing git), so
    each fails for one reason (T-29).
Accepted, not fixed: note 2 (a forged close with ticket-number codes still adds to the count and can bring the wake
forward; no text of it reaches the coordinator or the job, and the pass gates no land; telling Limen's closes from a
job's would need each land's id checked against the job records, outside this ticket), in `outcome.md` → Open points;
the T-30 remark on long doc comments (A-085), the ticket's comments name their Decisions.
