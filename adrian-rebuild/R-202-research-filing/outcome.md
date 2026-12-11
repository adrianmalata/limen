<!-- PL: Wynik R-202 (noc 11/12.12): nowy krok przeglądu seata (`src/runtime/research-step.ts`) zapisuje na `main`
raport 1, raport 2 i ocenę sędziego, każdy w osobnym commicie z trailerem `file-research <folder>`, z nagłówkiem
z danych Limena i wynikiem sprawdzenia każdego cytatu, kończy pytanie stanem `done`, `refused` albo `failed` i tym
zwalnia slot; skaner zakłada folder wyników przy kolejkowaniu, usuwa plik kolejki i raz dziennie przycina stare wpisy.
Runda 2 dodała test strażnika folderu wyników w `lostRequest`, podzieliła test przycinania na trzy i poprawiła
komentarze. Bramka sesji głównej 4126/4126, recenzja PASS w rundzie 2; dziewięć odchyleń z powodami, cztery otwarte
punkty. -->

# R-202 outcome

## What was done

1. **The question's record** (`src/research/requests.ts`): states `queued`, `done`, `refused`, `failed`, only
   `queued` holding a slot; optional fields `filed` (path and commit each), `pending` (file and reason), `judgment`
   (`{ open, line: null }` or `{ open: null, line }` for a judgment that is no synthesis), `refusal` (code, message) and
   `failure` (kind of `FAILURE_KINDS` or `request-lost`, `module-off`, and detail). Version stays 1; an R-200 record
   reads. The reader refuses (BAD_DATA, naming the field) an ending field its state does not hold, a missing one, and a
   filed path that is no file of the record's folder. New readers and writers: `questionRecords`, `readQuestion`,
   `writeQuestion`, `readRefusal`, `inSpool`, `removeQueued`, `pruneRefusals`.
2. **The research step** (`src/runtime/research-step.ts`, new), called by `sweepProject` after the escalation and
   quality steps and before the quota resume. Per `queued` record, under the `ticket-lanes` lock, record read again:
   module off → `failed`, `module-off`, "the research module is off" (nothing filed afterwards); a refusal →
   `refused` with code and message; run n (1, 2) collected `done` with its index → `report-<n>.md` filed; run 3
   collected `done` after both reports → `judgment.md` filed with its count, then `done`; a collected run `failed`
   (any kind, `quota` included until R-216) → `failed`, `run <n>: <detail>`, reports filed so far stay; no spool
   request, no refusal and no results folder two minutes after the submit → `failed`, `request-lost`, "its request was
   lost". A results folder with no record gets one line, nothing filed. A failed try writes `pending` with
   `<message> (<code>)` and the step returns the failure for the sweep to name; the next sweep tries again.
3. **The filing** (`src/job/filing.ts`): the shared part extracted (`requireMain` → `FILING_NOT_ON_MAIN`,
   `filingReason`, `filedText` for the title / `- Key: value` header / body form, `commitFiled` around
   `commitOnHead`); the review's filing uses it and behaves as before (its tests unchanged and green). New
   `fileResearch`: one commit per file, subject `Research <folder>: report <n>` or `… judgment`, trailer
   `Limen-Command: file-research <folder>`; a file on HEAD at its path with its title counts as filed (cut try);
   another file there or in the working tree → `FILING_NAME_TAKEN`.
4. **The files' text**: `# Report <n> of <folder>` / `# Judgment of <folder>`, then `- Folder`, `- Run`, `- Role`,
   `- Route: <provider>/<model> <thinking>`, `- End`, for the judgment `- Open divergences: <n>` (`parseSynthesis`
   open plus `unsettled`) or `- Synthesis: none, line <n> breaks its form`, then `- Citation <k>, line <n>: proven` or
   `…: guessed: <reason>` (cut at `research-reason-characters` with `…`), a blank line and the final message verbatim.
   Reports are checked against the question's `namedSources` and the run's `fetchedSources`; the judgment against runs
   1 and 2's fetched sources together.
