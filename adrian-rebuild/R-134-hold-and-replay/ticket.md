<!-- PL: Ticket R-134 (z podziału R-055, D-182): akcja `hold <project> <sha>` kanału właściciela zapisuje rekord obok
kopii opublikowanej; krok sweepa na koncie agentów, gdy w projekcie nie działa żaden job, przenosi zablokowany commit i
wszystko po nim na gałąź `limen/held/<sha12>`, cofa `main` do kopii (compare-and-swap i dwudrożny `read-tree`, czyli
semantyka `git reset --keep`) i zostawia koordynatorowi budzenie projektu; `limen replay <branch>` odtwarza pokryte
commity na `main` z trailerem `replay` i sprawdzeniem patch-id; `limen status` wymienia gałęzie held. Napisany 1.12 w
dzień, fakty odświeżone 2.12 w nocy na `5cf8bcb` z inwentarza `evidence/inventories/R-134.md` (decyzje 5–13); decyzja
14 po `BLOCKED` implementera: land, którego commity zawierają wstrzymany commit, niczego nie pokrywa, a `limen land`
takiego joba odmawia; decyzje 15–16 to poprawki po dwóch rundach recenzji. Stan: `done`. -->
# R-134 `hold` and `replay`

## Problem

Publication is fast-forward only, so one uncovered commit on the agents' `main` holds back every correct commit after
it (T-22); since R-055 the owner channel stops there and rings `uncovered-commit`, and nothing recovers but a hand
reset nobody may do.

Sources (each quoted as decided):
- T-22 (1): "the owner channel's notification offers `hold <sha>`. (1) The owner channel does not move `main` in the
  agents' repo; it only records the hold decision where the agents' account can read it (as the published copy, A-011).
  Limen performs the steps on the agents' account in `seat sweep`, only when no job runs (the rule of D3): it publishes
  up to the parent of the first uncovered commit, moves that commit and every commit after it onto the branch
  `limen/held/<sha>`, resets the agents' `main` to the published tip, and wakes the coordinator with a computed header.
  The reset in the coordinator's checkout uses `git reset --keep` and refuses on a conflict with uncommitted changes.
  `limen replay <branch>` then puts the covered commits back onto `main` as new commits, and the uncovered change
  becomes a ticket or is dropped. (2) The coverage entry of a commit recreated by `replay` is valid only when its `git
  patch-id --stable` equals that of the covered original; other content exits with code 1 and a `next`. (3) The
  `limen/held/<sha>` branches live until a human deletes them (as in A-002), and `limen status` lists them".
- T-22 Check: "a test on a fixture repo (covered A, uncovered U, covered B): after `hold`, A is published,
  `limen/held/U` holds U and B, `main` is A + B′ with patch-id(B′) = patch-id(B) and a coverage entry, and publication
  goes on; a test that `replay` with other content exits with code 1; a test that `hold` waits while a job runs; a test
  that the reset refuses on a conflict with an uncommitted change in the coordinator's checkout."
- A-006 Decision: "Publication of `main` is done automatically by the owner channel's timer (own clone, fetch as data,
  fast-forward only), only when every new commit is covered … An uncovered commit is not published, and I get a
  notification with the commit and the reason."
- D-182 (2): "a Limen command covers its own commit with a trailer `Limen-Command: <command> <argument>`; the coverage
  rule accepts it only when the commit changes nothing but what that command may change; `replay` keeps the trailer
  under T-22 (2)'s patch-id check; a forged trailer stays A-006's accepted risk."
- D-184 (4): "R-134 builds a project's wake (one that belongs to a project, not a job, delivered as R-051's
  `limen-wake`), so it is L, and R-122 depends on R-134 to reuse it; `replay` moves `main`, so it is coordinator-only
  through R-131's function and R-134 depends on R-131."
- T-41: `hold` is one of Adrian's own commands, an action of the owner channel. T-28 (3): "`abandon`, `hold` and
  `replay`, … also a test of running them again and a test that nothing is lost". T-38: validate, then apply; "a
  refusal (exit code 1) and a usage error (exit code 2) arise only in `validate`". T-10: generated views (the help,
  `limen status`) have lines of at most 100 characters. T-18: a top-level command acts on `job`, owner or `project`.
  z. 29: archive instead of delete. D-189: TypeScript basenames stay unique across the tree (`test/structure.test.ts`).
