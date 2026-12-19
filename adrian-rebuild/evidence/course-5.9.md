<!-- PL: Kontrola kursu bramki 5.9 (D-259 (1), (3), z poprawką D-260 (4)): wynik świeżego, sceptycznego oceniającego tylko do
odczytu wobec `## Vision`, priorytetów i warunków zamknięcia promptu, decyzji bramki 2 i 56 ticketów etapu 9 przy
`2a5a675d`. Werdykt: wszystkie 267 ticketów `done`, znaleziska `fix` 108 zamknięte i 0 otwartych; do zamknięcia
przebudowy brakuje tagu a1.0.0, czytania na zimno `plan.md` i `changes.md` oraz rozstrzygnięcia otwartych uwag. Plik
nazywa ryzyko kolejności (wycofanie skryptem a1.0.0 przed przesunięciem `main`) i trzy pytania biznesowe dla Adriana. -->

# Course check, gate 5.9 (2026-12-19, stage 9, HEAD `2a5a675d`)

Run by a fresh, read-only `Explore` subagent of `limen-rebuild-130` (stopped once by the weekly limit and resumed with
`SendMessage`); its reply is saved here unchanged below this note. The main session's dispositions follow at gate 5.9,
as a decision with the next free number, after Adrian's answers to the questions of §6.

**Method.** I followed D-259 (1) and (3), as amended by D-260 (4). I read the files cold and read-only, then checked their claims against the code at HEAD.

Commands I ran:
- `node adrian-rebuild/tools/check.mjs`, twice: exit 0, "0 errors". Its `course:` line is exactly the one in the request.
- `git log`, `git diff`, `git show`, `git ls-tree` and `git merge-base` over `a0.8.0..HEAD`, plus `grep`, `sed` and `awk`.

Not run, because they write temporary projects:
- the gate;
- `fails-before.mjs`;
- `context-size.mjs`.

`git status` after my work shows the same two untracked evidence files as before, so I changed nothing.

Labels:
- **proven**: I ran it or read it in the code or the files at HEAD.
- **observed**: read in a record (a changes entry, `outcome.md`, `## State`, an evidence file) that I did not re-derive.
- **guessed**: my inference.

## 1. Summary

**Distance to the close**
- All 267 tickets are `done` (proven, `## Tickets` status column).
- The `fix` findings are 108 closed, 0 open (proven, the course line).
- `check.mjs` exits 0 (proven).

