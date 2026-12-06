<!-- PL: Szkic wyniku R-165. `limen ticket check` i land odmawiają (BOARD_DIFFERS, `next: limen spec fix`) tablicy
`spec/build.md` z HEAD maina różnej od wygenerowanej z folderów ticketów, a land odmawia gałęzi joba, która zmienia
`spec/build.md` (BRANCH_CHANGES_BOARD, `next: limen continue <id> …`), obie w validate, bez zapisu. Keeper znika
w całości: komenda (osiem plików usuniętych `git rm`, `limen keeper` i rola `keeper` kończą się REMOVED z `next: limen
spec fix`), trasa, propozycja `limen init`, `SPECS_ROLES`, prompty i dokumentacja; `limen migrate` nazywa klucz
`keeper` w `routes.json` do usunięcia kanałem właściciela; `ROWS` testu `adrian-rebuild/tools/test-context-size.mjs`
traci wiersz keepera (zmiana 6, decyzja 5). Stan: zamknięty — bramka 3109/3109, `fails-before` zaliczony, recenzja
rundy 1 PASS; trzy uwagi o landzie czekają na R-071. -->

# R-165 outcome (draft)

## What was done

- Board check (Change 1, A-072, T-23): `src/spec/board.ts` gets `boardDiffers(root)`: the board HEAD holds against the
  board HEAD's tree generates, or, in a root with no Git or no commit, the checkout's board against its folders; a
  missing board differs. `limen spec fix` (`src/spec/spec-fix.ts`) now takes its "stale" from it, so "fixed" and
  "passes land" are one function. `src/spec/ticket-check.ts` gets `checkBoard(root)`, which throws
  `BOARD_DIFFERS` (exit 1) with `spec/build.md differs from the board generated from spec/features/ at <sha12>` (`in
  place` with no Git) and `next: limen spec fix`. `limen ticket check` runs it on the project root (main's HEAD,
  Decision (3)) before its ticket check; land runs it in its validate (`mergeChecks`, held by `view.hold`, so a change
  before the lock ends in `STATE_CHANGED`), after the owner-file and branch-board refusals and before the ticket check.
- Branch refusal (Change 2, D-181 (5)): `src/job/landing.ts` `checkBranchBoard` refuses, beside `checkOwnerFiles` and
  held the same way, a branch whose `mergePaths` (change against the merge base) holds `spec/build.md`:
  `BRANCH_CHANGES_BOARD`, message `the job's branch changes spec/build.md, which only Limen's commands write`, `next`
  `limen continue <id> 'Restore spec/build.md as it was at your base'` (built by `limenCommand`, so the shared parser
  reads it back). No owner request.
- Land check's last line (Change 3): `fix: limen continue <job> "Fix the tickets limen ticket check names"`; the
  `bad`-ticket bookkeeping that only the keeper line used is gone (`duplicateTicketErrors` returns the error lines);
  header comments no longer name the keeper.
- Keeper cut (Change 3): `git rm` of the eight paths; the registry entry and its import go; `OLD_NAMES` gets `keeper`
  (`limen keeper …` exits 2, `REMOVED`, `next: limen spec fix`, line `limen keeper was removed with the spec keeper
  (R-165); limen spec fix commits spec/build.md generated from the ticket folders`); its route-flag entry goes from
  `ROUTE_COMMANDS`; `OLD_ROLES` gets `keeper` with the same line and `next`, so `spawn --role keeper` exits 2 and a
  `continue` of a keeper record exits 1 (`REMOVED`), as for `scout`; `limen stats` reads a keeper record as a row of
  its role (new test). The role leaves `JOB_ROLES` (`src/runtime/roles.ts`), `DEADLINE_ASKS`
  (`src/runtime/wrapper.ts`), `ROUTE_ROLES` (`src/project/routes.ts`) and init's `PROPOSED_ROUTES`
  (`src/project/setup.ts`); `SPECS_ROLES` goes and `holdsSpecs` is the coordinator's alone
  (`src/runtime/context-message.ts`; `hook/communication.ts` follows); `src/project/leftovers.ts` lists `keeper` among
  the cut roles' copies; comments in `src/job/spawning.ts`, `src/job/job-slots.ts`, `src/spec/series.ts`.
