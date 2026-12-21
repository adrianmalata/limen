<!-- PL: Zestawienie dowodów skutku i kosztu każdej z 17 mechanik przebudowy Limena oraz narzutu procesu, zebrane tylko do odczytu z raportu przeglądu przebudowy (§4, §5), plan.md, state-log.md, changes.md, folderów ticketów, evidence/ i gita. Plik jest źródłem C przeglądu setupu naprawczo-przebudowującego: ma pozwolić właścicielowi wybrać, które mechaniki wcielić do limen-adrian jako tryb naprawy-przebudowy. Każda sekcja mówi, co mechanika złapała, ile kosztowała i czego nie zapobiegła, ze źródłem; liczby z wzorców tekstowych są oznaczone jako heurystyczne, a braki jako „no evidence found”. Stan: kompletny przy commicie 6b3b102a (2026-12-21), bez uruchamiania bramek, testów ani narzędzi czytających transkrypty. -->

# Effect and cost of the repair-rebuild mechanisms (source C)

Read-only evidence at `6b3b102a` (2026-12-21) for the setup review: for each mechanism of the rebuild of 2026-11-16 to
2026-12-21, what it demonstrably caught or prevented, what it cost, and what it did not prevent.

**Sources and conventions.**
- "Report" is `adrian-rebuild/evidence/rebuild-review/report.md` (§4 before and after, §5 how the rebuild went); its
  numbers are used as given and named so. "History" is its reader's notes,
  `adrian-rebuild/evidence/rebuild-review/sources/history.md`.
- `SL:n` is a line of `adrian-rebuild/state-log.md` at `6b3b102a` (the file is append-only, so the lines are stable).
  Decisions are cited by ID (`D-NNN` in `adrian-rebuild/plan.md` → `## Decisions`), findings by ID (`A-NNN` in
  `adrian-rebuild/audit.md`).
- Numbers this file computes itself are marked **(computed)** with the command's gist; numbers from text patterns are
  marked **heuristic**; a number derived from others is marked **derived**.
- `node adrian-rebuild/tools/check.mjs` was run once (it only reads); its `course:` and `audit:` lines are quoted.

