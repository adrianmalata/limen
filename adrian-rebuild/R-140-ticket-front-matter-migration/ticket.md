<!-- PL: Ticket R-140 (A-048, T-12, D-198): migracja istniejących ticketów do wąskiej formy front matter, którą od
R-061 czyta rdzeniowy moduł `src/spec/`. Nowy krok `limen migrate` (z `--dry-run`) przepisuje tylko pliki ticketów:
dodaje front matter z `opened` w `planned`, usuwa BOM i CR, zdejmuje cudzysłowy i zamienia listy inline na blokowe;
kształty, których nie umie bezpiecznie zamienić, wymienia i wtedy niczego nie pisze. Zmiany commituje z trailerem
`Limen-Command: migrate tickets`, który reguła pokrycia przyjmuje. Kontrakt front matter przechodzi z Picture do
tekstu rdzenia. Stan: napisany 3.12 przez `limen-rebuild-74`; zrobiony w nocy 3–4.12 (miejsca faktów odświeżone
po R-062, Decyzja 2; poprawki po rundzie 1 recenzji, Decyzja 3: commit ticketów przed zapisem folderów jobów),
zamknięty. -->

# R-140 Existing tickets reach the narrow form: the front-matter migration and the core ticket contract

## Problem

D-198 (settled by the session under D-183 while writing R-061's `ticket.md`), quoted: "R-140 (M, `delegated`,
`night`, `Mig. yes`, after R-061, stage 6) brings existing tickets to the narrow form as a step of `limen migrate` with
`--dry-run` (D-057 (1)) that rewrites only ticket files and commits them with its own `Limen-Command: migrate …`
trailer (D-182 (2)): front matter in `planned` (with `opened`), BOM, CR, quoted values and other shapes the reader
refuses or does not read, each reported by the dry run; it also moves the ticket front-matter contract from
`templates/picture/CONTRACT.md` into core text and drops the core template's pointer to `limen picture build
--strict` (`templates/spec/features/_template/ticket.md:7`). Step 6.2 names R-140."

R-061 `ticket.md` → Decisions 4 and 5: "Front matter stays required only in `active` here; R-140 extends it to
`planned` with the migration that writes it, and done and dropped tickets stay valid without it (history; z. 10)";
"R-140's migration is a step of `limen migrate` with `--dry-run` that rewrites only ticket files and commits them with
its own `Limen-Command: migrate …` trailer". R-061 Risk: "A ticket on the seat in a form the narrow parser refuses
fails `limen ticket check` once a branch changes it, and a close of it refuses, until step 6.2's migration runs".
R-061 review note 9 (`plan.md` → `## Tickets` → notes → R-140, D-092): `src/spec/front-matter.ts` (line 39 at R-061),
`test/spec/front-matter.test.ts` (84) and `test/cli/ticket.test.ts` (243) hold a literal U+FEFF where the old code wrote
the escape of U+FEFF (`\u{FEFF}`), invisible in a diff; R-140 writes the escape.

Facts at `3cb3e0a` (gathered by the main session, D-161 (b); the corpus from `evidence/inventories/R-061.md` §6):
1. The narrow parser (`src/spec/front-matter.ts`, 207 lines) refuses a BOM, a CR, a duplicate key, a value that
   starts with a quote, `[` or `{`, a comment line, other indentation, an unclosed fence and a key outside `touches`,
   `opened`, `landed`, `needs-adam`, `needs-adam-on`, `wrong`, `wrong-on` (R-061 Change 2); one writer renders a front
   matter from a record.
2. `src/spec/tickets.ts:167-169`: only an `active` ticket without front matter is an error (`ticket.no-front-matter`).
3. `limen migrate` (`src/job/migration.ts`, 865 lines at `1137dc4`; `migrateProjectAt`, `:183-187`;
   `migrateProject`, `:195-228`) refuses while a job runs (`MIGRATE_JOBS_RUNNING`, `jobsRunning`, `:169-176`), plans
   the same steps with `--dry-run` and writes nothing then, and a second run has nothing to do; it writes only
   `.limen/` today; its report is text lines (`reportLines`, `:778`), which since R-062 end with the owner settings the
   copy lacks (`settingLines`, read before the first write beside `ownerDrift`). Tests: `test/cli/migrate.test.ts`.
4. The coverage rule (`src/project/coverage-rule.ts`): rule (2) covers a commit with exactly one `Limen-Command:`
   trailer naming a command of `COMMANDS` (`:59-62`: `land` and `ticket done`, both `isClosePath`) when every path it
   changes is one that command may change (`coveredByTrailer`, `:381-390`); `commandTrailer` builds the trailer
   (`:68-70`). The temporary rule of D-182 (1) (`coveredUntilTicketCommit`, `:396-398`) also covers ticket-only
   commits until R-065.
5. The close commits through a temporary index from `HEAD`, the hooks `git commit -m` runs, a compare-and-swap of the
   branch and the checkout following (`commitClose` and `closingCommit`, `src/spec/lanes.ts:472-540`).
