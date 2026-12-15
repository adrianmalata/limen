<!-- PL: Ticket R-241 (etap 9, druga z dziewięciu części R-083 według D-270): scenariusze plików `s1-spawn`,
`s2-herdr` i `s10-doorbell` przechodzą do plików swoich poleceń (`cli/spawn`, nowe `cli/open` i `cli/diff`,
`cli/github`), trzy pliki numerowane znikają z list zapadek T-29, a test `QUALITY_ROLE_TASK` dzieli się na dwa, po
jednym na wejście (notatka N8). Stan: napisany 15.12 przy `dd3dbc5d`, do pracy delegowanej. -->

# R-241 The spawn, Herdr and doorbell scenarios move to the files of their commands and modules
Vision: V-1

## Problem

- T-29 (`taste.md`), Rule: "(1) A test file is named after what it tests: unit tests in `test/<area>/<module>.test.ts`,
  mirroring `src/`; CLI scenarios in `test/cli/<command>.test.ts`, named from the registry (z. 24); no `sN-`/`uN-`
  numbers. … (3) One test, one mechanism; tests that combine several mechanisms are split. … (5) A file opens with one
  line on what it tests instead of a thesis paragraph (A-085). (6) … a stage 6 condition: no `test/s<N>-` or
  `test/u<N>-` files."
- D-270, quoted from `plan.md`: (1) R-083 is split into 9 parts, "R-241–R-245 (M) move the `s` files (spawn, Herdr and
  doorbell; …)"; "R-082's parts edit the tests at their final names (the doorbell tests of R-229 and R-230, …)". (2)
  "(a) T-29 (5), one opening line, binds the files the notes name and every file a part writes or moves, with no scan
  …; (b) `test/cli/<name>.test.ts` names a registry command or a registry group, its words joined by `-`, so the six
  group files (`ticket`, `github`, `group`, `picture`, `research`, `workspace`) and `handoff-show` stay; … (d) a test
  that runs a `limen` command goes to that command's file, a test that drives a hook through the fake engine to the
  hook's file, and a test that calls a module in-process to the module's mirror (T-29 (1))".
- `evidence/inventories/R-083.md` §7, row R-241: "Spawn, Herdr and doorbell scenarios move to `cli/spawn`, `cli/open`,
  `cli/diff` and the GitHub tests | M | s1, s2, s10; `cli/spawn.test.ts` (+ QUALITY_ROLE_TASK split `:338`), new
  `cli/open`, `cli/diff`, `integrations/herdr` or `cli/github` | N8 (QUALITY_ROLE_TASK) | R-083".
- N8 (the note of `## Tickets` that the inventory maps here, R-079 review round 3 note 1): "QUALITY_ROLE_TASK: a
  quality spawn with task words or --task-file exits 2, …" (`test/cli/spawn.test.ts` line 338, two inputs) checks
  more than one mechanism (T-29 (3)); split it.
