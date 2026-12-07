<!-- PL: Wynik R-145 (D-204 (1), T-40), szkic implementera z 7.12. Ticket dostaje opcjonalny klucz `estimate:` (`<n>h`
albo `<n>d`), który pisze `limen ticket new --estimate`, a jedna funkcja `keptEstimate` pilnuje, żeby po pierwszym
commicie się nie zmienił: w `ticket commit` i starcie z ręcznego przeniesienia względem HEAD, w `ticket check` i land
względem `main`. Pytanie koordynatora może nazwać ticket (`limen ask --ticket FNNN`, pole `ticket`), prośby z migracji
też go niosą, a `ticket commit` odmawia folderu zrobionego ręcznie w `active/`. Odstępstwa: `next` tej odmowy to sam
`ticket commit`, wspólna kontrola otwartego ticketu z `decide`, skrócona linia pomocy. Stan: zrobiony 7.12, bramka
3312/3312, recenzja PASS w rundzie 1. -->

# R-145 outcome: each ticket keeps the times of its life and an optional estimate fixed when it is made

Drafted by the implementer on 2026-12-07 (D-161 (a)): the tests of the ticket's scope, `npx tsc --noEmit`, `check.mjs`
and Biome; the full gate, `fails-before.mjs` and the review are the main session's (their runs below; `review.md`).

## Done

1. **Tests first (Change 1).**
   - `test/spec/front-matter.test.ts`: "T-12: the parser reads estimate, a ticket key, and the reader keeps 6h and 3d as
     written" (the parser, `ticketTextDiagnostics` and `ticketRecords`), and one test per refused value (`0h`, `1.5d`,
     `6 h`, `2w`): one `ticket.bad-field` error at line 3 whose message has `fix: ` and the form `<n>h or <n>d`, and
     the record's `estimate` null.
   - `test/cli/ticket.test.ts`: `ticket new --estimate 6h` writes `estimate: 6h` after `opened:`; `BAD_ESTIMATE` for
     `--estimate 6` (exit 2, `next` `limen ticket new --help`, snapshot unchanged); a hand-written `estimate: 2d` in a
     ticket HEAD does not hold is committed; three `TICKET_CHECK_FAILED` tests of `ticket commit` (adds to a ticket held
     with none, changes, removes), each with `error <path>:<line>: ticket.estimate-fixed: …` naming `HEAD holds …` and
     the snapshot unchanged; the same three for `ticket check <branch>` against `main` (`main holds …`), and "ticket
     check passes a branch that adds a ticket with an estimate"; `TICKET_MOVED` for a folder made by hand in `active/`
     that HEAD holds in no lane (snapshot unchanged), and a test that the way it names (move to `planned/`, its `next`,
     then `ticket start`) ends in `active/` with `started:`. Beyond the ticket's list (Deviation 4): `ticket start` of a
     hand-moved ticket whose estimate changed refuses with `ticket.estimate-fixed`, and `ticket start` keeps the
     estimate with `started:` after it. `plannedTicket` and `movedByHand` take the ticket's text.
   - `test/cli/ask.test.ts`: the coordinator's `ask … --ticket F012` of a planned F012 writes `"ticket": "F012"`;
     `NO_TICKET` for a number no folder holds and `TICKET_CLOSED` for a ticket in `done/` (exit 1, snapshot
     unchanged); `ASK_TICKET` for a worker's `--ticket` (exit 2, class `usage`, snapshot unchanged).
   - `test/job/record.test.ts`: a record's question reads with `ticket: "F012"` and one without reads with none;
     `BAD_DATA` at `question.ticket` for `f012`, `F12`, a ticket path and the number 12. The tests read the record
     (`readRecord`), as the file's other question tests do: `questionOf` throws the boundary's mismatch, which only
     the reader turns into `BAD_DATA`.
   - `test/spec/ticket-migration.test.ts`: the expected request file holds `ticket: <code>`, so the T-21 test, the
     second run, `HOOK_REJECTED` and the run after a cut each assert that every request from a `needs-adam` pair holds
     its ticket's number.
2. **The key (Change 2).** `src/spec/front-matter.ts`: `estimate` in `TICKET_KEYS` after `opened`. `src/spec/tickets.ts`:
   `ESTIMATE` (`/^[1-9]\d*[hd]$/`) and `ESTIMATE_FORM`, `TicketRecord.estimate` (as written, null for none or another
   value) and `readEstimate`, whose other values are `ticket.bad-field` at the key's line.
