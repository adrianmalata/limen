<!-- PL: Wynik R-260 (18.12, przy 49b45e95, przebieg nocny D-279; bramka zielona, recenzja PASS w rundzie 1):
słowa T-18 zniknęły z identyfikatorów i tekstów kodu (project, activity, rejestr grupy, moduł GitHub, koordynator),
a moduły przeniesiono do `src/project/limen-package.ts` i `src/job/group-registry.ts` z testami. Dane starszego
Limena dalej się czytają: stary znacznik zadania GitHub, pola `lead`/`leadPane` pliku grupy (zapisywane już pod nowymi
nazwami) i rodzaj węzła `plant` mapy Picture, który czytnik nazywa błędem z krokiem `limen migrate`, a nowy krok
migracji przepisuje raz. Zostają nazwane stałe starych danych dla skanu R-085. -->

# R-260 outcome

## What was done

Change 1 (names) and Change 2 (data an older Limen wrote), at `49b45e95`. 72 files of `src/`, `hook/`, `seat/`, `bin/`
and `templates/` and 37 of `test/` changed; the index holds the four moves of Change 1 and nothing else:
`git mv src/project/inherit.ts src/project/limen-package.ts`, `git mv test/project/inherit.test.ts
test/project/limen-package.test.ts`, `git mv src/job/group-cabinet.ts src/job/group-registry.ts`, `git mv
test/job/group-cabinet.test.ts test/job/group-registry.test.ts`; every import, path list and comment follows them
(`test/structure.test.ts`'s `READ_WAITS`, `JOB_ID_PATTERN_EXCEPTIONS` and the D3 comment by equality, no baseline
raised). `src/project/limen-package.ts` gains a two-line header saying what it holds.

### New identifiers (code)

| Old | New | Where |
| --- | --- | --- |
| `PLANT_LIMITS`, `PLANT_ROUTES` | `PROJECT_LIMITS`, `PROJECT_ROUTES` | `src/project/limits.ts`, `src/project/routes.ts` and every importer, `bin/limen-group-fixture.mjs` |
| `plantLimits`, `type PlantLimits` | `projectLimits`, `type ProjectLimits` | `src/project/limits.ts` and every caller |
| `type Pulse`, `derivePulse` | `type JobActivity`, `deriveActivity` | `src/job/job.ts` (`Activity` is taken by `src/runtime/stream.ts`) |
| `JobView.pulse`, `ShownJob.pulse`, `JobFacts.pulse`, `runningPulse` | `activity`, `runningActivity` | `src/job/job.ts`, `view.ts`, `listing.ts`, `src/project/owner-view.ts`, `summary.ts` |
| `pulseOf`, `pulses`, `leadIdle` | `activityOf`, `activities`, `coordinatorIdle` | `hook/wake.ts` |
| `doorbellCoordinator`, `type Doorbell`, `DOORBELL` | `githubCoordinator`, `type GithubCoordinator`, `GITHUB_COORDINATOR` | `src/integrations/github-coordinator.ts`, `src/registry.ts` |
| `doorbellStatus`, `connectDoorbell`, `disconnectDoorbell`, `doorbellPrompt` | `githubStatus`, `connectGithub`, `disconnectGithub`, `claimPrompt` | `src/integrations/github-copy.ts`, `github-claims.ts`, `src/commands/github*.ts` |
| refusal code `SPAWN_LEAD_ROLE` | `SPAWN_COORDINATOR_ROLE` | `src/job/spawning.ts`, `src/registry.ts` |
| `GroupRun.lead`, `GroupRun.leadPane` | `coordinatorSession`, `coordinatorPane` | `src/job/group-registry.ts` |
| `GROUP_LEADS`, local `leads` | `OLDER_GROUP_REGISTRATIONS`, `registrations` | `src/job/migration.ts` |
| `rootPlant`, `readPlant`, `plants`, `plant`, `plantIds`, `plantEnd`, `plantTitle` | `rootRecord`, `readRoot`, `roots`, `root`, `rootIds`, `rootEnd`, `rootTitle` | `src/picture/picture-model.ts` |
| parameters and locals `plant`, `plants`, `NewTicketPlan.plant` | `project`, `projects` | `src/spec/series.ts`, `ticket-folders.ts`, `ticket-check.ts` |
| local `cabinet` | `group` | `src/job/group-events.ts` |

