<!-- PL: Wynik R-183 (A-035, A-073; D-236 (1), D-238 (4), D-242 (3)), szkic implementera z 8.12. Zadanie naprawy i
ponownej recenzji ma sekcję `## Prior findings` z `main:<ścieżka>` pliku, który Limen złożył na `main` dla najnowszej
recenzji z werdyktem na tej gałęzi; niezłożona recenzja odmawia spawnu (FINDINGS_NOT_FILED, `next` `limen seat sweep`
albo null z powodem), a ścieżka, której HEAD `main` nie ma, też (FINDINGS_NOT_ON_MAIN). `limen continue` joba
piszącego po złożonym FAIL dostaje linię `Prior findings: main:<ścieżka>` przed instrukcją, `--seam` workera ticketu z
`planned/` jest sprawdzany w commicie startu, a krok 6 podręcznika i `reviewer.md` przestają podawać ścieżkę ręcznie.
Stan: zamknięty 8.12: bramka 3482/3482 (narzędzia 800/800), `fails-before.mjs` 8 z 192 na HEAD, recenzja PASS w rundzie 1 (uwagi w otwartych punktach i w notatkach R-185). -->

# R-183 outcome: Repair and re-review tasks name the filed findings

Drafted by the implementer on 2026-12-08 under D-161 (a): the tests of the ticket's scope and of the files whose code
the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-6), the `fails-before.mjs` run (AC-5)
and the review are the main session's. `ticket.md` → Decisions (1)–(3) are followed as written; the points that needed
an engineering choice are under Deviations.

## Done

1. **One reader (Change 2, T-25 (1)).** New `src/job/prior-findings.ts`: `branchReview` finds the ticket's newest
   reviewer record with a verdict whose candidate is on the branch (the record's `branch`, in the repository its `repo`
   names), live or archived, through `ticketJobRecords` (src/job/rounds.ts) and `newestReview`, which
   `src/job/carry-over.ts` now exports instead of keeping a second copy (T-25 (2)). `filedOnMain(filing)` is the one
   form of a filed review's reference, `main:<path>`; land's `REVIEW_FAILED` (`src/job/land-conditions.ts`) and
   continue's `REVIEW_GIVEN` (`src/job/continuation.ts`) now build their text from it, with the same words as before.
