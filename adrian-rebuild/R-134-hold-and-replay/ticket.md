<!-- PL: Ticket R-134 (z podziału R-055, D-182): akcja `hold <project> <sha>` kanału właściciela zapisuje decyzję obok
kopii opublikowanej; `limen seat sweep` na koncie agentów, gdy w projekcie nie działa żaden job, przenosi zablokowany
commit i wszystko po nim na gałąź `limen/held/<sha>`, cofa `main` do opublikowanego wierzchołka (`git reset --keep`) i
budzi koordynatora wyliczonym nagłówkiem; `limen replay <branch>` odtwarza pokryte commity na `main` z trailerem i
sprawdzeniem patch-id; `limen status` wymienia gałęzie held. Napisany 1.12 w dzień (`limen-rebuild-62`). Stan:
`ready (D-182)`, po R-055, R-051 i R-131. -->
# R-134 `hold` and `replay`

## Problem

Publication is fast-forward only, so one uncovered commit on the agents' `main` holds back every correct commit after
it (T-22); after R-055 the owner channel stops there and rings `uncovered-commit`, and nothing recovers but a hand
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
- D-182 (2): "`replay` keeps the trailer under T-22 (2)'s patch-id check". T-41: `hold` is one of Adrian's own commands,
  an action of the owner channel. T-28 (3): `hold` and `replay` get "a test of running them again and a test that
  nothing is lost". T-38: validate, then apply. z. 29: archive instead of delete.

Facts at `aadc166`:
- R-055 gives the forced command's table (empty), `src/project/coverage-rule.ts` with its command table, the state file
  with the blocked commit, and `src/project/published-copy.ts` (R-055 `ticket.md`, Change 3–5).
- `limen status` lists `limen abandon` branches (`src/project/summary.ts:133`; `abandonBranches`,
  `src/job/unlanded.ts:30-56`), which Limen never deletes.
- The sweep's per-project steps are listed in `src/runtime/sweeping.ts:1-13`; `seat/deploy.ts:188` and `:289` hold the
  "no job runs" check of D3.
- Wakes are a job's: R-051 sends each as a `limen-wake` custom message with a header built from the record, and R-132
  keeps a wake owed in the record while no coordinator is live; no wake belongs to a project without a job.

## Change

1. The action `hold <project> <sha>` in the forced command's table (R-055): refuses with exit 1 unless the project's
   state file names a blocked commit whose full SHA starts with `<sha>` (at least 12 hex digits), and while an earlier
   hold whose commit is still on the agents' `main` is pending; otherwise writes the hold record `<id>.hold` beside the
   copy (the full SHA and the time, through `src/project/published-copy.ts`) and prints that the next sweep with no job
   running moves the commit aside. The same hold again changes nothing and exits 0.
2. The owner channel's run also fetches the agents' `limen/held/*` branches as data, so `replay`'s originals can be
   judged.