New names of Change 2: `MARKER_WORDS`, `OLDER_GITHUB_MARKER`, `carriesMarker` and `githubMarker`'s second parameter
`words` (`src/integrations/github-review.ts`); `PROJECT_KIND` (exported), `OLDER_PROJECT_KIND`, `namesRoot`, `readKind`
(`src/picture/picture-model.ts`); `rewriteOlderKinds`, `withKindLine` (`src/picture/ticket-map.ts`); `pictureModule`,
`rewriteMapKinds`, `MapCheck.rewriteOlderKinds` (`src/spec/map-check.ts`); `MigrationReport.map`
(`src/job/migration.ts`); `OLDER_RUN_FIELDS`, `OLDER_FIELD_NAMES`, `coordinatorFields` (`src/job/group-registry.ts`);
`OLDER_COORDINATOR_ROLE` (`src/job/spawning.ts`).

Names of `test/`: `MARKER_104`, `handoffSeat` (was `doorbell`), `githubSeat` (was `doorbellSeat`) in
`test/cli/github.test.ts`; `groupFolderOf`/`groupFolder` (was `cabinetOf`/`cabinet`) and `OLDER_SESSION` (was
`LEAD_SESSION`) in `test/cli/group.test.ts`; `CUT_ROUTE_LINE` (was `KEEPER_ROUTE`), `ROOT_NODE`, `mapLines`,
`olderRootNode` in `test/cli/migrate.test.ts`; `NO_ROOT_FILES` (was `NO_PLANT_FILES`) and the golden key `rootless`
(was `unplanted`) in `test/picture/`; `reader` (was `lead`) in `test/job/group-events.test.ts`; `folder`/`groupFolder`
(was `cabinet`) in `test/job/group-control.test.ts`, `test/project/project-wake.test.ts`; `registration` (was `lead`)
in `test/hook/group-peer.test.ts`; `rootNode` (was `plant`) in `test/picture/ticket-map.test.ts`.

### Changed messages (each meaning kept, only the word)

1. `GITHUB_PRIVILEGED` (three): "GitHub doorbell refuses a root coordinator" / "requires a worker account outside sudo,
   wheel and admin groups" / "refuses an account with noninteractive sudo access" → "the GitHub module refuses …" /
   "the GitHub module requires …" / "the GitHub module refuses …".
2. `GITHUB_NO_COORDINATOR`: "…, runs in no Herdr pane, where the doorbell prompts; …" → "…, where the GitHub module
   prompts; …".
3. `github disconnect`: "GitHub doorbell disconnected; prior claims retained for inspection" → "GitHub module
   disconnected; …"; `github status`: "GitHub doorbell disconnected" → "GitHub module disconnected".
4. `github connect`'s line: "… so the doorbell prompts it once it does" → "… so the GitHub module prompts it once it
   does"; `github doctor`'s repair: "… the doorbell prompts the pane its registration names" → "… the GitHub module
   prompts …".
5. The coordinator's prompt of `github deliver`: "GitHub doorbell request. …" → "GitHub module request. …".
6. The first line of a GitHub job's task: "GitHub doorbell: <repo>#<id>" → "GitHub module: <repo>#<id>".
7. `GROUP_CONTEXT`: "group identity does not match the canonical cabinet" → "… does not match the group registry".
8. `SPAWN_COORDINATOR_ROLE`: "refusing spawn coordinator/lead: …" → "refusing spawn <the role given>: …", the rest the
   same.
9. `limen migrate`: "group leads: .limen/group-leads/ is left over from the lead hook, which Limen no longer runs, and
   nothing reads it; remove it" → "group registrations: .limen/group-leads/ is left over from the hook an older Limen
   ran in a group's coordinator, which Limen no longer runs, and nothing reads it; remove it".
10. Picture's diagnostics: `plant.missing` → `project.missing` ('no file has "kind: project"; …'); `plant.multiple` →
    `project.multiple` ("a second project node; …"); '"parent" of a plant must be null' → '"parent" of the project node
    must be null'; `plant.bad-revision` → `project.bad-revision`; `edge.plant` → `edge.project` ('edge touches the
    project node "<id>"; edge dropped'); `ticket.unknown-touch` "… a module or project file …"; `node.unknown-kind`
    lists `project` (from `KINDS`).
