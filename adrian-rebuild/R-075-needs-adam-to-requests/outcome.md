<!-- PL: Wynik R-075 (T-21 (2)), szkic implementera z 7.12. Krok ticketów `limen migrate` zdejmuje parę starych kluczy
pytania do właściciela z front matter w każdym torze; dla ticketu planned lub active najpierw otwiera prośbę
(`request`) w `.limen/questions/` przez jeden zapis pytań (`openRequests` obok `askOwner`), z datą pary, a potem robi
jeden commit; przerwany przebieg nie dubluje prośby. Parser i czytnik ticketów nie znają już tych kluczy, Picture traci
ich piny, a szablony i docs ich nie opisują. Odstępstwa: zmiana `docs/commands.md` i `src/job/migration.ts`, komunikat
błędu commitu po prośbach, krótki wskaźnik w `specs.md` z powodu budżetu tokenów koordynatora; po bramce test
`STATE_CHANGED` porównuje wspólny snapshot. Bramka 3284/3284, recenzja PASS w rundzie 1. Stan: zamknięty. -->

# R-075 outcome: `needs-adam` keys become open request records

Draft by the implementer on 2026-12-07 (D-161 (a)): the tests of the ticket's scope, `npx tsc --noEmit`, `check.mjs` and
Biome; the full gate, `fails-before.mjs` and the review are the main session's.

## Done

