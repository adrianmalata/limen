<!-- PL: Skrót części B taste.md dla rebuild-implementer (D-220 (3)): reguły T-NN z tytułem i każdym polem
poza `Why` i `Source`. Plik jest generowany przez `node adrian-rebuild/tools/taste-digest.mjs --out adrian-rebuild/taste-digest.md`,
a check.mjs kończy się błędem, gdy różni się od taste.md. Stan: generowany; nie edytuje się go ręcznie. -->

# Taste digest

Generated from `adrian-rebuild/taste.md` → `## Part B: Adrian's taste` by `node
adrian-rebuild/tools/taste-digest.mjs --out adrian-rebuild/taste-digest.md`; `check.mjs` fails when it differs. Each rule T-NN without its
`Why` and `Source` (D-220 (3)); `taste.md` holds them, and the reviewer reads it whole.

### T-01 Errors never vanish
- Rule: An error on the main path always propagates and ends the command with a non-zero exit code (T-02), a message
  and the next command. A side channel may keep the work going only through one best-effort function, which records
  the failure in the job record or log and makes it visible in `limen status`. An expected absence (`ENOENT`, a dead
  process) is an explicit condition, never a catch-all. Limen has one error type: class, code, message, next command.
- Shape of the best-effort function: `bestEffort(sink, channel, work): Promise<T | undefined>`, where `sink` is a
  required `SideFailureSink` interface (`add`); the helper itself writes nothing. In `finalizeJob` the sink collects
  failures in memory, and the transition function writes them atomically together with the terminal state (field
  `sideFailures` of `record.json`, S1+, A-019). Seat channels get a sink that writes to the seat log. A failed write
  of the transition is a main-path failure, exit code 4. Rejected shapes: a helper that writes the record itself
  (bypasses the transition function and ties the helper to the record) and a returned `{ ok }` result (the caller can
  ignore `ok: false`).
- Check: a scan in `npm run check` finds every handler that can end without a throw outside `bestEffort` and
  `bestEffortSync` of `src/side.ts`, an explicit absence check and the listed exceptions, and holds their count at zero
  (`test/structure.test.ts` "T-01: no handler in src/, hook/, bin/ or seat/ can end without a throw, …"; the form of
  2026-12-14 below, which replaced "`catch` only in `src/side.ts` and in the transition function"); every command
  has an error-path test that asserts its exit code; a test makes `recordCommits` fail and asserts `done`, an entry in
  `sideFailures` and its line in `limen status`; a test makes the transition write fail and asserts exit code 4.
- 2026-12-14 (`plan.md` D-269 (2), settled by `limen-rebuild-116` under D-183 and D-186): the Check's `catch` scan
  takes T-25's form. It counts every catch clause and every rejection handler that can end without a throw, outside
  `bestEffort` and outside an explicit absence check, and brings that count to zero; a catch that rethrows or wraps
  the error stays where it is. The letter would move about 200 catches that already rethrow into helpers, with no
  change in what they do.
- 2026-12-16 (R-234 `ticket.md` → Decision 3, settled by `limen-rebuild-123` under D-183 and D-186): a side channel
  in synchronous code goes through `bestEffortSync(sink, channel, work): T | undefined` of `src/side.ts`, the one
  module of best effort, whose sink's `add` is synchronous; the caller's next asynchronous step writes what the sink
  collected. Making a hook's synchronous chain asynchronous would change when its wakes and steers go.

### T-02 Exit codes are failure classes
- Rule: 0 success, also "nothing to do"; 1 refusal: a code-checked condition is not met, with the reason and the next
  command; 2 usage error: flags, arguments, unknown command; 3 transient failure: a lock after its wait limit, the
  network, a rate limit; safe to retry; 4 environment failure: git, the file system, permissions, a missing tool;
  5 internal error: an unexpected exception, with the stack in the log. The exit code is the class; the detail is the
  last stderr line, a JSON object with `class`, `code` and `next`, which timers and tests read; on success the same
  line, with `next`, ends stdout. Timers retry 3 at their
  next run and ring only after several in a row; 2, 4 and 5 ring at once; 1 is a normal state.
- Where the code is set (2026-11-18, Adrian, night question Q-7; `plan.md` D-028): only the shared wrapper sets the
  exit code and prints the final line; a command returns its result or throws an error with its type and class.
  `process.exitCode` and `process.exit` appear only in the wrapper and in the entry point `bin/limen`; a command that
  sets the exit code and returns, or ends the process from a timer, is a defect.
- Check: a test for every refusal and failure path asserts the exit code and the `code` field; a script forbids exit
  codes 126–255; the code table is generated from the code into the docs (A-084); a scan finds `process.exitCode`
  and `process.exit` only in the wrapper and `bin/limen` (D-028).

### T-03 Settings come only from owner files
- Rule: Limen's names fall into three kinds. **Settings** (anything that affects agents or limits) come only from the
  owner files of the published copy (`limits.json`, `routes.json`) and from root-owned seat files; an environment
  variable never overrides them (z. 16). A setting that `limen init` asks for and that has no value makes the command
  refuse, naming the file and the field; there is no silent default. **Transport** between Limen's processes is
  environment set by Limen only, read as a location hint, never as a permission (A-061). **Test knobs** are read only
  in test mode; T1 and the coordinator start script do not pass them. Code constants serve only mechanics that Adrian
  does not configure, and they are generated into the docs (A-084).
- Check: one configuration module is the only reader of `process.env.LIMEN_*` (a script in `npm run check`); a
  registry lists every name with its kind; a test asserts that no name of the "settings" kind is read from the
  environment, and a test asserts that a variable does not override a file.

### T-04 Read commands never write and never wait
- Rule: Read commands (`status`, `show`, `seat queue`, `stats`, `show --result`, `github show`, `handoff show`; names per T-18)
  never write and never wait. They compute a dead job's state and show it without writing it, e.g. "wrapper dead since
  …; limen-sweep will finalize". The housekeeping before every `limen` call goes. Only `limen-sweep` (A-024) and
  explicit state-changing commands, a manual `limen sweep` included, clean up and finalize.
- Check: a test asserts that every read command leaves `.limen/` byte-identical and returns without waiting; a test
  runs them on a read-only copy of `.limen/`; the command registry marks each command read or change, and read
  commands do not import the state-transition functions.

### T-05 A product question is a typed exit
- Rule: The author's sense stays: a product decision stops the worker; an engineering decision the worker makes
  itself. The channel and the flow change.
  1. A worker ends with `limen ask`. Code checks four non-empty parts: the question, 2–3 options, a recommendation with
     its reason, and what is done and what blocks. The question lives in `record.json`; the outcome `needs-decision`
     goes through the transition function; no file in the worktree. The wake header names `needs-decision` and the
     question id; the coordinator fetches the content with a command (A-008).
  2. The coordinator may answer from sources only with evidence: `limen answer <qid> --source <path:line> --quote
     "<text>"`. Code checks that the quote stands at that place on `main` (the published copy); otherwise it refuses,
     and the question goes to Adrian (z. 10, z. 14; the pattern of A-034).
  3. An escalation to Adrian is a choice: the bell rings `escalation`, and `limen status` shows the four parts. His
     answer is recorded by `limen decide --answers Q-NNN` (A-034), and the job resumes in the same worktree with the
     decision in its task. `answer` and `decide` stay two commands: `answer` closes a question with a quote checked at
     `path:line` in the published copy; `decide` records the owner's words, checked against an owner message (T-16),
     as an entry with scope and lifetime.
  3a. Escalation after the review rounds are used up (A-015): `limen escalate` creates a question Q-NNN of kind
     `escalation`, and only an action of the owner channel closes it: one more round for FNNN, or `abandon` (A-015,
     z. 16). `decide --answers` on a question of kind `escalation` exits with code 1, with the exact owner-channel
     commands in `next` (z. 12); the footer shows the Q-NNN under "Waiting for you" with that command, and the bell
     sends `escalation` (A-066). After one more round, Limen wakes the coordinator with a computed header, and the
     coordinator continues the job in the same worktree (3) with the reviewer's findings as its brief. Splitting the
     ticket is `abandon` through the owner channel, then new tickets in the normal way; Adrian may record his choice
     "split" with a plain `decide`. Rejected: resuming the job and letting `land` refuse until a round is added
     (against A-015 L3, and it burns tokens on work that may be abandoned); options that `ask` turns into a command
     the owner channel then confirms (variant (a) with a double action and an extra conversion).
  4. After Adrian's answer, Limen itself opens a ticket "record decision Q-NNN in `docs/`" with its criteria written up
     front (`Judgment`: `docs/` describes the decision; `Check`: the decision register contains Q-NNN), through the
     normal review path (z. 34, z. 36).
  5. A question uses no round (A-015). A job in `needs-decision` does not block spawns for other tickets (an exception
     to A-001 (3)), but a project has at most 2 open questions of kind `decision` (`limits.json`); above that a worker
     spawn refuses (exit code 1). Requests (`--kind request`, T-15) do not count toward the limit.
  6. `limen stats` reports questions per ticket, answered from sources vs escalated, and the time to an answer, with
     decisions and requests counted apart (z. 37).
