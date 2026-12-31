<!-- PL: Plan wdrożenia trybu naprawczo-przebudowującego (moduł `rebuild`) do `limen-adrian` i rozwijania Limena przez
samego Limena, po którym setup na WSL nie jest już używany ani potrzebny (D-297). Zawiera dom w Limenie albo powód
porzucenia dla każdej funkcji setupu, projekt trybu, etapy B0–B5 z 44 ticketami RM-NN, kolejność, koszt, próbę i warunki
wygaszenia setupu. Stan: plan czeka na partię prac, którą uruchamia Adrian; nic z niego nie jest wdrożone, a numery
RM-NN są robocze (numery R-NNN dostaną przy starcie partii). -->

# The repair-rebuild mode: implementation plan

Written by `limen-rebuild-137` on 2026-12-21 under D-297, at `baa5b300` (Limen a1.0.1 plus records). It waits for the
batch of Limen work that Adrian starts, which also holds the fixes from the projects' remarks and his v1.x topics
(D-297 (2)). Nothing here is built before that. The release numbers of §6 were written before a1.1.0 went to Pi 1.11.0
(D-300), so each stage's tag moves on by one when the batch starts. Evidence: `../evidence/setup-review/report.md` ("the review") and its
four sources A–D.

**Where the references live.** D-NNN, V-N, M-NN and "9.1" (the measurements on the projects' first work): `../plan.md`
(`## Decisions`, `## Vision`, `## Measurement`, `## Deployment`). T-NN: `../taste.md`. A-NNN, G1.x, G2 and H-NN:
`../audit.md`. "z. N": the owner's harness principles, a local file (`../input/`). "b.3" and the like: source B;
"source D row N": the table of source D. N-1–N-4 and the A-073 and A-100 remainders: `../evidence/rebuild-review/`. Limen's
own words (seat, land, wake, Check, criteria run, owner channel): `../../templates/registers/glossary.md` and
`../../docs/jobs.md`. limen-scratch is the scratch project on the seat.

## 1. Goal

- **G-1.** An owner can run a repair or a rebuild of a project (preflight, map, audit at a base commit, taste, plan,
  staged tickets, close) from the project's one coordinator session, with Limen's code holding the guarantees that the
  WSL setup kept in prose.
- **G-2.** Limen itself is developed through Limen on the seat, from ticket to release.
- **G-3.** After both, the WSL setup (the Claude Code main session on the laptop, `adrian-rebuild/tools/`,
  `.claude/agents/`, its hooks and permissions) is neither used nor needed. §8 says when that is proven.

What decides the design, in this order: V-1 (code decides, prose only for judgment), T-40 (no new human gate), G1.10 and
V-8 (a module, off by default, no text while off), T-09 (a sentence in a prompt comes last), z. 38 (port what
repeated), and the review's evidence: port what paid, redesign what was weak, drop the rest.

## 2. Facts the plan rests on

| # | Fact | Where | What follows |
|---|---|---|---|
| F-1 | The coordinator commits only through Limen commands whose trailer the coverage rule knows | `src/project/coverage-rule.ts`, `docs/seat/README.md` (The owner channel) | the mode's files need a command of their own and a rule for its paths (RM-31) |
| F-2 | A criteria run stops the gate after 30 minutes, a constant shared with Checks | `src/limit-registry.ts` (`check-minutes`) | Limen's own check took 38.7 min on GitHub's runner (`../state-log.md`, run `50653915682`); on the seat it is not measured, but the margin is likely missing (RM-13, RM-50) |
| F-3 | The security boundaries assume that each project's repository on GitHub is private | `SECURITY.md` (Condition), gate 2 G2 | `adrianmalata/limen` is public, so it cannot be the repository the owner channel publishes to on every land (§5) |
| F-4 | Root deploys commits of the public repository's `main`, with no token | `seat/deploy.ts`, D-282 (3) | releases must still reach the public `main` (RM-52, RM-53) |
| F-5 | The coordinator and every job run the release in `/opt/limen`, never a project's checkout | `docs/setup.md` (Install) | a broken development version cannot break the Limen that develops it until root deploys it |
| F-6 | A review is filed by code from the job's final message | `src/job/filing.ts`, `src/job/verdict.ts` | the pattern for every reader's report (RM-21) |
| F-7 | `limen init` writes `maxJobs` 1; a criteria run holds no slot | `docs/setup.md` (Limits file), `docs/jobs.md` (Criteria runs) | the mode must work with one slot; more slots only make it faster |
| F-8 | A few tests read `adrian-rebuild/input/vendor` and skip without it | `test/runtime/pi-contract.test.ts`, `test/seat/engine-setup.test.ts` | on the seat they must read root's engine install, or the Pi contract goes unchecked (RM-51) |
| F-10 | Every path under `.claude/` is an owner file | `src/project/owner-files.ts` | a job cannot remove `.claude/agents/`; an owner commit does (§8) |
| F-11 | An unknown front matter key makes a ticket invalid | `src/spec/front-matter.ts` | an earlier release must already accept the mode's keys, or a rollback breaks its tickets (RM-16) |
| F-12 | A criteria run belongs to a job's record | `src/job/criteria-runs.ts` | a gate at the base or at `main`'s tip needs a run without a job (RM-44) |
| F-9 | The coordinator's context message is 7,659 ≈tokens with every module on, its budget 10 % above | `test/runtime/context-message.test.ts` | the mode's text must fit, or the raise is recorded (RM-42) |

## 3. A home for every function of the setup

Status words: **has** (Limen a1.0.1 does it), **RM-NN** (this plan builds it), **dropped** (with the reason).

### 3.1 The stages of the rebuild prompt

| Setup | Home |
|---|---|
| Stage 0: preflight (repository, tools, baseline gate, push protection) | `limen rebuild start` records the base commit and runs the project's gate at it (RM-30); push protection: has (no session holds a push credential) |
| Stage 1: map of the system | a reader's `map` pass, which also names the areas of the audit (RM-32); `spec-index` dropped: made for the upstream's 865 files |
| Stage 2: audit without and then with history, reference checker, cold read, a decision per finding | RM-32, RM-33; the passes are arguments of one command; claims without evidence are filed as `to verify`, not as findings; cold read: RM-45 |
| Stage 3: taste (author's inventory, interview, rules with checks) | the interview is the coordinator's normal conversation (T-41); its result is the project's styleguide through `land-owner`: has; rule IDs with a `Check:` in the styleguide: RM-34; the procedure's text: RM-42; the taste digest dropped: Limen gives every role the whole styleguide, so rules are written short there |
| Stage 4: plan with vision, stages, tickets, measurement | RM-34, RM-36 |
| Stage 5: tickets with implementer, gate, reviewer; night; gate 5.N, tag | the ticket loop: has; stage close RM-38; owner steps RM-39; gate inventories and the bulk confirmation of settled points: the stage record lists open notes and the decisions made without the owner (RM-38); tag dropped for projects: the stage record holds the full SHA, which is what a deployment takes (D-008); for Limen the release makes the tag (RM-53) |
| Stage 6: close | RM-41, every styleguide rule with a `Check:` or `Check: none` included; the whole-rebuild review with criteria set first: the closing read (RM-45) |

### 3.2 The ticket protocol

| Setup | Home |
|---|---|
| `ticket.md` with Problem, Migration, Risk, Rollback, Decisions | Problem and Migration for a stage's tickets (RM-35); owner decisions: has; Risk and Rollback dropped: the rollback was never used (review §3.2), and an undo is a ticket whose job reverts: has |
| Implementer with a fresh context; `BLOCKED` | has (worker job; `limen ask`, `needs-decision`, `limen continue`) |
| `review-guard` around implementer and reviewer | dropped around the implementer (12–13 voids, none for an implementer's write out of scope, review §3.2); reviewer: has (`read-only-violation`) |
| `gate.mjs`; no rerun for green | has (criteria run at the tip, final per tip); its blind spot, a failure that a new tip hides: RM-10 |
| `fails-before.mjs` | redesigned per test (RM-11, RM-12) |
| Parsed review verdict, rounds, escalation | has |
| `pair` tickets with a variants sheet | the ticket key `choices:` holds the spawn until a decision exists (RM-34); the sheet is a question with pros and cons (RM-14, RM-22) |
| `outcome.md`, `changes.md`, one commit per ticket, rollback command | outcome: has, generated; the stage record lists its tickets (RM-38); the rest dropped: the rollback was never used |
| Inventories for L tickets, splitting them | has: a survey ticket; the split is the coordinator's judgment |
| Gate environment, git shim, atomic writes, tool calls per commit | has (criteria runs, `src/atomic-write.ts`), or dropped: the shim served one laptop's git, the count one night's fault |
| The commit chain | has: `limen land` and `limen ticket commit` are one deterministic step each |

### 3.3 Decisions and questions

| Setup | Home |
|---|---|
| `## Decisions`, D-NNN with the owner's words | has (`limen decide`); why and rejected options: RM-14 |
| Q-NNN, form, sources first, threshold | has (`limen ask`, `--rule`, manual); pros and cons per option: RM-14 |
| Independent check of a sheet; `decision-guard` | a drafted question that a reader checks before the owner sees it (RM-22); the hook itself dropped: the command checks its own form |
| Push only when the owner is needed | has (alerts); quiet hours rejected: D-228 (2) wants a push whenever he is needed. Revisit when: he complains of a question alert at night, twice |
| Memory notes of the owner's preferences | has (`limen decide --scope project --until revoked`; the owner register for language and paste-ready form) |

### 3.4 Continuity, night, measurement, deployment, records

| Setup | Home |
|---|---|
| `## State`, `Next`, state log | computed by `limen rebuild status` and shown in `limen status` (RM-40); the hand-written form dropped |
| Handover tool, 40–50 % of context | has (handoff hook and tool, `handoffPercent`) |
| Night runner, retries, reset wait, end reasons | has (jobs resume after the reset, wakes); the coordinator's own turn that ends on the limit: RM-15; `night`/`day` marks dropped: a ticket waits only for its dependencies or its `choices`; independent branches: `limen rebuild next`; day "autopilot": has, the coordinator always works so |
| Projects paused while another rebuild runs | dropped: the owner gives a project work or does not |
| Course check with vision IDs, distance, sceptical reader | RM-34, RM-37 |
| Cold reads | RM-45 |
| `unmeasured` registry | the ticket key `effect:`, counted by the course check (RM-34, RM-37) |
| Same-task runs | a root tool in `seat/`, on demand (RM-56; D-195 (1), (3)) |
| Gate time, cost per role, context size | has: times per criterion in `limen show`, tokens in `limen stats`, the budget test; per stage, the gate's time included: RM-43 |
| Seat runbooks and `seat-check.mjs` | owner steps with a check (RM-39); the standing blocks move to `seat/` and write a report the coordinator reads, so nothing is pasted (RM-54, RM-55); a runbook checked against the code: each owner step carries its check, and a reader checks the steps in the plan's read (RM-45) |
| `check.mjs` | its generic rules run where the file is committed (RM-31, RM-32, RM-36); rules for Polish summaries, gate-2 copy, `changes.md`: dropped with those records |
| Polish summary in every file | dropped: cost without evidence of value; the coordinator answers him in Polish: has |
| `pre-push`, allow and deny lists | has as a boundary (the owner channel, the job environment, the hook on `main`) |
| CI on a clean runner before `main` moves | for Limen: a condition of its release (RM-52, RM-53); for other projects dropped here: a change of the publication rule and H-18, and their workflow's commands fit in `gateCommand` |
| `.claude/agents/` | dropped: Limen's role texts come from the package |

## 4. The mode

### 4.1 Shape

A module `rebuild`, off by default. One project runs one rebuild at a time. The registered coordinator leads it; there is
no new session kind and no lead job (source D, (a)). Everything it writes is in one folder:

```text
spec/rebuilds/YYYY-MM-slug/
  rebuild.md            goal, base commit, scope, exceptions of the base gate with their D-NNN
  audit/<area>-<n>.md   reader reports, filed by code
  dispositions.md       one line per finding, written by `limen rebuild decide`: A-NNN, disposition, D-NNN, reason
  findings.md           generated: every finding with its disposition, its tickets and whether it is fixed
  plan.md               stages, their tickets in order, owner steps, measurements
  stages/<n>.md         generated at a stage's close
  reads/<n>.md          cold reads and course checks, filed by code
```

Generated files are views (T-23): a command writes them and nobody edits them. `rebuild.md` and `plan.md` are the only
two the coordinator writes, through `limen rebuild commit`. No file holds the rebuild's phase: code computes it from the
records.

### 4.2 Commands

| Command | Does | Refuses when |
|---|---|---|
| `limen rebuild start "<goal>"` | records `main` as the base, makes the folder, runs `gateCommand` at the base | a rebuild is open; no `gateCommand` |
| `limen rebuild audit map` / `audit <area> [--history]` | starts a reader at the base commit: first the map, which names the areas; then an area from code alone; with `--history`, after the owner's notes and earlier records are named in the task | the base gate failed and no decision accepts its exceptions |
| `limen rebuild decide A-NNN… fix\|accepted-risk\|rejected --by D-NNN` | records the disposition of one or many findings | no such decision or finding; a `rejected` or `accepted-risk` with no reason |
| `limen rebuild commit` | checks and commits `rebuild.md` and `plan.md` | a rule of 4.3 fails |
| `limen rebuild next` | prints the tickets that can start now, and why each other waits | — (a read) |
| `limen rebuild read audit\|plan\|course\|close` | starts a cold read or a course check by a reader | — |
| `limen rebuild step <n> <S-N>` | sends one owner step as a request, or records its result from the answer | the rest of 4.4 does not hold yet |
| `limen rebuild close-stage <n>` | checks 4.4, writes the stage record, wakes the coordinator with the next stage | a condition of 4.4 fails, named |
| `limen rebuild close` / `close --abandon "<why>"` | the final conditions of 4.5, or an end on the owner's decision; open tickets stay ordinary tickets | one fails, named; an abandon with no decision |
| `limen rebuild status` | the computed state: phase, stage, open tickets, findings left, owner steps, next command | — (a read) |

### 4.3 What the commit checks

The rules hold for a commit that changes `plan.md`, which also has a line `Accepted: D-NNN` once the owner accepted the
plan. A spawn of any stage's ticket, and `limen rebuild next`, refuse while that line is missing or the plan's cold read
has an open blocking finding.

**How a read's finding closes.** Each finding of a cold read or a course check has a number in its file. A new read of the
same kind at a later commit replaces the older one, its task naming the older blocking findings to check; or `limen rebuild
decide <read>/<n> … --by D-NNN` closes one with a reason. An open finding is one that neither did.

- At the filing of an audit report, not here: every `path:line` of a finding exists at the base commit and every finding has an ID, severity, evidence, rule and
  direction. Line form: `A-NNN · <severity> · <path:line> · <rule> · <finding> · <evidence> · <direction>`, parsed as a
  review's finding is; severity is critical, high, medium or low. A line that fails goes
  to `to verify`; the coordinator settles each such line by a new audit pass of that area or drops it with a reason, and
  the plan is not accepted while one is open. Other reader reports use the review's own form.
- Every `fix` finding has at least one ticket, and every stage ticket names its sources and one vision
  sentence, or `none` with a
  reason. A finding is `fixed` once at least one of its tickets is
  done and none is open; code computes it. When every one was dropped it needs a new disposition.
- Dependencies (`after:`) have no cycle and point at earlier or the same stage.
- Every owner step has a command, a check and an expected result.

New ticket keys, read only for a ticket with `stage:`: `stage`, `sources`, `after`, `vision` (`V-N`, or `none` with a
reason), `effect` (`checked`, or `unmeasured` with the metric), `choices` (`open`, or `D-NNN`). A spawn refuses a ticket
whose `after` is not done or whose `choices` is `open`. The board's order stays by number, as T-23 decided; `after` serves
only the module's own order.

### 4.4 When a stage closes

All in code: every ticket of the stage is done or dropped; the gate passes at `main`'s tip (exceptions accepted
for the base count in no stage: the first stage mends them); no Check of the stage is
marked flaky without a ticket (RM-10); the course check of this stage is filed and none of its blocking findings is open; every owner
step of the stage has its result. A closed stage is not reopened: a later fix is a ticket of the next stage.
The stage record holds the commit's full SHA, the tickets with their outcomes, the open notes of their reviews, the
decisions made without the owner, and the owner steps with their results.

The close is a condition, not a permission (T-40): the coordinator then sends the owner a summary and goes on. It asks him
only when the course check or the plan raises a question that passes the threshold, or when the stage has owner steps.
Owner steps go out once every other condition holds, one at a time as `limen ask --kind request`, each with its check
(RM-39).

### 4.5 When the rebuild closes

Every stage is closed; every finding is `fixed`, `accepted-risk` or `rejected`; every owner step has its result;
every rule of the styleguide has a `Check:`, or says `Check: none`; the closing cold read has no open blocking finding; the list of `unmeasured` effects, each with its metric, is in the
closing record.

### 4.6 Where the owner decides

Three points, each a question or his own action, as in the rebuild: the dispositions of the audit (critical and high one
by one, the rest in bulk), the taste (his styleguide and vision, through `land-owner`), and the plan. After that only
questions that pass the threshold.

## 5. Limen developed through Limen

- **Two repositories** (S-3 and Q-A in §9). Development happens in a private repository, a registered project on the seat; the public
  `adrianmalata/limen` gets releases only. This follows from F-3 and F-4: a land is published within a minute, and in a
  public repository that would make every commit of an agent a way out for data. A release
  is one new commit on the public `main` that holds the private tree without `spec/`.
- **Release.** A new owner-channel action, `release <project> <sha> <version>`. Its later timer runs do the rest: build the
  release commit, push it to a `candidate/` branch of the private repository, wait for the GitHub check there, scan its
  difference from the public `main` for secrets and for a list of words that root keeps on the seat (names that must not
  become public, D-111), then push that same commit to the public `main` and
  tag it. Any failure stops the release with an alert; since intermediate commits are not published, a hit is mended by
  a normal ticket and a new release. The action's reply lists the commits and files of the release, and nothing
  is sent until the owner repeats the action with the word the reply gives him.
  CI runs only on `candidate/` and on the public `main`, not on every land, because one run takes about 39 minutes
  and a private repository's minutes may be limited by the plan of the GitHub account (to check at RM-52).
- **Deployment** stays his step as root, `seat/deploy.ts` with the release's SHA, then the standing seat checks (RM-54,
  RM-55).
- **Safety.** The Limen that runs is always the last deployed release (F-5). When a release is bad, root deploys the
  earlier SHA (tickets stay readable to it by RM-16), and that Limen develops the fix. No path back needs the laptop's setup.
- **Order of trust.** Limen's `gateCommand`, limits, routes, vision and styleguide are owner files, so a job that
  develops Limen cannot loosen its own gate. The code of a guarantee can change only through a ticket with a review,
  and takes effect only when he deploys it.

## 6. Stages and tickets

IDs `RM-NN` are provisional: at the batch's start each ticket gets the next free `R-NNN`, a `ticket.md` and a row in
`../plan.md`, under the protocol of `## Agents` there. Sizes and modes as there (`pair`: the substance is taste). Version
numbers assume that nothing else is released first. Every ticket changes its own docs section in the same commit.

### B0 · Opening the batch (no release)

| ID | Ticket | Sources | After | Size | Mode |
|---|---|---|---|---|---|
| RM-01 | The batch's branch, and the `pre-push` hook for it and for each release's `main` | D-282 (3), `Next` 2 | — | S | delegated |
| RM-02 | D-295's texts: `SECURITY.md`, `githubMain` in `seat-check.mjs`, the clone before the narrowed token in `agent-setup.md` | D-295 | RM-01 | S | delegated |
| RM-03 | One intake of the batch: the projects' remarks, his v1.x file, N-1–N-4, the A-073 and A-100 remainders, the two window candidates, the open points and notes of gate 5.9, a1.1.0's open points (D-302) and the trial of T3 Code in its two forms (D-303, D-304), the independence from one engine and one window (D-305), the owner's answers from the phone (D-306), the close of a project's milestone (D-307), an answer that a handoff takes off his screen (D-308) and what a1.1.1 left (D-309–D-313): the compile cache that stays in each job's `tmp` and goes into the archive, the open points of R-277 to R-280, and two tests that failed once each on GitHub's runner, and what D-316 (5) adds: a settle that waits for the footer, and the coordinator's remark on two jobs at once; each gets a ticket, a merge into an RM ticket or a rejection with a revisit signal | D-297 (2), D-296 (5), T-17 | RM-01 | M | pair |

RM-03 also reads 9.1's results and the revisit counts (new tests that pass at the base, Checks that changed with no
change to their files) and re-checks every size and fact of this plan against the code of that day.

