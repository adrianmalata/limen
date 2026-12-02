<!-- PL: Ticket R-135 (z podziału R-055, D-182 (3)): zmiana pliku właściciela idzie tak: koordynator robi commit na
gałęzi repo agentów, Adrian uruchamia akcję kanału właściciela `land-owner <project> <sha>`, która sprawdza, że commit
zmienia wyłącznie pliki właściciela, nie wnosi innych commitów i nie przekracza 1000 linii na plik (T-10), i zapisuje
decyzję obok kopii; `limen seat sweep`, gdy nie działa żaden job, wprowadza dokładnie ten commit do `main` agentów, a
reguła pokrycia go publikuje. Napisany 1.12 w dzień (`limen-rebuild-62`). Stan: `ready (D-182)`, po R-055. -->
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
  `limen ask --kind request` (R-068).

Facts at `aadc166`:
- R-054 gives the owner files' predicate (`src/project/owner-files.ts`); R-055 gives the forced command's table,
  `src/project/coverage-rule.ts` (an owner file is covered by no rule of R-055), the state file and
  `src/project/published-copy.ts` (R-055 `ticket.md`, Change 3–5).
- The context message's cut is `MAX_CONTEXT_LINES = 1000` (`src/runtime/context-message.ts:22-26`); R-063 brings the
  registry of limits.
- `MODULES_HEADER` is "Modules: off by default; the owner switches them on in limits.json" (`src/registry.ts:112-113`);
  `requireModule`'s comment says no command switches a module on before the owner channel (`src/project/modules.ts:47-49`).

## Change

1. The action `land-owner <project> <sha>` in the forced command's table: fetches the agents' branches as data and
   refuses with exit 1, naming the reason, unless the commit is on a branch of the agents' repository, has one parent,
   that parent is on the agents' `main` (so the commit brings nothing but itself), every path it changes against its
   parent (`--no-renames`) is an owner file, and every owner file it adds or changes has at most 1,000 lines
   (`MAX_CONTEXT_LINES` until R-063's registry). Then it writes the record `<id>.owner/<sha>` beside the copy and prints
   that the next sweep with no job running brings it into `main`. The same action again changes nothing.
2. The sweep's owner step, per project, only when no job of the project runs: for each record whose commit is not on
   the agents' `main`, `main` moves to the commit when its parent is `main`'s tip; otherwise a merge commit with the
   parents `main` and the commit, its message `Land owner change <sha12>` with the trailer `Limen-Command: land-owner
   <sha>`, built in a temporary index through the project's hooks as the closing commit is; a conflict fails the step
   with the files named, and the record waits. The checkout follows as land's does.
3. `src/project/coverage-rule.ts`, rule (3): a commit named by a record beside the copy is covered when every path it changes
   is an owner file; a merge commit with `Limen-Command: land-owner <sha>` is covered when a record names `<sha>`, it
   is the merge's second parent, and the merge changes owner files alone against its first parent.
4. Texts: `MODULES_HEADER` becomes "Modules: off by default; the owner switches them on in limits.json through the
   owner channel" with its golden; `requireModule`'s comment says `next` stays null until R-068's `limen ask`;
   `docs/seat/README.md` names the action; `docs/setup.md` says owner files change through `land-owner`; the manual
   says an owner-file change is one commit alone on a branch, for Adrian's `land-owner`.
5. Tests: `test/seat/land-owner.test.ts` (new), with a local bare repository as GitHub: a commit changing
   `.agents/limen/limits.json` passes the action, the sweep brings it into `main` (fast-forward and merge), the owner
   channel's run publishes it, and the copy holds it; refused at the action: a commit that also changes `src/`, one on
   no branch, one whose parent is not on `main`, a merge, an owner file over 1,000 lines; the action, the step and the
   run each run again change nothing; the step waits while a job runs. `test/project/coverage-rule.test.ts` (rule (3)),
   `test/seat/owner-channel.test.ts` (the action in the table), `test/help.test.ts`, `test/registry.test.ts`.

## Out of scope

- `limen ask --kind request` as the coordinator's way to ask for the action (R-068); the readers' switch to the copy
  (R-133); one more round and `abandon` (R-069).

## Acceptance

- AC-1: `node --test test/seat/land-owner.test.ts test/project/coverage-rule.test.ts` → exit 0.
- AC-2: `node --test test/help.test.ts test/registry.test.ts test/cli/sweep.test.ts test/seat/owner-channel.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-135.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-135.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): an owner file reaches the published `main` only by Adrian's action on one commit that changes owner
  files alone, and no other content rides with it.

## Migration

New on disk: the records under `<id>.owner/` beside the copy; nothing existing changes form. Step 5.24 runs the action
in a scratch project.

## Risk

- An owner-file change that conflicts with `main` waits at the sweep; the coordinator prepares it again on the new
  `main`, and Adrian runs the action on the new commit.

## Rollback

`git revert $(git log --format=%H --grep='^R-135:' adrian-rebuild --)`; records stay and are ignored by the older
version.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183:
1. The commit's parent must already be on `main`, so a merge brings exactly that commit and nothing a job wrote.
2. Merge commits are refused at the action, so the predicate judges one diff.
3. The size limit is per owner file, at the context message's 1,000 lines, until R-063's registry.
