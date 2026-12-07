<!-- PL: Wynik R-178 (A-015 L3, T-05 3a, D-235 (3)), szkic implementera nocy 7/8.12. `limen escalate FNNN` z czterema
sprawdzanymi częściami zapisuje pytanie koordynatora rodzaju `escalation`; `limen answer` go odmawia
(QUESTION_ESCALATION, `next` null), zamyka je tylko akcja kanału właściciela `round` albo `abandon`, którą stosuje
nowy krok sweepa (rozwiązanie pytania, +1 do limitu rund z plików pytań, porzucenie jobów i drop ticketu, pobudka
`escalation`). Poprawki rundy recenzji 1: krok kończy `abandon` przerwany po dropie, `REVIEW_GIVEN` po PASS ma w `next`
`limen land`, a rekord eskalacji zapisuje się wyłącznie. Stan: zamknięty w nocy 7/8.12 (bramka 3410/3410, recenzja
PASS w rundzie 2, pięć otwartych punktów bez blokujących). -->

# R-178 outcome: `limen escalate` and the owner's resolution

Drafted by the implementer on 2026-12-07, in the night run (D-161 (a)): the tests of the ticket's scope,
`npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-12), the `fails-before.mjs` run (AC-11) and the review are
the main session's, whose runs and decisions closed it. `ticket.md` → Decisions (9)–(11) replace what Change 1 and Change 5 say of the two `next` values.
The fixes of review round 1 (`ticket.md` → Decisions, 2026-12-08, (1)–(3)) were added by a second implementer in the
same night, `## Done` 12–14.

## Done

1. **Question kind and fields (Change 2).** `src/job/record.ts`: `QUESTION_KINDS` gains `escalation`; `RESOLUTIONS`
   (`round`, `abandon`) and `QuestionResolved`; `Question` gains `problem`, `tried`, `why`, `alternatives` and
   `resolved`, all optional and read by `questionOf` (R-021's rule). `QUESTION_TEXTS` is now `ASK_TEXTS` (the eight parts
   of `limen ask`) plus `ESCALATION_TEXTS` (the four), so `limen ask` keeps taking only its own parts.
2. **`limen escalate` (Change 3).** `src/owner/escalation.ts` (new), an operation of T-38: the registered coordinator
   (`NOT_COORDINATOR`, also from a job's scope); the ticket in `planned/` or `active/` (`openTicketRefusal`:
   `TICKET_CLOSED`, `NO_TICKET`); its count at its limit, held (`ROUNDS_LEFT`, naming count and limit); no open
   escalation of it, held (`ESCALATED`, naming its Q-NNN, `next` `limen status`); the four parts present and non-empty
   (`ESCALATION_PARTS`, naming each missing or blank one). Apply writes `.limen/questions/Q-NNN.json` through the one
   writer of a new question file (`writeQuestion` of `src/owner/question-changes.ts`, now exported) under the questions
   lock; its question is `FNNN used its N review rounds: one more round, or abandon?`. `src/commands/escalate.ts` (new)
   prints the block (`Q-NNN (escalation): …`, `Problem:`, `Tried:`, `Why it failed:`, `Alternatives:`), the owner
   channel line and one sentence, `ids.question`, `next` null. Registry entry `escalate` (object `owner`, kind `change`,
   positional `FNNN`, the four flags, its refusals, an example), after `decide` in the owner group (T-18).
