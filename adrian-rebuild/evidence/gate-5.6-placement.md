<!-- PL: Rozmieszczenie 55 otwartych punktów (a) etapu 6 przebudowy Limena na bramkę 5.6, przygotowane tylko do odczytu
przy `HEAD` `1bceeba4` z inwentarza bramki 5.6 (sekcje 3 i 2) oraz cytowanych `outcome.md`, `review.md` i `ticket.md`,
w formie `evidence/gate-5.5-placement.md`. Każdy punkt dostaje jedno miejsce: notatkę dla planowanego ticketu etapów
7–9 (23 punkty dla dziesięciu ticketów, najwięcej dla R-082), dwie linie kroków 6.1 i 6.5 na seacie, pozycję dla
Adriana na bramce (sześć: słowa sesji i domyślne decyzje nocne już wysłane do potwierdzenia, bez nowych pytań) albo
brak zmiany z powodem ze źródła; pięć punktów umieszczono już po inwentarzu. Nowych ticketów naprawczych i nowych zmian
`Tools:` nie proponuję, a trzy punkty, których nie umiem umieścić z pewnością, stoją w sekcji Doubtful z dwoma
kandydatami każdy. Stan: wersja końcowa; trzeci agent sprawdził 57 wierszy (pięć rozbieżności), a sesja główna
rozstrzygnęła je i trzy wątpliwe punkty pod D-183 (sekcja na końcu: nowy ticket naprawczy R-169, notatki R-071
i R-086); pytań do Adriana nie ma. -->

# Gate 5.6 placement (stage 6's open points)

Final, at `HEAD` `1bceeba4` (branch `adrian-rebuild`, 2026-12-06), read-only, for the session that closes stage 6.
Input: the gate 5.6 inventory (scratchpad `gate-5.6-inventory.md`) → section 3 (the 55 points marked (a), 15 of them
"(a) gate") and section 2 where an item points at one of them, each read again in its own `outcome.md`, `review.md`
and `ticket.md` (`adrian-rebuild/R-NNN-<slug>/`); `plan.md` → `## Tickets` (the rows of stages 7–9 and every notes
block under the table), `## Deployment` → After stage 6 (6.0–6.6), `## Decisions` (D-092, D-104, D-145, D-186, D-196,
D-204, D-219, D-224, D-229) and `## State`; `evidence/seat-check-main-guard/ticket.md` as committed at `1bceeba4` (read
with `git show`; the working tree's copy, `tools/seat-check.mjs` and `tools/test-seat-check.mjs` hold another agent's
change in progress and were not read); code facts by `git show` and `git grep` of `1bceeba4`. Rules: D-092 ("a
non-blocking note that needs code or tests goes to the notes of the ticket that rewrites that part, or to the outcome's
open points when none does"); D-196 (3) (R-082 widened by T-25 (1)); D-186 (the session settles everything whose
answer does not turn on what only Adrian knows or values); D-104 and D-145 (texts listed at a gate stand as written,
the final texts and help are R-085's). "OP n" is `outcome.md` → `## Open points` item n; "Rk nm" is `review.md` → Round
k, note m; "Decision n" is `ticket.md` → `## Decisions` item n. No new R-NNN ID is proposed.

For the gate as a whole (not placed here):
- Section 2's items that are no (a) point: the night defaults R-152 Decisions 7–8 and R-154 Decision 2 (night runs 2
  and 3 of 2026-12-04, routed "to Adrian one line each", no answer recorded); R-161 Decision 4, R-162 Decisions 8 (2),
  8 (3), 9, R-157 Decision (6), R-066 Decisions (6)–(8) and R-165 Decision (5) (the night of 2026-12-05/06, sent
  "to Adrian in one plain message", `state-log.md:7404–7407`, answer pending, `## State` → Next 3); R-153 Decision 7
  and R-159 Decision 15 (a) settled by D-222 (3), R-155 Decision 5 (1) by D-222 (2).
