<!-- PL: Wynik R-215 (noc 11/12.12, zamknięty): krok badań przeglądu seata zostawia raz wake projektu rodzaju
`research`, kluczowany folderem pytania, gdy pytanie kończy się `done`, `refused` albo `failed`, a hook koordynatora
liczy nagłówek przy dostarczeniu z rekordu (liczba otwartych rozbieżności albo linia, rodzaj awarii, pliki) i z
odmowy w stanie konta badań, nigdy z tekstu modelu. `limen spawn researcher|judge` kończy się kodem 2
`ROLE_BY_RUNNER` przed modułem i trasami (`next` to `limen research submit` ze słowami zadania albo null), a `limen
continue` starego rekordu kodem 1. Runda 2 (12.12): cztery poprawki Decyzji 1 (nazwy testów z jednym kodem,
`-` w `researchNext` daje `limen research submit --help`, test sędziego i `--task-file`/`-` podzielony na trzy,
"no regular file" w `docs/commands.md`). Bramka sesji głównej zielona (4145/4145), fails-before 24 z 383 przy HEAD;
recenzja PASS w rundzie 2; siedem odchyleń z powodami, cztery otwarte punkty. -->

# R-215 outcome

## What was done

1. **The wake** (`src/project/project-wake.ts`): a project wake of kind `research`, keyed by the question's folder
   (`FOLDER` of `src/research/requests.ts`), folder `.limen/project-wakes/research-<folder>/`. Its header is computed
   at delivery, one line of the fact, then one of the command, from Limen's data alone:
   - `done`: `Research <folder>: Limen filed spec/research/<folder>/judgment.md, which holds <n> open divergences,
     counting each one resolved with a guessed citation.` (the record's validated count; `1 open divergence` in the
     singular), or `…, which is no synthesis, since its line <n> breaks the form.`; then `Read it and settle each open
     divergence yourself; ask the owner a true tie with limen ask --kind decision.` (T-35 Check, T-35 (4)).
   - `refused`: `Research <folder> was refused: <CODE>: <message>.` from the research state's
     `refused/<project>.<folder>.json`, never the copy in the record, which a job can write; then `Fix what the refusal
     names and run limen research submit again.`
   - `failed`: `Research <folder> failed: <kind>, with <file names> filed in spec/research/<folder>/.` (or `with nothing
     filed.`); then `Its detail is in .limen/research/<folder>.json; run limen research submit again once its cause is
     gone.` The detail, which can hold an engine's text, never reaches the header (B14, A-008).
   - `gone` (no header) while the record is gone, damaged, a link, a FIFO or larger than 8 MiB, or holds a `queued`
     question, and for `refused` while the research state holds no readable refusal. The record and the refusal are read
     with the module's no-wait guarded read (`regularFile`: `O_NOFOLLOW | O_NONBLOCK`, a regular file with one name,
     bounded), through the one validators of `src/research/requests.ts` (`questionRecordIn`, `refusalIn`).
2. **The research step** (`src/runtime/research-step.ts`): `ended` (refused, failed) and the judgment's filing (done)
   leave the wake right after the record is written; each run also leaves the wake of every ended question that has none
   (a run cut between the record and the wake), which is a no-op once the folder is there, delivered or not.
