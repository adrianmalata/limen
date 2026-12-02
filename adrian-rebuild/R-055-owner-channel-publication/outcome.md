<!-- PL: Wynik R-055 (noc 2.12, od `9139353`; bramka 2111/2111, trzy rundy recenzji PASS): nowy moduł `src/project/coverage-rule.ts` decyduje,
do którego commita kanał właściciela może przesunąć `main` (land z polem `from`, trailer `Limen-Command:` komend `land`
i `ticket done`, tymczasowa reguła folderów ticketów do R-065, pliki właściciela nigdy), `src/project/published-copy.ts`
trzyma układ kopii w `/var/lib/limen/published` i plik stanu, a `seat/owner-channel.ts` co minutę pobiera oba `main`,
pushuje bez force, pisze kopię narzędziami indeksu Gita i liczy porażki. Land rozwiązuje gałąź do SHA raz i scala ten SHA,
alerty dzwonią `uncovered-commit` i `publish:failed`, deploy przepisuje unity kanału i modułu GitHub. Po rundzie 1
recenzji świeży implementer poprawił F1–F7 decyzji 14: `from` z wyniku merge'a, pusty commit bez pokrycia, alert dopiero
przy drugim przebiegu, fetch z checkoutu bez folderu poświadczeń, `gc --auto` na pierwszym planie, wzorce zdefiniowane
raz i podzielone testy. Po rundzie 2 kolejny świeży implementer zrobił F8 decyzji 15: test kroku `units` sprawdza
zapisane pliki unitów i wywołanie `systemd-analyze verify` przed przeładowaniem, co pokazały dwie mutacje. Bramka,
`fails-before.mjs`, Biome i `check.mjs` sesji głównej przechodzą. -->
# R-055 outcome

## Done

Round 1's fixes (`## Fixes of review round 1 (Decision 14)`, below) change items 1, 3, 4, 6 and 9.

1. Land (Change 1, Decision 9). `Landed` gains `from` (`src/job/record.ts`): the validator accepts a marker with or
   without it, `from` a full commit SHA when present. `mergeChecks` resolves `limen/<id>` to its commit once, as a held
   fact (`view.hold`), so the runner reads it again under the land lock; the staged/overlap check, the owner-file check,
   the strict ticket check, the test-line cap, the close's features and the merge all take that commit. `mergeStep`
   reads HEAD before the merge and writes `{ sha, from, at }` in the same marker write. `src/project/git.ts`:
   `mergeBranch` becomes `mergeCommit(cwd, commit, branch)`, `git merge --no-edit -m <message> <commit>` with the
   message of `git fmt-merge-msg --no-log` for `branch '<branch>'` (Decision 12 (1)), so a merge commit still reads
   `Merge branch 'limen/<id>'`; `mergePaths` takes a commit.
2. Trailers (Change 2). `CloseRequest` gains `trailer(codes)`; `closingCommit` writes `Close <codes>: <reason>`, a blank
   line and the trailer before `prepare-commit-msg` and `commit-msg` run. Land passes `Limen-Command: land <id>`,
   `ticket done` passes `Limen-Command: ticket done <codes>` with the closed codes joined by commas.
3. `src/project/coverage-rule.ts` (Change 3, Decision 11): `judgeTips({ git, base, candidate, markers })` returns the
   target, the first blocked commit with `uncovered`, `owner-files` or `diverged`, and the rule of each commit it found
   covered (`land`, `command`, `ticket-folders`). Paths against the first parent (or the empty tree), `--no-renames`;
   an owner file first (`isOwnerPath`); rule (1) from markers with `from` (`rev-list <sha> ^<from> ^<base>` for each
   marker whose commits the repository holds and whose `sha` is not published); rule (2) by git's own trailer parser
   (`%(trailers:key=Limen-Command,valueonly)`), exactly one value naming a command of `COMMANDS` (`land`, `ticket done`);
   the temporary rule `coveredUntilTicketCommit`, marked as removed by R-065; the first-parent walk of Change 3. The
   module also owns the trailer's format (`commandTrailer`), which land and `ticket done` take.
4. `src/project/published-copy.ts` (Change 4, Decision 13): `COPY_FOLDER` = `/var/lib/limen/published`, `copyFolder()`
   with the test knob `LIMEN_COPY_ROOT` (registered in `src/config.ts` as a test knob, listed in `test/config.test.ts`),
   `copyLayout(root, folder)` with `<id>` = `coordinatorId(root)`, `treeName` (`.<id>-<sha>`), `readCopy` (link → path
   and SHA, `undefined` with no link, BAD_DATA for a link to anything else), `copyTrees`, and the state file
   `<id>.state`: `CopyState` (`version`, `project`, `sha`, `blocked {sha, reason, since}`, `failures {runs, since,
   last}`), `readCopyState` parsed through `src/boundary.ts`, `writeCopyState` (atomic, 0644), `copyStateFiles`,
   `firstCopyState`.
