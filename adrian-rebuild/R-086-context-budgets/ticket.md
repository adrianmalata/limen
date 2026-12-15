<!-- PL: Ticket R-086 (etap 9, T-09, M-13, D-267 (7)): budżety tokenów tekstu stałego z pomiaru końcowego plus 10 %:
wiadomości kontekstowej każdej roli, stałej części zadań badawczych i, nowo, stałej części pakietu członka grupy oraz
każdej rundy. Przed pomiarem szablon workera traci dwa zdania, które gwarantuje już kod, a trzecie nazywa sekcję
`Prior findings`; nagłówek wake'a checków dostaje granicę z rejestru limitów. Stan: napisany 15.12 przy `72b253ec`,
do pracy delegowanej. -->

# R-086 Context-message budgets from the final measurement
Vision: V-6

## Problem

- T-09 (`taste.md`), quoted: "Each role's Limen context message (A-086) has a hard token budget checked by a test; the
  budget is set by a measurement at the end of the rebuild, plus 10 %; a sentence over the budget enters only when
  another one leaves (z. 31). … when code already guarantees the source, the sentence leaves."
- M-13 (`plan.md` → `## Measurement`): "Token budget of each role's context message (T-09) | the budget test of R-114
  … | the size at the close of stage 4 | set by R-086 to the size measured then + 10 % (T-09)". D-142 V-5 (a): "a
  budget per role in ≈tokens (bytes/4), every module on, no headroom until R-086".
- D-143 (4), quoted: the research tasks' "T-09 bound moves to the fixed part of each research task (the preamble, and
  the judge's rule file) at its size at R-078 (R-086 sets the final values, M-13)".
- D-267 (7), quoted: "R-086 sets token budgets for the fixed part of a group member's packet and of each round's
  continuation, as `TASK_BUDGETS` does for the research tasks (course check §6 item 4); R-086 depends on R-220".
  `evidence/course-5.8.md` §6 item 4: "R-086's budget test covers the fixed parts of the member packet and the final
  continuation."
- D-272, quoted: V-6 reads "Every standing instruction Limen needs a model to read arrives within a token budget per
  role in one frozen context message per session and, for a group member and a research run, in its task's fixed part,
  …"; "a 'standing instruction' is a rule of a role, not the content of a task, so the lines code adds to other jobs'
  tasks are outside it. The budget of a group's fixed text comes with R-086 (D-267 (7))."
- At `72b253ec`:
  - `test/runtime/context-message.test.ts:629-653`: `BUDGETS` (coordinator 8,156, worker 2,804, reviewer 2,202,
    quality 1,551, team 1,546), each "with no headroom … R-086 sets the final values (M-13)"; the count is
    `Math.round(Buffer.byteLength(message, "utf8") / 4)` with every module on and the bridge not isolated, so no
    project file (`AGENTS.md`, `CLAUDE.md`) is in it.
  - `test/research/engine-run.test.ts:506-522`: `TASK_BUDGETS = { researcher: 302, judge: 551 }`, the same count over
    the researcher's preamble and the judge's preamble with the synthesis rule (`judgeFixedPart`, `:462`), "with no
    headroom … R-086 sets the final values (M-13)".
  - A group member's packet (`src/job/group-packet.ts`): `memberPlace` (`:71`) is the contract of
    `templates/group-member.md` (the text before its first `## Round:`) and the run's values (root, group id, team,
    feature, the `limen` path, a team's worker allowance with its route, the ticket's, brief's and approach note's
    lines from `packetFiles`, each only when its file exists); a team's first job adds `roundInstruction` (`:44`, the
    line `Round <n> of <m>: <name>. ` with the round's section) and `roundEnd` (`:37`). A round's continuation's fixed
    text is `memberPlace` and `roundPrompt` (`src/job/group-rounds.ts:192`, `:210`): the round's instruction, in
    `final` the synthesis rule (`synthesisRule`, `src/runtime/context-message.ts:254`), the line `Team results (read
    them; check claims against the code):`, one line per earlier result with its path, branch and worktree, and
    `roundEnd`. The template's rounds are `draft`, `critique`, `revise` and `final`. No test bounds any of it.
