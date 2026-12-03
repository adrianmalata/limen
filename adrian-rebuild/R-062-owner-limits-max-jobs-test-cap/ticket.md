<!-- PL: Ticket R-062 po podziale D-210 (A-014, T-11, T-03): ustawienia właściciela w `limits.json`. `maxJobs`
(wymagane, bez cichej wartości domyślnej) liczy każdy niezakończony job projektu; spawn, continue, keeper, joby GitHub,
start grupy i wznowienie po limicie odmawiają lub czekają ponad limit. `testLineCap` (liczba linii i ścieżka) zastępuje
zdanie w `spec/vision.md`. Pominięte wpisy pliku widzi koordynator. Raport `limen migrate` nazywa brakujące `maxJobs`
i limit z vision. Trasy (`routes.json`) i `limen init` przeszły do R-152 i R-153. Stan: napisany 3.12 przez
`limen-rebuild-74` z inwentarza `evidence/inventories/R-062.md`; zrobiony w nocy 3–4.12 (Decyzje 8–9: poprawki po
rundach 1 i 2 recenzji, runda 3 bez zmian), zamknięty. -->

# R-062 Owner limits in `limits.json`: `maxJobs` and `testLineCap`

## Problem

Sources (quoted from `evidence/inventories/R-062.md` §0, read-only inventory at effort `high`, `3cb3e0a`):
- A-014 (high), Decision: "fix — `maxJobs` in `.agents/limen/limits.json`, default 1; counts every running job in the
  project, any role; a spawn over the limit refuses and names the job holding the slot; a group start refuses when
  teams > `maxJobs`. Remove the contradicting lines … `limen init` asks for `maxJobs`, the module switches, the round
  limit, the routes and the project gate command; without a terminal it requires explicit flags." Direction: "Hosted
  jobs, reviews and keepers count toward it".
- T-11: `testLineCap` "(with a path pattern) in `limits.json`, an owner file; unset by default, asked by `limen init`.
  When set, it is a land condition, and the refusal states the excess. Parsing `vision.md` for numbers goes". Check: "a
  land test with the cap set (refusal) and unset (pass); a script that forbids reading numbers from `vision.md`".
- T-03: settings "come only from the owner files of the published copy (`limits.json`, `routes.json`) and from
  root-owned seat files; an environment variable never overrides them"; "A setting that `limen init` asks for and that
  has no value makes the command refuse, naming the file and the field; there is no silent default." Code constants only
  for mechanics Adrian does not configure.
- T-27 (2): `limits.json` goes through the boundary module; a typed error names file, field, expectation.
- Gate 2 §5 #6: "`maxJobs` default 1, configurable at `limen init`"; AU-237: "`maxJobs` default 1".
- Notes under `## Tickets`: R-137 review round 3 note 1 (D-092): the cap reads the copy's `spec/vision.md` through
  `readOptional`, "which catches every error, so a vision that exists but cannot be read switches the cap off without a
  word; `testLineCap` in `limits.json` replaces that read and its failure is `LIMITS_UNREADABLE`"; R-052 OP 1: "an
  ignored `handoffPercent` (say 150) falls back to 30 with no notice in the coordinator's session … the notice belongs to
  the reader of the file's ignored entries, which R-062 rewrites"; R-010: Limen's own cap is gone, the projects'
  `testLineCap` "is a different setting, built by R-062".
- D-210 (this split, settled by the session under D-183): routes (`routes.json`, A-030, A-059) are R-152; `limen init`
  asking for the settings is R-153; R-062 brings the two limits and the notice, so R-153's questions have fields to
  write.