- At `dd3dbc5d`:
  - `test/s1-spawn.test.ts` (679 lines, 19 tests at lines 72–662, one plant made in `before`, `:50`): every test runs
    `limen spawn`; the last, "a workspace job works in one child repository" (`:662`), runs `limen workspace init` to
    set up the workspace and then a spawn.
  - `test/s2-herdr.test.ts` (227 lines, 7 tests): `:100` and `:130` run `limen spawn` (in Herdr; a job's end closes its
    tab), `:162`, `:179` and `:217` `limen open`, `:188` and `:204` `limen diff`; its own fake Herdr, `herdrSource`
    (`:32`), while `test/plant.ts` holds another, `HERDR_FAKE` (`:1810`) with `herdrFake`, which five other test files
    use.
  - `test/s10-doorbell.test.ts` (267 lines, 1 test, `:217`, named "S10: only an authorized request rings the doorbell,
    …"): runs `limen github poll` and `limen github work`.
  - `test/structure.test.ts`: `UNPLACED` (`:2362`) lists the three files with "R-241" (`:2363-2365`), and `NUMBERED`
    (`:2486`) lists them among the seven `s<N>-` files; both lists may only shrink.
  - The registry holds `spawn`, `open` (`src/registry.ts:670`), `diff` (`:638`) and the group `github`; `test/cli/`
    holds `spawn.test.ts` and `github.test.ts`, not `open.test.ts` or `diff.test.ts`.

## Change

1. `test/s1-spawn.test.ts` → `test/cli/spawn.test.ts`; its `:662` test too, since its subject is the spawn in a
   workspace and `workspace init` only sets it up (D-270 (2) (d)).
2. `test/s2-herdr.test.ts`: `:100` and `:130` → `test/cli/spawn.test.ts`; `:162`, `:179` and `:217` →
   `test/cli/open.test.ts`; `:188` and `:204` → `test/cli/diff.test.ts`. One fake Herdr serves them, in `test/plant.ts`
   (T-25): `herdrFake` where it gives what the moved tests read, else `herdrSource`'s behaviour moves into the plant's
   fake, and the other users of `herdrFake` keep passing.
3. `test/s10-doorbell.test.ts` → `test/cli/github.test.ts`; its name loses `S10: `, the file's number.
4. The three files go with `git rm`: `test/s1-spawn.test.ts`, `test/s2-herdr.test.ts`, `test/s10-doorbell.test.ts`.
   The new files are `test/cli/open.test.ts` and `test/cli/diff.test.ts`.
5. `test/structure.test.ts`: the three paths leave `UNPLACED` and `NUMBERED` (their examples in the scans' own tests
   stay, as they test the scan).
6. `test/cli/spawn.test.ts`: "QUALITY_ROLE_TASK: a quality spawn with task words or --task-file exits 2, …" (`:338`)
   becomes two tests, one per input, each named for its input and each with its own snapshot (N8, T-29 (3)).
7. A moved test keeps its name, but for `S10: `, and its body, but for the plant and fake it now shares; each of
   `test/cli/spawn.test.ts`, `test/cli/open.test.ts`, `test/cli/diff.test.ts` and `test/cli/github.test.ts` opens
   with one line on what it tests (D-270 (2) (a)).

## Out of scope

- The other `s<N>-` files (R-242–R-245) and the waiting in tests (R-246).
- A change of what any moved test checks, but the split of Change 6.

## Acceptance

- AC-1: `node --test test/cli/spawn.test.ts test/cli/open.test.ts test/cli/diff.test.ts` → exit 0.
- AC-2: `node --test test/cli/github.test.ts test/structure.test.ts test/plant.test.ts` → exit 0.
- AC-3: `git ls-files --error-unmatch test/s1-spawn.test.ts test/s2-herdr.test.ts test/s10-doorbell.test.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test/cli/spawn.test.ts test/cli/open.test.ts test/cli/diff.test.ts test/cli/github.test.ts test/structure.test.ts test/plant.ts` → exit 0.
- AC-6 (judgment): every test of the three files is in the file of the command it runs, with its name and body, so it
  proves what it proved before; the split tests each check one input; each file this ticket writes opens with one
  line.

## Migration

None: tests only.

## Risk

- A shared plant per file: a moved test that relied on an earlier test's state in its old file must get that state
  in its new one; the gate shows it.

## Rollback

`git revert $(git log --format=%H --grep='^R-241:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-118` under D-183 and D-270 (2) (d)): the inventory left two targets open.
   s2's spawn tests go to `test/cli/spawn.test.ts`, not `test/integrations/herdr.test.ts`, since they run `limen
   spawn`; s10's test goes to `test/cli/github.test.ts`, not `test/integrations/github-poller.test.ts`, since it runs
   `limen github poll` and `work`. The prefix `S10:` goes with the file's number (T-29 (1), (2): the name is a sentence
   about behaviour, with at most an identifier, and `S10` is none).