6. The author's 199 tickets at `rebuild-base` hold no BOM, CR, quoted value, inline list or comment; 116 have no front
   matter (113 done, 2 dropped, 1 planned); the seat's projects are not visible here, so step 6.2's dry run shows their
   shapes (`evidence/inventories/R-061.md` §6).
7. `templates/spec/features/_template/ticket.md:7` tells a hand copy that "an unedited date fails `limen picture build
   --strict`" and points to "the picture contract, `templates/picture/CONTRACT.md`"; that contract's `## Ticket front
   matter` (`templates/picture/CONTRACT.md:50-66`) holds the only text of the ticket keys and their rules.

Rules: T-12 (1) (narrow formats with a refusal outside them), T-28 (3) (a migration is a command of kind `change`,
marked irreversible, with a dry run; a second run has nothing to do), T-01, T-25 (1) (one module per policy), A-048,
z. 10 (history stays as it is), z. 29.

## Change

1. A tickets step of `limen migrate`, in a module of its own, `src/spec/ticket-migration.ts` (not in
   `src/job/migration.ts`; a basename no other file has, D-189), run by `migrateProject` after the job steps, over every
   tracked `ticket.md` of the four lanes:
   - a `planned` ticket with no front matter gets one, written by the narrow writer, with `opened:` the committer date
     (`YYYY-MM-DD`) of the oldest commit that touched the file at its path; `done` and `dropped` tickets without one
     stay as they are (R-061 Decision 4);
   - a BOM at the start is dropped, and every CRLF or CR becomes LF in the whole file;
   - a value in matching single or double quotes with no escape and no quote of its kind inside, whose unquoted text
     the narrow parser reads as the same string, is unquoted;
   - an inline list `[a, b]` of such plain items becomes a block list;
   - any other shape the narrow parser refuses (duplicate key, unknown key, comment line, other indentation, unclosed
     fence, an escape in a quoted value) is unconvertible.
   The dry run lists each ticket it would change with each change, and each unconvertible ticket with its line and a
   `fix:`. A real run with any unconvertible ticket, or with a ticket file that differs from `HEAD` in the checkout,
   refuses before it writes anything (a code of its own, exit 1, naming each), so no project is half migrated (T-01).
2. The real run makes one commit of the changed ticket files alone, with the subject `Migrate tickets to the narrow
   front matter` and the one trailer `Limen-Command: migrate tickets`, through the close's way of committing (fact 5:
   a temporary index from `HEAD`, the hooks, compare-and-swap, the checkout following), shared, not copied (T-25 (1)).
   With nothing to change it makes no commit; a second run has nothing to do.
3. `src/project/coverage-rule.ts`: `COMMANDS` gets `migrate` with a predicate that takes only a `ticket.md` of the four
   lanes, so rule (2) covers the migration's commit and no other path.
4. `src/spec/tickets.ts`: a `planned` ticket with no front matter is `ticket.no-front-matter` (error), as an `active`
   one; `done` and `dropped` are unchanged.
5. The ticket front-matter contract moves to core text: a section `Ticket front matter` in `docs/jobs.md` (the keys,
   the grammar of fact 1, which lanes need it, `limen ticket check` as the check, the migration); `templates/picture/
   CONTRACT.md` → `## Ticket front matter` keeps only what Picture adds (`touches:` against the map) and points to it;
   `templates/spec/features/_template/ticket.md:7` names `limen ticket check` and that section instead of `limen
   picture build --strict` and Picture's contract.
6. The literal U+FEFF of `src/spec/front-matter.ts`, `test/spec/front-matter.test.ts` and `test/cli/ticket.test.ts`
   becomes the escape `\u{FEFF}` (note 9).
7. `docs/commands.md` → `limen migrate`: the tickets step, its refusal and its commit.
8. Tests first, failing at `3cb3e0a` (T-28 (4)), on a fixture project with tracked tickets, in
   `test/spec/ticket-migration.test.ts` (created) and `test/cli/migrate.test.ts`: the dry run names each change of item 1 and writes nothing; the real run makes one
   commit whose paths are only the changed `ticket.md` files, with the trailer, and the coverage rule covers it; a
   second run makes no commit and exits 0; an unconvertible ticket and a ticket changed in the checkout each refuse with
   nothing written; `limen ticket check` passes every migrated ticket; a `planned` ticket without front matter fails
   `ticket check` with `ticket.no-front-matter`; `test/project/coverage-rule.test.ts`: `migrate tickets` covers a
   ticket file and not `spec/build.md` or a file outside `spec/features/`.

## Out of scope

- Typed `## Acceptance` and its migration: R-063. `milestone:` and the generated board: R-066. `needs-adam`'s cut:
  R-075. Picture's map grammar and `touches:` in Picture's docs: R-080.
- Front matter in `done` and `dropped` tickets (history, R-061 Decision 4).
- The title forms of fact 6's corpus (`# FNNN-slug · …`): R-065's title rule.
- `plan.md` → `## Deployment` 6.2's text (the main session's, at the commit).

