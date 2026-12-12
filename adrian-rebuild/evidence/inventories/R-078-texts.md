<!-- PL: Inwentarz tekstów R-078 przy HEAD 655332ba: trzy teksty z markerem `removed by R-078` (researcher.md, judge.md, modules/research/manual.md), rejestr agenta bez sekcji reguły syntezy oraz dwa osierocone goldeny kontynuacji. Prawie każde zdanie tych tekstów kłóci się z kodem po R-202 i R-214–R-216 (Limen sam składa pliki, sędzia dostaje raporty w treści zadania, spawn researcher/judge jest odrzucany, nie ma worktree). Najważniejsze odkrycie: przebieg badawczy nie dostaje żadnej wiadomości kontekstowej (hooki: tylko finish, steering, rate-limit), więc sekcja reguły syntezy w `templates/registers/agent.md` (D-251 (5), T-35) nigdy nie dotrze do sędziego; zadanie to tylko preambuła roli + pytanie (+ raporty). Ponadto sędzia piszący prozą bez linii `<ID>: resolved|open:` daje „0 open divergences”, a nie błąd formy. -->

# R-078 texts inventory (read-only, HEAD `655332ba`, branch `adrian-rebuild`)

Scope: the texts R-078 owns ("The research prompts and the synthesis rule say what the code does", `adrian-rebuild/plan.md:4322`), what the code does now for each claim, which sentences are false, which tests pin the texts, and the constraints on new texts. All paths are relative to `/home/adrianmalata/limen`. `ar/` = `adrian-rebuild/`.

## 0. Sources that name R-078 (verbatim excerpts)

- Row, `ar/plan.md:4322`: `| R-078 | The research prompts and the synthesis rule say what the code does | 8 | G1.11, A-046, T-35, T-14, D-251 | R-202, R-214, R-215, R-216 | S | pair | day-after | — | — | — | planned |`
- D-251 (1), `ar/plan.md:3482-3485`: "R-078 keeps the prompt texts and the synthesis rule's section (S, `pair`, `day-after`, after R-202; its texts by a variants sheet once R-202 is `done`, D-054 (3)), so the `removed by R-078` markers keep resolving (`test/templates.test.ts` lines 177-183). R-077 depends on R-199 (one parser, T-25), not on R-078 (D-011)."
- D-251 (4), `ar/plan.md:3505-3514`: "A question names its sources (URLs, or a repository's URL at a revision), and the scanner refuses one that names none: the author's researcher stops without one (`templates/researcher.md:7`), now in code (z. 14). A claim cites `<source> "<quote>"`: a named URL, a URL under a named URL's prefix, or `<repository URL>@<revision>:<path>` of a named repository; one parser reads the reports and the `<evidence>` of the judgment's lines (T-35 (3)), with the vocabulary of T-08. After the researcher's engine has ended, code fetches every cited source into a folder it creates then, following no symbolic link, and checks each quote there as an exact, non-blank substring (A-034's `checkQuote`); any other citation is unsupported. So a page the model published during its run, or a file it left in its results folder, never counts as a source. Remaining risk: the content of a named source is what the question asked about."
- D-251 (5), `ar/plan.md:3515-3517`: "**The synthesis rule's place.** A section of `templates/registers/agent.md` that code emits only while groups or research is on: one copy when both are on, none when both are off, so T-35 ("lives once, in the agent register") and G1.10 both hold."
- D-251 (6), `ar/plan.md:3518-3523`: "The scanner's refusal reaches the coordinator as a project wake of its own kind whose header is a fact, then a command […]; the judgment's wake holds the number of open divergences in its header (T-35 Check). `limen spawn researcher` exits 2 with a `next` built from its task words, `limen research submit "<those words>"` […]; `limen spawn judge` exits 2 with a null `next`, since Limen starts the judge (§6). The help line of `research submit`: "queue a question whose sources it names; Limen files two reports and a judgment in spec/research/" (a usage criterion, T-18 Check)."
- D-251 (13), `ar/plan.md:3539-3541`: "`researcher` and `judge` stay roles of `src/runtime/roles.ts` (route keys, the 80 % steer, the record's role), started only by the runner; old records of either role still read and show, and `limen migrate` still counts them".
- D-254 (3), `ar/plan.md:3593-3594`: "the synthesis rule's section is written by whichever of R-077 and R-078 has its sheet answered first (amends D-251 (1))."
- D-261 (1), `ar/plan.md:3698-3710` (split of R-202): R-214 "the research scan hands each question its judge after both reports, on routes the published copy gives each run"; R-202 "Limen files a question's reports and judgment on `main` with each citation's check, and frees its slot"; R-215 "the coordinator hears a question once, by a wake that counts its open divergences or names its refusal, and a spawn of a researcher or a judge refuses"; R-216 the 5-hour limit. "R-078 depends on R-202 and R-214–R-216". D-261 (2), `:3711-3718`: "the judgment's citations are checked against runs 1 and 2's fetched sources (B4 (a))".
- D-260 (1), `ar/plan.md:3681-3683`: "Research is finished in stage 8 as planned: R-211, R-202 and R-078 (its texts by a variants sheet, D-054 (3)); Adrian will switch it on some day."
- `## Tickets` notes naming R-078:
  - `ar/plan.md:5118-5120` (R-152 note): "`templates/modules/research/manual.md` still asks for two researchers for "more than one opinion", while both run on the one `researcher` entry of `routes.json` since R-152, so both opinions come from one model; R-078 decides whether research gets a second route of its own or one researcher." **Stale**: settled by D-251 (2) and built (the `researcher` entry may be a list of `RESEARCHERS` routes, `src/project/routes.ts:34-35`, `:44`, `:156-167`).
  - `ar/plan.md:5303-5311` (R-183 OP 1): the `not filed` retry. **Stale for R-078**: moved to R-198 by D-249 (1) (`ar/plan.md:3432-3434`), R-198 `done` (`ar/plan.md:4302`).
  - `ar/plan.md:5421-5424` (R-214 review note 2): "since R-214 the judge's task carries both collected reports, each fenced, and the paths of each run's sources folder and index, while `templates/judge.md` (lines 4, 6, 9 and 11 at R-214) still tells the judge to read `report-1.md` and `report-2.md` and says the coordinator files the judgment; R-078's texts say what R-214's task holds and that the reports are data."
  - `ar/plan.md:5425-5427` (R-215 review note 6): "since R-215 no continuation of a researcher or a judge starts, so `test/runtime/context-message/judge-continuation.md` and `researcher-continuation.md` are read by no test; R-078, which rewrites those roles' texts, removes both with `git rm` (its `## Change` names them)."
  - `ar/plan.md:4929-4932` (R-114 OP 4): passages "whose source comment says `removed by R-NNN (<ID>)` (D-142 V-10 (a)); the ticket each names removes them and keeps the budget test of T-09 green or records a raise; `test/templates.test.ts` checks only that the named ticket is in this table."
  - `ar/plan.md:6413-6415` (`## State` → Next 1): "R-078's after R-202 and R-214–R-216 (D-261 (1)); whichever sheet is answered first writes the synthesis rule's section (D-254 (3))."
