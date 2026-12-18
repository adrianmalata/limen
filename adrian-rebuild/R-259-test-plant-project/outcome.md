<!-- PL: Wynik R-259 (17.12, przy 414f253d, przebieg nocny D-279; runda 2 18.12): moduł `test/plant.ts` i jego test
noszą teraz nazwy `test/test-project.ts` i `test/test-project.test.ts`, `plant()` to `testProject()`, `Plant` to
`TestProject`, a nazwy, komentarze i tytuły testów w `test/` mówią project. Narzędzie pomiaru kontekstu ładuje nowy
moduł, a dla refów sprzed R-259 wraca do `test/plant.ts`; test przy a0.8.0 porównuje wiersze z rolami szablonów tego
tagu. Runda 2 przełamała 138 linii komentarzy ponad 120 kolumn, a zostało 8 tytułów testów, których Biome nie łamie.
Bramka zielona, recenzja PASS w rundzie 2. Stan: zamknięty. -->

# R-259 outcome

## What was done

1. Change 1: `git mv test/plant.ts test/test-project.ts` and `git mv test/plant.test.ts test/test-project.test.ts`
   (the index holds these two moves and nothing else). `plant()` is `testProject()`, the type `Plant` is `TestProject`,
   and every import of the module in `test/` follows: 139 files of `test/` changed, the two moved ones among them.
2. Change 2: the other names of `test/` whose plant meant the test's project say project:
   - the module's own constants: `PLANT_TASK`, `PLANT_ROUTE`, `PLANT_MAX_JOBS`, `PLANT_GATE`, `PLANT_TICKET` →
     `PROJECT_TASK`, `PROJECT_ROUTE`, `PROJECT_MAX_JOBS`, `PROJECT_GATE`, `PROJECT_TICKET`; `plantProcesses` →
     `projectProcesses`; a parameter or variable `plant` → `project`;
   - in the tests: `PLANT_CRITERIA` → `PROJECT_CRITERIA` (continue), `PLANT_NAMES` → `PROJECT_NAMES` and `plantJobs` →
     `projectJobs` (spawn), `groupPlant` → `groupProject` (group), `plantFile` → `projectFile` (context-message),
     `plantWithStateToClose` → `projectWithStateToClose` (github), `plainPlant` → `plainProject` (spawning),
     `heldPlant` → `heldProject` (replay), `claimPlant` → `claimProject` (github-claims), `coordinatedPlant` →
     `coordinatedProject` (wake), `steeredPlant` → `steeredProject` (steer), `plantTree` → `projectTree` (seat-sweep),
     `limen as inPlant` → `limen as inProject` (parser); the alias `plant as newPlant` of the module's own test goes,
     since `testProject` and the local `project` no longer clash;
   - names whose plant meant "write by hand" say what happens: `plantedJob` → `madeJob` (ask) and `writeJob` (status),
     `plantedWorkspace` → `madeWorkspace`, `plantRefusal`, `plantDecision`, `plantEscalation` → `writeRefusal`,
     `writeDecision`, `writeEscalation` (status), `plantEntry` → `writeEntry` (steering), the helper `planted` →
     `writeEntry` (decide), `Planted`/`planted` → `Written`/`written` (github-poller), `Planted`/`planted` →
     `HandJob`/`handJob` (picture/activity), the variable `planted` → `injected` (github), the closure `plant` →
     `placeLink` (github-setup);
   - comments, test titles and the assert and error messages that said plant for the test's project say project or
     test project; the verb in comments (a link an account planted, a job planted by hand) says placed, written or made.
3. The module's name is mechanism in four places, which follow it: the coverage reader's import matcher
   (`test/coverage.ts:617`, `/(?:^|\/)test-project\.ts$/`) and the three synthetic import lines of its fixtures
   (`test/registry.test.ts`), the module URL of the A-098 test (`test/test-project.test.ts`, `PROJECT_MODULE`), and the
   path lists of `test/structure.test.ts` (placement rule fixtures, number scan fixture, the T-31 `KEPT_WAITS` and the
   T-31 test title): `test/plant.ts` → `test/test-project.ts`, `test/plant.test.ts` → `test/test-project.test.ts`. They
   compare by equality and no baseline was raised.
4. Biome's import order put `../snapshot.ts` and `../references.ts` ahead of the renamed module in the files that
   import them, and lines the longer names pushed past 120 columns were wrapped as its formatter writes them; no other
   code moved.
