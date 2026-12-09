<!-- PL: Wynik R-189: każda linia `limen status` i `limen board` przechodzi przez jedno zawijanie
`wrappedView` w `src/word-cut.ts` (reszta 4 spacje głębiej), dokąd przeniesiono też `wrapped`; porzucony job nie jest
kandydatem, a jego linia w „Abandoned work” ma etykietę z rekordu (folder joba albo archiwum). `limen status` w worktree
joba bierze korzeń projektu przez `gitCommonDir`, głowa zgłasza część, której nie przeczyta, jako `unknown (<CODE>: …)`
i idzie dalej, `--ticket` filtruje jej In progress, a linia oczekiwania w „Open questions” ma ticket; tablica i wake
biorą ticket joba z rekordu. Odstępstwo: `jobFeatures` zostaje, bo wołają go jeszcze `landing.ts` i `resuming.ts`.
BLOCKED implementera (25 testów `github` poza TMPDIR bramki) rozstrzygnięty: bramka sesji głównej 3607/3607, narzędzia
800/800; `fails-before.mjs` 15 ze 130 na HEAD. Stan: zamknięty, recenzja PASS w rundzie 1 (dwie uwagi do `docs/`
poprawione, dwie przyjęte). -->


# R-189 outcome

## What was done

- Change 2, `src/word-cut.ts`: `wrapped` moves here from `src/owner/questions.ts`, unchanged but for its last
  parameter's name (`room`, since the module exports `width`) and its default, the registry's `line-width` read here
  (`VIEW_WIDTH`). A new `wrappedView(text)` leaves each line of a view within the line width as it is (counted in code
  points, as `width` counts T-10's characters) and lays a longer one out by `wrapped` after its own indent, the rest 4
  spaces deeper (D-244 (10), Decision (1)). Its importers follow: `src/owner/questions.ts`, `src/project/owner-view.ts`,
  `src/job/signals.ts` and `hook/communication.ts` import `wrapped` from `src/word-cut.ts`. The module's header says
  what it holds now.
- Change 2, `src/limit-registry.ts` → `line-width`: a new place `src/word-cut.ts` `wrappedView`; the generated row of
  `docs/setup.md` → Limit registry follows (A-084's test compares it).
- Change 3, `src/project/summary.ts`:
  - `projectStatus` builds its lines as before and returns `wrappedView(lines.join("\n"))`, so every part, the rows of
    `--all` included, is within 100 characters, and the parts that bound their own lines (the head, the questions, an
    owner decision cut with `…`, the copy line) keep their form.
  - `readJobFiles` reads the record's `abandoned` marker; `scanJob` puts no abandoned job into `scan.finished`, so it is
    neither a candidate nor a failed or stopped job with unlanded commits (D-244 (11); see Deviations, note 2).
  - `abandonLines` is async and adds the label of the record of the branch's id, read from `.limen/jobs/<id>` or from
    the job archive (`archivedJobs`), nothing when neither holds a record, for an id that is no single folder name, or
    for a folder an older Limen wrote (`unmigratedFolder`, as `src/job/rounds.ts` skips it): `  limen/abandon/<id> ·
    <commit> · <label>`, with ` · repo <repo>` last, as every other line of status ends with it (`abandonedLabel`).
  - The root is `statusRoot(cwd)`: in a linked worktree the primary checkout (`primaryCheckout`: the parent of the
    folder `gitCommonDir` names, when that folder is a `.git` and the checkout around `cwd` is another one), then as
    before, `.limen/jobs` there or `limenRoot`. `LIMEN_CONTEXT_ROOT` is not read (Decision (4)).
  - `ownerParts` gets `--ticket`'s number. The header comment and the doc comments say all of this.
- Change 4, `src/project/owner-view.ts`: each part renders through `readPart(label, read)`; a read that throws a
  `LimenError` gives `<label>: unknown (<CODE>: <message>)`, the message on one line (`oneLine`), wrapped at the line
  width, and the other parts still print; any other error throws (Decision (2)). `ownerParts(root, window, ticket?)`
  passes the number to `progressLines`, which keeps only the jobs whose record's `ticket` names it (Decision (3)); Done
  and Waiting for you take no filter, and status passes the same `status-days` window with `--all` as without it. The
  footer's call (`hook/communication.ts`) gives no ticket, so it is unchanged.
- Change 5, `src/owner/questions.ts`: `questionLines` passes `questionTicket(entry)` (`src/job/rounds.ts`) to
  `waitingLine`, so the Open questions part writes `(Q-NNN, FNNN)` as the head does (D-244 (14)). The import makes a
  cycle `questions.ts` ↔ `rounds.ts`, safe at load since neither module uses the other's bindings at its top level
  (the tree had 6 such cycles before).
- Change 6, `src/spec/board-jobs.ts`: a `BoardJob` holds `ticket`, the number of its record's `ticket`
  (`ticketNumberOf`), and no `features`; a Now line lists the jobs of its number, and a running job whose ticket is no
  Now line, or that names none, goes under `Running without an active ticket:`. `task.md` and the commit subjects are
  no longer read (`readOptional` and `commitList` leave the imports). `projectBoard` returns `wrappedView(…)`.
  `src/job/job.ts`: only the doc comment of `jobFeatures` changes, since the board no longer reads it (see
  Deviations, note 1).
- Change 7, `hook/wake.ts`: `shortLabel(label, ticket)` takes the number of the record's `ticket` (`recordTicket`). With
  none it returns the label as it is; a label that ends with that number, as every built label does, passes unchanged;
  otherwise it moves that number, and no other, to the end (the older `FNNN-slug words` form keeps its order).
  `FinishedJob` gains `ticket`; the running entries carry their short name, which the tab title reuses. The
  `ticket-number.ts` import goes.
- Change 8, `docs/commands.md`: Inspect jobs → the head over `status-days` with `--all` too and `--ticket` on its In
  progress; the `<label>: unknown (<CODE>: <message>)` line; a paragraph on the wrap and on the root in a job's
  worktree; the abandoned job in the two inbox parts; `(Q-NNN, FNNN)` in Open questions; the label on the Abandoned
  work line; the head's In progress in the `--ticket` list. Tickets and the board → The board: a job's ticket is its
  record's, `Running without an active ticket:` for a running job of no active ticket or none, and the wrap.
- Change 1, tests:
  - `test/cli/status.test.ts`, eight new tests: the width of `limen status` and `limen status --all` in a workspace
    with a running job of a 40-character label in `api`, a candidate on a long branch, a stuck job, a refusal, a long
    coordinator line and a long owner decision (no line over 100; the candidate's line goes on 6 spaces in, its words
    whole; the running line goes on 6 spaces in and ends with ` · repo api`; the decision keeps its `…`); the label on
    an abandon branch's line; an abandoned job under no Candidates line; an abandon branch no record holds, its commit
    alone; status in a linked worktree of the plant (`Project <root>`, no copy line, the project's running job); a
    published commit the local repository lacks (`Done: unknown (GIT_FAILED: fatal: bad object <sha>)`, then `In
    progress: nothing`, `Waiting for you: nothing` and the rest, exit 0); `(Q-007, F001)` under Open questions; `--ticket
    F001` and the head's In progress; BAD_DATA for a question file that does not parse. Helpers: `unwrapped` and
    `joinedLines` join a wrapped line back for the assertions; `plantedWorkspace` (from the workspace test), and
    `plantedJob` and `plantRefusal` take a project root.
  - `test/cli/status.test.ts`, existing tests that the wrap or D-244 (11) and (14) change: the escalation's and the
    migrated requests' waiting lines name their tickets; the workspace abandon line names the archived record's label;
    the refusal, copy, stuck, advisory, silence, candidate and `--all` tests read their lines through `unwrapped`; the
    two BAD_DATA refusal tests compare without blanks (see Open points, 2); one title says "as one line, wrapped".
  - `test/owner/questions.test.ts` (new): `coordinatorQuestions` without `unread` throws BAD_DATA naming the file;
    with `unread` it returns the question that parses and collects the file's path.
  - `test/cli/board.test.ts`: the width with a 40-character label (`  - running: …, started` and `      just now)`);
    a job whose label names F002 shows under F001, its record's ticket, alone; a running job of no ticket shows under
    `Running without an active ticket:`. The existing test's record now names `TICKET`.
  - `test/hook/wake.test.ts`: two tests, `limen 1 · Port F003 dates · worker r1 · F007 think` for a record of F007, and
    `limen 1 · fix F001 by hand · worker think` for a record of no ticket.
  - `test/word-cut.test.ts` (new): a line within the width stays as it is, blanks and empty lines included; longer
    lines go on 4 spaces deeper than their own indent, words whole.

## Proof

From the repository root, on 2026-12-09, after the last change (D-161 (a): the scope's tests, tsc, `check.mjs` and
Biome; the main session runs the full gate):

- AC-1: `node --test --test-concurrency=4 test/cli/status.test.ts` → exit 1 on the first run after the source change,
  66 tests, 62 pass, 4 fail: four existing tests that read a line the wrap now splits (the advisory, `--all`, the
  candidate with open checks and the stuck job). After they read through `unwrapped`: the 4 and the silence test →
  exit 0, 5 pass. I did not run the whole file again: no file under `src/` or `hook/` and no other test of the file
  changed after the first run, so the file holds 66 tests, 66 pass across the two runs.
- AC-2: `node --test test/owner/questions.test.ts` → exit 0, 2 tests, 2 pass; `node --test test/word-cut.test.ts` →
  exit 0, 2 tests, 2 pass.
- AC-3: `node --test test/cli/board.test.ts` → exit 0, 4 tests, 4 pass; `test/spec/board-view.test.ts` → within the
  run below, pass.
- AC-4: `node --test test/hook/wake.test.ts` → exit 0, 60 tests, 60 pass; `node --test test/job/job.test.ts` → exit 0,
  4 tests, 4 pass.
- AC-5 and the scans: `node --test --test-concurrency=4 test/structure.test.ts test/references.test.ts
  test/registry.test.ts test/outcome.test.ts test/final-line.test.ts test/help.test.ts test/limit-registry.test.ts
  test/templates.test.ts test/spec/board-view.test.ts test/job/job.test.ts test/project/owner-view.test.ts
  test/project/git.test.ts` → exit 0, 285 tests, 285 pass, 0 fail.
- The CLI tests that read status lines: `node --test --test-concurrency=4 --test-timeout=180000
  test/cli/abandon.test.ts test/cli/continue.test.ts test/cli/old-names.test.ts test/cli/workspace.test.ts
  test/cli/land-refusals.test.ts test/cli/answer.test.ts test/cli/decide.test.ts test/cli/migrate.test.ts` → exit 0,
  302 tests, 302 pass, 0 fail.
- The other readers of status, the board, `wrapped`, `jobFeatures` and the footer: `node --test --test-concurrency=4
  --test-timeout=180000 test/hook/communication.test.ts test/s1-spawn.test.ts test/cli/group.test.ts
  test/cli/ticket.test.ts test/cli/sweep.test.ts test/spec/ticket-migration.test.ts test/job/landing.test.ts
  test/job/filing.test.ts test/runtime/owner-step.test.ts test/runtime/launcher.test.ts test/runtime/pruning.test.ts
  test/project/lanes.test.ts test/cli/github.test.ts test/cli/old-hosted.test.ts test/cli/land.test.ts
  test/cli/spawn.test.ts test/cli/stats.test.ts test/job/signals.test.ts test/runtime/resuming.test.ts
  test/s8-groups.test.ts` → exit 1; 742 tests, 717 pass, 25 fail. All 25 are `github poll` and `github work` tests
  of `test/cli/github.test.ts`; 19 say `unsafe owner or permissions on /tmp` with `{"class":"environment","code":
  "GITHUB_CONFIG",…}`, and the other 6 fail after the same refusal (exit 4, or a claim file the refused poll never
  wrote). See Open points, 4; I did not run that file again.
- `npx tsc --noEmit` → exit 0, no output.
- AC-8: `npx biome check --error-on-warnings src/word-cut.ts src/project/summary.ts src/project/owner-view.ts
  src/owner/questions.ts src/spec/board-jobs.ts hook/wake.ts` with the other changed files (`hook/communication.ts
  src/job/signals.ts src/job/job.ts src/limit-registry.ts` and the five test files) → exit 0, 15 files, no fixes.
  `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors". `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0, 44 files.
- AC-6 and AC-7 are the main session's runs (protocol step 4): `fails-before.mjs` → exit 0 (`## Fails before`);
  `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-189.gate` → exit 0, the product's tests
  3607/3607 and the tools' 800/800, `test/cli/github.test.ts` among them in the gate's private TMPDIR.

## Fails before

My runs of the new and changed tests against the unchanged source, before any edit of `src/`, `hook/` or `docs/`:

- `node --test --test-name-pattern=… test/cli/status.test.ts` (the new tests and the changed abandon tests) → exit 1;
  10 tests, 2 pass, 8 fail:
  - `limen status lists each limen/abandon/<id> branch of the project with its commit and its job's label`: `+ '
    limen/abandon/2026-12-09-f001-the-demo-plant-has-worker-r-dd337716 · 7b7811c'` for `- '… · 7b7811c · The demo
    plant has… · worker r1 · F001'`.
  - `limen status lists an abandoned job under no Candidates to inspect line, by its record's abandoned marker`: `+
    'Candidates to inspect (1):', '  The demo plant has… · worker r1 · F001 (…-8751a2ac) · limen/…-8751a2ac'` for `-
    'Candidates to inspect (0):', '  none'`.
  - `limen status in a workspace lists the abandon branch of a workspace repository after retire moved its job`: `+ '…
    · 2a0d32c · repo api'` for `- '… · 2a0d32c · The demo plant has… · worker r1 · F001 · repo api'`.
  - `T-10: every line of limen status and of limen status --all is at most 100 characters, …`: 15 lines over 100,
    among them the running line (135 characters), the candidate's, the stuck job's, the refusal's, the coordinator's
    and the three `--all` rows; the candidate's line on one line.
  - `limen status in a job's worktree reports the project: …`: `+ 'Project /tmp/limen-plant-FedhpC/.repo-limen-worktrees/
    2026-12-08-f001-worker-1a2b3c4d'` for `- 'Project /tmp/limen-plant-FedhpC/repo'`, the copy line `NO_PUBLISHED_COPY:
    …/published/40bdbf5243a1 is missing; see deployment step 5.1`, and no running job.
  - `T-01: limen status with a published commit the local repository lacks …`: exit 4, the output `fatal: bad object
    0123456789abcdef0123456789abcdef01234567`, no head.
  - `limen status lists a question of a ticket under Open questions as waiting for owner with (Q-NNN, FNNN)`: `+ '…
    time? (Q-007)'` for `- '… time? (Q-007, F001)'`.
  - `T-24: limen status --ticket F001 holds only the running jobs whose record names F001 under the head's In progress`:
    `+ [ '  F001 worker', '  F002 worker' ]` for `- [ '  F001 worker' ]`.
  - Passing at HEAD, as they must: the abandon branch no record holds, and BAD_DATA for a question file that does not
    parse (it pins the refusal R-138 relies on). The escalation and migrate tests, changed to `(Q-NNN, FNNN)`, fail at
    HEAD on that line as well (not in this run).
- `node --test test/cli/board.test.ts` → exit 1; 4 tests, 1 pass, 3 fail: the width test (`+ '  - running: The import
  reads both · worker r1 · F001 (`2026-12-08-f001-worker-1a2b3c4d`, started just now)'`, 105 characters, on one line);
  the label test (the job's line also under `- The other ticket (F002)`); the no-ticket test (the job under F001, no
  `Running without an active ticket:`). The existing first test passes at HEAD.
- `node --test --test-name-pattern="T-24: the status line" test/hook/wake.test.ts` → exit 1; 2 tests, 0 pass, 2 fail:
  `+ 'limen 1 · Port dates · worker r1 · F007 · F003 think'` for `- 'limen 1 · Port F003 dates · worker r1 · F007
  think'`, and `+ 'limen 1 · fix by hand · worker · F001 think'` for `- 'limen 1 · fix F001 by hand · worker think'`.
- `node --test test/word-cut.test.ts` → exit 1: `SyntaxError: The requested module '../src/word-cut.ts' does not
  provide an export named 'wrappedView'`. `node --test test/owner/questions.test.ts` → exit 0, 2 pass: it pins
  behaviour that does not change (the ticket's note of R-138).

AC-6, the main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-189.fails test/cli/status.test.ts test/cli/board.test.ts test/hook/wake.test.ts` →
exit 0; at HEAD (`3284c680`, the ticket's base `7aac9e3d` and a `State:` commit) the three files ran 130
tests, 115 pass, 15 fail, each failing one new or changed by this ticket:
  - T-10: every line of limen board is at most 100 characters, a long job line going on 4 spaces deeper
  - T-24: limen board shows a job under its record's ticket alone, not under another ticket its label names
  - T-24: limen board lists a running job whose record names no ticket under Running without an active ticket
  - T-05: limen status lists an open escalation with its four parts and the owner channel's two actions, and no resolved one or one of a dropped ticket
  - T-21: after limen migrate, limen status lists the needs-adam question of each open ticket as waiting for owner since its day
  - limen status lists each limen/abandon/<id> branch of the project with its commit and its job's label
  - limen status lists an abandoned job under no Candidates to inspect line, by its record's abandoned marker
  - limen status in a workspace lists the abandon branch of a workspace repository after retire moved its job
  - T-10: every line of limen status and of limen status --all is at most 100 characters, a longer one going on 4 spaces deeper
  - limen status in a job's worktree reports the project: its root, its published copy and its jobs
  - T-01: limen status with a published commit the local repository lacks says Done: unknown with git's words and prints the rest
  - limen status lists a question of a ticket under Open questions as waiting for owner with (Q-NNN, FNNN)
  - T-24: limen status --ticket F001 holds only the running jobs whose record names F001 under the head's In progress
  - T-24: the status line names a job whose built label's title names F003 and whose record names F007 by its label, F007 last
  - T-24: the status line names a job whose record names no ticket by its label as it is

## Deviations

1. `jobFeatures` (`src/job/job.ts`) and its test in `test/job/job.test.ts` stay. Change 6 removes them as "left with no
   caller", from fact 3 ("`projectBoard` is `jobFeatures`'s only caller in `src/`"). At `7aac9e3d`, `git grep -n
   jobFeatures 7aac9e3d -- src` finds two more callers: `src/job/landing.ts:977` (`featuresOf`, which `limen ticket
   done` uses to mark a closed ticket's jobs landed) and `src/runtime/resuming.ts:183` (the tickets a quota resume's
   task names). Removing it would change both, which no line of the ticket names, so only the board stops calling it
   and its doc comment says so.
2. An abandoned job leaves `Failed or stopped with unlanded commits` too, not only `Candidates to inspect`: both lists
   come from `scan.finished`, which `sortUnlandedBranches` splits by state, and the marker means the same for a failed
   or stopped job (its work is on its abandon branch). The docs say so.
3. The abandon line with a workspace repository is `<branch> · <commit> · <label> · repo <repo>`: the ticket gives the
   form without a repository; `repo <repo>` stays last, as on every other line of status.

## Unmeasured

- None of the ticket's changes needs a seat measurement; `plan.md` → `## Measurement` names no metric for it.

## Open points

1. Closed by the main session after review round 1 (note 4): `docs/jobs.md` → The footer and question blocks names the
   `<label>: unknown (<CODE>: <message>)` line, which the footer shows too (Decision (2)).
2. Two existing refusal tests compare their lines without blanks: a BAD_DATA refusal line holds a path of the plant's
   temporary folder, which in the gate's TMPDIR is about 95 characters, so the wrap may cut it between two letters,
   which `unwrapped` cannot tell from a break at a blank. The copy-line tests' paths are about 85 characters and keep
   whole words.
3. The status width test's coordinator line holds the plant's folder; with a TMPDIR much longer than the gate's, the
   path is cut between two letters, which the test allows (it checks only the width of that line).
4. `test/cli/github.test.ts`: 25 `github poll` and `github work` tests failed in my run, which ran with the plant
   under `/tmp` (no gate TMPDIR). `privatePath` (`src/integrations/github-poller.ts:264`) refuses every ancestor of
   the poller's state that is group- or world-writable, and `/tmp` is `1777`; `gate-env.mjs` gives the gate a
   private TMPDIR at `0700`. The poller loads three changed files (`src/word-cut.ts`, `src/job/job.ts`, a comment, and
   `src/limit-registry.ts`, one more place of `line-width`), and the CLI loads all eight changed files of `src/` at its
   start; none is on the refused path. I did not run the file again (z. 17, D-029), and I report it. Settled by the main
   session (ticket `## Decisions` (5)): the gate's run passed the file whole.
5. `wrapped` still measures UTF-16 units, while `wrappedView` decides by code points; a line of more than 100 code
   points with letters outside the BMP is laid out in units, so its lines may hold fewer than 100 characters. Moving
   `wrapped` unchanged keeps the footer's and the questions' output as it was.
