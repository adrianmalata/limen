<!-- PL: Wynik R-157 (T-34 (2), D-214, D-215, D-224), szkic implementera z nocy 5/6.12. `limen ticket new --survey`
pisze w `## Acceptance` dwa kryteria przez `criterionLine` (`AC-1` Check `test -s spec/features/*/FNNN-*/notes.md`,
`AC-2` Judgment), a `next` sukcesu to `limen ticket commit FNNN`; runner R-159 nie uruchamia bramki, gdy zmiana gałęzi
joba od bazy scalenia z `main` dotyka tylko `spec/` (Decyzja (6)), i zapisuje powód `AC-gate not run: the change touches
only spec/`; bez bazy scalenia bramka biegnie. Teksty (rejestr specs, worker, manual, old-names) mówią „survey ticket”
i `notes.md`. Stan: zamknięty — bramka 3023/3023, `fails-before` zaliczony, recenzja rundy 1 PASS; punkt otwarty 1
rozstrzyga Decyzja (6), decyzja nocna do potwierdzenia Adriana. -->

# R-157 outcome: `limen ticket new --survey` writes a survey ticket's criteria

## Done

1. The switch (Change 1). `src/registry.ts`, entry `ticket new`: a `Flag` `survey` with no `value`, beside `--touches`,
   with the ticket's `about` word for word (85 characters, final with R-085). `src/commands/ticket.ts` passes
   `values.has("survey")` to the domain. The usage line is `limen ticket new "what becomes true" [--touches <ids>]
   [--survey]`; `docs/commands.md`'s generated public section follows (one line), checked equal by the A-084 test of
   `test/help.test.ts`.
2. The criteria (Change 2). `src/spec/ticket-folders.ts`: `newTicket` takes `survey`; with it, the text written from the
   template (the project's own `_template/ticket.md` first, else the package's) gets its first `## Acceptance` section
   replaced by two items, each `- ` and `criterionLine` of a `Criterion` (`surveyCriteria`, `withCriteria`):
   ``- AC-1 Check: `test -s spec/features/*/FNNN-*/notes.md` `` and `- AC-2 Judgment: The notes answer the ticket's
   questions.`. Every other section stays as the template has it. A template with no `## Acceptance` gets the section at
   its end. No marker of the kind is written. The success (`newTicketSuccess`) keeps the path as its first text line and
   `ids.ticket`; with `--survey` a second text line says `write the survey's questions in its Outcome, then limen ticket
   commit FNNN`, and `next` is `limen ticket commit FNNN` (built by `limenCommand`, so it passes the shared parser;
   Deviation 2).