**Headline (report §5).** 34 days from preflight to a1.0.1; 273 tickets, all `done`, against 87 at gate 4; 841 commits
on the branch at the report (859 at `6b3b102a`, computed); D-001–D-296 (228 by the owner, 68 settled by sessions and
night runs, computed with D-295 and D-296 added to the report's 227 / 67); 38 findings of the implementation
(A-087–A-124) plus A-125 from the final review; 17 tags, 7 of them PATCH; sessions `limen-rebuild-2` to
`limen-rebuild-136`; 25 nights; 2,420.8 M token-equivalents measured from 2026-11-20, 75 % in subagents; 188 of 273
changes `unmeasured`.

---

## 1. File-based resumption and handover at 40–50 % context

**Mechanism.** Every step updates `plan.md` → `## State` and `Next`; a new session starts from them (prompt, "Etap 5").
D-033 (handover at 30–50 % context, 50 % hard), D-047 (`tools/handover.mjs start <n>` / `close-previous`), D-102 (night
lock, resume rule), D-167 (bound raised to 40–50 %, no mid-work handover), D-220 (2) (older entries moved to
`state-log.md` by `handover.mjs log-previous`).

**Caught / prevented.**
- **Duplicate and orphaned sessions.** On 2026-11-19 `limen-rebuild-6` stayed alive after `EndConversation`, and a
  conversation resumed with `claude -r` ran in two processes beside its implementer (SL:415–421). D-047 replaced the
  prose handover with a tool that closes every older session and refuses unless the tree is clean and pushed. No later
  duplicate-session incident was found (grep of `state-log.md` for "two processes", "duplicate", "still alive").
- **A crash mid-ticket lost no work.** `limen-rebuild-2` died at 16:22 with its running R-003 implementer when WSL
  stopped the distro; a new session took R-003 over at step 3 from the files and closed R-003 and R-004 (SL:47–53).
- **Cut runs resumed from the tree.** D-102 (4): a fresh implementer "finish from the working tree" after a run cut by
  the five-hour limit (SL:634, SL:1922, SL:2886); a review cut before its reply was saved runs again (SL:1952,
  SL:12059).
- **Stale state.** D-220 (2) cut `## State` from 649,558 B at a0.5.3 to 4,597 B at a0.6.1 (computed, `git show
  <tag>:adrian-rebuild/plan.md`, the section to the end of file), "and no session starts from stale entries".

**Cost.**
- 135 named day sessions (`limen-rebuild-2`–`-136`; report §5.3 counts 133 up to `-134`); 211 main-session transcripts
  from 2026-11-20 including night runs (report §5.3). 103 commit subjects name a handover (computed, `git log
  --format=%s rebuild-base..HEAD | grep -ci handover`).
- Main sessions are 24.9 % of the whole run, 2.85 M a session (report §5.7), ≈ 603 M (derived). "A handover itself costs
  about 2 % of a session"; a handover at 25 % instead of 40–50 % would have saved 3.8 % of the total, so D-220 (1) kept
  40–50 % (`evidence/cost-2026-12-04.md` → Replays). The share of `## State` and handovers inside main sessions is not
  measured (report §5.7 **Gap**).
- 364 `State:` commits of 859 (computed). `state-log.md` is 1,361,368 B; about 279 KB of it, ≈ 20 %, is long lines that
  repeat (computed: `sort | uniq -c` over lines over 60 characters), mostly `Next` items carried from session to
  session: one sentence ("its three 5.0 lines failed only because they had not run yet") appears 36 times.
- Tool: `handover.mjs` 305 lines and 564 test lines, 3 commits, review in three rounds (D-047; SL:423–426).

**Missed.**
- No evidence found of ticket work lost after a handover. Errors made across handovers did happen: a `State` write left
  a second, older `Next`, and `log-previous` moved `Next` items 4–8 into `state-log.md` (SL:12230–12233, fixed by a later commit of
  the same session); `limen-rebuild-98` told the owner at step 7.7 that the projects could resume, against D-113, which the files
  held (D-247 (2)); D-296 (6) had to rename `Next`'s pointer because `log-previous` moves the entry it named.
- Re-done work came from the five-hour limit, not from handovers: cut reviews ran again (R-256 round 1, SL:12059),
  R-124's round 1 "run again" (report §5.4).

## 2. Stages with gates, local tags and deployments to the seat

**Caught / prevented.**
- 9 stages, gates 5.1–5.9, 17 tags of which 7 PATCH (report §5.2). Each PATCH came from a gate or a seat window:
  a0.1.1 (R-090, R-091, D-046), a0.4.1 (step 4.1's bridge view, R-120, D-148), a0.5.1–a0.5.3 (four problems, D-202,
  D-205–D-207), a0.6.1 (A-101: the hook on `main` refused a review's detached worktree, so no review could start,
  D-233), a1.0.1 (CI, A-123/A-124, D-290, D-291).
- The seat windows of a0.6.0–a0.8.0 gave 13 of the 38 implementation findings (A-101–A-110, A-115–A-117), among them
  A-103 (high: the agents' account resolved names through systemd-resolved, past the egress rule) (report §5.6; history
  D.1, D.9).
- **D-247** (a0.7.0's window): five problems, none blocking Limen on the seat (the agents' Claude login expires with no
  warning; setup docs; 15–18 s start times; `limen migrate`'s doubled report lines; the seat's gh prints no run log)
  became stage 8's first tickets R-192–R-196 with findings A-108–A-110, no PATCH; A-111, found right after by R-193's
  implementer, became R-197 (D-248). seat-check's own FAILs of 5.12 and 5.14 went to `Tools:` commits (SL:8434–8441).
- Gate decisions placed open points into tickets (`evidence/gate-5.3-placement.md` to `gate-5.8-placement.md`) and
  decided the course (report §5.1, "What each gate decided").

**Cost.**
- Calendar per stage, from the first ticket commit to the close (derived from report §5.1): S1 ≈ 1.6 d, S2 ≈ 1.8 d,
  S3 ≈ 2.9 d, S4 ≈ 2.3 d, S5 ≈ 2.6 d, S6 ≈ 3.1 d, S7 ≈ 2.3 d, S8 ≈ 3.1 d, S9 ≈ 6.4 d (6.7 d to a1.0.1); about 26 of
  the 34 days; the gaps were seat work. The report gives no hours by stage (**Gap**: the owner's time is not recorded,
  report §5.7).
- One measured window: a0.4.0's deployment took about 17 hours of work, 4.7 h deployment and checks, 2 h the fix R-120
  and a second deployment, 10.5 h step 4.8's M-05 attempts (D-160), which led D-160 to separate measurements from
  stage progress.
- `## Deployment` holds 106 steps (`check.mjs`); the gate inventories and placements are 7,833 lines (computed, `wc -l
  evidence/gate-5.*-{inventory,placement*}.md`); gate 5.9's inventory alone lists 106 settled points, 231 open points
  and 87 review notes (`evidence/gate-5.9-inventory.md`, PL header).

**Missed.**
- The projects stayed paused on the seat from 2026-11-25 (D-113) until a1.0.1's window, so the deployments checked
  installs and probes, not the projects' work: "until which a1.0.1's behaviour on the real seat is unproven" (report
  Verdict 10). a1.0.0 was never deployed (report §5.1).
