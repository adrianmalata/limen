<!-- PL: Wynik R-132 (2.12, przy `e03635c`, zamknięty po dwóch rundach recenzji): budzenia należą do zarejestrowanego koordynatora
projektu — hook pyta funkcję R-131 (`registeredCoordinator`) i tylko w jej sesjach dostarcza budzenia, po wiadomości
kontekstowej, od najstarszego, powyżej trzech jako jedno podsumowanie; bez koordynatora budzenie czeka w folderze joba,
a alerty po `wakeGrace` (15 minut, `limits.json`) wysyłają raz `no-coordinator` do startu następnego koordynatora.
Wycięte: `watch`, `unwatch`, `steer --running` (kod 2), pliki subskrybentów (pozostałość), `origin` w nowych rekordach,
budzenie zastępcze z tekstem i pokrętłem, trasa przez panel Herdra; `limen status` bierze koordynatorów z listy agentów
Herdra, a nieudany zapis sesji trafia do pliku odmów. Po rundzie 1 recenzji (Decyzja 10, F1–F6): awaria startu dostarczeń
w pliku odmów, podsumowanie bez joba z cudzym roszczeniem, zaległe bez wylądowanych i porzuconych, nieczytelny folder
potwierdzeń jako szkoda zamiast pustej listy, pozostałości z `*` jako jedna linia statusu, test s3 rozdzielony; każda
poprawka z testem, który padał przed nią, bramka 2219/2219, `fails-before` 53 testy w 22 plikach; uwagi rundy 2 w otwartych punktach 8–9. -->

# R-132 outcome

## Done

1. Ownership (Change 1, AC-9). `hook/wake.ts` asks R-131's function at every session start: `coordinatorSession`
   returns `holds` (whether `registeredCoordinator(root)` gives the registration) and `added` (the session's add to the
   registration, as before). Only a session it holds for delivers: `startDeliveries` attaches every running job of the
   project (the `started` mark of one that left the queue before the session, the ready mark of a legacy one), then
   every completion, start notice and advisory of every job of the project goes to that session. No subscriber file and
   no `origin.tab` decides anything; a session that does not descend from the registered process gets no wake, a job an
   older Limen subscribed it to included, and settles every owed job at once so it reads no record twice.
2. Receipts are the coordinator's, not a session's. A slot still names the session that heard a wake (`<session>`,
   `_advisory.<source>.<session>`, `_start.<session>`), but `src/job/wake-delivery.ts`'s `familyDelivered` and
   `onlyClaimOf` read the slot's whole family, so a `/new` session never hears again what an earlier one heard and never
   sends beside an earlier session's claim in flight. `deliveryLeft(job)` is `running | owed | nothing`;
   `completionOwed(job, record)` is the one rule of an owed completion (Decision 6), read by the hook and the alerts.
   `wake-text.ts`'s `missedStartNotice` reads the `_start` family too.
3. Start order and the summary (Change 2, Decisions 1 and 6). The first delivery waits for the registration's read,
   which Pi starts only after every `session_start` handler ran in the start tool's order (E-22), so the context
   hook's message goes first (D-156). On the coordinator's first delivery sweep the owed completions go oldest first by
   `finishedAt`; more than `SUMMARY_ABOVE` (3, a code constant, T-03) go as one message, `summaryWake`
   (`src/job/wake-text.ts`): `Limen jobs: <n> finished jobs have wakes no coordinator heard, oldest first. …`, one line
   `- <id> · <state> · <record path>` per job, then `Read each job with limen show <id> before you land it, continue it
   or leave it.` The summary claims each job's completion as the session's own slot, so its settle confirms all of
   them and no single wake goes meanwhile; `message_start` enters every pending claim of one message, and treats
   `Limen jobs` as a wake, not an owner turn. A muted session sends the summary at its first sweep after `/limen on`.
   Later sweeps send owed wakes oldest first too.
4. No live coordinator (Change 3, Decisions 3 and 6). A finished job's wake stays owed by having no receipt; no record
   field is added and `owedWake` stays R-034's. `seat/alerts.ts` gains the project event `no-coordinator`
   (`noCoordinatorAlert`): the oldest owed completion of the project, once its `finishedAt` is older than the grace and
   while `lastRegistration(root)` is absent or not live, gives `<project> no-coordinator <job id>`, keyed by the last
   registration's `startedAt`, so it rings once until a coordinator starts (and again after a coordinator started and
   ended with the wake still owed). The limits file and the registration are read only for a project with an owed wake;
   one that does not read is named and fails the run (exit 4), the other projects still alert. The grace is
   `wakeGrace` of `.agents/limen/limits.json`, in the `--timeout` form, read by `limitMs` as `prepare` and `toolStall`
   are, 15 minutes when unset (`wakeGraceMs`, `src/job/wake-delivery.ts`); a file of the older form reads as it did.
   `src/runtime/coordinator-registration.ts` gains `lastRegistration`, which `liveRegistration` now reads through.
