<!-- PL: Ticket R-135 (z podziału R-055, D-182 (3)): zmiana pliku właściciela idzie tak: koordynator robi jeden commit
na gałęzi `limen/owner/<nazwa>` repo agentów, Adrian uruchamia akcję kanału właściciela `land-owner <project> <sha>`,
która w klonie kanału sprawdza, że commit zmienia wyłącznie pliki właściciela, ma jednego rodzica na `main` agentów i
nie przekracza 1000 linii na plik (T-10), i zapisuje rekord obok kopii; krok sweepa, gdy nie działa żaden job,
wprowadza dokładnie ten commit do `main` agentów (fast-forward albo merge bez hooków, compare-and-swap), a reguła
pokrycia go publikuje. Jedna funkcja przesuwa `main` dla kroku hold, `replay` i tego kroku i sprawdza też indeks.
Napisany 1.12 w dzień, fakty odświeżone 3.12 w nocy na `ecef06d` (decyzje 4–11); decyzja 12 to poprawki po recenzji
(bez pustego merge'a, rozmiar pliku przed treścią). Stan: `done`. -->
# R-135 `land --owner` through the owner channel

## Problem

After R-054 land refuses every job branch that touches an owner file, and after R-055 no rule covers a commit that
changes one, so owner files cannot change at all (§2, A-006 (3)).

Sources (each quoted as decided):
- §2: owner files are "Changed only by `limen land --owner`, accepted **only through the owner channel**"; "Reason for
  the owner channel: a coordinator able to run `land --owner` could raise its own limits and change its own routes and
  rules (z. 16)"; "`land --owner` is not a coordinator command."
- A-006 (3): covered is "`limen land --owner <branch>` through the owner channel, owner files only".
- D-182 (3): "the coordinator prepares an owner-file change on a branch of the agents' repository; Adrian runs the
  forced command's action `land-owner <project> <sha>`; the owner channel records the decision beside the copy; `seat
  sweep` merges exactly that commit into the agents' `main` when no job runs, only when it changes owner files alone,
  and the coverage rule covers that merge by the record; T-10's size refusal runs at the action; `land --owner` is that
  action, not a `limen` flag."
- T-10: "publishing an owner file that is too large refuses"; the author's values are the starting point. D-122 (1):
  the modules header names the owner channel in the ticket that brings it. T-21 (1): a refusal's `next` is a ready
  `limen ask --kind request` (R-068). T-25 (1): one rule, one module. T-38: validate, then apply.
- T-22 (1) (R-134): the move of the agents' `main` keeps uncommitted work or refuses before anything moves. R-134
  Decision 7: `main` moves by compare-and-swap (`moveHead`) and the checkout follows (`followCommit`), with the
  conflicting paths named first; Decision 10: no hook runs on a commit Limen builds from a judged change.

Facts at `ecef06d`:
- The forced command (`seat/owner-channel.ts:230`): `ACTIONS` holds `hold` (`holdCommit`, `:245`), which finds the
  project's state file by its `project` among the copies' state files (`:277`), since under ssh the action reads neither
  root's entries nor the service's `CREDENTIALS_DIRECTORY` and `STATE_DIRECTORY` (`serviceFolder`, `:396`); it writes
  its record beside the copy under umask 0022 (R-134).
- The owner channel's clone is `<state folder>/<project>.git` (`cloneOf`, `:709-736`), the state folder the unit's
  `StateDirectory=limen-owner-channel`, mode 0700 (`seat/units.ts:155-156`), so `/var/lib/limen-owner-channel`, the
  account's own; the run fetches GitHub's `main`, the agents' `main` (`refs/owner/agents`) and their held branches
  (`refs/owner/held/*`) from the checkout (`fetchTips`, `:777-788`), then judges with `judgeTips` (`:660`).
- `src/project/coverage-rule.ts`: `ruleOf` returns `owner-files` first for any commit that changes an owner path, so no
  rule covers one; `judgeTips` and `judgeCommits` take the caller's `held` names (R-134 Decision 14); `isOwnerPath`
  (`src/project/owner-files.ts`).
- The sweep (`src/runtime/sweeping.ts`): the hold step (`src/runtime/hold-step.ts`: `holdStep` `:62`, `move` `:110`,
  `refuseOffMain` `:151`, `refuseUncommitted` `:167`) under `jobsLock(root)` with `liveJobs` (`src/job/migration.ts`),
  then the checks step (R-122). `limen replay` (`src/project/replaying.ts`) moves `main` the same way. The check before
  a move reads the worktree against the index only (`changedInCheckout`), so a change staged alone is met after `main`
  moved (R-134 `outcome.md` → Open point 6); `stagedAgainst` (`src/project/git.ts:766`) reads the index against a commit.
- `MAX_CONTEXT_LINES = 1000` (`src/runtime/context-message.ts:29`); R-063 brings the registry of limits.
- `MODULES_HEADER` is "Modules: off by default; the owner switches them on in limits.json" (`src/registry.ts:120`);
  `requireModule`'s comment says "No command switches a module on before the owner channel (R-055), so `next` is null"
  (`src/project/modules.ts:47-49`).

## Change

1. The action `land-owner <project> <sha>` in `ACTIONS` (`seat/owner-channel.ts`): finds the project's state file as
   `hold` does, and judges the commit in the owner channel's clone, `<state folder>/<project>.git`, the state folder
   `STATE_DIRECTORY` under the service and `/var/lib/limen-owner-channel` (one constant with the unit's
   `StateDirectory`) under ssh. It refuses with exit 1, naming the reason, unless `<sha>` is 12 to 40 hex digits and
   names a commit that a `refs/owner/proposed/*` ref reaches, which has one parent, that parent reachable from
   `refs/owner/agents` (so the commit brings nothing but itself), every path it changes against its parent
   (`--no-renames`) an owner file, and every owner file it adds or changes at most 1,000 lines (`MAX_CONTEXT_LINES`
   until R-063's registry). A commit already on `refs/owner/agents` exits 0 and writes nothing. Then it writes the
   record `<id>.owner/<sha>` beside the copy (JSON `{ "version": 1, "project", "sha" (40 hex), "at" }`, validated,
   folder 0755 and file 0644 under umask 0022, through `src/project/published-copy.ts`) and prints that the next sweep
   with no job running brings it into `main`. The same action again changes nothing.
2. The owner channel's run also fetches `+refs/heads/limen/owner/*:refs/owner/proposed/*` from the agents' checkout,
   forced and not pruned, so the action judges a commit as of the last run.
3. The sweep's owner step, `src/runtime/owner-step.ts` (new), called after the hold step and before the checks step,
   per project, for each record whose commit is not on `main`: HEAD must be `refs/heads/main` with no merge in
   progress; under `jobsLock(root)` a running job makes it a wait line; the commit's parent must be reachable from
   `main`, else the step fails naming the commit and that it must be prepared again on the current `main`. `main` moves
   to the commit when its parent is `main`'s tip; otherwise to a merge commit with the parents `main` and the commit,
   built in a temporary index (`read-tree -m` of the parent, `main` and the commit) with `commit-tree` and no hook, its
   message `Land owner change <sha12>` with the one trailer `Limen-Command: land-owner <sha>`; a conflict fails the
   step with the files named, and the record waits. Run again, it does nothing for a commit on `main`.
4. One function moves the agents' `main` for the hold step, `limen replay` and the owner step (T-25 (1)): it names
   before anything moves every path the move changes that the worktree changes, that Git does not track, or that the
   index changes against HEAD (`stagedAgainst`), then `moveHead` and `followCommit`; so a change staged alone is refused
   before the move (R-134 Open point 6), and `docs/commands.md`'s two sentences on it go back to "before anything
   moves".
5. `src/project/coverage-rule.ts`, rule (3), before the owner-file check: a commit that the caller's land-owner
   records name is covered when every path it changes is an owner file; a merge whose one `Limen-Command:` trailer is
   `land-owner <sha>` is covered when a record names `<sha>`, `<sha>` is its second parent, and it changes owner files
   alone against its first parent. `CoveringRule` gains `land-owner`. The owner channel passes the records of its own
   `<id>.owner/`; `limen replay` passes the same folder's.
6. Texts: `MODULES_HEADER` becomes "Modules: off by default; the owner switches them on in limits.json through the
   owner channel" with its golden; `requireModule`'s comment says `next` stays null until R-068's `limen ask`;
   `docs/seat/README.md` names the action, the proposed branches and the records; `docs/setup.md` says owner files
   change through `land-owner`; `docs/commands.md` names the owner step in "Seat sweep"; the manual says an owner-file
   change is one commit alone on a branch `limen/owner/<name>`, for Adrian's `land-owner`.
7. Tests: `test/seat/land-owner.test.ts` (new), with a local bare repository as GitHub: a commit changing
   `.agents/limen/limits.json` on `limen/owner/limits` passes the action after a run, the sweep brings it into `main`
   (fast-forward and merge), the owner channel's next run publishes it, and the copy holds it; refused at the action: a
   commit that also changes `src/`, one on no proposed branch, one whose parent is not on `main`, a merge, an owner
   file over 1,000 lines; the action, the step and the run each run again change nothing.
   `test/runtime/owner-step.test.ts` (new): the step waits while a job runs; a conflict fails it and moves nothing; a
   parent off `main` fails it. `test/runtime/hold-step.test.ts` and `test/cli/replay.test.ts` (a change staged alone is
   refused before the move), `test/project/coverage-rule.test.ts` (rule (3)), `test/seat/owner-channel.test.ts` (the
   action in the table, the proposed fetch), `test/help.test.ts`, `test/registry.test.ts`, `test/cli/sweep.test.ts`
   (the step runs).

## Out of scope

- `limen ask --kind request` as the coordinator's way to ask for the action (R-068); one more round and `abandon`
  (R-069); a wake for the coordinator after an owner change (the published copy's notice tells it, R-133).

## Acceptance

- AC-1: `node --test test/seat/land-owner.test.ts test/runtime/owner-step.test.ts test/project/coverage-rule.test.ts` → exit 0.
- AC-2: `node --test test/help.test.ts test/registry.test.ts test/cli/sweep.test.ts test/seat/owner-channel.test.ts` → exit 0.
- AC-3: `node --test test/runtime/hold-step.test.ts test/cli/replay.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-135.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-135.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): an owner file reaches the published `main` only by Adrian's action on one commit that changes owner
  files alone, and no other content rides with it; the agents' `main` never moves while a job runs, and never over a
  change staged in the checkout.

## Migration

New on disk: the records under `<id>.owner/` beside the copy, `refs/owner/proposed/*` in the owner channel's clone;
nothing existing changes form. Step 5.24 runs the action in a scratch project.

## Risk

- An owner-file change that conflicts with `main`, or whose parent left `main`, waits at the sweep; the coordinator
  prepares it again on the new `main`, and Adrian runs the action on the new commit.
- The action reads the clone as of the owner channel's last run, at most a minute old; a commit made since is refused
  until the next run fetches it.

## Rollback

`git revert $(git log --format=%H --grep='^R-135:' adrian-rebuild --)`; records stay and are ignored by the older
version; a land-owner commit already on the agents' `main` but not yet published then holds publication with
`uncovered-commit` (reason `owner-files`), which a `hold` recovers.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183:
1. The commit's parent must already be on `main`, so a merge brings exactly that commit and nothing a job wrote.
2. Merge commits are refused at the action, so the predicate judges one diff.
3. The size limit is per owner file, at the context message's 1,000 lines, until R-063's registry.

Settled at protocol step 2 (2026-12-03, in the night, at `ecef06d`), each by the session under D-183 and D-186:
4. The facts are `ecef06d`'s: R-055's table holds R-134's `hold`; R-134 built the hold step, `replay`, `liveJobs` and
   the held names of the coverage rule, which this ticket follows.
5. The action judges the commit in the owner channel's own clone, at the fixed state folder of its unit (one
   constant), since under ssh it reads neither root's entries (so not the checkout's path) nor the service's variables
   (R-134's inventory, open point 1); the run fetches the agents' `limen/owner/*` branches into `refs/owner/proposed/*`,
   so the action needs no write to the clone and no fetch of its own beside a run's. Rejected: a fetch by the action,
   which needs the checkout's path from root's entries and would write the clone beside a run; fetching every branch
   of the agents' repository each minute, which brings every job's objects for nothing. The coordinator puts the change
   on `limen/owner/<name>` (the manual's line, Change 6), a namespace nothing else uses.
6. The record is one file per commit in `<id>.owner/`, versioned JSON as R-134's hold record, so several changes can
   wait and none replaces another; the copy's writer and the state files' listing ignore the folder.
7. The merge is built with no hook, not "through the project's hooks as the closing commit is" (the ticket of
   2026-12-01): a hook that edits the tree or the message would make the merge change more than owner files or drop
   the trailer, which rule (3) refuses, and the commit passed its hooks when the coordinator made it (R-134 Decision
   10's reason).
8. The owner step runs after the hold step, so a held commit leaves `main` before an owner change is merged onto it,
   and before the checks step, which only reads.
9. One function moves `main` for the three movers (T-25 (1)), and it reads the index against HEAD too, so the
   keep-or-refuse of T-22 (1) holds for a change staged alone before anything moves: R-134's Open point 6 closes here,
   since this ticket adds the third mover and would otherwise copy the gap.
10. Rule (3) runs before the owner-file check, since the owner-file check covers nothing; the records come from the
    caller as the held names do, so the module stays one rule with its inputs (T-25 (1)).
11. New TypeScript files have free basenames (D-189; `git ls-files` at `ecef06d`): `src/runtime/owner-step.ts`,
    `test/runtime/owner-step.test.ts`, `test/seat/land-owner.test.ts`; any other new file gets a basename no tracked file
    has. No job record or claim gains a field.

Review round 1 (2026-12-03, in the night): `PASS` with four notes (`review.md`); the implementer's deviations accepted
(`src/project/main-move.ts`, a free basename, against an import cycle; the action's proposed check before its
already-on-`main` exit, so a hand commit on `main` is refused; a waiting record ends once a later record's change on
`main` holds all its files; `replay` leaves a commit a land-owner record covers; the step's environment codes); the
action reads the one fixed state folder, since the forced command never runs under the service (note 4). The fixes,
by the session under D-183 and D-186:
12. F1: the owner step builds no merge whose tree equals `main`'s tip: a record whose change `main` already holds is
    done, with a line, so two records of one change never leave an empty merge that holds publication; tested. F2: the
    action reads each owner file's size (`git cat-file -s`) before its text, and one too large for the runner's output
    refuses with exit 1 as too large to publish (T-10), naming the file, instead of failing with exit 4; tested.
