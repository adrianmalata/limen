<!-- PL: Wynik R-074 (T-05 (4), D-239, D-242 (4)), szkic implementera nocy 7/8.12. Po zapisie odpowiedzi właściciela
`limen decide --answers Q-NNN`, już po zwolnieniu obu blokad, otwiera przez pisarza `limen ticket new` i operację
`limen ticket commit` ticket `planned/` "Record decision Q-NNN in docs/" z Outcome (id decyzji, pytanie i tekst decyzji
w jednej linii, cytaty jako inline code) i kryteriami AC-1 Judgment i AC-2 Check `grep -qw Q-NNN docs/decisions.md`;
porażka kroków ticketu zostawia decyzję i odpowiedź, zachowuje klasę i kod, a `next` to `limen ticket commit FNNN` albo
null. Do tego obie uwagi recenzji R-180 (ponowny przebieg bierze tylko wpis aktywny; test wyścigu). Stan: zamknięty w
nocy 7/8.12 (bramka 3438/3438, recenzja PASS w rundzie 1, siedem uwag w otwartych punktach albo przyjętych). -->

# R-074 outcome: an answered question opens the ticket that records it in `docs/`

Drafted by the implementer on 2026-12-08, in the night run (D-161 (a)): the tests of the ticket's scope,
`npx tsc --noEmit`, `check.mjs` and Biome. The full gate (AC-5), the `fails-before.mjs` run (AC-4) and the review are
the main session's, whose runs and decisions closed it.

## Done

1. **The ticket of an owner's answer** (`src/owner/decision-changes.ts`, Change 2). `decideOwner` runs the operation
   (`decideOperation`, now exported) and, with `--answers`, once the runner has released the decisions lock and
   `closeQuestion` the questions lock, opens the ticket (`openRecordingTicket`): `writeNewTicket`, the writer of `limen
   ticket new`, writes `spec/features/planned/<FNNN>-record-decision-q-nnn-in-docs/ticket.md` with the next free number,
   then `runOperation(ticketCommitOperation(…))`, the operation of `limen ticket commit`, makes the one commit `Ticket
   FNNN: Record decision Q-NNN in docs/` with the trailer `Limen-Command: ticket commit FNNN`, through the project's
   hooks. `limen answer` is untouched and opens none (D-239).
2. **Its text** (`recordingTicket`, Decision (3)). `## Outcome` is one line: "docs/ describes decision D-NNN, the
   owner's answer to question Q-NNN, and the decision register docs/decisions.md names Q-NNN. Question: `<question>`
   Decision: `<decision>`", each text through `oneLine` and quoted as an inline code span (`codeSpan`, Deviation 2).
   `## Acceptance` is `AC-1 Judgment: docs/ describes decision D-NNN, the owner's answer to Q-NNN.` and ``AC-2 Check:
   `grep -qw Q-NNN docs/decisions.md` ``, written by `withCriteria` and `criterionLine`, the one writer of criteria.
3. **The one writer** (`src/spec/ticket-folders.ts`). `newTicket` is now `writeNewTicket` plus its success; the writer
   takes an optional `WholeTicket` (`outcome`, `criteria` by number). Without it the body is the template's, as before
   (`templateBody`, a survey's criteria included); with it the body is `## Outcome` and `## Acceptance` alone
   (`wholeBody`, Deviation 1). Numbering, folder, front matter and the exclusive write stay one code path.
4. **Failures after the record** (`notOpened`, Change 3, Decision (2)). Every message starts "D-NNN is recorded and
   Q-NNN is closed by it;". A failure of the writer (before the file exists) says "the ticket that records it in docs/
   was not opened, so open it with limen ticket new 'Record decision Q-NNN in docs/', its Outcome and criteria, then
   limen ticket commit", with `next` null. A failure of the commit says "ticket FNNN, which records it in docs/, is
   written in <path> but not committed", with `next` `limen ticket commit FNNN`. Both keep the failure's class and code
   (a refusal of `ticket commit` too; a plain `Error` becomes `STEP_FAILED` through `stepFailure`).
5. **R-180's review notes** (Change 2, Decision (4)). `answering` takes only an entry whose `decisionState` is `active`,
   in `closeQuestion` and in `holdTarget`, so a cut run's entry revoked, superseded or expired since is not reused and
   the run again writes a new entry. The race test validates the exported operation, closes the question with
   `writeAnswer` (the writer `limen answer` uses), then applies.
6. **The command and the registry** (Changes 4, 5). `src/commands/decide.ts` prints, after `Q-NNN is closed by D-NNN.`,
   the line `FNNN is opened to record D-NNN in docs/: <path>, committed in <commit>.` (`openedLine`) and returns
   `ids: { question, ticket }`; `next` stays `answerNext`. `src/registry.ts`: `decide`'s `ids` is `["question",
   "ticket"]`, and its comment says the ticket's failures are those of `ticket new` and `ticket commit`, declared there.
   `test/registry.test.ts`'s `IDS` follows.
7. **Docs.** `docs/commands.md`, the `--answers` paragraph: the ticket, its sections and commit, the printed line,
   `ids.ticket`, both failure paths, `limen answer` opening none, the active-only reuse and the cut after the answer.
   `docs/jobs.md` → Owner decisions: what an owner's answer opens and that `limen answer` opens none. The generated
   sections of `docs/commands.md` do not change: the summary and the usage of `decide` are the same, and the help shows
   no `ids` (`test/help.test.ts` → A-084 passes).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-074.fails test/cli/decide.test.ts
test/cli/answer.test.ts` → exit 0 ("fail at HEAD (exit 1)"), the main session's run before review round 1: 54 tests,
46 pass, 8 fail, each for the expected reason: the seven of the implementer's run under `## Proof` and the code-span
test ("--answers of a question whose words name a ticket, a branch and a backtick …"), which fails at HEAD as the T-05
test does, since HEAD opens no ticket. `limen answer: an answer opens no ticket …` passes at HEAD: it guards D-239.

