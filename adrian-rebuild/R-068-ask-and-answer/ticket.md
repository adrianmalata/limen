<!-- PL: Ticket R-068 (T-05, T-15, D-214): pytania do właściciela stają się rekordami. `limen ask --kind decision`
kończy pracę workera stanem `needs-decision` z pytaniem w `record.json`; koordynator pyta `ask --kind decision|request`
i odpowiada z dowodem `limen answer Q-NNN --source <path:line> --quote "<text>"`, sprawdzanym w kopii opublikowanej.
Wybudzenie, toast, `limen status` i `limen show` pokazują pytanie, alerty dzwonią `escalation` dopiero, gdy pytanie
jest otwarte dłużej niż `wakeGrace`, a odmowy czekające na plik właściciela dostają w `next` gotowe `ask --kind
request`. Stan: napisany 4.12 przez `limen-rebuild-76` z inwentarza `evidence/inventories/R-068.md` (przy `d0db20c`,
kod bez zmian do `593b933`) i odpowiedzi Adriana na arkusz wariantów (D-214); decyzje (7)–(9) z nocy 4/5.12 to
poprawki po bramce i po dwóch rundach recenzji, a ticket jest zamknięty. -->

# R-068 `limen ask` and `limen answer`: typed questions in the record

## Problem

Sources (`evidence/inventories/R-068.md` §0, read-only inventory at effort `high`, `d0db20c`; no file of `src`,
`hook`, `templates`, `docs`, `test` or `seat` changed up to `593b933`):
- T-05 (1): "A worker ends with `limen ask`. Code checks four non-empty parts: the question, 2–3 options, a
  recommendation with its reason, and what is done and what blocks. The question lives in `record.json`; the outcome
  `needs-decision` goes through the transition function; no file in the worktree. The wake header names
  `needs-decision` and the question id; the coordinator fetches the content with a command (A-008)." (2): "The
  coordinator may answer from sources only with evidence: `limen answer <qid> --source <path:line> --quote "<text>"`.
  Code checks that the quote stands at that place on `main` (the published copy); otherwise it refuses, and the
  question goes to Adrian". (3): "An escalation to Adrian is a choice: the bell rings `escalation`, and `limen status`
  shows the four parts." (5): at most 2 open questions of kind `decision` (`limits.json`); a job in `needs-decision`
  does not block worker spawns for other tickets.
- T-15: "`limen ask --kind decision|request` requires the fields of its kind and refuses without them"; a request is
  "what is needed, what the coordinator does without it, and the concrete question; no forced options"; "The rule
  reference of (2) is checked (the file and the anchor exist)"; "the labels of the footer and of `limen ask` blocks are
  code text in literal English".
- A-008 (a wake holds only a header Limen computes), A-066 (the alerts send only failures and escalations, among them
  `escalation`), A-001 (a worker spawn refuses while unlanded work is unresolved; T-05 (5) excepts `needs-decision`).
- D-214 (Adrian, 2026-12-04, on this ticket's variants sheet): "R-068 68.1 (b): the coordinator's `limen ask` fields in
  the language of the owner's last message, labels and a job's fields in English; 68.2 (a): a job's question has `What
  I know:`; 68.3 (b): a question rings `escalation` only while still open `wakeGrace` after it was asked", and every
  point the sheet listed as settled by the sources stands (D-183).
- Notes under `## Tickets`: R-030 ("from R-068 on, a job in `needs-decision` does not block worker spawns for other
  tickets"); R-054 (`next` null "until R-068's `limen ask --kind request`"); R-068 (D-183: `limen ask`'s kinds are
  measured against its threshold); the `removed by R-NNN` passages leave with their ticket, T-09's budget test green.

