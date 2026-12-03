<!-- PL: Wynik R-140 (noc 3–4.12). `limen migrate` ma krok ticketów w osobnym module
`src/spec/ticket-migration.ts`: planowany przed pierwszym zapisem, dodaje front matter z `opened` (dzień committera
najstarszego commitu pliku w jego ścieżce) ticketom `planned`, usuwa BOM i CR, zdejmuje cudzysłowy, zamienia listy
inline na blokowe, a każdy inny kształt albo zmieniony plik ticketu zatrzymuje całą migrację (MIGRATE_TICKETS_BLOCKED)
przed zapisem. Jeden commit z trailerem `Limen-Command: migrate tickets` idzie wspólną drogą zamknięcia
(`commitOnHead` w `src/spec/lanes.ts`), reguła pokrycia go przyjmuje, `planned` bez front matter jest błędem, a kontrakt
przeszedł do `docs/jobs.md`. Po rundzie 1 recenzji (F1, F2) commit ticketów idzie przed pierwszym zapisem folderów
jobów, więc odrzucony hook albo zmieniony HEAD nie zostawia niczego zapisanego, a nagłówek modułu mówi „R-140 Decision
1”. Bramka sesji głównej 2654/2654, `fails-before` 16 z 145; recenzja PASS w dwóch rundach; stan: zamknięty. -->

# R-140 outcome: the front-matter migration and the core ticket contract

## What was done