5. The cut (Change 4). `watch` and `unwatch` are `OLD_NAMES`, `steer --running` an `OLD_FLAGS` entry and a removed
   part of `steer`'s schema, each with `next` null (no fixed successor, D-046 (1)) and the line "… was removed with
   per-session wake subscriptions (R-132); …"; `src/commands/watch.ts` and `src/job/watching.ts` are deleted
   (`git rm`); the jobs group's header is "Jobs: spawn starts a job; the others act on one job". `createJob` writes no
   subscriber file and no `notify/subscribers` folder, and every new record's `origin` is `{tab: null, pane: null,
   session: null}`; older records keep theirs, which nothing reads but the migration that wrote them. The fallback wake
   goes with its grace, its text ("The subscribed coordinator is busy. …", also the advisory's), its knob
   `LIMEN_WAKE_FALLBACK_MS` and its slot handling; `advisoryWake` loses its `fallback` argument and `completionWake` its
   route argument. The manual's "Watched jobs" section goes (its source comment named R-132), with the context
   message's snapshot; T-09's budget test is unchanged. The old subscriber folders are a leftover: the registry of
   `src/project/leftovers.ts` takes a `*` segment, and `.limen/jobs/*/notify/subscribers` lists one entry per job folder
   that holds one, which `limen init --drop-leftovers` removes, the job's other receipts kept.
6. The tab tail (Change 5) counts the project's running jobs and its finished ones since the owner's last turn, and
   only the coordinator's session writes it. The job line shows every finished job of the project until it lands or
   closes; the status line and the pane's metadata no longer say `watched` or `(unwatched)` (`2 RUNNING · <jobs>`).
7. The pane route (Change 7, Decision 5). `src/integrations/coordinator-wake.ts` keeps `promptPane` and `herdrPrompt`;
   `promptCoordinator`, `promptStartNotice`, `promptOriginPane`, `wakeMessage` and the receipts `notify/herdr-prompt`
   and `notify/herdr-start` with the slots `_herdr` and `_start._herdr` go. `finalizeJob` no longer prompts a pane, and
   its `shutdownDeadline` option, which existed for that prompt alone, goes with the wrapper's deadline; the wrapper no
   longer prompts the start notice. The group lead's pane comes from `herdrPane()` in `src/integrations/herdr.ts`,
   which refuses an unsafe `HERDR_PANE_ID` with `UNSAFE_HERDR_PANE_ID` (exit 4). `limen steer` takes one job
   (`src/job/steer-delivery.ts`). `limen show` still shows `herdr-wake` from an older job's `notify/herdr-prompt`.
8. `limen status` (Change 8, Decision 7) lists coordinators from Herdr's agent list alone; a failed list is one line,
   `unknown (Herdr's agent list failed: it exited <n>)` or `… did not read as JSON`, and the recorded-origin fallback
   is gone.
9. R-131's notes (Change 9, Decision 8). A failed read of the registration or add of the session at `session_start` is
   shown in the chat as before and written with `writeCoordinatorRefusal` (`event` `session_start`, `field` `sessions`),
   which `limen status` lists and the sweep removes; a refusal file that cannot be written is named in the chat. The
   start tool's command is `COORDINATOR_START`, exported by `src/runtime/coordinator-registration.ts` and used by
   `seat/coordinator.ts`, `src/integrations/github-claims.ts`, `src/integrations/github-doctor.ts`,
   `src/job/group-control.ts` (three messages) and `src/job/spawning.ts`.
10. Docs: `docs/commands.md` (registry sections regenerated, "Control running jobs", the environment codes),
    `docs/jobs.md` ("Wakes" rewritten, the commands block, "Land", the start notice, the limits table and list),
    `docs/herdr-status.md`, `docs/seat/README.md`, `docs/remote.md`, `docs/seat/agent-setup.md` (the alert), and
    `docs/seat/coordinator-handoff.ts` (no `limen watch`).
11. Ratchets lowered by what the ticket removed (`test/structure.test.ts`): `catch {` by 8, `.catch(() => {})` by 2,
    `throw new Error(` by 1; T-20's count of commands that take a job from 11 to 9. The `observe` function lost its
    debt suppression (split into `observeRunning`).

## Review round 1 fixes (Decision 10)

Each fix has a test that failed before it (`## Fails before` → round 1).

- F1: a failure of the coordinator's start of deliveries (`startDeliveries`, which lists the jobs folder) goes through
  `keepStartFailure` (`hook/wake.ts`), the one keeper that the registration's failures use too: the chat's warning and
  `writeCoordinatorRefusal` with `event` `session_start`, `field` `jobs`, message "wakes did not start in this session:
  <reason>", which `limen status` lists. The shutdown awaits that write: the start's promise joins `registrations`.
- F2: the start summary takes only the owed jobs for which `onlyClaimOf(job, <session>)` holds, read through the damage
  guard; a job whose completion another session's claim holds is left to that claim, and the summary's threshold of
  more than three counts these jobs.
- F3: `completionOwed` (`src/job/wake-delivery.ts`) leaves out a record that holds `landed` or `abandoned`, so neither
  the start summary nor the `no-coordinator` alert names one; `docs/jobs.md` → "Wakes" says so.
- F4: `deliveredSlots` and `claimSlots` read through `slotsIn`, which takes only `ENOENT` as no folder and throws
  BAD_DATA naming any folder that does not read ("expected a folder Limen can read"). The alerts' `noCoordinatorAlert`
  is already inside the run's guard, so the run names the project and exits 4; in the hook each job's `observe`, the
  summary's filter and each of its claims run inside `undamaged`, so the job's damage is named once and the other jobs
  go on.
- F5: a leftover found through a `*` registry path carries that path as `of` (`src/project/leftovers.ts`), and
  `limen status` shows the matches of one such path as one line, `  .limen/jobs/*/notify/subscribers (<n> matches;
  per-session wake subscriptions (R-132))`; the header still counts every file, and `limen init --drop-leftovers`
  still lists and removes each.
- F6: the s3 test that also asserted the null origin is two tests, "a job spawned from another session's shell or from
  no session wakes the registered coordinator's session once" and "a job spawned from another session's shell or from
  no session records no origin"; the removed and replaced tests are named under `## Deviations from the ticket`, and the
  D-156 order is an open point.

