<!-- PL: Ticket R-083 (etap 9, pierwsza część z dziewięciu według D-270): skany T-29 w `test/structure.test.ts`
(położenie pliku testu względem przedmiotu, brak nazw `s<N>-`/`u<N>-`, najwyżej jeden identyfikator w nazwie testu)
startują jako zapadki z listami, które mogą tylko maleć, a siedem plików `u<N>-` przechodzi do plików swoich
przedmiotów. Kolejne części R-241–R-248 przenoszą pliki `s<N>-` i resztę. Stan: napisany 14.12 przy `9abe50c6`, do
pracy delegowanej. -->

# R-083 The test-file scans start as ratchets, and the unit test files move to their subjects
Vision: V-1

## Problem

- T-29 (`taste.md`), Rule (1): "A test file is named after what it tests: unit tests in `test/<area>/<module>.test.ts`,
  mirroring `src/`; CLI scenarios in `test/cli/<command>.test.ts`, named from the registry (z. 24); no `sN-`/`uN-`
  numbers." (2): "at most one identifier per test, because the scans of T-28 read it." (5): "A file opens with one line
  on what it tests instead of a thesis paragraph (A-085)." (6): "Renaming happens in the ticket that rewrites the
  module; a stage 6 condition: no `test/s<N>-` or `test/u<N>-` files." Check: "a scan: test files only under paths
  that mirror `src/` or as `test/cli/<registry command>.test.ts`; no `[su]<N>-` files; at most one identifier (T-NN,
  A-NNN, refusal ID) per test name; the scans of T-28 look for the identifiers in test names".
- D-270 (1), quoted from `plan.md`: "R-083 (M) keeps the first part (T-29's scans as ratchets and the seven `u` files at
  their subjects), since by protocol step 1 a part numbered R-241 or above runs after R-082's parts and only R-083 can
  move files before them". (2) (a): "T-29 (5), one opening line, binds the files the notes name and every file a part
  writes or moves, with no scan"; (b): "`test/cli/<name>.test.ts` names a registry command or a registry group, its
  words joined by `-`, so the six group files (`ticket`, `github`, `group`, `picture`, `research`, `workspace`) and
  `handoff-show` stay"; (d): "a test that runs a `limen` command goes to that command's file, a test that drives a hook
  through the fake engine to the hook's file, and a test that calls a module in-process to the module's mirror";
  (e): "a test of a test helper sits beside its subject in `test/` (`test/plant.test.ts` for `test/plant.ts`), and
  `test/structure.test.ts` and `test/templates.test.ts`, which test the repository rather than a module, are a listed
  exception with a reason". (3): "the mirror covers `src/`, `hook/`, `seat/` and `bin/`, as the 23 files there do".
- `plan.md` → `## Stages` → conventions: a scan that cannot hold at once starts as a ratchet, "a baseline count in the
  repo that may only fall".
- Notes of `## Tickets` this part takes:
  - N3: "R-083 (R-108 `review.md` → Round 2, note 1; T-29 (5), (6)): R-108 added a line to the opening comments of
    `test/u5-engine-stream.test.ts` and `test/runtime/stalled-tool.test.ts` (each 2 lines at `ab68dbd`, 3 after it);
    R-083, which renames the stream's test file, gives each of the two one opening line on what it tests."
  - N8, its parts on the `u` files: "a comment of `test/u11-live-activity.test.ts` line 132 (R-208 review round 3 note
    2); R-083 says "team job" there, as R-208 did in `test/cli/spawn.test.ts` (R-208 Decision 10 (5)). The test of
    `inlineText` (`src/picture/markdown.ts`) stays in `test/u6-frontmatter.test.ts` line 29 (R-080 review round 1 note
    6); R-083's renaming moves it to the file of its subject, as it names `test/u11-live-activity.test.ts` after its
    subject (T-29 (1), (6))." The rest of N8 is R-241's and R-248's (D-270 (1)).

Facts at `9abe50c6` (`evidence/inventories/R-083.md` §1.1, §1.2, checked again):
1. No placement scan and no `[su]<N>-` scan exist; the identifier scan runs only over `test/boundary.test.ts`'s own
   names (`IDENTIFIER`, lines 464-475), and its pattern also counts environment names, Git names and constants.
   `testCases` (`test/coverage.ts`) reads every test name of a set of files; `thrownCodes` (`test/coverage.ts`) and
   `SHARED_CODES` (`src/operation.ts`) give the declared codes; `knownFiles` (`test/known-files.ts`) lists the files git
   knows; `REGISTRY` (`src/registry.ts`) the command names.
