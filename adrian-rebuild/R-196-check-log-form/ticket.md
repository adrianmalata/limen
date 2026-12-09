<!-- PL: Ticket R-196 (A-110, D-247 (1)): gh 2.46.0 seata nie drukuje logu przebiegu (`gh run view --log` kończy się
kodem 0 bez linii), a wake `check` koordynatora podaje tylko stronę checks commita, więc koordynator czyta pusty log.
Krok checks zapisuje w rekordzie numery nieudanych przebiegów (zwalidowane liczby z tej samej odpowiedzi GitHuba),
a nagłówek wake'a podaje gotowe polecenia `gh api`, które na seacie drukują listę jobów przebiegu i log joba. Stan:
zrobiony (tryb delegated, recenzja PASS w rundzie 1). -->

# R-196 A coordinator reads a failed check's log by a form the seat's gh prints

## Problem

A-110 (low, autonomy), its Decision: "fix — R-196 (D-247)". Its Direction: "a coordinator reads a failed check's log by
a form that the seat's gh prints, named where it learns of the failure, or root installs a gh that prints it". D-247
(1), quoted from `plan.md`: "none of the problems blocks Limen on the seat, so no PATCH a0.7.1: the five that need a
change of the release are stage 8's first tickets, added before it starts, R-192–R-196".

Facts at the commit before this ticket:
1. a0.7.0's step 7.7 (2026-12-09, A-110 → Evidence): on the agents' account `gh run view 47710988965 --log` and
   `--log-failed` (gh 2.46.0 of Ubuntu) exited 0 with no line after three API calls of 200; `gh api
   repos/<owner>/<repo>/actions/jobs/<id>/logs` printed the failed job's log through the proxy (the log host is on
   the egress list, R-173).
2. A coordinator learns of a failed check only from the project's wake `check`, whose header the hook computes from
   the check record and the repository file: `check runs failed on the published main <sha12>: <n> failed;
   https://github.com/<repository>/commit/<sha>/checks; open a fix ticket` (`checkHeader`,
   `src/project/project-wake.ts`). No role template names a check wake or a `gh` form (`git grep -n -i 'gh run\|actions/jobs' -- templates` finds none).
3. The checks step lists the runs of the published commit with `gh api
   /repos/<repository>/actions/runs?head_sha=<sha>&per_page=100` and reads only each run's `status` and `conclusion`
   (`runOf`, `src/runtime/checks-step.ts`); the record holds `version`, `sha`, `at` and `failed`, and its validator
   refuses any other key (`checkRecordOf`, `src/project/check-records.ts`, `object([...])`).
