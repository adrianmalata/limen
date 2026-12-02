<!-- PL: Ticket R-132 (z podziału R-050 decyzją D-179): budzenia należą do zarejestrowanego koordynatora projektu, a nie do
sesji: hook przy `session_start` po wiadomości kontekstowej (D-156) dostarcza niedostarczone budzenia od najstarszego,
powyżej kilku jako jedno podsumowanie; bez żywego koordynatora budzenie idzie na listę zaległych, a po 15 minutach
(`limits.json`) dzwonek wysyła jedno powiadomienie `no-coordinator`. Wycięte: `watch`, `unwatch`, `--running`,
`origin-tab`, budzenie zastępcze i jego tekst, a także trasa przez panel Herdra (`origin.pane`), bo od R-131 każdy
koordynator ma sesję Pi; `limen status` przestaje czytać kartę joba, a nieudany zapis sesji do rejestracji trafia do
`limen status` (uwagi R-131). Napisany 1.12 w dzień (`limen-rebuild-60`) z inwentarza `evidence/inventories/R-050.md`
§3; 2.12 (`limen-rebuild-65`) sprawdzony przy `e03635c`, Decisions 4–9. Stan: `done` (2.12, dwie rundy recenzji, poprawki F1–F6 w Decyzji 10). -->
# R-132 Wakes belong to the project's coordinator

## Problem

A finished job wakes only the session that subscribed to it, matched by the Herdr tab it was spawned from; a new or
restarted coordinator gets no wake of a job that finished before it, a second session gets a "fallback" wake that
tells it not to act, and with no coordinator at all nobody learns that wakes wait (A-033, D-156).

Sources (each quoted as decided):
- A-033 Decision: "Every job of the project belongs to the project's coordinator, not to a session. At `session_start`
  the hook attaches running jobs and delivers undelivered wakes of finished jobs, oldest first, above a few as one
  summary with a list and paths. With no live coordinator a wake goes to the owed list (A-016) and after a 15-minute
  grace (in `limits.json`) I get one bell notification. … Cut: per-session subscriptions (`watch`, `unwatch`,
  `--running`, `origin-tab`), the fallback wake and its 'do not act' text."
- D-156: the wakes delivered at `session_start` follow the context message; step 5.11 checks it after a reboot.
- A-066 (gate 2): the bell's event `no-coordinator`; its events "come with the tickets that create them"
  (`plan.md` → `## Deployment`).
- D-179 (1): R-132 holds A-033's wake part, its cut, and the no-coordinator owed list and bell; it reads R-050's
  registration and R-131's function.

Facts at `62ee979` (from `evidence/inventories/R-050.md` §3, checked by the main session):
- `session_start` (`hook/wake.ts:939-1022`) subscribes only running jobs whose `origin.tab` equals the pane's tab
  (`:991-1010`); finished jobs are "fallback" wakes for another session after a 5-minute grace
  (`src/job/wake-delivery.ts:9`, `:12-35`; test knob `LIMEN_WAKE_FALLBACK_MS`, `src/config.ts:89`), sent only to a
  session that owns some job (`hook/wake.ts:318`, `:496`, `:523`), with "The subscribed coordinator is busy. Do not
  spawn, stop, steer, or land on behalf of another coordinator unless the human asks." (`src/job/wake-text.ts:107`).
- The record's `owedWake` (`src/job/record.ts:254`, writer `:816-831`) holds a wake past the subscription limit until
  the sweep releases it (`src/job/wake-delivery.ts:12-21`; R-034).
- `watch` (`--running`) and `unwatch` (`--all`) (`src/registry.ts:519-549`), `steer --running`
  (`src/registry.ts:387-390`), the subscriber files and `origin.tab` (`src/job/watching.ts`, `src/job/migration.ts`,
  `src/job/publication.ts`); the manual's "Watched jobs" section (`templates/manual.md:80-85`); the seat extension's
  handoff tells the next session `limen watch <id>` (`docs/seat/coordinator-handoff.ts:14`, `:58`).