1. **Tests first (Change 1).**
   - `test/spec/ticket-migration.test.ts`: three unit tests of `narrowTicket` (an open ticket's pair leaves the front
     matter and the conversion carries its question; a done or dropped ticket's pair leaves with no question; quoted
     values of the pair are read without their quotes); six shapes of the pair in the table of shapes that cannot be
     converted (one key either way, a day that is no real day, an empty question, a second `needs-adam`, a quoted
     question with an escape); the converted pair in the "second run has nothing to do" test; and eight tests on a
     fixture repository with an active and a planned ticket that hold a pair, a done one that holds one, an older
     board and `.limen/` ignored: "T-21: the run opens one request per open ticket's needs-adam pair, …", the run's
     report, the dry run's report with the snapshot unchanged, a second run, `MIGRATE_TICKETS_BLOCKED` for a pair with
     one key and one with the day `2026-10-32` (each line named, snapshot unchanged), `STATE_CHANGED` before the first
     request, `HOOK_REJECTED` after the requests (the message names them), and a run again after that cut (no request
     twice, the report says `find request Q-001 …`). The fixture of "an escape in a double-quoted value" uses `wrong`.
     The existing commit test reads `run?.commit`.
   - `test/cli/status.test.ts`: "T-21: after limen migrate, limen status lists the needs-adam question of each open
     ticket as waiting for owner since its day": the plant's active F001 and a new planned F002 get a pair, `limen
     migrate` runs, and `limen status` shows `waiting for owner since 2026-10-05: F001: Keep the atlas? (Q-001)` and
     `… 2026-10-07: F002: Export in UTC? (Q-002)`, each with `request · the coordinator` and its two parts.
   - `test/spec/front-matter.test.ts`: "T-21: the parser refuses needs-adam and needs-adam-on as unknown ticket fields,
     each at its line, with a fix", and the writer refuses `needs-adam` (one more row of the writer's table); the
     fixtures that used the keys use `wrong`, `wrong-on` and `milestone`.
   - `test/u1-ticket-diagnostics.test.ts`: "T-21: needs-adam and needs-adam-on are unknown ticket fields, each reported
     at its line with the fix that lists the keys"; F781 and F782 use `wrong`, F785 loses the pair, and a new F789 holds
     `wrong-on` alone, so both halves of an incomplete pair stay tested.
2. **The tickets step (Change 2, `src/spec/ticket-migration.ts`).**
   - The step's own reading of the old pair is the only code that names the keys (`ASK_KEY`, `ASKED_KEY`).
     `convertedLines` takes their lines out of the front matter; `oldPair` reads them: each key once, a value plain or
     in quotes the step can take off (`unquoting`), the question trimmed and not empty, the day a real `YYYY-MM-DD`
     day (`isIsoTime` of its midnight). Each fault is a `TicketFault` at its line with a fix, so the plan's
     `unconvertible` and `ticketsRefusal` (`MIGRATE_TICKETS_BLOCKED`) refuse the run before any write.
   - `narrowTicket` adds the change `remove needs-adam and needs-adam-on at lines N and M` in every lane, with `, the
     question of a closed ticket, which git keeps` in `done/` and `dropped/`; for `planned/` and `active/` the
     conversion carries `waiting: { ask, on }`. A front matter that holds only the pair becomes `---\n---\n`.
   - `planTicketMigration` reads the ticket's number with `ticketFolderOf` and gives a planned or active ticket's
     `ChangedTicket` its `request`: question `FNNN: <ask>`, asked `<day>T00:00:00.000Z`, need `the owner's answer to
     the question that ticket FNNN waits for`, without `ticket FNNN waits`.
   - `migrateTickets` checks HEAD and the ticket files again, then opens the requests (`ticketRequests` →
     `openRequests`), then makes the one commit, and returns `TicketRun` (`commit`, `requests` by path) or undefined.
     A commit failure after a new request keeps its class and code, and its message gets the line `the migration
     opened the requests Q-001, Q-002 before its commit; they stay, and a run again finds each and opens none twice`;
     `HOOK_REJECTED` then says `nothing of the migration but its requests to the owner was written`.
   - `ticketLines` adds to each open ticket's line `open a request to the owner for its question` (dry run), `open
     request Q-NNN for its question` or `find request Q-NNN for its question, which an earlier run opened` (run), and to
     the count `, <m> of them with a request to the owner` with `: Q-001, Q-002` after a run.
3. **The one writer of questions (`src/owner/question-changes.ts`).** `writeQuestion` is the one write of a question
   file (the next number, `atomicWrite` with `exclusive`), which `askOwner`'s coordinator branch and the new
   `openRequests` use. `openRequests(root, requests)` takes the questions lock, finds a request with the same question
   and asked day or writes a new one, and returns each with `opened`; no job and no asker check. Its numbering reads
   the job records through `RECORDED`, which leaves out a folder an older Limen wrote (Deviation 4).
4. **The caller (`src/job/migration.ts`).** `MigrationReport.ticketCommit` became `ticketRun`; its comments name the
   requests written before the commit.
5. **The keys go (Change 3).** `src/spec/front-matter.ts`: `TICKET_KEYS` without the two keys, so the parser refuses
   them as `unknown ticket field` and the writer throws; `src/spec/tickets.ts`: `TicketRecord.needsAdam`, the pairs
   table and the date key go (`readPair` became `readWrong`), and `ticketFolderOf` is exported.
6. **Picture (Change 4, `src/picture/picture-model.ts`).** `PictureWork.needsAdam`, `pins.needs` and the day kind
   `needs-adam` go.
7. **Texts (Change 5).** `templates/modules/picture/specs.md`: the field list ends `…, and landed, not a question
   (limen ask --kind request)`, and Progress drops "when an ask is answered"; `templates/modules/picture/worker.md`:
   the key list drops the pair; `templates/picture/CONTRACT.md`: `pins` are from `landed` and `wrong`;
   `docs/picture.md` and `docs/jobs.md` (keys and Migration): no key, the question is `limen ask --kind request`;
   the golden `test/runtime/context-message/worker-picture.md` follows. The source comments of both template files
   drop `removed by R-075 (T-21)`, and `specs.md` cites `T-21`. `docs/commands.md`: see Deviation 1.

## Fails before

The tests were written first and run with the source unchanged (`d12eee0b` plus the test edits):

- `node --test test/spec/ticket-migration.test.ts` → exit 1; 55 tests, 38 pass, 17 fail: the three new unit tests,
  four of the six new shapes (the parser at HEAD knows the keys, so `narrowTicket` returns `same`), the converted pair
  in "a ticket in the narrow form stays as it is …", the commit test (`run?.commit` of the string HEAD returns is
  `undefined`), and the eight fixture tests (the plan at HEAD changes no ticket, so no request is written: the T-21
  test gets `{}` where it expects `Q-001.json` and `Q-002.json`; `MIGRATE_TICKETS_BLOCKED` gets `undefined` for the
  refusal). "a second needs-adam" and "a quoted needs-adam with an escape" pass at HEAD too (the parser refuses a
  duplicate key and a quoted value either way).
- `node --test test/spec/front-matter.test.ts` → exit 1; 35 tests, 33 pass, 2 fail: the T-21 parser test (no refusal
  at lines 3 and 4) and "the writer refuses the cut key needs-adam".
- `node --test test/u1-ticket-diagnostics.test.ts` → exit 1; 2 tests, 1 pass, 1 fail: the T-21 test (no
  `ticket.bad-field` at lines 3 and 4).
- `node --test --test-name-pattern="T-21" test/cli/status.test.ts` → exit 1; 2 tests, 1 pass, 1 fail: "T-21: after
  limen migrate, …" gets `actual: [ 0, [] ]` (no open question after the migration).

AC-5, run by the main session after the gate's fix: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-075.fails test/spec/ticket-migration.test.ts test/cli/status.test.ts
test/spec/front-matter.test.ts` → exit 0, "test/spec/ticket-migration.test.ts, test/cli/status.test.ts,
test/spec/front-matter.test.ts fail at HEAD (exit 1)"; at HEAD 145 tests, 125 pass, 20 fail: the 17 of
`test/spec/ticket-migration.test.ts` above, the two of `test/spec/front-matter.test.ts` and the T-21 test of
`test/cli/status.test.ts`.

The gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-075.gate` → exit 1 on the first
run (3283/3284, the T-38 snapshot scan, Deviation 7), then exit 0 after the fix: 3284 tests, 3284 pass; the tools'
tests 800/800. The fix's run was voided by `compare --git` for the main session's own entry in `ticket.md` and
accepted by Adrian (D-240).

## Proof

From the repository root, on the final tree; the full gate is the main session's (D-161 (a)).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/spec/ticket-migration.test.ts test/cli/status.test.ts test/spec/front-matter.test.ts test/u1-ticket-diagnostics.test.ts test/runtime/context-message.test.ts test/templates.test.ts` (AC-1 to AC-4) | 0 | 215 / 215 pass |
| `node --test` of `test/spec/{acceptance,board-view,imports,sections,ticket-outcome,ticket-rules}.test.ts`, `test/picture/*.test.ts`, `test/structure.test.ts`, `test/references.test.ts`, `test/help.test.ts`, `test/cli/{migrate,ask,answer,picture,ticket,board,show}.test.ts`, `test/project/{published-copy,owner-files}.test.ts`, `test/job/finalize.test.ts` (what the change reaches beyond the ACs) | 0 | 457 / 457 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on the AC-7 files | 0 | 5 files |
| `npx biome check --error-on-warnings` on `src/job/migration.ts` and the four changed test files | 0 | 5 files |
| `node adrian-rebuild/tools/check.mjs` (AC-7) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

AC-8 (judgment), as checked here: `git grep -n "needs-adam\|needsAdam" -- src templates docs hook bin seat` finds only
`src/spec/ticket-migration.ts:109-110`, the two key constants of the step's reading; `writeQuestion` is the one write
of a question file for `limen ask` and the migration; a refusal comes from the plan, before `migrateTickets` writes
(the `MIGRATE_TICKETS_BLOCKED` test keeps the snapshot).

## Deviations