### B1 · The ticket loop (a1.1.0): useful to every project, no module

| ID | Ticket | Sources | After | Size | Mode |
|---|---|---|---|---|---|
| RM-10 | When an ID failed at one tip and passes at the next, and the change between them touches no path its failure output names, Limen runs that ID once more at the earlier tip: a pass there is two results for one tip, recorded `flaky` in the wake, `limen show` and `limen stats --signals`. The earlier tip's result stays failed | review §5.2, D-029, D-133, A-087 | — | M | delegated |
| RM-11 | The criteria run also runs the branch's new and changed tests at the merge base, by the owner setting `failsBeforeCommand`, and records per test whether it failed there. Contract: the setting `testPaths` says what a test file is; those files are laid over the base; the command gets their paths as arguments and writes a JUnit XML report to the path in `LIMEN_REPORT`; a file that does not load at the base counts as failed, shown as such; no report means `not run` | review §3.2, source D row 5 | RM-13 | M | delegated |
| RM-12 | Land refuses a branch that changes code and has no test that failed at the base, unless the ticket says `Fails before: none — <why>`, which the reviewer answers as a fixed judgment; only when the setting exists | same | RM-11 | S | delegated |
| RM-13 | A project's own time limit for the gate, `gateTimeout` in `limits.json`, in the `--timeout` form, 30 minutes when absent; Checks keep theirs | F-2 | — | S | delegated |
| RM-14 | Pros and cons per option in `limen ask`; why and rejected options in `limen decide` | D-163, D-250, source D row 8 | — | M | pair |
| RM-15 | A coordinator whose own turn ended on the subscription limit is woken after the reset | source D row 11 | — | M | delegated |
| RM-16 | The front matter parser accepts the keys of 4.3 and `limen ticket check` ignores them while no `rebuild` module exists, so a return from a1.3.0 to an earlier release keeps its tickets valid | F-11 | — | S | delegated |

