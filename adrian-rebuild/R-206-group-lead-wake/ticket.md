<!-- PL: Ticket R-206 (etap 8, część podziału R-077 według D-254): lead grupy, czyli zarejestrowany koordynator
projektu, słyszy grupę raz: koniec grupy zostawia pobudkę projektu rodzaju `group`, której nagłówek liczy otwarte
rozbieżności wyniku końcowego (`parseSynthesis`), a `next` to `limen group land <id>`. Znikają hook leada w
koordynatorze (rejestracja w `.limen/group-leads/`, timer co sekundę, puls 30 s), dostarczanie partii leadowi i prompt
przez Herdr. Grupa zawsze kończy się rundą `final`. Stan: zrobiony w nocy 11.12; AC-5 zawężone domyślną decyzją
nocy (Decyzja 4, do potwierdzenia), poprawka testu po bramce (Decyzja 5) i poprawki trzech rund recenzji (Decyzje
6–12). -->

# R-206 The lead hears a group once, by a wake whose header counts the final result's open divergences; the lead hook, its timer and the Herdr prompt go

## Problem

- A-080 (Decision, `audit.md`): the lead gets no per-batch turns; peer findings reach it only with the final result.
  A-082: the group hook only in a session that leads a group. A-008: a wake is a header Limen computes, never job
  text. T-16: Limen's messages to a session are `limen-*` custom messages. T-35 (1)–(4): one final result, read by one
  parser; its wake's header holds the number of open divergences (T-35 Check); only true ties reach Adrian, through
  `limen ask`.
- D-122 (2): "A-082's "only in a session that leads a group", with the 1-second timer's end, is R-077's". D-254 (1):
  "R-206 (M, after R-205) the lead hears a group once, by a project wake whose header counts the final result's open
  divergences, and the lead hook, its timer and the Herdr prompt go (A-080, A-082, D-122 (2))". (2): "the lead's wake
  is one header line and a `next`, as Q-161 (a)'s project wakes; Limen appends a `final` round when `--rounds` lacks
  it". (3), the inventory's §4(b) as it recommends: "the lead is the registered coordinator, a state condition in place
  of `GROUP_NO_LEAD`, `GROUP_LEAD_HOOK` and the 30 s heartbeat"; 4(b)1 (i) a project wake of kind `group` keyed by the
  group id, the coordinator losing `group-peer`, `.limen/group-leads/` and the timer; 4(b)2 the lead's receipt in
  `queueEvent` goes, the findings are listed in the group's `result.md` and counted in the wake, and `limen group
  status <id>` shows the result's path; 4(b)7 the wake gives a malformed result's line number, never the divergence's
  ID; 4(b)8 `group advance` keeps `startLimen` and moves onto the T-38 runner; 4(b)11 untyped errors of rewritten
  functions become typed refusals (T-01); 4(b)12 no group path writes the owner's questions.
- The notes of `## Tickets` that D-254 (1) gives to R-206 (the inventory's §0.2): `group-peer` registers a lead and runs
  its 1-second timer "only while the session leads an open group run (A-082) […]; criterion: with groups on and no run
  led, the coordinator registers no lead and starts no timer" (D-122 (2)); "the group lead's fallback prompt through
  Herdr […] enters the lead's session as a user message; T-16 asks for a `limen-*` custom message" (R-051); "`promptPane`
  […] has no caller in `src/`, and `herdrPrompt` serves only the group lead […]; once the lead gets its round results as
  a `limen-*` custom message […], both go" (R-048, R-130, R-132); a group's result ends "Next: read the result, keep
  what you choose on one branch and land it, then run limen group close <id>.", and the ticket whose group land is
  model-free "makes that line name the group land's own step" (R-185 OP 3); a reason of `parseSynthesis` names a
  divergence's ID, model text with no length limit, which "the ticket whose wake carries such a reason caps or leaves
  out" (R-199).
- Engine facts: E-11, a custom message reaches the model as `user`; E-16, `pi.sendMessage(…, { deliverAs: "followUp",
  triggerTurn: true })` starts a run when idle and queues behind the turn when busy, quoted from Pi 1.5.1,
  `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js` lines 1946-1967
  (`sendCustomMessage`: `this.agent.followUp(appMessage)` while streaming, a new turn on `triggerTurn` when idle);
  E-20 and E-21, sends during `agent_settled` are deferred and two idle sends in one synchronous stretch drop the
  second, which a project wake through `hook/wake.ts`'s one sender avoids and the lead hook's 1-second sweep does not.