3. The runner (Change 3, read by Decision (6)). `src/job/criteria-runs.ts`: `gateOf` takes the run's plan;
   `touchesOnlySpec` reads the branch's change, what land merges: `mergeBase(<the job's repository>, run.tip,
   refs/heads/main)`, then `changedPaths(<the job's repository>, <merge base>, run.tip)` (`git diff --name-only -z
   --no-renames`); when it names at least one path and every path starts with `spec/`, the gate does not run and the
   run's reason is `AC-gate not run: the change touches only spec/`, pushed to the same `reasons` list as a missing
   `gateCommand`'s, so `outcomeOf` makes the run `not run` (or `failed` when a Check failed), as for a project with no
   gate command. The record's `base` is no longer read, so a continuation's change is its whole branch's, not the
   commits since its parent's tip. An empty change runs the gate as before (Decision (4)), and so does a tip with no
   merge base git gives: no `main`, no shared history, or a failure of git (Decision (6)). `src/project/git.ts` gets
   `mergeBase(cwd, left, right)`, beside `isAncestor`: `git merge-base`, undefined for any non-zero exit (the module's
   form of `branchTip` and `firstParent`). A diff git cannot list after a merge base was read stays a typed failure
   that `gateOf` records as the gate's reason, as it does a limits file that cannot be read. The ticket's Checks run as
   before.
4. Texts (Change 4):
   - `templates/registers/specs.md`: `:7` gets "; a survey ticket's Outcome holds its questions instead"; `:11` "the
     worker's `notes.md` in the ticket's folder"; `:20` "`notes.md` lists seams, …"; and `:17` "the worker's
     `notes.md`" (Deviation 3). The source comment adds `T-34`.
   - `templates/worker.md:20`: "a survey wants its map written to `notes.md` in the ticket's folder"; `:22`: "to
     `notes.md` in the ticket's folder". The section's source comment adds `D-215`.
   - `templates/manual.md` → Own work: the marker loses `removed by R-157 (T-34)`; the T-34 (2) sentence names `limen
     ticket new --survey`; the sentence on survey notes is the ticket's word for word ("When a survey ticket's job fails
     its run for want of `notes.md`, give it `limen continue <id>` to write them, since its Check reads them on the job's
     tip.").
   - `src/old-names.ts:386` and `test/cli/old-names.test.ts:81`: "a survey job" → "a survey ticket".
   - The six context-message references that hold these texts (`test/runtime/context-message/`
     `owner-facing-coordinator.md`, `worker.md`, `worker-picture.md`, `worker-continuation.md`, `keeper.md`,
     `keeper-continuation.md`) were rewritten by `node --test test/rewrite-references.ts` (99 tests, all pass), and their
     diff read: only the edited sentences differ. T-09's budget tests stay green: the references grew by 146 bytes (the
     coordinator's), 38 (the worker's) and 76 (the keeper's).
5. Docs (Deviation 4): `docs/jobs.md` → Criteria runs says the gate does not run when the branch's change, from the
   merge base of the tip and `main` to the tip, is only under `spec/`, that a continuation adding notes to a code branch
   still runs it, and that with no merge base it runs; `docs/setup.md` (`gateCommand`) says "unless the job's branch
   changed only files under `spec/` since it left `main`"; `docs/commands.md` → Tickets and the board names `--survey`,
   its two criteria and its `next`.
6. Tests (Change 5), written first:
   - `test/cli/ticket.test.ts`: the two lines and the unchanged headings; `ticket commit` passes the ticket once its
     Outcome holds questions (Deviation 1), with the criteria as written; `--touches` combines; a project's template with
     no `## Acceptance`; the success's text and `next`; the Check run by `sh -c` in a worktree at `HEAD` fails with no
     `notes.md` (exit 1), with an empty one (1) and with one written but not committed (1), passes once committed in
     `planned/` (0) and after `limen ticket start` moved the folder to `active/` (0).
   - `test/job/criteria-runs.test.ts`: a `spec/`-only branch runs the Check, no gate, and records `not run` with the
     reason; a branch with `notes.md` and one path outside `spec/` runs `AC-gate`; a job that changed nothing runs
     `AC-gate`; for Decision (6), a continuation whose own commit adds only `notes.md` to a branch that changed
     `src.txt` runs `AC-gate` (`passed`); the continuation of a survey whose parent's run failed for want of `notes.md`
     commits them and runs no gate (`not run`, the reason); a job whose repository's `main` was renamed while it held,
     with a `spec/`-only change, runs `AC-gate`. The job's change is a commit the test makes in the job's worktree while
     the fake engine holds at a `block` (`commitAndRelease`), since the fake's `commit` also writes a file at the
     worktree's root.
   - `test/help.test.ts`: the usage line of the general help.

## Proof

The implementer's runs (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate), on the final tree,
after the change of Decision (6):

- AC-1: `node --test test/cli/ticket.test.ts test/job/criteria-runs.test.ts test/cli/old-names.test.ts
  test/registry.test.ts test/help.test.ts test/templates.test.ts test/runtime/context-message.test.ts` → exit 0, tests
  227, pass 227, fail 0.
- `node --test test/job/criteria-runs.test.ts` → exit 0, tests 12, pass 12, fail 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-157.fails` → exit 0
  (`## Fails before`).
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 441 files … No fixes applied."; `npx biome check
  --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0, "… 0 errors".
- AC-5: `git grep -n -e 'a survey job' -e 'such as survey notes, is coordinator work' -- src/old-names.ts
  templates/manual.md` → exit 1, no line (the first run's; Decision (6) changes neither file).
- `npx tsc --noEmit` → exit 0, no output.
- More of the scope: `node --test test/structure.test.ts test/cli/continue.test.ts test/spec/acceptance.test.ts
  test/spec/ticket-rules.test.ts test/cli/show.test.ts test/job/criteria.test.ts test/references.test.ts
  test/parser.test.ts test/cli/spawn.test.ts test/cli/sweep.test.ts test/hook/wake.test.ts test/job/finalize.test.ts
  test/job/wake-text.test.ts test/job/record.test.ts test/cli/migrate.test.ts test/project/limits.test.ts
  test/project/git.test.ts` → exit 0, tests 591, pass 591.
- `adrian-rebuild/tools/seat-check.mjs` cites no line of a file this ticket changes, `src/project/git.ts` included, so
  `test-seat-check.mjs` was not run (D-222 (3)).
- AC-3 (the gate) and AC-6 (judgment): the main session's.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-157.fails` → exit 0, at `HEAD`
(`5a2ddb77`), rerun after the change of Decision (6): `test/cli/old-names.test.ts`, `test/cli/ticket.test.ts`,
`test/help.test.ts`, `test/job/criteria-runs.test.ts` fail (exit 1); tests 124, pass 108, fail 16:

```
✖ T-34: ticket new --survey writes the Check of the ticket's notes.md and the Judgment on its answers as its ## Acceptance
✖ ticket commit passes a ticket from ticket new --survey whose Outcome holds the questions, its template's Scope and Out of scope removed, with the criteria as Limen wrote them
✖ ticket new --survey --touches writes the places in the front matter and the survey's criteria as its ## Acceptance
✖ ticket new --survey with a project's own template that has no ## Acceptance writes the survey's criteria in one at its end
✖ ticket new --survey names limen ticket commit with the ticket's number in next, after its path and a line on the Outcome's questions
✖ the Check of ticket new --survey fails until a commit adds a non-empty notes.md to the ticket's folder, then passes in planned/ and after ticket start moved it to active/
✖ a run of a job whose branch touches only spec/ runs each Check and no gate, and records not run with the reason AC-gate not run: the change touches only spec/
✖ a run of a continuation that commits the notes its survey parent's run failed for runs each Check and no gate, since the branch touches only spec/
✖ T-19: limen --help outside every project prints the general help of Change 4, each module [off], and ends with the success line
✖ T-19: limen --help in a project whose limits file switches the group module on marks it [on] and every other module [off]
✖ T-19: limen --help in a project whose checkout switches the group module on while its published copy does not marks every module [off]
✖ T-19: limen --help in a project with no published copy marks every module [off], though its checkout switches one on, and exits 0
✖ spawn --role scout refuses with the removal line and leaves no job, worktree or branch
✖ continue refuses a job whose record names the role scout, and leaves .limen/ unchanged
✖ resolvePreamble throws the removal line of the role scout although the project holds .agents/limen/scout.md
✖ resolvePreamble throws the removal line of the role scout in a project without .agents/limen/scout.md
```

At `HEAD` every `ticket new --survey` exits 2, `BAD_ARGUMENT`, `limen ticket new: unknown flag --survey`; each
`spec/`-only run, the survey continuation's included, is `passed` with reason `null` and results `[["AC-1", 0],
["AC-gate", 0]]`; the help's line lacks `[--survey]`; the scout refusal says "a survey job". Four tests pass at `HEAD` by
nature, since `HEAD` always runs the gate: "a run of a job whose branch touches spec/ and one path outside it …" and "a
run of a job that changed nothing …" guard the skip against a rule too wide (Decision (4)); "a run of a continuation
whose own commit touches only spec/, on a branch that changed a path outside spec/, …" and "a run of a job whose
repository has no main …" guard it against the record's `base` and an unreadable merge base (Decision (6)).

Those two fail against the first draft's runner, which read `record.base` (the working tree before the change of
Decision (6)), for the expected reason, the gate skipped: `node --test --test-name-pattern="continuation whose own
commit|survey parent|has no main|branch touches|changed nothing" test/job/criteria-runs.test.ts` → exit 1, tests 6,
pass 4, fail 2:

```
✖ a run of a continuation whose own commit touches only spec/, on a branch that changed a path outside spec/, runs the gate as AC-gate after the Checks
✖ a run of a job whose repository has no main runs the gate as AC-gate after the Checks, though its change touches only spec/
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ 'not run', 'AC-gate not run: the change touches only spec/', [ [Array] ] ],
    expected: [ 'passed', null, [ [Array], [Array] ] ],
```

(the same assertion for both); after the change the whole file passes (`## Proof`: tests 12, pass 12).

The main session's runs (AC-2, AC-3) on the final tree: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-157.fails` → exit 0, four files at `HEAD` `5a2ddb77`, 124 tests, 108 pass, 16 fail;
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-157.gate` → exit 0, 3023 of 3023 tests in
775 s, and 745 of 745 of `adrian-rebuild/tools` (D-213).

## Deviations from the ticket

1. Change 2 says "The ticket at once passes `limen ticket check`". Its `## Acceptance` does: no `ticket.acceptance-*`
   problem. The whole ticket does not, as no ticket fresh from `ticket new` does since R-155: T-22's item count refuses
   the template's `## Scope` and `## Out of scope`, which hold one placeholder item each (bounds 3–6 and 2–4,
   `src/limit-registry.ts`). Change 2 replaces `## Acceptance` alone, so the coordinator writes or removes those sections
   as for any ticket, and `ticket commit`'s refusal names them with their fixes. The test of "`ticket check` passes them"
   is therefore `ticket commit` (which runs the check of one ticket) on the ticket with its Outcome's questions written
   and the two placeholder sections removed, as `newTypedTicket` does for a plain ticket.