4. R-122 Decision 5, quoted: "The wake's header holds only Limen's validated fields: the SHA, the count (an integer)
   and a URL Limen builds from the repository file and the SHA (GitHub's checks page of the commit), never a URL, name
   or text read from GitHub or from `.limen/` (R-134 Decision 9, z. 15); so the record holds no URL either."
5. GitHub's answer gives each workflow run a numeric `id`; `GET /repos/<owner>/<repo>/actions/runs/<id>/jobs` lists a
   run's jobs with their `id`, `conclusion` and `name`, and `GET /repos/<owner>/<repo>/actions/jobs/<id>/logs` gives
   a job's log as plain text (fact 1 ran it on the seat). The repository's records and the record file are bounded:
   one page of at most 100 runs (`PAGE`), a record file of at most 4 KiB (`FILE_BYTES`).

Rules: z. 1, z. 15, T-27 (2) (data from outside goes through validators), T-01.

## Change

1. `src/runtime/checks-step.ts`: the run validator also reads each run's `id`, a positive safe integer (T-27 (2)); a
   run without one, or with another value, fails the read as damaged data, as a bad status does today. A failed
   commit's record holds the ids of its failed runs (the runs whose conclusion is in `FAILING`), ascending and
   without duplicates. The file's header comment says the step reads each run's status, conclusion and id, and that
   no name, URL or text of GitHub's answer reaches a file or a wake.
2. `src/project/check-records.ts`: `CheckRecord` gets the optional field `runs`, the ids of the failed runs: an array
   of 1 to 100 positive safe integers, ascending, without duplicates; the version stays 1 (an added field is optional
   for a file of this version), so a record without it, as a0.7.0 writes, still reads. The file's header comment says
   a record holds only a commit id, times, counts and run ids.
3. `src/project/project-wake.ts` `checkHeader`: with `runs`, the header names after the checks page, for each run id
   in the record's order, `the jobs of failed run <id>: gh api repos/<repository>/actions/runs/<id>/jobs --jq '.jobs[]
   | [.id, .conclusion, .name] | @tsv'`, then `a job's log: gh api repos/<repository>/actions/jobs/<job id>/logs`,
   each part separated by `; ` as today's, before `open a fix ticket`; the literal `<job id>` stays in the text, for
   the coordinator to fill from the jobs command's output. Without `runs` the header is today's. The repository comes
   from the repository file, as the page's does; no text read from GitHub enters the header (fact 4).
4. `docs/commands.md` → Seat sweep, the checks step's paragraph: the record holds the failed runs' ids, and the wake's
   header names the two commands of Change 3, with the reason: the seat's gh prints no log through `gh run view`
   (A-110).
5. Tests, written first and failing before the change: `test/runtime/checks-step.test.ts` (a failed commit's record
   holds its failed runs' ids, a passing run's id is not among them; a run without an id fails the read as damaged
   data and leaves no record), `test/project/project-wake.test.ts` (the header with `runs` names both commands with
   the repository and each id; a record without `runs` gives today's header).

The main session sets `plan.md` → `## Deployment` 8.5 to the commands of Change 3 (done with this ticket's writing).

## Out of scope

- A second call per failed run to read its jobs' ids (more calls and a new failure mode of the step for one command
  the coordinator runs itself).
- Installing another gh on the seat.
- Any role template text: the header is where the coordinator learns of the failure (fact 2).

## Acceptance

- AC-1: `node --test test/runtime/checks-step.test.ts` → exit 0.
- AC-2: `node --test test/project/project-wake.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src/runtime/checks-step.ts src/project/check-records.ts src/project/project-wake.ts test/runtime/checks-step.test.ts test/project/project-wake.test.ts` → exit 0.
- AC-5: `git grep -n "actions/jobs/<job id>/logs" -- src/project/project-wake.ts docs/commands.md` → exit 0.
- AC-6 (judgment): the header and the record hold no text read from GitHub: the run ids pass a validator of positive
  safe integers before they are written, and the commands are built from the repository file and those ids (fact 4).

## Migration

None: `runs` is an optional field of the record's version 1, so a record a0.7.0 wrote reads and gives today's header.

## Risk

- A rollback to a0.7.0 after this release wrote a record with `runs`: the older validator refuses the key, so the hook
  takes that record as damaged and the wake's header does not compute (`unlessDamaged`). With D-113 the projects stay
  paused until a1.0.0, so no check runs on a new published commit before then; if one does, the rollback removes
  `.limen/checks/<sha>` files holding `runs`, and the commit stays settled in the step's state.
- `--jq` and `@tsv` are gh's own jq (gojq), present in gh 2.46.0; if the seat's gh refuses the filter, the coordinator
  still has the run id and the log form. Step 8.5 runs both commands on the seat.

## Rollback

`git revert $(git log --format=%H --grep='^R-196:' adrian-rebuild)`, then the removal of Risk 1's records, if any.

## Decisions

1. 2026-12-09, settled by `limen-rebuild-100` under D-183 (a technical choice inside `## Change`, Adrian's to
   overturn): the record holds the failed runs' ids from the listing the step already reads, and the header names the
   jobs command and the log command, instead of a second call per failed run that records the failed jobs' ids
   (`plan.md` → `## State`, the note of `limen-rebuild-99`). Why: one fewer call and failure mode in the sweep for one
   command the coordinator runs itself; both forms reach the log in the seat's gh. A run id is a validated integer,
   like the count R-122 Decision 5 allows, so no text read from GitHub reaches the record or the header.
