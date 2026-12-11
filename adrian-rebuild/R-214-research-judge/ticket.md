<!-- PL: Ticket R-214 (etap 8, pierwsza część podziału R-202 według D-261): skaner konta research, który nie uruchamia
modelu, po zebraniu obu raportów badaczy (`done`, z indeksem źródeł) przekazuje runnerowi trzeci przebieg pytania, sędziego;
runner buduje zadanie sędziego z pytania, obu zebranych raportów i ścieżek ich pobranych źródeł. Każdy przebieg ma
własną trasę z opublikowanej kopii, ustaloną przy kolejkowaniu: wpis `researcher` w `routes.json` to jedna trasa albo
lista dwóch, a brak trasy sędziego odmawia `ROUTE_MISSING`. Steer sędziego przy 80 % to „write your judgment now.”.
Nic jeszcze nie zapisuje raportów w `spec/` (R-202). Stan: napisany 11.12 z inwentarza R-202, sprawdzony przy `aadd7d96`;
zamknięty w nocy 11/12.12 z Decyzjami 1–2 z recenzji (raporty w ogrodzeniu, podziały testów, jedna stała liczby badaczy). -->

# R-214 The research scan hands each question its judge after both reports, on routes the published copy gives each run
Vision: V-1

## Problem

- Gate 2 §6 (`audit.md`): "Limen spawns the judge automatically once both reports are filed." D-251 (10): "A question
  holds one job slot of its project from `research submit` to its judgment's filing, its two researchers and its judge
  running one after another"; D-251 (7): "The judge runs there too: it reads the results and the fetched sources and
  needs no repository." D-251 (1): R-202 "sets the judge's 80 % steer to \"write your judgment now.\"".
- D-251 (2): "The `researcher` entry of `routes.json` takes one route or a list of two, one per researcher; one route
  runs both, so a file of today's form stays valid (`docs/setup.md:203`). […] It departs from A-030's one route per
  role, for this role only. Rejected: a second key (T-18), the second researcher on another role's route (A-030 gives
  each role its route), a different brief for the second researcher (T-09)."