- The tab tail counts jobs whose `origin.tab` is the pane's tab (`hook/wake.ts:359-387`).
- `seat/alerts.ts:120` lists the alert events; no `no-coordinator` event exists; the fake-coordinator helper starts the
  fake engine with the wake hook (`test/hook/wake.test.ts:608-618`).

## Change

1. Ownership: in a session that R-131's function holds for, the wake hook attaches every running job of the project
   and delivers the wake of every finished job of the project; no subscription file and no `origin.tab` decide.
2. At `session_start`, after the context message (D-156): the undelivered wakes, oldest first; more than three as one
   summary message with each job's id, state and record path (Decision 1).
3. No live coordinator: a finished job's wake stays owed in its record, as R-034's `owedWake` does, and is delivered
   by item 2 at the next start; the sweep sends one `no-coordinator` alert (`seat/alerts.ts`) when the project's oldest
   owed wake is older than the grace and no registration is live, once until a coordinator starts; the grace is a
   `limits.json` field read as its other fields are, with 15 minutes as its value (A-033).
4. The cut: `watch`, `unwatch` and `steer --running` exit 2 naming what replaces them (`src/old-names.ts`); the
   subscriber files are no longer written, and a project's old ones are a leftover; spawn stops writing `origin.tab`,
   and older records keep it unread; the fallback wake, its text and `LIMEN_WAKE_FALLBACK_MS` go; the manual's "Watched jobs" section
   goes, T-09's budget test kept; `docs/seat/coordinator-handoff.ts` and the docs stop naming `limen watch`.
5. The tab tail counts the project's running jobs and the finished ones since the owner's last turn.
6. Tests: `test/hook/wake.test.ts` (a coordinator started after a job finished gets the context message, then the
   wake, as D-156 orders, through the fake engine; four owed wakes become one summary; a second session that the
   function does not hold for gets none), `test/u4-wake-claims.test.ts`, `test/s3-finish-wake.test.ts`,
   `test/integrations/coordinator-wake.test.ts`, `test/seat/alerts.test.ts` (the alert after the grace, once),
   `test/registry.test.ts` (the old forms exit 2), `test/config.test.ts`, `test/cli/migrate.test.ts`.
7. The pane route goes with the subscriptions (Decision 5): spawn and continue write the record's `origin` as
   `{tab: null, pane: null, session: null}` and no subscriber file; finalize's `promptCoordinator`
   (`src/integrations/coordinator-wake.ts:30`, called at `src/job/finalize.ts:240`) and the queued job's start notice
   through Herdr (`promptStartNotice`, `:34`, called at `src/runtime/wrapper.ts:203`) go, with their receipts
   `notify/herdr-prompt` and `notify/herdr-start` and the slots `_herdr` and `_start._herdr`; `promptPane` and
   `herdrPrompt` stay for groups and the doorbell; the group lead's pane (`src/job/group-control.ts:371`) reads
   `HERDR_PANE_ID` through a function in `src/integrations/herdr.ts`. `src/commands/watch.ts` and `src/job/watching.ts`
   are deleted; `limen steer` keeps one named job (`src/job/steer-delivery.ts`).
8. `limen status` stops reading `origin.tab` (`src/project/summary.ts:113-114`, `:331`, `:398-403`, and the fallback
   `recordedOriginLines`): its coordinator lines come from Herdr's agent list alone, and a list that fails is one line
   saying so (Decision 7).
9. R-131's round-2 notes 1 and 2 (`plan.md` → `## Tickets` notes, D-092; Decision 8): a failed
   `addCoordinatorSession` at `session_start` (`hook/wake.ts:101-117`) is also written with `writeCoordinatorRefusal`
   (`src/integrations/coordinator-refusals.ts:45`), which `limen status` lists and the sweep removes; the start tool's
   command `node /opt/limen/seat/coordinator.ts start` is one exported constant of
   `src/runtime/coordinator-registration.ts` (its private copy at `:42`), used by `seat/coordinator.ts` (its copy at
   `:48`), `src/integrations/github-claims.ts:113`, `src/integrations/github-doctor.ts:639`,
   `src/job/group-control.ts:165`, `:269`, `:275` and `src/job/spawning.ts:818`.
