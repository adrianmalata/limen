<!-- PL: Wynik R-180 (T-05 (3), A-034, D-237 (3), D-242 (1)), szkic implementera nocy 7/8.12. `limen decide --answers
Q-NNN` zapisuje wpis decyzji z polem `answers` i zamyka pytanie odpowiedzią właściciela `{ decision, quote, at }` przez
tę samą regułę pytania otwartego (`openEntry`) i jedynego pisarza odpowiedzi (`writeAnswer`); przerwany przebieg kończy
ponowne uruchomienie. Operacja przeszła do nowego `src/owner/decision-changes.ts` (Decyzja (7)), a podręcznik
koordynatora mieści się w budżecie. Stan: zamknięty w nocy 7/8.12 (bramka 3431/3431, recenzja PASS w rundzie 1; dwie
uwagi do R-074). -->

# R-180 outcome: `limen decide --answers Q-NNN` records the owner's answer to a question

Drafted by the implementer on 2026-12-08, in the night run (D-161 (a)): the tests of the ticket's scope,
`npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-8), the `fails-before.mjs` run (AC-7) and the review are
the main session's, whose runs and decisions closed it. `ticket.md` → Decisions (5)–(7) settle the two classes of `DECISION_FORM`, the cut run, the lock
order and the module of the operation; they are followed as written.

## Done

1. **Two answer shapes (Change 2).** `src/job/record.ts`: `QuestionAnswer` is the union of `QuotedAnswer`
   (`{ source, quote, commit, at }`, R-068's) and `OwnerAnswer` (`{ decision, quote, at }`). `questionAnswerOf` reads the
   owner's shape when the answer holds `decision` (a `D-NNN` id, `DECISION_ID`, now exported from this module as the
   one rule of an entry id) and the quoted shape otherwise, each with its own field list, so an answer with both
   `decision` and `source`, or with neither, is BAD_DATA. `answerKey` keys a quoted answer by source, quote and commit
   and an owner's answer by decision and quote, never the time, so the marker `answered` written again changes nothing.
   A record or question file written before holds only the quoted shape and reads as before.
2. **The entry's `answers` and the form (Change 3).** `src/owner/decisions.ts` keeps only the reads (Decision (7)): the
   entry types, `DECISION_FIELDS` and `entryOf`, which now read the optional `answers` (a `Q-NNN`), `projectDecisions`,
   `decisionState` and `decisionLines`, and exports the helpers the operation shares (`SCOPE`, `DAY`, `decisionsFolder`,
   `isRevoke`, `isDecision`, `decisionNumber`, `stateWords`, `todayIn`). The new `src/owner/decision-changes.ts` holds
   `limen decide`'s operation, moved from there: `DecideInput` gains `answers`; `checkedForm` refuses `--answers` with
   `--revokes` (`DECISION_FORM`, exit 2, in `revokeForm`, before any state is read, Decision (5)) and, with `--answers`,
   lets `--scope` and `--until` go: `--until` defaults to `ticket-done` unless `--scope project` is given, which still
   needs its `--until`; a malformed `--answers` is `BAD_QUESTION_ID` (exit 2). `scoped` then takes the scope from the
   question's ticket (a job's question: `ticketNumberOf` of its record's `ticket`; a coordinator's: its `ticket`), and a
   question about no ticket with no `--scope` is `DECISION_FORM`, exit 1, naming `--scope` (Decision (5)).
3. **The operation (Change 4).** `decideOwner` with `--answers`: validate finds the question through `openEntry` of
   `src/owner/question-changes.ts`, now exported with an optional reader (`QUESTION_NOT_FOUND`, `QUESTION_CLOSED`,
   `QUESTION_ESCALATION` with `next` null and the owner channel's two actions in its message, `JOB_NOT_FINISHED`), then
   the scope, then the checks of fact 1 (session, quote, open ticket). When an entry already answers the question, the
   active-target check of `--supersedes` is skipped (`holdTarget`, Decision (6)). Apply runs under the decisions lock
   and takes the questions lock inside it before either write (`closeQuestion`, Decision (6)); there the question is read
   again through `openEntry`, and a refusal now ends the run in `STATE_CHANGED` with the command line in `next` and
   nothing written; then the entry that answers the question is taken as it is (a cut run, Decision (3)), or the new
   entry is written (`exclusive`, as before, its fields `id`, `quote`, `decision`, `scope`, `until`, `supersedes`,
   `answers`, `session`, `at`); then the answer `{ decision: <entry id>, quote: <entry's quote>, at }` goes through
   `writeAnswer`, the one writer of an answer that `limen answer`'s apply now calls too (Decision (2)).
4. **The command (Change 5).** `src/commands/decide.ts`: without `--answers` as before; with it, the text is
   `recordedLine`, then `<Q-NNN> is closed by <D-NNN>.` and, for a job's question, `Job <id> asked it; the next command
   continues the job with the answer.`; `ids.question`; `next` from `answerNext`, which now takes either result: for an
   owner's answer the task is `Your question <Q-NNN> is answered by the owner. Question: <question> Answer: decision
   <D-NNN>: "<decision>". Continue the work with this answer.`, built from the records (D-046 (1)); null for the
   coordinator's question. `answerQuestion` returns the quoted shape only (`Answered`), so `src/commands/answer.ts`
   reads only that shape, unchanged (Change 7).
5. **The registry (Change 6).** Entry `decide`: the flag `--answers <Q-NNN>` ("the open question this decision answers;
   its scope and end default to its ticket"), `ids: ["question"]`, and the refusals `BAD_QUESTION_ID`,
   `JOB_NOT_FINISHED`, `QUESTION_CLOSED`, `QUESTION_ESCALATION` and `QUESTION_NOT_FOUND`; no second example.
   `test/registry.test.ts`'s `IDS` gains `decide: ["question"]` (Decision (7)).
6. **The readers (Change 7).** `limen show` (`questionText` of `src/job/listing.ts`) prints `answered at <at>: the
   owner's decision D-NNN, quoting "<quote>".`; `openEntry`'s `QUESTION_CLOSED` says `<Q-NNN> is closed: the owner's
   decision D-NNN answered it at <at>`.
7. **The manual (Change 8).** `templates/manual.md`, "Questions for the owner": the decide sentence now reads `limen
   decide --quote "<the owner's words>" "<decision>"` and `--scope … --until …`, "or the owner's answer to a question
   with `--answers <Q-NNN>`", followed by "After an answer, run the `limen continue` in its `next`."; the words come from
   the section's own sentences (`## Deviations` 3). The two paragraphs are 863 bytes, 865 before; the coordinator's
   message with every module on stays within its 8516 ≈tokens. `node --test test/rewrite-references.ts` regenerated
   `test/runtime/context-message/owner-facing-coordinator.md` (Decision (6)); its diff is those two paragraphs.
8. **The docs (Change 9).** `docs/commands.md`: the "Questions for the owner" intro, its `text` block (the `--answers`
   form), a paragraph on `decide --answers` (the entry's `answers`, the answer's shape and `limen show`'s line, the
   refusals, the defaults and their widening, the text, `ids` and `next`, the cut run), the end of the `answer`
   paragraph (an open question waits for the owner, whose answer `decide --answers` records), the open-questions
   sentence of `limen status` and the alerts' sentence on a question answered first. `docs/jobs.md`: the
   `needs-decision` row, the entry's `answers` field in "Owner decisions" and the row "The worker has a real question".
   The generated command list of `docs/commands.md` is unchanged: the `decide` help line is abbreviated (`…`).
9. **Tests (Change 1).** `test/cli/decide.test.ts`: three successes (a job's question with the job's ticket and the
   continue in `next`; a coordinator's question about F001 with `next` null; the widening to the project), two cut runs
   (the plain one, and one whose entry superseded D-001, Decision (6)), and the refusals `DECISION_FORM` (exit 1, no
   ticket), `DECISION_FORM` (exit 2, with `--revokes` and with `--scope project` and no `--until`), `QUESTION_CLOSED`,
   `QUESTION_ESCALATION`, `JOB_NOT_FINISHED`, `QUESTION_NOT_FOUND`, `QUOTE_NOT_FOUND` and `BAD_QUESTION_ID`, each
   comparing the snapshots. `test/cli/show.test.ts`: the owner's decision line (the existing question test's fixture moved
   into a constant both use). `test/cli/answer.test.ts`: `QUESTION_CLOSED` naming the decision. `test/job/record.test.ts`:
   both shapes read back from a record and from a question file (`questionOf` through `parseJson`), three BAD_DATA
   answers (both fields, neither, a decision that is no entry id), and the owner's answer written once by `writeMarker`.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-180.fails test/cli/decide.test.ts
test/cli/answer.test.ts test/job/record.test.ts test/cli/show.test.ts` → exit 0 ("fail at HEAD (exit 1)"), the main
session's run before review round 1: 155 tests, 136 pass, 19 fail, each for the expected reason, the same 19 as the
implementer's run under `## Proof`:

- `test/cli/decide.test.ts`: the fourteen `--answers` tests (the three records, the two cut runs, `BAD_QUESTION_ID`,
  both `DECISION_FORM` classes, `JOB_NOT_FINISHED`, `QUESTION_CLOSED`, `QUESTION_ESCALATION`, `QUESTION_NOT_FOUND`,
  `QUOTE_NOT_FOUND`): HEAD has no `--answers` flag.
- `test/cli/answer.test.ts`: `QUESTION_CLOSED` naming the owner's decision; `test/cli/show.test.ts`: the detail naming
  the decision; `test/job/record.test.ts`: the two read-backs, the `writeMarker` of an owner's answer and BAD_DATA with
  both fields (HEAD names `decision`, an unknown field, where the test expects `source`): HEAD reads no owner's
  answer.

## Proof

From the repository root, on the tree of the change.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/cli/decide.test.ts` (AC-1) | 0 | 33 / 33 pass |
| `node --test test/cli/answer.test.ts` (AC-2) | 0 | 14 / 14 pass |
| `node --test test/job/record.test.ts` (AC-3) | 0 | 86 / 86 pass |
| `node --test test/cli/show.test.ts` (AC-4) | 0 | 22 / 22 pass |
| `node --test test/runtime/context-message.test.ts` (AC-5) | 0 | 54 / 54 pass |
| `node --test test/help.test.ts` (AC-6) | 0 | 15 / 15 pass |
| `node --test test/cli/decide.test.ts test/cli/answer.test.ts test/job/record.test.ts test/cli/show.test.ts test/runtime/context-message.test.ts test/help.test.ts test/registry.test.ts test/structure.test.ts test/templates.test.ts test/cli/status.test.ts test/cli/ask.test.ts test/cli/escalate.test.ts test/final-line.test.ts` | 0 | 475 / 475 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on AC-9's files, `src/job/usage.ts` and `test/registry.test.ts` (AC-9) | 0 | 17 files |
| `node adrian-rebuild/tools/check.mjs` (AC-9) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

`test/structure.test.ts` holds T-04's two walks ("no read command's handler reaches a state-transition function", "…
reaches a wait"): both pass with `MIXED_COMMAND_FILES` empty and `READ_WAITS` unchanged, since `limen status` reaches
`src/owner/decisions.ts` and no longer reaches the operation.

Before the change, with the new tests and the code of HEAD: `node --test --test-reporter=spec
test/cli/decide.test.ts test/cli/answer.test.ts test/job/record.test.ts test/cli/show.test.ts` → 155 tests, 136 pass,
19 fail, for the expected reasons:

- `test/cli/decide.test.ts`, all fourteen new tests: `limen decide: unknown flag --answers`,
  `{"class":"usage","code":"BAD_ARGUMENT","next":"limen decide --help"}`, exit 2 where each test expects its own exit
  and code.
- `test/cli/answer.test.ts`, `QUESTION_CLOSED` naming the decision, and `test/cli/show.test.ts`, the owner's decision
  line: the record with an owner's answer does not read at HEAD.
- `test/job/record.test.ts`, the two read-back tests, BAD_DATA with both fields and the `writeMarker` test:
  `question.answer.decision: expected one of the fields source, quote, commit or at, got "D-003"` (`BAD_DATA`), or, for
  both fields, the error naming `decision` where the test expects `source`.

Two of the three new BAD_DATA tests ("neither a decision nor a source", "a decision that is no entry id") pass at HEAD
too: they guard that the new reader still refuses what the old one refused.

The main session's runs (D-161 (a)): AC-8, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-180.gate` → exit 0 (3431 / 3431 tests, and the tools' 800 / 800); AC-7 → exit 0
(`## Fails before`).

AC-10 (judgment), as built: an owner's answer is written only by `closeQuestion` after validate's quote check, through
`writeAnswer`, which `limen answer` uses too; `next` is null or `limen continue <job> "<task>"` built by `limenCommand`
from the question and the entry; every refusal is tested to leave the snapshot identical; the escalation's refusal has
`next` null and the owner channel's `round <project> Q-NNN` and `abandon <project> Q-NNN` in its message.

## Deviations

1. **Files beyond Change's list.** `src/owner/decision-changes.ts` (new) and `test/registry.test.ts` (Decision (7));
   `test/runtime/context-message/owner-facing-coordinator.md` (Decision (6)); `src/job/usage.ts`, one comment that named
   `src/owner/decisions.ts` as the home of the quote check, which moved.
2. **The widening test's day.** Change 1 says `--scope project --until 2026-12-31`; the test gives `2099-12-31`, since a
   day before today is `BAD_UNTIL` and 2026-12-31 would make the test fail from 2027-01-01.
3. **The manual's words (Change 8, T-09).** The coordinator's message was at its budget at HEAD (a draft 6 bytes longer
   gave 8517 of 8516), so the `--answers` form joins the existing `limen decide` sentence instead of standing as a second
   full command, and the section's own words give way: "and, while it stays open, in the owner's alerts" → "and the
   owner's alerts"; "Answer a question with" → "Answer it with"; "a line of a file on main" → "a line on main"; "because
   only a quote that stands on main is evidence of the owner's decision" → "because only a quote on main is evidence";
   "lists each active entry" → "lists active entries"; "then run the `limen continue` in its `next`" moved from the
   `limen answer` sentence to the end of the section as "After an answer, run the `limen continue` in its `next`.", so
   it covers both answers.
4. **The cut run's text.** It prints the found entry's `recordedLine` and `<Q-NNN> is closed by <D-NNN>.`, as a first
   run does, and says nothing more of the earlier run; the answer quotes the entry's words, the first run's (Decision
   (3)).
5. **`DECISION_FORM`'s usage message with `--answers`** adds "(with --answers, the question's ticket and ticket-done,
   but --until for the project)" to R-072's text, so it says which flags the defaults cover.

## Unmeasured

- M-08 (owner touchpoints per landed ticket, by kind and cause): an owner's answer recorded by `decide --answers` is a
  touchpoint; `limen stats` counts it once R-076 reads the answer's shape, on the seat.
- M-05 (owner commands outside owner-channel actions, target 0): the coordinator, not the owner, runs `decide
  --answers` and the `limen continue` in its `next`; seen only in the same-task runs on the seat.

## Open points

1. **An entry of a cut run and a later quoted answer.** If, after a cut run, the coordinator closes the question with
   `limen answer` instead of running `decide --answers` again, the entry keeps `answers: "Q-NNN"` while the question
   names a quote; no reader relies on `answers` yet, and R-074 and R-076, which will, may want to read the question's
   answer rather than the entry's field.
2. **No race test of this command.** The re-read of the question under the questions lock, which ends a run in
   `STATE_CHANGED` when another command closed the question after validate, has no test that changes the question
   between validate and apply; T-38's race test lives in `test/operation.test.ts` for the runner. Goes to R-074 with
   point 4 (`review.md`, round 1, note 2).
3. **A job can write `.limen/decisions/` and `.limen/questions/`** and forge an owner's answer: the class of
   `accepted-risk` A-006, as the ticket's Risk says.
4. **A cut run reuses an entry whatever its state** (`review.md`, round 1, note 1): the re-run takes any entry whose
   `answers` names the open question, so one revoked or superseded after the cut still closes it with its old text.
   R-074, which rewrites `decide --answers`'s apply, reuses only an active entry and adds the race test of point 2
   (D-092).
5. **An empty `.limen/questions/` after a `STATE_CHANGED`** (`review.md`, round 1, note 3, accepted): the questions lock
   makes its folder, as for `limen answer`.
