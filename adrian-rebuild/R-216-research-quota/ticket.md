<!-- PL: Ticket R-216 (etap 8, czwarta część podziału R-202 według D-261): pytanie badawcze, którego przebieg skończył
się limitem 5-godzinnym (`quota`), nie kończy się porażką, tylko czeka: krok badań przeglądu seata zapisuje jego
żądanie w spoolu ponownie 5 minut po czasie resetu z wyniku silnika (albo z odczytu wspólnego pollera, gdy czasu nie
ma), najwyżej 3 razy, potem kończy je `failed`, rodzaj `quota-exhausted`, z alertem. Skaner po takim żądaniu usuwa
zebrany przebieg z limitem i podaje go runnerowi ponownie, nie przed resetem. Stan: napisany 11.12 z inwentarza R-202,
sprawdzony przy `e991b6d8` (po R-202) i ponownie przy `ea6083c8` (po R-215: wake `research` przy końcu pytania); w
nocy 11/12.12 Decyzja 1 (trzy uwagi rundy 1 do poprawki w rundzie 2). -->

# R-216 A question the 5-hour limit stopped is queued again 5 minutes after the reset, at most 3 times, then fails with the alert
Vision: V-3

## Problem

- A-016 (`audit.md`, its Decision): (1) "for `quota` the reset time. The reset time is read only from the provider's
  error field in the engine result, never from model text"; (3)–(5): the resume 5 minutes after the reset, the shared
  poller when the reset is unreadable, and after 3 resumes the kind `quota-exhausted` with the alert.
- D-251 (12): "A-016 as written, on the agents' side: the request's record takes the failure kind and the reset time
  from the runner's result, read as data (the reset time from the engine's result only, A-016 (1)); `limen resume
  --quota` puts it back in the spool 5 minutes after the reset (3), reads the shared poller when the reset time is
  unreadable (4, A-047; `usage.json` lies in the agents' `~/.limen`, `seat/usage-poll.ts` line 76, which the research
  account may not read), and after 3 resumes fails it, kind `quota-exhausted`, with the alert (5)."
- D-261 (2): D-251 (12)'s `limen resume --quota` is the research step's re-queue, since D-097 (1) made the resume a
  sweep step; this part is B11 and B12 of `evidence/inventories/R-202.md` §4(b):
  - B11: "Agents' side, in the research step: the record takes the collected end's `failure.kind` `quota` and
    `resetAt` (data, A-016 (1)); at `resetAt` + 5 minutes (`quota.ts`'s `AFTER_RESET_MS`, one module of the times,
    T-25), or the usage reading's reset when `resetAt` is null (`readUsage`, as `resuming.ts` does), it writes the
    spool request again (the request form is unchanged […]), counting resumes up to `QUOTA_RESUMES`; past them the
    question is `failed`, kind `quota-exhausted`. Research side: today a re-queued request replaces `queue/` but run n's
    collected `failed` end stops `advance` forever […]. (a) The scan, taking a spool request whose question has a
    collected run n that failed `quota`, removes that collected run (no sources were fetched for it) and the question
    advances from run n; any other request for a question it holds is a duplicate it removes with a journal line […],
    plus the research side's own guard: it re-hands a `quota` run only after its `resetAt` (defence against a job that
    writes the spool early)."
  - B12 (a): "An alerts event of a question record `failed` with kind `quota-exhausted` (and, as for jobs,
    `failed:<kind>` for any failed question), reading `.limen/research/*.json` by their modes as `.limen/questions/` is
    read (`seat/alerts.ts:896-903`)".
  - B13: no wake for a `quota` wait, "as a job's resume wakes nobody".
- Today at `e991b6d8`, R-202's commit (checked there): `src/job/quota.ts` (`QUOTA_RESUMES` 3, exported, line 8;
  `AFTER_RESET_MS` 5 minutes, module-local, line 10; `quotaResume(record: JobRecord, …)`, line 36, a job record's
  resume), `src/runtime/resuming.ts` (job records only, `readUsage`); the research step `src/runtime/research-step.ts`
  (R-202), called by `sweepProject` before `resumeAfterQuota` (`src/runtime/sweeping.ts:380-382`), which ends a
  question whose run failed, of any kind, `failed` (its header, lines 10-11: "R-216 re-queues a `quota` run later");
  `seat/research-account.ts`, which keeps a question in `queue/` after a `quota` run (lines 553-558, "which the 5-hour
  limit's re-queue takes up (R-216)") and whose prune keeps the results of a question `queue/` still holds (R-202
  `outcome.md` → Deviation 5), while `advance` stops at a collected `failed` run; `seat/alerts.ts` `EVENTS` (line 193:
  `failed:<kind>` from job records, and the owner questions of `.limen/questions/`), no event from
  `.limen/research/`.
