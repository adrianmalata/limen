<!-- PL: Notatki robocze czytelnika decyzji bramki 2 do raportu z przeglądu przebudowy (D-294): każda decyzja
przekrojowa (G1–G4), intencja autora, hipoteza z przejścia 2 i zdanie Vision ze stanem przy a1.0.1 i dowodem. Napisał je
świeży subagent tylko do odczytu. Stan: notatki robocze czytelnika dla report.md, niezmienione poza ścieżkami
bezwzględnymi, zastąpionymi opisem; poprawki kontroli próbki i cold readu są w report.md. -->

# Gate-2 decisions, the author's intents, the pass-2 hypotheses and `## Vision` at a1.0.1

Read-only check of the release `a1.0.1` (`658fa45a`, "Stage 9: close (a1.0.1)") against the decisions and intents the
rebuild started from (`rebuild-base`, `3b5edd7c`). Outside `adrian-rebuild/` the working tree equals the tag
(`git diff --stat a1.0.1 HEAD -- . ':!adrian-rebuild'` is empty), so every `path:line` below is a line of the tag.
Decisions are cited as `plan.md D-NNN` (the plan is not part of the release).

Sources: `audit.md` → `## Gate 2: decisions` §2, §4, §5; `## Pass 2: hypotheses from the owner's analysis`;
`## Pass 2: the author's intents`; `input/gate-2-decisions.md` §2 (identical to the audit's §2 and to `plan.md` →
`### Gate 2 §2, copied`); `taste.md` → "Changes to gate 2 decisions made in stage 3"; `plan.md` → `## Vision` and
the decisions that amend a gate-2 item.

States: **held** (a1.0.1 does what the item says), **partly** (part of it is missing or rests on something not yet
measured), **not held**, **changed by D-NNN** (a later decision changed the item; what a1.0.1 does then follows that
decision). For a hypothesis the state says whether a1.0.1 holds the gate-2 disposition of it (§4), not whether the
hypothesis about `rebuild-base` was true. G3 and G4 are the decisions of A-012 (land by conditions) and A-013 (review
verdict); "publication" is B1″ with A-006's coverage rule, not G4.

## 1. §2 Cross-cutting decisions

