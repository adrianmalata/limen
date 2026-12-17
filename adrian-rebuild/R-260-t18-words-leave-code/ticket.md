<!-- PL: Ticket R-260 (etap 9, z D-280, wydzielony z R-085): słowa T-18 znikają z identyfikatorów i tekstów kodu (pulse,
cabinet, doorbell, plant, keeper, „machine” jako seat, „owner-facing coordinator” i „lead” grupy), dane zapisane przez
starszego Limena dalej się czytają (znacznik zadania GitHub, rodzaj węzła Picture); skan T-18 dokłada potem R-085.
Stan: napisany 17.12, sprawdzony przy `ae60fadf`; `ready (D-280)`, po R-259. -->

# R-260 T-18's words leave the code: identifiers and texts say project, activity, group registry and the GitHub module
Vision: V-7

## Problem

- T-18: "Terms: plant → project; … "machine" as its synonym goes (`src/runtime/start-queue.ts:15`); … keeper goes …;
  pulse → activity; cabinet → plain names (group registry, summary line); doorbell → the GitHub module; bell → alerts";
  its Check: "the T-14 script rejects plant, pulse, cabinet, doorbell, bell and keeper in user-facing text and in
  identifiers; the glossary holds seat, land and wake; … the same script also scans the generated help text".
- D-146 (2): R-085 "renames T-18's code identifiers left at its time (`pulse`, `keeper`, `cabinet`, `doorbell`,
  `PLANT_LIMITS`, `plantLimits`; "owner-facing coordinator" or "lead" in nine places, four of them refusal messages;
  `src/project/inherit.ts`, which inherits nothing) and adds T-18's check"; D-280 moves the renames to R-260 and keeps the check in R-085. The note of
  R-131 note 6: "R-131 adds `doorbellCoordinator`, `type Doorbell`, the registry's `DOORBELL` and "where the doorbell
  prompts" in the `GITHUB_NO_COORDINATOR` message, connect's line and the doctor's repair line".
- At `a1d69592`: the words in about 40 files of `src/`, `hook/`, `seat/`, `bin/` and `templates/` (the most in
  `src/picture/picture-model.ts`, `src/spec/series.ts`, `src/project/routes.ts`, `src/job/spawning.ts`,
  `src/job/statistics.ts`, `hook/wake.ts`, `src/project/limits.ts`); `PLANT_LIMITS` and `PLANT_ROUTES` name the files
  `limits.json` and `routes.json`; `src/job/group-cabinet.ts`; `Pulse`, `derivePulse` (`src/job/job.ts`, `hook/wake.ts`);
  messages "GitHub doorbell …" (`src/integrations/github-coordinator.ts`, `github-claims.ts`); "owner-facing
  coordinator" (`src/config.ts`, `src/job/record.ts`, `src/project/routes.ts`, `src/runtime/hook-set.ts`,
  `src/runtime/roles.ts`); the group's `lead` (`hook/group-peer.ts`, `hook/wake.ts` `leadIdle`, `src/commands/group.ts`,
  the group registry's fields `lead` and `leadPane`).
- Data an older Limen wrote that holds a word: the first line of a GitHub job's `task.md`, "GitHub doorbell:
  <repo>#<id>" (`githubMarker`, `src/integrations/github-review.ts`), which the claim's check matches with `startsWith`;
  Picture's node kind `plant` (`KINDS`, `src/picture/picture-model.ts`; `kind: plant` in a map's node files); the cut
  route `keeper` (`CUT_ROUTE`, `src/project/routes.ts`) and the leftover name `keeper` (`src/project/leftovers.ts`), which
  name what an older Limen wrote; the group registry's `lead` and `leadPane` fields in a group's run file.

## Change

1. **Names.** Every identifier and every user-facing text of `src/`, `hook/`, `seat/`, `bin/` and `templates/` (and the
   names `test/` imports from them) says T-18's word: project, activity, group registry or summary line, the GitHub
   module, coordinator for "owner-facing coordinator" and the group's lead; "machine" goes where it stands for the seat
   (it stays where it means the computer, as in "Seat: all projects on this machine", T-19); `src/project/inherit.ts` is
   named after what it holds; `src/job/group-cabinet.ts` after the group registry. "lead" as `--note`'s part (T-07) and
   "lead time" (M-06) stay.
2. **Data an older Limen wrote** (settled in `## Decisions` 1): new GitHub jobs' `task.md` start with the new marker,
   and the claim's check accepts the old one too, a named constant of the old marker; `limen migrate` rewrites Picture's
   node kind `plant` to `project` in a project's map, and the map's reader names an old kind with `limen migrate` as
   its step; the group run file's `lead` and `leadPane` are read under their old names as well and written under the
   new ones; `CUT_ROUTE` and the leftover name keep `keeper`, the name an older Limen wrote. Each has a fixture test.

## Out of scope

- `docs/` (R-081); help summaries, the table of old names and T-18's scan (R-085, after this ticket); the test
  fixture's names (R-259).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/cli/github.test.ts test/cli/picture.test.ts test/cli/migrate.test.ts test/cli/group.test.ts test/hook/wake.test.ts` → exit 0.
- AC-2: `git grep -n -w -E 'Pulse|derivePulse|pulseOf|pulses|cabinet|Doorbell|DOORBELL|doorbellCoordinator|PLANT_LIMITS|PLANT_ROUTES|plantLimits|PlantLimits' -- src hook seat bin templates` → exit 1 (no match).
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src hook seat bin test` → exit 0.
- AC-5 (judgment): every old word left in the code is a named constant of data an older Limen wrote, with a test that
  reads it; `outcome.md` lists them for R-085's scan; no message names the GitHub module "doorbell" or the coordinator "owner-facing".

## Migration

Change 2: `limen migrate`'s step for Picture's node kind, with its fixture test; the GitHub marker and the group run
file are read in both forms, each with a fixture test of an old file.

## Risk

- A missed reader of an old word would read an older Limen's file as damaged; Change 2's fixture tests cover each file
  that holds one, and `outcome.md` names every such word.

## Rollback

`git revert $(git log --format=%H --grep='^R-260:' adrian-rebuild --)` (+ the map's kind rewritten back by hand, if
a project ran `limen migrate`).

## Decisions

1. (2026-12-17, settled by `limen-rebuild-127` under D-183 and D-186; Adrian's to overturn; D-279 (1)'s settled item on
   the data an older Limen wrote) A file a job or a project still holds is read in both forms where Limen alone reads it
   (the GitHub marker, the group run file), since no step of the owner's is needed; Picture's map is the project's own
   data, which the project's owner may read, so `limen migrate` rewrites it once, as it does tickets and records.
