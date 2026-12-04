<!-- PL: Ticket R-064 (A-013 V1, A-031 (4) i (5), T-06, T-08, G4): Limen sam czyta werdykt recenzenta. Przy starcie
recenzji kopiuje do jej rekordu kryteria recenzowanego joba i dokłada stałe osądy, a przy przejściu recenzji do `done`
parsuje jej wynik (pierwsza linia `PASS <sha>`/`FAIL <sha>`, odpowiedź na każde ID, linie znalezisk) do pola `review`
rekordu; niezgodność daje brak werdyktu z powodem. Nagłówek wake i `limen show` pokazują werdykt, a ostatni akapit
`templates/reviewer.md` przestaje mówić, że harness go nie sprawdza. Stan: `ready` od 4.12 (`limen-rebuild-78`), po R-063. -->

# R-064 The review verdict and findings are parsed from the reviewer's result

## Problem

A review job's verdict is prose that no code reads (A-013): in exp2 a reviewer's result began `FAIL a4abf89…`, its job
ended `done`, and its wake said to land it. G4 V1 fixes the parse: at the end of a review job, code reads the result's
first line into a verdict field, and an unreadable or missing line is no verdict. A-031 (4) adds the reviewer's answer
per criterion ID (`<ID>: met | not met | unknown: <evidence>`, a missing ID counted `not met`, `unknown` blocking like
`not met`), A-031 (5) two fixed judgments Limen adds to every ticket, and T-08 the finding line
(`blocking|note · proven|observed|guessed · text · evidence`) with its check against the verdict: a FAIL needs at least
one `blocking proven` finding, a PASS may have none, `proven` needs evidence, and a mismatch is no verdict.

Facts at `ad0ab96` (by `git grep` and `sed -n`, D-161 (b)):
1. A job's result is the `handoff` text the model passes to Limen's Pi tool `finish`, written to `<job>/result`
   (`hook/finish.ts:40-44`); `src/job/result.ts` reads it (`resultLine`, `resultView`, `RESULT_SHOWN` 8,000).
2. Under the bridge, Pi's custom tools are served as MCP tools of the server `custom-tools`, and the bridge maps a
   call's arguments by renaming keys only for `read`, `write` and `edit`; every other key passes unchanged, so
   `handoff` reaches `finish` verbatim. From `adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz`,
   `package/src/skills.ts`: `export const MCP_SERVER_NAME = "custom-tools";`; `package/src/tool-mapping.ts`:
   `// Keys not listed here pass through unchanged, so additional Pi parameters work automatically.` and, in
   `mapToolArgs`, `for (const [key, value] of Object.entries(input)) { const piKey = renames?.[key] ?? key; if (!(piKey
   in result)) result[piKey] = value; }`, with `SDK_KEY_RENAMES` holding only `read`, `write` and `edit`.
3. A review spawn is `limen spawn --review --branch <candidate-branch>`, refused without `--branch`
   (`REVIEW_NEEDS_BRANCH`, `src/job/spawning.ts:756`); its role is `reviewer` (`src/job/spawning.ts:290`), its record's
   `branch` is the reviewed branch (`src/job/spawning.ts:453`), its `candidate` is that branch's tip at spawn
   (`src/job/spawning.ts:358`), and its task ends with `Candidate commit: <sha>.` (`src/job/spawning.ts:632`). A
   worker's branch is `limen/<id>`, and a `continue` works on its parent's branch.
4. No code reads a verdict: `git grep -n -i verdict -- src hook` finds only the steer texts of
   `src/runtime/wrapper.ts` and comments. `templates/reviewer.md:20` says "the harness does not gate it".
5. Every job's end passes `finalizeJob` (`src/job/finalize.ts:104`), whose one `transition` call (`:125`) sets the
   terminal state and, in its `set` (`:141`), the fields that change with it; a `done` that the read-only check turns
   into `failed` ends `failed` (`checkedEnd`).