2. Change 2's "its `next` is `write the survey's questions in its Outcome, then limen ticket commit FNNN`": T-37 (D-045,
   D-046) makes `next` a Limen command that passes the shared parser and puts prose on the text line, and Decision (3)
   says "the success `next` names `limen ticket commit FNNN`". So `next` is `limen ticket commit FNNN`, and the ticket's
   words stand as the second text line, after the path.
3. `templates/registers/specs.md:17` ("they belong in the worker's notes file") also names `notes.md`, which Change 4
   does not list: Decision (4) makes the worker's notes file and the survey's one file, `notes.md` (T-18, one name), and
   `:11` and `:20` already say it.
4. Docs beyond the generated section: `docs/jobs.md` (Criteria runs), `docs/setup.md` (`gateCommand`) and the prose of
   `docs/commands.md` (Tickets and the board), since the runner's and `ticket new`'s documented behaviour changed.
5. The generated section of `docs/commands.md` was edited by hand, one line, since the session's permissions denied
   the write of a temporary script that calls `docsSections`; the A-084 staleness test compares it with the generator's
   text and passes.
6. `src/project/git.ts`, which Change 3 does not name, gets `mergeBase`: Decision (6) reads a merge base, and the git
   module holds the repository's git calls (the main session's instruction for this run).

## Open points

1. The base of a continuation: answered by Decision (6) (2026-12-06, a night default for Adrian to confirm, D-054 (2)
   (b)). The first draft read `record.base`, so a continuation that added only a `spec/` file to a branch that changed
   code skipped the gate and its review spawn would refuse `CRITERIA_NOT_RUN`; the runner now reads the branch's change
   from the merge base of the tip and `main` (Done 3), proven by the continuation test (`## Fails before`). R-071's land
   condition reads the same change (Decision (6), its note).
