<!-- PL: Ticket R-178 (A-015 L3, T-05 3a; D-235): po wyczerpaniu rund recenzji ticketu Limen odmawia dalszych rund,
ale eskalacja do właściciela nie istnieje w kodzie, a `next` odmowy to tylko prośba w prozie. Zmiana: `limen
escalate FNNN` z czterema sprawdzanymi częściami tworzy pytanie Q-NNN rodzaju `escalation`, które zamyka tylko akcja
kanału właściciela (`round` albo `abandon`), stosowana przez krok sweepa; `limen answer` jej odmawia, a `limen continue`
recenzenta z werdyktem też odmawia. Stan: zrobiony w nocy 7/8.12 (delegated); w Decisions noc rozstrzygnęła BLOCKED
(`next` null według T-37) i poprawki rundy recenzji 1, jako ustawienia nocne do potwierdzenia rano. -->

# R-178 `limen escalate` and the owner's resolution

## Problem

A-015 (high), its Decision, quoted from `audit.md`: "L3: when exhausted, spawn of review and repair for the ticket
refuses, Limen wakes the coordinator and rings me. … `limen escalate`, which checks in code that four parts are present
and non-empty (what the problem is, what was tried, why it failed, proposed alternatives) and stores it with the ticket.
Resolutions through the owner channel: +1 round or `abandon`; the coordinator may propose splitting the ticket. No 'land
despite FAIL'."

T-05 3a, quoted from `taste.md`: "Escalation after the review rounds are used up (A-015): `limen escalate` creates a
question Q-NNN of kind `escalation`, and only an action of the owner channel closes it: one more round for FNNN, or
`abandon` (A-015, z. 16). `decide --answers` on a question of kind `escalation` exits with code 1, with the exact
owner-channel commands in `next` (z. 12); the footer shows the Q-NNN under "Waiting for you" with that command, and the
bell sends `escalation` (A-066). After one more round, Limen wakes the coordinator with a computed header, and the
coordinator continues the job in the same worktree (3) with the reviewer's findings as its brief. Splitting the ticket
is `abandon` through the owner channel, then new tickets in the normal way". T-05 (5): "A question uses no round
(A-015)." T-05's Check: "one more round from the owner channel raises the ticket's round limit by 1, closes the Q-NNN
and wakes the coordinator".

