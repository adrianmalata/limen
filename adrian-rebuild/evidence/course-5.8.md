<!-- PL: Kontrola kursu bramki 5.8 (D-259 (1), (3), z poprawką D-260): wynik świeżego, sceptycznego oceniającego tylko do
odczytu wobec `## Vision`, priorytetów promptu, decyzji bramki 2 i 32 ticketów etapu 8 przy `675a35f9`. Werdykt: do
zamknięcia zostały dwa znaleziska `fix` (A-050, A-084), oba w R-081, który czeka na R-219 (L); V-1–V-5 i V-7 są bliżej
w kodzie, ale bez dowodu na seacie; V-6 jest dalej co do litery; V-9 jest dalej w pomiarze, z decyzji Adriana (D-260 (3)).
Plik nazywa pięć odczytów bramki 2 przez sesje (w tym D-261 (2) i D-262 (3)/(7)) i trzy pytania biznesowe; sesja
po dwóch niezależnych sprawdzeniach arkusza (`.night/sheets/Q-176.md`) wszystkie trzy idą do Adriana w jego wersji 3
(D-266 (1)). -->

# Course check, gate 5.8 (2026-12-12, stage 8, HEAD `675a35f9`)

Run by a fresh, read-only `Explore` subagent of `limen-rebuild-113`; its reply is saved here unchanged below this
note. The main session's dispositions (D-266): Q1 (R-219), Q2 (V-6) and Q3 (A-069) go to Adrian in version 3 of the sheet
`.night/sheets/Q-176.md`, after two independent checks of D-250 (4) (b); §6 item 1 becomes M-15 and item 9 the record
fixes of the commit `Stage 8: close`.

## Summary

- **Distance to the close:** 102 of 104 `fix` findings are closed. The two left, A-050 and A-084, both belong to R-081,
  and R-081 waits behind R-219, an L ticket added in stage 8.
- **Vision:** V-1–V-5 and V-7 are closer in the code, but nothing of stage 8 has run on the seat. V-6 is further from its
  wording. V-9 is further on measurement because Adrian decided so (D-260 (3)). V-8 is closer on the switches, while the
  code grew for modules that stay off.
- **Gate-2 intent bent:** D-261 (2) changes the word "filed" but keeps the intent. D-262 (3)/(7) do not match V-6's
  wording. Three more readings were not named as gate-2 bends by the sessions that made them.
- **Business questions:** three, for Adrian's file of decisions.

Method: decisions D-259 (1) and (3), as amended by D-260 (4). I read the files cold, read-only, and checked the claims
against the code at HEAD. Commands I ran:
- `node adrian-rebuild/tools/check.mjs`: exit 0, "0 errors", and the `course:` line is exactly the one in the request.
  Its git calls only read.
- `git log`, `git diff` and `git show` over `a0.7.0..HEAD`, plus grep.

Not run: `context-size.mjs`, because it builds temporary projects. Evidence labels:
- **proven**: I ran it or read it.
- **observed**: read in a record that I did not re-derive myself.
- **guessed**: an inference only.

## 1. Distance to the close

**The course line.** `check.mjs` at HEAD reproduces it exactly (proven).
- The audit holds "fix 103, rejected / fix 1", which is 104 findings counted as `fix`. Of these, 102 are closed,
  A-113 (R-217) and A-114 (R-218) among them.
- Two are open, A-050 and A-084. Both are cited only by R-081, which is `planned` (proven: rows of `## Tickets`).

**What the last two findings wait for.** R-081 depends on R-080, R-082–R-086 and R-219. R-085 and R-086 also depend on
R-219 (proven: rows).
- R-219 is the work-time estimate with its learning, plus the group start's threshold.
- It is size L, comes from D-263 and sits in stage 9.
- So the last two `fix` findings and the final help and budgets queue behind an L ticket. That ticket was added in
  stage 8, for a module that D-265 (2) keeps off.
- Stage 9 holds 8 tickets: 3 L (R-081, R-082, R-219), 4 M (R-083, R-084, R-085, R-146) and 1 S (R-086) (proven).

