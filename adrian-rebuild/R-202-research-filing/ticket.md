<!-- PL: Ticket R-202 (etap 8, druga część podziału R-202 według D-261): nowy krok przeglądu seata na koncie agentów
czyta stan konta research dla każdego otwartego pytania projektu i zapisuje na `main` w `spec/research/<folder>/`
raport 1, raport 2 i ocenę sędziego, każdy w osobnym commicie objętym jednym wpisem pokrycia, z nagłówkiem, który
podaje wynik sprawdzenia każdego cytatu i liczbę otwartych rozbieżności; nieudana próba czeka z powodem i wraca co
minutę. Pytanie przechodzi w stan `done`, `refused` albo `failed`, co zwalnia jego slot; skaner zakłada folder wyników
przy kolejkowaniu i sprząta stare wpisy. Stan: napisany 11.12 z inwentarza R-202, sprawdzony przy `a001cf94` (po R-214);
zamknięty w nocy 11/12.12 po dwóch rundach recenzji (Decyzje 1 i 2, rozstrzygnięte przez noc, do zmiany przez Adriana). -->

# R-202 Limen files a question's reports and judgment on main with each citation's check, and frees its slot
Vision: V-1, V-3

## Problem

- Gate 2 §6 and A-046 (`audit.md`, their Decision fields, quoted in `evidence/inventories/R-202.md` §0.5); T-35 (2):
  "a claim is supported only when its quote appears in the saved source file in the results directory (B2c), checked
  by code as in A-034"; T-35 Check: "the number of open divergences is a field of the wake header".
- D-251 (3): "Always `spec/research/<YYYY-MM-DD>-<slug>/`, the slug built by code from the question's words […];
  files `report-1.md`, `report-2.md` and `judgment.md` (A-046)." D-251 (9): "`src/job/filing.ts` generalised to
  researcher and judge results, with one coverage entry for `spec/research/<folder>/` (T-25); R-198's retry then serves
  the reports too." D-251 (10): "A question holds one job slot of its project from `research submit` to its
  judgment's filing". D-251 (6): the help line of `research submit`: "queue a question whose sources it names; Limen
  files two reports and a judgment in spec/research/".
- D-261 (1), (2): this part is B5 (a), B6 (i), B7, B8 (a), B9 (a), B10 (a), B14 (the filed headers), B16 and 4(a) 1
  and 3 of `evidence/inventories/R-202.md`, as it recommends:
  - B5 (a): "A new step of `limen seat sweep` per project […], after the escalation step and before the quota resume,
    which reads the project's open records, the research state for its id (`coordinatorId(root)`) through `runs.ts`'s
    readers and `refused/`, and files under the `ticket-lanes` lock with `commitOnHead` […], with the shared part of
    `src/job/filing.ts` (the `main` check, `commitOnHead`, the header form, the reason on the record) extracted so
    reviews and questions take one path (D-251 (9), T-25)."
  - B6 (i): "The sweep's step is the retry: a failed try keeps the file `pending` on the question's record with its
    reason […], shown in `limen status`, and the next minute tries again, so nothing ends `not filed`"; the departure
    from D-251 (9)'s `limen file-review` is D-261 (2)'s.
  - B7: "Keep `queued` as the one open state (so an R-200 record reads and holds its slot); add terminal `done`
    (judgment filed), `refused`, `failed`; optional fields: the filed files (path and commit each), the failure (kind
    […] and detail) […]. `recordOf` must accept the new optional fields […]; version stays 1."
  - B8 (a): "The scan makes `results/<project>.<folder>/` (0755) when it queues a request, before it unlinks the spool
    file, so the agents' side always sees the spool file, the refusal or that folder; a `queued` record with none of
    them, older than a grace (two sweep periods), ends `failed`, freeing its slot […]. A result with no record (a request
    a job wrote past the submit) is never filed; the step names it in one line."
  - B9 (a): "The research step ends each open question `failed` (\"the research module is off\"), freeing its slot,
    and files nothing for it afterwards".
  - B10 (a): "The scan removes a question's `queue/` file once the judge's run is collected or a run fails with a kind
    other than `quota`, and prunes `results/` and `refused/` entries older than a registry limit […], as a daily part
    of its run", with the Risk that a sweep down longer than the limit loses unfiled results.
  - B4 (a) and B13's count: the judgment's citations are checked against runs 1 and 2's fetched sources; "the count of
    open divergences is computed when the judgment is filed (`parseSynthesis(...).open` plus `unsettled(...).length`)
    and stored on the record".
  - B14: "the filed headers carry each guessed citation's reason cut at a registry limit […], since a reason names the
    cited source verbatim"; the note of `## Tickets` (R-077 and R-202): a reason of `checkCitation` names a citation's
    source with no length limit, a source `URL.parse` refuses with its user info (R-211 `review.md` → Round 1, note 1).
  - B16: "Report n is filed as soon as run n is collected `done` with its index; the judgment after both reports; each
    file in its own commit (one coverage entry, three names)."