3. **Questions (Change 4).** `src/owner/questions.ts`: one synchronous reader of a coordinator's question file
   (`coordinatorQuestion`, and `coordinatorQuestions` for the folder), which `projectQuestions` and the round limit use;
   `isOpen(entry, tickets?)` is false for a resolved question and, when `tickets` is given, for an escalation whose
   ticket left `planned/` and `active/` (Decision (4)); `openQuestions(root, reader, lanes)` reads the lanes only when an
   escalation is there, and the alerts pass `"skip"` (Decision (10)). `questionLines` renders an escalation with the four
   labels and `Owner channel: round <project> Q-NNN gives one more round; abandon <project> Q-NNN drops the ticket`
   (`escalationActions`, `ownerChannelLine`; the project's name is its folder's base name, `projectName` of
   `src/project/published-copy.ts`). `src/owner/question-changes.ts`: `answerQuestion` refuses a resolved question with
   `QUESTION_CLOSED` and an escalation with `QUESTION_ESCALATION`, whose stderr names both owner-channel actions with the
   project's name and the real id and says only the owner runs them, `next` null (Decision (9)); `resolveEscalation`
   writes `resolved` under the questions lock, once, and only the sweep's step calls it.
4. **Round limit (Change 5).** `src/job/rounds.ts`: `roundLimit(root, ticket)` is `maxReviewRounds` (else 3) plus the
   ticket's escalations resolved by `round`, read from the question files, synchronous (Decision (11)); `ticketRoundState`
   gives count and limit; `ROUNDS_SPENT`'s `next` is null and its message names `limen escalate <FNNN> --problem <text>
   --tried <text> --why <text> --alternatives <text>` with the real number (`escalateUsage`, Decision (9)); the head
   comment loses "Until R-178 …". `ticketRecordsSync` gives the live and archived records of a ticket, which
   `ticketRoundsSync` and the wake header read. `src/job/wake-text.ts`'s round line takes the ticket's limit.
5. **Owner channel (Change 6).** `seat/owner-channel.ts`: `round` and `abandon` in `ACTIONS`, each
   `<action> <project> <Q-NNN>`: the project by its state file's name, the id's form only (exit 1 otherwise), the
   record `<id>.escalation/<Q-NNN>` (JSON with `version`, project, question, action, time; folder 0755, file 0644 under
   the writer's umask); the same action again exits 0 and writes nothing, the other one exits 1 and writes nothing;
   "R-069 adds one" goes. `src/project/published-copy.ts`: `EscalationRecord`, its validator, folder, writer and
   reader, as for the land-owner records.
6. **Sweep step (Change 7).** `src/runtime/escalation-step.ts` (new), called from `src/runtime/sweeping.ts` after the
   owner step: outside the lock it says why for each record of a question that is missing, no escalation, resolved by
   the other action, of a ticket outside the open lanes, or of another project's name, and leaves the wake of a record
   its own action resolved when none is there (silent); under the jobs lock it prints a wait line while a job runs, else
   applies each due record: `round` resolves the question and leaves the wake; `abandon` abandons through `abandonJob`
   each finished job of the ticket with unlanded work that is not abandoned and whose worktree no newer job holds
   (`unlandedWork`), drops the ticket through `dropOperation` with the reason `the owner abandoned it through the owner
   channel, escalation Q-NNN`, then resolves and leaves the wake. A refusal of an abandon or the drop fails the step as
   `ESCALATION_WAITS` (environment, `next` `limen seat sweep`), so the next sweep resumes there.
7. **Project wake (Change 8).** `src/project/project-wake.ts`: `ProjectWake.sha` is `key` (a commit, or the question's
   number for `escalation`), each kind with the form of its key; kind `escalation`, folder `escalation-Q-NNN`, header
   from the question file and records: `Escalation Q-NNN of FNNN: the owner gave one more round, <count + 1> of
   <raised limit>; continue job <newest live writing job> with the filed review's findings` (or `spawn the repair of
   FNNN …` with no writing job), and `Escalation Q-NNN of FNNN: the owner abandoned FNNN; its work is kept on
   limen/abandon/<id>` (or `no job of it held unlanded work`); none while the question file is missing, damaged or
   unresolved. `hook/wake.ts`, `test/project/project-wake.test.ts` and `test/runtime/checks-step.test.ts` follow.
8. **`REVIEW_GIVEN` (Change 9).** `src/job/continuation.ts`: a continue of a reviewer whose record holds a verdict
   refuses in validate, before any write; `next` is `limen continue <reviewed job> "Address the blocking findings of
   review <id> in main:<filed path>."` (the newest record on its branch, `newestOnBranch`), with `that limen show <id>
   --result prints` before a filing, and null when no record names the branch.
9. **Manual (Change 10).** `templates/manual.md`, Default loop step 6: "when it refuses, run `limen escalate` with what
   remains and what it cost"; see Deviation 2 for the words cut to stay within the budget.
10. **Docs (Change 11).** `docs/commands.md`: the command list (generated section), `ids.question` after `escalate`,
    Questions for the owner (`escalate`, `answer`'s `QUESTION_ESCALATION`, the alert), Inspect jobs (status lines),
    Review rounds (`ROUNDS_SPENT`'s text, `REVIEW_GIVEN`), Seat sweep (**Escalations**). `docs/jobs.md`: Reviews → Review
    rounds (the limit and its raise, `limen escalate`), the wake's round line, the `maxReviewRounds` bullet.
    `docs/seat/README.md`: The owner channel (the copy's files, the actions `round` and `abandon`) and Sweep.
11. **Tests (Change 1).** `test/cli/escalate.test.ts` (new, 6): success and the five refusals, each comparing the
    snapshot. `test/cli/answer.test.ts`: `QUESTION_ESCALATION`. `test/job/rounds.test.ts`: the limit with resolved
    escalations, round 4 at 3 of 3 with one `round`, the refusal's null `next` and its escalate text.
    `test/seat/owner-channel.test.ts`: `round` and `abandon` records (mode 0644 under umask 0002), the same action again,
    the other action, malformed ids, the four action names. `test/runtime/escalation-step.test.ts` (new, 7): `round`,
    `abandon` (work on `limen/abandon/<id>`, drop commit subject, resolution, wake), records that change nothing and why,
    the wait line, run again after each action, and the wake of a cut run. `test/project/project-wake.test.ts`: both
    headers (golden), none for an unresolved, damaged or missing question, the escalation's folder. `test/cli/continue.test.ts`:
    `REVIEW_GIVEN` (the existing reviewer-continuation tests keep a reviewer with no verdict continuing).
    `test/cli/status.test.ts`: an open escalation with its parts and actions, none resolved or of a dropped ticket.
    `test/seat/alerts.test.ts`: an open escalation rings once, a resolved one not.
12. **Review round 1, fix (1): a cut `abandon` (`ticket.md` → Decisions, round 1 (1)).** `src/runtime/escalation-step.ts`:
    `standingOf` reads the tickets by lane (`ticketLanes`: the open ones through `openTicketNumbers`, and those in
    `dropped/`), and applies an `abandon` record whose question has no `resolved` and whose ticket is in `dropped/`, as
    for an open ticket: the ticket's finished jobs that still hold unlanded work are abandoned, `dropOperation` finds the
    ticket in `dropped/` and makes no commit (its existing rule), the question is resolved `abandon` and the wake is
    left; the line says `the ticket already in <folder>`. A `round` record of a ticket out of the open lanes, and an
    `abandon` of a ticket in `done/` or in no lane, still change nothing; the abandon's reason now reads `no longer in
    planned/, active/ or dropped/`. Tests in `test/runtime/escalation-step.test.ts`: the cut abandon (resolved, one
    wake, HEAD unchanged, so no second drop commit, and run again changes nothing), and the two records that still
    change nothing. `docs/commands.md` → Seat sweep → **Escalations** names the exception.
13. **Review round 1, fix (2): `REVIEW_GIVEN` after a PASS (round 1 (2)).** `src/job/continuation.ts` → `reviewGiven`:
    after a PASS the message says `the review passed and names no blocking findings, so land job <id>, which it
    reviewed`, and `next` is `limen land <reviewed job>`; with no record on the branch, `… so no job of it is left to
    land` and `next` null; after a FAIL as before. A test in `test/cli/continue.test.ts` for the PASS; the FAIL test's
    name now says FAIL. `docs/commands.md` → Review rounds.
14. **Review round 1, fix (3): the record written exclusively (round 1 (3)).** `src/project/published-copy.ts` →
    `writeEscalationRecord` writes with `exclusive` (`src/atomic-write.ts`), so a record that has the question's name
    stays and the write fails with `EEXIST`. `seat/owner-channel.ts`: the "recorded already" answer is one function,
    `recordedAlready` (the same action exits 0 and writes nothing, the other exits 1), used for the record found before
    the write and, on `EEXIST`, for the record that won, read again; an `EEXIST` with no readable record of the question,
    and any other write failure, still exit 4. Tests: `test/project/published-copy.test.ts`, the writer onto an existing
    record fails with `EEXIST` and leaves it byte for byte, with no temp left; `test/seat/owner-channel.test.ts`, an
    `abandon` whose `round` record another action wrote between its check and its write (the test's `now`, which the
    action calls between the two) exits 1 and leaves the round's record byte for byte. `docs/seat/README.md` → The
    owner channel says so.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-178.fails test/cli/escalate.test.ts
test/cli/answer.test.ts test/job/rounds.test.ts test/seat/owner-channel.test.ts test/runtime/escalation-step.test.ts
test/project/project-wake.test.ts test/cli/continue.test.ts test/project/published-copy.test.ts` → exit 0 ("fail at
HEAD (exit 1)"), the main session's run after review round 1's fixes: 95 tests, 64 pass, 31 fail, each for the
expected reason (the run before the round, without `test/project/published-copy.test.ts`, had 93 and 29):

- `test/cli/escalate.test.ts`: all six (`limen escalate` and `ESCALATION_PARTS`, `ROUNDS_LEFT`, `TICKET_CLOSED`,
  `ESCALATED`, `NOT_COORDINATOR`): HEAD has no `escalate` command.
- `test/cli/answer.test.ts`: `QUESTION_ESCALATION` (HEAD reads no question of kind `escalation`).
- `test/job/rounds.test.ts`: the limit with resolved escalations, round 4 at 3 of 3 with one `round`, and
  `ROUNDS_SPENT`'s null `next` naming `limen escalate`.
- `test/seat/owner-channel.test.ts`: the four-action listing, `round` and `abandon` records, the same action again, the
  other action, the action whose question a `round` recorded after its check (round 1 (3)), the malformed id (HEAD
  exits 2: an unknown action).
- `test/project/published-copy.test.ts`: the file, at load (`SyntaxError`: HEAD's `src/project/published-copy.ts`
  exports no `escalationRecord`), so its exclusive-write test did not run at HEAD on its own; the round's own run
  before the fix (`## Proof`, fix (3)) shows it failing on the change's tree.
- `test/project/project-wake.test.ts`: the three escalation headers and the escalation's folder, and the six `hold` and
  `check` tests that read the wake's `key` (HEAD's field is `sha`).
