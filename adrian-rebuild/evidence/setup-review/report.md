<!-- PL: Analiza setupu, który przebudował Limena (sesja główna Claude Code na laptopie w WSL z subagentami, plikami,
narzędziami i hookami w `adrian-rebuild/` i `.claude/`), jako setupu naprawczo-przebudowującego: czym jest, co w nim
działało i ile kosztowało, które mechaniki mają dowód wartości, które Limen a1.0.1 już ma w kodzie i co z tego
wynika dla trybu naprawy-przebudowy w `limen-adrian`. Powstała na prośbę Adriana z 21.12.2026 z czterech inwentarzy
w `sources/`, poprawiona po dwóch niezależnych sprawdzeniach arkusza Q-200. Stan: gotowa; Adrian odpowiedział na Q-200 w
D-297 (najpierw projekty; plan trybu teraz, budowa w późniejszej partii), co odwraca §5.1 (1). -->

# The rebuild setup as a repair-rebuild setup

2026-12-21, `limen-rebuild-136`, at `6b3b102a`. Adrian asked for an analysis of this setup (the WSL folder `limen`)
as a repair-rebuild setup, because he is weighing building its best mechanics into `limen-adrian` (Limen after the
rebuild, D-111) as a repair-rebuild mode. Revised after the independent check of the sheet Q-200 (D-250 (4) (b)),
two checks by fresh readers, which corrected facts, added options and narrowed the question (§5). Adrian's answer is D-297 in `plan.md`: the projects first, and a comprehensive
implementation plan of the mode now, built later in one batch, which overturns §5.1 (1).

## Verdict

1. The setup is an owner-gated, staged repair loop: an audit at a base tag, the owner's taste as a rubric, a plan of
   staged tickets, and per ticket a fixed loop (ticket, implementer, gate, reviewer, outcome, one commit) driven by a
   Claude Code main session that continued across 136 sessions through files. It delivered 273 tickets and 125
   findings with a final status, and a1.0.1 deployed, from 2026-11-16 to 2026-12-21 (C §2; report D-294 §5).
2. Its value came mostly from checks against reality and from eyes other than the main session's: the seat deployment
   per stage (13 findings; most of the 7 PATCH tags came from seat windows, the others from a gate and from CI), CI on
   a clean runner (518 failures behind a green laptop gate), a separate reviewer (55 FAIL verdicts in 47 tickets), and
   independent readers of decision sheets and of the course (A-119, high, after reviews passed it). The main session's
   own gate under "no rerun for green" found 11, of which 7 were harness flakiness (C, Strongest; C §6).
3. The guards around its own subagents had the weakest evidence. `review-guard compare --git` voided 12–13 implementer
   runs; each void was right by the protocol, but none was an implementer writing outside its scope: all came from the
   main session's own bookkeeping (edits after the snapshot, `## Change` text, a staged file). `fails-before.mjs` has
   no recorded catch, while 20 review files record a new test that passed at HEAD (some argued to be guards that
   cannot fail before), since the tool judges a run of test files, not each test (B, Friction 2; C §5, §7).
4. Most of its guarantees were prose: only four triggers fire on their own (the Claude Code hooks, the permissions, the
   `pre-push` hook, CI); every other tool runs because the session follows a protocol, and the protocol's own steps
   slipped (the commit four times, the snapshot four times) (A, Not enforced; B, Friction 2 and 5).
5. It was expensive: about 2.42 billion token-equivalents (about 7 weekly limits, 9.4 M a ticket), 53 % of commits are
   records, and the process text (about 21 MB) outweighs the product's `src/` and `test/` (8.4 MB) (C, Overhead).
6. Its most important lesson about the owner: the costly failure was an unneeded interruption, not a wrong answer;
   the question protocol changed eleven times before it held as a predictability test plus an independent reader of
   every sheet (B, Friction 1).
7. Limen a1.0.1 already holds in code the core of the ticket loop that the setup kept in prose: the gate run by Limen
   at the exact tip with a final result, the read-only reviewer with a parsed verdict and a round limit, no push
   credential, the handoff, quota resume and wakes (D, rows 1, 6, 7, 16). It lacks a per-test fails-before and part of
   the ticket's sections, and above all the layer above tickets: a stage and plan object, an audit at a base commit, a
   course check, a cold reader, variants sheets (D, (c)).