3. **`ticket new --estimate` (Change 3).** `src/spec/ticket-folders.ts`: `NewTicket.estimate`; `checkEstimate` throws
   the usage error `BAD_ESTIMATE` first, before any read or write; `newFields` writes `estimate:` after `opened:`
   through the one writer. `src/commands/ticket.ts` passes the flag; `src/registry.ts` declares `--estimate <Nh|Nd>` and
   `BAD_ESTIMATE` (Deviation 3 on the help line).
4. **One function keeps the estimate (Change 4).** `src/spec/ticket-check.ts`: `keptEstimate(text, held)` compares the
   `estimate:` line of the new text with the one of `held`, the text of the ticket's number a commit holds; the value
   or its absence must stand, and a change is the error `ticket.estimate-fixed` at the key's line or line 1, naming
   what `held.at` holds, with its fix. `checkTicketText` takes an optional `held` and puts the error among its errors,
   so each caller refuses with the code a failed check gives today (`TICKET_CHECK_FAILED`). `ticket commit`
   (`planCommit`) passes HEAD's file of the number in any lane (`heldAtHead`, computed before the check now), the start
   from a hand move (`activeStart`) does the same, and `landTicketCheck`, which `ticket check` and `land` share, passes
   the target's file of the number (`targetTicket`: `main` for `ticket check`, HEAD for land). `src/spec/ticket-rules.ts`:
   `estimate-fixed` joins `TicketRule`, so the line prints in the rules' form with its code. A start, a drop and a
   close keep the estimate: they rewrite only their own date key (`withDate`).
5. **A hand-made active folder (Change 5).** `src/spec/ticket-moves.ts`: `handMadeRefusal`, `TICKET_MOVED`, when the
   folder is in `active/` and HEAD holds the number in no lane, after the check, the board and `movedRefusal`, before
   any write. The message names the move to `spec/features/planned/<folder>`, `limen ticket commit FNNN` and `limen
   ticket start FNNN`; `next` is `limen ticket commit FNNN` (Deviation 1).
6. **A question's ticket (Change 6).** `src/job/record.ts`: `Question.ticket?` and `"ticket"` in `QUESTION_FIELDS`;
   `questionOf` reads it with `TICKET_NUMBER`, so any other value is `BAD_DATA`. `src/owner/question-changes.ts`:
   `AskParts.ticket`; `checkedParts` throws `ASK_TICKET` (usage) for a worker's `--ticket` and keeps the coordinator's
   upper-cased; validate refuses a ticket that is not open (`openTicketRefusal`, Deviation 2) before the rule check.
   `DatedRequest.ticket`, and `openRequests` writes it and finds an earlier request by question, day and ticket.
   `src/spec/ticket-migration.ts`: `ticketRequest` sets `ticket: code`. `src/commands/ask.ts` passes `--ticket`;
   `src/registry.ts` declares `--ticket <FNNN>` (type `ticket`) and `ASK_TICKET`, `NO_TICKET`, `TICKET_CLOSED`.
7. **Texts (Change 7).** `docs/jobs.md`: the key `estimate` and `ticket.estimate-fixed` in the check; `docs/commands.md`:
   `ticket new --estimate` with `BAD_ESTIMATE`, the hand-made folder and the estimate in `ticket commit`, `ask
   --ticket` with its three refusals, both usage blocks, and the regenerated registry section; `test/help.test.ts`
   follows the registry; `test/u1-ticket-diagnostics.test.ts`: the fix that lists the keys holds `estimate`.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-145.fails test/spec/front-matter.test.ts test/cli/ticket.test.ts test/cli/ask.test.ts