- R-205's `outcome.md` → Open points (D-092), which the night run's `## State` gives R-206 to weigh: commands outside
  land and continue still name a continuation of the land job, which refuses `JOB_NO_WORKTREE` with the worker spawn
  in its `next`, so the instruction is lost on the way: "a reviewer's spawn at a tip whose run failed,
  `CRITERIA_FAILED` […] (`requirePassedRun` in `src/job/criteria.ts`): `next` `limen continue <land job>
  "<instruction>"` […]. `group land`'s own `next` is that spawn, so after a failed run of the land job this is the
  likelier way the coordinator meets it", and "the wake after the owner's one more round (`src/project/project-wake.ts`,
  "continue job <id> with the filed review's findings") […], which are R-206's wakes". R-205 Decision 6: "every refusal
  of land and continue whose `next` or text names a continuation of a job of a role no engine runs names the ticket's
  worker spawn in its place, through round 2's `takeOver`"; the one builder is `repairCommand` (`src/job/land-conditions.ts`
  line 468), and Decision 8 keeps a note within `note-words`.
- Today at `86d1918b`: `hook/group-peer.ts` registers a coordinator as lead at `session_start`
  (`.limen/group-leads/<session>` with its pid) and sweeps every second, sending each batch as a `limen-group-progress`
  message; `src/runtime/hook-set.ts` line 35 gives a coordinator `group-peer` with the group module on;
  `src/job/group-control.ts` `liveGroupLead` (line 288) refuses `GROUP_NO_LEAD` and `GROUP_LEAD_HOOK`, and
  `newGroupRun` (line 390) records `lead` and `leadPane`; `src/job/group-cabinet.ts` the "belongs to another lead pane"
  check of a lead's command (lines 199-202), `leadSession` (line 209), `LEAD_HEARTBEAT_MS` (line 232) and
  `leadHookLive` (line 237); `src/job/group-rounds.ts` `finishGroup` (lines 217-222: `shareResult` while the hook lives,
  else `promptLeadPane` through `herdrPrompt`, a `result-delivery` file), `groupResult` (each final message whole, and
  the "Next" line above at line 254); `src/job/group-events.ts` `queueEvent` makes the lead a recipient;
  `requirePassedRun` (`src/job/criteria.ts` line 184) and the one-more-round header (`src/project/project-wake.ts`
  line 303);
  `src/integrations/coordinator-wake.ts` (`promptPane`, `herdrPrompt`) with `test/integrations/coordinator-wake.test.ts`,
  `test/u3-turn-signal.test.ts`, the limit `herdr-request-bytes` and `test/structure.test.ts` lines 1827-1829;
  `src/project/project-wake.ts` `KINDS` (`hold`, `check`, `escalation`, `quality`, header computed at delivery);
  `src/job/synthesis.ts` `parseSynthesis`; `registeredCoordinator` (`src/runtime/coordinator-registration.ts` line 170,
  NOT_COORDINATOR); `group status` and `group advance` on T-38's `OUTSIDE_RUNNER` list (`test/structure.test.ts` lines
  208-222); `group status`'s untyped error (`src/job/group-control.ts` line 487).

## Change

1. **The wake** (`src/project/project-wake.ts`): a kind `group` keyed by the group's id (the UUID form `group start`
   gives), whose header the hook computes at delivery from the run's file and the final result alone: the group's id,
   the final result's path that Limen built, and `parseSynthesis`'s count of open divergences, or "no synthesis" with
   the line number of its reason and never the divergence's ID (4(b)7); its `next` `limen group land <id>` (R-205);
   `gone` when the run does not read or is closed. One header line and the `next` (D-254 (2)).
2. **The end of a group** (`src/job/group-rounds.ts`): `finishGroup` writes `result.md` and leaves the wake
   (`leaveProjectWake`); `shareResult`, the `result-delivery` file and `promptLeadPane` go. `groupResult` lists the
   findings the lead did not hear (4(b)2) and ends with a "Next" line that names `limen group land <id>` (R-185 OP 3).
