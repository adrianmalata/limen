<!-- PL: Ticket R-166 (A-045, D-224): `limen ticket renumber <FNNN> <FMMM>` przenosi zaplanowany ticket na `main` na
wolny numer jednym pokrytym commitem (nazwa folderu, numer w tytule, numer w Checku ticketu survey, tablica), a odmowa
duplikatu numeru w `ticket check`, `ticket commit` i landzie wskazuje tę komendę albo, gdy kopia na `main` nie jest
zaplanowana, `limen continue` joba. Stan: napisany 5.12 przez `limen-rebuild-82` z inwentarza
`evidence/inventories/R-066.md` (§1.5, §7 część 4, punkt otwarty 12) i D-224; zależy tylko od R-065 (zrobiony). 6.12
`limen-rebuild-83` dopisał miejsca faktów przy `19786246` i decyzje (5)–(11) i zamknął ticket (dwie rundy recenzji, PASS). -->

# R-166 `limen ticket renumber` moves a ticket to a free number

## Problem

Sources (`evidence/inventories/R-066.md` §1.5 and §7 part 4, read-only at `5756e053`; unchanged at `616b2591`):
- A-045 (Decision: fix): "A number collision makes land refuse with `limen ticket renumber <FNNN> <new>` (script; the
  coordinator picks the number)." A-018's decision keeps "the collision check at land and `limen ticket renumber` ... as
  a safety net".
- D-224 (5), Adrian 2026-12-05: "R-166 (S, `pair`, after R-065, which is `pair`, D-011): `limen ticket renumber`".
  D-224 (6): the sheet's settled points stand: "`limen ticket renumber <FNNN> <nowy>`: forma z A-045, a numer wybiera
  koordynator; odmowa landu przy kolizji numeru wskazuje tę komendę".
- Today no `renumber` exists; `duplicateTicketErrors` (`src/spec/ticket-check.ts:216-241`) refuses an added ticket whose
  number another ticket at the branch or the archive uses, with `fix: move this ticket to a free F number (limen ticket
  new picks one)`; after R-156 a coordinator cannot move a folder by a hand commit on `main`. A ticket's number stands
  in its folder name `FNNN-slug` and its title line `# FNNN · <title>` (`src/spec/ticket-folders.ts:93-94`), and,
  after R-157, in a survey ticket's Check `test -s spec/features/*/FNNN-*/notes.md`.