- `test/runtime/escalation-step.test.ts`: the file, at load (`ERR_MODULE_NOT_FOUND`: HEAD has no
  `src/runtime/escalation-step.ts`).
- `test/cli/continue.test.ts`: the file, at load (`SyntaxError`: HEAD's `test/plant.ts` exports no
  `roundsEscalation`), so its `REVIEW_GIVEN` test did not run at HEAD on its own; `git grep -c 'REVIEW_GIVEN' HEAD --
  src test` → no match, so a test that expects that code cannot pass at HEAD.

## Proof

From the repository root. The rows of AC-1–AC-10, the rows marked "round 1", `npx tsc --noEmit`, `check.mjs` and
`npx biome check --error-on-warnings adrian-rebuild` ran again on the tree after the fixes of review round 1; the rows
without that mark between them are the first draft's runs.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/cli/escalate.test.ts` (AC-1) | 0 | 6 / 6 pass |
| `node --test test/cli/answer.test.ts` (AC-2) | 0 | 13 / 13 pass |
| `node --test test/job/rounds.test.ts` (AC-3) | 0 | 7 / 7 pass |
| `node --test test/seat/owner-channel.test.ts` (AC-4) | 0 | 52 / 52 pass |
| `node --test test/runtime/escalation-step.test.ts` (AC-5) | 0 | 9 / 9 pass |
| `node --test test/project/project-wake.test.ts` (AC-6) | 0 | 14 / 14 pass |
| `node --test --test-timeout=180000 test/cli/continue.test.ts` (AC-7) | 0 | 56 / 56 pass |
| `node --test --test-timeout=180000 test/cli/status.test.ts` (AC-8) | 0 | 56 / 56 pass |
| `node --test test/seat/alerts.test.ts` (AC-9) | 0 | 81 / 81 pass |
| `node --test test/runtime/context-message.test.ts` (AC-10) | 0 | 54 / 54 pass |
| `node --test test/project/published-copy.test.ts` (round 1 (3)) | 0 | 26 / 26 pass |
| `node --test --test-concurrency=4 test/registry.test.ts test/structure.test.ts test/references.test.ts test/templates.test.ts test/limit-registry.test.ts test/final-line.test.ts test/help.test.ts test/boundary.test.ts test/atomic-write.test.ts` (round 1) | 0 | 271 / 271 pass |
| `node --test --test-concurrency=4 test/job/continuation.test.ts test/cli/sweep.test.ts test/runtime/owner-step.test.ts test/runtime/hold-step.test.ts test/hook/wake.test.ts test/seat/land-owner.test.ts test/runtime/checks-step.test.ts` (round 1) | 0 | 182 / 182 pass |
| `node --test --test-concurrency=4 test/registry.test.ts test/structure.test.ts test/references.test.ts test/templates.test.ts test/limit-registry.test.ts test/final-line.test.ts test/help.test.ts` | 0 | 197 / 197 pass |
| `node --test --test-concurrency=4 test/runtime/checks-step.test.ts test/runtime/hold-step.test.ts test/runtime/owner-step.test.ts test/job/wake-text.test.ts test/cli/ask.test.ts test/cli/migrate.test.ts test/job/record.test.ts test/hook/wake.test.ts test/project/published-copy.test.ts test/cli/decide.test.ts test/seat/land-owner.test.ts test/job/continuation.test.ts` | 0 | 366 / 366 pass |
| `node --test --test-concurrency=4 test/cli/sweep.test.ts test/cli/spawn.test.ts test/cli/stats.test.ts test/cli/show.test.ts test/cli/abandon.test.ts test/cli/ticket.test.ts` | 0 | 333 / 333 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on AC-13's files | 0 | 17 files |
| `npx biome check --error-on-warnings` on the other changed code and test files | 0 | 16 files |
| `npx biome check --error-on-warnings` on AC-13's files, `test/cli/continue.test.ts`, `test/seat/owner-channel.test.ts`, `test/project/published-copy.test.ts`, `docs/commands.md` and `docs/seat/README.md` (round 1) | 0 | 20 files |
| `node adrian-rebuild/tools/check.mjs` (AC-13) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