- R-052 Decision 8: "a job can write `.limen/`, so the writer and `show` take `.limen/handoffs` only as a folder and an
  archive only as a regular file, never through a link". R-051 Decision 7: no new job-record field, "since the record's
  reader refuses an unknown field (`object` in `src/boundary.ts:339`), so a revert of R-051 would refuse every record
  written meanwhile". R-132 Done 4: "A finished job's wake stays owed by having no receipt; no record field is added".

Facts at `5cf8bcb` (`evidence/inventories/R-134.md` holds each with its quote):
- The forced command (`seat/owner-channel.ts:210-229`): `const ACTIONS: ReadonlyMap<string, Action> = new Map();` ("R-134,
  R-135 and R-069 each add one"); `SSH_ORIGINAL_COMMAND` split on spaces; no or an unknown action exits 2 naming the
  known ones, "none in this release" while empty (`:224`). Under ssh no `CREDENTIALS_DIRECTORY` or `STATE_DIRECTORY` is
  set (`:274-284`), so an action reads neither root's entries nor the clone; it gets `copyFolder` (`:121-147`).
- The state file (`src/project/published-copy.ts:224-321`): `CopyState = { version: 1, project, sha, blocked, failures
  }`, `CopyBlock = { sha, reason, since, runs }`, reasons `uncovered`, `owner-files`, `diverged`
  (`src/project/coverage-rule.ts:44`); its validator refuses unknown fields; written `atomicWrite(…, { mode: 0o644 })`;
  `copyStateFiles(folder)` lists `<12 hex>.state`. `copyLayout(root, folder)` gives `{ folder, id, link, state }`
  (`:73-76`); `copyTrees` takes only `.<id>-<commit>` (`:210-217`), so a sibling `<id>.hold` is untouched by the copy's
  writer. `atomicWrite` masks the mode by the umask (`src/atomic-write.ts:62-71`); `keepCopy` forces umask 0022
  (`seat/owner-channel.ts:651`).
- The run fetches only `+refs/heads/main:refs/owner/github` (GitHub) and `+refs/heads/main:refs/owner/agents` (the
  checkout) (`seat/owner-channel.ts:612-621`); it publishes up to the commit before the first uncovered one and records
  the block (test `test/seat/owner-channel.test.ts:214-227`): T-22's "publishes up to the parent" is this run.
- The coverage rule (`src/project/coverage-rule.ts`): `COMMANDS` maps a command to a path predicate (`:25-33`);
  `ruleOf` (`:117-136`) judges owner files first, then a land, then rule (2), whose trailer must be exactly one value
  (`:182-184`, test `test/project/coverage-rule.test.ts:176-183`); only `judgeTips` is exported for judging; `git
  patch-id` runs only in `unlandedBranches` (`src/project/git.ts:134-195`).
- The sweep (`src/runtime/sweeping.ts:280-308`): per project `confirmDeadJobs`, `endLeftoverScopes`, `resumeAfterQuota`,
  `removeDeadRefusals`, `ringUnheard`, `dailySteps`, each an exported function of its own module; a wait is a printed
  line (`heldLine`, `src/runtime/pruning.ts:99-101`), failures one `LimenError` at the end (`:240-268`). D3's check is
  `refuseWhileJobsRun` (`seat/running-jobs.ts:36`), whose per-project `runningJobs` (`:154-177`) is unexported seat
  code; `src/` has `holdsProcesses` (`src/runtime/reap.ts:69-74`), `startingJob` (`src/runtime/liveness.ts:64-66`),
  `folderLive` (`src/job/migration.ts:364-370`). Spawn and continue name new jobs under `jobsLock(root)`
  (`src/job/reference.ts:82`); land's lock is per job (`src/job/landing.ts:202`).
- `main` moves by `git merge` in land (`src/project/git.ts:326-334`) and by `moveHead` (`update-ref HEAD <to> <from>`,
  false when HEAD moved, `:646-655`) plus `followCommit` (`read-tree -m -u <from> <to>`, which "keeps every other
  uncommitted or staged file and, changing nothing, refuses to overwrite a file of the change that differs from
  `from`", `:657-664`) in the close (`src/project/lanes.ts:440-444`); `createBranchOnce` (`git.ts:574-576`),
  `changedInCheckout` (`:691-698`), temporary-index helpers (`:587-610`). No `git reset` runs in `src`, `seat`, `hook`.
- Wakes (R-051, R-132): `limen-wake` custom messages (`hook/wake.ts:90-99`, `:489-499`), headers from a job's record
  (`src/job/wake-text.ts`); claims and receipts in a job folder's `notify/claims|delivered/<slot>`
  (`src/job/wake-delivery.ts:67-75`, `claimedJob` `:228-230`); delivery only in a session R-131's function holds
  (`hook/wake.ts:121-142`, `finishSweep` `:894-938`); a wake whose turn ended on the subscription limit calls
  `writeOwedWake(claimedJob(…))` (`:746-756`), which needs a job record. No wake belongs to a project.
- `limen status` lists `limen/abandon/*` branches (`abandonLines`, `src/project/summary.ts:127`, `:163-179`;
  `abandonBranches`, `src/job/unlanded.ts:32-55`; `branchesBelow`, `src/project/git.ts:500-508`).
- The registry (`src/registry.ts`): `PROJECT` group with `migrate` `irreversible` (`:543-612`); `COORDINATOR_ONLY`
  (`:143-147`); `registeredCoordinator(root)` (`src/runtime/coordinator-registration.ts:168`), used as in
  `src/job/steer-delivery.ts:21-25`; tests register the test process with `registerThisProcess` (`test/plant.ts:907-919`).
- The owner account is created with `--shell /usr/sbin/nologin` (`docs/seat/README.md:83`), and its key gets the forced
  command (`:77`, `:86`; plan step 5.1). OpenSSH runs every command, a forced one too, as `<login shell> -c <command>`,
  and `nologin` refuses any, so no action of the forced command could run on the seat (Decision 11).

## Change

1. The action `hold <project> <sha>` in `ACTIONS` (`seat/owner-channel.ts`): finds the project's state file among
   `copyStateFiles(input.copyFolder)` by its `project` (none → exit 1 naming the projects found); refuses with exit 1
   unless `<sha>` is 12 to 40 hex digits and the state's `blocked` names a commit whose full SHA starts with it and whose
   reason is `uncovered` or `owner-files` (`diverged` is refused, its `next` a person's check of GitHub's `main`);
   otherwise writes the hold record `<id>.hold` beside the state file through `src/project/published-copy.ts`: JSON
   `{ "version": 1, "project", "sha" (40 hex), "at" (ISO time) }`, validated as the state file is, mode 0644 under umask
   0022. The same SHA again changes nothing and exits 0; another SHA replaces the record. It prints that the next sweep
   with no job running moves the commit and every commit after it onto `limen/held/<sha12>`.
2. The owner channel's run also fetches `+refs/heads/limen/held/*:refs/owner/held/*` from the agents' checkout, without
   `--prune`, so `replay`'s originals are in the clone when their copies are judged.
3. The sweep's hold step, `src/runtime/hold-step.ts` (new), called in `sweepProject` after `endLeftoverScopes` and
   before `resumeAfterQuota`. Per project, when the hold record names a commit H reachable from `refs/heads/main` and
   not from the copy's SHA:
   (a) the checkout's HEAD must be `refs/heads/main` with no merge in progress, else the step fails naming it;
   (b) under `jobsLock(root)`, a running job of the project (one exported predicate in `src/`, which
   `seat/running-jobs.ts` uses too) makes the step a wait line in the sweep's output, not a failure;
   (c) the copy's SHA must be an ancestor of `main`'s tip; the paths changed between them that `changedInCheckout`
   names fail the step, naming them, before anything moves;
   (d) `limen/held/<sha12>` at `main`'s tip: created with `createBranchOnce`; one already at the tip is kept; one whose
   tip is an ancestor of `main`'s tip is moved forward to it by compare-and-swap; any other fails the step, naming it;
   (e) `moveHead(root, tip, copy)` and `followCommit(root, tip, copy)` (Decision 7); a moved HEAD fails the step for
   this sweep, and the next tries again;
   (f) leaves the project wake `hold` for H (Change 4).
   Run again once H has left `main` and the branch holds H, it only leaves the wake if none exists.
4. A project's wake, `src/project/project-wake.ts` (new): `.limen/project-wakes/<kind>-<sha12>/` holding a regular file
   `wake` with the kind and the full SHA, and the `notify/claims|delivered` layout of a job folder, so the claims and
   receipts of `src/job/wake-delivery.ts` serve it under R-132's rules; the folders are taken only as folders and the
   file only as a regular file, never through a link (R-052 Decision 8). A table of kinds holds `hold`; R-122 adds
   `check`. `hook/wake.ts` delivers owed project wakes after a sweep's job wakes, only in a session R-131's function
   holds, as R-051's `limen-wake` custom message whose header is computed at delivery from git alone (the held commit,
   `limen/held/<sha12>`, the number of its commits not on `main`, `limen replay limen/held/<sha12>`), with no commit
   message, diff or file text; a wake whose branch is missing is not delivered and is named in the hook's log. A
   project wake whose turn ends on the subscription limit releases its claim without writing any record.
5. `limen replay <branch>` (`src/commands/replay.ts` and `src/project/replaying.ts`, both new; registry object
   `project`, kind change, `irreversible`, `NOT_COORDINATOR` through `registeredCoordinator`). Validate (T-38): the
   branch is `limen/held/<12 hex>` and exists; HEAD is `refs/heads/main` with no merge in progress; the branch's
   first-parent commits not reachable from `main`, oldest first, are each judged by the coverage rule's per-commit
   judgment (Change 6) in the agents' repository against the copy's SHA; each covered commit is recreated as one
   non-merge commit (Decision 10): its diff against its first parent, applied with `git apply --cached` to a temporary
   index starting from `main`'s tip, its message with any `Limen-Command:` trailer replaced by `Limen-Command: replay
   <original's 40 hex>`, its author kept, written with `commit-tree` and no hook; each uncovered commit is skipped and
   named; an original that a commit of `main` not on the branch already recreates (its `replay` trailer names it and
   the patch-ids are equal) is skipped as done. A diff that does not apply, a recreated commit whose `git patch-id
   --stable` differs from its original's, or an uncommitted change in the checkout on a path the move changes, exits 1
   with `main` unchanged and a `next`; validate writes only objects. Apply: `main` moves once by `moveHead` and the
   checkout follows with `followCommit`. Run again, it recreates nothing and exits 0. The branch stays.
6. `src/project/coverage-rule.ts`: a `replay` branch in `ruleOf`, after the owner-file check and before rule (2): a
   commit whose one `Limen-Command:` trailer is `replay <40 hex>` is covered when the original is present, the
   original is covered by its own rule (a replay of a replay at most a bounded depth), and both patch-ids are equal;
   `CoveringRule` gains `replay`; an exported per-commit judgment serves `limen replay`. A patch-id comes from plumbing
   with the same flags on both accounts: `git diff-tree -p --binary --no-renames --no-ext-diff --no-textconv <first
   parent> <commit>` into `git patch-id --stable`. Rule (1) also takes the held commits, the 12-hex names of the held
   branches (the owner channel's `refs/owner/held/*`, `limen replay`'s `refs/heads/limen/held/*`): a land marker whose
   commits (from its `sha`, not from its `from`, not from the base) hold a commit whose SHA starts with one of them
   covers nothing (Decision 14).
7. `limen status` lists the root repository's `limen/held/*` branches with their short commits, as it lists the abandon
   branches, in lines of at most 100 characters.
8. `seat/accounts.ts`: `AccountEntry` gains the login shell; `seat/owner-channel.ts install --account` refuses with
   exit 1 an account whose login shell is `nologin` or `false`, its `next` `usermod --shell /bin/sh <account>` and the
   install again (Decision 11).
9. Texts: `docs/commands.md` (`replay`, the held branches in `limen status`, the hold step in "Seat sweep"),
   `docs/seat/README.md` (the action `hold` and its record, the held fetch, the sweep's hold step, install step 2 with
   `--shell /bin/sh`, step 5's key options `restrict,command="…"`), `templates/manual.md` (one line on a hold wake),
   the golden help.
10. Tests: `test/cli/replay.test.ts` (new): T-22's fixture (covered A, uncovered U, covered B) end to end with the owner
    channel's run and a local bare repository as GitHub: after `hold`, the sweep and `replay`, GitHub's `main` is A +
    B′, `limen/held/<U's sha12>` holds U and B, patch-id(B′) = patch-id(B), and the next run publishes B′; `replay`
    with other content exits 1 and leaves `main`; `replay` run again changes nothing; every commit of the held branch
    is on `main` by patch-id or named as skipped. `test/runtime/hold-step.test.ts` (new): the step waits while a job
    runs; the reset refuses on a conflicting uncommitted change and moves nothing; the step run again changes nothing;
    a moved HEAD fails the step; a branch at an ancestor tip moves forward. `test/project/project-wake.test.ts` (new).
    `test/seat/owner-channel.test.ts` (the action's refusals, its record, run again; the held fetch; the install's
    refusal of a `nologin` shell), `test/seat/accounts.test.ts`, `test/project/coverage-rule.test.ts` (the `replay`
    rule; a land whose commits hold a held commit covers nothing, in the owner channel's walk and in the per-commit
    judgment), `test/hook/wake.test.ts` (a project wake delivered once, with its computed header),
    `test/cli/sweep.test.ts` (the step runs; a running job is a wait line), `test/registry.test.ts`, `test/help.test.ts`,
    `test/cli/status.test.ts`, `test/cli/land-refusals.test.ts` (Change 11's refusal; nothing changes); the end-to-end
    test also shows that a land after the hold of a job that branched after U neither moves `main` nor gets U
    published.
11. `limen land` (`src/job/landing.ts`, validate): a job whose branch reaches a commit that a `limen/held/*` branch
    names and HEAD does not is refused with exit 1 and a new code, its `next` `limen abandon <id>` and a new job for its
    ticket on the current `main` (Decision 14); its registry entry declares the code.

## Out of scope

- `land-owner` (R-135); a hook on `main` (R-065); the deletion of held branches, which is a person's (A-002); R-122's
  `check` kind; pruning `.limen/project-wakes/`.

## Acceptance

- AC-1: `node --test test/cli/replay.test.ts test/runtime/hold-step.test.ts test/project/project-wake.test.ts` → exit 0.
- AC-2: `node --test test/seat/owner-channel.test.ts test/seat/accounts.test.ts test/project/coverage-rule.test.ts test/cli/status.test.ts test/cli/land-refusals.test.ts` → exit 0.
- AC-3: `node --test test/registry.test.ts test/help.test.ts test/cli/sweep.test.ts test/hook/wake.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-134.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-134.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): after an uncovered commit, one `hold` by Adrian and one `replay` by the coordinator bring publication
  back with no commit lost and no uncovered content published; the agents' `main` never moves while a job runs, and
  never by a reset that could drop a commit a concurrent land added.

## Migration

New on disk: the hold record beside the copy, the `limen/held/*` branches, `refs/owner/held/*` in the owner channel's
clone, `.limen/project-wakes/`; nothing existing changes form. The owner account is not created yet (step 5.1 comes
after a0.5.0); created by the old text, it gets `usermod --shell /bin/sh`, which the install's refusal names. Step 5.15
runs the recovery in a scratch project.

## Risk

- The move changes files under a live coordinator; its wake names what moved, and the two-way `read-tree` keeps
  uncommitted work or the step refuses before anything moves.
- A replayed commit that depended on the uncovered one does not apply or changes content and is refused; that change
  then becomes a ticket.
- A real login shell for the owner account: its one key runs only the forced command, and `restrict` drops the pty,
  forwarding and the user's `rc`.

## Rollback

`git revert $(git log --format=%H --grep='^R-134:' adrian-rebuild --)`; held branches stay, and a pending hold record
or project wake is ignored by the older version; a replayed commit already on the agents' `main` then holds
publication with `uncovered-commit` (safe, not silent).

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183:
1. The action takes only the blocked commit the state file names, so a mistyped SHA cannot move other commits aside.
2. A project's wake is built here, since T-22 requires the hold's wake and wakes have so far been a job's; R-122
   depends on R-134 to reuse it, and R-134's size is L.
3. `replay` moves the project's `main`, so it is coordinator-only through R-131's function, and R-134 depends on R-131;
   its object is `project`.
4. A patch-id is that of the diff against the first parent, so a land's merge is judged as one change.

Settled at protocol step 2 (2026-12-02, in the night, at `5cf8bcb`, from `evidence/inventories/R-134.md` and its open
points 1–22), each by the session under D-183 and D-186:
5. The facts are `5cf8bcb`'s: R-055's table, rule, state file and copy exist; the abandon listing is
   `src/project/summary.ts:127`; D3's check is `seat/running-jobs.ts:36` and `:154-177`, not `seat/deploy.ts:188` and
   `:289`; a job's wake is owed by a missing receipt, not by a record field (R-132 Done 4).
6. The action (open points 1–4, 17–19): it finds the project by the state files' `project`, since under ssh it reads no
   root entry; one hold record per project, replaced by a hold of another commit, since the action takes only the
   commit that holds publication now, so "an earlier hold pending" names the same commit (Change 1's exit 0); it takes
   `uncovered` and `owner-files`, which hold every later commit alike, and refuses `diverged`, where GitHub's `main`
   moved outside the channel; the branch is `limen/held/<sha12>`, the form of the alert and the action, and the record
   keeps the full SHA; the record is a versioned JSON file written under umask 0022, as the copy is; the alert stays
   `<project> uncovered-commit <sha12> <reason>`, which holds both arguments of the action.
7. The move (open points 5, 16): `moveHead` then `followCommit`, with the conflicting paths named before anything
   moves, instead of a literal `git reset --keep`: the two-way `read-tree -m -u` keeps every other uncommitted file and
   refuses a conflicting one, as `reset --keep` does, so T-22's guarantee and its Check stand, while the
   compare-and-swap fails when a land merged between the read and the move, where `reset --keep` would drop that
   land's commit from every ref. A held branch whose tip is an ancestor of `main`'s tip moves forward, so a sweep after
   such a race finishes the hold instead of failing on its own branch. HEAD must be `refs/heads/main` with no merge in
   progress, for the step and for `replay`.
8. The step (open points 6, 7): one exported "a job of this project runs" predicate in `src/` (records through
   `jobFolderNames` and `readRecord`, `holdsProcesses` or `startingJob`, older folders as `seat/running-jobs.ts` judges
   them), which `seat/running-jobs.ts` then calls (T-25 (1)); the check and the move run under `jobsLock(root)`, so no
   spawn or continue names a job in between; the step runs after the reap and the scopes' end, so a dead job does not
   count as running, and before the quota resume, so no resumed job starts on the old `main`.
9. The project wake (open points 8, 9): one folder per wake under `.limen/project-wakes/`, with the job folder's claim
   and receipt layout, so R-132's receipt rules serve it with no lock and no record field; the file holds only the
   kind and the SHA, and the hook computes the header from git, so a forged file names at most a hold whose branch
   exists, and no text from `.limen/` reaches the model. The alerts' `no-coordinator` does not count project wakes.
10. `replay` (open points 10–15): every covered first-parent commit, a land's merge too, is recreated as one non-merge
    commit of its diff against its first parent, since a merge of the same second parent would bring the uncovered
    commit back when the job branched after it, and patch-ids are then equal by construction; the replayed commit's one
    trailer is `Limen-Command: replay <original>`, so rule (2)'s single-trailer test stands; the per-commit judgment is
    a `replay` branch in `ruleOf` (T-25 (1)); the held fetch is forced and not pruned, since content is judged and a
    job-made ref gains nothing; the commits are built in a temporary index with `git apply --cached` (git 2.36 has no
    `merge-tree --write-tree`), so every refusal arises in validate with only objects written; no hook runs, since a
    hook that edits the tree or message would break the patch-id or the trailer.
11. A new defect of R-055 fixed here, in A-006's and T-41's decided direction (open point 17): the owner account's
    `nologin` shell refuses every forced command, so `hold` could never run. Step 2 of the install creates the account
    with `/bin/sh`, its key gets `restrict,command="…"`, and `install --account` refuses a `nologin` or `false` shell,
    so the guarantee is in code (z. 14); plan step 5.1 follows.
12. Words, tests and size (open points 20–22): new identifiers say "hold record" and "held branch", and none says
    "publish" outside the owner channel's three modules (`test/structure.test.ts`); `replay` joins `IRREVERSIBLE` after
    `migrate`; the end-to-end test is `test/cli/replay.test.ts`, the step's mechanisms `test/runtime/hold-step.test.ts`,
    one sweep test runs the step; one L ticket, as D-184 (4) decided, the project wake kept a small generic module.
13. New TypeScript files have free basenames (D-189; `git ls-files` at `5cf8bcb`): `src/runtime/hold-step.ts`,
    `src/project/project-wake.ts`, `src/commands/replay.ts`, `src/project/replaying.ts`,
    `test/cli/replay.test.ts`, `test/runtime/hold-step.test.ts`, `test/project/project-wake.test.ts`; any other new
    file gets a basename no tracked file has. No job record or claim gains a field.

After the implementer's `BLOCKED` (2026-12-03, in the night, about 00:30), by the session under D-183 and D-186:
14. The implementer's question: after the move, a finished job whose branch starts after U can still be landed; its
    marker's `from` is then the copy, so rule (1) covers U and the owner channel would publish it (AC-7 fails). Checked
    against `landCovered`: true. A second hole the session found: if such a land is moved aside by a later hold, its
    merge's diff against its first parent holds U's change, rule (1) covers the merge, and `replay` would recreate it
    with U inside under a valid patch-id. A-006's decision ("An uncovered commit is not published") and D-184 (1) ("a
    hand commit … never rides on a land") decide the direction; how it is built is the session's. Settled: (a) rule (1)
    takes the held commits, the 12-hex names of the held branches, and a marker whose commits hold one covers nothing,
    in the owner channel's walk and in the per-commit judgment alike; a covered original that a held branch holds
    beside U (T-22's B, whose own land does not reach U) stays covered, so the recovery stands, while a land that
    brought U covers nothing, so `replay` names it as left; the owner channel reads its own never-pruned
    `refs/owner/held/*`, which no job can delete (z. 14). (b) `limen land` refuses such a job in validate (T-38), so
    the normal path never reaches (a), the coordinator learns it at once, and no land runs that the next hold would
    have to undo without a new wake (the wake folder of that hold already holds its receipt); the remedy, abandoning
    the job and doing its ticket again on the current `main`, repairs what the refusal names (R-133 Decision 12), and
    the abandoned branch stays (z. 29). Rejected: (a) alone, since a land that succeeds and is then moved aside again
    leaves the coordinator without a wake and can stop the step on its own branch; (b) alone, since a job can delete
    the agents' held branch and land's check then passes; leaving it to a new ticket, since AC-7 is this ticket's.
    Left as an open point: land's merge is no compare-and-swap, so a hold step that moves `main` between land's
    validate and its merge lets that land bring U onto the copy; (a) keeps it unpublished.

Review round 1 (2026-12-03, in the night): `PASS` with seven notes (`review.md`); the implementer's deviations 1–13
accepted; the fixes, by the session under D-183 and D-186:
15. F1: under `jobsLock(root)` the step checks again, at the tip it reads there, that the held commit is on `main` and
    not on the copy, and does nothing more when it is not (another sweep moved it), so two sweeps never move later
    covered commits aside; tested. F2: `changedInCheckout` with no paths names no file (`src/project/git.ts`), so a move
    that changes no path refuses on no unrelated file; tested. F3: one `folderThere` (T-25 (1)), exported from one
    module that `src/project/handoff-archive.ts` and `src/project/project-wake.ts` both import (and
    `src/integrations/coordinator-refusals.ts`, if its check is the same), with no new basename beyond Decision 13's.
    F4: a test that a hold of another blocked commit replaces the record. F5: the wake folder's `log` is appended only
    as a regular file, never through a link (Change 4, R-052 Decision 8); tested. F6: the test "hold refuses … for a
    commit the state does not name as blocked, or a short one" is split in two, one refusal each (T-29 (3)). Notes 6
    and 7 no change: Change 5 and Change 3 decide them; `outcome.md` → Open points.

Review round 2 (2026-12-03, in the night): `PASS` with three notes (`review.md`); the implementer's deviations 14–17
accepted; the last round of fixes, by the session under D-183 and D-186:
16. F7: `liveJobs` takes a job folder's `record.json` as present when any entry has that name (`lstat`, a link
    included), and reads it through `readRecord`, so a link stops the check with `BAD_DATA` as `seat/running-jobs.ts`
    did before the predicate moved, and a job cannot hide from root's check or the hold step by a dangling link; tested.
    F8: under `jobsLock(root)` the step checks again that HEAD is `refs/heads/main` with no merge in progress, beside
    F1's check, so `moveHead` never moves another branch; tested. F9: the two doc comments are wrapped evenly
    (`src/runtime/sweeping.ts`, `seat/owner-channel.ts`).
