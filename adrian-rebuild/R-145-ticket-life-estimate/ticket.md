<!-- PL: Ticket R-145 (D-204 (1), T-40): ticket ma trzymać czasy swojego życia (utworzenie, start, każda runda, każde
czekanie na właściciela, land albo drop) zapisane przez kod oraz opcjonalną estymację ustaloną przy utworzeniu, żeby
`limen forecast` (R-146) miał dane. Inwentarz pokazuje, że rekordy ticketów, jobów i pytań trzymają już prawie wszystko;
brakuje estymacji i powiązania pytania koordynatora z ticketem. Zmiana: klucz `estimate:` (`ticket new --estimate`,
niezmienny po pierwszym commicie), `limen ask --ticket FNNN` dla koordynatora, odmowa commitu ręcznie zrobionego ticketu
w `active/`. Stan: napisany 7.12, tryb delegated. -->

# R-145 Each ticket keeps the times of its life and an optional estimate fixed when it is made

## Problem

D-204 (1) (`plan.md` → Decisions, Adrian, 2026-12-03): "each ticket keeps, written by code, the times of its life
(made, started, each round, each wait for the owner, landed or dropped), in a form the job archive and the retire keep,
and an optional estimate set when the ticket is made and never changed after, so estimates can be checked against what
happened; its ticket starts with a read-only inventory of what the job records, the archive and git already keep, so it
adds only what is missing." (2): R-146's `limen forecast` computes from that history, "with percentiles and the owner's
waits apart (M-06), and the estimates' error where tickets have one". T-40's `limen stats` counts owner touchpoints per
ticket (R-076, after this ticket). T-37: machines read records with a schema through the boundary module, never a
second interface; T-25 (1): one writer per record.

Inventory at `be2402a4` (gathered by the main session, D-161 (b)):

| Time of a ticket's life | Where it is kept today | Written by |
|---|---|---|
| made | `opened:` day of the ticket's front matter (`TICKET_KEYS`, `src/spec/front-matter.ts`) | `limen ticket new` (`newTicket`, `src/spec/ticket-folders.ts`, the seat's local day); `limen migrate`'s tickets step for a planned ticket with none (`firstCommitDay`); by hand for a ticket written by hand |
| started | `started:` day | `limen ticket start` and the spawn through `startOperation` (`src/spec/ticket-moves.ts`) |
| each round | the job records of the ticket (`round`, a review's verdict, a writing job's criteria runs, each with its time), counted by `src/job/rounds.ts` across the jobs, continuations and job archive | the runner and the transition function |
| each wait for the owner | a question's `asked` and its answer's `at` (`Question`, `src/job/record.ts`): a worker's question in its job's record, whose `ticket` names the ticket's path; a coordinator's question in `.limen/questions/Q-NNN.json`, with **no ticket** | `limen ask`, `limen answer` (`src/owner/question-changes.ts`) |
| landed | `landed:` day (only in `done/`); the job record's `landed` marker with the merge's exact time; a `limen ticket done` marker holds the day only (`isDayOnly`) | the close of `limen land` and `limen ticket done` |
| dropped | `dropped:` day (only in `dropped/`) | `limen ticket drop` |
| estimate | **none** | — |

The job archive (`.limen/archive/<YYYY-MM>/`, the daily retire, `src/runtime/pruning.ts`) moves job records and never
deletes one (A-002), and a closed ticket keeps its front matter in `done/` and `dropped/`, so every time above survives
both. Git keeps each command's commit with its `Limen-Command` trailer, but trailers are no machine interface of T-37.

Missing: (1) the estimate; (2) a coordinator's question names no ticket, so its wait belongs to none. Two notes of
`## Tickets` on R-145 also stand: (3) R-065 OP 6: `limen ticket commit` of a folder made by hand in `active/` that HEAD
does not hold at all commits it there with no `started:` (`movedRefusal` compares only with a lane HEAD holds), and a
start of such a folder then refuses and names that commit (R-065 Deviation 19); (4) R-140 OP 5: the tickets step gives a
planned ticket with no front matter the `opened:` of `firstCommitDay` (`src/project/git.ts`), the committer's day in the
committer's own zone.