Review round 1, each new test before its fix, on the tree of the change before the round (the round's code edits not
yet made):

- Fix (1): `node --test --test-name-pattern="already in dropped" test/runtime/escalation-step.test.ts` → exit 1, 1
  test, 1 fail: actual `[false, [], <head>, ["the owner's abandon of Q-003 in <root> changes nothing: its ticket F012
  is no longer in planned/ or active/"]]`, expected `[{ by: "abandon", at: "" }, ["escalation Q-003"], <head>, ["the
  owner abandoned F012 by Q-003 in <root>: 0 jobs abandoned, the ticket already in
  spec/features/dropped/2026-12/F012-login"]]`: the step applied nothing, left no wake and resolved nothing. The
  boundary test (a `round` of a dropped ticket, an `abandon` of a done one) failed too, only on the abandon's reason,
  `no longer in planned/ or active/` against the new `… planned/, active/ or dropped/`; both of its records changed
  nothing before as after.
- Fix (2): `node --test --test-timeout=180000 --test-name-pattern="REVIEW_GIVEN" test/cli/continue.test.ts` → exit 1,
  2 tests, 1 pass (the FAIL case), 1 fail (the PASS case): `next` was `limen continue <worker> 'Address the blocking
  findings of review <id> that limen show <id> --result prints.'` against the expected `limen land <worker>`, and the
  line `the review passed and names no blocking findings, so land job <worker>` was missing.