5. Change 4: `adrian-rebuild/tools/role-context.mjs` loads a ref's test project from `TEST_PROJECT_MODULES`, the newest
   first: `test/test-project.ts` with `testProject()`, else `test/plant.ts` with `plant()` (`testProjectModule`; a ref
   with neither ends the measurement with both paths named). Its names say test project (`testProjectFixture`,
   `installed`, `fixtures`), and `publishAgain` names the module it read. `adrian-rebuild/tools/test-context-size.mjs`
   keeps its six runs and adds one at `a0.8.0` (skipped, as the `a0.3.0` run is, where the tag is absent) whose report
   must have a row for each role of that tag's own templates, as git lists them (`rowsAt`, round 2); the row reading
   and the tag check are shared helpers now (`messageRows`, `withoutTag`). `adrian-rebuild/tools/gate.mjs:90`'s
   comment names `test/test-project.ts`, and `adrian-rebuild/tools/gate-env.mjs:44`'s says test projects (round 2).
   The Polish summaries of the first two say so.

### What keeps the word in `test/`

AC-7's facts. Every remaining `plant` of `test/` is one of these:

1. Names from `src/`: `PLANT_LIMITS`, `plantLimits`, `PLANT_ROUTES` (R-085 renames them with `src/`);
   `planTicketMigration` is plan + Ticket.
2. Picture's node kind and the map's place ids: `node("plant", "demo", "null")` (`test/test-project.ts:1217`), the files
   of `test/picture/picture-model/`, `NO_PLANT_FILES` and `unplanted` of `test/picture/picture-model.test.ts` with its
   title ("the plant's body"), the variable `plant` of `test/picture/ticket-map.test.ts:64` (the map file of the node
   `demo`), and the place ids `plant.viewer`, `plant.cli`, `plant.map`, `plant.misspelled` of
   `test/spec/front-matter.test.ts`, `test/spec/ticket-migration.test.ts` and `test/spec/tickets.test.ts`.
3. T-18's own word: the T-18 test of `test/templates.test.ts:93-94` (its title and the banned-word pattern) and the
   comment `// T-18: plant → project, …` of `test/cli/status.test.ts:1525`, which cites the rule.
4. String values a test writes or compares, kept by the main session's rule (Change 3):
   - the fixture ticket of `test/test-project.ts`: `# F001 · The demo plant has one ticket`, `A throwaway plant for one
     test file.`, `- AC-1 Judgment: The plant holds this one ticket.` (`:216-241`, also in `PROJECT_TASK`), and the
     texts that compare it: `test/cli/board.test.ts` (5), `test/cli/continue.test.ts:1161` and `:1580`,
     `test/cli/land.test.ts:404` and `:2357`, `test/cli/spawn.test.ts:2479`, `test/cli/spec-fix.test.ts:292`,
     `test/cli/ticket.test.ts:1216`, `:1708`, `:1710`, `:2346`, `test/operation.test.ts:280`;
   - the reviewer fixtures: `AC-1: met: the plant holds its one ticket`, evidence `the plant`, `The plant holds this one
     ticket.`, `met: the plant's landable job` (`test/test-project.ts:1654`, `:1677`, `:1702`, `:1809`) and their
     comparisons in `test/test-project.test.ts:332`, `test/job/filing.test.ts:86`, `:111`,
     `test/cli/continue.test.ts:1329`, `:1337`, `test/cli/spawn.test.ts:2551`, `:2559`;
   - the README text `plant\n` (`test/test-project.ts:1381`, `test/project/git.test.ts:131`, `:135`) and its edits
     `plant, edited…` (`test/cli/abandon.test.ts:42`, `:376`);
   - the older board of `test/cli/migrate.test.ts:1455`, `:1462`, `:1478`, `:1492`;
   - the synthetic test name `a limen its file does not import from the plant` (`test/registry.test.ts:612`, `:626`);
   - the folder prefixes `limen-plant-` (`test/test-project.ts:1135`) and `limen-plant-write-`
     (`test/test-project.test.ts:110`).

## Fails before

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-259.fails` → exit 0; the new and changed files of `test/` copied over HEAD `414f253d`
ran there with tests 3733, pass 3723, fail 2, skipped 8. The two failures:

- "T-31: no file of test/ waits in real time but the kept helpers of test/test-project.ts, and each of them still
  does": the copy holds HEAD's `test/plant.ts` beside the new `test/test-project.ts`, and the scan's kept list names
  only the new file, so the old module's six waits (`WAITER`, `until`, `within`, `exitedWithin`) are counted. It shows
  that the list followed the rename.
- "A-066: limen status warns that limen-alerts.timer is not active and names the install command": the copy's longer
  path wraps the install command onto a second line, the same at every run, as R-202 recorded (its open point 4); no
  change of R-259.

So `fails-before.mjs` shows little for a ticket that renames: `src/` is the same at HEAD. The proof is these in-tree
runs (D-276 (4), R-248 Decision 3).

1. With `test/` renamed and the new `a0.8.0` test written, `role-context.mjs` still unchanged (it loads only
   `test/plant.ts`): `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 1; tests 7, pass 2, fail 5. The
   five runs on the working tree fail, each with

   ```
   Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/tmp/limen-size-mv2z2g/pkg/test/plant.ts' imported from /home/…/limen/adrian-rebuild/tools/role-context.mjs
   ```

   while `for a0.8.0, a ref whose test project is the module of the older name, …` and the `a0.3.0` run pass: the new
   test does not fail on the old tool, which still loads the old name.