Acceptance of the stage: on a fixture project a seeded race is reported `flaky`; a test that proves nothing is refused by
land; a gate longer than 30 minutes passes under its own limit; the fake engine's limit end wakes the coordinator once.

### B2 · Independent readers (a1.2.0)

| ID | Ticket | Sources | After | Size | Mode |
|---|---|---|---|---|---|
| RM-20 | A read-only role `reader`: a file or an area at a commit and a fixed list of questions, with the reviewer's tools and the same end check; its route key in `routes.json` (an owner file: the ticket names the owner step), its default in `limen init`, its context budget | source D row 13, z. 39 | — | M | delegated |
| RM-21 | Reader reports parsed (blocking or note; proven, observed or guessed) and filed by code, with their trailer in the coverage rule | F-1, F-6 | RM-20 | M | delegated |
| RM-22 | Drafted questions: with the setting `questionCheck`, a decision question, a worker's included, is a draft until a reader has checked it; the coordinator then answers it from a source, corrects it or opens it to the owner. Limen starts the reader when a slot is free; if the check has not ended within a registered limit, or the reader failed, the question opens marked `unchecked`, so it is never stuck | D-250 (4), D-083, b.3 | RM-14, RM-21 | M | delegated |
| RM-23 | The reader's role text and its question lists: cold read, question check | T-14, T-09 | RM-20 | S | pair |

