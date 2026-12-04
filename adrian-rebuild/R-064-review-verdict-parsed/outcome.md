<!-- PL: Wynik R-064 (dzień 4.12, szkic implementera). Limen sam czyta odpowiedź recenzenta: jeden parser
`src/job/verdict.ts` (pierwsza linia `PASS <sha>`/`FAIL <sha>`, odpowiedzi na pytane ID, linie znalezisk), wynik trafia do
pola `review` rekordu w tym samym przejściu, w którym recenzja kończy się `done`. Spawn recenzji kopiuje kryteria
recenzowanego joba (najnowszy rekord nie-recenzji na tej gałęzi) i dokłada `AC-tests` oraz `AC-docs` dla diffu w `docs/`,
a zadanie recenzji je wypisuje; nagłówek wake i `limen show` pokazują werdykt. Ostatni akapit `templates/reviewer.md` to
tekst Decyzji 11 (648 bajtów, budżet T-09 recenzenta 2202 z 2202 ≈tokenów). Stan: szkic po testach zakresu, `tsc`,
`check.mjs` i Biome (D-161 (a)). Sesja główna: bramka 2777/2777 i narzędzia 689/689, `fails-before` exit 0 (20 z 179
pada na HEAD), recenzja PASS w rundzie 1. Stan: zamknięty. -->

# R-064 outcome: the review verdict and findings are parsed from the reviewer's result

## What was done

1. The parser (Change 1, Decisions 4, 5 and 7): new `src/job/verdict.ts`, one pure function,
   `reviewVerdict(result, candidate, asked)`. `result` is the reply's text, or `{ missing }` with the reason its reader
   gives. It returns a `Review`: `verdict` `PASS` or `FAIL` with the `sha` that line 1 names and `reason` null, or
   `verdict` and `sha` null with the `reason`. Either way the answers and findings that are in their form are kept, in
   the reply's order.
   - Line 1 must match `^(PASS|FAIL) [0-9a-f]{7,40}$` after trailing blanks are trimmed. An answer is
     `<ID>: met|not met|unknown: <evidence>` for an asked ID, with non-empty evidence. A line in that form for an ID
     not asked is free text, and so is a bare answer, which leaves its ID unanswered. A finding is any line that starts
     with `blocking · ` or `note · `, in the form `<weight> · <certainty> · <text> · <evidence>`; the text runs to the
     last separator.
   - The reasons, in Decision 5's order; the first one that applies wins:
     - `line 1 is not PASS <sha> or FAIL <sha>`;
     - `the record names no candidate to compare the sha of line 1 with` (Decision 12 (7));
     - `the sha of line 1 is not a prefix of the candidate <candidate>`;
     - `<ID> is answered twice, on lines <a> and <b>`;
     - `line <n> starts as a finding and breaks its form`;
     - `the blocking finding on line <n> is <certainty>, not proven`;
     - `PASS with <ID> unanswered|not met|unknown`;
     - `PASS with the blocking finding on line <n>`;
     - `FAIL with no blocking finding`.
   - No reason quotes the reply (Decision 12 (6)). A reason holds only Limen's words, the asked IDs (from the record),
     line numbers and the candidate.
   - The module also exports the vocabularies (`ANSWERS`, `WEIGHTS`, `CERTAINTIES`) and the two line forms
     (`ANSWER_FORM`, `FINDING_FORM`). The record's validator, the review's task and the template test read these, so
     no second copy of the form exists.
2. The fixed judgments and the asked criteria (Decisions 2, 3, 12 (8)): `src/spec/acceptance.ts` gains `TESTS_JUDGMENT`
   (`AC-tests`, no scope), `DOCS_JUDGMENT` (`AC-docs`, `paths: ["docs/"]`), `FIXED_IDS`, and
   `askedJudgments(criteria)`, which returns the judgments of a record's criteria. A Check is Limen's to run (R-159).
3. The record (`src/job/record.ts`, Decision 7):
   - It gains the optional field `review` with its validator. A verdict comes with a sha and a null reason; no verdict
     comes with a null sha and a reason, so a review holding both, or neither, is `BAD_DATA`.
   - `RECORD_VERSION` stays 1 (D-079).
   - The criterion validator takes `AC-tests` and `AC-docs` only in a record whose `role` is `reviewer`; anywhere else
     they are `BAD_DATA` naming `criteria.<n>.id`.