**Unmeasured entries.** Stage 8 has 31 of 32 entries `unmeasured`; the total is 171 of 211 (proven, `changes.md`).
- The one entry marked `measured` is R-217, and it covers the parser only.
- Its own record says so: "Whether a real group's or judge's result holds the lines depends on R-077's and R-078's
  texts" (`R-217-synthesis-needs-a-line/outcome.md:133-134`, proven).

**Source kinds, stage 8: 21 / 8 / 1 / 2.** I recomputed this from the rows (proven).
- The 8 "finding" tickets cite findings raised during the rebuild: A-107–A-111 from a0.7.0's deployment, A-112 (a
  flaky test), A-113 and A-114 (from the text inventories).
- The 2 "decision" tickets are R-195 (D-247) and R-213 (D-258).
- Caveat: a ticket counts as "gate" when any one of its sources is a gate item. R-219 counts as "gate" through G1.2,
  although its scope comes from D-263 and D-204 (proven: `course.mjs` `sourcesPart`).

**Size.**
- Gate tests grew from 3,640 (R-192) to 4,174 (R-077) (proven, `changes.md`).
- `.ts` lines in `src/`, `hook/` and `seat/` grew from 71,083 at a0.7.0 to 79,750 at HEAD: +8,667, +12 % (proven).
  By file name:
  - `research`: +4,201 net
  - `group`: +691
  - `picture`: +358
  - `quality`: +133
  - other files: +3,305
- `test/`: +13,833 / −1,325 lines.
- `plan.md`: 5,914 → 6,580 lines (proven).

**Seat.** Stage 8 has not run on the seat.
- The projects are paused until a1.0.0 (D-113, D-247 (2)).
- M-01 and M-10 for a0.8.0 are not recorded yet: `evidence/` has no `context-size-a0.8.0.md` (proven). That is step 2
  of closing a stage, which comes after this check.

## 2. Vision sentences over stage 8