- Since R-215 (`ea6083c8`, checked there; no change of `seat/`, `src/job/quota.ts`, `src/runtime/resuming.ts` or
  `src/runtime/sweeping.ts` since `e991b6d8`): the research step's `ended` (`src/runtime/research-step.ts:242-248`)
  leaves a project wake of kind `research` for a question that ends `refused` or `failed`, and each run leaves one for
  every record whose state is not `queued` that has none (lines 96-99); the wake's header of a `failed` question names
  its kind, one of `QUESTION_FAILURE_KINDS` (`src/research/requests.ts:89`). So a question that waits for the reset
  stays `queued` and leaves no wake (B13), and `quota-exhausted` joins `QUESTION_FAILURE_KINDS`, so its end leaves the
  wake as any failure does (R-215 `review.md` → Round 2, note 1).

## Change

1. **The wait** (`src/runtime/research-step.ts`, `src/research/requests.ts`): a collected run `failed`, kind `quota`,
   keeps its question `queued` with the reset time from the collected end (or none), the resumes so far and the time
   of the next; at that time, the reset plus `AFTER_RESET_MS`, or the shared usage reading's reset when the end holds
   none, the step writes the question's spool request again and counts a resume; past `QUOTA_RESUMES` the question
   ends `failed`, kind `quota-exhausted`, which frees its slot. The times and counts come from `src/job/quota.ts` alone
   (T-25); no wake for the wait (B13).
2. **The research side** (`seat/research-account.ts`): a spool request for a queued question whose collected run n
   failed `quota` removes that collected run and re-hands run n, never before the end's `resetAt`; any other request
   for a question it holds is a duplicate, removed with one journal line.
3. **The alert** (`seat/alerts.ts`): an event for a question that ends `failed`, `failed:<kind>` as for a job, so
   `failed:quota-exhausted` rings once; the alerts account reads `.limen/research/*.json` by their modes, with the
   install's grants as for `.limen/questions/`.
4. **Docs** (D-121): `docs/commands.md` → Research questions, `docs/seat/README.md` → `## Research`, the alerts' events
   in `docs/seat/README.md` → `## Alerts`.
5. **Tests first**, failing at `HEAD` (T-28 (4)), one mechanism a test (T-29): `test/runtime/research-step.test.ts`
   (the wait; the resume at the reset plus 5 minutes; from the usage reading; `quota-exhausted` after 3),
   `test/seat/research-account.test.ts` (the re-hand after the reset; none before it; a duplicate removed),
   `test/seat/alerts.test.ts` (one ring for `quota-exhausted`; the grants).

## Out of scope

- The 5-hour limit of an agents' job (R-034, unchanged).

## Acceptance

- AC-1: `node --test test/runtime/research-step.test.ts test/seat/research-account.test.ts test/seat/alerts.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings seat src test` → exit 0.
- AC-4 (judgment): the reset time reaches the record only from the collected end or the shared usage reading, never
  from a report's text; a request a job writes into the spool early re-hands nothing before the reset.

## Migration

None beyond R-202's record: the wait's fields are optional on a version 1 record, and a record without them reads as
before; the alerts' grant is added by the alerts' install, which the deployment runs again.

## Risk

- A question waits up to three windows, holding its slot (D-251 (10)).
- Whether the alerts account reads `.limen/research/` under the seat's umask is a check of step 8.2.

## Rollback

`git revert $(git log --format=%H --grep='^R-216:' adrian-rebuild)`.

## Decisions

Settled by the night run of 2026-12-11/12 under D-183 and D-186, each Adrian's to overturn:
1. **Review round 1's notes to fix** (`review.md` → Round 1, notes 2, 3 and 4; the round-2 fixes, by a fresh
   `rebuild-implementer`):
   (1) A-016 (4) ("If the message is unreadable: try hourly via the usage endpoint (shared poller, A-047) and notify me
   once"), which D-251 (12) takes as written: the alerts ring `<project folder's base name> failed:quota <folder>` once
   for each wait whose collected end holds no reset (the record's `quota.resetAt` null), keyed by the question's
   folder and that end (its run and `endedAt`), as a job's `failed:quota` rings at once when no reset was read
   (`quotaRings`, `src/job/quota.ts`); a wait with a known reset rings nothing, and the question still waits for the
   usage reading. Tests in `test/seat/alerts.test.ts`, failing at `HEAD`: a wait with no reset rings once, a second
   alerts run rings nothing more; a wait with a known reset rings nothing.
   (2) T-25 (1): the check whether an entry of the research state is there (`lstat` with `missingPath`'s error policy)
   is one function, in the module that owns the research state's paths, which `entryThere` (`src/research/engine-run.ts`),
   `hasWorkFolder` (`src/research/runs.ts`) and `isQueued` (`src/research/requests.ts`) share; no behaviour changes.
   (3) D-121: `docs/seat/README.md` → Alerts says the ring of (1) beside the job's, and its sentence "No path, label,
   job text or command line leaves the seat" is made true: a job's id and a question's folder carry a slug of the first
   words of its label or question, and nothing else of them leaves; `docs/commands.md` → Research questions says the
   ring of (1) where it says a wait rings nothing.
   Notes 1 and 5 need no change (`review.md`).