4. The review spawn (Change 2, Decisions 1–3, 9, 12 (1)–(4)):
   - New `reviewCriteria` (`src/job/criteria.ts`) finds the reviewed job through `newestOnBranch`, a new export of
     `src/job/unlanded.ts` built on its existing `projectJobs` ordering (the later start, then the later id), with
     reviews left out. The repository is keyed by `--repo`, as there.
   - It copies that job's `ticket`, `criteria` and `criteriaCommit`, each when the job holds it, and adds `AC-tests`.
     It adds `AC-docs` when `changedPaths(repository, <reviewed base>, <candidate>)` names a path under `docs/`. With
     no reviewed job only `AC-tests` is added.
   - Spawn's `taskCriteria` keeps `TICKET_NOT_AT_BASE` for every role. For a reviewer it skips `taskTicket`
     (`SEVERAL_TICKETS`) and `copiedCriteria`, and holds the result of `reviewCriteria` with the reviewed job's id
     (`view.hold("the reviewed job of branch <branch>")`). A newer job on the branch between validate and apply
     therefore ends the spawn in `STATE_CHANGED` before its first write.
   - `jobTaskBody` appends the review's tail: `Candidate commit: <sha>.`, a blank line,
     `Answer each criterion on a line of its own: <ID>: met | not met | unknown: <evidence>.`, then one `<ID>: <text>`
     line per asked judgment. A `--task-file` review gets the same tail after its bytes, after a blank line (Decision
     12 (4)).
   - `createJob`'s `criteria` takes the new `RecordedCriteria` type, in which the ticket and the commit are optional.
5. The end (Change 3, Decision 6, 12 (5)):
   - `finalizeJob`'s `set` adds `review: endedReview(jobDir, current)` when the checked end is `done` and the record's
     role is `reviewer`. The review is therefore written in the one terminal transition, and the `terminal` claim
     holds it.
   - `endedReview` reads the result through `verdictSource`, new in `src/job/result.ts`: the one read rule
     (`jobFolderFileStart`, never through a link), whole up to `VERDICT_READ` = 65,536 bytes. A missing file is
     `no result`. A file the rule refuses is `the result is not readable: <the BAD_DATA message>`. A larger file is
     `the result holds <n> bytes, more than the 65,536 Limen reads for a verdict`.
   - The asked IDs and the candidate come from the reviewer's own record, as the transition finds it.
   - A `failed` or `stopped` reviewer, a read-only violation included, and every other role get no `review`.
6. The lines (Change 4, Decision 8):
   - `verdictLine` (`src/job/wake-text.ts`) gives `Verdict: PASS <sha12>`, `Verdict: FAIL <sha12> (<b> blocking)` or
     `Verdict: none (<reason>)`.
   - The wake's header puts it right after the role line when the record holds a review.
   - `limen show`'s detail (`src/job/listing.ts` through a pipe, `src/job/view.ts` in a terminal) gains a `review`
     block: the verdict line, one `<ID>: <answer>` per recorded answer, and `Findings: <b> blocking, <n> notes` (`note`
     for one).
7. Texts (Change 5, Decision 11):
   - `templates/reviewer.md`'s last paragraph is Decision 11's text, 648 bytes, word for word. Its section's source
     comment gains `A-013, A-031`.
   - The three references that hold the changed texts were rewritten with `node --test test/rewrite-references.ts`, one
     line each, read in `git diff`: `reviewer.md`, `reviewer-continuation.md` and `owner-facing-coordinator.md` (see
     Deviation 1 for the last).

## Proof

- AC-4, the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-064.gate` → exit 0:
  product tests 2777, pass 2777 (714.2 s), the tools' 689 of 689.
- AC-3: `## Fails before`. Review: PASS in round 1 (`review.md`).