Facts at `3cb3e0a` (inventory §1, §2, §5, spot-checked by the main session):
1. `src/project/limits.ts` reads only the published copy's `.agents/limen/limits.json` (`limitsFile`, `promptRoot`);
   `limitsOf(text)` (pure, shared with `limen migrate`'s drift report, `src/project/owner-drift.ts`) validates
   `prepare`, `toolStall`, `wakeGrace`, `toolCalls`, `handoffPercent` and `modules` with `eachField`; an invalid or
   unknown entry, or a text that is not a JSON object, is ignored with a typed `BadData`; no file sets nothing; a read
   failure is `LIMITS_UNREADABLE` (exit 4). Each caller keeps its own fallback (`prepare` 5 min, `toolStall` 3 min,
   `wakeGrace` 15 min, `handoffPercent` 30, `toolCalls` `MAX_TOOL_CALLS`).
2. The ignored entries reach only a job's log, once per spawn (`src/runtime/job-setup.ts:23-33`); not `limen status`,
   not the coordinator.
3. No `maxJobs` exists. Spawn prints only "note: N jobs already running; starting another" (`noteRunningJobs`,
   `src/job/spawning.ts:600-616`, counting records whose scope `holdsProcesses`). The plan's checks read state through
   a `StateView` and re-check at apply (`view.hold`); `checkMemberSlot` (`:403-420`) is the precedent of a slot check.
   Job states: `starting`, `running`, and the terminal `done`, `failed`, `stopped` (`src/job/record.ts:55-57`).
4. Paths that start a job: `limen spawn` (worker, review), `limen continue`, `limen keeper`, `limen github review` and
   `work`, `limen group start` (one team job per `--team`, `src/job/group-control.ts`), a team's member launches, and
   the seat sweep's quota resume (`src/runtime/resuming.ts:120-145`, whose failed start goes to `failed` unless
   `wonElsewhere`).
5. The test-line cap: `landTestCap` (`src/job/landing.ts:733-773`) reads the copy's `spec/vision.md` through
   `projectText` → `readOptional` (every error swallowed), the regex `testLineCap` (`:728-731`), counts all of `test`
   (`git diff --numstat HEAD...<tip> -- test`, `git grep -c "" HEAD -- test`), and refuses `TEST_LINE_CAP` (exit 1)
   only when the lines exceed the cap and the branch adds more than it removes; its text names `spec/vision.md`.
6. `limen migrate` (`src/job/migration.ts`) already reports owner-file drift between the checkout and the copy
   (`owner-drift.ts`); it writes no owner file (D-182 (2)-(3)).
7. The plant (`test/plant.ts`) gives every test a published copy (`LIMEN_COPY_ROOT`).

Rules: A-014, T-03, T-11, T-27 (2), T-01, T-02/T-37 (exit class, `code`, `next`), T-28 (3)-(4), z. 1, z. 2, z. 16.

## Change

1. `limits.json` gets two fields, validated in `limitsOf`:
   - `maxJobs`: an integer of at least 1, required (T-03): a spawn-path command (item 2) on a copy whose file is
     missing, not a JSON object, or has no valid `maxJobs` refuses with `LIMITS_FIELD` (environment, exit 4), naming the
     copy's file, the field, what it expects and that the owner sets it through the owner channel's `land-owner`;
     `next` null. No code default.
   - `testLineCap`: optional (T-11: unset by default), an object `{ "lines": <integer ≥ 1>, "path": "<folder>" }`,
     `path` a relative path with no `..` segment, read as a literal git pathspec (`:(literal)<path>`), so no glob syntax
     (T-12). Invalid → ignored with its `BadData`, as the other optional entries.
   The other entries stay mechanics with code fallbacks (T-03's last sentence); `limen init` does not ask for them.
2. `maxJobs` is enforced in one function, used by every path of fact 4, in the plan's state view and checked again at
   apply (as `checkMemberSlot`), so two concurrent starts cannot both pass: the count is every job of the project whose
   state is `starting` or `running` (any role; a review, a keeper, a group team or member, a GitHub job included).
   - A start that would exceed it refuses with `MAX_JOBS` (refused, exit 1), naming `maxJobs`, the file and each job
     holding a slot (id, role, label); `next` `limen status`. The note "N jobs already running; starting another"
     goes.
   - `limen group start` refuses when the running jobs plus its teams exceed `maxJobs`, naming both numbers (A-014).
   - The sweep's quota resume over the limit starts nothing, says `not resumed <id>: … (MAX_JOBS)` as for
     `wonElsewhere`, is no failure of the run, and stays due, so a later run resumes it once a slot is free.
3. The test-line cap reads `testLineCap` of the copy's `limits.json`, counts the lines below its `path` (not fixed
   `test`), and refuses `TEST_LINE_CAP` as today when the lines exceed `lines` and the branch adds more than it removes;
   the refusal states the excess and names `limits.json`, the field and `land-owner`. With no `testLineCap` there is no
   cap. `testLineCap(vision)`, `VISION` and every read of `spec/vision.md` for a number go (T-11); a copy whose limits
   file cannot be read refuses the land with `LIMITS_UNREADABLE`, never a silent pass.