3. **The lead is the registered coordinator** (A-033): `group start` and every lead command (`status`, `stop`, `close`,
   a lead's `share`, `land`) refuse with NOT_COORDINATOR unless `registeredCoordinator(root)` gives a registration, in
   place of `liveGroupLead`, `leadSession`, `leadHookLive`, `LEAD_HEARTBEAT_MS` and the "another lead pane" check;
   `GROUP_NO_LEAD` and `GROUP_LEAD_HOOK` leave the code and the registry; the environment checks stay mistake guards
   (R-203). A new run records neither `lead` nor `leadPane`; a run file that holds them still reads.
4. **The lead hook goes** (`hook/group-peer.ts`, `src/runtime/hook-set.ts`): a coordinator's set never holds
   `group-peer` (the coordinator variant loses its `group` flag, and `ownHooks` with it); the hook loses its lead
   registration, its timer and its lead identities and stays a member's. `queueEvent` makes no lead recipient.
5. **The Herdr prompt goes**: `git rm` of `src/integrations/coordinator-wake.ts`,
   `test/integrations/coordinator-wake.test.ts` and `test/u3-turn-signal.test.ts`; the limit `herdr-request-bytes` leaves `src/limit-registry.ts`; the entries of
   `test/structure.test.ts` that name the deleted file go; `docs/setup.md`'s generated table follows.
6. **One final result** (D-254 (2), T-35 (1)): `group start` appends a round `final` when `--rounds` lacks it, and says
   so in its output.
7. **Commands onto the runner** (T-38, 4(b)8, 4(b)11): `group status` (which shows the result's path once the group
   ended) and `group advance` go through `operationHandler` and leave `OUTSIDE_RUNNER`; `group advance` keeps
   `startLimen` (D-061); the untyped errors of the functions this ticket rewrites become typed refusals with codes.
8. **The land job's repair on the wake's path** (R-205's open point): `requirePassedRun`'s `CRITERIA_FAILED` names
   `repairCommand`'s step, the ticket's worker spawn with the failed IDs' instruction as its note within `note-words`
   (R-205 Decisions 6 and 8), in place of the continuation of a job no engine runs, in its text and its `next`; the
   one-more-round wake's header names that worker spawn for such a job in place of "continue job <id>".
9. **Migration** (`src/job/migration.ts`): `limen migrate --dry-run` names a leftover `.limen/group-leads/` folder for
   removal and a group run that is neither stopped nor closed, to stop or close before the deployment (D-079).
10. **Docs**, each sentence true at this commit (D-121): `docs/groups.md` lines 29, 45, 69 and 99 (the lead hook, its
    registration, the lead's deliveries, the Herdr prompt and the lead's session), the refusals' list, and the
    migration's lines in `docs/setup.md`.
11. **Tests first**, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/project/project-wake.test.ts`
    (the `group` kind's header with the open count, "no synthesis" with a line number and no ID, `gone` when closed,
    the `next`; the one-more-round header of a land job names the worker spawn); `test/cli/group.test.ts` also: a
    reviewer's spawn at the land job's tip whose run failed refuses `CRITERIA_FAILED` with a `next` that, run as given,
    starts a worker on the land job's branch with the instruction as its note; `test/s8-groups.test.ts` (over a whole run the lead gets no intermediate message and one wake; no
    group path writes the owner's questions); `test/hook/group-peer.test.ts` (no handler in a coordinator's session,
    with the group module on and no run); `test/runtime/hook-set.test.ts`; `test/cli/group.test.ts` (start without the
    registered coordinator refuses NOT_COORDINATOR; `final` appended; `status` shows the path);
    `test/structure.test.ts` (the ratchet list without `group status` and `group advance`); `test/cli/migrate.test.ts`
    (the two names); `test/limit-registry.test.ts` and `test/help.test.ts`.

## Out of scope

- Routes, the team role's name and the fixture (R-208); a member's hold without `group wait` (R-207); the prompt texts
  and the synthesis rule's section (R-077, R-078, D-254 (3)).
- The group land job (R-205, done); the board's and `limen status`'s lines for it (the inventory's open point 6).
- The other lines of R-205's open point that name the land job's continuation: `UNLANDED_WORK`
  (`src/job/spawning.ts`), `ticket check`'s fix line (`continuationFix`, `src/spec/ticket-check.ts`) and `limen
  status`'s unlanded work lines (`src/project/summary.ts`); none lies on the path from the group's wake, and each chain
  already ends in the worker spawn through `JOB_NO_WORKTREE` (R-205 Decision 6). They stay R-205's open point.

## Acceptance

- AC-1: `node --test test/project/project-wake.test.ts test/s8-groups.test.ts test/hook/group-peer.test.ts test/runtime/hook-set.test.ts` → exit 0.
- AC-2: `node --test test/cli/group.test.ts test/structure.test.ts test/cli/migrate.test.ts test/limit-registry.test.ts test/help.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings hook src/job src/project src/runtime src/limit-registry.ts test` → exit 0.
- AC-5: `git grep -n -e "group-leads" -e "GROUP_NO_LEAD" -e "GROUP_LEAD_HOOK" -e "herdrPrompt" -e "promptPane" -e "LEAD_HEARTBEAT_MS" -- src hook ':!src/job/migration.ts'` → exit 1
  (Decision 4: the migration names the leftover folder, Change 9).
- AC-6 (judgment): the lead hears a group only by the `group` wake, whose header holds no text a model wrote; no
  coordinator session loads `group-peer`; the lead's commands rest on `registeredCoordinator`, not on an environment
  variable or a file a job can write.

## Migration

`limen migrate --dry-run` names a leftover `.limen/group-leads/` and an open group run (Change 9), with a fixture test;
a run file with `lead` and `leadPane` still reads. The group module is off on the seat (G1.10, `docs/groups.md` line
103), and a deployment runs with no job (D-079).

## Risk

- A coordinator registered after a group started is the group's lead: the lead is the project's one coordinator, as
  A-033 makes every coordinator command's caller.
- The wake's delivery rests on `hook/wake.ts`, whose sends E-20 and E-21 bound; the real Pi under the bridge is seat
  step 8.1's trial group (T-28 (5)).

## Rollback

`git revert $(git log --format=%H --grep='^R-206:' adrian-rebuild)`.

## Decisions

Settled by `limen-rebuild-106` on 2026-12-10 under D-183, D-186 and D-254, each Adrian's to overturn:
1. A new run records no `lead` and no `leadPane`, since the lead is the project's registered coordinator, which the run
   need not name; the fields stay optional for the runs of the old code, which `limen migrate` names.
2. The wake's `gone` is a run that does not read or is closed, so a group closed before its wake is delivered wakes
   nobody.
3. Of R-205's open point (the night run's `## State` of 2026-12-11 gives it to R-206 to weigh), R-206 takes the two
   lines on its wake's path, `CRITERIA_FAILED` after `group land`'s `next` and the one-more-round wake, through R-205's
   one builder `repairCommand` (T-25); the other three stay R-205's open point (Out of scope).

Night run of 2026-12-11, **night default, for Adrian to confirm in the morning** (D-054 (2) (a)):
4. The first implementer's `BLOCKED`: AC-5's `git grep` over `src` and `hook` contradicted Change 9, since
   `limen migrate --dry-run` names a leftover `.limen/group-leads/` and so `src/job/migration.ts` holds that name (its
   constant `GROUP_LEADS` and two comments, the grep's only matches once the lead mechanism is gone). AC-5 excludes
   that file (`':!src/job/migration.ts'`, R-131's form); the criterion still proves that nothing registers, reads or
   times a lead. Rejected: building the name so the grep misses it (hides it from the check meant to find it), and
   dropping the folder from the migration (Migration asks for it).

Night run of 2026-12-11, the main session's gate (protocol step 4) after the first implementer:
5. The gate failed 1 of 3915 (`node_modules/.rebuild-review/R-206.gate`), a test the change broke and the first
   implementer did not run:
   ```
   test at test/cli/old-hosted.test.ts:159:1
   ✖ limen group status reads a run.json that a group start with --tab wrote
     AssertionError [ERR_ASSERTION]: the project …/repo has no live registered coordinator, whose session alone may
     run this; start one with … seat/coordinator.ts start …/repo
     {"class":"refused","code":"NOT_COORDINATOR","next":null}
     1 !== 0   (at test/cli/old-hosted.test.ts:185:9)
   ```
   Fix: the test registers its process as the project's coordinator before `group status`, as
   `test/cli/group.test.ts` does (`registerThisProcess(p.root)`, its `registeredLead`), and keeps its subject (an old
   run file with `lead` and `mode: "tab"` still reads, Decision 1); the `PI_SESSION_ID` it passes as the lead goes.
   Every other test file that runs a group lead command is checked the same way.

Night run of 2026-12-11, review round 1 (`review.md`), the findings to fix in round 2 (protocol step 6):
6. Note 1: the `group` wake's header names a final result only for a final job whose record is `done`, the condition
   `group land`'s `finalOf` checks (`src/job/group-land.ts`, GROUP_NO_FINAL), read synchronously with
   `readRecordSync`; for a final job that is not `done` (or has no record) the header says that the final job
   `<id>` ended `<state>` (or has no record), so the group has no final result, and its `next` is `limen group status
   <id>`, as the header of a run with no final round does. A placeholder result is never counted as a synthesis.
   Test: a run whose final job ended `failed` gives that header, not "holds 0 open divergences".
7. Note 2: the header reads the final result with a bound, 1 MiB (`FINAL_RESULT_BYTES` in `src/project/project-wake.ts`,
   beside `WAKE_BYTES`, the module's form), checked by the size `fstat` gives before the read; a larger file gives "is
   larger than 1 MiB, so the wake does not count its divergences" (the bound in its text) with the land's `next`.
   Test: a final result over the bound gives that header and reads no more than the bound.
8. Note 3: tests of Change 2 in `test/job/group-rounds.test.ts` (T-29: the file of `src/job/group-rounds.ts`): the
   `result.md` of a finished run lists the shared findings, each text as one JSON string, and ends with the `Next` line
   that names `limen group land <id>` then `limen group close <id>`; a run with no final result names the close alone;
   `advanceOnce` on a run already finished leaves the wake again and changes nothing else (T-38 (3)).
9. Note 5: `result.md` writes every field of a shared finding that a job can write (`team`, `author`, `text`) through
   `escapedJson`, so no field starts a line of its own. Test: an event whose `team` and `author` hold a newline gives
   one line per finding.
10. Added to round 2 before its review (the round-2 implementer's open point, as R-205's round 2 took its Decision 6):
    Decision 6's "a placeholder result is never counted as a synthesis" also covers a final job that ended `done` with
    no final message, whose round file holds `(no final message; the job ended done)`. One builder makes that
    placeholder (`src/job/group-rounds.ts`), and the header names it by the same builder: `… holds no final message,
    so the wake does not count its divergences.`, with the land's `next`, since `group land` takes a `done` final job
    (R-205; whether it should is not this ticket's). Rejected: leaving it (the header would state 0 open divergences
    of a result that holds none), and the "no final result" header (it would contradict `group land`). Test: a `done`
    final job whose round file is the placeholder gives that header.

Night run of 2026-12-11, review round 2 (`review.md`), the findings to fix in round 3, the last (protocol step 6):
11. Note 1: `runOf` (`src/job/group-cabinet.ts`, the one reader behind `readRun` and `readRunSync`) refuses
    GROUP_RECORD for a `rounds` that is not an array of strings, after the default for a missing one, naming the field
    and never its value, as it does for `teamExtensions` and `landJob`; so every number the header prints is Limen's.
    Test: a finished run file whose `rounds` is an object with a text `length` gives no header (`gone`, the folder's
    log names GROUP_RECORD) and that text reaches no header.
12. Note 2: every field of the run that `groupHeader` reads is checked in `runOf` or in the header, so a damaged run
    file is GROUP_RECORD (the header `gone`, named in the folder's log, the next wakes delivered), never a TypeError
    the sweep swallows: at least `members`, an array of objects. Test: a finished run file whose `members` is no array
    gives no header, and a project wake after it in the same folder is still delivered (`test/hook/wake.test.ts` when
    its fixtures reach a group wake, else the header's test in `test/project/project-wake.test.ts`).