## Proof

D-161 (a): the tests of the scope, `tsc`, `check.mjs` and Biome; the full gate is the main session's. Runs in the plain
shell unless they say the gate's environment (`gateEnv` of `adrian-rebuild/tools/gate-env.mjs`, its private `TMPDIR`).

After review round 1's fixes (the final tree):

- AC-1: `node --test test/hook/wake.test.ts` → exit 0; tests 39, pass 39 (on this account, which is not root, so the
  unreadable-folder test runs).
- AC-2: `node --test test/u4-wake-claims.test.ts test/s3-finish-wake.test.ts test/integrations/coordinator-wake.test.ts`
  → exit 0; tests 13, pass 13.
- AC-3: `node --test test/seat/alerts.test.ts test/registry.test.ts` → exit 0; tests 109, pass 109.
- AC-4: `node --test test/config.test.ts test/cli/migrate.test.ts` → exit 0; tests 55, pass 55.
- AC-12: `node --test test/s2-herdr.test.ts test/cli/old-names.test.ts test/help.test.ts
  test/integrations/coordinator-refusals.test.ts` → exit 0; tests 63, pass 63.
- AC-8, AC-10, AC-11: the three `git grep` → exit 1 each.
- `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/hook/wake.test.ts
  test/job/wake-delivery.test.ts test/job/wake-text.test.ts test/seat/alerts.test.ts test/project/leftovers.test.ts
  test/cli/status.test.ts test/cli/init.test.ts test/s3-finish-wake.test.ts test/u4-wake-claims.test.ts
  test/integrations/coordinator-wake.test.ts test/structure.test.ts test/registry.test.ts test/fake-engine.test.ts
  test/s9-housekeeping.test.ts test/cli/old-hosted.test.ts` → exit 0; tests 370, pass 370, skipped 0.