**Still missing for the rebuild prompt's Etap 6 (details in §5):**
- The tag `a1.0.0`, with a green gate on that commit.
- The cold read of `plan.md` and `changes.md` by a fresh subagent, with no open remarks left.
- A disposition of the open remarks that exist now:
  - the night settlements listed to Adrian on 2026-12-18, still unanswered (observed, `## State` → Next 0);
  - stage 9's session decisions, none of them bulk-confirmed (observed);
  - about 44 Open-point bullets in 13 stage-9 `outcome.md` files (observed; I did not check each one's disposition).

**Vision**
- Closer in code: V-1, V-3, V-5, V-6, V-7.
- Unchanged: V-2 and V-4.
- V-8: unchanged on balance. There are cuts, but also +6,879 lines of code and a new command, `limen forecast`, that is not behind a module switch.
- V-9: ticket discipline held, at 56 commits for 56 tickets. Measurement has made no progress: none of stage 9 has run on the seat.

**Scope**
- Stage 9 grew from 8 tickets at gate 5.8 to 56 (proven: course-5.8 §1 and the rows). Almost all of the growth came from session splits of debt work: D-269, D-270, D-275–D-278, D-280, D-281, and D-282, which was Adrian's.
- 44 of the 56 tickets have taste sources (proven, the course line "S9 6/4/44/2").

**Vision lines**
- Of 56 lines, 24 fit, 16 are weak and 16 do not fit their ticket (§3).
- The mismatches are mostly test placement, renames, docs and the release branch. They serve taste rules or Etap 6, not a Vision sentence.

**Gate-2 intent**
- No stage-9 session decision openly bends a gate-2 intent.
- One extension stretches one (§4.1): test-mode knobs now reach two more checks, the GitHub doctor (R-253) and Limen's own time limits (R-258). A caller's own `LIMEN_TEST_MODE=1` already relaxed the root-owned checks before stage 9.
- Two process readings weaken code-held guarantees of the rebuild itself: D-276 (4) and D-271.

**Cost signals**
- The gate takes 1,705.7 s at HEAD, against 1,437.5 s at a0.8.0 (+19 %) and 77.1 s at a0.1.0 (observed, `evidence/gate-time-*.md`; the a1.0.0 file is untracked).
- Code in `src/`, `hook/`, `seat/` and `bin/` went from 79,874 to 86,753 lines (+8.6 %).
- `test/` went from 93,230 to 106,548 lines (+14.3 %) (proven, my count of `.ts` and `.mjs` lines).

**A sequencing risk at the close (§5, condition 7).**
- a1.0.0's `seat/deploy.ts` takes only commits of `origin/main`, and `origin/main` (locally `3b5edd7c`) does not hold a0.8.0.
- So until `main` is fast-forwarded, a rollback from a1.0.0 to a0.8.0 by step 0.7 would be refused with `NOT_ON_BRANCH` (proven on the local refs; guessed for the seat).

**Three questions for Adrian (§6).**

## 2. Vision sentences since gate 5.8

| Sentence | Verdict | Evidence |
|---|---|---|
| V-1 code decides, prose judges | **closer** | **Code now holds more of the rules:**<br>• `UNTYPED` is gone: a Node system error ends `SYSTEM_FAILED` and any other value `INTERNAL` (proven: no `UNTYPED` in `src/outcome.ts`; R-082).<br>• `JSON.parse` is allowed only in `src/boundary.ts`, held by a test (proven, `test/structure.test.ts:250`).<br>• Every change command goes through the runner (`OUTSIDE_RUNNER` 4→0, R-230; observed).<br>• The handler scan is at zero, with a final exception list (R-251, R-255; observed).<br>• Fifteen doc sections are generated from code constants, with staleness tests (proven, `src/doc-sections.ts:261-276`).<br>• An estimate's basis is checked at its first commit (`ticket.estimate-basis`, R-219; observed).<br>**Unchanged gaps, by Adrian's choice:**<br>• A group still starts on the coordinator's judgment, because D-267 (2) rejected `groupMinEstimate`.<br>• The quality pass still depends on the coordinator obeying the wake (not re-checked; observed in course-5.8). |
| V-2 one coordinator, asked only for decisions | **unchanged** | • Role texts barely changed: `templates/manual.md` has one pointer line; `templates/worker.md` cut two sentences (proven, `git diff a0.8.0 HEAD -- templates`).<br>• R-146 (`forecast`) and R-219 give the coordinator data to answer "when?" without asking the owner (observed).<br>• M-05 and M-08 have not run since 4.8 (observed).<br>• The three night permissions asked in stage 9 (Q-183, Q-185, Q-191) belong to the rebuild's own D-024, not to Limen. |
| V-3 no work lost, failures typed, resume or alert | **closer in code, unproven on the seat** | **Closer:**<br>• A provider with no login now ends `launch`, naming the provider (proven, `src/runtime/engine-login.ts:1-19`; R-223).<br>• `limen show` of a landed job shows its change from the record (proven, `src/job/listing.ts:238-239`; R-224).<br>• A damaged record names one safe step and never moves the folder (R-237; observed).<br>• Named failures across the hooks, the wrapper, the queue, seat tools, GitHub, research and the runtime (R-234–R-238, R-249–R-251; observed).<br>• The hook's shutdown waits for its running sweep (proven, `hook/wake.ts:409`, `:774-798`; R-252).<br>**Residual:** a research filing left `pending` still has no alert. `seat/alerts.ts` has only `research-failed` and `research-no-reset` (proven). D-266 (4)'s signal did not appear at 8.2 (observed, `state-log.md:10217`).<br>**Risk:** R-258 and R-264–R-266 rewired the job's time limit, the 80 % steer, the stall window, the TERM grace and a Check's limit onto `src/clock.ts`. They are proven only on the fake engine; no step 9.0–9.5 exercises a time limit on the seat (proven that the steps name none; the risk is guessed). |
| V-4 land on code-checked conditions; owner channel publishes | **unchanged in mechanism; failures named more precisely** | • `branchTip` now tells a missing branch from a failed read (R-255).<br>• `CHECKOUT_BEHIND` names the target, and `RUN_NOT_PASSED` names the step (R-085) (observed).<br>• `seat/owner-channel.ts` was reworked for typed failures: +504/−283 lines, tested only on the laptop (proven, `git diff --numstat`).<br>• There has been no real land on the seat since D-113 (observed). |
| V-5 allow-listed environment, no write credential, root-owned code, text as data | **closer, with a caveat** | **Closer:**<br>• R-221 closes course-5.8's exception. Findings of teams and workers reach a team job only in a tool result. The hold's hidden `custom_message` carries only Limen's lifecycle lines, the coordinator's findings and counts (proven, `hook/group-peer.ts:1-4`, `:153-185`). The coordinator's findings as a `user`-role message are Adrian's choice (D-267 (5)).<br>• There is one root-ownership walk (proven, `src/platform/root-owned.ts`; R-228).<br>• `SECURITY.md` now names the boundaries and gate 2's accepted risks (proven; A-050 met).<br>**Caveat:** `LIMEN_TEST_MODE=1` in a caller's own environment makes `rootOwnedUid()` and `rootOwnedTop()` take test knobs (proven, `src/platform/root-owned.ts:48-57`, `src/config.ts:6`, `:357-359`).<br>• The engine and extension checks call them (proven, `src/runtime/engine.ts:109`, `:141-143`; `src/runtime/worker-extensions.ts:70-71`).<br>• No guard refuses the variable: only `src/config.ts` names it (proven).<br>• `SECURITY.md` does not mention it; only `docs/jobs.md:330` does (proven).<br>• Stage 9 added `LIMEN_CLOCK` (R-258) and `LIMEN_GITHUB_SEAT`/`LIMEN_WORKER_UID` (R-253) to this class (proven, `git log -S`).<br>• Whether a coordinator's Bash can spawn in test mode end to end on the seat: guessed. |
| V-6 fixed text in a budgeted context message or task fixed part, resent after compaction | **closer** | • V-6 was reworded by Adrian (D-272).<br>• A group member and a research run load `fixed-text` (proven, `src/runtime/hook-set.ts:10-17`, `:46-51`; R-220).<br>• Budgets now cover the group contract and each round: contract 212, draft 291, critique 340, revise 300, final 579 (proven, `test/job/group-packet.test.ts:153-158`). The research tasks hold 302 / 551 (proven, `test/research/engine-run.test.ts:578`).<br>• Role budgets fell: coordinator 8,156→7,659, worker 2,804→2,549, team 1,546→1,525 (proven at HEAD, `test/runtime/context-message.test.ts:638-644`; old values observed in course-5.8).<br>• Measured: coordinator ≈6,119→≈6,123, worker ≈2,480→≈2,392 (observed, `context-size-a0.8.0.md` against the untracked `context-size-a1.0.0.md`).<br>• Research runs still have no capability frame or register; Adrian accepted that (D-267 (4)).<br>• The seat proof, 9.2, is still to come. |
| V-7 one CLI registry, plain names, exit classes, final JSON line | **closer** | • `src/old-names.ts` is removed (proven).<br>• Every registry command has a success test: `WITHOUT_SUCCESS_TEST = []` (proven, `test/registry.test.ts:780`).<br>• Seat tools fail with `LimenError` and the final line; `SeatFailure` has 0 hits (proven).<br>• The final help (R-085) and T-18's words left the code (R-260) (observed).<br>**Residual:**<br>• `seat/deploy.ts:125` (the `next:` line) and its usage error near `:288` still name the rebuild's plan and "the stage's gate summary" (proven; R-267's Open point).<br>• The seat group's help header keeps "machine", a word T-18 retired (observed, R-262's Open point). |
| V-8 modules off by default; what the seat does not use is cut | **unchanged on balance** | **Cuts:**<br>• `src/old-names.ts`, −681 lines.<br>• `SeatFailure`.<br>• The keeper override in `biome.jsonc`.<br>• Two logo SVGs (proven or observed).<br>**Against them:**<br>• +6,879 lines of code (proven).<br>• `limen forecast` (`src/job/forecasting.ts`, 359 lines) is a core command, not a module (proven, `src/registry.ts:949`; `MODULE_SUMMARIES` has no such entry). The seat does not use it yet, because the projects are paused.<br>• Its source is Adrian's D-204, D-263 and D-267 (2). |
| V-9 ticket, failing test, one commit, review, outcome; seat measured before and after | **discipline unchanged; measurement unchanged (none)** | **Discipline held:**<br>• 56 `R-NNN:` commits for 56 tickets, no duplicates (proven).<br>• No other commit since a0.8.0 touches anything outside `adrian-rebuild/` (proven; that is 36 `State`, 1 `Tools` and 2 `D-NNN` commits).<br>• Every review ended PASS; R-248 needed round 3 (observed).<br>**Weaker:** for six tickets the `fails-before.mjs` run was not done or proved nothing, so the proof is the implementer's in-tree run, a record rather than a re-runnable check (observed in changes.md; D-276 (4)):<br>• R-233 and R-240: not run;<br>• R-247 and R-248: not run;<br>• R-256: exit 1 with no failing test;<br>• R-246: passed only on A-118's unrelated failure.<br>**Measurement:** 14 of 56 entries are `unmeasured`, and nothing is measured on the seat. 9.1 is the first after-rebuild measurement (observed). |

## 3. Vision lines of the stage-9 tickets

Every line is a bare `Vision: V-N` with no reason (proven).
- I judged them against each ticket's title and its `changes.md` entry (observed). I did not read every `ticket.md` in full.
- Because all 56 tickets are `done`, `checkVisionLines` no longer looks at them.

**Fit (24):**
- R-082, R-230, R-231, R-232, R-240 and R-261: V-1.
- R-085, R-225, R-226 and R-247: V-7.
- R-086 and R-220: V-6.
- R-223, R-229, R-234–R-238, R-249–R-251 and R-255: V-3.
- R-228: V-5.

**Weak (16):**
- **R-219 V-1:** only the basis check is code. The estimate itself is judgment, which V-1 allows.
- **R-221 V-5:** V-5 speaks of text that reaches the coordinator. R-221 governs text that reaches team jobs. It serves A-069 and z. 15, and A-069 is not among V-5's sources.
- **R-222 V-9:** it enables seat proof 9.2 but measures nothing itself.
- **R-224 V-7:** the reason is V-3 (a landed change can still be read), not the shape of the CLI.
- **R-239 and R-253 V-9:** these are V-7 coverage, like R-247. R-253 also touches V-5, since it adds knobs to a security check.
- **R-246, R-248, R-256, R-257, R-258, R-264, R-265, R-266 V-9:** test determinism makes "a test that failed before" hold reliably. R-258 and R-264–R-266 also rewired production time limits, which is V-3 risk, and the lines do not say so.
- **R-252 V-3:** a shutdown race found by a test's cleanup.
- **R-260 V-7:** fits for user-facing texts, not for identifiers.

**No fit (16):**
- **R-081 V-1, R-262 V-7, R-263 V-5:** docs from the code. They serve A-050, A-084 and Etap 6, not a sentence.
- **R-083 and R-241–R-245 V-1:** test-file placement (T-29). No code decides a transition there.
- **R-084 V-1:** comments resolve (T-30, T-21).
- **R-146 V-7:** it adds a command, which serves no sentence. This is the same reading as course-5.8 §5.
- **R-227 V-1:** one definition of Git patterns (T-25).
- **R-233 V-1:** a refactor that its own AC-6 says changes no mechanism.
- **R-254 V-9:** lint configuration and a parser split (T-27).
- **R-259 V-7:** renames in `test/`. V-7 is about the CLI.
- **R-267 V-9:** the release branch (D-282). V-9 is about ticket discipline and measurement.

Cheapest correction: a note at the close that lists these 16 as `Vision: none — <taste rule or Etap 6>`. D-259 (1) already allows that form.

## 4. Session decisions of stage 9 that bent a gate-2 intent; work that serves no sentence

**Which decisions were settled by sessions.**
- By sessions (Adrian's to overturn): D-268, D-269, D-270, D-271, D-275, D-276, D-277, D-278, D-280, D-281, D-284. Also the session-settled parts of D-279, D-282 (1) and (2), and the items in the tickets' `## Decisions`.
- By Adrian: D-267, D-272, D-273, D-274, D-279 (1) and (3), D-282 and D-283.
- No bulk confirmation of stage 9's settlements exists yet. D-267 (6) did that for stage 8 (observed).

### 4.1 D-277 (R-253) and D-278/D-281 (R-258): test knobs reach a security check and the time limits

**Facts (proven).**
- Test mode is decided by the caller's own `LIMEN_TEST_MODE=1` (`src/config.ts:357-359`).
- R-253 lets the GitHub doctor's seat paths and the worker's uid come from knobs.
- R-258 lets a clock file drive Limen's limits.
- Before stage 9, R-128 already let `LIMEN_ROOT_UID` and `LIMEN_ROOT_TOP` relax the root-owned walks. Those walks guard the engine, the extensions and the agent folder.
- R-253's `ticket.md:34-40` argues that this falls under G2's accepted risk, "deliberate tampering by a job with Limen's own files".

**Judgment (guessed).**
- G2's wording covers Limen's own *files* on the agents' account, not a caller's environment variables.
- Gate 2 §2 also says "Environment variables … no longer decide" for the coordinator check. Its spirit, that a caller's environment does not decide a security check, is stretched here.
- The damage is bounded: there is no write credential and egress goes through the allow-list.
- `SECURITY.md` presents "Root-owned code" as a boundary without this caveat.
- **Correction:** Adrian accepts it with a reason and `SECURITY.md` lists it under the mistake guards, or a fix after a1.0.0 makes the seat's release ignore test knobs. This goes to Adrian as Q3.

### 4.2 Process readings that weaken a code-held guarantee of the rebuild (not gate 2)

- **D-276 (4):** for a change of tests only, the implementer's in-tree run replaces `fails-before.mjs` as the proof. It applied to six tickets (§2, V-9). It is reasoned and recorded (observed).
- **D-271:** the session accepted an implementer run that `review-guard.mjs compare --git` had voided, by reading the cause itself. The prompt calls the reviewer-side check "a guarantee in code, not in the prompt", and this extends a judgment over the implementer-side guard (observed). The decision names its "revisit when".

### 4.3 Readings checked and not bent

- **D-268 (2):** no record place for a research settlement (T-35 (4), KISS).
- **D-269 (2):** T-01's `catch` scan in T-25's form. That is the taste letter, not gate 2, and its dated entry is in `taste.md`.
- **D-280:** old data is read in both forms, with fixture tests, or migrated by `limen migrate`. This fits the prompt's migration constraint in substance.
- **D-282 (3):** the push to `main` is Adrian's explicit decision and still needs his yes at the gate. The pre-push hook today allows only `refs/heads/adrian-rebuild` (proven, `tools/pre-push`).
- **D-267 (4) and (5):** accepted by Adrian against the wording of A-038, A-043, A-086 and A-069.

### 4.4 Stage-9 work that serves no Vision sentence

- **The 16 "no fit" tickets of §3.** About 1,000 lines of that is the new `forecast` and estimate code (R-146, plus part of R-219) (proven, from the numstat).
- **The clock series (R-258, R-264–R-266):** four M tickets. It serves T-31's test determinism and changed production timing paths.
- **The rebuild's own process:** 36 `State:` commits and `plan.md` +721 lines (6,631→7,352) (proven).
- Much of this is required by Etap 6 (docs) or by taste rules Adrian set, so "no sentence" is not the same as "no reason". The Vision lines just do not say so.

## 5. The rebuild prompt's closing conditions (Etap 6) at HEAD

1. **Every ticket closed or deferred by Adrian: holds.** 267 of 267 are `done`; none is dropped (proven).

2. **Every finding has a final status: holds in substance, not in letter.**
   - All 118 findings have a `Decision`: fix 107, rejected / fix 1, rejected 9, accepted-risk 1. Every `rejected` one carries a reason (proven).
   - The `fix` closure is computed by `tools/course.mjs:125` from ticket status: 108 closed, 0 open (proven).
   - `audit.md` itself writes no `fixed (R-NNN)` per finding: 0 matches (proven). Cheapest correction: accept the computed form at the gate, or let the generator write the status.

3. **Every taste rule has a working `Check` or `Check: none`: mostly holds.**
   - All 43 rules have a `Check:` line; T-43's is "none for the rule itself" (proven).
   - I confirmed that the scans of T-18, T-21, T-27, T-28, T-29 and T-31 exist (proven).
   - T-01's `Check:` text still states the letter that D-269 (2) replaced (observed). Fix the wording.
   - T-41's Check is a reviewer question plus a same-task metric that has not run since 4.8 (observed).

4. **The gate is green on the last tag and `adrian-rebuild` is pushed: not yet.**
   - `a1.0.0` does not exist; the last tag is `a0.8.0` (proven, `git tag`).
   - The gate is green at `2a5a675d`: 4641/4641, tools 873/873 (observed, from the untracked `evidence/gate-time-a1.0.0.md`; I did not rerun it).
   - `origin/adrian-rebuild` equals HEAD on the local ref, without a fetch (proven).
   - Missing: the commit that adds the two evidence files, and the tag on it. Since the tools' tests read `adrian-rebuild/`, a gate run at the tagged commit is the safe proof (guessed).

5. **`check.mjs` exits 0: holds** (proven).
   - It reports 267 ticket folders, 267 `changes.md` entries and 1,120 files with `PL` blocks.
   - Both untracked evidence files open with a `PL` block (proven).

6. **A fresh subagent read `plan.md` and `changes.md` cold, with no open remarks: missing.**
   - The only cold read on record is `evidence/plan-cold-read.md`, of 2026-11-17 (stage 4). It covered `plan.md` and two agent definitions, not `changes.md` (proven).
   - This course check is gate 5.9's reading under D-259, not that read.
   - Open remarks exist:
     - the unanswered night settlements;
     - stage 9's unconfirmed session decisions;
     - about 44 Open-point bullets, among them R-267's `deploy.ts` lines that still name the rebuild's plan (observed).

7. **`plan.md` lists the seat measurements and the instruction to deploy the last tag: holds, with an ordering gap.**
   - The lists exist: `## Measurement` M-01–M-15 and `## Deployment` 9.0–9.5 (proven, `plan.md:6977-7059`).
   - The ordering gap:
     - a1.0.0's `deploy.ts` fetches and accepts only `origin/main` (proven, `seat/deploy.ts:30-31`, `:306`, `:317-327`);
     - `origin/main` is locally `3b5edd7c` and does not hold `a0.8.0` (proven);
     - so step 0.7's rollback by a1.0.0's own script would be refused until `main` is fast-forwarded (guessed for the seat);
     - 9.4 requires the fast-forward only "before the next release".
   - Step 0.2 still says "fetches `origin adrian-rebuild`". That is true only for 9.0 itself (proven).
   - **Correction:** 9.0 names the fast-forward as its precondition, or 0.7 names the rollback path. This goes to Adrian as Q1.

## 6. Business questions for Adrian

**Q1. Does GitHub's `main` move to `a1.0.0` before or after the seat proves it (9.0–9.3)?**
- **Before:** the public default branch, which README now tells readers to clone, carries a release the seat has not yet run. In exchange, a rollback through 0.7 works.
- **After:** a failed 9.0 cannot be rolled back with a1.0.0's own `deploy.ts` until `main` moves. It would need a hand checkout or a revert.
- **Why only he can answer:** D-282 (3) makes the push to `main` his explicit yes. It is a public, hard-to-reverse act, and moving `main` back would need a force push, which the prompt reserves to him.
- **A full answer:** the order, and for "after", the rollback path he accepts.

**Q2. Do the projects resume right after 9.0–9.3, or only after 9.1's measurements?**
- M-05 takes three whole same-task tickets per version on the shared Max window.
- M-03, M-04 and M-06–M-11 can be read from the next real lands.
- **Why only he can answer:** it spends his subscription and delays synchronizer and ledger (D-113, D-260's "close the improvement, then work on the projects"). V-9's "before and after" is his own goal text, and only he can trade it against time.
- **A full answer:** resume now with M-05 later, M-05 first, or M-05 dropped with a reason.

**Q3. Is test mode on the seat an accepted risk, or a fix after a1.0.0?**
- `LIMEN_TEST_MODE=1` in a caller's own environment relaxes the root-owned checks. Since stage 9 it also drives the clock behind job limits and the GitHub doctor's seat.
- Options:
  - (a) accept the risk under G2, with a reason, and list it in `SECURITY.md`'s mistake guards;
  - (b) a fix ticket: the seat's release ignores every test knob, for example because the process runs from `/opt/limen`;
  - (c) a Bash guard in the coordinator against the variable.
- **Why only he can answer:** accepting a risk against a gate-2 boundary (G2, A-025: only root-owned code) is his call (D-183 (b), D-186), and `SECURITY.md`, published on `main`, would state it.
- **A full answer:** the letter, and for (b), whether it waits for a1.0.0.

## To verify

- The gate at the tagged commit; I did not run it.
- R-264–R-266's clock paths under a real limit hit on the seat; no deployment step covers that.
- Whether a coordinator's Bash can spawn in test mode on the seat end to end. My reading of Q3 rests on the code, not a run.
- The disposition of each Open point of the stage-9 `outcome.md` files.