Acceptance: a reader that writes ends `failed`; a drafted question rings no alert; a question whose check found a blocking
error cannot be opened unchanged.

### B3 · The module `rebuild` (a1.3.0)

| ID | Ticket | Sources | After | Size | Mode |
|---|---|---|---|---|---|
| RM-30 | The module, its folder, `limen rebuild start` | §4.1, z. 31 | RM-10, RM-16, RM-44 | M | delegated |
| RM-44 | A gate run without a job, at a commit of `main`, with its own record and the sweep's recovery | F-12 | RM-13 | M | delegated |
| RM-31 | `limen rebuild commit`: the checks' frame, the trailer, the coverage rule for `spec/rebuilds/` | F-1 | RM-30 | M | delegated |
| RM-32 | `limen rebuild audit`: finding lines, the reference check at the base, the `map`, `<area>` and `--history` tasks with their question lists, `to verify` lines, `findings.md` | source D row 9 | RM-21, RM-23, RM-31 | M | delegated |
| RM-33 | `limen rebuild decide`: a disposition per finding from a recorded owner decision | source D row 9 | RM-32 | S | delegated |
| RM-34 | Numbered vision sentences, optional rule IDs with a `Check:` in the styleguide, and the ticket keys of 4.3 with the spawn's refusals | source D rows 4, 10, 12 | RM-30 | M | delegated |
| RM-35 | Problem (with its sources) and Migration as required sections of a stage's ticket | source D row 3 | RM-34 | S | delegated |
| RM-36 | The plan's grammar, its coverage of `fix` findings, and `limen rebuild next` | source D row 2 | RM-33, RM-34 | M | delegated |
| RM-37 | The course check, closed as RM-45 closes a read's findings: the distance in numbers (`fix` findings with and without all tickets done, `unmeasured` tickets, tickets per vision sentence and with `none`, open owner steps), and the sceptical reader's question list | D-259, source D row 12 | RM-45 | M | delegated |
| RM-45 | `limen rebuild read audit`, `read plan` and `read close`: their question lists, how a read's finding closes (4.3), the `Accepted:` line and the refusals that wait for it | z. 39, d.3, d.9 | RM-23, RM-36 | S | delegated |
| RM-38 | `limen rebuild close-stage` and the stage record | §4.4 | RM-37, RM-10 | M | delegated |
| RM-39 | Owner steps: one request at a time, its check, its result in the stage record | source D row 15, D-106, D-160 | RM-38 | M | delegated |
| RM-40 | `limen rebuild status`, and its short form in `limen status`, the board digest and the handoff | source D row 1 | RM-39 | M | delegated |
| RM-41 | `limen rebuild close`, and its abandon | §4.5 | RM-39, RM-45 | S | delegated |
| RM-42 | The module's texts for coordinator, worker, reviewer and reader, the owner interview's procedure included, within the role budgets or with a recorded raise | F-9, T-09, T-14 | RM-41 | M | pair |
| RM-43 | `limen stats --stage`: tickets against the plan, rounds, questions, failed gates, time and tokens per stage | D-259 (4) | RM-38 | S | delegated |

