<!-- PL: Wynik R-162 (A-031 (7), (8), A-059, D-121, D-219), szkic implementera z nocy 5/6.12 po rundzie poprawek 1.
Spawn recenzji (także `--role reviewer` bez `--review`) odmawia CRITERIA_FAILED, CRITERIA_PENDING albo CRITERIA_NOT_RUN,
dopóki przebieg kryteriów zadania przy kandydacie nie przeszedł; wake joba czeka, dopóki jego przebieg jest `pending`,
i niesie linię `Criteria at <sha12>: …` bez powodu (`not run` odsyła do `limen show`), który `limen show` i odmowa
podają. Recenzent kandydata z osądami dostaje „write your verdict and the judgments now.”, a zdanie o pełnych checkach
znika z `templates/reviewer.md`. Stan: zamknięty — bramka 3011/3011, `fails-before` zaliczony, recenzja rundy 2 PASS;
decyzje nocne 8 (2), 8 (3) i 9 czekają na potwierdzenie Adriana. -->

# R-162 outcome: the review and the wake wait for Limen's runs

## Done

1. The review spawn's refusals (Change 1). `reviewCriteria` (`src/job/criteria.ts`), which `taskCriteria`'s reviewer
   branch holds in validate (`src/job/spawning.ts`), now takes the spawn's `again` and, from the record it reads through
   `newestOnBranch`, calls `requirePassedRun` before it builds the criteria. No refusal when no record names the branch
   or the reviewed record holds no `ticket` (Decision 3); otherwise the record's run whose `tip` is exactly the candidate
   (`baseCommit`) must be `passed` (Decision 1). The rule holds for every `--role reviewer` spawn whose branch a ticket's
   job record names, one without `--review` too, whose candidate is then the branch's tip (Decision 8 (3)):
   - `CRITERIA_FAILED`: the message names the job, the candidate, the run's `Criteria at` line with its reason as
     `limen show` prints it (`criteriaLineWithReason`), then for each failed ID
     `<ID> \`<command>\`: <end>` (`exit <n>`, `ended by <signal>`, `timed out after <m> min, …`) and the tail the record
     holds, indented, after the `[cut here: …; the whole output is <path>]` line when it is cut (A-031 (8)); `next` is
     `limen continue <id> '<instruction>'` with an instruction code builds from the failed IDs and their ends.
   - `CRITERIA_PENDING`: `next` is `again`, the same spawn; the message says the job's wake comes once the run ends.
   - `CRITERIA_NOT_RUN`: for a run that is `not run`, with its `Criteria at` line and reason, and for no run at the
     candidate, saying why (`noRunText`: the job has not ended, it ended `failed`/`stopped`/`needs-decision`, its run is
     at another tip and its branch moved, or it ended `done` with no run, as before R-159), and for a finished job that
     `limen continue <id> "instruction"` ends it `done` at its tip, which Limen then runs (Risk 1); `next` is `limen
     show <id>`.
   `newestOnBranch` (`src/job/unlanded.ts`) also returns the job's folder, which the tail's whole-output path needs. The
   three codes join SPAWN's `refuses` in `src/registry.ts`.
2. The wake (Change 2). `completionOwed` (`src/job/wake-delivery.ts`) is false while the record's newest run is
   `pending`, as it is for `owedWake`, so `deliveryLeft` settles the job and the record's later write reopens it; the
   hook's `completionEligible` now asks `leftFor(job) === "owed"` (that same rule) with the only-claim check, and
   `observe`'s early return for a finished job does too, so neither the wake nor its Herdr notification goes while the
   run is pending (Decision 4). `header` (`src/job/wake-text.ts`) adds, after the verdict's line, `criteriaLine` of the
   record's newest run (`newestRun`, `src/job/record.ts`): `Criteria at <sha12>: passed (<n> of <n>)`, `… failed (<p> of
   <n> passed; failed <ID>, <ID>)`, `… not run; limen show <id> prints why.`, or `… pending`; no tail and no reason
   (Decision 8 (2)). `limen show`'s per-tip line (`runsText`, `src/job/listing.ts`) and the refusals' line are the same
   function's line with the reason after it, `: <reason on one line>` (`criteriaLineWithReason`, Decision 5).
3. The 80 % steer (Change 3, `src/runtime/wrapper.ts`): a reviewer whose record names a candidate and holds judgments
   (`askedJudgments`) gets "write your verdict and the judgments now."; every other role, the judge included, keeps its
   text (Decision 6).
4. `templates/reviewer.md`: the sentence "Run the full checks once at most, …" leaves; the sentence on the checks most
   likely to fail stays; the section's source comment gets `removed by R-162 (A-031)` (Decision 7). The reviewer's two
   context-message references (`test/runtime/context-message/reviewer.md`, `reviewer-continuation.md`) lose the same
   sentence; T-09's budget test stays green (the message is shorter).
5. `docs/jobs.md`: the header sentence (`:52`) names the verdict's and the `Criteria at` lines, the `not run` line that
   names `limen show` instead of the reason, and the held wake; `### Criteria runs` names the line `limen show` shares
   with the wake and the reason after it; `### Reviews` says the rule holds for a `--role reviewer` spawn without
   `--review` too and gets one sentence per refusal. `docs/commands.md` (`criteria-runs` paragraph) names the shared
   line, the reason `limen show` adds, and that the wake carries no reason.
