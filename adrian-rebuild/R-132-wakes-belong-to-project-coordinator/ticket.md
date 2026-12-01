<!-- PL: Ticket R-132 (z podziału R-050 decyzją D-179): budzenia należą do zarejestrowanego koordynatora projektu, a nie do
sesji: hook przy `session_start` po wiadomości kontekstowej (D-156) dostarcza niedostarczone budzenia od najstarszego,
powyżej kilku jako jedno podsumowanie; bez żywego koordynatora budzenie idzie na listę zaległych, a po 15 minutach
(`limits.json`) dzwonek wysyła jedno powiadomienie `no-coordinator`. Wycięte: `watch`, `unwatch`, `--running`,
`origin-tab`, budzenie zastępcze i jego tekst. Napisany 1.12 w dzień (`limen-rebuild-60`) z inwentarza
`evidence/inventories/R-050.md` §3; odczytania sesji w `## Decisions`. Stan: `ready` (D-179), za R-050. -->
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
- AC-9 (judgment): no wake depends on which session or tab spawned a job; a coordinator started late gets every
  undelivered wake after its context message; a project without a coordinator raises one alert, not one per wake.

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