5. **Coverage** (`src/project/coverage-rule.ts`): entry `file-research` covering exactly `report-1.md`, `report-2.md`
   and `judgment.md` of `spec/research/<folder>/` (one path segment); the board is not covered.
6. **Research side**: the scan makes `results/<project>.<folder>/` (0755) before the queue file and before the spool
   unlink; removes the queue file once run 3 is collected or a run fails with a kind other than `quota`; once a day
   (stamp `pruned` in the state folder) prunes `results/` and `refused/` entries older than `research-results-days`,
   but the results of a question `queue/` still holds. The collected end carries the hand-off's route (optional
   `route` field of `RunEnd`), which the header names.
7. **`limen status`**: section `Research questions (N):`, one line per open question: folder, files filed, and
   `<file> not filed: <reason>` for a pending filing.
8. **Help**: `research submit`'s summary is D-251 (6)'s line verbatim; the module's summary "questions answered from
   the sources they name" (now on one help line; docs/commands.md's generated block follows).
9. **Limits**: `research-reason-characters` 200 (`src/job/filing.ts` `REASON_CHARACTERS`), `research-results-days` 14
   (`seat/research-account.ts` `RESULTS_MS`), each with its test; `docs/setup.md`'s table follows.
10. **Docs and comments** (D-121): `docs/commands.md` (slot and filing), `docs/setup.md` (module sentence),
    `docs/seat/README.md` (filing, results folder, queue removal, prune, coverage rule), `seat/research-account.ts`,
    `src/job/job-slots.ts`, `src/research/submission.ts:7-8`, and the comment lines over 120 columns of
    `src/research/requests.ts` (the old `:8`, `:100`, `:137`, `:168`, `:169`) and `src/research/submission.ts:8`.

## Proof

The main session's runs after review round 1's fixes (`## Fails before`): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-202.gate` → exit 0 (4126/4126, tools 869/869); `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-202.fails` → exit 0 (30 of 270 tests of the
10 changed files fail at `HEAD`); review `PASS` in round 2 (`review.md`), every criterion met.

Round 1's implementer, from the repository root on 2026-12-11 (full gate not run, D-161 (a)):

| Command | Exit | Counts |
|---|---|---|
| `node --test test/runtime/research-step.test.ts test/job/filing.test.ts test/project/coverage-rule.test.ts` (AC-1) | 0 | 65 tests, 65 pass, 0 fail |
| `node --test test/research/requests.test.ts test/seat/research-account.test.ts test/cli/status.test.ts test/cli/research.test.ts` (AC-2) | 0 | 144 tests, 144 pass, 0 fail |
| `node --test test/help.test.ts test/registry.test.ts test/limit-registry.test.ts` (AC-3) | 0 | 71 tests, 71 pass, 0 fail |
| `npx tsc --noEmit` (AC-4) | 0 | — |
| `npx biome check --error-on-warnings seat src test` (AC-5) | 0 | 447 files |
| `git grep -n -i -e "nothing files" -e "nothing frees" -e "files a report yet" -- docs src seat` (AC-6) | 1 | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

Also green, outside the criteria: `test/structure.test.ts`, `test/references.test.ts`, `test/cli/sweep.test.ts`,
`test/project/main-guard.test.ts`, `test/cli/spawn.test.ts`, `test/research/{runs,engine-run,fetch,sources,scanner}`,
`test/config.test.ts`, `test/job/synthesis.test.ts`. Logs: `node_modules/.rebuild-review/R-202.ac{1,2,3}.log`.

## Fails before

The main session's runs after review round 1's fixes (Decision 1):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-202.gate` → exit 0, 4126 / 4126, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-202.fails` → exit 0, the same 10
  files with the code of `HEAD` (`8febece7`): 270 tests, 240 pass, 30 fail. Of the three tests split from the prune
  test (Decision 1 (2)), "T-10: a scan prunes results and refusals older than 14 days and keeps the younger ones"
  (`+ ''` against `- 'pruned 1 result and 1 refusal older than 14 days\n'`, both old entries left) and "a scan's prune
  keeps the results of a question the queue still holds, however old" (ENOENT on the results folder `HEAD` never
  makes) fail; "a second scan the same day prunes nothing, however old an entry" passes at `HEAD`, which prunes
  nothing at all: it guards the new once-a-day stamp, and round 2's implementer saw it fail, alone, with the stamp
  removed (`## Round 2`). The new `lostRequest` test (Decision 1 (1)) is in `test/runtime/research-step.test.ts`,
  which does not load at `HEAD`; round 2's implementer saw it fail with the `hasResultsFolder` check removed. A-066's
  status test fails as in round 1.

