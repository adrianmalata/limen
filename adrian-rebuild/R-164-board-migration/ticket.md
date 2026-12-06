<!-- PL: Ticket R-164 (T-23, A-045, T-38, D-224): krok `limen migrate`, który zastępuje starą tablicę prozy
`spec/build.md` tablicą generowaną przez R-066 jednym pokrytym commitem i wcześniej drukuje w całości każdą starą sekcję
prozy (TRACK, NEXT, PARKED, DROPPED i inne) z commitem, który ją trzyma; `--dry-run` niczego nie zapisuje. Wydruk z
każdego projektu jest materiałem do decyzji Adriana w kroku 6.4. Stan: napisany 5.12 przez `limen-rebuild-82` z
inwentarza `evidence/inventories/R-066.md` (§5, §7 część 2) i D-224; noc 5/6.12 sprawdziła fakty po R-066 przy
`70f8b7ec` i ticket jest `active`. -->

# R-164 `limen migrate` writes the generated board and prints the old prose sections

## Problem

Sources (`evidence/inventories/R-066.md` §5 and §7 part 2, read-only at `5756e053`):
- T-23: "Migration: a script generates the board anew and prints the old prose sections; what should stay goes into the
  plan in `docs/` through a normal ticket." T-23 Check: "a migration test on a fixture of an old board with TRACK, NEXT
  and PARKED."
- D-224 (5), Adrian 2026-12-05: "R-164 (S, `pair`, after R-066): the board step of `limen migrate`, which prints the old
  prose (step 6.4)." D-224 (6): the sheet's settled points stand, among them "Migracja to krok `limen migrate` z
  `--dry-run`. Drukuje w całości każdą starą sekcję prozy (TRACK, zdania NEXT, PARKED, proza DROPPED) i commit, który
  ją trzyma, potem jednym commitem zapisuje nową tablicę" and "Co ze starej prozy przejdzie do planu w `docs/`,
  decydujesz w kroku 6.4".
- After R-066, every command that writes the board refuses an old prose board (no generated header) with `next: limen
  migrate`; this ticket gives that `next` its step. Plan convention (`## Stages`): an on-disk change comes with a script
  and a test on a fixture; a second run has nothing to do (D-057 (1)).
- `limen migrate`'s steps today (`src/commands/migrate.ts:5-11`, `src/job/migration.ts:1-18`): job folders and markers,
  then the tickets step of R-140 with its commit (`src/spec/ticket-migration.ts:83`, `:378-387`), the precedent; it
  refuses while a job runs or starts, and `--dry-run` writes nothing. Its commit's trailer `Limen-Command: migrate …` is
  covered (`src/project/coverage-rule.ts:85`).
- Checked by the night run of 2026-12-05/06 at `70f8b7ec`, after R-066 (done) and R-156: the facts hold, at these
  places. `migrateTickets` is `src/spec/ticket-migration.ts:379` (trailer `Limen-Command: migrate tickets`, made by
  `commitOnHead`), `uncommittedTickets` `:114`; the coverage rule's `migrate` entry (`src/project/coverage-rule.ts:87`)
  covers `spec/build.md` and ticket files since R-066; `boardRefusal(root, again)` is `src/spec/lanes.ts:91` and the
  generator `src/spec/board.ts` (its header marks a generated board); R-066 Decision (7) (c): the tickets step leaves an
  old prose board untouched and carries a generated one. `migrate` is in R-156's `MAIN_MOVERS`, so the step's commit
  passes the hook on `main` through `commitOnHead`. Change 4's step is `## Deployment` → 6.4, which the main session
  words in this ticket's `active` commit.

## Change

1. A board step of `limen migrate`, after the tickets step (`src/spec/ticket-migration.ts` beside its tickets step, or
   a new `src/spec/board-migration.ts`): when `spec/build.md` has no generated header (R-066), it
   - prints, for each `##` section of the old file that the generator does not write as is (TRACK, the prose of NEXT,
     PARKED, DROPPED, any other section; NOW and PROVEN are generated and not printed), a line `old section <name>, as
     held by <sha12>:` and then the section's text whole, unindented, where `<sha12>` is the `HEAD` commit that holds the
     old file (`git show <sha12>:spec/build.md` gives it back);
   - writes the generated board in one commit, subject `Board: generated, old prose printed by limen migrate`, trailer
     `Limen-Command: migrate board`, which the coverage rule covers as it covers the tickets step;
   - prints `spec/build.md: generated (<n> lines); the old prose above stays in <sha12>`.
   A project with no `spec/build.md` gets the generated board in the same commit, with no printout. A board that already
   has the header is left: `spec/build.md: already generated`. In a workspace without Git the step writes in place and
   prints the same sections.