| Sentence | Verdict | Evidence (proven unless marked) |
|---|---|---|
| V-1 code decides, prose judges | closer | **Code now decides:**<br>• A synthesis with no divergence line is "no synthesis" (`src/job/synthesis.ts:4-8`, R-217).<br>• The judge is handed only after both researchers' runs are collected `done` with their indexes (`seat/research-account.ts:514-523`, R-214).<br>• Filing is code (`src/runtime/research-step.ts:7-9`). A `resolved` line with no proven citation counts as open (`src/job/filing.ts:527-557`), which `templates/judge.md` states correctly.<br>• Tools by role (`src/runtime/roles.ts:54`, R-218).<br>• Land refuses a group member by its record (`src/job/landing.ts:251`, R-203).<br>• The quality wake's header is computed (`src/project/project-wake.ts:637-644`).<br>**Gaps:**<br>• A group starts on the coordinator's judgment until R-219's threshold (`templates/modules/group/manual.md:2`).<br>• A quality pass starts only when the coordinator obeys the wake's command (`project-wake.ts:644`). |
| V-2 one coordinator, asked only for decisions | closer in code, unmeasured | • One wake per group (R-206) and per research question, carrying counts only (R-215).<br>• "queue research without asking" (`templates/modules/research/manual.md:2`).<br>• A group starts without asking the owner (D-263 (1)).<br>• M-08 has never run on the seat. |
| V-3 no work lost, failures typed, resume or alert | closer in code, unproven | • Login alert (`seat/alerts.ts:20-21`, `:110`, R-192).<br>• Research quota re-queue, then `quota-exhausted` (`research-step.ts:12-13`, R-216).<br>• No filing ends `not filed` (R-202, R-198).<br>• A steer reaches a held team job (R-213).<br>• A report is no longer lost to `finish` (R-218).<br>• Residual (observed): a filing that fails every minute stays `pending` and holds its slot. Only `limen status` shows it (`src/project/summary.ts:255-257`); the research alerts are `research-failed` and `research-no-reset` only (`seat/alerts.ts:298-312`). |
| V-4 land on code-checked conditions, owner channel | closer | • The group's land job passes checks and review like any job (R-205).<br>• `file-research` covers exactly three files (`src/project/coverage-rule.ts:102-147`).<br>• `MAP_SOURCE_*` at land (`src/spec/ticket-check.ts:172-173`).<br>• No real land on the seat since D-113 (unchanged). |
| V-5 allow-listed environment, no write credential, job text as data | closer, one exception | **Closer:**<br>• Research environment allow-list (`src/config.ts:640`) and `ProtectHome=yes` (`seat/units.ts:328`, `:386`).<br>• Secret scanner (R-200); JSON batches (R-204); report fences (R-214); computed wakes (R-215).<br>• R-206 removed the lead's batches, which arrived as user-role custom messages (a0.7.0 `hook/group-peer.ts:75-77`).<br>**Exception:** R-207 hands team jobs their batches as a hidden custom message (`hook/group-peer.ts:174-175`), which reaches the model as `user` (E-11). See §4.3 (b). |
| V-6 one frozen context message, token budget | further (in wording) | **Further:**<br>• Research runs have no context message and no cue (`src/runtime/hook-set.ts:42-44`).<br>• The synthesis rule is appended to the judge's task and to the final round's continuation (`src/runtime/context-message.ts:242-256`, `src/job/group-rounds.ts:208`).<br>• Team-only facts moved into turn messages (D-262 (7)).<br>• No budget test covers a member's packet or a round's continuation (grep of the group tests, proven).<br>**Unchanged:**<br>• The turn cue: no diff in `hook/communication.ts` since a0.7.0.<br>• The context-message budgets: coordinator 8,156, worker 2,804, reviewer 2,202, quality 1,551, team 1,546 (`test/runtime/context-message.test.ts:638-644`).<br>**Smaller:** the research fixed parts, 302 / 551 tokens (`test/research/engine-run.test.ts:502`), against ≈1,467 / ≈1,450 at a0.7.0 (`evidence/context-size-a0.7.0.md`). |
| V-7 one CLI registry | closer | • `research submit` (R-200) and `group land` (R-205) are registry commands.<br>• Old forms exit 2 with their `next`: `group wait` (R-207), `group start --team` (R-208), `spawn researcher\|judge` (R-215).<br>• `spawn quality` replaces G1.13's `limen quality` (Adrian, Q-160).<br>• The old-names table keeps growing until R-085 (observed). |
| V-8 modules off, unused cut | closer on switches; growth accepted | • A module is off unless the published copy's limits file switches it on (`src/project/modules.ts:4-6`).<br>• Cuts: the lead hook, its timer, the Herdr prompt and `coordinator-wake.ts` (R-206); `group wait` (R-207); Picture's HTML (R-080).<br>• Against that: +8.7k code lines, mostly for research and groups, which stay off (D-265 (2)). Adrian accepted this (D-260 (1), (2)). |
| V-9 ticket discipline, measured on the seat | discipline unchanged; measurement further by decision | • 32 ticket commits for 32 tickets. Every other commit of stage 8 touches only `adrian-rebuild/` (proven).<br>• Every entry has `fails-before` except R-193, which is docs only.<br>• Every review ended PASS: 13 tickets needed two or three rounds, and R-077 had a FAIL in round 1.<br>• 31 of 32 entries `unmeasured`; no model claim measured. D-260 (3) moves the measurements to 9.1. |

## 3. Vision lines of the stage-8 tickets

Only 10 of 32 tickets have a `Vision:` line: R-077, R-078, R-202, R-211 and R-213–R-218 (proven).
- The other 22 were `done` before D-259 (1). That rule, and `course.mjs`'s `checkVisionLines`, apply only to tickets
  that are not done, so check.mjs reports no error.
- None of the 10 lines is an outright mismatch. Doubtful lines:
  - **R-077 `V-1` and R-078 `V-1`.** They do serve V-1, since the texts now say what the code does. But both move
    standing text out of the context message (D-262 (3), (7)), which strains V-6. The line has no way to show that
    (observed). The cheapest correction is to allow `Vision: V-1; strains V-6 (D-262)`.
  - **R-213 `V-2, V-3`.** V-2 fits: the coordinator drives a held team job with a steer that now arrives. V-3 holds only
    if a lost steer counts as lost work (observed).
  - **R-211 `V-1, V-3`.** V-1 fits. V-3 rests only on a missing `sources.json` restarting an interrupted fetch: a thin
    "restart → resume" (observed).
- The rest fit as written:
  - R-202: V-1, V-3 (it also serves V-4 through the coverage rule).
  - R-214: V-1.
  - R-215: V-2, V-7.
  - R-216: V-3.
  - R-217: V-1.
  - R-218: V-3.