2. With `role-context.mjs` loading only the new name (`test/test-project.ts`, `testProject()`, no fallback):
   `node --test --test-name-pattern=a0.8.0 adrian-rebuild/tools/test-context-size.mjs` → exit 1; tests 1, fail 1:

   ```
   ✖ for a0.8.0, a ref whose test project is the module of the older name, the report has a row for each role
   Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/tmp/limen-size-31aJoJ/pkg/test/test-project.ts' imported from /home/…/limen/adrian-rebuild/tools/role-context.mjs
   ```

   So the `a0.8.0` test fails exactly when the fallback is missing.
3. With the fallback (the change): 7 of 7 pass (AC-6 below).

## Proof

Each command from the repository root, after the change, with the default `TMPDIR`; no test failed for want of a
private one. Every row was run again in round 2, after the rewrap and the fixes of Decision 3, with the counts below.
The full gate and `fails-before.mjs` are the main session's (D-161 (a)): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-259.gate` → exit 0 in round 1 and again in round 2 (tests 4600/4600, tools 873/873).

| Command | Exit | Count |
| --- | --- | --- |
| `git grep -n -F 'plant.ts' -- test` (AC-1) | no match | no output |
| `git grep -n -w -E 'Plant\|groupPlant\|plantFile\|plantedJob\|heldPlant\|claimPlant' -- test` (AC-2) | no match | no output |
| `node --test test/test-project.test.ts test/cli/spawn.test.ts test/cli/status.test.ts` (AC-3) | 0 | tests 253, suites 1, pass 253, fail 0 |
| `npx tsc --noEmit` (AC-4) | 0 | — |
| `npx biome check --error-on-warnings test` (AC-5) | 0 | 219 files checked (earlier runs asked import order and line wraps, made) |
| `node --test adrian-rebuild/tools/test-context-size.mjs` (AC-6) | 0 | tests 7, pass 7, fail 0 |
| `node --test test/structure.test.ts` (path lists, T-29, T-30, T-31 scans) | 0 | tests 118, pass 118, fail 0 |
| `node --test test/registry.test.ts` (coverage reader of `limen` by the module's name) | 0 | tests 38, pass 38, fail 0 |
| `node --test` of the files with renamed helpers: `test/picture/activity.test.ts test/hook/steering.test.ts test/integrations/github-poller.test.ts test/runtime/context-message.test.ts test/cli/decide.test.ts test/cli/ask.test.ts test/integrations/github-claims.test.ts test/cli/replay.test.ts test/seat/github-setup.test.ts` | 0 | tests 243, pass 243, fail 0 |
| `node adrian-rebuild/tools/check.mjs` (after this file) | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files checked |
| The main session's over-long-line command: `git diff -M HEAD -U0 -- test adrian-rebuild/tools \| grep -c -P '^\+(?!\+\+ )([^\t].{120,}\|\t[^\t].{118,}\|…)$'` (round 2) | 0 | 8, the test titles of Deviation 7 (146 before round 2) |

AC-1 and AC-2: the Bash tool prints no exit code for a `git grep` with no match; the run printed nothing, which is
`git grep`'s no-match case (its exit is 1).

AC-7 (judgment), the facts for it: the list "What keeps the word in `test/`" above; the diff of `test/` changes names,
comments, test titles, assert and error messages, the four mechanism strings of item 3, and the import order and
wraps Biome asks; `role-context.mjs` loads `test/test-project.ts` at the working tree (AC-6's six runs) and
`test/plant.ts` at `a0.8.0` (the seventh). No test of this ticket sleeps, retries or relies on a time re-check.

## Deviations

1. Verbs. Change 2 names plant that "names the project a test builds"; the verb in comments and helper names (a job,
   an entry or a link planted by hand) is no project, but AC-7 wants no other plant left, so those say what happens
   (written, placed, made, `writeEntry`, `madeJob`, `HandJob`, `placeLink`, `injected`).
2. Strings. Beyond names, four mechanism strings follow the module's name (What was done, item 3), and the prose of two
   cleanup errors (`test/test-project.ts`, "of the project ${parent}") and three assert messages
   (`test/test-project.test.ts`) say project; no test compares them. Every compared or written value stays (the list
   above).
3. `plantedJob` became two names, `madeJob` in `test/cli/ask.test.ts` (it returns the job's worktree and environment)
   and `writeJob` in `test/cli/status.test.ts` (it writes and returns nothing).
4. `test-context-size.mjs` shares the table reading and the tag check of its earlier tests with the new one
   (`messageRows`, `withoutTag`) instead of a third copy.
5. (Round 2) Twenty-seven one-line doc comments (`/** … */`) over 120 columns became blocks (`/**`, ` * ` lines,
   ` */`), the form of the files' other doc comments, since a one-line comment has no next line to wrap into; their
   words are the same and in the same order.
6. (Round 2) Two doc comment lines of 121 columns at `414f253d` that round 1 did not touch are rewrapped too,
   `test/cli/spec-fix.test.ts:406` and `test/cli/steer.test.ts:36` there: the words the rewrap of the line above each
   pushes down join it, so it had to break again.
7. (Round 2) Eight lines of the change stay over 120 columns, each a test title on its test call's line:
   `adrian-rebuild/tools/test-context-size.mjs:171`, `test/cli/land.test.ts:557`, `test/cli/seat-queue.test.ts:9`,
   `test/registry.test.ts:599`, `:786`, `test/structure.test.ts:4530`, `test/test-project.test.ts:354`, `:371`. Biome's
   formatter keeps a test call's title on that line (`biome check` passes each as it is), so no shape Biome writes
   brings them under 120, and a shorter title changes its words, which Decision 3 (a) keeps. Seven were over 120 at
   `414f253d` already and the rename lengthened them; the eighth is the `a0.8.0` test round 1 added.
8. (Round 2) `rolesOf` of `role-context.mjs` takes the names of a ref's `templates/` and is exported, so the `a0.8.0`
   run lists that tag's roles from git through the tool's own filter (`NOT_ROLES`, `GROUP_ROLES`) rather than a copy
   of it in the test (T-25 (2)); the measurement passes it the extracted folder's listing, as before.

## Round 2

Review round 1's findings, `ticket.md` → Decision 3 (a)–(e), by a fresh implementer:

- (a) The main session's over-long-line command (a tab counted as 2) found 146 lines before this round and 8 after it,
  the test titles of Deviation 7. 138 comment lines are rewrapped within their paragraphs, in 46 files of `test/` and
  `adrian-rebuild/tools/gate.mjs`: each breaks after the last word that fits in 120 columns, and the words it pushes
  down open the next line of the paragraph, which breaks again only when it no longer fits; a line that was short
  before stays short. `git diff -M HEAD --word-diff=porcelain --word-diff-regex='[^[:space:]*/]+' -- test
  adrian-rebuild/tools` adds or removes no word but round 1's renames and the tool changes of (b)–(d).
- (b) The `a0.8.0` run compares the report's rows with `rowsAt("a0.8.0")`: the owner-facing coordinator's row, then
  the roles of that tag's own templates, which `git ls-tree` lists and `rolesOf` filters (Deviation 8), no longer
  `ROWS`. With the entry `test/plant.ts` taken out of `TEST_PROJECT_MODULES` for one run, `node --test
  --test-name-pattern=a0.8.0 adrian-rebuild/tools/test-context-size.mjs` → exit 1, tests 1, fail 1:

  ```
  ✖ for a0.8.0, a ref whose test project is the module of the older name, the report has a row for each role
  Error: the ref holds no module of its test project: none of test/test-project.ts
  ```

  With the entry back, 7 of 7 pass (AC-6).
- (c) `role-context.mjs`'s comment says the refs from R-127 to before R-259 hold `test/plant.ts`.
- (d) `adrian-rebuild/tools/gate-env.mjs:44` says "Test projects put the node binary's directory before /usr/bin on
  PATH"; its Polish summary names no fixture and stays true.
- (e) Every `file:line` of this file was checked with `git grep -n` after the rewrap and set to the tree's line; those
  of `test/cli/spawn.test.ts` were `:2471`, `:2543`, `:2551` and are `:2479`, `:2551`, `:2559`.
- Round 1's Open points 1 (the reflow) and 2 (`gate-env.mjs:44`) went, settled by (a) and (d).

## Unmeasured

None: the change is test code and a rebuild tool, which the runs above drive; M-01's tool still measures both a ref
before R-259 (`a0.8.0`) and the working tree.

## Open points

1. The kept string values of item 4 of "What keeps the word" hold the word. R-085's Change 6 (T-18's scan) rejects
   plant in the strings of `test/` but on a list of old-word constants, so it takes these values on that list or
   renames them with the texts they compare; the main session adds this list to R-085's facts when it starts R-085.
2. The renamed `heldProject` of `test/cli/replay.test.ts` and the earlier `heldProject` of
   `test/runtime/hold-step.test.ts` are two module-scope functions of one name in two test files; T-25's duplicate-name
   scan covers `src/`, `hook/`, `bin/` and `seat/` only, and each reads as "the held project" in its own file.