- Check: tests for an incomplete `ask` (exit code 1), a valid `ask` (record, wake header, bell), an `answer` whose quote
  is not at the given `path:line` in the published copy (refusal), a `decide` whose quote is not in an owner message
  (refusal, T-16), `decide --answers` on an `escalation` question exits with code 1 with the owner-channel commands in
  `next` and leaves the record unchanged, one more round from the owner channel raises the ticket's round limit by 1,
  closes the Q-NNN and wakes the coordinator, the footer with an open `escalation` question, the automatic ticket
  after a decision, the open-question limit, and `stats`.

### T-06 A re-review is bounded for findings and complete for criteria
- Rule: For findings the author's scope stays: a re-review checks the earlier blocking findings at the new tip,
  reports new blocking findings only in the delta, and does not reopen settled matters. For criteria: Limen runs every
  `Check` at every tip (A-031 (7)), and every `Judgment` ID has an answer for the tip being merged. A `Judgment` may
  declare a path scope in the ticket (`Judgment [paths: …]: …`); code carries a `met` over from the previous review
  when the delta touches no path in that scope. A `Judgment` without a scope is judged every time. The fixed
  judgments of A-031 (5) get automatic scopes (tests, `docs/`).
- 2026-12-07 (R-177 `ticket.md` → Decision 2, settled by `limen-rebuild-91` under D-183, as R-064 Decision 3 did):
  `AC-tests` keeps no scope and is judged every time; `AC-docs` keeps `docs/`. No set of paths names a project's tests
  in every language (a TypeScript and a Java project share none), and a guessed one would carry a `met` over a removed
  or weakened test, a silent false success.
- Check: `limen ticket check` validates the scopes; tests for a carry-over outside the scope, a required answer inside
  it, a judgment with no scope, and a missing answer counted as `not met`.

### T-07 Code builds a job's task
- Rule: Code builds a job's task from a fixed template: the ticket's Outcome, Scope and Out of scope sections from the
  base commit on `main`, the criteria from the record verbatim (A-031, A-044), the owner's decisions for the ticket
  (A-034), and the prior-findings path for a repair (A-035). The coordinator gives only an optional `--seam <path>`
  (code checks that it exists at the base commit) and an optional `--note` with a hard limit of 120 words, inserted as
  a section "Lead from the coordinator (a lead, not a fact)". The author's rule on verified causes and labelled
  guesses stays as prose guidance for `--note`.
- Check: a golden test of the template (A-051); `--seam` with a missing path and `--note` over the limit refuse (exit
  code 1); a test that the task carries the record's criteria and the ticket sections from the base commit.

### T-08 Two certainty vocabularies, and a parsed finding line
- Rule: Criteria keep `met | not met | unknown` (A-031). Claims use `proven` (with evidence: a command with its result,
  or `path:line`), `observed` or `guessed`, shared by the reviewer, the scout, the worker and `limen ask`; a claim with
  no label counts as `guessed`; `plausible` and `unverified` go. A reviewer finding has a fixed line format:
  `blocking|note · proven|observed|guessed · text · evidence`. Code checks the findings against the verdict: a FAIL
  needs at least one `blocking proven` finding, a PASS may have none, and `proven` needs evidence; a mismatch counts as
  no verdict (G4 V1). The scout's and the worker's labels stay prose with the shared vocabulary. `limen stats` counts
  findings by label and weight.
- Check: tests for the three mismatches (each gives no verdict); a script rejects the retired words in `templates/`.

### T-09 A prompt sentence comes last and must earn its place
- Rule: The order of repair after an incident is: a guarantee in code, then a test or a `Check`, then a tool, and a
  sentence in a prompt last, only for judgment (z. 14, z. 21). A new standing sentence needs a class of friction from
  at least two sources, and a same-task measurement before and after or a mechanism test, recorded in the repo
  (incidents, measurement, sentence) (z. 38, z. 40). Each role's Limen context message (A-086) has a hard token
  budget checked by a test; the budget is set by a measurement at the end of the rebuild, plus 10 %; a sentence over
  the budget enters only when another one leaves (z. 31). Every section in `templates/` carries a maintainer comment
  with its source (incident, A-NNN, T-NN), stripped at injection; when code already guarantees the source, the
  sentence leaves. A `Check` accepts a sentence, not Adrian's approval word for word.
- Check: a budget test per role; a script that requires a source comment with an existing reference in every section
  of `templates/`; the golden test (A-051).

### T-10 Every checkable limit is enforced where the artefact is made
- Rule: Code enforces every checkable limit where the artefact is created or accepted; everything else is an explicitly
  marked rule of judgment; no limit lives only in prose. One registry of limits in code (value, place of enforcement,
  reason) is generated into the docs (A-084); the author's values are the starting point, except `--note` at 120
  words (T-07). Enforcement: the ticket (prose sections, Acceptance excluded) in `limen ticket check`; the label at 40
  characters in spawn; TRACK ≤ 3, one-line NEXT and PARKED entries and the board ≤ 120 lines in the command that
  changes the board's prose; PROVEN is generated by code. The silent cut at 1,000 lines ends: the per-role budget of
  the context message (T-09) replaces it, and publishing an owner file that is too large refuses. Content fetched by a
  command (A-008) always says, when cut, how much was left out and where the whole is. At most 5 scout findings and
  1–3-line answers stay prose, marked as rules of judgment. Every generated view (the help, the board, the footer,
  `limen status`) has lines of at most 100 characters.
- Check: a test per registry limit (exit code 1 with a message); a script that requires every number in `templates/`
  to come from the registry or carry the judgment-rule mark; a test that nothing is cut silently; a width test for
  every generated view.

### T-11 A test-line cap is an optional owner setting
- Rule: For projects, the test-line cap stops being a sentence in `spec/vision.md` and becomes an optional setting
  `testLineCap` (with a path pattern) in `limits.json`, an owner file; unset by default, asked by `limen init`. When set,
  it is a land condition, and the refusal states the excess. Parsing `vision.md` for numbers goes (this amends A-011 (a)
  and A-012). In Limen's own repo the 3,500-line cap and its test go, because they contradict the tests of gate 2 and
  of T-NN. Instead of a line count, the run time of `npm run check` is recorded in `evidence/` at every stage tag and
  compared with the stage 0 baseline, as a metric for gate 5.N. The rule "a new test replaces a weaker one" stays prose
  for the worker and is judged in the fixed judgment on tests (A-031 (5)).
- Check: a land test with the cap set (refusal) and unset (pass); a script that forbids reading numbers from
  `vision.md`; a script that records the gate's run time.

### T-12 Zero runtime dependencies, narrow formats, declared system tools
- Rule: The author's choice stays: zero runtime dependencies and no build step. Both costs are solved without
  dependencies. (1) Narrow formats: ticket front matter is a strict subset (`key: value`, block lists, a known key
  list) with a refusal outside it; Markdown is parsed only for section headings and the fixed line format of
  `## Acceptance` (A-031); shorter parsers with tests on synthetic fixtures. (2) System requirements (Node ≥ 24, git ≥
  2.36, tar, ps and any others found) are declared in the platform adapter (A-083), checked at `limen init` and at
  coordinator start (a refusal with exit code 4 that names the missing tool), and installed in pinned versions by the
  seat script (S).
- Check: the empty-`dependencies` test stays; parser tests (valid input, every refusal, edge cases); a test that `init`
  refuses when a tool is missing or too old.

