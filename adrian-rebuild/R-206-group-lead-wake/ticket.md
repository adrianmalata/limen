<!-- PL: Ticket R-206 (etap 8, część podziału R-077 według D-254): lead grupy, czyli zarejestrowany koordynator
projektu, słyszy grupę raz: koniec grupy zostawia pobudkę projektu rodzaju `group`, której nagłówek liczy otwarte
rozbieżności wyniku końcowego (`parseSynthesis`), a `next` to `limen group land <id>`. Znikają hook leada w
koordynatorze (rejestracja w `.limen/group-leads/`, timer co sekundę, puls 30 s), dostarczanie partii leadowi i prompt
przez Herdr. Grupa zawsze kończy się rundą `final`. Stan: napisany 10.12 z inwentarza R-077, sprawdzony
11.12 przy `86d1918b` i uzupełniony o dwa wiersze punktu otwartego R-205 na drodze pobudki grupy; gotowy. -->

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
- AC-5: `git grep -n -e "group-leads" -e "GROUP_NO_LEAD" -e "GROUP_LEAD_HOOK" -e "herdrPrompt" -e "promptPane" -e "LEAD_HEARTBEAT_MS" -- src hook` → exit 1.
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
