<!-- PL: Ticket R-152 (A-030, A-059, T-03, D-210): trasy ról z pliku właściciela `.agents/limen/routes.json`
w opublikowanej kopii. Spawn, continue, keeper, joby GitHub i wznowienie biorą provider, model, poziom rozumowania
i limit czasu z pliku (continue i wznowienie z zapisanej trasy rodzica). Flagi trasy są odrzucane, `LIMEN_WORKER_MODEL`
i awaryjny model znikają, rekord zapisuje faktyczną trasę z limitem czasu. Narzędzie startu koordynatora czyta jego
trasę z pliku zamiast `/etc/limen/coordinator-route.json`. Grupy zostają przy `--team` do R-077. Stan: napisany 4.12
w nocy przez `limen-rebuild-74` z inwentarza `evidence/inventories/R-062.md`; w drugim przebiegu nocy zaimplementowany,
odchylenia przyjęte jako domyślne nocne (Decyzja 7), AC-3 w dwóch wywołaniach (Decyzja 8), po rundzie 1 recenzji
poprawka F1 (Decyzja 9) i zdanie o wycofaniu rekordu w `## Rollback`. -->

# R-152 Routes per role come from `routes.json`; route flags are refused; the coordinator's route comes from the file

## Problem

Sources (quoted from `evidence/inventories/R-062.md` §0, read-only inventory at effort `high`, `3cb3e0a`):
- A-030 (medium), Decision: "fix — Routes file `.agents/limen/routes.json` (owner file): per role (coordinator, worker,
  reviewer, keeper, scout, researcher, judge, quality, group member) provider, model, reasoning level, timeout. `limen
  init` asks for them. Spawn, continue, keeper, groups and resume take the route from the file; a missing role or
  field refuses with the file and field named. The `openai-codex/…` fallback and
  `LIMEN_WORKER_MODEL`/`LIMEN_REVIEWER_MODEL` are cut. `continue` uses the parent's recorded route. The record stores
  the effective route. The `<board …>` placeholders leave the manual; the coordinator passes no route flags; route
  flags on spawn and continue are refused; a route changes only by changing the file. The coordinator start script
  reads the coordinator route from the file. Default timeouts (proposed by `limen init`): worker 90 min, reviewer 60
  min, model keeper 15 min, scout/researcher/judge 45 min. `limen stats` groups by route."
- A-059 (low), Decision: "Limits stay (time, tool calls, stall); default timeouts per role in `routes.json` (A-030)."
- T-03: settings "come only from the owner files of the published copy (`limits.json`, `routes.json`) and from
  root-owned seat files; an environment variable never overrides them"; "A setting that `limen init` asks for and that
  has no value makes the command refuse, naming the file and the field; there is no silent default."
- T-27 (2): `routes.json` goes through the boundary module; a typed error names file, field, expectation.
- D-004 and gate 2 §8: reasoning levels come from `routes.json`, set at `limen init`. D-043: spawn requires the four
  route flags and "`continue` keeps `model ?? defaultModel` until R-062". D-052 (1): `LIMEN_WORKER_MODEL` stays
  readable "until R-062". D-097 (5)(e): a quota resume "gets the parent's recorded route (A-030) and the default timeout
  of 90 min (the record holds no timeout)". D-179's reading: "until R-062 the coordinator's route comes from a
  root-owned seat file, never from flags or the environment (T-03, A-030), and a missing file refuses naming it".
- D-210 (the split, settled under D-183): R-152 takes R-062's routes and settles the inventory's open points 7–14, 25,
  26 and 28; `limen init` asking is R-153.
- Notes under `## Tickets`: the seat's continuation of 2026-11-20 failed in 3 s, since "a continuation inherits no route
  from its parent … the routes of R-062 cover `continue`, which takes the parent's recorded route"; R-034 OP 4: "a
  parent with a `null` model resumes on `defaultModel()`, where the routes of R-062 decide"; R-015: the two variables
  stay "until R-062 brings `routes.json`; dropping them first would make the silent fallback of A-030 the default".

