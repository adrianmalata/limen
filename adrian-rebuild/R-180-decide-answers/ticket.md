<!-- PL: Ticket R-180 (T-05 (3), A-034, D-237 (3), D-242 (1)): odpowiedź właściciela na pytanie Q-NNN nie ma dziś
zapisu, bo `limen answer` przyjmuje tylko cytat z pliku na `main`, a `limen decide` nie zamyka pytania. Zmiana: `limen
decide --answers Q-NNN --quote … "<decyzja>"` zapisuje wpis decyzji z polem `answers` (ten sam test cytatu co R-072) i
zamyka pytanie odpowiedzią własnego kształtu `{ decision, quote, at }`; odmawia pytania zamkniętego i eskalacji (`next`
null, akcje kanału właściciela na stderr, R-178 Decision (9)). Stan: zrobiony w nocy 7/8.12 (delegated); Decisions
(1)–(7) to ustawienia nocne do potwierdzenia rano (klasy wyjścia, moduł `decision-changes.ts`). -->

# R-180 `limen decide --answers Q-NNN` records the owner's answer to a question

## Problem

T-05 (3), quoted from `taste.md`: the owner's answer to a question is recorded by `limen decide --answers Q-NNN`, and
the asking job continues with it. Today a question closes only through `limen answer Q-NNN --source <path:line> --quote
…` (R-068), whose quote must stand in a line of a file on `main`; a decision the owner gives in the coordinator's
conversation is recorded by `limen decide` (R-072) but closes no question, so the question stays open in `limen status`
and in the alerts, and the asking job gets no `next` that continues it.

D-237 (3), quoted from `plan.md`: "R-180 (S) "`limen decide --answers Q-NNN` records the owner's answer to a question"
(T-05 (3)), after R-178, so its refusal of an `escalation` question comes with it (T-05 3a)."

D-242 (1), quoted from `plan.md`: "R-180: `limen decide --answers Q-NNN --quote "<the owner's words>" "<decision>"`
records a decision entry in `.limen/decisions/` with `answers: "Q-NNN"`, under R-072's quote check, and closes the
question with an answer of its own shape, `{ decision: "D-NNN", quote, at }`, beside R-068's `{ source, quote, commit,
at }`, the readers telling them apart by `decision`, so the record says who answered (R-072's point 13); its scope
defaults to `ticket:<the question's ticket>` and its `--until` to `ticket-done`, either given to widen, and a question
with no ticket needs `--scope` (exit 1 without it); it refuses a closed question (`QUESTION_CLOSED`) and an
`escalation` with exit 1 and the owner channel's `round <project> Q-NNN` and `abandon <project> Q-NNN` in `next` (T-05
3a, R-178 Decision (2)); after the record its `next` is the continue of the asking job, as `answerNext` gives after
`limen answer` (T-05 (3))."