- `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings .` and `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.

The first `DONE` (before round 1):

- AC-1: `node --test test/hook/wake.test.ts` → exit 0; tests 36, pass 36.
- AC-2: `node --test test/u4-wake-claims.test.ts test/s3-finish-wake.test.ts test/integrations/coordinator-wake.test.ts`
  → exit 0; tests 12, pass 12.
- AC-3: `node --test test/seat/alerts.test.ts test/registry.test.ts` → exit 0; tests 108, pass 108.
- AC-4: `node --test test/config.test.ts test/cli/migrate.test.ts` → exit 0; tests 55, pass 55.
- AC-12: `node --test test/s2-herdr.test.ts test/cli/old-names.test.ts test/help.test.ts
  test/integrations/coordinator-refusals.test.ts` → exit 0; tests 63, pass 63.
- AC-8: `git grep -n 'LIMEN_WAKE_FALLBACK_MS\|Do not spawn, stop, steer' -- src hook templates docs test` → exit 1.
- AC-10: `git grep -n 'promptStartNotice\|notificationSession\|subscribeSession' -- src hook` → exit 1.
- AC-11: `git grep -n 'seat/coordinator.ts start' -- src/integrations src/job` → exit 1.
- AC-7: `npx biome check --error-on-warnings .` → exit 0 (354 files); `node adrian-rebuild/tools/check.mjs` → exit 0.
- `npx tsc --noEmit` → exit 0.
- The other changed or affected files, `node --test --test-concurrency=4`: `test/project/limits.test.ts`,
  `test/job/finalize.test.ts`, `test/u3-turn-signal.test.ts`, `test/job/wake-text.test.ts`,
  `test/job/wake-delivery.test.ts` with AC-1's to AC-3's files → exit 0, tests 184, pass 184;
  `test/project/leftovers.test.ts` → exit 0, tests 24, pass 24; `test/structure.test.ts` (after its T-20 count and
  ratchets below), `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/fake-engine.test.ts`,
  `test/s9-housekeeping.test.ts`, `test/cli/old-hosted.test.ts`, `test/cli/status.test.ts`, `test/cli/init.test.ts`,
  `test/cli/group.test.ts`, `test/seat/coordinator.test.ts`, `test/job/creation.test.ts`, `test/job/spawning.test.ts`,
  `test/job/continuation.test.ts`, `test/job/group-control.test.ts`, `test/runtime/wrapper.test.ts`,
  `test/runtime/coordinator-registration.test.ts`, `test/integrations/github-claims.test.ts`, `test/parser.test.ts`
  → tests 494, pass 470, fail 24: all 24 in `test/cli/github.test.ts` (23) and `test/s10-doorbell.test.ts` (1), each
  "unsafe owner or permissions on /tmp" (`GITHUB_CONFIG`, exit 4), the plain shell's shared `/tmp` that the poller
  refuses, as R-131's outcome records; the same two files in the gate's environment → exit 0, tests 71, pass 71.
- In the gate's environment: `test/s4-steering.test.ts`, `test/s8-groups.test.ts`,
  `test/integrations/github-doctor.test.ts`, `test/integrations/github-poller.test.ts`, `test/cli/show.test.ts`,
  `test/final-line.test.ts`, `test/group-extensions.test.ts`, `test/seat/main-watch.test.ts`,
  `test/runtime/hook-set.test.ts`, `test/hook/communication.test.ts`, `test/runtime/pi-api.test.ts`,
  `test/cli/stop.test.ts`, `test/parser.test.ts`, `test/cli/status.test.ts`, `test/cli/init.test.ts` → exit 0, tests
  313, pass 313.
- The index holds only the two deletions `## Change` names, made with `git rm`: `src/commands/watch.ts`,
  `src/job/watching.ts`.
- The main session (2026-12-02, `limen-rebuild-65`): `node adrian-rebuild/tools/review-guard.mjs compare --git
  node_modules/.rebuild-review/R-132.git <ticket.md>` → exit 0; AC-6: `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-132.gate` → exit 0, tests 2211, pass 2211 (444.0 s); AC-5 below. After Decision
  10's fixes: `compare --git` → exit 0; the gate → exit 0, tests 2219, pass 2219 (487.0 s).

## Fails before

The new and changed tests were written first and run against the unchanged code (logs in the session scratchpad):

- `node --test --test-timeout=120000 --test-name-pattern='A-033: a session that does not descend|A-033: a coordinator
  started after|D-156|session start whose registration' test/hook/wake.test.ts` → exit 1; tests 5, fail 5:
  - "A-033: a session that does not descend from the registered coordinator gets no wake, also of a job an older Limen
    subscribed it to": the session got `Limen job "finished" is done (2026-12-02-not-heard-0017) …` and a claim,
    where `[[], false]` was expected;
  - "A-033: a coordinator started after four jobs finished gets one summary …" and "… after three jobs finished gets a
    wake for each, oldest first": "the condition did not hold in time" (no wake: no subscriber, and the fallback needs
    a session that owns a job);
  - "a session start whose registration does not read keeps the failure in its process's refusal file …": no refusal
    file, only the chat's warning;
  - "D-156: a coordinator started after a job finished holds the context message, then the job's wake …": "the job's
    wake recorded in a model view: not within 60 s".
- `--test-name-pattern='no-coordinator' test/seat/alerts.test.ts` → exit 1; fail 2: `[]` where
  `['synchronizer no-coordinator 2026-11-17-f002-work-b-1a2b3c4d']` (and the second ring) was expected; the third
  test, of what sends nothing, passed there as it must.
- `--test-name-pattern='limen watch, limen unwatch' test/cli/old-names.test.ts` → exit 1: the commands ran.
- `--test-name-pattern='wakeGrace' test/project/limits.test.ts` → exit 1: "SyntaxError: The requested module
  '../../src/job/wake-delivery.ts' does not provide an export named 'wakeGraceMs'".