Facts at `3cb3e0a` (inventory §2, §4, §6–§8; R-062, R-140, R-141 and R-142 of the night of 2026-12-03/04 moved some
lines, so the implementer reads the places at `HEAD`):
1. No code reads `routes.json`; `src/project/owner-files.ts:22` lists `.agents/limen/routes.json` as an owner file;
   `src/project/limits.ts` reads the published copy's `limits.json` (`limitsFile`, `promptRoot`), the pattern a second
   owner file follows (R-137).
2. Spawn, keeper and the GitHub jobs require `--engine`, `--provider`, `--model`, `--thinking` (`ROUTE`, `DASHED_ROUTE`,
   `src/registry.ts:184-192`, `:236`, `:722`, `:925-946`); `--timeout` sets `LIMEN_TIMEOUT_MS`, else the wrapper's
   90 min (`src/job/spawning.ts:698-699`, `src/runtime/wrapper.ts:56,214`); keeper's default 20 min
   (`src/commands/keeper.ts:40,154`); the values reach the wrapper as transport `LIMEN_PROVIDER`, `LIMEN_MODEL`,
   `LIMEN_THINKING`.
3. `continue`: route flags optional (`src/registry.ts:352-354`), `const chosenModel = model ?? defaultModel();`
   (`src/job/continuation.ts:256-257`), provider and thinking not inherited (`:609-610`), the engine the parent's
   (`:270`); a group member's continue needs the team's route as flags (`GROUP_ROUTE`, `:431-438`).
4. `defaultModel()` (`src/runtime/engine.ts:79-85`): `exception("LIMEN_WORKER_MODEL")?.trim() ||
   "openai-codex/gpt-6-astra:high"`; `LIMEN_WORKER_MODEL` is the one `exception` left (`src/config.ts:145-150`, `until:
   "R-062"`, `crosses: true`); `limen status` lists it as read until a ticket replaces it (`src/project/summary.ts:345-363`).
5. The quota resume passes the parent's recorded engine, provider, model and thinking (`src/runtime/resuming.ts:156-172`);
   a null model falls to `defaultModel()`; no timeout.
6. The record: `route: {engine, model, provider, thinking}`, each string or null (`src/job/record.ts:166-172`,
   validator `:1344-1351`), no timeout; `RECORD_VERSION = 1` (`:44`).
7. The owner-facing coordinator's route: root's seat file `/etc/limen/coordinator-route.json` (`seat/units.ts:18-23`,
   "until routes come from an owner file (R-062)"), read by `readRoute` (`seat/coordinator.ts:291-315`: root's alone,
   exactly `provider`, `model`, `thinking`, one word each), refusal `COORDINATOR_ROUTE` (exit 4); its argv
   (`src/runtime/coordinator-session.ts:84-95`). The file is seat-wide; `routes.json` is per project.