### T-13 Two languages by audience
- Rule: The owner register (A-038) answers in the language of the owner's last message, with no setting and no
  per-project override (A-039). It covers the conversation with the coordinator, including how `limen ask` questions
  and escalations are put to Adrian. The agent and specs registers use plain technical English, about 80 %
  ASD-STE100, as the author wrote: tickets, job tasks, handoffs, review findings, the text of `limen ask` and
  `limen escalate` in the record, commits, code, CLI messages and bell fields. The audience line of the cue carries
  the language ("Audience: owner. Answer in the language of the owner's last message." / "Audience: agent. Plain
  technical English."); the fixed "English" on every turn goes.
- Check: a golden test: the owner register holds the language rule, and the owner cue does not contain "English";
  a seat check (`plan.md` → `## Deployment` item 12): a Polish message gets a Polish answer, and a ticket written from
  that conversation is in English.

### T-14 Role prompts are literal
- Rule: Role prompts are written literally, in the plain technical English of the agent register (T-13). Each rule is
  the rule and its reason in one or two sentences (z. 21). Metaphors and slogans go; where one carries a concept, a
  term defined once in a short glossary at the start of the context message replaces it (e.g. seam, lead, round,
  candidate tip), counted in the budget of T-09. Tickets that change the tone of role prompts run in `pair` mode.
- Check: a script rejects the author's known metaphors (list in `tools/`, from the Part A inventory); a script checks
  that every glossary term has a definition and every definition is used; a reviewer question on literal clarity
  (otherwise `Check: none`); the style change is measured in the same-task comparison (H-21).

### T-15 An owner message has a fixed shape; code builds its structured parts
- Rule: A coordinator message to Adrian has five parts in this order. (1) First the result with its evidence, where
  it is recorded (file, commit, published or not) and the next step. (2) The fact that triggers a decision and why
  the decision is Adrian's: a reference to a rule (`path#anchor`) or an explicit reason. (3) Each decision: the
  subject, "what I know" (facts with numbers and sources, rejected alternatives with their measurement), options with
  their effects (document changes included), and a recommendation with a one-sentence reason. (4) Each request (e.g.
  for a resource): what is needed, what the coordinator does without it, and the concrete question; no forced options
  (z. 10). (5) A footer: Done / In progress / Waiting for you, with the publication state of `main`. Mechanisms: (1) is
  one rule with its reason in the owner register; it takes over "the result first" from `## Cue: Shared` and
  `## Cue: Wake`, whose sentences A-077 cuts from the per-turn cue. (2), (3) and (4) are built by code: `limen ask --kind
  decision|request` requires the fields of its kind and refuses without them; the hook shows the rendered block as a
  chat entry (`appendEntry` with `registerEntryRenderer`, as the footer), so the coordinator never retypes it (that
  costs tokens, and the model could change the text); the model knows the content because it gave the fields in the
  call. The rule reference of (2) is checked (the file and the anchor exist). (5) is generated by code from the
  records: lands, active jobs and the queue, open `limen ask` items with their numbers, and the published SHA against
  local `main`. After a reply the order is: the model's prose, the `limen ask` blocks, the footer (T-16).
- Language: the labels of the footer and of `limen ask` blocks are code text in literal English, without idioms
  (Done / In progress / Waiting for you; T-13, T-14). The footer is a view of the same records as `limen status`, so
  one renderer and one language serve both (z. 22); the line content is English anyway (ticket titles, SHAs, paths,
  Q-NNN IDs); a language that follows the conversation would need a translation mechanism (YAGNI). The content of the
  `limen ask` fields is written by the coordinator in the language of the owner's last message (T-13); quotes given to
  `limen answer --quote` stay verbatim.
- Shape reference (anonymised skeleton from a real end-of-milestone message; the original stays out of the repo):
  ```
  <Result> is done. <Evidence: what passed and where>. Recorded on the board (<file>, commit <sha>,
  <published | not yet>). Next is <step>.
  <Fact that triggers a decision>. Per <document#section> you decide <what>.
  Decisions:
  1. <Subject>. What I know: <fact with a number and its source>; <rejected alternative with its measurement and
     reason>; <what changes next>. Options: a) <option and effect>; b) <option and effect, a document change
     included>. I recommend <x>, because <one sentence>.
  2. <Subject from a board rule>. <Facts, cause, action already taken>. I recommend <x>.
  3. <Request>. I need: <what>. Without it I do now: <what>. Question: <concrete question>.
  Done: <result>; published <sha>, local main has <n> more commits.
  In progress: <jobs, or "nothing">.
  Waiting for you: <numbers of the decisions and requests>.
  ```
- Check: tests that `limen ask` refuses without the required fields for both kinds; a test that renders the template
  on the skeleton; a test of the rule-reference check; a test that generates the footer from test records; a metrics
  script over the previous message (footer present, decision blocks complete, language matches); for (1) `Check: none`
  apart from the measurement.
- Footer channel: a chat entry (`appendEntry` with `registerEntryRenderer`, Pi 1.5.1), appended by the hook after a
  coordinator reply only when the rendered footer differs from the last appended one (a text comparison, as for the
  board digest in A-037). It is in the session history and, per Pi's API, not in the model's context. A widget below
  the editor is `rejected`: it takes panel space permanently and no friction asks for it. Revisit when: after a break
  Adrian has to ask for the current state because the last footer is stale, in at least two different weeks (z. 38,
  z. 40).
  1. The model writes no footer of its own. The source of today's model-written overview is `## Cue: Human`
     (`templates/communication.md:138`, sent with every turn by `hook/communication.ts:215-219`), which reaches the
     model because the cue is a message (E-1, E-11). A-077 cuts it and code takes the footer over, so the owner
     register needs no sentence about it; the metric below stays.
  2. The footer and the `limen ask` blocks use the same IDs (Q-NNN).
  3. The quote check of A-034 reads only owner messages (T-16), never footer entries.
  4. Engine fact to check on the seat: a footer entry does not reach the model under the bridge (the input tokens of
     the next turn do not grow by the footer's size).
- Footer checks: a test that renders the footer from test records; a test that the hook appends nothing when the
  footer is unchanged; a test that the IDs under "Waiting for you" equal the open `limen ask` items in the records; a
  test that the A-034 check skips footer entries; a metric for `plan.md` → `## Measurement`: the share of model
  replies with their own Done / In progress / Waiting for you lines is 0; a test that the footer and `limen status` use
  the same render function; a test that after a successful `limen ask` the hook appends the block entry before the
  footer; a golden test of the labels on test data.

### T-16 Evidence in a report comes from records, not from the model
- Rule: The order of a report follows from where its parts come from: the model's prose, the `limen ask` blocks, the
  footer. Evidence is not model prose: the footer's "Done" line gives, for every item closed since the owner's last
  message, the ticket title, the result and the path to the `outcome.md` that Limen generates at land from the record
  (A-070), instead of repeating record fields (A-085) (z. 14, z. 39). The model
  writes only what works now and the next step; evidence from outside the records (e.g. Adrian's own check on his
  laptop) comes with its source. A turn with work in flight ends with the footer's "In progress" line from the
  records; the model-written overview goes. A decision is a `limen ask --kind decision` block (T-15 (3)), and one
  message may hold several numbered decisions. "What it touches and what it costs" is not part of a report: no source
  of friction asks for it (T-09), and `limen stats` already counts tokens by class per job and per coordinator turn
  (H-01 + H-20, gate 2 §2 Measurement).
- Owner message: a Pi session entry with role `user`. Every message Limen injects into the coordinator's session
  (wakes, the context message, digests, notices) is a Pi custom message (`pi.sendMessage` with a `limen-*` type,
  `deliverAs: "followUp"`, `triggerTurn: true`; E-16), never `sendUserMessage`, so a wake does not reset the "Done"
  window and a quote from Limen's own text cannot pass A-034. One function decides "owner message" for A-034, T-05
  and T-16 (gate 2 revision 4, A-034).
- Check: a test that the "Done" line carries the ticket title, the result and the `outcome.md` path from a test record;
  a test on a fixture session (an owner message, a wake, the context message, the cue) where only the owner message
  counts as one; a test that A-034 refuses a quote from the context message and from a wake; a test that a wake does
  not reset the "Done" window; a scan of the hooks loaded in the coordinator session finds no `sendUserMessage`; the
  rest as in T-15. 2026-12-01 (`plan.md` D-180, Q-144): the scan's one exception is the function of
  `src/runtime/pi-api.ts` that runs a hook's own command (R-052's handoff), which sends `/<name>` only when Pi lists
  that exact command, so the session gains no user entry; a test asserts it.

### T-17 No parking list: "not now" is a final rejection with a revisit signal
- Rule: The rebuild keeps no list of parked ideas and no postponed status (gate 2 §0.6). An idea that is not done now
  is recorded as a final decision `rejected` with a field `Revisit when:` that names an observable signal, the number
  of occurrences and the source of evidence (the change signal of an ADR, z. 36). Notes on friction after the rebuild
  live outside the repo; the rebuild creates nothing for them.
- Check: `tools/check.mjs` rejects the filler words of its `FILLER` list (parking-list words, postponement words and
  placeholders, in English and Polish) in `taste.md` and `plan.md`, and requires every `Revisit when:` field to be
  non-empty.

### T-18 Plain words, one word per thing
- Rule: The criterion of T-14 applies to names: when an ordinary word with the same meaning exists, use it; otherwise
  use one term defined once in the glossary; one word per thing, code identifiers included. Terms: plant → project;
  seat stays in the glossary (the machine with its accounts, timers and queue), and "machine" as its synonym goes
  (`src/runtime/start-queue.ts:15`); land stays (A-021); wake stays in the glossary; keeper goes (A-045: `limen spec
  fix`; a model job under Picture is named after its task); pulse → activity; cabinet → plain names (group registry,
  summary line); doorbell → the GitHub module; bell → alerts (A-066).
- Conflicts resolved: (1) `close FNNN` is cut; closing Herdr tabs is part of the `cleaned` step of `land`, `ticket
  done`, `ticket drop` and `abandon`, and the daily `limen-sweep` closes leftovers (today a prose trigger,
  `templates/agents.md:108`, `templates/agents.md:158`; z. 21). (2) `ticket-author` is cut (`docs/jobs.md:206`, meant
  for collaborators; Adrian works alone; `git log --diff-filter=A --follow` replaces it). (3) `jobs` is cut: `status`
  is the project summary, rendered by the same function as the footer (T-15); `status --all` lists the jobs; `show
  <id>` shows one job, with `--result` (A-008).
- Migration: an old name exits with code 2 (T-02) and names the new one in `next`; a ticket in the last stage of the
  plan removes the table of old names.
- Structure (variant B, corrected): a top-level command acts on one of three objects. (1) One job: `spawn` creates
  it; `continue`, `steer`, `stop`, `abandon`, `land`, `diff`, `show` and `open` take its id. (2) The
  conversation with the owner: `ask`, `answer`, `decide`, `escalate` (the names of A-015, A-034 and T-05, unchanged;
  `decide` takes `--answers Q-NNN`, T-05).
  (3) This project: `init` and the reads `status`, `stats`, `board`. Everything about another or a wider object is a
  group: `ticket`, `spec`, `group`, `github`, `handoff`, and a new group `seat` (`seat queue`, `seat sweep`), because
  those commands act on the whole machine and every project. There is no group `owner`: in gate 2 "owner" names what
  is reserved for Adrian (owner files, the owner channel, `land --owner`), so a coordinator running `limen owner
  decide` would be ambiguous (z. 13). `init` stays at the top, as in `git init` and `npm init`. Prune and retire are
  steps of `seat sweep` (A-024), with no command of their own. The research module is named now: `limen research
  submit "<question>"` (G1.11, the B2c queue). `ticket series` is cut: the projects do not share tickets (Adrian
  confirmed). Built in `pair` mode.
- `wait` is `rejected`, with no new command kind in T-04: Adrian does not use it, the coordinator is refused it, and
  a larger `maxJobs` creates no caller: the coordinator gets a wake after every job (A-033), the order of spawns
  settles dependencies between tickets, and code advances group rounds (A-075). Revisit when: a concrete caller that
  cannot use a wake appears (e.g. a shell script), in at least two different tasks (z. 38).
- Check: in the registry of T-19 every top-level command declares its object `job`, `owner` or `project`; a test that
  object `job` means a required argument of type job (the resolver of T-20), except the one entry that creates the job
  (`spawn`); a golden test of `limen --help` in variant B; the T-14 script rejects plant, pulse, cabinet, doorbell,
  bell and keeper in user-facing text and in identifiers; the glossary holds seat, land and wake; a reviewer question:
  every help line is a usage criterion (z. 13); the same script also scans the generated help text.

### T-19 One command registry is the only source
- Rule: One registry of commands is the only source (z. 22, A-084). An entry holds the name (T-18), the kind `read` or
  `change` (T-04), the visibility `public` or `internal`, a one-line summary written as a usage criterion (z. 13), the
  schema of arguments and flags, and the handler. Generated from it: (1) `limen --help`: the list in the groups of
  T-18, one line per command, a width limit (e.g. 100 characters), and at the end the exit-code table of T-02,
  generated from its constant; (2) `limen <cmd> --help`: usage from the schema, the kind, one example; (3) parsing:
  every command goes through one schema-driven parser, a bad flag exits with code 2 and a `next` (T-02), and one
  handler wrapper prints the final JSON line; (4) a marked section of `docs/commands.md` with a staleness test
  (A-084); (5) the command list in the coordinator manual, if it stays, also from the registry (A-085). Internal
  commands stay out of `limen --help`, in their own section of the docs. The advice to the coordinator at the end of
  the help goes: code enforces it (T-07).
- Help variant: groups with summaries, with `limen` at the start of every line; no read/change column (it did not
  align and repeats the kind that `limen <cmd> --help` shows). (1) Groups follow T-18; each group header says what its
  commands act on (e.g. "Jobs: one job; spawn creates it, every other command takes its id", "Seat: all projects on
  this machine"). (2) Summaries are usage criteria (z. 13), lines at most 100 characters; Adrian's wording: stop "stop a
  running job; --done "reason" to declare it done", abandon "give up on a job and keep its work on a branch", land
  "merge a finished job; refuses until its conditions hold", status "what runs, what landed, what waits for the
  owner"; open "open the job's log tab in Herdr"; escalate "report a ticket that used all its review rounds, in four
  checked parts"; board "the board, with NOW and NEXT from the ticket folders"; answer "close a question with a quote
  from a file on main"; github "answer @limen mentions on GitHub pull requests" (what it does, not its old name). (3)
  The exit codes take one line, followed by "The last output line is JSON {class, code, next}." (T-02, z. 11). (4) The
  `spawn` line follows the schema of T-07. (5) The Modules header names the mechanism: "Modules: off by default; the
  owner switches them on (limen init, or limits.json via owner channel)" (T-21, z. 16), and every module line shows
  its state from the project's `limits.json`, `[on]` or `[off]` (G1.10). Each group aligns its own summary column,
  capped at 35 characters of usage; a longer usage puts its summary on the next line at the same column, and a summary
  that does not fit there goes to the next line indented by 6. The draft registry and its generator, with the real
  output, are `evidence/taste/help-registry.mjs` (`--on MODULE` stands in for `limits.json`; it exits 1 when a line is
  wider than 100 characters).
- Check: a golden test of the full `limen --help` on a fixture with one module on and the rest off; a test that every
  group has a header naming its object from the
  registry (`job`, `owner`, `project` or the group); a test that every command file is in the registry and has a flag
  schema; a scan finds no hand-made argument
  parsing (`process.argv`, own loops over `args`) outside the shared parser; a test of the help line width; golden
  tests of `limen --help` and of one `limen <cmd> --help`; the staleness test of `docs/commands.md`; a test that an
  internal command does not appear in `limen --help`.
- Added 2026-11-19 (Adrian, R-014's questions Q3–Q5; `plan.md` D-039–D-041): until the cuts of subsequent stages,
  a command a subsequent ticket moves keeps today's name in the group of what it acts on now, and its entry carries `movedBy`,
  which the help does not show; until module switches exist (R-044) the modules header is "Modules", with no marker;
  the line about the final JSON line is built from the key list the wrapper uses; a parser error carries the command's
  usage line; `--help` works for internal commands; `limen <cmd> --help` shows the kind only once read commands write
  nothing (T-04, R-032); every example in the registry goes through the real parser in a test; every help line
  describes behaviour present in its commit (a judgment).
- 2026-12-04 (`plan.md` D-214, R-153 1 (b); R-153 `ticket.md` → Decision 4): `limen init` asks nothing and writes
  every module off, so it switches no module on and (5)'s "(limen init, or …)" holds no longer; by D-122 (1) the
  Modules header stays "Modules: off by default; the owner switches them on in limits.json through the owner channel".

### T-20 A job reference is always exact
- Rule: A reference to a job is always exact; an approximate match appears only as a hint in an error, never in an
  execution. Today an exact label also depends on time (a second review round has the same label), and a 3-character
  suffix matches every id that ends with it (`src/job/job.ts:110-116`). (1) Every command takes only the full id or its
  final token of 8 hex characters (`src/job/job.ts:136`); the token is unique by construction: at job creation it is
  checked against the project's records and archive under the shared lock (A-018) and drawn again on a collision.
  (2) A label is never a reference; label prefixes, short suffixes and exact labels are cut as references. The list
  filter is `status --ticket FNNN`, by the record's ticket field, not by label text (T-24). (3) Any other form exits with code 2 (T-02); the message lists the matching jobs
  (token, label, state) and the ready command in `next` (z. 11, z. 12). (4) One resolver handles every argument of
  type job in the registry of T-19. (5) References in files (records, the handoff note, `decide` entries) use the full
  id. (6) The S1+ migration checks the uniqueness of tokens in existing records; jobs with a collision or an older id
  format accept only the full id.
- Check: a resolver test (the full id and the token pass; a shorter suffix, a label and a label prefix exit with code
  2 with the candidate list and `next`); a test that `land` and `stop` with a label exit with code 2 and change no
  state; a test that the token is drawn again on a collision with a record and with the archive; a scan that every
  argument of type job goes through the one resolver.

### T-21 The owner is a role, not a name
- Rule: The product names a role, never a person: the term `owner` (as in gate 2: owner files, owner channel, owner
  message, owner register) in code, prompts, keys and file labels; "you" only in views that only Adrian reads (the
  footer, T-15); no name in the configuration (YAGNI). (1) A refusal names the mechanism and an actionable step
  instead of a person (z. 12): where the limit lives (an owner file, changed only through the owner channel) and, in
  `next`, a ready `limen ask --kind request` (T-15); this covers, among others, `src/commands/land.ts:204`. (2) The
  keys `needs-adam` and `needs-adam-on` are cut (`src/picture/tickets.ts:20-29`); the state "waiting for the owner" has
  one source, the open `limen ask` records (T-05); the line that replaces today's board line (`src/project/lanes.ts:21`)
  is generated from the records into `limen status` and the footer, not into `spec/build.md`, because the records live
  in `.limen/`, outside git (T-23): "waiting for owner since <date>: <question> (Q-NNN)" (z. 22, A-085). Migration: a script turns existing
  keys into open `request` records with their date, tested on a fixture; a deployment step counts the `needs-adam`
  occurrences in both projects before the migration. (3) Comments that cite another person's decisions
  (`src/runtime/start-queue.ts:16-17`, `src/job/task-note.ts:8`) point at the current source (A-, T- or R-) or go
  (T-09). (4) With A-050, `SECURITY.md` offers contact only through a private GitHub report, with no e-mail address.
  `LICENSE` stays unchanged.
- Check: a scan of `src/`, `hook/`, `templates/` and `docs/` finds no person's name (list in `tools/`) outside
  `LICENSE` and an explicit list of attribution exceptions; a golden test of a refusal with `next`; a test of the
  `limen status` line from an open `limen ask` record; a migration test of `needs-adam` on a fixture.

### T-22 Ticket rules that code can check are checked by code
- Rule: The deterministic rules of the author's "what never goes in a ticket" list (`templates/communication.md:33-40`)
  move into `limen ticket check` (z. 21, z. 14); the specs register keeps only the rules that need judgment. In code: a
  status line in the body; a date, author, badge or tag line outside the front matter (commands write the dates in the
  front matter); a bare number of another ticket (allowed only as "(FNNN)" after a sentence that says what that ticket
  is, and the ticket's own number in its title); phases, landed/remaining markers, check boxes; branch names; length
  (over 500 words refuses: "split into two tickets or a survey job"); the title "FNNN · what becomes true" and the
  item counts per section. The patterns skip code blocks and inline code, `Check:` commands included. A refusal names
  the rule ID, the line, the fragment and the fix (z. 12, T-02). "A ticket body is never edited to track progress" is
  covered by the ban on progress markers and by the visible change of criteria (A-031 (2)). Prose in the specs register
  stays only for judgment: Outcome in product language, Scope as a starting point rather than an edit list, Out of
  scope only for likely mistakes; each with a reviewer question. The check runs in the command that commits a ticket's
  content, at spawn (A-031 (1)) and at land (A-072).
- Committing a ticket: at `rebuild-base`, `limen ticket new` only writes the file (`src/commands/ticket.ts:104`, flag
  `wx`, no commit), and the coordinator commits the ticket by hand (`docs/jobs.md:13`); after the rebuild such a hand
  commit changes only `spec/` outside a Limen command, so A-006 (2) does not cover it and it is not published.
  `limen ticket commit <FNNN>` closes the gap: the coordinator edits the ticket in place, and the command runs `ticket
  check` and commits. (1) It commits only the ticket's folder, through the temporary index of A-021; the rest of the
  tree stays untouched. (2) Spawn refuses until the ticket's commit is in the published copy (A-031 (2), A-011), and
  `next` says when to retry. (3) A git hook on `main` refuses commits not made by a Limen command and points at `ticket
  commit` (a mistake guard, not a boundary, z. 14).
- Recovery when an uncovered commit holds back publication (a gap in A-006, which publishes `main` by fast-forward
  only, so one uncovered commit holds back every correct commit after it). Deleting nothing (z. 29): the owner
  channel's notification offers `hold <sha>`. (1) The owner channel does not move `main` in the agents' repo; it only
  records the hold decision where the agents' account can read it (as the published copy, A-011). Limen performs the
  steps on the agents' account in `seat sweep`, only when no job runs (the rule of D3): it publishes up to the parent
  of the first uncovered commit, moves that commit and every commit after it onto the branch `limen/held/<sha>`,
  resets the agents' `main` to the published tip, and wakes the coordinator with a computed header. The reset in the
  coordinator's checkout uses `git reset --keep` and refuses on a conflict with uncommitted changes. `limen replay
  <branch>` then puts the covered commits back onto `main` as new commits, and the uncovered change becomes a ticket or
  is dropped. (2) The coverage entry of a commit recreated by `replay` is valid only when its `git patch-id --stable`
  equals that of the covered original; other content exits with code 1 and a `next`. (3) The `limen/held/<sha>`
  branches live until a human deletes them (as in A-002), and `limen status` lists them; the bell gets the event kind
  `uncovered-commit` with the fixed fields project and SHA (A-066). Rejected: `cover <sha>`, an owner approval that
  would turn reflexive (gate 2 §1) and would publish content no gate checked; the hook of (3) above stops innocent
  mistakes.
- 2026-12-05 (Adrian, `plan.md` D-222 (2); R-155 Decision 5 (1)): the body rules run where a command commits or moves
  a ticket's content (`limen ticket commit`, `limen ticket start`, land), not at the spawn of an active ticket that no
  branch changed, so tickets written before R-155 keep starting with no migration; the spawn keeps the check of
  `## Acceptance` (A-031 (1)).
- Check: `limen ticket check` tests on fixtures (one valid ticket, one ticket per rule, and a false hit inside a code
  block that must pass); a refusal test with the rule ID, the line and the fix; the specs register's tokens measured
  before and after with the stage 1 script; a test that `ticket commit` commits no file outside the ticket's folder; a
  test that spawn refuses before the ticket's commit is published; a test of the hook on `main`; a test on a fixture
  repo (covered A, uncovered U, covered B): after `hold`, A is published, `limen/held/U` holds U and B, `main` is A +
  B′ with patch-id(B′) = patch-id(B) and a coverage entry, and publication goes on; a test that `replay` with other
  content exits with code 1; a test that `hold` waits while a job runs; a test that the reset refuses on a conflict
  with an uncommitted change in the coordinator's checkout.

### T-23 The board is a generated view
- Rule: Code generates the whole board; `spec/build.md` is a one-way view (z. 22), with no section written by the
  coordinator (a stale board misleads more than none, and a hand edit does not pass A-006 (2) anyway). The file holds
  only what follows from the git content at its commit: the ticket folders, their front matter and `outcome.md`. Job
  state and open questions live in `.limen/` (ignored by git, `src/commands/init.ts:96`) and are shown live by `limen
  status`, the footer (T-15) and the coordinator's board digest (A-037): a job ends with no command that would
  regenerate the file, so a file with job state would be stale by construction, and `ticket check` would depend on
  the moment it runs. Sections: Milestone, a pointer to a section of the plan in `docs/`, from an optional
  `milestone:` field in the ticket's front matter, with the anchor checked (it replaces TRACK; the direction lives in
  the milestone plan and the vision, A-085); NOW, the active tickets only; NEXT, the tickets in `planned/` by number,
  with the title as the sentence; PROVEN, the last 10 landed tickets as title, number and date, with the path pattern
  once in the section's head ("outcomes: spec/features/done/<month>/<FNNN-slug>/outcome.md", A-070); DROPPED, the
  latest tickets from `dropped/`. No emoji and no status marks (T-14). PARKED is cut (Adrian does not use it). Only `limen spec fix` writes the board, inside Limen commands
  (the closing commit of land, `ticket start`, `ticket drop`, `ticket done`); `ticket check` (A-072) refuses when the
  file differs from the generated one. Migration: a script generates the board anew and prints the old prose
  sections; what should stay goes into the plan in `docs/` through a normal ticket. Rejected: coordinator prose through
  a command (no guarantee it stays true) and a NEXT order from a dependency field (YAGNI).
- Draft: `evidence/taste/board-draft.mjs` generates the board for a synthetic fixture with the shape of synchronizer
  after M1 (21 tickets landed in M1, F017 dropped, M2 started: one active ticket, two planned); the titles and dates
  are invented. It exits 1 when a `milestone:` anchor is missing or a line is wider than 100 characters.
- Check: a golden test of the board on a fixture of ticket folders; a test that the generated file does not change
  when a job's state changes without a commit; a width test (≤ 100); a test that `ticket check` refuses a
  hand-changed or stale `spec/build.md`; a test that the anchor of `milestone:` must exist; a migration test
  on a fixture of an old board with TRACK, NEXT and PARKED.

### T-24 Code builds a job's label
- Rule: Code builds a job's label from the record; the `--label` flag is cut (as the route flags in A-030: given, it
  exits with code 2 and a `next`). Format: "<ticket title> · <role> r<round> · FNNN", the title cut at a word boundary
  with a visible "…", the whole at most 40 characters (the full title stays in the ticket, T-10). Every part is data:
  the title is the "what becomes true" sentence, role and ticket come from the record, the round from the A-015
  counter (z. 21). Instead of a refusal (T-10), a test of the building function. The root-owned start script names the
  coordinator's Herdr tab (A-025, A-033); job tabs take their names from the label. The "Jobs and Herdr" section
  leaves the coordinator manual (`templates/agents.md:90` and around). The list filter is `status --ticket FNNN`, by
  the record's field instead of the label text (amends T-19 and T-20).
- Check: a golden test of the building function (worker, repair r2, review r2, a cut with "…", length ≤ 40); a test
  that spawn with `--label` exits with code 2; a test that `status --ticket` filters by the record field; the
  coordinator manual's tokens measured before and after with the stage 1 script.

### T-25 Code with a guarantee or a policy has exactly one module
- Rule: What the code carries decides whether it gets one module, not its length. (1) Code with a guarantee or a
  policy (atomic write with `fsync`, lock, error handling, configuration, argument parsing, reference resolution,
  record reading) has exactly one module from its first use, named after its responsibility; its primitive is banned
  outside it by a scan in `npm run check` (the pattern of A-022). Evidence: the copies of `text(path)` carry an
  error policy that contradicts T-01 and differ from each other (`src/job/wake-text.ts:8-12` and
  `src/commands/land.ts:389-393` swallow every error, `src/job/wake-delivery.ts:335-339` only a missing file); `fsync`
  diverged between `record.ts` and `series.ts`/`seat-rules.ts`. After S1+, a typed read of `record.json` replaces the
  reads of job files. (2) Code without a policy (a pure function with no I/O and no error handling) may stay local;
  when a second module needs it, it moves to the module that owns the concept (z. 38). (3) No grab-bag modules
  (`utils`, `helpers`). The sentence at `.agents/limen/styleguide.md:36` gives way to the judgment rule of (2); the
  deterministic part lives in the scans (A-031 (6), A-041).
- Check: scans in `npm run check`: writes and `rename` on `spec/` and job paths only in the atomic-write module
  (A-022); a `catch` that returns a default value only in `bestEffort` and in an explicit missing-file check (T-01);
  `process.env.LIMEN_*` only in the configuration module (T-03); `process.argv` and hand-made argument parsing only in
  the shared parser (T-19); an argument of type job only through the one resolver (T-20); the lock-file primitive only
  in the lock module (A-018); the same function name defined in more than one file only from an explicit list of
  exceptions; no `utils*` or `helpers*` files.

### T-26 Commands are thin adapters; logic lives in domain modules
- Rule: Commands are thin adapters; the logic lives in domain modules as typed functions; within a process no command
  calls another, neither through argv nor through an import. (1) A registry command (T-19): parse with the shared
  parser, call a domain operation, pass the result to the shared wrapper, which turns a typed result or error (T-01,
  T-03) into the exit code, the text and the final JSON line (T-02); `next` is a field of the domain error. (2) The
  operations live in the existing domain modules: `src/job/` (spawn, continue, land, abandon, stop), `src/spec/`
  (A-048: tickets, the board, `spec fix`), and the seat module (reaper, resume, prune, retire, queue); `group land`,
  `resume --quota` and `seat sweep` call the same operations. (3) Dependencies point one way: commands → domain; the
  domain imports nothing from `src/commands`, and no command imports another. (4) At a process boundary (Pi hooks,
  systemd timers calling `limen` by an absolute path, A-025) only the final JSON line is read, through one client
  function, never the text meant for a person. (5) Operations are tested directly; commands by golden tests through
  the registry and the wrapper.
- Check: an import scan: a file in `src/commands` imports nothing from `src/commands` (except the registry's types),
  and domain modules import nothing from `src/commands` or `bin/`; a scan finds no launch of Limen's own CLI (spawn or
  exec of `limen`) in `src/`; hooks call the CLI only through the client function that reads the final JSON line (a
  test with output that has text before the JSON line).

### T-27 Lint debt goes to zero; data from outside goes through validators
- Rule: The author's Biome limits stay (tabs, 120 columns, cognitive complexity ≤ 25, ≤ 70 lines per function), and
  `tsconfig` stays as it is (already strict). Rules written today only as prose become scans in `npm run check` (z. 14,
  A-031 (6), A-041). (1) A `biome-ignore` only with the reason why the rule is wrong at that place (`CONTRIBUTING.md:35`); the
  scan rejects a missing reason and debt words (its own list: pending, TODO, split, and the postponement words of
  T-17). A ratchet: the number of suppressions stays ≤ a baseline file; a ticket that changes a function with a debt
  suppression removes it in the same ticket; a stage 6 condition: zero debt suppressions, the rest removed by a ticket
  in the last stage of the plan. (2) Casts: data from outside (`record.json` of S1+, `limits.json`, `routes.json`, the
  inbox envelopes of A-028, the client's JSON line of T-26) goes only through one boundary parsing module with
  hand-written validators per schema (zero dependencies, T-12); the result is a typed value or a typed error with the
  file, the field and the expectation (T-01, z. 12). Pi API events go through one adapter with type guards. Only
  `as const` is free; any other `as` only from a list of exceptions with a reason, under the same ratchet; `as unknown
  as` never; test fixtures use `satisfies`. The sentence "never a cast" in the styleguide stays as the reason; the scan
  enforces it.
- Check: a `biome-ignore` scan (reason present, no debt words, count ≤ baseline); a `check.mjs` condition for stage 6:
  zero debt suppressions; a cast scan (beyond `as const` only from the exception list, count ≤ baseline, `as unknown
  as` banned); a scan: `JSON.parse` only in the boundary parsing module; validator tests: a damaged record and a
  damaged configuration give a typed error with the file and the field.

### T-28 Test coverage is derived from the registry
- Rule: No coverage percentage (z. 37); coverage follows from the registry (T-19), not from incidents. (1) A `change`
  command: a test of its effect on success and a test of every refusal it declares; refusals are typed errors with an
  ID (T-01, T-03), declared in the registry entry. (2) A `read` command: a golden test of its output, and one
  parameterised test over every read command of the registry that it changes neither the tree nor the records (T-04).
  (3) Operations that cannot be undone or that move data (retire as a step of `seat sweep`, `abandon`, `hold` and
  `replay`, migrations, the closing commit of land, `ticket done`): also a test of running them again and a test that
  nothing is lost (z. 29, A-002). (4) A bug fix comes with a test that fails before it (stage 5). (5) Behaviour that
  depends on Pi, the bridge, Herdr or systemd: a test on the fake engine and a verification step in `plan.md` →
  `## Deployment`.
- Check: a script in `npm run check`: every registry command has a success test; every refusal ID in the registry
  appears in a test; the parameterised "a read does not write" test covers every read command; operations marked
  irreversible in the registry have tests for running again and for losing nothing; `check.mjs`: every ticket that
  touches the API of Pi, the bridge, Herdr or systemd has a verification step in `## Deployment`.

### T-29 A test file is named after its subject; a test checks one mechanism
- Rule: (1) A test file is named after what it tests: unit tests in `test/<area>/<module>.test.ts`, mirroring `src/`;
  CLI scenarios in `test/cli/<command>.test.ts`, named from the registry (z. 24); no `sN-`/`uN-` numbers. (2) A test's
  name is a full sentence about behaviour, as the author writes them; a test that is a rule's `Check` or the proof of a
  refusal starts with its identifier, e.g. "T-22: ticket commit commits only the ticket folder", "LAND_NOT_DONE: land
  refuses a job that is not done"; at most one identifier per test, because the scans of T-28 read it. (3) One test,
  one mechanism; tests that combine several mechanisms are split. (4) The commit that broke a behaviour goes at most
  into a comment above the test (`// regression: <sha>`), never into its name. (5) A file opens with one line on what
  it tests instead of a thesis paragraph (A-085). (6) Renaming happens in the ticket that rewrites the module; a stage 6
  condition: no `test/s<N>-` or `test/u<N>-` files.
- Check: a scan: test files only under paths that mirror `src/` or as `test/cli/<registry command>.test.ts`; no
  `[su]<N>-` files; at most one identifier (T-NN, A-NNN, refusal ID) per test name; the scans of T-28 look for the
  identifiers in test names; a reviewer question: "does this test fail for exactly one reason?".

### T-30 A comment says why, and every identifier in it resolves
- Rule: A comment says why in a full sentence, as the author writes them, and every identifier in it must resolve.
  (1) A comment is the local reason in one or two sentences and a pointer to the source; it does not copy the content
  of a decision (A-085). (2) Identifiers resolve in index files of the same tree: A-NNN in `audit.md`, T-NN in
  `taste.md`, R-NNN and D-NNN in `plan.md`; the list of indexes is one and belongs to the scan (a new decision index
  after the rebuild, e.g. ADRs per z. 36, is one more entry in that list). (3) No commit SHAs in code comments; the
  exception is `// regression: <sha>` in tests (T-29). (4) No debt markers (the T-17 list and TODO, FIXME, pending)
  and no names of people (T-21). Comments that cite another person's decision (e.g. `src/runtime/start-queue.ts:16`)
  are rewritten per T-21 (3).
- Check: a comment scan in `src/`, `hook/` and `test/`: every A-, T-, R- or D- identifier exists in its index (an
  error with `file:line`); no hex strings of 7–40 characters outside regression comments in tests; no debt markers or
  names from the lists of T-17 and T-21; a reviewer question: "does the comment say why, not what?".

### T-31 The fake engine shows what the model sees
- Rule: The author's suite stays (the real `bin/limen`, git and processes, a deterministic fake with no waiting,
  z. 41). Two layers close the gap of A-086. (1) The fake engine's bridge mode reproduces the engine facts (E-1–E-14,
  with references to the source lines of bridge 5.0.3): it ignores appends to Pi's system prompt, turns custom messages
  into the `user` role, and gives another role only to tool results; it records the model's view, and golden tests
  check that view (the context message whole and first, a wake as a header, a short turn cue); a negative test: text
  that Limen needs and puts only in the system prompt fails the test. (2) A contract on the seat: a script compares
  the bridge log (`CLAUDE_BRIDGE_DEBUG=1`) of one coordinator turn and one job turn with the fake's model view for the
  same scenario; a step in `plan.md` → `## Deployment` at every tag and after a change of the Pi or bridge version
  (z. 18; a generalisation of §9 step 12). (3) Fake scenarios for every failure kind of A-016 (a limit with its reset
  hour in a synthetic copy of the format of fact Q1, timeout, stall, exit, signal, oom) on an artificial clock. (4) A
  scan: no real waiting in tests. (5) Model behaviour is measured by the H-21 runs on the seat, not by the fake (z. 40).
- Check: golden tests of the model view in bridge mode; the negative test for text only in the system prompt; a test
  per failure kind of A-016; a scan for waiting in `test/`; the contract script with a test on a recorded bridge log
  (a synthetic fixture).

### T-32 One adapter declares the Pi API, checked against Pi's real types
- Rule: (1) The Pi API that Limen uses is declared only in the adapter of T-27; hooks import it from there, with no
  local declarations. (2) A type contract: a script compiles a file that assigns Pi's real types to the adapter's
  interface and fails on a mismatch; the path to the types is an argument (no seat paths in the repo); it is a step in
  `plan.md` → `## Deployment` together with the bridge contract of T-31, at every tag and after an update of Pi or the
  bridge (z. 18). In the rebuild it runs once on the local copy in `adrian-rebuild/input/vendor/` as evidence, outside
  `npm run check`; that directory does not exist yet: the Pi 1.5.1 and bridge 5.0.3 tarballs of the §7 B read lived in
  the session scratchpad, which is gone, so the ticket fetches them there first (untracked, as all of `input/`). Pi
  does not become a dependency of the repo (a hard constraint of the rebuild prompt). (3) The system requirements
  (T-12) declare the supported versions of Pi and the bridge; the root-owned coordinator start script and spawn refuse
  any other version with exit code 4, naming both versions; an update of Pi is a ticket that changes the declaration
  after both contracts pass. (4) The adapter's type guards reject an event of unexpected shape with a typed error: in a
  job, `failed` with kind `engine-error` (A-016); in the coordinator's session, a warning in `limen status`; never a
  silent skip.
- Check: a scan: Pi API type declarations only in the adapter; a test of the contract script on fixtures of matching
  and mismatching types; a test that start and spawn refuse another version (exit code 4); a type-guard test on an
  event of the wrong shape.
- Where the contract runs (2026-11-20, Adrian, R-017's questions; `plan.md` D-055): only in the repository, as a test
  on the vendor copy of the Pi packages, and in every ticket that updates Pi or the bridge, not in the deployment
  script; (4)'s job failure and `limen status` warning come with R-029, while R-017's guards throw a typed error.

### T-33 The scout role is cut
- Rule: The scout role is `rejected`. On the seat there were 0 scout jobs among 142 (84 worker, 58 reviewer; also 0
  keeper, which confirms A-045). The seam is the starting point in the ticket's Scope and the checked `--seam` (T-07),
  and the depth of investigation belongs to the worker (`templates/agents.md:183`); with `maxJobs` 1 a scout would
  serialise every ticket (a second queue, a start and window use); a single read-only question the coordinator asks a
  Claude Code subagent in its own session, with no queue slot and no worktree, and only the result comes back (z. 7,
  z. 20; on condition that the subagent tool's name under the bridge is verified, A-029 and §9 step 12). The ban on
  another role preparing a review is code: the reviewer's task is built only from the ticket, the diff range and the
  prior-findings file (T-07, A-035), with no attached packets. The scout table (`templates/agents.md:173-183`) leaves
  the manual. A-081's list of read-only roles drops the scout. Migration: records with role scout are read as history
  (`limen stats`); a new spawn with role scout exits with code 2 and a `next`. Revisit when: `maxJobs` > 1 and, in at
  least two different tickets, the coordinator needed an answer before a spawn that a subagent in its session could
  not give (e.g. another model route or a separate worktree), with evidence from the coordinator's transcripts or
  `limen stats` (z. 38); a return reuses the read-only role mechanism of A-081 (route, task template of T-07, registry
  entry).
- Check: a test that the reviewer's task holds only the ticket, the diff range and the prior-findings path; a test that
  spawn with role scout exits with code 2; a test that `limen stats` reads historical scout records.

### T-34 The coordinator never waits; a long search is a survey ticket
- Rule: (1) Code keeps the conversation free: a wake after every job (A-033) with a header (A-008), and `wait` is cut
  (T-18). The coordinator manual keeps one sentence: "Limen wakes you when a job ends; end your turn instead of
  waiting." (missing context the model cannot infer; T-09). A mistake guard: a hook in the coordinator's session
  refuses a Bash `sleep` of 30 s or more, with that sentence in the message (z. 12, z. 14). (2) The "about 5 minutes"
  threshold goes; a long search is a survey ticket: `limen ticket new --survey` generates the criteria (`Check`: the
  notes file in the ticket folder exists and is not empty; `Judgment`: the notes answer the ticket's questions); the
  worker writes the notes in the ticket folder, a change only in `spec/`, so no review (A-013 V2) and publication is
  covered (A-006 (2)). Short questions: the coordinator itself or a subagent in its session (T-33). The manual says:
  "A question you cannot answer from a few files is a survey ticket." (3) The prose on parallel workers goes (A-014 is
  code). (4) The prose "the coordinator does not implement" goes: the hook on `main` (T-22) and the publication rule
  (A-006) enforce it, and the refusal message teaches it. `templates/agents.md:191` and the sentences around it on
  these rules leave the manual.
- Check: a hook test: `sleep 240` in the coordinator's Bash is refused with the message, `sleep 5` passes; a test that
  `ticket new --survey` generates both criteria and that landing notes only in `spec/` needs no review; a metric for
  `plan.md` → `## Measurement`: the number of `sleep` calls and repeated `status` reads in coordinator turns, before
  and after (H-21).

### T-35 One synthesis rule for groups and research
- Rule: One synthesis rule serves groups and research; only the kind of evidence differs. (1) Every difference that
  evidence settles is settled; no averaging and no choice without evidence. (2) Evidence: in a group, the code, tests
  and Limen's `Check`s at the integration tip (A-031); the merged result passes checks and review like any job (A-045,
  A-013 V2). In research, a cited source: a claim is supported only when its quote appears in the saved source file in
  the results directory (B2c), checked by code as in A-034 (z. 21). (3) What evidence does not settle is an explicit
  divergence with the evidence of both sides, in a format code parses: "<ID>: resolved: <evidence>" or "<ID>: open:
  <A> / <B>" (vocabulary of T-08). (4) Open divergences go to the coordinator, which settles engineering questions
  itself (A-043); only true ties reach Adrian, through `limen ask --kind decision` (T-15). The rule lives once, in the
  agent register, not in the judge's and the group lead's prompts (A-085). Both modules stay off by default (G1.2,
  G1.11).
- 2026-12-12 (`plan.md` D-262 (1) and (3), settled by `limen-rebuild-110` under D-183 and D-186): a result holds at
  least one line of (3)'s two forms, and one with none is no synthesis (A-113), so a writer whose sources agree writes
  what it settles as `resolved` lines with their evidence. The rule lives once in one package file, not in the agent
  register: code appends it where a synthesis is written, to a group's final round instruction and to the research
  judge's task, since a research run gets no context message; no sentence of it stands in the judge's or a team's
  prompt (A-085), and (4)'s coordinator part is the wakes' own text.
- Check: a parser test of the synthesis result (resolved and open with evidence; resolved without evidence is an
  error); a quote-check test on a fixture of a saved source (present: supported; absent: not supported); a test that
  the number of open divergences is a field of the wake header (A-008) and reaches the owner's questions only through
  `limen ask`.

### T-36 A tool a prompt recommends comes from a declaration, never from detection
- Rule: A tool that a prompt recommends comes only from a declaration (a switch in `limits.json` or the system
  requirements of T-12), never from detection on the host; the start checks every declared tool and exits with code 4
  when one is missing (A-037, A-051). `jg` is not on the seat (`command -v jg` exits non-zero), so the "Cue: Search"
  and its detection (the `jg --help` probe in `hook/communication.ts:196-207`) are cut, and searching uses the
  engine's tools (under the bridge, Pi's tools, E-5). `jg` is `rejected`. Revisit when: Adrian wants search by a
  decision model (z. 25) and has settled where that model comes from and which domain it needs on the B2c allow-list
  (a decision about the G2 boundary, not a prompt hint).
- Check: a scan: hooks start no process to detect tools while the context message is built; a golden test that the
  context message is identical with and without `jg` on PATH; a test that a declared but missing tool gives exit code
  4 at start.

### T-37 Three machine interfaces, no general `--json`
- Rule: No general `--json` (a second contract and a second set of golden tests with no consumer, YAGNI). Machines
  use exactly three interfaces: (1) records with a schema and a version (S1+), read through the boundary parsing
  module (T-27) by the bell, the owner channel and the measurement scripts; (2) the final JSON line `{class, code,
  next}` for every process that calls the CLI (the poller, `src/integrations/github-poller.ts:567`; timers; hooks that
  run actions), read by one client function (T-26); (3) domain modules in the process for hooks that need data (the
  footer and the board digest come from the same function as `limen status`, T-15). Text for people and models stays
  one form. `group status --json` is cut (no consumer in the code, `src/commands/group.ts:483-497`); the Picture data
  (`/activity.json`, `/events`) stays as the module's data interface (G1.4). A general `--json` is `rejected`. Revisit
  when: a consumer outside Limen needs a command's data and cannot read the records, in at least two cases (z. 38).
- Identifiers in the final line (2026-11-18, Adrian, night question Q-3; `plan.md` D-022): the line gets an optional
  field `ids` with the identifiers of what the command created or changed, and no data (AU-210 stays: the full data
  come from the records). `spawn` ends with `{"class":"ok","code":0,"next":"End your turn; Limen wakes you when the job
  ends.","ids":{"job":"<full id>"}}`; the token of AU-211 is the last 8 characters of the id, with no field of its
  own. Every command declares its `ids` keys in the registry (T-19): `job`, `ticket` (FNNN), `question` (Q-NNN). The
  poller and the other processes that call the CLI read `ids` only through the client function (AU-217); an id is
  not part of `next` or of a text line as a contract (z. 2). The text for people gives the label and the token.
- `code` and `next` (2026-11-19, Adrian, gate 5.1; `plan.md` D-045, D-046; replaces the `code` and `next` of the
  `spawn` line above): `code` is `null` on success and an upper-case identifier on failure, so the field has one
  type. `next` is a Limen command with concrete values (the branch, the group id; never a placeholder or prose), or
  `null` when nothing follows. Prose goes to the text line before the final line: a successful `spawn` says "End your
  turn; Limen wakes you when the job ends." there and ends with `"next":null`. Every non-empty `next` passes the
  shared parser and is not itself a usage error.
- Check: a scan: Limen's stdout is parsed only in the client function of the final JSON line; a test that every
  registry command ends with a valid JSON line (on success and on refusal); a test that the footer and `limen status`
  use the same function (T-15); for `ids` (D-022): a test of the client function that returns `ids.job` after
  `spawn`, a test that every command returns only the `ids` keys its registry entry declares, with values in the
  format of a job id, FNNN or Q-NNN, and a golden test of `spawn`'s final line; for `code` and `next` (D-045, D-046):
  a test that every `next` a command or a refusal writes is `null` or passes the shared parser without a usage error
  (R-089; the mixed forms of `jobs` in R-023), and a test that `code` is `null` exactly when `class` is `ok`.

### T-38 A refusal leaves no trace, by construction
- Rule: Every `change` command follows one shape. (1) A domain operation is `validate(): Plan | Refusal`, then
  `apply(plan)`; `validate` gets only a read interface of the state (no write methods), so the type gives the guarantee
  (z. 14); a refusal (exit code 1) and a usage error (exit code 2) arise only in `validate`. (2) `apply` repeats the
  conditions under the shared lock (A-018) and writes by compare-and-swap (A-019); a state that changed since
  `validate` ends the command before the first write with exit code 3. (3) Failures after the first write (exit codes
  3, 4, 5): a single effect is atomic (A-022); several effects are steps in the record, continued when the command
  runs again (the pattern of A-021). (4) The refusal tests of T-28 (1) use one shared state-snapshot function (git refs,
  the worktree list, the tree status, a digest of `.limen/` and `spec/`): a refusal leaves the snapshot identical;
  `test/s1-spawn.test.ts:37-62` is a special case of this.
- Check: a type test: `validate` has no access to write methods (a test file that tries to write in `validate` does not
  compile); every refusal test of T-28 (1) compares the snapshots before and after; a race test: a state change between
  `validate` and `apply` gives exit code 3 with no write; the rerun tests of T-28 (3) for commands with steps.

### T-39 The author's working history leaves the tree, with a pointer
- Rule: The author's `spec/` (865 files, 38 MB) leaves the tree in one ticket, with a pointer in the docs: "working
  history of the original author up to 3b5edd7: git history of this branch at that commit, and the upstream
  overment/limen" (z. 23). The content stays in git history and upstream; the `path:line` references of `audit.md` stay
  valid, because `check.mjs` resolves them at `rebuild-base`; the Limen repo is not a project run by Limen, so the
  author's tickets have no one to carry them out; 865 files of decisions that no longer bind are noise for search. The
  same rule applies to `templates/.history/` after stage 3. The ticket checks whether code or tests read the Limen
  repo's `spec/`; if they do, they move to synthetic fixtures. Revisit when: Adrian decides that Limen is developed by
  Limen (then a new `spec/` from scratch).
- Check: `npm run check` green after the removal; the T-30 comment scan finds no references to the removed tickets;
  `check.mjs` still resolves the references of `audit.md` at `rebuild-base`; the docs hold the pointer.

### T-40 Autonomy is kept: an owner touchpoint is a condition or a question, never a permission
- Rule: The rebuild adds no human gate. Every point where Limen needs Adrian is either a condition that code checks
  (G3, A-012, A-013) or a `limen ask` with options and a recommendation (T-05, T-15); no step asks him for a
  permission that code can decide (editing `docs/`, land, the push of `main`: gate 2 §2, A-006, A-012). `limen stats`
  counts owner touchpoints per ticket by kind (decision, request, escalation) and by cause.
- Check: a test that `limen stats` reports owner touchpoints per ticket by kind; a metric for `plan.md` →
  `## Measurement`: owner touchpoints per landed ticket, before and after (same-task method, gate 2 §2); a reviewer
  question for every ticket: "does this change add a step that waits for the owner without a `limen ask`?".

### T-41 One conversational session drives the whole workflow
- Rule: The owner talks to one coordinator session in his own language (T-13), and that session drives every stage
  through Limen commands (spawn, land, `ticket commit`, `ask`, `decide`); Adrian never has to run a Limen command for
  the normal flow of a ticket. His own commands are only the actions of the owner channel (gate 2 §2: `land --owner`,
  one more round, `abandon` of an escalation, `hold`).
- Check: a reviewer question for every ticket that adds a command: "can the coordinator run it, or is it an
  owner-channel action by design?"; the same-task run on the seat (gate 2 §2) records the owner's commands per ticket,
  target 0 outside owner-channel actions.

### T-42 A standing instruction from a plain description is `limen decide`; agents create no timers
- Rule: What Adrian values in `limen rule` (an instruction the coordinator creates from his plain description) is
  provided by `limen decide`. A-010 removes the command, not its functions: (1) its only use on the seat (2026-11-10,
  `claude-quota-reset`) is covered in code by A-016; (2) a time-bound instruction from Adrian's plain words is `limen
  decide --quote "<his words>" "<decision>" --scope project --until <date>` (A-034): delivered to the coordinator every
  turn, it expires by itself; unlike `limen rule` it needs Adrian's verified words and works in one project (which is
  why A-010 cut the version in which an agent set a rule for every coordinator); (3) standing rules for every project
  are package text (A-038) or a project's owner files, through the owner channel. No new mechanism for reminders or
  time-based automations: Adrian does not want them, so E-5 (Claude Code's scheduling tools are denied) does not
  matter. Security: a lasting timer that an agent creates with Bash bypasses A-025 and z. 16, so a hook refuses
  `crontab`, `at` and `systemd-run --on-calendar` in coordinator and job sessions (a mistake guard, z. 14), and `seat
  sweep` reports timers, crontabs and `at` jobs on the agents' account that Limen did not create, deleting nothing
  (as A-029).
- Check: a hook test for `crontab`, `at` and `systemd-run --on-calendar` (refused in both kinds of session); a test
  that `seat sweep` reports a foreign timer on a fixture and deletes nothing.

### T-43 No per-job resource budget for now
- Rule: Limen sets no CPU or memory budget per job scope now: `rejected`. The one case (a ticket that needed extra
  heavy processes, where the reviewer job started five at once instead of one at a time, so the other project's jobs
  could not run on the shared seat) may not come back after the rebuild: the role prompts were not reaching the
  model at all (A-086), Limen runs every `Check` itself at the tip (A-031 (3), (6)), and `maxJobs` holds (A-014).
  Revisit when: the measured peak CPU or memory of one job scope keeps the other project's job from starting or makes
  it fail, in at least two different tickets (the metric in `plan.md` → `## Measurement`; z. 38, z. 40); a return then
  uses systemd properties of the job scope (A-029) set from a root-owned seat file.
- Check: none for the rule itself; the signal is the `## Measurement` metric "peak CPU and memory per job scope, and the
  time two projects could not both run a job".