## Proof

From the repository root, on the tree of the change.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/cli/decide.test.ts` (AC-1) | 0 | 39 / 39 pass |
| `node --test test/cli/answer.test.ts` (AC-2) | 0 | 15 / 15 pass |
| `node --test test/help.test.ts` (AC-3) | 0 | 15 / 15 pass |
| `node --test test/cli/decide.test.ts test/cli/answer.test.ts test/help.test.ts test/registry.test.ts test/operation.test.ts test/structure.test.ts test/cli/ticket.test.ts` | 0 | 309 / 309 pass |
| `node --test test/cli/ask.test.ts test/project/main-guard.test.ts test/job/record.test.ts test/cli/status.test.ts test/cli/old-names.test.ts test/s8-groups.test.ts` | 0 | 242 / 242 pass |
| `node --test test/references.test.ts test/final-line.test.ts test/boundary.test.ts test/limit-registry.test.ts test/outcome.test.ts test/templates.test.ts` | 0 | 151 / 151 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/owner src/spec/ticket-folders.ts src/commands/decide.ts src/registry.ts test/cli/decide.test.ts test/cli/answer.test.ts test/registry.test.ts` (AC-6) | 0 | 12 files |
| `node adrian-rebuild/tools/check.mjs` (AC-6) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

The main session's runs (D-161 (a)): AC-5, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-074.gate` → exit 0 (3438 / 3438 tests, and the tools' 800 / 800); AC-4 → exit 0
(`## Fails before`).

Before the change, with the new and changed tests and the code of HEAD: `node --test --test-timeout=180000
test/cli/decide.test.ts test/cli/answer.test.ts` → exit 1, 53 tests, 46 pass, 7 fail, for the expected reasons:

- the two changed `--answers` success tests (a job's question, the coordinator's question): `ids` is `{ question:
  'Q-001' }` with no `ticket`, and the text has no `F002 is opened …` line;
- "a run again after a cut run whose entry was revoked since …": actual `['Q-001 is closed by D-001.', { decision:
  'D-001', … }, false]`, expected D-003: HEAD reuses the revoked entry (R-180 note 1);
- `T-05: decide --answers opens and commits a planned ticket …`: `fatal: path
  'spec/features/planned/F002-record-decision-q-001-in-docs/ticket.md' does not exist in 'HEAD'`;
- `HOOK_REJECTED: …`: exit 0 and `{ class: 'ok', … }` where 4 and `HOOK_REJECTED` with `next` `limen ticket commit
  F002` are expected; HEAD opens no ticket, so no commit meets the hook;
- the ticket-number lock test: exit 0 where 3 and `LOCK_TIMEOUT` with `next` null are expected;
- `STATE_CHANGED: …`: `TypeError: decideOperation is not a function`: HEAD has no operation a test can validate and
  apply apart (R-180 note 2).