10. Tests also, as Changes 7–9 need: `test/s2-herdr.test.ts`, `test/cli/old-names.test.ts`, `test/help.test.ts`,
   `test/integrations/coordinator-refusals.test.ts` and the manual's snapshot
   `test/runtime/context-message/owner-facing-coordinator.md`.

## Out of scope

- The wake's computed header and custom messages (R-051); the handoff tool (R-052); the registration's session IDs
  (R-131).

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/u4-wake-claims.test.ts test/s3-finish-wake.test.ts test/integrations/coordinator-wake.test.ts`
  → exit 0.
- AC-3: `node --test test/seat/alerts.test.ts test/registry.test.ts` → exit 0.
- AC-4: `node --test test/config.test.ts test/cli/migrate.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-132.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-132.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8: `git grep -n 'LIMEN_WAKE_FALLBACK_MS\|Do not spawn, stop, steer' -- src hook templates docs test` → exit 1.
- AC-9 (judgment): no wake depends on which session, tab or pane spawned a job; a coordinator started late gets every
  undelivered wake after its context message; a project without a coordinator raises one alert, not one per wake.
- AC-10: `git grep -n 'promptStartNotice\|notificationSession\|subscribeSession' -- src hook` → exit 1.
- AC-11: `git grep -n 'seat/coordinator.ts start' -- src/integrations src/job` → exit 1.
- AC-12: `node --test test/s2-herdr.test.ts test/cli/old-names.test.ts test/help.test.ts
  test/integrations/coordinator-refusals.test.ts` → exit 0.

## Migration

Running jobs at deployment belong to the project's coordinator with no file change; records keep `origin.tab`
unread; the subscriber files become a leftover that `limen init --drop-leftovers` removes; `limits.json` gains the
grace field as R-034's fields came (a fixture test of an old file, Change 6). Step 5.11 checks the order after a
reboot (D-156).

## Risk

- A coordinator started after many jobs finished gets one summary; the jobs' full wakes stay in their records.
- The alert depends on the sweep's minute run; a stopped sweep sends none, which R-032's checks already report.

## Rollback

`git revert $(git log --format=%H --grep='^R-132:' adrian-rebuild --)`; jobs spawned meanwhile have no tab, so the
reverted code reaches them only through its fallback wake.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. "Above a few" is more than three, a code constant (T-03: a mechanic Adrian does not configure), since one start's
   context stays bounded and three wakes read as separate messages.
2. The owed list is R-034's `owedWake` in the record, not a new file: A-033 names A-016's owed list, which R-034 built.
3. The alert is the sweep's, which already runs every minute outside any session; a hook cannot raise it, since no
   coordinator runs.

Added 2026-12-02 by day (`limen-rebuild-65`), when the ticket became `active` (protocol step 2); settled by the session
under D-183 and D-186 (technical, no taste):
4. The facts' places at `e03635c` (R-050, R-055, R-060, R-125, R-130 and R-131 moved them; what they say holds):
   `session_start` is `hook/wake.ts:963-1052`, its subscription loop `:1019-1036`; the fallback in the sweep `:342-357`,
   `sendCompletion` `:504`, `sendAdvisory` `:594`, the job-is-own check `:1375`; the tab tail `:388-391`;
   `deliveryLeft` `src/job/wake-delivery.ts:15-35`, the grace `:9`, `fallbackDueAt` `:308`, the knob read `:313`,
   `LIMEN_WAKE_FALLBACK_MS` `src/config.ts:92`; the text `src/job/wake-text.ts:107`; `owedWake`
   `src/job/record.ts:257`, its writer `:856-871`; `watch` and `unwatch` `src/registry.ts:528-556`, `steer --running`
   `:396-397`, the jobs header `:98`; the manual's "Watched jobs" `templates/manual.md:66-71`;
   `docs/seat/coordinator-handoff.ts:14`, `:58`; `docs/commands.md:52-53`, `:217-218`; `docs/jobs.md:100`; the alert
   events `seat/alerts.ts:145-205`; the fake coordinators `test/hook/wake.test.ts:656`, `test/s3-finish-wake.test.ts:39`.
   AC-8 finds 5 lines at `HEAD`, AC-10 23 and AC-11 6, each one the ticket removes.