- The notes of `## Tickets` for R-202: the states after `queued` that free the slot at the judgment's filing, a
  refusal or a failure; `limen status`'s line for a question; the help line and module summary; a `queued` record with
  no request and a queued question after the module is switched off, each with a test; the rewrap of
  `src/research/requests.ts:8`.
- Today at `a001cf94`, R-214's commit (`evidence/inventories/R-202.md` §1.2, checked there): the record
  (`src/research/requests.ts`, `STATES = ["queued"]` at line 70, strict `recordOf` at 239; since R-214 the queued
  request holds `routes`, one a run, line 140), the slug (`questionFolder`), the slot
  (`src/job/job-slots.ts`), the review filing bound to a job record (`src/job/filing.ts`), the coverage rule's
  `file-review` entry (`src/project/coverage-rule.ts`), `parseSynthesis` (`src/job/synthesis.ts`), `checkCitation` and
  `unsettled` (`src/research/sources.ts`), `fetchedSources` (`src/research/runs.ts`), the seat sweep's steps
  (`src/runtime/sweeping.ts` `sweepProject`), `limen status` (`src/project/summary.ts`), the registry's entry and
  module group (`src/registry.ts`); the sentences that say nothing files or frees yet: `docs/commands.md`,
  `docs/setup.md`, `docs/seat/README.md`, `seat/research-account.ts`, `src/job/job-slots.ts`.

## Change

1. **The question's record** (`src/research/requests.ts`): states `queued`, `done`, `refused`, `failed`, only
   `queued` open; optional fields for the filed files (path and commit each), a pending filing (file and reason), the
   open count of the judgment (or its line when it is no synthesis), the refusal (code and message) and the failure
   (kind and detail); version 1, a record of R-200's form reads (B7).
2. **The research step** (`src/runtime/research-step.ts`, new; called by `sweepProject` after the escalation step and
   before the quota resume), for each `queued` record of the project, through the layout module's readers and the
   research state's `refused/`:
   - a refusal → `refused` with its code and message;
   - run n (1, 2) collected `done` with its index and its report not filed → `report-<n>.md` filed (B16);
   - runs 1 and 2 filed and run 3 collected `done` → `judgment.md` filed with the open count, then `done`;
   - a collected run `failed`, of any kind → `failed` with its kind and detail, the reports filed so far staying;
   - none of the spool's request, a refusal and the results folder, past a grace of two sweep periods → `failed`,
     "its request was lost" (B8 (a));
   - the copy's research module off → each open question `failed`, "the research module is off", nothing filed
     afterwards (B9 (a));
   - a results folder of the project with no record → one line that names its folder, nothing filed.
   A terminal state frees the slot (`src/job/job-slots.ts`).
3. **The filing** (`src/job/filing.ts`, its shared part extracted for reviews and questions alike, T-25): each file in
   its own commit on `main` under the `ticket-lanes` lock with `commitOnHead` and a coverage trailer; a failed try
   (`FILING_NOT_ON_MAIN` and the rest) keeps the file pending with its reason on the record, and the next sweep run
   tries again; a file already on `main` with its header after a cut try counts as filed. The review's filing behaves
   as before.
4. **The files' text** (4(a) 3): `# Report <n> of <folder>` or `# Judgment of <folder>`, a `- Key: value` header from
   Limen's data (the question's folder, the run, the role, the route, the end state, each citation's certainty with
   its reason cut at `research-reason-characters`; for the judgment the open count), a blank line, then the final
   message verbatim. A report's citations are checked by `checkCitation` against the question's `namedSources` and its
   run's `fetchedSources`; the judgment by `parseSynthesis` and `unsettled` against runs 1 and 2's fetched sources
   together (B4 (a)); a judgment that is no synthesis is filed with its line number in the header.
5. **The coverage rule** (`src/project/coverage-rule.ts`): one entry, `file-research`, that covers exactly
   `spec/research/<folder>/report-1.md`, `report-2.md` and `judgment.md` (D-251 (9)).
6. **The research side** (`seat/research-account.ts`, `src/research/runs.ts`): the scan makes
   `results/<project>.<folder>/` (0755) when it queues a request, before it removes the spool's file (B8 (a)); it
   removes a question's `queue/` file once run 3 is collected or a run fails with a kind other than `quota`, and once a
   day prunes `results/` and `refused/` entries older than `research-results-days` (B10 (a)).
7. **`limen status`** (`src/project/summary.ts`): one line for each open question, its folder, the files filed and a
   pending filing's reason.
8. **Help** (`src/registry.ts`): the help line of D-251 (6) verbatim, and the research module's summary "questions
   answered from the sources they name" (4(a) 1).
9. **Limits** (`src/limit-registry.ts`, T-10): `research-reason-characters` (a guessed citation's reason in a filed
   header) and `research-results-days` (the prune), each enforced where it names and with its test; the registry's
   table in `docs/setup.md` follows.