## 4. Session decisions that bent a gate-2 intent

**Settled by sessions in D-247–D-265:** D-248, D-249, D-251, D-252, D-254, D-255, D-256, D-258, D-261, D-262 and D-264.
D-263 (3)–(6) and D-265 (3) were settled from Adrian's words. About 200 more items sit in the tickets' `## Decisions`.
None of these is bulk-confirmed yet; D-246 (2) confirmed stage 7's (proven).

### 4.1 D-261 (2): gate 2 §6's "once both reports are filed", read as "accepted into the results directory"

**Facts (proven):**
- In gate 2's vocabulary, "filed" means a Limen commit on `main`: A-035 for reviews, A-046 "Limen itself files
  `report-<n>.md` and `judgment.md`".
- The research account cannot see the project ("its unit hides every home", `src/runtime/research-step.ts:3`). B2c
  allows it "no access to the repos".
- The judge starts once runs 1 and 2 are collected `done` with their indexes (`seat/research-account.ts:514-523`).
- The judgment is filed only "once both reports are filed and run 3 is collected" (`research-step.ts:7-9`).
- The judge reads the collected final message of each report. The filed report is the same message under Limen's header
  (`src/job/filing.ts:523-526`, `:547`).

**Judgment: the word is bent, the intent is kept.** The judge still starts automatically, with no approval, and only
after both reports exist. `spec/` never holds a judgment without its reports.
- Waiting for the commit on `main` would need a signal from the agents' account back to the research account. That
  reverses B2c's one-way flow, which A-004's own phrase avoids: "its result is accepted from a results directory as
  data".
- The judge does not see the filed header's `proven`/`guessed` line for each citation. The code re-checks the
  judgment's citations against both runs' sources anyway (`filing.ts:527`), so nothing is lost.
- Residual: a report that never files leaves the judgment `pending`, holding its slot, with no alert (see V-3 in §2).
- Correction: leave it, with this reason, in the gate's D-NNN. Optional: an alert when a filing stays `pending` past a
  bound (see §6).

### 4.2 D-262 (3) and (7): `templates/synthesis.md` in the judge's task and the final round's continuation; V-6

**Facts (proven):**
- V-6 says every instruction Limen needs a model to read arrives in one frozen context message per session, within a
  token budget per role, next to a turn cue of variable parts only.
- The rule is about 1,021 bytes, ≈255 tokens of fixed text. It is appended:
  - to the judge's task after the preamble (`src/research/engine-run.ts:309`, `:406-407`);
  - to the group's final-round continuation (`src/job/group-rounds.ts:208`).
- A research run loads only `steering` and `rate-limit` (`src/runtime/hook-set.ts:42-44`), so it gets no context
  message and no cue.
- The team role's context message is held at its budget: 1,546, with no headroom.
- D-262 (7) and Q-173's W9 moved team-only facts into the round lines in code and into `## Round: final`. The stated
  reason is T-09: "a sentence over the budget enters only when another one leaves".
- D-262 (7) calls that budget "1 546 bytes"; the test's unit is ≈tokens.
- No test bounds a member's packet: the group contract, about 2,183 bytes. No test bounds a round's continuation either.
  The research tasks do have a budget (`test/research/engine-run.test.ts:502`).

**Judgment: not consistent with V-6's wording. Consistent with its cost purpose.**
- What holds:
  - The context message stays byte-identical, so the cache prefix is unchanged.
  - The cue keeps only variable parts.
  - The rule exists in one copy (A-085), as T-35 asks.
  - Roles that write no synthesis pay no tokens for it.
- What is lost:
  - Fixed text now has three homes: the context message, the task, and a later turn message.
  - Two of those homes have no budget for groups. T-09's budget can be escaped by moving a sentence instead of dropping
    one, which W9 did (observed).
  - It also sits uneasily with A-040's "no load-on-demand mechanism" for a module's text. A-040 was written for the
    coordinator's manual, not for a writer's text (observed).
- Cheapest corrections:
  - **Measure:** R-086 bounds the fixed parts of a member's packet and of the final continuation, as `TASK_BUDGETS` does
    for research.
  - **Goal:** Adrian rewords V-6, or keeps it literal (Q2).