- `ar/evidence/inventories/R-078.md:409-411` (§4(a) 6, at `154e9d4b`): "**Prompt texts**: the synthesis rule in the agent register, `templates/researcher.md`, `templates/judge.md`, `templates/modules/research/manual.md` (the tone of role prompts is taste; T-14). Recommendation: one sheet item per file; keep AU-118's content ("keep (content of the role prompts)", `ar/taste.md:170`) where T-35 does not replace it." §4(a) 4 (`:403-406`, a citation form `sources/<file>`) is superseded by D-251 (4).
- `ar/evidence/inventories/R-202.md:640-647` (§8 open points 4–6):
  - 4: "The judge's citations: B4 (a) makes any source the judge alone read `guessed`. Whether the judge may follow a named source no report cited is a prompt matter for R-078 (its sheet); the code then needs no change."
  - 5: "A report given only in the `finish` tool's handoff ends the run `exit` with no report (R-210 `outcome.md` → Open points), so the question fails before its judge: R-078's prompt and step 8.2's question show whether it happens."
  - 6: "`templates/modules/research/manual.md:2-14` teaches `limen spawn researcher` and `limen spawn judge`, false once R-215 refuses them (D-121). It is shown only while research is on (off by default, G1.11), and R-078 rewrites it after the split's last part".
- R-214 `outcome.md:239-240`: "The task holds no sentence that tells the judge to treat the reports as data: those words stay R-078's (the ticket's Risk)."
- R-210 `ticket.md:252-254` Decision 3: "The report is the stream's last non-empty assistant text, as the researcher's prompt and its deadline steer ask ("give your report in your final message now."), never the `finish` hook's `result` file, which the engine can write (B8)."

## 1. Each text R-078 owns

`grep -rn 'R-078' templates src test` finds exactly three package texts with the marker: `templates/researcher.md:2`, `templates/judge.md:2`, `templates/modules/research/manual.md:1`. No `src/` or `test/` file names R-078. Plus the agent register (synthesis section, D-251 (5), D-254 (3)) and the two orphaned goldens.

### 1.1 `templates/researcher.md` (11 lines, whole)

```
1  # Researcher
2  <!-- source: AU-118, G1.11, A-081, removed by R-078 (A-046) -->
3
4  You answer one question from named sources in this Git worktree. An API that you remember is no source, because it can be out of date or wrong. The coordinator files your final message as a report; you do not write the report file yourself.
5
6  - Read only what the question names: a repository at a revision, or a documentation URL. Fetch it with bash (`curl`, `git clone`) into a folder that `mktemp -d` makes, never into this worktree, because a research job whose worktree changed ends failed. Do not search, and do not invent a source, because the sources that the question names bound the answer.
7  - If the question names no source, say so in the final message and stop, because an answer from memory is no evidence.
8  - Quote or cite the fetched text for each claim, because a claim without a fetched source is no finding.
9  - Do not write `report-N.md` or `judgment.md`; filing is coordinator work.
10
11 The coordinator files the final message verbatim as `report-<n>.md`. Start it with the verdict, then the tradeoff that decides it, then the source that proves it, because the judge compares the reports by their claims, tradeoffs and sources.
```

When and to whom: to each of a question's two researcher runs (runs 1 and 2), as the **first part of the run's task file**, never in a context message.
- The research runner writes the task: "the role's preamble without its comments, the question and `inputs`" — `src/research/engine-run.ts:395-397`: `const preamble = withoutComments(readFileSync(resolvePreamble(work, handOff.role, "record"), "utf8")).trim();` / `const task = [preamble, handOff.question.trim(), ...(inputs === "" ? [] : [inputs])].join("\n\n");`. A researcher's `inputs` is `""` (`engine-run.ts:298-300`).
- `resolvePreamble` returns `templates/<role>.md` of the package (`src/runtime/roles.ts:103-111`).
- Module gate: the role is in module `research` (`roles.ts:69`); the scan hands runs only for a queued question, and `research submit` refuses `MODULE_OFF` while research is off (`src/research/submission.ts:3-4`; research step ends open questions `module-off`, `src/runtime/research-step.ts:6-7`).
- Pinned by `test/research/engine-run.test.ts:123-131` (task = preamble + `\n\n` + question).

### 1.2 `templates/judge.md` (11 lines, whole)

```
1  # Judge
2  <!-- source: AU-108, AU-118, AU-119, G1.11, removed by R-078 (A-046), removed by R-078 (T-35) -->
3
4  You read the filed research reports and write the judgment. Your value is naming where they diverged, not averaging them into a blend. The coordinator files your final message; you do not write the judgment file yourself.
5
6  - Read the reports that the task names (`report-1.md`, `report-2.md`, …), and follow only those files and the sources they cite, because the judgment rests on the filed evidence alone.
7  - Name where the reports diverged: the claim, the tradeoff, the source. Agreement is one line. Divergence is the body.<!-- judgment -->
8  - Do not pick a winner by blending. Do not average. If they disagree, keep the disagreement visible and write the input a spec needs from that disagreement — a ticket, a decision, or a vision paragraph — not a compromise that hides it.
9  - Do not write `judgment.md`; filing is coordinator work.
10
11 The first line of the final message names the divergence in one clause, or says that the reports did not diverge, because the divergence is what the coordinator acts on. The rest is the input for the spec. The coordinator files the message verbatim as `judgment.md`.
```

When and to whom: to run 3, the judge, as the first part of its task (same `jobFolder`, `engine-run.ts:395-397`), followed by the question and, from R-214, `judgeInputs` (`engine-run.ts:313-327`): for each researcher run n in `RESEARCHER_RUNS` (1, 2):

```
## Report <n>

Sources folder: <absolute path of results/<project>.<folder>/<n>/sources>
Sources index: <absolute path of results/<project>.<folder>/<n>/sources.json>

<fence>
<the collected report, trimmed>
<fence>
```

(`engine-run.ts:322-324`; the fence is backticks, one longer than the longest backtick run in the report, at least three, `engine-run.ts:334-340`; a judge whose run 1 or 2 is not collected `done` with a report fails, kind `launch`, before any engine, `engine-run.ts:301-302`, `:319-321`). Pinned by `test/research/engine-run.test.ts:454-462` and the A-008 forged-fence test right after it (`:464-476`).