11. `PICTURE_NO_MAP`: "… has no plant file (nodes/*.md with "kind: plant") …" → "… has no project file (nodes/*.md with
    "kind: project") …"; `TICKET_CHECK_FAILED` of `ticket new --touches`: "… a module or plant file …" → "… a module or
    project file …".
12. `src/config.ts`, the removed `LIMEN_COORDINATOR`'s `carries`: "1 in the owner-facing coordinator's session, …" →
    "1 in the coordinator's session, …".
13. `templates/picture/CONTRACT.md`: the kind `project`, "the project root", "(project, new)", "the project node".
14. Comments: plant → project, pulse → activity, cabinet → group lock / group folder / group registry, doorbell → the
    GitHub module, "owner-facing coordinator" → coordinator / the project's coordinator, the group's lead → the group's
    coordinator, keeper → the spec role R-165 cut, and the verb "planted" → "placed" (`src/atomic-write.ts`,
    `src/project/owner-files.ts`, `seat/alerts.ts`, `seat/github-setup.ts`, `seat/owner-channel.ts`).

Messages that name `PROJECT_LIMITS` or `PROJECT_ROUTES` keep their text: the constants hold the same paths.

### Change 2: data an older Limen wrote

- GitHub marker: a new job's task opens with `githubMarker(claim)`, "GitHub module: <repo>#<id>"; `markedJob` takes a
  task that opens with that or with `OLDER_GITHUB_MARKER`'s words (`carriesMarker`), so a job an older Limen started
  for a claim still answers it.
- Picture's node kind: `KINDS` holds `project`. The map's reader (`readKind`) takes a file of `kind: plant` as the
  project's root with one error, `node.older-kind`, 'kind "plant" is the kind an older Limen gave the project's root
  node; fix: run limen migrate, which rewrites it to "project"', so the map stays usable and `--strict` refuses until
  the migration. `picture build --dir` recognizes a map folder by a root node of either kind (`namesRoot`).
- `limen migrate`'s map step: planned in validate (`view.hold` of `rewriteMapKinds(root, true)`, held for apply's
  re-check under the jobs lock) and written in apply after the hook on `main`, before the job steps
  (`rewriteMapKinds(root, false)`), through the seam's one import call of the Picture module (`pictureModule`); each
  graph file whose `kind` is the older one gets its `kind` line alone rewritten, written whole through a temporary file
  and a rename, as `rewriteSources` writes one. Report: "map: .limen/picture/nodes/<file>:<line>: rewrote kind plant to
  project", with `--dry-run` "would rewrite …", whose `next` is then `limen migrate`; a second run finds nothing and
  prints no map line.
- Group run file: `runOf` takes `coordinatorSession` and `coordinatorPane`, else `lead` and `leadPane`
  (`OLDER_RUN_FIELDS`), and leaves the older names out of the run it gives, so every writer of the run (`saveJson` of
  the run read) writes the names of now alone.
- `CUT_ROUTE = "keeper"` and the leftover `"keeper"` stay, each the name an older Limen wrote.

### Old words left in the code, for R-085's scan

| Constant | Value | Where | The test that reads an old file |
| --- | --- | --- | --- |
| `OLDER_GITHUB_MARKER` | "GitHub doorbell" | `src/integrations/github-review.ts` | `test/cli/github.test.ts` "github work on a claim whose archived job has the older marker names that job and starts none" |
| `OLDER_PROJECT_KIND` | "plant" | `src/picture/picture-model.ts` | `test/cli/picture.test.ts` "PICTURE_INVALID: picture build --strict of a root node of the older kind names limen migrate"; `test/cli/migrate.test.ts` "limen migrate: rewrites the older kind of the map's root node to project, once" and "--dry-run names the map's root node of the older kind, …" |
| `CUT_ROUTE` | "keeper" | `src/project/routes.ts` | `test/project/routes.test.ts` "a keeper route is no role of the file: …"; `test/cli/migrate.test.ts` "the report of both runs names the route of the cut spec role …" |
| `ROLE_COPIES` entry | "keeper" | `src/project/leftovers.ts` | `test/project/leftovers.test.ts` (`REMOVED_ROLES`) |