4. Ignored entries reach the coordinator: the coordinator's context message (`src/runtime/context-message.ts`, read at
   each session start and `/reload`) names each ignored entry of the copy's limits file in one line, only when there is
   one (so the message is unchanged otherwise, T-09); the job's log keeps its line.
5. `limen migrate`'s report (fact 6, the migration of this ticket): one line when the copy's limits file has no valid
   `maxJobs` ("every start refuses until the owner sets maxJobs …"), and one when the copy's `spec/vision.md` holds the
   old cap sentence (the number it named and the `testLineCap` to set through `land-owner`); it writes nothing new.
6. The plant's published copy holds a `limits.json` with a `maxJobs` its tests need; the tests of the limit set their
   own.
7. Docs: `docs/setup.md` → the limits file (both fields, the refusals), `docs/jobs.md` (the limit at start, the cap at
   land), `docs/commands.md` (`MAX_JOBS`, `LIMITS_FIELD`, `TEST_LINE_CAP`'s new text, the resume line); the lines of
   `templates/` that contradict the limit (A-014), keeping T-09's budget test green.
8. Tests first, failing at `3cb3e0a` (T-28 (4)): `limitsOf` accepts and refuses each form of both fields
   (`test/project/limits.test.ts`); a spawn with a missing
   `maxJobs` refuses `LIMITS_FIELD` and writes no job folder; with `maxJobs` 1 and one job running, spawn, continue and
   a review spawn refuse `MAX_JOBS` naming it, and a group start with two teams refuses; two spawns started together
   with one slot free: one starts, one refuses; the sweep's resume over the limit is not resumed, no failure, and
   resumed on a later run; land with `testLineCap` set refuses with the excess and passes unset (T-11's land test);
   a vision sentence alone sets no cap; the coordinator's context message names an ignored `handoffPercent` 150;
   `limen migrate --dry-run` names a missing `maxJobs` and a vision cap.

## Out of scope

- `routes.json`, route flags, `continue`'s route, the coordinator's route file, `LIMEN_WORKER_MODEL`: R-152 (D-210).
- `limen init` asking for and writing the settings, the registry's ACL, init's help header: R-153 (D-210).
- The round limit (R-069), the project gate command (R-063), the quality pass N (R-079): each ticket adds its field.
- The helper allowance of gate 2 A-029.
- `plan.md` → `## Deployment` 6.1 (the main session's, at the commit).

## Acceptance

- AC-1: `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/land.test.ts test/cli/migrate.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts test/runtime/resuming.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-062.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-062.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'holds at most' -e 'already running; starting another' -- src/job/landing.ts src/job/spawning.ts`
  → exit 1 (exit 0 at `3cb3e0a`).
- AC-7 (judgment): no spawn-path start passes with `maxJobs` missing or full, including two at once; no code reads a
  number from `spec/vision.md`; no environment variable sets either field.

## Migration

`limen migrate --dry-run` (item 5) names, per project, a missing `maxJobs` and an old vision cap; the owner sets both
through `land-owner` (step 6.1, after a0.6.0's deployment); its fixture test is in item 8. Until a project's copy has
`maxJobs`, every start refuses with `LIMITS_FIELD` naming it (the projects stay paused until 6.1, D-113).

## Risk

- A seat project whose copy lacks `maxJobs` cannot start a job until 6.1; the refusal names the file and field.
- A group run needs a `maxJobs` of at least its teams plus members; the groups module is off by default.
- A resume held by the limit waits for a later sweep run; the alerts still see the parent's end.

## Rollback

`git revert $(git log --format=%H --grep='^R-062:' adrian-rebuild --)`; on the seat, the deployment of the tag
before; a `limits.json` with the new fields reads as before (unknown entries are ignored).

## Decisions

Settled when the ticket was written (2026-12-03, by day, `limen-rebuild-74`, under D-183 from the inventory's open
points; D-186's test: technical, each follows from the sources; each Adrian's to overturn):
1. The split of D-210 (inventory open point 27).
2. `maxJobs` is required with no code default; init's proposal of 1 (A-014, AU-237) is R-153's (open point 2; T-03).
3. The other limits stay optional mechanics with code fallbacks and are not asked (open point 3; T-03's last
   sentence).
4. The count is every `starting` or `running` job, any role; group start refuses when running plus teams exceed it; a
   resume over the limit waits for a later sweep run; the check runs in the plan's state view and again at apply, so a
   race refuses one start (open point 16).
5. `testLineCap` is `{lines, path}` with `path` a literal pathspec, no glob (open point 17; T-12); the old sentence's
   cap is reported by `limen migrate` and not read (open point 18; T-11).
6. An invalid optional entry is still ignored and now named in the coordinator's context message; a missing or invalid
   `maxJobs` refuses (open point 19; T-03, T-27 (2)).
7. `limen migrate` reports what the owner must set and writes no owner file (open point 26; D-182 (2)-(3)).

Review round 1 (2026-12-03, in the night, run 1): `PASS` with six notes (`review.md`). The implementer's deviations 1–7
are accepted (the race's second start may end `STATE_CHANGED`; the cap's refusal tests stay in
`test/cli/land-refusals.test.ts`; AC-7 read as "no setting comes from the vision", the migrate report's read of the old
sentence being Change 5's; the fixture's limits file; the report reads `HEAD` while no copy exists, as the drift report;
`LIMITS_FIELD` in a resume fails the run; the worker sentence rewritten). Note 1 (docs) is fixed by the main session,
note 3 needs no change, note 5 goes to R-152's and R-153's notes. The fixes, by the session under D-183 and D-186:
8. F1: the doc comment of `holdTeamSlots` (`src/job/group-control.ts`) and `docs/commands.md` → Job limit say what a
   race does: the start's own check is read again under the groups lock, not the jobs lock, so a start that raced
   another can launch some of its teams and stop at the next team's own check (each team spawn holds its slot under the
   jobs lock, so the limit holds), ending as the start's existing partial start does; the mechanism does not change.
   F2: the lines this diff adds or changes over 120 columns are wrapped at 120 (`src/project/limits.ts`, the header
   comments of `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/runtime/resuming.test.ts`, and any other
   line of the diff over 120 columns in a comment). F3: T-11's `Check` "a script that forbids reading numbers from
   `vision.md`": one test (its place by T-29) fails when a module below `src`, `hook`, `seat` or `bin` other than
   `src/project/owner-drift.ts` (the migrate report, Change 5) takes a number out of the vision's text; it must fail
   against `HEAD`'s `src/job/landing.ts` (its `testLineCap` regex over the vision), so `fails-before.mjs` shows it.

Review round 2 (2026-12-03, in the night, run 1): `PASS` with two notes (`review.md`); round 1's fix deviations are
accepted (F3's scan expects exactly `src/project/owner-drift.ts`; a number read with no regular expression passes it;
F1's docs name the race before the start's own check too). The last round of fixes, by the session under D-183 and
D-186:
9. F4: a test, deterministic, that two spawns of one project with one slot free, both checked before either writes
   (the form of `test/job/continuation.test.ts:13`, through the checked operation the spawn's own tests use), start one
   job, and the second ends in `STATE_CHANGED` (exit 3) through the job slot's re-check under the jobs lock, with no
   second job folder; it must fail against `HEAD` (no slot check there). The process race test may stay. F5: the
   headers of `test/cli/group.test.ts` (lines 3-4) and `test/cli/migrate.test.ts` (lines 7-8) are rewritten as plain
   sentences.

Review round 3 (2026-12-04, in the night, run 1): `PASS` with two notes, no change (`review.md`; D-092, the rounds of
fixes are spent): the headers' length to `outcome.md` → Open points; F4's final wait is the test's cleanup.
