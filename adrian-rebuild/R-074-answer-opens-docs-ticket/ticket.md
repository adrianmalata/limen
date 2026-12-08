<!-- PL: Ticket R-074 (T-05 (4), D-239, D-242 (4)): po odpowiedzi właściciela (`limen decide --answers Q-NNN`, R-180)
nic nie otwiera ticketu, który zapisze decyzję w `docs/`, więc decyzja żyje tylko w `.limen/`. Zmiana: zaraz po zapisie
odpowiedzi `decide --answers` otwiera przez operacje `ticket new` i `ticket commit` (commit Limena na `main`) ticket
`planned/` "Record decision Q-NNN in docs/" z kryteriami (Judgment: `docs/` opisuje decyzję; Check: rejestr
`docs/decisions.md` zawiera Q-NNN); do tego dwie uwagi recenzji R-180 (ponowny przebieg bierze tylko wpis aktywny, test
wyścigu). Stan: zrobiony w nocy 7/8.12 (delegated); Decisions (1)–(5) to ustawienia nocne do potwierdzenia rano. -->

# R-074 An answered question opens the ticket that records it in `docs/`

## Problem

T-05 (4), quoted from `taste.md`: "After Adrian's answer, Limen itself opens a ticket "record decision Q-NNN in
`docs/`" with its criteria written up front (`Judgment`: `docs/` describes the decision; `Check`: the decision register
contains Q-NNN), through the normal review path (z. 34, z. 36)."

D-239, quoted from `plan.md`: "R-074 depends on R-180. T-05 (4) opens the ticket "record decision Q-NNN in `docs/`"
"After Adrian's answer", and the owner's answer to a question is `limen decide --answers Q-NNN` (T-05 (3)), which D-237
(3) made R-180's; `limen answer` is the coordinator's answer from sources, whose quote already stands in a file on
`main` (T-05 (2)), so a ticket that records it again would spend a job on what the sources hold. R-074 reads the
answer's record that R-180 writes".

D-242 (4), quoted from `plan.md`: "R-074: right after R-180's record, `limen decide --answers` opens, through the
operation of `limen ticket new` (a Limen commit on `main`), a `planned/` ticket "Record decision Q-NNN in docs/" with
its criteria written up front, `Judgment`: `docs/` describes the decision, and `Check`: the decision register
`docs/decisions.md` names Q-NNN (T-05 (4)); a failure of that commit leaves the decision recorded and names the call
that opens the ticket in `next`; `limen answer` opens none (D-239)."

R-180's review, round 1 (`adrian-rebuild/R-180-decide-answers/review.md`), notes 1 and 2, given to this ticket under
D-092 because it rewrites `decide --answers`'s apply: "a re-run that finds a cut run's entry takes any entry whose
`answers` names the question, whatever its state, so an entry revoked or superseded after the cut still closes the
question and the job continues with its old text"; "no test covers `closeQuestion`'s `STATE_CHANGED` branch (the
question closed by another command between validate and the re-read under the questions lock), which T-38's Check asks
of a re-read".

Facts at the commit of R-180 (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. `limen decide --answers` (`src/owner/decision-changes.ts`, R-180): validate finds the question through `openEntry`
   of `src/owner/question-changes.ts`; apply, under the decisions lock, runs `closeQuestion`, which takes the questions
   lock, reads the question again (a refusal there is `STATE_CHANGED`), takes the entry that already `answers` it
   (`answering`, any decision whose `answers` names it) or writes a new one, then writes the owner's answer `{ decision,
   quote, at }` through `writeAnswer`. `src/commands/decide.ts` prints the entry's line, "<Q-NNN> is closed by <D-NNN>",
   and `next` from `answerNext` (the continue of the asking job, or null).
2. `limen ticket new` (`src/spec/ticket-folders.ts` `newTicket`): checks the title (`newTicketRefusal`,
   `TICKET_CHECK_FAILED`), writes `spec/features/planned/<FNNN>-<slug>/ticket.md` from the project's template with the
   next free number (`withNextTicketCode`), exclusively, uncommitted, and returns `ids.ticket`; a survey ticket's
   `## Acceptance` is written by `withCriteria` with `criterionLine` (T-25 (1)). `limen ticket commit FNNN`
   (`src/spec/ticket-moves.ts` `ticketCommitOperation`) makes the one commit `Ticket FNNN: <title>` with the trailer
   `Limen-Command: ticket commit FNNN` of the ticket's folder and the board, through the project's hooks.
3. A Check criterion is a shell command the criteria runner runs at the ticket's commit (the survey's `test -s …`); a
   Judgment with no scope is allowed (R-063 Decision 1).

Rules: T-05 (4), z. 34, z. 36, T-25 (one writer of a ticket's criteria), T-37 and D-046 (1) (`next`), T-38 (validate,
lock, apply; a cut run continues when run again; a race test for a re-read), T-02.

## Change

