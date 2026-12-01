<!-- PL: Wynik R-054 (szkic implementera, 1.12, przy `25527ff`): nowy moduł `src/project/owner-files.ts` to jedna
polityka plików właściciela (predykat `isOwnerPath` i lista `NAMED_OWNER_PATHS`), `limen land` odmawia w `validate`
gałęzi joba, która zmienia plik właściciela (exit 1, kod `OWNER_FILES`, do 20 ścieżek i liczba reszty, `next` null,
rekord i checkout bez zmian), a reguła nakładania pozostałości bierze nazwane pliki właściciela zamiast
`PROJECT_FILES`. Trzy otwarte punkty R-103 w `land` naprawione, a „owner file” blokady to teraz „holder file”; po
Decyzji 4 predykat obejmuje też foldery po drodze (`.agents`, `spec`) jako całą ścieżkę, a po Decyzji 5 (F1 rundy 1)
odmowa nazywa każdą ścieżkę przez `shownField`. Stan: zrobiony; bramka 1878/1878, recenzja PASS w rundzie 2;
`unmeasured` (krok 5.23 na seacie). -->

# R-054 outcome

## Done

1. `src/project/owner-files.ts` (new, Change 1): `isOwnerPath(path)` holds a repository-relative POSIX path that lies
   under `.agents/limen/` or `.claude/`; that is, as the whole path, one of those two folders, a root owner file
   (`AGENTS.md`, `spec/vision.md`), or a folder on the way to one of them (`.agents`, `spec`), derived from the same two
   lists by `owned === path || owned.startsWith(path + "/")` with no third list (Decision 4, Deviation 1); and any
   path whose last part is `CLAUDE.md` or `CLAUDE.local.md`. A diff path equal to a folder's name is a file, a link or
   a submodule at that name, so a change inside `spec/` is never held. Three plain shapes, no glob package (T-12).
   `NAMED_OWNER_PATHS` is the named list for the leftovers: `.agents/limen/limits.json`, `.agents/limen/routes.json`,
   `.agents/limen/styleguide.md`, `.claude`, `AGENTS.md`, `CLAUDE.md`, `spec/vision.md`. No `as` cast (T-27): the
   constants are typed `readonly string[]` and a `ReadonlySet<string>`.
2. Land's refusal (`src/job/landing.ts`, Change 2): `checkOwnerFiles(repository, branch)` filters
   `mergePaths(repository, branch)` (`--no-renames`, so a rename lists the owner path it takes away) by `isOwnerPath`
   and throws `refused("OWNER_FILES", …)` with `next` null. `mergeChecks` calls it right after the checkout's checks,
   through `view.hold`, so the runner reads it again under the land lock and a branch that gained an owner file since
   `validate` ends `STATE_CHANGED` before the merge (T-38 (2), Deviation 4). The message, as the CLI prints it on a
   plant: `land refused: limen/2026-11-25-owner-0a0b0c0f changes 2 owner files, which change only through the owner
   channel: .claude/settings.json, CLAUDE.md; the branch lands once it changes none of them`. At most 20 paths are
   named, then `and N more` (Decision 2; `NAMED_OWNER_FILES = 20`). The job chose the paths, so each named one goes
   through `shownField` (`src/boundary.ts`), as `src/job/read-only.ts` names a difference's paths: a path that holds
   a newline or another control character is shown escaped on the refusal's one line and cannot add a line to what
   the coordinator reads (Decision 5, review round 1, F1; z. 16). The paths are those of the job's repository, the
   child repository for a workspace job. The module's header and `mergeChecks`'s comment name the new check.
3. Leftovers (`src/project/leftovers.ts`, Change 3): `PROJECT_FILES` is gone; the registry's comment names
   `NAMED_OWNER_PATHS` as the paths no entry may equal, hold or lie under, and says that a registered leftover under
   `.agents/limen/` is an owner file the rule keeps droppable by naming the owner files instead of their folder: the
   drop takes it from the checkout, and its deletion reaches `main` only through the owner channel (D-181). The comment
   of `IDENTICAL_COPIES` says the same of an `AGENTS.md` copy (Deviation 6).
