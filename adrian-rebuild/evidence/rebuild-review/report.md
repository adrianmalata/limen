<!-- PL: Raport z przeglądu całej przebudowy Limena (D-294): kod i testy przy a1.0.1 porównane z pierwotnym audytem
(A-001–A-086) i ze znaleziskami z przebudowy (A-087–A-124) w tabeli 124 werdyktów z dowodami, do tego decyzje bramki 2,
intencje autora, hipotezy i Vision, pomiary przed i po, przebieg przebudowy od etapu 0 oraz to, co zostało; notatki
czytelników leżą w sources/. Wynik: 111 znalezisk rozwiązanych w kodzie, 3 częściowo (A-004, A-073, A-100), 9
odrzuconych, 1 przyjęte ryzyko, 4 nowe drobne znaleziska; przebudowa nie jest zamknięta, zachowanie na seacie czeka na
kroki 9.0, 9.2 i 9.3 wdrożenia. Stan: raport gotowy; check-report, kontrola próbki (18/18) i cold read (36 uwag,
rozliczonych w review.md) zamknięte. -->

# Review of the Limen rebuild against the original audit

## Verdict

1. The rebuild prompt's priorities are, in order, reliability and security, determinism (guarantees in code, not prose),
   autonomy and cost (`adrian-rebuild/input/prompt.md` → `## Priorytety`); for the first, the code and tests at a1.0.1
   resolve 75 of the audit's 86 findings, 9 stay rejected as gate 2 decided, and 2 are partly, their remainders still in
   the code (§2).
2. All 7 critical and 19 high findings, the audit's and the rebuild's, have a mechanism in code and a test that covers
   it; the one partly among them, A-004, has every decided part in code, and of its remainder the shared account is G2's
   design and the readable Claude login an accepted risk, while no record accepts that a job can read the agents'
   read-only gh token file or reach a gh login kept in a keyring through the user bus, a path step 3.10 found unused on
   the seat (§2.2, §2.3).
3. The rebuild found 38 findings of its own, A-087–A-124, 2 of them critical: 36 are resolved, A-091 is an accepted
   risk, and A-100 is partly (§2.1, §5.6).
4. The other two partly remainders carry no accepted-risk record: A-073, where a spawn with task text checks only
   `Ticket:` pointers and a team worker starts without a ticket, and A-100, where a status call past 3 s still reads a
   running alerts timer as inactive (§2.3).
5. On determinism, transitions and guarantees moved from prose into code (land by conditions, a parsed review verdict,
   counted rounds and job slots, the quality trigger), and of the gate-2 decisions, author intents and pass-2 hypotheses
   none is not held, five hold in part, all on measurement or size, and G1.9's workspace module cannot be switched on by
   D-181 (3) (§3).
6. Proof by measurement lags behind the code: 188 of 273 changes still carry their committed label `unmeasured`, though
   the laptop metrics among them, M-10 (75 entries) and M-01 (37), are measured at a1.0.1; the same-task method has only
   its "before" (passed 0 of 2), and every metric that needs landed work waits for seat step 9.1 (§3.5, §6.1).
7. On autonomy, loops now end in code (a round limit with a four-part escalation, a quota resume from the provider's
   reset, owed wakes, work kept by prune and retire), but how often Adrian is still needed (M-08) is unmeasured (§2.2,
   §3.4, §6.1).
8. On cost, the fixed context fell like for like from the a0.4.1 baseline by 37.6 % for the coordinator and 9.2 % for
   the worker, the other roles within 2 %, and the coordinator's per-prompt cue by 78 % against rebuild-base; the cache
   metrics M-03 and M-04 have no recorded "before", so step 9.1 will give their "after", not an effect (§4.3, §6.1).
9. The lighter system of intent I-5 came only in part: `src/` grew ×3.3 in lines (×2.5 in code lines), `seat/` added
   10,670 lines, and the gate runs about 20 times longer (1,753 s against 79–88 s) with 56 times the tests (§3.5, §4.1,
   §4.4).
10. The rebuild is not closed: D-293 closes it after the deployment's checks 9.0, 9.2 and 9.3, until which a1.0.1's
    behaviour on the real seat is unproven; up to a1.0.1 it took 34 days, 273 tickets and 2,414.8 M token-equivalents in
    the stage windows measured from 2026-11-20 (§5, §6.5).

## 1. Method

- **What was compared.** The code and tests at the tag `a1.0.1` (`658fa45a`, 2026-12-20 18:44) against
  `adrian-rebuild/audit.md`: its 86 findings A-001–A-086 as closed at gate 2 (`476ba2de`, 2026-11-17), whose references
  are at `rebuild-base` (`3b5edd7c`), and the 38 findings A-087–A-124 recorded during the rebuild. Outside
  `adrian-rebuild/` the working tree at `a6dbb7e5` equals the tag (`git diff --stat a1.0.1 HEAD -- . ':!adrian-rebuild'`
  is empty), so the readers read the release.
- **How a state was set.** For each finding a reader read its Problem, Evidence and Decision in `audit.md`, then the
  code and tests at a1.0.1 where the Decision's mechanism should be, and set the state from them, never from the
  ticket's status. `tools/course.mjs` closes a fix finding once its tickets are `done`
  (`node adrian-rebuild/tools/check.mjs` → `course:` "fix findings 114 closed, 0 open"); this review found 3 of those
  114 only partly in the code. The states:
  - `resolved`: the finding's problem is gone from the code, apart from a part that its own Decision names as an
    accepted risk;
  - `partly`: part of the problem the finding describes is still in the code, whatever its ticket's status;
  - `open`: the problem is in the code as found (no row has it);
  - `accepted-risk` and `rejected`: the Decision's own word; for a rejected finding the reader checked that its reason
    (compliant, or not applicable) still holds at a1.0.1.
- **Readers.** Six fresh readers wrote the rows, each a range: A-001–A-020, A-021–A-040, A-041–A-060, A-061–A-087,
  A-088–A-105 and A-106–A-124. For every critical and high finding they name the mechanism and a test, and their notes
  record the tests they ran at a1.0.1 (for example the reaper's 16 of 16, the synthesis parser's 18 of 18, the lock and
  registry tests of A-087 and the test-mode tests of A-119). Their rows and notes are kept as
  `adrian-rebuild/evidence/rebuild-review/sources/findings-001-020.md` to
  `adrian-rebuild/evidence/rebuild-review/sources/findings-106-124.md`, the test runs in each file's `## Notes`. Three
  more read-only readers gathered §3 (`adrian-rebuild/evidence/rebuild-review/sources/intents.md`), §4
  (`adrian-rebuild/evidence/rebuild-review/sources/metrics.md`) and §5–§6
  (`adrian-rebuild/evidence/rebuild-review/sources/history.md`). The sources keep each reader's text; where the cold
  read found an error in one, this report carries the correction.
- **Check script.** `node adrian-rebuild/evidence/rebuild-review/check-report.mjs` checks AC-1 and AC-2: one row for
  each finding of `audit.md`, origin, severity and decision equal to the audit's, a state that fits the decision, and
  every `path:line` of the evidence column present at `a1.0.1`, with at least one in a `resolved` or `partly` row.
  Result: `check-report: 124 rows, 124 findings, 0 problems`.
- **Spot check.** A fresh reader who wrote no row checked 18 rows again from scratch, every critical finding
  (A-001–A-004, A-086, A-098, A-113) and 11 across the range, deciding each state before reading the table's: 18 of 18
  states agree. Its 5 citation corrections and its note on A-004 are applied in §2.1
  (`adrian-rebuild/evidence/rebuild-review/sources/spotcheck.md`; `review.md` → Spot check).
- **Cold read.** A fresh reader read only this report and listed claims without evidence and unclear places: 36 remarks,
  each fixed here or answered, one line each in `review.md` → Cold read.

| AC | What it asks | Where it is met |
|---|---|---|
| AC-1 | One row per finding A-001–A-124 with origin, severity, decision, tickets, state and evidence; a `fix` never `accepted-risk` or `rejected` | §2.1; the check script's line above |
| AC-2 | Every cited `path:line` exists at a1.0.1; a `resolved` or `partly` row cites one | §2.1; the check script |
| AC-3 | State from the code, not the status; mechanism and test for each critical and high; a `done` ticket with a partial mechanism is `partly` or `open` | §1 (how a state was set), §2.2, §2.3 |
| AC-4 | An independent re-check of at least 15 rows, every critical among them | `review.md` → Spot check; §1 |
| AC-5 | Each gate-2 cross-cutting decision (G1–G4), author intent and pass-2 hypothesis: held or not, with evidence | §3 |
| AC-6 | `rebuild-base` against a1.0.1 for size, CLI, dependencies, M-01, M-10 and tests, each with its command | §4 |
| AC-7 | Timeline, tags, tickets, decisions, failures, runs, cost, each number with its source and gaps named | §5 |
| AC-8 | Unmeasured changes, open points by class, accepted risks, what 9.0, 9.2 and 9.3 settle | §6 |
| AC-9 | A verdict of at most ten sentences, each backed by a section | Verdict |
| AC-10 | `check.mjs` and Biome exit 0; no secret and no seat detail | The result lines below; the report names no host, address, key or home path |
| AC-11 | A cold read whose every remark is fixed or recorded | `review.md` → Cold read: 36 remarks, each fixed or answered |

Form checks, run on the files of this review (the report, `review.md` and `sources/`):

- `node adrian-rebuild/tools/check.mjs` → exit 0; its last line ends
  `PL summaries: 1166 files; ticket folders: 273; changes: 273 entries; 0 errors`, and its `course:` line reads
  `fix findings 114 closed, 0 open; unmeasured 188 of 273 changes`.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, `Checked 47 files in 622ms. No fixes applied.`

## 2. Findings against the audit

Origin is `audit` for A-001–A-086, else `stage N`, the release stage under way when the finding was found. A-087 is
stage 1 (found on 2026-11-18, D-029). A-106 and A-107 came from a0.6.1's seat window, so they are stage 6 although their
tickets are stage 7; for the same reason A-108–A-110 are stage 7 and A-115–A-117 stage 8. A-111 is stage 8 because
R-193's implementer found it then.

| Origin | resolved | partly | open | accepted-risk | rejected | All |
|---|---|---|---|---|---|---|
| audit (A-001–A-086) | 75 | 2 (A-004, A-073) | 0 | 0 | 9 | 86 |
| rebuild (A-087–A-124) | 36 | 1 (A-100) | 0 | 1 (A-091) | 0 | 38 |
| All | 111 | 3 | 0 | 1 | 9 | 124 |

The rebuild's 38 by stage: stage 1: 2, stage 4: 5, stage 5: 3, stage 6: 11, stage 7: 3, stage 8: 7, stage 9: 7.

| Severity | resolved | partly | accepted-risk | rejected | All | audit / rebuild |
|---|---|---|---|---|---|---|
| critical | 6 | 1 (A-004) | 0 | 0 | 7 | 5 / 2 |
| high | 19 | 0 | 0 | 0 | 19 | 12 / 7 |
| medium | 54 | 1 (A-100) | 1 (A-091) | 0 | 56 | 35 / 21 |
| low | 32 | 1 (A-073) | 0 | 9 | 42 | 34 / 8 |
| All | 111 | 3 | 1 | 9 | 124 | 86 / 38 |

Decisions: `fix` 113, `rejected / fix` 1 (A-046, resolved by its fix half), `rejected` 9, `accepted-risk` 1. The 114 fix
rows are the 114 fix findings `course.mjs` counts as closed; 111 of them are resolved in the code and 3 partly.

### 2.1 Table

Evidence cites lines at `a1.0.1`; "seat:" names what only the seat can show.