1. **`docs/commands.md` changed**, which Change 5 does not list. Its "Migrate a project" said that each failure of the
   tickets step leaves nothing written, which no longer holds once the requests come before the commit; the section
   now describes the pair, the request's words, the refusals, the report lines and the requests a failure keeps, and
   "Questions for the owner" says that `limen migrate` writes such a file too. It names the keys nowhere (AC-8): "the
   pair of keys in which an older Limen kept an open question to the owner".
2. **`src/job/migration.ts` changed**, the caller of `migrateTickets` and `ticketLines`, for the new return type.
3. **The failure of the commit after new requests names them** (`keptRequests`, and `whole` of `commitOnHead`), so its
   message does not say that nothing was written while the requests stay (T-01); its class goes through `stepFailure`,
   since the requests were the first write (T-38 (3)). The ticket does not ask for it.
4. **The requests' numbering leaves out older job folders.** The tickets step runs before the job steps, so a project
   that still holds folders of an older Limen reaches `openRequests` with them; `projectQuestions` with its default
   reader (`jobFolders`) refuses such a project (`NOT_MIGRATED`). `openRequests` reads with `RECORDED`, which skips
   them, as `nextQuestionId` already skips them in the archive; they hold no question. `limen ask` reads as before.
5. **`specs.md` names the request in the field list, not in a sentence of its own.** A sentence with its reason ("A
   question for the owner is no field: ask it with `limen ask --kind request`, because …") put the coordinator's
   context message with every module on at 8,544 ≈tokens, over its budget of 8,516, which has no headroom
   (`test/runtime/context-message.test.ts`, T-09). The final text is 423 bytes against 425 at HEAD; the coordinator's
   manual already holds the rule with its reason ("Put such a question with `limen ask --kind decision` or `--kind
   request`, because …"). `worker.md` names no `limen ask --kind request`: a job asks only a decision (`ASK_KIND`), and
   its line only listed the keys.
6. **The pair's reading refuses more than "one key or a bad date"**: a second key, an empty question, a list or map
   value, and a quoted value whose quotes the step cannot take off, each at its line; quoted values it can unquote are
   read without their quotes, and both values are trimmed.
7. **The gate after `DONE` found a refusal test without the shared snapshot**: `test/registry.test.ts` "T-38: every
   CODE test … compares the shared snapshot …" failed on the new `STATE_CHANGED` test, which compared only the question
   files; that test now compares the shared snapshot before and after, as its sibling at line 354 does, and is named
   "… before it opens a request, with the snapshot identical"; the registry's list of exceptions is unchanged.

## Unmeasured

- Seat step 7.1 (`plan.md` → `## Deployment`): the count of the keys in `planned/` and `active/` of both projects
  before the migration, and of the new open request records after it; no M-NN of `## Measurement` covers it.
- The context messages (M-13): the coordinator's with every module on stays within 8,516 (`specs.md` 2 bytes
  shorter); the worker's with Picture on is 37 bytes shorter (the pair left `worker.md`).

## Open points

1. **The alerts will ring for each migrated request.** A question still open the wake grace after it was asked rings
   `<project> escalation Q-NNN` once (`docs/commands.md` → "Questions for the owner"), and a migrated request is asked
   on its pair's day, so the first alerts run after seat step 7.1 rings once per request in both projects.
2. **Picture's model changed shape with its schema id unchanged**: `work[].needsAdam`, `pins.needs` and the day kind
   `needs-adam` are gone while `MODEL_SCHEMA` stays `architecture-map-model/3`; R-080 gives Picture the records.
3. **A cut run's dry run says "open a request"** for a ticket whose request a cut run already opened; the run then
   says `find request Q-NNN …`. The dry run reads no question file.
4. **A write failure of a later request is an untyped refusal** (review round 1, note 1): `openRequests` runs outside
   the `try` that names the kept requests, so a disk error after the first request ends with exit 1 as a refusal and
   names no request; a run again finds it through the dedup. A note of `## Tickets` on R-082.
