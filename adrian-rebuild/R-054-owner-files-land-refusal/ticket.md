<!-- PL: Ticket R-054 (po podziale D-181): pliki właściciela (§2, `.claude/**`, każdy `CLAUDE.md` i `CLAUDE.local.md`)
stają się jedną polityką w jednym module, `limen land` odmawia gałęzi joba, która ich dotyka (exit 1, ścieżki
wymienione, rekord i checkout bez zmian), reguła nakładania pozostałości bierze nazwane pliki właściciela zamiast
`PROJECT_FILES`, a trzy otwarte punkty R-103 w `land` zostają naprawione. Napisany 1.12 w dzień (`limen-rebuild-61`)
z inwentarza `evidence/inventories/R-054.md` i D-181. Stan: `ready`. -->
# R-054 Owner files are one policy; land refuses a job branch touching them

## Problem

No code knows the owner files: `limen land` merges a job branch that changes `CLAUDE.md`, `.agents/limen/limits.json`
or `.claude/settings.json`, so a job can raise its own limits, rewrite the rules every later role reads, or plant a
hook for later engines (A-011 (b), A-095, z. 16). The only list is the leftovers' partial `PROJECT_FILES`.

Sources (each quoted as decided):
- A-011 Decision: "(b) Owner files: final list in §2; `land` refuses a job branch touching them or `spec/build.md`."
- §2: "`.agents/limen/**` (`limits.json`, `routes.json`, `styleguide.md`), `CLAUDE.md`, `AGENTS.md`, `spec/vision.md`.
  Changed only by `limen land --owner`, accepted **only through the owner channel**. `land` refuses a job branch that
  touches them or `spec/build.md`. `docs/**` is **not** an owner file"; "Reason for the owner channel: a coordinator
  able to run `land --owner` could raise its own limits and change its own routes and rules (z. 16)."
- D-179 (3) (A-095): "`.claude/**` joins the owner files, so `land` refuses a job branch touching it (R-054)".
- D-181: (1) R-054 holds "one predicate module for the owner files (T-25 (1)), used by land's refusal in `validate`
  (T-38), by the leftovers' overlap rule in place of `PROJECT_FILES`, and by R-055's coverage rule; R-103's open points
  4–6"; (5) "R-054 refuses the owner files; `spec/build.md` joins the refusal in R-066, which cuts the keeper";
  (6) "the owner files are §2's, `.claude/**`, and every `CLAUDE.md` and `CLAUDE.local.md` at any depth"; the reading
  on leftovers: "the leftovers' overlap rule takes the named owner files; a registered leftover under `.agents/limen/`
  stays droppable from the checkout, and its deletion reaches `main` only through the owner channel".