2. The seven unit files and their subjects (each imports its subject): `u1-ticket-diagnostics` (124 lines, 3 tests,
   `readTickets` of `src/spec/tickets.ts`); `u4-wake-claims` (90, 3, `src/job/wake-delivery.ts`); `u5-engine-stream` (76,
   4, `src/runtime/stream.ts`); `u6-frontmatter` (36, 3: two of `parseFrontmatter`, `src/picture/frontmatter.ts`, and
   one of `inlineText`, `src/picture/markdown.ts`); `u7-job-ids` (30, 2, `makeJobId` and `parseDuration` of
   `src/job/job.ts`); `u10-git-status` (22, 1, `worktreeState` of `src/project/git.ts`, with `// regression: 43c01cf`);
   `u11-live-activity` (171, 5, `src/picture/activity.ts`). Existing targets: `test/job/wake-delivery.test.ts`,
   `test/runtime/stream.test.ts`, `test/job/job.test.ts`, `test/project/git.test.ts`, `test/picture/activity.test.ts`;
   no `test/spec/tickets.test.ts`, `test/picture/frontmatter.test.ts` or `test/picture/markdown.test.ts`.
3. Names of these files outside them: `src/limit-registry.ts` lines 818-836 (three limits whose `test.file` is
   `test/u11-live-activity.test.ts`; `test/limit-registry.test.ts` fails when a limit's file holds no test with its
   title) and the doc comment of `inlineText`, `src/picture/markdown.ts` line 143 (`test/u6-frontmatter.test.ts`).
4. `test/structure.test.ts` lines 26-33 fail when two tracked `.ts` files share a basename; `tickets.test.ts`,
   `frontmatter.test.ts` and `markdown.test.ts` are free.
5. Test files that no rule of D-270 (2) and (3) places (§1.2): `test/s1-spawn`, `s2-herdr`, `s3-finish-wake`,
   `s4-steering`, `s8-groups`, `s9-housekeeping`, `s10-doorbell`, `test/group-extensions`, `test/picture/serve`,
   `test/project/lanes`, `test/runtime/pi-stores`, `test/seat/land-owner`, `test/spec/board-view`, `test/spec/imports`,
   `test/cli/land-refusals`, `test/cli/old-hosted`, `test/cli/old-names` and `test/cli/sweep` (each `.test.ts`).
   R-241–R-245 move or place them (D-270 (1), (2) (c)).
6. Opening comment lines today: `test/structure.test.ts` 0, `test/boundary.test.ts` 1, `test/job/wake-delivery.test.ts`
   3, `test/runtime/stream.test.ts` 1, `test/runtime/stalled-tool.test.ts` 3, `test/job/job.test.ts` 2,
   `test/project/git.test.ts` 6, `test/picture/activity.test.ts` 2.

## Change