3. The sweep's hold step (`src/runtime/sweeping.ts`, a new step module), per project, only when no job of the project
   runs (a running job is a wait, named in the sweep's output, not a failure): when a hold record names a commit on the
   agents' `main`, (a) make `limen/held/<sha12>` at `main`'s tip (an existing branch at that tip is kept; at another tip
   the step fails, naming it), (b) move `main` to the copy's SHA with `git reset --keep` in the project's checkout (a
   conflict with an uncommitted change fails the step, naming the files; the branch stays, and the next sweep tries
   again), (c) leave the project's coordinator a wake. Run again after (a) and (b) it does only what is left.
4. A project's wake: a wake that belongs to a project and not to a job, kept under `.limen/` until the project's live
   coordinator gets it through R-051's `limen-wake` custom message, as R-132 delivers a job's owed wake; its header is
   computed from the hold (the held commit, the branch, the number of commits moved aside, `limen replay <branch>`),
   with no commit message or diff text. R-122 uses the same wake for a failed check run.
5. `limen replay <branch>` (`src/registry.ts`, object `project`, `irreversible`; coordinator-only through R-131's
   function), validate then apply (T-38): the branch must be a `limen/held/` branch; its commits not on `main`, oldest first
   along the first-parent chain, are judged by `src/project/coverage-rule.ts` in the agents' repository; each covered commit
   is recreated on `main` (a land's merge as a merge of the same second parent) with its message, its `Limen-Command:`
   trailer when it has one, and `Limen-Command: replay <original>`; each uncovered commit is skipped and named. A
   conflict, or a recreated commit whose `git patch-id --stable` (of its diff against its first parent) differs from its
   original's, exits 1 with `main` unchanged and a `next`; otherwise `main` moves once by compare-and-swap and the
   checkout follows. Run again, it recreates nothing already on `main` by patch-id and exits 0. The branch stays.
6. `src/project/coverage-rule.ts`: the command `replay` joins the table: a commit with `Limen-Command: replay <original>` is
   covered when the original is covered and both patch-ids are equal.
7. `limen status` lists the held branches with their short commits, as it lists the abandon branches.
8. Texts: `docs/commands.md` (`replay`, the held branches), `docs/seat/README.md` (the action `hold`), the manual's
   line on a hold wake, the golden help.
9. Tests: `test/cli/replay.test.ts` (new), `test/runtime/hold-step.test.ts` (new): T-22's fixture (covered A, uncovered
   U, covered B), end to end with the owner channel's run, a local bare repository as GitHub: after `hold`, the sweep
   and `replay`, GitHub's `main` is A + B′, `limen/held/<U>` holds U and B, patch-id(B′) = patch-id(B), and the next
   run publishes B′; `replay` with other content exits 1 and leaves `main`; the hold step waits while a job runs; the
   reset refuses on a conflicting uncommitted change; each of the action, the step and `replay` run again changes
   nothing; every commit of the held branch is on `main` by patch-id or named as skipped. `test/seat/owner-channel.test.ts`
   (the action's refusals and its record), `test/project/coverage-rule.test.ts` (the `replay` rule), `test/registry.test.ts`,
   `test/help.test.ts`, `test/cli/status.test.ts`.

## Out of scope

- `land-owner` (R-135); a hook on `main` (R-065); the deletion of held branches, which is a person's (A-002).

## Acceptance

- AC-1: `node --test test/cli/replay.test.ts test/runtime/hold-step.test.ts` → exit 0.
- AC-2: `node --test test/seat/owner-channel.test.ts test/project/coverage-rule.test.ts test/cli/status.test.ts` → exit 0.
- AC-3: `node --test test/registry.test.ts test/help.test.ts test/cli/sweep.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-134.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-134.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): after an uncovered commit, one `hold` by Adrian and one `replay` by the coordinator bring publication
  back with no commit lost and no uncovered content published; the agents' `main` never moves while a job runs.

## Migration

New on disk: the hold record beside the copy, the `limen/held/*` branches, the project's wake under `.limen/`; nothing
existing changes form. Step 5.15 runs the recovery in a scratch project.

## Risk

- The reset changes files under a live coordinator; its wake names what moved, and `reset --keep` keeps uncommitted
  work or refuses.
- A replayed commit that depended on the uncovered one conflicts or changes content and is refused; that change then
  becomes a ticket.

## Rollback

`git revert $(git log --format=%H --grep='^R-134:' adrian-rebuild --)`; held branches stay, and a pending hold record
is ignored by the older version.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183:
1. The action takes only the blocked commit the state file names, so a mistyped SHA cannot move other commits aside.
2. A project's wake is built here, since T-22 requires the hold's wake and wakes have so far been a job's; R-122
   depends on R-134 to reuse it, and R-134's size is L.
3. `replay` moves the project's `main`, so it is coordinator-only through R-131's function, and R-134 depends on R-131;
   its object is `project`.
4. A patch-id is that of the diff against the first parent, so a land's merge is judged as one change.