- `--test-name-pattern='prompts no Herdr pane' test/job/finalize.test.ts` → exit 1 (the end prompted the record's pane
  and wrote `notify/herdr-prompt`).
- `--test-name-pattern='prompts no pane and records no origin' test/s2-herdr.test.ts` → exit 1.
- `node --test test/help.test.ts test/config.test.ts` → exit 1; fail 3: the two golden helps (the watch lines and the
  jobs header) and "the registry holds every name of R-015's inventory …" (`LIMEN_WAKE_FALLBACK_MS`).
- `--test-name-pattern='subscriber folder' test/project/leftovers.test.ts`, before the `*` segment → exit 1: `[]`
  where the two subscriber folders were expected.
- `node adrian-rebuild/tools/fails-before.mjs test/cli/status.test.ts` (written after the change) → exit 0,
  "fails-before: test/cli/status.test.ts fail at HEAD (exit 1)": `HEAD` printed `  unknown (Herdr agent list
  unavailable; recorded origins unconfirmed)` where `  unknown (Herdr's agent list failed: it exited 1)` is expected.

At `HEAD` the changed `test/s3-finish-wake.test.ts` waits for a delivery that never comes (its test timeout), and the
changed `test/cli/spawn.test.ts` and `test/cli/continue.test.ts` exit 4 with `UNSAFE_PI_SESSION_ID` /
`UNSAFE_HERDR_PANE_ID`; the main session's `fails-before.mjs` covers them.

The main session's run (2026-12-02, `limen-rebuild-65`): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-132.fails` → exit 0, "fails-before: test/cli/continue.test.ts,
test/cli/old-hosted.test.ts, test/cli/old-names.test.ts, test/cli/spawn.test.ts, test/cli/status.test.ts,
test/config.test.ts, test/fake-engine.test.ts, test/help.test.ts, test/hook/wake.test.ts,
test/integrations/coordinator-wake.test.ts, test/job/finalize.test.ts, test/job/wake-text.test.ts,
test/project/leftovers.test.ts, test/project/limits.test.ts, test/registry.test.ts, test/s2-herdr.test.ts,
test/s3-finish-wake.test.ts, test/s9-housekeeping.test.ts, test/seat/alerts.test.ts, test/structure.test.ts,
test/u3-turn-signal.test.ts fail at HEAD (exit 1)"; 46 tests fail there:
- continue, spawn: "a continuation from a shell whose Pi session and Herdr pane are not safe to route by records no
  origin, as its parent's"; "a spawn from a shell whose Pi session and Herdr pane are not safe to route by starts its
  job with no origin and no subscriber".
- old forms, help, registry, config: "limen watch, limen unwatch and limen steer --running refuse with one removal line
  each, exit 2 and leave .limen/ unchanged"; "an old hosted job's _uncertainty receipt is no completion: its pending
  completion wake still reaches the project's coordinator"; the two "T-19: limen --help …" goldens; "the registry
  holds every name of R-015's inventory with the kind it gives, and no other name".
- status: "limen status says on one line under Coordinator tabs that Herdr's agent list failed, and lists no recorded
  origin tab".
- the wake hook: "A-033: a session that does not descend from the registered coordinator gets no wake, also of a job
  an older Limen subscribed it to"; "A-033: a coordinator started after four jobs finished gets one summary …"; "A-033:
  a coordinator started after three jobs finished gets a wake for each, oldest first"; "D-156: a coordinator started
  after a job finished holds the context message, then the job's wake, in its model's first view"; "a session start
  whose registration does not read keeps the failure in its process's refusal file, which limen status lists"; and
  the tests whose fake coordinator now starts as the registered one: "a wake sent while a coordinator's turn runs
  enters the same run …", the three "damaged …" tests, "the toast of a done job whose older record holds open checks
  …", the two "… whose turn ends on the subscription limit …", "a stall advisory reaches a session that already heard
  …", "a held wake is delivered once …", "a limit end of an earlier session owes nothing in the next one …", "A-089:
  …", "A-090: …", the two "a wake that enters no run …".
- finalize, the Herdr route, wake text, leftovers, limits: "finalizeJob prompts no Herdr pane, also of an older record
  that names one, and claims no Herdr receipt"; "in Herdr a spawn with no mode flag runs detached under its --timeout;
  queued and ended, it prompts no pane and records no origin"; "advisoryWake ends with the record its caller read, not
  with the job's record file"; "listLeftovers names the subscriber folder of each job folder as a leftover of the cut
  subscriptions, and the drop keeps the other receipts"; `test/project/limits.test.ts` as a file (the missing export
  `wakeGraceMs`).