| ID | Origin | Severity | Decision | Tickets | State | Evidence at a1.0.1 |
|---|---|---|---|---|---|---|
| A-001 | audit | critical | fix | R-030 | resolved | Prune keeps any candidate with unlanded work or a dirty status `src/runtime/pruning.ts:668`; a worker spawn refuses UNLANDED_WORK `src/job/spawning.ts:872`; abandon saves to limen/abandon/<id> `src/job/abandoning.ts:293`. Tests `test/cli/seat-sweep.test.ts:2019`, `test/cli/spawn.test.ts:1251`. |
| A-002 | audit | critical | fix | R-031, R-101, R-104 | resolved | Retire takes only a record with a landed or abandoned marker 24 h old `src/runtime/retiring.ts:94`, never the git graph, and moves it to the archive; `limen prune --retire` is gone. Tests `test/cli/seat-sweep.test.ts:1147` (failed job with no commit kept), `test/cli/seat-sweep.test.ts:1192`. |
| A-003 | audit | critical | fix | R-057 | resolved | Pull carries head.repo `src/integrations/github-poller.ts:169`; a fork or deleted-fork PR whose author cannot write is refused with a comment `src/integrations/github-poller.ts:887`. Tests `test/cli/github.test.ts:939`, `test/cli/github.test.ts:977`. seat: poller account and App. |
| A-004 | audit | critical | fix | R-087, R-056, R-201, R-210 | partly | Allow-list env `src/config.ts:881`, empty credential.helper and hidden gh config `src/config.ts:590`, `src/config.ts:606`, Pi `--no-approve` `src/runtime/engine.ts:175`; tests `test/cli/spawn.test.ts:3363`, `test/config.test.ts:477`. Remainder (§2.3): jobs run as one account, G2's design, and can read its Claude login, accepted at gate 2 (`SECURITY.md:40`); no record accepts a job reading the read-only gh token file (`docs/seat/agent-setup.md:144`) or a keyring login over the user bus (`src/config.ts:606`). |
| A-005 | audit | high | fix | R-027 | resolved | Reaper ends the job's scope (or wrapper group) by TERM, grace, KILL before it writes failed; a scope not ended leaves the job running `src/runtime/reap.ts:189`. Tests `test/runtime/reap.test.ts:205`, `test/runtime/reap.test.ts:398`. seat: real systemd user scopes. |
| A-006 | audit | high | fix | R-055, R-106, R-118, R-122, R-124, R-134, R-135 | resolved | Owner channel publishes main only by fast-forward up to the last covered commit `src/project/coverage-rule.ts:242`, `seat/owner-channel.ts:1205`. Tests `test/seat/owner-channel.test.ts:240`, `test/project/coverage-rule.test.ts:114`. seat: read-only agents' token, owner account, main watch. |
| A-007 | audit | high | fix | R-058 | resolved | Prompt is a pointer of Limen fields `src/integrations/github-claims.ts:649`; text via `limen github show`, framed `src/integrations/github-copy.ts:227`; non-writers dropped `src/integrations/github-poller.ts:1049`. Tests `test/cli/github.test.ts:1106`, `test/integrations/github-poller.test.ts:594`. |
| A-008 | audit | high | fix | R-051, R-185 | resolved | Wake is a header computed from the record, no job text `src/job/wake-text.ts:80`, sent as a custom message `hook/wake.ts:1172`; no land sentence. Tests `test/job/wake-text.test.ts:40`, `test/job/wake-text.test.ts:754`, `test/cli/show.test.ts:807` (--result cut). |
| A-009 | audit | high | fix | R-052 | resolved | Note goes through a tool the extension registers `hook/handoff.ts:93`; the new session gets only a pointer with SHA-256 `hook/handoff.ts:206`; no trigger files in .limen/. Tests `test/hook/handoff.test.ts:204`, `test/cli/handoff-show.test.ts:78`. |
| A-010 | audit | high | fix | R-102 | resolved | `limen rule` and the start priority are cut; only a removed-name entry is left `src/project/removed-names.ts:42`, `src/runtime/start-queue.ts:46`. Tests `test/hook/communication.test.ts:1238` (no seat-rules block), `test/runtime/start-queue.test.ts:474`. |
| A-011 | audit | high | fix | R-054, R-133, R-137, R-169 | resolved | Prompt files from the published copy `src/runtime/context-message.ts:303`; preambles from the package `src/runtime/roles.ts:114`; land refuses owner files `src/job/landing.ts:1149`. Tests `test/runtime/context-message.test.ts:780`, `test/cli/land.test.ts:1795`. seat: copy owned by owner account. |
| A-012 | audit | high | fix | R-071, R-185 | resolved | Land decides from records and Git `src/job/land-conditions.ts:69`, with no TTY prompt; a wake states met or blocked, never land it `src/job/wake-text.ts:207`. Tests `test/job/land-conditions.test.ts:183`, `test/job/landing.test.ts:43`, `test/job/wake-text.test.ts:740`. |
| A-013 | audit | high | fix | R-064 | resolved | Verdict parsed from reply line 1 `src/job/verdict.ts:62` at finalize `src/job/finalize.ts:287`; land refuses no review, no verdict, FAIL and a PASS not at the tip `src/job/land-conditions.ts:444`. Tests `test/job/verdict.test.ts:100`, `test/job/land-conditions.test.ts:257`. |
| A-014 | audit | high | fix | R-062, R-153, R-200 | resolved | One slot check for every start of any role refuses MAX_JOBS `src/job/job-slots.ts:38`; maxJobs is required (D-210, no silent default). Tests `test/cli/spawn.test.ts:607`, `test/cli/spawn.test.ts:625`, `test/cli/group.test.ts:570`, `test/cli/continue.test.ts:1068`. |
| A-015 | audit | high | fix | R-069, R-159, R-177, R-178 | resolved | Rounds counted per ticket from records; review, repair and continue refuse ROUNDS_SPENT `src/job/rounds.ts:197`; `limen escalate` checks four parts. Tests `test/cli/spawn.test.ts:2703`, `test/cli/continue.test.ts:1444`, `test/cli/escalate.test.ts:92`. |
| A-016 | audit | high | fix | R-029, R-034, R-059, R-097, R-132, R-210, R-216 | resolved | Quota reset from the provider error `src/runtime/wrapper.ts:831`; sweep resumes 5 min after it `src/runtime/resuming.ts:37`, at most 3 `src/job/quota.ts:63`; owed wakes `hook/wake.ts:1446`. Tests `test/runtime/resuming.test.ts:260`, `test/hook/wake.test.ts:1255`. seat: sweep timer. |
| A-017 | audit | medium | fix | R-019, R-032 | resolved | Lock owner holds pid, start time and boot id; a mismatch is taken over `src/lock.ts:207`; a wait ends at 60 s `src/lock.ts:30`; the oneshot sweep has TimeoutStartSec `src/platform/systemd-units.ts:91`. Tests `test/lock.test.ts:270`, `test/lock.test.ts:320`. |
| A-018 | audit | medium | fix | R-019, R-057 | resolved | poll.lock goes through the shared lock module `src/integrations/github-poller.ts:1447`; doctor reports an abandoned lock `src/integrations/github-doctor.ts:594`. Tests `test/cli/github.test.ts:265`, `test/integrations/github-doctor.test.ts:269`. |
| A-019 | audit | medium | fix | R-021 | resolved | One writer: under the job lock, only from expected states, never after a terminal one, with an exclusive terminal claim `src/job/record.ts:1302`. Tests `test/job/record.test.ts:81`, `test/job/record.test.ts:111`, `test/job/record.test.ts:119`. |
| A-020 | audit | medium | fix | R-028 | resolved | Wrapper's SIGTERM forwards TERM to its group, KILLs the engine after the grace, limits stay armed `src/runtime/wrapper.ts:288`. Tests `test/runtime/wrapper.test.ts:706`, `test/runtime/wrapper.test.ts:770`, `test/runtime/wrapper.test.ts:804`. |
| A-021 | audit | medium | fix | R-037, R-103, R-187 | resolved | Land resumes steps merged, closed, cleaned `src/job/landing.ts:281`; close built in a temp index via pre-commit, main moved by CAS `src/spec/lanes.ts:854` `src/spec/lanes.ts:803`; branch deleted only after `src/job/landing.ts:874`. Tests `test/cli/land.test.ts:804`, `test/cli/land.test.ts:842`. |
| A-022 | audit | medium | fix | R-018 | resolved | One module: temp, fsync, rename, folder fsync `src/atomic-write.ts:88` `src/atomic-write.ts:117`. AST scan bans write primitives in src/, hook/, seat/ except listed log appends `test/structure.test.ts:1965`; `test/atomic-write.test.ts:140`. |
| A-023 | audit | medium | fix | R-005 | resolved | Hosted `--tab` mode cut (migrate hint only `src/project/removed-names.ts:50`). Every job, `limen github work` too, runs detached under route timeout and tool cap `src/runtime/wrapper.ts:617` `src/runtime/wrapper.ts:68`. Tests `test/cli/spawn.test.ts:3773`, `test/runtime/wrapper.test.ts:328`. |
| A-024 | audit | medium | fix | R-032, R-101, R-104 | resolved | `seat sweep --install` writes user units, 1-min timer `src/platform/systemd-units.ts:105`; no lingering refuses `src/runtime/sweeping.ts:181`; reap and wakes per project `src/runtime/sweeping.ts:336`. Tests `test/cli/seat-sweep.test.ts:1467`, `test/cli/seat-sweep.test.ts:1563`. seat: real timer. |
| A-025 | audit | medium | fix | R-048, R-049, R-050, R-127, R-128, R-130, R-142, R-147 | resolved | Pi runs `--no-extensions`, hooks and bridge by absolute path `src/runtime/coordinator-session.ts:94` `src/runtime/engine.ts:175`; non-root extensions refused `src/runtime/worker-extensions.ts:71`. Tests `test/seat/coordinator.test.ts:237`, `test/cli/continue.test.ts:902`. seat: root's Pi install. |
| A-026 | audit | medium | fix | R-058 | resolved | Public or unknown repo: Limen fields only `src/integrations/github-outbound.ts:95`; private: fragment after secret scan `src/integrations/github-outbound.ts:99`; branch only if the claim's `src/integrations/github-outbound.ts:69`. Test `test/integrations/github-poller.test.ts:224`. |
| A-027 | audit | medium | fix | R-002 | resolved | Finish webhooks, their sender and the token dotenv are cut; no code sends a job's whole final message off the seat; the GitHub module's bounded fragment after a secret scan is A-026's (`src/integrations/github-outbound.ts:99`). A leftover `.limen/finish-webhook.env` is listed for removal `src/project/leftovers.ts:65`. Test `test/cli/status.test.ts:133`. |
| A-028 | audit | medium | fix | R-053, R-149 | resolved | Only the registered coordinator steers, never a review `src/job/steer-delivery.ts:62` `src/job/steer-delivery.ts:74`; hook delivers only a valid envelope, origin prefixed `hook/steering.ts:537`. Tests `test/hook/steering.test.ts:309`, `test/job/steer-delivery.test.ts:65`. Forgery: accepted-risk. |
| A-029 | audit | medium | fix | R-026, R-050, R-060, R-107, R-148, R-150, R-203 | resolved | Land refuses a record with a group `src/job/landing.ts:417`, env check a mistake guard `src/job/landing.ts:251` `docs/groups.md:134`; job scope `src/runtime/launcher.ts:206`; sweep reports stray engines. Tests `test/cli/land.test.ts:1286`, `test/runtime/foreign-work.test.ts:102`. seat: cgroup scopes. |
| A-030 | audit | medium | fix | R-152, R-153 | resolved | Route per role only from published `routes.json`, a missing field refuses `src/project/routes.ts:124` `src/project/routes.ts:241`; model fallback and `LIMEN_WORKER_MODEL` removed `src/config.ts:205`. Tests `test/cli/spawn.test.ts:172`, `test/cli/spawn.test.ts:241`, `test/cli/continue.test.ts:172`. |
| A-031 | audit | medium | fix | R-063, R-159, R-162 | resolved | Note check gone; typed `## Acceptance` `src/spec/acceptance.ts:26`; Limen runs Checks and gate at the tip; land and review need a passed run `src/job/land-conditions.ts:240`; `unknown` blocks `src/job/verdict.ts:11`. Tests `test/job/land-conditions.test.ts:282`, `test/cli/spawn.test.ts:2591`. |
| A-032 | audit | medium | fix | R-071, R-186 | resolved | `stop --done` with a required reason sets `doneBy` `src/commands/stop.ts:12` `src/job/finalize.ts:86`; a `done:` prefix changes nothing (DONE_PREFIX); land conditions do not read `doneBy`; criteria run at the tip. Tests `test/cli/stop.test.ts:264`, `test/cli/stop.test.ts:308`. |
| A-033 | audit | medium | fix | R-050, R-132 | resolved | Root start script registers one coordinator per project `seat/coordinator.ts:146`; session start delivers owed wakes `hook/wake.ts:1716`; no-coordinator alert after 15 min `src/job/wake-delivery.ts:20`. Tests `test/hook/wake.test.ts:450`, `test/hook/wake.test.ts:393`, `test/seat/alerts.test.ts:718`. |
| A-034 | audit | medium | fix | R-051, R-052, R-072, R-179, R-180, R-199 | resolved | `limen decide` checks the owner quote `src/owner/decision-changes.ts:327`; active decisions to coordinator `hook/communication.ts:638` and ticket tasks `src/job/spawning.ts:681`; reminder each threshold `hook/handoff.ts:167`. Tests `test/cli/decide.test.ts:249`, `test/structure.test.ts:2471`. |
| A-035 | audit | medium | fix | R-070, R-183 | resolved | Limen files `review-<n>.md` on main by the atomic commit `src/job/filing.ts:129`; a review record gets no landed marker, so retire never takes it, and retire moves folders, never deletes `src/runtime/retiring.ts:94`. Tests `test/job/filing.test.ts:79`, `test/cli/seat-sweep.test.ts:1192`. |
| A-036 | audit | medium | fix | R-035 | resolved | Gate-file thresholds: past failAfter (2 h) failed, kind queue `src/runtime/start-queue.ts:196`; past diagnoseAfter (30 min) a diagnosis advisory `src/runtime/start-queue.ts:202`; phone line `seat/alerts.ts:249`. Tests `test/runtime/start-queue.test.ts:105`, `test/runtime/start-queue.test.ts:146`. |
| A-037 | audit | medium | fix | R-039, R-098, R-110, R-191 | resolved | Context message frozen per session `hook/communication.ts:381`, nothing in Pi's system prompt; board digest only on change `hook/communication.ts:621`; change notices. Tests `test/hook/communication.test.ts:1357`, `test/hook/communication.test.ts:1716`. seat: cache-write tokens after a land. |
| A-038 | audit | medium | fix | R-040 | resolved | Package registers split into owner, agent and specs; jobs get the agent register only `src/runtime/context-message.ts:60` `src/runtime/context-message.ts:62`; maintainer notes stripped. Tests `test/runtime/context-message.test.ts:345`, `test/runtime/context-message.test.ts:492`. |
| A-039 | audit | medium | fix | R-040 | resolved | Project override of the register cut; role texts come only from the package; `.agents/limen/communication.md` is listed as a leftover `src/project/leftovers.ts:93`. Tests `test/runtime/context-message.test.ts:405`, `test/hook/communication.test.ts:762`. |
| A-040 | audit | medium | fix | R-044, R-046 | resolved | Optional features cut or moved to module texts that load only while the module is on `src/runtime/context-message.ts:174`; manual 15,757 B (was 47,379 B); per-role token budget. Tests `test/runtime/context-message.test.ts:140`, `test/runtime/context-message.test.ts:647`. |
| A-041 | audit | medium | fix | R-043, R-115 | resolved | Section text appended to the tool result, no read asked, once per context, reset on compaction; vision on planned tickets only: `hook/communication.ts:180`, `hook/communication.ts:760`, `hook/communication.ts:787`. Tests: `test/hook/communication.test.ts:1046`, `test/hook/communication.test.ts:986`. |
| A-042 | audit | medium | fix | R-001, R-040 | resolved | Role texts from the package only (`src/runtime/context-message.ts:149`). No drift advisory. Status lists leftovers (`src/project/summary.ts:573`). Tests: `test/hook/communication.test.ts:751`, `test/runtime/context-message.test.ts:413`, `test/cli/init.test.ts:593`. Seat: bridge forwards AGENTS.md. |
| A-043 | audit | medium | fix | R-046 | resolved | The frame names the shared subscription window and says to spend tokens on evidence (`templates/capability.md:4`). The cue anchor: `templates/capability.md:9`, `hook/communication.ts:672`. Package-only: `src/runtime/context-message.ts:154`. Goldens pin it: `test/runtime/context-message.test.ts:120`. |
| A-044 | audit | medium | fix | R-042, R-182 | resolved | Note start, note check and reminders are gone; the first finish ends the job (`hook/finish.ts:16`). The task holds the criteria and who answers them (`src/job/spawning.ts:713`). Tests: `test/hook/finish.test.ts:58`, `test/hook/communication.test.ts:1259`, `test/job/spawning.test.ts:304`. |
| A-045 | audit | medium | fix | R-066, R-164, R-165, R-166, R-167, R-205 | resolved | Keeper cut (`src/project/removed-names.ts:47`). `spec fix` is a script; a clean board gets nothing (`src/spec/spec-fix.ts:64`). A collision names `ticket renumber` (`src/spec/ticket-check.ts:451`). Tests: `test/cli/spec-fix.test.ts:310`, `test/cli/land.test.ts:2447`, `test/cli/group.test.ts:1060`. |
| A-046 | audit | medium | rejected / fix | R-202, R-078 | resolved | Fix part: Limen files reports and the judgment (`src/job/filing.ts:22`, `src/runtime/research-step.ts:94`) and reviews verbatim (`templates/reviewer.md:20`). Tests: `test/runtime/research-step.test.ts:209`, `test/job/filing.test.ts:475`. Review opt-in per class rejected (A-013 V2). |
| A-047 | audit | medium | fix | R-052, R-059, R-125, R-126 | resolved | Seat code is TS in `seat/` under tsc (`tsconfig.json:21`) and biome. The status line reads `usage.json` (`hook/statusline.ts:83`), in coordinators only (`src/runtime/hook-set.ts:44`). Tests: `test/seat/usage-poll.test.ts:106`, `test/hook/statusline.test.ts:234`. Seat: real systemd-analyze. |
| A-048 | audit | medium | fix | R-007, R-061, R-140, R-080 | resolved | The viewer is cut and the tickets live in `src/spec/`. The only Picture seam is `src/spec/map-check.ts:1`, and `touches:` is checked only with the module on. Tests: `test/structure.test.ts:354` (no static core import of src/picture/), `test/cli/ticket.test.ts:143`. |
| A-049 | audit | medium | fix | R-002, R-003, R-004 | resolved | Pi is the only engine (`src/runtime/engine.ts:37`). Webhooks and Linear are cut (`src/project/removed-names.ts:28`). Doorbell and groups are modules, off by default (`src/project/modules.ts:4`). Tests: `test/cli/continue.test.ts:549`, `test/project/modules.test.ts:89`. |
| A-050 | audit | medium | fix | R-081 | resolved | `SECURITY.md` is rewritten: boundaries, including a per-job systemd scope (`SECURITY.md:14`), then the accepted risks with their reasons (`SECURITY.md:27`). The macOS-only claim is gone with contain.ts. Links checked by `test/doc-links.test.ts:25`. No test checks the wording against the code. |
| A-051 | audit | medium | fix | R-038, R-039, R-110, R-117 | resolved | A frozen context message (`src/runtime/context-message.ts:102`), re-sent after compaction (`hook/communication.ts:366`). Goldens: `test/runtime/context-message.test.ts:120`, `test/cli/continue.test.ts:415`, `test/cli/spawn.test.ts:2003`, `test/hook/communication.test.ts:600`. Seat: bridge debug log. |
| A-052 | audit | low | fix | R-026, R-028 | resolved | `stopped` only with a recorded stop request; any other signal is `failed`, kind signal (`src/runtime/wrapper.ts:866`). An OOM kill becomes kind oom (`src/job/finalize.ts:317`). Tests: `test/runtime/wrapper.test.ts:824`, `test/runtime/wrapper.test.ts:837`. |
| A-053 | audit | low | fix | R-021 | resolved | `running` is set only by a transition from `starting` (`src/runtime/wrapper.ts:353`). No transition leaves a terminal state (`src/job/record.ts:1308`). A stop during setup starts no engine (`src/runtime/wrapper.ts:423`). Tests: `test/job/record.test.ts:81`, `test/runtime/wrapper.test.ts:1102`. |
| A-054 | audit | low | fix | R-033 | resolved | The alerts read every registered project. The first read of a project records its present events as reported and sends nothing (`seat/alerts.ts:553`, `seat/alerts.ts:1231`). Tests: `test/seat/alerts.test.ts:186`, `test/seat/alerts.test.ts:271`. Seat: alerts service. |
| A-055 | audit | low | fix | R-019 | resolved | `ticket new` takes the project's ticket-number lock and reads the number again under it (`src/spec/series.ts:35`, `src/spec/ticket-folders.ts:344`). The collision check at land stays. Test: `test/cli/ticket.test.ts:1218`. |
| A-056 | audit | low | fix | R-021, R-027 | resolved | The identity {pid, born, bootId} is written on the move to running (`src/runtime/wrapper.ts:353`). A missing part is unknown, never alive (`src/runtime/liveness.ts:24`); the reaper ends it (`src/runtime/reap.ts:190`). Tests: `test/runtime/liveness.test.ts:7`, `test/runtime/reap.test.ts:176`. |
| A-057 | audit | low | rejected | R-037 | rejected | Compliant. Creation stays atomic through a hidden folder and a rename (`src/job/creation.ts:140`, rename `src/job/creation.ts:178`). The pattern carries over to the closing commit (`src/spec/lanes.ts:615`). |
| A-058 | audit | low | rejected | R-019 | rejected | Compliant. The identity model (pid, start time, boot id) carries over to the one lock module (`src/lock.ts:1`) and to job liveness (`src/runtime/liveness.ts:24`). |
| A-059 | audit | low | fix | R-036, R-042, R-108, R-152, R-159, R-162 | resolved | Time, tool and stall limits stay (`src/runtime/wrapper.ts:62`). Role timeout from routes (`src/project/routes.ts:68`); Checks time out on their own; stall reads scope CPU; role steers (`src/runtime/wrapper.ts:75`). Tests: `test/runtime/stalled-tool.test.ts:59`, `test/job/criteria-runs.test.ts:210`. |
| A-060 | audit | low | rejected | R-002 | rejected | Not applicable: the webhook queue is cut (G1.3). Only the leftover list and a removed-command hint remain (`src/project/leftovers.ts:65`, `src/project/removed-names.ts:28`). |
| A-061 | audit | low | fix | R-087, R-131 | resolved | Coordinator-only commands ask the live registration, no job scope and ancestry, no env var (`src/runtime/coordinator-registration.ts:170`); LIMEN_COORDINATOR removed (`src/config.ts:317`). Tests: `test/cli/spawn.test.ts:3363`, `test/cli/github.test.ts:1500`, `test/cli/github.test.ts:1606`. |
| A-062 | audit | low | fix | R-057 | resolved | Claims, readable copies and poll lock live in the poller's own state (`src/integrations/github-review.ts:53`, `src/integrations/github-poller.ts:540`); nothing written in .limen/github, test `test/cli/github.test.ts:796`. It still reads outcomes there by a no-follow read (`src/job/record.ts:1103`). |
| A-063 | audit | low | fix | R-057 | resolved | The repository comes from root's pin, never from git in the worker tree (`src/integrations/github-poller.ts:1322`). A structure test fails if the poller starts git: `test/structure.test.ts:2185`; no pin, no API call: `test/cli/github.test.ts:901`. |
| A-064 | audit | low | rejected | — | rejected | Compliant mechanism kept: key mode check (`src/integrations/github-poller.ts:505`), one-repository token (`src/integrations/github-poller.ts:464`), distinct Unix users (`src/integrations/github-poller.ts:1395`). The module-integrity extension went to A-025. |
| A-065 | audit | low | rejected | — | rejected | Compliant mechanism kept: mention parsing (`src/integrations/github-poller.ts:288`) and writer check, now admin and write only (`src/integrations/github-poller.ts:821`). The additions are A-003 and A-007. |
| A-066 | audit | low | fix | R-033, R-109, R-132 | resolved | Alerts run on their own account and send `<project> <event> <id>` only (`seat/alerts.ts:1168`); topic by LoadCredential (`seat/units.ts:79`); status warns (`src/project/summary.ts:471`). Tests: `test/seat/alerts.test.ts:158`, `test/seat/alerts.test.ts:171`. seat: credential, ntfy delivery. |
| A-067 | audit | low | rejected | R-125 | rejected | Compliant; decision rejected (A-047, G2). The status line now reads usage.json and loads only in coordinators (`src/runtime/hook-set.ts:44`). |
| A-068 | audit | low | fix | R-034 | resolved | quota-resume.ts is gone; the resume runs in seat sweep code (`src/runtime/resuming.ts:37`); a limit end is read from the provider's errorMessage only (`hook/wake.ts:712`), no error text in a turn. Tests: `test/runtime/resuming.test.ts:142`, `test/hook/wake.test.ts:1255`. |
| A-069 | audit | low | fix | R-204, R-221 | resolved | A delivery is a header line, then one escaped JSON line of author, job, kind, length and text (`src/job/group-events.ts:522`, `src/job/group-events.ts:549`). Test: `test/hook/group-peer.test.ts:385` (header-shaped peer text is not taken as a header). |
| A-070 | audit | low | fix | R-065, R-185 | resolved | ticket start and drop are operations (`src/spec/ticket-moves.ts:118`, `src/spec/ticket-moves.ts:196`); land refuses TICKET_NOT_ACTIVE (`src/job/landing.ts:975`). Tests: `test/cli/land.test.ts:1580`, `test/cli/ticket.test.ts:1612`, `test/cli/spawn.test.ts:1339`, `test/cli/land.test.ts:386`. |
| A-071 | audit | low | fix | R-079 | resolved | A seat sweep step counts landings since the newest findings file and leaves the wake quality (`src/runtime/quality-step.ts:19`). Tests: `test/runtime/quality-step.test.ts:86`, `test/runtime/quality-step.test.ts:157`. |
| A-072 | audit | low | fix | R-165, R-066, R-167 | resolved | Board and map-source checks in ticket check and land (`src/spec/ticket-check.ts:187`, `src/spec/ticket-check.ts:207`); keeper cut. Tests: `test/cli/ticket.test.ts:172`, `test/cli/ticket.test.ts:2821`, `test/cli/land.test.ts:2304`. |
| A-073 | audit | low | fix | R-181, R-183 | partly | Worker and reviewer spawn by one number (`test/cli/spawn.test.ts:1403`); filed findings checked (`test/cli/spawn.test.ts:1650`). Task-text spawns still check only Ticket: pointers (`src/job/spawning.ts:1163`); a team worker with no ticket starts (`test/cli/spawn.test.ts:2273`). |
| A-074 | audit | low | rejected | — | rejected | Compliant; the rules now ride the frozen context message instead of the system prompt (`src/runtime/context-message.ts:1`); the job note is cut (A-044). |
| A-075 | audit | low | rejected | R-205 | rejected | Compliant; rounds still advance in code under the deadline (`src/job/group-rounds.ts:144`); the group's land became a model-free job (R-205). |
| A-076 | audit | low | rejected | R-002 | rejected | Not applicable: webhooks are cut (R-002); no webhook queue module exists in src at a1.0.1. |
| A-077 | audit | low | fix | R-041 | resolved | The cue is the audience line, a failure, the ticket, the last touch and the anchor (`hook/communication.ts:666`). Tests: `test/hook/communication.test.ts:790`, `test/hook/communication.test.ts:798`, `test/hook/communication.test.ts:831`. |
| A-078 | audit | low | fix | R-051, R-098 | resolved | A wake is a computed header with the result's path and no job text (`src/job/wake-text.ts:80`). Test: `test/job/wake-text.test.ts:40`. Measurement by limen stats (`src/job/statistics.ts:225`); seat: cache-read numbers before and after. |
| A-079 | audit | low | fix | R-006, R-039, R-110 | resolved | A continuation carries the parent's context.md byte for byte (`src/job/continuation.ts:483`); group rounds and the quota resume go through startContinue (`src/job/group-rounds.ts:213`); continue --review cut. Tests: `test/cli/continue.test.ts:252`, `test/cli/continue.test.ts:428`. |
| A-080 | audit | low | fix | R-206 | resolved | The coordinator is no recipient of findings (`src/job/group-events.ts:338`) and loads no group hook (`src/runtime/hook-set.ts:44`); it hears a group once, by its wake. Tests: `test/cli/group.test.ts:1947`, `test/cli/group.test.ts:2145`. |
| A-081 | audit | low | fix | R-009, R-045 | resolved | Read-only roles lack edit and write (`src/runtime/roles.ts:53`), passed as --tools and --no-skills (`src/runtime/engine.ts:179`); a write ends read-only-violation (`src/job/finalize.ts:301`). Tests: `test/runtime/engine.test.ts:218`, `test/cli/spawn.test.ts:1835`. |
| A-082 | audit | low | fix | R-044, R-206 | resolved | One hook-set function: a coordinator gets wake, communication, statusline and handoff, no group-peer, no steering (`src/runtime/hook-set.ts:42`). Tests: `test/runtime/hook-set.test.ts:21`, `test/hook/group-peer.test.ts:325`. |
| A-083 | audit | low | fix | R-008, R-020 | resolved | A platform interface with one Linux implementation (`src/platform/platform.ts:24`); the package declares linux only (`package.json:31`); no darwin branch is left in src. Test: `test/structure.test.ts:2616`. |
| A-084 | audit | low | fix | R-261, R-262, R-263, R-081 | resolved | Code constants are generated into marked doc sections (`src/doc-sections.ts:1`), and a test fails when one is stale (`test/doc-sections.test.ts:81`). The Table C lines are fixed, e.g. 180 s at `CONTRIBUTING.md:11`. Prose outside the sections has no test. |
| A-085 | audit | low | fix | R-046, R-114, R-189 | resolved | Facts shared by all job roles are one part (`src/runtime/context-message.ts:63`); the finish-ping text is gone. Sentence-duplicate check in the suite: `test/templates.test.ts:217`; `test/runtime/context-message.test.ts:274`. |
| A-086 | audit | critical | fix | R-039, R-220 | resolved | Context message sent at session start and again after a compaction (`hook/communication.ts:366`); no system-prompt append (`src/runtime/engine.ts:189`). Tests: `test/cli/spawn.test.ts:1942`, `test/hook/communication.test.ts:582`, `test/hook/communication.test.ts:600`. seat: step 4.2. |
| A-087 | stage 1 | high | fix | R-019 | resolved | A dead lock is moved aside under a claim to a unique name, and the new lock is created exclusively (`src/lock.ts:401`, `src/lock.ts:375`); the registry is written under the lock (`src/project/seat.ts:24`). Tests: `test/lock.test.ts:549`, `test/project/seat.test.ts:191`, both pass. |
| A-088 | stage 1 | low | fix | R-007 | resolved | `jobWait` settles only once the record is terminal, the pid it names has exited, no run is pending and the lock is gone (`test/test-project.ts:160`); `waitJob` blocks on it (`test/test-project.ts:1651`). Test `test/test-project.test.ts:58` keeps a wrapper tail alive; passes. |
| A-089 | stage 4 | high | fix | R-111 | resolved | A settle marks only the deliveries whose `message_start` entered its run (`hook/wake.ts:757`), so a deferred wake waits for its own settle. Test `test/hook/wake.test.ts:1768` holds a settle while three wakes go out (the fake defers as Pi 1.5.1 does); passes. seat: 4.14 passed on a0.4.0. |
| A-090 | stage 4 | high | fix | R-111 | resolved | One starter per idle sweep (`hook/wake.ts:1165`), the rest go as follow-ups from `before_agent_start` (`hook/wake.ts:741`); a wake that enters no run is counted after 30 s (`hook/wake.ts:1493`). Tests `test/hook/wake.test.ts:1821`, `test/hook/wake.test.ts:2191`. seat: 4.14 passed. |
| A-091 | stage 4 | medium | accepted-risk | — | accepted-risk | The test was never named, so nothing to fix. D-130 makes each gate run write its whole output (`adrian-rebuild/tools/gate.mjs:135`); each one-off failure since was named and became a finding: A-092, A-097, A-099, A-100, A-112, A-118, A-121, A-122. |
| A-092 | stage 4 | medium | fix | R-112 | resolved | The shutdown awaits the session start's registrations and the sweep (`hook/wake.ts:873`); teardown steps run last added first, the hook before the folder's removal (`test/environment.ts:49`). Test `test/hook/wake.test.ts:366` reads the seat folder right after shutdown. |
| A-093 | stage 4 | medium | fix | R-113, R-119, R-123 | resolved | An unregistered folder whose status Git cannot read is recorded, not held (`src/runtime/pruning.ts:681`), and moved into the archive with Git's failure (`src/runtime/pruning.ts:616`). Tests `test/runtime/pruning.test.ts:291`, `test/runtime/pruning.test.ts:354`, `test/runtime/pruning.test.ts:416`. |
| A-094 | stage 5 | medium | fix | R-050, R-143, R-147, R-151 | resolved | Coordinator Pi uses root's coordinator agent folder (`src/config.ts:786`) and an isolated bridge (`src/config.ts:791`); its start refuses a folder that is not root's alone (`seat/coordinator.ts:370`). Tests `test/seat/coordinator.test.ts:292`, `test/seat/coordinator.test.ts:777`. seat: 5.3, 5.4. |
| A-095 | stage 5 | medium | fix | R-049, R-050, R-054 | resolved | Job bridge settings: `["project"]` (`src/platform/job-agent-folder.ts:46`), checked by spawn (`src/platform/job-agent-folder.ts:130`); `.claude` is owner-listed (`src/project/owner-files.ts:9`); tests `test/cli/spawn.test.ts:3552`, `test/cli/land.test.ts:1795`, `test/seat/engine-setup.test.ts:432` |
| A-096 | stage 5 | medium | fix | R-050, R-133, R-151 | resolved | Coordinator bridge settings name no source (`src/platform/job-agent-folder.ts:52`), written by `seat/engine-setup.ts:656`; its CLAUDE.md comes in the context message from the published copy. Tests `test/seat/engine-setup.test.ts:449`, `test/runtime/context-message.test.ts:798`. seat: 5.3, 5.20. |
| A-097 | stage 6 | medium | fix | R-154 | resolved | The cause was not a race: the hex token of a job id read as a ticket number (odds about 0.23 %). `namedFeatures` drops the token (`src/job/job.ts:189`). Test `test/job/job.test.ts:62`, on the failed gate's id, failed before the fix; it passes now. |
| A-098 | stage 6 | critical | fix | R-158 | resolved | No script passes `--test-force-exit` (`package.json:26`); `until` ends its watch and interval when its test aborts (`test/test-project.ts:2162`). Tests `test/structure.test.ts:57` and `test/test-project.test.ts:336` (a timed-out wait fails by name and the file ends); both pass. |
| A-099 | stage 6 | medium | fix | R-161 | resolved | Cause (bound or outside end) fixed before Limen's own TERM (`src/job/spawning.ts:1833`); the bound runs on the process clock, which stands still in tests (`src/clock.ts:228`). Tests `test/job/spawning.test.ts:685`, `test/job/spawning.test.ts:726`. The two failures were never reproduced. |
| A-100 | stage 6 | medium | fix | R-168 | partly | The gate failure is fixed: its cause was the checkout path's width, not load (`test/cli/status.test.ts:708`). Unchanged: an `is-active` past 3 s still reads as inactive (`src/platform/linux.ts:395`) and prints the install hint (`src/project/summary.ts:471`). |
| A-101 | stage 6 | high | fix | R-170 | resolved | The hook judges only lines of refs/heads/main, so writing a detached HEAD does not move main (`src/project/main-guard.ts:180`). Tests `test/project/main-guard.test.ts:310`, `test/job/spawning.test.ts:156` (review spawn with the hook installed). seat: 6.8 on a0.6.1, F007's review PASS and land. |
| A-102 | stage 6 | low | fix | R-171 | resolved | A git call in a missing folder is refused as such, before any spawn or fallback (`src/project/git.ts:1202`); the end of a job counts no commits when its worktree is missing (`src/job/finalize.ts:410`). Tests `test/job/finalize.test.ts:283`, `test/project/git.test.ts:272`. |
| A-103 | stage 6 | high | fix | R-172 | resolved | A bus policy denies the account resolved's bus name (`seat/egress.ts:271`); a unit bound to resolved gives its uid a no-rights ACL entry on the varlink socket (`seat/egress.ts:234`). Tests `test/seat/egress.test.ts:199`, `test/seat/egress.test.ts:226`. seat: 7.6, block `egress` 27/1/3. |
| A-104 | stage 6 | medium | fix | R-173 | resolved | The log hosts are on the list: results-receiver (`seat/egress.ts:54`) and an anchored pattern for the storage hosts (`seat/egress.ts:69`). Tests `test/seat/egress.test.ts:75`, `test/seat/egress-proxy.test.ts:159`, `test/seat/egress-proxy.test.ts:175`. seat: 7.7, the log read through the proxy. |
| A-105 | stage 6 | low | fix | R-174 | resolved | A call that is one limen command is exempt from the sleep refusal, quoted arguments as data (`src/runtime/mistake-guard.ts:57`, `src/runtime/mistake-guard.ts:69`). Test `test/runtime/mistake-guard.test.ts:78`; the T-34 test keeps the other refusals (`test/runtime/mistake-guard.test.ts:88`). |
| A-106 | stage 6 | medium | fix | R-175 | resolved | `checkProxyNames` (`seat/coordinator.ts:236`, run at `seat/coordinator.ts:113` before the folder is read) refuses PROXY_NAMES_MISSING, next `exec bash -l`, while the egress rules file exists; tests `test/seat/coordinator.test.ts:493`, `test/seat/coordinator.test.ts:518`. seat: 7.8 passed. |
| A-107 | stage 6 | low | fix | R-176, R-194 | resolved | Start steps marked (`src/runtime/start-times.ts:20`, `hook/communication.ts:147`); R-194 loads each hook through a native-require entry (`hook/entry/communication-entry.ts:10`, `src/runtime/hook-set.ts:60`); test `test/hook/entry.test.ts:80`. seat: M-14 at 8.4, 2.6–5.9 s, was 16.4–18.5 s. |
| A-108 | stage 7 | medium | fix | R-192 | resolved | `loginAlerts` (`seat/alerts.ts:635`) rings `seat login <CODE>` once; TOKEN_EXPIRED only after work past expiry + 5 min (`seat/alerts.ts:686`, R-192 Decision 1); renewal step `seat/usage-poll.ts:188`; tests `test/seat/alerts.test.ts:1259`, `test/seat/alerts.test.ts:1294`. seat: 8.3 rang. |
| A-109 | stage 7 | low | fix | R-193 | resolved | Phase 4 installs Node 26.15.0 as its /opt tree with four links (`docs/seat/agent-setup.md:109`, `docs/seat/agent-setup.md:126`); the smoke job runs on a committed ticket (`docs/seat/agent-setup.md:224`, `docs/seat/README.md:24`). Docs only, no test. |
| A-110 | stage 7 | low | fix | R-196 | resolved | The check wake's header names `gh api …/runs/<id>/jobs` and `gh api …/actions/jobs/<job id>/logs` (`src/project/project-wake.ts:351`); test `test/project/project-wake.test.ts:197`; docs `docs/commands.md:708`. seat: 8.5 printed the failed job's log, exit 0. |
| A-111 | stage 8 | medium | fix | R-197 | resolved | Doctor follows root's link, Node of NODE_MAJOR or newer (`src/integrations/github-doctor.ts:158`, `src/integrations/github-doctor.ts:347`); setup `seat/github-setup.ts:343`; tests `test/integrations/github-doctor.test.ts:113`, `test/seat/github-setup.test.ts:394`. seat: doorbell not connected. |
| A-112 | stage 8 | medium | fix | R-212 | resolved | `knobReading` (`src/runtime/queue-reading.ts:213`) reads a body that is no JSON object as unknown (`src/runtime/queue-reading.ts:223`), so no parse throw ends a job internal; tests write the reading atomically (`test/test-project.ts:2043`); test `test/runtime/queue-reading.test.ts:162`. |
| A-113 | stage 8 | critical | fix | R-217 | resolved | No divergence line is no synthesis (`src/job/synthesis.ts:70`); wakes and filed header say so (`src/project/project-wake.ts:504`, `src/job/filing.ts:567`); rule `templates/synthesis.md:2`; tests `test/job/synthesis.test.ts:39`, `test/project/project-wake.test.ts:658`, `test/job/filing.test.ts:573`. |
| A-114 | stage 8 | high | fix | R-218 | resolved | A research run loads no `finish` hook (`src/runtime/hook-set.ts:47`) and its roles lack the tool (`src/runtime/roles.ts:59`, `src/runtime/roles.ts:79`); tests `test/runtime/hook-set.test.ts:44`, `test/runtime/roles.test.ts:37`, `test/research/engine-run.test.ts:141` (argv `read,bash`). Module off. |
| A-115 | stage 8 | low | fix | R-222 | resolved | Ticket passes the strict check, `gateCommand` set, teams on the worker's route (`bin/limen-group-fixture.mjs:67`, `bin/limen-group-fixture.mjs:78`, `bin/limen-group-fixture.mjs:100`); tests `test/bin/limen-group-fixture.test.ts:92`, `test/bin/limen-group-fixture.test.ts:121`. seat: 9.2 not run. |
| A-116 | stage 8 | medium | fix | R-223 | resolved | Pi's no-login line (`src/runtime/engine-login.ts:28`) ends the job failed, kind launch, naming the route's provider (`src/runtime/wrapper.ts:808`, `src/research/engine-run.ts:488`); tests `test/runtime/wrapper.test.ts:588`, `test/research/engine-run.test.ts:246`. seat: 9.3 not yet run. |
| A-117 | stage 8 | low | fix | R-224 | resolved | A landed job shows `git diff --stat <from> <sha>` or one line `landed in <sha> at <at>`, never git's error (`src/job/listing.ts:234`, `src/job/listing.ts:239`, `src/project/git.ts:1178`); tests `test/cli/show.test.ts:499`, `test/cli/show.test.ts:531`. |
| A-118 | stage 9 | medium | fix | R-252 | resolved | The wake hook's shutdown awaits the sweep in flight (`hook/wake.ts:872`, `hook/wake.ts:1535`), so no sweep writes a refusal after the shutdown settles; reproduction `test/hook/wake.test.ts:774`. |
| A-119 | stage 9 | high | fix | R-268 | resolved | Test mode needs LIMEN_TEST_MODE=1 and a package whose real path root does not own (`src/config.ts:393`, `src/config.ts:378`); `testKnob` and `wrapperEnvironment` ask it (`src/config.ts:404`, `src/config.ts:887`); tests `test/config.test.ts:338`, `test/config.test.ts:526`. seat: /opt/limen root's. |
| A-120 | stage 9 | medium | fix | R-269 | resolved | `timeout-minutes: 120` with its basis (`.github/workflows/check.yml:18`); test `test/structure.test.ts:163`; run 50653915682 (dd1645f6) green on GitHub's runner in 38.7 min. A run on the pushed `main` itself is not read here. |
| A-121 | stage 9 | medium | fix | R-270 | resolved | One helper reads only `/^\d+$/` entries in number order (`test/test-project.ts:1688`); the three readers use it (`test/cli/spawn.test.ts:147`, `test/runtime/wrapper.test.ts:215`, `test/hook/wake.test.ts:2043`); test `test/test-project.test.ts:197`. |
| A-122 | stage 9 | medium | fix | R-271 | resolved | `teardown` runs steps last added first, each also after a failure (`test/environment.ts:49`); hook shutdowns come after the project's removal step (`test/hook/steering.test.ts:98`, `test/hook/wake.test.ts:289`, `test/hook/statusline.test.ts:122`); test `test/test-project.test.ts:396`. |
| A-123 | stage 9 | medium | fix | R-272 | resolved | CI drops go-w on setup-node's Node (`.github/workflows/check.yml:31`); EISDIR fits Node 24 (`test/outcome.test.ts:325`); sudo read by `checkRead` (`src/integrations/github-doctor.ts:398`); tests `test/structure.test.ts:200`, `test/integrations/github-doctor.test.ts:621`. Run 50653915682 green. |
| A-124 | stage 9 | medium | fix | R-273 | resolved | `block` runs mkfifo detached in a process group of its own and awaits it (`test/fake-engine.mjs:842`), so a TERM to the engine's group reaches only the engine; test `test/fake-engine.test.ts:602`; run 50653915682 green on GitHub's runner. |