Facts at `593b933` (inventory §1):
- Asking is prose: `templates/worker.md:18-19` ("write the exact question to a plain file, give its path in your final
  message, and finish"), `templates/manual.md:144` (`removed by R-068 (T-05)`), `templates/registers/owner.md:28-31`
  (`removed by R-068 (T-15)`).
- `src/job/record.ts:55`: `JOB_STATES` = starting, running, done, failed, stopped; `src/job/job.ts:25`:
  `TERMINAL_STATES` = done, failed, stopped; `RECORD_VERSION` 1, a later field optional (`:43-44`); one writer,
  `Change` with `from` and `to` (`:736-750`). `src/outcome.ts:15,63`: `Ids.question`, pattern `^Q-\d{3}$`; no entry
  returns it.
- `src/registry.ts:56-66`: the object `owner` exists, no entry uses it; `COORDINATOR_ONLY` (`:148-151`), `steer` its
  precedent (`:383-400`).
- `src/job/wake-text.ts:36-46,84-110`: the lead line "… is <state>." and the header lines, no question line;
  `hook/wake.ts:602-605`: a state other than done toasts "limen: <label> is <state>; inspect failure (<id>)".
- `seat/alerts.ts:170-197`: events `failed:<kind>`, `queue`, `stuck`; no `escalation`.
- `src/project/summary.ts:125`: "Needs a decision (N):" lists finished, not-done jobs with unlanded branches.
- `next` null, waiting for this ticket: `MODULE_OFF` (`src/project/modules.ts:52-65`), `OWNER_FILES`
  (`src/job/landing.ts:670-693`), `LIMITS_FIELD` and `LIMITS_UNREADABLE` (`src/project/limits.ts`), `ROUTE_MISSING`'s
  unreadable and gap forms (`src/project/routes.ts`), the test-line cap of land (`src/job/landing.ts:768`).
- `src/job/spawning.ts:386-410`: `checkNoUnlandedWork` (`UNLANDED_WORK`) counts every finished job with unlanded work.
- `src/project/limits.ts:63-71`: `LIMITS`; `wakeGrace` optional with its caller's default; `holdJobSlots`
  (`src/job/job-slots.ts`) is the one start check, a `view.hold` fact.

## Change

1. Registry (`src/registry.ts`): a group `owner` with the header "Owner conversation: questions, answers and decisions
   that involve the owner" (`evidence/taste/help-registry.mjs:15`); two entries, `object: "owner"`, thin handlers
   `src/commands/ask.ts` and `src/commands/answer.ts` (T-26) over one domain module of questions (validate, then
   apply, T-38): `ask --kind decision|request …` "put a decision or a request to the owner" and `answer` "close a
   question with a quote from a file on main" (`help-registry.mjs:41-47`). `answer` is coordinator-only
   (`COORDINATOR_ONLY`, as `steer`). Help lines at most 100 characters; the golden help follows.
2. The fields, as flags of plain words (T-18, T-15): a decision `--question`, `--know` (68.2 (a): a job's too),
   `--option` two or three times, `--recommend`, `--because`; a job's decision also `--committed` and `--blocked`; a
   coordinator's decision `--rule <path#anchor>` (the file and the heading checked in the published copy) or its reason
   in words; a request (the coordinator's only) `--need`, `--without`, `--question`, no options. The rendered block's
   labels are T-15's literal English: "What I know:", "Options: a) … b) …", "I recommend <x>, because …", "Committed:",
   "Blocked:", "I need:", "Without it I do now:", "Question:". A missing or empty part, or options outside 2–3: exit 1
   with one code that names every missing part; an unknown flag stays the parser's exit 2.
3. Who asks: a worker, `--kind decision` only, as its last step: the question goes into its `record.json` (an optional
   field, `RECORD_VERSION` stays 1) and the job ends in a new terminal state `needs-decision` (`JOB_STATES`,
   `TERMINAL_STATES`) through the one transition function; the wrapper then ends the session. `LIMEN_JOB_ID` is a
   location hint: `ask` checks that it is a running worker of this project. The registered coordinator asks either
   kind; its question is a record of its own under `.limen/`. Every other role refuses. Questions are numbered per
   project from Q-001; the id pattern of `src/outcome.ts` takes three digits or more.
4. Output: a job's `ask` prints "Question Q-007 is recorded. End your turn; the job waits for the answer.", `next`
   null, `ids.question` (as `JOB_STARTED`); a coordinator's `ask` prints its rendered block (R-073 makes it a chat
   entry), `ids.question`.
5. `answer <Q-NNN> --source <path:line> --quote "<text>"` (no chosen-option field): the quote must stand verbatim in
   that one line of the published copy (`src/project/published-copy.ts`); it closes the question and starts nothing;
   for a job's question `next` is a ready `limen continue <id> "…"` whose task code builds from the question, the
   source and the quote (T-07). Its refusals (no quote at `path:line`, an unknown or closed Q-NNN, no file or anchor)
   exit 1 with an upper-case code, the mechanism and the step; a refused `answer` writes nothing and the question stays
   open (T-02, T-21 (1), T-37, T-38).
6. The limit: `maxOpenDecisions` in `limits.json`, optional with the default 2, as `wakeGrace`; a worker spawn over it
   refuses (exit 1, `next` `limen status`); requests do not count; the check is a `view.hold` fact beside
   `holdJobSlots`. A job in `needs-decision` does not block a worker spawn for another ticket (`checkNoUnlandedWork`);
   the job's ticket comes from its task's `Ticket:` pointer until R-067.
7. The wake (`src/job/wake-text.ts`): the lead line as today ("… is needs-decision."), and a header line `Question:
   Q-007 (decision)`, no text the job wrote (A-008). The toast (`hook/wake.ts`): `limen: <label> is needs-decision;
   question Q-007 (<id>)`. `limen show <id>` prints the job's question with its record; no new read command.
8. `limen status` (`src/project/summary.ts`): each open question is a T-21 (2) line "waiting for owner since <date>:
   <question> (Q-NNN)" with its other parts below it (T-05 (3)); the section "Needs a decision (N):" is renamed
   "Failed or stopped with unlanded commits (N):", since `needs-decision` is T-05's state (T-18).
9. Alerts (`seat/alerts.ts`): an event `escalation`, its subject the job id, or the Q-NNN of a coordinator's question;
   it rings only while the question is still open `wakeGrace` after it was asked (68.3 (b)), so a question the
   coordinator answers from sources first rings nothing (T-05 (2), A-066).
10. `next` of the refusals whose step is a change of an owner file (`MODULE_OFF`, `OWNER_FILES`, `LIMITS_FIELD`,
    `LIMITS_UNREADABLE`, `ROUTE_MISSING`'s unreadable and gap forms, the test-line cap of land): a ready `limen ask
    --kind request --need … --without … --question …` built from the refusal's own message (T-21 (1)).
11. Texts: `templates/worker.md:18-19` end with `limen ask --kind decision` instead of a file; the passages marked
    `removed by R-068` (`templates/manual.md:144`, `templates/registers/owner.md:28-31`) go; the manual tells the
    coordinator to answer with `limen answer` and a quote, or leave the question to the owner; the list of
    `templates/manual.md:133` stays; T-08's words (`proven`, `observed`, `guessed`) stay prose. `docs/jobs.md` (the
    state and the field), `docs/commands.md` (generated). T-09's budget test stays green or records the raise.
12. Tests: `test/cli/ask.test.ts` and `test/cli/answer.test.ts` (each refusal and success line; T-05's and T-15's
    Checks: four parts refused when missing, the quote checked at `path:line` of the copy, the rule reference checked,
    a refused `answer` writes nothing), and the touched tests of the record, the wake, the toast, `status`, `show`, the
    limits, spawn and the alerts (an `escalation` rings only after `wakeGrace` with the question open).

## Out of scope

- `limen decide` and `decide --answers` (R-072): until then only `limen answer` closes a question; the owner's
  decision is recorded in a file on `main` (for example in `docs/`) and quoted. The function that decides an owner
  message comes with its first reader (R-072); `ask` does not check its fields' language (T-15's metric measures it).
- The block as a chat entry and the footer's "Waiting for you": R-073. `limen escalate` and the question kind
  `escalation`: R-069. A ticket opened by an answer: R-074. `needs-adam` keys as request records: R-075. Questions in
  `limen stats`: R-076.
- No `## Deployment` step: the tests of T-05's Check cover the record, the wake header and the alert (D-183).

## Acceptance

- AC-1: `node --test test/cli/ask.test.ts test/cli/answer.test.ts test/job/record.test.ts test/job/wake-text.test.ts test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/cli/status.test.ts test/cli/show.test.ts test/cli/spawn.test.ts test/project/limits.test.ts test/seat/alerts.test.ts test/registry.test.ts test/help.test.ts test/templates.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-068.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-068.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'removed by R-068' -e 'Needs a decision (' -e 'question to a plain file' -e 'exact question to a plain' -- src templates` →
  exit 1 (exit 0 at `593b933`).
- AC-7 (judgment): a worker's question is a record and a terminal state, never a file; `ask` refuses a missing part
  naming every one; `answer` closes a question only with a quote that stands at `path:line` of the published copy and
  writes nothing when refused; the wake and the toast carry no text the job wrote; an `escalation` rings only for a
  question still open `wakeGrace` after it was asked.

## Migration

None on disk: `needs-decision` and the question field are additions read by records of version 1; an older release
refuses a record in `needs-decision` as `BAD_DATA` (D-079), which the rollback covers.

## Risk

- A worker that asks ends its job; the coordinator must `answer` or wait for the owner, and the spawn limit of
  `maxOpenDecisions` stops a third decision; `limen status` names the open ones.
- The alert's `wakeGrace` delay means a real escalation reaches the phone that much later (68.3 (b), the owner's
  setting).
- `needs-decision` is a new terminal state that every `isTerminal` reader (35 places) must take; `npx tsc --noEmit` and
  the gate catch a missed exhaustive switch.

## Rollback

`git revert $(git log --format=%H --grep='^R-068:' adrian-rebuild --)`. A record in `needs-decision` or with a question
field is refused by the older reader as `BAD_DATA` (D-079), as R-029's and R-035's new fields are; the rollback of that
format is the snapshot of `## Deployment` 0.1 (`## Stages` → conventions).

## Decisions

From Adrian's answers to the variants sheet (D-214, 2026-12-04, "wszystko zgodnie z rekomendacjami"; the sheet:
`/tmp/claude-1000/s/611066854767/scratchpad/sheets/R-068.md`, sent by `limen-rebuild-75`):
- 2026-12-04 (1) D-214, R-068 68.1 (b): the coordinator writes the fields of its `limen ask` in the language of the
  owner's last message; the labels and a job's fields are English.
- 2026-12-04 (2) D-214, R-068 68.2 (a): a job's question has `What I know:` (`--know`).
- 2026-12-04 (3) D-214, R-068 68.3 (b): a question rings `escalation` only while it is still open `wakeGrace` after it
  was asked.
- 2026-12-04 (4) D-214, settled by the sources as the sheet listed them (D-183): the names `ask` and `answer` in the
  object `owner`, the group header and the two summaries above; `answer` without a chosen-option field, the quote
  verbatim in one line of the copy; the kinds `decision` and `request` with their parts and no forced options; the
  labels of T-15 and the job's `Committed:` and `Blocked:`; the flags of Change 2; a worker asks only `decision`, the
  coordinator both, other roles refuse; only the registered coordinator answers; a coordinator's decision gives
  `--rule <path#anchor>` or its reason; a job's question in its `record.json`, a coordinator's in a record under
  `.limen/`, Q-NNN per project from Q-001 with three or more digits; `needs-decision` a terminal state by the one
  transition function, `RECORD_VERSION` 1; an incomplete `ask` exits 1 with one code naming every missing part; the
  other refusals exit 1 with an upper-case code, and a refused `answer` writes nothing; `maxOpenDecisions` optional
  with the default 2, requests not counted, a `view.hold` fact; `needs-decision` does not block a spawn for another
  ticket, the ticket from `Ticket:` until R-067; `limen show` prints the question; the wake's `Question:` line and the
  toast; the job's success line; `answer` starts nothing and its `next` is a ready `limen continue`; the status lines
  and the renamed section; the rendered block printed until R-073; the `next` of the owner-file refusals; the role
  texts; T-08's words stay prose; the owner-message function and the language check stay out (R-072, T-15's metric);
  the `escalation` event is R-068's, its subject the job id or the Q-NNN; no `decide --answers` before R-072; `ask` is
  a job's last step, `LIMEN_JOB_ID` a location hint; no `## Deployment` step.