- The texts of section 5 (R-065's codes and success lines, R-165 `outcome.md` → `## Texts for gate 5.6`, R-066's
  board texts, R-164 Decision 2's printed lines): as D-145 did, they stand as listed and the final texts and help stay
  R-085's (D-104). The three (a) points that are words (R-156 OP 1, R-157 OP 3, R-166 OP 1) are rows below.
- Adrian's own seat acts: each project's `gateCommand` at 6.1 (R-159 `## Out of scope`) and the `keeper` key at 6.4
  (R-165 Decision 2), already in those steps' words.

## Placed since the inventory

| Source | Point | Place | Record |
|---|---|---|---|
| R-165 OP 2 (= R1 n2) | a land with `--keep-open` or of a job naming no ticket leaves `main`'s board stale | note R-071 | `plan.md` → `## Tickets` → "Notes of R-165", first item (`1bceeba4`) |
| R-165 OP 3 (= R1 n1) | land still declares `BOARD_NOT_GENERATED`, which `BOARD_DIFFERS` always precedes | note R-071 | the same block, second item |
| R-165 OP 4 (= R1 n3) | a job running `ticket commit`, `start` or `drop` commits the board, which land refuses | note R-071 | the same block, third item |
| R-156 OP 4 | an older git could report a branch switch on `main` as a `HEAD` line with object ids; the seat's git version is the seat check's | `Tools:` change, block `guard` (step 6.7) | `evidence/seat-check-main-guard/ticket.md` → Change 2, the CHECK "the agents' git reports a symbolic ref's update as ref:<target> (2.46 or later)" (committed in `1bceeba4`; the step 6.7 text is added to `plan.md` in that change's commit) |
| R-164 OP 3 (= R1 n2) | check 5.1 of `seat-check.mjs` may read a printed line of old prose as owner-file drift | `Tools:` change, check 5.1 of block `before` | the same ticket → Change 3 ("reads only the lines of `limen migrate --dry-run` before the first line of the board's printout") |

Also done, not an (a) point: R-160 OP 7 (inventory (b)), with R-156 OP 3 and R-066 R2 n2, by the `Tools:` commit
`46efaca6` (`evidence/seat-check-citations/`; D-229: citations by name, a test that checks them).

## Notes for planned tickets

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-061 OP 3 (= R1 n7) | the warning `ticket.no-touches` on an active ticket with no `touches:` stays in the core reader with Picture off (`src/spec/tickets.ts:301` at `1bceeba4`) | note R-080 | R-080's row: "Picture serves record data only; `touches:` is optional" (A-048); the point: "Moving it to Picture fits R-080 (A-048: "`touches:` is optional")"; the review: "R-080's" |
| R-140 OP 3, part (b) (no review note) | `stateChanged`'s "changed since the command checked it, so it wrote nothing; run it again" (`src/operation.ts`, `stateChanged`) for land's close after its merge, inside `closeFailure`'s "job <id> merged onto <target>, but its tickets stay active: …" (`src/job/landing.ts`, `closeFailure`) | note R-071 | R-071's row: "`limen land` passes only on code-checked conditions"; gate 5.5's note of R-071: "R-071, which rewrites land's decision and merge"; the close after the merge is land's last step (`closeStep`); the source: "(outside this ticket)". Part (a) is under No change |
| R-157 OP 1 (no review note; Decision (6)) | the criteria runner reads a branch's change from the merge base of its tip and `main`, not the record's `base`; R-071's note of D-224 still says "a land of a job whose change against its base touches only `spec/`" | note R-071 (its D-224 note amended) | the point: "R-071's land condition reads the same change (Decision (6), its note)"; Decision (6): "the change Change 3 reads is the branch's, what land merges (A-031 (7) ties a run to what is merged)"; Decision (6) is a night default awaiting Adrian (Next 3), so the amended note follows his answer |
| R-140 OP 5 (no review note) | `opened:` from the migration is the committer's own day (`--date=short`, the commit's zone), not the seat's local day | note R-145 | R-145's row: "Each ticket keeps the times of its life and an optional estimate fixed when it is made"; D-204 (1): "the times of its life (made, started, each round, …)" and "its ticket starts with a read-only inventory of what the job records, the archive and git already keep, so it adds only what is missing"; `opened:` is the made time it reads |
| R-065 OP 6 (= R3 n3), (a) gate | `ticket commit` of a folder made by hand in `active/` that HEAD does not hold commits it with no `started:` (`TICKET_MOVED` compares only with a lane HEAD holds) | note R-145 | D-204 (1)'s "started" is a time of the ticket's life R-145 writes by code; the source: "left as found" (D-092), written before R-145 was placed after R-065 |
| R-152 OP 6 (no review note) | `limen show` and `limen stats` do not display `route.timeout`, which R-152 writes into every record | note R-073 (`limen show`); note R-076 (`limen stats`) | R-073's row: "The footer and `limen status` share one renderer"; gate 5.5's note: "The one renderer over records rewrites `limen show` and `limen status`", and its note of D-107 (R-035 OP 4) already has it show a record field (`queueWait`); `limen stats` groups jobs by `<provider>/<model> <thinking>` (`src/job/statistics.ts`, `routeText`), and R-076 ("Owner touchpoints and questions in `limen stats`"; Notes of D-217: "`limen stats`' check results and times (point 34) stay with R-076") is the ticket that next changes that table |
| R-066 OP 5 (no review note) | `limen board`'s job lines under Now (`  - running: …`, `  - last job landed: …; nothing runs. If the ticket is finished: limen ticket done FNNN`) are not bounded to 100 characters | note R-073 | R-073's Sources hold T-10: "Every generated view (the help, the board, the footer, `limen status`) has lines of at most 100 characters"; the lines are a view over job records (`src/spec/board-jobs.ts` reads `readRecord`, `shownState` of `src/job/listing.ts`, `formatAge` of `src/job/view.ts`), which the one renderer over records rewrites; R-068 Decision (8) 3 bounded the same width "for `limen status` only (T-10 names the help, the board, the footer and `limen status`)" |
| R-063 OP 2 (no review note) | `docs/` describes neither the grammar of `## Acceptance`, the three new refusals, the `criteria` block of `limen show`, nor the new `limen migrate` lines | note R-081 | R-081's row: "Docs from the code with generated sections" (A-084); the point: "R-081 writes the docs from the final code, or the main session places a note"; gate 5.5 placed docs gaps there (R-055 OP 3, R-060 OP 4) |
| R-064 OP 2 (no review note) | `docs/` does not describe the `review` field, the review task's tail or the `review` block of `limen show` | note R-081 | the same row; the point in the same words as R-063 OP 2 |
| R-142 OP 7 (= R1 n3) | `ROOT_NODE` (`src/platform/engine-install.ts`) serves the Node refusal and `COORDINATOR_START`, while `seat/github-setup.ts`, `src/platform/systemd-units.ts`, `src/integrations/github-doctor.ts`, `seat/units.ts`, `seat/egress.ts` and `seat/owner-channel.ts` keep their own `/usr/bin/node` | note R-082 | R-082's Sources hold T-25 since D-196 (3); T-25 (1) gives "configuration" "exactly one module"; gate 5.5's note of R-082 (D-196 (3)) folds the root-ownership walks of `src/integrations/github-doctor.ts` and `seat/github-setup.ts`, the same files; the point: "if root's Node moves, all change together. For the ticket that next rewrites the seat's units", and no row of stages 7–9 names the seat's units |
| R-152 OP 7 (= R2 n1), (a) gate | the start tool's `next` for an unreadable routes file still says "the owner sets the coordinator entry of <file> through the owner channel's land-owner, then run <start>" (`seat/coordinator.ts`, the `asSeatFailure` of `coordinatorRoute`) | note R-082 | the review: "for gate 5.6, where a later ticket of the start tool may reword it"; R-082's note of R-126 Decision 5: "the seat tools fail with their own `SeatFailure` … R-082 merges it into Limen's error type", and this `next` is built through `asSeatFailure`; gate 5.5's note of R-082 already gives `seat/coordinator.ts` a failure class (`PI_SIGNALLED`) |
| R-153 OP, one bullet (= R1 n2) | `registerProject(root).catch(() => {})` (`hook/wake.ts:1146` at `1bceeba4`) loses a `REGISTRY_ACL` failure as every other | note R-082 | R-082's row: "Lint debt, casts and swallowed errors reach zero" (T-01); gate 5.5 placed the sweep's silent catch-all (R-053 OP 5) there; the review: "the catch is older than this ticket and outside its scope" |
| R-157 OP 7 (= R1 n4) | `refs/heads/main` is a local constant in `src/job/criteria-runs.ts` and `src/project/main-move.ts` and a literal in `src/project/project-wake.ts` | note R-082 | the point: "the next ticket that reads `main`'s ref gives it one exported name (T-25)"; gate 5.5's note of R-082 (D-196 (3)): "R-082 folds each policy into one module (T-25 (1)), … a module of the name and SHA patterns" |
| R-064 OP 6 (= R1 n7), (a) gate | the record validator's own sha pattern `REVIEW_SHA` (`src/job/record.ts`) beside `verdict.ts`'s first-line form | note R-082 | the point: "one module could hold both; no ticket rewrites that part" (D-092), written on 2026-12-04 without the note gate 5.5 gave R-082 under D-196 (3): "a module of the name and SHA patterns" (T-25 (1)); `REVIEW_SHA` is such a pattern |
| R-165 OP 1 (= R1 n4) | `biome.jsonc` keeps an override whose one include is the deleted `src/commands/keeper.ts`, and a comment that gives "the keeper command" as the reason for the 70-line limit | note R-082 | R-082's row: "Lint debt … reach zero" (T-27: "The author's Biome limits stay (… ≤ 70 lines per function)"); the point: "a lint-config change for the main session to decide"; Biome passes, so it waits for the ticket that settles the lint configuration with the debt |
| R-062 OP 6 (= R3 n1), (a) gate | the headers of `test/job/spawning.test.ts` and `test/cli/group.test.ts` (three and five lines at `1bceeba4`) run past T-29 (5)'s one line | note R-083 | R-083's row: "Test files are named after their subject" (T-29); its note of R-108 `review.md` → Round 2, note 1 (T-29 (5), (6)) already gives two test files "one opening line on what it tests"; the point: "no ticket rewrites these headers" (D-092) |
| R-157 OP 6 (= R1 n3) | line 3 of `test/cli/ticket.test.ts`'s six-line header is 167 characters | note R-083 | the same row and note (T-29 (5): "A file opens with one line on what it tests"); the point: "the next change of that header reflows it" |
| R-162 OP 3 (Decision 9; no review note) | `waitJob` (`test/plant.ts`) returns before the criteria runner releases the job's lock; only `ticketWorker` waits for it | note R-083 | R-083's note of D-115 (3): "T-31 (4)'s scan for real waiting in tests is R-083's: it defines real waiting over the whole of `test/` (the author's `waitJob`, `within` and `until` wait on real processes by design …)"; the point: "a change to a helper of 33 test files"; Decision 9: "for the day, not a finding" |
| R-155 OP 5 (= R3 n3), (a) gate | the header comments of `src/spec/ticket-check.ts` and `src/spec/ticket-rules.ts` list the commands that run the rules, past T-30 (1)'s one or two sentences | note R-084 | R-084's row: "Comments resolve and name no person" (T-30, T-21); T-30 (1): "A comment is the local reason in one or two sentences and a pointer to the source"; R-084's note of gate 5.4 (R-040 OP 4) already rewrites a comment that says more than holds; the review: "the rounds of fixes are spent (D-092)" |
| R-159 OP 8 (= R2 n5) | three comments cite "review round 1 note N" without "R-159" (`src/job/criteria-runs.ts:131`, `:511`, `src/job/finalize.ts:198` at `1bceeba4`) | note R-084 | the same row (T-30 (2): every identifier resolves); the point: "so they do not resolve where they stand (T-30); no ticket rewrites those lines" |
| R-164 OP 5 (no review note) | `src/project/coverage-rule.ts`'s comment on the `migrate` entry names only the tickets step, though the rule covers the board step's commit | note R-084 | the same row and note of R-040 OP 4 (a comment that no longer holds); the point: "the file was not changed (seat-check imports it)" |
| R-065 OP 4 (Fix round 1, outside its list) | `src/parser.ts:171`'s comment gives `--lane planned\|active` as the example of a flag with choices, a flag `ticket new` no longer has; comment lines of 121–124 columns | note R-084 (the example); the widths no change | the example as R-164 OP 5; the widths: "as about 190 comment lines of `src/` and `hook/` do at `HEAD`", which gate 5.5 left as found (R-117 OP 3: "Biome does not wrap comments, so no check fails") |
| R-164 OP 4 (`review.md` → taste T-18), (a) gate | `migrate`'s registry summary ("move older job records and tickets to the current formats") does not name the board | note R-085 | R-085's row: "The table of old command names leaves; the final help" (D-104: "R-065 and R-085 write the final texts and help"); its note of R-101 OP 5: "the `limen seat sweep` help summary is the implementer's wording and omits the daily close of leftover tabs", the same kind; the review's "the help's words at gate 5.6": the gate lists it with the words |

## New fix tickets

None. No (a) point is a defect that can lose data or work, give a silent false success or break a critical path with no
planned ticket reaching it. The nearest: R-068 OP 4 and R-156 OP 2 (both under Doubtful, with a fix ticket as one
candidate); R-140 OP 3 (a) ("nothing is lost or silent", R2 n2); R-153's catch ("the registry stays intact", its OP,
placed on R-082).