4. R-103's open points (Change 4):
   - point 4: `closeStep`'s comment calls `landsOwnClose` "the reading of closing commits the migration shares, narrowed
     to a commit after the merge" instead of "the migration's rule" (and is rewrapped to 120 columns);
   - point 5: `src/project/lanes.ts` gets `landClosingCommitOf(root, job, counts)`, the oldest closing commit of the job
     `job` that `counts` takes, which calls `counts` only for that job's closing commits; `landClosingCommits(root)`
     (the migration's) lost its `counts` parameter, which only land used; both read one private `landClosings(root)`
     (Deviation 2). `landsOwnClose` calls `landClosingCommitOf(plan.root, plan.id, after)`, so `isAncestor` runs only
     for the job's own closing commits;
   - point 6: `src/project/git.ts` gets `holdsCommit(cwd, sha)` (`git rev-parse --verify --quiet <sha>^{commit}`: exit
     0 yes, exit 1 no, any other exit throws `GIT_FAILED`, T-01; Deviation 3). `landsOwnClose` returns undefined when
     Git no longer holds the merged commit, so a land run again goes on to the close instead of failing with exit 4.
5. Words (Change 5): "owner file" of the lock is "holder file" in `src/lock.ts`'s comments (lines 28–29, 34, 91, 205,
   412, 448, the last rewrapped and naming the file `owner`) and in `test/lock.test.ts`'s five test names and the
   comment above them; `test/registry.test.ts`'s `WITHOUT_SNAPSHOT` list follows the renamed `LOCK_TIMEOUT` test. No
   behaviour and no file name changed.
6. Registry and texts (Change 6): `OWNER_FILES` joins land's `refuses` in `src/registry.ts`, and the entry's comment
   names it. `docs/commands.md`'s land codes name `OWNER_FILES` (a rename away included, the first 20 files and a
   count, `next` null, a link to the setup docs); `docs/setup.md` gets a `### Owner files` passage under `## Project
   files`: why, the list (with a file, a link or a submodule in place of `.agents`, `.agents/limen`, `.claude` or
   `spec`, Decision 4), the refusal, that `docs/` and `spec/build.md` are no owner files, and a workspace's paths.
   `docs/commands.md`'s close paragraph also says that no commit counts as the closing commit once Git no longer holds
   the merged commit (Deviation 5).
7. Tests (Change 7):
   - `test/project/owner-files.test.ts` (new, 6 tests): every path under `.agents/limen/` and `.claude/`, and each
     folder itself; each folder on the way as the whole path (`.agents`, `spec` held; `spec/other.md`,
     `spec/features`, `.agentsx`, `specs`, `docs` not; Decision 4); `AGENTS.md` and `spec/vision.md` at the root only
     (`src/AGENTS.md`, `docs/spec/vision.md` not);
     `CLAUDE.md` and `CLAUDE.local.md` at any depth; `docs/`, `spec/build.md`, a ticket, `src/AGENTS.md`,
     `.agents/limenx`, `.claudex/…` and `NOTCLAUDE.md` not held; the named paths are held and are exactly §2's files,
     `CLAUDE.md` and `.claude`.
   - `test/cli/land-refusals.test.ts` (5 new tests, one helper `branchJob` that writes a done job's record by hand
     whose branch holds one commit made in a removed worktree): `OWNER_FILES` for a branch that changes `CLAUDE.md`,
     `.agents/limen/limits.json`, `.claude/settings.json` or `src/CLAUDE.local.md`, each beside `src/work.ts` (exit
     1, the code, `next` null, the snapshot identical, the owner path named, `src/work.ts` not); `OWNER_FILES` for a
     branch that renames `spec/vision.md` away; `OWNER_FILES` naming the first 20 of 25 changed owner files and "and 5
     more"; `OWNER_FILES` for a branch that adds `.agents/limen/x<newline>injected line.json`, whose refusal line
     holds the path escaped (`x\ninjected line.json`) and no output line starts with "injected line" (Decision 5); a
     branch that changes only `spec/build.md` and `docs/guide.md` lands (exit 0, the file on `HEAD`, the `landed`
     marker). These hand jobs are the Migration's fixture: done jobs whose branches touch owner files.
   - `test/project/leftovers.test.ts`: both overlap tests take `NAMED_OWNER_PATHS`; the rule's bad cases add
     `CLAUDE.md`, `.agents/limen/routes.json`, `.claude` and `.claude/settings.json`, its good cases `.claude-old`.
   - `test/project/lanes.test.ts`: "landClosingCommitOf tests only the job's own closing commits and returns the
     oldest that its test takes" (closing commits of jobs a, b, a, c; the test sees a's two, newest first).
   - `test/cli/land.test.ts`: "a land run again on a record whose merged commit Git no longer holds closes its ticket
     and cleans up" (a record with `landed` at a SHA Git lacks and `land: {}`, and the job's closing subject in HEAD's
     history: exit 0, a new closing commit recorded as `closed`, `cleaned` recorded, the ticket moved).
   - `test/lock.test.ts`, `test/registry.test.ts`: the renames of item 5. `test/help.test.ts`: unchanged, passes.