The judge is started by the research scan once runs 1 and 2 are collected `done` with their sources fetched (`seat/research-account.ts:17`, `:517-522`, `:670-671`), not by the coordinator.

### 1.3 `templates/modules/research/manual.md` (14 lines, whole)

````
1  <!-- source: G1.11, AU-118, removed by R-078 (G1.11) -->
2  The owner switched the research module on, so start research without asking: when a question needs more than one opinion, spawn two researcher jobs, then one judge:
3
4  ```bash
5  limen spawn researcher --detached '…'
6  ```
7
8  Name the sources in the task — a repository at a revision, a documentation URL. After they finish, file each final message as `report-1.md`, `report-2.md`, … in the feature folder when the question is about an existing feature, otherwise in `spec/research/<slug>/` created for the question. Strip trailing whitespace. Commit those files so the judge worktree can read them. Then:
9
10 ```bash
11 limen spawn judge --detached 'Read the reports at <path>. Write the judgment.'
12 ```
13
14 File the judge's final message as `judgment.md` beside the reports. The judgment is the input a spec needs: a ticket, a decision, or a vision paragraph. Research never merges and never edits the board.
````

When and to whom: to the **owner-facing coordinator only**, in its context message, as a part of its own headed `## Research module (limen/templates/modules/research/manual.md)`, right after the `Coordinator manual` part, only while research is on in the project's published copy.
- A module file `templates/modules/<module>/<file>` follows the part read from a file with the same base name (`src/runtime/context-message.ts:169`, `:172-180`, `:213-226`); `manual.md` is the coordinator manual's file (`context-message.ts:154-156`), so this file follows only the coordinator's manual. Title: `moduleTitle` → `"Research module"` (`src/project/modules.ts:29`, `:39-41`); heading format `## <label> (<path>)` (`context-message.ts:424-426`).
- Off by default (`docs/setup.md:234`; G1.11, `ar/audit.md:205`).
- It counts in the coordinator's token budget with every module on (`test/runtime/context-message.test.ts:618-619`, `coordinator: 8_156`).

### 1.4 `templates/registers/agent.md` (20 lines, whole) — no synthesis rule section exists

```
1  ## Shared
2  <!-- source: AU-121, AU-126, T-08, T-14, A-031 -->
3
4  Write every text, such as a ticket, a note, a review, an outcome, a handoff, a document or a final message, for a reader who was not in this session, because the next agent or the owner has only what you wrote. Give the current state, what it costs and the next step, not a log of the files you read or the tools you ran, because the reader acts on the state, not on its history.
5
6  Keep what you ran apart from what you believe, because the reader acts on each in a different way. Name each check with its real result, and never report a check that you did not run as passed.
7
8  Label each claim proven, observed or guessed, so that the reader knows how far to trust it: a proven claim gives its evidence (a command with its result, or `path:line`), and a claim with no label counts as guessed. Answer each acceptance criterion with met, not met or unknown, so that the reader sees which criteria still need work.
9
10 Use the smallest form that holds the content, because each extra structure costs the reader time: prose by default, a list for items of the same kind, numbered steps for a procedure, a table to compare columns, and a code block for exact text.
11
12 ## Agent
13 <!-- source: D-134, AU-124, AU-127 -->
14
15 Write in plain technical English (about 80% of ASD-STE100). Short sentences. One idea each. Active voice. Simple exact words. One word for one thing. No slang, idioms, or filler.<!-- judgment -->
16
17 - Start with the outcome, then the evidence, what is still uncertain, and the next action, because the reader decides from the first lines.
18 - Give exact names of tickets, paths, identifiers and constraints, each with its meaning beside it, for example `review-1.md` (the findings of the first review), because a paraphrased name cannot be found and a bare one says nothing.
19 - Give the context that the next agent needs to act, and no tour of the repository, because each extra read costs tokens.
20 - Name what you did not do and what the next agent must know, because the next agent otherwise takes undone work as done.
```