5. `src/job/record.ts`: `landedMarkers(root)` reads the `landed` markers of `.limen/jobs/` and the job archive through
   the record's validator, writing nothing; a record it cannot read is named and gives no marker.
6. `seat/owner-channel.ts` (Change 5): `run`, `command`, `credential`, `install --account`, `units --account`.
   - `run`: entries from `$CREDENTIALS_DIRECTORY/owner_<project>.checkout|remote`; the `token` credential must be a
     non-empty file, which the run never reads; per project a bare clone `$STATE_DIRECTORY/<project>.git` (`git init
     --bare --template=`), `fetch` of GitHub's `main` with `-c credential.helper= -c credential.helper=/usr/bin/node
     /opt/limen/seat/owner-channel.ts credential` into `refs/owner/github`, `fetch` of the checkout's `main` with `-c
     safe.directory=<checkout>` into `refs/owner/agents` (both `--no-tags --no-write-fetch-head --no-auto-gc`), the
     markers, `judgeTips`, a push `<target>:refs/heads/main` without `+` when the target is past GitHub's `main`, the
     copy, the state (written only when it changed; a block keeps its first time while the same commit holds for the
     same reason). A failure counts `failures.runs` with its first time and the last message and the run goes on; any
     failed project or malformed entry exits 4. A registered project with no entry is a line of the output.
   - The copy's writer: under umask 0022, `rm`/`mkdir` of `.<id>-<sha>`, `git read-tree <sha>` into a temporary index
     (`GIT_INDEX_FILE` in the state folder), `git --work-tree=<tree> checkout-index --all --force`, a new link made
     beside `<id>` and renamed over it (`atomicRename`), then every tree but the new and the previous one removed.
   - `credential get` answers `username=x-access-token` and `password=<token>` for `protocol=https`, `host=github.com`
     only; `store` and `erase` do nothing.
   - `command` splits `SSH_ORIGINAL_COMMAND` on spaces and runs an action of `ACTIONS`, empty in this ticket; no or an
     unknown action exits 2 naming the known ones.
   - `install` refuses before any change (exit 1) unless root, an existing account other than uid 0 that owns no
     entry's checkout, the token file root's 0600, the entries folder root's 0700 holding at least one whole entry of
     root's 0600 files (checkout an absolute path, remote `https://github.com/…`); exit 4 when a declared tool cannot
     run. Then `setfacl -P` grants (`--x` on the folders above each checkout and registry, the checkout and its
     `.limen`; `-R` `rX,d:…:rX` on `.git`, `.limen/jobs`, `.limen/archive`; `r--` on each registry), `install -d` of the
     copy folder's parent (root, 0755) and of the copy folder (the account's uid, 0755), units placed and verified,
     `daemon-reload`, `enable --now` the timer, `start` the service.