5. The pane route goes (Change 7): it serves a coordinator without a Pi session (`herdrWakePane`,
   `src/job/watching.ts:29-43`), and since R-131 only the registered coordinator runs spawn and continue, a Pi session
   whose shells carry `PI_SESSION_ID` (`## Engine facts`, step 3.10), so it never applies; without the subscriptions
   it would prompt every job's pane besides the hook's wake. Pros: one wake route, no double wake, the audit's "cut"
   for the Herdr-typed wake (`audit.md` → the keep/cut table, `coordinator-wake.ts`). Cons: more files in an L ticket;
   a coordinator outside the start tool gets no wake, which R-131 already refuses. Keeping it behind `PI_SESSION_ID`
   was rejected: dead code that stays a second route.
6. Decision 2 read again: with no live coordinator a finished job's wake is owed by having no delivery receipt in its
   `notify/` folder, the same condition Change 2 reads at the next start; the record gains no field. `owedWake` stays
   R-034's hold for the subscription limit, which the sweep releases after the reset (`src/runtime/resuming.ts:198-222`);
   writing it for a missing coordinator would let that release fire on a reset that does not apply. The alert reads
   the project's oldest finished, routable job with no delivered wake, its `finishedAt` past the grace, and no live
   registration (`liveRegistration`).
7. `limen status` (Change 8): records keep `origin.tab` unread, so the status's fallback that lists recorded tabs when
   Herdr's agent list fails loses its input; the coordinator section keeps Herdr's list and says when it cannot be read.
8. R-131's notes (Change 9): the refusal file is the existing channel for a coordinator hook's failure that Pi shows
   only in its chat (T-01, T-32 (4), R-102), so no new file or reader; the constant lives beside the registration,
   which is the start tool's record (T-25 (2)).
9. The ticket creates no TypeScript file; a file the implementer adds has a basename no tracked file has (D-189's rule,
   `test/structure.test.ts`).
10. Review round 1 (`review.md`), the findings to fix (2026-12-02, `limen-rebuild-65`), each with a test that fails
   before its fix:
   F1: a failure of the coordinator's `startDeliveries` at `session_start` is also written with
   `writeCoordinatorRefusal`, as Change 9 writes a failed registration read, so `limen status` lists it (T-01).
   F2: the start summary lists only jobs whose completion no other session's claim holds in flight (the rule
   `onlyClaimOf` applies to single wakes); a job claimed elsewhere is left to that claim.
   F3: `completionOwed` leaves out a job whose record holds `landed` or `abandoned`: the coordinator acted on it, so
   neither the start summary nor the `no-coordinator` alert names it.
   F4: the reads behind `completionOwed` (`deliveredSlots`, `claimSlots`) take only a missing folder (`ENOENT`) as
   empty; any other error throws, so the alerts name the project and fail the run with exit 4, as for a record that
   does not read, and the hook names the damage once, as for a damaged record (T-01). The alerts' test reads a
   `notify/delivered` it cannot read.
   F5: `limen status` shows the matches of a leftover entry with a `*` segment as one line, the entry's path and the
   number of matches; `limen init --drop-leftovers` still lists and removes each.
   F6: tests and outcome: the s3 test "a job spawned from another session's shell or from no session wakes the
   registered coordinator's session once" is split into the wake and the null origin (T-29 (3)); `outcome.md` names
   every removed or replaced test (among them "limen watch: watch and unwatch move a job's wake to another session",
   "an idle owner hears a job whose session is gone through one fallback wake once its grace passes" and "the end of
   a record the migration wrote prompts no coordinator pane through Herdr") and gains an open point: the D-156 order
   rests on the registration read settling after Pi's next `session_start` handler; step 5.11 checks it on the seat.