## Acceptance

- AC-1: `node --test test/cli/migrate.test.ts test/project/coverage-rule.test.ts test/cli/ticket.test.ts` → exit 0.
- AC-2: `node --test test/spec/ticket-migration.test.ts test/spec/front-matter.test.ts test/u1-ticket-diagnostics.test.ts`
  → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-140.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-140.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'picture build' -- templates/spec/features/_template/ticket.md` → exit 1 (exit 0 at
  `3cb3e0a`).
- AC-7: `git grep -n -P '\x{FEFF}' -- src/spec/front-matter.ts test/spec/front-matter.test.ts test/cli/ticket.test.ts`
  → exit 1.
- AC-8 (judgment): the step writes only tracked `ticket.md` files and makes at most one commit, covered by rule (2)
  alone; no `done` or `dropped` ticket gains front matter; an unconvertible shape or a changed ticket file stops the run
  before any write.

## Migration

This ticket is the migration of step 6.2: after a0.6.0's deployment, in each project, `limen migrate --dry-run`
(read: each change and each unconvertible ticket), then `limen migrate`; an unconvertible ticket is fixed by a ticket
commit first. Its fixture test is item 8. The commit is irreversible in the sense of T-28 (3): `git revert` of it brings
the old files back, and the readers then refuse a `planned` ticket without front matter again.

## Risk

- A seat ticket in a shape no fixture has shows only in step 6.2's dry run; the real run refuses rather than guesses.
- `opened:` from git is the date the file reached its path, which for a ticket moved back to `planned` is the move's
  date.
- A hook of the project that changes the index during the commit changes what is committed, as for the close (fact 5).

## Rollback

`git revert $(git log --format=%H --grep='^R-140:' adrian-rebuild --)`; in a project, `git revert` of the commit with
the trailer `Limen-Command: migrate tickets`, which the owner channel then publishes only by hand (an uncovered commit).

## Decisions

- Decision 1 (2026-12-03, settled by the main session under D-183 when writing the ticket; D-186's test: technical, no
  answer turns on what only Adrian knows or values; he may overturn it): a real run with any unconvertible ticket
  writes nothing, rather than migrating the rest and naming the leftovers, so a project is never half migrated and the
  dry run already shows what to fix; the dated `opened:` comes from git, not from today, so a migrated ticket keeps the
  age it has; the step lives in `src/spec/`, since `src/job/migration.ts` is the job folders' module (858 lines).
- Decision 2 (2026-12-04, in the night, at `1137dc4`, protocol step 2, settled by the session under D-183 and D-186):
  the facts are `1137dc4`'s. Of the files the ticket names, only `src/job/migration.ts`, `test/cli/migrate.test.ts`,
  `docs/jobs.md` and `docs/commands.md` changed after `3cb3e0a`, all by R-062 (the migrate report's owner-setting
  lines); fact 3's places are rewritten, the rest hold. AC-6's grep at `1137dc4` finds line 7 of the template and
  AC-7's the three literal U+FEFF lines, each one the ticket changes. The tickets step's lines join the report after
  R-062's setting lines, and its tests keep R-062's migrate tests green.
- Decision 3 (2026-12-04, in the night, review round 1: `PASS` with four notes and one T-30 remark, `review.md`;
  settled by the session under D-183 and D-186). The implementer's deviations 1–9 are accepted (the escape written in
  its code-point form `\u{FEFF}`, since the session's edit tools turn the four-digit form into the character, which
  Problem and Change 6 above now spell the same way; `migrate`'s help summary; the owner channel's rule list in
  `docs/seat/README.md`; a symbolic link and a ticket holding U+FFFD unconvertible; every ticket file `git status`
  lists stops the run; the re-check before the commit; one report line in a folder with no Git; the planned-ticket
  test in `test/cli/ticket.test.ts` and u1; `src/project/git.ts`'s two helpers). Notes 2 (any argument after
  `migrate` in the trailer, as `land` and `ticket done`), 3 (no lock, the re-check and the compare-and-swap guarding
  as for the close) and 4 (a new module's tests fail at `HEAD` by its absence; the CLI tests fail each for its own
  reason) need no change. The fixes:
  - F1 (note 1): the tickets step's failure messages are true when they say nothing was written: its commit runs
    before the first write of the job steps (its plan, its refusal and its re-check stay before it), so a refused hook
    or a changed fact in its commit leaves the run with nothing written; the report's order of lines does not change.
    This replaces Change 1's "after the job steps".
  - F2 (T-30): the module header of `src/spec/ticket-migration.ts` names "R-140 Decision 1", not a bare "Decision 1".
- Review round 2 (2026-12-04, in the night): `PASS` with two notes (`review.md`): the stale sentence of `outcome.md`
  fixed by the main session (D-053 (2)); a `CHECKOUT_BEHIND` after the tickets commit, which ends the run before the
  job folders migrate, needs no change (`outcome.md` → Open point 3 (a)).