The main session's runs (protocol step 4, D-146 (7)), round 1:
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-202.gate` → exit 0, 4123 / 4123, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-202.fails` → exit 0. It ran the 10
  changed test files with the code of `HEAD` (`8febece7`): 268 tests, 239 pass, 29 fail; the tool names every file as
  failing:
  - `test/runtime/research-step.test.ts`: the file does not load (no `src/runtime/research-step.ts`);
  - `test/job/filing.test.ts` (5): the report's file and header, the guessed reason cut to 200, the judgment with its
    open count, the judgment that is no synthesis, a cut try whose file `main` holds (`fileResearch is not a
    function`);
  - `test/research/requests.test.ts` (3): an R-200 record reads as `queued`; the later states with their fields; a
    record whose state and fields disagree is BAD_DATA (`questionRecords is not a function`);
  - `test/seat/research-account.test.ts` (6): the results folder, mode 0755, before the spool's file goes (ENOENT);
    the queue file removed after run 3 (`'collected run 3 of a question of project …: done'` and the queue file left,
    where the removal line was expected); the prune at 14 days (ENOENT on the results folder the scan never made); and
    the three collect tests whose collected end now holds the hand-off's route or whose failed run removes the queue
    file (Deviation 4);
  - `test/project/coverage-rule.test.ts` (1): a `file-research <folder>` commit of each of the three files is
    `uncovered`;
  - `test/cli/research.test.ts` (3): the two MAX_JOBS messages (Deviation 6) and "a question that ended done, refused
    or failed holds no slot";
  - `test/cli/status.test.ts` (2): the research questions' lines (`+ []`); and "A-066: limen status warns that
    limen-alerts.timer is not active and names the install command", **a test this ticket does not change**: its
    expected line is `` `    node ${ALERTS_TOOL} install --account <account>` ``, the checkout's absolute path, and in
    `fails-before.mjs`'s copy (`~/.cache/limen-rebuild-gate/fails-before-…/seat/alerts.ts`) the line passes the status
    renderer's width and wraps before `--account`; in the repository's checkout it fits, and the gate passes it. It
    fails by its checkout's path length, the same at every run, not at random (open point 4);
  - `test/help.test.ts` (6): the general help's four tests, the docs section's and `research submit --help`'s (the
    new summaries of Change 8);
  - `test/limit-registry.test.ts` (1) and `test/registry.test.ts` (1): the two new limits read `undefined`; the old
    summaries.

The implementer's runs, at `HEAD` code with the new tests in place:

- `node --test test/research/requests.test.ts` → exit 1, 16 tests, 13 pass, 3 fail:
  `TypeError [Error]: questionRecords is not a function` (the three record tests).
- `node --test --test-reporter=dot test/runtime/research-step.test.ts test/project/coverage-rule.test.ts test/limit-registry.test.ts test/registry.test.ts`
  → exit 1: `test/runtime/research-step.test.ts` fails to load (no `src/runtime/research-step.ts`); the coverage test
  gives `['uncovered', 'uncovered', 'uncovered']` for `['covered', 'covered', 'covered']`; the limit test reads
  `[undefined, undefined, undefined]` for both new limits; the registry test reads the old summaries.
- `node --test --test-reporter=dot --test-name-pattern="report-<n>|T-10: a guessed" test/job/filing.test.ts` → exit 1:
  `TypeError [Error]: fileResearch is not a function` (twice).
