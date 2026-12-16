<!-- PL: Ticket R-232 (etap 9, część R-082 według D-269): polecenia `init`, `workspace init`, `ticket new` i `migrate`
przechodzą przez wspólny runner T-38 (`validate` tylko czyta i odmawia z typem, `apply` zapisuje), a odmowy rzucane
dziś zwykłym `Error` w konfiguracji projektu, folderach ticketów i sprawdzeniu ticketów dostają kody z testami
`CODE:`. Kody błędów systemu czyta `hasCode` zamiast rzutowania na `NodeJS.ErrnoException`, a zapisy próśb kroku
ticketów `migrate` kończą się błędem z klasą i nazwą już otwartej prośby (notatka N13). Stan: napisany 16.12 przy
`29a404c3` (szkic z 15.12 przy `ac61a53e`, sprawdzony po R-226 i R-233); noc sprawdziła go ponownie po R-231, przy
`515f1d67`. -->

# R-232 `init`, `workspace init`, `ticket new` and `migrate` go through the runner, and their refusals are typed
Vision: V-1

## Problem

- T-38 (`taste.md`): every change command checks all its conditions before its first write, re-reads under a lock the
  facts it relied on, refuses with a typed error that leaves the state as it was, and (3) a failure after a write says
  its class and what was written; T-01: refusals are typed errors with an ID; T-25: one rule of a missing path
  (`hasCode`, `missingPath` of `src/system-error.ts`).
- D-070 and the note N1 of `## Tickets` (`plan.md:4868`): "R-082 (D-070): it brings the ratchet of T-38's shape to
  zero: every change command without `movedBy` follows `validate` then `apply`, and its refusals are typed."
- The note N13 (`plan.md:5505-5509` at the inventory's commit): "in `limen migrate`'s tickets step
  (`src/spec/ticket-migration.ts`), a write failure of a request after the first in `openRequests` reaches `failureOf`
  as an untyped refusal, outside the `try` that names the kept requests on a commit's failure, so the run's message
  neither says the class of a failure after a write (T-38 (3)) nor names the request already opened …; R-082 … wraps
  the request writes as the commit's failure is wrapped."
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended". §4 item 8: "one domain operation
  per command in its existing module (… `setup.ts`, `ticket-folders.ts`, `ticket-migration.ts`) through
  `operationHandler`, refusals in `validate`, as R-092/R-103/R-206 did"; §6: "a refusal of each converted command
  leaves the snapshot identical; a race test gives exit 3"; "N13: a failed second request write names the opened one".
- `evidence/inventories/R-082.md` §7, row R-232: "`src/commands/init.ts`, `ticket.ts`, `migrate.ts`,
  `src/project/setup.ts` (4), `src/spec/ticket-folders.ts` (4, `ERRNO_TYPED`), `ticket-check.ts` (2), `series.ts`
  (`catch {}`, 2 `ERRNO_TYPED`, 2 casts), `ticket-migration.ts`; `src/registry.ts:921, 1641` comments"; N1 (4
  commands), N13; no dependency but R-240.
- At `ac61a53e`:
  - `OUTSIDE_RUNNER` (`test/structure.test.ts`) lists `init`, `migrate`, `ticket new` and `workspace init`.
  - `initCommand` and `workspaceInitCommand` (`src/commands/init.ts`) call `initProject` and `initWorkspace`
    (`src/project/setup.ts:79`, `:126`), which refuse with four plain errors (`:84` `--drop-leftovers` outside a
    project, `:96` no Git repository, `:108` a legacy Control path, `:128` workspace init inside Git) and write the
    project's files through `initialize`; `ticketNewCommand` (`src/commands/ticket.ts:14`) calls `newTicket`, whose
    checks throw four plain errors (`src/spec/ticket-folders.ts:267`, `:270`, `:274`, `:320`); `migrateCommand`
    (`src/commands/migrate.ts`) calls `migrateProjectAt` (`src/job/migration.ts:243`), with `--dry-run` as its report
    without writes. `ticket start`, `drop`, `renumber`, `commit` and `done` of the same module are `operationHandler`s.
  - `checkBranchTickets` (`src/spec/ticket-check.ts:224`, `limen ticket check`) throws two plain errors (`:225` a branch
    name that starts with `-`, `:232` the branch compared with itself).
  - `ERRNO_TYPED` lists `src/spec/ticket-folders.ts:308` and `src/spec/series.ts:59`, `:170`; `THROWLESS_HANDLERS`
    counts 1 handler in `setup.ts`, 1 in `ticket-folders.ts` and 3 in `series.ts`.
  - `src/registry.ts:921` says of `init`'s entry "Its other refusals are untyped until R-082".
- At `515f1d67` (after R-231, checked by the night run of D-273): no file of the row changed since `29a404c3`;
  `OUTSIDE_RUNNER` lists R-230's four GitHub commands and these four; `src/registry.ts`'s two comments on untyped
  refusals stand at `:930` (`init`) and `:1690`.

## Change