- Texts (Change 3): the manual's `## Spec keeper` and the worker's `## Ticket contract` go;
  `templates/modules/picture/manual.md` drops "or start the keeper"; `templates/modules/group/manual.md` drops "only
  the lead starts the keeper"; `docs/jobs.md` (criteria runs' roles, the land example, Ticket check on land rewritten
  with a new "The board on land" item, the `### Spec keeper` section removed, unlanded work), `docs/groups.md` (the
  lead lands through `limen group land` once it is built; the module stays off until then), `docs/setup.md` (init's
  routes, maxJobs, the routes file and its example, modules, the context message), `docs/commands.md` (generated help
  section by hand to the registry's text, land's refusals, The board, final line, routes, unlanded work, job limit,
  leftovers, ticket numbers), `docs/picture.md`, `docs/seat/agent-setup.md`, `CONTRIBUTING.md`.
- Migration report (Change 4): `src/project/routes.ts` `cutRouteLines(text)` gives `keeper route in
  .agents/limen/routes.json: no longer read; remove it through the owner channel` when the published (or HEAD's)
  routes file holds a `keeper` key; `src/project/owner-drift.ts` `settingLines` adds it, so `limen migrate --dry-run`
  and `limen migrate` both print it and write no owner file. `ignoredRoutes` names the key to the coordinator as an
  unknown role.
- Help: `ticket check`'s summary is `the check land runs: main's board, and the tickets a branch changes`.
- Tests (Change 5): new or changed in `test/cli/ticket.test.ts`, `test/cli/land-refusals.test.ts` (501-513 turned into
  `BRANCH_CHANGES_BOARD`, plus a docs-only land that merges), `test/cli/old-names.test.ts`, `test/cli/init.test.ts`,
  `test/cli/migrate.test.ts`, `test/project/routes.test.ts`, `test/registry.test.ts`, `test/help.test.ts`,
  `test/runtime/context-message.test.ts`, `test/plant.ts`; the reference files of the context message rewritten by
  `node --test test/rewrite-references.ts` (owner-facing-coordinator, worker, worker-picture, worker-continuation).
- Tool test (Change 6, Decision (5)): the keeper's row `["keeper", "keeper.md"]` leaves `ROWS` of
  `adrian-rebuild/tools/test-context-size.mjs`, whose reference file Change 3 deletes; the file's Polish summary notes
  the role's absence from R-165 on.

## Proof

All from the repository root, at HEAD `b0cf91bb` with the change in the working tree.
- AC-1: `node --test --test-concurrency=4 --test-timeout=180000 test/cli/ticket.test.ts test/cli/land-refusals.test.ts
  test/cli/old-names.test.ts test/cli/init.test.ts test/cli/migrate.test.ts test/project/routes.test.ts
  test/registry.test.ts test/help.test.ts test/runtime/context-message.test.ts` → exit 0; tests 362, pass 362, fail 0.
- `node --test test/rewrite-references.ts` (rewrites the references, runs context-message and continue tests) → tests
  96, pass 96.
- `node --test … test/cli/board.test.ts test/cli/land.test.ts test/job/landing.test.ts test/spec/board-view.test.ts
  test/project/coverage-rule.test.ts test/project/main-guard.test.ts test/project/lanes.test.ts
  test/project/owner-files.test.ts test/operation.test.ts test/s4-steering.test.ts test/snapshot.test.ts
  test/spec/sections.test.ts test/spec/ticket-migration.test.ts test/project/leftovers.test.ts test/runtime/roles.test.ts
  test/runtime/wrapper.test.ts test/structure.test.ts test/hook/communication.test.ts` → tests 451, pass 451.
- `node --test … test/cli/sweep.test.ts test/cli/replay.test.ts test/parser.test.ts test/config.test.ts
  test/job/reference.test.ts test/cli/stats.test.ts test/cli/continue.test.ts test/plant.test.ts test/cli/spawn.test.ts
  test/cli/show.test.ts test/project/routes.test.ts` → tests 318, pass 318.
- `node --test … test/templates.test.ts test/limit-registry.test.ts test/job/group-packet.test.ts test/cli/ask.test.ts
  test/spec/ticket-rules.test.ts test/cli/answer.test.ts test/job/finalize.test.ts test/spec/acceptance.test.ts
  test/job/record.test.ts test/project/modules.test.ts test/seat/alerts.test.ts test/seat/owner-channel.test.ts` →
  tests 311, pass 311.
- `node --test … test/cli/status.test.ts test/cli/group.test.ts` → tests 76, pass 76.
- `node --test … test/cli/abandon.test.ts test/cli/workspace.test.ts test/cli/picture.test.ts test/cli/stop.test.ts
  test/job/criteria-runs.test.ts test/job/continuation.test.ts test/job/spawning.test.ts test/job/creation.test.ts
  test/job/wake-text.test.ts test/job/statistics.test.ts test/seat/land-owner.test.ts test/seat/coordinator.test.ts
  test/project/published-copy.test.ts test/spec/ticket-outcome.test.ts test/job/read-only.test.ts
  test/cli/stats.test.ts` → tests 211, pass 211.
- `npx tsc --noEmit` → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings .` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-5: `git grep -n -i 'keeper' -- src/runtime/wrapper.ts src/project/setup.ts src/runtime/context-message.ts
  src/spec/ticket-check.ts src/job/job-slots.ts` → no match, exit 1.
- Change 6: `node --test adrian-rebuild/tools/test-context-size.mjs` before the fix → tests 6, pass 3, fail 3 (its exit
  code not captured, the run was piped to `grep`; `node --test` exits 1 on a failed test), the three of Decision (5):
  `ENOENT … test/runtime/context-message/keeper.md`; `[ 'keeper', false ]` against `[ 'keeper', true ]`; the expected
  row list holds `'keeper'`, the report none. After the fix → exit 0, tests 6, pass 6. After the fix, `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0 (44 files).
- The gate (`gate.mjs`) was not run here (D-161 (a)); `test/cli/github.test.ts` and `test/s10-doorbell.test.ts` were
  not run (they need the gate's private `TMPDIR`).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-165.fails-mine test/plant.ts
test/cli/land-refusals.test.ts test/cli/old-names.test.ts test/cli/init.test.ts test/project/routes.test.ts
test/registry.test.ts test/help.test.ts test/cli/migrate.test.ts test/cli/ticket.test.ts` (the tests written first,
before the change of `src/`) → exit 0: tests 308, pass 290, fail 18 at HEAD `b0cf91bb`. The 18:
- `BOARD_DIFFERS: ticket check while main holds a board changed by hand …` and `… while main's board misses a ticket
  committed without it …` (at HEAD: `[0, {class: 'ok', …}, false, …]` against `[1, {refused, BOARD_DIFFERS, limen spec
  fix}, true, …]`).
- `BOARD_DIFFERS: land while main holds a board changed by hand …` and `… misses a ticket committed without it …` (at
  HEAD the land merges: `Merge made by the 'ort' strategy. … landed … onto main`).
- `BRANCH_CHANGES_BOARD: land of a branch that changes spec/build.md beside docs/ …` (at HEAD: `Fast-forward …
  spec/build.md | 2 ++ … landed … onto main`).
- `TICKET_CHECK_FAILED: land of a branch whose ticket fails the strict check exits 1 with the job's continuation …`.
- `REMOVED: limen keeper with its old words exits 2, …` (at HEAD: `JOB_NOT_FOUND`, the command still resolving
  `--job`) and `REMOVED: continue of a job whose record names the role keeper exits 1 …`.
- `the report of both runs names a keeper route the published routes file still holds, and writes no owner file`.
- `a keeper route is no role of the file: it is ignored and named, and the role has no route of its own`.
- `limen init in a new repository writes limits.json and routes.json …` and `limen init keeps a limits.json that is
  there and creates the routes.json that is not` (the keeper route).
- The four `T-19: limen --help …` goldens (keeper's line, `ticket check`'s summary).
- `D-022: an entry declares the ids keys of R-014 and no others` and `D-039: the moved entries are exactly the commands
  a subsequent ticket moves, with that ticket` (`{ keeper: 'R-066', … }` against `{ 'group wait': 'R-077' }`).

The whole run is in `node_modules/.rebuild-review/R-165.fails-mine`. AC-2 (`fails-before.mjs` with no paths, over
every new and changed test file) is the main session's.

The main session's runs (AC-2, AC-3) on the final tree: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-165.fails` → exit 0, seventeen files at `HEAD` `b0cf91bb`, 677 tests, 649 pass, 28 fail
(the new and changed tests); `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-165.gate` → exit
0, 3109 of 3109 tests in 841 s, and 745 of 745 of `adrian-rebuild/tools` (D-213). Its first run, before Decision (5),
passed 3109 of 3109 and failed 3 of 745, the keeper's row of `test-context-size.mjs`.

## Deviations from the ticket

- Codes: the ticket names no refusal codes; the board check is `BOARD_DIFFERS` and the branch refusal
  `BRANCH_CHANGES_BOARD`, each declared in the registry (`land`; `ticket check` gets `BOARD_DIFFERS`).
- An older board written by hand on main differs from the generated one, so land and `ticket check` now refuse it with
  `BOARD_DIFFERS` and `next: limen spec fix` (as the ticket words it), whose own refusal then names `limen migrate`;
  before, land's close refused it with `BOARD_NOT_GENERATED`. The projects migrate the board at step 6.4.
- The land check's fix line now ends every failing check, an untyped `## Acceptance` alone included: the old
  exclusion's reason was the keeper's (it never rewrote an Acceptance), and the job's continuation can fix what its
  branch changed.
- `keeper` joins `OLD_ROLES` too, not only `OLD_NAMES`: a spawn or continuation of the role refuses as `scout`'s does
  ("as records of other cut roles do").
- Texts beyond Change 3's list, which AC-6 needs (no text tells a role to start or expect a keeper):
  `templates/modules/group/manual.md`, `docs/picture.md`, `docs/seat/agent-setup.md`, `CONTRIBUTING.md`, and the
  further keeper lines of `docs/commands.md`, `docs/setup.md` and `docs/jobs.md`; the ticket's line numbers were from
  `5756e053`.
- `ticket check`'s help summary changed, since the command now checks main's board.
- Test files outside Change 5's list, changed because the code they test changed: `test/spec/board-view.test.ts` (three
  `spec fix` tests relied on the plant's stale board; they now make it stale by hand), `test/cli/continue.test.ts`,
  `test/hook/communication.test.ts`, `test/runtime/roles.test.ts`, `test/runtime/wrapper.test.ts`,
  `test/structure.test.ts`, `test/project/leftovers.test.ts`, `test/cli/stats.test.ts` (new test for AC-6).
- `test/plant.ts`: the plant commits its ticket with the board its tree generates (`commitWithBoard`, exported for
  fixtures that commit tickets by hand), since a stale board now refuses every land; the routes fixture loses `keeper`.

## Texts for gate 5.6

`spec/build.md differs from the board generated from spec/features/ at <sha12>`; `the job's branch changes
spec/build.md, which only Limen's commands write`; `limen continue <id> 'Restore spec/build.md as it was at your
base'`; `fix: limen continue <job> "Fix the tickets limen ticket check names"`; `limen keeper was removed with the
spec keeper (R-165); limen spec fix commits spec/build.md generated from the ticket folders` (and the `role keeper …`
line); `keeper route in .agents/limen/routes.json: no longer read; remove it through the owner channel`; the help
summary of `ticket check`; the sentence of `docs/groups.md`.

## Unmeasured

- The coordinator's and the worker's behaviour without the manual's Spec keeper section and the worker's ticket
  contract: `unmeasured`, M-05 (same-task runs). Their size drops; the T-09 budgets (M-13) stay green unchanged.

## Open points

1. `biome.jsonc` still holds an override whose one file is the deleted `src/commands/keeper.ts`, and a comment that
   names "the keeper command" as the reason the line limit is 70; Biome passes. It is outside Change 3's list, so it was
   left: removing the override (and the comment's reason) is a lint-config change for the main session to decide.
2. A land with `--keep-open`, or of a job that names no ticket, whose branch adds or moves a ticket leaves main's board
   stale after the merge (no closing commit writes it); the next land or `ticket check` refuses with `limen spec fix`
   (inventory risk R3). Not changed here; review round 1's note 2 sends it to R-071 (land's conditions, stage 7).
3. Review round 1's note 1: land still declares `BOARD_NOT_GENERATED`, which `checkBoard`'s `BOARD_DIFFERS` now always
   precedes (`src/registry.ts:909`–`:916`); R-071, which rewrites land's conditions, drops the declared code.
4. Review round 1's note 3: a job that runs `limen ticket commit`, `start` or `drop` in its worktree commits the board on
   its branch, which land refuses (`BRANCH_CHANGES_BOARD`); no job role's prompt names those commands, and the refusal's
   `next` repairs the branch. Whether ticket commands refuse inside a job, as the sweep does (`SWEEP_IN_JOB`), is for
   R-071.