1. The tickets step (Change 1), new module `src/spec/ticket-migration.ts` (basename unique):
   - `planTicketMigration(root)` reads only. It lists the blobs of HEAD's tree below `spec/features` (new
     `treeFiles` in `src/project/git.ts`), keeps the `ticket.md` files of the four lanes (new `ticketFileLane` in
     `src/spec/tickets.ts`: `planned/` and `active/` folders, month folders of `done/` and `dropped/`, as `laneFolders`
     reads them), and runs `narrowTicket` on each. It also lists the ticket files of the lanes that `git status` names
     (`uncommitted`: changed, staged, deleted or untracked). In a folder that is no Git repository it plans nothing
     (`tracked: false`).
   - `narrowTicket(text, lane, opened)` is pure. In order: a BOM at the start goes ("drop the byte-order mark"); every
     CRLF or CR becomes LF ("write every line ending as LF"); a `planned` ticket with no front matter gets
     `frontMatterText([["opened", day]])` and a blank line before its text ("add a front matter with opened: <day>"),
     `day` from the new `firstCommitDay` (`git log --topo-order --format=%cd --date=short HEAD -- <path>`, last line:
     the committer day of the oldest commit that changed the file at its path, so a move back to `planned/` dates it);
     `done`, `dropped` and `active` tickets with no front matter stay as they are. A present front matter has its
     lines converted: a value of a known key, or a block-list item, in matching quotes with no escape (a backslash in
     double quotes) and no quote of its kind inside is unquoted when the parser reads the plain text as the same string
     (checked by parsing it); an inline list `[a, b]` of such items becomes `key:` with `  - item` lines. The converted
     lines are parsed again; every error left is unconvertible at the line it comes from, so only known shapes are
     converted (duplicate and unknown keys, comment and blank lines, other indentation, an unclosed fence, an escape or
     a quote of its kind, an empty quoted value or inline list, an inline map, a list item after an inline list). After
     a conversion the front matter is written again by the one writer (`frontMatterText`), the body as it was. Two data
     guards, beyond the parser's refusals (Deviation 4): a ticket that would change and holds U+FFFD, and a ticket file
     that is a symbolic link, are unconvertible.
   - `ticketsRefusal(plan)`: `MIGRATE_TICKETS_BLOCKED` (refused, exit 1, `next` `limen migrate --dry-run`), naming
     each unconvertible line (`ticket <path>:<line>: cannot convert: <problem>; fix: <fix>`) and each uncommitted ticket
     file (`ticket <path>: differs from HEAD in the checkout; fix: commit it, or restore it from HEAD`).
   - `ticketLines`: the report lines, after R-062's setting lines (Decision 2): each changed ticket with its changes
     (`ticket <path>: would <change>; <change>` in a dry run), the stopping lines, then `tickets: <n> would change in one
     commit` (`; <n> stop the run until each is fixed in a commit`), `tickets: <n> changed in commit <short>`, `tickets:
     nothing to change`, or the line of a folder that is no Git repository.
   - `src/job/migration.ts`: `migrateProject` plans the step beside the drift and setting reads, before the first
     write, and a real run throws the refusal there, so the job folders stay too (Decision 1); right after the
     refusal, before the first job-folder write, it runs `migrateTickets` (round 1's F1, item 10). `migrateProjectAt`'s
     `next` is `limen migrate` only while something would change and no
     ticket stops the run. The report type holds `tickets` and `ticketCommit`.
2. The commit (Change 2): `migrateTickets(plan)` makes no commit with nothing to change. Otherwise it checks HEAD and
   the ticket files again (a change since the plan is `STATE_CHANGED`, `next` `limen migrate`), then commits through
   `commitOnHead`, the close's way, now shared in `src/spec/lanes.ts`: `commitClose`'s body became `commitOnHead`
   (temporary index from `head`, the entries, `pre-commit`, tree, message file, `prepare-commit-msg`, `commit-msg`,
   `commitTree`, compare-and-swap of HEAD, `followCommit`), with `commitObject` and a generalized `passHook`; the close
   gives its entries through `closeEntries`. `checkoutBehind` keeps its signature (land calls it) and its text, now
   through `commitBehind`. The close's HOOK_REJECTED and CHECKOUT_BEHIND messages are byte-identical. The migration's
   message is `Migrate tickets to the narrow front matter`, a blank line, `Limen-Command: migrate tickets`
   (`commandTrailer("migrate", "tickets")`); its CHECKOUT_BEHIND has `next` null, as `ticket done`'s.
3. Coverage rule (Change 3): `COMMANDS` gets `migrate: isTicketFile`, which takes only a path `ticketFileLane` names.
4. `src/spec/tickets.ts` (Change 4): a `planned` ticket with no front matter is `ticket.no-front-matter` (error,
   message `planned ticket has no front matter`); `done` and `dropped` unchanged.
5. Contract (Change 5): `docs/jobs.md` → `### Ticket front matter` under "How work runs": the path, an example, the
   grammar and each refusal, the keys and their rules, which lanes need it, `limen ticket check` as the check (with
   `ticket.bad-field` and `ticket.duplicate-id`, moved from Picture's text), and the migration.
   `templates/picture/CONTRACT.md` → `## Ticket front matter` keeps the anchor, points to that section, and keeps only
   Picture's rule (`touches` against the map, `ticket.unknown-touch`) with its example and its check.
   `templates/spec/features/_template/ticket.md:7` names `limen ticket check` and "Ticket front matter" in
   `docs/jobs.md`.
6. Escape (Change 6): the literal U+FEFF of `src/spec/front-matter.ts`, `test/spec/front-matter.test.ts` and
   `test/cli/ticket.test.ts` is now the escape `\u{FEFF}` (Deviation 1). `front-matter.ts` also exports `isTicketKey`
   and `frontMatterLine` (the parser now reads each line through it; the step reads a refused line by it).
7. `docs/commands.md` (Change 7): a new `### Migrate a project` under "Operator actions": usage, the step's
   conversions and unconvertible shapes, the dry run's lines and `next`, `MIGRATE_TICKETS_BLOCKED`, the commit and its
   trailer, the shared way of committing with its exit codes, the second run, a folder with no Git, `git revert`.
   `docs/jobs.md`'s migration paragraph names the step and the rollback of its commit. `docs/seat/README.md`'s rule
   list names `migrate` (Deviation 3).
8. Tests (Change 8), written first:
   - `test/spec/ticket-migration.test.ts` (new, 38 tests): each conversion (planned front matter, done/dropped
     unchanged, BOM and CR, quoted values, quoted items, inline list), idempotence, 21 unconvertible shapes each with its
     line and fix, the U+FFFD guard; on fixture repositories: the `opened` day of the oldest commit at the path (a move
     back to `planned/` included), a plan that leaves the snapshot identical, one commit of the changed ticket files
     alone with subject and trailer, the coverage rule's `command` judgment of it, no commit with nothing to change and
     nothing on a second plan, the uncommitted list (changed, staged, deleted, untracked), a folder with no Git,
     `HOOK_REJECTED` and `STATE_CHANGED` with the snapshot identical.
   - `test/cli/migrate.test.ts` (+7): the dry run's lines with the snapshot identical and `next` `limen migrate`; the
     real run's one commit (parent, message, paths, clean status, both new texts, the report line); a second run with no
     commit; `MIGRATE_TICKETS_BLOCKED` for an unconvertible ticket (with an older job folder, so the snapshot proves the
     job steps did not run) and for a ticket file changed in the checkout; the dry run's stopping lines with `next`
     null; `limen ticket check` passing every migrated ticket on a branch.
   - `test/cli/ticket.test.ts` (+1): `TICKET_CHECK_FAILED` for a branch that adds a planned ticket with no front matter.
   - `test/u1-ticket-diagnostics.test.ts`: a planned ticket with no front matter (error) and a dropped one (none).
   - `test/project/coverage-rule.test.ts` (+2): `migrate tickets` covers ticket files of the four lanes by `command`,
     and not `spec/build.md`, another file of a ticket folder (both left to the temporary rule), `spec/notes.md` or
     `src/a.ts` (uncovered).
   - `test/help.test.ts`: the new summary line.
9. Registry (`src/registry.ts`): `migrate` declares `MIGRATE_TICKETS_BLOCKED`; its summary is now "move older job
   records and tickets to the current formats; --dry-run writes nothing" (Deviation 2), with the generated block of
   `docs/commands.md` and `src/commands/migrate.ts`'s comment.

10. Review round 1's fixes (`ticket.md` → Decision 3):
    - F1: `migrateProject` (`src/job/migration.ts`) now runs `migrateTickets` right after the tickets plan and its
      refusal, before the first job folder is written, instead of after the job steps (this replaces item 1's "after
      the job steps it runs `migrateTickets`"). So a hook that rejects the commit (`HOOK_REJECTED`) or a HEAD or
      ticket file that changed since the plan (`STATE_CHANGED`) leaves the run with nothing written, as the shared
      messages say. The report's line order is unchanged (the ticket lines still follow R-062's setting lines). The
      module headers of both files, `migrateTickets`'s doc comment, `docs/commands.md` → "Migrate a project" and
      `docs/jobs.md`'s migration paragraph say the new order; `docs/commands.md` also says that after a
      `CHECKOUT_BEHIND` and git's two commands, `limen migrate` migrates the job folders. Test first, in
      `test/cli/migrate.test.ts`: "HOOK_REJECTED: a hook that rejects the tickets step's commit ends the run before
      the job steps write, with the snapshot identical" (an older job folder beside the tickets, a rejecting
      `pre-commit` hook through `installHook`; exit 4, `HOOK_REJECTED`, `next` `limen migrate`, the message's "so
      nothing of the migration was written", the snapshot identical).
    - F2: the module header of `src/spec/ticket-migration.ts` names "R-140 Decision 1" in both places where it named a
      bare "Decision 1".

The index is untouched: no `git rm` or `git mv` was needed.

## Proof

Run by the implementer after the change (D-161 (a): scope tests, `tsc`, `check.mjs`, Biome; not the gate):

- `npx tsc --noEmit` → exit 0, no output.
- AC-1: `node --test test/cli/migrate.test.ts test/project/coverage-rule.test.ts test/cli/ticket.test.ts` → exit 0,
  95 tests, 95 pass, 0 fail (44.8 s).
- AC-2: `node --test test/spec/ticket-migration.test.ts test/spec/front-matter.test.ts
  test/u1-ticket-diagnostics.test.ts` → exit 0, 71 tests, 71 pass, 0 fail.
- `node --test test/spec/ticket-migration.test.ts test/spec/front-matter.test.ts test/u1-ticket-diagnostics.test.ts
  test/project/coverage-rule.test.ts test/project/lanes.test.ts test/structure.test.ts test/registry.test.ts
  test/help.test.ts test/spec/imports.test.ts test/final-line.test.ts` → exit 0, 280 tests, 280 pass (the shared
  commit's close tests, the registry's declaration, CODE-test and snapshot scans, the structure scans).
- `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts` → exit 0, 54 tests, 54 pass (land's close goes
  through `commitOnHead`; `checkoutBehind` keeps land's call).
- `node --test test/picture/*.test.ts test/cli/picture.test.ts test/s6-keeper.test.ts test/seat/owner-channel.test.ts
  test/seat/land-owner.test.ts` → exit 0, 80 tests, 80 pass (readers of `readTickets`, the owner channel's coverage).
- `node --test test/runtime/hold-step.test.ts test/runtime/owner-step.test.ts` → exit 0, 26 tests, 26 pass (importers of
  `src/job/migration.ts`).
- AC-5: `npx biome check --error-on-warnings .` → exit 0, 397 files; `node adrian-rebuild/tools/check.mjs` → exit 0,
  "0 errors".
- AC-6: `git grep -n -e 'picture build' -- templates/spec/features/_template/ticket.md` → no line (exit 1).
- AC-7: `git grep -n -P '\x{FEFF}' -- src/spec/front-matter.ts test/spec/front-matter.test.ts test/cli/ticket.test.ts`
  → no line (exit 1); `grep -rn -P '\x{FEFF}|\x{FFFD}' src test` → none.
- AC-3 and AC-4 are the main session's runs: the gate → exit 0, 2653 / 2653, 564.4 s, and after round 1's fixes
  2654 / 2654, 560.4 s; `fails-before.mjs` → exit 0 (under `## Fails before`).

Run by the implementer in round 1's fixes (F1, F2; D-161 (a), not the gate):

- Before the move of the commit, with the new test written:
  `node --test --test-name-pattern="HOOK_REJECTED: a hook that rejects the tickets step" test/cli/migrate.test.ts` →
  exit 1, 1 test, 0 pass, 1 fail: the run exited 4 with `{ class: 'environment', code: 'HOOK_REJECTED', next: 'limen
  migrate' }` and the message "the pre-commit hook of …/repo rejected the commit of the tickets migration with exit
  code 1, so nothing of the migration was written", while the snapshot differed: `+
  '.limen/jobs/2026-11-20-old-1a2b3c4d/record.json'`, `- '.limen/jobs/2026-11-20-old-1a2b3c4d/state'` (the job step
  had migrated the older folder before the commit failed).
- After the move: the same command → exit 0, 1 test, 1 pass.
- AC-1: `node --test test/cli/migrate.test.ts test/project/coverage-rule.test.ts test/cli/ticket.test.ts` → exit 0,
  96 tests, 96 pass, 0 fail (45.0 s).
- AC-2: `node --test test/spec/ticket-migration.test.ts test/spec/front-matter.test.ts
  test/u1-ticket-diagnostics.test.ts` → exit 0, 71 tests, 71 pass, 0 fail.
- `node --test test/runtime/hold-step.test.ts test/runtime/owner-step.test.ts test/structure.test.ts
  test/registry.test.ts test/help.test.ts test/final-line.test.ts` → exit 0, 193 tests, 193 pass (importers of
  `src/job/migration.ts`, the structure and registry scans); `node --test test/runtime/reap.test.ts` → exit 0, 14
  tests, 14 pass (another importer); `node --test test/project/owner-files.test.ts` → exit 0, 6 tests, 6 pass.
- `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings .` → exit 0, 397 files; `node adrian-rebuild/tools/check.mjs` → exit 0,
  "0 errors".

## Fails before

The main session's run (AC-3) after review round 1's fixes, after the gate (AC-4: `node adrian-rebuild/tools/gate.mjs
--out node_modules/.rebuild-review/R-140.gate` → exit 0, 2654 tests, 2654 pass, 560.4 s, `test/cli/github.test.ts`
included in its private `TMPDIR`): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-140.fails` → exit 0: at `d730a0e` with the changed files under `test/` laid over it,
the 7 changed test files fail as one run (exit 1): 145 tests, 129 pass, 16 fail: the 15 of the run before the fixes
(below) and F1's "HOOK_REJECTED: a hook that rejects the tickets step's commit ends the run before the job steps
write, with the snapshot identical" (`test/cli/migrate.test.ts`).

Before the fixes, after the gate (2653/2653, 564.4 s): 144 tests, 129 pass, 15 fail:
- `test/spec/ticket-migration.test.ts` does not load (its module is missing at `HEAD`), counted as one failing test;
- the tickets step of `limen migrate` (`test/cli/migrate.test.ts`, 7): both dry runs, the real run's one commit with
  the trailer, the second run with nothing to do, both `MIGRATE_TICKETS_BLOCKED` refusals, and `limen ticket check` on
  the migrated tickets;
- a `planned` ticket with no front matter: `TICKET_CHECK_FAILED` of `limen ticket check` (`test/cli/ticket.test.ts`)
  and u1's fault list (`test/u1-ticket-diagnostics.test.ts`);
- the coverage rule's `migrate tickets` trailer (`test/project/coverage-rule.test.ts`), covered at `HEAD` only by the
  temporary rule (`ticket-folders`), not by a command;
- the help (`test/help.test.ts`, 4), whose generated block holds `migrate`'s new summary (Deviation 2).

`test/spec/front-matter.test.ts` is in the run with no failing test: it changed only for the escape (Change 6).

The implementer's own runs, after the tests were written and before any change under `src/`:

- `node --test test/spec/ticket-migration.test.ts` → exit 1: the file does not load, `ERR_MODULE_NOT_FOUND`
  `file:///…/src/spec/ticket-migration.ts`; 1 test (the file), 1 fail.
- `node --test test/project/coverage-rule.test.ts test/u1-ticket-diagnostics.test.ts` → 30 tests, 28 pass, 2 fail:
  "a commit whose trailer names migrate tickets and that changes only ticket files of the four lanes is covered by its
  command" (`+ 'ticket-folders'`, `- 'command'`: the temporary rule covered it, no command did), and u1's fault list,
  which lacks `error ticket.no-front-matter spec/features/planned/F787-bare/ticket.md:1`. The second coverage test
  passes at the old code too (it guards the predicate against a wider set of paths).
- `node --test --test-name-pattern="tickets step|MIGRATE_TICKETS_BLOCKED|ticket line it cannot convert|ticket check
  passes every ticket" test/cli/migrate.test.ts` → 6 tests, 6 fail: both dry runs print no ticket line (`[]`) and the
  first names no `next`; the second run's report has no `tickets:` line; both `MIGRATE_TICKETS_BLOCKED` runs exit 0
  with `{ class: 'ok', code: null, next: null }`; `limen ticket check older` exits 1 with "fix the tickets listed
  above", since the unmigrated tickets fail it.
- `node --test --test-name-pattern="commits the changed ticket files" test/cli/migrate.test.ts` → 1 test, 1 fail:
  HEAD stays the fixture's "tickets in older shapes" commit, with the planned ticket and the BOM, CRLF and quotes as
  committed.
- `node --test --test-name-pattern="planned ticket with no front matter" test/cli/ticket.test.ts` → 1 test, 1 fail:
  `limen ticket check bare` exits 0 with `{ class: 'ok', code: null, next: null }`.

## Deviations from the ticket

1. The escape of Change 6 is spelled `\u{FEFF}`, the code-point form of the four-digit escape (a backslash, `u`,
   `FEFF`); the string is the same. The session's edit and write tools turn a four-digit escape (backslash, `u`, four
   hex digits) in their text into the character itself (observed here: each such escape of U+FEFF and U+FFFD that was
   written became the literal character, while `\u{FEFF}` stayed text), which is also how the literal reached R-061's
   code. AC-7 holds; the BOM is visible in a diff.
2. The registry summary of `migrate` (and with it the generated help block of `docs/commands.md` and
   `test/help.test.ts`) names the tickets, so the help line describes what the command does (T-19). Not named in the
   ticket.
3. `docs/seat/README.md` → the owner channel's rule list names the `migrate` trailer, since Change 3 changes the rule
   it describes. Not named in the ticket.
4. Two unconvertible cases beyond the parser's refusals, both against data loss (z. 29, T-28 (3)): a ticket file that
   is a symbolic link (its blob is the link's target, which the step would rewrite), and a ticket the step would change
   that holds U+FFFD (the blob is read as UTF-8, so a byte that is not UTF-8 reads as U+FFFD and would be written back
   as it). A ticket that needs no change is not read for either.
5. "A ticket file that differs from HEAD in the checkout" is read as every ticket file of the lanes that `git status`
   lists: changed, staged, deleted, or untracked (an untracked `limen ticket new` draft included), so after a run every
   ticket of the checkout is HEAD's and migrated. The dry run lists them, with `next` null while any ticket stops the
   run.
6. The run checks HEAD and the ticket files again right before its commit (`STATE_CHANGED`, `next` `limen migrate`), as
   T-38 (2) asks; the compare-and-swap still guards HEAD after that.
7. In a folder that is no Git repository (a workspace) the step does nothing and says so in one report line, rather
   than print nothing (T-01).
8. The test that a planned ticket with no front matter fails `ticket check` is in `test/cli/ticket.test.ts` (T-29:
   the command's file) and in u1's fixture, not in the two files item 8's sentence names.
9. Supporting changes outside the named files: `src/project/git.ts` (`treeFiles`, `firstCommitDay`),
   `src/commands/migrate.ts` (comment), `src/registry.ts`.
10. Round 1: beyond F1's words, `docs/commands.md` says that after a `CHECKOUT_BEHIND` of the tickets commit and git's
    two commands, `limen migrate` migrates the job folders, since with the new order that failure ends the run before
    them (Open point 3 (a)). No code change beyond F1 and F2.

## Open points

1. An `active` ticket with no front matter is neither changed nor named by the step, since the ticket names `planned`
   alone; `limen ticket check` reports it as `ticket.no-front-matter` as before (an error since R-061).
2. For the main session and the reviewer: a four-digit escape (backslash, `u`, four hex digits) in a text given to the
   edit or write tool becomes the character; write the code-point form `\u{…}`, and `git grep -n -P '\x{FEFF}'` (or the
   code point concerned) finds such a literal. The ticket's own Change 6 and problem text held a literal U+FEFF where the
   escape was meant; the main session rewrote both as `\u{FEFF}` (`ticket.md` → Decision 3).
3. Settled for the migration by F1 (round 1): the tickets step's `HOOK_REJECTED` and `STATE_CHANGED` now come before
   the job steps' first write, so their "nothing … was written" and "wrote nothing" hold. What remains: (a) a
   `CHECKOUT_BEHIND` after the commit moved the branch ends the run before the job steps, with `next` null as before;
   its message gives git's two commands and does not name the job folders, which a run of `limen migrate` after them
   migrates (`docs/commands.md` says so, and while a folder of the older form stays, every command that reads jobs
   exits 4 naming `limen migrate --dry-run`); (b) `stateChanged`'s "wrote nothing" for land's close after its merge is unchanged (outside this
   ticket).
4. Content faults are not the step's: an unquoted value that is no real date, or a `touches` item that is no place id,
   converts as a shape and fails `limen ticket check` as before.
5. `opened:` is the committer's own day (`--date=short`, the commit's zone), not the seat's local day.
6. The plan reads one blob per tracked ticket (one `git cat-file` each); for the author's 199 tickets that is about
   200 short git calls.

## Unmeasured

- The seat projects' ticket shapes (Risk 1): visible only in `## Deployment` 6.2's dry run; no `## Measurement` metric
  (M-NN) covers it.
- The owner channel publishing the migration's commit on the seat: covered here by the coverage rule's tests; no M-NN.