- The "before" of M-03 and M-04 (B.3's a0.3.0 part, B.4) was never recorded (report §5.6 **Gap**).

## 3. The ticket folder and one commit per ticket

**Mechanism.** `R-NNN-<slug>/ticket.md`, `review.md`, `outcome.md`; one commit `R-NNN:` carrying the `changes.md` entry
with a `git revert $(git log --grep='^R-NNN:')` rollback (D-009); `tools/changes-entries.mjs` and `check.mjs` enforce it.

**Caught / prevented.**
- `check.mjs` at `6b3b102a`: "ticket folders: 273; changes: 273 entries; 0 errors" (run).
- D-138: `check.mjs` counted a `State` commit's body line as R-045's commit; `changes-entries.mjs` now keys on the
  subject and gives an exact rollback where `--grep` would also revert another commit (SL:3109–3113).
- D-192, the **R-130 slip**: commit `421bc479` was pushed holding only two staged deletions because `git add` failed
  inside a `;` chain; the gate and review had run on the full tree. History was not rewritten (the `pre-push` hook
  refuses a forced update); a second `R-130:` commit carries the entry, `changes-entries.mjs` names R-130 as the one
  exception (`SPLIT_COMMITS`), and the rule became: commit only after `git add` succeeded and `git diff --cached` shows
  the expected paths, chained with `&&`.
- `ticket.md` → `## Decisions` is where every `BLOCKED` answer and session settlement lands (prompt, "Etap 5"); the
  reviewer answers each acceptance criterion (for example R-023's AC-7 not met, SL:771).

**Cost.**
- 819 tracked files in the ticket folders, 11,010,594 B (computed, `git ls-files 'adrian-rebuild/R-*' | xargs du -cb`),
  ≈ 40 KB a ticket; the largest `outcome.md` is 96,889 B (R-160). `changes.md` grew to 442,484 B.
- The rollback was never used: 0 commits whose subject starts with `Revert` in `rebuild-base..HEAD` (computed).

**Missed.**
- The R-130 slip happened despite the rule and was found only after the push (D-192).
- Two pushes went out with `check.mjs` errors because the session read the output, not the exit code: `5fa283b`
  ("`grep -o '[0-9]* errors'`" matched "2 errors", SL:4002–4004) and R-163's entry (SL:7232); the lesson was written at
  SL:3112–3113 ("a check's result is its exit code").

## 4. The implementer subagent and `BLOCKED`

**Caught / prevented.**
- 68 tickets record at least one implementer `BLOCKED` (heuristic, history D.6), by stage 6 / 5 / 2 / 8 / 11 / 5 / 8 / 9
  / 14. My own grep finds `BLOCKED` in the folders of 82 tickets, template sentences included (computed), and 102
  `state-log.md` lines naming it.
- `BLOCKED` stopped work on wrong premises about the engine and platform: R-017 (Pi 1.5.1 has no
  `before_subagent_spawn` event, SL:581), R-047 (Pi's `ToolCallEvent` union, SL:3168), R-104 (a clone whose `.git`
  names a gone gitdir fails on Git 2.56.1, SL:3178), R-106 (systemd's `LoadCredential=` folder, SL:3203); on a ticket's
  own contradiction: R-264 (AC-2 contradicted Change 3, SL:12233); on a flaky gate: R-023 (SL:754, which led to D-029).
- An implementer found A-111 from the code (D-248).
- Mode: 251 delegated, 22 pair (report §5.4).

**Cost.**
- 54.5 % of 2,420.8 M: 469 runs, 2.81 M a run, 126.6 calls a run, median peak context 275k (report §5.7; history E.2).
  In week 48: 48 % share, $13.1 a run in API terms, and 15 % of its cost was cache rewrites after pauses over 5 minutes,
  mostly its own gate (`evidence/cost-2026-w48.md`).
- Before D-220 the rubric read at its start was about 25 % of its content cost (`taste.md` 13 %, `plan.md` 11 %)
  (`evidence/cost-2026-12-04.md`). D-220 (4): a fresh implementer for each fix round (R-065: fresh run ended at ≈ 286k
  of context, the resumed one would have started at ≈ 740k). A run cost 3.12 M before D-220, then 1.85 M, 2.26 M and
  2.74 M in stage 7 (report §5.7).
- Some `BLOCKED` were the main session's own errors: R-057's came from a `path:line` reference that `check.mjs` resolves
  at `rebuild-base` (SL:4617–4621, SL:4690).

**Missed.**
- Tests that passed at HEAD reached review 20 times (§5 below). D-220 (5)'s cap on the implementer's context was never
  tried (D-253). **Gap**: the number of `BLOCKED` events, as against tickets with one (report §5.6).

## 5. Test fails before the change (`tools/fails-before.mjs`)

**Mechanism.** The main session copies HEAD with the new and changed test files laid over it and expects them to fail
(D-015). By its header the tool exits 0 when the new and changed test *files* fail at HEAD, so it judges files, not
single tests.

**Caught / prevented.**
- **No evidence found** of the tool itself catching a test that tested nothing. The only `fails-before.mjs` exit 1
  events in `state-log.md` are the expected ones of a change of tests only (SL:12058, SL:12766, SL:12867).
- As a side effect its runs exposed three racy defects: A-099 (R-158's run, D-218), A-100 (R-160's run, D-225) and A-118
  (R-246's run, 1,192 of 1,193, D-276) (report §5.6, items 7, 8 and 10).
- Proof culture: 192 of 200 Proof lines cited `fails-before` by 2026-12-11 (`evidence/course-2026-12-11.md`, V-9).

**Cost.** 180 lines and 298 test lines, 5 commits, four `Tools:` change folders (`evidence/fails-before-leftover`,
`-no-force-exit`, `-out`, `-tmpdir`); one run per review round in protocol step 4; at night it was killed at 600 s
(R-152, D-212).

**Missed.**
- 20 `review.md` files record a new or changed test that passed at HEAD (computed, grep for "pass(es|ed) at HEAD" and
  like phrases): R-005, R-006, R-015, R-023, R-026, R-030, R-039, R-040, R-071, R-084, R-085, R-095, R-186, R-196, R-210,
  R-211, R-214, R-216, R-253, R-260. Two were blocking: R-023's round 2 FAIL on AC-7 ("the new `spawn` test passes at
  HEAD") while `fails-before.mjs` exited 0 (SL:769–772), and R-264's round 1 FAIL ("three grace tests passed at HEAD",
  SL:12235). Some were argued as guards that cannot fail before (R-071, R-095, R-210).
- R-117: without paths the tool copied a new helper too, so the changed tests passed at HEAD and the criterion as written
  could not exit 0 (SL:4353–4356).

## 6. The gate run by the main session (`tools/gate.mjs`)

**Caught / prevented.**
- D-029 (2026-11-18): "a test that failed even once without a change of the code it runs is a finding; nobody runs it
  again to get a green gate". From D-133 on each failure was measured, reproduced and made a finding (D-211, D-218,
  D-225, D-256, D-276, D-287, D-288, D-291) (report §5.6).
- 11 findings from gate or `fails-before.mjs` runs (report §5.6; history D.1): 4 product defects, A-087 (high: seat
  registrations vanish when processes take over an abandoned registry lock together), A-099, A-100, A-112; and 7 harness
  findings, A-088, A-091, A-092, A-097, A-118, **A-121** (R-268's gate, 4,642 of 4,643: the steer inbox gave the
  deadline steer twice, D-287), **A-122** (the closing gate at `9dd46fef`: `ENOTEMPTY` from the order of `after` hooks;
  the file's process stayed open about seven hours, 25,290.7 s, D-288).
- Widening the gate found the critical A-098: D-213 added the tools' tests, and the change showed that
  `--test-force-exit` let `node --test` pass with tests unreported (R-158). A-124 belongs to CI (§17).

**Cost.**
- M-10: 79–88 s at rebuild-base → 1,753.0 s at a1.0.1 (×20), 83 → 4,655 tests plus 874 tool tests; per test it got 60 %
  faster (report §4.4). On GitHub's runner 38 min 42 s.
- The gate runs at least twice a round: the implementer's own and the main session's (protocol step 4; w48's cache
  rewrites, §4). It outgrew the Bash tool: D-212 raised the night timeout to 1,800,000 ms after a gate of 575–583 s;
  R-056's night ended `failed-twice` with its gate cut twice at 600 s (SL:4664–4677); R-266's night ended `cannot-wait`
  on a 30-minute gate (report §5.6 item 13). A review beside the gate doubled it (1,886 s instead of ≈ 780 s) and
  produced A-099's two failures, so D-220 (6) forbids it.
- `gate.mjs`: 149 lines and 260 test lines, 6 commits.

**Missed.**
- 7 of the 11 gate-found findings were harness or test flakiness, product unaffected (report §5.6 table). A-091 failed
  once and was never named (accepted risk).
- The laptop gate was green while the first CI run failed 518 of 4,651 tests (A-123): the gate depended on the laptop's
  Node 26 and its `/etc/sudoers.d` mode (§17).

## 7. The read-only reviewer, `review-guard.mjs` and `review-verdict.mjs`

**Caught / prevented.**
- Rounds (report §5.6): highest round 1 in 123 tickets, 2 in 82, 3 in 66, 4 in 1 (R-014, D-044), 5 in 1 (R-030, D-087,
  D-088); 150 tickets (55 %) had more than one round, 103 of them with no FAIL, since a round follows every fixed note.
- Verdicts by round (computed, the report's first-`Verdict … PASS|FAIL` heuristic with verdicts split over two lines
  joined; totals equal the report's 437 PASS and 55 FAIL):

  | Round | Sections | PASS | FAIL | No verdict found |
  |---|---|---|---|---|
  | 1 (with R-124's "run again") | 274 | 230 | 42 | 2 |
  | 2 | 150 | 138 | 11 | 1 |
  | 3 | 68 | 67 | 1 | 0 |
  | 4 | 2 | 1 | 1 | 0 |
  | 5 | 1 | 1 | 0 | 0 |

- 2,020 finding rows in the `review.md` tables; 1,673 start "note", 54 start "blocking" (computed; older rows use other
  forms). Blocking findings with a real defect: R-126 (root's `chown`/`chmod` follow a symlink the poller account can
  plant), R-021 (a real migration lists every moved folder twice), R-101 (the daily prune moves a record that never
  started), R-045 (`limen stop … "done: …"` printed `done` while the record ended `failed`, SL:3103–3104), R-023 and R-264
  (tests passing at HEAD, §5).
- `review-verdict.mjs` rejected 16 reviewer replies for form or inconsistency, each followed by a fresh review (history
  D.5), for example R-110's `FAIL` with no blocking finding (SL:3235–3236). No review was voided for a reviewer's write
  (history D.5).
- Effort: D-177 moved the reviewer to `high` after five tickets measured against 34 at `xhigh`: $1.4 against $2.8 a run,
  FAIL a round 0.08 against 0.12, "no defect known in a part a review passed".

**Cost.**
- 11.1 % of the whole run, 554 runs (208 at default, 346 at `high`); 0.63–0.81 M a run at default in stages 2–4,
  0.31–0.39 M at `high` in stages 5–9 (report §5.7; history E.2). Mean rounds a ticket fell from 2.79–2.89 (stages 2–3)
  to 1.24–1.32 (stages 7, 9).
- `review-guard.mjs compare --git` voided implementer runs in 13 tickets, **every one** from the main session's own edit
  of a reserved path after the snapshot, none from an implementer's write outside scope; every run was accepted
  (report §5.6; history D.5). `review-guard.mjs` 270 + 232 test lines, 9 commits; `review-verdict.mjs` 94 + 55, 2 commits.

**Missed.**
- A-113 (critical, a synthesis with no divergence line reads as 0 open): R-199's ticket named the risk and its review
  passed; text inventories of R-077 and R-078 found it (`audit.md` → A-113).
- A-119 (high, test knobs reach root-owned checks): introduced or widened by reviewed tickets R-128, R-253, R-258; found
  by the course check of gate 5.9 (§12).
- A-089 and A-090 (high, wake races) were found by R-038's new fake, not by the reviews of the wake code (`audit.md`).
- The 7 harness findings of §6 were all in reviewed tests. D-177's revisit trigger ("when … a defect in a part a review
  passed") has no later decision (grep of D-177). **Gap**: whether every round ran the post-review compare (report §5.6).

## 8. Decisions and questions

**Caught / prevented.**
- D-001–D-296: 228 by the owner, 68 settled by sessions (62) and night runs (6) under D-183/D-186, each the owner's to
  overturn (report §5.5, plus D-295 and D-296). From 2026-12-04 sessions settled more decisions than the owner took in
  every period. Inside tickets, sessions settled 146, 142, 124, 140 and 106 points at gates 5.5–5.9 (PL headers of
  `evidence/gate-5.5-inventory.md` to `gate-5.9-inventory.md`), confirmed in bulk (D-197, D-231 (3), D-246 (2), D-286 (2));
  no record of the owner overturning a session settlement was found (grep "overturn").
- The owner's answers, 165 with a quote (report §5.5): 120 (73 %) take the recommendation, 78 of them (47 %) in the words
  "zgodnie z rekomendacją/-ami"; 15 (9 %) an option or assent; 30 (18 %) his own words (D-074 "Q20 opcja 2", D-263 "b mi
  się podoba, ale…", D-289, D-294 …). D-186: up to 2026-12-01 only Q-135 and Q-136 differed from the recommendation, and
  D-183 records his "każde pytanie, na które … odpowiedziałem »zgodnie z rekomendacją« nie powinno być do mnie
  przekazane".
- `decision-guard.mjs` refusals recorded: it refused a question until the sources had been searched (SL:3281) and a
  push until two sources had been read (SL:4457). Only these two are in `state-log.md` (grep).
- **Variants sheets and their independent checks (D-250 (4) (b))** changed answers before they reached the owner:
  Q-164's check found that the design was the session's by D-183 and listed missed options (SL:8838–8846); Q-173's fourth
  check found 6 false claims, 4 overstated, 3 pros or cons common to every option, 2 missing options and a recommendation
  that did not follow, and a fifth overturned the next version too (SL:9970–9980); Q-175's check found no history to base
  an estimate on (SL:9989–9991); the check of Q-192 found A-120 (CI's 20-minute limit under the gate's length; history
  D.1).

**Cost.**
- Q-numbers up to Q-199; 48 night questions in `.night/questions.md`, 3 still `open` from 2026-11-21; 20 sheets in
  `.night/sheets/` (untracked; report §5.5, counted).
- `decision-guard.mjs` 895 lines and 1,133 test lines, 5 commits, amended by D-083, D-163, D-187 and D-250. Sheets went
  through several versions: Q-166 v3 after 2 checks, Q-168 v4 after 3, Q-173 to v6, Q-192 v3 after 2 (D-259, D-260,
  SL:9970, SL:12633).
- The owner's interruptions: D-183 ("tylko niepotrzebnie przerywają pętlę agentową").

**Missed.**
- D-250 (3): a sheet went out with no `Pełna odpowiedź:` line, so the `Stop` hook never checked it, before the sources were
  searched; its weighing was a formula, a pro rested on an invented convention, and weighed for real Q-160's
  recommendation changed. "The guard proves a form; neither the omission nor the substance was in its reach."
- Bulk confirmation hides settlements: "103 of stage 7's 124 never listed to the owner" (`evidence/course-2026-12-11.md`
  §3.4). **Gap**: how many Q-numbers reached the owner as against those settled in a sheet; Q-193 is in no record (report
  §5.5).

## 9. The audit and its reference checks

**Caught / prevented.**
- 86 findings closed at gate 2 (pass 1: 85 from 96 candidates; A-086 added in revisions 2–3): severity at
  `audit.md` 5 critical, 12 high, 35 medium, 34 low (computed from `- Severity:` lines); decisions fix 76, rejected 9,
  rejected / fix 1 (report §5.1). At a1.0.1 the code resolves 75 of the 86, 9 stay rejected, 2 are partly (report
  Verdict 1).
- The audit and gate 2 are the most common ticket source: `check.mjs` → `course:` "273 tickets by source
  gate/finding/taste/decision" sums to 147 / 36 / 81 / 9 (computed from the per-stage figures).
- `check.mjs` checks 1,007 `path:line` references of `audit.md` against `rebuild-base` (run).
- Findings during the rebuild, A-087–A-124: 38, critical 2 (A-098, A-113), high 7, medium 21, low 8; 37 fixed, A-091
  accepted (report §5.6); A-125 (high, the egress proxy admits by host name) came from the final review and was accepted
  as a risk (D-295, Q-199 (a)).

**Cost.**
- Prompt stage 2 ran 2026-11-16 16:38–17:31 with gate 2 on 11-17 in four revisions (report §5.1); no transcript exists
  before 2026-11-20 (report §5.7 **Gap**), so its tokens are unknown. `audit.md` is 346,262 B.
- The reference rule cost blocked work: R-057's implementer stopped on a `path:line` the main session wrote, which
  `check.mjs` resolves at `rebuild-base` (SL:4617–4621).

**Missed.**
- Defects in code that predates the rebuild, not in the audit: A-087 (high, registry lock takeover, `test/s9-housekeeping`
  at rebuild-base) and A-098 (critical, the author's `--test-force-exit`, `package.json` at rebuild-base, report §4.4);
  A-125 (high) only at the final review.

## 10. Taste rules T-NN and the digest

**Caught / prevented.**
- 43 rules (T-01–T-43); `check.mjs`: 457 references, 6 revisit signals, the digest current (run). 81 of 273 tickets
  cite a taste rule as source, 44 of stage 9's 62 (`course:` line).
- 536 of the 2,020 review finding rows cite a T-NN (26.5 %), 9 of the 54 "blocking" rows (computed). Most cited: T-29
  (test named after its subject, one mechanism) 143, T-25 (one module per guarantee) 76, T-01 (errors never vanish) 75,
  T-30 (comments say why, identifiers resolve) 55, T-38 (a refusal leaves no trace) 41.
- A-123's third cause was a read outside T-01's own `checkRead` rule (`audit.md` → A-123). Sheet checks used T-40 and
  T-18 to overturn recommendations (SL:9974, D-250 (1)).

**Cost.**
- `taste.md` 178,650 B, `taste-digest.md` 80,573 B. Before D-220 the implementer read about 21k tokens of `taste.md` a
  run, 13 % of its content cost; D-220 (3) gave it the digest (≈ 15.5k tokens); over the whole run `taste.md` is 7.6 %
  and the digest 4.6 % of the implementer's content cost (history E.2), ≈ 6–7 % of the total (derived). The reviewer
  still reads `taste.md` whole, ≈ 3.3 % of the total (D-220 (3)).
- Comment-only lines in `src/` went from 5 % to 25 % (doc comments that cite decisions), so code lines grew ×2.47 against
  ×3.27 in all lines (report §4.1).

**Missed.**
- Intent I-5, the lighter system, came only in part: `src/` ×3.3 lines, `seat/` +10,670 lines (report Verdict 9); taste did
  not stop the scope growth the course check named (§12).

## 11. Night mode (`tools/night.mjs`)

**Caught / prevented.**
- 25 nights; 37 runner starts and 48 `claude -p` runs; end reasons of the 37: `no-ticket` 24, `end-time` 6, `done` 2,
  `failed-twice` 1, `cannot-wait` 1, no reason (runner exit 3) 3; 14 runs ended with exit 1, mostly the five-hour limit,
  each restarted by the runner (report §5.3; history A.5, D.8).
- Tickets per night (heuristic): 103 of 274 `R-NNN:` commits were committed between 00:00 and 08:00 local time
  (computed, `git log --date=format:%H`); the 44 night paragraphs of `state-log.md` name 0–8 tickets `done` each, about
  2–3 a runner start (heuristic, awk over the paragraphs).
- Night runs settled 6 decisions (D-191, D-211, D-225, D-226, D-276, D-277); the night lock (D-102) kept day sessions
  read-only while a night ran.

**Cost.**
- Week 48: night runs $84 of the main sessions' $457 in API terms (`evidence/cost-2026-w48.md`). `night.mjs` 543 lines and
  594 test lines, 6 commits. No background commands at night (D-026), so gates ran in the foreground against the 600 s
  Bash limit until D-212.
- 48 night questions, 3 never closed (report §5.5); stage 9 wrote none (history D.6).

**Missed.**
- R-056's night ended `failed-twice` on a gate cut twice at 600 s, the ticket left `blocked` (SL:4664–4677); R-266's
  `cannot-wait` (SL:12371); three runner exits with no reason; the night of 2026-12-04/05 is missing from
  `launcher.log` (report §5.3 **Gap**). Most nights ended `no-ticket`: the supply of `ready` tickets, not the night,
  set the output.

## 12. Course checks (`tools/course.mjs`, `evidence/course-*.md`)

**Caught / prevented.**
- Three checks by a fresh read-only sceptical subagent: `course-2026-12-11.md` (before gate 5.8), `course-5.8.md`,
  `course-5.9.md` (D-259 (1)).
- 2026-12-11 named drift of measure (161 of 200 changes `unmeasured`, projects paused), scope (code tripled; research
  grown by the sessions' own decisions; groups 8 tickets while `maxJobs` is 1) and intent (settlements confirmed in bulk,
  none overturned). Its effect: D-259 numbered the Vision V-1–V-9, made every open `ticket.md` name its `Vision:` line
  (checked by `check.mjs`) and added the `course:` count; D-260 then kept the course on all five questions (Q-168–Q-172,
  each (a)): research and groups finished, a1.0.0 on the green gate.
- `course-5.8.md` named the sessions' readings that bent gate-2 intents (D-261 (2), D-262 (3)/(7)); D-266 added M-15 and
  sent V-6's wording and A-069 to the owner.
- `course-5.9.md` §4.1 found that test knobs reach a security check (R-128, R-253, R-258 against G2): **A-119**, high,
  fixed before the tag by R-268 (D-285 (2)), overturning the sessions' readings in R-126 and R-253.

**Cost.** One subagent each plus D-250 sheets (Q-166 v3, Q-168 v4, Q-176 v3); 613 lines of evidence; `course.mjs` 175
lines and 187 test lines, 1 commit.

**Missed.** The first check came at stage 8 (2026-12-11), after 213 of 273 tickets existed; the scope and measure drift
it named was kept by the owner's choice (D-260), so it changed records more than the build.

## 13. Cold reads

**Caught / prevented.**
- Stage 4 (`evidence/plan-cold-read.md`, 2026-11-17): 35 and 22 remarks, all settled, two became questions Q4 and Q5.
- Close (`evidence/cold-read-5.9.md`, D-285 (1)): seven readers at `2341fba8`, **32 blocking and 53 minor**; examples: a
  483-line stale `PL:` block, wrong ticket counts in the cost table, `## Commands` forbidding the push of `main` that D-282
  (3) planned, no record of B.3's a0.3.0 part or B.4, a wrong rule in `## Terms` about which commit `path:line` points at.
- D-292: the cold read of the parts written after D-285 (1) gave six record corrections (D-291's "why", which files hold
  the replaced gate runs, how CI failures are counted, a `changes.md` Measurement that named a failed run).
- The review's own cold read: 36 remarks, all fixed (report PL header).
- D-296: 1 blocking and 10 minor; the blocking one: R-204's stated cause for staying unmeasured was wrong, and 9.2's
  method could not measure it at all.

**Cost.** Up to seven fresh `general-purpose` readers a read; two readers wrote scratch files against their brief
(`cold-read-5.9.md`, Method). Not separately measured; inventories and checks together are 7.4 % of the run (report
§5.7).

**Missed.** Only two cold reads of the plan in 34 days (stage 4 and the close; "the only earlier cold read", cold-read-5.9
§intro); every later read found errors written after the previous one, including in the review's own history (D-296 (2)
corrects times that `state-log.md` and the Q-197 sheet held).

## 14. Measurement (`## Measurement`, M-NN, `unmeasured`, same-task runs)

**Caught / prevented.**
- 15 metrics (`check.mjs`). `course:` line (run): "unmeasured 188 of 273 changes (S1 9/17, S2 11/19, S3 16/18, S4 20/22,
  S5 37/41, S6 23/29, S7 24/33, S8 31/32, S9 17/62)".
- Laptop metrics measured: M-01 (coordinator's fixed context −37.6 % like for like from a0.4.1, cue −78 % from
  rebuild-base), M-10 (gate ×20), M-13 (report §4.3, §4.4).
- Cost measurement changed the process: `cost-2026-12-04.md` led to D-220 (cost a day −37 %, a ticket −32 % from
  2026-12-01–04 to 12-05–09, `cost-2026-12-10.md`) and D-177 (reviewer at `high`).
- Same-task: the measurement caught its own evaluator: at step 4.8 E1 failed all three valid attempts (`f013-4`, `-7`,
  `-8`) on 8 hidden tests tied to the reference's choices, so D-159 recorded it as coupling, not a result.

**Cost.**
- B.2 (rebuild-base): four attempts, 2 valid, "passed 0 of 2; pass^2: no; void: 2" (`evidence/b2-same-task.md`). Step 4.8
  (a0.4.1): 10.5 h of a 17-hour window, two more attempts void at the weekly limit (D-160). `same-task.mjs` 965 lines and
  1,313 test lines, 6 commits; `rebuild-cost.mjs` 587 + 482.
- Each `unmeasured` entry names a seat step for later (9.1), so the cost moves past the rebuild.

**Missed.** The same-task method has only its "before" (report Verdict 6); M-03 and M-04 have no "before" (report §5.6);
M-08 (how often the owner is needed) is unmeasured (report Verdict 7). From D-160 (1) and D-260 (3) no stage waited for a
seat measurement.

## 15. Seat runbooks and `tools/seat-check.mjs`

**Caught / prevented.**
- 13 findings at deployments (A-101–A-110, A-115–A-117; §2). By the step each `audit.md` entry names (computed, grep):
  `seat-check` blocks found A-103 (block `egress`, high) and A-107 (block `coordinator`, 15–18 s to the context message);
  the runbook's manual steps found the rest (6.3: A-101, A-102; 6.6: A-104; 5.11: A-106; 7.7/7.11: A-108–A-110; 8.1:
  A-115, A-116).
- a1.0.1's window: the `reboot` block at step 21 gave 17 pass, 0 fail, 1 look (`plan.md` → `## State`).

**Cost.** `seat-check.mjs` is the largest rebuild tool: 3,734 lines and 4,011 test lines, 25 commits, seven
`evidence/seat-check-*` change folders (computed). 106 steps in `## Deployment`.

**Missed.**
- Many FAILs were the tool's own: "FAILs only of probes not set up, of no job running" (SL:8426), 5.12's and 5.14's FAILs
  fixed by `Tools:` commits (D-247 (1)), "its three 5.0 lines failed only because they had not run yet" (SL:10237), and
  the `githubMain` lines that fail since 9.6 narrowed the token (`## State`).
- A-111 (the doorbell's setup refuses root's Node as the seat holds it) was found by an implementer reading the code,
  not at the seat (D-248); A-123's environment dependence was found by CI.

## 16. Git safety (`tools/pre-push`, the deny list)

**Caught / prevented.**
- `pre-push` lets through only fast-forwards of `adrian-rebuild` to the one repository, plus a one-time move of `main`
  to a1.0.1's SHA (D-282 (3), D-286 (1), D-290). **No evidence found** of it refusing a session's push (grep for
  "pre-push: refused", "push was refused"); its presence decided D-192's "published history is not rewritten".
- Permission refusals: 31 `state-log.md` lines record one (computed, grep), all of the sessions' own slips (a stray
  `python3`, `rm`, a compound `grep | awk`, `git stash list`, `mkdir` in `input/`), "none worked around" (SL:4694–4697,
  SL:5145). The auto-mode classifier refused the main session's `tmux kill-session` of its own duplicate (SL:419) and
  `npm pack` into `input/vendor/` twice ("Undermining Oversight", SL:6728, SL:6771), after which the owner allowed the
  exact command.

**Cost.** The owner did by hand what the deny list forbids: he removed a stray untracked file (D-222 (1), Q-156), killed
the duplicate session (SL:419), added allow-list entries; HEAD-copy folders stayed in the gate's TMPDIR because `rm` is
denied (SL:3107). `test-pre-push.sh` and two `Tools:` changes of the hook for `main` (`evidence/main-release-push*`).

**Missed.** No evidence found of a dangerous action stopped: every refusal recorded was a slip. The R-130 partial commit
(§3) was a command-chain error no safety rule covers.

## 17. CI on GitHub's runner as a second gate

**Caught / prevented.**
- Before D-289 (2026-12-20) no push had ever started a run. The first run (`50631257302`) failed 518 of 4,651 tests
  with a green laptop gate: **A-123**, three causes, (1) 505 failures `ENGINE_UNSAFE` because the runner's Node is
  writable by group or others, (2) three assertions of Node 26's `EISDIR` text while `engines` allows Node 24, (3) three
  GitHub doctor tests on `EACCES` from a `stat` outside T-01's `checkRead`, a product defect (`audit.md` → A-123).
- **A-120** (CI's 20-minute limit under the gate's length) came earlier, from the D-250 check of Q-192.
- **A-124**: R-272's run (`50642560459`) failed 1 of 4,654: the fake engine's synchronous `mkfifo` in the engine's
  process group loses a TERM (D-291). The first green run was `50653915682`, 38 min 42 s (report §4.4, §5.6).
- The fixes became the PATCH a1.0.1 (R-272, R-273; D-290, D-291), so a1.0.0 was never deployed.

**Cost.** 6 runs of 18–39 minutes; four failed on A-123's causes, one on A-124 (D-292 (4)); the runs are recorded only
in `## State` and on GitHub (report §5.6 **Gap**).

**Missed.** It came on the last day; for 34 days the only gate was the laptop's, whose Node and file modes hid A-123.

---

## Overhead

- **Commits** at `6b3b102a` (computed, `git log --format=%s rebuild-base..HEAD`): 859, of which `State:` 364 (42.4 %),
  `R-NNN:` 274 (31.9 %), `D-NNN` 93 (10.8 %), `Stage N` 47, `Tools:` 42, `Gate N` 12, other 27. `State:` plus `D-` is
  457 (53.2 %) against 274 ticket commits, 1.67 record commits a ticket commit. Up to a1.0.1, 286 of 835 commits touched
  product paths (report §4.1).
- **Growth of the records** (computed, `git show <ref>:<file> | wc -c`):

  | Ref (date) | `plan.md` | its `## State` | `state-log.md` | `changes.md` |
  |---|---|---|---|---|
  | gate 4 `d209936b` (11-17) | 111,622 | – | – | 1,028 |
  | a0.1.1 (11-19) | 197,925 | 37,399 | – | 20,776 |
  | a0.2.0 (11-22) | 322,211 | | – | 52,510 |
  | a0.3.0 (11-25) | 484,171 | 205,291 | – | 91,418 |
  | a0.4.1 (11-30) | 770,737 | | – | 123,508 |
  | a0.5.3 (12-03) | 1,168,812 | 649,558 | – | 202,687 |
  | a0.6.1 (12-07, after D-220 (2)) | 605,219 | 4,597 | 763,708 | 243,298 |
  | a0.7.0 (12-09) | 656,292 | | 850,308 | 295,041 |
  | a0.8.0 (12-12) | 739,445 | | 1,033,781 | 352,473 |
  | a1.0.1 (12-20) | 796,708 | 8,389 | 1,332,575 | 442,482 |
  | `6b3b102a` (12-21) | 812,955 | 11,311 | 1,361,368 | 442,484 |

  `## Decisions` (with the gate-2 copy) grew from 62,586 B at a0.1.1 to 455,050 B; `## Tickets` from 25,124 B to
  192,543 B (computed).
- **Process text against product**: `adrian-rebuild/` holds 1,164 tracked files, +240,791 lines since rebuild-base
  (computed, `git diff --shortstat rebuild-base HEAD -- adrian-rebuild`): ticket folders 11.0 MB, `evidence/` 6.0 MB,
  `state-log.md` 1.36 MB, `plan.md` 0.81 MB, `changes.md` 0.44 MB, `audit.md` 0.35 MB, `tools/` 0.96 MB (21,757 lines with
  tests). The product diff to a1.0.1 is +193,556 / −33,109 lines; `src/` is 3.3 MB and `test/` 5.1 MB at a1.0.1 (report
  §4.1).
- **Tokens** (report §5.7): 2,420.8 M token-equivalents from 2026-11-20 (none recorded before); implementer 54.5 %, main
  sessions 24.9 %, reviewer 11.1 %, inventories and checks 7.4 %, rest 2.1 %; stages 2–9 2,414.8 M for 256 tickets,
  ≈ 9.4 M a ticket, falling from 16.7 M (stage 3) to 6.6–6.9 M (stages 7, 9). In API terms week 48 cost $1,836 for 34
  tickets, ≈ $54 and ≈ 5 % of a weekly limit a ticket; the whole run is ≈ 7 weekly limits in 30 days (an estimate,
  report §5.7).
- **Hours**: not given by the report; calendar days by stage are in §2. **Gap**: the owner's time.

## Strongest and weakest evidence

**Best evidence of paying for itself** (a recorded catch that changed the product or a release, at a cost on record):
1. **Seat deployments per stage** (§2, §15): 13 findings, 7 PATCH tags, problems no laptop test could show (egress past
   systemd-resolved, login expiry, a hook that blocked every review).
2. **CI as a second gate** (§17): cheapest per catch; one run found 518 failures and a product defect behind a green laptop
   gate. Its weakness is only that it came last.
3. **The reviewer** (§7): 55 FAIL verdicts in 47 tickets and blocking defects with code (a root `chown` through a planted
   symlink); halving its effort (D-177) showed no loss. Against it: 11.1 % of the run, 103 of 150 extra rounds without a
   FAIL, and A-113, A-119 and the flaky tests passed it.
4. **The gate under D-029** (§6): 11 findings, A-087 (high) and A-098 (critical) among them; but 7 of 11 were harness
   flakiness, and its time grew ×20.
5. **Independent checks of decision sheets and the course check of gate 5.9** (§8, §12): they overturned recommendations
   (Q-173), found A-120 and A-119 (high) after reviews had passed the code.
6. **Cold reads** (§13): 32 blocking remarks at the close, but on the records, not the product.

**Weakest evidence** (cost on record, no recorded catch, or the catch came from elsewhere):
1. **`fails-before.mjs`** (§5): no recorded case of the tool catching a test that tested nothing; the reviewers found 20.
2. **`review-guard.mjs compare --git`** (§7): 13 voided runs, all false positives from the main session's own edits; no
   implementer write outside scope on record.
3. **One commit per ticket with a `--grep` rollback** (§3): the rollback was never used; the one slip (R-130) became an
   exception in the tool.
4. **`pre-push` and the deny list** (§16): no dangerous action stopped on record; every refusal was a slip, and the owner
   did the denied work by hand.
5. **Measurement and same-task runs** (§14): 188 of 273 changes `unmeasured`, the same-task method has only a "before" of
   0 of 2 and an evaluator that was coupled to the reference; its value is deferred to seat step 9.1.
6. **`decision-guard.mjs`** (§8): two refusals on record; D-250 shows that it proves a form and was bypassed in substance.
7. **Handover and file-based state** (§1): no work lost and no duplicate session after D-047, but no measured benefit
   either; ≈ 2 % of a session a handover, 42 % of commits `State:`, and a state log one fifth repeated text.