Acceptance: a fixture rebuild on the fake engine goes from `start` to `close` with two stages, one finding of each
disposition, one `choices` ticket and one owner step; each refusal of 4.2 has a test; with the module off no context
message changes by a byte.

### B4 · Limen as a project of Limen (a1.4.0)

| ID | Ticket | Sources | After | Size | Mode |
|---|---|---|---|---|---|
| RM-50 | A measurement on the seat: Limen's gate at a commit as the agents' account, in a criteria run's environment, beside a running project; its time, memory, failures and any trace it leaves outside its folder | F-2, z. 40 | RM-13 deployed | S | pair (his window) |
| RM-49 | Where Limen's new decisions, rules and budget raises live once `adrian-rebuild/` is closed: `docs/decisions.md`, project numbers that start above the last one used here, and the ID test that resolves both | `test/identifiers.ts` | — | S | delegated |
| RM-51 | What RM-50 found, and the tests that read `adrian-rebuild/`: the Pi and bridge contracts read root's engine install | F-8 | RM-50 | M | delegated |
| RM-52 | Owner channel `release`, part 1: the request, the `candidate/` branch, the read of its GitHub check, the workflow's triggers by repository, and the sweep's settling of a commit that gets no check run | §5, review §3.1 | RM-50 | M | delegated |
| RM-53 | Owner channel `release`, part 2: the reply's list and its confirmation, the scan for secrets and root's words, the push and the tag on the public repository, the alerts | §5, D-111 | RM-52 | M | delegated |
| RM-54 | `seat/check.ts`, the frame: read-only allow-list, PASS, FAIL and LOOK, a report file that the agents' account can read | source D row 15, D-160 (3) | RM-50 | M | delegated |
| RM-55 | The standing blocks of `seat-check.mjs` in it (before a deployment, after it, engine, coordinator, reboot); blocks of closed stages do not move | same | RM-54 | M | delegated |
| RM-56 | The same-task runner as a root tool in `seat/`, on demand | D-195 (1), (3) | RM-50 | M | delegated |
| RM-57 | Limen's project files: vision (V-1–V-9 and the tenth sentence of Q-B), styleguide from the taste rules that still bind, limits, routes; drafted outside `spec/` and committed in RM-59's cutover, so none of it reaches the public repository | §5 | RM-50 | M | pair |
| RM-58 | `docs/seat/`: Limen as a project, the private repository, release, deployment, return to an earlier release, and how a project leaves the seat (its coordinator, the register, the owner channel's and the watch's entries, the tokens) | §5 | RM-53, RM-55 | S | delegated |