| Item | Statement (short) | State at a1.0.1 | Evidence |
|---|---|---|---|
| G1.1 | GitHub doorbell kept, as a module | held | `src/project/modules.ts:20`, `:28` (module `github`); `src/registry.ts:131` (module group); `src/main.ts:128-136` (a module command refuses `MODULE_OFF` before its handler); `src/integrations/github-poller.ts:1330` (the poll skips a project whose switch is off); doorbell on detached jobs: `src/project/removed-names.ts:48-52` (`--tab` gone, "every job runs detached") |
| G1.2 | Groups kept, as a module | held | `src/registry.ts:132`; `src/runtime/roles.ts:170-191` (a team job refuses `MODULE_OFF`); `src/runtime/hook-set.ts:6-9` (the group hook only in a group member, never in the coordinator); plan.md D-260 (2) (groups finished, Q-169) |
| G1.3 | Finish webhooks, coordinator signals, `bin/tony-finish-ping.sh` cut | held | `src/project/removed-names.ts:28`; `src/project/leftovers.ts:64-68`; `bin/` holds only `limen` and `limen-group-fixture.mjs` |
| G1.4 | Picture: UI cut; `/activity.json`, `/events` and the data model kept; module | held | `src/picture/picture-serve.ts:14-15`, `:53-55`, `:133` (two paths, 404 for every other, no map page); `src/project/leftovers.ts:82` (`map.html` a leftover); `src/project/removed-names.ts:35-36`, `:62` (`picture tick`, `picture watch`, `--out` gone); `src/registry.ts:133`; `test/structure.test.ts:330-331` (no core file imports `src/picture/`) |
| G1.5 | Linear mirror cut | held | `src/project/removed-names.ts:29`; `src/project/leftovers.ts:69-72` |
| G1.6 | Devin cut | held | no `devin` in `src/`, `hook/`, `seat/`; `test/cli/continue.test.ts:549` (a record with engine `devin` is refused as unknown) |
| G1.7 | OMP cut | held | `src/project/leftovers.ts:73-74`; `src/project/limen-package.ts:18-25` (old `.omp/` hook copies only as leftovers to find) |
| G1.8 | Hosted `--tab` cut; doorbell to detached jobs; groups detached only | held | `src/project/removed-names.ts:48-52` (`--tab` removed on `spawn`, `continue`, `group start`); `src/job/migration.ts:138-142` (hosted files of old records only) |
| G1.9 | Non-Git workspace kept, as a module | changed by D-181 (3) | The module exists (`src/project/modules.ts:31`, `src/runtime/roles.ts:183-191`), but every reader takes the switches from the published copy, which a workspace without Git cannot have, so the module cannot be switched on: `docs/setup.md:598`, `src/project/published-copy.ts:285-297`. Adrian accepted this (plan.md D-181 (3), Q-147, "Revisit when a workspace without Git is used on the seat once") |
| G1.10 | Module switches in a project file, off by default; an off module adds no prompt text and no hook; its commands refuse | held | `src/project/modules.ts:1-8`, `:84-97`; `src/project/limits.ts:108` ("a module it does not set `true` is off"); `src/project/setup.ts:40-41` (`limen init` writes every module `false`); `src/main.ts:128-136`; `src/runtime/context-message.ts:11-13`; `src/runtime/hook-set.ts:5-9`; tests `test/runtime/context-message.test.ts:140` (every module off: no module text), `test/project/modules.test.ts:98`, `:110`. Minor: `src/runtime/context-message.ts:14-16` still says the switches "stay the checkout's until R-137" (stale; `src/project/modules.ts:4-5` reads the copy) |
| G1.11 | Research (researcher + judge): module, off by default; research account, queue and scanner belong to it | held (command renamed by taste T-18; two researcher routes by D-251 (2)) | `src/project/modules.ts:14-18`, `:33`; `src/runtime/research-step.ts:120`; `seat/research-account.ts:1-24` (spool, second scan on the research account, runner, judge after both researchers); `src/research/scanner.ts:1-9`; `taste.md` → "Changes to gate 2 decisions" (`limen research submit`); plan.md D-260 (1) |
| G1.12 | Private planning cut; only `committed` | held | `src/project/removed-names.ts:30`; `src/project/leftovers.ts:80` |
| G1.13 | Quality pass: module, off by default; triggered by code after N landings (N in `limits.json`, default 10, asked at init) and by `limen quality`; prose trigger gone | held, changed by D-250 (1) and D-214 | Count and trigger in code: `src/project/quality-window.ts:1-8`, `:88`; `src/runtime/quality-step.ts:1-8` (the seat sweep leaves the coordinator a `quality` wake); `src/limit-registry.ts:442-450` (default 10, owner key `qualityLandings`). Changes: the start is `limen spawn quality` (plan.md D-250 (1), Q-160), and init asks nothing (D-214), so N is an optional key with the registry's default. The job's start is the coordinator's spawn on that wake (`templates/modules/quality/manual.md:2`), as for every job |
| — | `limen highlight` cut | held | `src/project/removed-names.ts:31` |
| — | macOS branches cut (A-083) | held | `src/platform/platform.ts:21-22` ("Linux is the one implementation"); `package.json:31-33` (`"os": ["linux"]`); no `darwin`/`launchd` in `src/`, `hook/`, `seat/` |
| G2 T1 | Job environment an allow-list; no `LIMEN_COORDINATOR`; no logged-in credential helper for git and gh | held | `src/config.ts:518-525` (allow-list, "every other name stays out"), `:590-604` (credential helper reset, no askpass), `:606-610` (gh config hidden), `:317-321` (`LIMEN_COORDINATOR` removed); `SECURITY.md:9` (says the environment hides names, not files) |
| G2 B1″ | Owner channel: separate account, forced command, the only write token; publishes `main` by the coverage rule from its own clone, fast-forward only; agents get a read-only token; starts no research | held (the `land --owner` part changed by D-182 (3)) | `seat/owner-channel.ts:1-13` (own bare clone, fetch as data, actions `hold`, `land-owner`, `round`, `abandon`, no research), `:1214` (push without force); `src/project/coverage-rule.ts:1-13` ("moves `main` by fast-forward alone"); `docs/seat/README.md:108`, `:123` (`restrict,command=…`, read-only token for the agents' `gh`); `SECURITY.md:10-11`; tests `test/seat/owner-channel.test.ts`, `test/project/coverage-rule.test.ts` |
| G2 B2c | Egress allow-list (nftables per UID + proxy, no resolver); research account with open network and its own login, no repo access; scanner (length, token formats, entropy) outside the agents' account; no approval | held | `seat/egress.ts:1-10`; `seat/egress-proxy.ts`; `seat/research-account.ts:1-24`; `src/research/scanner.ts:1-9`, `:20`, `:86-91`; `src/integrations/secret-scan.ts:19-25` (`github_pat_`, `gh?_`, `sk-ant-`, OAuth); `SECURITY.md:12-13`, `:39` (the accepted risk of a deliberately encoded token) |
| G2 Bell | Alerts on their own account | held | `seat/alerts.ts:1-9` ("sent from their own account"); `SECURITY.md:19` |
| G2 Condition | A project made public reopens G2 | held (as a stated condition) | `SECURITY.md:25` |
| G2 Accepted risk | Deliberate tampering with Limen's files on the agents' account | held (stated, with its items) | `SECURITY.md:31-38` |
| G2 Names | New account names before the seat changes | held | every seat tool takes the account as `--account <name>` (`seat/egress.ts:12`, `seat/owner-channel.ts:18`); plan.md `## Deployment` 3.3; plan.md D-251 (14) |
| S | Seat tooling (owner channel, research launcher and scanner, network rules and proxy, alerts, coordinator start, seat Pi extensions) in the repo under tsc, Biome and tests; no secrets tracked | held | `seat/` (19 files, 10,670 lines); `tsconfig.json:21` (includes `seat/**`); `package.json:26` (`check` runs tsc, Biome, tests over the tree); `test/seat/*.test.ts` (one test file per tool); seat Pi extensions became hooks (`hook/statusline.ts`, `hook/handoff.ts`); secrets read from root's files (`seat/owner-channel.ts:9-12`) |
| S1+ | One `record.json` per job with a schema version; writes only through the transition function (temp + rename, `wx` at the terminal transition); content in separate files; migration by a script with a fixture test; not SQLite | held | `src/job/record.ts:1-8`, `:63-67` (version 1, terminal claim), `:1320` (exclusive write), `:234` (failure kind, detail, reset), `:292` (owed wake), `:343` (filing), `:453` (`doneBy`), `:525` (review); `src/job/migration.ts`; `test/job/migration.test.ts`, `test/job/record.test.ts` |
| Owner files | `.agents/limen/**`, `CLAUDE.md`, `AGENTS.md`, `spec/vision.md`; changed only by `land --owner` through the owner channel; land refuses a branch touching them or `spec/build.md`; `docs/**` no owner file | held, extended by D-181 (6), mechanism changed by D-182 (3) | `src/project/owner-files.ts:1-14` (adds `.claude/**`, `CLAUDE.local.md`, any depth: D-181 (6)); `src/job/landing.ts:1149-1166` (`OWNER_FILES`), `:1175-1185` (`BRANCH_CHANGES_BOARD`); `land --owner` is the owner channel's `land-owner` action (`seat/owner-channel.ts:13`; D-182 (3)); `test/project/owner-files.test.ts`. Doc defect: `docs/setup.md:626` says "`spec/build.md` [is] no owner file; a branch that changes [it] lands", which contradicts `src/job/landing.ts:1175-1185` and `docs/commands.md:530` |
| Registered coordinator | One function decides "caller is the registered coordinator" (no job scope, descends from the registered PID); no environment variable decides; `land --owner` not a coordinator command | held | `src/runtime/coordinator-registration.ts:1-13`, `:170`; callers `src/job/steer-delivery.ts:62`, `src/owner/decision-changes.ts:487`, `src/integrations/github-claims.ts:77`, `src/owner/escalation.ts:47`; `src/config.ts:317-321`; `SECURITY.md:17`; `test/runtime/coordinator-registration.test.ts` |
| Measurement: baseline caveat | Every prompt-behaviour comparison states "cue only" vs "context message + A-077 cue" | held | plan.md → `## Measurement`, first paragraph |
| Measurement: same-task method | Same task, k attempts, pass^k | partly | The runner exists (`adrian-rebuild/tools/same-task.mjs` with its tests); "before" ran at `rebuild-base` (`evidence/b2-same-task.md`: passed 0 of 2, pass^2 no, K = 2); 4.8's "after" was void (plan.md D-159); the "after" is step 9.1, which the rebuild does not wait for (plan.md D-260 (3)) |
| Measurement: `limen stats` | Over all records incl. archive: verdict, judgments, checks, rounds, failure kind, `doneBy`, steers by origin, route, queue time, tokens by class per job and coordinator turn | held | `src/job/statistics.ts:1-21`; `src/job/signals.ts:1-9` (steers by origin, round limits, failure kinds per route); `test/job/statistics.test.ts`, `test/job/signals.test.ts` |
| Measurement: named seat measurements | M-03 cache read per landed ticket; M-04 cache write after a land; M-01 fixed context per role | partly | M-01 measured each stage on the laptop (`evidence/context-size-a1.0.1.md`: coordinator 24,492 B ≈6,123 tokens against 63,570 B at `rebuild-base`; worker 9,568 B against 23,415 B); M-03 and M-04 wait for step 9.1 (plan.md `## Measurement` table) |
| G3 (A-012) | No human gate; land passes only on code-checked conditions (done, clean tree, ticket check, test-line cap, PASS on the exact tip, every Check passed and every Judgment met, round limit); wakes state the condition; TTY confirmation cut | held, one reading by D-243 (6) | `src/job/land-conditions.ts:1-5`; `src/job/landing.ts:425` (`JOB_NOT_DONE`), `:1104` (`UNCOMMITTED_OVERLAP`), `:1211` (`TICKET_CHECK_FAILED`), `:1224` (`TEST_LINE_CAP`); `src/job/land-conditions.ts:239-264` (`RUN_NOT_PASSED`), `:619` (`JUDGMENT_NOT_MET`); `src/project/removed-names.ts:65` (`land --yes` gone); `src/job/wake-text.ts:65-72` ("conditions met" / "blocked"); `test/job/land-conditions.test.ts:174-310`. The round limit is enforced where a round starts (`src/job/rounds.ts:191`), not read by land, so no PASS past it exists (plan.md D-243 (6)) |
| G4 (A-013) | V1 verdict parsed from line 1, none = refuse; V2 review required outside `spec/`; V3 PASS only on the exact tip; no override of FAIL | held, V3 amended by D-152 and D-224 | `src/job/verdict.ts:1-7`; `src/job/land-conditions.ts:376-384` (FAIL and no verdict refuse; `spec/`-only needs no review; a PASS at an older commit counts only when the change since touches only `spec/`, D-152), `:397-454` (`NO_REVIEW`, `NO_VERDICT`, `REVIEW_NOT_AT_TIP`), `:512-535` (`REVIEW_FAILED`); `test/job/land-conditions.test.ts:183-271`; plan.md D-224 (2), (3) (a survey ticket's Judgment and the gate on a `spec/`-only change) |

Not in §2 but adjacent: §7 D1 (a GitHub ruleset on `main`) was replaced by a read-only watch of `main` with alerts,
since no ruleset protects a private repository on every plan (`SECURITY.md:21`, `seat/main-watch.ts`).

## 2. §5 The author's intents (Adrian's stance)

| Item | Statement (short) | State at a1.0.1 | Evidence |
|---|---|---|---|
| I-1 | "Limen informs; the coordinator decides" — Adrian **departs**: code decides land, the coordinator only calls it | held (the departure) | `src/job/land-conditions.ts:1-5` ("land decides from records and Git alone, never from a model's text"); `src/job/stopping.ts:6-8` (a coordinator's `--done` goes through the same conditions, A-032); `src/job/wake-text.ts:65-72`; `SECURITY.md:15` |
| I-2 | Launch settings are mechanisms; never swap a model on failure — **agreement** | held | `src/project/routes.ts:31-35` (one route per role from the owner's routes file); `src/project/removed-names.ts:17-21`, `:69-72` (route flags and `--timeout` removed); `src/config.ts:205` (`LIMEN_WORKER_MODEL` removed); `src/runtime/resuming.ts:1-10` (a quota resume is a continuation on the recorded route); one departure: two researcher routes (plan.md D-251 (2)) |
| I-3 | Proportional review — Adrian **partly departs**: review mandatory outside `spec/`; agrees on bounding rounds | held | `src/job/land-conditions.ts:376-400` (`NO_REVIEW` for a change outside `spec/`); `src/limit-registry.ts:429-436` (3 rounds, owner key `maxReviewRounds`); `src/job/rounds.ts:191`; `src/owner/escalation.ts:1-6` (escalation in four checked parts, closed only by the owner channel) |
| I-4 | Do not grow the always-on prompt; budget per role; just-in-time reminders and short cues — **agreement** | held | `test/runtime/context-message.test.ts:630-650` (per-role budgets: coordinator 7,659, worker 2,549, reviewer 2,201, quality 1,550, team 1,525 ≈tokens + 10 %); `hook/communication.ts:126-136` (JIT reminder in the tool result once per area; cue repeats no register); `evidence/context-size-a1.0.1.md` (cue 192 B ≈48 against 882 B at `rebuild-base`) |
| I-5 | The core is system-prompt appends, a watch on the job folder and short cues; the picture is not core — **agreement**, appends frozen per session | partly | Held: picture is a module (`src/registry.ts:133`); the standing text is one context message frozen per session and re-sent after a compaction (`src/runtime/context-message.ts:13`, `hook/communication.ts:126-128`; the appends themselves were replaced because they never reached the model, A-086); short cue (`hook/communication.ts:93-96`). Not held as a picture of the core's size: core code grew from 21,740 to 71,047 lines in `src/` (+10,670 in `seat/`), mostly the code-held mechanisms of Adrian's own departures (I-1, G2, G3, G4, S1+) |
| I-6 | Parallel work — Adrian **departs for the seat**: `maxJobs` default 1, configurable at `limen init` | held (form changed by D-214 and T-03) | `src/project/setup.ts:40-41` (init proposes `maxJobs` 1), `docs/setup.md:84` (init asks nothing, D-214); `src/project/limits.ts:183-205` (`maxJobs` required, no silent default, T-03); `src/job/job-slots.ts:1-6` (every role counts) |

## 3. Pass-2 hypotheses (§4 dispositions)

| Item | Statement (short) | State at a1.0.1 | Evidence |
|---|---|---|---|
| H-01 | Raw signal for a learning loop exists, nothing aggregates it (confirmed) → fix with H-20: `limen stats` | held | `src/job/statistics.ts:1-21`; `src/job/signals.ts:1-9` (`limen stats --signals`, first step of the loop) |
| H-02 | `open-checks` counts proof deterministically (partial) → settled by A-031, A-044 | held | task note cut: `src/job/record.ts:457-461` (`openChecks` history only, `null` in new records); typed `Check`/`Judgment` criteria: `src/spec/acceptance.ts:1-11`; Limen runs Checks itself: `src/job/criteria-runs.ts` |
| H-03 | Project reminders enter the first prompt and the pre-finish check (confirmed) → A-044, A-041 | held | `src/project/leftovers.ts:96` (`reminders.md` a leftover of the cut task note); `hook/communication.ts:132-135` (guidance only in a tool result) |
| H-04 | Every `limen steer` appends `steered: …` to the log (confirmed) → stays; A-028 adds origin | held | `hook/steering.ts:486`; `src/job/steer-inbox.ts:1-6`, `:16-20` (origin `coordinator` or `limen-deadline`); `src/job/signals.ts:133-152` |
| H-05 | Quality pass after ten landings, only proposes (partial: trigger prose-only) → G1.13 | held | `src/runtime/quality-step.ts:1-8`; `src/limit-registry.ts:442-450`; `templates/modules/quality/manual.md:2` (writes one findings file, changes nothing else) |
| H-06 | README's before/after plan, results not public (partial) → A-044 | held | the task-note experiment is cut (H-02 row); `README.md` no longer holds a time-window plan (no "before/after" in it); the method lives in plan.md `## Measurement` |
| H-07 | Reminders just in time, not every turn (partial: also in the system prompt) → A-044, A-041 | held | `hook/communication.ts:126-136` (nothing in Pi's system prompt; section text appended to the triggering tool result once until a compaction) |
| H-08 | Seat rules are temporary (`--until`) (confirmed; any job could set them) → A-010 | held | `src/project/removed-names.ts:42` (`limen rule` gone); `src/project/leftovers.ts:90`; `src/owner/decisions.ts:1-12` (`limen decide`: scope and end, written only by the registered coordinator, `src/owner/decision-changes.ts:487`) |
| H-09 | Override drift computed by `listDrift`, repeated every prompt (confirmed) → A-042 | held | no `listDrift` in `src/`, `hook/`; project register overrides are leftovers (`src/project/leftovers.ts:93`); owner-file drift is printed only by `limen migrate` (`src/project/owner-drift.ts:1-12`) |
| H-10 | ~3.3k test lines, no test of what the model receives (confirmed) → A-051 | held (laptop part) | `test/runtime/context-message.test.ts:120` (golden context message per role), `:140`, `:647`; tests grew from 3,499 to 108,948 lines; A-051's seat check of the bridge request is a seat step |
| H-11 | Pi lists every skill; `disable-model-invocation` hides one (not settled) → §7 B | held | settled as plan.md `## Engine facts` E-6; jobs and coordinator run `--no-skills` with only their role's skills: `src/runtime/engine.ts:178-180`, `src/runtime/coordinator-session.ts:95-97` |
| H-12 | Vision reminder at spawn arrives after the task (confirmed) → fix: at ticket editing | held | `hook/communication.ts:135`, `:697-711` (vision once a planned ticket is written or `limen ticket new` runs), `:739-740` |
| H-13 | Fixed context 111–174 KB / 65–98 KB (partial) → §7 B and the seat | partly | Limen's share measured each stage (`evidence/context-size-a1.0.1.md`: coordinator 24,492 B, worker 9,568 B); the whole request (engine prompt, skills, project files) is M-02 at step 9.1, not yet run |
| H-14 | Limen's code fetches nothing upstream (confirmed, fact) | held | no `overment` in `src/`, `hook/`, `bin/`, `seat/`, `templates/`; `bin/tony-finish-ping.sh` cut (G1.3) |
| H-15 | No runtime dependencies (confirmed) → taste T-12 | held | `package.json:48` (`"dependencies": {}`); `test/structure.test.ts:49-50` |
| H-16 | Projects load hooks through the stub `.pi/extensions/limen.ts` (confirmed) → A-025, A-082 | held | `src/project/leftovers.ts:75-78` (stub a leftover, R-130); `src/runtime/hook-set.ts:1-5` (hooks by absolute path from the start tool's install); `src/runtime/coordinator-session.ts:94` |
| H-17 | A clean review needs `--no-extensions` (confirmed) → A-025 | held | `src/runtime/engine.ts:171-175` (every job: `--offline --no-extensions --no-approve`) |
| H-18 | Worktrees outside `.limen/` are not in the archive (confirmed) → accepted risk | held (accepted risk recorded) | `SECURITY.md:41` |
| H-19 | `prune --retire` must wait for a verified archive (confirmed) → A-002 | held | `src/runtime/retiring.ts:1-4`, `:23` (only `landed`/`abandoned` markers, 24 h old, folder moved whole, never unlanded work); `src/runtime/pruning.ts:1-10` |
| H-20 | Stats can read all signals but a structured verdict (partial) → fix: `limen stats` | held | `src/job/verdict.ts:1-7` (verdict parsed into the record); `src/job/record.ts:525`; `src/job/statistics.ts:1-21` |
| H-21 | The before/after method compares time windows (confirmed) → fix: same-task method | partly | method and runner exist (plan.md `## Measurement`; `adrian-rebuild/tools/same-task.mjs`); "before" B.2 = passed 0 of 2; no valid "after" yet (4.8 void, D-159; 9.1 pending, D-260 (3)) |
| H-22 | Seat facts: quality pass left no trace, no `reminders.md`, planted bug passes the gate (not settled) → §1 and §7 | held | facts recorded in gate 2 §1; their causes fixed in code: quality trigger (`src/runtime/quality-step.ts:1-8`), reminders cut (`src/project/leftovers.ts:96`), Limen runs the ticket's Checks and the project's gate command at the tip before land (`src/job/land-conditions.ts:239-264`) |

## 4. `## Vision` V-1 to V-9

| Item | Statement (short) | State at a1.0.1 | Evidence |
|---|---|---|---|
| V-1 | Code decides every transition and holds every guarantee; prose only for judgment | held | transitions only through `transition` (`src/job/record.ts:1-8`); land by conditions (`src/job/land-conditions.ts:1-5`); quality trigger (`src/runtime/quality-step.ts:1-8`); one limit registry (`src/limit-registry.ts:1`). Residuals by decision: group start on the coordinator's judgment (D-267 (2)); mistake guards keyed on what a session controls (`SECURITY.md:23`) |
| V-2 | Owner talks to one coordinator in his language; asked only for decisions and requests with options and a recommendation, never a permission code can decide | partly | in code: `hook/communication.ts:94` (owner audience, owner's language); `src/owner/request.ts:1-7` (a request's parts); refusals carry a ready `limen ask` (`src/project/modules.ts:84-97`). Not measured: M-05 has no valid "after" (4.8 void, D-159), M-08 never ran; 9.1 pending |
| V-3 | No work lost; every failure has a recorded kind; a limit, timeout or restart ends in a resume or an alert | held in code (seat proof pending) | `src/runtime/pruning.ts:1-10`, `src/runtime/retiring.ts:1-4`; `src/job/record.ts:234`; `src/job/quota.ts:1-12`, `src/runtime/resuming.ts:1-10`; `seat/alerts.ts:1-9`. The real-limit proof is seat step 3.4, at the next real limit |
| V-4 | Land on code-checked conditions on the exact tip; `main` published by the owner channel under a coverage rule | held | `src/job/land-conditions.ts:376-454`, `:619`; `seat/owner-channel.ts:1-13`; `src/project/coverage-rule.ts:1-13`; `SECURITY.md:11`, `:15`. No real land on the seat since the projects paused (D-113) |
| V-5 | Allow-listed environment, no write credential, only root-owned code; job and GitHub text reach the coordinator only as tool-result data | held | `src/config.ts:518-525`; `docs/seat/README.md:108`; `SECURITY.md:18`, `:20`; `src/job/wake-text.ts:1-6` (a wake is Limen's header); test mode cannot turn off the root-owned checks in a release (`src/config.ts:366-393`, R-268, plan.md D-285 (2)). Accepted risks stay: same-account tampering and a readable Claude login (`SECURITY.md:31-40`) |
| V-6 | Standing instructions in one frozen, budgeted context message per session (and a task's fixed part for a group member and a research run), re-sent after compaction, next to a short cue | held (seat proof 9.2 pending) | `src/runtime/context-message.ts:1-13`; `hook/communication.ts:126-136`; `src/runtime/hook-set.ts:9-12` (`fixed-text` for a member and a research run); `src/runtime/compaction.ts:1-4`; `test/runtime/context-message.test.ts:647`. Research runs get no capability frame (accepted, D-267 (4)) |
| V-7 | One command registry, plain names, exact job references, exit codes as classes, a final JSON line | held | `src/registry.ts:1-4`; `src/outcome.ts:1-2`, `:10`; `src/job/reference.ts:1-5`; `test/registry.test.ts:780` (no command without a success test). Minor: `seat/deploy.ts:125`, `:288` name the rebuild's plan and "the stage's gate summary"; `src/registry.ts:130` says "machine" |
| V-8 | Optional features are modules, off by default; what the seat does not use is cut | partly | modules and cuts hold (§1, G1). But `limen forecast` is a core command the seat has not used (`src/registry.ts:949`, from D-204/D-263/D-267 (2)), and the code grew: `src/` 21,740 → 71,047 lines, `hook/` 2,741 → 4,897, plus `seat/` 10,670 (count by `git grep -c ''` at both refs) |
| V-9 | Every change a ticket with a failing test, one commit, a review, an outcome; model behaviour measured on the seat by the same-task method | partly | 273 tickets, all `done` (plan.md `## Tickets`); one commit each, except R-130's two (D-192); `fails-before` not run or inconclusive for six tickets (D-276 (4)); no valid same-task "after" yet (H-21 row) |

## 5. Items that are partly held, not held, or changed — and why

Partly:
- **Measurement (same-task, named seat measurements), H-13, H-21, V-2, V-9 (measure part):** the instruments
  are in place (`limen stats`, the same-task runner, `context-size.mjs`) and M-01 is measured. But every "after" on
  the seat waits for step 9.1, which the rebuild does not wait for (D-260 (3)). The only same-task result is the
  "before" at `rebuild-base`: passed 0 of 2.
- **V-8:** the gate-2 cuts happened, and modules are off by default. Against them, `limen forecast` is a new core
  command with no seat use, and the shipped code is 3.3× larger (`src/` 21,740 → 71,047 lines, plus 10,670 in
  `seat/`).
- **I-5 (the core is small):** the mechanisms Adrian agreed to hold: the frozen context message, the wake watch, a
  short cue, and the picture as a module. But the core is no longer only these. Its growth comes from Adrian's own
  departures (I-1, G2–G4, S1+), so this is a size signal, not a broken decision.
- **V-9 (discipline part):** R-130 has two commits (D-192). Six tickets have no conclusive `fails-before` run
  (D-276 (4)).

Changed by a decision:
- **G1.9 (D-181 (3)):** the workspace module exists in code but cannot be switched on. Its switch is read only
  from a published copy, and a workspace without Git has none (`docs/setup.md:598`). Adrian accepted this with a
  revisit condition. In practice the "keep" of G1.9 is suspended.
- **G1.13 (D-250 (1), D-214):** the pass is started by `limen spawn quality`, not `limen quality`, and N is not asked
  at init (the registry default is 10). The count is in code. The start is the coordinator's spawn on the code's
  wake, as it is for every job.
- **Owner files and `land --owner` (D-181 (6), D-182 (3)):** the set was widened to `.claude/**` and every
  `CLAUDE.md`/`CLAUDE.local.md`. `land --owner` became the owner channel's `land-owner` action.
- **G3 (D-243 (6)):** land does not read the round limit. Spawn and continue enforce it, so no PASS can exist past
  it.
- **G4 V3 (D-152, D-224):** a commit after a PASS that touches only `spec/` needs no new review. A survey ticket's
  Judgment and a `spec/`-only change's gate also need none.
- **I-6 (D-214, T-03):** `limen init` proposes `maxJobs` 1 and asks nothing. `maxJobs` has no silent default.
- **G1.11 (T-18, D-251 (2)):** the command is `limen research submit`, and there are two researcher routes.

Defects found while checking (not gate-2 breaks):
- `docs/setup.md:626` says a branch that changes `spec/build.md` lands. `src/job/landing.ts:1175-1185` refuses it
  (`BRANCH_CHANGES_BOARD`), and `docs/commands.md:530` says so. The doc sentence is wrong.
- `src/runtime/context-message.ts:14-16` says the module switches "stay the checkout's until R-137". Since R-137 they
  are read from the published copy (`src/project/modules.ts:4-5`), so the comment is stale (T-30).
- Minor V-7 wording: `seat/deploy.ts:125` and `:288` point at the rebuild plan, and `src/registry.ts:130` uses
  "machine".

Not held: none found.
