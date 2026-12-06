<!-- PL: Wynik R-166 (A-045, D-224): nowe polecenie `limen ticket renumber <FNNN> <FMMM>` przenosi zaplanowany ticket
na wolny numer jednym commitem z trailerem, który pokrywa reguła pokrycia i przepuszcza hook na `main`. Odmowa duplikatu
numeru w `ticket check` i landzie czyta tickety scalenia (nie samego drzewa gałęzi) i wskazuje renumber zaplanowanego
ticketu z `main` albo `limen continue` joba, z następnym wolnym numerem. Stan: zamknięty 6.12 przez `limen-rebuild-83`
(tryb pair, bez Adriana, D-227); recenzja: dwie rundy, PASS, poprawki rundy 1 w kodzie i testach. -->

# R-166 outcome: `limen ticket renumber` moves a ticket to a free number

## Done

1. `limen ticket renumber <FNNN> <FMMM>` (`src/registry.ts`, `src/commands/ticket.ts`, `src/spec/ticket-moves.ts`
   → `renumberOperation`, `planRenumber`, `renumberedText`, `renumberTicket`): the one planned folder of `FNNN` moves
   to `spec/features/planned/FMMM-<slug>/`, its title line and its Acceptance's Check of its own folder take `FMMM`,
   with the board, in one commit `Renumber FNNN to FMMM: <title>` with the trailer `Limen-Command: ticket renumber
   FNNN FMMM`, built by `commitOnHead` from the folder's index entries (`folderMoveEntries`, now shared with the lane
   moves in `src/spec/lanes.ts`). The operation holds the lanes' lock; its commit runs under the plant's
   ticket-number lock, where the taken numbers are read again (Decision (6)). In a workspace with no Git the folder
   moves in place and the board is written in place.
2. Refusals before any write (Decision (5)): `TICKET_STARTED` (active, no planned folder), `TICKET_CLOSED`,
   `NO_TICKET`, `TICKET_CHECK_FAILED` (two planned folders of the number), `NUMBER_TAKEN` (a folder, an archive row, a
   `limen/*` branch or a job names `FMMM`; `next` the renumber to the next free number), the board's refusals, an
   uncommitted folder and files at the destination (`moveHead`). `FNNN` equal to `FMMM` by number says `FNNN has that
   number already: <folder>`; a run again says `FNNN is FMMM already: <folder>` when HEAD's history holds the
   renumber's trailer (Decision (7)); both exit 0. After review round 1 (Decision (11)): an old folder an ignored file
   keeps is named (`kept <folder>: …`), a folder with no `ticket.md` counts as no ticket, and several collisions of
   one branch get successive free numbers.
3. `src/spec/series.ts`: `takenNumbers` (each taken number with the first place that names it, the sources of
   `highestTaken`, which now reads it) and `nextFreeCode`.
4. `src/project/coverage-rule.ts`: `ticket renumber` covers the board and the planned folders of its two numbers, only
   with exactly two arguments. `src/config.ts`: `ticket renumber` in `MAIN_MOVERS`, so the hook on `main` lets it pass.
   `src/parser.ts`: a ticket positional shows its `shown` (`<FMMM>`).