## Proof

All from the repository root, at `HEAD` `25527ff` with this run's tree, under D-161 (a): the tests of the scope,
`npx tsc --noEmit`, `check.mjs` and Biome; not the gate (AC-5) and not `fails-before.mjs` (AC-4), which the main
session runs.

- AC-1 `node --test test/project/owner-files.test.ts test/cli/land-refusals.test.ts`: exit 0; tests 24, pass 24,
  fail 0 (after Decision 5; 23 of 23 after Decision 4, 22 of 22 before it).
- AC-2 `node --test test/project/leftovers.test.ts test/project/lanes.test.ts test/cli/land.test.ts`: exit 0; tests
  57, pass 57, fail 0 (before and after Decisions 4 and 5).
- AC-3 `node --test test/registry.test.ts test/help.test.ts test/lock.test.ts`: exit 0; tests 72, pass 72, fail 0;
  after Decision 4, and again after Decision 5, with `test/structure.test.ts` in the same run: exit 0; tests 146, pass
  146, fail 0.
- The other tests of the touched modules (`node --test --test-force-exit --test-timeout=180000 --test-concurrency=4
  test/structure.test.ts test/cli/migrate.test.ts test/job/landing.test.ts test/project/git.test.ts
  test/cli/init.test.ts test/cli/ticket.test.ts`): exit 0; tests 142, pass 142, fail 0.