## `Tools:` changes

None new. Stage 6's two `Tools:` points (R-156 OP 4, R-164 OP 3) are in `evidence/seat-check-main-guard/ticket.md`
(committed in `1bceeba4`, its change in progress), and the citation points in `46efaca6`; see Placed since the
inventory.

## Seat steps (After stage 6)

Each line is added to the step named. A finding the step shows becomes a fix ticket the session opens (D-186).

| Source | Point | Destination | Line to add |
|---|---|---|---|
| R-065 OP 5 (Fix round 1, 7; review note 9) | `hook/communication.ts` now imports the registry and loads 162 files, not 51 (R-065 Deviation 13); its import took 333.4 ms against 152.5 ms on the laptop; "Whether that matters is a seat question (a Pi session's start), not measured here" | step 6.1 | At each coordinator's first start at a0.6.0, the seconds from the start tool's run to the coordinator's first context message are noted beside block `coordinator`'s 5.10 `LOOK` value of a0.5.0; from a0.6.0 every coordinator and job loads the larger `hook/communication.ts` (`src/runtime/hook-set.ts`, both hook lists), so a start more than a few seconds slower than at a0.5.0 is a finding (R-065 OP 5) |
| the same | the same, for a job | step 6.5 | The seconds from the worker's spawn to its job's first turn are noted beside 5.10's of a0.5.0; more than a few seconds over it is a finding (R-065 OP 5) |