R-178 Decision (9), quoted from `adrian-rebuild/R-178-escalate-owner-resolution/ticket.md` (a night default of
2026-12-07/08): "`QUESTION_ESCALATION`'s `next` is `null`, and its stderr names the owner channel's `round <project>
<Q-NNN>` and `abandon <project> <Q-NNN>` with the project's name and the real question id … R-180's refusal of `decide
--answers` on an escalation takes the same form (T-05 3a's "the exact owner-channel commands in `next`" read under
T-37)." T-37: "`next` is a Limen command with concrete values … never a placeholder or prose, or `null`"; D-046 (1): a
refusal's `next` is a Limen command only when its successor is a fixed command or built from identifiers of the call.

Facts at the commit of R-178 (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. `limen decide` (`src/owner/decisions.ts` `decideOwner`, `src/commands/decide.ts`, registry entry `decide`): T-38's
   validate checks the registered coordinator, the form (`checkedForm`: a decision needs its text, `--scope` and
   `--until`; a revoke `--revokes` alone; `DECISION_FORM`, `BAD_SCOPE`, `BAD_UNTIL`, `BAD_DECISION_ID` are usage
   errors), the entries, the current session (`currentSession`: `NO_SESSION_FILE`, `SESSION_NOT_REGISTERED`), the
   quote in an owner message of that session (`checkQuote`, `QUOTE_NOT_FOUND`), an open ticket for a ticket's scope
   (`checkTicket`: `TICKET_CLOSED`, `NO_TICKET`) and an active target of `--supersedes` or `--revokes`; apply numbers
   the entry under the lock of `.limen/decisions/` and writes `D-NNN.json` with `exclusive`. The entry's fields are
   `DECISION_FIELDS` (`id`, `quote`, `decision`, `scope`, `until`, `supersedes`, `session`, `at`), read by `entryOf`;
   the command prints `recordedLine` with `next` null.
2. `limen answer` (`src/owner/question-changes.ts` `answerQuestion`): validate finds the question through `openEntry`
   (`QUESTION_NOT_FOUND` with `next` `limen status`; `QUESTION_CLOSED` for an answer, an abandoned asking job or a
   `resolved` escalation; `QUESTION_ESCALATION` for an escalation, `next` null, R-178; `JOB_NOT_FINISHED` while the
   asking job runs); apply writes under the lock of `.limen/questions/`, into the job's finished record through
   `writeMarker(jobDir, { answered })` or into the coordinator's question file. `answerNext` builds the `limen
   continue <job> "<task>"` from the question and the answer's `source` and `quote`, null for a coordinator's question.
3. `QuestionAnswer` (`src/job/record.ts`) is `{ source, quote, commit, at }` (`ANSWER_FIELDS`, `questionAnswerOf`);
   the marker `answered` compares answers by `answerKey` (`source`, `quote`, `commit`). Readers of an answer's fields:
   `src/commands/answer.ts` (its success line), `src/job/listing.ts` `questionText` (`limen show`: "answered at <at>:
   <source> says <quote>"), `openEntry`'s `QUESTION_CLOSED` message, `answerNext`.
4. A job's question belongs to the job's ticket (`record.ticket`); a coordinator's question names its ticket in its
   optional `ticket` (R-145 Decision (4)).
5. `templates/manual.md`, "Questions for the owner", says to answer with `limen answer` only when a line on `main`
   settles it, "otherwise leave it to the owner", and to record the owner's decision with `limen decide --quote …
   --scope … --until …`; it names no `--answers`. The coordinator's context message is at its budget (R-178 Deviation
   2: 8519 of 8516 before its cut; `test/runtime/context-message.test.ts`).

Rules: T-05 (3), T-05 3a, T-37, D-046 (1), T-25 (one reader, one rule), T-38 (validate, lock, apply; a refusal writes
nothing; a cut run completes when run again), T-09 (the manual's budget), T-18 (refusals with `next`), T-19 (help from
the registry).

## Change

1. Tests first, failing at the commit of R-178:
   - `test/cli/decide.test.ts`: `limen decide --answers Q-001 --quote "<owner words in the session>" "<decision>"` on a
     job's open question after the job ended exits 0, writes `.limen/decisions/D-NNN.json` with `answers: "Q-001"`,
     `scope: "ticket:<the job's ticket>"` and `until: "ticket-done"`, closes the question with `answer: { decision:
     "D-NNN", quote, at }` in the job's record, and gives `next` = the `limen continue <job> "<task>"` whose task names
     the decision's id and text; on a coordinator's question with a ticket it defaults the same way and `next` is null;
     `--scope project --until 2026-12-31` widens it; each refusal exits 1 and leaves the snapshot identical: a
     coordinator's question with no ticket and no `--scope` (`DECISION_FORM`, naming `--scope`), a closed question
     (`QUESTION_CLOSED`), an open escalation (`QUESTION_ESCALATION`, `next` null, its stderr naming `round <project>
     Q-NNN` and `abandon <project> Q-NNN`), a question still asked by a running job (`JOB_NOT_FINISHED`), a missing
     question (`QUESTION_NOT_FOUND`), `--answers` with `--revokes` (`DECISION_FORM`), and a quote that stands in no
     owner message (`QUOTE_NOT_FOUND`); a malformed `--answers` value is `BAD_QUESTION_ID`, a usage error.
   - `test/cli/decide.test.ts`: a run cut after the entry's write and before the question's answer (the entry with
     `answers: "Q-001"` there, the question open) is completed by the same command run again: the question closes with
     that entry's id and no second entry is written (T-38 (3)).
   - `test/cli/show.test.ts` (which covers `questionText`'s "Asked at" line): a question answered by a decision shows "answered at <at>: the owner's decision D-NNN, quoting <quote>".
   - `test/cli/answer.test.ts`: `limen answer` on a question a decision answered refuses `QUESTION_CLOSED`, naming the
     decision's id.
   - `test/job/record.test.ts`: a record and a question file holding either answer shape read back; an answer holding
     both `decision` and `source`, or neither, is BAD_DATA.
2. `src/job/record.ts`: `QuestionAnswer` becomes the union of the quoted answer `{ source, quote, commit, at }` and the
   owner's answer `{ decision, quote, at }`, `decision` a `D-NNN` id; `questionAnswerOf` reads either by the presence of
   `decision`; `answerKey` keys each by its own fields. A file written before holds only the quoted shape (R-021).
3. `src/owner/decisions.ts`: a decision entry gains the optional `answers` (a `Q-NNN`), in `DECISION_FIELDS` and read
   by `entryOf`; `DecideInput` gains `answers`; `checkedForm` refuses `--answers` with `--revokes` (`DECISION_FORM`)
   and, with `--answers`, takes `--scope` and `--until` as optional: the scope defaults to `ticket:<the question's
   ticket>` (a job's question: its job's ticket; a coordinator's: its `ticket`) and `--until` to `ticket-done` for a
   ticket's scope; a question with no ticket and no `--scope` is `DECISION_FORM` naming `--scope`; `--until` stays
   required with `--scope project`.
4. `decideOwner` with `--answers`: validate also finds the question through `openEntry` of
   `src/owner/question-changes.ts` (exported; one rule of an answerable question, T-25), then the checks of fact 1;
   apply, under the decisions lock and then the questions lock, in that order: an entry that already `answers` the
   question while it is open is taken as it is (a cut run, T-38 (3)), otherwise the new entry is written as today; then
   the question's answer `{ decision, quote, at }` goes into the job's finished record (`writeMarker`) or the
   coordinator's file, as `answerQuestion` writes it (one writer of an answer, T-25).
5. `src/commands/decide.ts`: with `--answers`, the text is `recordedLine` plus "<Q-NNN> is closed by <D-NNN>" and, for a
   job's question, "Job <id> asked it; the next command continues the job with the answer."; `ids.question`; `next`
   from `answerNext`, whose task for an owner's answer is "Your question <Q-NNN> is answered by the owner. Question:
   <question> Answer: decision <D-NNN>: "<decision>". Continue the work with this answer." (built by code from the
   records, D-046 (1)).
6. `src/registry.ts`, entry `decide`: the flag `--answers <Q-NNN>` ("the open question this decision answers; its scope
   and end default to its ticket"), the refusals `BAD_QUESTION_ID`, `JOB_NOT_FINISHED`, `QUESTION_CLOSED`,
   `QUESTION_ESCALATION` and `QUESTION_NOT_FOUND`, and a second example is not needed (T-19).
7. Readers of an answer (fact 3): `src/job/listing.ts` `questionText` and `openEntry`'s `QUESTION_CLOSED` render an
   owner's answer by its decision ("the owner's decision D-NNN"); `src/commands/answer.ts` keeps reading only the quoted
   shape it writes.
8. `templates/manual.md`, "Questions for the owner": the owner's answer to a question is recorded with `limen decide
   --answers <Q-NNN> --quote "<the owner's words>" "<decision>"`, then the `limen continue` in its `next` is run; the
   words come from the section's own sentences so the context message stays within its budget (T-09).
9. `docs/commands.md` (`limen decide --answers`, generated parts from the registry) and `docs/jobs.md` where it says
   how a question closes.

## Out of scope

- The ticket "Record decision Q-NNN in docs/" that an owner's answer opens: R-074 (D-239, D-242 (4)).
- Owner touchpoints and answers in `limen stats`: R-076 (D-241, D-242 (5)).
- The delivery of active decisions to the coordinator and the ticket's jobs: R-179. The footer: R-073.
- The `limen status` line of an active decision stays as R-072 made it.

## Acceptance

- AC-1: `node --test test/cli/decide.test.ts` → exit 0.
- AC-2: `node --test test/cli/answer.test.ts` → exit 0.
- AC-3: `node --test test/job/record.test.ts` → exit 0.
- AC-4: `node --test test/cli/show.test.ts` → exit 0.
- AC-5: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-6: `node --test test/help.test.ts` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-180.fails
  test/cli/decide.test.ts test/cli/answer.test.ts test/job/record.test.ts test/cli/show.test.ts` → exit 0; its run in
  `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-180.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/owner src/job/record.ts src/job/listing.ts src/commands/decide.ts
  src/commands/answer.ts src/registry.ts test/cli/decide.test.ts test/cli/answer.test.ts test/job/record.test.ts
  test/cli/show.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): an owner's answer is written only by `limen decide --answers` after its quote check, through the
  one writer of an answer; `next` is null or a `limen` command built from the records' identifiers; a refusal writes
  nothing; the escalation's refusal has `next` null with the owner channel's two actions on stderr.

## Migration

None: the owner's answer and the entry's `answers` are optional shapes that a record or file written before lacks; the
quoted answer reads as before.

## Risk

- The two writes (the entry, then the question's answer) are not one: a cut between them leaves an entry that answers
  an open question, which the same command run again completes (Change 4), and `limen status` lists the question as
  open until then.
- A job can write `.limen/decisions/` and `.limen/questions/` and forge an owner's answer: the class of `accepted-risk`
  A-006, as for every record of the agents' account.

## Rollback

`git revert $(git log --format=%H --grep='^R-180:' adrian-rebuild)`. A question answered with the owner's shape does
not read under the reverted reader, so a rollback on the seat restores `.limen/` from `## Deployment` 0.1's snapshot, as
for every format change (`## Stages` → conventions).

