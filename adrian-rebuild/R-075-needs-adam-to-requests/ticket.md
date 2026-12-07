<!-- PL: Ticket R-075 (T-21 (2)): stan „czeka na właściciela” ma dziś dwa źródła: otwarte rekordy `limen ask` i parę
kluczy `needs-adam`/`needs-adam-on` we front matter ticketu, którą czyta tylko moduł Picture. Zmiana: `limen migrate`
zamienia parę z ticketu planned lub active na otwartą prośbę (`request`) w `.limen/questions/` z jej datą, z ticketu
done lub dropped tylko ją usuwa, w jednym commicie kroku ticketów; potem parser front matter nie zna tych kluczy, a
Picture, szablony i docs przestają je opisywać. Stan: zrobiony 7.12, tryb delegated, recenzja PASS w rundzie 1. -->

# R-075 `needs-adam` keys become open request records

## Problem

T-21 (2) (`adrian-rebuild/taste.md`): "The keys `needs-adam` and `needs-adam-on` are cut (`src/picture/tickets.ts:20-29`);
the state "waiting for the owner" has one source, the open `limen ask` records (T-05); the line that replaces today's
board line … is generated from the records into `limen status` and the footer, not into `spec/build.md`, because the
records live in `.limen/`, outside git (T-23): "waiting for owner since <date>: <question> (Q-NNN)" (z. 22, A-085).
Migration: a script turns existing keys into open `request` records with their date, tested on a fixture; a deployment
step counts the `needs-adam` occurrences in both projects before the migration." Its Check: "… a test of the `limen
status` line from an open `limen ask` record; a migration test of `needs-adam` on a fixture." T-21's rule: the product
names a role, never a person. Seat step 7.1 (`plan.md` → `## Deployment`): "Before the migration of R-075, count the
`needs-adam` keys in both projects; after it, the same number of open request records exists (item 10; T-21)."

Facts at `d12eee0b`:
1. The keys: `src/spec/front-matter.ts` `TICKET_KEYS` holds `needs-adam` and `needs-adam-on`; its parser refuses any
   other key ("unknown ticket field"). `src/spec/tickets.ts` reads the pair into `TicketRecord.needsAdam` (`{ ask, on
   }`, the pairs table beside `wrong`/`wrong-on`, the date key in the dated keys). Its only reader is the Picture module:
   `src/picture/picture-model.ts` (`needsAdam` of a work item, its `pins.needs` and its day item of kind `needs-adam`).
   Texts: `templates/modules/picture/specs.md`, `templates/modules/picture/worker.md`, `templates/picture/CONTRACT.md`,
   `docs/picture.md`, `docs/jobs.md` (the keys list). Tests: `test/spec/front-matter.test.ts`,
   `test/spec/ticket-migration.test.ts`, `test/u1-ticket-diagnostics.test.ts`, the golden
   `test/runtime/context-message/worker-picture.md`.
2. The records: a question is `Question` in `src/job/record.ts` (`id`, `kind`, `asked`, `question`, and optional
   parts, `need` and `without` among them, T-15 (4)); a coordinator's question is a file `.limen/questions/Q-NNN.json`,
   written by `src/owner/question-changes.ts` under the questions lock with the next number (`askOwner`); the reader
   is `src/owner/questions.ts`, whose open-question line in `limen status` is already "waiting for owner since <date>:
   <question> (Q-NNN)" (R-068). A request does not count toward `maxOpenDecisions`.
3. The tickets step of `limen migrate` (`src/spec/ticket-migration.ts`, R-140): `planTicketMigration` reads every
   ticket file HEAD tracks in the four lanes and plans a conversion of each (`narrowTicket`), refuses before any write
   when one cannot be converted or the checkout changed one (`ticketsRefusal`), and `migrateTickets` writes one commit
   by `commitOnHead` with the coverage trailer; `ticketLines` prints the report, `--dry-run` writes nothing.

Rules: T-21, T-05, T-23, T-12 (1) (a migration with its fixture test), T-38 (validate before any write), T-25 (1) (one
writer of questions, one tickets step), T-13 (plain technical English in records).

## Change

1. Tests first, failing at `d12eee0b`:
   - `test/spec/ticket-migration.test.ts`: on a fixture project, a planned and an active ticket with a `needs-adam` and
     `needs-adam-on` pair, and a done ticket with one: `limen migrate` writes one open request per open ticket in
     `.limen/questions/` (kind `request`, `asked` on the pair's date, the question `<FNNN>: <ask>`, `need` and `without`
     naming the ticket), removes the pair from all three tickets in the step's one commit, and reports each; a second
     run writes nothing and makes no commit; `--dry-run` prints the same report and writes nothing; a pair with one
     key or a bad date refuses before any write and names the line.
   - `test/cli/status.test.ts`: after the migration, `limen status` shows "waiting for owner since <date>: <FNNN>: <ask>
     (Q-NNN)" for each.
   - `test/spec/front-matter.test.ts`, `test/u1-ticket-diagnostics.test.ts`: `needs-adam` and `needs-adam-on` are
     unknown ticket fields after the change; the fixtures that used them use `wrong` and `wrong-on`.