### 2.2 Critical and high

Each paragraph names the mechanism at a1.0.1 and a test that covers it; the cited tests passed in the gate of a1.0.1
(4,655 pass, 0 fail, `adrian-rebuild/evidence/gate-time-a1.0.1.md`).

**A-001 (critical, audit, resolved): prune removed unlanded work.** `keptCandidates` keeps every candidate that holds
unlanded work, a dirty status or an unsaved nested commit (`src/runtime/pruning.ts:668`); a spawn's setup no longer
prunes, the seat sweep's daily prune being the only caller; a worker spawn refuses `UNLANDED_WORK` naming continue and
abandon (`src/job/spawning.ts:872`); abandon saves the work to `limen/abandon/<id>` (`src/job/abandoning.ts:293`).
Tests: `test/cli/seat-sweep.test.ts:2019` replays the audit's experiment (a failed job with an untracked file is kept),
and `test/cli/spawn.test.ts:1251`.

**A-002 (critical, audit, resolved): retire deleted records by the git graph.** `markedAt` takes only a terminal record
with a `landed` or `abandoned` marker at least 24 h old (`src/runtime/retiring.ts:94`), deletes a branch only for a job
marked landed, and moves the record whole into the archive; `limen prune --retire` is gone. Tests:
`test/cli/seat-sweep.test.ts:1147` keeps a failed job with no commit (the audit's case), and
`test/cli/seat-sweep.test.ts:1192` checks the archive byte for byte.

**A-003 (critical, audit, resolved): a fork's pull request reached a review.** The poller parses `head.repo`
(`src/integrations/github-poller.ts:169`), and `forkRefusal` (`src/integrations/github-poller.ts:887`) refuses a pull
request from a fork, or from a deleted fork, unless its author can write, with one comment and nothing handed to the
coordinator. Tests: the four fork tests of `test/cli/github.test.ts`, among them `test/cli/github.test.ts:939` and
`test/cli/github.test.ts:977`. seat: the real App and repository.

**A-004 (critical, audit, partly): jobs ran with the spawner's environment as the account holding all credentials.** The
job environment is an allow-list (`src/config.ts:881`), git's credential helper is reset and its askpass blanked
(`src/config.ts:590`), gh's configuration is hidden (`src/config.ts:606`), Pi runs with `--no-approve`
(`src/runtime/engine.ts:175`), and the researcher runs on an account of its own behind the egress allow-list. Tests:
`test/cli/spawn.test.ts:3363`, `test/config.test.ts:477`. What remains is in §2.3.

**A-005 (high, audit, resolved): the reaper marked a live engine's job failed.** `endDeadJob` ends the job's systemd
scope, or for an old record the wrapper's process group, by TERM, a grace and KILL, and writes `failed` only after that;
a scope that did not end leaves the job running with a `stuck` count (`src/runtime/reap.ts:189`). Tests:
`test/runtime/reap.test.ts:205`, `test/runtime/reap.test.ts:398` (16 of 16 pass). seat: real user scopes.

**A-006 (high, audit, resolved): "only the human pushes main" rested on a client-side hook and a shared credential.**
`main` is published only by the owner channel's own clone, by fast-forward up to the newest commit every new commit of
which is covered (`src/project/coverage-rule.ts:242`, called at `seat/owner-channel.ts:1205`); an uncovered commit holds
publication and rings; jobs hold no write credential (A-004, B1″). Tests: `test/seat/owner-channel.test.ts:240`,
`test/project/coverage-rule.test.ts:114`. A forged land marker is G2's accepted risk.

**A-007 (high, audit, resolved): GitHub text entered the coordinator's prompt.** The prompt is `claimPrompt`, Limen's
fields only (`src/integrations/github-claims.ts:649`); GitHub text comes only from `limen github show`, framed as
untrusted blocks cut at 24,000 characters (`src/integrations/github-copy.ts:227`); text by authors who cannot write is
dropped (`src/integrations/github-poller.ts:1049`). Tests: `test/cli/github.test.ts:1106`,
`test/integrations/github-poller.test.ts:594`.

**A-008 (high, audit, resolved): a job's whole final message entered the coordinator with a landing instruction.**
`completionWake` builds the wake from record fields only (`src/job/wake-text.ts:80`), sent as a custom message
(`hook/wake.ts:1172`); its land line states "conditions met" or a blocking code, never an instruction
(`src/job/wake-text.ts:207`); the result is read with `limen show <id> --result`, cut at 8,000 characters. Tests:
`test/job/wake-text.test.ts:40`, `test/cli/show.test.ts:807`. Another job overwriting a `result` is G2's accepted risk.

**A-009 (high, audit, resolved): a worker-written handoff file became the next session's first user message.** The note
goes through a tool that the extension registers in the coordinator's process (`hook/handoff.ts:93`), and the new
session gets only a pointer with the archive's SHA-256 (`hook/handoff.ts:206`), which `limen handoff show` checks.
Tests: `test/hook/handoff.test.ts:204`, `test/cli/handoff-show.test.ts:78`.

**A-010 (high, audit, resolved): any job could write seat rules.** `limen rule`, its folder and the start priority are
cut; only a removed-name entry is left (`src/project/removed-names.ts:42`), and the communication hook ignores a
leftover folder. Tests: `test/hook/communication.test.ts:1238`, `test/runtime/start-queue.test.ts:474`.

**A-011 (high, audit, resolved): prompt files were read from the checkout every job can write.** Vision, styleguide,
AGENTS.md, board sections and limits come from the published copy through `promptRoot`, which refuses when there is no
copy (`src/runtime/context-message.ts:303`); role preambles come only from the root-owned package
(`src/runtime/roles.ts:114`); land refuses a branch that touches an owner file (`src/job/landing.ts:1149`). Tests:
`test/runtime/context-message.test.ts:780`, `test/cli/land.test.ts:1795`. seat: the copy owned by the owner account.

**A-012 (high, audit, resolved): land waited on a TTY prompt and a model's sentence.** `landReading` decides from
records and Git (`src/job/land-conditions.ts:69`) with no TTY prompt, and a wake states met or blocked
(`src/job/wake-text.ts:207`). Tests: `test/job/land-conditions.test.ts:183`, `test/job/landing.test.ts:43`,
`test/job/wake-text.test.ts:740`.

**A-013 (high, audit, resolved): the review verdict was prose.** `reviewVerdict` parses line 1 of the reply
(`src/job/verdict.ts:62`) at the reviewer's finalize (`src/job/finalize.ts:287`); land refuses `NO_REVIEW` outside
`spec/`, `NO_VERDICT`, `REVIEW_FAILED` and `REVIEW_NOT_AT_TIP` (`src/job/land-conditions.ts:444`). Tests:
`test/job/verdict.test.ts:100`, `test/job/land-conditions.test.ts:257`.

**A-014 (high, audit, resolved): no limit on parallel jobs.** `holdJobSlots` is asked by spawn, continue, group start
and research submit, counts every running job of any role, refuses `MAX_JOBS` and checks again under the jobs lock
(`src/job/job-slots.ts:38`); `maxJobs` is required, with no silent default (D-210). Tests: `test/cli/spawn.test.ts:607`,
`test/cli/group.test.ts:570`, `test/cli/continue.test.ts:1068`.

**A-015 (high, audit, resolved): review rounds had no hard limit.** Rounds are counted per ticket from live and archived
records, and review, repair and continue refuse `ROUNDS_SPENT` (`src/job/rounds.ts:197`); `limen escalate` checks four
parts. Tests: `test/cli/spawn.test.ts:2703`, `test/cli/continue.test.ts:1444`, `test/cli/escalate.test.ts:92`. The alert
rings for the escalation question, so the alert follows the coordinator's `limen escalate`, not the `ROUNDS_SPENT`
refusal itself.

**A-016 (high, audit, resolved): a quota stop was read from model text and resumed by prose.** The reset comes from the
engine's rate-limit event or the provider's error, never from model text (`src/runtime/wrapper.ts:831`); the minute
sweep resumes 5 min after it (`src/runtime/resuming.ts:37`), at most 3 times, then `quota-exhausted`
(`src/job/quota.ts:63`); wakes cut by the limit are owed and sent after (`hook/wake.ts:1446`). Tests:
`test/runtime/resuming.test.ts:260`, `test/hook/wake.test.ts:1255`. seat: the timer and a real limit (step 3.4).

**A-086 (critical, audit, resolved): the standing instructions never reached the model.** The communication hook sends
the role's frozen context message as a custom message at session start, and again after a compaction that dropped it
(`hook/communication.ts:366`); the wrapper refuses to start an engine without the job's `context.md`
(`src/runtime/wrapper.ts:771`); nothing is appended to Pi's system prompt (`src/runtime/engine.ts:189`). Tests:
`test/hook/communication.test.ts:582`, `test/runtime/wrapper.test.ts:263`, `test/cli/spawn.test.ts:1942`. The fake
engine's view is Limen's own model of the bridge (`src/runtime/bridge-view.ts`), so the real request is shown only on
the seat (steps 4.1 and 4.2, and R-220's re-send at 9.2).

**A-087 (high, stage 1, resolved): two processes could take over the same dead lock.** `takeOver` takes a claim keyed by
the dead record, reads the lock again, and only then renames it to a unique name (`src/lock.ts:401`); the new lock is
created by an exclusive write (`src/lock.ts:375`); the registry is written whole under the lock
(`src/project/seat.ts:24`). Tests: `test/lock.test.ts:549` pauses a process at the injection point while another takes
over; `test/project/seat.test.ts:191` leaves 41 entries after 41 concurrent registrations.

**A-089 (high, stage 4, resolved): a wake held past one settle was counted unconfirmed.** A settle marks only the
deliveries whose `message_start` entered its run (`hook/wake.ts:757`), so a wake held past one settle waits for the
settle of its own run. Test: `test/hook/wake.test.ts:1768` holds a settle while three wakes go out; it failed before
R-111. seat: step 4.14 passed on a0.4.0, two pairs of trial jobs ending in the same second (state-log.md, lines
3775–3789).

**A-090 (high, stage 4, resolved): several wakes sent into one idle session started competing runs.** One wake starts a
run per idle sweep (`hook/wake.ts:1165`), the rest go as follow-ups from `before_agent_start` (`hook/wake.ts:741`), and
a wake that enters no run is counted after 30 s (`hook/wake.ts:1493`). Tests: `test/hook/wake.test.ts:1821`,
`test/hook/wake.test.ts:2191`, on a fake that reproduces Pi's gap between a send and its run
(`test/fake-engine.test.ts:541`). seat: step 4.14.

**A-098 (critical, stage 6, resolved): `--test-force-exit` let the gate pass with tests unreported.** No script passes
the flag (`package.json:26`), and `test/structure.test.ts:57` fails if one brings it back; `until` ends its watch and
interval when its test aborts (`test/test-project.ts:2162`), the hang the flag once hid. Test:
`test/test-project.test.ts:336` (a wait that never holds fails by name and the file ends). R-158 measured 19 of 65 runs
short with the flag and 0 of 24 without (`adrian-rebuild/R-158-test-runs-without-force-exit/outcome.md:66`).

**A-101 (high, stage 6, resolved): the main guard refused a review's detached worktree.** The hook judges only lines of
`refs/heads/main` (`src/project/main-guard.ts:180`), so a detached `HEAD` write does not count as a move of `main`.
Tests: `test/project/main-guard.test.ts:310`, `test/job/spawning.test.ts:156`. seat: step 6.8 on a0.6.1 reviewed and
landed F007 through the hook (state-log.md, line 7579).

**A-103 (high, stage 6, resolved): the agents' account reached the resolver past the egress rule.** A bus policy denies
the account resolved's bus name (`seat/egress.ts:271`), and a unit bound to resolved gives the account's uid a no-rights
entry on the varlink socket (`seat/egress.ts:234`). Tests: `test/seat/egress.test.ts:199`,
`test/seat/egress.test.ts:226`. seat: step 7.6 ended 27 pass, 1 fail, 3 look; the fail was the check's wording for the
bus refusal, fixed in the `Tools:` commit `0df73dd3` (state-log.md, line 8413).

**A-113 (critical, stage 8, resolved): a result without a divergence line passed as a synthesis.** `parseSynthesis`
returns `NO_LINE` when no divergence line exists (`src/job/synthesis.ts:70`); the wakes and the filed header say so
(`src/project/project-wake.ts:504`, `src/job/filing.ts:567`); the writer's rule asks for a line also when the inputs
agree (`templates/synthesis.md:2`). Tests: `test/job/synthesis.test.ts:39`, `test/project/project-wake.test.ts:658`,
`test/job/filing.test.ts:573`. Groups and research are off, so no synthesis has run on the seat since the fix.

**A-114 (high, stage 8, resolved): a research run's report went through a `finish` tool whose text was lost.** A
research run loads no `finish` hook (`src/runtime/hook-set.ts:47`), and researcher and judge lack the tool
(`src/runtime/roles.ts:59`, `src/runtime/roles.ts:79`), so the final message the runner reads is the report. Tests:
`test/runtime/hook-set.test.ts:44`, `test/runtime/roles.test.ts:37`, `test/research/engine-run.test.ts:141` (argv
`--tools read,bash`).

**A-119 (high, stage 9, resolved): an environment variable turned off the root-owned checks.** Test mode needs
`LIMEN_TEST_MODE=1` and a package whose real path root does not own (`src/config.ts:393`, `src/config.ts:378`);
`testKnob` and `wrapperEnvironment` ask it (`src/config.ts:404`, `src/config.ts:887`), and no other code reads a knob
from the environment. Tests: `test/config.test.ts:338`, `test/config.test.ts:526`. seat: a release owned by root, which
phase 4 sets.

### 2.3 Partly

One rule decides between `resolved` and `partly` for a finding whose problem is partly left: the row is `resolved` when
the part left is one its own Decision names as accepted risk (A-025, A-028, A-029 and others), and `partly` when the
part left is the finding's own problem, whether a record accepts it or not.

- **A-004 (critical).** Every item of the Decision is in the code: T1 (allow-list environment, no `LIMEN_COORDINATOR`,
  no logged-in credential helper for git and gh) and B2c (researcher on its own account). What remains of the finding's
  title, "as the account that holds all credentials", and how each part is recorded:
  - every job runs as the agents' account (`SECURITY.md:7`): G2's design, which puts the owner channel, research and
    alerts on accounts of their own instead of giving each job a user (`adrian-rebuild/audit.md:223`);
  - a job can read that account's Claude login: accepted at gate 2 (A-067's Decision, `adrian-rebuild/audit.md:1483`;
    `SECURITY.md:40`);
  - a job can read the agents' gh token as a file, since `GH_CONFIG_DIR` hides it from gh, not from the account
    (`docs/seat/agent-setup.md:144`); G2 makes that token read-only (`SECURITY.md:10`), but no accepted-risk entry names
    its readability;
  - gh in a job would still find a login kept in a system keyring through the user bus (`src/config.ts:606`); no record
    accepts it. Gate 5.3 placed it as "no change, step 3.10 shows which"
    (`adrian-rebuild/evidence/gate-5.3-placement.md:91`), and step 3.10 on 2026-11-25 found the seat's token in gh's
    file and `gh api` failing in a job with exit 4 (state-log.md, lines 2331–2345), so the path is not in use on the
    seat.

  A project made public reopens G2 (`SECURITY.md:25`). The row stays `partly` because the Decision itself carves out no
  part; it is no unfinished ticket work, but the last two parts are a point for Adrian, for which this review proposes
  the disposition of §2.5 (an accepted-risk entry or a change).
- **A-073 (low).** Done for the paths the Decision names: a worker or reviewer spawns by one ticket number
  (`test/cli/spawn.test.ts:1403`), and a repair gets its findings from `main` (`test/cli/spawn.test.ts:1650`). What
  remains: a spawn that still takes task text checks only `Ticket:` pointers under `spec/` at the base
  (`src/job/spawning.ts:1163`), not every `spec/…` path; a team's worker without a ticket starts
  (`test/cli/spawn.test.ts:2273`); jobs of `limen github work` take a `--task` instruction and no ticket
  (`src/integrations/github-claims.ts:373`). Accepted: no record accepts it; R-063 Decision 5, which the row's reader
  first named, is about A-031 (spot check). This review proposes for it the disposition of §2.5.
- **A-100 (medium).** The gate failure behind it is fixed: R-168 showed the cause was the checkout path's width, not
  load, and fixed the test (`test/cli/status.test.ts:708`). What remains: `unitAnswer` returns nothing for a systemctl
  call that does not exit 0, one killed at the 3 s bound included (`src/platform/linux.ts:395`), and `alertsLines` then
  prints the alerts timer as not active with the install hint (`src/project/summary.ts:471`). So a seat slow enough to
  pass the bound would tell the owner to install alerts that run. It is latent and never seen on the seat; R-168 left it
  out of scope. Accepted: no record. If only the observed failure counted, the row would be `resolved`. This review
  proposes for it the disposition of §2.5.

### 2.4 Rejected and accepted risk

The 9 rejected findings, each checked at a1.0.1 for the reason gate 2 gave:

| Finding | Gate-2 reason | Still holds at a1.0.1 |
|---|---|---|
| A-057 (low) | compliant: job creation is atomic | yes: hidden folder, one rename under the worktree lock (`src/job/creation.ts:140`, `src/job/creation.ts:178`) |
| A-058 (low) | compliant: identity of a lock holder | yes: pid, start time and boot id in the one lock module and in job liveness (`src/runtime/liveness.ts:24`) |
| A-060 (low) | not applicable: the webhook queue | yes: cut with G1.3 (`src/project/removed-names.ts:28`) |
| A-064 (low) | compliant: the poller's key and token | yes: key mode check, one-repository token, distinct users (`src/integrations/github-poller.ts:505`) |
| A-065 (low) | compliant: mention parsing and writer check | yes, the writer check now admin and write only (`src/integrations/github-poller.ts:821`) |
| A-067 (low) | compliant: the status line's token use | yes: it reads `usage.json` and loads only in coordinators (`src/runtime/hook-set.ts:44`); the readable login is an accepted risk |
| A-074 (low) | compliant: rules in the system prompt | yes: the rules ride the frozen context message (`src/runtime/context-message.ts:1`) |
| A-075 (low) | compliant: group rounds advance in code | yes (`src/job/group-rounds.ts:144`) |
| A-076 (low) | not applicable: webhooks | yes: no webhook module is left in `src/` |

A-046's opt-in review per class was rejected at gate 2; its fix half is resolved.

Accepted risk. A-091's acceptance is its own Decision in `audit.md`; the others are listed in `SECURITY.md` →
`## Accepted risks` (`SECURITY.md:27-41`) with their audit entries:

- **A-091**, the only finding whose whole Decision is `accepted-risk`, recorded in `audit.md` and not in `SECURITY.md`:
  a gate test failed once in R-042's night gate and was never named. D-130 makes every gate run write its whole output
  (`adrian-rebuild/tools/gate.mjs:135`), and each one-off failure since was named and became a finding (A-092, A-097,
  A-099, A-100, A-112, A-118, A-121, A-122).
- **G2, deliberate tampering by a job with Limen's files on the agents' account**, inside these fix decisions: a forged
  land marker (A-006), another job's `result` (A-008), shell start-up files (A-025), another job's steer inbox (A-028),
  a process moved out of its scope (A-029, A-061), a forged line in the coordinator's transcript (A-034).
- **B2c**, a token encoded on purpose past the research scanner.
- **A-067**, the agents' Claude login is a file a job can read (part of A-004's remainder; the gh token file and the
  keyring path are not on this list, §2.3).