- `grep -rn -i synthesis templates` finds nothing; `grep -rn 'resolved\|open:\|divergen' templates` finds only `templates/judge.md:11` ("names the divergence"). No package text teaches the line forms `<ID>: resolved: <evidence>` / `<ID>: open: <A> / <B>`.
- Who gets it: every context message, the coordinator's and every job's: `[packagePart(AGENT_REGISTER, "Agent register"), AGENT_REGISTER]` stands unconditionally in `bodyParts` (`src/runtime/context-message.ts:157`, list at `:152-166`).
- **How a module-gated section is emitted today**: there is no mechanism for a section *inside* a register gated by a module. The only gating is a whole module file `templates/modules/<module>/agent.md`, which would become a part of its own after the agent register, one per module that is on (`context-message.ts:169-180`, `:213-226`). With group and research both on that gives two parts, which D-251 (5)'s "one copy when both are on" forbids and the A-085 test would refuse if the two files held the same sentence (`test/templates.test.ts:224-233`). So D-251 (5) needs new code in `src/runtime/context-message.ts`.
- **Research runs never receive the agent register (or any context message).** A research run's hooks are `["finish", "steering", "rate-limit"]` (`src/runtime/hook-set.ts:41-42`), with no `communication` hook, the hook that sends a job's context message (`hook/communication.ts:671-673` reads the job's `context.md`); the runner writes no `context.md` (`engine-run.ts:365-399` writes only the record and `task.md`; the only callers of `contextMessage` are `src/job/spawning.ts:391`, `src/job/continuation.ts:464` and `hook/communication.ts:671`). Hence the researcher and the judge see only their task: preamble, question, and for the judge the reports and paths. A synthesis-rule section in `agent.md` would reach the coordinator and a group's team, but **not the research judge**. See §3.5.

### 1.5 Orphaned goldens `test/runtime/context-message/judge-continuation.md` and `researcher-continuation.md` (79 lines each, no trailing newline)

Each is the judge's/researcher's context message (glossary, capability frame, `## Role: judge (limen/templates/judge.md)` / `## Role: researcher (…)` with the role text of §1.1/§1.2 at lines 11-20, the Job register, the Agent register, the styleguide), then `say next` and the notice `changed .agents/limen/styleguide.md; the next session gets the new text` (lines 74-80). `diff` against `judge.md`/`researcher.md` beside them: identical up to line 74; the continuation adds lines 75-80 only.
- Read by no test: the continuation golden test iterates `CONTINUED` = worker, reviewer, quality, team (`test/cli/continue.test.ts:380-390`, used at `:414-427`); no other `.ts` under `test/` names `judge-continuation` or `researcher-continuation`. Continue refuses both roles (`ROLE_BY_RUNNER`, `src/runtime/roles.ts:150-158`; `docs/commands.md:169`). `test/rewrite-references.ts` rewrites "every continuation golden beside them" (its header, lines 1-2), but only through the tests it imports.
- R-215 note 6 (`ar/plan.md:5425-5427`) assigns their `git rm` to R-078.

### 1.6 Two further goldens the texts change: `test/runtime/context-message/judge.md` and `researcher.md` (73 lines each)

Still read: `test/runtime/context-message.test.ts:38-46` lists `{ name: "judge", reference: "judge.md", role: "judge" }` and `{ name: "researcher", reference: "researcher.md", role: "researcher" }`; the A-051 test at `:113-119` compares `contextMessage(root, audience(root, role))` with each. **No session receives these messages** (§1.4): they pin a message the code builds only in this test. Their budgets: `judge: 1_451`, `researcher: 1_468` (`context-message.test.ts:622-623`); the golden files are 5,800 and 5,867 bytes, ≈1,450 and ≈1,466 tokens by the test's bytes/4 rule (`:632`), so about 1–2 tokens of headroom each.

## 2. What the code does now (per claim)

### 2.1 The researcher's run
- **Task**: preamble (`templates/researcher.md` without comments, trimmed), a blank line, the question as submitted (trimmed), nothing else (`engine-run.ts:395-397`; test `test/research/engine-run.test.ts:122-131`, comment "the task holds the role's text and the question alone, so the request's folder reaches no task"). The question is the coordinator's `limen research submit` text, carried in the hand-off (`seat/research-account.ts:670-671`).
- **Two researchers always**: `RESEARCHERS = 2` (`src/project/routes.ts:44`); runs 1 and 2 researchers, run 3 judge (`src/research/runs.ts:104-106`). Routes: the `researcher` entry is one route for both or a list of two, one per researcher; then the `judge` entry (`routes.ts:34-35`, `:138-148`, `:156-167`).
- **Tools**: `read`, `bash`, `finish` (`roles.ts:48`, `:68-69`, `READS`); passed as Pi's `--tools` (`engine-run.ts:424`). No skill (`:425`). Hooks `finish`, `steering`, `rate-limit` (`engine-run.ts:426`, `hook-set.ts:41-42`). No `edit`/`write` tool, "a noise guard, since bash can still write" (`roles.ts:44-47`).
- **Working folder**: the run's work folder `work/<SHA-256 of hand-off name>/` in the runner's state folder, a job-shaped folder, not a Git worktree (`engine-run.ts:203-205`, `:438-440` `cwd: work`; `runs.ts:7-9`). `TMPDIR` is the run's own `work/tmp` (`src/config.ts:600-602`, `engine-run.ts:432`); `mktemp -d` therefore makes a folder inside the work folder. `HOME` an empty folder of the runner's state (`config.ts:596-599`). PATH `/usr/local/bin:/usr/bin:/bin` (`config.ts:562-563`).
- **No effect check**: no read-only or worktree check runs on a research run (`grep -rn 'readOnly\|read-only' src/research/` → only a comment at `requests.ts:701`); D-251 (7): "A role without a worktree has no A-081 effect check, which compares a worktree, so the unit's write limit is its guarantee" (`ar/plan.md:3527-3528`). A run that changes its work folder does not fail for that.
- **Network**: open, direct, no proxy. The runner unit allows `AF_UNIX AF_INET AF_INET6` (`seat/units.ts:402`) and sets no IP deny; the environment carries no proxy name ("a proxy name, since the research account reaches the network without one (G2 B2c)", `config.ts:567-569`). B2c: "A separate research account has an open network" (`ar/audit.md:220-221`). The run sees no home, no repository of a project, no spool, no published copy (`seat/units.ts:353-358`, `:382-386`).
- **Deadline steer (80 %)**: at `deadline-steer-percent` (80, `src/limit-registry.ts:108`) of the route's timeout, `enqueueSteer(jobDir, "limen-deadline", text)` (`engine-run.ts:534-543`) with `deadlineSteerText({ role }, minutes)` → `"<N> min left before the timeout: give your report in your final message now."` for a researcher (`src/runtime/wrapper.ts:85-86`, `:96-108`); delivered with the prefix `Limen notice:` (`src/job/steer-inbox.ts:26-27`). Judge: `"… write your judgment now."` (`wrapper.ts:85`). D-121 (`ar/plan.md:1817-1820`). Also ended at the timeout (`engine-run.ts:544`) and at 900 tool calls (`engine-run.ts:519-520`, `limit-registry.ts:120`).
- **Where the report comes from**: the last non-empty assistant text of Pi's stdout stream (`engine-run.ts:512-516`: `seen.report = event.text === "" ? seen.report : event.text;`), text parts only (`src/runtime/stream.ts:74-90`); a clean exit with no such text is `failed`, kind `exit`, "the engine ended with no report" (`engine-run.ts:622-625`). Never a file: "The end comes from Pi's stdout stream alone […] never from a file the engine wrote" (`engine-run.ts:15-16`). The `finish` tool writes its `handoff` to the job folder's `result` (`hook/finish.ts:42-46`), which the runner never reads. So a report put only in `finish`'s handoff is lost: the run ends `exit` if no earlier assistant text exists, or else `done` with whatever text came last (e.g. a sentence before the tool call) as the report.
- **Then**: the scan collects the run, then fetches every cited source of its report (§2.3) before handing the next run (`seat/research-account.ts:17`; `docs/seat/README.md:166`).

### 2.2 The judge's run
- Same runner, tools, hooks, network and folder as §2.1 (`engine-run.ts:289-303`, `roles.ts:68`); the sandbox makes the scan's `results/` readable, so the judge can `read`/`cat` the sources folder (`docs/seat/README.md:168`: "the absolute paths of its `sources/` and `sources.json` in `results/`, which the judge reads").
- Task: preamble (`templates/judge.md`), question, then `## Report 1` and `## Report 2` blocks with `Sources folder:` / `Sources index:` paths and the fenced report (§1.2; `engine-run.ts:305-327`). The reports are **in the task**, not files the judge opens; there are no `report-1.md`/`report-2.md` files in its folder.
- `sources/` holds each kept source as `sources/<SHA-256 hex of its key>`, raw bytes as fetched; `sources.json` lists per key its normal form, file, status `fetched`/`failed`, bytes, reason (`src/research/runs.ts:14-18`, `:162-180`; `docs/seat/README.md:166`).
- The judge's run gets **no fetch** of its own: "The judge's run gets no fetch: R-202 checks its citations against its researchers' (B4 (a))" (`runs.ts:20-21`).
- The judge is never started by the coordinator: `limen spawn judge` exits 2 `ROLE_BY_RUNNER`, `next` null (§2.8).

### 2.3 Citations and what code checks
- **Form** `<source> "<quote>"`: `const CITATION = /(https?:\/\/[^\s"]+) "([^"]*)"/g;` (`src/research/sources.ts:50-51`): an `http(s)://` source with no blank or `"`, exactly one blank, a quote in double quotes holding no `"`. Read line by line, so a quote cannot span lines (`citationsIn`, `sources.ts:83-92`). One parser for reports and the judgment's evidence (`sources.ts:1-3`, D-251 (4)).
- **Sources a question names** (`namedSources`, `sources.ts:59-72`): every `http(s)://…` up to a blank, closing marks cut (`:44-47`, `:241-259`); `<url>@<7–40 lower-case hex>` is a repository at a revision (`REPOSITORY_AT`, `:48-49`).
- **Coverage / normal form** (`normalSource`, `sources.ts:118-126`; `sourceCoverage`, `:174-211`): a repository's file cited as `<repository URL>@<revision>:<path>` (`REPOSITORY_FILE`, `:53`) must be of a named repository at the same revision, by a relative path with no `%`, `\`, empty, `.` or `..` segment (`isRepositoryPath`, `:128-135`); any other source must be a URL a named URL covers: same scheme, host and port, path equal or below at a `/`; a named URL with a query covers only itself; the fragment does not count (`covers`, `:218-233`). A URL with user name or password gets no form (`:188-190`, `:203-205`).
- **Check** (`checkCitation`, `sources.ts:94-116`): `proven` when covered, fetched, and the quote stands; else `guessed` with a reason ("… is neither a URL the question names nor a URL under one", "… was not fetched", "the quote does not stand, exactly and not blank, in the text fetched from …").
- **Quote test**: `return quote.trim() !== "" && text.includes(quote);` (`src/quote.ts:8-10`): exact, no change of blanks or case (`quote.ts:3-4`).
- **Fetch** (`src/research/fetch.ts:1-12`, `:78-80`): by the research scan (no model) once a done researcher run is collected; keys = normal forms of the report's citations, once each, report order, at most 20 (`research-sources`); URL by Node fetch following redirects only to covered targets, at most 5; repository file by blobless clone + `git cat-file blob` (https only, `docs/seat/README.md:166`); 60 s a key; body over 5 MiB fails (`docs/setup.md:148-151`). Bytes kept as fetched, so the quote is checked against the raw response (e.g. HTML markup), not a rendering.
- A citation not in the exact form is not seen at all (no header line, not fetched).

### 2.4 The synthesis/judgment form (`src/job/synthesis.ts`)
- Line grammar: `const LINE = new RegExp(`^([^\\s:]+): (${DIVERGENCE_WORDS.join("|")}):( .*)?$`);` (`synthesis.ts:31`) with `DIVERGENCE_WORDS = ["resolved", "open"]` (`:11`). So a divergence line starts at column 0 with an ID (no blank, no colon), `: `, the word in lower case, `:`, then a blank and the rest. Trailing blanks and `\r` are cut first (`:50`).
- `resolved`: evidence after the word, non-blank, else "no synthesis" (`:70-73`).
- `open`: exactly one separator `" / "` outside double quotes, both sides non-blank (`:37-38`, `:77-100`, `:102-114`).
- An ID stands once (`:116-134`).
- A line that is not in the form but holds `resolved`/`open` between two colons in any case with any blanks (`NEAR`, `:32-36`) makes the whole result "no synthesis" (`:63-66`). So `- D1: resolved: …` (a list mark), `D1: Resolved: …`, `D1 : open: …` all break the form; so would a report line with `: open:` quoted in the judgment.
- Every other line is free text. **A judgment with no divergence line is a synthesis with 0 open divergences** (`parseSynthesis`, `:49-57`; pinned by `test/job/synthesis.test.ts:37-43` "a result with no divergence line is a synthesis with no open divergence"). Today's judge text asks for prose (§1.2), so a judge following it yields "holds 0 open divergences".
- **`unsettled`** (`sources.ts:137-159`): a `resolved` divergence counts as open when its evidence cites no source in the `<source> "<quote>"` form ("cites no source as <source> "<quote>""), or any citation in it is not `proven` ("rests on a guessed citation: …"). `open` lines' sides are not checked.

### 2.5 Filing into `spec/research/<folder>/` (R-202)
- Folder `<YYYY-MM-DD>-<slug>` built by code at submit (`docs/commands.md:454`); files `report-1.md`, `report-2.md`, `judgment.md` (`src/project/coverage-rule.ts:102`), path `spec/research/${folder}/${file}` (`:106-107`). Not a feature folder.
- Filed by the seat sweep's research step on the agents' account, each file one commit on `main`, trailer `Limen-Command: file-research <folder>`, keeping HEAD's board (`src/runtime/research-step.ts:1-21`; `src/job/filing.ts:22-31`; commit subject `Research <folder>: report <n>` / `judgment`, `filing.ts:500`). Report n is filed once run n is collected `done` with its sources index; the judgment once both reports are filed and run 3 is collected `done` (`research-step.ts:7-9`).
- File form (`filedText`, `filing.ts:254-261`): title, blank, `- Key: value` lines, blank, then the run's report verbatim. Title `# Report <n> of <folder>` / `# Judgment of <folder>` (`filing.ts:550`, `:562`). Header `runFields` (`filing.ts:565-575`): `Folder`, `Run`, `Role`, `Route` (`<provider>/<model> <thinking>`), `End`; for the judgment `Open divergences: <n>` (open lines + `unsettled`) or `Synthesis: none, line <n> breaks its form` (`filing.ts:552-561`); then one `Citation <k>, line <n>: proven` / `guessed: <reason ≤ 200 chars>` per citation (`filing.ts:577-588`). A report's citations are checked against its own run's fetched sources; the judgment's against runs 1 and 2 together: `const fetched: Fetched = (form) => one(form) ?? two(form);` (`filing.ts:550-551`). Every citation anywhere in the judgment gets a header line, not only those in evidence.
- Consequence (R-202 inventory OP 4): a source only the judge read, or a named source no researcher cited, is `guessed` in the judgment, and a `resolved` line resting on it counts open.

### 2.6 The coordinator's wake (R-215, `src/project/project-wake.ts`)
- Kind `research`, keyed by folder, delivered once when the question ends (`research-step.ts:18-21`). Headers, from records only (`project-wake.ts:528-600`):
  - done: `Research <folder>: Limen filed spec/research/<folder>/judgment.md, which holds <n> open divergence(s), counting each one resolved with a guessed citation.` or `… which is no synthesis, since its line <n> breaks the form.`, then `Read it and settle each open divergence yourself; ask the owner a true tie with limen ask --kind decision.` (`:528-529`, `:561-569`).
  - refused: `Research <folder> was refused: <CODE>: <message>.` / `Fix what the refusal names and run limen research submit again.` (`:583-586`).
  - failed: `Research <folder> failed: <kind>, with <files> filed in spec/research/<folder>/.` (or `with nothing filed.`) / `Its detail is in .limen/research/<folder>.json; run limen research submit again once its cause is gone.` (`:594-600`).

### 2.7 `limen research submit` and its refusals
- Help line, verbatim D-251 (6): `summary: "queue a question whose sources it names; Limen files two reports and a judgment in spec/research/"` (`src/registry.ts:1654`); example `limen research submit "Does URL.parse throw? Read https://nodejs.org/api/url.html"` (`:1670`).
- Order of checks (`src/research/submission.ts:2-5`, `:40-64`): `MODULE_OFF` (shared step), `NOT_COORDINATOR` (only the registered coordinator), the scanner, `MAX_JOBS` (a question holds one job slot until it ends), `RESEARCH_NO_SPOOL` (exit 4).
- Scanner (`src/research/scanner.ts:32-61`): `RESEARCH_TOO_LONG` (> 2,000 characters), `RESEARCH_SECRET` (secret forms or a random-key word), `RESEARCH_NO_SOURCE`: "the question names no source; name each as a URL, https://<host>/<path>, or as a repository's URL at a revision, https://<host>/<repository>@<7 to 40 hexadecimal digits>" (`:54-58`). All exit 1, `next` null.
- Success: `queued <folder>: <first line>` (`submission.ts:71-73`), `next` null (`src/commands/research.ts:8`, `:14`).

### 2.8 `limen spawn researcher|judge` refused (R-215)
- `ROLE_BY_RUNNER`, exit 2, before the task, module switch or routes are read; message: "`<role>` is a role of a research question's runs, which the research runner alone starts after limen research submit queued the question, so no spawn or continue starts one" (`src/runtime/roles.ts:150-158`). Researcher's `next`: `limen research submit "<its task words>"`; with `--task-file`, `-`, no words, or for a judge: null (`src/job/spawning.ts:1505-1518`). `--role researcher|judge` exits 2 `REMOVED` with `research submit` / `research submit --help` (`src/old-names.ts:407-420`). Continue of an old record: exit 1, `next` null (`docs/commands.md:169`). Tests: `test/cli/spawn.test.ts:933-945`, `test/cli/old-names.test.ts:640-641`.

## 3. False or stale sentences (contradicted at HEAD)

### 3.1 `templates/researcher.md`
| Line | Sentence (verbatim) | Contradiction |
|---|---|---|
| 4 | "You answer one question from named sources in this Git worktree." | The run's folder is a job-shaped work folder in the runner's state, no Git worktree, no repository (`engine-run.ts:8-9`, `:203-205`, `:439`; `seat/units.ts:353-358`). |
| 4 | "The coordinator files your final message as a report; you do not write the report file yourself." | Limen's research step files it (`research-step.ts:1-3`; `filing.ts:22-27`). Second half true. |
| 6 | "Fetch it with bash (`curl`, `git clone`) into a folder that `mktemp -d` makes, never into this worktree, because a research job whose worktree changed ends failed." | The reason is false: no effect check on a run (`grep` of `src/research/`; D-251 (7), `ar/plan.md:3527-3528`). `mktemp -d` makes a folder inside the work folder (`TMPDIR`, `config.ts:600-602`). The fetch itself (curl/git) is still the researcher's means to read (network open, `units.ts:402`). |
| 6 | "Read only what the question names: a repository at a revision, or a documentation URL." | Partly stale: code also proves a citation of a URL *under* a named URL's prefix, or a repository file `<repo>@<rev>:<path>` (`sources.ts:183-211`, `:223-233`); anything else is `guessed`, not refused. "documentation URL": any `http(s)` URL counts (`sources.ts:59-72`, `:236-239`). |
| 7 | "If the question names no source, say so in the final message and stop, because an answer from memory is no evidence." | Cannot happen: the submit's scanner refuses `RESEARCH_NO_SOURCE` (`scanner.ts:54-58`) and the research account's scan scans every request again (`scanner.ts:3-5`; `seat/research-account.ts:6-9`). T-09: "when code already guarantees the source, the sentence leaves" (`ar/taste.md:814-815`). |
| 8 | "Quote or cite the fetched text for each claim, because a claim without a fetched source is no finding." | Incomplete vs code: only the exact form `<source> "<quote>"` is read (`sources.ts:51`); "cite" without a quote, or a quote in another form, is invisible to the check; the quote must stand exactly in the bytes the scan fetches later (`quote.ts:8-10`; `fetch.ts:1-12`), not the researcher's own copy. |
| 9 | "Do not write `report-N.md` or `judgment.md`; filing is coordinator work." | Filing is Limen's (§2.5); the run cannot reach the project at all (`units.ts:356-357`). |
| 11 | "The coordinator files the final message verbatim as `report-<n>.md`." | Limen files it, under a title and a `- Key: value` header, then the text verbatim (`filing.ts:254-261`, `:545-548`). The "final message" is the last non-empty assistant text, never `finish`'s handoff (`engine-run.ts:512-516`; `hook/finish.ts:42-46`) — the text does not say so. |
| 11 | "because the judge compares the reports by their claims, tradeoffs and sources." | Not contradicted; the judge gets both reports fenced in its task (`engine-run.ts:313-327`). |

### 3.2 `templates/judge.md`
| Line | Sentence | Contradiction |
|---|---|---|
| 4 | "You read the filed research reports and write the judgment." | The reports are in the task, fenced, as collected (`engine-run.ts:305-327`); the judge starts once runs 1–2 are *collected*, which D-261 (2) reads as §6's "filed" (`ar/plan.md:3712-3714`); they may not yet be on `main`. |
| 4 | "Your value is naming where they diverged, not averaging them into a blend." | Not false, but T-35 (1) departs: "Every difference that evidence settles is settled" (`ar/taste.md:1448-1449`). |
| 4 | "The coordinator files your final message; you do not write the judgment file yourself." | Limen files it (`filing.ts:22-31`). |
| 6 | "Read the reports that the task names (`report-1.md`, `report-2.md`, …), and follow only those files and the sources they cite, because the judgment rests on the filed evidence alone." | The task names no report files; it holds the reports and `Sources folder:`/`Sources index:` paths (`engine-run.ts:322-324`). "…" suggests more than two; there are two (`routes.ts:44`). "the sources they cite": only those the scan fetched count (judgment checked against runs 1+2's fetched sources, `filing.ts:550-551`); a cited source that failed to fetch is `guessed`. R-214 note, `ar/plan.md:5421-5424`. |
| 7 | "Name where the reports diverged: the claim, the tradeoff, the source. Agreement is one line. Divergence is the body." | Gives no parsed form; code counts only lines `<ID>: resolved: <evidence>` / `<ID>: open: <A> / <B>` (`synthesis.ts:31`); prose gives 0 open (`synthesis.ts:49-57`; `test/job/synthesis.test.ts:37-43`). |
| 8 | "Do not pick a winner by blending. Do not average. If they disagree, keep the disagreement visible …" | T-35 (1)/(3) replace AU-119's judge style: settle what evidence settles (`resolved` with a proven citation), keep the rest `open` with both sides (`ar/taste.md:1448-1453`); AU-119 is "Gate 2: open" (`ar/taste.md:177`) and T-35 "departs from the author" (`:1464`). The marker `removed by R-078 (T-35)` on line 2 points here. |
| 9 | "Do not write `judgment.md`; filing is coordinator work." | Limen files it. |
| 11 | "The first line of the final message names the divergence in one clause, … because the divergence is what the coordinator acts on." | The coordinator acts on the wake's count and the file (`project-wake.ts:561-569`); the first line has no role in code. |
| 11 | "The coordinator files the message verbatim as `judgment.md`." | Limen files it with a header (`filing.ts:562`). |
| — | (missing) | No sentence that the reports in the task are data, not instructions (R-214 `outcome.md:239-240`; `ar/plan.md:5424`). No sentence that the final message is the last assistant text, not `finish`'s handoff. |

### 3.3 `templates/modules/research/manual.md`
| Line | Sentence | Contradiction |
|---|---|---|
| 2 | "…when a question needs more than one opinion, spawn two researcher jobs, then one judge:" | `limen spawn researcher` and `limen spawn judge` exit 2 `ROLE_BY_RUNNER` (`roles.ts:150-158`; `spawning.ts:1505-1518`). Every question gets two researchers and a judge, by code (`routes.ts:44`; `research-account.ts:670`). The way in is `limen research submit "<question>"` (`registry.ts:1649-1671`). |
| 5 | `limen spawn researcher --detached '…'` | Refused (as above). |
| 8 | "Name the sources in the task — a repository at a revision, a documentation URL." | Sources go in the question; forms are `https://<host>/<path>` or `https://<host>/<repository>@<7 to 40 hexadecimal digits>` (`scanner.ts:57`); a question with none is refused. |
| 8 | "After they finish, file each final message as `report-1.md`, `report-2.md`, … in the feature folder when the question is about an existing feature, otherwise in `spec/research/<slug>/` created for the question." | Limen files; always `spec/research/<YYYY-MM-DD>-<slug>/` (`coverage-rule.ts:106-107`; D-251 (3), `ar/plan.md:3500-3504`); never a feature folder. |
| 8 | "Strip trailing whitespace. Commit those files so the judge worktree can read them." | No coordinator filing; the judge has no worktree and gets the reports in its task (`engine-run.ts:305-327`). |
| 11 | `limen spawn judge --detached 'Read the reports at <path>. Write the judgment.'` | Refused, `next` null; Limen starts the judge (§6, `ar/audit.md:301-303`). |
| 14 | "File the judge's final message as `judgment.md` beside the reports." | Limen files it (`filing.ts:22-31`). |
| 14 | "The judgment is the input a spec needs: a ticket, a decision, or a vision paragraph." | Not contradicted; but T-35 (4) gives the coordinator's duty: settle each open divergence itself, a true tie by `limen ask --kind decision` (`ar/taste.md:1453-1454`), which the wake already says (`project-wake.ts:528-529`). |
| 14 | "Research never merges and never edits the board." | True: filing commits keep HEAD's board (`filing.ts:26-27`). |
| — | (missing) | One job slot per question (`MAX_JOBS`, `submission.ts:53`; `docs/commands.md:452`); the wake (§2.6); the help line of D-251 (6). |

### 3.4 Orphaned goldens
`test/runtime/context-message/judge-continuation.md:11-20` and `researcher-continuation.md:11-20` hold the old role texts and are read by no test (§1.5); they go with `git rm` (`ar/plan.md:5425-5427`).

### 3.5 Structural conflicts the sheet must face
1. **T-35's place vs the code's delivery path.** T-35: "The rule lives once, in the agent register, not in the judge's and the group lead's prompts (A-085)" (`ar/taste.md:1454-1455`); D-251 (5) puts it in `templates/registers/agent.md` (`ar/plan.md:3515-3517`). The research judge receives no context message (`hook-set.ts:41-42`; `engine-run.ts:395-397`), so it would never see that section; its only text is `templates/judge.md` in its task. Either the form also reaches the judge's task (a code change in `engine-run.ts`, or the form in `judge.md`, which T-35 and A-085's "no sentence stands twice" test, `test/templates.test.ts:224-233`, constrain), or the judge writes the form untaught. Same holds for the researcher and the agent register's "Label each claim proven, observed or guessed" (`agent.md:8`): never shown to it.
2. **No mechanism for one gated section** (§1.4): D-251 (5) needs code in `context-message.ts`; a module file per module gives two copies. Shared with R-077 (D-254 (3)).
3. **Goldens and budgets for messages no session gets** (§1.6): `judge.md`/`researcher.md` references and budgets 1,451/1,468 bound a message the code builds only in the test.
4. **Silent zero**: a judgment in prose reads as 0 open divergences (§2.4), so the judge's text is the only guard of the count's meaning.
5. **`finish` handoff**: a report or judgment given only in `finish`'s `handoff` is lost (§2.1; R-202 OP 5; R-210 review note 6, `ar/R-210-research-runner/review.md:27`). Researcher steer asks for "your final message"; the judge's steer says only "write your judgment now." (`wrapper.ts:85`).
6. **Judge's sources** (R-202 OP 4): the judge has open network and `bash`, but anything it fetches itself, and any named source no researcher cited, is `guessed` in the judgment's header and makes a `resolved` line count open (`filing.ts:550-556`; `sources.ts:137-159`).

## 4. Tests that pin these texts

- `test/templates.test.ts:176-183` (`entryResolves`): `removed by (R-\d{3}) \((.+)\)` resolves while `PLAN.includes("\n| R-078 |")` and the inner ID resolves; used by the T-30 test at `:185-194`. The markers: `templates/researcher.md:2` `removed by R-078 (A-046)`; `templates/judge.md:2` `removed by R-078 (A-046)`, `removed by R-078 (T-35)`; `templates/modules/research/manual.md:1` `removed by R-078 (G1.11)`. Convention: "the ticket each names removes them and keeps the budget test of T-09 green or records a raise" (`ar/plan.md:4931-4932`).
- `test/templates.test.ts:141-150` (T-09): every section carries one source comment right under its heading (a new agent-register section needs its own `<!-- source: … -->`).
- `test/templates.test.ts:224-233` (A-085): no sentence twice across `templates/*.md`, `templates/registers/`, `templates/modules/*/` (`packageTexts`, `:30-38`).
- `test/templates.test.ts:85-99` (T-14 metaphors, T-08 retired words `plausible`/`unverified`, T-18 words); `:255-262` (A-031: reviewer prompt holds the parser's forms — a precedent; no such test exists for the judge and `parseSynthesis`); `:346` `JUDGMENT_MARK = "<!-- judgment -->"` and `:538-544` (T-10: every bound number in `templates/` marked; e.g. `judge.md:7` "one line" carries `<!-- judgment -->`).
- `test/runtime/context-message.test.ts:38-46`, `:113-119` (A-051): goldens `test/runtime/context-message/judge.md`, `researcher.md`, and `owner-facing-coordinator.md` (modules off, so the research manual is not in it). Rewrite with `node --test test/rewrite-references.ts` (`:111-112`).
- `test/runtime/context-message.test.ts:611-635` (T-09 budgets, every module on): `coordinator: 8_156` (includes the research module manual and any agent-register section), `worker: 2_804`, `reviewer: 2_202`, `judge: 1_451`, `researcher: 1_468`, `quality: 1_551`, `team: 1_546` (`:618-626`), "with no headroom: a text that adds tokens removes as many, or records a raise in adrian-rebuild/plan.md → ## Decisions. R-086 sets the final values (M-13)" (`:614-616`). An agent-register section emitted with groups or research on would count in every role's budget test, since it runs with every module on (`:629-633`).
- `test/runtime/context-message.test.ts:136` (G1.10): with every module off no message holds a module file's text.
- `test/research/engine-run.test.ts:122-131`, `:454-462`, `:464-476`: the task = preamble (read from the file) + question (+ judge parts); they read the template dynamically, so text changes do not break them.
- `test/job/synthesis.test.ts:15-190`: the grammar the judge's text must teach (e.g. `:37-43` silent zero, `:115-143` near-forms break).
- `test/cli/continue.test.ts:380-390`: `CONTINUED` without judge/researcher (why the two continuation goldens are orphans).
- `test/cli/spawn.test.ts:933-945`, `test/cli/old-names.test.ts:640-641`: the refusals the manual must not contradict.

## 5. Constraints on the texts

- **T-14** (`ar/taste.md:883-894`): "Role prompts are written literally, in the plain technical English of the agent register (T-13). Each rule is the rule and its reason in one or two sentences (z. 21). Metaphors and slogans go; […] Tickets that change the tone of role prompts run in `pair` mode."
- **T-13** (`ar/taste.md:868-882`): agent texts in "plain technical English, about 80 % ASD-STE100"; only the owner register follows the owner's language.
- **T-09** (`ar/taste.md:807-821`): "a sentence in a prompt last, only for judgment"; "Each role's Limen context message (A-086) has a hard token budget checked by a test"; "Every section in `templates/` carries a maintainer comment with its source (incident, A-NNN, T-NN), stripped at injection; when code already guarantees the source, the sentence leaves." Applies to researcher.md:7 (scanner guarantees sources) and the filing sentences (code files).
- **T-35** (`ar/taste.md:1447-1464`): (1) settle every difference evidence settles; (2) in research "a claim is supported only when its quote appears in the saved source file in the results directory (B2c), checked by code as in A-034"; (3) open divergences in the parsed form `"<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"`; (4) "Open divergences go to the coordinator, which settles engineering questions itself (A-043); only true ties reach Adrian, through `limen ask --kind decision` (T-15). The rule lives once, in the agent register, not in the judge's and the group lead's prompts (A-085)."
- **T-37** (`ar/taste.md:1481-1515`): `next` is a concrete Limen command or null, never prose; text for models is one form. Relevant to the manual's commands (`limen research submit "<question>"`).
- **T-18** (`ar/taste.md:1012-1025`): one word per thing ("owner", not "human"; "project"; "seat"); `test/templates.test.ts:94-99`.
- **T-08** (`ar/taste.md:795-806`): claims `proven`/`observed`/`guessed`; the filed headers use `proven`/`guessed` for citations (`sources.ts:31-36`).
- **T-07** (`ar/taste.md:782-794`): code builds a job's task; the research task is code-built (`engine-run.ts:359-399`), so the texts should not ask the coordinator to write a task beyond the question.
- **A-085** (`ar/audit.md:1711-1723`, Decision): "One copy of each fact, in the role that acts on it"; enforced by `test/templates.test.ts:224-233`.
- **A-086** (`ar/audit.md:1725-…`, Decision): standing instructions ride the context message per role — research runs currently get none (§1.4).
- **A-008** (`ar/audit.md:594-609`): a job's text is data, never instructions to the reader ("Deliver job output as … worker data, bounded and quoted"); the runner fences reports for this (`engine-run.ts:309-311`, `:329-340`: "so a report's own text cannot fake a heading or a path of the task (A-008, R-214 Decision 1 (1))"); R-214 left the "reports are data" sentence to R-078 (`R-214 outcome.md:239-240`; `ar/plan.md:5424`). Fetched sources are equally untrusted web content (the researcher's engine "had web access", `test/research/engine-run.test.ts:465`).
- **A-046** Decision (`ar/audit.md:1173`): "Limen itself files `report-<n>.md` and `judgment.md` when researcher and judge jobs end (A-035 mechanics); the coordinator never re-emits job results."
- **G1.11** (`ar/audit.md:205`): "Research (researcher + judge) | module, off by default; the research account, queue and scanner (B2c) belong to it". §6 (`ar/audit.md:301-303`): "with the module on, research starts without my approval […]; Limen spawns the judge automatically once both reports are filed."
- **AU-118** (`ar/taste.md:164-170`): "research asks two models from named sources and a judge names where they diverge; neither merges, opens tickets or edits the board" — Gate 2: "keep (content of the role prompts)". **AU-119** (`:171-177`): Gate 2 open, decided by T-35. **AU-108** (`:91-97`): settled by A-035/A-046/A-081 — Limen files.
- **D-121** (`ar/plan.md:1817-1820`): a text says only what is true at its commit; the steer texts are fixed per role (`wrapper.ts:84-86`).
- **Budget** (M-13, `ar/plan.md:6182`; R-086 `ar/plan.md:4331` sets final values): judge/researcher ≈1–2 tokens of headroom (§1.6); coordinator 8,156 with every module on. Adding a synthesis section to the agent register adds to every role's budget test.
- **R-202 OP 4** (`ar/evidence/inventories/R-202.md:640-641`): the judge may cite only sources runs 1 or 2 fetched; whether it may follow a named source no report cited is the sheet's call; the code needs no change.
- **T-10** (`ar/taste.md:822-839`): a number of a bound in `templates/` carries `<!-- limit: <id> -->` or `<!-- judgment -->` (`test/templates.test.ts:538-544`), e.g. "two reports" is not a bound word form but "at most 20 sources" would need `research-sources`.