- Places at `19786246` (the facts above hold): `duplicateTicketErrors` is `src/spec/ticket-check.ts:252-276`, called
  from `landTicketCheck` (`:162`), which `limen ticket check` (`:139`) and land (`src/job/landing.ts:832`, with the
  job's held tip as the branch and `HEAD` as the target) run. It reads the other tickets from the branch's tree alone
  (`ls-tree … branch`), so a planned ticket `main` added after the job's base is not seen, and one that existed at the
  base stays in the branch's tree after `main` moves it. `limen ticket commit` has its own refusal of two open folders
  of one number in the checkout (`src/spec/ticket-moves.ts:499`). The next free number is `highestTaken` + 1
  (`src/spec/series.ts:107`: folders, archive rows, local `limen/*` branches, job ids and labels), under the plant's
  ticket-number lock (`withNextTicketCode`, `:31`). A command that moves `main` names itself in `MAIN_MOVERS`
  (`src/config.ts:347-358`) for the hook on `main` (R-156); `adrian-rebuild/tools/seat-check.mjs:639` cites
  `src/config.ts:429`, the `XDG_RUNTIME_DIR` key below that list. A ticket positional shows as `<FNNN>` in usage
  (`positionalTerm`, `src/parser.ts:160-169`).

## Change

1. `limen ticket renumber <FNNN> <FMMM>` (`src/registry.ts`, group `ticket`, kind irreversible; `src/spec/ticket-moves.ts`
   beside `ticket start`, as an operation of T-38 under the lanes' lock):
   - takes a ticket in `planned/` on `main`; refuses a ticket in `active/` (a job finds its ticket by the folder's name,
     `src/job/criteria.ts:4-5`), in `done/` or `dropped/` (history), a number no ticket has, a `FMMM` not of the form
     `F` and digits, and a `FMMM` that any lane or the archive register already uses (`takenElsewhere`), each with
     the reason and `next` (T-02); `FNNN` equal to `FMMM` has nothing to do (exit 0); the codes and the lock as in
     Decisions (5)–(7);
   - moves the folder to `spec/features/planned/FMMM-<slug>/`, rewrites `FNNN` to `FMMM` in its title line and in any
     Check of its Acceptance that names `FNNN-` (R-157's survey Check), and writes the board, in one commit with the
     subject `Renumber FNNN to FMMM: <title>` and the trailer `Limen-Command: ticket renumber FNNN FMMM`, which the
     coverage rule covers for exactly those paths (`src/project/coverage-rule.ts`);
   - prints `FNNN is now FMMM: spec/features/planned/FMMM-<slug>/` (the session's words, listed at gate 5.6); in a
     workspace without Git it moves in place, as the other moves do.
2. The duplicate refusal (`src/spec/ticket-check.ts:216-241`), in `ticket check`, `ticket commit` and land: its `fix`
   names `limen ticket renumber <FNNN> <the next free number>` when one of the two tickets with that number is a planned
   ticket on `main` (that one moves, and the other keeps its number); otherwise, for a ticket a job's branch adds,
   `limen continue <job> "Move FNNN to <the next free number>: its folder name and its title line"`. The other tickets
   are those of the merge, Decision (8). `ticket commit`'s own refusal (`src/spec/ticket-moves.ts:499`) names the free
   number in place of "(limen ticket new picks one)" (Decision (9)).
3. Tests, the failing ones first (T-29): in `test/cli/ticket.test.ts` the renumber of a planned ticket (folder, title
   line, survey Check, board, trailer covered), each refusal, the no-op; in `test/cli/land-refusals.test.ts` the
   duplicate's two `fix` lines; `test/project/coverage-rule.test.ts`, `test/project/main-guard.test.ts` (the renumber
   passes the hook on `main`), `test/registry.test.ts` and `test/help.test.ts` as their checks need.
4. `src/config.ts`: `ticket renumber` in `MAIN_MOVERS`; `adrian-rebuild/tools/seat-check.mjs`: the citation of the
   `XDG_RUNTIME_DIR` key follows its line, with the file's Polish summary (D-222 (3), D-226). `src/parser.ts`: a ticket
   positional with `shown` shows it, so the usage reads `limen ticket renumber <FNNN> <FMMM>`. `docs/commands.md`: the
   registry's sections regenerated, and one sentence on `ticket renumber` beside `ticket start` and `drop`.

## Out of scope

- Renumbering an active, done or dropped ticket, and a ticket on a job's branch (the job moves its own, point 2).
- Other tickets' text that mentions `FNNN` in prose: not rewritten (no reader depends on it).

## Acceptance

- AC-1: `node --test test/cli/ticket.test.ts test/cli/land-refusals.test.ts test/project/coverage-rule.test.ts
  test/registry.test.ts test/help.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-166.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-166.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n 'limen ticket new picks one' -- src/spec/ticket-check.ts` → exit 1 (exit 0 at `616b2591`).
- AC-6 (judgment): every refusal comes before any write; the commit changes only the moved folder and the board, and
  the coverage rule covers it and nothing more.

## Migration

None: a new command; the duplicate refusal's `fix` line changes its words only.

## Risk

- A planned ticket's number changes under a person who knew it by number; the commit's subject and the success line
  name both numbers.

## Rollback

`git revert $(git log --format=%H --grep='^R-166:' adrian-rebuild --)`; a renumbered ticket keeps its new number.

## Decisions

- 2026-12-05 (1) D-224 (5), Adrian (about 18:05, "zgodnie z rekomendacjami", the variants sheet of R-066:
  `/tmp/claude-1000/s/128902914658/scratchpad/inv/R-066-sheet.md`): R-166 (S, `pair`, after R-065) is `limen ticket
  renumber`.
- 2026-12-05 (2) D-224 (6), settled by the sources as the sheet listed them (D-183): the form `limen ticket renumber
  <FNNN> <new>` of A-045; the coordinator picks the number; land's collision refusal names the command; the words are
  the session's, listed at gate 5.6.
- 2026-12-05 (3) Settled by `limen-rebuild-82` under D-183 (engineering, inventory open point 12, Adrian's to
  overturn): the command moves only a planned ticket on `main`, since an active one is linked to its job by the folder's
  name and a done or dropped one is history; a collision with a job branch's added ticket moves `main`'s planned copy
  when there is one, else the job moves its own by `limen continue`, so no command commits on a job's branch.
- 2026-12-05 (4) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-06 (5) Settled by `limen-rebuild-83` under D-183 (engineering; Adrian's to overturn): two new codes, each
  refused before any write: `TICKET_STARTED`, a ticket of that number in `active/` and none in `planned/` ("a job
  finds its ticket by the folder's name; only a planned ticket takes a new number", `next` null); `NUMBER_TAKEN`, a
  `FMMM` that a folder, an archive row, a local `limen/*` branch or a job id or label names (the sources of
  `highestTaken`, so `ticket new` never hands out a number a renumber took, nor the reverse), naming where, with `next`
  `limen ticket renumber FNNN <the next free number>`. Two planned folders of `FNNN` refuse `TICKET_CHECK_FAILED`,
  naming both, since the number names no one ticket. A planned and an active folder of `FNNN` move the planned one, so
  the command mends the collision that Change 2 sends it.
- 2026-12-06 (6) Settled under D-183: the operation holds the lanes' lock, as start and drop do, and in a Git repository
  its apply takes the plant's ticket-number lock too (Decision (11) 5; lanes first, the order no other command
  reverses), reading the taken numbers again there; a number taken since validate ends it in `STATE_CHANGED` before
  its commit (T-38 (2)).
- 2026-12-06 (7) Settled under D-183: a run again, where `FNNN` has no folder, a folder of `FMMM` exists and HEAD's
  history holds a commit with the trailer `Limen-Command: ticket renumber FNNN FMMM`, says `FNNN is FMMM already:
  <folder>` and exits 0 (the registry's irreversible rule: a run again changes nothing); without that commit it is
  `NO_TICKET`.
- 2026-12-06 (8) Settled under D-183: the duplicate check reads the other tickets of the merge, `main`'s tickets
  without those the branch deletes or moves away, and the ones the branch adds, changes or moves in, not the branch's
  tree alone (Problem, places at `19786246`): otherwise a planned ticket `main` added after the job's base is missed,
  and the renumber of one that existed at the base would leave the refusal in place, since the branch's tree keeps the
  old folder. The archive register stays a source. The `renumber` fix applies when the other ticket is in `main`'s
  `planned/`; any other (in `main`'s `active/` or a closed lane, the archive, or a second ticket the branch adds) gets
  the job's `limen continue`. The next free number counts the branch's tickets too.
- 2026-12-06 (9) Settled under D-183: `ticket commit`'s refusal of two open folders of one number in the checkout
  names the free number but not `renumber`, since an uncommitted folder refuses the renumber (`TICKETS_UNCOMMITTED`,
  whose `next` is `ticket commit`), which would send the two refusals to each other. The reader's warning
  `ticket.duplicate-id` (`src/spec/tickets.ts:186`) stays as it is.
- 2026-12-06 (10) Settled by `limen-rebuild-83` under D-183 while implementing (`pair`): `ticket commit`'s refusal of
  Decision (9) had no test, so one is added in `test/cli/ticket.test.ts`; the renumber's pass through the hook on
  `main` joins the coordinator test of `test/project/main-guard.test.ts` (Change 3), since `MAIN_MOVERS` alone is what
  the hook reads; the success line adds the commit and "the board regenerated", as start's and drop's do.
- 2026-12-06 (11) Review round 1 (PASS, `review.md`), the findings to fix, by the main session (`pair`): (1) the
  success line names each old folder that stayed (`stayedLine`, as start and drop), and the plan counts only folders of
  the number that hold a `ticket.md`, so a run again after such a stay says `FNNN is FMMM already`; (2) tests of the
  renumber's `TICKET_CHECK_FAILED` (two planned folders) and `TICKETS_UNCOMMITTED`; (3) a race test of Decision (6) in
  `test/operation.test.ts` (a number a branch takes between validate and apply ends in `STATE_CHANGED`) and a test of
  Decision (8) (`limen ticket check` of a branch passes once `main` renumbered its planned ticket that existed at the
  branch's base); (4) several colliding tickets of one branch get successive free numbers; (5) Decision (6)'s lock is a
  Git repository's: a workspace with no Git has no plant, branch or job that takes a number. Finding 6 is rejected
  (`review.md`).