6. The wake's header (`header`, `src/job/wake-text.ts:84`) gives the role, the failure, the commits, the steers never
   delivered and the result's first line (`:105`); R-051's note (`plan.md` → `## Tickets` notes, "R-159, R-064,
   R-069") gives R-064 the verdict line, with a golden. `limen show` prints the record's fields
   (`src/job/view.ts`, `put("candidate", …)` at `:92`).
7. R-063 (a dependency) gives the record `ticket`, `criteria` (each with `id`, `kind` `check` or `judgment`, `text`,
   and `timeoutMinutes` or `paths`) and `criteriaCommit`, copied at spawn for a task that names one ticket, again at
   `continue` (R-063 Decisions 4, 7, 13); the IDs are `AC-<n>`, `<n>` a positive integer (R-063 Decision 1). R-063
   Decision 8 left the fixed judgments and the carry-over of a `met` outside a scope to R-064.
8. The rebuild's own reviewer reply is checked by the same rules in `adrian-rebuild/tools/review-verdict.mjs`
   (`CRITERION = /^(AC-\d+): (met|not met|unknown): \S/`, `FINDING = /^(blocking|note) · (proven|observed|guessed) ·
   \S.* · \S.*$/`, PASS only with every criterion met and no blocking finding, FAIL only with a blocking finding, a
   blocking finding always proven): the precedent, not a module the product imports.

Rules: z. 2, z. 14, z. 34; T-06, T-08, T-29; G4 V1; A-013, A-031 (4) and (5).

## Change

1. A new parser `src/job/verdict.ts` (one function, pure): from the result's text, the candidate's sha and the asked
   criteria it returns the review (Decision 4) or no verdict with its reason (Decision 5).
2. The review spawn copies the asked criteria into the reviewer's record (Decisions 1–3) and lists them in its task
   (Decision 9).
3. `finalizeJob` parses a reviewer's result in the `set` of its transition to `done` and writes the record's `review`
   field in the same write (Decisions 6, 7).
4. The wake's header and `limen show` print the review (Decision 8).
5. `templates/reviewer.md`'s last paragraph becomes Decision 10's text, its section's `source` comment gains `A-013`
   and `A-031`, and the context-message golden of the reviewer follows it.
6. Tests first, each failing at `ad0ab96`: the parser's tests in a new `test/job/verdict.test.ts`, one per rule of
   Decisions 4 and 5 (T-29: one reason each); a test that the review spawn records the reviewed job's judgments and the
   fixed judgments, with `AC-docs` only for a diff that touches `docs/`; a test that a reviewer's `done` and its
   `review` field are one record write, and that a `failed` or `stopped` reviewer gets none; the wake's golden with
   each of the three verdict lines; `limen show`'s lines.

## Out of scope

- Land's use of the verdict (V2, V3: review required, PASS at exactly the tip, a FAIL never overridden): R-071.
- Rounds per ticket, the carry-over of a `met` outside a `[paths: …]` scope, and listing `unknown` apart in an
  escalation: R-069 (Decision 3).
- Running `Check` criteria: R-159. `limen stats`' counts of findings by label and weight: R-076.
- The task's fixed template (T-07): R-067, which absorbs Decision 9's block.
- GitHub review jobs: their records get the same field when they end `done`; what they post is unchanged.

## Acceptance

- AC-1: `node --test test/job/verdict.test.ts` → exit 0.
- AC-2: `node --test test/job/finalize.test.ts test/job/wake-text.test.ts test/cli/spawn.test.ts test/cli/show.test.ts
  test/templates.test.ts test/runtime/context-message.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-064.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-064.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): one parser reads the reply; every rule of Decisions 4 and 5 has a test that fails for that reason
  alone; the `review` field is written in the same transition as `done`; the asked criteria come from the reviewer's
  record, never from the worktree; `templates/reviewer.md`'s last paragraph is Decision 10's text word for word.

## Migration

None on disk: `review` is an optional field of the record, whose version stays 1 (R-063 fact 5). A reviewer record
from before this ticket has no `review`, which reads as no verdict; what land does with such a job is R-071's.

## Risk

- A reviewer whose reply drifts from the form gets no verdict, with its reason in the record and the wake; once R-071
  lands, land refuses and the coordinator spawns the review again (a round). Loud, never a silent PASS.
- The model's adherence to the form is not measurable here: step 6.3 on the seat (`unmeasured`).
- A ticket's criteria change on `main` after the review's spawn: the review answers what its record holds
  (Decision 1); `continue` and a new review take the new ones.

## Rollback

`git revert` of the R-064 commit. After a revert, a reviewer record this change wrote holds `review` and the criteria
`AC-tests` and `AC-docs`, which the older reader refuses as `BAD_DATA` (review round 1, note 2), as R-063's fields are;
the rollback of that format is the snapshot of `## Deployment` 0.1 (`## Stages` → conventions).

## Decisions

Settled by the main session under D-183 and D-186 on 2026-12-04 (`limen-rebuild-78`), from the sources above and the
facts gathered by `limen-rebuild-77`; each is Adrian's to overturn.

- Decision 1 (the asked criteria's source): at the review spawn, Limen reads the record of the reviewed job (the last
  created record, not a reviewer's, whose `branch` is the review's `--branch`) and copies its `criteria` and
  `criteriaCommit` into the reviewer's record; a branch with no such record, or one with no criteria (a job from
  before a0.6.0, a task with no ticket), gives the fixed judgments alone. The parse uses the reviewer's own record.
  R-063's copy for a `Ticket:` pointer is not made for a reviewer. Why: the review answers what the worker was held to,
  fixed when the review starts; a read at the review's end would see a `continue` made while it ran. Rejected: the
  review task's own `Ticket:` pointer (the coordinator's prose decides then whether anything is asked).