1. **The four commands on the runner.** `init` (with and without `--drop-leftovers`), `workspace init`, `ticket new`
   and `migrate` become `operationHandler`s whose domain functions run `runOperation`: `validate` makes every check
   the command makes today before its first write (the requirements, the repository or its absence, the legacy paths,
   the hook's place, the ticket's title and `--touches`, the template, the migration's plan) and holds the facts
   `apply` relies on (for `ticket new` the next free number, for `migrate` the folders and tickets it moves); `apply`
   takes the lock that guards the write, re-reads the held facts and writes. A fact that changed in between ends with
   `STATE_CHANGED` (exit 3) and writes nothing. `migrate --dry-run` runs `validate` and prints its report, writing
   nothing. `OUTSIDE_RUNNER` is empty but for R-230's four GitHub commands.
2. **Typed refusals.** The ten plain errors of Problem become typed errors with a code that names the failure, class
   by T-02 (a wrong flag or argument is a usage error, a state of the project a refusal), with a `next` only when it is
   a Limen command with its values (`limen workspace init` after `init` outside Git); each new refused or usage code
   joins its entry's `refuses`. The comment at `src/registry.ts:921` and its like name no untyped refusal.
3. **N13.** In `openRequests` (`src/spec/ticket-migration.ts`), a failed write of any request is wrapped as the
   commit's failure is, so the run ends with the class of a failure after a write (T-38 (3)) and names each request
   already opened.
4. **System errors.** The three `ERRNO_TYPED` lines read the code through `hasCode` or `missingPath`; `series.ts`'s
   handlers test an absence or rethrow (D-269 (2)), and its two casts go.
5. **Tests.** For each new code a test named `CODE: …` that runs the command and compares the shared snapshot before
   and after (T-38's Check); for each converted command one test where a held fact changes between `validate` and
   `apply`, exiting 3 with `STATE_CHANGED` and writing nothing; for N13 a test where the second request's write fails
   and the run names the first request and the class. Each test of a mechanism fails at the commit this ticket starts
   from.
6. The ratchets of `test/structure.test.ts` and `test/registry.test.ts` fall by the sites removed, in this commit
   (`UNTYPED_THROWS`, `CASTS`, `ERRNO_TYPED`, `THROWLESS_HANDLERS`, `OUTSIDE_RUNNER`; R-240 Change 1, 2); none rises.

## Out of scope

- The GitHub commands (R-230), the group commands and `steer` (R-231), the codes without a `CODE:` test beyond those
  this ticket adds (R-239).
- What `init`, `migrate` and `ticket new` write once they pass: the files, the board, the ticket's text, the
  migration's moves.

## Acceptance

- AC-1: `node --test test/cli/init.test.ts test/cli/workspace.test.ts test/cli/ticket.test.ts test/cli/migrate.test.ts test/spec/tickets.test.ts test/spec/ticket-migration.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'throw new Error(' -e 'ErrnoException' -- src/project/setup.ts src/spec/ticket-folders.ts src/spec/ticket-check.ts src/spec/series.ts src/spec/ticket-migration.ts src/job/migration.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): every new test of Change 5 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); each command's `validate` writes nothing and each
  refusal leaves the snapshot identical; every new code stands in `outcome.md` with its class and its site.

## Migration

None: no file on disk changes and no command, flag or file name changes; the four commands' refusals move from
`UNTYPED` to their own codes, and `docs/commands.md`'s line on `UNTYPED` stays for R-082.

## Risk

- `init` writes several files; its `validate` must make every check that today sits between two writes, or a refusal
  would follow a write.
- `migrate` moves job folders and tickets in steps; its `apply` keeps its recorded steps, so a run again goes on from
  the first step not done (T-38).

## Rollback

`git revert $(git log --format=%H --grep='^R-232:' adrian-rebuild --)`.

## Decisions

1. 2026-12-16 (night run of D-273; review round 1, `review.md`, the finding to fix by protocol step 6; settled under
   D-183 and D-186, Adrian's to overturn): note 2. `initProject` and `initWorkspace` (`src/project/setup.ts`) take
   their command line, `again`, as `string | null` with `null` as its default, as `steerJobs` takes it since R-231, so a
   caller that is no command, such as the group fixture `bin/limen-group-fixture.mjs` (a setup script with no final
   line), passes none and gets a `STATE_CHANGED` with `next` null, which the type now says; the command handlers pass
   their command line as before. The operations they call take the same type where they need it. No behaviour of the
   commands changes; `npx tsc --noEmit` and the existing tests are the proof, with no new test unless the implementer
   finds a path a test can reach. A fresh implementer makes the fix in round 2 and updates `outcome.md`: Deviation 5
   (e)'s account of HEAD's `pathExists` (review note 1: `access` with no mode checks only existence, so an unreadable
   `.gitignore` read as present and its `readFile` threw; only an existence check that failed for another reason than
   a missing path, such as a link loop, was taken for "absent"), Deviation 5 (a) (note 3: the ticket that `limen decide
   --answers` opens through `writeNewTicket` can end in `STATE_CHANGED` too, with `next` null), the open point on the
   empty `.limen/` (note 4: a `migrate` with nothing to do in a project with no `.limen/` leaves it too), and a short
   account of round 2.