- `npx tsc --noEmit`: exit 0, no output (again after Decisions 4 and 5).
- AC-6 `npx biome check --error-on-warnings .`: first exit 1 (the formatter split one long `writeRecord` call in
  `test/cli/land.test.ts`), then, after that edit, exit 0, and exit 0 again after Decisions 4 and 5. `npx biome
  check --error-on-warnings adrian-rebuild`: exit 0. `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
- AC-7 `git grep -n 'PROJECT_FILES\|migration.s rule' -- src test`: exit 1, no line.
- AC-8 `git grep -n -i 'owner file' -- src/lock.ts test/lock.test.ts`: exit 1, no line.
- AC-5, the main session's run (protocol step 4) of the tree with F1's fix: `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-054.gate` → exit 0; tests 1878, pass 1878, fail 0 (400.0 s). Before F1: 1877/1877
  (402.1 s).
- AC-4, the main session's run of the same tree: `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-054.fails` → exit 0 (below).

## Fails before

The main session's run (protocol step 4, D-146 (7)) of the tree with F1's fix: `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-054.fails` → exit 0; at `HEAD` (`25527ff`)
with the seven changed and new test files laid over it: tests 106, pass 98, fail 8 (before F1: 105, 98, 7). Three files
fail to load: `test/project/owner-files.test.ts` and `test/project/leftovers.test.ts` (no
`src/project/owner-files.ts`), `test/project/lanes.test.ts` (`lanes.ts` does not provide `landClosingCommitOf`). Five
tests fail:
  - OWNER_FILES: land of a branch that changes CLAUDE.md, limits.json, .claude/settings.json or a nested CLAUDE.local.md beside other work exits 1, names that file and leaves the snapshot identical
  - OWNER_FILES: land of a branch that renames spec/vision.md away exits 1, names spec/vision.md and leaves the snapshot identical
  - OWNER_FILES: the refusal names an owner path that holds a newline escaped, on the refusal's own line
  - OWNER_FILES: the refusal of a branch that changes 25 owner files names the first 20 and counts the other 5
  - a land run again on a record whose merged commit Git no longer holds closes its ticket and cleans up

`test/lock.test.ts` and `test/registry.test.ts` change only names and lists and pass at `HEAD`; AC-8 shows the lock's
rename.

The implementer's runs: the working tree with the new and changed tests and every source file at `HEAD` (`25527ff`),
before any source change.

- `node --test --test-force-exit test/project/owner-files.test.ts test/project/lanes.test.ts
  test/project/leftovers.test.ts`: exit 1; each file fails to load:
  `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/project/owner-files.ts' imported from
  …/test/project/owner-files.test.ts` (and from `test/project/leftovers.test.ts`), and `SyntaxError: The requested
  module '../../src/project/lanes.ts' does not provide an export named 'landClosingCommitOf'`.
- `node --test --test-force-exit --test-timeout=180000 test/cli/land-refusals.test.ts`: exit 1; tests 17, pass 14,
  fail 3, the three `OWNER_FILES` tests; each land merged instead of refusing. The first:
  ```
  ✖ OWNER_FILES: land of a branch that changes CLAUDE.md, limits.json, .claude/settings.json or a nested
    CLAUDE.local.md beside other work exits 1, names that file and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
      [ 'CLAUDE.md', +0 -1, { +class: 'ok', +code: null, -class: 'refused', -code: 'OWNER_FILES', next: null },
        +false -true, … ], … the same for '.agents/limen/limits.json', '.claude/settings.json',
        'src/CLAUDE.local.md'
  ```
  The rename: actual `0`, `{ class: 'ok', code: null }`, a snapshot with `spec/vision-old.md` in place of
  `spec/vision.md`, `refs/heads/main` moved to the branch's commit and the job's record changed, against `1`,
  `OWNER_FILES` and the snapshot before. The bounded message: the same, exit 0. The fourth new test, "land of a branch
  that changes only spec/build.md and docs/ … merges it", passes at `HEAD` as it must: it guards against a refusal of
  files that are no owner files.
- `node --test --test-force-exit --test-timeout=180000 --test-name-pattern='merged commit Git no longer holds'
  test/cli/land.test.ts`: exit 1; tests 1, fail 1:
  ```
  AssertionError [ERR_ASSERTION]: fatal: Not a valid commit name 0123456789abcdef0123456789abcdef01234567
  {"class":"environment","code":"GIT_FAILED","next":"limen land 2026-12-01-f001-demo-work-208cfab0"}
  + actual - expected
    [ +4 -0, 'Close F001: landed by 2026-12-01-f001-demo-work-208cfab0', +'eca7f17…' +undefined +false
      -'61bc078…' -'61bc078…', true, -false ]
  ```
- `test/lock.test.ts` and `test/registry.test.ts` change only words (item 5), so they pass at `HEAD` with their own
  changed copies; the rename is shown by AC-8.
- Decision 4, with the new test added and `src/project/owner-files.ts` as it was before Decision 4 (the module is new
  in this ticket, so `HEAD` has none): `node --test --test-force-exit test/project/owner-files.test.ts`: exit 1; tests
  6, pass 5, fail 1:
  ```
  ✖ each folder on the way to a root owner file or an owner folder is an owner path when it is the whole path
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ false, false, false, false, false, false, false ]
    expected: [ true, true, false, false, false, false, false ]
  ```
  for `.agents`, `spec`, `spec/other.md`, `spec/features`, `.agentsx`, `specs`, `docs`. At `HEAD` the file fails to
  load, as above.
- Decision 5 (review round 1, F1), with the new test added and `src/job/landing.ts` as it was before the fix (at
  `HEAD` there is no refusal at all, so the test fails there on the land itself): `node --test --test-force-exit
  --test-timeout=180000 --test-name-pattern='holds a newline' test/cli/land-refusals.test.ts`: exit 1; tests 1, fail
  1. The refusal printed the path raw, so its second part became a line of its own:
  ```
  ✖ OWNER_FILES: the refusal names an owner path that holds a newline escaped, on the refusal's own line
    AssertionError [ERR_ASSERTION]: land refused: limen/2026-11-25-owner-0a0b0c40 changes 1 owner file, which change
    only through the owner channel: .agents/limen/x
    injected line.json; the branch lands once it changes none of them
    {"class":"refused","code":"OWNER_FILES","next":null}
    + actual - expected
    [ 1, { class: 'refused', code: 'OWNER_FILES', next: null }, <the snapshot, identical>, +false, true, -false ]
  ```
  After the fix the line reads `… owner channel: .agents/limen/x\ninjected line.json; the branch lands …`.

## Deviations from the ticket

1. `isOwnerPath` also holds `.agents/limen` and `.claude` themselves, not only the paths below them. A branch that adds
   a link `.claude` to a folder of its own, in a project with no `.claude/` (the usual case, `limen init` makes none),
   shows in `mergePaths` as the path `.claude` alone, and Claude Code of every later job would load the linked
   `settings.json`; reading `.claude/**` as "the folder and everything in it" closes that, as Change 1 names "the folder
   `.claude`" among the named paths. No ordinary branch has either path as a file, so it refuses nothing else. After
   the first draft, Decision 4 (from its Open point 1) extends the same reading to every folder on the way to a root
   owner file or an owner folder, `.agents` and `spec`, as the whole path: a link there in a project that removed
   `.agents/limen/*` or `spec/vision.md` would otherwise put a branch's own tree under those paths. The names come from
   the two lists the predicate already holds; `docs/setup.md`'s passage says so too.
2. Point 5 is a new function, `landClosingCommitOf`, rather than a third parameter of `landClosingCommits`, so the
   lanes test can show that the job's filter sees only its own commits; `landClosingCommits` lost the `counts`
   parameter only land passed. One reading, `landClosings`, stays under both (T-25).
3. Point 6 uses a new `holdsCommit` instead of the existing `hasObject`, whose policy is the other one (any failure is
   "lacks", for callers that keep what they cannot prove saved): here a failure of Git must not turn into a second
   close, so only exit 1 means "not held" (T-01).
4. The owner-file check is a held fact (`view.hold`), as `checkCheckoutBeside` is, so `apply` repeats it under the land
   lock (T-38 (2)); Change 2 names only `validate`.
5. `docs/commands.md`'s close paragraph (not in Change 6's list) says that no commit counts as the closing commit once
   Git no longer holds the merged commit, since Change 4 makes that behaviour.
6. `IDENTICAL_COPIES`' comment in `src/project/leftovers.ts` says that the drop of an `AGENTS.md` copy, an owner file,
   reaches `main` only through the owner channel, as Change 3 says of a leftover under `.agents/limen/`.
7. The refusal's message ends "the branch lands once it changes none of them", the step that mends it without a command
   (z. 12); the ticket fixes the code, the paths, the bound and the owner-channel words, not the tail.

## Unmeasured

No metric of `plan.md` → `## Measurement` (M-01–M-13) measures this change. What only the seat shows, `unmeasured`
here with no M-NN: step 5.23, a land of a job branch that touches an owner file is refused on the seat (the Migration:
a done job finished before the deployment whose branch touches one is refused at its next land with the paths named).

## Open points

1. Closed by Decision 4: a link or a submodule at `.agents` or `spec` is now an owner path (Done 1, Deviation 1).
   Folders on the way to a nested `CLAUDE.md` are not held, since such a file at any depth has no fixed folder; a link
   at, say, `src` to a folder whose `CLAUDE.md` the branch adds shows that `CLAUDE.md` in the diff, which is held.
2. Until R-055 the message says owner files "change only through the owner channel", which does not exist yet; the
   ticket fixes those words (Change 2) and the Risk says Adrian changes them in the checkout until then.
3. `src/job/migration.ts:319` still calls `landClosingCommits` "the rule a land that goes on after its close reads
   too"; land now reads `landClosingCommitOf`, which shares its reading (`landClosings`), so the sentence stays true in
   substance; it was left as it is, outside the ticket's files.
4. `landTestCap`'s refusal still says "or ask Adam to raise the cap" (`src/job/landing.ts`), T-21's, outside this
   ticket.
5. The main session's addition from review round 2: a root `.mcp.json`, which Claude Code loads, is not an owner file
   under D-181 (6), so a branch adding one lands; whether the jobs' and the coordinator's Claude Code (through the
   bridge) would start a project's MCP servers without approval is not checked here. Named for gate 5.5 as a
   possible widening of D-181 (6), which is Adrian's set. The land race of round 2's note 1 (the branch read by name
   twice) goes to R-055 as a note: land merges the SHA its checks read.