- finish wakes and the queue: "a job that ends done, failed or on a provider error wakes its session once, with two
  listeners on that session"; "stop, timeout and a stalled tool each end a job once and wake its session once; 80% of
  a timeout steers once"; "the tool cap of the project's limits file ends a job once and wakes its session once";
  "wakes of jobs that end while muted arrive after /limen on, in one turn, each exactly once (F042)"; "a job spawned
  from another session's shell or from no session wakes the registered coordinator's session once"; "a held gate
  starts its queued jobs by priority, …"; "a queued job tells its session once that it started, …"; "a queued job that
  ends before its session hears that it started carries the start in its one finish wake".
- alerts: "no-coordinator: a project with no live coordinator whose oldest owed wake is past the grace sends one line
  naming that job, and nothing more"; "no-coordinator: an owed wake rings once again after a coordinator started and
  ended".
- structure: "T-01: the catch-all sites in src/ and hook/ stay at most their baseline count, …"; "T-20 (4): the module
  of every handler that takes an argument of type job, …"; "T-28: every registry command has a success test …";
  "T-38: every change command without movedBy goes through the runner, …".

Review round 1 (Decision 10): each new test run against the first `DONE`'s code, before its fix (plain shell; logs in
the session scratchpad):

- `node --test --test-timeout=120000 --test-name-pattern='start of deliveries that fails|leaves out a job whose
  completion another|notify/delivered cannot be read' test/hook/wake.test.ts` → exit 1; fail 3:
  - F2, "A-033: a coordinator's start summary leaves out a job whose completion another session's claim holds in
    flight": the summary said `Limen jobs: 5 finished jobs …` and listed `2026-12-02-claimed-0026`, where four jobs
    were expected;
  - F4, "a finished job whose notify/delivered cannot be read sends no wake, the hook names it once, and the other
    job's wake comes": the first version made the folder unreadable before the session started, and the start threw
    `EACCES: permission denied, watch '…/notify/delivered'` from Node's recursive watch (Open point 6); made unreadable
    right after the start, it failed for its reason: the blocked job got its wake (`limen: finished done; …
    (2026-12-02-blocked-0031)`) and no damage was named (`[false, …]` and `0` where `[true]` and `1` were expected);
  - F1, "a coordinator's start of deliveries that fails keeps the failure in its process's refusal file, which limen
    status lists": `[]` where the process's refusal was expected. That first version stopped the session at once,
    which also kept the fixed code from starting the deliveries, so the test now first waits for the chat's
    "limen: wakes did not start in this session" warning; that version ran only after the fix (exit 0). Not run before
    the fix (observed from the code, not proven): the code before it only warned in the chat, so the wait passes and
    the refusals are `[]`; at `HEAD` the warning never comes, so the wait fails. The main session's `fails-before.mjs`
    shows which.
- `--test-name-pattern='completionOwed|deliveredSlots and claimSlots' test/job/wake-delivery.test.ts` → exit 1; fail 2:
  F3, `[true, true, true]` where `[true, false, false]` was expected (a landed and an abandoned record were owed); F4,
  `[]` where two BAD_DATA messages naming the folders were expected (both reads returned no slots).
- `--test-name-pattern='cannot be read is named' test/seat/alerts.test.ts` → exit 1; fail 1, F4: the run exited 0 and
  rang `synchronizer no-coordinator 2026-11-17-f002-work-b-1a2b3c4d` for a job whose wake was delivered, where exit 4,
  the project named and no ring were expected.
- `--test-name-pattern='one leftover line with their number' test/cli/status.test.ts` → exit 1; F5: the line
  `  .limen/jobs/2026-11-30-a-1a2b3c4d/notify/subscribers (per-session wake subscriptions (R-132))` where `  .limen/jobs/*/
  notify/subscribers (3 matches; per-session wake subscriptions (R-132))` was expected.
- F6's two s3 tests are a split of one that passed; the code did not change for them.