- **H-18**, unlanded work lives only on the seat.

### 2.5 New findings of this review

Found while reading for this review; each is low, and none changes a row's state.

| ID | Finding | Evidence | Proposed disposition |
|---|---|---|---|
| N-1 | A doc sentence contradicts land: `docs/setup.md:626` ends "`docs/` and `spec/build.md` are no owner files; a branch that changes them lands", while land refuses a branch that changes `spec/build.md` with `BRANCH_CHANGES_BOARD`, as `docs/commands.md:530` says | `docs/setup.md:626`; `src/job/landing.ts:1175-1185`; `src/spec/board.ts:26` | settled by the session under D-183: carried into the first fix of stage 9 if the deployment yields one (D-293), else work after the rebuild; Adrian's to overturn |
| N-2 | A stale comment: the module switches "stay the checkout's until R-137", while since R-137 they are read from the published copy | `src/runtime/context-message.ts:14-16`; `src/project/modules.ts:4-5` | as N-1 |
| N-3 | Release texts point at the rebuild: the deploy script's success line names `adrian-rebuild/plan.md, ## Deployment` and its usage error "the stage's gate summary"; known as R-267's open point 1, placed as work after a1.0.0 by D-285 (8) | `seat/deploy.ts:125`; `seat/deploy.ts:288` | as N-1 |
| N-4 | A word T-18 dropped: the registry heads the seat group "Seat: all projects on this machine", while T-18 removes "machine" as a synonym of seat | `src/registry.ts:130`; `taste.md` → T-18 | as N-1 |