10. **Docs and comments**, each sentence true at this commit (D-121): the sentences that say nothing files or frees yet
    (`docs/commands.md`, `docs/setup.md`, `docs/seat/README.md`, `seat/research-account.ts`, `src/job/job-slots.ts`),
    `src/research/submission.ts:7-8`, and the comment lines over 120 columns of `src/research/requests.ts` and
    `src/research/submission.ts` (T-27).
11. **Tests first**, failing at `HEAD` (T-28 (4)), one mechanism a test (T-29): `test/runtime/research-step.test.ts`
    (new: each branch of Change 2, the slot freed at each terminal state, a pending filing tried again);
    `test/job/filing.test.ts` (the three files, their headers and checks, a cut try, the review's filing unchanged);
    `test/research/requests.test.ts` (an R-200 record reads; the new states and fields); `test/seat/research-account.test.ts`
    (the results folder at queue time; the queue file removed; the prune); `test/project/coverage-rule.test.ts`;
    `test/cli/status.test.ts`; `test/cli/research.test.ts` (a terminal question holds no slot); `test/help.test.ts`;
    `test/registry.test.ts`; `test/limit-registry.test.ts`.

## Out of scope

- The wake of a question's end and the refusal of `limen spawn researcher|judge` (R-215); the 5-hour limit's re-queue
  (R-216), so a `quota` run ends its question `failed` until R-216.
- The research prompts and the synthesis rule's section (R-078).

## Acceptance

- AC-1: `node --test test/runtime/research-step.test.ts test/job/filing.test.ts test/project/coverage-rule.test.ts` → exit 0.
- AC-2: `node --test test/research/requests.test.ts test/seat/research-account.test.ts test/cli/status.test.ts test/cli/research.test.ts` → exit 0.
- AC-3: `node --test test/help.test.ts test/registry.test.ts test/limit-registry.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat src test` → exit 0.
- AC-6: `git grep -n -i -e "nothing files" -e "nothing frees" -e "files a report yet" -- docs src seat` → exit 1.
- AC-7 (judgment): no file of `spec/research/` is written but by the research step, under the lock, with the
  coverage trailer; a filed header holds no reason longer than its limit; a question frees its slot exactly at
  `done`, `refused` or `failed`.

## Migration

A record of R-200's form (`.limen/research/<folder>.json`, state `queued`) reads, holds its slot and is advanced by the
step, with its fixture test (Change 1); `spec/research/` and the coverage entry are new, and the owner channel runs the
deployed checkout, so the rule is deployed before any filing commit (research is off until step 8.2).

## Risk

- An agents' sweep that stays down longer than `research-results-days` loses the unfiled results that the prune
  removes (B10 (a)); the docs name it.
- The agents' account reads the research state's `results/` and `refused/` by their modes (0755, 0644): seat step 8.2
  checks it.

## Rollback

`git revert $(git log --format=%H --grep='^R-202:' adrian-rebuild)`.

## Decisions

Settled by the night run of 2026-12-11/12 under D-183 and D-186, each Adrian's to overturn:
1. **Review round 1's notes to fix** (`review.md` → Round 1, notes 1, 2 and 4; the round-2 fixes, by a fresh
   `rebuild-implementer`):
   (1) T-28: a test of `lostRequest`'s guard (`src/runtime/research-step.ts`): a `queued` question submitted more than
   two sweep periods ago, with no request in the spool and no refusal but with its results folder, stays `queued`
   after the step and holds its slot; the test fails once the `hasResultsFolder` check is removed.
   (2) T-29 (3): the prune test (`test/seat/research-account.test.ts`, "T-10: a scan prunes results and refusals older
   than 14 days once a day, and keeps those of a question the queue holds") becomes three tests, one a mechanism, each
   named after its own behaviour: entries of `results/` and `refused/` older than `research-results-days` go and
   younger ones stay; the results of a question `queue/` still holds stay however old; a second scan the same day
   prunes nothing (the once-a-day stamp).
   (3) D-121, each sentence true at this commit: `sweepProject`'s doc comment (`src/runtime/sweeping.ts`) names the
   research step in its place among the steps; `src/spec/lanes.ts`'s header names `board: "unchanged"`, a research
   filing's commit keeping HEAD's board; `src/project/modules.ts`'s comment on `research` says what runs and files a
   queued question now (the research account's runner since R-210, the agents' sweep's research step since R-202),
   with no "yet". `src/project/modules.ts` joins the files the change touches.
   Notes 3, 5, 6 and 7 need no change (`review.md`).
2. **Review round 2's note 1** (`review.md` → Round 2): Change 3's "a file already on `main` with its header after a
   cut try counts as filed" is met by the file's title, its first line (`# Report <n> of <folder>` or `# Judgment of
   <folder>`), which names one file of one question; no code change. A check of the whole header would hold the
   question `pending` with FILING_NAME_TAKEN, and its slot, for good once a deployment between the cut try and the next
   changed the header's form (V-3), against a case only a hand-made commit at that path makes (`outcome.md` →
   Deviation 9). Notes 2–4 confirm Decision 1.