## Decisions

- 2026-12-08 (settled by the night run of 2026-12-07/08 under D-183 and D-186 while writing this ticket from D-242 (1);
  night defaults, for Adrian to confirm in the morning):
  (1) `QUESTION_ESCALATION` of `decide --answers` has `next` null and names the owner channel's two actions on stderr,
  as R-178 Decision (9) settles for `limen answer`; D-242 (1)'s "in `next`" is read under T-37 and D-046 (1), which
  allow only a `limen` command or null there.
  (2) `decide --answers` reuses `openEntry` (the answerable question) and the writer of an answer of `limen answer`, so
  one rule decides which question takes an answer and one function writes it (T-25).
  (3) A cut run is completed, not refused: an entry that already `answers` an open question is the answer the same
  command run again writes (T-38 (3)); its text is the first run's, and the command says which entry closed it.
  (4) With `--answers`, `--scope` and `--until` default as D-242 (1) says; `--until ticket-done` with `--scope project`
  stays `BAD_UNTIL`, and `--scope project` needs a day or `revoked`, as R-072 made it.
- 2026-12-08 (settled by the night run under D-183 and D-186 on the first implementer's `BLOCKED`, before any edit;
  night defaults, for Adrian to confirm in the morning):
  (5) T-02 settles the two `DECISION_FORM` cases of `--answers`: `--answers` with `--revokes` is decided by the flags
  alone, so it is a usage error, exit 2, raised in `checkedForm` before any state is read, as R-072's `DECISION_FORM`
  is (fact 1); a question with no ticket and no `--scope` is decided by the question's record, so it is a refusal,
  exit 1, naming `--scope`, as D-242 (1) says. One code with two classes by its origin has a precedent in
  `ROLE_UNKNOWN` (`src/runtime/roles.ts`). This replaces Change 1's "each refusal exits 1" for the `--revokes` case.
  (6) The first implementer's plans are accepted as technical choices (D-183): a run cut after its entry's write, whose
  entry supersedes another, finishes too: when an entry already answers the open question, the active-target check of
  `--supersedes` is skipped and that entry is used as it is (Decision (3)); the decisions lock is taken first and the
  questions lock inside it, before either write, and under the questions lock the question is read again, so one that
  another command closed meanwhile ends in `STATE_CHANGED` with nothing written; the change of `templates/manual.md`
  regenerates `test/runtime/context-message/owner-facing-coordinator.md` (`node --test test/rewrite-references.ts`),
  which Change does not name.