Stop rule: if RM-50 shows that the gate cannot run on the seat beside the projects, its result goes to Adrian with options
before the tickets after it start, since G-2 depends on it. RM-49 does not wait.

### B5 · Proof and retirement

| ID | Ticket | After | Size | Where |
|---|---|---|---|---|
| RM-60 | A rehearsal of the mode: a small repository with seeded defects (a race, a dead module, a missing check, a false document), from `start` to `close` with two stages | a1.4.0 deployed | M | seat, limen-scratch |
| RM-59 | His window, the cutover: the private repository, seeded from a1.4.0's SHA with RM-57's files as its first owner commit, the owner channel's rights to both repositories (contents and workflow files, and the read of checks; proven first on a scratch repository), Limen registered as a project, its coordinator started | a1.4.0 deployed; from here no Limen commit is made on the laptop | S | seat, his window |
| RM-61 | The first real Limen ticket made through Limen: ticket, land, release, deployment, a handoff of its coordinator, and a return to the earlier release and back | RM-59 | S | seat |
| RM-62 | The retirement, through Limen on the seat, once conditions 1–4 of §8 hold: an owner commit (`land-owner`) removes `.claude/agents/`, and a ticket removes `adrian-rebuild/tools/`; `audit.md`, `taste.md`, `plan.md` and `changes.md` stay as a closed record, because source comments, `SECURITY.md` and tests cite them; `CONTRIBUTING.md` describes the new way | RM-60, RM-61 | M | seat |