8. Role table (`src/runtime/roles.ts:45-54`): `worker`, `reviewer`, `judge`, `researcher`, `quality`, `keeper`,
   `coordinator` (a group's team, "not the owner-facing coordinator", `:40-44`), `group-member`; A-030's `scout` was cut
   (R-009). Group start takes each team's route from `--team ENGINE:PROVIDER/MODEL:THINKING`
   (`src/job/group-control.ts:81-88`); `templates/modules/group/manual.md:4` runs "several models on one task".
9. The GitHub claim text tells the coordinator `--engine <board engine> --provider <board provider> --model <board
   model> --thinking <board reasoning>` (`src/integrations/github-claims.ts:540`); `<board` stands 5× in
   `templates/manual.md`, 3× in `templates/modules/research/manual.md`, 1× in `templates/modules/github/manual.md`;
   `templates/manual.md` marks Policy precedence (`:36`), Routes (`:56`), Default loop (`:107`) and Recovery (`:156`)
   `removed by R-062` for A-030 (`test/templates.test.ts` holds the `removed by` table and T-09's budgets).
10. Docs: `docs/setup.md:109-117` ("The board records the engine, provider, model, and reasoning level for each role",
   "Package fallbacks"), `:161` (the coordinator's route file), `:188-200` (owner files); `docs/commands.md`;
   `docs/seat/README.md:37,162`; `docs/seat/agent-setup.md`; `README.md:43,58`.
11. Tests pass routes through `test/plant.ts`'s `ROUTE` and `routed()` (`:837-843`) and `spawnJob` (`:846-852`):
   204 uses in 34 files; `src/old-names.ts` holds `OLD_FLAGS` (a removed flag refuses with its line, T-18).

Rules: A-030, A-059, T-03, T-27 (2), T-18 (old names refuse), T-01, T-02/T-37, T-09 (role prompt budgets), T-28 (3)-(4),
z. 2, z. 16 (no session changes its own route).

## Change

1. `.agents/limen/routes.json` in the published copy, read by one module (`src/project/routes.ts`, created; a basename
   no other file has, D-189) through the boundary module, at each start (never a running job): one object whose keys
   are the roles `coordinator` (the owner-facing coordinator), `worker`, `reviewer`, `keeper`, `researcher`, `judge` and
   `quality`; each entry `provider`, `model`, `thinking` (one word each, as the seat file's), and for every role but
   `coordinator` `timeout` (the `--timeout` duration form). A start reads only its role's entry: a missing file, a text
   that is not a JSON object, a missing role or a missing or invalid field refuses that start with `ROUTE_MISSING`
   (environment, exit 4), naming the copy's file, the role and the field and that the owner changes it through
   `land-owner`; `next` null. An unknown key or field is ignored and named in the coordinator's context message, as
   R-062 names the limits file's (one line, only when there is one). No environment variable and no flag sets a route.
2. Spawn (worker and review), keeper and `github review`/`work` take the role's route and timeout from the file; the
   flags `--engine`, `--provider`, `--model`, `--thinking` and `--timeout` leave their registry entries and refuse with
   a line of `OLD_FLAGS` naming `routes.json` (T-18); the engine is Pi, the one engine.
3. `continue` and the sweep's quota resume take the parent's recorded route and timeout; a field the parent's record
   holds as null (records before D-043, or before this ticket's timeout) takes the role's entry from the file; route
   flags on `continue` refuse as in item 2. `defaultModel()`, the `openai-codex/…` fallback and
   `LIMEN_WORKER_MODEL`'s `exception` go; the name becomes removed with `routes.json` as its replacement, so `limen
   status` names it as no longer read.
4. The record's `route` gains `timeout` (milliseconds or null), written at every start with the effective values;
   absent in an older record it reads as null, so `RECORD_VERSION` stays 1 and no old record is migrated.
5. The coordinator's start tool (`seat/coordinator.ts`) reads the project's `coordinator` entry from its published
   `routes.json` instead of `/etc/limen/coordinator-route.json`; its refusal stays `COORDINATOR_ROUTE` (exit 4), naming
   the copy's file and field; `readRoute`'s seat file, its constant in `seat/units.ts` and their tests go.
6. Groups keep `--team ENGINE:PROVIDER/MODEL:THINKING` and `GROUP_ROUTE` (Decision 3): unchanged here.
7. The claim text (`src/integrations/github-claims.ts`), the `<board …>` placeholders and the `templates/` passages
   marked `removed by R-062` for A-030 leave, the coordinator passing no route flag, with T-09's budget test green and
   the `removed by` table updated; docs of fact 10 say where routes come from.
8. `limen migrate`'s report (as R-062's lines): one line when the copy has no `routes.json`, and one per missing
   `coordinator`, `worker` or `reviewer` entry; it writes no owner file (D-182 (2)-(3)).
9. Tests first, failing at `HEAD` (T-28 (4)): the routes reader accepts a full file and refuses each missing role and
   field with its name (`test/project/routes.test.ts`, created); a spawn takes the worker's route and timeout from the
   file and writes them into the record; a spawn with `--model` or `--timeout` refuses with the `OLD_FLAGS` line; a
   spawn with no `routes.json` refuses `ROUTE_MISSING` and writes no job folder; `continue` of a parent with a recorded
   route uses it, provider and thinking included, and one with a null model takes the file's; the resume does the same;
   `LIMEN_WORKER_MODEL` set changes nothing; the start tool takes the coordinator's route from the copy's file and
   refuses `COORDINATOR_ROUTE` without it; `limen migrate --dry-run` names a missing `routes.json`. The plant's copy
   holds a `routes.json`, and `routed()` and `spawnJob` stop passing route flags.

## Out of scope

- `limen init` asking for the routes and writing the file: R-153 (D-210).
- Groups' routes (`--team`, A-030's "group member"): R-077, which rewrites the group module (Decision 3).
- Block `engine`'s check of the coordinator's route file in `adrian-rebuild/tools/seat-check.mjs`: a `Tools:` change
  after this ticket (the main session's, as D-207 (3)).
- `plan.md` → `## Deployment` (the main session's, at the commit: the order of 6.0 and 6.1 below).

## Acceptance

- AC-1: `node --test test/project/routes.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/runtime/resuming.test.ts` → exit 0.
- AC-2: `node --test test/seat/coordinator.test.ts test/cli/keeper.test.ts test/cli/github.test.ts test/config.test.ts test/cli/status.test.ts test/templates.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-152.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-152.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'gpt-6-astra' -e 'coordinator-route.json' -e '<board ' -- src seat templates` → exit 1 (exit 0 at
  `3cb3e0a`).
- AC-7 (judgment): every start (spawn, review, keeper, GitHub job, continue, resume, the coordinator's start) takes its
  route only from the published `routes.json` or the parent's record; no flag or environment variable sets one; a
  missing role or field refuses naming the file, the role and the field.

## Migration

The CLI forms with route flags refuse with their `OLD_FLAGS` line (T-18). On the seat, before 6.0's deployment of
a0.6.0, each project's `routes.json` (all seven roles) and `limits.json`'s `maxJobs` (R-062) reach the copy through the
owner channel's `land-owner` (the old release ignores both); after 6.0, `limen migrate --dry-run` names any that are
missing, the coordinators start by the start tool from the copy's file, and root removes
`/etc/limen/coordinator-route.json` (6.1). Old records read with a null timeout.

## Risk

- A project whose copy lacks `routes.json` can start no job and no coordinator after a0.6.0; the deployment publishes
  it first, and the refusal names the file and field.
- The coordinator can no longer give a long job more time with `--timeout`; the owner raises the role's timeout in the
  file (A-030: "a route changes only by changing the file").
- A large fixture change (`routed()` in 34 files); `npx tsc --noEmit` and the gate catch a missed one.

## Rollback

`git revert $(git log --format=%H --grep='^R-152:' adrian-rebuild --)`; on the seat, the deployment of the tag before
and root's `/etc/limen/coordinator-route.json` written again by 5.3. After a revert, a record this change wrote holds
`route.timeout`, which the older release refuses as `BAD_DATA` (D-079), as R-029's and R-035's new fields are; the
rollback of a format change is the snapshot of `## Deployment` 0.1 (`## Stages` → conventions; review round 1, note 1).

## Decisions

Settled when the ticket was written (2026-12-04, at night by day session `limen-rebuild-74`, under D-183 from the
inventory's open points; D-186's test: each follows from A-030, T-03 or the sources; each Adrian's to overturn):
1. The coordinator's route moves into `routes.json` (open point 7; A-030, D-179's "until R-062"); the deployment
   publishes the file before a0.6.0 so the coordinators can start, and root removes the seat file in 6.1.
2. The file's keys are `coordinator` (owner-facing, A-030's sense), `worker`, `reviewer`, `keeper`, `researcher`,
   `judge`, `quality`; the group's `coordinator` and `group-member` roles get no key while groups keep `--team`, so no
   key names two roles (open point 8; T-18). A start refuses only on its own role's missing entry (open point 9).
   The engine is not a field: Pi is the one engine, and `--engine` refuses with the other route flags (open point 10).
3. Groups keep `--team` until R-077 rewrites the group module, since a group's teams run different models by design
   and the module is off by default; R-077 carries A-030's "groups take the route from the file" (open point 12; a note
   under `## Tickets` → R-077).
4. Route flags, `--timeout` included, refuse on spawn, continue, keeper and the GitHub jobs with an `OLD_FLAGS` line
   (open point 11; A-030 lists timeout in the route and "a route changes only by changing the file").
5. `continue` and the resume use the parent's recorded route; a null field takes the file's entry for the role (open
   point 13); the record's `route` gains an optional `timeout`, read as null when absent, with no version bump (open
   point 14).
6. `LIMEN_WORKER_MODEL` becomes a removed name (open point 25); `limen migrate` reports a missing `routes.json` or core
   role and writes no owner file (open point 26); the claim text stops naming route flags (open point 28).

Settled by the night of 2026-12-04 (run 2, the main session), night defaults for Adrian to confirm in the morning
(D-054 (2); D-183):
7. The implementer's deviations 1–8 in `outcome.md` are accepted. Deviation 1 is D-054 (2) (a): Change 6 keeps
   `GROUP_ROUTE`, which checked that a team's spawn and continue flags named its team's route, while Changes 2–3 and
   Decision 4 refuse those flags; so a group's job takes its team's recorded route from the run (`--team`, Decision 3)
   and a member's continuation its parent's record, `GROUP_ROUTE` goes, and `--team` and `GROUP_NO_ROUTE` stay.
   Deviations 2–8 are D-054 (2) (b), technical choices inside `## Change`: provider, model and reasoning level are
   taken together from the record or together from the file, so a recorded provider never runs with the file's model
   (the timeout alone); `ENGINE_MISMATCH` goes with `continue --engine`; the last `exception` kind of `src/config.ts`
   goes with `LIMEN_WORKER_MODEL`; an unreadable routes file refuses `ROUTE_MISSING`; the role's checks come before
   the routes file; the `<board …>` flags of the Spec keeper section and the research manual leave for AC-6; the start
   tool's seat-file test goes.
8. AC-3 runs as two calls of the same tool, each with the changed test files it covers and `test/plant.ts`, since one
   call over all 30 changed test files ends its test run at 599.2 s and is killed at the session's 600 s command limit
   before it writes its verdict (`test/s8-groups.test.ts` alone waits 502 s at `HEAD` on tests that time out at
   180 s): `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-152.fails-1
   test/s8-groups.test.ts test/plant.ts` and `… --out node_modules/.rebuild-review/R-152.fails-2` with the other 29
   files, `test/plant.ts` and the reference `test/runtime/context-message/owner-facing-coordinator.md`; both must exit
   0. D-054 (2) (a): the criterion as written cannot finish under the command limit, and two calls check every file it
   checks.

Review round 1 (2026-12-04, night run 2; `review.md` → Round 1), the findings to fix:
9. F1 (note 2): a routes file that exists but cannot be read (any failure but ENOENT and ENOTDIR) refuses with a
   message that names the file and the reason and says that the owner changes it through the owner channel's
   `land-owner`, naming no role and no field, as `src/project/limits.ts` words its own unreadable file; so `jobRoute`
   (`ROUTE_MISSING`), `coordinatorRoute` (`COORDINATOR_ROUTE`) and `ignoredRoutes` (the coordinator's context message,
   `ROUTE_MISSING`) give that message alike, and `ignoredRoutes` no longer reads the file as the worker's. A test first,
   failing before the fix: with the copy's routes file unreadable (a folder at its path), the refusal of `jobRoute`
   and of `ignoredRoutes` names the file and no role (`test/project/routes.test.ts`). Notes 3 and 4 go to R-077 and
   R-078 (D-092); note 1 is fixed in `## Rollback` by the main session.