- D-261 (1), (2): R-202 is split; this part is B1 (a), B2 (a) and B3 of `evidence/inventories/R-202.md` §4(b):
  - B1 (a): "The research scan writes the judge's hand-off (`n` 3, role `judge`) once runs 1 and 2 are collected `done`
    and both indexes are written, in the loop of `advance` […] reading §6's \"filed\" as accepted into the results
    directory (A-004 \"its result is accepted from a results directory as data\")".
  - B2 (a): "The runner builds it for role `judge`: the preamble, the question, then both collected reports read through
    `readCollected` and the path of each run's `sources/` with its index `sources.json`; the hand-off keeps R-210's form".
  - B3: "The scan reads every route at queue time from the published copy (R-201 B5 (a), T-03): the researchers' one
    route or list of two (D-251 (2)) and the judge's, refusing `ROUTE_MISSING` for any missing one before the question
    runs. The queued request then holds a route per run […]; `handOver` takes run n's. A list's entries need `timeout`
    (job routes), which `listEntry` […] does not read today (team entries have none, R-208 Decision 1): a job-route list
    reader beside it, one reader of an entry's fields (T-25)."
  - B4 (a), for R-202: the judgment's citations are checked against runs 1 and 2's fetched sources, so the judge's run
    gets no fetch of its own.
- Today at `aadd7d96` (R-211's commit):
  - `seat/research-account.ts`: `advance` loops `for (const n of [1, 2])` (line 474); `advanceRun` hands run 2 after a
    `done` run 1; `handOver` (562-566) writes `role: "researcher"` and `route: queued.route`; `checkedRequest` (655-680)
    reads one route, `copyJobRoute(copy, "researcher")` (668); its header (15-17) and install line (244) say nothing
    files a report yet.
  - `src/research/requests.ts`: `QueuedRequest = QuestionRequest & { route: JobRoute }` (121-122); `queuedOf`
    (403-406) refuses an unknown field.
  - `src/research/runs.ts`: `RESEARCH_ROLES` holds `judge` (79-81); the header says "R-202 adds the judge in the same
    form"; `readCollected` (341-343), the sources folder and index named only here.
  - `src/research/engine-run.ts`: the task is the role's preamble and the hand-off's question (322-323).
  - `src/runtime/wrapper.ts:84`: `["judge", "write your verdict now."]`.
  - `src/project/routes.ts`: `ROUTE_ROLES` (35) holds `researcher` and `judge`; `listEntry` (257) reads a list's entry
    with no `timeout`; `copyJobRoute` (125).
  - `seat/units.ts:369`: the runner unit's description "Limen research: run one researcher of a queued question in a
    sandbox".

## Change

1. **Routes** (`src/project/routes.ts`): the `researcher` entry is one job route, as today, or a list of exactly two
   job routes, one per researcher, read by one reader of an entry's fields that takes `timeout` for a job route's list
   and none for the team list (T-25); `copyResearchRoutes(copy)` gives the three routes of a question in run order,
   researcher 1, researcher 2 and the judge, one researcher route serving both; a missing `researcher` or `judge`
   entry, and a list of another length or with a bad entry, refuse with `ROUTE_MISSING` naming the file and the field,
   as the team list's refusals do. `ignoredRoutes` and the route lines of `limen status` and `limen migrate --dry-run`
   read the list form as valid.
2. **The queue** (`seat/research-account.ts` `checkedRequest`, `src/research/requests.ts`): a request is queued with
   `routes`, the three routes in run order, in place of `route`; a missing one refuses the request with
   `ROUTE_MISSING` before it is queued; `queuedOf` reads the new form.
3. **The judge's hand-off** (`seat/research-account.ts`): `advance` walks runs 1 to 3; run n's hand-off takes
   `routes[n - 1]` and the role `researcher` for runs 1 and 2 and `judge` for run 3; after a collected `done` run 1 or 2
   whose sources are settled (R-211 Decision 4), the next run is handed at once; run 3 is handed only once runs 1 and 2
   are both collected `done` with their indexes; a collected `failed` run stops the question, as today; a collected
   run 3 ends the scan's part of the question (R-202 files it). The judge's run gets no fetch (B4 (a)).
4. **The judge's task** (`src/research/engine-run.ts`, `src/research/runs.ts`): for the role `judge` the runner writes
   the task as the preamble, the question, then for each of runs 1 and 2 its collected report and the absolute paths of
   its sources folder and its index, each path built by the layout module (T-25); a run 1 or 2 that is not collected
   `done`, or whose end or report does not read, fails the judge's run, kind `launch`, with no engine started and a
   reason that names the run, never a report's text (A-008).
5. **The judge's steer** (`src/runtime/wrapper.ts`): "write your judgment now." (D-251 (1)).
6. **The runner's unit** (`seat/units.ts`): the description "Limen research: run one researcher or the judge of a
   queued question in a sandbox" (at most 100 characters, T-10), and its golden text.
7. **Docs and comments**, each sentence true at this commit (D-121): `docs/setup.md` → Routes file (the list form of
   `researcher`) and the module summary of research (two researchers and a judge, nothing filed yet);
   `docs/seat/README.md` → `## Research` (run 3, the judge's task, routes per run); the headers of
   `seat/research-account.ts`, `src/research/runs.ts` and `src/research/engine-run.ts`.
8. **Tests first**, failing at `HEAD` (T-28 (4)), one mechanism a test (T-29): `test/project/routes.test.ts` (the list
   of two; one route for both; a list of one or three and an entry without `timeout` refused), `test/seat/research-account.test.ts`
   (routes per run in the hand-offs; the judge handed after both runs `done` with indexes; none after a `failed` run
   or before an index; `ROUTE_MISSING` for a missing judge route), `test/research/engine-run.test.ts` (the judge's task
   holds both reports and the paths; a missing report fails the run, kind `launch`), `test/research/requests.test.ts`
   (the queued form), `test/runtime/wrapper.test.ts` (the judge's steer), `test/seat/units.test.ts` (the description).

## Out of scope

- Filing the reports and the judgment, the citation checks, the question's states and slot (R-202); the wake and the
  refusal of `limen spawn researcher|judge` (R-215); the 5-hour limit's re-queue (R-216).
- The judge's and the researchers' prompt texts (R-078).

## Acceptance

- AC-1: `node --test test/project/routes.test.ts test/research/requests.test.ts test/research/engine-run.test.ts` → exit 0.
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/runtime/wrapper.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings seat src/research src/project src/runtime test/research test/seat test/project test/runtime` → exit 0.
- AC-5: `git grep -n -F "write your verdict now." -- src/runtime/wrapper.ts` → exit 0 (the reviewer's text stays).
- AC-6 (judgment): the judge's hand-off is written by the scan alone, only after runs 1 and 2 are collected `done` with
  their indexes; the judge's task names its inputs by paths of the layout module and carries no text but the preamble,
  the question and the collected reports.

## Migration

None: research is off by default (G1.11) and nothing of it has run on the seat (step 8.2 is its first run), so no
queued request of R-210's form exists there; a routes file of today's form stays valid (D-251 (2)).

## Risk

- The judge reads the collected reports, which the researchers' engines wrote: it treats them as data, as its task says
  (R-078 words it).
- A question now spends three engine runs of the shared Max window (D-251 (8)).

## Rollback

`git revert $(git log --format=%H --grep='^R-214:' adrian-rebuild)`.

## Decisions

Settled by the night run of 2026-12-11/12 under D-183 and D-186, each Adrian's to overturn:
1. **Review round 1's notes to fix** (`review.md` → Round 1, notes 1, 5, 6 and 7; the round-2 fixes, by a fresh
   `rebuild-implementer`):
   (1) A-008: a report cannot fake the judge's task. Each run's part is its heading `## Report <n>`, then the two
   lines of its sources' paths, then the report inside a fence of backticks one longer than the longest run of
   backticks in the report and at least three, so no line of the report closes the fence; the report's bytes inside
   are unchanged but for the trim. A test: a report that holds a fence of its own, a `## Report 2` line and a
   `Sources folder:` line stays inside its fence, and the task's own paths come before it. The words that tell the
   judge to treat the reports as data stay R-078's (Risk).
   (2) T-29 (3): the test "a scan collects the judge's run 3, fetches none of its cited sources and hands no run after
   it" becomes two tests, one a mechanism: the judge's run gets no fetch; no run is handed after a collected run 3.
   (3) T-25 (2): the number of a question's researchers is one constant, in `src/project/routes.ts`, which reads the
   list and which the research modules already import; `RESEARCHER_RUNS` and `JUDGE_RUN` (`src/research/runs.ts`)
   and the queued request's route paths and its count check (`src/research/requests.ts`) derive from it.
   (4) D-121: `docs/commands.md` → Research questions names the judge after the two researchers, true at this
   commit (nothing files its judgment yet); the `reason` of `deadline-steer-percent` (`src/limit-registry.ts`) names
   the judgment beside the verdict and the report, since the judge's steer is now "write your judgment now.".
   Notes 2 and 3 go to R-078's and R-215's notes in `## Tickets` (D-092); note 4 needs no change (`review.md`).
2. **Review round 2's note to fix** (`review.md` → Round 2, note 1; the round-3 fix, by a fresh `rebuild-implementer`,
   tests only), T-29 (3): the test "a queued request with one route, or with the routes of two runs only, is none, and
   the reason says which form it lacks" (`test/research/requests.test.ts`) becomes two tests, one a mechanism, each
   named after its own behaviour: a queued request of R-210's form, one `route`, is refused by the field validator;
   one whose `routes` hold two runs only is refused by the count check. Notes 2 and 3 need no change (`review.md`).