## For Adrian at gate 5.6

None of these is a new question (D-186): three are the session's words, listed as D-104 and D-145 listed texts, and
three are night defaults already sent to Adrian for confirmation (D-054 (2) (b)), whose answer `## State` → Next 3
awaits.

| Source | Point | Kind | Reason |
|---|---|---|---|
| R-156 OP 1 (= R1 n2), (a) gate | the hook's refusals end "your files and the index are kept", which holds for a commit, an amend, `update-ref` and a merge, not for `git reset --hard` or a rebase, where git rewrote them before the ref transaction | a word to list | the source: "For gate 5.6 (the session's words)"; Decision 2 and D-224 (6): "the session's words, … listed for Adrian at gate 5.6"; the fact is technical, so the session lists the words with the case named |
| R-157 OP 3 (= R1 n2), (a) gate | the success's second line and `next` of `ticket new --survey`; after it, `ticket commit` still refuses until `## Scope` and `## Out of scope` are written or removed (Deviation 1; R-155 OP 1), "the words could say so" | a word to list | the source: "listed for Adrian at gate 5.6 (with R-085)"; Change 2 and Change 4: "the session's words, listed for Adrian at gate 5.6"; the final texts stay R-085's (D-104) |
| R-166 OP 1, (a) gate | the success lines of `limen ticket renumber`, the `TICKET_STARTED` and `NUMBER_TAKEN` refusals, the duplicate refusal's two fix lines, the summary "give a planned ticket a free number, in one commit" | a word to list | the source: "For gate 5.6 (the session's words)"; Decision 2 (D-224 (6)); `## State` → Next 1 names "R-166's words" in the texts' list of D-104 and D-145 |
| R-160 OP 3, (a) gate | Decisions 5, 6, 8, 10 (2) and 11 are night defaults for Adrian to confirm: what the registry of limits counts | a confirmation, already sent | the source (D-054 (2) (b)); sent "to Adrian in one plain message" (`state-log.md:7404–7407`); answer pending (Next 3) |
| R-160 OP 9 (= R3 n1), (a) gate | `QUOTA_RESUMES` 3 and `OVERDUE_MS` 15 min (`src/job/quota.ts`) and the sweep's 5-minute `SEAT_RING_MS` (`src/runtime/sweeping.ts`) stay out of the registry by Decision 10 (2), "a one-entry change each if judged in" | part of R-160 OP 3's confirmation | the source: "they wait for Adrian's word on Decisions 10 (2) and 11"; the code keeps each value either way |
| R-164 OP 1, (a) gate | Decision (6), option (b): an uncommitted edit of an older board is refused with "commit it … or restore it"; the "commit it" is a hand commit that the hook refuses from a Limen session and no coverage rule covers, so the owner channel publishes `main` only up to the commit before it | a confirmation, already sent | the source: "One fact for the morning confirmation"; `state-log.md:7363` ("for Adrian to weigh"); in the night's list (`state-log.md:7379–7384`, R-164 Decision (6)), answer pending (Next 3) |