Rules: D-204, T-37, T-25 (1), T-38 (validate before any write), T-22 (the checks of a ticket's content run in the commands
that commit or move it), T-27 (boundary parsing), D-079 (a record refuses a field it does not know).

## Change

1. Tests first, failing at `be2402a4`:
   - `test/spec/front-matter.test.ts`: `estimate` is a ticket key; `estimate: 6h` and `estimate: 3d` read; `estimate:
     0h`, `estimate: 1.5d`, `estimate: 6 h` and `estimate: 2w` are `ticket.bad-field` at their line with a fix naming
     the form.
   - `test/cli/ticket.test.ts`: `limen ticket new --estimate 6h "<title>"` writes `estimate: 6h` in the new ticket's
     front matter; `--estimate 6` exits 2; `limen ticket commit FNNN` of a planned ticket that HEAD does not hold yet
     commits a hand-written `estimate:`; once HEAD holds the ticket, a `ticket commit` whose text adds, changes or
     removes `estimate:` refuses (exit 1) with the error `ticket.estimate-fixed` at the key's line (or line 1), which
     names the estimate HEAD holds, and writes nothing (the shared snapshot, T-38); a `ticket commit` of a folder in `active/` that HEAD does not hold refuses (exit 1),
     writes nothing and names in `next` the way through `planned/` and `limen ticket start`.
   - `test/cli/ticket.test.ts`: `limen ticket check <branch>` refuses with `TICKET_CHECK_FAILED` a branch that adds,
     changes or removes the `estimate:` of a ticket that `main` holds, listing `ticket.estimate-fixed`; a branch that
     adds a ticket with an estimate passes.
   - `test/cli/ask.test.ts`: the registered coordinator's `limen ask … --ticket F012` writes `"ticket": "F012"` in the
     question's file; a number whose ticket is not in `planned/` or `active/` refuses (exit 1) and writes nothing; a
     worker's `limen ask --ticket …` exits 2, since a job's question belongs to its job's ticket.
   - `test/job/record.test.ts`: `questionOf` reads an optional `ticket` of the ticket form and refuses any other value
     (BAD_DATA).
   - `test/spec/ticket-migration.test.ts`: each request the tickets step opens from a `needs-adam` pair holds its
     ticket's number in `ticket`.
2. `src/spec/front-matter.ts`, `src/spec/tickets.ts`: the key `estimate`, a whole number above 0 followed by `h` or
   `d` (a day is 24 hours of elapsed time), the expected time from the ticket's start to its land; the reader keeps it
   as written on `TicketRecord` and reports any other value as `ticket.bad-field`.
3. `src/spec/ticket-folders.ts`, `src/registry.ts`: `limen ticket new --estimate <n>h|<n>d` writes it into the new
   front matter; any other value is a usage error (exit 2).
4. One function decides whether a ticket's new text keeps the estimate of the text a commit already holds (absent there:
   anything passes; present: the same value must stand); `limen ticket commit` (`src/spec/ticket-moves.ts`) runs it
   against HEAD's file of the ticket's number in any lane, and the branch check of `limen ticket check` and `limen
   land` (`src/spec/ticket-check.ts`) against `main`'s; a change is the error `ticket.estimate-fixed` among the
   ticket's diagnostics, so each command refuses with the code it gives a failed check today, before any write. A
   start, a drop and a close write only their own date key, so they keep the estimate.
5. `src/spec/ticket-moves.ts`: `limen ticket commit` refuses a folder in `active/` that HEAD holds in no lane, before
   any write, with `next` naming the move to `spec/features/planned/`, `limen ticket commit` and `limen ticket start`,
   so the start stays the one way to `active/` and writes `started:` (R-065 Decisions (10) 1).
6. `src/job/record.ts`, `src/owner/question-changes.ts`, `src/commands/ask.ts`, `src/registry.ts`: a question's
   optional `ticket`, a ticket number of `TICKET_FORM`; `limen ask --ticket FNNN` for the coordinator, checked against
   the checkout's `planned/` and `active/` folders in validate; refused for a worker. `src/spec/ticket-migration.ts`:
   the request of a ticket's `needs-adam` pair holds `ticket`, the ticket's number.