test/job/record.test.ts test/spec/ticket-migration.test.ts` → exit 0 ("fail at HEAD (exit 1)"): at `be2402a4` with
the new tests, 291 tests, 28 fail, each named here with its place:

- `test/cli/ask.test.ts:162:1` limen ask: the coordinator's request with --ticket F012 of a planned ticket keeps the number in its file
- `test/cli/ask.test.ts:172:1` NO_TICKET: the coordinator's ask --ticket of a number no folder of planned/ or active/ holds exits 1 and leaves the snapshot identical
- `test/cli/ask.test.ts:184:1` TICKET_CLOSED: the coordinator's ask --ticket of a ticket in done/ exits 1 and leaves the snapshot identical
- `test/cli/ask.test.ts:197:1` ASK_TICKET: a worker's ask with --ticket exits 2 and leaves the snapshot identical
- `test/cli/ticket.test.ts:396:1` ticket new --estimate 6h writes the estimate after the opened date in the new ticket's front matter
- `test/cli/ticket.test.ts:408:1` BAD_ESTIMATE: ticket new --estimate 6, a number with no h or d, exits 2 and leaves the snapshot identical
- `test/cli/ticket.test.ts:1481:1` ticket commit of a planned ticket HEAD does not hold yet commits the estimate written in it by hand
- `test/cli/ticket.test.ts:1496:2` TICKET_CHECK_FAILED: ticket commit whose text adds an estimate to a ticket held with none at HEAD exits 1, names the estimate HEAD holds at line 3, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1496:2` TICKET_CHECK_FAILED: ticket commit whose text changes the estimate held at HEAD exits 1, names the estimate HEAD holds at line 3, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1496:2` TICKET_CHECK_FAILED: ticket commit whose text removes the estimate held at HEAD exits 1, names the estimate HEAD holds at line 1, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1518:1` TICKET_CHECK_FAILED: ticket start of a planned ticket moved to active/ by hand, its estimate changed, exits 1, names the estimate HEAD holds, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1538:1` ticket start keeps a planned ticket's estimate in its front matter, with its started date after it
- `test/cli/ticket.test.ts:1558:1` TICKET_MOVED: ticket commit of a folder made by hand in active/ that HEAD holds in no lane exits 1, names the way through planned/ and ticket start, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1577:1` a folder made by hand in active/, moved to planned/ as the refusal says, takes the commit its next names, then ticket start
- `test/cli/ticket.test.ts:1608:2` TICKET_CHECK_FAILED: ticket check of a branch that adds an estimate to a ticket held with none on main exits 1, lists ticket.estimate-fixed at line 3 with the estimate main holds, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1608:2` TICKET_CHECK_FAILED: ticket check of a branch that changes the estimate held on main exits 1, lists ticket.estimate-fixed at line 3 with the estimate main holds, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1608:2` TICKET_CHECK_FAILED: ticket check of a branch that removes the estimate held on main exits 1, lists ticket.estimate-fixed at line 1 with the estimate main holds, and leaves the snapshot identical
- `test/cli/ticket.test.ts:1629:1` ticket check passes a branch that adds a ticket with an estimate
- `test/job/record.test.ts:628:1` a record's question reads with its optional ticket, a ticket number, and a question without one reads with none
- `test/spec/front-matter.test.ts:81:1` T-12: the parser reads estimate, a ticket key, and the reader keeps 6h and 3d as written
- `test/spec/front-matter.test.ts:98:2` T-12: the reader refuses the estimate "0h" as ticket.bad-field at its line, with a fix that names the form
- `test/spec/front-matter.test.ts:98:2` T-12: the reader refuses the estimate "1.5d" as ticket.bad-field at its line, with a fix that names the form
- `test/spec/front-matter.test.ts:98:2` T-12: the reader refuses the estimate "6 h" as ticket.bad-field at its line, with a fix that names the form
- `test/spec/front-matter.test.ts:98:2` T-12: the reader refuses the estimate "2w" as ticket.bad-field at its line, with a fix that names the form
- `test/spec/ticket-migration.test.ts:407:1` T-21: the run opens one request per open ticket's needs-adam pair, asked on its day, and its one commit takes every pair out
- `test/spec/ticket-migration.test.ts:466:1` a second run after the requests opens none and makes no commit
- `test/spec/ticket-migration.test.ts:537:1` HOOK_REJECTED: a commit rejected after the requests ends the run with a message that names the requests it keeps
- `test/spec/ticket-migration.test.ts:549:1` a run again after one cut between its requests and its commit opens none twice and names the requests it found

## Proof