D-235 (3), quoted from `plan.md`: "R-178 "`limen escalate` and the owner's resolution": T-05 3a's question of kind
`escalation` with four checked parts, `limen answer` refusing it, `limen status` and the bell, and the owner channel's
one more round and `abandon`, applied by a sweep step (L3's second half)." D-237 (3) gives `decide --answers` and its
refusal of an `escalation` to R-180; the footer is R-073's.

The note of `## Tickets` from R-177's Open point 3 (D-092): "a `limen continue` of a reviewer whose record already
holds a verdict reviews the same candidate again, counts one more round and files one more review; R-178, which handles
the rounds past the limit and the continue after one more round, decides whether such a continue refuses."

Facts at `d982cc3a` (`adrian-rebuild/evidence/inventories/R-069.md` → 2, read again at this commit):
1. `src/job/rounds.ts`: `ticketRounds` counts a ticket's rounds from live and archived records by its number;
   `roundLimit(root)` is `maxReviewRounds` of the published limits file, else 3 (`review-rounds` in
   `src/limit-registry.ts`); `requireRoundLeft` refuses with `ROUNDS_SPENT`, whose `next` is the ready owner request
   "do you raise maxReviewRounds, or drop the ticket?" (R-069 Decision (3): "the refusal's `next` says to tell the owner
   until R-178 names `limen escalate`"). The wake of the job that spent the last round says so in its header
   (`Round: 3 of 3, the last: …`, `src/job/wake-text.ts`).
2. Questions (R-068, R-145): a coordinator's question is `.limen/questions/Q-NNN.json`, a job's lives in its record;
   `Question` (`src/job/record.ts`) has `kind` of `QUESTION_KINDS = ["decision", "request"]`, the text parts of
   `QUESTION_TEXTS`, an optional `ticket` (a coordinator's question names its ticket, R-145 Decision (4)) and `answer`
   (`source`, `quote`, `commit`, `at`). `isOpen` (`src/owner/questions.ts`): no answer, and the asking job not
   abandoned. `limen ask` (`src/registry.ts`, `src/owner/question-changes.ts` `askOwner`) and `limen answer`
   (`answerQuestion`, refusing a closed question with `QUESTION_CLOSED`). `limen status` lists open questions through
   `questionLines`; `maxOpenDecisions` counts only `decision`.
3. The bell: `seat/alerts.ts` `EVENTS` holds `{ from: "question", kind: "escalation", event: "escalation" }` and
   `escalationAlerts` rings once for each open question of the project past `wakeGraceMs`, of any kind.
4. The owner channel (`seat/owner-channel.ts`): one table `ACTIONS` (`hold`, `land-owner`; its comment "R-069 adds
   one"), the forced command splitting `SSH_ORIGINAL_COMMAND` on spaces, an unknown action exit 2 naming the known ones.
   Under ssh an action reads no entry of root's; it writes records beside the published copy
   (`src/project/published-copy.ts`: the hold record `<id>.hold`, the land-owner records `<id>.owner/<sha>`, read by
   `readOwnerRecords`), which a step of the seat sweep applies on the agents' account: `src/runtime/owner-step.ts`
   (`ownerStep`, called from `src/runtime/sweeping.ts`), which runs only when no job of the project runs, under the
   jobs lock (§7 D3).
5. A project's wake (`src/project/project-wake.ts`): `.limen/project-wakes/<kind>-<sha12>/`, kinds `hold` and `check`
   in `KINDS`, each with a header the coordinator's hook computes at delivery from what Limen validated.
6. `limen abandon <job>` (`src/job/abandoning.ts` `abandonJob`) keeps a finished job's work on `limen/abandon/<id>`
   and closes the question its job asked; `limen ticket drop` is `dropOperation` (`src/spec/ticket-moves.ts`), a
   Limen commit on `main` with its `Limen-Command:` trailer.
7. `limen continue` (`src/job/continuation.ts`) of a reviewer: since R-177 the continuation carries its parent's
   candidate and criteria, so it reviews the same candidate again and its verdict counts one more round.

Rules: z. 1 (a hard limit that escalates), z. 12, z. 14, z. 16, T-05 3a, T-15 (literal labels), T-25 (1) (one module
counts rounds), T-18 (refusals with `next`), T-09 (the manual's budget).

## Change

1. Tests first, failing at `d982cc3a`:
   - `test/cli/escalate.test.ts` (new): the coordinator's `limen escalate F012 --problem <t> --tried <t> --why <t>
     --alternatives <t>` with F012's count at its limit exits 0, writes `.limen/questions/Q-NNN.json` of kind
     `escalation` with `ticket: "F012"` and the four parts, and says the Q-NNN; each refusal exits 1 and writes nothing:
     a part missing or blank (`ESCALATION_PARTS`, naming every missing part), a ticket below its limit (`ROUNDS_LEFT`,
     naming its count and limit), a ticket not in `planned/` or `active/` (`TICKET_CLOSED`), a ticket with an open
     escalation (`ESCALATED`, naming its Q-NNN), and a call from a job's scope (the coordinator-only refusal).
   - `test/cli/answer.test.ts`: `limen answer Q-NNN --source … --quote …` on an open escalation exits 1 with
     `QUESTION_ESCALATION`, its `next` naming the owner channel's `round <project> Q-NNN` and `abandon <project>
     Q-NNN`, and the question's file is unchanged byte for byte.
   - `test/job/rounds.test.ts`: a ticket's limit is `maxReviewRounds` plus the number of its escalations resolved by
     `round`, so a ticket at 3 of 3 with one such escalation has a round left and takes round 4; `ROUNDS_SPENT`'s `next`
     is `limen escalate <FNNN> --problem "…" --tried "…" --why "…" --alternatives "…"`.
   - `test/seat/owner-channel.test.ts`: the actions `round <project> <Q-NNN>` and `abandon <project> <Q-NNN>` write the
     escalation record beside the state file (JSON with the project's name, the question, the action and the time,
     mode 0644), the same action again changes nothing, the other action for the same question exits 1 and writes
     nothing, a malformed question id exits 1 and writes nothing, and an unknown action still exits 2 naming all four.
   - `test/runtime/escalation-step.test.ts` (new): the sweep's escalation step, with no job of the project running,
     applies a `round` record: the question gets `resolved: { by: "round", at }`, the ticket's limit rises by 1, and one
     project wake of kind `escalation` is left; applies an `abandon` record: the question resolved `abandon`, each
     finished job of the ticket that holds unlanded work abandoned as `limen abandon` does (its work on
     `limen/abandon/<id>`), the ticket dropped by `dropOperation` with the reason naming the Q-NNN, and one wake; a
     record of a question that is resolved, of another kind or missing changes nothing and prints why; with a job of
     the project running it prints a wait line and changes nothing; run again it changes nothing.
   - `test/project/project-wake.test.ts`: the header of a wake of kind `escalation` for each resolution (golden), and
     none when its question no longer reads.
   - `test/cli/continue.test.ts`: `limen continue` of a reviewer whose record holds a verdict exits 1 with
     `REVIEW_GIVEN`, its `next` the continue of the reviewed job, records unchanged; a reviewer that ended with no
     verdict continues as before.
   - `test/cli/status.test.ts`: an open escalation is listed with its four parts under T-15's labels and the two owner
     channel actions; a resolved one is not listed, nor one whose ticket was dropped.
   - `test/seat/alerts.test.ts`: an open escalation past the grace rings `escalation` once; a resolved one does not.
2. `src/job/record.ts`: `QUESTION_KINDS` gains `escalation`; `Question` gains the optional texts `problem`, `tried`,
   `why` and `alternatives` (in `QUESTION_TEXTS`) and the optional `resolved: { by: "round" | "abandon"; at: string }`,
   parsed by the same reader; a record or file written before holds none of them (R-021's rule of optional fields).
3. `src/owner/escalation.ts` (new): the operation of `limen escalate` (T-38): the registered coordinator only; the
   ticket in `planned/` or `active/`; its count at its limit (`src/job/rounds.ts`); no open escalation of the ticket;
   the four parts present and non-empty; then the question file through the writer of
   `src/owner/question-changes.ts`. `src/commands/escalate.ts` (new) and the registry entry `escalate` (object `owner`,
   kind `change`, the positional `FNNN` and the four flags, its refusals, an example).
4. `src/owner/questions.ts`: `isOpen` is false for a resolved question and for an escalation whose ticket is no
   longer in `planned/` or `active/` (Decision (4)); `questionLines` renders an escalation with the
   labels "Problem", "Tried", "Why it failed", "Alternatives" and the owner channel's two actions.
   `src/owner/question-changes.ts`: `answerQuestion` refuses an escalation with `QUESTION_ESCALATION` (fact 2, T-05 3a).
5. `src/job/rounds.ts`: the ticket's limit adds its escalations resolved by `round`, read from the question files by
   the one reader of questions; `ROUNDS_SPENT`'s `next` names `limen escalate` (R-069 Decision (3)); its head comment
   loses "Until R-178 adds `limen escalate`".
6. `seat/owner-channel.ts`: the actions `round` and `abandon` in `ACTIONS`, each `<action> <project> <Q-NNN>`,
   finding the project as `hold` does and writing the escalation record `<id>.escalation/<Q-NNN>` beside the state file
   (one file per question, so one owner action per escalation); the comment "R-069 adds one" goes.
   `src/project/published-copy.ts`: the record's layout and its reader, as for the land-owner records.
7. `src/runtime/escalation-step.ts` (new), called from `src/runtime/sweeping.ts` after the owner step: applies each
   escalation record of the project when no job of the project runs, under the jobs lock, as fact 4's step does; `round`
   resolves the question; `abandon` abandons the ticket's finished jobs that hold unlanded work through
   `abandonJob`'s operation and drops the ticket through `dropOperation`, then resolves the question; each leaves a
   project wake of kind `escalation`.
8. `src/project/project-wake.ts`: the kind `escalation`, its folder keyed by the question's id, its header computed at
   delivery from the question file: for `round`, "Escalation Q-NNN of FNNN: the owner gave one more round, <n> of
   <limit>; continue job <id> with the filed review's findings" (the ticket's newest writing job), and for `abandon`,
   "Escalation Q-NNN of FNNN: the owner abandoned FNNN; its work is kept on limen/abandon/<id>".
9. `src/job/continuation.ts`: a continue of a reviewer whose record holds a verdict refuses with `REVIEW_GIVEN`
   (Decision (5)), before any write.
10. `templates/manual.md`, "Default loop" step 6: "when it refuses, tell the owner what remains and what it cost"
    becomes "when it refuses, run `limen escalate` with what remains and what it cost"; the context message stays within
    its budget (T-09).
11. `docs/commands.md` (`limen escalate`, `limen answer`'s refusal), `docs/jobs.md` (the round limit and its raise),
    `docs/seat/README.md` → The owner channel (the actions `round` and `abandon`) and → Sweep (the escalation step).

## Out of scope

- `limen decide --answers` and its refusal of an `escalation`: R-180 (D-237 (3)).
- The footer's "Waiting for you": R-073. Escalations in `limen stats`: R-076 (D-241).
- Land's conditions: R-071, which reads no escalation (Decision (4)).
- A task that names the filed findings for the continue after one more round: R-183.

## Acceptance

- AC-1: `node --test test/cli/escalate.test.ts` → exit 0.
- AC-2: `node --test test/cli/answer.test.ts` → exit 0.
- AC-3: `node --test test/job/rounds.test.ts` → exit 0.
- AC-4: `node --test test/seat/owner-channel.test.ts` → exit 0.
- AC-5: `node --test test/runtime/escalation-step.test.ts` → exit 0.
- AC-6: `node --test test/project/project-wake.test.ts` → exit 0.
- AC-7: `node --test test/cli/continue.test.ts` → exit 0.
- AC-8: `node --test test/cli/status.test.ts` → exit 0.
- AC-9: `node --test test/seat/alerts.test.ts` → exit 0.
- AC-10: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-11: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-178.fails
  test/cli/escalate.test.ts test/cli/answer.test.ts test/job/rounds.test.ts test/seat/owner-channel.test.ts
  test/runtime/escalation-step.test.ts test/project/project-wake.test.ts test/cli/continue.test.ts` → exit 0; its run in
  `outcome.md` → `## Fails before`.
- AC-12: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-178.gate` → exit 0.
- AC-13: `npx biome check --error-on-warnings src/owner seat/owner-channel.ts src/runtime/escalation-step.ts
  src/runtime/sweeping.ts src/job/rounds.ts src/job/record.ts src/job/continuation.ts src/project/project-wake.ts
  src/project/published-copy.ts src/commands/escalate.ts src/registry.ts test/cli/escalate.test.ts
  test/runtime/escalation-step.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-14 (judgment): only an owner-channel action closes an escalation; no command of the coordinator or of a job
  raises a ticket's limit or resolves an escalation; the limit is computed from records and question files, with no
  counter of its own; a refusal writes nothing.

## Migration

None: the new question kind, texts and `resolved` are optional fields a file written before lacks; the escalation
records are a new file beside the copy; `ROUNDS_SPENT` keeps its code and changes only its `next`.

## Risk

- The owner channel's actions write as root's channel account beside the copy; a record the agents' account forges
  there could only resolve an open escalation (the step checks the question's kind and state), not write code or a
  limit, and `accepted-risk` A-006's deliberate forgery of markers by a job covers the class.
- An `abandon` drops the ticket and abandons its jobs: the work stays on `limen/abandon/<id>`, so nothing is lost.

## Rollback

`git revert $(git log --format=%H --grep='^R-178:' adrian-rebuild)`. A question file of kind `escalation` does not
read under the reverted kinds, so a rollback on the seat restores `.limen/` from `## Deployment` 0.1's snapshot, as for
every format change (`## Stages` → conventions).

## Decisions

- 2026-12-07 (settled by `limen-rebuild-92` under D-183, how a decided fix is built, Adrian's to overturn; the
  inventory's "Not settled" points 4, 5 and 7 and R-177's Open point 3):
  (1) The escalation lives in `.limen/questions/Q-NNN.json` as a coordinator's question of kind `escalation` naming its
  ticket, since T-05 3a says `limen escalate` "creates a question Q-NNN"; A-015's "stores it with the ticket" is met
  by the question's `ticket`, which a coordinator's question already holds (R-145 Decision (4)).
  (2) The owner channel's actions are `round <project> <Q-NNN>` and `abandon <project> <Q-NNN>` (A-015's "+1 round or
  `abandon`"), in the form of `hold <project> <commit>`; the forced command's names are apart from `limen`'s commands,
  so `abandon` there is no `limen abandon <job>`. The owner's `abandon` closes the escalation, abandons each finished
  job of the ticket that holds unlanded work as `limen abandon` does, and drops the ticket, since T-05 3a reads
  "Splitting the ticket is `abandon` through the owner channel, then new tickets in the normal way".
  (3) A ticket's limit is `maxReviewRounds` plus its escalations resolved by `round`, computed from the question files,
  so no counter or limits key of its own exists (T-25 (1)); T-05's Check: "raises the ticket's round limit by 1".
  (4) Land and an open escalation (point 7): land reads no escalation (`plan.md` → D-243 (6)), so an escalation whose
  ticket left `planned/` and `active/` (landed or dropped) is no longer open: `isOpen` is false for it, `limen status`
  and the bell skip it, and the step applies no owner record of it and says why.
  (5) R-177's Open point 3: `limen continue` of a reviewer whose record holds a verdict refuses (`REVIEW_GIVEN`), with
  the continue of the reviewed job as `next`: a second review of the same candidate is a re-roll of a verdict, which
  A-013's Decision ("The coordinator cannot override a FAIL") and z. 17 rule out; a reviewer that ended with no verdict
  (a limit, a stall) continues as today.
  (6) The four parts are the flags `--problem`, `--tried`, `--why` and `--alternatives`, in A-015 L3's order, each one
  non-empty text, rendered with the labels "Problem", "Tried", "Why it failed" and "Alternatives" (T-15).
  (7) `limen escalate` needs the ticket's count at its limit (`ROUNDS_LEFT` below it) and allows one open escalation
  per ticket (`ESCALATED`), so an escalation is only what A-015 L3 makes it.
  (8) Both resolutions leave a project wake of kind `escalation`, its header computed at delivery (fact 5): T-05 3a
  asks for the wake after one more round, and the coordinator learns of an `abandon` the same way. The owner channel's
  action checks only the question id's form, since under ssh it reads no entry of the agents' `.limen/`; the sweep's
  step checks the question.
- 2026-12-07 (settled by the night run of 2026-12-07/08 under D-183 and D-186, on the first implementer's `BLOCKED`;
  night defaults, for Adrian to confirm in the morning; they replace what Change 1 and Change 5 say of these `next`
  values):
  (9) T-37 and D-046 (1) settle the two `next` values: "`next` is a Limen command with concrete values (the branch,
  the group id; never a placeholder or prose), or `null`" (T-37), and "a refusal's `next` is a Limen command only when
  its successor is a fixed command or is built from identifiers of the call … otherwise it is `null`, and the sentence
  stays on stderr" (D-046 (1)); `test/final-line.ts` → `checkNext` enforces it in every test. So `ROUNDS_SPENT`'s
  `next` is `null`, and its stderr names `limen escalate <FNNN> --problem <text> --tried <text> --why <text>
  --alternatives <text>` with the ticket's real number, since the four texts are the coordinator's to write and a
  runnable "…" would file an escalation of four "…"; `QUESTION_ESCALATION`'s `next` is `null`, and its stderr names the
  owner channel's `round <project> <Q-NNN>` and `abandon <project> <Q-NNN>` with the project's name and the real
  question id, saying only the owner runs them; `limen status` lists them too (Change 4). The tests check the stderr
  line and `next: null`; `checkNext` does not change. R-180's refusal of `decide --answers` on an escalation takes the
  same form (T-05 3a's "the exact owner-channel commands in `next`" read under T-37).
  (10) Decision (4) holds for `limen status`, `limen escalate`'s `ESCALATED` check and the sweep's step, which run on
  the agents' account and read the checkout's lanes; the bell reads no lane of `spec/`, since the alerts' account
  reads a project only through the passage its install grants to `.limen` and the published copy, and a lane it could
  not list would fail the project's question alerts exactly while an escalation is open. The bell rings an escalation
  that has no `resolved`; one whose ticket left `planned/` and `active/` before its grace rings at most once, its key
  keeping it from ringing again. One rule of an open question stays in `src/owner/questions.ts`, with the lane check a
  part that the alerts do not take; the alerts test covers a resolved escalation (no ring).
  (11) The first implementer's other plans are accepted as technical choices (D-183): `ProjectWake`'s `sha` becomes a
  key (the commit for `hold` and `check`, the question id for `escalation`), with `hook/wake.ts`,
  `test/project/project-wake.test.ts` and `test/runtime/checks-step.test.ts` following; `roundLimit(root, ticket)`
  stays synchronous, with one synchronous reader of the coordinator's question files in `src/owner/questions.ts`, and
  `test/plant.ts` → `roundsRequest` follows `ROUNDS_SPENT`; the step prints nothing for a record whose own action
  already resolved its question, and prints why for one resolved by the other action, of another kind, missing, or
  whose ticket left `planned/` and `active/`; on `abandon` the step abandons through `abandonJob` each finished job of
  the ticket that holds unlanded work, is not abandoned, and whose worktree no newer job holds, then drops the ticket
  through `dropOperation` with a reason naming the Q-NNN, then resolves the question and leaves the wake, and a drop
  that refuses fails the step, so the next sweep resumes at the drop; `REVIEW_GIVEN`'s `next` is `limen continue
  <reviewed job> "<instruction>"` built from the reviewer's id and its filed review's path (identifiers, D-046 (1));
  the escalation record carries a `version` field, as the hold and land-owner records do; in the `round` wake's header
  `<n>` is the ticket's count plus 1 and `<limit>` the raised limit, and the job named is the ticket's newest writing
  job among the live records.
- 2026-12-08, review round 1 (`review.md`; PASS with six notes, three to fix; settled by the night run under D-183,
  how a decided fix is built):
  (1) Note 1, a cut `abandon`: an `abandon` record whose question has no `resolved` and whose ticket is in `dropped/`
  finishes without the drop: the step abandons the ticket's finished jobs that still hold unlanded work (as Decision
  (11) says), resolves the question `abandon` and leaves the wake, since the owner asked for exactly that end and the
  ticket already has it; a `round` record whose ticket left the open lanes, and an `abandon` whose ticket is in
  `done/`, still change nothing and say why (Decision (4)). A test in `test/runtime/escalation-step.test.ts`: a
  question unresolved with its ticket already in `dropped/` and an `abandon` record → resolved `abandon`, one wake, no
  second drop commit, and run again changes nothing; `outcome.md` → Open point 1 goes.
  (2) Note 3, `REVIEW_GIVEN`'s `next`: after a FAIL it stays the continue of the reviewed job with the findings
  (Decision (11)); after a PASS it is `limen land <reviewed job>`, the PASS's successor, built from identifiers
  (D-046 (1)), and the stderr line says the review passed and names no blocking findings; null when no record names
  the branch, as before. A test in `test/cli/continue.test.ts` for the PASS case.
  (3) Note 4, two owner actions at once: `writeEscalationRecord` writes with `exclusive` (`src/atomic-write.ts`), so
  of two actions on one question only the first writes; the other, on `EEXIST`, reads the record that won and answers
  as the "recorded already" check does (the same action exits 0 and writes nothing, the other exits 1). A test in
  `test/seat/owner-channel.test.ts` or `test/project/published-copy.test.ts`: `writeEscalationRecord` onto an existing
  record fails with `EEXIST` and leaves it byte for byte.
  Notes 2, 5 and 6 are accepted (`review.md`, round 1); notes 2 and 5 go to `outcome.md` → Open points.