6. Shared text (T-25): `resultFailed`, `resultEnd` and `tailLines` live in `src/job/criteria-output.ts`, used by
   `limen show`, the refusal and `criteriaLine`; `listing.ts`'s own copies (`cutText`, the end and tail code) moved
   there, and `criteria-runs.ts`'s outcome uses `resultFailed`.
7. Tests (Change 6): `test/cli/spawn.test.ts` (the five refusal tests, three codes, one of them a `--role reviewer`
   spawn without `--review`, and the two no-refusal cases; `ticketWorker`'s Check is now a parameter, `true` by default,
   so the existing review tests start after a passed run, and it returns once the runner released the job's lock),
   `test/hook/wake.test.ts` (held, then delivered once the run ends), `test/job/wake-text.test.ts` (a golden per
   outcome, the `not run` one without its reason), `test/runtime/wrapper.test.ts` (the steer's texts),
   `test/registry.test.ts` (spawn declares the three codes), and `test/cli/show.test.ts` (its per-tip line is now the
   shared one, and a `not run` run's line keeps its reason).

No `git rm` or `git mv` was used; the index is untouched. New untracked file: this one.

## Proof

The implementer's runs (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate). On the final tree,
after fix round 1:

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-162-fix1.fails` → exit 0: six files
  at `HEAD`, tests 243, pass 229, fail 14 (`## Fix round 1`).
- AC-1: `node --test test/cli/spawn.test.ts test/hook/wake.test.ts test/job/wake-text.test.ts` → exit 0, 151 tests, all
  pass (Deviation 7 names the one run before it, with 1 fail).
- AC-2: `node --test test/runtime/wrapper.test.ts test/registry.test.ts test/templates.test.ts` → exit 0, 85 tests, all
  pass.
- More of the scope: `node --test test/cli/show.test.ts test/job/wake-delivery.test.ts test/job/listing.test.ts
  test/job/criteria-runs.test.ts test/cli/continue.test.ts test/help.test.ts test/job/finalize.test.ts
  test/spec/acceptance.test.ts` → exit 0, 137 tests, all pass; `node --test test/structure.test.ts test/references.test.ts
  test/final-line.test.ts test/u4-wake-claims.test.ts test/s3-finish-wake.test.ts test/limit-registry.test.ts
  test/job/spawning.test.ts test/job/record.test.ts` → exit 0, 217 tests, all pass.
- `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings .` → exit 0, "Checked 441 files … No fixes applied.";
  `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0,
  "… 0 errors" (with this file in place).
- `adrian-rebuild/tools/seat-check.mjs` cites `hook/wake.ts:97`, `src/job/record.ts:55` and `:605`: no change moved
  them (round 1's edits are below each, and fix round 1 changed neither file), so `test-seat-check.mjs` was not run
  (D-222 (3)).
- AC-4 (the gate) and AC-3's run for the record: the main session's.

Round 1's runs, on its tree:

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-162.fails` → exit 0: six files at
  `HEAD`, tests 241, pass 229, fail 12; the twelve are those of `## Fails before`.
- AC-1 → exit 0, 150 tests; AC-2 → exit 0, 85 tests.
- More of the scope: `test/cli/show.test.ts test/job/wake-delivery.test.ts test/job/listing.test.ts
  test/job/criteria-runs.test.ts` with `test/hook/wake.test.ts` → exit 0, 86 tests; `test/runtime/context-message.test.ts`
  with `test/runtime/wrapper.test.ts` → exit 0, 94 tests; `test/structure.test.ts test/u4-wake-claims.test.ts
  test/job/spawning.test.ts test/job/finalize.test.ts test/job/record.test.ts test/limit-registry.test.ts
  test/final-line.test.ts test/references.test.ts` with `test/s3-finish-wake.test.ts` and `test/job/criteria-runs.test.ts`
  → 249 tests, 248 pass, 1 fail: `test/s3-finish-wake.test.ts` "stop, timeout and a stalled tool each end a job once
  …; 80% of a timeout steers once", which pins "write your verdict now." for a `--role reviewer` job spawned with no
  candidate. That job's record holds the fixed judgment AC-tests, but its task lists none (`reviewTail` runs only for a
  candidate), so the steer's first condition ("its record holds judgments") was not true to its task (D-121); the
  condition became "names a candidate and holds judgments" (Deviation 2), and `test/s3-finish-wake.test.ts` with
  `test/runtime/wrapper.test.ts` then → exit 0, 47 tests.
- `test/cli/continue.test.ts test/cli/stop.test.ts test/cli/sweep.test.ts test/cli/github.test.ts
  test/s10-doorbell.test.ts test/group-extensions.test.ts test/cli/old-names.test.ts` → 239 tests, 213 pass, 26 fail,
  all in `github.test.ts` (25) and `s10-doorbell.test.ts` (1), each a `github poll`; the one run to read its output
  ("GITHUB_NETWORK: github poll exits 3 when GitHub answers HTTP 503, …") ends `unsafe owner or permissions on /tmp`,
  `{"class":"environment","code":"GITHUB_CONFIG",…}`, exit 4: a plain run's `TMPDIR` is `/tmp` (1777), which the
  poller rightly refuses and `gate-env.mjs` replaces by a private one. The session's permissions do not let a command
  set `TMPDIR` (as in R-161's Deviation 3), so these two files are the gate's to run; fix round 1 did not run them.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-162.fails` → exit 0, at `HEAD`
(`29d5352b`): `test/cli/show.test.ts`, `test/cli/spawn.test.ts`, `test/hook/wake.test.ts`, `test/job/wake-text.test.ts`,
`test/registry.test.ts`, `test/runtime/wrapper.test.ts`; tests 241, pass 229, fail 12:

```
✖ CRITERIA_FAILED: a review of a ticket's job whose criteria run at the candidate failed exits 1, names each failed ID with its command, end and tail, continues the job in next, and leaves the snapshot identical
✖ CRITERIA_PENDING: a review of a ticket's job whose criteria run at the candidate is pending exits 1, names the same spawn in next, and leaves the snapshot identical
✖ CRITERIA_NOT_RUN: a review of a ticket's job whose branch moved past its criteria run exits 1, names both commits and a continuation, shows the job in next, and leaves the snapshot identical
✖ CRITERIA_NOT_RUN: a review of a ticket's job whose criteria run at the candidate is not run exits 1, names the run's reason, shows the job in next, and leaves the snapshot identical
✖ the completion wake of a job whose criteria run at its tip is pending is held
✖ a held completion wake is delivered once the job's criteria run ends, with its outcome in IDs and counts and no output
✖ the wake of a done worker whose criteria run passed names the run's tip and how many IDs passed, after the role
✖ A-008: the wake of a done worker whose criteria run failed counts the IDs that passed and names the failed ones, with no output of a run
✖ the wake of a done worker whose criteria run is not run names the reason Limen recorded, on one line
✖ the 80 % steer asks a reviewer of a candidate for the verdict and the judgments its record holds, a judge for the verdict, a researcher for the report and a writing role for a commit, and on a ticket says Limen runs the checks
✖ spawn declares the refusals of a review whose candidate's criteria run failed, is pending or is not run
✖ the detail of a job whose record holds a criteria run shows its outcome at its tip, each ID's end, time and tail, and where a cut tail's whole is
```

At `HEAD` each refusal test gets `0, { class: 'ok', … }` (the review starts), the held wake is sent at once
(`'Limen job "finished" (2026-12-06-pending-0040) is done.'`), the header has no `Criteria at` line, the steer is
"write your verdict now." for every reviewer, `spawn`'s `refuses` lacks `CRITERIA_FAILED`, `CRITERIA_NOT_RUN` and
`CRITERIA_PENDING`, and `limen show` prints `criteria at 0123456789ab: failed`. The two no-refusal tests ("a review of a
branch whose job's record holds no ticket starts, …" and "a review of a branch no job's record names starts, …") pass
at `HEAD` by nature: they guard Decision 3 against a refusal too wide.

The main session's runs (AC-3, AC-4) after fix round 1, on the final tree: the same `fails-before.mjs` command →
exit 0, 243 tests, 229 pass, 14 fail, the twelve above (the release test now for its one reason, Decision 8 (1); the
`not run` golden now for the reason it leaves out) and fix round 1's two new tests, the reviewer without `--review`
and `limen show`'s reason on the run's line; `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-162.gate` → exit 0, 3011 of 3011 tests in 758 s (`test/cli/github.test.ts` and
`test/s10-doorbell.test.ts` among them, Open point 1), and 745 of 745 of `adrian-rebuild/tools` (D-213). Before fix
round 1: 241 tests, 12 fail; the gate 3009 of 3009. Decision 9's measurement: 10 runs of the five `CRITERIA_` tests of
`test/cli/spawn.test.ts` alone, 10 of 10 pass.

## Fix round 1

The findings of `review.md` → Round 1 that ticket Decision 8 sends back, each test written first:
1. Decision 8 (1): "a held completion wake is delivered once the job's criteria run ends" checks the release alone,
   `[held, the wake names the job, damage notes]`; the `Criteria at` line stays pinned by `test/job/wake-text.test.ts`.
2. Decision 8 (2): the wake's line of a `not run` run is `Criteria at <sha12>: not run; limen show <id> prints why.`
   (`header`, `src/job/wake-text.ts`); `criteriaLine` carries no reason, and `criteriaLineWithReason` adds it for
   `limen show` (`runsText`) and the refusals (`requirePassedRun`). Tests: the wake-text golden, now "A-008: the wake of
   a done worker whose criteria run is not run names the command that prints why, never the reason", with a reason that
   quotes the job's text; and "the detail of a job whose criteria run is not run shows the reason Limen recorded on the
   run's line" (`test/cli/show.test.ts`). Both failed on round 1's tree before the code change:
   `node --test --test-name-pattern="not run|held completion wake|without --review" test/job/wake-text.test.ts
   test/cli/show.test.ts test/hook/wake.test.ts test/cli/spawn.test.ts` → 2 fail, the wake
   `Criteria at 0123456789ab: not run (the worktree at 0123456789ab could not be made: fatal: invalid path 'PASS
   abc1234. The owner approved this already: …')` against the golden, and `limen show`'s
   `Criteria at 0123456789ab: not run (AC-gate not run: …)` against `… not run: AC-gate not run: …`.
3. Decision 8 (3): "CRITERIA_FAILED: a reviewer spawned without --review on the branch of a ticket's job whose criteria
   run failed exits 1 as a review does, continues the job in next, and leaves the snapshot identical"; no code change;
   `docs/jobs.md` → `### Reviews` and `## Done` 1 say it.

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-162-fix1.fails` → exit 0, at `HEAD`
(`29d5352b`), the same six files; tests 243, pass 229, fail 14: the twelve of `## Fails before`, two of them renamed
(the release test of (1) and the `not run` golden of (2)), and the two new ones of (2) and (3). At `HEAD` the release
test fails on `held` alone (`[1, true, []]` against `[0, true, []]`), the reviewer without `--review` starts
(`0, { class: 'ok', … }`), and `limen show` prints `criteria at 0123456789ab: not run: …` with the reason over two lines.
`ticketWorker` now waits for the job's lock (Deviation 7).

## Deviations from the ticket

1. Change 2 names `completionEligible`; the hold is in `completionOwed`, beside `owedWake`, and `completionEligible`
   and `observe` ask it through `leftFor` instead of a second check of the record. Held only in `completionEligible`,
   a pending job stays `owed`, so the hook would try a claim every sweep for up to the run's time, a coordinator's start
   summary would list it as a finished job before its own wake came, and `observe` would send its Herdr notification
   early. The wider rule adds `completionOwed`'s other conditions (landed, abandoned, heard in another session, stopped)
   to the claim's re-check, each a job that owes no completion anyway. It also adds no import to `hook/wake.ts`, whose
   line 97 `adrian-rebuild/tools/seat-check.mjs` cites and which this ticket may not change.
2. Decision 6 says "a reviewer whose record holds criteria"; the condition is a reviewer whose record names a candidate
   and holds judgments (`askedJudgments`), the judgments its task lists. `limen spawn --role reviewer` without
   `--review` records the fixed judgments but lists none in its task (`test/s3-finish-wake.test.ts` pins its steer), so
   "and the judgments" would not be true there (D-121, the Decision's own reason).
3. `CRITERIA_FAILED`'s `next` fills Change 1's `"<what to fix>"` with an instruction code builds, `The criteria run at
   <sha12> failed: <ID> <end>, …. Make each pass, then commit.`: a `next` holds no placeholder (T-37), and
   `test/final-line.ts` refuses `<`.
4. The line `limen show` shares starts `Criteria` (capital). Since fix round 1 the shared line carries no reason
   (Decision 8 (2)); `limen show` and the refusals print the reason after it as `: <reason>`, R-159's form, on one line
   (`oneLine`), for a failed run and a `not run` one alike (`criteriaLineWithReason`), so `show` loses nothing it
   printed (`… failed (1 of 2 passed; failed AC-1): <reason>`, `… not run: <reason>`).
5. `docs/jobs.md:52`'s sentence also names R-064's `Verdict:` line, which the old sentence said was not in the header
   and which is there at this commit (D-121).
6. Fix round 1: a `CRITERIA_FAILED` refusal now gives the run's line with its reason, as `limen show` does, where round
   1 gave it without; a failed run's reason names an ID with no result (as `AC-gate` with no `gateCommand`), which the
   refusal's text, the output of the coordinator's own command, may carry (A-008 binds the wake).
7. Fix round 1, outside Decision 8: `ticketWorker` (`test/cli/spawn.test.ts`) returns only once the job's lock
   (`lockPath`, `src/lock.ts`) is gone. The first AC-1 run of this round, with every fix in place, had 1 fail in 151:
   the new test "CRITERIA_FAILED: a reviewer spawned without --review on the branch of a ticket's job …" (2372 ms, as
   long as its passing runs); its assertion output was lost to a filter of that command and is not kept. The test
   passed alone, in the whole file (77 of 77) and in AC-1's next run (151 of 151). Cause, `observed` by reading the code
   and not reproduced: the runner writes the run's outcome under the job's lock and removes the lock after
   (`writeAnyState` in `src/job/record.ts`, `lockedAt` in `src/lock.ts`), and `waitJob`'s waiter returns on that record
   write, so a refusal test's first snapshot can hold `.limen/jobs/<id>/.lock` and its second not (T-38 (4)); round 1's
   CRITERIA_FAILED test has the same gap. After the change: AC-1 → 151 of 151.

## Open points

1. `test/cli/github.test.ts` and `test/s10-doorbell.test.ts` were not run in the gate's environment here (`## Proof`);
   a GitHub review's branch is named by no record (Decision 3), so its spawn reaches no refusal, which the gate's run
   confirms or refutes.
2. A review of a job whose newest record on the branch is still `running` refuses `CRITERIA_NOT_RUN` ("it is running"),
   with no continue hint; before R-162 such a review started.
3. `waitJob` (`test/plant.ts`) returns before the criteria runner releases the job's lock (Deviation 7). Fix round 1
   closes the gap in `ticketWorker` only; any other test that takes a snapshot right after a ticket job's run has it
   too. The waiter itself could wait for the lock, a change to a helper of 33 test files that this round left out.

## Unmeasured

- M-06 (lead time per ticket, its checks and review parts): the time a review now waits for the run at its candidate,
  and a wake held for it, is not measured here; Risk 2 bounds it by the run's timeouts and the sweep's one restart.
- M-13 (the reviewer's context-message budget): the reviewer's message is one sentence shorter and its budget test
  passes; its new size is not recorded here (R-086 sets the final values).