8. So a repair-rebuild mode is not a port of the ticket loop: it is that missing plan layer, plus a few ticket-level
   pieces. The plan layer has one occurrence (z. 38); the ticket-level pieces repeated across tickets.
9. What follows (§5): the sources settle that the plan layer is not built now and that optional pieces are off by
   default; open are how Limen is developed after a1.0.0 (D-195 (2)) and the order, which the sources predict as
   projects first (D-260 (3)); whether that still holds is Adrian's (Q-200).

## 1. Method

Four read-only inventories by fresh subagents, each written with its evidence into `sources/`: (A) the mechanisms that
are code or configuration (`sources/a-mechanisms-code.md`); (B) the process rules and the incidents behind them, 82
rules (`sources/b-process-rules.md`); (C) what each mechanism caught and cost (`sources/c-effect-cost.md`, built on the
D-294 review's §4–§5); (D) each mechanism mapped onto Limen a1.0.1 (`sources/d-limen-mapping.md`). This report draws
its claims from them; each claim names its source part. The four sources of decisions (gate-2 decisions, `taste.md`,
the harness principles, `plan.md` → `## Decisions`) were searched for what settles the mode: G1.10 and gate 2's intent
4 (modules off by default, no growth of the always-on prompt), T-09 (the order of repair), T-17 (no parking list),
T-41 (one conversational session), z. 14, z. 21, z. 31, z. 37, z. 38, z. 40, D-111, D-195 (2), D-259 (4), D-260 (3),
V-6, V-8. None names a repair-rebuild mode. A fresh reader then checked the sheet Q-200 against the sources and these
four files; its corrections are in this version.

## 2. What the setup is

- **Orchestrator**: a Claude Code main session on a laptop, outside the product it rebuilt. It writes tickets, runs the
  gate itself, commits, pushes one branch, talks to Adrian in Polish. Two subagents by definition: an implementer
  (writes, no `Agent`) and a reviewer (read-only).
- **Continuity**: files. `## State` and `Next` in `plan.md`, an append-only `state-log.md`, a handover tool that opens
  the next session and closes older ones at 40–50 % of context (A, Resume rows).
- **Owner touchpoints**: gates per stage, numbered questions (Q-1–Q-199) under a predictability test, variants sheets
  with pros and cons checked by an independent reader, a hook on the question's form; 296 decisions, 68 of the 114
  after D-183/D-186 settled by sessions (B (b)).
- **Verification layers**: per ticket the gate, fails-before and the review; per stage the closing gate, the course
  check, measurements, the seat deployment with `seat-check.mjs` blocks; at the plan and the close cold reads; CI on
  GitHub's runner from stage 9 (A; B (d)).
- **Autonomy**: night runs by `night.mjs` (34 runs over 24 nights), questions queued in a file, an end reason in
  `status.json` (B (e); C §11).
- **Context-specific parts**: the laptop and WSL, Claude Code's subagents, hooks, permissions, Remote Control and tmux,
  Polish summaries in every file, the seat's root steps, the Max subscription. Most of the tools are generic for a
  repair-rebuild driven by Claude Code; `decision-guard.mjs`'s Polish strings, `seat-check.mjs`, the same-task tools,
  `context-size.mjs` and `spec-index.mjs` are specific (A, Generic column).

## 3. Characteristics

### 3.1 What worked, with its evidence

| Mechanism | Evidence | Source |
|---|---|---|
| Deployment to the real seat per stage, with read-only check blocks | 13 findings no laptop test could show (egress past the resolver, login expiry, a hook that blocked every review); most of the 7 PATCH tags | C §2, §15 |
| CI on a clean hosted runner | one run, 518 failures and a product defect behind a green laptop gate (A-123); the cheapest catch per run | C §17 |
| A separate read-only reviewer with a parsed verdict | 55 FAIL in 47 tickets, blocking defects with code (a root `chown` through a planted symlink); halving its effort showed no loss | C §7 |
| The gate under "a failure is a finding, never rerun for green" (z. 17, D-029, D-133) | 11 findings, A-087 (high) and A-098 (critical) among them, 7 of them harness flakiness; the method converged and was applied unchanged eight times | C §6; B, Friction 7 |
| Independent readers: sheet checks, the course check, cold reads | about 20 sheets, 3 course checks and the cold reads: sheets overturned recommendations (Q-173, Q-198, and Q-200's first version); the course check found A-119 (high) after reviews passed; 32 blocking remarks at the close, on records | C §8, §12, §13 |
| The implementer's `BLOCKED` | stopped work on wrong premises about Pi, git and systemd (R-017, R-047, R-104, R-106) and on a ticket's own contradiction (R-264) | C §4 |
| The question threshold (D-183, D-186) plus the independent sheet check (D-250) | after it, 68 of 114 decisions settled by sessions; of Q-132–Q-155 Adrian answered 22 of 24 as recommended | B (b), Friction 1 |
| The night runner's environment facts in one tested runner | each lost night became a tested rule (limits, background tasks, Bash timeouts) and held | B, Friction 4 |

### 3.2 What did not pay, or paid little

| Mechanism | Evidence | Source |
|---|---|---|
| `review-guard compare --git` around the implementer | 12–13 voided runs, each right by the protocol, none an implementer's write outside scope: all from the main session's bookkeeping | B, Friction 2; C §7 |
| `fails-before.mjs` | no recorded catch; 20 review files record a new test passing at HEAD (two blocking, some argued legitimate guards), since it judges a run of files, not each test | C §5 |
| One commit per ticket with a `--grep` rollback | the rollback was never used; the one slip (R-130) became an exception in the tool | C §3 |
| `pre-push` and the deny list | stopped only the sessions' own slips; nothing dangerous on record | C §16 |
| Same-task measurement and the `unmeasured` registry | 188 of 273 changes `unmeasured`; same-task has only a "before" of 0 of 2, with an evaluator coupled to the reference | C §14 |
| `decision-guard.mjs` | proves the form and that a check ran, not that its findings were used; bypassed in substance once (D-250) | A; C §8 |
| Hand-written state and handover | no work lost after D-047, but no measured benefit; 42 % of commits are `State:`, a fifth of the log is repeated `Next` text | C §1, Overhead |

### 3.3 Structural traits

- **Prose-run determinism.** The setup asked Limen for "guarantees in code, not in prose" (z. 14, T-09), yet ran mostly
  on a protocol the session had to follow: picking tickets, snapshots, running the gate, fails-before, `check.mjs`,
  round limits, the commit chain, handovers (A, Not enforced). It held because the sessions were careful and each slip
  became a decision, not because code stopped the slip. Where a rule became code with a test (the night runner, the
  handover's refusals, the verdict parser) it stopped drifting (B, Friction 3–5).
- **Guards that caught the orchestrator.** The guards around subagents fired on the main session's own bookkeeping,
  not on its helpers (B, Friction 2). The checks that caught product defects stood outside the main session: the seat,
  CI, the reviewer, fresh readers.
- **Records that grow with the work.** `plan.md` reached 1.17 MB before D-220 trimmed `## State`; `## Decisions`
  grew from 63 KB to 455 KB; each session reads part of them. Cost shaped the protocol late, from measurements made on
  demand (B, Friction 10; C, Overhead).
- **The owner's preferences lived in memory notes.** Polish, paste-ready commands, no commands for him to type, no
  pushes without need: each repeated by Adrian, each drifting until stated again (B, Friction 8).
- **Owner-only files lag the protocol.** The subagent definitions and permissions are Adrian's (a real guarantee), so
  the protocol changed by words in prompts while the definitions still said otherwise (B, Friction 9).

## 4. Each mechanism against Limen a1.0.1

"Limen" is D's status at a1.0.1; "Evidence" is §3; "Disposition" is this report's, settled in §5.

| Mechanism | Limen | Evidence | Disposition |
|---|---|---|---|
| Gate by the orchestrator, no rerun for green | exists, stronger (code runs it at the tip; a result is final) | strong | keep; a **flaky classification** (a Check that failed at one tip and passed at the next with no change to its files is reported) is a candidate (D row 6) |
| Read-only reviewer, parsed verdict, round limit | exists | strong | keep as is |
| Git safety | exists as a boundary (no credential, coverage rule) | weak in the setup | nothing to port |
| Handover and resumption | exists (handoff tool, records, `limen status`) | weak but harmless | nothing to port |
| Night runner | partial (quota resume, owed wakes) | good as a tested runner | a wake for a coordinator whose own turn ended on the limit is a gap read in code, never observed (no real 5-hour limit has hit the seat yet): a candidate once observed (D row 11) |
| Fails-before | none | the need: 20 review files; the tool's form: weak | a candidate **per test**, as an owner setting (a command per project) (D row 5) |
| Independent reader (sheet check, course check, cold read) | none | strong for plans and questions | a candidate **read-only reader role**, filed as a review is; two at once need `maxJobs` ≥ 2 (D row 13) |
| Pros and cons per option, rejected options in a decision | partial (`limen ask` checks its form) | strong for the owner's time | a candidate as fields of `limen ask` and `limen decide` (D row 8) |
| Seat deployment per stage with check blocks | partial (Limen's own seat only) | strongest | part of the plan layer: owner steps per stage, each with a check (D row 15) |
| Hosted CI before `main` moves | partial (a detector after publication) | strong | a separate security decision (the publication rule and H-18); the workflow's commands inside `gateCommand` give part of it without one (D row 19) |
| Stage and plan object, gate and tag per stage | none (a `milestone:` key only) | one occurrence | plan layer |
| Audit at a base commit, finding format, reference checker, disposition per finding | partial (the quality pass, no format) | one occurrence | plan layer |
| Course check (Vision IDs, fix findings closed, unmeasured count) | none | found A-119 | plan layer |
| Taste rubric with Rule, Why, Check and a digest | partial (styleguide, no IDs) | reviews cite T-NN; the digest cut cost (D-220) | plan layer |
| Ticket sections (Problem, Migration, Risk, Rollback) | partial | rollback never used | Problem and Migration only, with the plan layer |
| Same-task measurement, `unmeasured` registry | partial (`limen stats`) | weak so far | D-195 (3) already places same-task as periodic and on demand |
| `review-guard` snapshots | n/a (Limen ends a reviewer that writes, by code) | weak | do not port |
| `decision-guard` hook | n/a (`limen ask` checks its own form) | weak | do not port |
| Polish summary in every file | partial (chat only) | cost, not value | do not port |
| Hand-written `## State`, state log, one-commit-per-ticket log | n/a (state from records; land is merge plus close) | weak | do not port |

## 5. What follows for a repair-rebuild mode

### 5.1 Settled by the sources (by the session under D-183 and D-186; Adrian's to overturn)

1. **The plan layer is not built now.** The stage and plan object, the audit at a base commit, the course check, the
   rubric form, owner steps per stage: one occurrence, so by z. 38 a candidate with its evidence (this report), built
   at the second repair-rebuild. By T-17 "not now" is a rejection with a revisit signal, not a parked design: the
   signal is "a second repair-rebuild is about to start"; a rebuild Adrian already expects soon (his professional
   project, synchronizer, ledger) moves it forward. The entry goes to his file of v1.x candidates (D-260 (3)), which
   lives outside the repository.
2. **Optional pieces are off by default** (G1.10, V-8, gate 2's intent 4 "do not grow the always-on prompt"). A piece
   that adds role text is a module or an owner setting; the flaky classification and a per-test fails-before add no
   prompt text, and the fails-before command is an owner setting per project.
3. **Hosted CI before `main`** is a security decision of its own (the publication rule, H-18), not part of this; the
   workflow's commands inside `gateCommand` give part of it without one.
4. **Not ported**: the `review-guard` snapshots, the `decision-guard` hook, Polish summaries in files, the hand-written
   state, the one-commit log (§4): Limen has an equivalent in code, or the evidence is weak.

### 5.2 What is open

- **The ticket-level candidates** have repeated evidence across tickets, so z. 38 does not hold them back: the flaky
  classification (11 findings under D-029, and A-087, high, a real product race that failed once in four runs with no
  change, the pattern a1.0.1 hides when the next tip passes: D row 6) and a per-test fails-before (20 review files, D row
  5). The reader role and pros and cons in `limen ask` and `limen decide` serve plans and questions, not every ticket.
- **Decided Limen work waits**: D-295's texts (`SECURITY.md`, `githubMain`, whose `seat-check.mjs` lines fail since
  9.6, `docs/seat/agent-setup.md`), the A-073 and A-100 remainders (D-296 (5)), N-1–N-4; the next deployment's `before`
  block fails 5.22 until `githubMain` changes.
- **How Limen is developed after a1.0.0** (D-195 (2)): "settled on its own, before the loop, as the first decision
  after a1.0.0", and work after the rebuild is Adrian's to start (D-282 (3), D-285 (8)). Two routes: this setup on a new
  branch, hardened where B's friction points say (a commit tool, the snapshot taken by the tool that edits reserved
  files, role definitions from one protocol source); or Limen's own repository as a registered Limen project, with the
  seat's deployment as root staying Adrian's step. D asserts the first for Limen's own code without evidence (D, (a)).
- **The order**: D-260 (3) has the projects start after a1.0.0 is deployed, step 9.1 measure the rebuild ("after") on
  their first work, and "their results and Adrian's remarks feed Limen's development after a1.0.0"; on 2026-12-11 he
  wrote that he wants "w odpowiednim czasie zamknąć usprawnienie `limen-adrian` i potem pracować na projektach w końcu"
  (D-260). The sources predict projects first; his new message weighs the mode, so whether that holds is his (Q-200).

### 5.3 Q-200: the projects first, or Limen work beside or before them

| | Pros | Cons |
|---|---|---|
| (a) Projects first. The candidates and the waiting work go to his v1.x file. The revisit signal is read from records: at 9.1's reading the session counts, in the projects' review files and criteria runs, new tests that passed at the base and Checks that failed and then passed at the next tip with no change to their files; any count, or his call, starts the first Limen work, with D-195 (2) decided then | D-260 (3)'s order and his words of 2026-12-11; 9.1 measures the rebuild alone, and its "after" is v1.x's "before"; no second stream of work beside the projects for his attention and the shared window | the two gaps stay open in the projects' first tickets (a real race like A-087 can land hidden; a test that proves nothing can pass review unless the reviewer notices); D-295's texts wait; D-195 (2), named the first decision after a1.0.0, waits too |
| (b) Both now: the projects resume on a1.0.1, and beside them a short Limen stage on a new branch (the flaky classification, a per-test fails-before, D-295's texts), deployed as a1.1.0 after 9.1's first readings; D-195 (2) decided now | the gaps close soon and the waiting texts are done; the projects do not wait; 9.1 still measures a1.0.1 | a second stream of work beside the projects, for his attention and for the shared 5-hour window and weekly limit; D-195 (2) and a `Tools:` change of the `pre-push` hook needed now; the stage waits undeployed until 9.1's readings |
| (c) Limen first: the same short stage, deployed before the projects resume | project tickets start with the gaps closed | departs from D-260 (3) and his words; the projects wait for the stage and a deployment window; 9.1 then measures a1.1.0, not the rebuild alone |

The session's reading, after weighing the pros and cons of the three: (a). Its pro, the order he set with a 9.1 that
measures the rebuild alone and no second stream of work, outweighs its con, since the revisit signal is read from the
projects' own records at 9.1, so the two gaps' cost is seen rather than assumed. Against (b) decides a second stream of
Limen work beside the projects, against his wish to close the improvement, with D-195 (2) forced now. Against (c)
decides that the projects wait and 9.1 no longer measures the rebuild alone.

What turns on Adrian alone: whether his order of 2026-12-11 still holds now that he weighs the mode, and how he weighs
closing the two gaps soon against a second stream of Limen work.

## 6. Related points

- **Process metrics** (D-259 (4)): record tickets per stage, rounds, `BLOCKED`, failed gates and cost as they happen;
  the setup's biggest cost changes came from measurements made on demand (B, Friction 10).
- **Owner-only definitions**: role texts generated from one protocol source, so they cannot drift (B, Friction 9).
- **The coordinator's own limit**: to be read when the first real 5-hour limit hits the seat (`## State` → Next 5).
- **Part of the plan layer counted by D** (its (c), 15 items) includes summaries in files and hosted CI, which §5.1
  settles out; the plan layer proper is the rest.

## 7. Gaps

- Adrian's own time is not recorded anywhere; the cost is tokens and calendar days only (C, Overhead).
- "No recorded catch" is not "no effect": a guard may have deterred what it would have caught (C §16).
- The token figures start on 2026-11-20 and are API-price weights, not the subscription's charge (report D-294 §5.7).
- D's statuses come from Limen's docs and code read at `6b3b102a`, not from runs.