- Fix (3): `node --test --test-name-pattern="writeEscalationRecord" test/project/published-copy.test.ts` → exit 1, 1
  fail: `hasCode(second, "EEXIST")` was `false` and the record's bytes were the second write's (`abandon`), not the
  first's (`round`). `node --test --test-name-pattern="recorded after its check" test/seat/owner-channel.test.ts` →
  exit 1, 1 fail: actual `[0, <the abandon record>, ["Q-003"]]`, expected `[1, <the round record>, ["Q-003"]]`: the
  second action's write replaced the first's and exited 0.

The main session's runs (D-161 (a)): AC-12, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-178.gate` → exit 0 (3405 / 3405 tests before review round 1, 3410 / 3410 after its
fixes, and the tools' 800 / 800 each time); AC-11 → exit 0 (`## Fails before`).

AC-14 (judgment), as built: only the sweep's escalation step writes `resolved`, on an owner-channel record
(`resolveEscalation` has no other caller); `limen answer` refuses an escalation, and no command of the coordinator or
of a job takes a `round` or writes a limit; `roundLimit` counts the resolved escalations in the question files, with no
counter or limits key of its own; every refusal of `escalate`, `answer`, `continue` and the owner channel's actions is
tested to write nothing (the snapshot, or the record byte for byte).