2. **The section and the refusals (Change 2, Decisions (1), (2)).** `priorFindings` gives a spawn of a ticket's
   worker or reviewer on a branch (the one the worker takes over, `--branch` or the ticket's candidate, or the one the
   reviewer reviews) the filed review's `main:<path>`, or none when no review with a verdict names the branch (a first
   worker, a first review). A pending filing refuses with `FINDINGS_NOT_FILED`, `next` `limen seat sweep`, its last
   failed try's reason in the message when it has one; a `not filed` one with the same code, its reason and a null
   `next`; a filed path that `refs/heads/main` of the review's repository does not hold with `FINDINGS_NOT_ON_MAIN`,
   null `next` (A-073). `src/job/spawning.ts`: `spawnFindings` reads it in validate under `view.hold`, so a review that
   ends or is filed before apply ends the spawn in `STATE_CHANGED` (T-38 (2)); `ticketTask` adds `## Prior findings` +
   the reference after the ticket's sections and a worker's `## Criteria`, before the seam and the lead (and a
   reviewer's candidate block). `src/registry.ts`: `spawn` declares both codes.
3. **The continuation's line (Change 3).** `continuationTask` in `src/job/continuation.ts`: a continuation of a
   ticket's writing job whose branch's newest review with a verdict is a filed FAIL gets the task
   `Prior findings: main:<path>`, a blank line, then the coordinator's instruction (`findingsLine`), held in validate;
   after a PASS, with no such review, or after a FAIL that is not filed, the instruction alone. A reviewer's continuation
   and the seat sweep's resume after the subscription limit get no line.
4. **`--seam` at the job's real base (Change 2, Decision (3), R-182 review note 3).** `seamSection` checks the seam of a
   worker whose planned ticket its start moves against the start's commit as validate can know it (`startHolds`): the
   base with the ticket's folder moved from `planned/` to `active/`, so a path in the folder under `active/` holds when
   the same path under `planned/` does, a path under `planned/` is refused, a folder above `active/FNNN-*` holds, and a
   folder above `planned/FNNN-*` holds while another file keeps it. `NO_SEAM`'s message names the base and the move.
5. **The texts (Change 4, T-09).** `templates/manual.md` step 6 drops "a job's branch does not hold it, so a task names
   it as `main:<path>`" and both hand-written notes; it says Limen names the filed review in the task of the repair and
   of a re-review, so a `--note` adds no findings path, probe list, verdict word or hash. `templates/reviewer.md:18`: "A
   re-review whose task holds `## Prior findings` is limited by the findings file it names". The coordinator's
   reference message went from 25,489 to 25,347 bytes, the reviewer's from 8,621 to 8,615 (budgets unchanged); the three
   references were rewritten with `node --test test/rewrite-references.ts` (115/115 pass) and read in `git diff`.
6. **Docs (Change 5).** `docs/jobs.md`: "How a job gets its ticket" (the section, the seam at the start's commit, the
   continuation's line), "Filing" (where the path comes from, both refusals), "Continue a finished job" and the command
   list; `docs/commands.md` "By the ticket's number" (the section, both refusals, the seam).
7. **Tests.** `test/job/spawning.test.ts`: the golden tasks of a repair and a re-review after a filed FAIL (the existing
   golden tasks of a first worker and a first review hold no section). `test/cli/spawn.test.ts`: `FINDINGS_NOT_FILED`
   (pending, `not filed`) and `FINDINGS_NOT_ON_MAIN`, each for a repair and a re-review with the snapshot compared; a
   planned ticket's seam under `active/` starts, under `planned/` refuses with `NO_SEAM`. `test/cli/continue.test.ts`:
   the line after a filed FAIL, the instruction alone after a filed PASS. `test/runtime/context-message.test.ts`: the
   coordinator's message holds no `main:<path>`, `Prior findings:` or "Fix the blocking findings in"; the budget test
   stays.

## Proof

After the change, from the repository root on 2026-12-08, after the last source edit:

- `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/job/spawning.ts src/job/continuation.ts src/job/prior-findings.ts
  src/job/carry-over.ts src/job/land-conditions.ts src/registry.ts test/job/spawning.test.ts test/cli/spawn.test.ts
  test/cli/continue.test.ts test/runtime/context-message.test.ts` → exit 0, 10 files (AC-7's six among them);
  `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors"; `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0.
- AC-1: `node --test --test-timeout=180000 test/job/spawning.test.ts` → exit 0; 16 tests, 16 pass, 0 fail.
- AC-2: `node --test --test-timeout=180000 test/cli/spawn.test.ts` → exit 0; 117 tests, 117 pass, 0 fail.
- AC-3: `node --test --test-timeout=180000 test/cli/continue.test.ts` → exit 0; 59 tests, 59 pass, 0 fail.
- AC-4: `node --test --test-timeout=180000 test/runtime/context-message.test.ts` → exit 0; 56 tests, 56 pass, 0 fail.
- `node --test --test-concurrency=2 --test-timeout=180000 test/references.test.ts test/structure.test.ts
  test/templates.test.ts test/registry.test.ts test/help.test.ts test/job/land-conditions.test.ts
  test/job/continuation.test.ts test/job/rounds.test.ts` (comment, structure, template and registry scans, and the
  unit tests of the touched land and continue code) → exit 0; 187 tests, 187 pass, 0 fail.
- Of files whose code the change touches: `test/cli/land-refusals.test.ts` (`REVIEW_FAILED` through `filedOnMain`) →
  39/39 and `test/cli/sweep.test.ts` (the quota resume, which takes no line) → 65/65, after the last edit;
  `test/s1-spawn.test.ts test/job/filing.test.ts` → 25/25 before the last edit (a comment of
  `src/job/land-conditions.ts`); `node --test test/rewrite-references.ts` → 115/115 before that and before a redundant
  empty-path check left `startHolds` (`seamSection` keeps it).

AC-5 (`fails-before.mjs`) and AC-6 (the gate) are the main session's runs (D-161 (a)).

## Fails before

AC-5, the main session's run on 2026-12-08: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-183.fails test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts`
→ exit 0 ("test/job/spawning.test.ts, test/cli/spawn.test.ts, test/cli/continue.test.ts fail at HEAD (exit 1)"); at
`f44bf694` with the new tests, 192 tests, 184 pass, 8 fail, these:

- A-035: a re-review's task holds ## Prior findings with main:<path> of the branch's filed review, after its ticket's
  sections and before its lead and candidate
- A-035: a repair's task holds ## Prior findings with main:<path> of the filed review of the branch it takes over,
  after its criteria and before its lead
- FINDINGS_NOT_FILED: a repair or a re-review of a branch whose newest review is not filed exits 1 with the reason and
  a null next, and leaves the snapshot identical
- FINDINGS_NOT_FILED: a repair or a re-review of a branch whose newest review's filing is pending exits 1, names the
  review and the sweep in next, and leaves the snapshot identical
- FINDINGS_NOT_ON_MAIN: a repair or a re-review of a branch whose filed review main's HEAD does not hold exits 1, names
  the path, and leaves the snapshot identical
- NO_SEAM: a worker of a planned ticket whose --seam names the ticket under planned/, which its start moves away, exits
  1 and leaves the snapshot identical
- a continuation of a ticket's worker after a filed FAIL of its branch has the Prior findings line with main:<path>
  before the coordinator's instruction
- a worker of a planned ticket whose --seam names the ticket's folder under active/, where its start moves it, starts
  with that seam in its task

The implementer's earlier run at R-182's commit (`f44bf694`) with the new tests and no source change, from the
repository root, which also covered the context message's test:

`node --test --test-concurrency=4 --test-timeout=180000 --test-name-pattern="Prior findings|FINDINGS_NOT|planned ticket
whose --seam|names no findings path" test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts
test/runtime/context-message.test.ts` → exit 1; 9 tests, 0 pass, 9 fail, each for the expected reason:

- `test/job/spawning.test.ts`, both A-035 golden tasks: the repair's and the re-review's task has no
  `## Prior findings` / `main:spec/features/active/F002-sections/review-1.md` section (`- '## Prior findings\n' +`
  missing before the lead).
- `test/cli/spawn.test.ts`, the two `FINDINGS_NOT_FILED` tests and `FINDINGS_NOT_ON_MAIN`: the repair spawn exits 0
  (`class: 'ok'`, it takes the branch over), so the re-review after it exits 1 with `NO_CANDIDATE`; neither exits 1 with
  the expected code.
- `test/cli/spawn.test.ts`, the planned ticket's seam: under `active/` the spawn refuses, `spawn --seam
  "spec/features/active/F012-demo-start" names no file or folder at the job's base commit …` (`NO_SEAM`); under
  `planned/` it starts a job (exit 0) where `NO_SEAM` (exit 1) is expected.
- `test/cli/continue.test.ts`, the filed FAIL: the task is `'say next\n'`, expected `'Prior findings:
  main:spec/features/active/F001-demo/review-1.md\n\nsay next\n'`. The filed PASS test was not in that run; it expects the
  instruction alone, which R-182's code gives every continuation, so it is not one that fails before (observed).
- `test/runtime/context-message.test.ts`: the coordinator's message holds `main:<path>`, `Prior findings:` and
  `Fix the blocking findings in`.

## Deviations

1. **`src/job/carry-over.ts` changes, a file outside `## Change`:** `newestReview` is exported (and its comment names
   the second reader), so the prior findings read the ticket's newest review with a verdict through the function
   R-177 wrote, not a copy (T-25 (2)).
2. **A record with a verdict and no filing** (a review whose record holds no round, as before R-069, which Limen never
   files) refuses as `not filed` does (`FINDINGS_NOT_FILED`, null `next`, "its record holds no filing …"): D-242 (3)'s
   "a filing that is not `filed` refuses the spawn" read literally; leaving the section out would give the job a task
   without the findings of a review that gave a verdict.
3. **"Whose candidate is on that branch"** is read as the reviewer record's `branch`, the branch of its candidate (as
   land reads "the newest review on the branch"), in the same repository; an archived review record that names no
   branch, as the carry-over tests' fixtures, is no review of the branch.
4. **A repair's prior findings come from any verdict**, PASS included, as D-242 (3) says "with a verdict"; the
   continuation's line comes only after a FAIL, as its `ticket.md` line says. A PASS filing that is still pending
   therefore also holds back a repair or a re-review of that branch until it is filed.
5. **The continuation reads no `main`:** it names a filed FAIL's path without A-073's check and refuses nothing, since
   Change 3 and D-242 (3) give it only the line; a path that left `main` reaches its task as it is.
6. **The seam at the start's commit** is computed from the base and the move, since the start's commit exists only in
   apply; the board, which the start also writes, is read at the base (see Open points).

## Open points

1. **A `not filed` review blocks its branch for good.** Decision (2) refuses with a null `next`; no Limen command files
   a `not filed` review again (`limen file-review` files only a pending one), so a re-review of that branch never starts
   and its work can land only after `limen abandon` and a new worker on a new branch. `limen continue` of the writing job
   still starts (with the instruction alone). If that is not wanted, a later ticket could let `file-review` retry a `not
   filed` filing, or let the refusal's `next` name it. So `ticket.md` → `## Risk` ("the wait is bounded by R-070's
   runner") holds for a pending filing only (review round 1, note 1).
2. **The seam check ignores the board.** A seam `spec/build.md` in a project whose base has no board is refused, though
   the start's commit writes one; no other path differs between the computed tree and the start's commit.
3. **REVIEW_FAILED's `next` still writes the path in its instruction** ("Fix the blocking findings in main:<path>, then
   commit."), and that continuation now also gets the `Prior findings:` line, so its task names the file twice. The
   instruction is fact 4's, outside this ticket's Change; R-185, which rewrites land's condition texts next, takes it
   (its `ticket.md` → Decisions (4); review round 1, note 3; D-092).
4. **`templates/worker.md:9`** says "read the ticket, the findings file if there is one"; the worker now finds it under
   `## Prior findings` as `main:<path>`, which it reads with `git show`. The sentence is outside Change 4 and still
   true; a ticket that reads the worker's text (T-09) can name the section.
5. **The reason of a verdict with no filing** (review round 1, note 2, guessed): "Limen files only a review whose record
   holds a round" would misname the cause for a reviewer record that holds a round but was written before R-070's
   filing existed; the refusal itself stays right, since no filing exists. Such records predate a0.7.0's deployment.
6. **A ticket folder moved to `active/` by hand** (review round 1, note 4; `MovePlan.byHand`): `startHolds` builds the
   start's tree from the base's `planned/` contents, while the start commit takes the folder as the checkout holds it,
   so a seam inside a file only the checkout holds is refused; the refusal names the base, and a spawn without that
   seam starts.

## Unmeasured

- Whether code-named findings change repairs and re-reviews (rounds per ticket, same-task pass^k): `unmeasured`, M-11
  and M-05.
- The task as the job's model sees it under the bridge: `unmeasured`, M-02.
- The coordinator's and the reviewer's context message size on the seat: `unmeasured` there, M-01; the budget test
  (M-13) passes here.