2. R-071 (land) reads the reason `AC-gate not run: the change touches only spec/` (`ONLY_SPEC` in
   `src/job/criteria-runs.ts`); it lives in the runner alone now (T-25 (2)), and moves to a shared module when land needs
   it.
3. The success's second line and `next` are listed for Adrian at gate 5.6 (with R-085). After that line, `ticket commit`
   still refuses until the template's `## Scope` and `## Out of scope` are written or removed (Deviation 1); the words
   could say so.
4. In a workspace, a job's repository is a nested one, whose own `spec/` and own `main` the rule reads (with no `main`
   there, the gate runs); the survey's Check there points at no folder (inventory open point 7, allowed).
5. For T-01's reviewer: Decision (6) runs the gate when git gives no merge base for any reason, a failure of git
   included, so such a failure leaves no line of its own; the run is then the gate's, never a skip, so no change escapes
   the gate. A diff that fails after a merge base was read is still recorded as the gate's reason (`not run`), as in the
   first draft. Review round 1's note 1 names it; rejected there with the reason in `review.md`.
6. Review round 1's note 3: line 3 of `test/cli/ticket.test.ts`'s header comment is 167 characters against the file's
   120; the next change of that header reflows it.
7. Review round 1's note 4: `refs/heads/main` is now a local constant in `src/job/criteria-runs.ts` and
   `src/project/main-move.ts` and a literal in `src/project/project-wake.ts`; the next ticket that reads `main`'s ref
   gives it one exported name (T-25).

## Unmeasured

- unmeasured, M-06: the lead time of a survey ticket, whose run no longer waits for the project's gate (Limen's own
  about 580 s, D-213).
- unmeasured, M-05: the coordinator's use of survey tickets instead of inline searches and waits (T-34).
- M-13: measured here by T-09's budget test, green for every role.