From the repository root, on the final tree; the full gate is the main session's (D-161 (a)).

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-concurrency=4 test/spec/front-matter.test.ts test/cli/ticket.test.ts test/cli/ask.test.ts test/job/record.test.ts test/spec/ticket-migration.test.ts test/help.test.ts` (AC-1 to AC-4) | 0 | 306 / 306 pass |
| `node --test --test-concurrency=4 test/u1-ticket-diagnostics.test.ts test/registry.test.ts test/parser.test.ts test/structure.test.ts test/references.test.ts test/boundary.test.ts test/spec/ticket-rules.test.ts test/spec/imports.test.ts test/cli/decide.test.ts` | 0 | 226 / 226 pass |
| `node --test` of `test/templates.test.ts`, `test/spec/*.test.ts`, `test/picture/*.test.ts`, `test/u6-frontmatter.test.ts`, `test/project/lanes.test.ts`, `test/job/criteria-runs.test.ts` (before the last comment rewraps) | 0 | 345 / 345 pass |
| `node --test` of `test/cli/{decide,migrate,status,answer,show,board}.test.ts`, `test/project/main-guard.test.ts` (idem) | 0 | 213 / 213 pass |
| `node --test` of `test/cli/{land,land-refusals,spawn}.test.ts`, `test/job/{landing,filing}.test.ts` (idem) | 0 | 164 / 164 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on the AC-7 files | 0 | 10 files |
| `npx biome check --error-on-warnings` on the other changed source and test files | 0 | 11 files |
| `node adrian-rebuild/tools/check.mjs` (AC-7) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

After the last three runs of the table above only comments changed in `src/`.

The main session's gate on the final tree (AC-6, protocol step 4): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-145.gate` → exit 0; 3312 tests, 3312 pass, the tools 800 / 800.

AC-8 (judgment), as checked here: `keptEstimate` is the one decision, called through `checkTicketText` by `ticket
commit`, the start from a hand move and `landTicketCheck`; the refusals of a fixed estimate (`TICKET_CHECK_FAILED`), of
a hand-made active folder (`TICKET_MOVED`) and of `ask --ticket` (`NO_TICKET`, `TICKET_CLOSED`, `ASK_TICKET`) come from
validate, and their tests compare the shared snapshot; no time is written twice: the made, started, landed and dropped
days stay in the front matter as before, and a question keeps only the ticket's number, not a time.

## Deviations

1. **`next` of the hand-made active folder is `limen ticket commit FNNN`, not the whole way.** The ticket asks `next` to
   name the move to `planned/`, `ticket commit` and `ticket start`; a `next` is one Limen command that the shared
   parser reads (T-37, D-046), so it cannot hold a move or a second command. The message names all three; `next` is the
   command after the move, as `TICKETS_UNCOMMITTED` names `again` after "move them". The code is `TICKET_MOVED`, the
   refusal of a folder in a lane no Limen commit put it in, whose `next` already differs by case.
2. **The open-ticket check is shared with `limen decide`.** `ask --ticket` needs the check `decide --scope ticket:FNNN`
   makes (`TICKET_CLOSED` for `done/` or `dropped/` and the archive, `NO_TICKET` for none); T-25 (1) gives such a check
   one module, so `checkTicket` of `src/owner/decisions.ts` moved to `openTicketRefusal` in `src/spec/lanes.ts`, next to
   `closedFeatures`, with the reason for a closed ticket as an argument. `decide`'s messages are unchanged. Neither file
   is in the ticket's list.
3. **`ticket new` is abbreviated in the help.** With `--estimate` its usage line is 116 characters, over the 100 of
   T-10, and the general help does not wrap a usage; the entry is `abbreviated`, as `ask` and `spawn` are, so the line
   is `limen ticket new "what becomes true" …` and `limen ticket new --help` lists every flag. The Tickets group's
   summary column moved one character left in the golden and in `docs/commands.md`.
4. **The start from a hand move keeps the estimate too.** `activeStart` commits the folder as the checkout holds it,
   as a ticket commit would, so it passes HEAD's planned text to the check; without it, a hand move would change a
   committed estimate past the rule. Two tests cover the start (the refusal, and that a start keeps the estimate).
5. **Files beyond the ticket's list:** `src/commands/ticket.ts` (the flag), `src/spec/ticket-rules.ts` (the rule name),
   `src/spec/lanes.ts` and `src/owner/decisions.ts` (Deviation 2), `test/help.test.ts` and
   `test/u1-ticket-diagnostics.test.ts` (goldens of the key list and the help).
6. **`ticket commit` reads HEAD before its check.** `planCommit` computes HEAD and its folders of the number before the
   check, which needs HEAD's text; in a repository with no commit the git failure now comes before the check's refusal
   (that commit could not be made either way).

## Unmeasured

- The use of `--estimate` and `--ticket` by the coordinator, and what is computed from them: M-06 (lead time per
  ticket with the owner's waits apart, R-146 and R-076) and M-08 (owner touchpoints per landed ticket, R-076); nothing
  here measures them.

## Open points

1. **A start of a hand-made active folder goes the long way.** `ticket start FNNN` of such a folder still refuses with
   `TICKETS_UNCOMMITTED` and `next` `limen ticket commit FNNN`, which now refuses with `TICKET_MOVED` and names the move
   to `planned/`; the start's own refusal could name the move at once. Not changed: the ticket asks only for the
   commit's refusal.
2. **The estimate is compared as written.** `24h` and `1d` are different values to the rule, which keeps the first one
   written, as D-204 (1) asks; R-146 converts both forms to elapsed time itself.
3. **`main holds no estimate` for a ticket main holds without front matter** (a done ticket from before R-061): a branch
   that adds an estimate to it refuses. History tickets do not get estimates, so it is the rule as written.
4. **`ask --ticket` checks the open ticket in validate only** (`review.md` → Round 1, note 3): a ticket closed between
   validate and apply leaves a question naming a closed ticket; nothing is lost, the question stays answerable and
   counts under its ticket, as `decide`'s scope check does. No ticket rewrites `askOwner`'s apply; R-076, which counts
   questions per ticket, counts such a question as asked.