## Deviations

1. **Files beyond Change's list.** `src/job/wake-text.ts` (the round line takes the ticket's limit), `src/registry.ts`
   (`QUESTION_ESCALATION` on `answer`, `REVIEW_GIVEN` on `continue`, the `askPart` comment), `seat/alerts.ts` (the
   alerts take the rule without the lane check, Decision (10)), `src/limit-registry.ts` and its generated row in
   `docs/setup.md` (the `review-rounds` reason names the owner's one more round), `test/help.test.ts` and
   `docs/commands.md`'s generated command list (the new entry), `test/registry.test.ts` (`escalate`'s `ids`),
   `test/cli/spawn.test.ts` (its two `ROUNDS_SPENT` tests follow the null `next`), `test/plant.ts` (`roundsRequest`
   became `roundsEscalation`, the escalate text the tests check, Decision (11)) and
   `test/runtime/context-message/owner-facing-coordinator.md` (the manual's sentence).
2. **The manual's budget (Change 10, T-09).** The new sentence is 11 bytes longer, which put the coordinator's message
   with every module on 3 ≈tokens over its budget (8519 of 8516). Step 6's same sentence gives up as many: "a review, a
   repair or a continue" → "a review, repair or continue", and "(3 rounds unless the project's limits set it)" → "(3
   rounds unless the project sets it)"; "3 rounds" stays, which the `limit: review-rounds` check reads. The budget test
   passes.
3. **`ESCALATION_WAITS`.** The ticket says a drop that refuses fails the step; the step turns a refusal of an abandon or
   of the drop into one environment failure, `ESCALATION_WAITS`, naming the refusal's code and message, so the sweep
   ends with an environment class as its other steps' failures do, not a refusal's exit 1.
4. **A record of another project's name** changes nothing and the step says why, beside the four cases of Decision (11):
   the record sits beside this project's state file, so a different name is a damaged or forged record.
5. **`REVIEW_GIVEN`'s instruction** is `Address the blocking findings of review <id> in main:<path>.`, and before a
   filing `… that limen show <id> --result prints.` (identifiers only, D-046 (1)). After a PASS `next` is no longer
   that continue but `limen land <reviewed job>`, by review round 1 (2) (`## Done` 13).
6. **Review round 1, beyond the three tests the round's Decisions name.** Two more tests: in
   `test/runtime/escalation-step.test.ts`, a `round` record of a ticket in `dropped/` and an `abandon` record of a
   ticket in `done/` still change nothing and say why (the boundary of fix (1)); in `test/seat/owner-channel.test.ts`,
   the race of fix (3) through the action itself, since the writer's test alone leaves the owner channel's answer on
   `EEXIST` untested. The existing FAIL test of `REVIEW_GIVEN` is renamed from "holds a verdict" to "holds a FAIL", so
   the two cases read apart.
7. **Review round 1, words the Decisions leave open.** The line of a finished cut abandon says `the ticket already in
   <folder>` (`dropOperation` reports that it moved nothing); an `abandon` record of a ticket in no lane it applies to
   says `no longer in planned/, active/ or dropped/` instead of `… planned/ or active/`, since `dropped/` now applies to
   it; a PASS whose branch no record names says `… so no job of it is left to land`, with `next` null as the Decision
   says; and an `EEXIST` whose record of the question does not read (a link or another file in its place) exits 4 as
   any failed write does, since no record that won is there to answer from.

## Unmeasured

- M-08 (owner touchpoints per landed ticket, by kind): an escalation is a touchpoint of kind `escalation`, counted on the
  seat by `limen stats` once R-076 lands.
- M-11 (rounds per ticket): the owner's one more round raises a ticket's limit; seen only on the seat.
- M-05 (owner commands outside owner-channel actions, target 0): `round` and `abandon` are owner-channel actions run
  over ssh with the account's forced command, which only the seat runs; the coordinator's delivery of the
  `escalation` wake is the seat's too.

## Open points

1. **A job can write `.limen/questions/`** and so forge `resolved: round` in a question file, which raises the ticket's
   limit; this is the class of `accepted-risk` A-006 (a job forging markers), as the ticket's Risk says of the records
   beside the copy.
2. **The wake's round line** (`Round: n of limit, the last: Limen starts no further review, repair or continue of FNNN`)
   still names no `limen escalate`; the refusal and the manual do (R-069 Decision (3)).
3. **A damaged question file stops the round count** (`review.md`, round 1, note 2, accepted): a
   `.limen/questions/Q-NNN.json` of any kind that does not read now stops every ticket's spawn, review and continue
   (exit 4), and a completion wake of a ticket's job reads as "" with the damage put on that job, since the round line
   reads the question files. A damaged file may be a resolved `round` of the ticket, so its limit cannot be known: the
   rule R-069 gave a record that does not read (`countedRecord`). The error names the file, and a person sets it aside.
4. **A record that changes nothing says so on every sweep** (`review.md`, round 1, note 5, accepted): such a record,
   such as the owner's `round` on a question of kind `decision`, prints its line on every sweep for good, and the owner
   channel cannot remove it. Change 1 asks the step to print why such a record changes nothing, and a silent record
   would hide an owner's mistake; root moves the record aside, as with a hold record (`## Deployment`).
5. **Two names for a moment** (`review.md`, round 2, note 1, accepted): the exclusive write links the temp onto the
   record before it removes the temp, so the losing owner action of two on one question, reading right after its
   `EEXIST`, can meet the record as BAD_DATA ("2 names") and exit 4 with advice to move it aside, which would remove
   the winning record. It needs two owner actions within microseconds; its worst end is an unresolved escalation the
   owner acts on again. A fix reads the record again on that BAD_DATA, or names the race in the message.