2. `src/spec/ticket-migration.ts`: the tickets step takes the pair out of a ticket's front matter in every lane, and
   for a ticket in `planned/` or `active/` plans one request: question `<FNNN>: <ask>`, asked on the pair's date,
   `need` "the owner's answer to the question that ticket <FNNN> waits for", `without` "ticket <FNNN> waits"; it writes
   the requests through the one writer of questions (a function of `src/owner/question-changes.ts` beside `askOwner`,
   with no job and no caller check, as the migration runs it), each skipped when a request with the same question and
   asked date exists, then the commit, so a run cut between the two writes no request twice when it runs again; a done
   or dropped ticket's pair goes without a request (closed history, which git keeps); the report names each request's
   Q-NNN and each removed pair.
3. `src/spec/front-matter.ts`, `src/spec/tickets.ts`: the two keys and `needsAdam` go; the step's own reading of the
   old pair is the only place that still knows the key names, as the migration of an old format.
4. `src/picture/picture-model.ts`: the `needs-adam` pins and day items go (Picture's record data is R-080's).
5. Texts: `templates/modules/picture/specs.md`, `templates/modules/picture/worker.md`, `templates/picture/CONTRACT.md`,
   `docs/picture.md`, `docs/jobs.md`: no `needs-adam`; where they told an agent to record a question for the owner,
   they name `limen ask --kind request`. The worker-picture golden follows.

## Out of scope

- Picture's pins of open requests from the records: R-080 (G1.4: Picture serves record data only).
- The footer's "Waiting for you" from the records: R-073.
- The owner's answer to a request (`limen decide --answers`): R-180.

## Acceptance

- AC-1: `node --test test/spec/ticket-migration.test.ts` → exit 0.
- AC-2: `node --test test/cli/status.test.ts` → exit 0.
- AC-3: `node --test test/spec/front-matter.test.ts` → exit 0; `node --test test/u1-ticket-diagnostics.test.ts` →
  exit 0.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0; `node --test test/templates.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-075.fails
  test/spec/ticket-migration.test.ts test/cli/status.test.ts test/spec/front-matter.test.ts` → exit 0; its run in
  `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-075.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/spec/ticket-migration.ts src/spec/front-matter.ts src/spec/tickets.ts
  src/owner/question-changes.ts src/picture/picture-model.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): one writer of question records serves `ask` and the migration; no `needs-adam` is left in `src/`,
  `templates/` or `docs/` outside the migration's reading of the old pair; a refused migration writes nothing.

## Migration

The script is the tickets step of `limen migrate` (Change 2) with its fixture test (AC-1); seat step 7.1 counts the
keys before and the requests after.

## Risk

1. A pair in a done or dropped ticket leaves with no request: it was closed with its ticket; git keeps it, and the
   report names it, so seat step 7.1 compares the open tickets' keys with the requests.
2. A ticket written after the deploy with a `needs-adam` key is refused by `limen ticket check` as an unknown field,
   whose fix line names the keys; the manual and templates no longer show it.
3. Picture shows no pins of waiting questions until R-080.

## Rollback

`git revert $(git log --format=%H --grep='^R-075:' adrian-rebuild --)`; a project already migrated keeps its request
records, which the older code reads, and its tickets lack the pair, which the older code reads as no pair.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-90` under D-183 and D-186, how T-21 (2)'s migration is built; none turning on
  what only Adrian knows or values): (1) the migration is a part of `limen migrate`'s tickets step, in its one commit
  (T-25 (1), R-140), not a script of its own; (2) only a planned or active ticket's pair is a waiting question, so only
  it becomes an open request; a done or dropped one is closed history and only leaves the front matter, since the
  parser refuses the cut keys in every lane; seat step 7.1 counts the open tickets' keys; (3) the request's words are
  Limen's fixed plain English around the ticket's own ask (T-13), the asked time the pair's date; (4) the requests are
  written before the commit and skipped when the same question and date exist, so a cut run neither loses nor doubles
  one; (5) Picture's `needs-adam` pins go now, as their key does, and R-080 gives Picture the records.
- 2026-12-07 (the main session's gate after `DONE`, protocol step 4, D-220 (4)): `node adrian-rebuild/tools/gate.mjs
  --out node_modules/.rebuild-review/R-075.gate` → exit 1; 3284 tests, 3283 pass, 1 fails, the tools 800/800. The
  failing test: `test/registry.test.ts` "T-38: every CODE test of a change command's own or a shared code compares the
  shared snapshot, except the listed ones, and no listed one does" (line 757), whose actual list holds one entry its
  expected list lacks: `test/spec/ticket-migration.test.ts: STATE_CHANGED: a HEAD that moved after the plan ends the
  run before it opens a request` (the new test at line 509). Fix it in the test the change adds, as the test at line
  354 does ("… with the snapshot identical"): the refusal compares the shared snapshot (T-38: a refusal writes
  nothing), so the registry's list of exceptions stays as it is; then run `test/registry.test.ts` and the AC tests.