3. **The refusals**: the role table's flag `startedBy: "runner"` on `researcher` and `judge`
   (`src/runtime/roles.ts`, `startedByRunner`, `runnerRoleRefusal`, code `ROLE_BY_RUNNER`).
   - `limen spawn researcher|judge` (`src/job/spawning.ts` `askedSubject` → `runnerSpawn`, inside `validateSpawn`
     before the task is read, the module's switch and any route): exit 2, class `usage`. A researcher's `next` is
     `limen research submit '<task words>'` (`limenCommand`, as `NextOf` builds from words); with `--task-file`, `-` or
     no words, and for a judge, `next` is null. A `researcher` list in `routes.json` gives no `ROUTE_MISSING`, the module
     off no `MODULE_OFF`; nothing is read or written.
   - `limen continue` of an older researcher's or judge's record (`src/job/continuation.ts`, before
     `requireJobModules` and the route): exit 1, class `refused`, `next` null.
   - `src/old-names.ts`: the `--role` flag's `instead` names `limen spawn quality` and `limen research submit
     "question"`, no `limen spawn researcher "task"`; its `next` for `--role researcher` is `limen research submit` with
     the old task words, and for `--role judge`, or with no words, stdin's `-` (round 2) or a task file, `limen research
     submit --help`, as spawn's own refusal takes `-` as no words.
   - `src/registry.ts`: `ROLE_BY_RUNNER` declared on `spawn` and `continue`.
   - Old records of either role still read, and `limen migrate` still counts them (the role table keeps both roles and
     their module).
4. **Docs** (D-121): `docs/commands.md` (the exit-code table's rows 1 and 2, `REMOVED`'s `next` list, the start
   section's intro and its `--role` sentence, a new **Research roles** paragraph, a new **Wake** part of Research
   questions with the three header forms and, as the wake's `gone` reason says, a record that is "no regular file");
   `docs/setup.md` (the routes list's research roles, the modules list,
   `MODULE_OFF`'s roles and `ROLE_BY_RUNNER`); `docs/jobs.md` (the Wakes table gets a **Research question** row, beside
   **Group lead**, the one other row that names a project wake's kind).
5. **Tests** (T-28 (4), T-29): new tests in `test/project/project-wake.test.ts` (8), `test/runtime/research-step.test.ts`
   (4), `test/cli/spawn.test.ts` (6 `ROLE_BY_RUNNER`, three of them the round-2 split), `test/cli/continue.test.ts` (3
   `ROLE_BY_RUNNER`), `test/cli/migrate.test.ts` (1), `test/cli/old-names.test.ts` (2: the `instead` line, and since
   round 2 `--role researcher -`); existing tests whose subject was a researcher's spawn or continuation moved
   (Deviation 6). Fixture: `publishResearcherList` in `test/plant.ts`.

## Proof

Round 2, run from the repository root on 2026-12-12 by the implementer after the fixes (the full gate by the main
session, D-161 (a)):

| Command | Exit | Counts |
|---|---|---|
| `node --test test/project/project-wake.test.ts test/runtime/research-step.test.ts` (AC-1) | 0 | 67 tests, 67 pass, 0 fail |
| `node --test --test-timeout=180000 test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/migrate.test.ts test/cli/old-names.test.ts` (AC-2) | 0 | 316 tests, 316 pass, 0 fail |
| `node --test --test-name-pattern="ROLE_BY_RUNNER" --test-reporter=spec test/cli/spawn.test.ts test/cli/continue.test.ts` | 0 | 9 tests, 9 pass, 0 fail |
| `node --test --test-name-pattern="spawn --role" --test-reporter=spec test/cli/old-names.test.ts` | 0 | 3 tests, 3 pass, 0 fail |
| `node --test --test-timeout=180000 test/structure.test.ts test/registry.test.ts test/references.test.ts test/help.test.ts` | 0 | 141 tests, 141 pass, 0 fail |
| `npx tsc --noEmit` (AC-3) | 0 | — |
| `npx biome check --error-on-warnings src test` (AC-4) | 0 | 428 files |
| `git grep -n -F 'limen spawn researcher \"task\"' -- src/old-names.ts` (AC-5) | 1 | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-215.gate` (the main session, 2026-12-12, round 2) | 0 | 4145 tests, 4145 pass, 0 fail; the tools' tests 869, 869 pass |

AC-2 counts 316 tests, 313 in round 1 plus the old-names test of `-` and the two more tests of the split.

Round 1, run from the repository root on 2026-12-11 by the implementer, and the gate by the main session:

| Command | Exit | Counts |
|---|---|---|
| `node --test test/project/project-wake.test.ts test/runtime/research-step.test.ts` (AC-1) | 0 | 67 tests, 67 pass, 0 fail |
| `node --test --test-timeout=180000 test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/migrate.test.ts test/cli/old-names.test.ts` (AC-2) | 0 | 313 tests, 313 pass, 0 fail |
| `npx tsc --noEmit` (AC-3) | 0 | — |
| `npx biome check --error-on-warnings src test` (AC-4) | 0 | 428 files |
| `git grep -n -F 'limen spawn researcher \"task\"' -- src/old-names.ts` (AC-5) | 1 | no line |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-215.gate` (the main session, 2026-12-12, round 1) | 0 | 4142 tests, 4142 pass, 0 fail; the tools' tests 869, 869 pass |
| `node --test --test-timeout=180000 test/structure.test.ts test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts test/research/requests.test.ts test/hook/wake.test.ts test/cli/sweep.test.ts test/references.test.ts` (last run) | 0 | 294 tests, 294 pass, 0 fail |
| `node --test --test-timeout=180000 test/structure.test.ts test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts test/research/requests.test.ts test/limit-registry.test.ts test/references.test.ts test/templates.test.ts` (before the formatting and the docs) | 0 | 201 tests, 201 pass, 0 fail |
| `node --test --test-timeout=180000 test/hook/wake.test.ts test/cli/research.test.ts test/cli/sweep.test.ts test/s1-spawn.test.ts test/research/engine-run.test.ts test/job/filing.test.ts` (before the formatting and the docs) | 0 | 195 tests, 195 pass, 0 fail |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

The `git grep` printed no line, so it exits 1 (no match). AC-6 (judgment): the
headers hold the folder, Limen's paths, the record's integers and file names, the failure's kind and the research
state's refusal, and the spawn and continuation tests compare the shared snapshot before and after.

## Fails before

The implementer's runs with the new tests in place and `src/` at `HEAD` (`cedf7634`):

- `node --test --test-name-pattern="research" --test-reporter=spec test/project/project-wake.test.ts` → 8 tests, 0
  pass, 8 fail: `TypeError [Error]: Cannot read properties of undefined (reading 'header')` (no kind `research` in
  `KINDS`), and `… (reading 'key')` for the wake left once.
- `node --test --test-name-pattern="wake" --test-reporter=spec test/runtime/research-step.test.ts` → 4 tests, 0 pass,
  4 fail: no wake is left, e.g. `actual: [ [], [], [] ]`, `expected: [ [], [ 'research
  2026-12-11-does-the-page-say-so' ], [ 'research 2026-12-11-does-the-page-say-so' ] ]`; `actual: [ 'refused', [] ]`;
  `actual: [ 'failed', [] ]`.
- `node --test --test-name-pattern="ROLE_BY_RUNNER|MODULE_OFF: a continuation of a quality" --test-reporter=spec
  test/cli/continue.test.ts` → 4 tests, 1 pass (the moved `MODULE_OFF` test), 3 fail: the continuation of a researcher
  record starts a job (the snapshot gains it); with the module off `{ class: 'refused', code: 'MODULE_OFF', … }`; with a
  `researcher` list `[ 4, { class: 'environment', code: 'ROUTE_MISSING', … } ]`, each where `[ 1, { class: 'refused',
  code: 'ROLE_BY_RUNNER', next: null } ]` was expected.
- `node --test --test-name-pattern="ROLE_BY_RUNNER|team's worker|lone --" --test-reporter=spec test/cli/spawn.test.ts`
  → 13 tests, 8 pass, 5 fail: the four `ROLE_BY_RUNNER` tests, and the `--` test before its assertion took the group
  packet ahead of the words (fixed in the test, below); the moved team's-worker tests pass at `HEAD`, as tests moved to
  a role that keeps the old behaviour should.
- `node --test --test-name-pattern="spawn --role|--task-file --tab" --test-reporter=spec test/cli/old-names.test.ts` →
  3 tests, 1 pass, 2 fail: `--role researcher`'s `next` is `limen spawn researcher 'read the notes'` and `--role
  judge`'s `limen spawn judge …`; the line still teaches `limen spawn researcher "task"`.
- `test/cli/migrate.test.ts`'s new test passes at `HEAD` by design: it guards that the role table's new flag keeps an
  older researcher's record counted (the ticket's Migration).

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-215.fails`
(2026-12-12) → exit 0: the changed test files at `HEAD` `cedf7634` (`test/cli/continue.test.ts`,
`test/cli/migrate.test.ts`, `test/cli/old-names.test.ts`, `test/cli/spawn.test.ts`,
`test/project/project-wake.test.ts`, `test/runtime/research-step.test.ts`) → 380 tests, 359 pass, 21 fail, each a test
this ticket adds or changes:
- `test/cli/continue.test.ts` (3): the three `ROLE_BY_RUNNER` continuations (an older researcher's or judge's job; with
  the research module off; with a `researcher` list of two in the routes file).
- `test/cli/old-names.test.ts` (2): "REMOVED: spawn --role and spawn --review exit 2, name the new form built from the
  old words in next, …" and "REMOVED: the line of spawn --role names limen research submit for a research question, …".
- `test/cli/spawn.test.ts` (4): the four `ROLE_BY_RUNNER` spawns (module off; module on; a `researcher` list of two; a
  judge, and a researcher with `--task-file` or `-`).
- `test/project/project-wake.test.ts` (8): the research wake's headers of a refused, a done, a done no-synthesis and a
  failed question; no header for a damaged, gone or queued record or a gone refusal, a symbolic link, a FIFO; the wake
  left once in its folder.
- `test/runtime/research-step.test.ts` (4): one wake for a question that ends done, refused, failed, and the wake of a
  question that ended with none.

Round 2, the implementer's run of the three test files the fixes change, with `test/plant.ts`, at `HEAD` `cedf7634`:
`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-215-r2.fails test/plant.ts
test/cli/old-names.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` (2026-12-12) → exit 0: 236 tests, 224
pass, 12 fail, each a test this ticket adds or changes:
- `test/cli/old-names.test.ts` (3): round 1's two, and the new mechanism test of Decision 1 (2), "REMOVED: spawn --role
  researcher - names the help of limen research submit in next, since - carries no task words", whose `next` at `HEAD`
  is `limen spawn researcher -` where `limen research submit --help` is expected. At round 1's tip, before the fix,
  `node --test --test-name-pattern="spawn --role researcher -" --test-reporter=spec test/cli/old-names.test.ts` → 1
  test, 0 pass, 1 fail, with `next: 'limen research submit -'`.
- `test/cli/spawn.test.ts` (6): the three renamed or kept spawns of round 1 (module off, "… exits 2 before the module's
  switch is read, …"; module on; a `researcher` list of two, "… exits 2 with no refusal of a missing route, …"), and
  the three tests of the split (Decision 1 (3)): "… a judge spawn exits 2 with no next …", which starts a job at `HEAD`
  (`class: 'ok'`, a job folder in the snapshot); "… a researcher spawn whose --task-file names a folder exits 2 with no
  next before the file is read, …", `BAD_TASK_FILE` at `HEAD`; "… a researcher spawn with - and an empty stdin exits 2
  with no next before stdin is read, …", `NO_TASK` at `HEAD`.
- `test/cli/continue.test.ts` (3): the three continuations, two renamed (Decision 1 (1)): "… exits 1 before the
  module's switch is read …" and "… exits 1 with no refusal of a missing route, …".

The main session's run after round 2, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-215.fails` (2026-12-12) → exit 0: the six changed test files at `HEAD` `cedf7634` →
383 tests, 359 pass, 24 fail: round 1's 21 (with the four renamed names and the split test in three) and the new
old-names test of `-`, each a test this ticket adds or changes.

## Round 2

The four fixes of `ticket.md` → Decision 1 (review round 1, notes 2, 4, 7 and 8), nothing else:
1. T-29 (2): the four test names that held a second refusal code keep `ROLE_BY_RUNNER` as their one identifier and say
   the rest in words: `test/cli/spawn.test.ts` "… exits 2 before the module's switch is read, …" and "… exits 2 with no
   refusal of a missing route, …"; `test/cli/continue.test.ts` "… exits 1 before the module's switch is read …" and "…
   exits 1 with no refusal of a missing route, …". The assertions are unchanged.
2. T-37: `researchNext` (`src/old-names.ts`) takes stdin's `-` as no words, as `runnerSpawn` does, so `limen spawn
   --role researcher -` names `limen research submit --help`; the new test in `test/cli/old-names.test.ts` failed
   before the fix and fails at `HEAD` (Fails before, round 2).
3. T-29 (3): the test of a judge and a researcher with `--task-file` or `-` (`test/cli/spawn.test.ts`) is three tests,
   each with `ROLE_BY_RUNNER` as its one identifier and the snapshot compared, through one local helper
   (`refusedByRunner`): a judge spawn; a researcher spawn whose `--task-file` names a folder, before the file is read;
   a researcher spawn with `-` and an empty stdin, before stdin is read.
4. D-121: `docs/commands.md` → the research wake's paragraph says "no regular file", as the wake's `gone` reason does.

## Deviations from the ticket

1. **`src/registry.ts`** (not named in Change): `ROLE_BY_RUNNER` is declared on `spawn` and `continue`, as T-28 (1)
   wants every refusal a command gives declared in its entry.
2. **The old `--role` flag's `next`** (`src/old-names.ts` `spawnNext` → `researchNext`), beyond its `instead`: it named
   `limen spawn researcher '<task>'`, which now exits 2 itself (T-37: no `next` is itself a usage error); it names
   `limen research submit '<task>'`, and `limen research submit --help` for a judge or when no words carry over, since a
   `NextOf` has no null. `docs/commands.md`'s `REMOVED` list follows.
3. **Wording of the headers** (4(a) 2 gives example forms): the refused command is `Fix what the refusal names and run
   limen research submit again.`, not `Rewrite the question …`, since the scan also refuses `MODULE_OFF` and
   `ROUTE_MISSING` (`seat/research-account.ts` `checkedRequest`), which no rewrite mends; the done command starts `Read
   it and`, as one line serves a count and a judgment that is no synthesis; the count is `counting each one resolved with
   a guessed citation` in place of `(M of them …)`, since the record holds one count (the ticket's Problem); the failed
   form, which 4(a) 2 does not give, names the kind, the files filed and the record's path.
4. **New exports of `src/research/requests.ts`** (`questionRecordFile`, `questionRecordIn`, `refusalFile`, `refusalIn`):
   the hook computes headers synchronously, `readRefusal` is async, and `readQuestion` reads with `readFileSync`, which
   would wait on a FIFO a job put at the record's path; so the wake reads both files with its own guarded read and parses
   them through the module's one validators. Its bound, `QUESTION_FILE_BYTES` 8 MiB, is a code constant as
   `FINAL_RESULT_BYTES` is (a record holds a failure's detail of up to the 1 MiB end file, up to six bytes a character
   in JSON).
5. **A wake for an ended question that has none**: each run leaves it (T-38 (3), as the escalation step does), so a run
   cut between the record and the wake loses no wake. A question that ended before R-215 is deployed gets one wake at the
   first run after; none is on the seat, where research stays off until step 8.2.
6. **Tests moved off a researcher** (the ticket requires the refusal): in `test/cli/spawn.test.ts` the task-word tests
   (`--` dropping, `NO_TASK`, `BAD_TASK_FILE`, `TASK_TWICE`, `TASK_FILE_UNREADABLE`, `SEVERAL_TICKETS`, no ticket
   recorded, the label of no ticket) now spawn a team's worker, the one command-line spawn that still takes task words
   (R-181); "MODULE_OFF: a researcher spawn …" and "a researcher spawn with the research module on starts its job …"
   became `ROLE_BY_RUNNER` tests; "a researcher spawn keeps its task words, which are its job's task" (R-181 Decision
   (4): "until its stage 8 ticket") is removed, the `--` test keeping that mechanism. In `test/cli/continue.test.ts` the
   judge and the researcher leave `CONTINUED` (A-051's continuation goldens), and "MODULE_OFF: a continuation of a
   researcher job …" became a quality pass's. In `test/cli/old-names.test.ts` the `--task-file --tab` test spawns a
   `team` (group module on), whose spawn reads the file.
7. **`test/plant.ts`** (not named): `publishResearcherList`, used by the spawn and continue tests.

## Unmeasured

- The wake's delivery in a live coordinator session and the coordinator's handling of it (it settles open divergences
  itself and asks the owner only true ties, T-35 (4)): unmeasured; no metric of `plan.md` → `## Measurement` covers
  research (M-08 counts owner touchpoints by kind once research runs); seat step 8.2 verifies the wake.

## Open points

1. **Orphaned goldens**: `test/runtime/context-message/judge-continuation.md` and `researcher-continuation.md` are read
   by no test now (no continuation of either role starts). Removing them needs `git rm` of paths the ticket's Change
   does not name; review round 1 sends them to R-078's note in `## Tickets` (`review.md`, note 6), so round 2 keeps
   them.
2. **The help line of `spawn`** (`src/registry.ts` summary, `test/help.test.ts:72`, `docs/commands.md:42`) still says
   "a module role with its task", and `--task-file`'s about "a module role's task": no module role takes a task from
   the command line now (a group's member spawns a worker with its words). Changing it changes the help goldens, which
   the ticket does not name; a candidate: "start a worker or reviewer by FNNN, quality with Limen's task, a group
   member's job with its task". Both review rounds answer T-18 that the line still holds, since the group module's
   `team` and `group-member` roles take task words, so it stays.
3. **The hook's log and toast** name a project wake by `wake.key.slice(0, 12)` (`hook/wake.ts:969`), so a research wake
   reads `the research wake of 2026-12-11-d`; `hook/wake.ts` is outside the Change's files.
4. **The quota resume** of an older researcher's or judge's job (a record from before R-210 stopped by the 5-hour
   limit) now fails each sweep with `ROLE_BY_RUNNER`, as it failed with `MODULE_OFF` while the module was off; the seat
   holds no such record (research off).