The rehearsal's pass mark is set before it runs: at least three of the four seeded defects are found by the
audit, the missed one is recorded, no step
needs a command outside Limen and the owner channel, and the owner's touchpoints are only those of 4.6 and the plan's owner steps.

## 7. Order, cost, risks

**Order.** B0 → B1 → B2 → B3 → B4 → B5. B4 needs only B1 deployed, so after a1.1.0 its tickets can fill gaps while a
question or a window is open. If the batch must be cut short, B1 alone pays (it serves every ticket of every project);
B1 with B4, RM-59 and RM-61 gives G-2 without the mode; B1 with B2 and B3 gives G-1.

**Cost.** 44 tickets (B0 3, B1 7, B2 4, B3 16, B4 10, B5 4). At the rebuild's average of 9.4 M token-equivalents a ticket
that is about 410 M, about 1.2 weekly limits by the review's own ratio (2.42 billion, about 7 limits). At the
rebuild's pace (273 tickets in 36 days) it is about 6 days of work, plus Adrian's windows: four
deployments, RM-50, RM-59, the rehearsal and RM-61. Both
are averages of other tickets, not measurements of these, and leave out the batch's other parts.

| Risk | Answer |
|---|---|
| The mode grows into a second product | one folder, one role, one command group; whatever §3 calls "has" is not rebuilt; RM-03 re-checks the list |
| Limen's gate is too heavy for the seat beside two projects | RM-50 measures it before anything depends on it |
| Text of agents or names of private projects reach the public repository | the private repository, the scan and the word list; no intermediate commit is published; the scan finds known forms only, so the owner sees what goes out and confirms it |
| The plan ages while it waits | RM-03 re-checks it; nothing in it is an instruction to build without that |
| The checks slow every ticket | `failsBeforeCommand` and `questionCheck` are settings that are off when absent |
| A bad release stops Limen's own development | the earlier release by its SHA (§5) |