1. `test/structure.test.ts`, written first and failing at `9abe50c6`:
   - (a) "T-29: every test file sits at its subject, except the listed ones": a `*.test.ts` path `test/<p>.test.ts` is
     placed when `src/<p>.ts` exists, or `<p>` starts with `hook/`, `seat/` or `bin/` and names a tracked file
     (`.ts`, `.mjs`, or none for `bin/`) or a folder there (`hook/entry/` for `test/hook/entry.test.ts`), or
     `test/<p>.ts` or `test/<p>.mjs` exists (a helper's test beside it), or `<p>` is `cli/<name>` with `<name>` a
     registry command or a registry group, its words joined by `-`. `REPOSITORY_TESTS` lists `test/structure.test.ts`
     and `test/templates.test.ts`, each with its reason (D-270 (2) (e)). `UNPLACED` lists the files of fact 5, each
     with the part that places it; the test asserts that the unplaced files equal the list, so it may only shrink
     (the form of `WITHOUT_SUCCESS_TEST`, `test/registry.test.ts`).
   - (b) "T-29: no test file is named `s<N>-` or `u<N>-`, except the listed ones": its list is the seven `s` files,
     each also on `UNPLACED`; it may only shrink, and R-245 ends it (D-270 (3), open point 9).
   - (c) "T-29: a test name holds at most one identifier, except the listed ones": over every test name of `test/`
     (`testCases`), an identifier is a T-NN, A-NNN, D-NNN or R-NNN that resolves in `taste.md`, `audit.md` or
     `plan.md`, or a declared code (`thrownCodes`, `SHARED_CODES`); an environment name, a Git name or another
     constant is none. `MANY_IDENTIFIERS` lists today's names with more than one, equal as a set, so it may only
     shrink; R-248 ends it. The scan of `test/boundary.test.ts` lines 464-475 leaves that file.
2. Moves, with `git mv` where a file keeps its tests whole and `git rm` where its tests join an existing file, each
   test's name and body unchanged:
   - `test/u1-ticket-diagnostics.test.ts` → `test/spec/tickets.test.ts`;
   - `test/u4-wake-claims.test.ts` → `test/job/wake-delivery.test.ts`;
   - `test/u5-engine-stream.test.ts` → `test/runtime/stream.test.ts`;
   - `test/u6-frontmatter.test.ts` → `test/picture/frontmatter.test.ts`, its `inlineText` test →
     `test/picture/markdown.test.ts` (N8);
   - `test/u7-job-ids.test.ts` → `test/job/job.test.ts`;
   - `test/u10-git-status.test.ts` → `test/project/git.test.ts`, its `// regression: 43c01cf` comment kept above the test;
   - `test/u11-live-activity.test.ts` → `test/picture/activity.test.ts`, its comment at line 132 saying "team job" where it
     says "team's coordinator" (N8, T-18).
3. `src/limit-registry.ts`: the three `test.file` entries of fact 3 name `test/picture/activity.test.ts`; `src/picture/markdown.ts`:
   the doc comment of `inlineText` names `test/picture/markdown.test.ts`. Nothing else in `src/` changes.
4. One opening line on what the file tests (T-29 (5), D-270 (2) (a)) in every test file this ticket writes or moves:
   `test/structure.test.ts`, `test/boundary.test.ts`, `test/spec/tickets.test.ts`, `test/job/wake-delivery.test.ts`,
   `test/runtime/stream.test.ts`, `test/runtime/stalled-tool.test.ts` (N3), `test/picture/frontmatter.test.ts`,
   `test/picture/markdown.test.ts`, `test/job/job.test.ts`, `test/project/git.test.ts` and `test/picture/activity.test.ts`.
   A sentence of an old opening comment that says why a test exists goes above that test.

## Out of scope

- The `s` files and the other files of fact 5 (R-241–R-245), the waiting scan and `waitJob` (R-246), the success tests
  (R-247), the single-test splits, the other named files' opening lines and the identifier list's end (R-248).
- The opening lines of test files this ticket does not write (D-270 (2) (a)).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/boundary.test.ts test/limit-registry.test.ts` → exit 0.
- AC-2: `node --test test/spec/tickets.test.ts test/job/wake-delivery.test.ts test/runtime/stream.test.ts test/runtime/stalled-tool.test.ts test/picture/frontmatter.test.ts test/picture/markdown.test.ts test/job/job.test.ts test/project/git.test.ts test/picture/activity.test.ts` → exit 0.
- AC-3: `git ls-files --error-unmatch 'test/u[0-9]*-*.test.ts'` → exit 1.
- AC-4: `git grep -q -E 'u(1|4|5|6|7|10|11)-[a-z-]+[.]test' -- src/limit-registry.ts src/picture/markdown.ts` → exit 1.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings test/structure.test.ts test/boundary.test.ts test/spec/tickets.test.ts test/job/wake-delivery.test.ts test/runtime/stream.test.ts test/picture/frontmatter.test.ts test/picture/markdown.test.ts test/job/job.test.ts test/project/git.test.ts test/picture/activity.test.ts src/limit-registry.ts src/picture/markdown.ts` → exit 0.
- AC-7 (judgment): every moved test keeps its name and body, so the moved tests prove what they proved before; each
  test file this ticket writes opens with one line on what it tests.

## Migration

None: only `test/` and two data or comment lines of `src/` change; `package.json`'s glob `test/**/*.test.ts` takes the
new files, and no gate tool names a test file.

## Risk

- A placement rule too loose would let a misplaced file pass; each `UNPLACED` entry and each placed form has a case in
  the scan's own tests.
- A moved test that read a file-level variable of its old file fails alone in its new file; the gate's run of the target
  file shows it.

## Rollback

`git revert $(git log --format=%H --grep='^R-083:' adrian-rebuild)`.

## Decisions

1. 2026-12-14 (settled by `limen-rebuild-116` under D-183, D-270 (3)): a folder under `hook/`, `seat/` or `bin/` is a
   subject as a file is (`hook/entry/`, the hook's entry modules, for `test/hook/entry.test.ts`).