- Notes on R-054 in `## Tickets`: the refusal "over `mergePaths` (`--no-renames`, so a rename out of an owner path
  counts), with a new code in the registry; `next` null with the owner file named until R-068's `limen ask --kind
  request` (the `MODULE_OFF` precedent)"; "'owner file' of the lock … keep[s] distinct words" (T-18); R-103's open
  points: "`closeStep`'s comment calls the closing-commit rule 'the migration's rule'; G1's filter runs once per
  earlier land in HEAD's history (test the job's id first); a land run again on a record whose merged commit Git no
  longer holds ends exit 4 each time (a merged commit Git does not hold counts as no closing commit)".
- T-38: a refusal arises only in `validate` and leaves the snapshot identical. T-12: no new dependency. T-02: 1 is a
  refusal. T-18: one word per thing.

Facts at `0eb7191` (`evidence/inventories/R-054.md` sections 3–5, checked by the main session):
- `mergeChecks` (`src/job/landing.ts:212-238`) runs in `validate` (`:170-189`) while the record holds no `merged`
  step; it refuses JOB_NOT_DONE, the checkout checks, then `checkLandGates` (`:597-623`: TICKET_CHECK_FAILED,
  TEST_LINE_CAP). No owner-file refusal exists.
- `mergePaths(cwd, branch)` = `git diff --name-only -z --no-renames HEAD...<branch>` (`src/project/git.ts:473-479`),
  used only for the uncommitted overlap.
- Land's refusal codes are listed at `src/registry.ts:456-473`.
- `PROJECT_FILES` (`src/project/leftovers.ts:14-24`) lists `AGENTS.md`, `CLAUDE.md`, `spec/vision.md`, the styleguide
  and `limits.json`, "R-054 replaces this list with the owner files"; the overlap test reads it
  (`test/project/leftovers.test.ts:266-274`, `:322-341`). `LEFTOVERS` holds 13 paths under `.agents/limen/`.
- R-103's points: the comment "(`landsOwnClose`, the migration's rule, T-25)" (`src/job/landing.ts:262-267`);
  `landsOwnClose` passes `after`, which runs `isAncestor`, to `landClosingCommits` (`:329-337`), which calls it for
  every closing commit of HEAD's history before keying by job (`src/project/lanes.ts:177-192`); `isAncestor` throws
  GIT_FAILED (exit 4) on any exit but 0 or 1 (`src/project/git.ts:518-525`), as for a commit Git does not hold.
- "owner file" also names an older Limen's lock record in comments and test names (`src/lock.ts:28-29`, `:34`, `:91`,
  `:205`, `:412`, `:448`; `test/lock.test.ts:309-346`).

## Change

1. `src/project/owner-files.ts` (new): the owner files of D-181 (6) as one predicate over a repository-relative POSIX
   path: `.agents/limen/**`, `.claude/**`, `AGENTS.md` and `spec/vision.md` at the root, and every path whose last
   part is `CLAUDE.md` or `CLAUDE.local.md`; written without a glob package (T-12). It also exports the named owner
   paths (the files §2 names, `CLAUDE.md`, and the folder `.claude`) for the leftovers' overlap rule.
2. Land's refusal: in `mergeChecks`, after the checkout's checks, the paths of `mergePaths(repository, branch)` that the
   predicate holds end the land with exit 1, code `OWNER_FILES`, naming the paths (the first 20 and a count of the
   rest) and that owner files change only through the owner channel; `next` null. The refusal is in `validate`, so the
   record and the checkout stay as they were (T-38). A workspace job's paths are its repository's.
3. Leftovers: `PROJECT_FILES` goes; the overlap rule and its test take the named owner paths of Change 1; the comment
   says a registered leftover under `.agents/limen/` stays droppable from the checkout and reaches `main` only through
   the owner channel.
4. R-103's open points: the comment at `src/job/landing.ts:262-267` names the closing-commit rule without "the
   migration's rule"; `landsOwnClose` runs `isAncestor` only for the closing commits of its own job; a merged commit
   Git does not hold counts as no closing commit, so a land run again goes on to the close instead of exit 4.
5. Words (T-18): the lock's "owner file" becomes "holder file" in `src/lock.ts`'s comments and `test/lock.test.ts`'s
   test names; no behaviour or file name changes.
6. Registry and texts: `OWNER_FILES` joins land's `refuses` in `src/registry.ts`; `docs/commands.md`'s land codes and
   `docs/setup.md`'s owner-file passage name the refusal and the list.
7. Tests: `test/project/owner-files.test.ts` (new): each owner path held, at the root and nested where D-181 (6) says
   so; `docs/`, `spec/build.md`, `src/AGENTS.md` and `.agents/limenx` not held. `test/cli/land-refusals.test.ts`: a
   done job whose branch changes `CLAUDE.md`, `.agents/limen/limits.json`, `.claude/settings.json` or
   `src/CLAUDE.local.md`, or renames `spec/vision.md` away, is refused with `OWNER_FILES` and the paths, its record and
   checkout byte-identical after; a branch touching only `spec/build.md` or `docs/` still lands.
   `test/project/leftovers.test.ts`: the overlap rule on the named owner paths. `test/project/lanes.test.ts` or
   `test/cli/land.test.ts`: the filter runs only for the job's own closing commits, and a land run again on a record
   whose merged commit Git does not hold ends exit 0 through the close. `test/registry.test.ts`, `test/help.test.ts`,
   `test/lock.test.ts`.

## Out of scope

- The published copy, its writer and readers, `limen land --owner` and T-10's refusal (R-055, R-133; D-181 (1)).
- `spec/build.md` in the refusal (R-066, D-181 (5)); the coverage rule (R-055); `limen ask --kind request` as `next`
  (R-068); the word of a job record's publication (R-055's note).

## Acceptance

- AC-1: `node --test test/project/owner-files.test.ts test/cli/land-refusals.test.ts` → exit 0.
- AC-2: `node --test test/project/leftovers.test.ts test/project/lanes.test.ts test/cli/land.test.ts` → exit 0.
- AC-3: `node --test test/registry.test.ts test/help.test.ts test/lock.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-054.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-054.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n 'PROJECT_FILES\|migration.s rule' -- src test` → exit 1.
- AC-8: `git grep -n -i 'owner file' -- src/lock.ts test/lock.test.ts` → exit 1.
- AC-9 (judgment): a job branch that touches an owner file cannot land, whatever else it changes; the owner-file set
  lives in one module that land and the leftovers read; the refusal tells the coordinator which files and why.

## Migration

No file changes format. A done job whose branch touches an owner file, finished before the deployment, is refused at
its next land with the paths named; its owner-file part goes through the owner channel (R-055) and the rest through a
new job. The fixture of Change 7 holds such a job. Step 5.23 shows the refusal on the seat.

## Risk

- A worker that edits `CLAUDE.md` or the styleguide as part of its ticket now fails at land; the refusal names the
  files, and until R-055 only Adrian changes them, directly in the checkout as step 4.9 does.
- A project with a nested `CLAUDE.md` it changes often now changes it only through the owner channel (D-181 (6)).

## Rollback

`git revert $(git log --format=%H --grep='^R-054:' adrian-rebuild --)`; nothing on disk changes.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-61`; the main session's readings, none of them
taste):
1. The refusal's code is `OWNER_FILES` and its `next` is null: no command of an agent fixes it before R-068, as
   `MODULE_OFF`'s null `next` before the owner channel (D-122 (1)).
2. The refusal lists at most 20 paths with a count of the rest, so a branch that rewrote `.agents/limen/` gives a
   bounded message (z. 6).
3. The lock's word changes, not the owner files', because §2 fixes "owner files" and the lock's record is an older
   Limen's form read only in a migration path.
4. Settled by the session under D-183 (D-186's test: technical, priority 1; 2026-12-01, by day, `limen-rebuild-63`), on
   the implementer's open point 1: every folder on the way to a root owner path or an owner folder is an owner path
   when it is the whole path, so `.agents` and `spec` are, as the implementer's Deviation 1 makes `.agents/limen` and
   `.claude` themselves owner paths. A diff path equal to a folder's name is a file, a link or a submodule at that
   name, so the rule refuses only a branch that puts another tree under `.agents/limen/` or `spec/vision.md` (a link
   `.agents` or `spec` in a project that has removed those files), never a change of `spec/` itself. The predicate
   derives these names from its lists, not a third list, and `test/project/owner-files.test.ts` checks `.agents` and
   `spec` as owner paths and `spec/other.md` and `.agentsx` as not. Rejected: leaving the gap to the open points,
   since a job could then redirect the owner files it may not change (z. 16).
5. Review round 1 (2026-12-01, `review.md` → Round 1, finding 1, blocking): fix F1. The `OWNER_FILES` refusal names
   each path through `shownField` (`src/boundary.ts`), as every other message that names a path a job chose does
   (`src/job/read-only.ts`, `src/runtime/pruning.ts`), so a path holding a newline or another control character cannot
   add a line to what the coordinator reads (z. 16). A test in `test/cli/land-refusals.test.ts` lands a branch that
   adds an owner file whose path holds a newline and checks the refusal's text keeps it on one line, escaped; it fails
   before the fix.