The group's lead, not in T-18's list of banned words but named by Change 1, stays only as such constants too:
`OLDER_RUN_FIELDS` ("lead", "leadPane"; `test/cli/group.test.ts` "a run file written before R-206 keeps its
coordinator's session and pane under their names of now", `test/job/group-registry.test.ts`),
`OLDER_COORDINATOR_ROLE` ("lead"; `test/cli/spawn.test.ts` "SPAWN_COORDINATOR_ROLE: …") and
`OLDER_GROUP_REGISTRATIONS` (".limen/group-leads/"; `test/cli/migrate.test.ts` "both runs of migrate name a leftover
.limen/group-leads/ …"). Other matches of `git grep -i -E 'pulse|cabinet|doorbell|plant|keeper'` in the code:
`planTicketClose` and `planTicketMigration` (plan + Ticket, not the word) and `src/old-names.ts` (R-085's table).
"machine" stays where it means the computer ("Seat: all projects on this machine", the CPU of the whole machine, "one
per machine").

Fixture strings of `test/` with a word that this ticket wrote or kept as an older Limen's data: `role: "keeper"`
(`test/hook/communication.test.ts`), the archived record `2026-10-02-keeper-5e6f7a8b` with role `keeper` and its row
(`test/cli/stats.test.ts`), `routes.keeper` (`test/project/routes.test.ts`), `CUT_ROUTE_LINE` and `keeper: cut`
(`test/cli/migrate.test.ts`), the `lead`/`leadPane` keys of older run fixtures (`test/cli/group.test.ts`,
`test/cli/spawn.test.ts`), `"lead"` as an older role (`test/cli/spawn.test.ts`), `.limen/group-leads`
(`test/cli/migrate.test.ts`, `test/hook/group-peer.test.ts`). The map's ids `demo.plant2`, `demo.plant3`,
`demo.to-plant` (`test/picture/picture-model/`) and R-259's list "What keeps the word in `test/`" item 4 are left as
the main session asked. `test/old-names.test.ts` and `test/templates.test.ts` (T-18's own test, T-14's "filing
cabinet") are untouched.

## Fails before

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-260.fails` → exit 0; the new and changed test files copied over HEAD `49b45e95` ran there
with tests 166, pass 128, fail 38. Of the 38, 31 are whole files that do not load at HEAD, since they import the new
names (an ESM import of a missing export fails the file at link time); the others are the two Picture model tests
whose golden data holds the renamed diagnostics and kind, the test of `test/job/view.test.ts` that reads the field
`pulse` renamed `activity`, the T-04 read-wait scan, the two T-25 job id pattern tests and the T-29 placement test,
each naming a moved file (review round 1 note 1 corrected the tally). A rename shows little there: the proof of Change
2's behaviour is the in-tree runs below.

The implementer's runs, made in the tree, since `src/` changes name: the renames of Change 1 in place, the two exported
constants `OLDER_GITHUB_MARKER = "GitHub doorbell"` and `OLDER_PROJECT_KIND = "plant"` added with no change of
behaviour (an ESM named import of a missing export fails the whole file at link time; the first run below shows it),
and the three mechanisms of Change 2 still as at `49b45e95`.

1. Before the constant existed: `node --test --test-name-pattern="new job's task starts with the GitHub module's
   marker|archived job has the older marker" test/cli/github.test.ts` → exit 1, tests 1, fail 1: `SyntaxError: The
   requested module '../../src/integrations/github-review.ts' does not provide an export named 'OLDER_GITHUB_MARKER'`.
2. With the constant: the same command → exit 1, tests 2, pass 1, fail 1:

   ```
   ✖ limen github work: a new job's task starts with the GitHub module's marker of its claim
     + 'GitHub doorbell: acme/widget#104'
     - 'GitHub module: acme/widget#104'
   ✔ github work on a claim whose archived job has the older marker names that job and starts none
   ```

   The older marker's test passes there, since at `49b45e95` the older marker is the one Limen writes.
3. `node --test --test-name-pattern="root node of the older kind names limen migrate" test/cli/picture.test.ts` → exit
   1, tests 1, fail 1: actual `[0, null, 0, undefined]`, expected `[1, 'PICTURE_INVALID', 1, 'picture build --strict:
   1 error in the map, its tickets or its board']` (the build took `kind: plant` with no error).
4. `node --test --test-name-pattern="older kind of the map's root node|map's root node of the older kind"
   test/cli/migrate.test.ts` → exit 1, tests 2, fail 2: the map lines `[]` where `['map:
   .limen/picture/nodes/demo.md:3: rewrote kind plant to project']` was expected, and for `--dry-run` `[]` and `next`
   `null` where the line and `limen migrate` were expected.
5. `node --test --test-name-pattern="keeps its coordinator's session and pane under their names of now"
   test/cli/group.test.ts` → exit 1, tests 1, fail 1: the read run and the written file hold `['lead', 'leadPane']`
   with `coordinatorSession`/`coordinatorPane` undefined, where `['coordinatorSession', 'coordinatorPane']` with
   `['r092-lead', 'w1:p1']` was expected.

## Proof

From the repository root, after the change, with the default `TMPDIR`; no test failed for want of a private one. The
full gate and `fails-before.mjs` are the main session's (D-161 (a)): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-260.gate` → exit 0 (tests 4614/4614, tools 873/873).

| Command | Exit | Count |
| --- | --- | --- |
| AC-1 `node --test test/structure.test.ts test/cli/github.test.ts test/cli/picture.test.ts test/cli/migrate.test.ts test/cli/group.test.ts test/hook/wake.test.ts` | 0 | tests 490, suites 2, pass 490, fail 0; the same again after the last edits |
| AC-2 `git grep -n -w -E 'Pulse\|derivePulse\|pulseOf\|pulses\|cabinet\|Doorbell\|DOORBELL\|doorbellCoordinator\|PLANT_LIMITS\|PLANT_ROUTES\|plantLimits\|PlantLimits' -- src hook seat bin templates` | 1 (no match) | no output |
| AC-3 `npx tsc --noEmit` | 0 | — |
| AC-4 `npx biome check --error-on-warnings src hook seat bin test` | 0 | 475 files checked |
| The other changed test files (28 files: `test/bin/limen-group-fixture.test.ts` … `test/seat/research-account.test.ts`) | 1, then 0 | tests 655, pass 654, fail 1: the T-38 snapshot scan of `test/registry.test.ts` named the new Picture refusal test, which then compared the shared snapshot; that test and the scan again: tests 2, pass 2 |
| `test/cli/status.test.ts`, `show`, `runtime/context-message`, `templates`, `old-names`, `spec/ticket-folders`, `job/listing`, `project/owner-view`, `picture/activity`, `runtime/job-setup`, `project/setup`, `job/job`, `project/git`, `integrations/github-review`, `job/landing` | 0 | tests 288, pass 288 |
| `test/cli/spawn.test.ts test/cli/land.test.ts test/cli/ticket.test.ts test/seat/coordinator.test.ts` | 0 | tests 452, suites 1, pass 452 |
| `test/limit-registry.test.ts`, `project/owner-files`, `seat/github-setup`, `cli/replay`, `project/main-guard`, `job/finalize`, `spec/front-matter`, `spec/tickets`, `spec/ticket-migration`, `test-project.test.ts`, `operation.test.ts` | 0 | tests 265, pass 265 |
| `test/config.test.ts test/cli/forecast.test.ts test/cli/show.test.ts` | 0 | tests 78, pass 78 |
| `test/project/routes.test.ts` (after its last edit) | 0 | tests 27, pass 27 |
| `test/picture/picture-model.test.ts test/picture/ticket-map.test.ts test/job/group-registry.test.ts test/cli/picture.test.ts` (after the last edits) | 0 | tests 32, pass 32 |
| The main session's over-long-line command (a tab counted as 2) | — | 14, each listed in Deviation 5 |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files checked |
| `git diff --cached --name-status` | — | the four `R100` moves of Change 1, nothing else |

AC-5 (judgment), the facts for it: the table "Old words left in the code"; `git grep -n -i -E 'doorbell|owner-facing'
-- src hook seat bin templates` holds only `OLDER_GITHUB_MARKER`'s value; each message of "Changed messages" names the
GitHub module or the coordinator. No test of this ticket sleeps, retries or relies on a time re-check.

## Deviations

1. Test fixtures of Picture's node kind. The main session asked to leave R-259's kept fixture strings, whose item 2 is
   Picture's node kind. Change 2 makes `kind: plant` an older map, whose reader errs, so the test project's root node
   (`test/test-project.ts`) and `test/picture/picture-model/map-dataset.ts` now write `kind: project`, and the golden
   `dataset-model.json` holds the renamed diagnostics; the identifiers and the title that named the root node
   (`NO_PLANT_FILES`, `unplanted`, "the plant's body", `plant` of `test/picture/ticket-map.test.ts`) say root or project
   node. The map's ids (`demo.plant2`, `plant.viewer`, …) and every other kept string stay.
2. The map step runs with the picture module off too: `rewriteMapKinds` loads the Picture module through the seam's
   one import call whenever `.limen/picture` is a folder, since the migration names the module in use by that folder
   and the owner switches it on after the migration; the seam's header says so. Gating it by the switch would leave a
   map unmigrated, and `moduleOn` refuses a project with no published copy, which `limen migrate` reads.
3. Codes renamed with the words: the refusal `SPAWN_LEAD_ROLE` → `SPAWN_COORDINATOR_ROLE`, Picture's diagnostics
   `plant.*` → `project.*`, `edge.plant` → `edge.project`, and the new `node.older-kind`.
4. Long string literals that a rename touched are split into concatenations, and the multi-line template of the
   coordinator's prompt into a prefix, with the same text.
5. 14 added lines stay over 120 columns, each over 120 at `49b45e95` already: nine test titles,
   `test/cli/github.test.ts` "only an authorized request prompts the coordinator, …", `test/cli/group.test.ts`
   "NOT_COORDINATOR: group status of a run …", "two concurrent activations by the coordinator …", "a member's finish
   completes while another process holds the group lock; …", `test/cli/migrate.test.ts` "the report of both runs names
   the route of the cut spec role …", `test/cli/spawn.test.ts` "SPAWN_COORDINATOR_ROLE: …",
   `test/hook/communication.test.ts` "A-038: …", `test/hook/group-peer.test.ts` "in a coordinator's session with the
   group module off …" and "… on and no run …"; four Markdown paragraphs of `templates/picture/CONTRACT.md`, each one
   line by the file's form (lines 11, 38, 42, 89), where a rewrap would move the `<!-- judgment -->` mark off the line
   of its numbers; and the golden JSON string of `ticket.unknown-touch` in `test/picture/picture-model/dataset-model.json`.
6. Comments of `test/` that named the group's lead, the cabinet or the keeper are reworded too, beyond the names
   `test/` imports.
7. The golden file `test/runtime/context-message/owner-facing-coordinator.md` keeps its name:
   `adrian-rebuild/tools/test-context-size.mjs`, a reserved path, names it, and the index takes only Change 1's four
   moves.
8. Fails before was run in the tree with the renames in place (see that section), not at a clean `49b45e95`.

## Unmeasured

None: no role's context message changed (the golden tests of `test/runtime/context-message.test.ts` pass unchanged,
M-01), and the GitHub marker, the map step and the run file are covered by the tests above.

## Open points

1. `docs/` (R-081) still quotes the older texts: `docs/setup.md` the "group leads: …" line of `limen migrate`,
   `docs/remote.md`, `docs/seat/README.md` and `docs/seat/agent-setup.md` the GitHub doorbell and plant; and
   `CONTRIBUTING.md:23` calls the GitHub module "the GitHub doorbell" (review round 1 note 5).
2. R-085's scan: the constants and fixture strings above are its list; `planTicketClose` and `planTicketMigration`
   match `plant` case-insensitively, so the scan needs a word boundary that splits camelCase.
3. Deployment: a project whose map an older Limen wrote runs `limen migrate` once; until then, with the picture module
   on, `picture build --strict` and `limen ticket new --touches` refuse with `node.older-kind` named, while land's map
   places still take the root node.
4. The map's schema stays `architecture-map/1`: the kind changed name, no field; Decision 1 names the migration, not a
   schema raise.
5. `node.older-kind` names `limen migrate`, which rewrites only `.limen/picture`; a map that `picture build --dir
   <other>` reads (CONTRACT.md lets a project choose another ignored folder) is not reached by that step (review round
   1 note 3).
6. With the picture module off, `limen migrate` still reads `.limen/picture` when it is a folder (deviation 2), so an
   unreadable map folder stops the whole migration for a module the project does not use (review round 1 note 4,
   guessed; `src/picture/dataset.ts` rethrows any read error but ENOENT).