5. Change 2, `src/spec/ticket-check.ts` → `duplicateTicketErrors`: the other tickets are those of the merge (the
   target's, without those the branch deletes or moves away, with those it adds, changes or moves in) and the archive
   (Decision (8)); the fix is `limen ticket renumber <FNNN> <next>` when the target holds the other in `planned/`, else
   `limen continue <job> "Move FNNN to <next>: its folder name and its title line"`; the next free number counts the
   branch's tickets. `src/spec/ticket-moves.ts`: `ticket commit`'s refusal of two open folders names the free number
   (Decision (9)).
6. `adrian-rebuild/tools/seat-check.mjs`: the citation `src/config.ts:429` → `:430` (the `XDG_RUNTIME_DIR` key moved by
   one line), with its Polish summary (D-222 (3), D-226). `docs/commands.md`: the registry's sections regenerated and
   one sentence on `ticket renumber`.
7. Tests: 15 in `test/cli/ticket.test.ts` (the renumber with its commit, trailer, board and coverage; the survey Check;
   run again; kept files; same number; `NUMBER_TAKEN`; `TICKET_STARTED`; `TICKET_CLOSED`; `NO_TICKET`; `BAD_ARGUMENT`;
   a workspace with no Git; `ticket commit`'s refusal; after review round 1, the folder an ignored file keeps, two planned
   folders, an uncommitted folder), 4 in `test/cli/land-refusals.test.ts` (the two fix lines; after round 1, the check
   that passes once `main` renumbered, successive free numbers), 1 in `test/operation.test.ts` (round 1: a number a
   branch takes between validate and apply), 1 in `test/project/coverage-rule.test.ts`, the coordinator test of `test/project/main-guard.test.ts` extended,
   `test/registry.test.ts` (ids and the irreversible pair), `test/help.test.ts` (the general help's line).

## Proof

- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-166.gate` → exit 0 (3130/3130, tools
  745/745), on the tree after review round 1's fixes (the first run, before them: 3124/3124).

- AC-1: `node --test test/cli/ticket.test.ts test/cli/land-refusals.test.ts test/project/coverage-rule.test.ts
  test/registry.test.ts test/help.test.ts test/project/main-guard.test.ts` → exit 0 (223/223 before round 1; the gate
  runs them all after it, and `test/operation.test.ts` too).
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0; `npx tsc
  --noEmit` → exit 0.
- AC-5: `git grep -n 'limen ticket new picks one' -- src/spec/ticket-check.ts` → exit 1.

## Fails before

After review round 1: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-166.fails` →
exit 0: 229 tests, 201 pass, 28 fail at HEAD, the 6 tests round 1 added (`review.md`) and the 22 of the first run
(223 tests, 201 pass, 22 fail at HEAD, each a new or changed test of this ticket (the renumber's 11 in `test/cli/ticket.test.ts`
and `ticket commit`'s refusal there, the two fix lines of `test/cli/land-refusals.test.ts`, the coverage case, the
hook's coordinator test, the four general-help tests of `test/help.test.ts`, and the ids and irreversible checks of
`test/registry.test.ts`)); no other test failed. The docs section's test passes at HEAD, whose `docs/commands.md` the
copy holds.

## Deviations from the ticket

1. The success line is `FNNN is now FMMM: <folder> in <commit>; the board regenerated`, with the commit and the
   board's words of start and drop, beside the ticket's `FNNN is now FMMM: <folder>/` (Decision (10)); listed for gate
   5.6 with the session's other words.
2. `test/project/main-guard.test.ts` joins Change 3 (Decision (10)).

## Open points

1. For gate 5.6 (the session's words): `FNNN is now FMMM: <folder> in <commit>; the board regenerated`, `FNNN is FMMM
   already: <folder>`, `FNNN has that number already: <folder>`, the refusals of `TICKET_STARTED` and `NUMBER_TAKEN`,
   the two fix lines of the duplicate refusal, and the summary "give a planned ticket a free number, in one commit".
2. The reader's warning `ticket.duplicate-id` (`src/spec/tickets.ts`) still says "(limen ticket new picks one)"
   (Decision (9)).
3. Review round 2, finding 1: the re-read of the taken numbers under the ticket-number lock (`renumberOperation`'s
   apply) has no test that reaches it; the race test of `test/operation.test.ts` ends at the held re-read under the
   lanes' lock. A deterministic test needs a seam that holds apply between the two locks (`review.md` → Round 2).
4. The main session ran no `review-guard.mjs compare` and no `review-verdict.mjs` after review round 1 (`review.md`).

## Unmeasured

The coordinator's use of the refusal's fix on the seat (a collision at land is rare): plan.md → Measurement, M-05.