- Decision 2 (the IDs asked): the `judgment` criteria of the copy and the fixed judgments. `check` criteria are R-159's
  runs (T-06: "every `Judgment` ID has an answer"); the copy keeps them for `limen show`, unasked.
- Decision 3 (the fixed judgments, A-031 (5)): `AC-tests`, always: "No existing test was removed or weakened unless the
  ticket requires it."; `AC-docs`, when `git diff --name-only <base> <candidate>` (the reviewed job's `base`) names a
  path under `docs/`: "The `docs/` changes describe what the ticket requires; no requirement was weakened or removed to
  fit the code unless the ticket requires it." A ticket's IDs are `AC-<n>` (fact 7), so neither can collide. `AC-docs`
  is recorded with `paths: ["docs/"]`, `AC-tests` with none (judged every time); the carry-over of a `met` is R-069's,
  which knows the previous review of a ticket: this changes R-063 Decision 8 and D-217's note for R-064 (by the main
  session in `plan.md`).
- Decision 4 (the reply's lines; any other line is free text):
  - line 1: `PASS <sha>` or `FAIL <sha>`, where `<sha>` is 7 to 40 lowercase hex characters;
  - an answer: a line `<ID>: met: <evidence>`, `<ID>: not met: <evidence>` or `<ID>: unknown: <evidence>` for an asked
    ID, evidence non-empty; a line in that form for an ID not asked is ignored;
  - a finding: a line that starts with `blocking · ` or `note · `, in the form `<weight> · <certainty> · <text> ·
    <evidence>`, certainty `proven`, `observed` or `guessed`, text and evidence non-empty.
- Decision 5 (no verdict, each with its reason in the record): line 1 not in its form; a sha that is not a prefix of
  the candidate; two answers for one ID; a line that starts as a finding and breaks its form (it may hide a blocking
  one); a blocking finding that is not `proven`; a PASS with an asked ID unanswered, `not met` or `unknown`, or with a
  blocking finding; a FAIL with no blocking finding. The first rule that applies gives the reason.
- Decision 6 (when): in `finalizeJob`'s `set`, when a reviewer's transition ends in `done`, from `<job>/result`; no
  result file is "no result". A reviewer that ends `failed` or `stopped` gets no `review` field. One record write, so a
  reader that sees `done` sees the review.
- Decision 7 (the field): `review: { verdict: "PASS" | "FAIL" | null, sha, reason, answers: [{ id, answer, evidence }],
  findings: [{ weight, certainty, text, evidence }] }`, `reason` null with a verdict, `verdict` and `sha` null without.
- Decision 8 (the lines): the wake's header gains, after the role line, `Verdict: PASS <sha>` or `Verdict: FAIL <sha>
  (<n> blocking)` with the first 12 characters of the sha, or `Verdict: none (<reason>)`; `limen show` prints that line,
  one line per answer (`<ID>: <answer>`) and `Findings: <b> blocking, <n> notes`. Golden tests for each.
- Decision 9 (the task): the review task gains, after `Candidate commit: <sha>.`, the asked criteria, one line each
  `<ID>: <text>`, under the line `Answer each criterion on a line of its own: <ID>: met | not met | unknown: <evidence>.`
  No block when nothing is asked (never: `AC-tests` is always asked).
- Decision 10 (`templates/reviewer.md:20`, the whole paragraph): "The first line of the final message is `PASS <sha>` or
  `FAIL <sha>`, one word and the candidate's sha with nothing before it: no heading, no bold, no label. Then answer
  each criterion the task lists on a line of its own, `<ID>: met | not met | unknown: <evidence>`, and give each finding
  on a line of its own, `blocking|note · proven|observed|guessed · <finding> · <evidence>`. Limen reads the verdict from
  these lines and records none when they disagree: a PASS needs every criterion met and no blocking finding, a FAIL at
  least one blocking finding, and a blocking finding is always proven. The coordinator files the whole message verbatim
  as `review-<n>.md`. After these lines, give the checks you could not run, then every check you ran with its real
  result."
- Decision 11 (2026-12-04, settled by the main session under D-183 on the implementer's `BLOCKED`, as R-149 Decision 2
  settled the same conflict; Adrian may overturn it): Decision 10's paragraph (765 bytes against the old 642) takes the
  reviewer's context message to 2,231 of its 2,202 ≈tokens (T-09's budget test, every module on). The budgets stay
  (T-09; D-142 V-5 (a): no headroom until R-086; gate 2 §5 #4), and the paragraph is, word for word, the implementer's
  648-byte text, which keeps every rule the parser checks: "The first line of the final message is `PASS <sha>` or
  `FAIL <sha>`, the candidate's sha with nothing before it. Then answer each criterion the task lists on its own line,
  `<ID>: met | not met | unknown: <evidence>`, and give each finding on its own line, `blocking|note ·
  proven|observed|guessed · <finding> · <evidence>`. Limen records no verdict when these lines disagree: a PASS needs
  every criterion met and no blocking finding, a FAIL a blocking finding, and a blocking finding is proven. The
  coordinator files the message verbatim as `review-<n>.md`. Last, give the checks you could not run, then every check
  you ran with its real result." AC-6's "Decision 10's text" means this text. Rejected: raising the budget (against
  T-09 and D-142, as R-149 rejected it); cutting another reviewer sentence (a role-text choice outside `## Change`).
- Decision 12 (2026-12-04, the implementer's readings of its `BLOCKED` reply, accepted by the main session under D-183):
  (1) the reviewer's record takes the reviewed job's `ticket` with `criteria` and `criteriaCommit`; (2) for a reviewer,
  neither `copiedCriteria` nor `SEVERAL_TICKETS` applies to the task's own `Ticket:` pointer, `TICKET_NOT_AT_BASE`
  stays; (3) the reviewed job is the newest non-review record on the branch in its repository, by the ordering of
  `src/job/unlanded.ts` exported as one function; validate holds it, so a `continue` before apply ends the spawn in
  `STATE_CHANGED`; `AC-docs` from the paths changed between that job's `base` and the candidate; with no reviewed job
  only `AC-tests`; (4) a review spawned with `--task-file` also gets the candidate line and Decision 9's block after its
  bytes; (5) the result is read through the one read rule with a bound of 64 KiB, and a missing, refused or oversized
  file is no verdict with its reason; (6) no reason or wake line quotes the reviewer's text (A-008, z. 15); (7) a
  continued reviewer has no `candidate`, so its `done` is no verdict with that reason; carrying the candidate into a
  continuation is R-069's or R-071's; (8) the record validator accepts `AC-tests` and `AC-docs` only in a reviewer's
  record, their IDs, texts and paths beside `CRITERION_ID` in `src/spec/acceptance.ts`.