**Migration.** New keys, settings and the folder are additions: a project without the module sees no change, and an
older ticket stays valid. Each ticket that touches a record's schema carries its own migration and fixture test, as in
the rebuild. An earlier release names a new limits key as unknown and ignores it. New ticket keys are safe back to
a1.1.0 (RM-16), not to a1.0.1.

## 8. When the WSL setup is retired

All of these, each checked, not declared:

1. RM-60 passed its mark, and its record is on `main` of its project.
2. RM-61's change runs on the seat from a release made with no step on the laptop other than the owner's SSH commands.
3. Every row of §3 marked RM-NN is done, or Adrian dropped it with a reason.
4. One handoff of Limen's coordinator and one return to an earlier release were done on the seat (RM-61).
5. RM-62 landed: the owner commit and the ticket.
6. Nothing on the laptop is the only copy of anything: `input/`, `.night/` (runbooks, sheets, questions) and the
   memory notes are read once more; what still binds is a decision or an owner file, and he keeps or deletes the rest.

Until 1–4 hold the laptop's setup stays able to work, and its last commit before RM-62 stays in Git. Condition 6 covers
its untracked hooks and permission file too. After all six, removing the folder is his.

## 9. Settled here, his to overturn

By D-183 and D-186, since a source settles each:

- **S-1.** The mode is a module, off by default (G1.10).
- **S-2.** A stage closes by code, with a summary to him, not by his approval (T-40). This replaces the rebuild's gate 5.N,
  where he decided each time. His gates were useful in the rebuild for
  his decisions, and those stay (4.6).
- **S-3.** Limen is not developed in the public repository (F-3), and releases still reach it (F-4). With §5 this answers
  D-195 (2).
- **S-4.** The retro of the learning loop (D-193) is not part of this plan; RM-43 and RM-56 give it data.
- **S-5.** Hosted CI is a condition only for Limen's own releases.
- **S-7.** The two trial projects. limen-scratch stays for good: each deployment's trial route (step 0.6) and RM-60 run in
  it. limen-group-proof stays through the batch, for a repeat of what its last run could not show of groups (R-207,
  R-213) in one of the batch's windows; after RM-62 it leaves the seat by RM-58's procedure and the agents' token
  (D-295 (1)), and Adrian archives its repository on GitHub, which deletes nothing (z. 29).
- **S-6.** The WSL setup builds B0 to B4; B5 is done on the seat (D-297 (4)).

**Decided by Adrian** (2026-12-21, D-299: "obie domyślne opcje"): Q-A (1) and Q-B yes.

- **Q-A. What the public repository shows of Limen's development.** (1) One commit per release, without `spec/`. Pro: no
  ticket, review or intermediate commit becomes public, and a scan hit never sits in published history. Con: outsiders see
  what changed, not why. (2) The whole history with tickets. Pro: the development stays as open as the rebuild was. Con:
  every remark from his projects that reaches a ticket is public for good, and one bad commit blocks every later release.
  (3) Only the private repository, with root deploying from it. Pro: one repository. Con: root needs a credential, and
  "public and stays so" (`../input/prompt.md`) falls. Chosen: (1).
- **Q-B. A tenth sentence of Limen's vision for G-2.** Chosen: yes; RM-57 writes it, in the sense "Limen is developed
  through Limen itself, from ticket to release", and he lands it with the vision as an owner file.