### 4.3 Bends that the sessions did not name

**(a) Research runs get no context message.** Set by D-255 (2) B9 (b) and kept by D-262 (4) (proven,
`hook-set.ts:42-44`).
- A-086 sends a context message "per role", A-038 gives the agent register to "every role", and A-043 adds the
  capability frame.
- The researcher and the judge get none of these. A-086's intent, that the instructions reach the model, holds through
  the task, which is budgeted at 302 / 551 tokens. The wording does not hold.

**(b) R-207 (D-254 (3)): team batches go out as a user-role message.** At a run's end, the batch goes to a team job as a
hidden custom message (`hook/group-peer.ts:174-175`), which reaches the model as `user` (E-11).
- A batch holds worker results and other teams' findings, all text written by models.
- A-069: "A peer batch is structured data … the tool-result channel stays." Gate 2 §1 says only tool results carry a
  role other than `user`.
- D-042 (Adrian) asked that a team get its workers' results without `group wait`. The session chose a user-role channel
  over a tool result to do that.
- The JSON form (R-204) is kept. "Data, not instructions" for teams is now prose in `templates/group-member.md`. This is
  an intent bend with limited damage: a team cannot land or publish (proven).

**(c) D-251 (2): the `researcher` route may be a list of two.** It departs from A-030's one route per role. The decision
names the departure itself and draws its source from AU-118. The intent, routes only from the owner file, is kept
(observed).

**Checked and found not bent:**
- D-252: no model keeper. It follows §6 "serves only data from records".
- R-079 settlement 2: the trigger is a sweep step, which satisfies G1.13 "by code".
- R-206: the lead is the registered coordinator, as A-080 and A-082 require.
- D-251 (10): a question holds a slot, as A-014 says.
- D-265 (3): a basic trial outside the projects, from Adrian's own words.

## 5. Stage-8 work that serves no Vision sentence

I matched the 22 tickets with no line myself.
- All have a sentence except R-194 and R-195; R-196 is doubtful (observed):
  - R-194 cuts the hooks' load time (A-107, M-14). Start time is in no sentence: V-6 is about tokens.
  - R-195's report lines of `limen migrate` are a deployment convenience.
  - R-196 (the log form of a failed check) touches V-3 only weakly.
- Decided in stage 8 for stage 9:
  - R-219's learning correction serves no sentence; its group threshold serves V-1 weakly.
  - R-146 (`limen forecast`) still serves none, as the check of 12-11 found.
- The rebuild's own process: 32 `State:`, 7 `Tools:` and 5 `D-NNN:` commits in stage 8, and `plan.md` +666 lines
  (proven). It serves the rebuild, not Limen.

## 6. Drift cases by D-259 (3)'s playbook (as amended by D-260 (3))

1. **Measure (proven).** No metric covers whether real writers produce a synthesis.
   - R-077, R-078 and R-217 point to M-11. But a "no synthesis" judgment ends `done` with `{open: null}` (R-217), so it
     is no failure kind and M-11 misses it.
   - Cheapest correction: one new M-NN, the share of group final results and research judgments that read as a
     synthesis, from the run and question records.
   - First data at D-265's 8.1/8.2, then 9.1. No stage waits for it.
2. **Measure (proven).** 31 of 32 stage-8 entries are unmeasured, and every model or seat claim is deferred to 8.1–8.5
   and 9.1. D-260 (3) accepts this; no correction beyond item 1.
3. **Intent (proven).** R-207's user-role channel to teams (§4.3 b). Goes to Adrian as Q3. While groups are off, it is
   harmless.
4. **Intent and goal (proven).** D-262 (3)/(7) and D-255 B9 (b) against V-6 (§4.2, §4.3 a).
   - Cheapest correction now: R-086's budget test covers the fixed parts of the member packet and the final
     continuation.
   - The wording of V-6 goes to Adrian as Q2.
5. **Intent, wording only (proven).** D-261 (2) (§4.1). Leave it, with its reason, in the gate's decision. Optional
   fix: an alert for a filing left `pending` more than N sweeps, since it holds a job slot.