- Notes of `## Tickets` for R-086:
  - R-182 OP 1, R-183 OP 4: `templates/worker.md` at HEAD, line 14 "Match the shape of the task … A task that names no
    shape is a slice", though no task built by code names a shape (a survey is known from its criteria section,
    `criteriaSection`, `src/job/spawning.ts:708`); line 17 "A spec path in the task that does not exist is a fault of
    the task", though spawn refuses a ticket its base commit lacks (`TICKET_NOT_AT_BASE`,
    `src/job/spawning.ts:1165-1168`) and a group member's packet names the ticket only when its file exists
    (`packetFiles`, `src/job/group-packet.ts`); line 9 "read the ticket, the findings file if there is one", though the
    task names it as `Prior findings` (`PRIOR_FINDINGS`, `src/job/prior-findings.ts:24`: a spawn's section
    `## Prior findings`, a continuation's line `Prior findings: main:<path>`), read with `git show main:<path>`. "R-086
    … cuts or rewrites lines 14 and 17 and names the section in line 9 before it measures the worker's message."
  - R-196 OP 1: the check wake's header (`checkHeader`, `src/project/project-wake.ts:306-333`) puts one
    `gh api repos/<repository>/actions/runs/<id>/jobs --jq …` command per failed run of the check record into one line
    with no bound; the record holds up to `PAGE`, 100 runs (`src/runtime/checks-step.ts:42`), so the header can reach
    about 13 KB, which the wake hook injects whole. "R-086 … gives that header a bound of the registry (T-10): the
    commands of the first runs, the count of the rest, and the commit's checks page, which the header already names,
    for the whole." T-10: "Content fetched by a command … always says, when cut, how much was left out and where the
    whole is"; the registry is `src/limit-registry.ts`, whose table `docs/setup.md` holds between its limits markers.
  - R-151 OP 1: whether Claude Code's built-in `cc-plugin-agents-md@builtin` reads `AGENTS.md` under the bridge, so a
    project with `AGENTS.md` alone gets it twice; "R-086 reads it there [the raw request on the seat] before it fixes
    the budgets". Decision 1.

## Change

1. Tests first, each failing at `72b253ec`:
   - `test/project/project-wake.test.ts`: a check record with more failed runs than `check-wake-runs` (Change 4)
     gives a header with the `gh api …/runs/<id>/jobs` command of the first `check-wake-runs` runs in the record's
     order, then one part that says how many more failed runs there are and that the checks page lists them all, then
     the job log's line and `open a fix ticket`; a record with exactly `check-wake-runs` runs has no such part. The
     existing header tests stay.
   - `test/runtime/context-message.test.ts` and its goldens `test/runtime/context-message/worker.md`,
     `worker-continuation.md` and `worker-picture.md` (and any other golden that holds the worker's preamble):
     Change 2's text.
   - `test/job/group-packet.test.ts`: "T-09: the fixed part of a group member's packet and of each round's
     continuation is at most its budget", against one table with an entry `contract` (a worker's packet) and one per
     round of `templates/group-member.md` (a team's packet or continuation in that round), and a test that every round
     the template holds has an entry, so a new round gets a budget. The measured text is Limen's own, built by the
     functions the packet and the continuation use: the contract; for a round, the contract, the round's instruction
     with `roundEnd`, in `final` the synthesis rule, and the results' heading line. It holds none of a run's values
     (paths, ids, the route, the approach note, the results' lines), so its count is the same on every machine.
2. `templates/worker.md`: line 9 names the findings the task gives under `Prior findings` and how they are read
   (`git show main:<path>`, since the job's branch does not hold the file), keeping its `<!-- judgment -->` mark;
   lines 14 and 17 go, since code guarantees their sources (Problem); the section's source comment names R-182,
   R-183 and R-086.
3. Budgets, after Change 2: measure the five roles' context messages as the budget test counts them, the two research
   tasks' fixed parts and the group entries of Change 1; each budget is its measured size plus 10 %, rounded up. The
   ≈token count and the 10 % come from one function that the three test files share (T-25), in an existing helper
   module of `test/`. The comment above each table gives the measured sizes, the rule of T-09 (a text that would pass
   the budget enters only when another leaves, or a raise recorded in `plan.md` → `## Decisions`) and no "R-086 sets
   the final values" or "no headroom".
4. `src/limit-registry.ts`: a limit `check-wake-runs`, 5 `runs`, enforced at `src/project/project-wake.ts`
   `checkHeader`, with its reason and the test of Change 1; `checkHeader` reads it with `limitValue`; `docs/setup.md`'s
   generated table and `docs/commands.md`'s paragraph **Checks** describe the bound.
5. `outcome.md` records the measurement (each size before at `72b253ec` and after Change 2, and each budget).

## Out of scope

- Whether Claude Code loads `AGENTS.md` a second time under the bridge (R-151 OP 1): a seat check of 9.1 (Decision 1).
- The fixed lines of the turn cue and of tool results, which come with each turn or call (A-077, R-204).
- The text a coordinator writes into a task (the approach note, the brief, an instruction) and the run's values in a
  packet: content of a task, not a standing instruction (D-272).
- Any other template's text, and moving the budgets into the limit registry (R-114 keeps them in the budget tests,
  T-09's Check).

## Acceptance

- AC-1: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-2: `node --test test/job/group-packet.test.ts test/job/group-rounds.test.ts test/research/engine-run.test.ts` → exit 0.
- AC-3: `node --test test/project/project-wake.test.ts test/limit-registry.test.ts test/templates.test.ts test/structure.test.ts` → exit 0.
- AC-4: `git grep -n -e 'Match the shape of the task' -e 'A spec path in the task that does not exist' -e 'the findings file if there is one' -- templates test/runtime/context-message` → exit 1.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/project/project-wake.ts src/limit-registry.ts src/job/group-packet.ts src/job/group-rounds.ts test/references.ts test/runtime/context-message.test.ts test/research/engine-run.test.ts test/job/group-packet.test.ts test/project/project-wake.test.ts` → exit 0.
- AC-7 (judgment): every budget equals the size `outcome.md` measured at this ticket's tree plus 10 %, rounded up;
  the group entries count Limen's own text alone; the worker's template keeps no sentence whose source code
  guarantees.

## Migration

None: no format on disk, command or hook changes; a session started before the change keeps its frozen context message.

## Risk

- A budget with 10 % headroom lets a role's text grow by that much without a record; T-09 sets that margin.
- Removing two worker sentences may change how a worker opens a task: `unmeasured` (M-05, 9.1).

## Rollback

`git revert $(git log --format=%H --grep='^R-086:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-118` under D-183 and D-186, Adrian's to overturn): R-151 OP 1 is not read
   before the budgets, since no seat is reachable from this session and the answer changes no budget: the budget test
   counts Limen's message with the bridge not isolated, so no project file is in it (Problem), and a second copy of
   `AGENTS.md` from Claude Code would sit outside the message. The main session adds the check to `plan.md` →
   `## Deployment` 9.1 (M-02's raw request of a job in a project with `AGENTS.md` and no `CLAUDE.md`); a doubled file
   is a fix ticket then.
2. 2026-12-15 (settled under D-183): `check-wake-runs` is 5. A commit's checks are one run per workflow, so a
   project's usual failure names one to three runs whole, while 100 runs (the record's bound) of about 130 bytes each
   would reach 13 KB; 5 commands are about 650 bytes, and the checks page holds the rest (T-10).
3. 2026-12-15 (settled under D-183): the group entries count the template's texts through the packet's own functions,
   not a whole packet of a fixture run, since the run's values (the package path, the temporary root) differ between
   machines and a coordinator's approach note is no standing instruction (D-272); `TASK_BUDGETS` counts the research
   texts the same way (`judgeFixedPart`), without the paths of `judgePart`.
4. 2026-12-15 (the implementer's `BLOCKED` before its first edit; settled by `limen-rebuild-118` under D-183 and
   D-186, Adrian's to overturn): Change 2's "names R-182, R-183 and R-086" is replaced. The section's source comment
   of `templates/worker.md` → `## How to work` reads `<!-- source: AU-112, AU-125, AU-127, T-08, T-14, T-28, A-044,
   T-05, D-215, A-035, removed by R-086 (T-07) -->`: `A-035` is the source of line 9's `Prior findings`, and
   `removed by R-086 (T-07)` marks lines 14 and 17, whose sources T-07's task builder guarantees (the criteria
   section, `TICKET_NOT_AT_BASE`). T-09 defines a source as an incident, an A-NNN or a T-NN, and the scan of
   `test/templates.test.ts` (R-084) accepts only those kinds or `removed by R-NNN (<ID>)`, as `templates/reviewer.md`
   line 2 does (`removed by R-162 (A-031)`); `outcome.md` names R-182 and R-183 as the notes' origin. The scan does
   not change. Rejected: (b) `R` as a source kind, which widens a check outside `## Change` against T-09; (c)
   `removed by R-182 …`, which says those tickets changed the template, which they did not.
5. 2026-12-15 (settled under D-183, from the same reply's open points): (1) `src/job/group-packet.ts` exports the
   contract (`memberPlace` uses it) and `src/job/group-rounds.ts` the results' heading line as a constant, so the
   group entries measure the text the code builds; AC-6 lints both. (2) The ≈token count and the 10 % go in
   `test/references.ts`, whose tables hold the measured sizes and derive each budget as their size × 1.1, rounded up,
   so AC-7's equality holds by construction; AC-6 lints it. (3) The header's "more" counts the record's runs past
   `check-wake-runs` (`runs.length` − 5), not `failed`, since the commands name runs.