The implementer's runs (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test test/job/verdict.test.ts` → exit 0, 18 tests, 18 pass.
- AC-2's files and the other test files that run a module this change touches, after the last change of `src/` and
  `test/`, with the suite's flags: `node --test --test-concurrency=4 --test-timeout=180000` over 43 files → exit 1,
  1038 tests, 1013 pass, 25 fail (406 s).
  - The files were the AC-1 and AC-2 files and these:
    - `test/job/`: `record`, `spawning`, `creation`, `read-only`, `statistics`, `steer-delivery`;
    - `test/`: `structure`, `references`, `registry`, `group-extensions`, `s1-spawn`, `s3-finish-wake`, `s8-groups`,
      `operation`, `s6-keeper`;
    - `test/spec/acceptance`;
    - `test/cli/`: `continue`, `github`, `land`, `stats`, `stop`, `old-names`, `old-hosted`, `migrate`, `status`,
      `abandon`, `keeper`;
    - `test/hook/`: `wake`, `steering`;
    - `test/runtime/`: `pruning`, `queue-diagnosis`, `roles`, `wrapper`;
    - `test/integrations/github-poller`;
    - `test/project/`: `leftovers`, `routes`.
  - Every failure was in `test/cli/github.test.ts`, all from one cause: the run had no private `TMPDIR`, so the test's
    App key lay under `/tmp` (mode 1777). The poller refuses that by design (`privatePath`,
    `src/integrations/github-poller.ts:250`): the poll exits 4 with `GITHUB_CONFIG` and `unsafe owner or permissions
    on /tmp`, and the `github work` test fails at its poll (`4 !== 0`). `adrian-rebuild/tools/gate-env.mjs` gives the
    gate a private `TMPDIR` for exactly this reason.
  - That one file was then run in the gate's environment (`gateEnv` of `gate-env.mjs`, `TMPDIR` in the user's cache
    folder): exit 0, 81 tests, 81 pass (91 s). This is not a run again for a green result (D-029): the cause is
    deterministic and named, and `limen github work` runs the spawn this change touches.
  - The other 42 files: 957 tests, 957 pass.
- `node --test test/rewrite-references.ts` → 99 tests, 99 pass; it rewrote three references, one line each.
- The T-09 budgets, measured with the budget test's own reading (UTF-8 bytes / 4, every module on) in a scratch test
  outside the repository: the reviewer goes from 8,801 to 8,807 bytes, 2,200 to 2,202 of 2,202 ≈tokens. The
  coordinator goes from 39,442 to 39,438 bytes, 9,861 to 9,860 of 11,832.
- `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings .` → exit 0, "Checked 405 files … No fixes applied."; `npx biome check
  --error-on-warnings adrian-rebuild` → exit 0, "Checked 38 files … No fixes applied."; `node adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 613 files; ticket folders: 134; changes: 127 entries; 0 errors" (with this file in place).
- AC-3 (`fails-before.mjs`) and AC-4 (the gate) are the main session's runs.

## Fails before

AC-3, the main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-064.fails` →
exit 0: the 8 new and changed test files at `677a881c` (`test/cli/show`, `test/cli/spawn`, `test/job/finalize`,
`test/job/record`, `test/job/spawning`, `test/job/wake-text`, `test/templates`, `test/job/verdict`), tests 179, pass 159,
fail 20, every failure a new or changed test of this ticket; no `WRAPPER_NOT_READY`.

The implementer ran the new and changed tests on the source as at `HEAD` (`677a881c`), before any change of `src/` or
`templates/`:

- `node --test test/job/verdict.test.ts` and `node --test test/templates.test.ts`: each file fails at load with
  `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/job/verdict.ts'`.
- `node --test --test-name-pattern='fixed judgments|AC-tests|optional review|verdict and a reason'
  test/job/record.test.ts`: 4 run, 3 failing. The record refused `criteria.1.id: expected a criterion ID, AC- and a
  positive integer, got "AC-tests"`, and refused the field `review` as unknown (`review: expected one of the fields
  version, …, criteria or criteriaCommit`). Passing: the guard "BAD_DATA: a worker's record whose criteria hold
  AC-tests …", by design, since at `HEAD` every record refuses the ID (Deviation 3).
- `node --test --test-name-pattern='review' test/job/wake-text.test.ts`: 4 run, 3 failing (the three verdict goldens:
  `BAD_DATA` on the field `review`). Passing: the existing review golden, renamed for a record that holds no review.
- `node --test --test-name-pattern='review' test/job/finalize.test.ts`: 7 run, the 3 new ones failing, each on
  `criteria.2.id: expected a criterion ID, AC- and a positive integer, got "AC-tests"`. The 4 existing reviewer tests
  pass.
- `node --test --test-name-pattern='done review' test/cli/show.test.ts`: 1 run, 1 failing (no `review:` block).
- `node --test --test-name-pattern='review spawn|review of a branch no|review.s task|--task-file gets|names two
  tickets, one|finishes PASS' test/cli/spawn.test.ts`: 8 run, the 7 new ones failing, and the existing MAX_JOBS review
  test passing:
  - the record held no criteria (`actual: [ undefined, undefined, undefined ]`, `actual: undefined`);
  - the task ended at `Candidate commit: <sha>.`;
  - the task file's review held only `say reviewed`;
  - the review naming two tickets was refused with `SEVERAL_TICKETS`;
  - the finished review recorded no `review`.