1. Tests first, failing at the commit of R-180:
   - `test/cli/decide.test.ts`: `limen decide --answers Q-001 …` that records the answer also opens and commits
     `spec/features/planned/<FNNN>-record-decision-q-001-in-docs/ticket.md`, titled "Record decision Q-001 in docs/",
     whose `## Outcome` names the decision's id, the question and the decision's text on one line, and whose
     `## Acceptance` holds `AC-1` kind `judgment` "docs/ describes decision <D-NNN>, the owner's answer to Q-001." and
     `AC-2` kind `check` `grep -qw Q-001 docs/decisions.md`; HEAD's newest commit is `Ticket <FNNN>: Record decision
     Q-001 in docs/` with the trailer `Limen-Command: ticket commit <FNNN>`; the command's text names the ticket and
     `ids` holds both `question` and `ticket`; `next` stays the continue of the asking job.
   - `test/cli/decide.test.ts`: a commit that the project's hook refuses leaves the entry and the answer written and the
     ticket's file uncommitted, exits with the commit's failure, and its `next` is `limen ticket commit <FNNN>`.
   - `test/cli/decide.test.ts`: a run cut after its entry's write whose entry was revoked before the run again writes a
     new entry and closes the question with it, not with the revoked one (R-180 note 1).
   - `test/cli/decide.test.ts`: a question closed by another command between validate and apply (a hook of the test
     between them, as `test/operation.test.ts` does for the runner) ends in `STATE_CHANGED`, exit 3, with no entry, no
     answer and no ticket written (R-180 note 2).
   - `test/cli/answer.test.ts`: `limen answer` opens no ticket (D-239).
2. `src/owner/decision-changes.ts`: `answering` takes only an active entry (`decisionState`), so a cut run's entry that
   was revoked or superseded since is not reused; after `writeAnswer`, the apply opens the ticket through `newTicket`'s
   writer with its criteria (one writer of criteria, `withCriteria` and `criterionLine`, exported from
   `src/spec/ticket-folders.ts` as needed) and commits it through `ticketCommitOperation`; the ticket's steps run after
   both locks are released, so a refusal of the commit leaves the record and the answer as they are.
3. A failure of the ticket's commit is reported with its own class and code, the stderr saying the decision is recorded
   and the question closed, and `next` `limen ticket commit <FNNN>` (identifiers, D-046 (1)); a failure before the
   ticket's file exists has `next` null and names on stderr that the ticket was not opened.
4. `src/commands/decide.ts`: the text names the opened ticket's path and number; `ids.ticket`.
5. `src/registry.ts`, entry `decide`: the comment and `ids` follow (`question`, `ticket`); `docs/commands.md`
   (generated parts and the `--answers` paragraph) and `docs/jobs.md` where it says what an owner's answer does.

## Out of scope

- `limen answer` (the coordinator's answer from sources) opens no ticket (D-239).
- The register's form: `docs/decisions.md` is the file the Check names; its layout is the job's that works the ticket.
- Owner touchpoints in `limen stats`: R-076.

## Acceptance

- AC-1: `node --test test/cli/decide.test.ts` → exit 0.
- AC-2: `node --test test/cli/answer.test.ts` → exit 0.
- AC-3: `node --test test/help.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-074.fails
  test/cli/decide.test.ts test/cli/answer.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-074.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/owner src/spec/ticket-folders.ts src/commands/decide.ts
  src/registry.ts test/cli/decide.test.ts test/cli/answer.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-7 (judgment): the ticket is opened only by `decide --answers`, after the answer is written, through the writers of
  `limen ticket new` and `limen ticket commit`; its criteria are written by the one writer of criteria; a failure after
  the answer leaves the record and the answer, and its `next` is a `limen` command of identifiers or null.

## Migration

None: a new ticket in `planned/` through the existing commands' writers; no format changes.

## Risk

- The answer and the ticket are separate steps: a run cut between them leaves the question answered and no ticket; the
  stderr of a failure names it, and the coordinator opens it with `limen ticket new` and `limen ticket commit`. A cut
  run of the process itself (a kill) leaves no message; `limen status` lists no open question then, and the decision
  stays in `.limen/decisions/` with its `answers`.
- The decision's text goes into a committed ticket on `main`: it is the coordinator's English text of the owner's
  words, already recorded in `.limen/`, and the owner channel publishes `main` under the coverage rule (A-006).

## Rollback

`git revert $(git log --format=%H --grep='^R-074:' adrian-rebuild)`. A ticket it opened stays in `planned/` as any
other ticket.

## Decisions

- 2026-12-08 (settled by the night run of 2026-12-07/08 under D-183 and D-186 while writing this ticket from D-242 (4)
  and R-180's review; night defaults, for Adrian to confirm in the morning):
  (1) "Through the operation of `limen ticket new` (a Limen commit on `main`)" is `ticket new`'s writer followed by
  `ticket commit`'s operation, since `ticket new` alone writes an uncommitted file (fact 2); one commit `Ticket FNNN:
  …` as every ticket's.
  (2) "Names the call that opens the ticket in `next`": after the ticket's file exists, the call is `limen ticket
  commit <FNNN>` (identifiers, D-046 (1)); before it exists, no `limen` command of identifiers opens it with its
  criteria, so `next` is null and stderr names what was not done (T-37).
  (3) The ticket's `## Outcome` names the decision's id, the question and the decision's text on one line, so the job
  that works it needs no read of `.limen/`; its Check is `grep -qw Q-NNN docs/decisions.md`, the register T-05 (4)
  names.
  (4) R-180's review notes 1 and 2 are fixed here (D-092): only an active entry is reused by a cut run, and a race
  test covers `closeQuestion`'s re-read.
- 2026-12-08, review round 1 (`review.md`; PASS with seven notes; settled by the night run under D-183, a night default
  for Adrian to confirm):
  (5) A failure of the ticket's steps after the record keeps its own class and code, a refusal of `ticket commit`
  included (exit 1), as Change 3 says: the ticket is a step after the record whose `next` continues it (T-38 (3)), and
  a refusal there names a condition the coordinator mends before that `next` (a ticket check, the board), while
  `stepFailure`, which `ticket done`'s marker step uses, would make it `REFUSED_AFTER_VALIDATE` (internal, exit 5),
  naming nothing to mend; T-38 (1) governs validate, which still refuses before any write; the codes are `ticket
  commit`'s and declared there.