The main session's run after the fixes (2026-12-02, `limen-rebuild-65`): `node adrian-rebuild/tools/fails-before.mjs
--out node_modules/.rebuild-review/R-132.fails` → exit 0, the files of the first run and `test/job/wake-delivery.test.ts`
"fail at HEAD (exit 1)"; 53 tests fail there: the 46 of the first run and seven of Decision 10:
- F1: "a coordinator's start of deliveries that fails keeps the failure in its process's refusal file, which limen
  status lists" (so its final version fails at `HEAD` too);
- F2: "A-033: a coordinator's start summary leaves out a job whose completion another session's claim holds in flight";
- F3 and F4's reads: `test/job/wake-delivery.test.ts` as a file (at `HEAD` it has no `completionOwed`);
- F4: "a finished job whose notify/delivered cannot be read sends no wake, the hook names it once, and the other job's
  wake comes"; "no-coordinator: a finished job whose notify/delivered cannot be read is named, the run exits 4, and
  nothing rings";
- F5: "limen status lists the subscriber folders of all job folders as one leftover line with their number";
- F6: "a job spawned from another session's shell or from no session records no origin".

## Deviations from the ticket

1. Test files beyond Changes 6 and 10, each needed by the change: `test/project/limits.test.ts` holds the fixture test
   of an old limits file (the Migration's), since `limitMs` lives in `src/project/limits.ts` (T-29); `test/config.test.ts`
   only loses the knob. `test/project/leftovers.test.ts` holds the subscriber leftover; `test/cli/status.test.ts` the
   failed agent list (Change 8 named no test); `test/job/finalize.test.ts` the end that prompts no pane;
   `test/cli/spawn.test.ts` and `test/cli/continue.test.ts` lose their `UNSAFE_*` routing tests and gain one each that a
   spawn or continue from an unsafe shell records no origin; `test/u3-turn-signal.test.ts` and
   `test/job/wake-text.test.ts` follow the wake text's arguments; `test/fake-engine.test.ts`,
   `test/s9-housekeeping.test.ts` and `test/cli/old-hosted.test.ts` register the test process as the coordinator and
   write no subscriber; `test/structure.test.ts` and `test/registry.test.ts` drop `watch` and `unwatch` from their
   lists.
2. The R-131 refusal test sits in `test/hook/wake.test.ts`, since the hook is the writer;
   `test/integrations/coordinator-refusals.test.ts`, which tests the unchanged writer and reader, is unchanged.
   `test/u4-wake-claims.test.ts` is unchanged too: `claimDelivery` did not change.
3. "The old forms exit 2" are tested in `test/cli/old-names.test.ts` with their lines written out, as R-006's and
   R-007's; `test/registry.test.ts` checks, through its existing test, that `steer`'s schema holds the removed
   `--running`.
4. Beyond the files Change 7 names: `finalizeJob`'s `shutdownDeadline` option and the wrapper's deadline go, since
   they existed only for the Herdr wake; `seat/alerts.ts` imports `lastRegistration`, a new export of the registration
   module, because the key "once until a coordinator starts" needs the start of a registration that is gone.
5. The leftover registry gains a `*` segment (`src/project/leftovers.ts`), since the subscriber folders lie in every
   job folder; since F5 `limen status` shows all of them as one line with their number, and the drop lists each.
6. Docs beyond those Change 4 names: `docs/herdr-status.md` (watched, the tab's suffix, the agent list),
   `docs/seat/README.md`, `docs/remote.md` and `docs/seat/agent-setup.md` (the new alert), the limits table of
   `docs/jobs.md`.
7. Ratchets of `test/structure.test.ts` lowered by what this ticket removed (`catch {` 8, `.catch(() => {})` 2,
   `throw new Error(` 1), as R-102 did.
8. Round 1 (Decision 10): F4 names "the alerts' test" only; the hook's side of F4 (the damage named once) has its own
   test in `test/hook/wake.test.ts`, and the reads have one in `test/job/wake-delivery.test.ts`, beside F3's. F3 is a
   unit test of `completionOwed`, the one rule both the summary and the alert read. F5's test is in
   `test/cli/status.test.ts`; `test/project/leftovers.test.ts` expects the new `of` on each match.
9. The tests removed or replaced by this ticket (F6), each with what took its place:
   - `test/s3-finish-wake.test.ts`: "limen watch: watch and unwatch move a job's wake to another session" (removed with
     `watch` and `unwatch`; their refusal is "limen watch, limen unwatch and limen steer --running refuse with one
     removal line each, exit 2 and leave .limen/ unchanged" in `test/cli/old-names.test.ts`); "an idle owner hears a job
     whose session is gone through one fallback wake once its grace passes" (removed with the fallback wake; replaced
     by "a job spawned from another session's shell or from no session wakes the registered coordinator's session
     once" and "a job spawned from another session's shell or from no session records no origin").
   - `test/integrations/coordinator-wake.test.ts`: "the end of a record the migration wrote prompts no coordinator
     pane through Herdr" (removed with `promptCoordinator`; replaced by "finalizeJob prompts no Herdr pane, also of an
     older record that names one, and claims no Herdr receipt" in `test/job/finalize.test.ts`, and the file now tests
     what stays: "promptPane sends a prompt Herdr refused before any input once more, then stops, with one receipt line
     per attempt").
   - `test/s2-herdr.test.ts`: "in Herdr a spawn with no mode flag runs detached under its --timeout; queued, it tells
     its pane once that it started" → "… queued and ended, it prompts no pane and records no origin".
   - `test/cli/spawn.test.ts`: "UNSAFE_PI_SESSION_ID: a spawn whose PI_SESSION_ID is not safe to route by exits 4 and
     leaves the snapshot identical" and "UNSAFE_HERDR_PANE_ID: a spawn whose HERDR_PANE_ID is not safe to route by exits
     4 and leaves the snapshot identical" → "a spawn from a shell whose Pi session and Herdr pane are not safe to route
     by starts its job with no origin and no subscriber".
   - `test/cli/continue.test.ts`: "UNSAFE_HERDR_PANE_ID: the lead's continuation of a group worker from an unsafe Herdr
     pane exits 4 and leaves the snapshot identical" → "a continuation from a shell whose Pi session and Herdr pane are
     not safe to route by records no origin, as its parent's". `UNSAFE_HERDR_PANE_ID` keeps its test at `group start`
     in `test/cli/group.test.ts`.
   - Renamed, same mechanism: `test/u3-turn-signal.test.ts` "only a done job is sent to landing; a done and a fallback
     wake have the whole message, a Herdr wake past one request is not sent" → "… a done and a stopped wake have the
     whole message, a Herdr prompt past one request is not sent"; `test/cli/old-hosted.test.ts` "… its pending
     completion wake still reaches its session" → "… still reaches the project's coordinator".
   - Rewritten under their names: in `test/hook/wake.test.ts` "a limit end of an earlier session owes nothing in the
     next one: …" (its job now ends in the later session) and "a damaged progress.json: …" (its status line has no
     `(unwatched)`).

## Unmeasured

- M-01 and M-13, `unmeasured`: the coordinator's context message loses the manual's "Watched jobs" section; its size
  and budget are measured when the stage closes (the budget test passes here).
- M-08, `unmeasured`: A-033's scenario, the owner telling a restarted coordinator to look at a job that ended while it
  was down, should no longer occur; owner touchpoints per landed ticket are measured at 9.1.
- The order after a reboot, `unmeasured`: seat step 5.11 (D-156) checks that the restarted coordinator's session
  holds the context message first and the owed wake after it.
- Seat facts the fixtures stand in for, `unmeasured`: the alerts' account reads `.limen/coordinator.json`, each job's
  `notify/delivered/` and `notify/claims/`, and `.agents/limen/limits.json` by their modes through the passage its
  install grants (`--x` above `.limen/jobs`); since F4 an unreadable folder fails the alerts run (exit 4) instead of
  making a delivered wake look owed. Pi's real runner awaiting each `session_start` handler in the start tool's order (E-22) is
  what orders the context message first; the fake engine reproduces it.

## Open points

1. `limenWake`, the hook's factory, keeps its debt suppression
   (`noExcessiveLinesPerFunction: split pending`); the ticket changes the function, and T-27 (1) asks such a ticket to
   remove it, but splitting the factory is a refactor of its own. `observe` lost its suppression by the split into
   `observeRunning`.
2. A summary whose turn errored counts an attempt on each of its jobs; the next sweeps then send the still owed wakes
   one by one, oldest first, not as a second summary.
3. `limen show` still reads an older job's `notify/herdr-prompt` as `herdr-wake`; nothing writes it now.
4. `promptPane` has no caller in `src/` now (the ticket keeps it); `herdrPrompt` serves the group lead.
5. The summary text and the alert are new texts of the agent register (T-13); R-051 rewrites the wakes as a computed
   header and custom messages, the summary with them.
6. A folder below `.limen/jobs` that the coordinator's account cannot read makes the hook's `session_start` throw:
   Node's recursive `watch` of the jobs folder scans it and throws `EACCES` (seen in round 1's F4 test, Fails before).
   The hook reaches that state only when a job folder's modes change under it; the watch is older than this ticket.
7. D-156 (review round 1, note 6): the context message comes first only because the registration read the first
   delivery waits for settles on a later turn of the event loop than Pi's next `session_start` handler, which Pi
   awaits in the start tool's order (E-22) and which sends the message at once. The fake-engine test "D-156: a
   coordinator started after a job finished holds the context message, then the job's wake, in its model's first
   view" runs the real hooks in that order, but it does not show that the order would break without the wait. Seat
   step 5.11 checks the order after a reboot.
8. Review round 2, note 1: a session's first sweep, run at `session_start`, calls `observeAdvisories` before the
   registration read settles, so it delivers nothing for a coordinator and sits outside F4's `undamaged` guard; the
   advisories still arrive through `startDeliveries` and the sweeps after it. No change: the sweep is the same function
   every tick, and R-082, which splits `limenWake` (Open point 1), owns the hook's structure.
9. Review round 2, note 2: `sendSummary` names the jobs of its `free` list before each job's claim, so a claim that
   another session takes between the F2 filter and `claimDelivery`, two synchronous reads in one sweep, leaves that
   job named in the summary and woken once more; nothing is lost. No change: the window is one sweep's turn, and only
   one coordinator process writes claims.