- 2026-12-08 (settled by the night run under D-183, a file's place, on the second implementer's `BLOCKED`, before any
  edit; a night default, for Adrian to confirm in the morning):
  (7) `limen status` is a read command and imports `src/owner/decisions.ts` (`src/project/summary.ts` →
  `decisionLines`), and T-04's check (`test/structure.test.ts`, "no read command's handler reaches a state-transition
  function through its imports", with an empty `MIXED_COMMAND_FILES` that may only shrink) fails once that module
  reaches `writeMarker` through `src/owner/question-changes.ts`. So `limen decide`'s operation moves into a new
  `src/owner/decision-changes.ts`, as `src/owner/questions.ts` (reads) and `src/owner/question-changes.ts` (writes)
  are split: `DecideInput`, `checkedForm`, `currentSession`, `checkQuote`, `checkTicket`, `activeTarget`,
  `nextDecisionId`, `newEntry`, `decideOwner` and `recordedLine` move there; the reads `limen status` uses (the entry
  types, `DECISION_FIELDS` and `entryOf` with `answers`, `projectDecisions`, `decisionState`, `decisionLines`) stay in
  `src/owner/decisions.ts`; `src/commands/decide.ts` imports the operation from the new module, which imports
  `openEntry` and the answer's writer from `src/owner/question-changes.ts` (Change 4, Decision (2)). Rejected: the
  answer's writer passed in by the command (logic in the command file, T-26) and a second operation for `--answers`
  (one command, two operations, the form rules split). `test/registry.test.ts`'s `IDS` gains `decide: ["question"]`
  (Changes 5 and 6). The manual's sentence replaces words of its own section, since the coordinator's budget has no
  room (fact 5).