- `node --test --test-reporter=dot --test-name-pattern="…" test/seat/research-account.test.ts` → exit 1: no
  `results/<project>.<folder>` after a queue (ENOENT on `stat`); the queue file kept after run 3
  (`'collected run 3 of a question of project …: done'` where the removal line was expected); the prune test's
  ENOENT on the question's results folder.

`test/cli/status.test.ts`, `test/cli/research.test.ts` and `test/help.test.ts` were not run at `HEAD`;
`adrian-rebuild/tools/fails-before.mjs` covers them.

## Deviations from the ticket

1. **`src/spec/lanes.ts`** (not named in Change): `HeadCommit` takes an optional `board: "unchanged"`, so a research
   filing keeps HEAD's board. Without it, a commit in a project whose board is stale or missing would carry
   `spec/build.md`, which Change 5's "covers exactly" leaves uncovered, and publication would stop on it.
2. **`src/config.ts`** (not named): `file-research` added to `MAIN_MOVERS`, the value of `LIMEN_MAIN_BY` the hook on
   `main` lets pass.
3. **The research file names** (`RESEARCH_FILES`, `researchPath`) live in `src/project/coverage-rule.ts`, not in
   `src/research/requests.ts`: `published-copy.ts` imports the coverage rule, and an import of `requests.ts` from
   there closes a cycle through `routes.ts` (`RESEARCHERS` read before its initialisation, seen in
   `test/research/runs.test.ts`). The coverage rule checks the folder as one path segment, not by `FOLDER`.
4. **The route in the header** needs data the agents' side can read: the scan now writes the hand-off's route into the
   collected end (`RunEnd.route`, optional, absent in the runner's own end file). `test/seat/research-account.test.ts`'s
   collect test expects it; its test of a stale hand-off now uses a `done` run 1, since a failed run removes the queue
   file and the scan no longer visits that question.
5. **The prune keeps the results of a question `queue/` still holds**, beyond B10 (a)'s "older than the limit", so a
   prune never makes the scan hand run 1 of a `quota`-stopped question again.
6. **MAX_JOBS's message** now says "refuses until a research question ends or the owner raises maxJobs" (and "a job or
   a research question ends" when both hold slots), since a question's end now frees its slot (D-121);
   `test/cli/research.test.ts`'s `questionHolds` follows.
7. **Values settled by the session (D-183)**: `research-reason-characters` 200 (a reason is about 80 characters of
   Limen's words plus the source) and `research-results-days` 14 (two weeks for an agents' sweep that is down, against
   up to 200 MiB of fetched sources per question).
8. **Round 2: `src/limit-registry.ts`'s test pointer of `research-results-days`** is now the fragment "T-10: a scan
   prunes results and refusals older than 14 days": the registry's test (`test/limit-registry.test.ts`, "T-10: every
   limit names a test file that holds a test whose title holds the limit's fragment") needs a title that holds it, and
   the old fragment's "once a day" belongs to another of the three tests Decision 1 (2) asks for.
9. **A cut try's file is known by its title** (`src/job/filing.ts` `fileResearch`; review round 2's note 1, Decision
   2): Change 3's "with its header" is met by the file's first line, which names one file of one question; a check of
   the whole header would hold the question `pending`, and its slot, for good once a deployment between the two tries
   changed the header's form.

## Unmeasured

- The agents' account reading `/var/lib/limen-research/results/` and `refused/` by their modes, and one question filed
  end to end on a real project: unmeasured; no `## Measurement` metric (M-01–M-14) covers research; seat step 8.2
  verifies it.

## Open points

1. A results folder with no record is named on every sweep run until the prune removes it (14 days).
2. `src/project/modules.ts:14-16` said "though nothing runs a queued question yet (R-200, R-201)", false since R-210:
   rewritten in round 2 (Decision 1 (3)).
3. A damaged question record makes `limen status` and the research step fail with BAD_DATA, as a start's slot count
   does; the step names it each minute.
