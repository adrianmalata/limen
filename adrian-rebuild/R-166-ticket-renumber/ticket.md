<!-- PL: Ticket R-166 (A-045, D-224): `limen ticket renumber <FNNN> <FMMM>` przenosi zaplanowany ticket na `main` na
wolny numer jednym pokrytym commitem (nazwa folderu, numer w tytule, numer w Checku ticketu survey, tablica), a odmowa
duplikatu numeru w `ticket check`, `ticket commit` i landzie wskazuje tę komendę albo, gdy kopia na `main` nie jest
zaplanowana, `limen continue` joba. Stan: napisany 5.12 przez `limen-rebuild-82` z inwentarza
`evidence/inventories/R-066.md` (§1.5, §7 część 4, punkt otwarty 12) i D-224; zależy tylko od R-065 (zrobiony). -->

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

## Change

1. `limen ticket renumber <FNNN> <FMMM>` (`src/registry.ts`, group `ticket`, kind irreversible; `src/spec/ticket-moves.ts`
   beside `ticket start`, as an operation of T-38 under the lanes' lock):
   - takes a ticket in `planned/` on `main`; refuses a ticket in `active/` (a job finds its ticket by the folder's name,
     `src/job/criteria.ts:4-5`), in `done/` or `dropped/` (history), a number no ticket has, a `FMMM` not of the form
     `F` and digits, and a `FMMM` that any lane or the archive register already uses (`takenElsewhere`), each with
     the reason and `next` (T-02); `FNNN` equal to `FMMM` has nothing to do (exit 0);
   - moves the folder to `spec/features/planned/FMMM-<slug>/`, rewrites `FNNN` to `FMMM` in its title line and in any
     Check of its Acceptance that names `FNNN-` (R-157's survey Check), and writes the board, in one commit with the
     subject `Renumber FNNN to FMMM: <title>` and the trailer `Limen-Command: ticket renumber FNNN FMMM`, which the
     coverage rule covers for exactly those paths (`src/project/coverage-rule.ts`);
   - prints `FNNN is now FMMM: spec/features/planned/FMMM-<slug>/` (the session's words, listed at gate 5.6); in a
     workspace without Git it moves in place, as the other moves do.
2. The duplicate refusal (`src/spec/ticket-check.ts:216-241`), in `ticket check`, `ticket commit` and land: its `fix`
   names `limen ticket renumber <FNNN> <the next free number>` when one of the two tickets with that number is a planned
   ticket on `main` (that one moves, and the other keeps its number); otherwise, for a ticket a job's branch adds,
   `limen continue <job> "Move FNNN to <the next free number>: its folder name and its title line"`.
3. Tests, the failing ones first (T-29): in `test/cli/ticket.test.ts` the renumber of a planned ticket (folder, title
   line, survey Check, board, trailer covered), each refusal, the no-op; in `test/cli/land-refusals.test.ts` the
   duplicate's two `fix` lines; `test/registry.test.ts` and `test/help.test.ts` as their checks need.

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