- `node --test --test-name-pattern='gains a newer job' test/job/spawning.test.ts`: 1 run, 1 failing, `Missing expected
  rejection`: the review started.
- The three rewritten references of `test/runtime/context-message.test.ts` and `test/cli/continue.test.ts` hold the new
  texts, so they fail at `HEAD`; the main session's `fails-before.mjs` run shows it.

## Deviations from the ticket

1. `templates/manual.md:95` (coordinator manual) said "the reviewer's task ends with `Candidate commit: <sha>.`". The
   criteria block now follows that line, so the sentence would be false. It now says "the reviewer's task holds
   `Candidate commit: <sha>.`": a 4-byte cut, and the owner-facing coordinator's reference changed with it. `## Change`
   does not name the manual.
2. Tests outside AC-2's files:
   - `test/job/record.test.ts`: the fixed IDs read in a reviewer's record and are refused in a worker's; the review
     reads with and without a verdict; a review with both is `BAD_DATA`.
   - `test/job/spawning.test.ts`: `STATE_CHANGED` when the branch gains a newer job between validate and apply
     (Decision 12 (3)).
   - In `test/cli/spawn.test.ts`, one end-to-end test: a fake reviewer that finishes `PASS <sha12>` with its answer
     ends `done` with the verdict in its record.
3. Two tests pass at `HEAD` by design, against Change 6's "each failing at `ad0ab96`":
   - "BAD_DATA: a worker's record whose criteria hold AC-tests …" is the guard of Decision 12 (8)'s "only in a
     reviewer's record".
   - The existing review golden of `test/job/wake-text.test.ts` was renamed ("… whose record holds no review …") and
     its comment updated. It still shows that a record from before this ticket gets no verdict line.
4. Decision 8's `Findings: <b> blocking, <n> notes` says `1 note` for one note.
5. `limen show` prints the review block in the detail only, as R-063 Decision 12's criteria block is printed. `limen
   status` rows show none.

## Open points

1. A continued reviewer has no `candidate` (Decision 12 (7)), so its `done` records `the record names no candidate to
   compare the sha of line 1 with`. This applies to a `limen continue` and to the sweep's resume after the subscription
   limit. Carrying the candidate and the criteria into such a continuation is R-069's or R-071's. Until then, the
   continuation's criteria are R-063's copy of the ticket the reviewer's record names, with no fixed judgments.
2. `docs/` does not describe the `review` field, the review task's tail or the `review` block of `limen show`, since
   `## Change` names no docs. R-081 writes the docs from the final code, or the main session places a note.
3. A reviewed job's `base` that Git no longer holds makes the review spawn end `CHECK_FAILED` (exit 4), since
   `changedPaths` runs `git diff` in the validate. A base is an ancestor of its branch, so this needs a rewritten branch.
4. The reviewed job is taken from `.limen/jobs/` only, not from the archive. A job archived before its branch's review
   gives the fixed judgments alone.
5. `verdictSource` turns a missing file and a `BAD_DATA` refusal into a reason. Any other failure to read the result
   (for example `EACCES` or `EIO`) throws inside the terminal transition's `set` (T-01's main path). Corrected by the
   review (round 1, note 1): the job still ends, since the wrapper's catch finalizes it `failed`, kind `internal`
   (`src/runtime/wrapper.ts:429-436`), and the reaper `failed`, kind `reaped`, neither reading the result (`endedReview`
   runs only for `done`); the first attempt's `prepare` has already logged `done: …`, so the log shows `done` and then
   `failed`. Not seen: the job writes the file itself, on the same account.
6. The record's validator keeps its own sha pattern (`REVIEW_SHA`, `src/job/record.ts`) beside `verdict.ts`'s first-line
   form (review round 1, note 7; T-25): one module could hold both; no ticket rewrites that part, so it stays an open
   point here.

## Unmeasured

- The model's adherence to the reply's form on the seat: deployment step 6.3. `plan.md` → `## Measurement` has no M-NN
  for it.
- The reviewer's and the coordinator's fixed context change (What was done, item 7; Proof): `unmeasured` here as M-01
  and M-13, which the main session measures when it closes the stage.