7. Texts: `docs/jobs.md` (the keys list: `estimate`), `docs/commands.md` (`ask --ticket`, `ticket new --estimate`);
   the help goldens follow the registry.

## Out of scope

- `limen forecast` and any reader that turns estimates and times into a forecast: R-146.
- Owner touchpoints and questions in `limen stats`: R-076 (D-241).
- Showing the estimate or a question's ticket in `limen status`, the board or the footer (R-073's renderer).
- Exact times in the ticket's front matter: the days stay days (Decision (2)).

## Acceptance

- AC-1: `node --test test/spec/front-matter.test.ts` → exit 0.
- AC-2: `node --test test/cli/ticket.test.ts` → exit 0.
- AC-3: `node --test test/cli/ask.test.ts` → exit 0; `node --test test/job/record.test.ts` → exit 0.
- AC-4: `node --test test/spec/ticket-migration.test.ts` → exit 0; `node --test test/help.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-145.fails
  test/spec/front-matter.test.ts test/cli/ticket.test.ts test/cli/ask.test.ts test/job/record.test.ts
  test/spec/ticket-migration.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-145.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/spec/front-matter.ts src/spec/tickets.ts src/spec/ticket-folders.ts
  src/spec/ticket-moves.ts src/spec/ticket-check.ts src/spec/ticket-migration.ts src/job/record.ts
  src/owner/question-changes.ts src/commands/ask.ts src/registry.ts` → exit 0; `node adrian-rebuild/tools/check.mjs`
  → exit 0.
- AC-8 (judgment): one function decides a kept estimate and serves `ticket commit` and the branch check; a refusal of
  a fixed estimate, of a hand-made active folder and of an `ask --ticket` writes nothing; no time a record already keeps
  is written a second time.

## Migration

None: `estimate` is an optional key and a question's `ticket` an optional field, so every ticket and question record on
disk reads as before; the refusal of a hand-made active folder changes no file. The requests that `limen migrate` opens
from `needs-adam` pairs (R-075, not yet deployed) carry `ticket` from their first write.

## Risk

1. A forecast's lead time of a ticket closed by `limen ticket done` has a day's resolution; a land by `limen land` has
   the marker's exact time. R-146 states which it used.
2. A coordinator may ask about a ticket without `--ticket`; its wait then belongs to no ticket, which R-076's count
   names as such rather than guessing from the question's words.
3. A ticket made by hand in `active/` before this change and already committed stays as it is: the refusal is only for
   a folder HEAD does not hold.

## Rollback

`git revert $(git log --format=%H --grep='^R-145:' adrian-rebuild --)`. The older reader refuses the `estimate:` key
and a question's `ticket` field as unknown (D-079), so a project that wrote either after the deploy first removes them
through the owner channel (each `estimate:` line of `spec/features/**/ticket.md`, each `ticket` of
`.limen/questions/Q-NNN.json`).

## Decisions

- 2026-12-07 (settled by `limen-rebuild-91` under D-183 and D-186, how D-204 (1) is built; none turning on what only
  Adrian knows or values): (1) the inventory above is the "read-only inventory" D-204 (1) asks for, gathered by the
  main session for an M ticket (D-161 (b)); the ticket adds only the two missing pieces. (2) The front matter keeps
  days; exact times come from the job and question records, which the archive keeps (A-002); git's trailers are no
  machine interface (T-37), so R-146 reads records. Rejected: times in the front matter keys (a format change of every
  date key, with a reverse migration, for what the records already hold). (3) The estimate is the expected elapsed time
  from the start to the land, `<n>h` or `<n>d` with a day of 24 hours, since D-204 aims at schedules and the records
  give that span; fixed once a commit holds the ticket, on `main` as in the checkout. (4) A coordinator's question names
  its ticket by `--ticket FNNN`, optional because a question may concern no ticket; the field holds the number, since
  a ticket's path changes lane (R-063 Decision 7); a worker's question has its job's ticket. (5) R-065 OP 6: `ticket
  commit` refuses a hand-made folder in `active/` that HEAD does not hold, so `started:` is written by the start, the
  one way to `active/`. (6) R-140 OP 5: the committer's day that `limen migrate` gives `opened:` stands: it is a
  one-off for tickets written before R-061, within a day of the seat's, and no forecast turns on a day of made time.