`limen answer: an answer opens no ticket …` passes at HEAD too: it guards D-239. The code-span test ("--answers of a
question whose words name a ticket, a branch and a backtick …") was added after the change, so it is not in that run;
at HEAD it fails as the T-05 test does, since no ticket is opened. A mutation check stood for its own failure: with
`codeSpan` returning the text in plain quotes, it fails with `TICKET_CHECK_FAILED` (exit 1), `ticket.bare-number`
"F001" twice and `ticket.branch-name` "limen/export-utc", and `next` `limen ticket commit F002`; the mutation was
reverted before every run above.

AC-7 (judgment), as built: the ticket is opened only in `decideOwner`'s `--answers` branch, after `runOperation` returns
with the answer written; through `writeNewTicket` and `ticketCommitOperation`; its criteria through `withCriteria` and
`criterionLine`; a failure after the answer leaves both (the `HOOK_REJECTED` and lock tests read the record and HEAD),
and its `next` is `limen ticket commit FNNN` (`limenCommand`) or null.

## Deviations

1. **The ticket holds its Outcome and Acceptance alone, not the template's sections.** `ticket.md` names no other
   section; the default template's `## Scope` and `## Out of scope` each hold one placeholder item, which T-22's count
   refuses in every new ticket (`test/cli/ticket.test.ts:593-594`), and the ticket is committed at once with no edit.
   A project's own template is not read for this ticket, so none of its sections can fail the commit either.
2. **The Outcome quotes the question and the decision as inline code spans** (`codeSpan`: a backtick run longer than
   any inside the text, padded where the text starts or ends with one). T-22's patterns skip inline code, so a ticket
   number or a branch in the owner's words, which a question about a ticket often names, refuses no commit; the test
   and the mutation above hold it.
3. **Two tests beyond Change 1's list**, both in `test/cli/decide.test.ts`: the code-span test (Deviation 2), and the
   failure before the ticket's file exists (Change 3's second half: the ticket-number lock held past
   `LIMEN_LOCK_WAIT_MS`, `LOCK_TIMEOUT`, `next` null). The second is not named `LOCK_TIMEOUT: …`: that shared code's
   tests must compare two equal snapshots (T-38's Check), and this run writes the decision by design.
4. **The race test imports `decideOperation` inside the test**, as `test/job/filing.test.ts:272-273` does, so at HEAD only
   that test fails on the missing export and the file's other tests fail by what they check.
5. **`test/registry.test.ts`**, beyond Change's list: its `IDS` entry of `decide` follows Change 5.
6. **A refusal of `ticket commit` after the record exits 1** (its own class and code, Change 3), e.g.
   `TICKET_CHECK_FAILED` or `TICKETS_UNCOMMITTED` for an edited board: the refusal arises in `ticket commit`'s own
   validate, which wrote nothing, while decide's operation wrote before it. See Open point 1.

## Unmeasured

- M-05 (owner commands outside owner-channel actions, target 0): the ticket of an owner's answer needs no command of
  the owner or of the coordinator; seen only in the same-task runs on the seat.
- M-06, M-08 (lead time and owner touchpoints per landed ticket): each owner's answer now adds a landed ticket of its
  own, which `limen stats` counts on the seat.

## Open points

1. **Exit 1 after a write.** T-38 (1) puts refusals in validate; here the refusal is `ticket commit`'s, after decide
   wrote the decision and the answer. The ticket asks for "its own class and code"; the alternative, `stepFailure`,
   would turn such a refusal into `REFUSED_AFTER_VALIDATE` (internal, exit 5), which names no condition the caller can
   fix. Settled as built: `ticket.md` → Decisions (5) (`review.md`, round 1, note 1).
2. **A workspace with no Git.** `writeNewTicket` takes `repoRoot`, so in a workspace root that is no Git repository the
   ticket is not opened (`NOT_A_PROJECT`, `next` null, the "was not opened" message), and `ticket commit` would refuse
   there anyway (`NOT_A_REPOSITORY`). Not tested.
3. **A cut after the answer** (a kill between the answer and the ticket) leaves the question closed and no ticket, and
   `decide --answers` run again refuses with `QUESTION_CLOSED`: the risk `ticket.md` accepts; `docs/commands.md` names
   the manual way.
4. **The coordinator's manual** (`templates/`) does not mention the opened ticket; Change does not name it, and the
   command's printed line and `ids.ticket` tell the coordinator.
5. **A long question and decision** (`review.md`, round 1, note 2): the ticket check's 500 words count the Outcome's
   code spans, and neither text is bounded, so a long pair fails the commit after the record; the coordinator edits the
   uncommitted ticket and runs the `next`.
6. **CHECKOUT_BEHIND** (`review.md`, round 1, note 3): the commit is made, yet `notOpened` says "not committed" and
   names `limen ticket commit FNNN`, against that error's own message; a fix keeps that error's message and `next`.
7. **A revoke inside the run** (`review.md`, round 1, note 4): a cut-run entry revoked between validate and apply lets
   apply write an entry that supersedes a target no longer active, unchecked.
8. **A worker's text in a brief** (`review.md`, round 1, note 6): the question's text goes into the committed ticket a
   later job reads, labelled and in a code span, as `answerNext` already gives it to a model.
9. **A comment's reflow** (`review.md`, round 1, note 7): the header comment of `test/cli/answer.test.ts` breaks at line
   3; for the next ticket that changes that file.