2. `--dry-run` prints the same sections and `spec/build.md: would be generated (<n> lines)`, and writes nothing.
3. The step runs in the migration's existing refusals (a running or starting job); a second run has nothing to do.
4. `## Deployment` 6.4 names this step's printout as the text Adrian reads (the main session's edit of `plan.md`, made
   in this ticket's commit).
5. Tests, the failing ones first (T-29), in `test/cli/migrate.test.ts`: a fixture of an old board with TRACK, NOW, NEXT,
   PARKED, DROPPED and PROVEN → the generated board, each prose section printed whole with its commit, NOW and PROVEN
   not printed; the commit covered by the coverage rule; a second run that changes nothing; a dry run that writes
   nothing; a project with no board.

## Out of scope

- What goes to `docs/` from the printout: Adrian's at step 6.4, through a normal ticket (T-23).
- The routes file's `keeper` key in `migrate --dry-run`: R-165.

## Acceptance

- AC-1: `node --test test/cli/migrate.test.ts test/project/coverage-rule.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-164.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-164.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): every old section that the generator does not produce is printed whole, with the commit that holds
  it, before the commit that replaces it; a dry run and a second run write nothing.

## Migration

This ticket is the migration of R-066's format change: tested on the fixture of point 5. The old text stays in Git
history at the commit the printout names.

## Risk

- A project's prose is printed once into the migration's output; whoever runs the step keeps that output (step 6.4
  reads it), and `git show <sha12>:spec/build.md` gives it back at any time.

## Rollback

`git revert $(git log --format=%H --grep='^R-164:' adrian-rebuild --)`; a project's board commit is reverted with
`git revert` of that commit, or the snapshot of `## Deployment` 0.1.

## Decisions

- 2026-12-05 (1) D-224 (5), Adrian (about 18:05, "zgodnie z rekomendacjami", the variants sheet of R-066:
  `/tmp/claude-1000/s/128902914658/scratchpad/inv/R-066-sheet.md`): R-164 (S, `pair`, after R-066) is the board step of
  `limen migrate`, which prints the old prose for step 6.4.
- 2026-12-05 (2) D-224 (6), settled by the sources as the sheet listed them (D-183): the step has `--dry-run`, prints
  each old prose section whole with the commit that holds it, then writes the new board in one commit; a fixture test
  with TRACK, NEXT and PARKED; Adrian decides at 6.4 what goes to `docs/`; the words are the session's, listed at gate
  5.6.
- 2026-12-05 (3) Settled by `limen-rebuild-82` under D-183 (engineering, Adrian's to overturn): NOW and PROVEN are not
  printed, since the generator writes them from the tickets; the commit's trailer `Limen-Command: migrate board`.
- 2026-12-05 (4) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-06 (5) The night run, from R-066's review round 2, note 1 (`R-066-board-generated/review.md` → Round 2):
  `limen migrate`'s tickets step writes the generated board but calls no `boardRefusal` (`src/spec/lanes.ts`); its
  only check, `uncommittedTickets`, reads ticket files (`src/spec/ticket-migration.ts:115`, `:383`), so an uncommitted
  edit of a generated board ends the step in `CHECKOUT_BEHIND` after its commit, not in a refusal before it. This
  ticket's board step of `limen migrate` refuses that edit before any write, as every other writer of the board does,
  and the tickets step with it.
- 2026-12-06 (6) The night run; night default, for Adrian to confirm in the morning, D-054 (2) (b); the words are
  listed at gate 5.6: the implementer's open point 1. R-066's refusal of an uncommitted board names `git restore`,
  which for an edit of an old prose board (no generated header) throws away hand-written prose that no commit holds,
  so `limen migrate` could not print it. For that state alone the refusal says: `spec/build.md has an uncommitted edit
  of the old board; commit it, so that limen migrate prints it with the commit that holds it, or restore it to drop
  the edit: git restore --source=HEAD --staged --worktree spec/build.md`, its `next` as before (R-066 Decision (6)); an
  edit of a generated board keeps R-066's words. It holds for every command that writes the board, since each refuses
  an old board with `next: limen migrate`; a test of that state. Rejected: R-066's words for both (they lead to the
  loss of prose the step exists to print). For Adrian's confirmation (the second run's open point 1, read from the
  code): the "commit it" is a commit by hand, which R-156's hook refuses from a Limen session and lets pass from a
  person's shell, and which no coverage rule covers, so the owner channel publishes `main` only up to the commit
  before it until a `hold` moves it to a held branch, the prose kept there; the refusal keeps `, then run <command>`
  at its end, as its other two states do.