6. **Intent, wording only (observed).** D-251 (2) against A-030. Leave it, with AU-118 as the reason.
7. **Scope (proven).** R-219 (L) sits in front of R-081, R-085 and R-086 and therefore of the close.
   - Groups stay off (D-265 (2)).
   - With no history the correction is 1 at a1.0.0 (D-263 (5)).
   - The playbook says: Adrian's deferral with a reason, or a cut, before more work. Goes to Adrian as Q1.
8. **Scope (proven).** +8.7k lines of code for modules that are off. Adrian accepted it (D-260 (1), (2)), so it stays,
   with that reason. No action.
9. **Record fixes (proven), for the commit `Stage 8: close`:**
   - `## Deployment` 8.1 and 8.2 still say "only when switched on" and "a trial group of two teams", against D-265 (3)'s
     basic scope.
   - D-262 (7) says "bytes" where the unit is ≈tokens.
   - D-262 (6) says "15 / 17 / 0", while `## Stages` and the rows say 14 / 18 / 0 (R-077 is M).

No drift of the goal itself, apart from V-6's wording (Q2).

## 7. Questions for Adrian (for a sheet in the D-250 form)

**Q1. R-219 before a1.0.0?**
- D-263 put R-219 (estimate, learning, group threshold; L) in stage 9, ahead of R-081, R-085 and R-086. After that,
  D-265 kept groups off, and the learning has no history until the projects run after a1.0.0.
- Options:
  - (a) Keep R-219 whole, as D-263 decided.
  - (b) Keep only the estimate with its basis, and record estimate against actual time at each land, so history starts
    with the projects. The learning correction and the threshold go to the v1.x candidates file (T-17).
  - (c) Move R-219 whole to v1.x and drop it from R-081's, R-085's and R-086's dependencies.
  - (d) Leave it, with a reason.
- Why only he can answer: it weighs his "zamknąć usprawnienie … i potem pracować na projektach" (D-260) against his wish
  for a learned estimate (D-263). Both are his values, and D-265 came after D-263.
- A full answer: the letter, and for (b) or (c), whether the dependency edges from R-081, R-085 and R-086 go.

**Q2. Which V-6 does he hold?**
- Options:
  - (a) Reword V-6 so that fixed text may also sit in the task of a session that has no context message, and in the
    message that asks for a synthesis, each part with a token budget. R-086 adds those budgets.
  - (b) Keep V-6 literal. A fix ticket moves the rule and the team-only facts back into the writers' context messages,
    and raises the team budget by a recorded decision.
  - (c) Leave it, with a reason: cost and cache hold, and the modules are off.
- Why only he can answer: V-6 is his goal text (D-259 (3): goals are revised only by him). The sources conflict:
  A-086's one message per role against A-085's one copy and T-09's cost.
- A full answer: the letter, and for (a), whether the researcher and the judge should also get the capability frame and
  the agent register in their task (about +150–500 tokens, guessed).

**Q3. A-069 for team jobs?**
- Since R-207, worker results and other teams' findings reach a team job as a user-role message, not as a tool result.
- Options:
  - (a) Accept the risk, with a reason: teams cannot land or publish, and checks and review gate the result.
  - (b) A fix ticket: at the end of a run, a team gets only a computed pointer, the number of waiting results. It reads
    the batch with a command, as a tool result. That keeps A-069 and still needs no `group wait` (D-042).
  - (c) Decide this before groups are switched on.
- Why only he can answer: accepting a risk against a gate-2 item is his call (D-183 (b), D-186). D-042 and A-069 are
  both his decisions and pull against each other here.
- A full answer: the letter; for (a), the reason in his words; for (b), whether it lands before a1.0.0 or before groups
  go on.

## To verify

- D-262 (3)'s claim that the reviewer's, quality's and team's budgets keep 1–6 tokens of headroom. Not run, because
  `context-size.mjs` writes temporary projects.
- Every sentence of `templates/group-member.md`, `team.md` and `modules/group/manual.md` against the code. I spot-checked
  only the research manual and the judge's text against `filing.ts`.
- Whether `bin/limen-group-fixture.mjs` makes the two teams that `## Deployment` 8.1 names. D-265 (3) says the fixture
  decides.
- Whether a research filing that is `pending` has any upper bound in practice (e.g. FILING_NAME_TAKEN, R-202
  Decision 2). I read the comments, not a test.