4. `test/cli/status.test.ts`'s A-066 test (unchanged here) expects the alerts' install command on one line with the
   checkout's absolute path, so it fails in a checkout whose path is long enough to wrap that line (`## Fails before`);
   the gate passes it in the repository's checkout, and `/opt/limen` on the seat is shorter still.

## Round 2

Review round 1's notes 1, 2 and 4, as `ticket.md` → Decision 1 (1)–(3) settles them; nothing else changed.

1. **Decision 1 (1), T-28** (`test/runtime/research-step.test.ts`): new test "a queued question with no spool request
   and no refusal but with its results folder stays queued past two sweep periods and holds its slot" (submitted 2.5
   minutes before, results folder made, spool file removed: no line, no failure, state `queued`, its folder in
   `queuedQuestions`). With `lostRequest`'s `hasResultsFolder` check removed for one run and restored at once, it fails:
   actual `[[], ['the research question 2026-12-11-does-the-page-say-so failed: request-lost, its request was lost'],
   'failed', []]`, expected `[[], [], 'queued', ['2026-12-11-does-the-page-say-so']]`.
2. **Decision 1 (2), T-29 (3)** (`test/seat/research-account.test.ts`): the prune test is three, with the helpers
   `resultNames`, `agedResults` and `agedRefusal`: "T-10: a scan prunes results and refusals older than 14 days and
   keeps the younger ones"; "a scan's prune keeps the results of a question the queue still holds, however old" (an
   equally old folder of no queued question goes, asserted first as the proof that the prune ran); "a second scan the
   same day prunes nothing, however old an entry". Each mechanism was removed for one run and restored at once, and only
   its own test failed: the 14-day cutoff (`pruned 2 results and 2 refusals`, nothing kept), the queue's exception (the
   queued question's folder pruned), the once-a-day stamp (`pruned 1 result and 1 refusal` on the second scan).
   `src/limit-registry.ts` follows (Deviation 8).
3. **Decision 1 (3), D-121**: `sweepProject`'s doc comment (`src/runtime/sweeping.ts`) names the research step between
   the quality wake and the quota resume, and a question whose filing or end fails among what it returns;
   `src/spec/lanes.ts`'s header names the research question's filing among `commitOnHead`'s callers, its
   `board: "unchanged"` that keeps HEAD's board, stale or missing, and that it never changes the board;
   `src/project/modules.ts`'s comment on `research` says that the research account's runner runs a question's two
   researchers and then its judge (R-210, R-214) and the agents' sweep's research step files their reports and judgment
   and ends the question (R-202), with no "yet". `src/project/modules.ts` joins the files the change touches.

Run from the repository root on 2026-12-11 (night run; full gate not run, D-161 (a)):

| Command | Exit | Counts |
|---|---|---|
| `node --test test/runtime/research-step.test.ts test/job/filing.test.ts test/project/coverage-rule.test.ts` (AC-1) | 0 | 66 tests, 66 pass, 0 fail |
| `node --test test/research/requests.test.ts test/seat/research-account.test.ts test/cli/status.test.ts test/cli/research.test.ts` (AC-2) | 0 | 146 tests, 146 pass, 0 fail |
| `node --test test/help.test.ts test/registry.test.ts test/limit-registry.test.ts` (AC-3) | 0 | 71 tests, 71 pass, 0 fail |
| `node --test test/structure.test.ts test/references.test.ts` | 0 | 88 tests, 88 pass, 0 fail |
| `npx tsc --noEmit` (AC-4) | 0 | — |
| `npx biome check --error-on-warnings seat src test` (AC-5) | 0 | 447 files |
| `git grep -n -i -e "nothing files" -e "nothing frees" -e "files a report yet" -e "nothing runs a queued" -- docs src seat` (AC-6 and the old `modules.ts` sentence) | — | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

The `git grep` printed no line; the shell tool showed no exit code for a run with no output. Logs:
`node_modules/.rebuild-review/R-202.r2.{ac1,ac2,ac3,scans}.log`.