A-004's two unaccepted parts and A-073's and A-100's remainders (§2.3) take the same proposed disposition.

## 3. Gate-2 decisions, intents, hypotheses and Vision

States: **held** (a1.0.1 does what the item says), **partly** (part is missing or rests on a measurement not yet made),
**not held**, **changed** (a recorded decision changed the item, and a1.0.1 follows that decision). For a hypothesis the
state says whether a1.0.1 holds gate 2's disposition of it (audit §4). Decisions are cited as `plan.md` D-NNN; the plan
is not part of the release. No item is **not held**.

### 3.1 Cross-cutting decisions (audit → gate 2 §2)

| Item | Decision, short | State | Evidence at a1.0.1 |
|---|---|---|---|
| G1.1 | GitHub doorbell kept, as a module | held | `src/project/modules.ts:20`; a module command refuses `MODULE_OFF` before its handler (`src/main.ts:128-136`) |
| G1.2 | Groups kept, as a module | held | `src/registry.ts:132`; a team job refuses `MODULE_OFF` (`src/runtime/roles.ts:170-191`) |
| G1.3 | Finish webhooks, coordinator signals, the finish ping cut | held | `src/project/removed-names.ts:28`; `src/project/leftovers.ts:64-68`; `bin/` holds `limen` and `limen-group-fixture.mjs` only |
| G1.4 | Picture: UI cut, data paths kept, a module | held | two paths, 404 for any other (`src/picture/picture-serve.ts:14-15`); no core file imports `src/picture/` (`test/structure.test.ts:330-331`) |
| G1.5 | Linear mirror cut | held | `src/project/removed-names.ts:29` |
| G1.6 | Devin cut | held | a record with engine `devin` is refused (`test/cli/continue.test.ts:549`) |
| G1.7 | OMP cut | held | `src/project/leftovers.ts:73-74` |
| G1.8 | Hosted `--tab` cut; every job detached | held | `src/project/removed-names.ts:48-52` |
| G1.9 | Non-Git workspace kept, as a module | changed by D-181 (3) | the module exists but its switch is read from a published copy, which a workspace without Git cannot have, so it cannot be switched on (`docs/setup.md:598`, `src/project/published-copy.ts:285-297`); accepted with a revisit condition (Q-147) |
| G1.10 | Module switches in a project file, off by default; an off module adds no text or hook, its commands refuse | held | `src/project/modules.ts:1-8`; `limen init` writes every module `false` (`src/project/setup.ts:40-41`); `test/runtime/context-message.test.ts:140`; stale comment N-2 |
| G1.11 | Research a module; its account, queue and scanner belong to it | held, changed by T-18 and D-251 (2) | `src/project/modules.ts:14-18`; `seat/research-account.ts:1-24`; command `limen research submit` (T-18); two researcher routes (D-251 (2)) |
| G1.12 | Private planning cut | held | `src/project/removed-names.ts:30` |
| G1.13 | Quality pass a module, triggered in code after N landings and by a command | held, changed by D-250 (1) and D-214 | count and wake in code (`src/runtime/quality-step.ts:1-8`; default 10 at `src/limit-registry.ts:442-450`); the start is `limen spawn quality` (D-250 (1)); init asks nothing (D-214) |
| — | `limen highlight` cut; macOS cut (A-083) | held | `src/project/removed-names.ts:31`; `"os": ["linux"]` (`package.json:31-33`) |
| G2 T1 | Job environment an allow-list; no `LIMEN_COORDINATOR`; no logged-in credential helper | held | `src/config.ts:518-525`, `src/config.ts:590-610`, `src/config.ts:317-321` |
| G2 B1″ | Owner channel: own account, forced command, the only write token, publishes `main` by the coverage rule, fast-forward only | held; `land --owner` changed by D-182 (3) | `seat/owner-channel.ts:1-13`; `src/project/coverage-rule.ts:1-13`; read-only token for the agents (`docs/seat/README.md:108`) |
| G2 B2c | Egress allow-list; research account with open network, no repository access; scanner outside the agents' account | held | `seat/egress.ts:1-10`; `seat/research-account.ts:1-24`; `src/research/scanner.ts:1-9` |
| G2 Bell | Alerts on their own account | held | `seat/alerts.ts:1-9`; `SECURITY.md:19` |
| G2 Condition | A project made public reopens G2 | held, as a stated condition | `SECURITY.md:25` |
| G2 Accepted risk | Deliberate tampering with Limen's files on the agents' account | held, stated with its items | `SECURITY.md:31-38` |
| G2 Names | New account names before the seat changes | held | every seat tool takes `--account <name>` (`seat/egress.ts:12`) |
| S | Seat tooling in the repository under tsc, Biome and tests; no secrets tracked | held | `seat/` 19 files; `tsconfig.json:21`; one test file per tool in `test/seat/`; secrets read from root's files (`seat/owner-channel.ts:9-12`) |
| S1+ | One versioned `record.json` per job, written only through the transition function | held | `src/job/record.ts:1-8`, `src/job/record.ts:63-67`, exclusive terminal write `src/job/record.ts:1320`; `test/job/migration.test.ts` |
| Owner files | Owner files change only through the owner channel; land refuses them and `spec/build.md` | held; widened by D-181 (6), mechanism changed by D-182 (3) | `src/project/owner-files.ts:1-14`; `src/job/landing.ts:1149-1166`, `src/job/landing.ts:1175-1185`; doc defect N-1 |
| Registered coordinator | One function decides who is the coordinator; no environment variable | held | `src/runtime/coordinator-registration.ts:170`; `src/config.ts:317-321`; `SECURITY.md:17` |
| Measurement: baseline caveat | Each comparison states "cue only" or "context message and cue" | held | `plan.md` → `## Measurement` |
| Measurement: same-task | Same task, k attempts, pass^k | partly | runner `adrian-rebuild/tools/same-task.mjs`; "before" at rebuild-base passed 0 of 2 (`adrian-rebuild/evidence/b2-same-task.md`); 4.8's "after" void (D-159); the "after" is 9.1 (D-260 (3)) |
| Measurement: `limen stats` | Over all records, archive included | held | `src/job/statistics.ts:1-21`; `src/job/signals.ts:1-9` |
| Measurement: seat | M-01 per role, M-03, M-04 | partly | M-01 measured at every close (`adrian-rebuild/evidence/context-size-a1.0.1.md`); M-03 and M-04 wait for 9.1 |
| G3 (A-012) | No human gate; land only on code-checked conditions; wakes state them | held; one reading by D-243 (6) | `src/job/land-conditions.ts:1-5`, `src/job/land-conditions.ts:239-264`; the round limit is enforced where a round starts (`src/job/rounds.ts:191`), so no PASS exists past it |
| G4 (A-013) | Verdict parsed, review required outside `spec/`, PASS on the exact tip, no override | held; V3 amended by D-152 and D-224 | `src/job/land-conditions.ts:376-454`; a PASS at an older commit counts when only `spec/` changed since (D-152) |

Adjacent: §7 D1, a GitHub ruleset on `main`, was replaced by a read-only watch of `main` with alerts, since no ruleset
protects a private repository on every plan (`SECURITY.md:21`).

### 3.2 The author's intents (audit §5)

| Item | Intent and Adrian's stance | State | Evidence at a1.0.1 |
|---|---|---|---|
| I-1 | "Limen informs; the coordinator decides"; Adrian departs: code decides land | held (the departure) | `src/job/land-conditions.ts:1-5`; a coordinator's `--done` goes through the same conditions (`src/job/stopping.ts:6-8`) |
| I-2 | Launch settings are mechanisms; never swap a model on failure; agreement | held | one route per role from the owner's file (`src/project/routes.ts:31-35`); `LIMEN_WORKER_MODEL` removed (`src/config.ts:205`); one departure: two researcher routes (D-251 (2)) |
| I-3 | Proportional review; Adrian partly departs: review required outside `spec/`, rounds bounded | held | `src/job/land-conditions.ts:376-400`; 3 rounds by default (`src/limit-registry.ts:429-436`); escalation in four checked parts (`src/owner/escalation.ts:1-6`) |
| I-4 | Do not grow the always-on prompt; a budget per role; short cues; agreement | held | per-role budgets in `test/runtime/context-message.test.ts:630-650`; reminders in the tool result once per area (`hook/communication.ts:126-136`) |
| I-5 | The core is the appended text, a watch on the job folder and short cues; the picture is not core; agreement | partly | held: picture a module (`src/registry.ts:133`), one frozen context message (`hook/communication.ts:126-128`), a short cue (`hook/communication.ts:93-96`); not held as a picture of size: `src/` 21,740 → 71,047 lines plus 10,670 in `seat/`, which the intents reader reads as mostly the code that holds Adrian's own departures (I-1, G2, G3, G4, S1+), a reading this review did not measure |
| I-6 | Parallel work; Adrian departs: `maxJobs` default 1 | held, form changed by D-214 and T-03 | init proposes 1 and asks nothing (`src/project/setup.ts:40-41`); `maxJobs` required, no silent default (`src/project/limits.ts:183-205`) |

### 3.3 Pass-2 hypotheses (audit §4 dispositions)

| Item | Hypothesis, short, and gate 2's disposition | State | Evidence at a1.0.1 |
|---|---|---|---|
| H-01 | Raw signal for a learning loop exists, nothing aggregates it → `limen stats` | held | `src/job/statistics.ts:1-21`; `src/job/signals.ts:1-9` |
| H-02 | `open-checks` counts proof → settled by A-031, A-044 | held | task note cut (`src/job/record.ts:457-461`); typed criteria (`src/spec/acceptance.ts:1-11`) |
| H-03 | Project reminders enter the first prompt → A-044, A-041 | held | `reminders.md` a leftover (`src/project/leftovers.ts:96`); guidance only in a tool result (`hook/communication.ts:132-135`) |
| H-04 | Every steer appends to the log → stays, A-028 adds origin | held | `hook/steering.ts:486`; `src/job/steer-inbox.ts:16-20` |
| H-05 | Quality pass after ten landings, prose trigger → G1.13 | held | `src/runtime/quality-step.ts:1-8` |
| H-06 | README's before/after plan → A-044 | held | the task-note experiment is cut; the method lives in `plan.md` → `## Measurement` |
| H-07 | Reminders at the moment they apply, not every turn → A-044, A-041 | held | `hook/communication.ts:126-136` |
| H-08 | Seat rules any job could set → A-010 | held | `limen rule` gone (`src/project/removed-names.ts:42`); `limen decide` only by the registered coordinator (`src/owner/decision-changes.ts:487`) |
| H-09 | Override drift repeated every prompt → A-042 | held | no `listDrift`; drift printed only by `limen migrate` (`src/project/owner-drift.ts:1-12`) |
| H-10 | No test of what the model receives → A-051 | held (laptop part) | golden context message per role (`test/runtime/context-message.test.ts:120`); the bridge request is a seat step |
| H-11 | Pi lists every skill → §7 B | held | settled as `## Engine facts` E-6; `--no-skills` with the role's skills (`src/runtime/engine.ts:178-180`) |
| H-12 | Vision reminder arrives after the task → at ticket editing | held | `hook/communication.ts:697-711` |
| H-13 | Fixed context 111–174 KB / 65–98 KB → §7 B and the seat | partly | Limen's share measured each close (`adrian-rebuild/evidence/context-size-a1.0.1.md`); the whole request is M-02 at 9.1, not run |
| H-14 | Limen fetches nothing upstream | held | no `overment` in `src/`, `hook/`, `bin/`, `seat/`, `templates/` |
| H-15 | No runtime dependencies → T-12 | held | `"dependencies": {}` (`package.json:48`); `test/structure.test.ts:49-50` |
| H-16 | Hooks load through a project stub → A-025, A-082 | held | the stub is a leftover (`src/project/leftovers.ts:75-78`); hooks by absolute path (`src/runtime/coordinator-session.ts:94`) |
| H-17 | A clean review needs `--no-extensions` → A-025 | held | every job `--offline --no-extensions --no-approve` (`src/runtime/engine.ts:171-175`) |
| H-18 | Worktrees outside `.limen/` are not in the archive → accepted risk | held (risk recorded) | `SECURITY.md:41` |
| H-19 | Retire must wait for a verified archive → A-002 | held | `src/runtime/retiring.ts:1-4` |
| H-20 | Stats lack a structured verdict → `limen stats` | held | verdict parsed into the record (`src/job/verdict.ts:1-7`, `src/job/record.ts:525`) |
| H-21 | The before/after method compares time windows → same-task method | partly | method and runner exist; "before" passed 0 of 2; no valid "after" (4.8 void, D-159; 9.1 pending, D-260 (3)) |
| H-22 | Seat facts: no quality trace, no `reminders.md`, a planted bug passed the gate | held | causes fixed in code: quality trigger, reminders cut, Checks and gate run at the tip before land (`src/job/land-conditions.ts:239-264`) |

### 3.4 `## Vision` V-1 to V-9

| Item | Sentence, short | State | Evidence at a1.0.1 |
|---|---|---|---|
| V-1 | Code decides every transition and holds every guarantee | held | transitions only through `transition` (`src/job/record.ts:1-8`); land by conditions; one limit registry (`src/limit-registry.ts:1`); residuals by decision: group start on the coordinator's judgment (D-267 (2)), mistake guards (`SECURITY.md:23`) |
| V-2 | Owner asked only for decisions, with options and a recommendation | partly | in code: owner audience and language (`hook/communication.ts:94`), a request's parts (`src/owner/request.ts:1-7`); not measured: M-05 has no valid "after", M-08 never ran |
| V-3 | No work lost; every failure has a kind; a limit ends in a resume or an alert | held in code, seat proof pending | `src/runtime/pruning.ts:1-10`; `src/job/quota.ts:1-12`; `seat/alerts.ts:1-9`; the real-limit proof is step 3.4 |
| V-4 | Land on code-checked conditions on the exact tip; `main` published by the coverage rule | held | `src/job/land-conditions.ts:376-454`; `src/project/coverage-rule.ts:1-13`; the managed projects' own work has not landed on the seat since D-113 paused them; the lands there since were deployment checks: F013 in a same-task attempt at step 4.8 (state-log.md, line 4172) and F007 in a scratch project at step 6.8 (line 7579) |
| V-5 | Allow-listed environment, no write credential, root-owned code; job and GitHub text only as tool results | held | `src/config.ts:518-525`; `SECURITY.md:18`; test mode cannot turn off the root checks (`src/config.ts:366-393`); accepted risks stay (`SECURITY.md:31-40`) |
| V-6 | Standing instructions in one frozen, budgeted context message, re-sent after compaction | held, seat proof 9.2 pending | `src/runtime/context-message.ts:1-13`; `src/runtime/compaction.ts:1-4`; research runs get no capability frame (D-267 (4)) |
| V-7 | One command registry, plain names, exit classes, a final JSON line | held | `src/registry.ts:1-4`; `src/outcome.ts:1-2`; `test/registry.test.ts:780`; wording points N-3, N-4 |
| V-8 | Optional features are modules, off by default; what the seat does not use is cut | partly | modules and cuts hold (§3.1); `limen forecast` is a core command the seat has not used (`src/registry.ts:949`, D-204, D-263, D-267 (2)); the code grew (§4.1) |
| V-9 | Every change a ticket with a failing test, one commit, a review, an outcome; behaviour measured by the same-task method | partly | 273 tickets, all `done`; one commit each except R-130's two (D-192); `fails-before` not run or inconclusive for six tickets (D-276 (4)); no same-task "after" |