## No change

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-061 OP 5 (no review note) | the `withLanded` refusal in apply (now `withDate`'s `TICKET_CHECK_FAILED`, `src/spec/lanes.ts`) cannot be reached after validate, so no test covers it | no change | the code's own comment above `withDate`: the refusal is one "which the validate of a close, a start and a drop makes first (`unparsedRefusal`)"; an unreachable refusal fails closed; no planned ticket rewrites it (D-092) |
| R-140 OP 3, part (a) (= R2 n2), (a) gate | a `CHECKOUT_BEHIND` after the tickets commit ends the run before the job steps, `next` null; its message names git's two commands, not the job folders | no change | R2 n2: "the message gives git's two commands, `docs/commands.md` says the next run migrates the folders, and every command that reads jobs exits 4 naming `limen migrate --dry-run` while an old folder remains, so nothing is lost or silent"; named for gate 5.6, so the gate lists it in one line (D-186) |
| R-140 OP 6 (no review note) | the plan reads one blob per tracked ticket, about 200 short git calls for 199 tickets | no change | a one-time step of `limen migrate`, run once per project at step 6.2 after its `--dry-run`; no planned ticket changes it (D-092) |
| R-142 OP 1 (= R1 n1), (a) gate | the plant passes the Node only when the test account owns it, so on a host with a root-owned Node (a distribution's `/usr/bin/node`) every plant spawn is refused | no change | R1 n1: "the laptop's and CI's Node are the test account's, and the gate passes"; a refusal there is loud (every spawn), not silent; named for gate 5.6, so the gate lists it in one line |
| R-155 OP 1 (= R1 n4) | `ticket new`'s template fails `ticket.item-count` until its Scope and Out of scope are written or removed | no change | R1 n4: "the template's placeholders are written over before `ticket commit` or `ticket start`, whose refusal names the bound"; its words ride with R-157 OP 3's ("the words could say so") under For Adrian |
| R-160 OP 8 (= R2 n2) | `github-discussion-characters` (12,000) cuts nothing a thread can give (three listings of 3,500 and a few notice lines) | no change | its own: no thread reaches the bound through `newClaim`, and the code keeps its value ("a later decision"); nothing is cut or lost, and no row of stages 7–9 rewrites the GitHub module's claim (off on the seat, G1.10) |
| R-160 OP 10 (= R3 n2) | the registry's place test checks that a file reads the id and declares the named function, not that the read lies inside it | no change | its own: "No ticket rewrites the test; a later change of the registry's test may bind each read to its function" (D-092) |
| R-160 OP 11 (= R3 n3) | the `deadlineSteer` test checks the steer's time and its whole minutes in one test (T-29 (3)) | no change | its own: "a split is one more test, for the next change of the steer"; no planned ticket changes the steer (D-092) |
| R-161 OP 2 (no review note) | handshake times run from creation; the spawn's wait is recorded nowhere; the slowest, 6.7 s, leaves 3.3 s to the 10 s bound | no change | R-161 `## Unmeasured`: "M-11 (failure kinds per ticket) counts the seat's `launch` failures, whose detail now names the bound or the wrapper's end" (step 9.1); Decision 2 keeps `HANDSHAKE_MS` at 10 s |
| R-162 OP 2 (no review note) | a review of a job whose newest record on the branch is still `running` refuses `CRITERIA_NOT_RUN` ("it is running"), with no continue hint | no change | D-219 (2): "the review spawn refused until the runs at its candidate pass (A-031 (7), (8))"; the refusal's `next` shows the job (`noRunText`, `src/job/criteria.ts`), whose wake comes when it ends (T-34 (1)) |
| R-164 OP 6, its (a) part (= R1 n1) | the printout reaches the output only when the whole run succeeds; printing each section before the commit | no change | step 6.4 gives the command that reads the old board from the commit's parent; the step runs once per project at 6.4, and "for the next change of the step" names none planned (D-092) |
| R-164 OP 7 (= R1 n3) | no race test of the board step's own `STATE_CHANGED` (T-38); one test checks the refusal's words and the later print together | no change | its own: "both for the next change of the step", none planned; the step runs once per project at 6.4 (D-092) |
| R-166 OP 3 (= R2 n1) | the re-read of the taken numbers under the ticket-number lock has no test that reaches it | no change | R2 n1: a deterministic test "needs a seam that holds apply between the two locks, a moving part for a test alone", and "The check reads the same `takenNumbers` the held re-read does, which the race test covers" |
| R-064 OP 3 (no review note) | a reviewed job's `base` that Git no longer holds makes the review spawn end `CHECK_FAILED` (exit 4) | no change | its own: "A base is an ancestor of its branch, so this needs a rewritten branch"; the failure is loud (exit 4), and since R-156 a session moves `main` only forward |
| R-064 OP 4 (no review note) | the reviewed job is looked up only in `.limen/jobs/`, not in the archive, so a job archived before its branch's review gives the fixed judgments alone | no change | retire takes "a finished job by its record's marker alone, … never one with unlanded work" (`src/runtime/retiring.ts`, header), so an archived job's branch holds nothing to review, and "A job of the archive has no reference" (`src/job/reference.ts`), so no land or continue follows |
| R-064 OP 5 (corrected by R1 n1) | `verdictSource`: a read failure other than missing or `BAD_DATA` throws inside the terminal transition | no change | its own, as corrected: "the job still ends, since the wrapper's catch finalizes it `failed`, kind `internal`"; "Not seen: the job writes the file itself, on the same account" |
| R-065 OP 7 (= R3 n2), (a) gate | the start after a hand move has no race test of its own (T-38's Check) | no change | its own: "its validate holds the folders' blob ids and `HEAD` in the plan, which `readAgain` compares under the lock, so a change ends `STATE_CHANGED`. No ticket rewrites this part; left as found (D-092)" |
| R-068 OP 2 (no review note) | the wrapper reads the record up to `toolCalls` (900) times a job; a failed read goes to the job's log | no change | its own: the reads are bounded by `toolCalls`, and "a read that fails goes to the job's log through the event chain's `failLog`, as a failed write of an event does" (T-01: visible) |

## Doubtful

| Source | Point | Candidates | Why not settled |
|---|---|---|---|
| R-140 OP 2 (no review note; Decision 3) | "For the main session and the reviewer": the edit and write tools turn a four-digit escape into the character; write `\u{…}`, and `git grep -n -P '\x{FEFF}'` finds such a literal | (1) a line in the agent texts `.claude/agents/rebuild-implementer.md` and `rebuild-reviewer.md`, the readers the point names; (2) no change: Decision 3 and `state-log.md:6515` record it, and the tests at `1bceeba4` already write `\u{FEFF}` | a working rule of the rebuild's sessions, no defect of Limen and no tool's: the agent texts are none of this gate's six places (and a change of `.claude/` is configuration this draft does not weigh), while a `Tools:` check for invisible literals would be work the source does not ask for |
| R-156 OP 2 (= R1 n3) | `templates/manual.md:143` (Recovery, at `1bceeba4`): "Recover from a bad merge with `git log` and `git reflog`, as from any other Git mistake, because a land is an ordinary Git merge", while the hook refuses a session's reset of `main`, after which git has already rewritten the files and the index (R-156 OP 1) | (1) note R-071: the bullet's reason is land's, R-071 rewrites "land's decision and merge" (gate 5.5's note) and removes the Default loop passages marked `removed by R-071 (A-012)` (gate 5.4's note of the 47 passages); (2) a new fix ticket, S, `delegated`, stage 7 first: the Recovery bullet follows the hook (T-34 (4): "the refusal message teaches it"), with the budget test of T-09 | no row or note of stages 7–9 names the manual's Recovery (its source comment `AU-102, A-016, A-024, A-002, T-04` has no `removed by`), and the review sends it to "the ticket that rewrites those passages (T-34 (4))", which none is; rule 4's bar is not clearly met either: the hook keeps `main` and every commit, so nothing is lost, but a coordinator that follows the bullet with `git reset --hard` is left with its checkout's files and index at the older commit under a refusal that says they are kept |
| R-068 OP 4 (= R1 n5, guessed) | `copiedText` (`src/project/published-copy.ts`) follows a symbolic link, so a link landed on `main` that points outside the copy makes `limen answer`'s quote check, `--rule` and the criteria read text outside the published tree (R-063 OP 3 judged the criteria part harmless) | (1) note R-081: its row "`SECURITY.md` names the boundaries and accepted risks" records it as an accepted risk of the mistake guards (z. 14), beside its note on `SECURITY.md:9`; (2) a new fix ticket, S, `delegated`, stage 7 first: `copiedText` refuses a path a symbolic link leads through, as `seat/owner-channel.ts` already does for root's grants ("Refuses a path that a symbolic link leads through") | if it happens, an answer stands on text that is not on `main`, a silent false success of the manual's "only a quote that stands on main is evidence of the owner's decision"; but it is guessed ("the reviewer could not prove it"), needs a link landed on `main`, and whether that is an accepted risk or a fix turns on how z. 14's mistake-guard reading weighs a landed link, which no source settles |

## Counts

A point counts once. R-140 OP 3 counts under Notes (its part (b), note R-071); its part (a) is one more row under No
change. R-152 OP 6 counts once, under note R-073, with its `limen stats` half on R-076.

| Section | Points (55) | Of them "(a) gate" (15) | Detail |
|---|---|---|---|
| Placed since the inventory | 5 | 0 | R-165 OP 2–4 (note R-071, `1bceeba4`); R-156 OP 4, R-164 OP 3 (`evidence/seat-check-main-guard/ticket.md`) |
| Notes for planned tickets | 23 | 7 (R-140 OP 3, R-062 OP 6, R-152 OP 7, R-155 OP 5, R-164 OP 4, R-064 OP 6, R-065 OP 6) | for 10 tickets: R-071 2, R-073 2 (R-076 a half of one), R-080 1, R-081 2, R-082 6, R-083 3, R-084 4, R-085 1, R-145 2 |
| New fix tickets | 0 | 0 | — |
| `Tools:` changes | 0 | 0 | none new |
| Seat steps (After stage 6) | 1 | 0 | R-065 OP 5: 2 lines, steps 6.1 and 6.5 |
| For Adrian at gate 5.6 | 6 | 6 | 3 words to list (R-156 OP 1, R-157 OP 3, R-166 OP 1); 3 confirmations already sent (R-160 OP 3 and 9, R-164 OP 1); 0 questions |
| No change | 17 (+1 part row) | 2 (R-142 OP 1, R-065 OP 7); the part row is R-140 OP 3 (a), the part the source names for gate 5.6 | 3 by their review note's reason (R-142 OP 1, R-155 OP 1, R-166 OP 3), 14 by the outcome's own words, the code's own comment, a step that already holds it or a rule the sources give (D-092, D-219 (2), retire's rule) |
| Doubtful | 3 | 0 | R-140 OP 2, R-156 OP 2, R-068 OP 4 |

"(a) gate" points: 7 + 6 + 2 = 15. Points: 5 + 23 + 1 + 6 + 17 + 3 = 55. Notes go to 10 tickets; R-082 takes the
most (6), each by T-01, T-25 (1) under D-196 (3), or T-27. Seat lines: 2, in 2 steps. New R-NNN IDs: none. Questions
for Adrian: 0.

## Settled after the check (`limen-rebuild-84`, under D-183 and D-186)

`evidence/gate-5.6-placement-check.md` checked the 57 rows against their sources: 52 hold, 5 discrepancies, 3 doubtful
rows unplaced, no point missing or doubled. The main session settles each as follows; these rows replace the draft's.

| Source | Draft | Settled | Why |
|---|---|---|---|
| R-065 OP 5 | lines at 6.1 and 6.5 comparing with a 5.10 `LOOK` value of a0.5.0 that no file records | one line in 6.5: as root, block `coordinator`'s 5.10 `LOOK`, judged by 5.10's own bound of a few seconds | the check: the a0.5.0 value is recorded nowhere (`state-log.md` keeps only the block's counts) |
| R-157 OP 1 | R-071's note of D-224 amended once Adrian answers R-157 Decision (6) | amended now: "the same change the criteria runner reads: what land merges, from the merge base of its tip and `main`" | the check: as written ("change against its base"), a continuation that adds only `spec/` files to a code branch would land the parent's code with no review, against G4; the safer reading holds whatever the answer |
| R-065 OP 6 | note R-145, reason "written before R-145 was placed after R-065" | note R-145; reason: D-204 (1)'s "started" is a time of the ticket's life R-145 writes by code | the check: R-145 was placed on 2026-12-03 (`f7d4b4b1`), before R-065's OP 6 (2026-12-04, `cd560499`) |
| R-157 OP 6 | header line of 167 characters | 173 characters at `1bceeba4`; note R-083 stands | the check |
| R-066 OP 5 | quote attributed to R-068 Decision (8) 3 | the quote is R-068 `review.md` → Round 1, note 4; note R-073 stands | the check |
| R-140 OP 2 (doubtful) | a line in the agent definitions, or no change | no change | no literal U+FEFF in `src`, `test`, `hook` or `seat` at `1bceeba4`; Decision 3 and the tests' `\u{FEFF}` record it; the agent definitions are Adrian's files |
| R-156 OP 2 (doubtful) | note R-071, or a fix ticket | note R-071: the manual's Recovery bullet ("Recover from a bad merge with `git log` and `git reflog` … because a land is an ordinary Git merge") goes or follows the hook when R-071 rewrites land and the manual's land passages | its reason is land's; a separate ticket would ship at a0.7.0 anyway, so it gains no time |
| R-068 OP 4 (doubtful) | note R-081, or a fix ticket | a fix ticket **R-169** (S, `delegated`, `night`, first in stage 7): `copiedText` refuses a path that a symbolic link leads through | `copiedText` follows links (`src/project/published-copy.ts`, `copiedText`) and the owner channel's `checkout-index --all` keeps a landed link as a link (`seat/owner-channel.ts`), so a ticket's criteria, `limen answer`'s quote and `--rule` could read text no review saw: a silent false success once stage 7's land runs on the criteria (the audit's critical class); R-139 is gate 5.5's precedent for a mistake guard's gap; its first test shows whether the guess holds |

Outside section 3: R-151 OP 1 (whether Claude Code's built-in `cc-plugin-agents-md@builtin` reads `AGENTS.md` under the
bridge, doubling Limen's context message in a project with `AGENTS.md` alone) goes to R-086 as a note: R-086 sets the
context budgets from the final measurement, whose raw request on the seat (gate 2 §2, Measurement) shows it.

Counts after these: notes for planned tickets 24 (R-071 3, R-073 2, R-076 a half, R-080 1, R-081 2, R-082 6, R-083 3,
R-084 4, R-085 1, R-145 2) plus R-086's from outside section 3; new fix tickets 1 (R-169); seat lines 1 (6.5); for
Adrian 6 (no question); no change 18 (+1 part row); doubtful 0.