7. `seat/units.ts` (Change 6): `OWNER_SERVICE`, `OWNER_TIMER`, `OWNER_TOKEN_FILE`, `OWNER_FOLDER`, `OWNER_CREDENTIAL`,
   `ownerChannelUnits(account)` (`Type=oneshot`, `User=`, `UMask=0022`, `ExecStart=/usr/bin/node
   /opt/limen/seat/owner-channel.ts run`, `LoadCredential=token:…` and `owner:…`, `StateDirectory=limen-owner-channel`
   0700, `ReadWritePaths=/var/lib/limen/published`, `TimeoutStartSec=300`, `NoNewPrivileges`, `ProtectSystem=strict`,
   `ProtectHome=read-only`, `PrivateTmp`) and its timer (every minute, as the alerts').
8. `seat/deploy.ts` (Change 6): the input's `alertsService`/`alertsUnits` become `services`, built by
   `seatServices(repo, unitFolder)`: the alerts, the owner channel and the GitHub module, each with its service file, its
   units step in the new checkout and root's install. Each installed one has its step run after the verifications; a
   failure after a step runs each placed step again from the previous checkout (D-107). `seat/github-setup.ts` gains a
   `units` subcommand (root only, places the poller's units and reloads, nothing else), which the GitHub module's step
   runs.
9. `seat/alerts.ts` (Change 7): `AlertsInput.copyFolder`; after the `main` watch, `copyAlerts` reads every
   `<id>.state` and makes `<project> uncovered-commit <sha12> <reason>`, keyed by the state file, the commit and its
   first time, and `<project> publish:failed` once `failures.runs` reaches 15 (`UNWATCHED_AFTER`, now exported by
   `seat/main-watch.ts`), keyed by the first failed run; both go through `sendNew` and the record of what was sent with
   no first read, as `main` events do (`sendUnreadAlerts`). A state file it cannot read fails the run with exit 4 after
   the other alerts.
10. Texts (Change 8): `docs/seat/README.md` → "The owner channel" (a run, the copy, the token, the entries, the forced
    command, the alerts, the install), with lines in the intro, Alerts and GitHub doorbell; `docs/seat/agent-setup.md`
    rule 9; `docs/commands.md` (the held commit of land, `from`, both trailers); `docs/jobs.md` (`from`).
11. `test/structure.test.ts`: the owner channel's module `src/project/coverage.ts` → `src/project/coverage-rule.ts`
    (Decision 11). `seat/program.ts`: `RunOptions.input`, the standard input of a program.
12. Tests (Change 9): new `test/project/coverage-rule.test.ts` (17), `test/project/published-copy.test.ts` (9),
    `test/seat/owner-channel.test.ts` (25); added to `test/seat/units.test.ts` (4), `test/seat/alerts.test.ts` (3),
    `test/seat/deploy.test.ts` (5), `test/seat/github-setup.test.ts` (2), `test/cli/land.test.ts` (3),
    `test/cli/ticket.test.ts` (1), `test/job/record.test.ts` (3), `test/job/landing.test.ts` (1); changed
    `test/project/lanes.test.ts` (the request's trailer, the commit-msg hook's expected message),
    `test/seat/main-watch.test.ts` (`copyFolder` in the alerts' input), `test/config.test.ts` (the knob).

Names checked against the repository's guards before writing: the new basenames `coverage-rule.ts`,
`published-copy.ts`, `owner-channel.ts` and their `.test.ts` files repeat no tracked basename (D-189); outside the three
owner channel modules no new identifier holds "publish" (`copyFolder`, `copyStateFiles`, `readCopyState`, `CopyState`,
`COPY_FOLDER`, the state field `sha`; `publish:failed` and `/var/lib/limen/published` are strings). No further clash.

## Fixes of review round 1 (Decision 14)

A fresh implementer (D-026) on round 1's working tree at `9139353`. Each fix's test was written or changed first and run
against the tree before the fix (`## Fails before` → "The fixes of Decision 14"), except where a deviation says
otherwise; F6 has no test in Decision 14, and F7 only moves assertions. The new identifiers hold no "publish" outside
the three owner channel modules (`commitParents`, `mergedFrom`, `BLOCKED_AFTER`), and no new file was added.

1. F1, `from` from the merge's result (`src/job/landing.ts`, `src/project/git.ts`). `mergeStep` still reads HEAD before
   `git merge` (`before`); `mergedFrom` then takes `from` from the result: after a fast-forward to the checked commit,
   `before`; after a merge commit that moved HEAD from `before` and whose second parent is the checked commit, its first
   parent; when the merge made no commit, as for a target that a merge by hand left holding the commit, the commit
   itself, so the marker covers nothing. That last case reads "otherwise from is the merge commit's first parent" where
   there is no merge commit: the first parent of HEAD would then be a commit this land did not make. New
   `commitParents(cwd, commit)` in `src/project/git.ts`. Tests (`test/cli/land.test.ts`): "a commit made on the target
   between land's read of HEAD and its merge is not covered by the land's marker" (a git first on PATH commits a file on
   the target at the land's `git merge`, then merges; the marker's span, `rev-list <sha> ^<from>`, holds the merge
   commit and the job's commit alone; Deviation 18) and "a land whose branch a merge by hand holds already merges
   nothing, and its marker's from is its commit, so it covers nothing" (Deviation 19).
2. F2 (`src/project/coverage-rule.ts`): `ruleOf` holds a commit that changes no path and that no land brought as
   `uncovered`, before rule (2) and the temporary rule. Test: "a commit that changes no path is covered neither by a
   trailer nor by the temporary rule" (an empty commit with a plain message, and one with `Limen-Command: ticket done
   F001`).
3. F3 (`seat/owner-channel.ts`, `src/project/published-copy.ts`, `seat/alerts.ts`). The state's block gains `runs`, the
   runs that found the same commit held for the same reason (`heldBy`: one more while it holds, 1 for a new block; the
   validator takes an integer of at least 1); `uncovered-commit` rings only from `runs` 2 (`BLOCKED_AFTER`), still keyed
   by the commit and its first time, so once per block. The marker read was already after both fetches; a comment of
   `publishOnce` now says why it stays there (Deviation 20). Tests: "a block counts the runs that found the same commit
   held for the same reason", "a run reads the land markers after it fetched the agents' main, so a marker written
   during that fetch publishes its land" (a runner moves the land's record into `.limen/jobs/` right after the fetch
   from the checkout), and in `test/seat/alerts.test.ts` "R-055: a commit one run of the owner channel held sends no
   uncovered-commit line, and one a second run still held sends one". Changed: the two owner channel tests that compare
   a whole block (`runs: 1`), "a block keeps its first time while the same commit holds, at a later run" (now compares
   the commit, the reason and the time only), the alerts test of one line per block (`runs: 2`), and
   `test/project/published-copy.test.ts` (the fixture's block with `runs`; a BAD_DATA case for `blocked.runs` 0). While
   a commit stays held, each run now writes the state, its count changed, so Deviation 16 holds for a run with no block.
4. F4 (`seat/owner-channel.ts`): a git call on the clone gets the helper's words and `CREDENTIALS_DIRECTORY` together,
   through the option `github`, which only the fetch from GitHub and the push set; the fetch from the agents' checkout
   gets neither (Deviation 21). Test: "the fetch from the agents' checkout runs with no CREDENTIALS_DIRECTORY and no
   credential helper".
5. F5 (`seat/owner-channel.ts`): `fetchTips` ends with `git -c gc.autoDetach=false gc --auto --quiet` in the project's
   clone, bound by `GC_TIMEOUT_MS` (120 s); its failure fails the project's run, as any git call's does. Test: "right
   after each project's fetches a run starts a gc of that project's clone in the foreground".
6. F6: the full commit id is `COMMIT` of `src/job/record.ts`, the pattern of `from`'s parse, now exported; the project
   name is `PROJECT_NAME` of `src/project/published-copy.ts`; `seat/owner-channel.ts` and
   `src/project/published-copy.ts` import them and define neither (Deviation 22). The tests of both modules read both
   patterns and pass before and after.
7. F7: "a merge land writes from, the target's HEAD before its merge, and keeps git's message for the branch" is now "a
   merge land writes from, the target's HEAD before its merge, the merge commit's first parent" and "a merge land's
   merge commit keeps git's message for the branch", their setup in `mergeLand`; "units writes this version's units for
   the account, verifies them and reloads, and refuses unless root" is now "units writes this version's units for the
   account, verifies them and reloads" and "units refuses with exit 1 when it does not run as root". Assertions moved,
   none added.
8. Texts: `docs/commands.md` and `docs/jobs.md` (`from` is where the target was when land merged);
   `docs/seat/README.md` → "The owner channel" (the credentials only for GitHub's two calls, the gc, the markers read
   after both fetches, a commit that changes no file covered by a land alone, the block's count, the alert from the
   second run); the comments of `src/job/record.ts`, `src/project/coverage-rule.ts` and `seat/alerts.ts`.

## Fix of review round 2 (Decision 15)

A fresh implementer (D-026) on round 2's working tree at `9139353`. It changed one test and no code.

1. F8 (`test/seat/owner-channel.test.ts`): "units writes this version's units for the account, verifies them and
   reloads" now tests what its name says. It reads both unit files in the fixture's unit folder and compares them with
   `ownerChannelUnitFiles(ACCOUNT)`'s rendered text. It compares every program the step starts with exactly
   `systemd-analyze verify <service> <timer>` and then `systemctl daemon-reload`, which shows the verify call before the
   reload. Before, the test asserted only exit 0 and the last call. The new comment above the test says why. The name
   and the test count stay the same (30 in the file).
2. No failing run at `HEAD`, as for F6 and F7: the code already did what the name says, so the test passes before and
   after. To show what the new assertions guard, two mutations of `placeUnits` in `seat/owner-channel.ts` were each
   made with the Edit tool, run, and reverted exactly (`## Fails before` → "The fix of Decision 15"). The old assertions
   pass on both mutants: the step exits 0 and ends with the reload.

## Proof

All from the repository root, under D-161 (a): the tests of the scope, `npx tsc --noEmit`, `check.mjs` and Biome; not
the gate (AC-5) and not `fails-before.mjs` (AC-4), which the main session runs.

The fix of Decision 15 (this run, after the change):
- `node --test --test-timeout=180000 test/seat/owner-channel.test.ts`: exit 0; tests 30, pass 30, fail 0.
- AC-2 `node --test --test-concurrency=4 --test-timeout=180000 test/seat/owner-channel.test.ts test/seat/units.test.ts
  test/seat/alerts.test.ts test/seat/deploy.test.ts`: exit 0; tests 152, pass 152, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-6 `npx biome check --error-on-warnings .`: first exit 1, the formatter's layout of the new assertion's expected
  array in `test/seat/owner-channel.test.ts`; after that line was written in the formatter's layout, exit 0 ("Checked
  352 files … No fixes applied."). `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors"). `npx biome check
  --error-on-warnings adrian-rebuild`: exit 0.

The fixes of Decision 14 (the previous implementer's run, after every change):
- AC-1 `node --test --test-concurrency=4 --test-timeout=180000 test/project/coverage-rule.test.ts
  test/project/published-copy.test.ts`: exit 0; tests 27, pass 27, fail 0.
- AC-2 `node --test --test-concurrency=4 --test-timeout=180000 test/seat/owner-channel.test.ts test/seat/units.test.ts
  test/seat/alerts.test.ts test/seat/deploy.test.ts`: exit 0; tests 152, pass 152, fail 0.
- AC-3 `node --test --test-concurrency=4 --test-timeout=180000 test/cli/land.test.ts test/cli/ticket.test.ts
  test/project/lanes.test.ts test/job/record.test.ts`: exit 0; tests 109, pass 109, fail 0.
- The other tests of the touched modules, `node --test --test-concurrency=4 --test-timeout=180000
  test/job/landing.test.ts test/structure.test.ts test/references.test.ts test/project/git.test.ts
  test/seat/main-watch.test.ts test/config.test.ts test/cli/land-refusals.test.ts test/project/owner-files.test.ts
  test/seat/github-setup.test.ts`: exit 0; tests 187, pass 187, fail 0. `node --test --test-concurrency=4
  --test-timeout=180000 test/help.test.ts` (the staleness test of `docs/commands.md`): exit 0; tests 13, pass 13, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-6 `npx biome check --error-on-warnings .`: exit 0 ("Checked 352 files … No fixes applied."); `node
  adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- AC-7 `git grep -n 'after the human says' -- docs/seat/agent-setup.md`: exit 1, no line.

Round 1 (the previous implementer's runs):

- AC-1 `node --test test/project/coverage-rule.test.ts test/project/published-copy.test.ts`: exit 0; tests 26, pass
  26, fail 0.
- AC-2 `node --test test/seat/owner-channel.test.ts test/seat/units.test.ts test/seat/alerts.test.ts
  test/seat/deploy.test.ts`: exit 0; tests 146, pass 146, fail 0.
- AC-3 `node --test test/cli/land.test.ts test/cli/ticket.test.ts test/project/lanes.test.ts test/job/record.test.ts`:
  exit 0; tests 106, pass 106, fail 0.
- The other tests of the touched modules, `node --test --test-concurrency=4 test/job/landing.test.ts
  test/config.test.ts test/structure.test.ts test/references.test.ts test/help.test.ts test/seat/github-setup.test.ts
  test/seat/main-watch.test.ts test/seat/accounts.test.ts test/cli/land-refusals.test.ts test/registry.test.ts
  test/project/git.test.ts test/project/owner-files.test.ts`: exit 0; tests 236, pass 236, fail 0. `node --test
  --test-concurrency=4 test/seat/coordinator.test.ts test/seat/egress.test.ts test/seat/engine-setup.test.ts
  test/seat/usage-poll.test.ts test/job/finalize.test.ts test/cli/migrate.test.ts`: exit 0; tests 146, pass 146, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-6 `npx biome check --error-on-warnings .`: first exit 1 (formatting only, 12 files), then after `npx biome format
  --write` of those files exit 0 ("Checked 352 files … No fixes applied."). `node adrian-rebuild/tools/check.mjs`: exit
  0 ("0 errors").
- AC-7 `git grep -n 'after the human says' -- docs/seat/agent-setup.md`: no line.
- AC-4 and AC-5: the main session's runs.

The main session's runs of round 1 (protocol step 4), before the fixes of Decision 14:
- AC-5 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-055.gate` → exit 0, 2101/2101 (419.2
  s).
- AC-4 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-055.fails` → exit 0 (`## Fails
  before`).

The main session's runs after the fixes of Decision 14:
- AC-5 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-055.gate` → exit 0, 2111/2111 (420.5
  s).
- AC-4 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-055.fails` → exit 0: 267 tests,
  248 pass, 19 fail at `HEAD`: the round-1 run's six files and eleven tests (the merge land's test now named "a merge
  land writes from, the target's HEAD before its merge, the merge commit's first parent", F7), and F1's two tests in
  `test/cli/land.test.ts`, "a commit made on the target between land's read of HEAD and its merge is not covered by
  the land's marker" and "a land whose branch a merge by hand holds already merges nothing, and its marker's from is
  its commit, so it covers nothing". F2–F6's tests are in files that fail to load at `HEAD`; each failed against the
  round-1 code before its fix, F3's order test excepted (`## Fixes of Decision 14`).
- AC-6, run by the main session on the same tree after review round 2's first reply (which `review-verdict.mjs`
  rejected for AC-6 `unknown`): `npx biome check --error-on-warnings .` → exit 0 ("Checked 352 files … No fixes
  applied."); `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").

The main session's runs after the fix of Decision 15 (F8, a test only):
- AC-5 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-055.gate` → exit 0, 2111/2111 (415.0
  s).
- AC-4 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-055.fails` → exit 0, the same
  267 tests, 248 pass, 19 fail at `HEAD` (F8's test is in `test/seat/owner-channel.test.ts`, which fails to load
  there; its mutation runs are under `## Fails before`).

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-055.fails` → exit 0. Over the new and changed test files against `HEAD`'s code
(`9139353`): 264 tests, 247 pass, 17 fail, as the implementer expected below:
- Six files fail to load: `test/project/coverage-rule.test.ts`, `test/project/published-copy.test.ts`,
  `test/seat/owner-channel.test.ts`, `test/seat/alerts.test.ts`, `test/seat/deploy.test.ts`, `test/seat/units.test.ts`.
- Eleven tests fail on their assertion: "a fast-forward land writes from, the target's HEAD before its merge, beside
  the merged commit"; "a merge land writes from, the target's HEAD before its merge, and keeps git's message for the
  branch"; "land's closing commit ends its message with the trailer Limen-Command: land <id>"; "ticket done's closing
  commit ends its message with the trailer Limen-Command: ticket done and its codes joined by commas"; "the registry
  holds every name of R-015's inventory with the kind it gives, and no other name"; "a commit added to the job's
  branch after land's checks is not merged: the land ends in STATE_CHANGED and writes nothing"; "a landed marker reads
  with from, the target's HEAD before the merge, and without it, as a marker written before R-055"; "landedMarkers
  reads the landed marker of each job and archived job of a project, and names a record it cannot read"; "a
  commit-msg hook's edit of the message is the closing commit's message"; "units writes this version's poller units,
  verifies them and reloads, then writes nothing again, and changes nothing else"; "units refuses with exit 1 and runs
  nothing unless it runs as root".

The implementer's expectation, written before that run:

- `test/project/coverage-rule.test.ts`, `test/project/published-copy.test.ts`, `test/seat/owner-channel.test.ts` fail
  to load (no module); `test/seat/units.test.ts` and `test/seat/deploy.test.ts` fail to load (no
  `ownerChannelUnitFiles`, no `seatServices`); `test/seat/alerts.test.ts` fails to load (no
  `src/project/published-copy.ts`).
- `test/cli/land.test.ts`: the two `from` tests (no `from` in the marker) and the trailer test (the message is the
  subject alone); `test/cli/ticket.test.ts`: the trailer test; `test/project/lanes.test.ts`: the commit-msg hook test
  (no trailer paragraph); `test/job/record.test.ts`: the marker with `from` (BAD_DATA at `HEAD`, where `from` is no
  known field) and `landedMarkers` (not a function), while its BAD_DATA test of a malformed `from` passes at `HEAD`
  (Deviation 13); `test/job/landing.test.ts`: the late commit is merged at `HEAD` (no error, HEAD moved);
  `test/seat/github-setup.test.ts`: `units` exits 2 at `HEAD`; `test/config.test.ts`: the inventory lists
  `LIMEN_COPY_ROOT`, which `HEAD` lacks.
- `test/seat/main-watch.test.ts` and `test/structure.test.ts` change only an input field and a list entry and pass at
  `HEAD`.

The implementer's own runs came after the code (Deviation 1), so no failing output of mine is quoted here.

### The fixes of Decision 14

Each run below is against the working tree just before its fix, from the repository root; outputs cut to the failing
assertion.

- F1: `node --test --test-name-pattern="between land's read of HEAD|merges nothing" test/cli/land.test.ts` → exit 1;
  tests 3, pass 2, fail 1. "a commit made on the target between land's read of HEAD and its merge is not covered by the
  land's marker" failed with the marker `{"sha":"92bc7542…","from":"2637a98d…"}`: its first form asked the coverage rule
  (`judgeTips`) for the block and got `undefined` where `{ sha: '7092bc4d…', reason: 'uncovered' }` was expected, the
  hand commit covered by the land. The test's final form (Deviation 18) was run against the same old `from` (the HEAD
  read before the merge, put back for the run and then removed): exit 1, tests 1, fail 1, the marker's span `[
  '102ece9e…', '4ab081a8…', '58dbc03d…' ]` where the merge commit and the job's commit alone, `[ '102ece9e…',
  '4ab081a8…' ]`, were expected. The guard of a merge by hand passed (Deviation 19); run against a `mergedFrom` without
  its condition that HEAD moved (put back for the run and then removed): exit 1, `from` `cdce30c0…`, the hand merge's
  first parent, where its commit `0c82895a…` was expected.
- F2: `node --test --test-name-pattern="changes no path" test/project/coverage-rule.test.ts` → exit 1; tests 1, fail 1:
  actual `{ target: 'ac66a65e…', blocked: undefined }`, the empty commit published, where `{ target: 'd79364a1…', blocked:
  { sha: 'ac66a65e…', reason: 'uncovered' } }` was expected.
- F3, the owner channel: `node --test --test-name-pattern="block|marker written during|diverged"
  test/seat/owner-channel.test.ts` → exit 1; tests 5, pass 2, fail 3: "a block counts the runs that found the same
  commit held for the same reason" got `[ undefined, undefined ]` where `[ 1, 2 ]` was expected, and the two tests that
  compare a whole block lacked `runs: 1`; the order test passed (Deviation 20). `node --test
  test/project/published-copy.test.ts` → exit 1; tests 9, pass 7, fail 2: the state file with the block's `runs` is
  refused, `blocked.runs: expected one of the fields sha, reason or since, got 2`.
- F3, the alerts (after the state's count): `node --test --test-name-pattern="R-055" test/seat/alerts.test.ts` → exit 1;
  tests 4, pass 3, fail 1: "R-055: a commit one run of the owner channel held sends no uncovered-commit line, and one a
  second run still held sends one" got `[ [ 'synchronizer uncovered-commit 0123456789ab uncovered' ], [ … the same ] ]`
  where `[ [], [ 'synchronizer uncovered-commit 0123456789ab uncovered' ] ]` was expected.
- F4: `node --test --test-name-pattern="no CREDENTIALS_DIRECTORY" test/seat/owner-channel.test.ts` → exit 1; tests 1,
  fail 1: `[ [ true, false ] ]` (the variable present, no helper) where `[ [ false, false ] ]` was expected.
- F5: `node --test --test-name-pattern="starts a gc" test/seat/owner-channel.test.ts` → exit 1; tests 1, fail 1: the
  call after each project's fetches was `rev-parse --verify --quiet refs/owner/github^{commit}`, where `-c
  gc.autoDetach=false gc --auto --quiet` was expected.
- F6 and F7: no failing run (Decision 14 names no test for F6; F7 moves assertions). The split tests pass.

### The fix of Decision 15

F8 changes a test of code that already does what its name says, so the test passes against the tree before the fix.
Two mutations of `placeUnits` (`seat/owner-channel.ts`) show what its new assertions guard. Each was made with the Edit
tool, run, and reverted exactly, and the file was checked afterwards. The command for both was `node --test
--test-name-pattern="^units writes" test/seat/owner-channel.test.ts`:
- The verification skipped (the verifier returns success without starting `systemd-analyze`): exit 1; tests 1, fail 1.
  The calls were `[ 'systemctl daemon-reload' ]` where `systemd-analyze verify …/units/limen-owner-channel.service
  …/units/limen-owner-channel.timer` was expected before it.
- Another account's units written (`ownerChannelUnitFiles("nobody")`): exit 1; tests 1, fail 1. The service file held
  `User=nobody` where `User=owner-test` was expected.
The old test asserted only exit 0 and the last call, `systemctl daemon-reload`, and both mutants meet those two
assertions.

## Deviations from the ticket

1. Order of work: for Changes 1 and 2 the tests were written after the code, not before; their failure at `HEAD` rests
   on the main session's `fails-before.mjs` run above. The new modules' tests cannot pass at `HEAD`.
2. "A commit added to the branch after the checks not merged" is a test of `test/job/landing.test.ts`, not
   `test/cli/land.test.ts`: the CLI has no point between the checks and the merge where a test can commit without a wall
   clock wait, while `landJob`'s terminal question comes exactly there (the precedent of the file's LAND_CANCELLED
   test). Its name does not start with `STATE_CHANGED`, since the T-38 scan of `test/references.test.ts` then requires a
   snapshot comparison, and the test itself moves the branch.
3. `NOTHING_TO_LAND` is checked after the staged/overlap hold, from the held commit, instead of inside it; the commits
   between the base and a held commit cannot change, so the read needs no hold. The order of refusals is staged →
   overlap → nothing to land (was staged → nothing → overlap); a branch with no commits has no overlap, so no refusal
   changes.
4. `judgeTips` also returns `covered`, the rule of each commit it found covered: until R-065 the trailer rule and the
   temporary rule cover the same paths, so only the rule's name lets a test show rule (2) alone, and the run could
   count it.
5. The tips are named `base` and `candidate` in the API, not "published" (Decision 13: R-134's `replay` passes them
   outside the three modules).
6. The markers are read by a new `landedMarkers` of `src/job/record.ts`, the module that lists job folders and the
   archive (T-25 (1)); `seat/owner-channel.ts` lists its credentials itself.
7. `seat/program.ts`: `RunOptions.input` (stdin), for `git cat-file --batch-check` and `git rev-list --stdin` of the
   judge.
8. `seat/github-setup.ts` gains `units` (with two tests in `test/seat/github-setup.test.ts`): the deployment runs the
   new version's step in the new checkout, and the setup had no step that writes the units alone.
9. `seat/deploy.ts`'s input changes shape (`services`, `seatServices`), so the three services share one path and a
   failure reruns every placed step; the existing deploy tests pass their alerts step through it.
10. Install choices inside Change 5: entry files root's with mode 0600 (the watch entries' rule); the copy folder and
    its parent made through the runner with `install -d` (`install` joins the declared tools), owner the account's uid,
    group left root's; zero entries refused; a `.limen/jobs` or `.limen/archive` not there yet gets no grant and a line
    says to run the install again; one `setfacl -P -R -m u:<a>:rX,d:u:<a>:rX` per run for the trees.
11. The copy's writer sets the umask to 0022 itself while it writes, so the guarantee holds whatever umask the run
    starts with (the test starts it with 0002); the unit's `UMask=0022` stays.
12. A record the run cannot read is named and gives no marker (its commits are then held and alert); a jobs or archive
    folder it cannot list fails the project and counts.
13. `test/job/record.test.ts`'s BAD_DATA test for a malformed `from` passes at `HEAD`, where the object validator
    already refuses `from` as an unknown field at `landed.from`; it guards the new validator against taking any text.
14. `seat/main-watch.ts` exports `UNWATCHED_AFTER`, the count of 15 the alerts take for `publish:failed` (T-25 (2)).
15. `docs/jobs.md` (not in Change 8's list) names `from` among the `landed` marker's fields.
16. The state file is written only when it changed, so a second run changes nothing, its time included.
17. The `uncovered-commit` key holds the commit and its first time, so a commit held again after it was released rings
    again; while it stays held it rings once.

The fixes of Decision 14:

18. F1's test does not use the late-commit test's pause. `landJob`'s question comes after validate and before apply,
    and `mergeStep` reads HEAD inside apply, so a commit made in that pause comes before the read and was already left
    out of the land's span; note 1's window lies between the read and `git merge`, inside apply, where only a git that
    the land itself runs can commit. The test puts a git first on PATH, the plant's way of faking a program
    (`pathWithFailingScope`), which commits a file on the target at the land's first `git merge` and then runs the real
    git. It asserts the marker's span, rule (1)'s definition, instead of calling the coverage rule, so
    `test/cli/land.test.ts` still loads at `HEAD`, where the rule's module does not exist, and `fails-before.mjs` sees
    each of its tests fail on its own assertion; the rule's own test, "a hand commit on main between a job's base and its
    merge land is not covered by that land", shows such a commit held as `uncovered`.
19. F1's second test passes before the fix: there the old `from`, the HEAD read before the merge, is the hand merge,
    which is also the marker's commit. It guards `mergedFrom`'s case of a merge that made no commit, which a plain "the
    first parent unless a fast-forward" gets wrong (the run in `## Fails before`).
20. F3's test of the order passes before the fix: the run already read the markers after both fetches, so that half of
    F3 needed no code; the test and a comment pin it.
21. F4 reaches past the local fetch: no call but the fetch from GitHub and the push gets `CREDENTIALS_DIRECTORY`
    (`init`, `rev-parse`, `gc`, `read-tree`, `checkout-index` and the rule's reads lose it too), since the helper is the
    variable's only reader and the two now go together through one option.
22. F6 narrows the owner channel's commit ids to SHA-1: `src/job/record.ts`'s pattern, the one Decision 14 names, takes
    40 hex digits, where the two copies also took a SHA-256 id; the markers the tips meet were SHA-1 already. The same
    patterns outside R-055's modules stay (Open point 6).

## Unmeasured

No metric of `plan.md` → `## Measurement` (M-01–M-13) measures this change. What only the seat shows, `unmeasured` here
with no M-NN: step 5.1 (the account, the token file and the entries, `install`, the forced command), step 5.15 (a
publication after a land and after a ticket commit, a cross-account fetch with `safe.directory`, the push through the
credential helper, the `uncovered-commit` alert from a scratch project), step 5.23 (each project's copy exists after
`install`), and the systemd side: `systemd-analyze verify` of the units, `ReadWritePaths=` with `ProtectSystem=strict`,
`setfacl -R` with default entries on real trees. From the fixes of Decision 14, also seat-only with no M-NN: the gc of
the clones over weeks (loose objects, a repack within the service's 300 s), and a real land between its merge and its
marker write that the next run publishes with no alert.

## Open points

1. A crash of a land between its merge and its marker write leaves a land run again that merges nothing new; its marker
   then has `from` equal to `sha` and covers nothing, so that land's commits are held and alert (safe; a hold under
   R-134 recovers them).
2. The ACL grants of `install` on `.limen/jobs` and `.limen/archive` drop when the agents' account recreates those
   folders; the run then fails the project and `publish:failed` rings after 15 runs, and the install run again mends
   it, as the alerts' grants after `limen init`.
3. `docs/seat/agent-setup.md` line 142 still describes the agents' `gh` login without saying it is read-only; rule 9
   says it.
4. Review note 6, no change by Decision 14: at R-055's own first deployment with the GitHub module's service installed,
   a failure after that service's units step makes `unitsBack` run the previous version's `seat/github-setup.ts
   units`, which that version does not have (`seat/deploy.ts`, `seat/github-setup.ts`). The seat has no such service
   (G1.10, the module off), and every later deployment has the subcommand in both versions.
5. F4 removes the variable, not the folder (guessed, from systemd's documentation, not checked on the seat): systemd
   keeps a service's credentials at a fixed path, `/run/credentials/limen-owner-channel.service/`, which the account
   reads, so a program that `upload-pack` started from the agents' configuration could still find the token there.
   Git means `upload-pack` to be safe in a repository it does not trust (it honours `uploadpack.packObjectsHook` only
   from protected configuration, by its documentation), so F4 is a second line, not the boundary.
6. F6's scope: the same patterns are still written outside R-055's modules, all from before it: the project name and
   a SHA-1 or SHA-256 id in `seat/main-watch.ts`, a SHA-1 or SHA-256 id in `src/job/read-only.ts`, a SHA-1 id in
   `seat/deploy.ts`. Folding them in would change what the main watcher and the read-only check accept, or tie them to
   the copy's module; review note 8 named only the two copies of R-055.