- 2026-12-04 (5) Settled by `limen-rebuild-76` under D-183: R-068 stays one ticket (no split), since its parts share
  the question record and its ids, and a split would add an interface between tickets of one stage; the inventory
  estimates 15–20 source files and 10–15 test files (§5).
- 2026-12-04 (6) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-04 (7) The gate after the implementer's `DONE` (night run, `## Agents` step 4): `node
  adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-068.gate` → exit 1, 2871/2872:
  `test/s3-finish-wake.test.ts:143` "stop, timeout and a stalled tool each end a job once and wake its session once;
  80% of a timeout steers once" fails at `:171`, since its expected `limits:` line (`:173`) lists "prepare, toolStall,
  toolCalls, wakeGrace, handoffPercent, maxJobs, testLineCap or modules", while the change's message now reads
  "…, testLineCap, maxOpenDecisions or modules". Fix: that expectation only (`git grep -n 'testLineCap or modules'`
  finds no other place). `fails-before.mjs --out node_modules/.rebuild-review/R-068.fails` → exit 0 (20 files fail at
  HEAD). Made by a fresh `rebuild-implementer` (D-220 (4)).
- 2026-12-04 (8) Review round 1 (`review.md`), the findings to fix, by a fresh `rebuild-implementer` (D-220 (4)); the
  how of 1–3 is the implementer's (D-054 (2) (b)):
  1. Change 3 as written: "the job ends in … `needs-decision` … through the one transition function; the wrapper then
     ends the session". `outcome.md` → Deviation 1 kept the terminal transition in the job's end (`finalizeJob`), which
     stays, but left the session running, so a worker that goes on after `ask` stays `running` with an open question:
     `answer` refuses it (`JOB_NOT_FINISHED`) while the alerts may already ring `escalation` (review finding 2). The
     wrapper ends the engine once the worker's `limen ask` has recorded its question and that tool call has returned,
     so the job ends `needs-decision` through `finalizeJob` without waiting for the model to end its turn; `ask` still
     prints its line. A fake-engine test: a worker whose script runs `limen ask` and then another tool call ends
     `needs-decision`, and the second call's effect does not happen. Deviation 1 in `outcome.md` is rewritten to what
     remains of it.
  2. `finalizeJob` (`src/job/finalize.ts:112`, `:120`) chooses `needs-decision` from a record read outside the job's
     lock; an `ask` that lands between that read and the terminal transition (a concurrent `limen stop <id> done:…`)
     ends the job `done` with an open question (review finding 3). The choice reads the record the transition holds
     under the lock, so a question recorded before the transition always gives `needs-decision`; a test for that
     interleaving.
  3. T-10: every line of `limen status` is at most 100 characters, a word longer than the width included (a URL or a
     path in `--know`): the status lines' wrapping (`src/owner/questions.ts` → `wrapped`) splits such a word (review
     finding 4); a test with a 150-character word. The block that `ask` prints and `limen show` stay as they are (T-10
     names the help, the board, the footer and `limen status`; R-073 makes the block a chat entry).
- 2026-12-04 (9) Review round 2 (`review.md`), the findings to fix, by a fresh `rebuild-implementer` (D-220 (4)); the
  last round of fixes (`## Agents` step 6); the how is the implementer's (D-054 (2) (b)):
  1. The wrapper's end after `ask` follows the order of the engine's events, not how they were cut into chunks:
     `askedQuestion` (`src/runtime/wrapper.ts:606-612`) asks for a batch that ends a call and leaves `seen.pending`
     empty after the whole batch, so when the ask's end and the next call's start reach the wrapper in one chunk, the
     wrapper does not end the engine, and a next call that never returns (the test's `block`) holds the job `running`
     (review finding 3; under a loaded gate a flaky test as well). A tool end with no other call pending right after
     that event, followed by a record that holds a question, ends the engine, even when a later call has started since;
     a call still running at the ask's end (one of the same message) is still waited for, as Deviation 1 says. A test
     in which the ask's end and the next call's start reach the wrapper in one write fails before the fix.
  2. `test/cli/ask.test.ts:197-215`: the check that `after-ask.md` does not exist cannot fail, since `block` never
     returns (review finding 1). It goes, or becomes one that can fail; the test proves that the job ends
     `needs-decision` while the next call is pending, and its title says no more than that. `outcome.md` → Deviation 1
     follows.