### 3.5 What is partly held or changed, and why

Partly:

- **Measurement** (same-task, the seat's measurements), **H-13**, **H-21**, **V-2** and V-9's measuring part: the
  instruments are in place (`limen stats`, the same-task runner, `context-size.mjs`), and M-01 is measured at every
  close; every "after" on the seat waits for step 9.1, which the rebuild does not wait for (D-260 (3)). The one
  same-task result is the "before" at rebuild-base: passed 0 of 2.
- **I-5** and **V-8**: the mechanisms Adrian agreed to hold, and the cuts happened, but the core is no longer small:
  `src/` grew from 21,740 to 71,047 lines, with 10,670 more in `seat/` (§4.1), which the intents reader reads as mostly
  the code that holds Adrian's own departures (I-1, G2–G4, S1+), a reading not measured here; `limen forecast` is a core
  command without seat use. This is a size signal, not a broken decision.
- **V-9** (discipline): R-130 has two commits (D-192), and six tickets have no conclusive `fails-before` run (D-276
  (4)).

Changed by a recorded decision:

- **G1.9** (D-181 (3)): the workspace module exists but cannot be switched on; Adrian accepted this with a revisit
  condition, so G1.9's "keep" is suspended in practice.
- **G1.13** (D-250 (1), D-214): the pass starts by `limen spawn quality` on the code's wake, and N is not asked at init.
- **G1.11** (T-18, D-251 (2)): the command is `limen research submit`, with two researcher routes.
- **Owner files** (D-181 (6), D-182 (3)): the set includes `.claude/**` and every `CLAUDE.md` and `CLAUDE.local.md`;
  `land --owner` became the owner channel's `land-owner` action.
- **G3** (D-243 (6)): land does not read the round limit; spawn and continue enforce it.
- **G4 V3** (D-152, D-224): a commit after a PASS that touches only `spec/` needs no new review.
- **I-6** (D-214, T-03): init proposes `maxJobs` 1 and asks nothing; `maxJobs` has no silent default.

## 4. Before and after

Before is the tag `rebuild-base` (`3b5edd7c`, 2026-11-16, the code the audit read); after is `a1.0.1` (`658fa45a`,
2026-12-20). Every number comes from git on the two tags, from `adrian-rebuild/evidence/`, or from the release's
registry; the commands are in §4.5 and run from the repository root, and the reader's notes are
`adrian-rebuild/evidence/rebuild-review/sources/metrics.md`. Line counts are `wc -l` of text files, excluding
`adrian-rebuild/`, `spec/`, `node_modules/` and `docs/limen.gif`.

### 4.1 Size

| Metric | rebuild-base | a1.0.1 | Change | Source |
|---|---|---|---|---|
| `src/` files / lines | 90 / 21,740 | 220 / 71,047 | +130 files, ×3.27 lines | `count <ref> src` |
| `src/` bytes | 813,106 | 3,308,766 | ×4.07 | `count <ref> src` |
| `src/` code lines (not blank, not comment-only) | 20,135 (5 % comment-only) | 49,794 (25 % comment-only) | ×2.47 | comment split (c) |
| `test/` files / lines | 27 / 3,499 | 235 / 108,938 | +208 files, ×31.1 lines | `count <ref> test` |
| `test/` bytes | 190,499 | 5,132,403 | ×26.9 | `count <ref> test` |
| Test lines per `src/` line | 0.16 | 1.53 | ×9.5 | derived |
| `templates/` files / lines / bytes | 36 / 1,123 / 130,930 | 33 / 512 / 60,593 | −3 files, −54.4 % lines, −53.7 % bytes | `count <ref> templates` |
| `bin/` files / lines | 3 / 288 | 2 / 207 | −1 file (`tony-finish-ping.sh`), −81 lines | `count <ref> bin` |
| `seat/` files / lines | absent | 19 / 10,670 | new | `count <ref> seat` |
| `hook/` files / lines | 6 / 2,741 | 18 / 4,897 | +12 files, +78.7 % | `count <ref> hook` |
| `docs/` files / lines / bytes | 27 / 4,185 / 472,863 | 9 / 2,826 / 646,803 | −18 files, −32.5 % lines, +36.8 % bytes | `count <ref> docs` |
| `picture/` viewer files / lines | 7 / 5,150 | absent | removed | `count <ref> picture` |
| Repository files / lines (same exclusions) | 210 / 39,480 | 549 / 199,917 | +339 files, ×5.06 lines | `count <ref> .`; cross-check (b) gives 39,480 / 199,927: the 10 extra lines are the last lines of 10 golden files in `test/runtime/context-message/` that end without a newline, which `git diff --numstat` counts and `wc -l` does not |
| Product diff | | | 659 files: 455 added, 116 deleted, 88 changed; +193,556 / −33,109 lines | (g) |
| Commits `rebuild-base..a1.0.1`, all / touching product paths | | 835 / 286 | | (g) |

Where the growth went: `src/commands/` shrank from 7,039 to 805 lines (thin adapters over the registry, T-26), while
`src/job` grew from 2,883 to 21,557, `src/runtime` from 3,523 to 10,498, `src/project` from 1,772 to 8,308, and
`src/spec` (6,290), `src/research` (3,097), `src/platform` (2,472) and `src/owner` (1,932) are new. The seat scripts and
units of `docs/seat/` (13 files, 1,185 lines) became the root programs of `seat/`. Removed outright: the picture viewer,
the finish ping, the Linear and finish-webhook integrations, the keeper and scout roles, `templates/.history/`. A
quarter of a1.0.1's `src/` lines are comments (doc comments that cite decisions), against 5 % before, so code lines grew
×2.47, not ×3.27.

### 4.2 CLI and dependencies

| Metric | rebuild-base | a1.0.1 | Source |
|---|---|---|---|
| Top-level command words | 30 | 31 (29 public, 2 internal) | rebuild-base: `COMMANDS` in `src/main.ts` (e); a1.0.1: `REGISTRY` in `src/registry.ts` (f) |
| Command entries (command and subcommand) | no registry; about 54 usage forms in a hand-written `HELP` (an approximation) | 55 entries: 46 public, 9 internal | (e), (f) |
| Names removed | 15: close, highlight, jobs, keeper, linear, planning, prune, queue, rule, sweep, ticket-author, unwatch, wait, watch, webhook | | `comm` of the two lists |
| Names added | | 16: abandon, answer, ask, decide, escalate, forecast, handoff, migrate, replay, research, seat, show, spec, stats; internal criteria, file-review | same |
| Runtime `dependencies` | 0 | 0 | `git show <ref>:package.json` |
| `devDependencies` | 3 (Biome, `@types/node`, TypeScript) | the same 3, same ranges | same |
| `os` | darwin, linux | linux | same |
| Exit codes | 1 for every failure | classes 0–5 and a final JSON line | `src/main.ts` at rebuild-base (e); `bin/limen --help` (f) |

### 4.3 Fixed context per role (M-01)

Two comparisons, because the measure changed. At rebuild-base, M-01 was "fixed per request": the preamble, Limen's block
and, for a job role, the 259 B `finish` schema that Limen wrote into Pi's system prompt, text the seat's bridge dropped
so that it never reached the model (A-086; `plan.md` → `## Measurement`, row M-01). From a0.4.x the measure is the
hidden `limen-context` message sent at session start and after a compaction, plus the per-prompt cue;
`context-size-a1.0.1.md` lists the `finish` schema apart. **Comparison A** therefore sets Limen's own text per role, old
system prompt against new context message, side by side; it is not "what the model saw". Its last column adds the 259 B
schema back at a1.0.1 for the roles that load the tool there (worker, reviewer, quality, team; the research roles load
none, A-114), so both ends count the same parts. D-196 (1) made a0.4.1 the official M-01 baseline, so **comparison B**
is like for like. Tokens are bytes / 4.

| Role | A: rebuild-base | A: a1.0.1 | A: change | A: change, `finish` at both ends | B: a0.4.1 | B: a0.8.0 | B: a1.0.1 | B: change a0.4.1 → a1.0.1 |
|---|---|---|---|---|---|---|---|---|
| coordinator | 63,570 B (≈15,893 tok) | 24,492 B (≈6,123 tok) | −61.5 % | −61.5 % (no tool) | 39,239 B | 24,477 B | 24,492 B | −37.6 % |
| worker | 23,415 B | 9,568 B | −59.1 % | −58.0 % (9,827 B) | 10,538 B | 9,921 B | 9,568 B | −9.2 % |
| reviewer | 18,827 B | 8,615 B | −54.2 % | −52.9 % | 8,618 B | 8,615 B | 8,615 B | −0.03 % |
| judge | 16,754 B | 5,916 B | −64.7 % | −64.7 % (no tool at a1.0.1) | 5,805 B | 5,916 B | 5,916 B | +1.9 % |
| quality | 16,678 B | 6,199 B | −62.8 % | −61.3 % | 6,204 B | 6,199 B | 6,199 B | −0.1 % |
| researcher | 16,761 B | 5,921 B | −64.7 % | −64.7 % (no tool at a1.0.1) | 5,872 B | 5,921 B | 5,921 B | +0.8 % |
| group team | 17,497 B | 6,100 B | −65.1 % | −63.7 % | 6,185 B | 6,100 B | 6,100 B | −1.4 % |
| keeper, scout, picture | 19,183 / 17,447 / 18,740 B | removed | | | keeper 10,106 B | removed | removed | |
| cue: coordinator / jobs | 882 B / 947 B (+1,588 B once a session) | 192 B / 165 B | −78 % / −83 % | | 192 B / 215 B | 192 B / 165 B | 192 B / 165 B | 0 % / −23.3 % |

Sources: `adrian-rebuild/evidence/context-size-rebuild-base.md`, `context-size-a0.4.1.md`, `context-size-a0.8.0.md` and
`context-size-a1.0.1.md` (the last generated at `dd1645f6`, whose product tree equals a1.0.1's); the "with `finish`"
column is derived from them. Nearly all of B's change happened by a0.8.0. The `.md` files of `templates/` fell from 31
files and 130,040 B to 29 files and 60,593 B (−53.4 %, `git ls-tree -r -l <ref> -- templates`); counting every file of
`templates/`, §4.1 gives 36 → 33 files and 130,930 → 60,593 B.

### 4.4 Gate time (M-10) and tests

| Metric | rebuild-base | a1.0.1 | Change | Source |
|---|---|---|---|---|
| Gate command (`npm run check`) | tsc, Biome, `node --test` over `test/*.test.ts` with `--test-force-exit` | the same over `'test/**/*.test.ts'`, without `--test-force-exit` (A-098) | glob widened, force-exit removed | `git show <ref>:package.json` |
| Rebuild wrapper | `adrian-rebuild/tools/gate.sh` (check, private TMPDIR, a git `-z` shim) | `adrian-rebuild/tools/gate.mjs`, which also runs the rebuild tools' tests from a0.6.0 (D-213) | | `adrian-rebuild/evidence/baseline.md`; `gate.mjs`'s header |
| Gate wall time, laptop | 79 s and 88 s (runs 5–6); bare `npm run check` 553 s, exit 1 | 1,753.0 s (29 min 13 s), exit 0 | ×22.2 against 79 s, ×19.9 against 88 s | `baseline.md`; `gate-time-a1.0.1.md` |
| Tests the gate reports | 83 pass, 0 fail | 4,655 pass, 0 fail, and 874 tool tests | ×56.1 | same |
| Seconds per product test | 0.95 | 0.377 (0.317 with tool tests) | −60 % | derived |
| Test files the gate runs | 25 | 201 | ×8.0 | (d) |
| Static `test(` / `it(` call sites | 82 | 4,469 at line start | ×54.5 | (d) |

The gate's time is not like for like either: from a0.6.0 the timed run includes the tool tests (773–874), and the bare
check at rebuild-base was red on the laptop (git 2.34 without `worktree list -z`, and `/tmp` mode 1777; `baseline.md`).
Per test the gate got faster; in total it grew about 20 times with 56 times the tests. On GitHub's runner
`npm run check` took 38 min 42 s (`plan.md` → `## State`).

M-10 at every tag (laptop, `adrian-rebuild/evidence/gate-time-<tag>.md`; each file's commit has its tag's product tree):

| Tag | Run time | Product tests | Tool tests |
|---|---|---|---|
| rebuild-base | 79 s / 88 s | 83 | – |
| a0.1.0 / a0.1.1 | 77.1 s / 82.2 s | 244 / 253 | – |
| a0.2.0 | 150.8 s | 733 | – |
| a0.3.0 | 317.2 s | 1,237 | – |
| a0.4.0 / a0.4.1 | 388.4 s / 364.6 s | 1,613 / 1,618 | – |
| a0.5.0 / a0.5.1 / a0.5.2 / a0.5.3 | 524.2 / 543.6 / 553.4 / 557.9 s | 2,487 / 2,556 / 2,572 / 2,589 | – |
| a0.6.0 / a0.6.1 (tree not clean) | 911.3 s / 860.7 s | 3,130 / 3,135 | 773 |
| a0.7.0 | 1,418.0 s | 3,616 | 800 |
| a0.8.0 | 1,437.5 s | 4,174 | 872 |
| a1.0.0 / a1.0.1 | 1,713.4 s / 1,753.0 s | 4,651 / 4,655 | 874 |

The largest steps are a0.5.3 → a0.6.0 (+353 s, the tool tests enter) and a0.6.1 → a0.7.0 (+557 s, +481 tests). The gate
reports node's run-time count (83; 4,655), which counts loops and subtests, so it differs from the static call sites.

### 4.5 Commands

Run from the repository root with `ref` set to `rebuild-base` or `a1.0.1`; `count` takes the ref as its first argument
(`count <ref> src` in §4.1). The reader's notes with these numbers are
`adrian-rebuild/evidence/rebuild-review/sources/metrics.md`.

```sh
# (a) count <ref> <path...>: files, lines and bytes of text files, excluding adrian-rebuild/, spec/, node_modules/
count() { ref=$1; shift; git ls-tree -r --name-only "$ref" -- "$@" \
  | grep -v -E '^(adrian-rebuild|spec|node_modules)/' | grep -v -x 'docs/limen.gif' \
  | { f=0; l=0; b=0; while IFS= read -r p; do n=$(git show "$ref:$p" | wc -l); s=$(git cat-file -s "$ref:$p")
      f=$((f+1)); l=$((l+n)); b=$((b+s)); done; echo "$f $l $b"; }; }
# (b) cross-check of the repository's lines, from the empty tree
git diff --numstat 4b825dc642cb6eb9a060e54bf8d69288fbee4904 "$ref" -- . \
  ':(exclude)adrian-rebuild' ':(exclude)spec' ':(exclude)node_modules' | awk '$1 != "-" { s += $1 } END { print s }'
# (c) blank, comment-only and code lines of the .ts, .mjs and .js files of src/
git ls-tree -r --name-only "$ref" -- src | grep -E '\.(ts|mjs|js)$' | while read -r p; do git show "$ref:$p"; done \
  | awk '/^[[:space:]]*$/ { b++; next } /^[[:space:]]*(\/\/|\/\*|\*)/ { c++; next } { code++ } END { print b, c, code }'
# (d) test files the gate runs at a1.0.1 (at rebuild-base, top level only: '^test/[^/]+\.test\.ts$'), and the
# static test( and it( call sites at line start
git ls-tree -r --name-only "$ref" -- test/ | grep -c -E '^test/.*\.test\.ts$'
git grep -h -E '^\s*(test|it)\(' "$ref" -- 'test/*.test.ts' 'test/**/*.test.ts' | wc -l
# (f) the registry's entries at a1.0.1: visibility, object, name
node --no-warnings --input-type=module -e 'const m = await import(process.cwd() + "/src/registry.ts");
  for (const e of m.REGISTRY) console.log(e.visibility, e.object, e.name)'
# (g) the product diff, its files by status, and the commits, all and touching product paths
git diff --shortstat rebuild-base a1.0.1 -- . ':(exclude)adrian-rebuild' ':(exclude)spec'
git -c diff.renameLimit=20000 diff -M50% --name-status rebuild-base a1.0.1 -- . ':(exclude)adrian-rebuild' \
  ':(exclude)spec' | cut -c1 | sort | uniq -c
git rev-list --count rebuild-base..a1.0.1
git rev-list --count rebuild-base..a1.0.1 -- . ':(exclude)adrian-rebuild' ':(exclude)spec'
```

- (e) CLI at rebuild-base: the keys of `const COMMANDS = {` in `git show rebuild-base:src/main.ts`, and the `limen`
  lines of its `HELP`.
- (f) The help at a1.0.1: `node bin/limen --help` from a folder outside any project.
- M-01: the `## Context per role` tables of the four `context-size-*.md` files; M-10: the `Run time:`, `Tests:` and
  `Tool tests:` lines of `gate-time-*.md`.

## 5. How the rebuild went

Sources: `adrian-rebuild/plan.md` (P, lines at `a6dbb7e5`), `adrian-rebuild/state-log.md` (SL),
`adrian-rebuild/changes.md`, `audit.md`, `adrian-rebuild/evidence/`, the ticket folders, git, and the untracked night
files `adrian-rebuild/.night/launcher.log`, `adrian-rebuild/.night/questions.md` and `adrian-rebuild/.night/sheets/`;
the history reader's notes are `adrian-rebuild/evidence/rebuild-review/sources/history.md`, which this section corrects
where the cold read found an error. A count taken from text patterns is marked heuristic; a number the records do not
hold is marked **Gap**.

Headline: 34 days from preflight (2026-11-16) to a1.0.1 (2026-12-20 18:44); 841 commits on the rebuild branch since
rebuild-base (835 up to a1.0.1); 273 tickets, all `done`, none dropped, against 87 in the plan accepted at gate 4; 294
decisions, 227 by Adrian and 67 settled by sessions and night runs; 38 findings of the implementation; 17 tags, 7 of
them PATCH tags; sessions `limen-rebuild-2` to `limen-rebuild-134`; 25 nights; 2,420.8 M token-equivalents measured from
2026-11-20 to this review (stages 2–9: 2,414.8 M), 75 % in subagents; 188 of 273 changes marked `unmeasured`.

### 5.1 Timeline and gates

The prompt's stages 0–4 ran on 2026-11-16 and 11-17; its stage 5, the implementation, is the plan's stages 1–9 with
gates 5.1–5.9. The prompt has no gate 1 (`adrian-rebuild/input/prompt.md`).

| Prompt stage | When (CET) | Gate and record |
|---|---|---|
| 0 Preflight | 2026-11-16 16:13–16:14; tag `rebuild-base` = `3b5edd7c` (11:48, the merge of PR #1) | gate 0 on 11-16, D-001 (gate `gate.sh`, 83 of 83, `evidence/baseline.md`), D-002 |
| 1 System map | 2026-11-16 16:21–16:36 | none in the prompt |
| 2 Audit | 2026-11-16 16:38–17:31; pass 1 gave 85 findings from 96 candidates | gate 2 on 11-17: Adrian's decisions recorded in `1b779bb6` (13:53); A-086 added in revisions 2 and 3, `037f791b` (14:25), before the acceptance in `7bdc164a` (14:33, D-005); revision 4 `476ba2de` (16:42); D-003 decides all 86: fix 76 (A-086 among them), rejected 9, rejected / fix 1 |
| 3 Taste | 2026-11-17 14:52–18:46, T-01–T-43 | gate 3, `802f2f72`, D-007 |
| 4 Plan | 2026-11-17 19:26 | gate 4 closed in `d209936b` 20:37, D-008–D-015; 87 tickets, R-001–R-087 |
| 5 Implementation | plan stages 1–9 below | gates 5.1–5.9 |
| 6 Close | open | D-293: the rebuild closes after the seat checks 9.0, 9.2 and 9.3 of a1.0.1's deployment |

| Stage | First ticket commit | Close | Tags | Gate 5.N | Deployed on the seat | M-10 at the main tag |
|---|---|---|---|---|---|---|
| 1 Cut, error type, registry | 2026-11-17 22:42 R-008 (night) | 2026-11-19 14:15 | a0.1.0, a0.1.1 | 5.1, 11-19, D-045, D-046 | a0.1.1 on 11-20 (SL:477) | 77.1 s, 244 |
| 2 Foundations | 2026-11-20 14:14 R-015 | 2026-11-22 10:27 | a0.2.0 | 5.2, 11-21/22, D-074, D-078–D-082 | 11-23/24 (SL:22–23) | 150.8 s, 733 |
| 3 Work is never lost | 2026-11-22 15:13 R-026 | 2026-11-25 12:22 | a0.3.0 | 5.3, 11-25, D-103, D-104, D-107 | 11-25 (SL:2140–2142) | 317.2 s, 1,237 |
| 4 Instructions reach the model | 2026-11-26 15:31 R-038 | 2026-11-28 22:17 | a0.4.0, a0.4.1 | 5.4, 11-29, D-144–D-146 | a0.4.0 11-29 (SL:3610); a0.4.1 11-30 (SL:4014) | 388.4 s, 1,613 |
| 5 Trust boundary | 2026-11-30 20:38 R-115 | 2026-12-03 10:12 | a0.5.0–a0.5.3 | 5.5, 12-03, D-196, D-197 | all four on 12-03 (SL:5858, 6025, 6216, 6384) | 524.2 s, 2,487 |
| 6 Parts of land by conditions | 2026-12-03 11:09 R-139 | no close commit; tag on "State: gate 5.6 decided (D-231)" | a0.6.0, a0.6.1 | 5.6, 12-06, D-230, D-231 | a0.6.0 12-06 (SL:7519); a0.6.1 night of 12-06/07 (SL:7579) | 911.3 s, 3,130 + 773 tools |
| 7 Land by conditions, owner | 2026-12-07 03:05 R-169 | 2026-12-09 11:17 | a0.7.0 | 5.7, 12-09, D-246 | 12-09 (SL:8444) | 1,418.0 s, 3,616 + 800 |
| 8 Optional modules | 2026-12-09 15:58 R-192 | 2026-12-12 17:58 | a0.8.0 | 5.8, 12-12, D-265–D-267 | 12-13 from about 22:45 CET (D-285 (9), SL:10168) | 1,437.5 s, 4,174 + 872 |
| 9 Names, docs, debt | 2026-12-14 01:56 R-222 | 2026-12-20 12:13; 18:44 for a1.0.1 | a1.0.0, a1.0.1 | 5.9, 12-20, D-292, D-293 | a1.0.0 never; a1.0.1 pending | 1,713.4 s and 1,753.0 s, 4,651 and 4,655 + 874 |

Stages overlapped once: stage 6's first fix, R-139 (D-196 (3)), landed on 2026-12-03 at 11:09, before a0.5.1–a0.5.3
(13:49–20:14). The pauses between stages were seat work: a0.1.1's deployment and B.2, stage 3's close, a0.4.0's steps up
to 4.8, and a0.8.0's deployment, which stage 9 waited for (D-267 (1)).

What each gate decided, by its first clause: 5.1 go on, two fixes as the PATCH a0.1.1 (D-046); 5.2 the night defaults
stand (Q-27); 5.3 and 5.4 open points placed by `evidence/gate-5.3-placement.md` and `gate-5.4-placement.md`; 5.5 tag
a0.5.0, stage 6 does not wait for the deployment; 5.6 go on, tag a0.6.0; 5.7 deploy a0.7.0 first (its problems became
R-192–R-196 by D-247, and A-111 became R-197 by D-248); 5.8 deploy a0.8.0 with groups and research off, the course check
begins (D-259, `evidence/course-5.8.md`); 5.9 Q-197 (a): the rebuild closes after 9.0, 9.2 and 9.3, a seat finding being
a fix of stage 9 (`evidence/course-5.9.md`; cold read `evidence/cold-read-5.9.md`, 32 blocking and 53 minor remarks, all
settled, D-285 (1)).

### 5.2 Tags

| Tag | Kind | Tag date (CET) | Commit | Subject |
|---|---|---|---|---|
| rebuild-base | lightweight | 2026-11-16 11:48 | `3b5edd7c` | Merge pull request #1 |
| a0.1.0 | lightweight | 2026-11-19 14:15 | `ed7f06ea` | Stage 1: close |
| a0.1.1 (PATCH: R-090, R-091, D-046) | annotated | 2026-11-19 19:10 | `91cc2e49` | Stage 1: close (a0.1.1) |
| a0.2.0 | annotated | 2026-11-22 10:27 | `56f81682` | Stage 2: close |
| a0.3.0 | annotated | 2026-11-25 12:22 | `6f8a872c` | Stage 3: close |
| a0.4.0 | annotated | 2026-11-29 11:19 (commit 11-28 22:17) | `667ab928` | Stage 4: close |
| a0.4.1 (PATCH: R-120, D-148, found at step 4.1) | annotated | 2026-11-30 08:52 | `1a0d12eb` | Stage 4: close (a0.4.1) |
| a0.5.0 | annotated | 2026-12-03 10:39 | `841ffb40` | Stage 5: close |
| a0.5.1 (PATCH: R-143, D-202) | lightweight | 2026-12-03 13:49 | `4226546b` | State: the PATCH close of a0.5.1 |
| a0.5.2 (PATCH: R-147, R-148, D-205, D-206) | lightweight | 2026-12-03 16:49 | `5e29e16d` | State: the PATCH close of a0.5.2 |
| a0.5.3 (PATCH: R-149, R-150, D-207) | lightweight | 2026-12-03 20:14 | `5677bfa7` | State: the PATCH close of a0.5.3 |
| a0.6.0 | lightweight | 2026-12-06 14:24 | `9f87525c` | State: gate 5.6 decided (D-231) |
| a0.6.1 (PATCH: R-170, A-101, D-233) | lightweight | 2026-12-07 00:02 | `fa6d7832` | R-170: A review's detached worktree passes the hook on main |
| a0.7.0 | lightweight | 2026-12-09 11:17 | `1529ed95` | Stage 7: close |
| a0.8.0 | lightweight | 2026-12-12 17:58 | `3eca6de4` | Stage 8: close |
| a1.0.0 | lightweight | 2026-12-20 12:13 | `617b2a0d` | Stage 9: close |
| a1.0.1 (PATCH: R-272, R-273, the first CI runs, D-290, D-291) | lightweight | 2026-12-20 18:44 | `658fa45a` | Stage 9: close (a1.0.1) |

Source: `git for-each-ref refs/tags --sort=creatordate` and `git rev-list -n1 <tag>`. `main` on GitHub was moved twice,
to a1.0.0 (D-286 (1)) and to a1.0.1 (D-290).

### 5.3 Sessions, nights and commits

- **Day sessions**: `state-log.md` names 133 session numbers, `limen-rebuild-2` to `limen-rebuild-134`
  (`grep -oE 'limen-rebuild-[0-9]+' adrian-rebuild/state-log.md | sort -u`). Per stage, from the first appearance of
  each name: 1: 2–8 and unnamed ones; 2: 9–18; 3: 19–35; 4: 36–53; 5: 54–73; 6: 74–86; 7: 87–98; 8: 99–114; 9: 115–134.
  The laptop's transcripts hold 211 main sessions from 2026-11-20 14:34 UTC, night runs included (`rebuild-cost.mjs`).
  **Gap**: the sessions of the prompt stages and of stage 1 before `limen-rebuild-2` carry no name, so their number is
  not recorded.
- **Nights**: 25. The first, 2026-11-17/18, ran before the runner existed; the rest ran under `tools/night.mjs`.
  `adrian-rebuild/.night/launcher.log` records 37 runner starts and 48 `claude -p` runs inside them. End reasons of the
  37: `no-ticket` 24, `end-time` 6, `done` 2, `failed-twice` 1, `cannot-wait` 1, no reason (runner exit 3) 3; 14
  `claude -p` runs ended with exit 1, most on the five-hour limit. **Gap**: the night of 2026-12-04/05 is missing from
  `launcher.log` (recorded at SL:7107).
- **Commits**: 841 on the rebuild branch since rebuild-base: `State` 349, `R-NNN` 274 (R-130 has two), `D-NNN` 90,
  `Stage N` 47, `Tools` 42, `Gate N` 12, other 27 (`git log --format=%s rebuild-base..adrian-rebuild`).

### 5.4 Tickets

Every ticket is `done`, none `dropped` (P:4427–4699; `check.mjs`: 273 ticket folders, 273 `changes.md` entries).

| Stage | Tickets | S / M / L | Delegated / pair | At gate 4 / added | Review rounds a ticket |
|---|---|---|---|---|---|
| 1 | 17 | 6 / 4 / 7 | 15 / 2 | 14 / 3 | 2.00 |
| 2 | 19 | 6 / 10 / 3 | 19 / 0 | 11 / 8 | 2.79 |
| 3 | 18 | 1 / 10 / 7 | 18 / 0 | 13 / 5 | 2.89 |
| 4 | 22 | 8 / 11 / 3 | 19 / 3 | 10 / 12 | 2.36 |
| 5 | 41 | 11 / 25 / 5 | 41 / 0 | 13 / 28 | 1.90 |
| 6 | 29 | 10 / 13 / 6 | 20 / 9 | 7 / 22 | 1.62 |
| 7 | 33 | 13 / 20 / 0 | 30 / 3 | 9 / 24 | 1.24 |
| 8 | 32 | 14 / 18 / 0 | 29 / 3 | 4 / 28 | 1.72 |
| 9 | 62 | 14 / 47 / 1 | 60 / 2 | 6 / 56 | 1.32 |
| All | 273 | 83 / 158 / 32 | 251 / 22 | 87 / 186 | 1.81 (494 rounds) |

The 186 added tickets (R-088–R-273; S 75, M 102, L 9) came from splits of large tickets (R-082 into 17 parts by D-269,
R-083 into 9 by D-270, and 15 more), fix tickets from the gates' placements and the seat windows, round-3 review notes,
and Adrian's new requests (R-129, R-138, R-145, R-146, R-219–R-221). 38 added tickets cite a finding of the
implementation. Of the original 87, 24 changed size and two (R-077, R-078) changed mode, by the history reader's
comparison of gate 4's ticket table (`git show d209936b:adrian-rebuild/plan.md`) with `## Tickets` (`sources/history.md`
→ B.2).

The 494 rounds are the sum of each ticket's highest round (§5.6: 123 × 1, 82 × 2, 66 × 3, one 4, one 5); the 495
`## Round` sections count one more, R-124's "Round 1, run again"
(`adrian-rebuild/R-124-watch-ended-state/review.md:28`).

### 5.5 Decisions and questions

| Period | By Adrian | Settled by sessions and nights |
|---|---|---|
| 2026-11-16/17 (gates 0–4) | 19 | 0 |
| 2026-11-18 to 11-30 (stages 1–4) | 147 | 0 |
| 12-01 to 12-03 | 28 | 16 |
| 12-04 to 12-06 | 9 | 14 |
| 12-07 to 12-09 | 6 | 11 |
| 12-10 to 12-12 | 7 | 10 |
| 12-13 to 12-20 | 11 | 16 |
| All, D-001–D-294 | 227 | 67 (61 day sessions, 6 night runs) |

D-183 (2026-12-01) moved low-level choices to the sessions, each settlement Adrian's to overturn; from 2026-12-04 on,
sessions settled more decisions than Adrian took in every period of the table. D-286 (2) confirmed stage 9's settlements
in bulk (106 points in 43 tickets and 5 night defaults, `evidence/gate-5.9-inventory.md`).

How Adrian answered, from the quote in the parenthesis of his 227 decisions (computed by the history reader, the "other"
classes checked by hand, `sources/history.md` → C.3): "zgodnie z rekomendacją/-ami" 78; other words for the
recommendation 42; an option or plain assent whose record does not say whether it was the recommended one 15; his own
words (instructions, corrections, another option, a question back) 30; no quote 62. Of the 165 with a quote, 120 (73 %)
take the recommendation and 30 (18 %) are his own words.

Questions: the highest number is Q-197 (gate 5.9). `adrian-rebuild/.night/questions.md` holds 48 night questions, the
last Q-156, three still `Status: open` from 2026-11-21; `adrian-rebuild/.night/sheets/` holds 19 sheets, Q-163–Q-197.
**Gap**: Q-193 appears in no record; no record counts how many Q-numbers reached Adrian as against those settled in a
sheet; whether an "option 1" answer was the recommended one cannot be checked, since the sheets are untracked.

### 5.6 Failures

**Findings of the implementation, A-087–A-124 (38)**: critical 2 (A-098, A-113), high 7, medium 21, low 8; `fix` 37,
`accepted-risk` 1 (A-091).

| Kind | Findings | Count |
|---|---|---|
| Flaky or racy tests and test harness (product unaffected) | A-088, A-091, A-092, A-097, A-098 (critical), A-118, A-121, A-122, A-124 | 9 |
| Product defects shown by tests under load | A-087 (high), A-099, A-100, A-112 | 4 |
| Product defects found by reading, fakes or implementers | A-089 (high), A-090 (high), A-093, A-111, A-113 (critical), A-114 (high) | 6 |
| Trust boundary | A-094, A-095, A-096, A-103 (high), A-119 (high) | 5 |
| Seat and deployment environment | A-101 (high), A-102, A-104–A-110, A-115–A-117 | 12 |
| CI on GitHub's runner | A-120, A-123 | 2 |

Where they were found: the seat windows of a0.6.0–a0.8.0 13; gate or `fails-before.mjs` runs 11, items 1–5 and 7–12 of
the list below; inventories, source reads, fakes and implementers 11, among them A-098 (item 6), found by reading
D-213's change; CI 3.

**Gate failures and failed test runs.** From D-133 (2026-11-27) on, each was measured, reproduced and turned into a
finding (D-133's method, applied again by D-211, D-218, D-225, D-256, D-276, D-287, D-288 and D-291). Items 1–2 came
before D-133, item 3 (A-091) was never named, and item 13 lists gates cut by time, which did not fail:

1. 2026-11-18, R-001's gate: the lock-contention test → A-087; D-029 made it a rule that a failed test is never re-run
   to get a green gate.
2. 2026-11-18, R-007's run: the keeper test → A-088 (D-034).
3. 2026-11-27, R-042's night gate: an unnamed test failed once → A-091, accepted risk; D-130 gave the gate its full
   output.
4. 2026-11-27, R-043's gate: a wake test's `ENOTEMPTY` → A-092 (D-133); R-041's gate failed once in the same class
   (D-135).
5. 2026-12-04, R-141's gate, 2,661 of 2,662 → A-097 (D-211).
6. 2026-12-04, D-213's change, adding the tool tests to the gate, found A-098 (critical) → R-158.
7. 2026-12-04, R-158's `fails-before.mjs`: two `WRAPPER_NOT_READY` → A-099 (D-218).
8. 2026-12-05/06, R-160's `fails-before.mjs`: the status test → A-100 (D-225).
9. 2026-12-10, R-203's gate, 3,849 of 3,850 → A-112 (D-256).
10. 2026-12-17, R-246's `fails-before.mjs`, 1,192 of 1,193 → A-118 (D-276).
11. 2026-12-20, R-268's gate, 4,642 of 4,643 → A-121 (D-287).
12. 2026-12-20, the first closing gate of stage 9 at `9dd46fef`: exit 1, 4,648 of 4,649, after 25,290.7 s → A-122
    (D-288); the failing run is kept in `86adf9a5` (D-292 (2)).
13. Gates cut by time, not failed: R-056's gate twice at the Bash tool's 600 s (night of 11-30/12-01, `failed-twice`);
    R-266's gate at D-212's 1,800,000 ms (12-18/19, `cannot-wait`).

**CI on GitHub's runner** (2026-12-20): 4 runs failed on A-123's causes, `50642560459` failed one test (A-124),
`50653915682` was the first green run (P:7097–7100, P:7116). **Gap**: the runs live in `## State` and on GitHub, not in
a tracked evidence file (D-292 (4)).

**Voided runs and reviews**: implementer runs voided by `review-guard.mjs compare --git` in 13 tickets (R-007, R-033,
R-034, R-036, R-060, R-136, R-156, R-163, R-075, R-180, R-078, R-194, R-084), each from the main session's own edit of a
reserved path after the snapshot, not from an implementer's write outside its scope; every run was accepted. No review
was voided for a reviewer's change: every recorded post-review compare reads unchanged. Reviewer replies rejected by
`review-verdict.mjs` and followed by a fresh review: 16 tickets, read from the `review.md` files by the history reader,
who lists them (`sources/history.md` → D.5, also the source of the 13 voided runs). **Gap**: whether every review round
ran the post-review compare is not tallied.

**BLOCKED replies**: 68 tickets record at least one implementer `BLOCKED` (heuristic: the history reader's scan of each
ticket's `ticket.md` and `outcome.md` for lines that name an implementer's `BLOCKED`, template sentences excluded;
`sources/history.md` → D.6); by stage 6 / 5 / 2 / 8 / 11 / 5 / 8 / 9 / 14. Until 2026-12-01 Adrian settled them, then
mostly the sessions under D-183. **Gap**: the number of `BLOCKED` events, as against tickets with one.

**Review rounds**, from the `## Round N` headings of the 273 `review.md` files: highest round 1 in 123 tickets, 2 in 82,
3 in 66, 4 in 1 (R-014, D-044), 5 in 1 (R-030, D-087, D-088), so 150 tickets (55 %) had more than one round. A round
follows every fixed finding, a PASS's notes included (`adrian-rebuild/input/prompt.md`, protocol step 4: each finding is
fixed or its rejection argued, at most 2 fix rounds), which is why 103 of the 150 had no FAIL. Verdicts (heuristic: the
first `Verdict … PASS` or `FAIL` of each section): 492 of 495 sections carry one, 437 PASS and 55 FAIL, the FAILs in 47
tickets; the history reader's narrower pattern counted 403 PASS and 52 FAIL in 46 tickets (`sources/history.md` → D.7).
The mean rounds a ticket fell from 2.79–2.89 (stages 2–3) to 1.24–1.32 (stages 7 and 9).

```sh
# highest round per ticket, tallied
for f in adrian-rebuild/R-*/review.md; do grep -o -E '^## Round [0-9]+' "$f" | awk '{print $3}' | sort -n | tail -1
done | sort -n | uniq -c
# the verdict of each round section: its first "Verdict … PASS|FAIL"
node -e 'const fs = require("fs"); let p = 0, f = 0, n = 0; const t = new Set();
  for (const d of fs.readdirSync("adrian-rebuild").filter((d) => /^R-\d{3}-/.test(d)))
    for (const s of fs.readFileSync(`adrian-rebuild/${d}/review.md`, "utf8").split(/^## Round /m).slice(1)) {
      const m = s.match(/Verdict:?\s*\**\s*(PASS|FAIL)\b/); n++;
      if (m && m[1] === "PASS") p++; else if (m) { f++; t.add(d); } }
  console.log(n, "sections", p, "PASS", f, "FAIL in", t.size, "tickets")'
```

**Seat windows**: a0.4.0 gave the PATCH a0.4.1 and R-121, R-122; a0.5.0–a0.5.2 gave four problems and the PATCHes
a0.5.1–a0.5.3; a0.6.0 and a0.6.1 gave A-101–A-107, the PATCH a0.6.1 and R-171–R-176; a0.7.0 gave A-108–A-110 and
R-192–R-196 (D-247), and A-111, found by R-193's implementer, R-197 (D-248); a0.8.0 gave A-115–A-117 and R-222–R-224.
**Gap**: B.3's a0.3.0 part and B.4, the "before" of M-03 and M-04, were never recorded (P:6192).

### 5.7 Cost

Every measurement weighs tokens by the API price list, a proxy for the Max limits: input 1, output 5, cache read 0.05,
cache write 1.25 or 2.

| Evidence | Window | What it holds |
|---|---|---|
| `evidence/cost-2026-w48.md` | 2026-11-23 – 11-30 | $1,836 in API terms for 34 tickets (about $54 and 5 % of the weekly limit a ticket); implementer 48 %, main sessions 25 %, reviewer 17 % |
| `evidence/cost-2026-12-04.md` | 40 main sessions, 11-30 – 12-04 | 489 M; implementer 59 %, main 26 %; led to D-220 |
| `cost-2026-12-05.md`, `-12-06.md`, `-12-09.md` | D-220's effect | implementer run 3.12 M before, 1.85 M and 2.26 M after, 2.74 M in stage 7 |
| `evidence/cost-2026-12-10.md` | stages 4–8 | 12-01–04 against 12-05–09: a day −37 %, a ticket −32 %; about 3.3 M per 1 % of the weekly limit before D-220 |

The whole run, by `node adrian-rebuild/tools/rebuild-cost.mjs --out <file>` on 2026-12-20: 1,426 transcripts from
2026-11-20 14:34 UTC (211 main sessions, 1,215 subagent runs), **2,420.8 M token-equivalents**. Shares: implementer 54.5
% (469 runs, 2.81 M a run), main sessions 24.9 % (2.85 M a session), reviewer 11.1 %, inventories and checks 7.4 %, the
rest 2.1 %. The implementer's cost is 59.4 % cache reads, 21.7 % cache writes, 18.9 % output; its largest content is
reading files with the shell (21.2 %). An estimate, not a measurement: at `cost-2026-12-10.md`'s calibration 2,420.8 M
is about 730 % of a weekly limit, about 7 weekly limits in 30 days. **Gap**: this whole-run table is not in a tracked
evidence file; the command reproduces it. The stage windows below were read minutes after the whole run: the whole run
less stages 2–9 is 6.0 M, this review's runs after a1.0.1 when the total was read, and by the window's reading they had
grown to 7.5 M, so the windows together exceed the total by 1.5 M (derived).

| Stage window (by tag commit times) | Total M | Main | Implementer | Reviewer | Tickets | M a ticket |
|---|---|---|---|---|---|---|
| 2 (transcripts only from 11-20) | 226.4 | 18.7 % | 57.0 % | 19.7 % | 19 | 11.9 (partial) |
| 3 | 300.1 | 17.9 % | 52.5 % | 16.7 % | 18 | 16.7 |
| 4 | 281.3 | 26.6 % | 44.0 % | 16.1 % | 22 | 12.8 |
| 5 | 401.2 | 27.2 % | 57.8 % | 8.6 % | 41 | 9.8 |
| 6 | 276.4 | 28.0 % | 55.7 % | 8.1 % | 29 | 9.5 |
| 7 | 218.7 | 23.4 % | 65.0 % | 9.3 % | 33 | 6.6 |
| 8 | 284.1 | 29.5 % | 47.8 % | 7.7 % | 32 | 8.9 |
| 9 | 426.6 | 25.8 % | 57.5 % | 6.9 % | 62 | 6.9 |
| after a1.0.1 (this review, so far) | 7.5 | – | – | 1.1 % | – | – |

Stages 2–9 come to 2,414.8 M for 256 tickets, about 9.4 M a ticket. The cost a ticket fell from 16.7 M (stage 3) to
6.6–6.9 M (stages 7 and 9); no record splits that fall by cause. For the drop of the cost a day from 12-01–04 to
12-05–09, `cost-2026-12-10.md` reads about 12 % as cheaper work and about 29 % as less work a day, the split tickets
being smaller. The reviewer cost 0.81, 0.77 and 0.63 M a run in stages 2–4 at its default effort, and 0.36, 0.36, 0.39,
0.31 and 0.33 M in stages 5–9 at effort `high` (each stage window:
`node adrian-rebuild/tools/rebuild-cost.mjs --since <a tag's commit time> --until <the next tag's commit time>`, the
tags in §5.2).

**Gap**, each: no transcript before 2026-11-20 14:34 UTC (the prompt stages, stage 1, a0.1.1, B.2); the seat's use of
the same account; how Max weighs tokens against its limits; a per-ticket cost (only a window's total divided by its
tickets); the share of `## State`, handovers and sheets in the main sessions; Adrian's time; D-220 (5)'s cap on the
implementer's context was never tried (D-253).

## 6. What is left

### 6.1 Unmeasured changes by metric

`changes.md` holds 273 entries: 85 `measured` and 188 `unmeasured` (`check.mjs` → `course:`), a label committed with
each change and left as committed (D-285 (1)), so the M-10 and M-01 entries keep `unmeasured` although both metrics are
measured at a1.0.1; by stage 9 / 11 / 16 / 20 / 37 / 23 / 24 / 31 / 17. 59 entries name more than one metric, so the
rows add up to more than 188.

| Metric | Unmeasured entries | Where and when | State at a1.0.1 |
|---|---|---|---|
| M-10 gate time | 75 | laptop, each close | measured: 1,753.0 s (`evidence/gate-time-a1.0.1.md`); the entries stay as committed (D-285 (1)) |
| M-05 same-task pass^k and run signals | 40 | seat 4.8, then 9.1 | signals at 4.8 against B.2 (`evidence/m05-after-a041.md`); pass^3 unmeasured (E1 failed 0 of 3, coupled to the reference, D-159); E2, 9.1's first item, does not exist yet |
| M-01 fixed context per role | 37 | laptop, each close | measured (§4.3) |
| M-11 failure kinds and rounds | 30 | 9.1, `limen stats` | needs landed work |
| M-02 raw request per role | 19 | 4.8, 9.1 | read at 4.8; again at 9.1 with a project that has `AGENTS.md` |
| M-08 owner touchpoints | 18 | 9.1 | needs landed work |
| M-06 lead time | 15 | 9.1 | needs landed work |
| M-13 context-message budget | 15 | laptop | set by R-086 |
| M-07 tokens per landed ticket | 6 | 9.1 | needs landed work |
| M-03 coordinator cache read per ticket | 5 | 9.1 | "after" only, the "before" never recorded |
| M-04 cache write after a land | 5 | 9.1 | as M-03 |
| M-09 CPU, memory, queue time | 5 | 9.1 | needs work on two projects |
| M-12 footer outside the context | 1 | seat 7.2 | checked at a0.7.0's 7.2 (SL:8417–8418) |
| M-14 start time | 1 | 8.4, 9.1 | 8.4: 2.6–5.9 s against 16.4–18.5 s at a0.7.0 (SL:10179) |
| M-15 synthesis share | 0 (new at a0.8.0) | when groups or research run | 8.2: 2 of 2 a synthesis (SL:10214); both stay off (D-265) |

Every metric that needs landed work waits for the projects to run; they have been paused since D-113 (2026-11-25) and
start only after the deployment (D-260 (3), D-247 (2)). In another unit, `evidence/gate-5.9-inventory.md` §5 (read on
2026-12-19) counts 41 unmeasured items in the outcomes of 31 stage-9 tickets, an item being one thing an outcome names
as unmeasured; 25 name no metric and 19 no seat step either. `changes.md` counts one entry a ticket, 17 of them
`unmeasured` in stage 9.

### 6.2 By seat step

Of the 188 unmeasured lines, 102 name a step from 1.2 to 9.3, most often 8.2 (11), 8.1 (7) and 5.3 (7); the steps of
a0.1.1–a0.8.0 ran at their deployments. **Gap**: whether each change a line named was confirmed at its step is not
tallied.

Steps still to run for a1.0.1 (P:6770–6844), in their order: 9.3 runs before 9.2 (step 9.3's text, D-268), since it
shows R-223's failure while `team-1` still routes to a provider with no login, then gives `team-1` the worker's route
for 9.2's group.

| Step | What it settles |
|---|---|
| 9.0 | `seat/deploy.ts` of `658fa45a` with the research timer stopped around it, the seat-check blocks, `limen migrate --dry-run` and `migrate` in the three projects; the first deployment by `main`'s script, since a1.0.0 never reached the seat |
| 9.1 | M-02–M-09, M-11 and M-14 on the projects' first work; M-05 by E2, to be written with Adrian |
| 9.3 | R-223 (A-116): a provider with no login fails naming itself; then `team-1` gets the worker's route for 9.2 |
| 9.2 | On R-222's fixture: R-220 (fixed text again after a compaction, in a team job and a research run), R-221 (a worker's finding only in a tool result); with a running worker R-207's hold, R-213's steer while held and R-204's `structuredContent` |
| 9.4 | R-267's seat proof: a deployment of a newer commit of `main`, which has no SHA until work after the rebuild |
| 9.5 | Adrian turns on private vulnerability reporting (R-081, `SECURITY.md` → `## Reporting`) |

Unmeasured on the seat with no step (`plan.md` → `## State`, `Next` 5): R-216's re-queue after a real five-hour limit
(3.4 waits for one); R-228's doctor on an `EACCES` read and on the release's `.git` and `node_modules`; R-264–R-266's
clock paths under a real limit; a repeat of `seat-check.mjs reboot` once the projects' daily steps have run.

### 6.3 Open points by class

- **Stage 9** (`evidence/gate-5.9-inventory.md` §4): 231 open points in 54 outcomes. (a) 44 a fix the code still needs:
  28 in the runtime (`src/`, `hook/`, `seat/`), 16 outside it (comments 5, docs 3, tests 7, a rebuild tool 1). (b) 8
  seat checks: R-219 OP3, R-220 OP2, R-227 OP1, R-228 OP1 and OP2, R-237 OP1, R-251 OP2, R-260 OP3. (c) 179 notes,
  closed or informational. Also 87 review notes in 45 tickets, none blocking; five of them change behaviour without a
  `## Change` line (R-226 n1, R-229 n2 and n3, R-250 R2 n1, R-082 n11).
- **D-285 (8)**: the 44 (a) points and the 87 notes, none critical, are work after a1.0.0 on new branches (D-282 (3))
  and material for Adrian's file of v1.x candidates (D-260 (3)); so are the open items of gate 5.9's cold read
  (`evidence/cold-read-5.9.md`, D-285 (1)): the `Settled` column of `## Engine facts` and R-267 OP 1's texts in
  `seat/deploy.ts`, which are this review's N-3.
- **Placed after D-285**: the open review notes of R-261, R-262, R-263, R-267 and R-081 (`Next` 7); the open points of
  R-268–R-273 (a split test assertion, the workflow reader's block mappings, an `ENOENT` race in the inbox helper,
  `teardown`'s coverage and its three filter copies, informational runner notes), all placed as work after a1.0.0 or
  informational; outside Limen, an uncommitted stub deletion in two projects and one project's docs change.
- **This review**: A-004's two unaccepted parts, A-073's and A-100's remainders (§2.3), and N-1, N-2 and N-4 (§2.5),
  with the proposed disposition of §2.5; N-3 is R-267 OP 1, placed by D-285 (8) before this review.
- **Earlier gates**: 5.3–5.8 placed their open points by `evidence/gate-5.N-placement.md`; this review does not recount
  them.

### 6.4 Accepted risks

In `SECURITY.md` → `## Accepted risks` (`SECURITY.md:27-41`), each with its audit entry (§2.4): G2's deliberate
tampering inside A-006, A-008, A-025, A-028, A-029, A-061 and A-034; B2c's encoded token; A-067's readable Claude login;
H-18's unlanded work only on the seat. In `audit.md` alone: A-091's unnamed test, whose Decision is `accepted-risk`. In
plan decisions: D-012 accepted, with a deadline, that the projects run with stage 5's risks open until a0.5.0; D-113
paused the projects, so the risk was not live, and it ended with a0.5.0 (D-285 (9)). D-097 (Q-52) accepted that a quota
resume racing `seat/deploy.ts` starts a job on mixed code, and that a record with a new field is `BAD_DATA` for the old
code after a rollback (R-034's `## Risk`). Not recorded as accepted: A-004's gh token file and keyring parts (§2.3). Not
an accepted risk either: A-119's test mode, which two tickets had taken for one; it was fixed by R-268.

### 6.5 What 9.0, 9.2 and 9.3 will settle (D-293)

- **9.0**: whether a1.0.1 installs and runs on the seat: the `deploy` and `before` blocks of `seat-check.mjs`, the first
  deployment guarded by `NOT_ON_BRANCH`, the migration of the three projects' maps with the report of removed names, the
  research timer's stop and start.
- **9.2**: whether the bridge carries the fixed text into a resumed session on every trigger (R-220) and team findings
  arrive only as tool results (R-221); whether a held team job behaves as tested with a real worker (R-207, R-213,
  R-204). If no team starts a worker, the three stay unmeasured.
- **9.3**: whether a provider without a login names itself on the real Pi (R-223, A-116), the last open consequence of
  a0.8.0's deployment.
- **Not settled by them**: 9.1's measurements (the "after" of M-02–M-09, M-11, M-14, with E2 first), 9.4, 9.5, the 44
  (a) points, and this review's open points; all are work after the rebuild (D-260 (3), D-285 (8)). A failed step or a
  seat finding is a fix of stage 9 (ticket, gate, CI run, a1.0.2) or the rollback, Adrian's choice (D-293).

## 7. Gaps of this review

- **States read once**: six readers set 124 states; the spot check re-read 18 (18 agree), so 106 rows rest on one
  reader, bounded by AC-3's rule and the check script. The spot check corrected the citation or wording of 5 of its 18
  rows (none changed a state), so the other rows may hold a similar share of imprecise citations.
- **Tests**: the readers ran tests of the critical and high findings
  (`adrian-rebuild/evidence/rebuild-review/sources/findings-*.md` → Notes), and the spot check ran the tests of its rows
  file by file (`adrian-rebuild/evidence/rebuild-review/sources/spotcheck.md`); the other cited tests were not run one
  by one, but all passed in the gate of a1.0.1 (4,655 pass, 0 fail).
- **The seat**: no row was checked on the seat; a "seat:" note names behaviour that only the deployment can show, and
  the fake engine's view of the bridge is Limen's own model.
- **Scope**: the review checks each finding's problem and the gate-2 items; it is no new audit of a1.0.1, so the four
  findings of §2.5 are what reading for the rows turned up, not a search. Rejected findings were checked for their
  stated reason, not re-audited.
- **Measures**: M-01's comparison A sets two different measures side by side (§4.3); the rebuild-base CLI count of about
  54 forms is an approximation; Biome's checked-file count at a1.0.1 was not measured (162 at rebuild-base).
- **The records' gaps**, as marked in §5 and §6: unnamed early sessions, Q-193, questions asked against settled, the
  missing night in `launcher.log`, no transcripts before 2026-11-20, the seat's token use, Max's weights, Adrian's time,
  per-ticket cost, the main sessions' overheads, B.3 and B.4, the tally of earlier seat steps, `BLOCKED` events, the
  post-review compares, the CI runs outside tracked evidence, the "option 1" answers.
- **Record discrepancies**: the cost table in `plan.md` (P:4259–4267) gives R-041 and R-046 as `day-after`, while
  `## Tickets` gives them `night`. The readers' notes in `sources/` held errors the cold read found (A-086's timing at
  gate 2, R-197's decision, the reviewer and cheaper-work claims of the cost); this report corrects them, and the
  sources keep the readers' text.
- **Cold read**: done; its 36 remarks and how each was settled are in `review.md` → Cold read.
