<!-- PL: Plan przebudowy Limena i punkt wznowienia każdej sesji: wizja (V-1–V-9), słownik, decyzje Adriana i sesji
(D-001–D-319, z kopią §2 bramki 2), fakty o silniku, wymagania systemowe, 11 etapów z kosztem i efektem, 283 ticketów
R-NNN z notatkami, kroki wdrożenia na seacie, pomiary M-01–M-16, protokół subagentów, polecenia i `## State`. Historia
sesji jest w `state-log.md` (D-220 (2)); w `## State` stoi tylko najnowszy wpis i `Next`. Stan na 31.12.2026: 283 z 283
ticketów zamkniętych; etap 11: a1.1.1 (przycięcia na seacie: R-277, R-278, oraz błędy grup: R-279, R-280) wdrożony 31.12, a1.1.2 (właściwa przyczyna zacięć koordynatora, D-315, D-316): R-281, R-282 i R-283 zamknięte, wdrożone 31.12; etap 10 (Pi 1.11.0, `limen start`, Opus 5.6) zamknięty jako a1.1.0; na seacie
działa a1.1.2 (184c6e59), wdrożony 31.12; kontrole seata z wdrożenia a1.0.1 (9.0, 9.2, 9.3) przeszły, a 9.5 i 9.6 (zawężenie tokenu gh do Actions) są zrobione, więc przebudowa
jest zamknięta (D-293); uwagi cold readu części napisanych po D-292 są rozstrzygnięte w D-296. Dalej: pomiary 9.1 po
wznowieniu projektów i praca po przebudowie, którą zaczyna Adrian. -->














# Rebuild plan

## Vision

Derived from `taste.md` → Part B and the gate-2 decisions. The sentences are numbered by D-259 (1): every
`ticket.md` of a ticket neither `done` nor `dropped` names in a line `Vision: V-N` the sentence it serves, or
`Vision: none — <why>`.

- V-1: Limen after the rebuild is a harness in which code decides every transition and holds every guarantee, and prose
  is left only for judgment (T-09, T-10, T-22).
- V-2: The owner talks to one coordinator session in his own language, that session drives the whole workflow through
  Limen commands, and he is asked only for decisions and requests with options and a recommendation, never for a
  permission that code can decide (T-05, T-13, T-40, T-41).
- V-3: No work is lost: nothing that is not landed or abandoned is deleted, every failure has a recorded kind, and a
  limit, a timeout or a restart ends in an automatic resume or a visible alert (A-001, A-002, A-016, T-01).
- V-4: A job lands when code-checked conditions hold on the exact tip, namely Limen's own checks, a parsed review
  verdict, every judgment met and the round limit, and `main` is published by a separate owner channel under a coverage
  rule (G3, G4, A-006).
- V-5: Agents run with an allow-listed environment, no write credential and only root-owned code, and text written by a
  job or on GitHub reaches the coordinator only as data in a tool result (G2, A-004, A-008, A-025).
- V-6: Every standing instruction Limen needs a model to read arrives within a token budget per role in one frozen
  context message per session and, for a group member and a research run, in its task's fixed part, and comes back
  after a compaction that removed it, next to a turn cue of its audience line, the capability frame's anchor and
  variable parts (A-086, A-037, A-077, T-09, z. 4; D-272).
- V-7: The CLI is one registry of commands with plain names, exact job references, exit codes as failure classes and a
  final JSON line for machines (T-02, T-18, T-19, T-20, T-37).
- V-8: Optional features are modules, off by default, and what the seat does not use is cut (G1).
- V-9: Every change is a ticket with a test that failed before it, one commit, a review and a recorded outcome, and
  every claim about model behaviour is measured on the seat before and after by the same-task method (T-28, z. 40).

## Terms

Stage numbers. The rebuild prompt (`input/prompt.md`, local) has rebuild stages 0–6 with gates 0, 2, 3, 4 and 5.N;
rebuild stage 1 has no gate. Rebuild stage 5 carries out this plan's stages 1–9, and gate 5.N follows plan stage N.
`## Engine facts` and the copy of §2 were written in rebuild stages 0–3, so "stage N" there means rebuild stage N.
`## Decisions` runs from rebuild stage 0 to the close and uses both senses: "stage N" there is plan stage N when it
names tickets, a tag `a0.N.x` or gate 5.N, and rebuild stage N when it names the prompt's own work (the audit, the taste,
the plan, the `pre-push` hook of stage 0), as in D-003, D-006 and D-010. From `## Stages` on, "stage N" means plan stage
N, and a rebuild stage is written "rebuild stage N".

- **seat**: the VPS that runs Limen for Adrian's two projects, `synchronizer` (Node, milestone M1 closed) and `ledger`
  (Java), with its accounts, timers and start queue.
- **Pi**, **bridge**, **Herdr**: the coding-agent engine (Pi 1.5.1); its provider `@vanillagreen/pi-claude-bridge`
  5.0.3, which runs Claude Code on the Claude Max subscription; the terminal multiplexer whose panes and tabs hold the
  coordinator and the job logs.
- **Max window**: the 5-hour and the weekly usage limits of that one subscription, shared by every session on the seat
  and by the rebuild's sessions on Adrian's laptop.
- **`rebuild-base`**: the local tag of the commit `3b5edd7` the rebuild starts from; a `path:line` reference to the
  author's code points there, and one to code the rebuild wrote holds at the commit of the entry that cites it (its
  date, ticket or tag).
- **`## State`, `limen-rebuild-NN`**: a reference to that session's entry; since D-220 (2) every entry but the newest
  is in `state-log.md`, oldest first, so such a reference reads there.
- **IDs**: A-NNN findings and the gate-2 items G1–G4, S1+, §N and H-NN (`audit.md`); T-NN taste rules (`taste.md`);
  AU-NNN items of `taste.md` → Part A (the author's taste); D-NNN decisions and E-N engine facts (this file); R-NNN
  tickets; M-NN metrics; "z. N" a rule of Adrian's harness
  principles (`input/zasady-budowy-harnessu.md`, local, Polish). "§7 D1" is item D1 of gate 2 §7; "A-030′" in the copy
  of §2 is the route part of A-030; "Q9", "cost 2" and "security 1" in `## Engine facts` are question numbers of
  `audit.md` → `## To verify`; the decision "rejected / fix" (A-046) rejects one part of a finding and fixes another.
- **T1**: the job environment as an allow-list (A-004).
- **owner**, **owner files**, **owner channel**, **published copy**, **coverage rule**: Adrian's role; the files that
  only the owner channel changes; the separate account that alone holds a GitHub write token and publishes `main`; the
  read-only copy of the published `main` that feeds prompts (A-011); the rule that publishes only covered commits
  (A-006). The copy of §2 and the findings named hold the details.
- **registers**: the three audiences of Limen's text: owner (the conversation with Adrian), agent (every role) and
  specs (tickets and the board) (A-038). The **audience line** of the turn cue names the register and its language
  (A-077, T-13).
- **fixed judgment**: a `Judgment` Limen adds to every ticket (A-031 (5)).
- **survey ticket**: a ticket whose deliverable is notes in its folder, for a question too long for the coordinator
  (T-34).
- **keeper**: the author's model job that fixed spec links and the board; `limen spec fix` replaces it (A-045).
- **`jg` cue**: the author's cue that recommends the `jg` search tool when it is on PATH; `jg` is not on the seat (T-36).
- **`needs-adam`**: the author's front-matter key for a ticket that waits for him (T-21).
- **alerts**: gate 2's "bell", notifications to Adrian's phone through ntfy, renamed by T-18; the **GitHub module** is
  gate 2's "doorbell".
- **`limen replay`** (T-22) puts held commits back on `main`; the **same-task runner** (R-011) is a measurement tool.
- **Questions and local files**: Q-NNN is a question the rebuild put to Adrian, numbered in one series since D-250 (2);
  Q-51–Q-60 were used twice, by D-097–D-100 and again by gate 5.3's D-103–D-110, so there a Q number reads with its
  decision. A question's text, its variants sheet (`.night/sheets/Q-NNN.md`), the night's `questions.md`,
  `status.json` and logs, the seat runbooks (`.night/seat-a0.N.0-runbook.md`) and the vendored engine sources
  (`input/vendor/`) are local and untracked by design (`.gitignore`), since they hold seat hosts and home paths or
  third-party code; a decision quotes what it rests on, and Adrian's answer in his words.
- **the four sources**: `input/gate-2-decisions.md`, `taste.md`, `input/zasady-budowy-harnessu.md` and this file's
  `## Decisions` (D-083), searched before any question to Adrian. **Settled by the session** (D-183, D-186): a point
  the sources decide, recorded with its reason and Adrian's to overturn; a **night default** (D-054 (2) (b)) is the
  same made by a night run, for Adrian to confirm.
- **In ticket notes and entries**: "OP n" is item n of a ticket's `outcome.md` → `## Open points`, "Dev n" of its
  `## Deviations`, "Decision n" of its `ticket.md` → `## Decisions`; "R-NNN's before" is the code before that
  ticket; N1, M1, U1, B12 and the like are items of a ticket's inventory, `evidence/inventories/R-NNN.md` of that
  ticket or of the ticket it was split from (R-241–R-245 of R-083's, R-262 and R-263 of R-081's, R-209 and R-210 of
  R-201's); `limen-rebuild-N` is a main session of the rebuild.
- **Project IDs**: FNNN is a ticket of a project Limen serves; a D-NNN or Q-NNN of a project (for example
  limen-scratch's D-001, recorded by `limen decide`) is written with its project. **limen-scratch** is the seat's
  scratch project for trial routes, and the **group proof repository** (`limen-group-proof`) the disposable repository
  of `bin/limen-group-fixture.mjs` (8.1).
- **Seat checks**: a **block** is one named group of checks that root runs on the seat with
  `adrian-rebuild/tools/seat-check.mjs <block>` (for example `deploy`, `engine`, `coordinator`), each printing a
  `PASS`, `FAIL` or **`LOOK`** line, the last for a fact Adrian reads himself (D-160 (3)).

## Decisions

Adrian's decisions, dated. The hard constraints of `input/prompt.md` hold until a decision here changes them.

- 2026-11-16 D-001 (gate 0): the rebuild's test gate is `sh adrian-rebuild/tools/gate.sh` — `npm run check` with a
  private `TMPDIR`, plus the `git worktree list -z` shim only while the local git lacks that flag. A ticket's gate run
  must exit 0 with no new failure against `evidence/baseline.md` (83/83).
- 2026-11-16 D-002 (gate 0): commits on `adrian-rebuild` use the repo-local GitHub noreply identity of `2b8006f`, not the
  laptop's global identity.
- 2026-11-17 D-003 (gate 2, final form: revision 4 of Adrian's file): Adrian's decision on each of the 86 findings is
  the `Decision` field in `audit.md` (fix 76, rejected 9, rejected / fix 1; A-086 added in revision 2, A-008, A-009 and
  A-078 changed in revision 3, A-034, A-077 and A-086 in revision 4). The cross-cutting decisions are in `audit.md` → `## Gate 2: decisions` → §2: G1 features
  and module switches (optional modules off by default), G2 isolation (T1 in code; owner channel B1″, egress allow-list
  and research account B2c on the seat), G3 land by conditions in code with no human gate, G4 review verdict parsed in
  code and required for every change outside `spec/`, S seat tooling in this repo, S1+ one `record.json` per job, the
  owner files, the registered coordinator, and the measurement method. They bind this plan; stage 4 copies §2 and its
  constraints into this section, and every `fix` gets a ticket.
- 2026-11-17 D-004 (gate 2, §8): corrections to the target environment of `input/prompt.md`; where the prompt and this
  entry disagree, this entry wins.
  - Pi on the seat is 1.5.1, not 1.2.0 (bridge `@vanillagreen/pi-claude-bridge` 5.0.3).
  - "`limen land` only after Adrian's 'land'" is replaced by G3 (A-012): conditions in code, no human gate.
  - "Only Adrian pushes `main` (pre-push hook)" is replaced by A-006 + B1″: automatic publication by the owner channel
    under the coverage rule; agents hold no write credential.
  - "Adrian overrides `.agents/limen/communication.md` so the coordinator answers in Polish" is untrue (gate 2 §1); the
    register override is cut (A-039). The coordinator keeps answering in Adrian's language through normal conversation.
  - "Only Adrian changes `docs/` of the projects" is replaced by the owner-files decision (gate 2 §2): tickets change
    `docs/`; review and a fixed judgment protect it.
  - Coordinator, worker and reviewer reasoning levels come from `routes.json` (A-030), set at `limen init`; the
    prompt's values are examples, not constraints.
- 2026-11-17 D-005 (gate 2 accepted): Adrian accepted gate 2 as applied in `037f791`. Clarification: jobs run the bridge
  in isolated mode, so the A-042 fallback applies to them: the project's `AGENTS.md`, if it exists, goes into the
  Limen context message; the job launcher passes the Claude Code executable path and the bridge settings explicitly
  (E-15).
- 2026-11-17 D-006 (stage 3; in force since gate 3, D-007): the taste rules T-01–T-43 in `taste.md` → Part B are
  Adrian's decisions from the interview; where they
  change a gate-2 decision, the list "Changes to gate 2 decisions made in stage 3" in `taste.md` names each one, and
  the rule holds over the gate-2 wording. Stage 4 builds the tickets from both.
- 2026-11-17 D-007 (gate 3): Adrian accepted `taste.md` (commit `5e3b97b`). From now on it is a rubric next to the
  harness principles in `input/`; new taste decisions are added to it with their date and source.
- 2026-11-17 D-008 (gate 4, Q1): tags stay local and the pre-push hook is unchanged. `/opt/limen` gets a stage's
  commit by its pinned full SHA, through a root deployment script that the rebuild writes as seat tooling with tests
  (S, §7 D3; R-012). The script (1) refuses, listing the running jobs, while any job runs (D3); (2) runs `git fetch
  origin adrian-rebuild`; (3) checks that the SHA is an ancestor of `origin/adrian-rebuild`; (4) checks it out
  detached and creates a local tag on the seat for readability; (5) compares `git rev-parse HEAD` with the SHA; (6)
  runs the Pi type contract (T-32, AU-220) and on a mismatch returns to the previous SHA and exits with code 4. Gate
  5.N gives the tag and its full SHA; each stage's part of `## Deployment` holds one call of the script, then
  `/reload` and the further steps (the bridge contract of T-31, AU-225; migrations). Reason: "push the tag" in the
  rebuild prompt assumed that Adrian pushes it, but the stage-0 hook lets only `adrian-rebuild` through; a SHA cannot
  change, so root runs exactly the commit that passed the gate (z. 14). Check: tests of the script on a fixture repo
  (refusal while a job runs, refusal of a SHA off the branch, a checkout whose `rev-parse HEAD` equals the SHA, return
  to the previous SHA when the contract fails); `check.mjs`: every stage in `## Deployment` calls the script with a
  SHA.
- 2026-11-17 D-009 (gate 4, Q2; changes the `changes.md` format of the rebuild prompt): a `changes.md` entry is keyed
  by the commit subject, not by a SHA. The entry and the ticket's status in `plan.md` go into the ticket's own commit,
  so one commit per ticket stays. Format: `- Commit: R-NNN` instead of `<sha>`, and `- Rollback: git revert $(git log
  --format=%H --grep='^R-NNN:' adrian-rebuild --)` (+ the reverse migration, if any). The final `--` is the main
  session's correction of Adrian's wording: `adrian-rebuild` is also a directory of the repo, so without it `git log`
  exits with 128 ("ambiguous argument 'adrian-rebuild': both revision and filename"), found by the fixture test. `check.mjs` checks that
  `adrian-rebuild` has exactly one commit with the subject `R-NNN:`; a fix after the push gets a new R number. The SHA
  is computed when it is read (z. 22). Rejected: a separate commit for the entry (two commits per ticket), the entry in
  the next ticket's commit (the last ticket would have none), git notes (one more mechanism). Check: every
  `changes.md` entry has `Commit: R-NNN` with an existing ticket folder and exactly one commit with the subject
  `R-NNN:`; a test of `check.mjs` on a fixture with zero, one and two such commits.
- 2026-11-17 D-010 (gate 4, Q3; changes A-047): the seat tools are TypeScript, not shell (S: the same checks, tsc,
  Biome and tests; KISS). Node on the seat runs `.ts` directly (`erasableSyntaxOnly`, `allowImportingTsExtensions`);
  systemd units, the owner channel's forced command and the deployment script of D-008 call `node
  /opt/limen/seat/<tool>.ts` by absolute path (A-025). No `.sh` files in `seat/` and `bin/`; the only exception is the
  stage-0 pre-push hook in `adrian-rebuild/tools/` with its own test. The condition "no shell scripts" replaces
  A-047's shellcheck requirement. Systemd units and nftables rules are generated from typed definitions, with golden
  tests in `npm run check`; the deployment script runs `systemd-analyze verify` and `nft -c -f` on the seat before it
  enables them, and on an error returns to the previous SHA with code 4 (no test is skipped silently when a tool is
  missing). Rejected: `shellcheck` from npm (a binary downloaded at install, a new dev dependency, AU-214) and
  `shellcheck` only on the seat. Check: a scan finds no `.sh` file in `seat/` and `bin/` beyond the exception list;
  golden tests of the generated units and nftables rules; a test of the deployment script: a failed verification
  returns to the previous SHA with code 4.
- 2026-11-17 D-011 (gate 4, Adrian's additions before he accepts the plan): no delegated ticket depends, directly or
  through other tickets, on a pair ticket of its own stage, so the delegated tickets of every stage can run in a night
  run without Adrian, and the pair tickets run by day, before or after it (`## Tickets` → `Run`, checked by
  `check.mjs`). To get there, R-013 and R-014 move to stage 1, and R-067, R-069, R-070 and R-071 to stage 7; no ticket
  changes its scope, and none is merged. The arrangement exposed two missing dependencies, now in the table: R-067 on
  R-069 (the label's round, T-24) and R-081 on R-082–R-086 (docs from the final code, A-084). The plan also states the cost and the effect of each stage, the earliest
  stage after which the projects can resume on the seat, and the commands each stage needs for the allow-list in the
  repo's `.claude/settings.json`. The night mode itself (questions in `adrian-rebuild/questions.md` instead of a stop,
  hard exits, resume after a limit) is Adrian's addition to the rebuild prompt before rebuild stage 5.
- 2026-11-17 D-012 (gate 4, Q4): the projects resume on the seat after a0.3.0. Until a0.5.0 the risks that stage 5
  closes stay open (the agents' account holds the GitHub token and has an open network; harness code loads from
  worker-writable places; GitHub text and worker-writable files reach the coordinator; A-006, A-007, A-009, A-025,
  A-028): `accepted-risk` with a deadline. If a0.5.0 is not deployed by 2026-11-21 (Adrian, gate 4), Adrian
  takes the decision again (z. 26). What narrows the risk: T1 of A-004 (the job environment as an allow-list;
  git and gh in a job without a credential) moves to stage 3 as R-087, split from R-048 without a change of scope;
  before the projects resume, a GitHub ruleset on `main` of both projects forbids force pushes and deletion (part of
  §7 D1, step 3.11); the seat's GitHub token is fine-grained, with Contents read and write on `synchronizer` and
  `ledger` only (Adrian, 2026-11-17).
- 2026-11-17 D-013 (gate 4, Q5): at the weekly limit, until a0.5.0 the projects yield, which shortens the risk window
  of D-012; from a0.5.0 the rebuild yields. The threshold is manual, at about 80 % of the weekly usage.
- 2026-11-17 D-014 (gate 4): Adrian accepts the plan after two corrections: `### Resuming the projects on the seat`
  states the land rule of stages 3–6, and files are deleted and moved with `git rm` and `git mv`, so the allow-list of
  `## Commands` does not change every night. He accepts the subagent definitions separately, after reading them in
  full.
- 2026-11-17 D-015 (gate 4): Adrian accepts the subagent definitions after these corrections, each guaranteed by a tool
  with a test (z. 14). Implementer: HEAD and refs stay unchanged, and the index holds only deletions and moves of the
  paths the ticket's `## Change` names (`review-guard.mjs compare --git`, which also compares git's config and hooks,
  `input/` and the reserved paths: `plan.md`, `changes.md`, `audit.md`, `taste.md`, every `ticket.md` and
  `review.md`, `.claude/agents/`, and `tools/` beyond the paths `## Change` names; a violation voids the work); it
  reads `taste.md` → Part B in full (A-085); network only as the stage's allow-list permits. Reviewer: the main
  session's `fails-before.mjs` shows that new and changed tests fail at HEAD (a copy of HEAD from `git archive` with
  the tests laid over it), and the reviewer judges only whether a test checks its mechanism and fails for one reason;
  it answers the reviewer questions in the `Check` of every rule the diff touches (A-085); `review-verdict.mjs`
  rejects a reply whose verdict is inconsistent, and the review runs again (AU-126); it runs single tests, never the
  full gate. The gate itself moves from `gate.sh` to `node adrian-rebuild/tools/gate.mjs` with the same behaviour
  (D-001's command changes; no shell where Node does, D-010). Checks: `tools/test-review-guard.mjs`,
  `tools/test-fails-before.mjs`, `tools/test-review-verdict.mjs`.
- 2026-11-17 D-016 (Adrian, after gate 4): the permissions of rebuild stage 5 live in `.claude/settings.local.json`,
  untracked and excluded in `.git/info/exclude`, not in `.claude/settings.json`: per the Claude Code docs, `claude -p`
  does not apply the allow rules of a project's `.claude/settings.json` in a folder without trust, but it applies the
  untracked `settings.local.json`. The file sets `disableBypassPermissionsMode` to `disable`; its allow rules follow
  `## Commands` → "Every stage" (a push only as `git push origin adrian-rebuild`), its deny rules the "never" list
  there, plus Edit on `.claude/**` and `adrian-rebuild/input/**`. Adrian writes the file and adds the commands of R-011
  and R-017 after their `outcome.md`, and the stage-2 commands at the start of stage 2. Requirements: (1)
  `tools/night.mjs` runs `claude -p` with `--permission-mode dontAsk`, so a command off the list is refused and a write
  to a protected path is denied, whatever the mode would otherwise do; (2) every part of a compound command (`&&`, `;`,
  `|`) must match a rule, so no `cd` and no uncovered command in a pipe; (3) a variable assignment before a command
  (e.g. `TMPDIR=… node …`) breaks the match of an allow rule, so the tools set their environment themselves. The file
  joins the implementer's reserved paths, and `review-guard.mjs` checks its digest in both modes (with
  `.git/info/`).
- 2026-11-17 D-017 (Adrian; extends A-025): today the bridge runs Claude Code from the agents' home directory, which the
  agents can write and which updates itself. Instead, root installs Claude Code in a root directory in a pinned
  version, and only the seat script updates it, after the type contract (T-32, AU-220) and the bridge contract (T-31,
  AU-225) pass (z. 18). The version is a system requirement (T-12, AU-214, `## System requirements`); a mismatch
  exits with code 4 at coordinator start and at spawn. The bridge gets the explicit path to that binary.
  `DISABLE_UPDATES=1` is set in the environment of the coordinator and of every job, but the boundary is the file's
  owner (z. 14). The copy in the agents' directory is removed after the migration. Tickets: R-049 (install, version,
  refusal), R-048 (explicit path), R-087 (`DISABLE_UPDATES` in the job allow-list), R-050 (the start script sets it for
  the coordinator); steps 3.10, 5.3, 5.9 and 5.20.
- 2026-11-17 D-018 (Adrian, Q7): the tools of `tools/` that wrote their result through `>` take `--out <file>` and
  write it atomically, as in A-022 (`atomic-write.mjs`: a temporary file, fsync, rename, fsync of the directory, the
  directory created); stdout stays for the result. Reason: per the Claude Code docs the target of a `>` is checked on
  its own against the Edit rules (with `Edit(/**)` a write to `node_modules/.rebuild-review/` would pass), but that
  analysis changes between versions, so the protocol must not rely on it; it uses no `>` in the guard's commands.
  `context-size.mjs` and `spec-index.mjs`, which write their files themselves, use the same atomic write. Checks: a
  scan in `check.mjs` (no `>` in a command of a `tools/` tool in `## Agents`, `## Commands` and the subagent
  definitions); the `--out` tests in `tools/test-review-guard.mjs`. The scan exposed that `check.mjs` read `## Agents`
  only up to the template's first `## ` line inside a code block; `section()` now skips headings inside code fences.
- 2026-11-17 D-019 (Adrian, before the first night run; the night mode of the rebuild prompt v6 and D-016 (1)): the
  night runner `tools/night.mjs` and a supplement to the night mode. Specification and review:
  `evidence/night-runner/`.
  - Adrian starts `node adrian-rebuild/tools/night.mjs --until HH:MM` in a terminal; no session runs it, and it is not
    on the allow-list. `--until` is local time: the end is the next HH:MM, and an HH:MM more than 18 hours ahead counts
    as passed (it was at most 6 hours ago; Adrian, 2026-11-17).
  - Before the first run it refuses with exit 1: no or a passed `--until`; `input/prompt.md` lacks the first message
    word for word (the constant `FIRST_MESSAGE` in `night.mjs`); the `claude` command is not an executable file; a
    live runner holds `.night/lock`. The lock holds the pid, the process start time and the boot id; any mismatch
    makes it abandoned, and it is taken over (A-017).
  - Each run: `claude -p "<first message> Tryb nocny do HH:MM." --permission-mode dontAsk --output-format json` from
    the repository root, stdin on `/dev/null`, stdout and stderr appended to `.night/<date>-run-<n>.log`, never
    `--dangerously-skip-permissions`.
  - The end is decided by one field (z. 2). Before it ends, a night session writes `adrian-rebuild/.night/status.json`
    with the Write tool as `{"reason": "<reason>"}`, the reason one of `done`, `no-ticket`, `failed-twice`, `end-time`
    and `dirty-tree`. The time of the status is the file's modification time, which the kernel sets: no session has a
    clock command (`date` is not on the allow-list), so a time written by the model would be a guess (z. 14). A known
    reason in a file modified after the run started ends the night with exit 0. Otherwise the runner retries after 30,
    then 60, then 120 minutes, at most 3 retries a night, and never starts a run at or after the end; a night that ends
    without a reason exits 3 with a line in the last run's log. A failure of the runner itself exits 4, so that a crash
    never reads as a refusal.
  - The runner runs no git command and writes nothing outside `adrian-rebuild/.night/`, which `.gitignore` excludes.
  - Supplement to the night mode (Adrian): a run resumed after an interruption in the middle of a ticket finds
    uncommitted changes. The session then continues the ticket that `## State` names, from the step where it stopped
    (the gate, the review), and never reverts work silently. When it cannot tell which ticket the changes belong to, it
    writes an entry in `.night/questions.md` and ends with the reason `dirty-tree`. The questions file is
    `adrian-rebuild/.night/questions.md`, as in the prompt; D-011's `adrian-rebuild/questions.md` names the same file.
  - Check: `node --test adrian-rebuild/tools/test-night.mjs` (a fake `claude` and an artificial clock, no real wait).
- 2026-11-18 D-020 (Adrian, night question Q-1): R-001 depends on R-010. The 3,500-line cap of `test/`, which R-010
  removes (T-11), left one line, so R-001's tests could not pass the gate before R-010. It is an exposed dependency,
  like R-067 on R-069 in D-011; no ticket changes its scope. R-010 is done, so R-001 runs as written.
- 2026-11-18 D-021 (Adrian, night question Q-2; changes R-011 and the same-task method of `## Measurement`): one
  same-task attempt is a whole coordinator session, not one worker job.
  - The runner starts the tested Limen's coordinator headless through Pi's RPC mode, sends one fixed owner message
    (Q-2's proposal: "Implement <ticket>; decide engineering questions yourself") and answers every question
    addressed to the owner with the fixed reply "Decide this yourself; I am not available." The attempt ends when the
    coordinator is idle with no running job, or at the time limit; the reference tests and the project gate then run
    on the tip of the newest `done` worker job, and M-05 is counted from the coordinator's session file.
  - (1) Every question addressed to the owner counts as a touchpoint (T-40, z. 37), also when it gets the fixed reply.
    In the "after" version an escalation is the final result `escalated`, which only the owner channel closes (T-05
    (3)).
  - (2) The time limit of an attempt is 1.5 times the candidate ticket's real time from the M1 records, at least 3
    hours, the same for both versions; Adrian gives the time from the records in step B.2.
  - (3) An attempt interrupted by the subscription limit is void and runs again; it does not count as a failure
    (`rebuild-base` has no resume after a limit; that mechanism has its own test, gate 2 §2).
  - (4) The attempt runs in a clean copy of the project without `origin` (at `rebuild-base` jobs hold the GitHub
    credential, A-004). The hidden tests of the merged M1 change stay out of the agents' reach and are laid over only
    after the attempt. The final state is evaluated by: the tests, landed or not, rounds, tokens by class, time, and
    owner touchpoints.
  - Plan changes: R-011 becomes size L with API `pi`, and B.2 starts with its seat check (the headless coordinator
    loads Limen's hooks and receives a wake).
- 2026-11-18 D-022 (Adrian, night question Q-3; taste, added to T-37): the final JSON line gets an optional field
  `ids` with the identifiers of what the command created or changed, and no data (AU-210 stays: the full data come
  from the records). `spawn` ends with `{"class":"ok","code":0,"next":"End your turn; Limen wakes you when the job
  ends.","ids":{"job":"<full id>"}}`; the token of AU-211 is the last 8 characters of the id, with no field of its
  own. Every command declares its `ids` keys in the registry (T-19): `job`, `ticket` (FNNN), `question` (Q-NNN). The
  poller and the other processes that call the CLI read `ids` only through the client function (AU-217); an id is not
  part of `next` or of a text line as a contract (z. 2). The text for people gives the label and the token. Check: a
  test of the client function that returns `ids.job` after `spawn`; a test that every command returns only the `ids`
  keys its registry entry declares, with values in the format of a job id, FNNN or Q-NNN; a golden test of `spawn`'s
  final line. R-013 builds the field with the final line; the declaration of the keys is part of the registry (R-014,
  T-19).
- 2026-11-18 D-023 (Adrian): R-008 leaves the LaunchAgent installer (`limen sweep --install`, `--uninstall`) to
  R-032, which replaces it with the systemd installer, as the night run proposed (R-008 → `ticket.md` →
  `## Decisions`).
- 2026-11-18 D-024 (Adrian; amends D-019): the main session may start the night runner when Adrian asks for it in the
  conversation, never on its own. Before the start it shows the runner's tests, the reviewer's verdict, the pushed SHA
  and a clean tree, and checks that a new `claude -p` session lists both subagent definitions. It runs `mkdir -p
  adrian-rebuild/.night` and `nohup node adrian-rebuild/tools/night.mjs --until HH:MM` with stdout and stderr to
  `adrian-rebuild/.night/launcher.log`, in the background; from then on it changes nothing in the repository until
  Adrian writes, and on "sprawdź" it only reads the runner's processes, logs and `status.json`. First used on
  2026-11-17 at 22:09.
- 2026-11-18 D-025 (Adrian, night question Q-4; the shape of acceptance criteria): a criterion checks only the
  ticket's scope; a global property is closed by the ticket that makes it true. R-001's AC-6 becomes `git grep -q
  '"templates/agents.md"' -- <the paths of R-001's ## Change>` → exit 1 (no match); the full check `git grep -q
  '"templates/agents.md"' -- src hook` → exit 1 joins R-040's criteria, because R-040 removes
  `hook/communication.ts:307`. The expected result is an exit code, with no `!` before the command (the rules of the
  allow-list, D-016). Rejected: excluding a file (it would hide a new reference) and expecting a given line (it moves
  with an edit). Every criterion of stage 1 is checked the same way: a global grep or scan that only a subsequent ticket
  makes true moves to that ticket (`## Tickets` → notes; the R-013 scan of D-028 is closed by R-013's dependency on
  the cuts). Check: `check.mjs` rejects a criterion whose command starts with `!`; when the main session writes
  `ticket.md` (protocol step 2), it runs every grep and scan criterion at HEAD and confines it to the paths of
  `## Change` unless every match it finds is one the ticket removes.
- 2026-11-18 D-026 (Adrian, night question Q-5; changes the night mode and `## Agents`): in a night run subagents run
  only in the foreground.
  - (1) `night.mjs` sets `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` in the environment of `claude -p` (per the Claude
    Code docs, Claude then waits for every subagent; it also disables background commands, which a night run should
    not have). The variable is not in `.claude/settings.local.json`, so that by day background work runs as before.
  - (2) No resumption through `SendMessage` at night (a resumed subagent works in the background): a fix round is a
    fresh foreground `rebuild-implementer` with the paths of `ticket.md` and `review.md` (z. 19); by day `SendMessage`
    stays.
  - (3) No command stands in for waiting. When waiting is impossible, the session updates `## State` and ends with the
    reason `cannot-wait` in `status.json` (Adrian, a follow-up of the same day), which `night.mjs` accepts as a known
    reason.
  - (4) The morning summary gives the main session's tool calls per ticket. `night.mjs` counts them (Adrian, a
    follow-up of the same day): a run uses `--output-format stream-json --verbose`, and after the run the runner
    appends to its log one line per commit with the number of the main session's tool calls (events without a parent
    tool call) since the previous commit, and the commit's subject; calls after the last commit form one more line.
    The day session copies the lines into `## State`. The stream's format is the one of the Claude Code docs; the
    first night run with it confirms it.
  - Check: `tools/test-night.mjs` asserts that the environment of `claude -p` holds
    `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, that `.claude/settings.local.json` and `.claude/settings.json` do not,
    that `cannot-wait` ends the night with exit 0, and the count per commit on a fake stream.
- 2026-11-18 D-027 (Adrian, night question Q-6): the four round-3 notes of R-011's review get a fix ticket before B.2:
  R-088, stage 1, size S, by day: `pair`, so it runs in a day session and never in a night run; its `Run` is
  `day-after` because it depends on R-011, a `night` ticket of stage 1 that is done.
- 2026-11-18 D-028 (Adrian, night question Q-7; changes R-013 and adds to T-02): only the shared wrapper sets the exit
  code and prints the final line; a command returns its result or throws an error with its type and class (T-01, T-03,
  AU-209). `process.exitCode` and `process.exit` appear only in the wrapper and in the entry point `bin/limen` (a
  scan).
  - Classes: `ticket check` and `picture build --strict` with problems found are a refusal (1) with the list in the
    text and the fix in `next`; `github poll` by its cause (the network 3; a missing configuration or credential 4);
    `webhook test` is cut by R-002 before R-013, so R-013 leaves it alone.
  - `group wait`: in R-013 its time limit rejects the operation with a typed error through the wrapper, with no
    `process.exit` from a timer; the command itself is cut by the registry ticket (R-014; T-19 names `group start`,
    `status`, `stop` and `land`, and `wait` is rejected).
  - `ids.job` also for `github review` and `github work` (the rule of D-022). `docs/jobs.md:96` and
    `docs/seat/agent-setup.md:254` change in R-013 when they describe the output contract it changes.
  - Order (Adrian, a follow-up of the same day): R-013 depends on every cut of stage 1 (R-002–R-007, R-009), so it
    reworks no code that a cut removes (`webhook test` and `bin/tony-finish-ping.sh` in R-002, `picture tick` with
    `src/project/picture-tick.ts:134` in R-007, the hosted tests in R-005), and its `process.exit` scan holds over
    `src`, `hook` and `bin` at its own commit (D-025).
  - Check: the scan for `process.exitCode` and `process.exit` outside the wrapper and `bin/limen`; a refusal test for
    each reworked command (the code, the class and `next` in the final line); a test that `group wait`'s time limit
    gives exactly one final line with its code.
- 2026-11-18 D-029 (Adrian, after R-001's gate runs; adds A-087 and changes `## Agents`):
  - A-087 (`audit.md`): seat registrations vanish when processes take over an abandoned registry lock together; high,
    decision fix. The fix belongs to the ticket of the shared lock module (A-018), R-019, which is still open: the
    takeover renames the dead lock to a unique name (exactly one process wins), then creates the new lock with `wx`;
    the registry is a read, change and write under the lock through `atomicWrite` (A-022). A deterministic test uses
    an injection point in the lock module between "found dead" and "taken over", forces the interleaving of two
    processes and fails before the fix every time; `test/s9-housekeeping.test.ts:135` stays.
  - A test that failed even once without a change of the code it runs is a finding; nobody runs it again to get a
    green gate (z. 17). By day the main session asks Adrian; at night it writes a question in `.night/questions.md`
    and the ticket waits (`## Agents`, protocol step 4). The same rule goes into the definition of
    `rebuild-implementer`; the rebuild sessions cannot write `.claude/**`, so Adrian adds it there.
  - Check: the interleaving test (fails before, passes after); a registry test with 41 concurrent registrations and a
    dead lock owner → 41 entries; `check.mjs`: A-087 has every field and a ticket.
- 2026-11-18 D-030 (Adrian; how the day session talks to him, amends the rebuild prompt's use of `AskUserQuestion`):
  (1) a message that needs Adrian's action carries everything the action needs (the exact text, the file and the place
  in it, the command), never a pointer to an earlier message; (2) a decision is asked in a plain message (one matter,
  the options, the recommendation with its reason, what counts as a full answer), never through `AskUserQuestion`.
  Night runs keep their questions in `.night/questions.md`. Check: none.
- 2026-11-18 D-031 (Adrian; an exception to D-029 until R-019): when the gate fails only on the lock-contention test
  of A-087 (`test/s9-housekeeping.test.ts:135`), the main session records the failure in the ticket's `outcome.md` as
  an occurrence of A-087 (the gate's output line and the count it reports) and runs the gate once more; any other
  failure, or a second failure of that test in the same ticket, follows D-029. The failure already has a finding, a
  decision and a ticket, so the run hides nothing, and the records give R-019 the rate. R-019's commit removes the
  exception from `## Agents`. Check: none (the outcome records each occurrence).
- 2026-11-18 D-032 (Adrian): editor swap files (`.*.swp`) are ignored by `.gitignore`, so an open editor in
  `adrian-rebuild/` no longer fails `check.mjs` (which reads untracked files with `--exclude-standard`) or the review
  guard. Added in R-002's commit. Check: none.
- 2026-11-18 D-033 (Adrian; the handover of a day session): at a safe point (a ticket committed and pushed, no
  subagent running, a clean tree, `## State` current) and with the context window 30–50 % used, the day session hands
  over to a new interactive session in remote-control mode started with the first message of the rebuild prompt, and
  ends; 50 % is a hard limit, at which it hands over even mid-ticket (after a running subagent returns, with the
  active ticket and its step in `## State`). The new session's first act is a push notification to Adrian that it
  takes over. Facts behind it (the Claude Code docs, 2026-11-18): the model cannot read its context share by itself,
  so Adrian's status line script writes it to a file outside the repository that the session reads; a remote-control
  session needs a terminal, so it is started in `tmux`; a push reaches the phone only with Remote Control connected
  and "Push when Claude decides" on; the old session ends through EndConversation only when Adrian confirms at that
  moment, otherwise he closes it. Check: none.
- 2026-11-18 D-034 (Adrian, R-007's `BLOCKED`; adds A-088 and widens R-007): `test/s6-keeper.test.ts` ("keeper
  refuses a running job, then starts on a new branch at the candidate tip") failed once in R-007's implementer run
  before any source change; read from the code, `waitJob` (`test/plant.ts`, rewritten in R-006) returns at a terminal
  `state` while the wrapper still holds `pid` and `born`, and the keeper refuses a job whose owner is alive. A-088
  (`audit.md`), medium, decision fix in R-007, as an explicit addition to its scope (the main session's option c,
  recommended over a ticket of its own first, which would need R-007's tests set aside, and over the D-031 allowance):
  `waitJob` waits, with a bound, for a terminal `state` and for `pid` and `born` to be gone. Check: a test of the
  helper that fails before the fix every time; R-007's gate.
  - Corrected the same day (Adrian's second answer, option 1): the failure was not the race. The implementer had
    run the test outside the gate's environment, where the laptop's git 2.34.1 lacks `git worktree list --porcelain
    -z` and only the gate's shim supplies it (D-001); it fails so every time outside the gate, at `a5767dd` too, so
    D-029 did not apply. The window itself is in the code (`finalizeJob` writes `state` before it removes `pid`), so
    A-088 stays, low, with the evidence from the code, and `waitJob` waits for a terminal `state` and for `pid` alone
    to be gone: `recordBorn` reads `state` and then writes `born`, so a wait for `born` could hang until its bound.
    The lesson for the protocol: a test run outside `gate.mjs` on this laptop is not evidence of a failure.
- 2026-11-18 D-035 (Adrian, R-007; changes `## Agents`, step 3): `compare --git` voided R-007's implementer run
  because the main session had changed three reserved paths (`plan.md`, `audit.md`, R-007's `ticket.md`) while the
  implementer stood at `BLOCKED`, after the snapshot; HEAD, the refs, the index, git's config and hooks were
  unchanged, and the diffs of the two tracked files hold only the main session's entries. Adrian accepted the run.
  Rule: when the main session changes a reserved path while the implementer waits on `BLOCKED`, it takes a new
  `snapshot --git` before it resumes the implementer, so `compare --git` sees only the implementer's changes.
  Check: none (protocol).
- 2026-11-19 D-036 (Adrian, night question Q-8; changes `## Agents`, step 2): `node seat/deploy.ts <args>` stays off
  the allow-list. The script runs only as root on the seat, and a run with a real SHA would check out a commit in the
  laptop's own repository; on the laptop it is checked through `node --test` on fixtures, which is on the list. A
  ticket's criterion names only commands on the list of `## Commands`; the main session checks that when it writes
  `## Acceptance`. R-012's AC-6 stays judged by its test 11, which runs exactly that command (R-017, R-032 and R-056
  check their additions to the script the same way). Check: none (protocol).
- 2026-11-19 D-037 (Adrian, R-014 Q1; changes R-014's mode): R-014 is split by its nature. Its taste part (the golden
  help texts, the names, the parser's messages) is settled in `pair` and written into its `ticket.md`; the
  implementation, which is checkable by commands once those texts are fixed, is done by `rebuild-implementer` and
  reviewed as usual. The row keeps `pair` and `day-after`, because the ticket runs by day with Adrian. Check: none
  (protocol).
- 2026-11-19 D-038 (Adrian, R-014 Q2; taste, T-18 conflict (3)): `limen status --all` prints today's summary without
  the 7-day window and, under it, one row per job (the rows of today's `limen jobs`). Old forms exit with code 2:
  `limen jobs <ref>` names `limen show <ref>` in `next`, every other form of `limen jobs` names `limen status --all`.
  Check: R-014's migration tests.
- 2026-11-19 D-039 (Adrian, R-014 Q3; amends the accepted plan): a command that a subsequent ticket moves or cuts (`close`
  R-037, `keeper` R-066, `sweep` and `prune` R-032, `rule` R-034) stays under today's name in the help group of what it
  acts on now, with a line that can be copied and run. Its registry entry carries `movedBy: "R-0NN"`, which the help
  does not show. R-014's tests: a top-level command acts on `job`, `owner` or `project` unless its entry has `movedBy`,
  and the entries with `movedBy` are exactly those of this list (so `rule` is covered whichever group shows it). Each
  of R-032, R-034, R-037 and R-066 gets the criterion "the registry holds no entry with `movedBy` naming this ticket"
  (`## Tickets` → notes). The last of them, R-066 (it depends on the other three through R-065), removes the field
  and the exception, and the test becomes the plain rule: a top-level command acts only on `job`, `owner` or
  `project`. Check: R-014's registry tests; the four criteria.
- 2026-11-19 D-040 (Adrian, R-014 Q4; taste, until R-044): until module switches exist, the help's modules header says
  only what is true now: "Modules", with no state marker. R-044 gets the criterion: the modules header has the text of
  T-19 and each module line's `[on]` or `[off]` is built from that module's switch (`## Tickets` → notes). Check:
  R-014's golden help; R-044's criterion.
- 2026-11-19 D-041 (Adrian, R-014 Q5; taste, the texts of the help): variant A with corrections. (1) The help line
  about the final JSON line is built from the key list of `src/outcome.ts` that the wrapper uses, so it names `ids`.
  (2) The example of `limen land --help` is `limen land a1b2c3d4` (a suffix today, the token of AU-211 after R-022);
  every example in the registry goes through the real parser in a test. (3) R-014's `## Acceptance` has the judgment
  "every help line describes behaviour present in this commit". (4) A parser error carries the command's usage line
  from the registry in its message, and `next` stays `limen <command> --help`. (5) `--help` works for internal
  commands too; the internal section of `docs/commands.md` is generated from the registry, with the staleness test of
  A-084. (6) The kind is not shown by `limen <command> --help` until read commands write nothing (T-04, R-032):
  "(change)" was not named, and "read" would be false while `status` reaps. (7) The Jobs header does not say every
  command takes an id (`--running`, `--all`); the general line and `limen <command> --help` come from the same schema,
  so they show the same flags; `--drop-leftovers` is described by its files. The advice to the coordinator at the end
  of today's help goes (the `spawn` line says the same). Check: R-014's golden tests and its judgment.
- 2026-11-19 D-042 (Adrian, R-014's question on `group wait`; amends D-028 and D-039): `group wait` stays, as an
  internal command for team members with a worker allowance, because a member is itself a job, whose job ends with its
  turn, so it keeps its turn open with `group wait` while its workers run (`templates/group-member.md:5`,
  `docs/groups.md:69`); cutting it would break groups with `--workers N`. Its entry carries `movedBy: "R-077"`. It
  refuses a caller outside a team (the lead, with the group id) with a typed refusal and a message; this is a guard
  against mistakes, keyed on the job's environment, not a security boundary, and the code and `docs/groups.md` say so
  (A-029). R-077's criteria do not check only the removal: the cause stays after R-077, so they also check that a team
  member with a worker allowance gets its workers' results without `group wait` (`## Tickets` → notes). Consequence for
  D-039 (the main session's resolution, for Adrian to confirm): R-077 does not depend on R-066, so R-066 cannot be the
  last ticket with a `movedBy` entry; instead R-014's test fails once no entry has `movedBy` any more, with the message
  to remove the field and the exception, so whichever ticket removes the last entry also removes the field (Adrian
  confirmed this resolution on 2026-11-19). Check: R-014's registry and group tests; R-077's criteria.
- 2026-11-19 D-043 (Adrian, R-014's `BLOCKED` on two golden lines; changes R-014's golden text and `spawn`): (1)
  `spawn` requires `--engine`, `--provider`, `--model` and `--thinking`; a spawn without one of them exits 2, and the
  refusal names every missing flag. The basis is A-030 (a missing field refuses, and the fallback model is cut) and
  the author's intent #2 of gate 2 §5 ("never swap a model"), with Adrian's agreement. Today the engine falls back to
  `LIMEN_ENGINE` or `pi` (`src/runtime/engine.ts:48-54`) and the model to `defaultModel` (`src/commands/spawn.ts:169`);
  whether the coordinator on the seat passes all four is unknown, because its manual sits in the system prompt that
  does not reach the model under the bridge (A-086). `continue` keeps `model ?? defaultModel` until R-062. (2) The
  line of `ticket done` shows its flag: `limen ticket done <FNNN> … [--on <date>]`. Adrian accepts the implementer's
  technical choices listed in `R-014-command-registry/ticket.md` → `## Decisions`. Check: R-014's parser and help tests.
- 2026-11-19 D-044 (Adrian, R-014's review round 3; an exception to `## Agents`, step 6, for R-014 only): a third
  round of fixes for round 3's notes 2–5. Review round 4 checks only those notes and the absence of regressions; a new
  non-blocking note means the commit, and the note goes to the ticket that option (b) named (the refusal wording to
  gate 5.1, the docs to R-081, the scan of words outside the parser to R-023, the help to R-085); a new blocking note
  goes to Adrian; there is no fifth round. The fix of note 5 has a test that fails before it (the static scan stays
  in R-023). Note 1: the shared parser's strict rule stays (a value flag given twice exits 2), `continue --label`
  included, which closes note 2 without a "last wins" exception; `outcome.md` records it as a departure from Change 2.
  Check: R-014's parser and old-name tests.
- 2026-11-19 D-045 (Adrian, gate 5.1; amends D-022 and D-028): (1) Go on to stage 2, with no `a0.1.1`. (2) Every
  stderr line of a refusal stays as it is. A refusal with no successor has `"next": null` in its final line, and its
  sentence stays on stderr; the type of R-013 admits `null`, and the help line that shows the final line's shape
  follows the type. The `jobs` defect (R-014 review round 4, note 1) goes to R-023 by D-044, with the criterion "a
  flag present names `limen status --all`; only `limen jobs <ref>` names `limen show <ref>`" and one more: every
  non-empty `next` of a refusal passes the shared parser and is not itself a usage error. Adrian's "six refusals with
  no successor" took the main session's count, which was wrong: 16 of the 20 refusal lines carry a sentence or a
  placeholder in `next`, so which of them get `null` is open (asked in the gate reply of 2026-11-19). (3) R-011's
  choices are accepted with two additions, unless already done: (3.2) an RPC message outside the declared subset ends
  the attempt with an error and records the raw message instead of passing it on; (3.4) the attempt's report states
  the definition ("touchpoints = answered owner turns; questions asked while a job runs are not counted") and keeps
  the coordinator session's transcript. At `ed7f06e` 3.2 is not done (`adrian-rebuild/tools/pi-rpc.mjs` passes every
  other object on); of 3.4 the transcript is kept (Pi's session file in `<out>/session/`) and the definition is not
  stated. (4) R-012's choices are accepted with one condition, unless already true: zero registries found, or a home
  whose registry cannot be read, refuses instead of assuming that nothing runs, and the script prints the registries
  and projects it checked. At `ed7f06e` both refusals hold (exit 4, `seat/deploy.ts` → `registeredRoots`,
  `optionalText`); the listing does not. (5) R-013's codes, changed: (5.1) `next` is the command alone with concrete
  values (the branch, the group id), never a placeholder, and the prose ("fix the … listed above") goes to the stderr
  line; every non-empty `next` passes the parser. (5.2) `GITHUB_NETWORK`: `next` is the same command, because `limen
  github doctor` checks only local settings, which are fine on a 429 or a 5xx; the limit's reset time, when GitHub
  gives one, goes to stderr. (5.3) `group wait`'s time limit stays exit 0, an explicit `--timeout` included, and `next`
  is `limen group wait` in the form it was called: it is a team member's normal loop, kept until R-077 (amends D-028).
  (5.4) `UNTYPED` is class `refused`, exit 1, as today; `code` on success is `null` instead of `0` (amends D-022), so
  that the field has one type. (6) R-014's `kind`, changed: (6.1) `rule` is `change`, since its entry covers `set` and
  `end`, which write; (6.2) `status` and `show` are `change` while they reap dead jobs, and R-032 makes them `read`;
  (6.3) a test: every `read` command run on a test project leaves the project's files and `.limen/` unchanged, and
  after R-032 it passes for `status` and `show`. Open: the `null` list of (2) and the tickets that carry (2)–(6)
  (asked in the gate reply of 2026-11-19; settled by D-046). Check: the criteria of those tickets.
- 2026-11-19 D-046 (Adrian, the two open points of D-045; amends D-022 and D-045 (1)): (1) The `null` list, variant
  (a) of the gate reply: a refusal's `next` is a Limen command only when its successor is a fixed command or is built
  from identifiers of the call (a job, a branch, a group id); otherwise it is `null`, and the sentence stays on
  stderr. So `picture tick` names `limen picture build`, `picture watch` names `limen status`, `group status --json`
  names `limen group status` (with the group id when one was given), `queue` names `limen seat queue`, `jobs`
  follows D-045 (2) in R-023, and every other refusal of `src/old-names.ts` has `null`. (2) Every `next: ""` becomes
  `null`: a success with no next step, `UNTYPED`, `INTERNAL`. (3) The sentence of a successful `spawn` (D-022: "End
  your turn; Limen wakes you when the job ends.") moves to the text line before the final line, with `next: null`; its
  wording stays. So `next` is always a Limen command or `null`, and the parser test covers every `next`, not only
  those of failures. (4) The placement, with changes. R-089 (stage 2) carries D-045 (2) and (5) and items (1)–(3)
  here; R-023 the `jobs` defect and its criteria (D-045 (2)); R-025 D-045 (6.1)–(6.3); R-032 the criterion that
  `status` and `show` are `read` and pass the test of D-045 (6.3). R-090 and R-091 are fix tickets of stage 1
  (amends D-045 (1)), so the first deployment is the tag `a0.1.1` on their last commit, not `a0.1.0`. R-090 carries
  D-045 (4), and a registry that holds no project refuses too: that is the gap of §7 D3, and the condition is one
  line. R-091 carries D-045 (3): each event type of Pi 1.5.1's list (from the package sources of `## Commands`, stage
  2 row) is marked in the code as handled or skipped; a type on which Pi waits for an answer (such as an extension's
  request for one) is never skipped; a type with no mark ends the attempt with an error that records the raw event.
  B.2 runs with R-091's runner, and the deployment of `a0.1.1` waits for B.2 and R-090. (5) Confirmed for R-089:
  `group wait` past its limit, an explicit `--timeout` included, exits 0 with class `ok`, `code` `null` and `next`
  the `limen group wait` call as it was made, so the code `GROUP_WAIT_TIMEOUT` leaves the final line and the text line
  says that the limit passed; the code `TICKET_CHECK_FAILED` is already spelled so (`src/commands/ticket.ts:133`), and
  nothing changes there. Check: the criteria of R-089, R-090, R-091, R-023, R-025 and R-032.
- 2026-11-19 D-047 (Adrian, the handover; amends D-033): the handover closes the previous session by a tool, not by
  prose or by hand. `node adrian-rebuild/tools/handover.mjs start <n>` starts `limen-rebuild-<n>` in `tmux` with the
  first message of the rebuild prompt (`FIRST_MESSAGE` of `night.mjs`), without the variables Claude Code sets for
  its Bash tool, and checks that it still exists after 2 s; `node adrian-rebuild/tools/handover.mjs close-previous`,
  the new session's first command after its push notification, closes every older rebuild session: each `tmux`
  session `limen-rebuild-<digits>` in the repository whose panes all started before the caller's own session and
  none of which runs the caller, and each `claude` process in the repository that started before the caller's own
  session and is not its ancestor, so a process the session started, being younger, is kept (SIGTERM; a process
  alive 5 s after the signal is named, exit 1). Both refuse unless the branch is `adrian-rebuild`, the tree is
  clean and `HEAD` is `origin/adrian-rebuild`. The old session no longer ends itself: `EndConversation` ended `limen-rebuild-6`'s
  conversation but not its process, and a conversation resumed with `claude -r` while its first process lived ran in
  two processes (both on 2026-11-19). Any older `claude` in the repository counts as a previous session. Adrian put
  `Bash(node adrian-rebuild/tools/handover.mjs *)` on the allow-list. Spec, review and outcome:
  `evidence/handover/`. Check: `node --test adrian-rebuild/tools/test-handover.mjs`.
- 2026-11-19 D-048 (Adrian, after the close of a0.1.1): B.2 runs at once, on the evening of 2026-11-19, guided step
  by step by the main session, instead of a night run of stage 2, because the deployment of `a0.1.1` waits for B.2
  (D-046) and B.2 must not share the Max window with a rebuild run (a void attempt at a limit runs again, D-021 (3)).
  Stage 2 starts by day on 2026-11-20 in `limen-rebuild-9`. Check: `## State` → B.2.
- 2026-11-19 D-049 (Adrian, B.2's count; keeps D-021): an attempt with no job has no candidate, and an attempt with no
  candidate does not pass. In the rebuilt Limen a coordinator's own commit of code is not covered by the publication
  rule (A-006) and skips the Checks and the review (A-012, A-013, A-070), so inline work is no delivery. (1) The
  coordinator's own branch is evaluated as a diagnostic beside pass^k, not in it: `evaluate` takes its candidate only
  from `result.json` and its `evaluation.json` would enter the report, so the main session's procedure repeats its
  steps by hand in a separate clone (the hidden tests over the tip, `npm ci --silent`, `npm run verify`). (2) B.2's
  report states that at `rebuild-base` the coordinator does not delegate under the fixed input (A-086) and gives the
  number of void attempts. (3) The owner message stays as D-021 has it; C (a message that asks for delegation) is
  rejected, because it would move a rule of Limen into the test's input and hide the gap the rebuild closes. (4) The
  void attempt runs again, then B.2 closes and the deployment follows the plan. Check: `## State` → B.2.
- 2026-11-20 D-050 (Adrian, B.2's shortfall): B.2 closes with K = 2. Its report gives the missing third attempt, the
  two void attempts with their cause, and that the coordinator under the fixed input usually does not delegate
  (A-086); the diagnostic of the coordinators' branches says that the hidden tests failed at `tsc` on names of the
  reference, so the behaviour is not verified. Before 4.8 the main session proposes together a name-independent
  evaluator and a way to keep the attempts out of the production checkout. Every change of the task after B.2 leaves
  B.2's result unchanged (z. 40): a new evaluator does, because B.2 has no candidate; a change of the input, such as
  the project's notes, needs its own justification. At the start of the deployment the main session confirms the full
  snapshot of `.limen/` (gate 2 §9 item 15, step 0.1), that no job runs (§7 D3) and that the deployed commit holds
  R-090. Check: `evidence/b2-same-task.md`.
- 2026-11-20 D-051 (Adrian, at step 1.0; brings part of 5.6 forward): the coordinators use the deployed Limen from
  `a0.1.1` on. The agents' account's `limen` on `PATH` is a link of that account, which pointed at the extra checkout
  in its home (gate 2 §9 item 6), so `/opt/limen` reached no coordinator; the project stub, with `LIMEN_PACKAGE`
  unset, loads the hooks of the package that `limen` resolves to. The link now points at `/opt/limen/bin/limen`; the
  extra checkout stays untouched as the rollback (the link back to it) until 5.5 removes it, and 5.6 still makes the
  link and `node` root-owned. B.2's attempts had also registered their clones in the seat's project registry (the
  wake hook registers the root of every coordinator session, `hook/wake.ts:906` at `rebuild-base`); the six lines are
  removed by hand at 1.0, and the "after" runs give each attempt its own `LIMEN_HOME` (part of D-050's isolation
  proposal). Check: `readlink -f` of the link, and `limen --help` ends with the final line of R-013.
- 2026-11-20 D-052 (Adrian, R-015's three questions, answered "1. A", "3. A" and with the seat output of 2; amends
  the R-015 note of `## Tickets`): (1) Besides `LIMEN_WORKER_MODEL` (until R-062; `LIMEN_REVIEWER_MODEL` of the note
  has no read site), the environment stays readable for `LIMEN_COORDINATOR` (until R-050), the six `LIMEN_GITHUB_*`
  names of the poller (until R-059) and `LIMEN_PACKAGE` (until R-049); each is an exception with its end ticket in
  the registry of `src/config.ts`, and `limen status` names it. (2) The seat's agents' account sets no `LIMEN_*` name in
  `~/.bashrc` or `~/.profile`, and a login shell holds none; the Herdr pane's environment is left to step 2.4.
  (3) `prepare`, `toolStall` and the new `toolCalls` come from `limits.json` only, the start gate from the seat's
  `start-gate.json` only; `LIMEN_PREPARE`, `LIMEN_PREFLIGHT`, `LIMEN_VIEW`, `LIMEN_WAKE` and `LIMEN_PI` are no longer
  read; the three waits with no setter become constants; `LIMEN_HOME` and the six other knobs of the tests are test
  knobs. Check: R-015's criteria (`R-015-one-config-reader/ticket.md`).
- 2026-11-20 D-053 (Adrian, before three days away, 2026-11-21 to 2026-11-23, with only his phone: no terminal and no
  seat access; work goes on by day through Remote Control and push notifications and by night through `night.mjs`):
  (1) His weekly limit resets on Mondays at 17:00, and he has one free reset of the limits: by day the session reads
  `seven_day_used_percentage` at every safe point and before it starts a subagent, and at 98 % or more it sends the
  push "Hej, mamy 98% limitu tygodniowego, zresetuj licznik" and keeps working; there is no other stop threshold by
  day or by night (a night run cannot read its use; the morning session reports a night that hit the limit); item (1)
  removed on 2026-11-21 by D-064. (2) A
  cheaper review (amends `## Agents` step 6): a round whose verdict is PASS and whose findings to fix touch only
  `docs/`, `outcome.md` or `review.md` is closed by the main session's own fixes, with no further review round; a fix
  of code or tests still gets a round. (3) A rehearsal of the night mode on the night of 2026-11-20: he asks for it from
  his phone, and the main session starts `night.mjs` by D-024. (4) Before he leaves: Windows Update paused, sleep
  "Never" on mains power, the lid action "Do nothing", power and network kept (an automatic Windows update shut the
  laptop down in the night of 2026-11-19, which restarted WSL at 06:14 on 2026-11-20). The seat steps, edits of
  `.claude/settings.local.json` and `.claude/agents/*`, and a void review that leaves a file the reviewer created wait
  for his return. Check: the memory note on the weekly limit; `review.md` of each ticket.
- 2026-11-20 D-054 (Adrian, three proposals of the main session against night blocks and slow pair tickets, each
  accepted as recommended; amends the night mode of the rebuild prompt and `## Agents`): (1) **`ready`**: a status of
  `## Tickets` that the day session sets once a ticket can run at night without Adrian: a ticket whose dependencies
  are `done` has its full `ticket.md`, its criteria run at HEAD (D-025) and naming only commands of the allow-list
  (D-036); a ticket whose dependencies are not yet `done` has every decision it needs recorded (in `plan.md` →
  `## Decisions` or its `ticket.md` → `## Decisions`), and the night writes its `ticket.md` at the HEAD it starts from.
  A night run takes only `ready` tickets. The day session makes tickets of at least two independent branches of the
  dependency graph `ready`, so that one block does not end the night. `check.mjs` accepts `ready`, requires for it a
  `ticket.md` or a recorded decision entry, and checks that every criterion command matches the allow-list of
  `.claude/settings.local.json` when that file exists (a change of `adrian-rebuild/tools/`, with its test and a review
  by `rebuild-reviewer`, outside the ticket list, as D-047 was). (2) **Night defaults, category A**: in a night run the
  session decides a question of category A itself, with its own recommendation, records it in `ticket.md` →
  `## Decisions` as "night default, for Adrian to confirm in the morning", and goes on; category A is (a) a criterion
  of the ticket that contradicts its own `## Change` or D-025, which is narrowed to the ticket's scope, and (b) a
  technical choice inside `## Change` that `taste.md` does not settle (an internal name, the place of a test by
  T-29). Every other question (taste, a departure from the plan, an irreversible step, security, an on-disk format
  beyond the ticket, a refused permission, the same step failed twice) stays a question in `.night/questions.md`.
  The morning session lists the night defaults for Adrian; a wrong one is fixed by the next ticket. (3) **Pair
  tickets by a variants sheet**: once the tickets a pair ticket depends on are `done`, the main session sends Adrian
  every choice of the ticket (texts, names, UX) in two variants on the real fragment, with its recommendation, as one
  numbered message with a push; his answers ("1a 2b …" or his own text) go to `ticket.md` → `## Decisions`; the
  ticket keeps the mode `pair` and its `Run` becomes `night`, and `rebuild-implementer` implements it, as D-037 did for
  R-014. Check: `check.mjs` once (1) is built; the night defaults in each `ticket.md`.
- 2026-11-20 D-055 (Adrian, R-017's two questions, answered "1c 2a" as recommended; amends D-008 (6) and T-32 (2)):
  (1) The Pi type contract of R-017 runs only in the repository, as a test inside `node --test` on the copy of the
  Pi packages in `adrian-rebuild/input/vendor/` (the same npm tarballs the seat installs, checked by their integrity
  hashes), and again in every ticket that updates Pi or the bridge; `seat/deploy.ts` does not run it, because the seat
  has no `tsc` and root would need the network for one. Until R-049 refuses another Pi version, Pi on the seat is not
  updated without a ticket. (2) A Pi event of the wrong shape: R-017's type guards throw a typed `BAD_DATA` error
  (`src/boundary.ts`) that names the event and the field, which Pi reports as an extension error; the job's failure
  with kind `engine-error` and the warning in the coordinator's `limen status` (T-32 (4)) are R-029's, which gets T-32
  and D-055 as sources. Check: R-017's and R-029's criteria; `## Deployment` 2.2.
- 2026-11-20 D-056 (Adrian, R-019's question 3, answered "as recommended" with consent to the technical defaults):
  (1) R-019 depends on R-020 as well as R-018: the lock's owner identity (pid, process start time, boot id) comes from
  the platform adapter `src/platform/`, because R-020's AC-4 bans `/proc/` paths outside it; R-019 adds the boot-id
  reading to the adapter. (2) A lock is waited for at most 60 s; then a typed error names the lock file, its owner and
  a hint. (3) An old owner file that holds only a pid is abandoned only when that pid is gone. (4) The `TimeoutStartSec`
  of the systemd units goes to R-032. Check: R-019's criteria; R-020's AC-4 at R-019's HEAD.
- 2026-11-20 D-057 (Adrian, R-021's seven questions, answered "all as recommended, and consent to 7"; refines S1+ and
  T-20 (6) for R-021): (1) The migration is a registry command, `limen migrate [--dry-run]` (T-19), of kind `change`
  and marked irreversible (T-28 (3)), run from the project's root on the agents' account (never from
  `seat/deploy.ts`, which runs as root, D-008); a second run has nothing to do and exits 0 (T-02). (2) A folder with no
  valid `state` (ORPHAN, or a value `parseJob` does not know) is moved unchanged to `.limen/unmigrated/<id>/` and
  listed in the report with its reason (z. 29); a folder with a state but no `task.md` or `log` migrates, and the
  report notes the missing content; old `engine` values stay as they are. (3) The migration removes the one-value files
  it moved into `record.json` and the files of removed features that nothing reads, listing them in the report; the
  content files (`task.md`, `log`, `result`, `note.md`, `note.first.md`, `start-notice`, `session/`) and the
  directories `notify/`, `steer/` and `recovery/` stay; the rollback is the snapshot of `## Deployment` 0.1;
  `docs/jobs.md` names `limen show` instead of a hand edit. (4) The migration fills in only the failure kind, in A-016's
  vocabulary, from today's patterns (`stop-reason`, the last `failed:` log line), with the original text as the detail
  and the reset time `null`; everything else it cannot establish is `null`, never guessed (z. 10); transitions come
  only from `started-at` and `finished-at`. A migrated record carries a `migrated` marker with its date and is history
  only: `status`, `show` and `stats` read it, and resume (R-034), owed wakes and the bell skip it. `landed` and the
  archiving of old records are R-031's, in its own migration (A-002: never from the git graph). (5) No mirror `state`
  file: R-021 moves every reader to `record.json` through the record module (T-25): `docs/seat/bell.sh`, the GitHub
  poller, `seat/deploy.ts`, the group mirrors, `templates/agents.md:205` (to `limen show <id>`) and `docs/jobs.md`; a
  scan finds no read of `state` or another old job file. (6) On a project that is not migrated, every command that
  reads jobs refuses with exit code 4 and `next` `limen migrate --dry-run`; the hooks do nothing there and report the
  reason once. (7) Technical defaults: (7.1) `activity`, `last-tool` and `tool-calls` go into a separate
  `progress.json`, outside the transition function, which the coordinator's watcher ignores; (7.2) the delivery
  receipts of `notify/`, `steer/` and `recovery/` stay directories with their `wx` protocols (A-058), and the owed-wake
  list of S1+ and A-016 (2) is a field R-034 adds; (7.3) one writer: the per-job lock of R-019 (D-056),
  compare-and-swap (A-019), `wx` at the terminal transition (S1+), and side failures in `sideFailures` written with
  the terminal state (T-01); `stop`, `watch`, the group's reserved slot, the finish hook and the reaper move onto it;
  (7.4) the facts written once at publication (`label`, `branch`, `worktree`, `base`, `role`, `repo`, the origin
  fields, `group`, `team`, `parent`, `spawner`, `candidate`, `priority`) and a new job's route (the four flags of
  D-043) are record fields; the unread `deadline` and `tip` go; (7.5) a missing process identity means "unknown",
  never "alive" (A-056), with the boot id from the platform adapter (D-056); (7.6) the migration refuses while any job
  runs or is starting, like the gate of `seat/deploy.ts`; (7.7) the finish time is a field (`finished-at`, else the
  modification time of `state`), which the sweep's event key and the fallbacks read, so the migration does not ring
  the bell again; (7.8) schema version 1; a field unknown at write time is `null`, a missing field means "added after
  this record's version" (`## Stages` conventions); writes through R-018's `atomicWrite`; file modes as today;
  (7.9) the migration checks the uniqueness of the tokens (T-20 (6)) and lists collisions in its report
  (`## Deployment` 2.1); the resolver that relies on it is R-022. Check: R-021's criteria; `## Deployment` 2.1 and 2.3.
- 2026-11-20 D-058 (Adrian, R-017's `BLOCKED` question, answered "a" as recommended): Pi 1.5.1 has no
  `before_subagent_spawn` event and no `agent` member of `ExtensionContext` (none of the three vendored packages holds
  the string; `ExtensionAPI.on` and `ExtensionContext` in `dist/core/extensions/types.d.ts`), and under the bridge
  Claude Code's subagent tools are always denied (E-5). R-017 removes the dead code instead of declaring it: the
  `before_subagent_spawn` handler of `hook/group-peer.ts` and the three `context.agent?.kind === "sub"` checks (two in
  `hook/group-peer.ts`, one in `src/integrations/coordinator-registration.ts`); `CoordinatorSession` takes its
  fields from the adapter's context type, so `src/integrations/coordinator-registration.ts` joins R-017's
  `## Change`. Behaviour on Pi 1.5.1 is unchanged, since Pi never emits that event nor sets `agent`. Check: R-017's
  AC-2 and AC-9 (the contract on the real types), its scan of Change 5.
- 2026-11-20 D-059 (Adrian, "zrezygnuj z czekania na to powiadomienie, bo ten mechanizm coś nie działa"; amends
  protocol step 4): by day the main session starts the gate once the subagent's final report (its hand-back) has
  arrived and `compare --git` exits 0; it no longer waits for the task's completion notification, which it found
  unreliable. The final report ends the subagent's run, so the rule's purpose, no two gates at once, still holds.
  Check: none (protocol).
- 2026-11-20 D-060 (Adrian, R-020's question on single test runs, answered "A": "masz teraz sam podnieść wersję gita
  na tym WSL, ponieważ ja fizycznie nie mogę"; an exception to the prompt's hard constraint of no install outside the
  repository, for git alone): the session upgrades the laptop's git itself. `sudo` is on the deny list, so it uses
  Linuxbrew, which is user-owned and already on PATH before `/usr/bin`: `brew install git` → git 2.56.1, with 36
  kegs of its dependencies installed or upgraded (among them gcc 16.2.0, glibc 2.39, curl and openssl@4); Maven, zsh
  and tldr are unchanged; `/usr/bin/git` stays 2.34.1. Consequences: (1) a test plant's PATH is fixed and reaches only
  `/usr/bin`'s git, so R-020 makes a plant link the runner's `git` (the first on its PATH) unless that git sits beside
  the node that runs the tests, as the gate's shim does; (2) the gate's shim (D-001) stays unused while the PATH's git
  has `-z`; (3) a copy of a HEAD before R-020 that `fails-before.mjs` builds still plants with `/usr/bin`'s git and no
  shim, so a worktree test at such a HEAD can fail for that reason alone (R-020's run before the upgrade stands).
  Check: `git --version` → 2.56.1; R-020's AC-2 as written.
- 2026-11-20 D-061 (Adrian, "Pytania zgodnie z twoimi rekomendacjami", after he had the session read
  `gate-2-decisions.md`, `taste.md`, the harness principles and this plan and ask again; R-022's and R-023's
  questions): (1) R-022: a well-formed id or token that names no job exits with code 2, class `usage`, code
  `JOB_NOT_FOUND`, so one resolver gives one class to every reference that does not name exactly one job. (2) R-023
  is split by rule: R-023 keeps T-26 and the notes of D-044 and D-045 (2), size M; the new R-092 takes T-38 (the
  `validate`/`apply` shape, the type test, the race test, the shared snapshot), depends on R-021 and R-023, and R-025,
  R-030 and R-037 depend on it. (3) The shared wrapper prints all of a command's text at its end (T-26 (1)); `spawn`'s
  early id line goes, the id stays in `ids.job` and in `limen status`; `picture serve` is the one streaming command.
  (4) Limen starts its own CLI from one launcher module with the client function of the final line (T-25 (1),
  T-26 (4), T-37 (2)); a scan bans launches elsewhere; the rule timer and `group advance` use it until R-034 and
  R-077. Settled by the documents, not asked (the session's reading, recorded here): in R-022 a hint's `next` is the
  command with the one candidate's token, or `limen status --all` for several or none (T-20 (3), D-046 (1), D-045
  (2)); `status --ticket` belongs to the ticket that first records the job's ticket (T-20 (2), T-24); the token is
  checked against the records and `.limen/unmigrated/` until R-031 adds the archive. In R-023 and R-092: `ticket
  done` refuses before any move and `picture build --strict` writes nothing on a refusal (T-38 (1), T-01); a partial
  group roster is a sequence of recorded steps a rerun continues (T-38 (3)); commands with `movedBy` (including
  `group wait`) are exempt from the T-26 scans by that field (D-039, R-018's exception-list precedent), while the logic
  other commands use moves to domain modules; ticket operations stay in `src/project/` until R-061 creates
  `src/spec/`; a converted refusal carries its own code (T-01, T-28 (1)). Check: R-022's, R-023's and R-092's criteria.
- 2026-11-21 D-062 (Adrian, night questions Q-9 and Q-10, "Zgoda na rekomendację" to both; the precedent is D-027):
  the three round-3 notes of R-019's review and the four of R-021's get one fix ticket, R-093, stage 2, size S,
  `delegated`, `night` (a night run may take it), depending on R-019, R-021 and R-022 (whose round-1 fixes change
  `src/job/migration.ts` and `templates/agents.md` too). It is done before the tag `a0.2.0`, because `## Deployment`
  2.1 runs R-021's migration on the seat. Its `ticket.md` is written at the HEAD it starts from, from this entry and
  the two `review.md` → Round 3. The changes (lines at `0e4e588`):
  (1) one helper that reads an error's `code`: `hasCode` in `src/lock.ts` is a renamed copy of `isCode` in
  `src/platform/linux.ts`, so one definition lives in the module that owns it (T-25 (2)).
  (2) The `LOCK_LOST` test in `test/lock.test.ts` asserts the class `environment` (exit 4) besides the code (T-02's
  Check).
  (3) The comment in `test/lock.test.ts` that points to "the ticket's Migration" names R-019 (T-30 (2)).
  (4) The migration keeps a `born` value its field cannot hold, as it keeps any such value: the file stays and the
  migration reports a `kept born` line, with a fixture test of a finished folder that has `born` and no usable `pid`
  (`src/job/migration.ts`, lines 413–421; before R-021, `finalizeJob` removed `pid` before `born`, so such folders
  exist on the seat).
  (5) The coordinator hook's map of damaged records is cleared with `reportedDamage` at a session start and keyed by
  the job folder rather than the bare job id (`hook/wake.ts`, line 1061).
  (6) The hook's per-tick reads of `progress.json` for the status line, and the one unguarded advisory read, go
  through the hook's damage guard, with a test of a damaged `progress.json` (`hook/wake.ts`, lines 1109 and 1213;
  `src/job/wake-text.ts`, lines 20 and 149).
  (7) The coordinator manual's pulse `starting` loses "or no pid yet", since a running record without a pid shows
  `unknown` (`templates/agents.md`, line 142, with its history hash).
  Check: R-093's criteria.
- 2026-11-21 D-063 (Adrian, "rekomendacja" and "zgoda na rekomendacje", by phone; after R-022's review round 2 and the
  `BLOCKED` of its round-2 implementer under D-029):
  (1) R-093 gets item (8): the test plant's `writeRecord` and `editRecord` (`test/plant.ts`) write `record.json`
  through the atomic-write module, with a test that a read during the plant's write never sees a partial file. The
  race test of `test/cli/stop.test.ts` (R-021's; two of six runs failed in R-022's review round 2, on `BAD_DATA` from
  `finalizeJob`'s read) passes then. R-093 runs right after R-022, before R-089 and R-023.
  (2) The one failure of "a held gate queues jobs by priority …" (`test/s3-finish-wake.test.ts`, the job `timed` ended
  `failed`) in the gate of R-022's round 2 was measured, not rerun for a green result: 10 of 10 runs passed alone on
  R-022's tree and 10 of 10 at `HEAD` (through `fails-before.mjs`), so the trees do not differ. Five orphaned
  wrappers from the night's gate runs (started at 03:55, queued, their plants deleted, polling every 50 ms, about 7 %
  CPU each; labels `late`, `old`, `say half`, `orphan`, `f owned`) were stopped by the session with his consent. R-022's
  gate runs once more; a failure of it is again a D-029 finding.
  (3) A new ticket R-094, stage 2, size S, `delegated`, `night`, after R-093 (both change `test/plant.ts`): a queued
  wrapper's `waitForStart` (`src/runtime/start-queue.ts`) ends when its job folder is gone, with a fixture test; the
  tests stop the wrappers they start even when they fail midway; the 2 s budget of the queue test does not depend on
  the machine's load.
  (4) Autopilot by day until 13:00 on 2026-11-21 (he is driving): the session works by the night mode's rules (D-011,
  D-054): only `ready` tickets of stage 2 in dependency order, no new ticket after 13:00, a question goes to
  `.night/questions.md` and its ticket becomes `blocked`, category A defaults by D-054 (2). No decision push while he
  drives, except D-053's at 98 %. A handover by D-047 carries the mode in `## State`.
  Check: R-093's and R-094's criteria; R-022's gate run in its `outcome.md`.
- 2026-11-21 D-064 (Adrian: "Usuń proszę tę zasadę o 98% i resecie, bo reset miałem jednorazowy"): D-053 (1) is
  removed, and with it the 98 % exception of D-063 (4). His one free reset of the limits was used on the morning of
  2026-11-21. No session sends a push at any weekly use or asks for a reset; the weekly limit resets on Mondays at
  17:00, and there is still no stop threshold by day or by night. A run that the limit cuts is reported as before (a
  night's by the morning session). Check: none (a rule for the sessions' conduct).
- 2026-11-21 D-065 (Adrian, about 13:40: "Pytania Q11-Q13 zgodnie z rekomendacjami"; `.night/questions.md`):
  (1) Q-11 and Q-12, option 1 each: one fix ticket R-095, stage 2, size S, `delegated`, `night` (a night run may take
  it), depending on R-022 and R-094, before the tag `a0.2.0`. Its `ticket.md` is written at the HEAD it starts from,
  from this entry and the two `review.md` → Round 3. The changes: (a) R-022's note 1: the report of `limen migrate`
  and R-022's `## Migration` say what the resolver does with a token shared by a job in `.limen/jobs/` and a folder in
  `.limen/unmigrated/` (the token names the job; the unmigrated folder has no reference until R-031); (b) R-022's note
  2: `keeper` de-duplicates by the resolved job id, so its comment "A job named twice is read once" holds, with a test
  of a job given by token and by its group; (c) R-094's note 1: an in-process test of the two "gone" checks of
  `waitForStart` after the poll's decision and after its record change (the test holds the job's lock with `withLock`);
  (d) R-094's note 2 (T-01): absence means `ENOENT` only, and any other error of the record check ends the wait as an
  environment failure with its cause in the log; (e) R-094's note 3: the plant test's `after` hook signals through
  `platform.signalProcess`. (2) Q-13, option 1: the session ended the stopped process 1509615 (`kill -KILL`, exit 0;
  the `coord` session of a plant whose folder was gone, state `T`). Check: R-095's criteria; for (2), `/proc/1509615`
  is gone.
- 2026-11-21 D-066 (Adrian, between 14:23 and 15:14: "1"; Q-14, asked again in the conversation by
  `limen-rebuild-15` while R-023's implementer ran): R-089's
  round-3 notes 1 and A go to R-095 as item (f): `fileOf` (`test/final-line.test.ts`) resolves an import as Node's
  own resolver does (the path normalized, so `../src//outcome.ts` names `src/outcome.ts`; a `file:` URL by the URL
  rules, so one with no `//` names a path from the filesystem root), with a fixture case for each form, and its
  comment says what it does. R-095 keeps size S. Check: R-095's criteria.
- 2026-11-21 D-067 (Adrian, about 15:18: "zgoda na obie rekomendacje"; Q-15 and Q-16, asked in the conversation with
  a push): (1) Q-15, option 2: the one failure of "a held gate queues jobs by priority …"
  (`test/s3-finish-wake.test.ts`, one wake too many) in the gate of R-023's implementer is measured as in D-063 (2),
  not rerun for a green result: 10 runs of the file alone on R-023's tree and 10 at `HEAD` through `fails-before.mjs`,
  recorded in R-023's `ticket.md` → `## Decisions`; then R-023's gate runs once more, and a failure of it is again a
  D-029 finding. A new ticket R-096, stage 2, size S, `delegated`, `night`, after R-023 and R-095 (R-095 changes the
  queue's and the plant's tests), before the tag `a0.2.0`: the cause of the extra wake in this test, found and removed,
  whether a coordinator really hears an event twice (the wake delivery) or only the test's timing fails, with a
  reproduction under the gate's load that fails before the change; the third symptom of the same test (D-063 (2):
  `timed` ended `failed`; R-094's `outcome.md` → Open points: `wokeOnce` `1 !== 0`). (2) Q-16, option 1: the session
  stopped a `claude` process in the repository that `close-previous` does not match (a `claude bg-pty-host` and its
  `--fork-session --resume` of `limen-rebuild-9`'s conversation, running since 2026-11-20 12:36; `kill`, exit 0), since
  a message waking it would have worked on the same tree with a day-old context. Check: R-096's criteria; for (2),
  `ps` lists neither process.
- 2026-11-21 D-068 (Adrian, before 18:23: "Zgodnie z rekomendacją"; Q-17, asked in the conversation with a push):
  option 1: R-095's round-3 notes 2 and 3 (`R-095-round-3-notes-r022-r094/review.md` → Round 3) are items (d) and (e)
  of R-096, which keeps size S. (d) `waitFailure` (`test/runtime/start-queue.test.ts`) reports how a wait ended that
  did not reject (its resolved value, e.g. `"gone"`), not "the wait ended with undefined"; (e) the file's opening
  line names its third mechanism, a record check that fails (T-29 (5)). Check: R-096's criteria.
- 2026-11-21 D-069 (Adrian, about 19:28: "zgodnie z rekomendacjami"; Q-18, R-096's `BLOCKED`, asked in the
  conversation with a push): option 1. R-096 goes on without a failing run under load, on the deterministic proof:
  the cause is the test's fake engine (`test/fake-engine.mjs` fires `agent_settled` after every turn, while Pi 1.5.1
  drains its follow-ups inside one run and emits it once after the run), not the wake delivery. The fake engine
  emits one `agent_settled` per run, as Pi does; a new `test/fake-engine.test.ts` makes the sequence happen; AC-4
  runs as `node adrian-rebuild/tools/fails-before.mjs test/fake-engine.test.ts`; AC-7's load evidence is the runs
  of (a) with no failure, repeated after the change. This departs from D-067's "a reproduction under the gate's
  load" by the deterministic test. Check: R-096's criteria.
- 2026-11-21 D-070 (Adrian: "1"; Q-19, asked again after he had the session read `plan.md`, `gate-2-decisions.md`,
  `taste.md` and the harness principles, as for D-061; inventory: `evidence/inventories/R-092.md`): R-092's scope.
  (1) Option 1: R-092 builds the mechanism of T-38 (1)–(4) and converts the nine change commands that write before a
  refusal today and have no `movedBy`, except `github poll`, whose state R-057 rewrites: spawn, continue, stop,
  ticket done, picture build, group start, group stop, github review and github work. R-092 stays size L.
  (2) Settled by the documents, not asked (the session's reading): `ticket done`, `picture build` and the group
  roster are D-061's; a converted refusal carries its own code, so the `UNTYPED` ratchet of `test/structure.test.ts`
  falls and R-082 types the rest; argument errors of a converted command are usage, exit 2 (T-02); a state changed
  since `validate` ends with exit 3 before the first write (T-38 (2)); commands with `movedBy` are exempt (D-061);
  the wrapper's `endDueRules` goes with seat rules (A-010, R-034) and T-04's housekeeping with R-032; the shape check
  over the other 18 change commands without `movedBy` starts as a ratchet, a list that may only shrink, which R-082
  brings to zero (`## Stages` → conventions), and a ticket that rewrites such a command converts it (the reviewer
  question of T-38). Check: R-092's criteria; R-082's note in `## Tickets`.
- 2026-11-21 D-071 (Adrian: "zgoda na rekomendacje z pytań oprócz Q20"; Q-21, found by the main session in R-024's
  inventory `evidence/inventories/R-024.md`): a new ticket R-097 (S, stage 2, delegated, night, depending on R-021): an
  engine error that says the subscription limit was hit ("hit your … limit") is the failure kind `quota` in
  `failureKind` (`src/job/record.ts`), the one function the migration and `finalize` share; `resetAt` stays `null`,
  because the text gives an hour without a date (D-057 (4)); a fixture with the text of `audit.md` gate 2 §1 Q1; a
  test that fails before the change. The cause: `failureKind` calls an engine error `quota` only with `429` and "rate
  limit", so the 12 limit failures of the M1 history would migrate as `engine-error`, once, at the deployment of
  a0.2.0, and `## Deployment` 2.3 would not match. Check: R-097's criteria.
- 2026-11-21 D-072 (Adrian, the same message; Q-22, option 1): R-024 reads the job records and the job transcripts:
  counts of jobs by role, state, failure kind and route; run time from the transitions; tokens by class (input, cache
  write, cache read, output) from every transcript entry that carries usage, compaction included (E-13). Per landed
  ticket (M-03, M-06, M-07) and coordinator turns (M-03, M-04) go to a new ticket R-098 after R-031 in stage 3, because
  `landed` exists only from R-031 (D-057 (4): never from the git graph); `## Deployment` B.3 for those metrics follows
  a0.3.0, and a seat step copies the coordinators' Pi session directories before a0.4.0 changes what the coordinator
  reads (the "before" of M-03 and M-04); 2.3 stays with a0.2.0. Settled by the documents: `stats` counts one project
  (T-18 (3)), so 2.3 is two runs; it reads only records and transcripts, never the prose of `log` or `result` (T-37
  (1), z. 2); fields the record does not hold yet come with the tickets that record them (queue R-026 and R-035,
  verdict R-064, owner touchpoints R-076); no time filter (B.3 runs on the snapshot copy, the window of 9.1 is stage
  9's; YAGNI); the folders of `.limen/unmigrated/` get one line with their count, a null role its own row (z. 10).
  Check: R-024's and R-098's criteria; `## Deployment` B.3.
- 2026-11-21 D-073 (Adrian, the same message; Q-23, variant b; its last line corrected at his word "Napraw błędny
  zakres Q23", after the main session named the pointer "(limen migrate)" wrong, since a second `limen migrate` has
  nothing to do): `limen stats` prints a table by route and role (jobs, done, failed, run time, input, cache write,
  cache read, output), then `Failed by kind: …`, then `Not read: …` with the folders of `.limen/unmigrated/` and no
  pointer, and a record that does not parse named with `limen status --all`. Check: R-024's golden test.
- 2026-11-21 D-074 (Adrian: "Q20 opcja 2, noc zacznij jak tylko będzie taka możliwość, do 9:00"; Q-20): a night run
  stays within its stage, as the rebuild prompt says; this night takes the `ready` tickets of stage 2 (R-097, R-024,
  R-025) until 09:00, gate 5.2 follows in the morning by phone, and the day after it makes the tickets of stage 3
  `ready` for the next night. The main session starts the runner by D-024 as soon as the preflight passes. The option
  not taken: the night closes the stage without its tag and goes on into stage 3. Check: `.night/status.json`; the
  night's entries in `## State`.
- 2026-11-21 D-075 (Adrian: "Zgodnie z rekomendacjami"; Q-24, from R-025's inventory `evidence/inventories/R-025.md`):
  refusals are declared in the registry (T-28 (1)). Each entry gets `refuses`, the codes of class `refused` and
  `usage` its own path throws; the runner's shared codes (`STATE_CHANGED`, `LOCK_TIMEOUT`, `STEP_FAILED`,
  `REFUSED_AFTER_VALIDATE`, `BAD_ARGUMENT`) are declared once in `src/operation.ts`; a command that runs another's
  operation (`github work` through spawn's) declares only its own. Two scans: every `refused` and `usage` code in
  `src/` is declared, and every declared code has a test named `CODE: …`; the codes without such a test start as a
  ratchet list that may only shrink, which R-082 brings to zero. Settled by the documents, not asked (the session's
  reading): a refusal test is recognised by its `CODE:` prefix (T-29 (2)); a refusal test of a `change` command
  compares the shared snapshot, which a scan checks (T-38's Check); the scans are a test file `npm run check` runs;
  `status` and `show` are `change` until R-032 (D-045 (6.2)); `rule` stays `read`, since `rule set` and `rule end`
  are their own `change` entries and the reason of D-045 (6.1) no longer holds; the `irreversible` marks of `ticket
  done` and land's closing commit come with R-065 and R-037; the read test runs every `read` command on a plant with
  a finished job, `picture serve` and `open` named exceptions with their reason; the scans of both test files go
  through `knownFiles`; the two headers have one line each. Check: R-025's criteria.
- 2026-11-21 D-076 (Adrian, the same message; Q-25, option 1): a success test of a registry command is recognised by
  its name, which starts with the command: `limen <command words>: …`; a scan requires one for every registry command,
  and for a `read` command it is its golden test of the whole output; the commands without one start as a ratchet list
  that may only shrink, which R-083 brings to zero. Check: R-025's criteria.
- 2026-11-22 D-077 (Adrian: "Zgadzam się na nowy ticket nocny R-099"; Q-26, option 1, from R-092's review round 3):
  a new fix ticket R-099 (S, stage 2, delegated, night, after R-092) for R-092's round-3 notes 1, 2, 6 and the
  template line of note 3: a rerun under the jobs lock removes a GitHub handoff gate with no job record;
  `GROUP_STOP_INCOMPLETE` takes its cause's class (T-02); the template's sentence on a refused `--strict` build; the
  snapshot's `git()` reports a git failure except `symbolic-ref` on a detached HEAD; each with a test that fails
  before. With his consent ("tak", 2026-11-22 about 00:20), the main session started the night runner a second time
  for R-099 once the first had ended with `done` (D-024, D-074). Check: R-099's criteria.
- 2026-11-22 D-078 (gate 5.2, Adrian: "Q27 potwierdzam"; Q-27, option 1): every night default of stage 2 stands as
  recorded: R-019's `outcome.md` → `## Night defaults` 1–17 (among them `LOCK_TIMEOUT`'s empty `next` with the hint
  in the message, and the code `LOCK_LOST`), R-021's and R-022's `## Night defaults` and R-021's two deviations
  (`cleanup` a content file; the reaper may end a migrated `running` record), R-024's direct test of
  `projectStatistics` in `test/job/statistics.test.ts`, R-025's `SHARED_CODES` with `UNKNOWN_COMMAND`, `REMOVED` and
  `UNTYPED` and its Deviations 6–11, and R-099's F1, F2, F3 and G1 (`ticket.md` → `## Decisions`). Check: none (a
  record of confirmed choices).
- 2026-11-22 D-079 (gate 5.2, Adrian: "Q28 rekomendacja"; Q-28, option 1, from R-021's review round 2, finding 4): a
  record keeps refusing a field it does not know, as `BAD_DATA` (T-27 (2)). A deployment runs with no job running and
  `/reload` follows at once (`## Deployment` 0.2, 0.3), so no record of the new code meets an older hook; a change a
  reader older than the record cannot read raises the schema version (`## Stages` → conventions). Check: R-021's
  record tests (a record with an unknown field refuses).
- 2026-11-22 D-080 (gate 5.2, Adrian: "Q29 rekomendacja"; Q-29, option 1): the open points of stage 2 go where
  `## State` → "Close of stage 2" proposes: a new fix ticket R-100 (S, stage 3, delegated, night, before R-029; T-25
  (2)): one definition of the ISO-time pattern of `src/job/record.ts`, `src/lock.ts`, `src/job/migration.ts` and
  `src/job/usage.ts`, which also checks the ranges; the older copy of the 429 rule in `src/job/listing.ts` through
  `isRateLimit`; the eight inline error-code checks of R-093's open point through `hasCode`; `seat/deploy.ts`'s own
  `jobFolders` through the resolver's listing; each with a test that fails before. The other points are notes for
  R-031, R-032, R-033, R-038, R-051, R-058 and R-082 in `## Tickets`; the rest stay as each `outcome.md` records them.
  Check: R-100's criteria; the notes in `## Tickets`.
- 2026-11-22 D-081 (gate 5.2, Adrian: "Q30 rekomendacja"; Q-30, option 1): stage 3 starts in a new session, which
  makes its tickets `ready` by day (D-074) for the next night. Check: `## State`.
- 2026-11-22 D-082 (gate 5.2, Adrian: "Q31 rekomendacja"; Q-31, option 1): the tag `a0.2.0` stays on `56f8168`
  (`Stage 2: close`), whose code is that of the gated `224afe6`; its two text errors of `check.mjs` are fixed in
  `1bdad58`, and `## Deployment` 2.0 deploys `56f816820786d77e7cd13485ea20bb7fc78dd9d3`. Check: `git rev-parse
  a0.2.0^{commit}`.
- 2026-11-22 D-083 (Adrian: "wszystko zgodnie z rekomendacjami"; Q-35, option 1; his request after Q-33, which the
  documents settled): before any decision question the session searches `input/gate-2-decisions.md`, `taste.md`,
  `input/zasady-budowy-harnessu.md` and `plan.md` → `## Decisions`, asks only what none of them settles, and names in
  the question what it checked. A hook enforces the search: `adrian-rebuild/tools/decision-guard.mjs` as a
  `PreToolUse` hook on `PushNotification` whose message names a question id (`Q-NN`) and on `Write` or `Edit` of
  `adrian-rebuild/.night/questions.md`; it reads the session transcript (`transcript_path` of the hook input) and exits
  2, naming what is missing, unless the session has read (`Read`) or searched (`Grep`, or a Bash `grep`, `sed -n`,
  `cat` naming the path) each of the four files since the previous decision question of the session; a push without a
  `Q-NN` passes. It proves the search, not its use (z. 14); the content rule lives in the session's memory. Its test
  `adrian-rebuild/tools/test-decision-guard.mjs` (fixture transcripts: no search blocks; a search before the previous
  question does not count; a search of all four passes; a push without `Q-NN` passes; a `questions.md` write without a
  search blocks), a review by `rebuild-reviewer`, outside the ticket list, as D-047 and D-054 were; then the session
  gives Adrian the exact `hooks` block for `.claude/settings.local.json`, which only he writes (D-016), and night runs
  load it too. Check: `node --test adrian-rebuild/tools/test-decision-guard.mjs`.
- 2026-11-22 D-084 (Adrian, the same message; Q-32, variant a): an alert is one line with no ntfy title,
  `<project's folder base name> failed:<kind> <job id>`, e.g. `synchronizer failed:quota
  2026-11-16-f001-work-a-37c02ed6`; plain English (T-13), at most 100 characters (T-10), no path, label or job text
  (A-066). Check: R-033's golden test of the line.
- 2026-11-22 D-085 (Adrian, the same message; Q-34, option 1): the alerts run as a system service and timer on their
  own account (`User=` that account), installed by root with `node /opt/limen/seat/alerts.ts install --account <name>`,
  so the account name stays on the seat (gate 2 §0.5); the units are generated from typed definitions and verified with
  `systemd-analyze verify` before they are enabled (D-010); the ntfy topic reaches the service by `LoadCredential=` from
  a root-owned 0600 file; `limen status` warns when the timer is not active or the service failed (A-066);
  `seat/deploy.ts` re-renders installed units at each tag with the account they hold, and returns to the previous SHA
  with exit 4 when the verification fails. R-033 grows from M to L. Check: R-033's criteria; `## Deployment` 3.3.
- 2026-11-22 D-086 (Adrian: "zgodnie z rekomendacjami"; Q-36 a and Q-37 a, after review round 3 of D-083's decision
  guard, with both rounds of fixes spent): round 3's two notes are fixed by the main session without a fourth review,
  as D-047 (a) was. (1) In the guard, any long option without `=` takes the next word as its argument, a reading that
  can only miss a search, never count one that did not happen; (2) the wide line of its `ticket.md` is wrapped
  (D-053 (2) applied to a rebuild tool's `ticket.md`). Check: `node --test adrian-rebuild/tools/test-decision-guard.mjs`;
  `evidence/decision-guard/review.md` → Round 3.
- 2026-11-22 D-087 (Adrian: "rekomendacja"; Q-38, option 1, after R-030's review round 3 with both rounds of fixes
  spent; an exception to `## Agents`, step 6, for R-030 only, on D-044's pattern): a third round of fixes by the
  resumed implementer. H1: `limen abandon` keeps and names the worktree when a gitlink of the saved tree points to a
  commit that the project repository's object store lacks (`git cat-file -e`), with the reviewer's probe of round 3 as
  a test that fails before the fix; H2: `docs/commands.md:158` states G5's condition; H3: `outcome.md`'s test count.
  Review round 4 checks only H1–H3 and the absence of regressions; a new non-blocking note is fixed by the main session
  when it touches only text, or goes to the notes of the ticket that rewrites that part; a new blocking finding goes
  to Adrian; there is no
  fifth round. Check: `node --test test/cli/abandon.test.ts`; `R-030-unlanded-work-survives/review.md` → Round 4.
- 2026-11-22 D-089 (Adrian: "rekomendowane"; Q-40, option 1; the precedent is D-035): `compare --git` voided R-033's
  implementer run only because `## Change` (f) named its five `git rm` deletions in one backtick span with spaces,
  which `changePaths` does not read; HEAD, the refs, git's config, hooks and the reserved paths were unchanged. Adrian
  accepted the run. The main session writes each path in its own backticks in (f), takes a new `snapshot --git` and
  runs `compare --git` again, which must exit 0. Rule: `## Change` names every deleted or moved path in its own
  backtick span, with no spaces. Check: `node adrian-rebuild/tools/review-guard.mjs compare --git
  node_modules/.rebuild-review/R-033.git adrian-rebuild/R-033-alerts/ticket.md`.
- 2026-11-22 D-090 (Adrian: "uwagi do R-035"; Q-41, option 1): R-033's review round 3 notes 2 and 3 become two items
  of R-035, which changes `seat/alerts.ts` in stage 3, before `a0.3.0` and the alerts' install (3.3): (1) a project
  the alerts first read after their first run, and the install run again after `limen init`, mark that project's
  existing failures as reported without sending them (A-054); (2) the summary of a run that reads no project counts
  an unreadable project once, however many registries list it. R-033 is committed without them. Check: R-035's
  `ticket.md` → `## Change`; `R-033-alerts/review.md` → Round 3.
- 2026-11-22 D-091 (Adrian: "na noc pięć ticketów, potwierdzam godzinę 9:00"): the night of 2026-11-22/23 runs until
  09:00 with five tickets of stage 3 made `ready` by day: R-027, R-028, R-031, R-035 (with D-090's items) and R-100,
  whose `ticket.md` is checked again at `HEAD` after R-033 (D-025); R-036 and R-087 stay for the day. This is Adrian's
  request of D-024: the day session that prepares the tickets runs the D-024 preflight, shows its results, and starts
  `night.mjs --until 09:00`. Check: `## State`; `.night/status.json` in the morning.
- 2026-11-22 D-088 (Adrian: "zgodnie z rekomendacją"; Q-39, option 1, after R-030's review round 4 found a new
  blocking finding; a further exception to `## Agents`, step 6, for R-030 only): a fourth round of fixes by the resumed
  implementer with one item, I1: one function decides whether a worktree holds state the project's repository cannot
  hold, and prune, the setup prune, land, `prune --retire` and abandon all use it; a worktree whose `HEAD`, index or
  working tree holds a gitlink to a commit that the project's object store lacks is kept like a dirty one, whatever job
  names it, with a `kept` line naming the nested path. Tests: round 4's probe (abandon, then `limen prune`) and the same
  worktree through `limen land`, each failing before the fix. Review round 5 checks only I1 and the absence of
  regressions; a new blocking finding goes to Adrian. Round 4's note 2 (a nested repository's other branches, stash and
  reflog) goes to R-031's notes in `## Tickets`. Check: `node --test test/s9-housekeeping.test.ts`; `node --test
  test/cli/land.test.ts`; `R-030-unlanded-work-survives/review.md` → Round 5.
- 2026-11-23 D-092 (Adrian: "tak", after the night's Q-42 and Q-43 were found settled by D-087's rule; makes that
  rule general and amends `## Agents`, step 6): once a ticket's rounds of fixes are spent, a non-blocking review note
  that touches only text (`docs/`, `outcome.md`, `review.md`, comments) is fixed by the main session; a non-blocking
  note that needs code or tests goes to the notes of the ticket that rewrites that part, in `## Tickets`, or, when no
  ticket does, to the outcome's open points for the stage's gate; a blocking finding still goes to Adrian. A night
  does this itself and lists each note's destination among its night defaults, rather than writing a question. By it,
  Q-42 (R-031's round-3 notes: the GitHub poller's lockless reads around a retire, the two `abandonedOf`) goes to
  R-032's notes and Q-43 (R-035's queue diagnosis uses the advisory's one receipt per job and session) to R-036's.
  Check: `## Tickets` → the R-032 and R-036 notes; `.night/questions.md` → Q-42 and Q-43 resolved.
- 2026-11-23 D-093 (Adrian: "Zgodnie z rekomendacjami"; Q-44, option 1, asked in the conversation with a push after
  the sources were searched): every night default of the night of D-091 stands as recorded: R-027's `outcome.md` →
  `## Night defaults` 1–7 (among them 2, which reads A-056's "unknown" for a record with no `scope`, a pid with no
  start time and a live process on that pid as "its state cannot be read": no signal, the job stays `running` with a
  log line per attempt, and the sweep escalates it, R-032's note), R-028's 1–19 and its reading of AC-9 within (a)'s
  scope (a stop of a `starting` job and a group's reserved slot write `stopped` with no `stopRequested`), R-031's 1–26
  and its two review-round defaults (AC-12's first clause within the ticket's scope, `removeUnstartedRecords` going to
  R-032's note by z. 29; the workspace's abandon branches), R-035's 1–13 and R-100's 1–6. The open points of those
  tickets that need code go to the notes of the tickets that rewrite those parts (D-092): R-029, R-032, R-037 and R-087
  in `## Tickets`. Check: none (a record of confirmed choices).
- 2026-11-23 D-094 (Adrian: "rekomendacje"; Q-45, Q-46 and Q-47, option 1 each, asked in the conversation with a push
  after the sources were searched; splits are his, as at D-037 and D-061): three L tickets of stage 3 are split along
  the seams their inventories found (`evidence/inventories/R-032.md` → question 19, `R-034.md` → question 21,
  `R-037.md` → section 9). (1) R-032 keeps the minute sweep: `limen seat sweep` on a user timer, the reap moved out of
  `status`, `show` and the wake hook, `status` and `show` read only, the reaper's notes (a `deactivating` scope, a
  reaper inside the reaped scope, the escalation of a job that cannot be reaped, the `liveJob` callers), the systemd
  installer with lingering and `TimeoutStartSec`, deploy's verification, step 3.1; the new R-101 takes the daily
  steps: prune and retire as steps of the sweep, the `prune` command's removal (its old name), the archive instead of
  deletion (z. 29), the gitlink notes (D-088), `.publishing-<id>`, `jobKeeps`, the retire races (the poller's reads,
  the job's own lock, after owed wakes and alerts) and `abandonedOf`; so R-032's notes in `## Tickets` on those
  subjects are R-101's. (2) R-034 keeps the resume after the quota limit (A-016 (2)–(6), A-068, §6, step 3.4); the
  new R-102 cuts the seat rules (A-010, T-42 (1), step 3.5) and depends on R-034, since A-010 cuts them only once the
  resume holds; R-034's note on `limen rule`'s timer path is R-102's. (3) R-037 keeps the atomic closing commit
  (`applyTicketClose`, shared by land and `ticket done`: a temporary index, `main` moved from the expected value, the
  project's hooks, the ticket-lanes lock for every close, the refusals before the first write; R-092's finding 12);
  the new R-103 takes land as recorded steps (`merged`, `closed`, `cleaned`, a rerun that continues), the `cleaned`
  step's Herdr close, the `close` cut, `ticket done`'s markers as a step (the D-092 note) and step 3.9, depends on
  R-037, and R-054 depends on it in R-037's place. Check: `## Tickets` rows R-032, R-034, R-037, R-101–R-103, R-054;
  steps 3.5 and 3.9.
- 2026-11-23 D-095 (Adrian: "rekomendacje"; Q-48, option 1; amends A-016 (1)'s list of kinds): two failure kinds
  join A-016's twelve: `launch`, an end where the job's engine did not start (the wrapper outside its scope, a missing
  worktree, the engine's spawn error, a failed spawn or group launch, a failed wrapper launch, the wrapper's
  handshake), and `internal`, an error the wrapper itself throws (the class `internal` of T-02); a group's deadline
  before launch is `timeout`. No end that new code writes keeps a `null` kind. Check: R-029's criteria.
- 2026-11-23 D-096 (Adrian: "rekomendacje"; Q-49 and Q-50, option 1 each, asked in the conversation with a push after
  the sources were searched: T-04, T-18 (1), D-041 (6), D-070 (2), D-075, D-094 (3), R-030 Decision 6, R-031 Decisions
  1 and 4, `evidence/inventories/R-037.md`; amends D-094 (3) and T-04). (1) Q-49: the daily step of `limen seat sweep`
  that closes leftover Herdr tabs (T-18 (1)) is R-101's: it closes the recorded tabs (`herdr/`, `herdr/diff/`) of the
  finished jobs whose features are all closed (the rule of today's `limen close FNNN`, for every closed feature), the
  coordinator's own tab skipped; R-101 cuts `limen close` (exit 2, `next: limen seat sweep`; `movedBy: "R-101"` until
  then), gains API `herdr`, and step 3.9 checks that the sweep's unit reaches Herdr; R-103 keeps the `cleaned` step.
  (2) Q-50: `limen diff` and `limen open` become `change` commands, since each opens a Herdr tab and records its place
  so that Limen can close it; T-04's list drops `diff` (`taste.md`, dated); R-103 changes their kind. (3) Settled by
  the documents for R-103 (the session's reading; (i) and (j) named for Adrian's attention): (a) the steps are in
  `record.json` (A-021, gate 2 S1+): `merged` is R-031's `landed` marker, written in the same write as a new optional
  field `land` (D-079) that then records `closed` (the closing commit, or `null` when nothing closed) and `cleaned`,
  each once under the job's lock through the marker writer; (b) the order is merged, closed, cleaned, and the branch
  and worktree go in `cleaned` (A-021); (c) land runs through the runner with typed refusals (D-070 (2)), the terminal
  question between `validated` and `apply`, apply under a land lock of the job; (d) a failed step keeps its class with
  `next` `limen land <id>`, which replaces R-037's `limen ticket done <codes>`; (e) a rerun continues from the first
  step not recorded, never merges again after `merged`, deletes the branch only while its tip is in the target's
  history (z. 29), and after all steps exits 0 with the steps' line, as abandon's marked line; (f) after a kill that
  followed R-037's branch move, the rerun finds `Close <codes>: landed by <id>` in the target's history, finishes the
  checkout and records `closed`; (g) an older record (`landed`, no `land`) is continued from Git, as abandon's steps
  are (R-030 Decision 6), with no migration script (R-031 Decision 1); (h) retire keeps a record whose `land` lacks
  `cleaned`; (i) `cleaned` closes the job's `herdr/` and `herdr/diff/` tabs, the coordinator's own skipped,
  synchronously with `closeJobTab`'s bound and one retry, the result in the output and the job's log; a tab that does
  not close is a line and the step is recorded (T-18 (1): the sweep closes leftovers; T-01); the same close in `ticket
  done` (the finished jobs of its tickets) and in `abandon` (after its marker, still found from Git); (j) a rerun of
  `ticket done` on a ticket its own closing commit closed continues the marker step and, with nothing left, exits 0
  (T-02, the D-092 note), while a number with no ticket stays `NO_ACTIVE_TICKET`; (k) land's `irreversible` mark
  (D-075); (l) the watch tab's close at a job's end (`settleJobTab`, A-029) stays. R-103 is `ready (D-096)`: the night
  writes its `ticket.md` once R-037 is `done`. Check: `## Tickets` rows R-101 and R-103; step 3.9; T-04 in `taste.md`;
  R-101's and R-103's criteria.
- 2026-11-23 D-097 (Adrian: "zgodnie z rekomendacjami"; Q-51, Q-52 and Q-53, option 1 each, asked in the
  conversation with a push after the sources were searched: `evidence/inventories/R-032.md` → section 9 (the daily
  half, D-094 (1)), `R-034.md` → section 9, A-001, A-002, A-010, A-016, A-024, A-030, A-066, A-068, A-079, T-04, T-07,
  T-13, T-18, T-25, T-26, T-28, T-42, D-046 (1), D-057, D-079, D-088, D-092, D-094, D-096, R-029's and R-032's
  `ticket.md`, R-031's open points; the items marked (A) were named for Adrian's attention and stand as recommended).
  (1) Q-51: the resume after the quota limit is a step of `limen seat sweep` with no command of its own (T-18: prune
  and retire are steps with no command; A-024 puts the resume in the sweep); a resume at once is `limen continue
  <id>`, a manual run `limen seat sweep`, and T-26 (2)'s `resume --quota` names the operation. (2) Q-52: the race of
  a resume with `seat/deploy.ts` (its running-job check, then a checkout in place, so a resume in those seconds starts
  a job on mixed code: a `launch` or `internal` failure, nothing lost; a record with a new field is `BAD_DATA` for the
  old code after a rollback) is an accepted risk, named in R-034's `## Risk`. (3) Q-53: the seat's old
  `~/.limen/rules/` on the agents' account lies outside every project, so it is no LEFTOVERS entry: step 3.5 has
  Adrian check it and delete it by hand if he wants (no code reads it), as the seat folders after R-006.
  (4) Settled by the documents for R-101 (the daily half of R-032's inventory):
  (a) the daily steps (prune, retire, the leftover Herdr tabs) run inside the minute run of `limen seat sweep`, per
  project, when that project's last successful daily run is more than 24 h old, from a time stamp in the project's
  `.limen/` written after its daily steps succeed (absent: due; a failed step writes none, so the next minute tries
  again, T-02); a manual run runs what the timer runs (R-032 Decision 2);
  (b) `limen prune` exits 2 with `next: limen seat sweep` (its `movedBy` goes); `--dry-run` goes with the command,
  since an archive move can be undone (z. 29); `abandon`'s `NO_UNLANDED_WORK` names `limen seat sweep`;
  (c) (A) the setup prune at a job's start (`src/runtime/job-setup.ts`, `pruneForJob`, `LIMEN_SETUP_KEEP`) goes, so
  the sweep is prune's one caller (T-26 (2), T-04); R-103's `cleaned` step removes a landed job's worktree, so
  between daily runs only worktrees of jobs without unlanded work wait;
  (d) (A) "nothing is deleted" means nothing Git does not hold elsewhere: a clean worktree (its tracked files are in
  its branch; ignored files as A-001's Decision) and a landed branch whose tip is in the target's history (D-096 (3)
  (e)) are removed as today; a record that never started, a folder with no record and `.limen/.publishing-<id>` (past
  the 10-minute grace, its spawner gone, under the worktree lock) move to `.limen/archive/<YYYY-MM>/<id>/` (the month
  of `startedAt`, else of the move) under the jobs lock with a read again, as retire moves; and a folder in the
  worktree root that Git does not register and that has no `.git`, which `prunePass` deletes today with all it holds
  (`worktreeChanges` returns nothing for it), moves into the project's archive under a folder whose name is no month,
  so no reader takes it for a job;
  (e) `jobKeeps` keeps a terminal job's worktree while its scope is not ended, the question R-032 (c) gives the other
  `liveJob` callers (T-25);
  (f) the gitlink notes (D-088) change the shared `unsavedGitlink` for every caller (T-25): a gitlink counts only
  where a nested `.git` is there, a candidate whose `HEAD` has no commit is named in the failure, and `-z` entries are
  read whole;
  (g) (A) retire takes a job whose `landed` or `abandoned` marker is at least 24 h old, so the owed wakes and alerts
  of a job's end go out first (R-031 open point 4), with no new state;
  (h) retire also takes the job's own lock (R-031 open point 3); the GitHub poller, when its read of `result` or
  `log` misses, finds the job once more, in the archive too, so its reply does not say "No result" (Q-42's note);
  (i) the two `abandonedOf` functions get two names (T-25, T-18), chosen by the ticket;
  (j) `seat sweep` is not `irreversible` (a timer answers no terminal question, D-075); retire and the archive moves
  get tests of running again and of nothing lost (T-28 (3));
  (k) the leftover Herdr tabs as D-096 (1), closed synchronously with `closeJobTab`'s bound and one retry, a tab that
  does not close a line and the step recorded (as D-096 (3) (i)); `limen close` exits 2 with `next: limen seat
  sweep`;
  (l) `docs/seat/limen-prune.*` go, and the prune text of the docs and of `templates/agents.md` (its new first hash
  in `templates/.history/agents.md`) follows.
  (5) Settled by the documents for R-034:
  (a) the resume is a minute step, due once `now ≥ resetAt + 5 min`, with no timer per reset (T-42); the reset is
  R-029's;
  (b) (A) a `quota` job with `resetAt` `null` is not resumed until R-059's hourly reading (A-016 (4) needs the usage
  endpoint), and A-016 (4)'s "notify me once" is the existing alert `failed:quota`; (A) that alert rings only for
  `resetAt` `null`, and with a known reset the bell waits for `quota-exhausted` (A-016 (5)); it rang for 12 of the 18
  failures of M1 (gate 2 §1);
  (c) a resume takes a `failed` job of kind `quota` with a known `resetAt`, not `migrated` (D-057 (4)), with no
  `landed` or `abandoned` marker, that is the newest record on its worktree, with no age bound (z. 19); a group member
  is skipped and named in the run's output (`continue` refuses outside its team);
  (d) (A) exactly one resume: the newest-record check under the jobs lock, the one function `limen continue` also
  calls, so `LIVE_CONTINUATION` covers every job, not only group workers (today two continuations of one ordinary job
  can both start; z. 14);
  (e) the resumed job gets the parent's recorded route (A-030) and the default timeout of 90 min (the record holds no
  timeout); its context is the copied transcript until R-039 (A-079);
  (f) (A) code builds the resume's task from record fields (T-07, A-068), in English (T-13), with no provider text;
  its words for gate 5.3;
  (g) the cap of 3: the resumed job gets an optional record field with its attempt number (D-079); a job with
  attempt 3 that ends on the limit again is written `quota-exhausted` by finalize, so no terminal record is written
  twice; the alert `failed:quota-exhausted` exists;
  (h) owed wakes are a record field (D-057 (7.2), S1+), written as `advisory` and R-032's `stuck` are; the wake hook
  tells a coordinator turn that ended on the limit from its `errorMessage` by the one definition (T-25), and such a
  turn spends neither of the 2 attempts; the mark holds the reset read by R-029's reader; the sweep releases it at the
  reset + 5 min (with a `null` reset, after one hour, A-016 (4)), and the hook delivers it as today;
  (i) (A) the completion wake of a `quota` job says, from record fields, when Limen resumes it and that the
  coordinator does not continue it, instead of `Stop reason: <provider text>`; `templates/agents.md:68` changes; a
  coordinator turn of its own that ends on the limit, with no owed wake, wakes nothing (the extension that did goes,
  A-068);
  (j) the ticket sets what the sweep's unit needs so that a resumed job's launch finds `pi`, `node` and the bridge;
  the API is `pi, systemd`, and step 3.4 checks that the resumed job started and that an owed wake arrived;
  (k) (A) `docs/seat/quota-resume.ts` is cut, and step 3.4 has its link removed from the seat's Pi extensions before
  a0.3.0, which would otherwise point at a file that is gone;
  (l) the `movedBy` of the four `rule` entries becomes `"R-102"`, as R-032 and R-037 moved theirs to R-101.
  (6) Settled by the documents for R-102 (A-010):
  (a) the cut: the four `rule` entries, `src/commands/rule.ts`, `src/project/seat-rules.ts`, `endDueRules`, the
  start queue's rule hold, the cue's block, the board's header, the rule lines of `seat queue`, the decision kind
  `rules`, the subcommand branch of `src/help.ts` whose only case is `rule`, the ISO exception and the `ERRNO_TYPED`
  entry;
  (b) the coordinator registration (`.limen/coordinators/`, `liveCoordinators`, the sweep's `removeDeadCoordinators`)
  goes, since only `rule` reads it (R-002 kept it "for `limen rule` until R-034"); R-050 builds its own registered
  coordinator; the folder is a LEFTOVERS entry;
  (c) (A) the refusal is an `OLD_NAMES` entry with `next` `null` (D-046 (1); `limen decide` comes at a0.7.0), its
  sentence naming the automatic resume; its words for gate 5.3;
  (d) the start priority goes with no replacement (A-010), and D-013's weekly threshold stays manual; step 3.5 checks
  that no `limen rule timer` process runs (a live one sleeps at most 60 s and writes only `ended.<version>`).
  R-101, R-034 and R-102 are `ready (D-097)`: a night writes each one's `ticket.md` once its dependencies are `done`.
  Check: `## Tickets` rows R-034, R-101 and R-102; steps 3.4 and 3.5; the three tickets' criteria.
- 2026-11-23 D-098 (Adrian: "zgodnie z rekomendacjami"; Q-54–Q-57, option 1, 1, 1 and variant A, asked in the
  conversation with a push after the sources were searched: `evidence/inventories/R-098.md` → section 8, D-057 (4),
  D-072, D-073, A-037, A-078, gate 2 §2, T-03, T-18, T-25, T-27, T-37): `limen stats` per landed ticket and per
  coordinator turn (R-098). (1) Q-54: the unit "landed ticket" is a land: a job with a `landed` marker, its `parent`
  chain and the reviewers of its branch, from records; no ticket codes in the marker, so no on-disk change. (2) Q-55:
  M-03 is the coordinator sessions' total cache read divided by the lands whose `landed.at` lies in the sessions' time
  span. (3) Q-56: the coordinator sessions are read only from a new flag `--sessions <dir>`; without it `stats` prints
  no coordinator line; a directory that does not exist is a declared refusal. (4) Q-57: variant A of the output, four
  lines after the jobs table (`Lands …, per land: …`, `Lead time per land (median): …`, `Coordinator (…): …`,
  `Coordinator cache read: … per turn · … per land · first turn after a land: …`). (5) Settled by the documents, as
  R-098's `ticket.md` → `## Decisions` 5–7 records them: (a) a turn is one assistant message, a compaction adds tokens
  and is no turn; (b) no time filter; (c) M-04's land is the `limen land` or `limen ticket done` tool call in the
  session, its turn the first of the next run (A-037); (d) M-06 from the land's first queue entry or start to
  `landed.at`, with a part the records lack shown `—` and a `ticket done` land (its `at` a day) named on `Not read`;
  (e) M-07 counts the land's jobs only; (f) one transcript reader; and, correcting the reading sent with the questions,
  every session file of the `--sessions` directory counts, with no filter on the recorded `cwd`, since B.3 runs on a
  copy in another folder. R-098 is `ready` with its `ticket.md`. Check: R-098's criteria; `## Deployment` B.3 and B.4;
  the paragraph after the `## Measurement` table.
- 2026-11-24 D-099 (Adrian: "oba zgodnie z rekomendacjami"; Q-58 and Q-59, option 1 each, asked in the conversation
  with a push as "Q-51" and "Q-52", numbers D-097 and D-098 had already used; the precedent is D-089): (1) Q-58:
  `compare --git` voided R-034's implementer run only because `## Change` (h) wrote its one deletion as the span
  `git rm docs/seat/quota-resume.ts`, with spaces, which D-089's rule forbids and `changePaths` does not read; HEAD, the
  refs, git's config, hooks and the reserved paths were unchanged. Adrian accepted the run: (h) names the path in its
  own backticks, the main session takes a new `snapshot --git` and runs `compare --git` again, which must exit 0. (2)
  Q-59: the second occurrence of the slip makes D-089's rule code (z. 38): `check.mjs` rejects, in `## Change` of a
  ticket that is `ready` or `active` (the tickets an implementer gets; the `done` R-007 and R-023 keep the form in their
  history), a backtick span that holds `git rm` or `git mv` together with a path; a commit `Tools: …` with its test,
  after the commit `R-034:`. Check: `node --test adrian-rebuild/tools/test-ticket-rules.mjs`;
  `node adrian-rebuild/tools/check.mjs`.
- 2026-11-24 D-100 (Adrian: "rekomendowane, może być 15 min"; Q-60, option 1, asked in the conversation with a push
  after R-034's review round 1; amends D-097 (5) (b)): the alert `failed:quota` also rings for a `quota` failure with a
  known `resetAt` once the job is overdue, 15 minutes after its due time (`resetAt` + 5 min + 15 min), while it has no
  continuation (it is still the newest record on its worktree, with no `landed` or `abandoned` marker), once per job as
  every alert. One rule on record fields covers a group member (which the sweep never resumes) and a resume refused at
  every run (`ENGINE_MISSING`, `JOB_TREE_GONE`, `BAD_DATA`), with no counter and no new state (z. 1, T-01; the 15-minute
  grace is A-033's pattern); a resume that succeeds rings nothing, as D-097 (5) (b) intends. Check: R-034's
  `test/seat/alerts.test.ts`.
- 2026-11-24 D-101 (Adrian: "zmodyfikowałem", then "wkleiłem, przebieg się liczy o ile będzie spełniony warunek";
  asked in the conversation with a push, proposed by `limen-rebuild-29` after R-034): (1)
  `.claude/agents/rebuild-reviewer.md` → `## Reply format` gets one rule, written by Adrian with its Polish summary:
  each criterion is exactly one line, `AC-N: met: <evidence>`, with no bullet or continuation line below it and no other line in
  `## Criteria`, since nine replies of the rebuild were rejected by `review-verdict.mjs` for that form; the rule states
  what the script already checks. (2) Adrian wrote it while R-036's implementer ran, so `compare --git` voided that run
  for the reserved path alone; the run counts because `compare --git` named only that file and its blob was `0426fed`,
  the one the main session read after his edit (the pattern of D-099 (1)); a new `snapshot --git` follows the commit.
  Check: `node --test adrian-rebuild/tools/test-review-verdict.mjs`; the next replies of `rebuild-reviewer`.
- 2026-11-24 D-102 (Adrian: "wszystko dziś, rozpoczęcie przebiegu nocnego po zakończeniu otwartej pracy, przebieg
  nocny do 8:00", on `limen-rebuild-30`'s proposal in the conversation; amends D-024): (1) while
  `adrian-rebuild/.night/lock` is held by a live `night.mjs` (the owner's pid, start time and boot id match a running
  process), a day session only reads, whatever Adrian writes, and changes nothing in the repository; (2) the main
  session starts the runner as a background task that Claude Code tracks (`run_in_background`), as `nohup node
  adrian-rebuild/tools/night.mjs --until HH:MM` with stdout and stderr appended to `adrian-rebuild/.night/launcher.log`,
  so the runner's end wakes the session that started it; D-024's preflight stays; (3) at that wake the session sends
  Adrian a push, reads `## State` and `.night/status.json`, and takes over by day (a handover by D-047 when at 30–50 %
  context); (4) the resume rule, in `## Agents` → protocol: a session that finds a ticket `active` with a changed
  working tree first runs `review-guard.mjs compare --git` on that ticket's snapshot (exit 1 voids the run, and Adrian
  decides); on exit 0 it starts a fresh `rebuild-implementer` with the ticket's path and "the previous run was cut;
  finish from the working tree", then protocol steps 4–7; a review cut before its reply was saved runs again; (5) the
  guarantee of (1) in code: `night.mjs` exports the liveness check of `.night/lock` (as its takeover of an abandoned
  lock reads it; a lock whose text is no owner record is not live), and `handover.mjs start` and `close-previous`
  refuse with exit 1 and the lock's owner while it is live, since a `close-previous` during a night would stop the
  night's `claude -p`, which is older than the new session and runs in the repository, at a clean moment between its
  commits; built by the main session and reviewed by `rebuild-reviewer` as D-026 was, in the commit `Tools: …` after
  this one. Check: `node --test adrian-rebuild/tools/test-handover.mjs` (from that commit); `## Agents` → protocol.
- 2026-11-25 D-103 (Adrian: "Q-51 - rekomendacja"; gate 5.3, asked in the conversation): the three night defaults of
  the night of D-102 stand as recorded: R-087 F2 (an empty `GIT_ASKPASS` in the job's environment), R-098 F5 (the run
  parts less each job's queue wait), R-101 Decision 7 (the transport name `LIMEN_SETUP`). Check: the three tickets'
  `ticket.md` → `## Decisions`.
- 2026-11-25 D-104 (Adrian: "Q-52 - rekomendacja"): the items for gate 5.3 and those marked (A) in stage 3's
  `ticket.md` → `## Decisions` (69 in 14 tickets, `evidence/gate-5.3-inventory.md` → section 2) and the 41 new codes
  and wordings of R-034, R-037, R-102 and R-103 stand as written; R-065 and R-085 write the final texts and help.
  Check: the inventory's sections 2 and 5.
- 2026-11-25 D-105 (Adrian: "Q-54 - rekomendacja"): two `Tools:` commits before stage 4, each with its test and a
  review by `rebuild-reviewer` as for D-026: (1) the gate checks that it leaves no new ignored file in the checkout
  (R-102 `outcome.md` → Open point 6); (2) `check.mjs` checks that every test file a `ready` or `active` criterion
  names exists (R-103 `ticket.md` → Decision 24). Check: `git log --grep='^Tools:'`.
- 2026-11-25 D-106 (Adrian: "Q-55 - najpierw ja zamknę etap 3 po swojej stronie. W nowej sesji przejdziemy razem
  krok po kroku zamknięcie etapu 3 po mojej stronie."): stage 4 waits for Adrian's close of stage 3 on the seat: the
  deployment of `a0.3.0` and the seat steps 3.0–3.11 of `## Deployment`, with the projects' resumption (D-012); a new
  day session goes through them with Adrian one step at a time (he runs them; the session states each step, reads
  his results and records them in `## State`). Q-53 waits for its proposal. Check: `## State` → Next.
- 2026-11-25 D-107 (Adrian: "Q-53 - rekomendacja, Q-56 - rekomendacja, Q-57 - rekomendacja, Q-58 - rekomendacja,
  Q-59 - rekomendacja"; gate 5.3): (1) Q-53: stage 3's open points go as `evidence/gate-5.3-placement.md` proposes:
  notes for R-049, R-050, R-051, R-054, R-059, R-060, R-062, R-073, R-076 and R-085 in `## Tickets`, two new fix tickets
  of stage 4, R-104 and R-105, and no change for the rest; (2) Q-56: "refusal" keeps both meanings, a command's exit-1
  refusal and a guard's `BAD_DATA` of a Pi value (T-32 (4), D-055); (3) Q-57: a read command may take a bounded reading
  of an outside system, each bound named in T-04 by a dated line (`taste.md`), and the read test keeps its exceptions;
  (4) Q-58: the daily prune moves every folder of the worktree root that Git does not register into
  `.limen/archive/unregistered/`, `.git` or not, so nothing Git does not hold elsewhere is deleted (z. 29); this amends
  D-097 (4) (d) and is R-104's; (5) Q-59: a start-queue entry counts as live only when its job folder is one of the
  project's jobs, in R-104, which is M. Check: `## Tickets` rows R-104 and R-105 and their notes; T-04 in `taste.md`.
- 2026-11-25 D-108 (Adrian: "rekomendacja", to the session's option 1 for the alerts at step 3.3): the relay refuses
  the seat's IPv6 sender for its daily quota and takes IPv4 (`## State`, "`limen-rebuild-33`"), so the alerts run now
  with a temporary systemd drop-in on the seat that sets `NODE_OPTIONS=--dns-result-order=ipv4first` for
  `limen-alerts.service` only, and a fix ticket puts that setting into the alerts' unit (`seat/units.ts`); once a tag
  with it is deployed, Adrian removes the drop-in. The ticket's place is decided with the other engine facts this
  close refuted. Check: `## Tickets`, the fix ticket's row; `## Deployment`, the step that removes the drop-in.
- 2026-11-25 D-109 (Adrian, on finding (4) of the close of stage 3, the fallback wakes of the seat's trial jobs:
  "Jestem w stanie pogodzić się z testowymi artefaktami tego pokroju wynikającymi z przebudowy, ale nie powinno się
  to dziać na produkcyjnej wersji"): artefacts of this kind that the rebuild's own seat trials leave are accepted
  while the rebuild runs; the version the rebuild ends with (the session's reading of "produkcyjna wersja": a1.0.0)
  must not produce them, so a wake the coordinator answered is not delivered again, and the end of a job that no
  coordinator spawned does not reach a coordinator as a wake that names a subscriber. Finding (4) is `fix` before
  a1.0.0; its ticket and stage are decided with the other findings of this close (`## State`, "`limen-rebuild-34`").
  Check: `## Tickets`, the ticket's row.
- 2026-11-25 D-110 (Adrian: "Q-60 zgodnie z rekomendacją"; Q-60 asked at step 3.11, `## State`,
  "`limen-rebuild-34`"): GitHub enforces no ruleset on the private repositories of `synchronizer` and `ledger` on
  their account's plan, and Adrian keeps that plan (no GitHub Pro for two personal projects). §7 D1 becomes a rule per
  project: (1) in every project a watcher outside the agents' account keeps its own clone, fetches `main` with no
  forced update every minute, and alerts the phone on a forced update or a deletion of `main` on GitHub, keeping the
  history it held (R-106, stage 4, deployed with a0.4.0, with a read-only deploy key per repository as seat step 4.10);
  (2) a ruleset on `main` (no force push, no deletion, and from a0.5.0 push only from the owner channel's identity)
  where the plan of the repository's owner account enforces one, set by that account's owner; `synchronizer` and
  `ledger` have none. Steps 3.11 and 5.2 change accordingly, `### Resuming the projects on the seat` condition 6 goes
  (the resumption waits for neither), and among what narrows D-012's accepted risk the ruleset of 3.11 is replaced by
  T1 (R-087, verified at step 3.10: no job holds a credential) and, from a0.4.0, the watcher; until a0.5.0 the
  coordinator session still holds the write token, which B1″ (step 5.1, R-055) removes. Check: `## Tickets`, R-106's
  row; `## Deployment`, 3.11, 4.10 and 5.2.
- 2026-11-25 D-111 (Adrian, Q-61: "projekt zawodowy to nie jest cel przebudowy, cel przebudowy to budowa
  `limen-adrian`, projekt zawodowy to beneficjent przebudowy, projekt zawodowy skorzysta z `limen-adrian` najwcześniej
  w wersji a1.0.0"): the rebuild's goal is Adrian's Limen; a professional project of his, on a dedicated GitHub
  account of which his own account is a collaborator, with private repositories, is a beneficiary that uses it at the
  earliest from a1.0.0. Its onboarding is not part of the rebuild, and no ticket is added for it. Its name stays out of
  this public repository. Check: none (a statement of scope).
- 2026-11-25 D-112 (Adrian, Q-62: "Q-62 zgodnie z rekomendacjami"; the four findings of the close of stage 3, `## State`,
  "`limen-rebuild-33`" and "`limen-rebuild-34`"): (1) the exit 4 of systemd 259's `is-active` (E-18) → R-107; (2) the
  stall rule beside a message's parallel tool calls (E-19) → R-108; (3) D-108's fix ticket → R-109, with seat step
  4.11 that removes the drop-in; each S, `delegated`, `night`, in stage 4 with no dependency inside it, so a night can
  take them first. (4) (D-109) is a note with its criterion for R-051, which rewrites the wakes' delivery and text
  (A-008): the read of 2026-11-25 shows each of F012's 15 jobs delivered once to its coordinator's session with no
  unconfirmed attempt, so only fallback wakes are affected. The projects' resumption waits for none of them: a job's
  time limit bounds (2), (1) is a false alarm that loses nothing, and the drop-in covers (3). Check: `## Tickets`, the
  rows R-107–R-109 and the note for R-051.
- 2026-11-25 D-113 (Adrian, at the end of the close of stage 3 on the seat: "nie wznawiam jeszcze pracy na seacie, niech
  limity subskrypcji skupiają się na przebudowie limen"): the projects stay paused after the close; the Max window
  goes to the rebuild, and stage 4 starts without them. The resumption (D-012) is Adrian's word at a time he picks,
  with no date; until then no coordinator or job runs on the seat, so D-012's accepted risk is not live and D-013's
  yield has nothing to yield. The trial leftovers of the close are cleaned by Adrian first (a job's record is deleted
  only by a person, R-031 Decision 6). Check: `## State`, the resumption's entry when it comes.
- 2026-11-26 D-114 (Adrian: "wszystko zgodnie z rekomendacjami"; Q-63–Q-65, asked in the conversation from
  `evidence/inventories/R-039.md`): (1) Q-63: the Limen context message is a Pi custom message with a `limen-*` type,
  never a user message; at session start it is sent with no trigger while the session is idle, so it is appended before
  the first prompt and starts no turn, and after a compaction it is sent again with no extra turn (E-13); this departs
  from A-034 revision 4's `followUp` with `triggerTurn: true` for the context message only, and the wakes keep A-034's
  options. (2) Q-64: R-039 is the core (one module, the frozen and saved message, its sending at session start and
  after a compaction, the goldens); a new ticket R-110 (M, delegated, night, stage 4, after R-039) takes the
  continuation's reuse of the parent's message with one notice of the files changed since (A-079), the in-session
  `changed <file>` notices (A-037), and the board digest at the end of the context only when it changed (A-037, A-051).
  (3) Q-65: the message starts with a neutral fixed marker (a tag pair, as the cue's, with the role name); R-046 sets
  its words. Check: `## Tickets`, the rows R-039 and R-110.
- 2026-11-26 D-115 (Adrian: "wszystko zgodnie z rekomendacjami"; Q-66–Q-68, from `evidence/inventories/R-038.md`): (1)
  Q-66: R-038's fake reproduces in its bridge mode the engine facts E-1–E-14 that T-31 (1) names, among them the
  compaction, `agent_end`, `triggerTurn` and `nextTurn`, tool results, `before_agent_start` per run and the reasons of
  `session_start`, with one declaration of the bridge mapping (T-25); its size is L (was M). (2) Q-67: the bridge 5.0.3
  sources are read from `adrian-rebuild/input/vendor/pi-claude-bridge/` (the rebuild prompt's exception, nothing
  installed or run); the session fetched the tarball on 2026-11-26 and the permissions refused the `mkdir` of that
  folder, so until it is extracted R-038 relies on `evidence/engine-sources/bridge-5.0.3.md`, and seat step 4.1 shows
  the bridge log's format. (3) Q-68: T-31 (4), the scan for real waiting in tests, is R-083's (its definition over the
  whole of `test/` and its count at zero); until then the reviewer's question of T-31 covers new tests. Check:
  `## Tickets`, the rows R-038 and R-083 and R-083's note.
- 2026-11-26 D-116 (Adrian: "wszystko zgodnie z rekomendacjami"; Q-69–Q-71, from `evidence/inventories/R-105.md`): (1)
  Q-69: R-105's transitive scan also covers T-04's "never wait": no wait primitive (a lock taken with a wait, a
  `sleep`, a loop over `setTimeout`) is reachable from a read command, except the bounded readings that T-04 names by
  D-107 (3), each a named exception; no wall-clock test. (2) Q-70: R-105's ratchet names R-058 as the end of
  `src/commands/github.ts` and R-065 as the end of `src/commands/ticket.ts`, and each of those tickets has the
  criterion that its entry is gone. (3) Q-71: R-105 depends on R-104, since both change `src/runtime/start-queue.ts`.
  Check: `## Tickets`, the row R-105 and the notes of R-058 and R-065.
- 2026-11-26 D-117 (Adrian: "wszystko zgodnie z rekomendacjami"; Q-72–Q-77, from `evidence/inventories/R-106.md`): (1)
  Q-72: R-106's watcher runs on the alerts account. (2) Q-73: it is a step of the alerts' run, with the alerts' one
  sender, list of events and record of what was sent (T-25), so R-106 stays S; a network failure of the watcher does
  not fail the alerts' run: it is counted, and it alerts once 15 runs in a row failed (D-100's grace). (3) Q-74: the
  watch list and each repository's address and key are root-owned entries that Adrian writes at step 4.10, read as
  credentials; the agents' registry serves only a check that names a registered project with no entry, since a job
  could otherwise drop a project or redirect its address (A-006, z. 14). (4) Q-75: after a forced update the old tip
  goes to a kept ref with its time, the watch follows the new `main`, and each further forced update alerts again. (5)
  Q-76: the lines are `<project> main:forced <tip>`, `<project> main:deleted <tip>` and `<project> main:unwatched`, the
  tip as 12 hex characters (D-084's shape). (6) Q-77: step 4.10 proves the alert on a scratch private repository with
  its own read-only key, added to the watch for the trial (a forced push, then the deletion of `main`), then removed.
  Check: R-106 `ticket.md`; `## Deployment` 4.10.
- 2026-11-26 D-118 (Adrian: "wszystko zgodnie z rekomendacjami"; Q-78 and Q-79, from `evidence/inventories/R-107.md`
  and `R-109.md`): (1) Q-78: step 4.13 reads the job logs of each project for `not ended: exit code 4` dated after the
  deployment, since both lines go to the job's own log and never to the sweep's journal, and keeps its `stuck` half. (2)
  Q-79: step 4.11 drops the second install (4.0's deployment writes the alerts' units again), removes the drop-in,
  reloads, and checks that `systemctl show -p Environment limen-alerts.service` names
  `NODE_OPTIONS=--dns-result-order=ipv4first`, then no HTTP 429 and an alert on the phone. Check: `## Deployment` 4.11
  and 4.13.
- 2026-11-26 D-119 (Adrian: "zgodnie z rekomendacją", asked in the conversation while R-038's `ticket.md` was written):
  the bridge sources are still not extracted (the `mkdir` of `adrian-rebuild/input/vendor/pi-claude-bridge/` was
  refused again on 2026-11-26, although `.claude/settings.local.json` has a rule for it), so the format of the bridge
  log is not in the repository. The seat contract of T-31 (2) reads the `user` records of the Claude Code session file
  (JSONL) that the bridge writes and resumes, in the shape the bridge's `cc-session-io` writes and the Agent SDK sends
  (`type: "user"`, `message.content` a string or text blocks; `evidence/engine-sources/bridge-5.0.3.md` §1, §9, §10),
  for the first query of one coordinator turn and one job turn, against the fake's model view; a line it cannot read
  ends it with `BAD_DATA` (exit 4), never a pass. Step 4.1 first shows that file's format; a mismatch is a finding to
  fix before a0.4.0's further steps (R-011's precedent: `pi-rpc.mjs` declared from documentation, confirmed by B.2).
  The system part is checked in the repository by the fake's bridge view and its negative test, and on the seat by 4.1
  and 4.2 from the per-query CLI log. `taste.md` T-31 carries the change. Check: R-038 `ticket.md`; `## Deployment` 0.5
  and 4.1.
- 2026-11-26 D-120 (Adrian: "zgodnie z rekomendacjami"; Q-80, option 1, from `evidence/inventories/R-110.md`): the
  board digest and the change notices of R-110 ride the run as the cue does: each is a `limen-*` custom message that a
  `before_agent_start` handler returns, so it ends that run's prompt and adds no request and no turn; this departs from
  T-16's `followUp` with `triggerTurn: true` for them too, as D-114 (1) did for the context message, and the wakes keep
  A-034's options. `taste.md` T-16 carries D-114 (1) and this decision. Check: R-110 `ticket.md`; `taste.md` T-16.
- 2026-11-26 D-121 (Adrian, the same message; Q-81, option 1, from `evidence/inventories/R-042.md`): the 80 % steer
  says per role only what is true at its commit: reviewer and judge "write your verdict now"; researcher "give your
  report in your final message now"; worker, keeper, quality and group member "commit your work now"; each after "<N>
  min left before the timeout: ". R-063 adds A-059's "Limen runs the checks" and "the judgments" once its checks run.
  Check: R-042 `ticket.md`; the note of R-063 in `## Tickets`.
- 2026-11-26 D-122 (Adrian, the same message; Q-82 and Q-83, option 1 each, from `evidence/inventories/R-044.md`): (1)
  Q-82: at R-044's commit the modules header of `limen --help` reads "Modules: off by default; the owner switches them on
  in limits.json", which is true then; R-055 adds the owner channel and R-062 adds `limen init`, until the header is
  T-19 (5)'s text; this amends D-040's criterion for R-044 by D-040's own rule (the help "says only what is true now").
  (2) Q-83: R-044 loads `group-peer` in a coordinator only with groups on; A-082's "only in a session that leads a
  group", with the 1-second timer's end, is R-077's (its `group start` lead rule changes anyway). Check: R-044
  `ticket.md`; the notes of R-055, R-062 and R-077 in `## Tickets`.
- 2026-11-26 D-123 (Adrian, the same message; Q-84, option 1, from `evidence/inventories/R-045.md`): R-045 declares the
  coordinator's entry in the role table (its four tools, no skills), and R-050's coordinator start script applies it in
  stage 5; until then the coordinator, started by hand, keeps Pi's defaults. Check: R-045 `ticket.md`; the note of
  R-050 in `## Tickets`.
- 2026-11-26 D-124 (Adrian: "1"; Q-85, option 1, from R-044 `ticket.md`): R-044 depends on R-040 as well as R-015 and
  R-039, since both change `src/runtime/context-message.ts`, the manual and the `## Specs` register, and R-044's module
  files extend R-040's part files (`templates/manual.md`, `templates/registers/specs.md`); Q-71's precedent. R-045
  waits for R-040 through R-044. Check: `## Tickets` row R-044; R-044 `ticket.md` → Decision 15.
- 2026-11-26 D-125 (Adrian: "zgodnie z rekomendacjami"; Q-86, option 1, from R-045 `ticket.md`): R-045 depends on
  R-042 as well as R-044, since both change the `done` path of `finalizeJob` (`src/job/finalize.ts`), with
  `test/job/finalize.test.ts`, `src/runtime/wrapper.ts` and `test/cli/continue.test.ts`; Q-71's and Q-85's precedent.
  Check: `## Tickets` row R-045; R-045 `ticket.md` → Decision 15.
- 2026-11-26 D-126 (Adrian, the same message; Q-87, option 1, from R-110 `ticket.md`): R-110 depends on R-042, R-043
  and R-044 as well as R-039, since R-042 and R-043 change `hook/communication.ts`, R-043 and R-044 (after R-040)
  change `src/runtime/context-message.ts`, and R-110's comparison covers the parts R-040 and R-044 add. Check:
  `## Tickets` row R-110; R-110 `ticket.md` → Decision 19.
- 2026-11-26 D-127 (Adrian: "1"; Q-88, option 1, from R-038's `BLOCKED`): `test/s1-spawn.test.ts` relied on a fake
  that wrote no Pi turn; R-038's fake writes one with a zero usage, so the test removes the fake's own transcript
  before it plants its turns, and its assertions stay. Check: R-038 `ticket.md` → Decision 10.
- 2026-11-26 D-128 (Adrian: "rekomendacja"; Q-89, option 1, from R-038's last fix round): `test/s3-finish-wake.test.ts`
  hung once on its own with R-038's fake (a wake re-sent as unconfirmed, then delivery stopped); before R-038's commit a
  read-only subagent reads Pi 1.5.1's sources for whether a message sent while `agent_settled` is emitted waits for a
  run of its own after the event, as the fake does. If it does, R-038 goes on unchanged and the wake hook's defect becomes a finding
  (A-089) with a new stage-4 ticket (R-111, delegated, night, after R-038) and a deterministic test of the
  interleaving; if it is not, the fake's deferral is fixed in R-038 only after Adrian's yes, as a round beyond the two.
  Check: R-038 `ticket.md` → Decision 13; `review.md`.
- 2026-11-26 D-129 (Adrian: "rekomendacja"; Q-90, option 1, from `evidence/inventories/R-111.md` → section 2): two
  wakes sent in one sweep while the coordinator is idle race in Pi 1.5.1 (E-21): the second is dropped and its settle
  lands inside the first run. This is a new finding, A-090 (high, `fix`), fixed in R-111 together with A-089, so R-111's
  size is L (was M). The hook makes at most one send per idle sweep, and the other due wakes go as follow-ups from the
  run's `before_agent_start`. R-038's fake reproduces E-21 (T-28 (5)), and a test on it fails before the fix. Check:
  R-111 `ticket.md` → Decision 1; `audit.md` → A-090.
- 2026-11-27 D-130 (Adrian: "dla Q-91 wybieram rekomendację"; Q-91, option 1, from the night of 2026-11-26/27): a
  gate whose failing test is unknown cannot become a D-029 finding, so `gate.mjs` gains `--out <file>`: the whole
  output of `npm run check` and the gate's own lines, written atomically (D-018), with its exit code unchanged; built
  by the main session with its test and reviewed by `rebuild-reviewer` (a `Tools:` commit, as D-105 (1)); Adrian adds
  `node adrian-rebuild/tools/gate.mjs --out <file>` to `.claude/settings.local.json`. Then one gate run on R-042's tree
  with `--out`: a failure names its test, which becomes the finding and R-042 waits for its fix; a pass is R-042's gate,
  and the lost failure becomes an occurrence in R-042 `outcome.md` → Open points and a finding "a gate test failed
  once, its name unknown". Check: `node --test adrian-rebuild/tools/test-gate.mjs`; R-042 `ticket.md` → Decision 13.
- 2026-11-27 D-131 (Adrian, 2026-11-27 about 00:25, during the night: "zapisz tę poprawkę na później, bo to dobry
  pomysł"; the main session's proposal from that night's runs 2 and 3, which ended within 3 s on the five-hour limit
  before its reset at 22:30, so two of three retries were spent): when a run of `night.mjs` ends on a subscription
  limit, read from the run's stream-json result (`api_error: "usage_limit_reached"` with
  `api_error_params.rate_limit_info.resetsAt` and `rateLimitType`), never from its text (z. 2), the runner waits until
  `resetsAt` and does not count that run as a used retry; it still never starts a run at or after `--until`. Built by
  the main session with a test in `tools/test-night.mjs` and a `rebuild-reviewer` review, as D-026 was. Check: `node
  --test adrian-rebuild/tools/test-night.mjs`.
- 2026-11-27 D-132 (Adrian: "1"; Q-92, option 1): the main session's commit `9520a86` took R-042's two staged deletions
  (`src/job/task-note.ts`, `test/u14-task-note.test.ts`) by mistake; a fix commit restores both from `353c2bd` in the
  index only, without rewriting history, and R-042 stages their deletion again, so its own commit holds its whole
  change. Lesson for the main session: when a ticket's deletions are staged, a commit of other paths names its paths
  (`git commit -- <paths>`) or checks `git diff --cached --name-status` first. Check: `git diff 353c2bd <fix> -- src
  test hook` prints nothing.
- 2026-11-27 D-133 (Adrian: "rekomendacja"; Q-93, option 1, from the `BLOCKED` of R-043's round-1 fix run): the one
  failure of "a wake that enters no run is counted unconfirmed …" (`test/hook/wake.test.ts`, `ENOTEMPTY` on the
  `rmdir` of its temporary `home/.limen` during cleanup) in that run's gate, which R-043's change does not execute, is
  measured as in D-063 (2) and D-067 (1), not rerun for a green result: 10 runs of the file alone on R-043's tree and
  10 at `HEAD` through `fails-before.mjs`, recorded in R-043's `ticket.md` → `## Decisions`; then R-043's gate runs once
  more, and a failure of it is again a D-029 finding. The failure is finding A-092 (medium, `fix`): the test registers
  the removal of its folder before the hook's shutdown, so the folder may go while the hook still writes in it (the
  implementer's reading, to be shown by the fix's reproduction). A new ticket R-112, stage 4, size S, `delegated`,
  `night`, after R-043: the wake tests stop the hook before they remove its folder, with a reproduction that fails
  before the change. The main session carries it out (his consent in the same answer). Check: R-043 `ticket.md` →
  Decision 15; R-112's criteria; `audit.md` → A-092.
- 2026-11-27 D-134 (Adrian: "rekomendacje"; Q-94–Q-99, R-041's variants sheet by D-054 (3), each option (a)): (1)
  Q-94: the turn cue's tag pair and custom type are `limen-turn-cue`, the plan's term (T-18). (2) Q-95: the failure
  line is `Last turn failed (<reason>).`, the fact alone; what to do after a failed turn stays in the owner register.
  (3) Q-96: the job's vision line moves, as one line, into the job's context message; the board line goes, since
  every job role's text already forbids board edits, and the keeper's sentence about the per-turn cue
  (`templates/keeper.md:14`) goes with it. (4) Q-97: the owner register's first line becomes "Use the register the
  audience line names, and answer in the language of the owner's last message. Switch to plain technical English only
  for text another agent will execute or a file will keep (a ticket, a job task, a steer, a commit), because agents
  read it and the records keep one language."; it names no `limen ask` (T-13 and T-15 differ on its fields' language;
  R-068). (5) Q-98: the ASD-STE100 paragraph of `## Cue: Shared` moves unchanged under `## Agent` of the agent
  register. (6) Q-99: `templates/communication.md` is cut; the audience lines and the failure line are constants in
  `hook/communication.ts` beside the touch, ticket and board lines. Settled by the sources and not asked: the audience
  lines' words (T-13), the cut of the Shared, Human, Agent and Wake sections (A-077, T-15 (1)), the frame anchor (A-043),
  the touch, ticket and board-length lines, the tag pair (D-114 (3)). R-041 keeps the mode `pair`, its `Run` becomes
  `night`, and `rebuild-implementer` implements it. Check: R-041's criteria and golden tests.
- 2026-11-27 D-135 (Adrian: "tak"; Q-100, read as option 1 with "yes" to its R-112 part, the only option with a yes or
  no; an exception to D-029 until R-112, as D-031 was for A-087): R-041's main-session gate failed once, 1438 of 1439,
  on "the toast of a done job whose older record holds open checks is the plain done toast"
  (`test/hook/wake.test.ts`, `ENOTEMPTY` on the `rmdir` of its temporary `home/.limen` in cleanup), a test that
  executes nothing R-041 changes, the second occurrence of A-092's mechanism in another ticket (z. 38). (1) Until
  R-112, when the gate fails only on `test/hook/wake.test.ts` with `ENOTEMPTY` on the `rmdir` of its temporary
  `home/.limen`, the main session records the failure in the ticket's `outcome.md` as an occurrence of A-092 (the
  gate's output line and the count it reports) and runs the gate once more; any other failure, or a second failure of
  that file in the same ticket, follows D-029. R-112's commit removes the exception from `## Agents`. (2) R-112 is the
  next ticket after R-041, before R-045. Check: none (the outcome records each occurrence).
- 2026-11-27 D-136 (Adrian: "rekomendacja"; Q-101, option (a), from R-112's read-only inventory): the reproduction
  shows A-092's cause beyond the implementer's reading in D-133. The wake hook starts the project's registration in the
  seat folder at `session_start` without awaiting it (`hook/wake.ts:956` at `11860b9`: `void
  registerProject(root).catch(() => {})`), and its `session_shutdown` handler returns nothing, so the registry write
  outlives the hook's stop; `node:test` runs `t.after` hooks in the order they were registered, so today the folder's
  removal also comes first. A script outside the repository: a removal of the folder right after `session_start`
  failed with `ENOTEMPTY` on `home/.limen` in 2 of 100 runs; right after an awaited shutdown the seat folder did not
  exist, and after 300 ms it held `projects`. (1) R-112 changes `hook/wake.ts` as well: the hook keeps the
  registrations it started, and its `session_shutdown` handler returns once they have settled. Pi awaits each
  `session_shutdown` handler (E-22), so a stop on the seat (exit, `/reload`) waits for that write: normally
  milliseconds, at most the lock's 60 s bound when another live process holds the registry's lock. (2) The wake tests
  stop every hook they started, awaiting its shutdown, before they remove the project's folder; a new test that fails
  before the change shows the registry written, with no lock left, after an awaited shutdown. (3) R-112's sources add
  D-136 and E-22; its title stays. The main session carries it out (his consent in the same answer). Check: R-112's
  criteria.
- 2026-11-27 D-137 (Adrian: "Wybieram rekomendacje"; Q-102, option (b); he is away from Saturday 15:00 to Sunday
  about 20:00, and logged in on his phone): (1) after R-045's commit the main session hands over by D-047, and the next
  session runs D-024's preflight and starts `night.mjs --until 08:00` by D-102 (2); (2) on Saturday by day the session
  moves his answers from `.night/questions.md` and closes the unblocked tickets; (3) on Saturday at about 15:00 the
  session starts `night.mjs --until 08:30`, and at that run's end, when a `night` ticket of the stage can still start,
  `night.mjs --until 19:30` (`--until` reaches at most 18 h ahead: `HORIZON_HOURS` of `night.mjs`). His choice is his request
  for each of these starts (D-024). Before he leaves, the laptop is set as for D-053 (4) (his settings). A night run
  has no Remote Control, so its questions go to `.night/questions.md`. Check: `## State` and `.night/status.json` of
  each run.
- 2026-11-27 D-138 (Adrian: "rekomendacja"; Q-103, option (b)): `git log --grep='^R-NNN:'` matches any line of a
  message, and the published commits `b6365c8` and `f749fae` hold a body line that starts with `R-045:` and `R-105:`,
  so D-009's Rollback line would revert those commits too, and `check.mjs` counted them as the tickets' commits. (1)
  `tools/changes-entries.mjs` finds a ticket's commit by its subject, as D-009 words it ("keyed by the commit subject",
  "exactly one commit with the subject `R-NNN:`"; the main session's reading). (2) An entry's Rollback keeps D-009's
  form while every commit its `--grep` finds has a subject that starts with `R-NNN:`; otherwise it is `git revert
  $(git log --format='%H %s' adrian-rebuild -- | awk '$2 == "R-NNN:" {print $1}')`, which `check.mjs` requires and
  names in its error. Built by the main session with a test and a `rebuild-reviewer` review in
  `evidence/changes-subject/`, a `Tools:` commit right after R-045's (R-045's check runs on the working tree that holds
  the change, and the comments cite this entry, which R-045's commit carries). A commit body of the main session
  starts no line with `R-NNN:`, since such a line would make an older entry's Rollback collide. Check: `node --test
  adrian-rebuild/tools/test-changes-entries.mjs`.
- 2026-11-28 D-139 (Adrian: "Q-104: rekomendacja"; option 1, with "yes" to the new finding and ticket, asked in the
  conversation with a push after the sources were searched): a folder of the worktree root that Git does not register
  and whose `git status` fails (Git 2.56.1: `gitfile does not point to a valid repository` for a `.git` file that
  names a gitdir that is gone) is moved whole by the daily prune into `.limen/archive/unregistered/`, with a line that
  carries Git's failure, by D-107 (4)'s letter and z. 29; the change is in `src/runtime/pruning.ts` only, and
  `worktreeChanges` and its other callers (spawn, `limen status`, abandon, land, the pass over registered worktrees)
  stay as they are, so a registered worktree whose status fails still fails the step with `GIT_FAILED`. Finding A-093
  (medium, `fix`) and ticket R-113 (stage 4, S, `delegated`, `night`, after R-104). Check: R-113's criteria;
  `audit.md` → A-093.
- 2026-11-28 D-140 (Adrian: "decyzje nocne: zatwierdzam"): the four night defaults of the night of 2026-11-27/28 stand
  as recorded (D-054 (2)): R-047 Decision 11 (the Pi type contract counts a union field as checked when one member
  types it), R-104 Decision 9 (the gone-gitdir test asserts `GIT_FAILED`, as at `HEAD`, until R-113 changes it by
  D-139), R-105 Decision 10 (the walk in `test/structure.test.ts`, a mixed command file's entry covers its reads' waits,
  `startOrder`, the shared queue fixtures in `test/plant.ts`) and R-106 Decision 8 (systemd's flat credentials
  `watch_<file>`, the `unwatched` key by streak, resends, run-time entry checks, per-call git bounds), with each
  ticket's `outcome.md` → Night defaults. Check: the four tickets' `ticket.md` → `## Decisions`.
- 2026-11-28 D-141 (Adrian: "mamy jeszcze czas do 16:30", then "przesuwamy"; amends D-137 (3)): the weekend run starts
  once R-046 is `ready` (its variants sheet answered by D-054 (3) and its `ticket.md` written), at the latest at 16:30,
  with D-024's preflight and `night.mjs --until 08:30`; without his answers by 16:30 it starts with R-113 alone. While
  the runner holds the lock the day session changes nothing (D-102 (1)), so a start at 15:00 would leave R-046 out of
  the weekend. Check: `## State`.
- 2026-11-28 D-142 (Adrian: "nie rozumiem pytania o budżet, reszta zgodnie z rekomendacjami", then for the budget
  "zgodnie z rekomendacją"; R-046's variants sheet by D-054 (3), from `evidence/inventories/R-046.md` → section 7 (b)):
  every recommendation: V-1 (a) an author's practice item (AU-NNN) counts as a source; V-2 (a) one source comment per
  section; V-3 (a) a glossary of only the terms each role's message uses; V-4 (a) few terms, plain words for the rest;
  V-5 (a) a budget per role in ≈tokens (bytes/4), every module on, no headroom until R-086; V-6 (b) the frame and the
  cue's anchor in rule-and-reason lines; V-7 (a) T-18's words for the marker (`coordinator`, `group team`), the part
  headings and the notice; V-8 (a) one shared part for every job role, A-085's check over the files; V-9 (b) T-15 (1)
  as one reply rule, "Before you send" goes; V-10 (a) a passage that another ticket deletes keeps its words and names
  that ticket; V-11 (a) R-046 splits: part 1 (M) keeps the ID, and R-114 (stage 4, M, `pair`, `night`, after R-046)
  rewrites the coordinator manual and sets the budgets (M-13), so R-086 depends on it too. Both keep the mode `pair`
  with `Run` `night`, and `rebuild-implementer` implements them. Check: both tickets' `ticket.md` → `## Decisions`.
- 2026-11-28 D-143 (Adrian, about 16:30, before he went offline: "rekomendacja, zgoda na restart, decyzja domyślna
  ok"; Q-105 of the weekend run, relayed in the conversation once the sources were searched): (1) Q-105 → option 1:
  the worker keeps the ticket contract and the picture front matter; `## Ticket contract` leaves
  `templates/coordinator.md`, and `templates/modules/picture/coordinator.md` is removed with `git rm` (R-046 `## Change`,
  D-089). (2) R-046's night default (`src/job/group-packet.ts` reads `templates/group-member.md` through the one strip
  function) stands. (3) His consent to a new start of the runner (D-024): once the run that held the lock ends, the
  session records (1) and (2), sets R-046 `ready`, runs D-024's preflight and starts `night.mjs --until 08:30`; at that
  run's end, `--until 19:30` on Sunday when a stage-4 `night` ticket can still start (D-137 (3)). Kept in the session's
  memory while the lock was held (D-102 (1)). Check: R-046 `ticket.md` → `## Decisions`; `## State`.
- 2026-11-29 D-144 (Adrian: "zgodnie z rekomendacjami", gate 5.4, Q-106 option 1): the 37 night defaults no decision
  had confirmed stand as recorded: the night of 2026-11-26/27's R-039 `outcome.md` → Deviations / night defaults
  1–12, R-040 Decision 12 and 1–12, R-042 Decision 9 and 1–10, and R-114's (`ticket.md` → `## Decisions`, the
  references regenerated through `git rm` and the test). Check: `evidence/gate-5.4-inventory.md` → section 1.
- 2026-11-29 D-145 (Adrian: "zgodnie z rekomendacjami", gate 5.4, Q-107 option 1): the ten texts and five new error
  codes of `evidence/gate-5.4-inventory.md` → section 5 stand as written; the final texts and help stay R-085's and
  R-065's (D-104). Check: that section.
- 2026-11-29 D-146 (Adrian: "zgodnie z rekomendacjami", gate 5.4, Q-108 option 1): stage 4's open points go as
  `evidence/gate-5.4-placement.md` proposes, with its nine questions answered by their recommendations: (1) Pi's
  message shape is declared once, in the adapter (`src/runtime/pi-api.ts`), and the bridge view imports it, in R-116,
  which is M (T-32 (1)); (2) R-085 renames T-18's code identifiers left at its time and adds T-18's check, S → M;
  (3) a fix ticket, R-117: the reference tests rewrite their files under a switch only the tests read, so one allowed
  `node --test` command regenerates them; (4) a fix ticket, R-118: a refused `deleted` or `unwatched` send stays in
  the watch's state folder until it is sent, which amends R-106 Decision 8 (3) and Decision 9 F1; (5) a tool's own
  output (`tool_execution_update`) stays no progress for the stall rule: R-108 Open point 1 is `rejected` (T-17),
  revisited when the seat shows a `stalled tool` failure of a tool that printed within its window; (6) a fix ticket,
  R-119: the daily prune moves a folder that a job's record names as its worktree and whose status Git cannot read, as
  D-139 moves one no record names, which amends D-139's "the change is in `src/runtime/pruning.ts` only"; (7) a
  `Tools:` commit: `fails-before.mjs --out <file>` writes the whole run, as `gate.mjs` does by D-130, in D-105's form;
  (8) R-115, R-116, R-117, R-118 and R-119 come first in stage 5, as D-107 (1) placed gate 5.3's fixes, and a0.4.0 is
  tagged at the close commit; (9) the session removes the checkout's ignored `.limen/` after Adrian's yes, which this
  answer gives; (10) the notes for 22 planned tickets go into `## Tickets` and step 4.2 gains R-039 Open point 1's
  check. Check: `## Tickets` rows R-115–R-119, R-085 and the notes of gate 5.4; `## Stages` → Stage 5; step 4.2;
  `git log --grep='^Tools:'`.
- 2026-11-29 D-147 (Adrian: "wdrażamy etap 4 teraz", Q-109 option 1): the seat deployment of a0.4.0 runs now, with
  the session beside Adrian one step at a time, as D-106 did for a0.3.0 (he runs the steps; the session states each,
  reads his results and records them in `## State`): `## Deployment` 0.1–0.3, 0.4's dry run of `limen migrate`, 4.1,
  4.7, 4.2–4.6, 4.9, 4.10, 4.11, 4.12–4.14, 0.6 with 4.3, and 4.8 after the session's proposal (D-050). Stage 5 does
  not wait for it (`## Stages` → Closing a stage). Check: `## State` → "`limen-rebuild-47`".
- 2026-11-29 D-148 (Adrian: "obie zgodnie z rekomendacjami", Q-111 option 1): step 4.1's bridge contract exited 1 on
  a new coordinator session; the cause is R-038's view, not the model's input: Pi 1.5.1 puts an empty `system` entry
  between the session's `limen-context` message and the first prompt, the bridge's trailing user run stops at it
  (`trailingUserRunStart`, `bridge@5.0.3/src/session-persistence.ts#L413-L417`), so the context message is imported
  as its own history record (REBUILD), and Claude Code adds `No response requested.` as the assistant record after it
  on resume; `src/runtime/bridge-view.ts` drops `system` entries before it finds the run (`trailingRun`), so it
  declares one joined `fresh` record. A fix, not the rollback of 0.7: a stage-4 fix ticket R-120 (the view finds the
  run as the bridge does and declares Claude Code's record after a rebuilt history that ends in a user record, with
  its tests and the fake's reference views), the PATCH tag a0.4.1, its deployment, and step 4.1 again (`## Stages` →
  Closing a stage). Check: `## Tickets` row R-120; `## State` → "`limen-rebuild-47`".
- 2026-11-29 D-149 (Adrian: "obie zgodnie z rekomendacjami", Q-112 option 1): the seat steps 4.2–4.14 go on now on
  a0.4.0, against D-119's "before a0.4.0's further steps", because the session files show that the model receives
  the context message whole and first, and those steps measure the seat's behaviour, not the view; after a0.4.1 only
  step 4.1 runs again. Check: `## State` → "`limen-rebuild-47`".
- 2026-11-29 D-150 (Adrian: "zgodnie z rekomendacjami", Q-113 option 1): the seat steps that need jobs run now as
  deployment steps, not as D-113's resumption of the projects: 0.6, the trial route, with synchronizer's F011 (the
  coordinator's proposal: small, needing nothing of Adrian), with 4.3, 4.4's second half, 4.5 and 4.2 (c), (d) and (f)
  on it; 4.12–4.14 with throwaway trial jobs (`sleep`, a file write) that change no project code; and 4.1's job part
  on a0.4.1 (D-148). The projects otherwise stay paused (D-113). Check: `## State` → "`limen-rebuild-47`".
- 2026-11-29 D-151 (Adrian: "zgodnie z rekomendacjami", Q-110 option 1): the laptop checkout's ignored `.limen/`
  stays (D-146 (9) closes as "leave"): `Bash(rm *)` is denied, so no permission prompt can allow its removal, and
  `gate.mjs` counts only ignored files new since its own start. Check: `## State` → "`limen-rebuild-47`".
- 2026-11-29 D-152 (Adrian sent the coordinator the message of Q-114 option 1, then: "no recenzja 2 się skończyła, co
  robić?"): F011's trial route lands only after a review 2 of the tip `aa61755`, which holds the coordinator's own
  change after review 1's PASS at `896d371`. This applies A-013 V3 by hand until R-071 (a0.7.0) codes it; a commit
  after the PASS that touches only `spec/` (the filed review) needs no new review (A-013 V2). Check: `## State` →
  "`limen-rebuild-48`".
- 2026-11-30 D-153 (Adrian: "zgodnie z rekomendacjami", Q-115 option 1, the limit at its default): on F011's route the
  coordinator waited about 16 minutes in one Bash call, a loop around `sleep 20`, which R-047's guard passes because
  it judges one `sleep` at a time (z. 14). Every Bash call of the coordinator ends after 120 s by code: the hook of
  R-047 sets the call's `timeout` to at most 120 s (Pi 1.5.1 lets a `tool_call` handler change `event.input`, and its
  `bash` tool takes `timeout` in seconds with no default); a call that is one `limen` command and nothing else keeps
  its own timeout, so `limen land` is never cut half-way. The `sleep` refusal of R-047 stays. This also makes the
  manual's own-hands bound (checks of about a minute) hold in code. Ticket R-121 (stage 5, S, delegated, night).
  Check: `## Tickets` row R-121; step 5.21.
- 2026-11-30 D-154 (Adrian: "zgodnie z rekomendacjami", Q-116 option 1): synchronizer's Windows check of a candidate
  pushed a branch from the agents' account (`limen/windows/f011-896d371`, created and deleted), which step 5.1 ends
  (the agents' account gets a read-only token, G2 B1″). The Windows check runs after publication instead: the
  project's GitHub Actions run it on the published `main`, Limen reads the run's conclusion with the read-only token,
  and a failed run rings the phone and wakes the coordinator, which opens a fix ticket; no candidate is pushed before
  land, and the owner channel gets no request queue. Ticket R-122 (stage 5, M, delegated, night, after R-055 and
  R-051). Check: `## Tickets` row R-122; step 5.22.
- 2026-11-30 D-155 (Adrian: "zgodnie z rekomendacjami", Q-117, `evidence/m05-after-proposal.md`): M-05 at step 4.8
  runs with E1 and I1. E1: the hidden set is the three files that drive synchronizer from outside
  (`test/integration/listener.ts`, `proof.test.ts`, `seat.ts`), without the unit test that imports the reference's
  names; every name they import is exported at the start commit `1fe9df6`; the controls run first (the reference with
  the set passes, `1fe9df6` with it fails at the test's behaviour, not at `tsc`, else E2). I1: root starts each
  attempt as a transient system service of the agents' account with `InaccessiblePaths=` both production checkouts,
  tried first on B.2's one-line smoke ticket. The three attempts run after a0.4.1 is deployed, at a time Adrian picks
  for the Max window; the main session writes and tries the commands first. B.2's result stays as it is. Check:
  `evidence/m05-after-proposal.md`; `## State`.
- 2026-11-30 D-156 (Adrian: "rekomendacja", Q-118 option 1): step 4.2's last check (R-039 Open point 1, D-146 (10): a
  coordinator started while a finished job's wake is owed gets the context message first and the wake after it) moves
  to R-050, because before R-050 a new session receives no wake of a job that finished before it (A-033: subscriptions
  per session, a fallback wake only for a session that is a subscriber of some job; seat step 4.2 on a0.4.1). R-050's
  notes in `## Tickets` carry the order (the wakes delivered at `session_start` follow the context message), and step
  5.11 checks it after the reboot; step 4.2 names the move. Check: `## Tickets` → the notes, R-050; `## Deployment`
  4.2 and 5.11; `## State` → "`limen-rebuild-50`".
- 2026-11-30 D-157 (Adrian: "Decyzja 1: zatrzymane", "Decyzja 2: rekomendacja", Q-119 option A): at `a0.4.1` the
  coordinator of a same-task attempt lands the ticket and then takes the project's next tickets on its own until the
  time limit (`f013-1`: F013 landed after 25 minutes, then F004–F008, outcome `timeout`, candidate F008's worker;
  `f013-2` the same), so (1) `f013-2` and the queued `f013-3` are stopped, and (2) the runner ends an attempt at the
  first land of a worker job into the clone's `main`, with the landed worker as its candidate, stopping Pi and any
  following job as at the time limit; without a land the end and the candidate stay as D-021 has them. The input
  stays (D-049 (3)), B.2's result stays (D-050, z. 40), `f013-1` and `f013-2` stay as diagnostics, and three new
  attempts run. Check: `evidence/same-task-first-land/`; `evidence/m05-after-a041.md`; `## State`.
- 2026-11-30 D-158 (Adrian: "rekomendacja", Q-120 option A; the precedents are D-035, D-089 and D-099):
  `review-guard.mjs compare --git` voided the implementer's run of D-157's runner change only because the spec's
  `## Change` did not name `adrian-rebuild/tools/test-same-task.mjs` (every path under `tools/` is reserved unless
  named), which AC-1 and AC-4 need and the main session's prompt put in scope; HEAD, the refs, git's config, hooks and
  the other reserved paths were unchanged. Adrian accepted the run: `## Change` names the test file, a new `snapshot
  --git` and `compare --git` exit 0. Check: `evidence/same-task-first-land/ticket.md` → `## Decisions`.
- 2026-11-30 D-159 (Adrian: "rekomendacja", Q-121 option 1): E1 failed the three valid attempts of 4.8 (`f013-4`,
  `f013-7`, `f013-8`) on the same 8 hidden tests, each on a choice F013's ticket leaves open (the proof's HMAC input
  and encoding, which the hidden `listener.ts` makes the reference's way; error texts; an 8,000 ms bound), so by z. 41
  E1 is not a correct evaluator of this task. (1) 4.8 closes without pass^3: E1's `passed 0 of 3` is recorded as the
  evaluator's coupling to the reference, and pass^3 at 4.8 is `unmeasured` for that reason; 4.8's M-05 result is the
  run signals by z. 37 (the owner's decisions, delegation, review, land, the candidates' own gates, the M-05 counts)
  against B.2. (2) Before step 9.1 the main session writes E2 (D-155's fallback): a black-box test from F013's ticket
  only, every assertion traceable to a ticket line, checked by the same controls (the reference passes, `1fe9df6`
  fails at the test's behaviour); at 9.1 it evaluates 9.1's attempts and, retroactively, the candidates of `f013-4`,
  `f013-7` and `f013-8`, whose folders stay on the seat. Check: `evidence/m05-after-a041.md`; `## Deployment` → 9.1.
- 2026-11-30 D-160 (Adrian: "Zapisz to na przyszłość, zgodnie z rekomendacjami"; his question why a0.4.0's deployment
  took two days): from the tag `a0.4.0` (2026-11-28 22:17) to the close of step 4.8 (2026-11-30 20:00) about 17 hours
  were work: 4.7 h the deployment and the seat checks of a0.4.0, 2 h the fix R-120 with a0.4.1's second deployment,
  and 10.5 h step 4.8's M-05 attempts, whose runner did not yet read R-021's `record.json` and measured to the time
  limit instead of the first land (two `Tools:` commits during the window, D-155 and D-157), two attempts void at the
  weekly limit and E1 coupled to the reference (D-159); the rest was Adrian's absence and the night. From a0.5.0 on:
  (1) a stage's deployment and seat checks are apart from its measurements (M-NN): a measurement runs as root's
  unattended service, the main session reads its one report at the end, and the next stage does not wait for it;
  (2) before the seat window, every seat tool that the stage's checks or measurements run (the same-task runner,
  M-02's command, the block scripts of (3)) runs against the stage's tag on the fake engine, so a change of format
  such as R-021's is found on the laptop; (3) the seat checks of one block are one script, tried on stubs, that Adrian
  runs once and whose one output he pastes, instead of one step at a time. Check: `## Stages` → Closing a stage,
  steps 2 and 5; `## Deployment` → After stage 5 (a0.5.0), written in this form at the close of stage 5.
- 2026-11-30 D-161 (Adrian: "zgodnie z rekomendacjami"; his question whether a weekly limit spent in three days is the
  real need): the week of 2026-11-23 on the laptop cost $1,836 at Opus 5.5 API rates for 34 tickets, about $54 a
  ticket and about 5 % of the weekly limit; the implementer 48 %, the main sessions 25 %, the reviewer 17 %, the
  inventories 9 %; cache reads 53 %, cache writes 27 %, output 20 %, all at effort `xhigh`
  (`evidence/cost-2026-w48.md`). (a) The implementer runs the tests of its scope (`node --test` of the test files its
  change adds or changes and of the modules it changes), `npx tsc --noEmit`, `check.mjs` and Biome, never the full
  gate: the main session's gate of protocol step 4 is the one that counts and now the only one. 67 of the
  implementer's 68 cache rewrites above 100k tokens came after a pause longer than 5 minutes, the subagents' cache
  lifetime, which its own gate of about 6.5–7 min exceeds ($133). The definition in `.claude/agents/` still names the
  gate and only Adrian can change it, so the main session's call of the implementer states (a) (`## Agents` → protocol
  step 3). (b) The main session delegates a read-only inventory of a ticket's facts only for an L ticket; for S and M
  it gathers them itself with `git grep` and `sed -n` (the inventories cost $174, and the implementer reads the same
  code again). (c) A measurement, not yet a rule: the reviewer and the inventories run at effort `high` (the Agent
  call's `effort`, by Adrian's explicit choice) for the next five tickets reviewed, R-119 first; the implementer and
  the main session stay at `xhigh`. Per ticket it records the review rounds, blocking findings, notes, `FAIL`
  verdicts, the reviewer's API-equivalent cost a run, and any defect that a next round, the gate or the seat finds in
  a part the review passed, against the baseline of the 34 tickets at `xhigh` (2.5 rounds a ticket; 11 blocking
  findings, 334 notes and 10 `FAIL` verdicts in 85 rounds; $2.8 a reviewer run); then Adrian decides whether `high`
  stays. Check: `## Agents` → protocol steps 2, 3 and 5; `evidence/cost-2026-w48.md`.
- 2026-11-30 D-162 (Adrian: "R-123 zgodnie z rekomendacją"; R-119 `outcome.md` → Open point 1): in a workspace project
  with several repositories, a pass of the daily prune reads every job's unlanded work but takes as no checkout only its
  own unregistered folders, so a job of another repository whose recorded folder Git cannot read still fails the prune
  with `GIT_FAILED` when that pass runs first (A-093's harm, for such a project). A fix ticket, R-123 (stage 5, S,
  `delegated`, `night`): the reader takes the unregistered folders of every repository of the project, listed before
  the first pass; each pass still decides only over its own candidates. Check: `## Tickets` row R-123;
  `R-123-workspace-prune-every-repository/ticket.md`.
- 2026-11-30 D-163 (Adrian: "wszystko zgodnie z rekomendacjami", option A; his rule of the same evening): every decision
  put to Adrian names the recommendation as chosen after weighing the pros and cons of every option, and gives why to
  choose it, its consequences, its pros and cons (obligatory whenever they exist, never invented) and the pros and cons
  of each alternative. Enforced in code where code can see it: (1) `tools/decision-guard.mjs` checks a new entry of
  `.night/questions.md` for the weighing line of its recommendation and a `Pros:` and `Cons:` line per option (`none`
  with a reason allowed); (2) a new `Stop` hook reads the assistant text of the current turn and, when it holds a
  decision question (a fixed marker), requires the same in Polish (`Zalety:`, `Wady:`), blocking the end of the turn
  until the message is fixed. The
  hooks check the form, not the truth of the pros and cons, as D-083's guard proves searching, not use. A `Tools:`
  commit with tests, by day; Adrian registers the `Stop` hook in `.claude/settings.local.json` (the sessions may not
  write `.claude/**`). Also in the project memory. Check: `git log --grep='^Tools:'`; `tools/test-decision-guard.mjs`.
- 2026-11-30 D-164 (Adrian: "wszystko zgodnie z rekomendacjami", option 1a; R-057): once the claim mirror in a
  project's `.limen/github/claims/` is cut (A-062), the agents' account reads a claim from the poller's per-project
  state directory, which stays poller-owned and becomes readable, not writable, for the `limen-github` group
  (directory 0750, readable claim 0640); the poller writes each claim twice there, the full one 0600 with its outcome
  nonce and a readable one 0640 without it; the poll lock moves into the poller's private state, and `github
  disconnect` waits for it only by reading it (at most 60 s, as today). Rejected: (b) the claim passed through `github
  deliver` and kept by the coordinator (a copy the agents can write, against A-062 and A-007); (c) A-062 moved to R-058
  (the mirror and the lock would stay in the worker tree until R-058, behind R-051–R-048). Check: R-057's `ticket.md`.
- 2026-11-30 D-165 (Adrian: "wszystko zgodnie z rekomendacjami", option 2a; R-059): one systemd user timer on the
  agents' account runs `seat/usage.ts` every 2 minutes, which writes the usage endpoint's answer to `usage.json`
  atomically; the status line and Limen's quota resume (A-016 (4)) only read that file and check its age. Rejected:
  (b) the status line's lock-and-cache moved to `seat/` and called by Limen too (a lock between panes and Limen, and
  the budget held only while every caller takes it). Check: R-059's `ticket.md`.
- 2026-11-30 D-166 (Adrian: "wszystko zgodnie z rekomendacjami", option 3a; R-048): a job's Pi agent directory is a
  root-owned folder given by `PI_CODING_AGENT_DIR` in the job's environment, holding `claude-bridge.json` with the
  pinned Claude Code path and an empty `auth.json`, made by the seat script (R-049, step 5.3), because in isolated mode
  the bridge reads the executable only from `claude-bridge.json` in Pi's agent directory (`bridge@5.0.3/src/config.ts`,
  `src/package-config.ts`) and D-005 and E-15 require a place the agents' account cannot write. A seat check confirms
  that Pi 1.5.1 starts, works and ends a job with that folder read-only (Pi writes there `auth.json` when it is
  missing, settings on a change, migrations of old files and a crash log). Rejected: (b) `claude-bridge.json` in the
  agents' `~/.pi/agent/` (a job could point the bridge at another program; against D-005). Check: R-048's `ticket.md`.
- 2026-12-01 D-167 (Adrian: "zamieniamy dolny limit kontekstu z 30% do 40%"): a session hands over at a safe point
  when its context is between 40 and 50 % used, no longer from 30 %; 50 % means "hand over at the nearest possible
  moment", not in the middle of work (Adrian: "limit 50% oznacza »przekazujesz w najbliższym możliwym momencie«, a nie
  w środku pracy"): from 50 % the session starts nothing new and hands over at the next safe point, so D-033's handover
  mid-ticket at 50 % is gone (amends D-033 and D-047). Also in the project memory. Check: the handover lines of
  `## State`.
- 2026-12-01 D-168 (Adrian: "zgodnie z rekomendacjami", Q-122 option 1): R-118's Open point 1 gets a fix ticket,
  R-124 (stage 5, S, `delegated`, `night`): a watcher state whose line is still unsent when a run sees `main` (or
  reaches the remote) is marked `ended`, and the next deletion (or run of failures) starts its own occurrence once that
  line is sent, so a second deletion of `main` rings (D-110 (1); A-066: the bell is the only escalation path).
  Check: `## Tickets` row R-124; `R-124-watch-ended-state/ticket.md`.
- 2026-12-01 D-169 (Adrian: "zgodnie z rekomendacjami", Q-123 option 2): the reviewer and the inventories stay at
  effort `high` for five more reviewed tickets that include M tickets of stage 5, recorded per ticket as D-161 (c)
  records them, then the same comparison with the $ a run from the cost script by day, and Adrian decides whether
  `high` stays; D-161 (c)'s five S tickets showed 1.6 rounds a ticket against 2.5 and no defect found after a review, but their
  size differs from the baseline's (z. 40). Check: `## Agents` → protocol steps 2 and 5; each `review.md`.
- 2026-12-01 D-170 (Adrian: "zgodnie z rekomendacjami", Q-124 option 1; R-057, A-063): A-063's "the repo identity
  (`owner/repo`) is stored in the poller's private state at `github connect`" cannot hold, because `github connect`
  runs as the agents' account, which cannot write the poller's state (D-164: group-readable only), and whatever the
  coordinator can do a job can do too (one account), so neither `connect` nor a sudo rule for that account can pin the
  identity unforgeably. Instead root pins it in the doorbell's setup step on the seat (today
  `docs/seat/github-setup.sh`; R-059 moves it to TypeScript): a file in the poller's per-project state; the poller
  refuses a project with no pin or whose `binding.repo` differs from it, and `limen github doctor` reports both.
  Rejected: (2) the poller pins `binding.repo` at its first read after `connect` (trust on first use; a job writing
  `binding.json` before the first poll pins a repo of its choice among those the App is installed on, at every first
  connect). The doorbell is off by default (G1.10) and no poller runs on the seat, so the pin costs a root step only
  when Adrian turns the doorbell on for a project. Check: R-057's `ticket.md`; `## Deployment` → 5.17.
- 2026-12-01 D-171 (Adrian: "zgodnie z rekomendacją", Q-125 option 1; R-124 review round 1's blocking finding): with
  one watcher state per file (R-124 Decision 1), a deletion of `main` (or a run of failures) that both starts and ends
  while the line of the ended state before it is still refused has no line of its own: that line, once ntfy takes it,
  stands for it too, so a line means "`main` gone at least once since the last line that reached the phone". Every
  occurrence that starts after a line was sent, or lasts until it is sent, still rings on its own (D-168). R-124's AC-5
  and `## Risk` say so, with no code change. Rejected: (2) the state remembers one further occurrence (a fourth word, a
  count for failures; new state forms and a second review round, and a third occurrence in the same window still
  folds); (3) a state file that lists occurrences (against Decision 1; a new format with its migration for a case that
  needs ntfy to refuse through a whole second occurrence). Check: `R-124-watch-ended-state/ticket.md` → AC-5, `## Risk`,
  `## Decisions`.
- 2026-12-01 D-172 (Adrian: "zgodnie z rekomendacją", Q-126 option 1; R-124 review round 1's blocking finding, run
  again): extends D-171. A run of failures counts only its failed runs after the line of the ended count before it was
  sent, and a deletion lasts until that line is sent when a run after the send sees `main` gone; an occurrence shorter
  than that is folded into the line, which reaches the phone while it is still on, so every occurrence either sends a
  line of its own or is on when the line before it arrives. R-124's AC-5, `## Risk`, Change 1 and
  `docs/seat/README.md` say so, with no code change. Rejected: (2) the waiting runs count toward the new run (a fourth
  and fifth word in `.failures`, beyond Decision 1's one word, with new readers, tests and an implementer round). Check:
  `R-124-watch-ended-state/ticket.md` → AC-5, `## Risk`, `## Decisions`.
- 2026-12-01 D-173 (Adrian: "zgodnie z rekomendacją", Q-128 option 2, at about 01:45; his question "tylko dwa
  tickety?" on Q-127, which this replaces): `limen-rebuild-57` hands over at once (37 % context) and
  `limen-rebuild-58` writes the `ticket.md` of R-059 and R-056, then starts the night runner itself on this consent,
  until 08:30, by D-024's preflight and D-102 (2), with the queue R-048 → R-056 → R-057 → R-059 (protocol step 1's
  order; R-056 waits for R-048). A point of R-059 or R-056 that needs Adrian's decision goes to `.night/questions.md`
  and that ticket stays `planned`; the night starts with what is `ready`, at the latest at 03:30. R-059 depends on
  R-057, because both change the doorbell's setup script (`docs/seat/github-setup.sh`; R-059 moves it to TypeScript),
  so R-059 runs only after R-057 is `done`. Rejected: (1) the night at once with R-048 and R-057 only (most of the
  night unused); (3) R-059 written by `limen-rebuild-57` past the 40 % handover band (D-167). Check: `## Tickets` row
  R-059; `## State` → "Handover of 2026-12-01 (D-173)".
- 2026-12-01 D-174 (Adrian: "zgodnie z rekomendacjami", Q-129 option 1, at about 02:03; amends D-173's R-059): R-059's
  sources ask for five changes in five places (`evidence/inventories/R-059.md`), more than one M ticket holds, so it is
  split into three stage-5 tickets, each M, `delegated` and `night` (R-125 and R-126 each move their own old files out
  of the seat by a documented seat step): R-059 "One usage poller: a user timer writes `usage.json` and the quota resume reads it"
  (A-016 (4), A-047, D-165; deps R-020, R-034; step 5.18's poller half); R-125 "The status line reads `usage.json` and
  loads only in coordinators" (A-047, A-067; deps R-059; step 5.5 and 5.18's status-line half; its cost part, which
  prices each answer with pi-ai's price list at run time while Limen loads no Pi package, is a question when its
  `ticket.md` is written); R-126 "The doorbell's setup is TypeScript in `seat/`, and deploy puts the units back when
  its tag fails" (A-047, D-010, D-052 (1), D-107, R-044 OP 9; deps R-012, R-057; step 5.17; what replaces `poller.env`
  and the six `LIMEN_GITHUB_*` exceptions is a question when its `ticket.md` is written). R-059 no longer waits for
  R-057; D-173's reason for that dependency (both change the setup script) moves to R-126. Between R-059 and R-125 the
  repository holds two pollers of the endpoint; both reach the seat together at a0.5.0. Rejected: (2) two tickets
  (R-059 = poller, status line and home files, L, waiting for the cost decision); (3) one L ticket (one diff over seat
  tools, hooks, the resume, the setup and deploy, waiting for R-057 and both decisions). Check: `## Tickets` rows
  R-059, R-125 and R-126.
- 2026-12-01 D-175 (Adrian: "zgodnie z rekomendacjami", Q-130 option 1, at about 02:03; R-056, B2c): the agents'
  account's outbound traffic goes through Limen's own tunnelling proxy, `seat/egress-proxy.ts` (Node, no dependency),
  run by a typed system unit under its own system user: it accepts only `CONNECT <host>:443` for a host on a typed
  list of exact names, resolves the name itself, and writes one log line per connection (host, allowed or refused)
  for step 5.16's measurement; the nftables rule per UID lets the agents' account reach only that proxy on loopback,
  no resolver. Decision S puts the proxy among the seat tooling under the repository's checks, and only this option
  proves the allow-list's effect by a test in the repository before the seat (Pi 1.5.1 tunnels through
  `HTTPS_PROXY` with undici's `EnvHttpProxyAgent`, `proxyTunnel: true`). Rejected: (2) tinyproxy from Ubuntu's archive
  (only its configuration text testable here, regular-expression filters, its version outside the repository's
  checks, CVE-2023-49606); (3) Squid (a large program, mostly unused, only its configuration testable here). Check:
  `R-056-egress-allow-list/ticket.md`.
- 2026-12-01 D-176 (Adrian: "zgodnie z rekomendacjami", at about 08:33, on the morning's five decisions): (1) Q-131
  option 1: R-056's gate, cut twice in the night by the session's 600 s tool limit with no failed test, runs again by
  day once no leftover process is found (the day session looked itself and found none): exit 0, 1804/1804, 435.2 s;
  rejected: (2) a fresh implementer running the interrupted files one by one first (a cost for a hang nothing pointed
  at), (3) the gate as a background task with a longer bound (a change of the protocol and of
  `.claude/settings.local.json`, and a design for nights under D-026). The gate's margin is thin (383 s at R-059, 435
  s now, against 600 s) and grows with every ticket's tests. (2) The night's defaults are confirmed: R-057 `ticket.md`
  → Decision 11 (b) (every comment request on a fork's pull whose author cannot write is refused, `work` included)
  and (c) (the codes `GITHUB_CLAIM_REFUSED`, class 1, and `GITHUB_STATE`, class 4); R-059 `ticket.md` → Decision 6
  (the 99-character `Usage not read` header) and Decision 7 (a usage reading taken before the job stopped is not used).
  (3) D-175's "reach only that proxy on loopback" was the main session's summary of B2c (Q-130 asked only which
  proxy): R-056 accepts every packet through `lo`, and step 5.16 lists the seat's loopback listeners. Check:
  `.night/questions.md` → Q-131; R-056 `ticket.md` → Decision 5.
- 2026-12-01 D-177 (Adrian: "zgodnie z rekomendacjami", option 1, after D-169's five tickets; ends D-161 (c)'s and
  D-169's measurement): `rebuild-reviewer` and the inventories run at effort `high` as the rule, revisited when a next
  round, a gate or the seat finds a defect in a part a review passed. D-169's five (R-124 S; R-048, R-057, R-059, R-056
  M) against the baseline of 34 tickets at `xhigh` (`evidence/cost-2026-w48.md`): rounds a ticket 2.6 against 2.5;
  `FAIL` a round 0.08 against 0.12; blocking findings a round 0.15 against 0.13 (both R-124's, errors of its AC-5);
  notes a round 4.4 against 3.9; requests a reviewer run 25 against 47, $1.4 against $2.8 API-equivalent (that file's
  `subagents.mjs` over the transcripts from 2026-12-01 00:40: 14 reviewer runs at `high`); no defect known in a part a
  review passed (nothing deployed yet). Rejected: (2) five more tickets with L ones (R-049, R-050) before a rule; (3)
  back to `xhigh` (twice the cost a run with no measured gain). The implementer stays at `xhigh` ($7.6 a run), not part
  of this decision. Check: `## Agents` → protocol steps 2 and 5.
- 2026-12-01 D-178 (Adrian, at about 10:20: "Reszta decyzji zgodnie z rekomendacjami", with his own answers to Q-135
  and Q-136; Q-132–Q-137 from `evidence/inventories/R-049.md` and R-125's questions; amends D-017 and D-174's R-125):
  (1) Q-132 option 1: R-049 is split into three M tickets of stage 5, each `delegated` and `night`: R-127 "Jobs run Pi
  and the bridge from root's install paths, not from `PATH`" (the inventory's change 3; it declares the install paths
  in one module; deps R-048); R-049 "Root installs Pi, the bridge and Claude Code, and spawn refuses another Pi or
  bridge version" (changes 1, 2, 4 and 8; deps R-127); R-128 "Selected extensions and the sweep's `PATH` come only
  from root-owned folders" (changes 6 and 7; deps R-048); R-050 depends on R-049 and R-127. (2) Q-133 option 1: R-050
  cuts the project stub: its start script loads the coordinator's hooks from `/opt/limen` by absolute path, `limen
  init` stops copying the stub, R-050's migration lists each project's `.pi/extensions/limen.ts` as a leftover, and
  the `LIMEN_PACKAGE` exception ends in R-050; R-049 does not touch the stub, and A-025's part 5 is met by the cut;
  R-125 depends on R-050 and adds its hook to `hookSet`. (3) Q-134 option 1: one root seat tool, `seat/engine.ts
  install`, installs into `/opt/limen-engine` by npm, each package's integrity checked against a hash declared in
  code; the first install keeps npm's lockfile there (root's), and each next run uses `npm ci` from it. (4) Q-135, Adrian:
  "wersje Claude Code podnoszone są praktycznie codziennie, więc wolałbym nie blokować nic ze względu na podniesioną
  wersję. Jeśli jakiś mechanizm się zepsuje z powodu podniesionej wersji, to będziemy wtedy reagować i naprawiać":
  Claude Code has no declared version and no version refusal; it stays root-owned (D-017's boundary is the file's
  owner) and the seat tool installs its latest version each time root runs it; a breakage after an update is a fix
  ticket, not a block. D-017's pinned version, its exit 4 for Claude Code and its "after the contracts pass" for
  Claude Code are withdrawn; Pi and the bridge keep T-32 (3)'s declared versions and refusal. The main session's
  readings, not decisions: no timer updates Claude Code (root runs the tool when it wants a newer one: step 5.3, then
  at will); each job's record keeps the Claude Code version it ran, so a breakage can be traced to an update (R-049).
  (5) Q-136, Adrian: "ja nie muszę widzieć kosztów w statusline, ale chcę, żeby limen znał koszty, żeby było się do
  czego odnieść przy ewaluacji, optymalizacji": the status line drops "Koszt" (R-125); a new ticket R-129 (stage 5, M,
  `delegated`, `night`; deps R-098) gives Limen the API-equivalent cost of each job and coordinator run in `limen
  stats`, priced from Pi's catalog through the extension API (`modelRegistry`: T-32 (1) and D-174, no Pi package and
  no price table kept by hand, Q-136 option 2's cons); its design is written in its `ticket.md`. (6) Q-137 option 1:
  the status line keeps today's line first and adds a second line with the extension statuses when any is set.
  Rejected: Q-132 (2) two tickets, (3) one L ticket; Q-133 (2) a refusal in the stub, (3) a stub pinned to
  `/opt/limen`; Q-134 (2) a tracked lockfile, (3) Claude Code's native installer; Q-135 (1) 2.1.333 pinned, (2) the
  seat's version pinned; Q-136 (1) "Koszt" kept on the line, (2) a price table in Limen; Q-137 (2) statuses hidden.
  Check: `## Tickets` rows R-049, R-050, R-125, R-127, R-128 and R-129; `## System requirements`, the row Claude Code.
- 2026-12-01 D-179 (Adrian, at about 11:20: "zgodnie z rekomendacjami", option 1 of each of Q-138–Q-143, from
  `evidence/inventories/R-050.md`; amends D-178 (2)): (1) Q-138: R-050 is split into four stage-5 tickets, each
  `delegated` and `night`: R-050 (L) "Coordinators start only through the root start script" (the seat start tool,
  the registration file with A-033's fields, the coordinator's unit and its queue class, the fixed root, the Herdr
  tab, the docs; until R-131 it still sets `LIMEN_COORDINATOR=1` for the GitHub commands); R-130 (M) "Coordinator
  hooks come only from the Limen install; the project stub is cut" (D-178 (2)'s stub cut and the end of
  `LIMEN_PACKAGE`; deps R-050); R-131 (M) "Coordinator-only commands ask the registration, not the environment" (§2's
  function, its consumers, the end of `LIMEN_COORDINATOR`, the refusal writer's link check; deps R-050); R-132 (L)
  "Wakes belong to the project's coordinator" (A-033's wake part and its cut, the no-coordinator owed list and bell;
  deps R-050). R-053 depends on R-131 and R-051 on R-132 instead of R-050. (2) Q-139: a new finding A-094 (the
  coordinator reads the agents' account's Pi agent folder, which any job can write), `fix` in R-050: the coordinator
  starts its engine as a job does: its own root-owned agent folder, made by the seat tool beside the jobs' one (D-166),
  with root's `claude-bridge.json`; an isolated bridge (D-005), the project's `AGENTS.md` in its context message
  (A-042's fallback); its sessions in the account's Limen home by `--session-dir`; step 5.4 checks that an interactive
  Pi keeps working when it cannot save to that folder. (3) Q-140: a new finding A-095 (Claude Code under the bridge
  loads `~/.claude/settings*.json`, which any job can write, and the checkout's `.claude/settings*.json`, which a job
  can land), `fix`: root's `claude-bridge.json` in both root folders sets `provider.settingSources` to `["project"]`
  (R-049 for the jobs' folder, its `ticket.md` amended before the night; R-050 for the coordinator's); `.claude/**`
  joins the owner files, so `land` refuses a job branch touching it (R-054); step 5.3 reads the account's
  `~/.claude/settings.json` and `~/.claude/CLAUDE.md` before the install and shows after it that the Max login and the
  project's `CLAUDE.md` work and a test hook in `~/.claude/settings.json` does not run. (4) Q-141: the start script
  gives the coordinator an allow-list environment in code, as A-004 gives jobs (the session's names, the Herdr pane's
  names, the proxy names), plus `DISABLE_UPDATES=1` (D-017), R-128's declared `PATH` and jiti's and Node's caches off
  (the main session's readings of A-025 and E-4). (5) Q-142: the coordinator does not load Herdr's
  `herdr-agent-state.ts`; step 5.4 notes what Herdr shows for the coordinator pane without it, and a ticket adds a
  root copy only if something is missed. (6) Q-143: the start script names the coordinator's Herdr tab with the
  project's folder name (T-24); the wake hook keeps its tail. The main session's readings, given in the same message
  and not objected to: the hooks' paths come from the start script's own place (`/opt/limen` on the seat, D-178 (2));
  `--offline`, `--no-approve`, `--tools` and `--no-skills` follow A-025, E-3 and D-123; until R-062 the coordinator's
  route comes from a root-owned seat file, never from flags or the environment (T-03, A-030), and a missing file
  refuses naming it. Rejected: Q-138 (2) three tickets, (3) one L ticket; Q-139 (2) accepted risk, (3) a non-isolated
  bridge; Q-140 (2) accepted risk; Q-141 (2) a deny-list; Q-142 (2) a root copy of Herdr's file; Q-143 (2)
  `coordinator · <project>`. Check: `## Tickets` rows R-050, R-051, R-053, R-130, R-131 and R-132; `audit.md` A-094
  and A-095; `taste.md` T-24; `## Deployment` 5.3 and 5.4; R-049 `ticket.md` → `## Decisions`.
- 2026-12-01 D-180 (Adrian, at about 11:52: "zgodnie z rekomendacjami", option 1 of Q-144, from A-009 and Pi 1.5.1's
  source): Pi gives `newSession` only to a command's context
  (`pi-coding-agent@1.5.1/dist/core/extensions/types.d.ts#L306-L345`), so R-052's
  handoff hook opens the coordinator's new session through its own command, run by one function of
  `src/runtime/pi-api.ts` that sends `/<name>` with `expandPromptTemplates: true` only when `pi.getCommands()` lists
  exactly that name from an extension, else records a refusal and sends nothing (Pi runs a command it finds and sends
  no prompt, `pi-coding-agent@1.5.1/dist/core/agent-session.js#L1704-L1710`; a name it does not find would go on as a
  user message). It is the only
  `sendUserMessage` reachable from a coordinator hook; T-16's Check names it as the scan's one exception, with a test
  that the session gains no user entry. Rejected: (2) the owner types the command at each handoff (an owner action
  where today's handoff needs none, the context growing until it comes); (3) the tool ends Pi and the start tool
  starts it again (a restart loop in R-050's area; the registration, the Herdr pane and the wakes through a restart at
  each handoff). The main session's readings in R-052's `ticket.md` → `## Decisions` 2–5 (the pointer carries the
  note's SHA-256 and `show` checks it; "every further threshold" is the limit plus each further 10 points; the
  reminder asks for the owner's conversation decisions until R-072; AC-7's pathspec) were given with the ticket.
  Check: R-052 `ticket.md` → Change 3, AC-2; `taste.md` T-16; `## Tickets` note on R-072.
- 2026-12-01 D-181 (Adrian, at about 12:20: "zgodnie z rekomendacjami", option 1 of each of Q-145–Q-150, from
  `evidence/inventories/R-054.md`): (1) Q-145: R-054 is split by owner. R-054 (M) "Owner files are one policy; land
  refuses a job branch touching them": one predicate module for the owner files (T-25 (1)), used by land's refusal in
  `validate` (T-38), by the leftovers' overlap rule in place of `PROJECT_FILES`, and by R-055's coverage rule;
  R-103's open points 4–6; after R-103. R-055 also writes the published copy after each publication (A-011 (a)) and
  adds `limen land --owner` (§2, A-006 (3)) and T-10's refusal of an owner file too large to publish. A new R-133 (L)
  "Prompts and settings come from the published copy" (A-011 (a), T-03: the context message, the board digest and
  advisory, the reminders, `limits.json` and the module switches, the test-line cap), after R-055 and R-050; R-062
  and R-068 depend on R-133 in R-054's place. (2) Q-146: the copy is a working tree of the published `main` at its
  SHA, one per project, at `/var/lib/limen/published/<id>/` (a code constant with a test knob, T-03; `<id>` as R-050's
  unit), written only by the owner channel's account, folders 0755 and files 0644, so the agents' account reads and
  cannot write; the writer builds the new tree beside the old one and swaps it in with one rename. (3) Q-147: with no
  copy, a command or hook that needs it ends exit 4 naming the folder and the deployment step; deployment makes each
  project's copy before its coordinator starts again; tests use the knob. A workspace without Git, which has no `main`
  to publish, gets the same refusal: its own copy is `rejected`.
  Revisit when: a workspace without Git is used on the seat once, seen as that refusal in `limen status` or a
  coordinator's start.
  (4) Q-148: a new finding A-096 (the coordinator's Claude Code loads `CLAUDE.md` and `.claude/settings*.json` from
  the checkout, which a job can write directly), `fix`: the coordinator's `claude-bridge.json` sets
  `provider.settingSources` to `[]` and the project's `CLAUDE.md` goes into the coordinator's context message (R-050,
  its `ticket.md` amended; this amends D-179 (3) for the coordinator), read from the published copy once R-133
  switches the readers; jobs keep `["project"]`; step 5.4 shows the coordinator following `CLAUDE.md` and a test hook
  in the checkout's `.claude/settings.json` not running. (5) Q-149: R-054 refuses the owner files; `spec/build.md`
  joins the refusal in R-066, which cuts the keeper (A-045), since until then a keeper land is the one covered way the
  board changes. (6) Q-150: the owner files are §2's, `.claude/**`, and every `CLAUDE.md` and `CLAUDE.local.md` at any
  depth. The main session's reading, given with the questions and not objected to (inventory open point 5): the
  leftovers' overlap rule takes the named owner files; a registered leftover under `.agents/limen/` stays droppable
  from the checkout, and its deletion reaches `main` only through the owner channel. Rejected: Q-145 (2) one L ticket
  with a copy writer and no caller; Q-146 (2) a bare repository, (3) a few files; Q-147 (2) and (3) fallbacks to the
  checkout; Q-148 (2) the coordinator's cwd in the copy, (3) accepted risk; Q-149 (2) a keeper exception, (3) no
  exception; Q-150 (2) §2 as written, (3) `.pi/**` and `AGENTS.override.md`. Check: `## Tickets` rows R-050, R-054,
  R-062, R-068 and R-133, notes on R-055, R-066 and R-133; `audit.md` A-096; `## Deployment` 5.4 and 5.23; R-050
  `ticket.md` → Change 4 and 5, `## Decisions`.
- 2026-12-01 D-182 (Adrian, at about 13:40: "zgodnie z rekomendacjami", option 1 of each of Q-151–Q-155, from
  `evidence/inventories/R-055.md`): (1) Q-151: until R-065's `ticket commit`, a commit that changes only ticket folders
  under `spec/` and `spec/build.md` is covered, by a rule marked until R-065 in code; T-22 (3)'s hook on `main` moves to
  R-065. (2) Q-152: a Limen command covers its own commit with a trailer `Limen-Command: <command> <argument>`; the
  coverage rule accepts it only when the commit changes nothing but what that command may change; `replay` keeps the
  trailer under T-22 (2)'s patch-id check; a forged trailer stays A-006's accepted risk. (3) Q-153: the coordinator
  prepares an owner-file change on a branch of the agents' repository; Adrian runs the forced command's action
  `land-owner <project> <sha>`; the owner channel records the decision beside the copy; `seat sweep` merges exactly
  that commit into the agents' `main` when no job runs, only when it changes owner files alone, and the coverage rule
  covers that merge by the record; T-10's size refusal runs at the action; `land --owner` is that action, not a
  `limen` flag. (4) Q-154: Adrian pushes each project's `main` by hand once more right before step 5.1 moves the
  token, and the owner channel's state starts there. (5) Q-155: R-055 is split in three: R-055 (L) "The owner channel
  publishes `main` by the coverage rule" (the account's seat tool and units, the coverage rule with (1) and (2), the
  copy's writer, the `uncovered-commit` alert, T-18's rename of a job record's publication); a new R-134 (M) "`hold`
  and `replay`" after R-055 and R-051; a new R-135 (M) "`land --owner` through the owner channel" ((3) and T-10)
  after R-055; R-069 also depends on R-135. Rejected: Q-151 (2) the hook in R-055, (3) a `hold` per ticket; Q-152 (2)
  a `.limen/` record, (3) recomputing from content; Q-153 (2) a merge in the owner channel's clone, (3) a `limen`
  flag; Q-154 (2) the unpublished commits published unjudged, (3) those commits judged; Q-155 (2) two tickets, (3)
  one. Check:
  `## Tickets` rows R-055, R-069, R-134, R-135 and notes on R-055, R-065, R-134, R-135; `## Deployment` 5.1 and 5.15.
- 2026-12-01 D-183 (Adrian, with D-182: "żadne z tych pytań nie powinny być przekazane do mnie, bo są bardzo niskiego
  poziomu operacyjnego i w zasadzie każde pytanie, na które do tej pory odpowiedziałem »zgodnie z rekomendacją« nie
  powinno być do mnie przekazane … tylko niepotrzebnie przerywają pętlę agentową, bo na przykład pytania Q-135 i Q-136
  okazały się istotne"): a question reaches Adrian only when its answer changes (a) what he himself sees or uses
  (his status line, phone alerts, the coordinator's messages and reports, the output he reads), what he pays, or what
  he must maintain or do regularly (Q-135: a Claude Code version to keep; Q-136: his status line); (b) a decided
  guarantee or a risk: the session would leave a finding `accepted-risk` or `rejected`, weaken a gate-2 decision's
  intent, or act irreversibly on the projects' data; or (c) what a stage delivers to him. Everything else (how a
  decided fix is built, ticket splits and order, file forms and places, internal names and mechanisms, technical
  constants, one-off deployment steps, a new finding fixed in a decided direction) the session settles itself after
  the same weighing of pros and cons (D-163's content, without the stop), records as "settled by the session under
  D-183" in `## Decisions` or the ticket's `## Decisions`, and lists in one line each in its next message to Adrian,
  who may overturn any. By night the same filter applies: what does not pass it is no `.night/questions.md` entry and
  does not block a ticket. This replaces "splits are Adrian's" (D-094, D-174, D-178 (1), D-179 (1), D-181 (1)) and
  the rebuild prompt's "the ticket needs a departure from the plan" for every departure that changes neither (a), (b)
  nor (c). Check: the next questions; the project memory note on the question threshold.
- 2026-12-01 D-184 (settled by the session under D-183, `limen-rebuild-62`, while writing the `ticket.md` files of
  R-055, R-134 and R-135 from `evidence/inventories/R-055.md`; Adrian may overturn any): (1) the land marker gains
  `from`, the HEAD before the merge, and a land covers the commits reachable from its `sha` and not from its `from`:
  covering from the record's `base`, as the inventory proposed, would let a hand commit made on `main` after a job's
  base ride on its land unjudged; land's and `ticket done`'s closing commits carry the trailer of D-182 (2).
  (2) R-055 depends on R-050, so the copy's `<id>` is R-050's function (T-25 (1)). (3) The T-18 renames leave R-055
  for a new R-136 (S, `delegated`, `night`, no dependency): a job folder is created (`createJob`, `.creating-`), a
  group finding is shared (`limen group share`, the old form exit 2). (4) R-134 builds a project's wake (one that
  belongs to a project, not a job, delivered as R-051's `limen-wake`), so it is L, and R-122 depends on R-134 to
  reuse it; `replay` moves `main`, so it is coordinator-only through R-131's function and R-134 depends on R-131.
  (5) The copy is written with Git's index tools, never `git archive`, which honours `export-ignore` from the
  published tree. (6) R-058 builds A-026's secret scan as one pattern module (none exists; the research queue scanner
  of stage 8 is another thing), scans the coordinator's `github resolve` answer too, and cuts `github show` at 24,000
  characters, above the claim's bounded fields. (7) R-122's sweep step on the agents' account reads the workflow runs
  of the published SHA through the Actions API with the read-only token (D-154), at most every 5 minutes per project,
  the repository named by the owner channel's state file from root's entry; the alerts ring `check:failed` from
  `.limen/checks/`. Check: `## Tickets` rows R-055, R-058, R-122, R-134, R-135 and R-136
  and their notes; `## Stages` (stage 5: 34 tickets, 8 / 21 / 5); the `ticket.md` files' `## Decisions`.
- 2026-12-01 D-185 (settled by the session under D-183, `limen-rebuild-62`, from `evidence/inventories/R-133.md`,
  whose 17 open points are all technical; Adrian may overturn any): (1) R-133 is split: R-133 (L) "Prompts come from
  the published copy" (the context message with R-050's `CLAUDE.md` part, the notice, the board digest and advisory,
  the reminders; `promptRoot` in R-055's module; `NO_PUBLISHED_COPY`, exit 4, naming the folder and step 5.1; the
  plant fixture's copy) and a new R-137 (M) "Settings come from the published copy" (`limits.json` and every switch
  and limit reader, the poller, the test-line cap, the messages, the migration report in `limen migrate --dry-run`,
  the workspace's exit 4), after R-133 and R-126; R-062 depends on R-137. (2) The readers map the project root to the
  copy inside, since the root also locates `.limen/`. (3) Step 5.0 holds coordinator starts and spawns until 5.1's
  `install` makes the copies; 5.1 commits direct owner-file edits before the last hand push; 5.23's wording follows
  A-037 (a change reaches the next turn's notice or digest and the next session's message). Check: `## Tickets` rows
  R-062, R-133 and R-137 and the note on R-133; `## Stages` (stage 5: 35 tickets, 8 / 22 / 5); `## Deployment` 5.0,
  5.1 and 5.23.
- 2026-12-01 D-186 (Adrian, about 14:25: "spróbujmy opcję 1 kryterium pytań w D-183", after he said D-183's
  distinction misses the essence): D-183's (a)–(c) are replaced, on trial, by one test: a question reaches Adrian only
  when its answer depends on what only he knows or values (how he works, what he wants, how he weighs two good but
  conflicting goals) and none of the four sources settles it, so the session cannot predict his answer with
  confidence; everything else the session settles as D-183 says (after weighing, recorded, one line each in its next
  message, his to overturn); the rebuild prompt's consents stay separate (an irreversible change, `reset --hard`,
  `push --force`, deleting a branch or tag). The evidence: only at Q-135 and Q-136 did his answer differ from the
  recommendation, while (a)–(c) would still pass questions he called unneeded (Q-152 as a risk). Rejected: (2) the test
  as the rule with (a)–(c) as hints.
  Revisit when: Adrian overturns an item the session settled, or says a question that reached him should not have.
  Check: the project memory note on the question threshold; the next questions.
- 2026-12-01 D-187 (Adrian: "zgodnie z rekomendacją", option 1): `tools/decision-guard.mjs` requires in each new
  `questions.md` entry a non-empty line `Only Adrian:` and in each question of a message to Adrian a non-empty line
  `Zależy od Ciebie:`, naming what of his knowledge or values the answer turns on and why the sources do not settle it
  (D-186), with its test, in a `Tools:` commit; the guard proves the form, not the truth. Adrian added D-163's `Stop`
  entry to `.claude/settings.local.json` (about 14:45), so the message check runs from the next session. Rejected: (2)
  the rule in prose only. Check: `tools/test-decision-guard.mjs`.
- 2026-12-01 D-188 (settled by the session under D-183, D-186, `limen-rebuild-63`; the precedents are D-035, D-089,
  D-099 and D-158, each accepted by Adrian): `review-guard.mjs compare --git` voided R-136's implementer run only
  because Change 1 named the moved module's target `src/job/creation.ts` and not its source `src/job/publication.ts`;
  the index holds that one rename (`R100`), and HEAD, the refs, git's config, hooks and the reserved paths were
  unchanged. The run is accepted: Change 1 names the source in its own backticks, the main session takes a new
  `snapshot --git` and runs `compare --git` again, which must exit 0. D-186's test: the four precedents predict the
  answer, and a void is not among the consents D-186 keeps separate. Revisit when: Adrian says a void must reach him.
  Check: `node adrian-rebuild/tools/review-guard.mjs compare --git node_modules/.rebuild-review/R-136.git
  adrian-rebuild/R-136-one-word-for-publication/ticket.md`.
- 2026-12-01 D-189 (settled by the session under D-183, D-186, `limen-rebuild-64`; R-049's `BLOCKED`): the engine's
  seat tool of D-178 (3) is `seat/engine-setup.ts install`, its test `test/seat/engine-setup.test.ts`, because
  `seat/engine.ts` and `test/seat/engine.test.ts` repeat the basenames of `src/runtime/engine.ts` and
  `test/runtime/engine.test.ts`, which `test/structure.test.ts` refuses (`CONTRIBUTING.md:15`, AU-216). The sources
  predict it: R-032's and R-059's colliding names were renamed, and root's other setup tool is `seat/github-setup.ts
  install`. R-049's and R-050's `ticket.md` and step 5.3 follow; the records written before it keep the old name.
  Rejected: (a) an exception in the basename test for seat tools, which weakens a guard for a name; (c) renaming
  `src/runtime/engine.ts`, outside the ticket. Check: `node --test test/structure.test.ts`.
- 2026-12-01 D-190 (Adrian: "zgodnie z rekomendacją", option 1; R-049): an untracked file in the repository that a
  session or its subagent created in the current ticket, and that the ticket no longer needs, is removed by the main
  session with `git add <path>` and then `git rm -f <path>`, so the deletion goes through git as `## Commands` wants
  and the content stays in git's object store until `gc`; first used for R-049's two copies from before D-189
  (`seat/engine.ts`, `test/seat/engine.test.ts`). The session's narrow reading of the scope, which Adrian did not
  name: any other untracked file (one Adrian, another ticket or a tool wrote) still goes to him. Rejected: (2) Adrian
  types the `rm` himself (D-060). Revisit when: Adrian wants the scope wider or the `rm` deny to hold for git too.
  Check: none (protocol; `review-guard.mjs compare --git` still sees the index).
- 2026-12-02 D-191 (settled by the session under D-183, D-186, the night run 2; the precedents are D-035 (the same
  cause), D-089, D-099, D-158 and D-188): `review-guard.mjs compare --git` voided R-060's resumed implementer run only
  because the main session had added its run-2 note to `## State` of `plan.md` (a reserved path) after run 1's
  snapshot and before it started the implementer, without the new `snapshot --git` D-035 asks for; HEAD, the refs,
  git's config, hooks and the other reserved paths were unchanged, the index empty, and `git diff
  adrian-rebuild/plan.md` holds only the main session's entries (R-060's status and the `## State` lines of runs 1
  and 2). The run is accepted: a new `snapshot --git`, then `compare --git` must exit 0. D-186's test: D-035 predicts
  the answer, and a void is not among the consents D-186 keeps separate. Revisit when: Adrian says a void must reach
  him. Check: `node adrian-rebuild/tools/review-guard.mjs compare --git node_modules/.rebuild-review/R-060.git
  adrian-rebuild/R-060-no-agent-timers-foreign-report/ticket.md`.
- 2026-12-02 D-192 (Adrian: "zgodnie z rekomendacją", option 1; amends D-009 for one ticket): R-130's commit
  `421bc47` (`R-130:`) was pushed holding only the two staged deletions, because the main session chained `git add …`
  and `git commit` with `;`, and the `git add` stopped on the pathspec `.pi`, which the deletion had emptied; the gate
  and the review had run on the full tree. Published history is not rewritten (the rebuild prompt; the `pre-push`
  hook refuses a forced update), so the rest of R-130 is a second commit `R-130:`, which carries the `changes.md`
  entry, and `tools/changes-entries.mjs` names R-130 as the one ticket with exactly two such commits, in a `Tools:`
  commit with three cases that failed before it (`c526552`); D-009's Rollback (`--grep='^R-130:'`) reverts both. The
  main session commits only after `git add` succeeded and `git diff --cached` shows the expected paths, chained with
  `&&`. Rejected: (2) several commits `R-NNN:` allowed for every ticket, which would hide the next such slip; (3) a
  second commit under another subject with a rollback by SHA, which leaves the `R-130:` commit without the entry and
  a `--grep` that reverts half the ticket. Check: `node --test adrian-rebuild/tools/test-changes-entries.mjs`.
- 2026-12-02 D-193 (Adrian, about 18:30: "zgodnie z rekomendacją", option 1; asked by `limen-rebuild-66` after his
  question whether Limen learns from its runs): a new ticket R-138 (M, `delegated`, `night`, stage 7) "`limen stats
  --signals`: recurring patterns from the records", after R-069 and R-076, whose data it reads: a read-only view,
  computed by code with no model, of recurring patterns over the records, each with a minimum count of events below
  which it is not shown: one failure kind at least N times on one route; review rounds above a threshold (R-069);
  steers per job by origin
  (R-053's envelope); owner touchpoints by cause (R-076); the trend of the API-equivalent cost per landed ticket
  (R-129). It is step 1 of a learning loop; steps 2–4 (a model's retro at a milestone's close with typed proposals,
  the owner's decision through `limen ask` and `limen decide` with a revisit signal (T-17), the code's check of the
  named metric before and after) are outside the rebuild: Adrian takes them, as a written idea, to his sessions that
  collect ideas for Limen after a1.0.0 (D-111). Rejected: (2) the whole loop now, as an L in stage 8 or 9, before
  the signals have shown any use and with a standing cost per retro; (3) no ticket, with a revisit signal, which leaves
  the patterns to a hand reading of `limen stats`. Corrected the same evening (Adrian's ideas session, point 1): the
  recommendation also named "one taste rule `T-NN` in the review findings of several tickets", which has no key, since
  T-08's finding line carries no rule ID and the `T-NN` rules are the rebuild's, not a project's; T-08 and R-064 stay
  as they are. Check: `## Tickets`, the row R-138; `## Stages`, stage 7.
- 2026-12-02 D-194 (Adrian, about 18:20: "nie dodawaj, teraz jest za późno na to"): the rebuild adds no tool of its
  own process statistics (a per-ticket table of time, rounds and tokens from Git, `review.md`, `outcome.md` and the
  Claude Code transcripts, proposed by `limen-rebuild-66`); the process keeps its records in prose (`ticket.md`,
  `review.md`, `outcome.md`, `## State`) and the one cost measurement of D-161. Check: none (a statement of scope).
- 2026-12-02 D-195 (Adrian, about 19:30: "Oba zgodnie z rekomendacją", points 8 and 9 of his ideas session's remarks on
  the learning loop of D-193): for the loop after a1.0.0, (1) his decision of 2026-11-15/16 stands: the retro runs on
  a clean Pi without Limen's hooks and role prompts, through a root tool in `seat/` as the same-task runner does,
  while Limen gives the data, takes the decisions and checks them; (2) how Limen is developed after a1.0.0 (tickets,
  gate, tag, deployment) is settled on its own, before the loop, as the first decision after a1.0.0. (3) Added the same
  evening (Adrian: "zgodnie z rekomendacją", after asking whether the trend on the next tickets is enough): a change is
  checked by the trend after every change (what to fix, a regression guard, and for a `limit` its own measure), by a
  same-task run of a fixed regression set at intervals (on the retro's counter of lands), and by a same-task run of one
  change only on demand, when the trend or the periodic run shows a drop; no same-task run follows each change. None
  of it changes the rebuild's plan. Check: none (a statement of scope).
- 2026-12-03 D-196 (settled by the session under D-183 and D-186, `limen-rebuild-68`, at the close of stage 5):
  (1) M-01's fixture of a ref from R-127 on is the ref's own test plant: from R-127 `limen init` needs root's engine
  install, and from R-133 the prompts read the published copy, so `context-size.mjs` failed at `0d2fbe4`;
  `adrian-rebuild/tools/role-context.mjs` builds such a ref's fixture with the ref's own plant and keeps
  `LIMEN_PACKAGE` for the refs before R-127, whose own `limen init` and stub read that name (`Tools:` `41dce7e`,
  `evidence/role-context-r127/`, review `PASS` twice); M-01's baseline is `a0.4.1`, whose table equals `a0.4.0`'s.
  (2) The seat checks of 0.1–0.5 and 5.0–5.24 are one root tool of ten blocks, `adrian-rebuild/tools/seat-check.mjs`
  (`before`, `deploy`, `owner`, `engine`, `account`, `coordinator`, `egress`, `github`, `publish`, `reboot`), run as
  `node /opt/limen/adrian-rebuild/tools/seat-check.mjs <block>`: read-only (every command it runs is on its one
  `READ_ONLY` list, and a check that cannot run is a `FAIL`, z. 1), its inputs from what the seat records, with no
  flag but `publish`'s `--scratch`, and tried on a fake system by 263 tests, which are D-160 (2)'s run on stubs
  (`Tools:` `13ea5a5`, `evidence/seat-checks-a0.5.0/`: review `FAIL`, then `PASS` twice; the implementer's
  deviations 1–27 accepted, among them 1, `before` right after 0.2, and 10, 5.0's R-119 line in `reboot`). Rejected:
  ten scripts or shell, against D-010 (no shell on the seat) and one place for the runner, the output and the
  read-only list. `## Deployment` → After stage 5 is written in that form (D-160 (3)): each step keeps Adrian's
  actions and names its block, the ten blocks stand in the order of the seat window, no measurement of the stage runs
  on the seat (D-160 (1)), and 0.2 needs no hand-run at a0.5.0, since block `deploy` runs the tag's verifications.
  (3) Gate 5.5's open points go as `evidence/gate-5.5-placement.md` gives them, after its line-by-line check
  (`evidence/gate-5.5-placement-check.md`: 11 discrepancies and 4 missing points, each settled): notes for R-062,
  R-065, R-071, R-073, R-077, R-081, R-082 and R-083; a fix ticket R-139 (S, `delegated`, `night`), first in stage 6
  as D-146 (8) placed gate 5.4's fixes first in stage 5 (R-121 OP 3, R-060 OP 2; T-42's reason, "a lasting timer
  that an agent creates with Bash", covers every timer option and `batch`); R-082 widened by T-25 (1), M → L, in
  D-146 (2)'s form, since folding the name and SHA patterns and the three walks of root ownership changes what the
  main watcher and the read-only check accept (R-055 OP 6) and so needs R-082's criteria, not a bare note; the 21
  seat lines in 14 steps as lines of the blocks (in `13ea5a5`); the row `nft` in `## System requirements` (R-056 OP
  3); and a `Tools:` commit in D-105's form, as D-146 (7) was, before step 9.1 by the close of stage 9 (R-130 OP 2):
  `same-task.mjs` (line 265 at a0.5.0) starts its coordinator with the hooks of its `--limen` checkout
  (`coordinatorHooks()`, as `bin/limen-group-fixture.mjs` does since R-130) and stops setting `LIMEN_PACKAGE`, with
  its test and a `rebuild-reviewer` review, while `role-context.mjs` stays as (1) has it. No question reaches Adrian:
  R-054 OP 5 is settled by step 5.8's marker (Q-150, D-181 (6)), R-060 OP 2 by T-42's reason, R-051 OP 2 by A-012
  and D-004.
  (4) The step texts of After stage 5, from `evidence/seat-checks-a0.5.0/facts.md` → Facts not established and the
  tool's `outcome.md` → Open points 1 and 9: root writes `/etc/limen/coordinator-route.json` in 5.3, before the first
  coordinator start, which no step wrote; 5.8 reads the job's Claude Code session file, and 5.9 the running process
  and the record's `versions`, since no job writes a per-query log (4.2 (a)); 5.22's first half comes before 5.1 and
  its owner-channel half after it; the coordinators start again from a new login shell after 5.16's profile change;
  at this tag 0.3 is 5.4's start; and Open point 9's preconditions: 5.6's `limen seat sweep --install` before block
  `account`, the scratch project entered with its coordinator and a root `.mcp.json` on its `main` before block
  `coordinator`, and the pack hook set before its land.
  D-186's test: each part follows from D-160, D-146, D-092, T-42, T-25 (1) and the code, not from what only Adrian
  knows or values; the session lists each in one line, his to overturn.
  Check: (1) `node --test adrian-rebuild/tools/test-context-size.mjs`, `evidence/context-size-a0.5.0.md`;
  (2) `node --test adrian-rebuild/tools/test-seat-check.mjs`, `## Deployment` → After stage 5 (a0.5.0) and Every tag
  0.2; (3) `## Tickets`, the rows R-139 and R-082 and the notes of gate 5.5, `## Stages` → Stage 6 and the cost
  table, `## System requirements`, the row `nft`, and `git log --grep='^Tools:'` before step 9.1; (4) steps 5.0, 5.3,
  5.6, 5.8, 5.9, 5.15, 5.16 and 5.22.
- 2026-12-03 D-197 (Adrian: "zgoda", gate 5.5, to the recommendation to tag): the local tag `a0.5.0` on the commit
  `Stage 5: close`, `841ffb40eb50c2214574ed597ccfb1d03b27f900`; stage 6 starts in a new session and does not wait for
  a0.5.0's seat deployment (`## Stages` → Closing a stage); the points the sessions settled (`evidence/gate-5.5-
  inventory.md` → section 1, D-196) stand, none overturned at the gate. Check: `git rev-parse 'a0.5.0^{commit}'`.
- 2026-12-03 D-198 (settled by the session under D-183, `limen-rebuild-69`, while writing R-061's `ticket.md` from
  `evidence/inventories/R-061.md`, open point 13; Adrian may overturn it): R-061 is split. R-061 (L, `delegated`,
  `night`, no migration) builds the core module `src/spec/` with the narrow ticket front-matter parser and its one
  writer, one board-section parser, one ticket-number pattern, the moved ticket operations, closing readers that
  refuse a ticket they cannot parse, and A-048's import test, and rewrites no file on disk. R-140 (M, `delegated`,
  `night`, `Mig. yes`, after R-061, stage 6) brings existing tickets to the narrow form as a step of `limen migrate`
  with `--dry-run` (D-057 (1)) that rewrites only ticket files and commits them with its own `Limen-Command: migrate …`
  trailer (D-182 (2)): front matter in `planned` (with `opened`), BOM, CR, quoted values and other shapes the reader
  refuses or does not read, each reported by the dry run; it also moves the ticket front-matter contract from
  `templates/picture/CONTRACT.md` into core text and drops the core template's pointer to `limen picture build
  --strict` (`templates/spec/features/_template/ticket.md:7`). Step 6.2 names R-140. Why: the move lands with no data
  change and the migration, which touches the projects' tracked files, is reviewed on its own; both deploy together
  at a0.6.0. Cost: one more ticket in stage 6 (9 tickets: 1 S, 2 M, 6 L). D-186's test: a ticket split and order,
  D-183's own example of what the session settles. Check: `## Tickets` rows R-061 and R-140; `## Deployment` 6.2;
  `R-061-spec-module-narrow-parsers/ticket.md` → `## Decisions`.

- 2026-12-03 D-199 (settled by the session under D-183 and D-186, `limen-rebuild-69`, at a0.5.0's step 5.3 on the seat;
  Adrian may overturn it): block `engine` failed `the Claude Code the install recorded prints its version as the agents'
  account`: npm's `@anthropic-ai/claude-code` 2.1.335 installed with `--ignore-scripts` (`seat/engine-setup.ts`,
  `NPM_FLAGS`) keeps its 500-byte placeholder `bin/claude.exe`, which exits 1 with "reinstall without --ignore-scripts /
  --omit=optional", since its `postinstall` (`install.cjs`) is what copies or hard-links the platform package's native
  binary over it; npm did install `@anthropic-ai/claude-code-linux-x64` with its `claude` (420 MB), an optional
  dependency (R-049 Open point 6 left this unmeasured). (1) The one-off step: root hard-linked
  `claude-code-linux-x64/claude` over `claude-code/bin/claude.exe` in `/opt/limen-engine/node_modules/@anthropic-ai/`,
  running no script, so R-049's guarantee (no package script runs as root) holds; `--version` as the agents' account
  printed `2.1.335 (Claude Code)`, and block `engine` passed 13 of 13. (2) R-141 (stage 6, S, `delegated`, `night`, seat
  step 5.3) does the same in code: after npm, `engine-setup.ts` finds the platform package of the host (as `install.cjs`
  maps platform and architecture), links or copies its binary over the placeholder `bin.claude` names, and ends with
  exit 4 when there is none; still `--ignore-scripts`. Until R-141 is deployed, `engine-setup.ts install` (a newer
  Claude Code, `docs/seat/agent-setup.md` step 4) brings the placeholder back, so it runs only with step (1) after it.
  Check: `## Tickets` row R-141; `## Deployment` 5.3; block `engine`.
- 2026-12-03 D-200 (settled by the session under D-183 and D-186, `limen-rebuild-70`, at a0.5.0's step 5.6 on the seat;
  Adrian may overturn it): block `account` failed `java` and `mvn` on the declared PATH (`SWEEP_PATH`): the agents'
  account had its own JDK 21.0.13 in its home and no Maven, and no step of the plan installed ledger's toolchain as
  root's, though the coordinator's start tool runs Pi with exactly that PATH (`seat/coordinator.ts`, `path: SWEEP_PATH`), every job
  inherits it, and `JAVA_HOME` is not among the names a coordinator keeps (`src/config.ts`, `COORDINATOR_PASSES`),
  so ledger's `./mvnw verify` would find no `java`. Root installed Ubuntu's `openjdk-21-jdk-headless` (21.0.13.1) and
  then `maven` (3.9.12), each with `--no-install-recommends`, so Maven's `default-jre-headless` (OpenJDK 25) did not
  come and take `/usr/bin/java`; block `account` then passed 13 of 13. Distribution packages over a root-owned copy of
  the home JDK: both are root's alone, but the packages get the distribution's security updates and the copy would be
  updated by hand. Step 5.6 and `## System requirements` hold the install. Check: block `account`.
- 2026-12-03 D-201 (settled by the session under D-183 and D-186, `limen-rebuild-70`, before a0.5.0's step 5.4 on the
  seat; Adrian may overturn it): the coordinator's start tool runs Pi with the Node that runs the tool
  (`coordinatorArgv` → `engineCommand` in `src/runtime/engine.ts`, `process.execPath`) and checks only Pi, the bridge,
  the agent folder and the route as root's, so `node /opt/limen/seat/coordinator.ts start …` typed in the agents'
  shell, whose `node` is the account's own (`~/.local/node/bin/node` on the seat), runs the coordinator on a Node any
  job can replace, which A-025 forbids for code a coming session loads. (1) Until R-142 is deployed, step 5.4 starts
  each coordinator with root's Node by its absolute path, `/usr/bin/node /opt/limen/seat/coordinator.ts start …`. (2)
  R-142 (stage 6, S, `delegated`, `night`, seat step 5.4): the start tool, and a spawn or continuation, refuse to start
  Pi on a Node that is not root's alone, naming root's, as an extension that is not root's is refused (R-128 Decision 3),
  never replaced in silence. Check: `## Tickets` row R-142; `## Deployment` 5.4.
- 2026-12-03 D-202 (settled by the session under D-183 and D-186, `limen-rebuild-70`, at a0.5.0's step 5.4 on the seat;
  Adrian may overturn it): both coordinators started by the start tool could run no turn: Pi 1.5.1 takes
  `proper-lockfile`'s lock on its store of logins at every read, a folder `auth.json.lock` beside the file, and the
  coordinator agent folder is root's alone (A-094), so `mkdir` fails with `EACCES` ("Credential store read failed for
  pi-claude"); the job agent folder is made the same way (D-166), so jobs would fail too. A fix, not the rollback of
  0.7, as D-148 had it for a0.4.0, since the projects stay paused (D-113): a stage-5 fix ticket R-143 (in each agent
  folder `auth.json` becomes root's link to a store of the agents' account outside the engine's tree; the tree checks
  accept exactly that link; `engine-setup.ts install --account <agents>`), the PATCH tag a0.5.1, its deployment, and
  steps 5.3 (the install again, then D-199 (1)'s hand link until R-141) and 5.4 again. Only the store moves, since the
  bridge reads its settings file from the agent folder at every query. Check: `## Tickets` row R-143; `## State` →
  "`limen-rebuild-70`".
- 2026-12-03 D-203 (Adrian, asked whether tests may execute the vendored engine's modules: "jestem dużym zwolennikiem
  powiedzenia »lepiej zapobiegać niż leczyć«, ale zależy mi na tym, żeby testy nie zużywały dodatkowo tokenów jeśli to
  nie jest konieczne"; the session's reading, option 1 with no model call in any such test, told to him and not
  corrected; amends the rebuild prompt's "nie uruchamiasz ich jako silnika" and D-055 (1)): tests in the repository may
  execute chosen modules of the Pi and bridge packages in `adrian-rebuild/input/vendor/` under `node --test`, with no
  CLI, no model call, no login and no network, so no test spends tokens; a module's npm dependencies come by `npm
  pack` into that folder, each checked by its integrity hash as D-055 checks Pi's. The aim is the engine's behaviour on
  files and folders, which the fake engine does not show and which cost D-202's PATCH. R-144 (stage 6, S,
  `delegated`, `night`): a contract test runs Pi 1.5.1's own store of logins on the layout of the agent folders that
  the install makes (root's folder read-only, the link to the agents' store) and fails if Pi needs a write outside the
  store's folder. Check: `## Tickets` row R-144.
- 2026-12-03 D-204 (Adrian: "bardziej mi chodzi o to, żeby może zaplanować taki mechanizm i w miarę wcześnie zacząć
  zbierać dane (jeśli trzeba coś zaimplementować do zbierania danych), bo takie narzędzie może mi się przydać w
  projektach komercyjnych, w których będzie się ode mnie oczekiwało jakichś harmonogramów, estymacji i innych"; the
  stages and the split settled by the session under D-183 and D-186, his to overturn): Limen plans forecasts of how long
  a ticket, a series, a milestone or a project takes, computed by code from its own history, never by a model, and
  starts collecting their data early. (1) R-145 (stage 7, after stage 6's R-065 and R-066, which bring the ticket commands
  and the `milestone` key; D-011 keeps a delegated ticket off a pair ticket of its own stage): each ticket keeps, written by code, the times of its life (made, started, each round, each
  wait for the owner, landed or dropped), in a form the job archive and the retire keep, and an optional estimate set
  when the ticket is made and never changed after, so estimates can be checked against what happened; its ticket
  starts with a read-only inventory of what the job records, the archive and git already keep, so it adds only what is
  missing. (2) R-146 (stage 9): `limen forecast` over a ticket, a series, a milestone or the project: a Monte Carlo of
  past throughput and lead times, with percentiles and the owner's waits apart (M-06), and the estimates' error where
  tickets have one. Check: `## Tickets` rows R-145 and R-146.
- 2026-12-03 D-205 (settled by the session under D-183 and D-186, `limen-rebuild-71`, at a0.5.1's first job on the
  seat; Adrian may overturn it): the scratch project's first job failed 3 s after its start, with no tool call, on
  `EACCES … mkdir '/opt/limen-engine/pi-agent/trust.json.lock'`: with neither `--approve` nor `--no-approve`, Pi 1.5.1
  reads its trust store, and every read takes `proper-lockfile`'s lock, a folder in the agent folder (Pi's `main.js`, line
  652; `core/trust-manager.js`, lines 112-140 and 177-187), which is root's alone (D-166). The coordinator passes
  `--no-approve` (`coordinatorArgv`) and runs; a job does not (`argvFor` of `src/runtime/engine.ts`). A fix, as D-202's:
  a stage-5 fix ticket R-147 (`S`, `delegated`; a job's argv carries `--no-approve`, with an inventory of Pi's other
  writes below the agent folder on a job's path), the PATCH tag a0.5.2, its deployment, `/reload` in each coordinator
  pane, and the scratch job again. E-3 is amended; R-144's contract test covers the trust store too. Check: `## Tickets`
  row R-147; `## State` → "`limen-rebuild-71`".
- 2026-12-03 D-206 (settled by the session under D-183 and D-186, `limen-rebuild-71`, at a0.5.1's step 5.19 on the
  seat; Adrian may overturn it): the sweep's report of foreign work lists the distribution's user timer
  `launchpadlib-cache-clean.timer`, whose unit file root's package installed, beside the timer the agents' account
  made by hand, and block `coordinator`'s 5.19 check would fail on it: R-060 `outcome.md` → Open point 8's case, which
  named the fix. A stage-5 fix ticket R-148 (`M`, `delegated`), in a0.5.2 with R-147: the report leaves out only a
  root's timer no one changed (its unit file and its triggered unit's file root's at path and real path, neither with
  a drop-in, since an account's drop-in on a root's service would run the account's code), every other timer listed
  and a failed reading named; block `coordinator`'s 5.19 check applies the same rule to the report. Rejected: the
  account-owned file alone (misses such a drop-in), and masking the distribution's timer on the seat (a seat change
  that the next package update can undo). Check: `## Tickets` row R-148.
- 2026-12-03 D-207 (settled by the session under D-183 and D-186, `limen-rebuild-72`, at a0.5.2's block `coordinator`
  on the seat; Adrian may overturn it): (1) a steer reaches the job's Pi session as a user message but not the model
  while its query runs on the `pi-claude` route: the bridge 5.0.3 forwards to a running query only the tool results
  after the last assistant message and skips the user messages among them, steers and follow-ups
  (`src/extract-tool-results.ts`, `extractAllToolResults`: "user messages: skip (steer/followUp injected
  mid-tool-execution)"), and defers them for replay as a continuation query once the query ends (`src/index.ts`,
  `planDeferredUserReplay`), so `limen steer` exits 0 and the job's log says `steered:` while the correction reaches
  the worker only after the work it corrects (F003 in the scratch project: two steers, no step after them acted on
  either, and the job's Claude Code session held neither while the job ran); a review job's `Limen notice:` takes the
  same way. E-1 is amended. A stage-5 fix ticket R-149 (`M`, `delegated`): the steering hook delivers each claimed
  entry inside the content of the next tool result, as `hook/group-peer.ts` delivers a group's progress, and an entry
  still pending when the model's message ends with no tool call as a steer, which Pi takes in the same run (fact 2 of
  R-149), one way on every route; no entry goes into the result of `finish` (R-149 Decision 3); block `coordinator`'s
  5.14 checks read the newest steered job and find the correction in what the model received. Rejected: a follow-up alone (the correction would reach the worker only after
  its work), and ending the bridge's query to send it again (a new Claude Code session per steer). (2) Block
  `coordinator`'s 5.19 check finds the engine's Claude Code running as
  `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe` (D-199, R-141), a program name
  `engineOf` (`src/runtime/foreign-work.ts`) does not take, so the foreign-work report would miss such an engine
  started outside every scope (R-060 Open point 3's case): a stage-5 fix ticket R-150 (`S`, `delegated`), the match
  takes `claude.exe`. (3) Two false `FAIL`s of `seat-check.mjs` and one false `PASS`, a `Tools:` commit by D-105's
  form: 5.19's job refusal is matched for the bare `crontab -e` alone, so the real refusal of `timeout 20 crontab -e
  </dev/null` failed it; 5.4's "its newest coordinator session holds an answer" read a session from before the start
  (Pi writes a session file only once it holds a conversation, `core/session-manager.js` `_persist`), so it passed for
  ledger's coordinator, which had no turn since its start, while 5.10 failed on the same fact and named no remedy.
  (4) The PATCH tag a0.5.3 with R-149, R-150 and that `Tools:` commit, its deployment, then block `coordinator` again
  with 5.14's worker half. Check: `## Tickets` rows R-149 and R-150; `## State` → "`limen-rebuild-72`".
- 2026-12-03 D-208 (settled by the session under D-183 and D-186, `limen-rebuild-72`, at a0.5.2 on the seat; Adrian
  may overturn it): Claude Code's auto memory runs in every session of Limen: the agents' account's
  `~/.claude/projects/<cwd>/memory/` holds notes since 2026-11-10 (synchronizer 10, ledger 11, the home 3, the
  same-task clones, and the scratch project's 3 of that afternoon, one of them a rule to skip a planned review), and
  Claude Code loads `MEMORY.md` into each new session of the same working directory, so a model writes lasting
  instructions outside the owner files and the published copy (A-094, A-096, D-181). Claude Code's documentation
  (Memory): "To disable auto memory via environment variable, set `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`"; the settings key
  reaches neither the coordinator's bridge, which loads no settings source, nor a job's (E-15). A stage-5 fix ticket
  R-151 (`S`, `delegated`) sets it in `JOB_SETS` and `COORDINATOR_SETS` (`src/config.ts`) beside `DISABLE_UPDATES`,
  with block `coordinator` checking the variable and no memory file written since the start; at a0.5.3's deployment
  root puts the agents' memory folders into the snapshot of 0.1 and removes them, and after the resumption each
  project's coordinator may propose the notes worth keeping as an owner-file change through `land-owner`, which Adrian
  decides. Rejected: keeping the memory (instructions with no owner and no review), and an inventory of what Claude
  Code reads and writes in the agents' home (D-209 (2)). Check: `## Tickets` row R-151.
- 2026-12-03 D-209 (Adrian, on the session's proposal after a0.5.2's seat findings: "1 zgoda na rekomendację, 2 do
  mnie nie przemawia w tej formie, bo jakoś nie widzi mi się robić examine claude code za każdym razem, bo to jest
  jakieś ściganie niedoścignionego"): (1) a ticket whose API column is not `—` leaves no engine behaviour
  `unmeasured` that a vendored source shows: its `ticket.md` quotes the Pi or bridge code it relies on from
  `adrian-rebuild/input/vendor/` (the bridge's tarball while its unpacked copy is missing), and the reviewer checks the
  quote; `check.mjs` checks that such a `ready` or `active` ticket names a path under `adrian-rebuild/input/vendor/`
  (a `Tools:` change); the reason: the bridge's deferral of a steer (D-207 (1)) stood in its vendored source since
  stage 2, while R-053 left the delivery to the seat. (2) Rejected: an inventory of what Claude Code reads and writes
  in the agents' home, since Claude Code changes daily and such an inventory chases it. Check: `## Agents` → protocol
  step 2.
- 2026-12-03 D-210 (settled by the session under D-183 and D-186, `limen-rebuild-74`, while writing R-062's
  `ticket.md` from `evidence/inventories/R-062.md`, open point 27; Adrian may overturn it): R-062 (L) is split in three,
  as D-185 and D-198 split R-133 and R-061. The inventory found nine parts (limits, the cap, the notice of ignored
  entries, the routes file, the route flags, `continue` and resume, the coordinator's route, `limen init`, the docs) and
  28 open points, most of them on routes. (1) R-062 (M, `delegated`, `night`): `maxJobs` (required, enforced at every
  start, A-014) and `testLineCap` (`{lines, path}`, T-11) in `limits.json`, the ignored entries named to the
  coordinator, and `limen migrate`'s report of what the owner must set. (2) R-152 (L, `delegated`, `night`, after
  R-062): routes per role from `routes.json` (A-030, A-059), route flags refused, `continue` and resume on the parent's
  recorded route, the record's effective route, the coordinator's route from the file in place of
  `/etc/limen/coordinator-route.json`, `LIMEN_WORKER_MODEL` removed; its `ticket.md` settles the inventory's open points
  7–14 and 28. (3) R-153 (M, `pair`, `day-after`, after R-062 and R-152): `limen init` asks for the settings and writes
  both files (with flags when no terminal answers), keeps the registry's ACL (D-107), the help header of D-122 (1) and
  `templates/spec/vision.md` line 3 (R-114 OP 2); `pair`, since its substance is CLI UX (`## Agents` → mode
  criterion). R-063 and R-068 keep their dependency on R-062. Why: the limits are settled by the sources and fit one
  night; the routes need their own decisions; init's questions are taste. Cost: two more tickets in stage 6 (14: 4 S,
  4 M, 6 L; 4 pair). Check: `## Tickets` rows R-062, R-152, R-153; `R-062-owner-limits-max-jobs-test-cap/ticket.md` →
  `## Decisions`; `## Deployment` 6.1.
- 2026-12-04 D-211 (settled by the night of 2026-12-03/04 under D-183 and D-186, by D-133's method, which Adrian chose
  three times as recommended, D-063 (2), D-067 (1), D-133; he may overturn it): R-141's first gate failed once, 2661 of
  2662, on "ticket done closes the recorded tabs of the finished jobs of the ticket it closed and names each"
  (`test/cli/ticket.test.ts`), a test that executes nothing R-141 changes and that the five gates of R-062 and R-140
  passed. Not rerun for a green result (D-029, z. 17): (1) measured as in D-133: 10 runs of the test alone on R-141's
  tree, 10 of 10 pass (`R-141-claude-code-native-binary/ticket.md` → Decision 1); (2) finding A-097 (medium, `fix`);
  (3) a new ticket R-154 (stage 6, S, `delegated`, `night`, `planned`: its `ticket.md` by day from a read-only
  inventory of the test and of `closeTicketTabs`, then `ready`): a reproduction that forces the interleaving and fails
  before the change, then the fix of the race it shows; (4) R-141's gate runs once more, and a failure of it is again a
  D-029 finding, which ends the night as the same step failed twice (z. 1). Why: the sources predict the answer
  (D-186), and a question would stop a ticket whose change the failure does not touch. Cost: one more ticket in stage
  6 (15: 5 S, 4 M, 6 L; 4 pair). Check: `audit.md` → A-097; `## Tickets` row R-154; R-141's Decision 1.
- 2026-12-04 D-212 (settled by `limen-rebuild-75` under D-183; Adrian agreed at about 05:20 that a `Tools:` change lets
  the gate run past the 600 s limit with its verdict kept; he may overturn the form): `night.mjs` sets
  `BASH_MAX_TIMEOUT_MS=1800000` in the environment of each `claude -p` run, beside D-026's variable, and at night the
  main session passes the Bash tool's `timeout` of 1800000 ms to the gate and to `fails-before.mjs` (`## Agents`,
  protocol step 4); by day both stay background tasks (D-176). Why: at night background commands are off (D-026), so
  both run in the foreground, whose limit is 600 s unless that variable raises it (Claude Code 2.1.336's bundle; a live
  check, `evidence/night-bash-limit/ticket.md` → facts 2–3), and the gate took 575–583 s in the night of 2026-12-04
  while R-152's `fails-before.mjs` was killed at 600 s. Rejected: the test run in shards (more calls per gate, `tsc`
  and Biome repeated, the gate no longer `npm run check`), a detached gate with a wait command (D-026 (3)), background
  commands at night (D-026). `BASH_DEFAULT_TIMEOUT_MS` stays unset, so other commands keep the 120 s default. Check:
  `node --test adrian-rebuild/tools/test-night.mjs` (the test "D-212: …").
- 2026-12-04 D-213 (settled by `limen-rebuild-75` under D-183; Adrian may overturn it): `gate.mjs` also runs the tests
  of `adrian-rebuild/tools/` (`node --test adrian-rebuild/tools/test-*.mjs`) after `npm run check`, and its exit code
  is the first failure's; a `Tools:` change by D-105's form (its test first, a review), for the next session. Why:
  R-152 removed an export of `seat/units.ts` that `seat-check.mjs` imported, and the tool could not load while R-152's
  gate and review passed (`evidence/seat-check-routes/outcome.md` → Open point 1); the tools import product modules,
  and only a gate run catches their breakage at the ticket that causes it. Cost: about 27 s (679 tests on the laptop,
  2026-12-04) on a gate of about 580 s. Rejected: a separate command in protocol step 4 (prose, which a session may
  skip), an import-only check (sees a missing export, not a changed text a test pins). Check: `node --test
  adrian-rebuild/tools/test-gate.mjs`.
- 2026-12-04 D-214 (Adrian: "wszystko zgodnie z rekomendacjami, ale muszę przyznać, że pytania trafne i wagi
  ciężkiej, dobra robota", on the variants sheets of R-153, R-065 and R-068 by D-054 (3)): R-153 1 (b): `limen init`
  asks nothing and writes `limits.json` and `routes.json` with its proposals, prints each value, and its `next` says to
  check both files before the commit (this amends A-014's and A-030's "asks"); R-153 2 (b): `templates/spec/vision.md`
  line 3 reads "> Every coordinator session holds this file whole, cut at 1000 lines: keep each item high-signal and
  move supporting history to feature notes."; R-065 65.1 (a): the generated `outcome.md` is fact lines (`Landed:`,
  `Commits:`, `Note:`; `Dropped:` and `Why:` for a drop); R-068 68.1 (b): the coordinator's `limen ask` fields in the
  language of the owner's last message, labels and a job's fields in English; 68.2 (a): a job's question has `What I
  know:`; 68.3 (b): a question rings `escalation` only while still open `wakeGrace` after it was asked. Every point the
  sheets listed as settled by the sources stands (D-183). The sheets' texts: `/tmp/claude-1000/s/611066854767/
  scratchpad/sheets/` (`R-153.md`, `R-065.md`, `R-068.md`). Each ticket keeps `pair`, and its `Run` becomes `night`
  once its `ticket.md` holds these answers. Check: each `ticket.md` → `## Decisions`.
- 2026-12-04 D-215 (settled by `limen-rebuild-76` under D-183 while writing R-065's `ticket.md` from
  `evidence/inventories/R-065.md`, open point 1, by the R-065 sheet's proposal that D-214 accepted; Adrian may overturn
  it): R-065 (L) is split in four, as D-210 split R-062. (1) R-065 (L, `pair`, `night` by D-214): `limen ticket start`,
  `drop` and `commit`, the generated `outcome.md` (land, `ticket done`, `ticket drop`; `land --note`), land's refusal of
  a ticket it cannot close, `ticket new --lane` refused, the `started:` and `dropped:` keys, spawn's refusal until the
  ticket's commit is published (T-22 (2)), D-182 (1)'s temporary rule out; `ticket commit` and spawn run today's
  `ticket check`. (2) R-155 (M, `delegated`, `night`, after R-061): T-22's rules that code can check, in the one
  `ticket check` that land, spawn and `ticket commit` run (codes `ticket.*`, rule ID, line, fragment and fix; only the
  tickets a commit or branch adds or changes). (3) R-156 (M, `pair`, after R-065): T-22 (3)'s hook on `main`
  (`reference-transaction`, installed by `limen init` and `limen migrate`), its event `publish:diverged` with the repair
  in `docs/seat/README.md`, and its seat check (a `Tools:` change by D-105's form). (4) R-157 (S, `pair`, after R-063
  and R-065): `limen ticket new --survey` (T-34 (2)), whose criteria take R-063's grammar. The sheet's settled points
  go with the part they name, each dated in that ticket's `## Decisions` from D-214. Why: the sheet proposed the hook as
  a ticket after R-065; `--survey` needs R-063, which is not `ready`, and alone it would hold the rest of R-065 behind
  R-063; T-22's rules need nothing of R-065, so they run as a night branch of their own (D-054 (1)). Cost: three more
  tickets in stage 6 (18: 6 S, 6 M, 6 L; 6 pair). Check: `## Tickets` rows R-065, R-155–R-157 and their notes.
- 2026-12-04 D-216 (settled by `limen-rebuild-77` under D-183 and D-186, from D-213's F7 and the session's own runs;
  Adrian may overturn it): `node --test` with `--test-force-exit` reported 69 of `test-decision-guard.mjs`'s 98 tests
  in one of four runs (F7) and 53 of 98 in one of eight runs on Node 26.13.1 with no other load, each run passing with
  exit 0. Without the flag the author's reason for it (F927, `013809f`) still holds: a test whose wait never settles
  keeps its file's process open, and a run with `--test-timeout=2000` was still open at 25 s. (1) Finding A-098
  (critical: a gate that passes with tests unreported is a silent false success), `fix`. (2) A new ticket R-158
  (stage 6, M, `delegated`, `night`, no dependency, `ready`): the flag leaves `package.json`'s `test` and `check`;
  `until()` of `test/plant.ts`, and any helper the full run shows holding a file open, ends its handles when its test
  ends, so a timed-out wait fails by name and the file ends; `outcome.md` records why the forced exit cut the count.
  (3) `fails-before.mjs` drops the flag, and the comment of `gate.mjs` on the tools' run is made true. This is a
  `Tools:` change after R-158's commit, since `fails-before.mjs` runs `HEAD`'s helpers. Rejected: (a) keeping the flag
  with a count guard. No source gives a file's expected count: one read from the source misses tests made in loops or
  helpers, and a recorded one changes with every ticket. (b) A time bound in `gate.mjs` alone, which turns a hang into
  a failure but keeps the silent loss. Why: the flag causes the false pass, while a hang without it is loud, and the
  known source of the hang is one helper. Cost: one more ticket in stage 6 (19: 6 S, 7 M, 6 L; 6 pair). Check:
  `audit.md` → A-098; `## Tickets` row R-158; `R-158-test-runs-without-force-exit/ticket.md`.
- 2026-12-04 D-217 (settled by `limen-rebuild-77` under D-183 and D-186 while writing R-063's `ticket.md` from
  `evidence/inventories/R-063.md`, its §8 and open point 32, as D-198, D-185 and D-210 split R-061, R-133 and R-062;
  Adrian may overturn it): R-063 (L) is split in three. The inventory found nine parts and 36 open points.
  (1) R-063 (L, `delegated`, `night`, after R-061 and R-062): the line grammar of `## Acceptance` and its parser in
  `src/spec/`, `ticket check`'s validation with T-06's scope syntax, the spawn's refusal of an untyped ticket and its copy
  of the criteria from the published copy into the record, the copy again at `continue`, the template and register
  texts, and `limen migrate`'s report of untyped open tickets; its `ticket.md` settles open points 1–7, 19, 20, 25–27,
  33 and 34. (2) R-159 (L, `delegated`, `night`, after R-063): the project gate command in `limits.json` (no part of
  `limen init`, step 6.1, D-214; `limen migrate --dry-run` names it while it is missing, T-03's refusal at the run),
  added as a fixed `Check` (A-031 (6)); a runner that runs every `Check` once per tip when a job reaches `done`, outside
  the job's scope, on the agents' account, with its timeout, environment and output tail, one result per ID and tip in
  the record (A-031 (3), (7), (8)); the review spawn refused until they pass (A-031 (7)); the wake's header line,
  `limen show` and the steer's text (D-121); open points 8–18, 23, 26 (its own words), 29–31 and 35–36 go to its
  `ticket.md`. (3) R-160 (M, `delegated`, `night`, no dependency): T-10's registry of limits in code (value, place of
  enforcement, reason), generated into the docs, with T-10's `Check` script over `templates/` (open point 24; the notes
  of R-046 and R-135). R-067, R-069 and R-071 depend on R-159 too, since each needs the runs' results; R-064 keeps
  R-063 alone. Why: one L of nine parts does not fit a night, as D-210 found; the grammar and the copy are what R-064 and
  R-157 need first; the registry touches none of R-063's modules. Cost: two more tickets in stage 6 (21: 6 S, 8 M,
  7 L; 6 pair). Check: `## Tickets` rows R-063, R-159, R-160, R-067, R-069, R-071 and the notes of D-217;
  `## Deployment` 6.1 and 6.5; `R-063-typed-acceptance/ticket.md` → `## Decisions`.
- 2026-12-04 D-218 (settled by `limen-rebuild-78` under D-183 and D-186, by D-133's method as D-211 was; Adrian may
  overturn it): R-158's `fails-before.mjs` run (22 test files at Node's default concurrency, 11 on the laptop's 12
  cores) failed two tests with `WRAPPER_NOT_READY`, "detached wrapper did not start (it ended with SIGTERM)", in code
  R-158 does not touch; R-158's gate (concurrency 4) passed both. Not rerun for a green result (D-029, z. 17): (1) 10
  runs of each file alone at `ad0ab96` (`src/` as at `c3b6d58`): `test/runtime/wrapper.test.ts` 37 of 37 in each run
  (65–74 s), `test/cli/continue.test.ts` 38 of 38 in each run (80–90 s), 20 of 20 runs passing; (2) finding A-099
  (medium, `fix`); (3) a new ticket R-161 (stage 6, S, `delegated`, `night`, no dependency, `ready`): a reproduction
  that tells a handshake past its 10 s bound from a TERM before it, a message that names which, and the fix at the
  cause the reproduction shows. Why: the sources predict the answer (D-186); the failure appears only under load, and
  the message cannot tell its two causes apart (`waitForHandshake` computes "it ended with …" after its own TERM).
  Cost: one more ticket in stage 6 (22: 7 S, 8 M, 7 L; 6 pair). Check: `audit.md` → A-099; `## Tickets` row R-161;
  `R-161-wrapper-handshake-under-load/ticket.md`.
- 2026-12-04 D-219 (settled by `limen-rebuild-78` under D-183 and D-186 from R-159's inventory, §12, as D-198, D-210 and
  D-217 split R-061, R-062 and R-063; Adrian may overturn it): R-159 (L) is split in two, each true at its commit
  (D-121). (1) R-159 (L, `delegated`, `night`, after R-063, `ready`): `gateCommand` in `limits.json` and `limen
  migrate`'s line; a pending run written by the terminal transition of a writing job with a `ticket`; the runner, an
  internal command in a `limen-run-*` scope, each `Check` and the gate (`AC-gate`) in a scope of its own in a detached
  worktree at the tip, with its timeout (30 min), allow-listed environment and output file; `criteriaRuns` in the
  record; the sweep's one restart of a lost run; `limen show`'s lines (step 6.5); the steer's "Limen runs the checks";
  `templates/worker.md:31` out; the docs of the field. (2) A new ticket R-162 (M, `delegated`, `night`, after R-159 and
  R-064, `planned`): the review spawn refused until the runs at its candidate pass (A-031 (7), (8)), the wake held while
  a run is pending and its header line with a golden (D-092's note), the reviewer's "and the judgments" steer (A-059),
  `templates/reviewer.md:9` out (T-09). R-069 and R-071 depend on R-162 too. Why: the inventory found 16–19 source
  files and about 20 open points; the consumers touch the five places R-064 changed and reuse its reviewed-job lookup
  (T-25), while the runner alone changes no behaviour a coordinator sees but `limen show`. Cost: one more ticket in
  stage 6 (23: 7 S, 9 M, 7 L; 6 pair). Check: `## Tickets` rows R-159, R-162, R-069, R-071;
  `R-159-criteria-runs-at-done/ticket.md`; `evidence/inventories/R-159.md`.
- 2026-12-04 D-220 (Adrian, on `limen-rebuild-79`'s measurement of the transcripts of 2026-11-30 to 2026-12-04,
  `evidence/cost-2026-12-04.md`): (1) "1C": the handover bound stays 40–50 % (D-167); a handover at 25 % would save
  about 4 % of the total, while the implementer is 59 % of it. (2) "2A zgoda": `## State` keeps only the newest entry
  and `Next`; the older entries move to `adrian-rebuild/state-log.md`, a `Tools:` change with `check.mjs` and
  `handover.mjs` where they read the section (about 0.7 % of the total, and no session starts from stale entries). (3)
  A2 ("zgodnie z rekomendacjami"): `rebuild-implementer` reads a generated digest of `taste.md` Part B (each rule's
  title, `Rule` and `Check`, about 15.5k tokens instead of about 24k), kept current by `check.mjs` as A-084's generated
  docs are, and no plan Decisions, which `ticket.md` quotes, and `## Engine facts` only for a ticket whose API is not
  `—`; the reviewer still reads `taste.md` whole (about 3.3 % of the total). Adrian pastes the new implementer
  definition and the rebuild prompt's sentence, from the texts the session gives. (4) "zgodnie z rekomendacją" (B):
  by day too, a fresh `rebuild-implementer` started by its name with the paths of `ticket.md`, `review.md`,
  `outcome.md` and the diff makes each fix round and each fix after a failed gate, never the resumed one (R-065 round
  1: the fresh run ended at about 286k of context, the resumed one stood at about 740k); a `BLOCKED` answer still
  resumes the same agent. (5) No cap on the implementer's context yet: a trial on one L ticket with its measurement
  first (replay: −2.7 % to −9.4 % by the amount re-read); L tickets keep being split. Settled by the session under
  D-183, Adrian's to overturn: (6) a review never runs beside the gate or `fails-before.mjs`, since in R-065 the
  reviewer's tests beside the gate brought two `WRAPPER_NOT_READY` (A-099) and a gate of 1886 s instead of about 780 s.
  Check: `## Agents` steps 3–6; `evidence/cost-2026-12-04.md`.
- 2026-12-04 D-221 (Adrian: "zrobiłem kopię, zgoda na rekomendacje", to `limen-rebuild-80`'s two questions and its
  three texts of `evidence/state-log-and-taste-digest/outcome.md` → For Adrian to paste): (1) A-099 in R-065: the two
  `WRAPPER_NOT_READY` of R-065's review round 2 (in `test/cli/land.test.ts`, lines 497 and 695, under the load of a
  review beside the gate) are R-161's data, with no D-133 measurement; a gate runs again only for new code, with
  nothing beside it (D-220 (6)); R-161's Change 3 also runs `test/cli/land.test.ts`, which the 22 files of R-158's run
  lack. (2) A night until 08:30 of 2026-12-05 with the `ready` set (D-024), the first with `handover.mjs log-previous`
  (D-220 (2)). (3) Adrian copied the three files the session had prepared: `rebuild-implementer` reads
  `taste-digest.md`, the plan's `## Engine facts` only for an API other than `—`, and no plan Decisions (D-220 (3));
  the rebuild prompt says the same; `.claude/settings.local.json` allows `taste-digest.mjs`. Check: R-161 `ticket.md`
  → Change 3 and Decision 3; `.claude/agents/rebuild-implementer.md` → `## Inputs`.
- 2026-12-05 D-222 (Adrian: "usunąłem, przyjmuję rekomendacje", to the night's questions as `limen-rebuild-80` put
  them): (1) Q-156: Adrian removed R-159's stray untracked `src/commands/criteria.ts` himself (option 1; `rm` stays
  denied to the sessions). (2) R-155 Decision 5 (1): T-22's body rules run in the commands that commit or move a
  ticket's content (`ticket commit`, `ticket start`, land), not at the spawn of an active ticket no branch changed, so
  the projects' tickets written before R-155 keep starting with no migration; `taste.md` → T-22 says so. (3) Settled
  by the session under D-183 and told to him, his to overturn: the night defaults R-153 Decision 7 and R-159 Decision
  15 (a) stand (a ticket whose change moves a literal that `seat-check.mjs` cites fixes the citation in its own commit,
  as R-150's Decision 1); the account name in one install command of `state-log.md` stays, since it was public in
  `plan.md` before the move and the log is only appended to, and new entries name no real account. Check: T-22's
  dated line; R-155 and R-153 `ticket.md` → `## Decisions`.
- 2026-12-05 D-223 (Adrian: "zgodnie z rekomendacją", Q-157 option 1, asked by `limen-rebuild-81` before 5.16 on the
  seat; amends `## Deployment` → After stage 5, 5.16 and 5.11, and D-175's "only by measurement" for two names):
  `EGRESS_HOSTS` (`seat/egress.ts`) lacks `platform.claude.com`, which Claude Code's network requirements name for
  "OAuth token exchange, refresh, and revocation also go to this host for claude.ai accounts"
  (code.claude.com/docs/en/network-config, read 2026-12-05) and which Pi 1.5.1 calls for the same refresh
  (`https://platform.claude.com/v1/oauth/token`), so 5.16 at a0.5.3 would break the Max login at the first token
  refresh; and a host added by a commit reaches the seat only with the 15 stage-6 tickets committed since a0.5.3, since
  `seat/deploy.ts` takes only a commit of `origin/adrian-rebuild`. (1) A stage-6 fix ticket R-163 (S, `delegated`)
  adds `platform.claude.com` and `claude.ai` ("claude.ai account authentication", the same page) to `EGRESS_HOSTS`
  from that documentation, as B2c's "whatever Claude Code under the bridge needs"; the measurement at the install
  confirms the rest. (2) 5.16 and 5.11 move to a0.6.0's deployment as step 6.6, with blocks `egress` and `reboot`,
  and 5.23's open `LOOK` (the scratch coordinator's next session) goes with 6.6's coordinator restart (settled by the
  session under D-183); until then the agents' egress stays open, as at every tag before. (3) Stage 7's first commit
  waits for 6.6's measurement, so a host it finds missing goes out as a PATCH a0.6.1 alone (`## Stages` → Closing a
  stage: the next stage waits for a seat step when Adrian says so). 5.17 is not done: the GitHub module is not
  installed (the a0.5.0 and a0.5.2 deployment records in `state-log.md`). Rejected after weighing each: (2) an install
  at a0.5.3 for a measurement window, then its removal (two installs, two profile changes and two restarts of the three
  coordinators; the window misses the refresh, which follows the token's expiry); (3) the install kept at a0.5.3 (the
  login breaks at the first refresh); (4) a deployment of the branch's head as a0.5.4 (stage 6's tickets and their
  migrations without its gate). Check: `## Tickets` row R-163; `## Deployment` → After stage 6, 6.6.
- 2026-12-05 D-224 (Adrian, about 18:05: "zgodnie z rekomendacjami", to `limen-rebuild-81`'s variants sheets of R-156,
  R-157 and R-066 by D-054 (3), its question Q-158 and the night question; the sheets' texts:
  `/tmp/claude-1000/s/128902914658/scratchpad/inv/R-156-sheet.md`, `R-157-sheet.md`, `R-066-sheet.md`, their facts in
  `evidence/inventories/R-156.md`, `R-157.md`, `R-066.md`): (1) R-156 156.1 (b): the hook on `main` refuses only the
  processes of Limen's sessions, the coordinator and its jobs, which carry a marker that the start tool and the job's
  wrapper set (`COORDINATOR_SETS`, `JOB_SETS`); a person's shell commits as today, so `limen init`'s `next`,
  `docs/setup.md`, the test plant and step 5.15 stay (this reads T-22 (3)'s "commits not made by a Limen command" as the
  sessions' commits; A-029: a mistake guard). (2) R-157 157.1 (a): a survey ticket's `AC-2` Judgment needs no review;
  the land of a `spec/`-only change needs no `met` on the ticket's Judgments, an exception R-071 writes beside A-012's
  "every Judgment met" (T-34 (2), A-013 V2). (3) R-157 157.2 (a): the project gate (`AC-gate`, A-031 (6)) does not run
  when a job's change against its base touches only `spec/`; the record says "AC-gate not run: the change touches only
  spec/", a rule in R-159's runner and R-071's land conditions, which R-157 carries. (4) R-066 66.1 (b): `limen ticket
  new` and `limen ticket commit` refuse a title over 78 characters in the form of T-22's rules; the generator cuts an
  older title at a word with "…" until it leaves Proven (T-10). (5) R-066 (L) is split in five, as D-210 and D-215 split
  R-062 and R-065 (D-220 (5)): R-066 (M, `pair`): the generator in the shape of T-23's draft, the `milestone:` key, every
  command that writes the board (`ticket commit` among them), `limen spec fix`, `board --write` exiting 2, the digest's
  headings, `limen init`; R-164 (S, `pair`, after R-066): the board step of `limen migrate`, which prints the old prose
  (step 6.4); R-165 (M, `pair`, after R-066): the board check of `ticket check` and land, land refusing a job branch that
  changes `spec/build.md`, the keeper's cut; R-166 (S, `pair`, after R-065,
  which is `pair`, D-011): `limen ticket renumber`; R-167 (S,
  `delegated`, stage 8, after R-080 and R-165): Picture's part. D-220 (5)'s trial (a cap on the implementer's context)
  moves to the next L ticket kept whole (R-073 or R-077). (6) Every point the three sheets listed as settled by the
  sources stands (D-183), among them for R-156: a `reference-transaction` hook installed by `init` and `migrate`,
  refusing no foreign hook silently; `publish:diverged <sha12>` rings once a divergence; the manual's "Own work" passage
  on inline commits and `git revert` goes. (7) Q-158 (a): R-163's implementer run, voided by `compare --git` because the
  main session wrote its `ticket.md` while the run stood at `BLOCKED` and took no new snapshot (against D-035), is
  accepted as D-035 accepted R-007's (R-163 Decision 3). (8) N1 (a): a night until 08:30 with the `ready` set; each
  pair ticket joins it once its `ticket.md` holds these answers, and the day of 2026-12-06 runs without Adrian until
  the evening, its questions kept for then. Settled by the session under D-183, Adrian's to overturn: R-163's
  `changes.md` entry, committed with a `Measurement` field `check.mjs` refuses (the commit chain read `check.mjs`'s
  output through `grep`, whose exit code is 0 on "1 errors"), gets the field's form in the next `State:` commit, an
  edit of the newest entry rather than a second `R-163:` commit (D-192); the chain checks `check.mjs`'s own exit code
  from now on. Check: each `ticket.md` → `## Decisions`; `## Tickets` rows R-066, R-164–R-167.
- 2026-12-05 D-225 (settled by the night run of 2026-12-05/06 under D-183 and D-186, by D-133's method, as D-211 and
  D-218 were; Adrian may overturn it): R-160's second `fails-before.mjs` run (38 test files at Node's default
  concurrency, the code at HEAD `501b8008`) failed, besides R-160's own tests, "T-10: every line of an open question in
  limen status is at most 100 characters, a word of 150 characters cut across lines" (`test/cli/status.test.ts`), a
  test R-160 does not change, in code it does not change (`alertsLines`, `unitAnswer`): the output held the alerts'
  install hint; R-160's three gates passed it. Not rerun for a green result (D-029, z. 17): (1) 10 runs of the file
  alone on R-160's tree, 10 of 10 pass (48 of 48, 51–55 s; R-160 `ticket.md` → Decision 12); (2) finding A-100
  (medium, `fix`); (3) a new ticket R-168 (stage 6, S, `delegated`, `night`, after R-160, `planned`: its `ticket.md` by
  day at the HEAD after R-160): a reproduction that makes the unit question outlast its 3 s bound and fails before the
  change, then the fix at the cause it shows; (4) R-160's `fails-before.mjs` verdict stands (exit 0: its seven
  failures are R-160's own tests) and R-160 goes on to its review; a failure of this test in another gate of R-160 is
  again a D-029 finding, which ends the night as the same step failed twice (z. 1). Why: the sources predict the
  answer (D-186), and a question would stop a ticket whose change the failure does not touch, and with its change
  uncommitted, every night ticket after it. Cost: one more ticket in stage 6. Check: `audit.md` → A-100;
  `## Tickets` row R-168; R-160's Decision 12.
- 2026-12-06 D-226 (settled by the night run of 2026-12-05/06 under D-183 and D-186; the precedents are D-188 and
  D-191, and through them D-035, D-089, D-099 and D-158, each accepted by Adrian; he may overturn it): `review-guard.mjs
  compare --git` voided R-156's implementer run only because it changed `adrian-rebuild/tools/seat-check.mjs`, a
  reserved path R-156's `## Change` did not name: two citations of `seat/alerts.ts` lines the change moved (`:86` →
  `:91`, `:643` → `:669`, each now on its subject) and the file's Polish summary, which D-222 (3) asks of the ticket
  that moves a cited line and which the main session's prompt to the implementer allowed; HEAD, the refs, git's config,
  hooks and the other reserved paths were unchanged and the index empty. The run is accepted: Change 10 names the file
  (R-156 Decision (5)), the main session takes a new `snapshot --git` after that edit (D-035) and `compare --git` must
  exit 0. The night's lesson: a ticket whose change may move a line `seat-check.mjs` cites names the file in `## Change`
  before its implementer starts, as R-160's Change 6 did. Revisit when: Adrian says a void must reach him. Check:
  R-156 `ticket.md` → Change 10 and Decision (5).
- 2026-12-05 D-227 (Adrian, to `limen-rebuild-82` while the night of 2026-12-05/06 ran: about 18:35, "dopóki nie będę
  potrzebny, to rób tickety, jak się przebieg nocny skończy wcześniej, albo będzie miał jakieś pytania, na które nie
  muszę odpowiadać, to działaj normalnie beze mnie, nie musisz się zatrzymywać dopóki nie będę potrzebny"; about
  18:40, "jak noc się skończy wcześniej przed swoim końcem i będzie na to przestrzeń, to możesz znowu uruchomić noc";
  about 18:45, "Możesz to normalnie też wprowadzić do procedury"; about 23:00, "no ale nawet jak będzie blocked to sobie
  z tym poradzić nie?"; amends D-024, D-054 (2) and protocol steps 4 and 6): (1) **Work goes on until Adrian is
  needed**: a day session, also between two runs of a night and after a night's early end, settles each
  `.night/questions.md` entry and each `BLOCKED` that fails the question threshold (D-183, D-186) itself, records it
  in the ticket's `## Decisions` as settled under D-183, marks the entry resolved, resumes the ticket and goes on with
  protocol step 1; it stops only for a question whose answer turns on what only Adrian knows or values, and for the
  rebuild prompt's consents (an irreversible change, `reset --hard`, `push --force`, deleting a branch or a tag). Such a
  question goes to him in a plain message with a push and waits, while the work that does not depend on it goes on.
  (2) **Restart of a night**: when `night.mjs` ends before its `--until` time and a ticket of the stage can be made
  `ready`, the main session makes it `ready` (protocol step 1 by day, D-054 (1)), commits and pushes, repeats D-024's
  preflight and starts `nohup node adrian-rebuild/tools/night.mjs --until <the same time>` with stdout and stderr
  appended to `adrian-rebuild/.night/launcher.log` (D-102 (2)), with no new word from Adrian; D-024's "when Adrian
  asks" still holds for a night's first start. After `failed-twice` it restarts only once the cause is removed. A
  session past D-167's threshold hands over first, in the gap between the runs, and the next session restarts the
  night (`handover.mjs start` refuses while the lock is held, D-102 (5)). Precedent: 2026-12-04, `no-ticket` at 04:38,
  a new start at 04:40. (3) **A blocking finding after the two fix rounds**, and a second failure of the same step
  (protocol steps 4 and 6, "goes to Adrian"): the session settles it under the question threshold like any other
  question, with a further round by a fresh implementer, the gate and the review, and records it as settled under
  D-183; it goes to Adrian only when it turns on what only he knows or values. Revisit when: a ticket closed by (3)
  breaks on the seat. Check: `## Agents` → protocol, the bullet "After a night"; `launcher.log`.
- 2026-12-06 D-228 (Adrian, to `limen-rebuild-83`, about 10:00: "nie potrzebuję dostawać powiadomień o hand offie
  innej sesji, upewnij się, że dostanę powiadomienie gdy będę potrzebny zgodnie z D-227, ale też zgodnie z
  wcześniejszymi decyzjami o pytaniach do mnie"; amends D-033, D-047 and D-102 (3)): (1) **No push for a take-over**: a
  new session's first acts are `handover.mjs close-previous` and `log-previous`, with no push to Adrian (D-033's "first
  act is a push notification", D-047's "after its push notification" go). Settled by the session under D-183 (Adrian's
  to overturn): the push of D-102 (3) when a night run ends goes too, since it is a take-over of the same kind; the
  night's questions that pass the threshold get their own push by (2). (2) **A push whenever Adrian is needed**, one
  line in Polish naming what waits, with the question itself in the session's message (the memory rule of 2026-11-19
  and D-083's guard on a push that names a `Q-NN`): a question that passes the threshold (D-183, D-186, D-227 (1)); a
  consent the rebuild prompt reserves (an irreversible change, `reset --hard`, `push --force`, deleting a branch or a
  tag); a gate 5.N's decision (go on, a fix or a change of the plan); a run or a review a guard voids where the
  protocol says "Adrian decides". No push for routine progress. A night run has no push (it has no Remote Control);
  its questions reach Adrian through the day session by (2). Check: `## State` → `Next`, the first acts of the next
  session.
- 2026-12-06 D-229 (settled by `limen-rebuild-84` under D-183, in the `Tools:` change of Next 2; Adrian may overturn
  it; amends D-222 (3)): the comments of `adrian-rebuild/tools/seat-check.mjs` and `test-seat-check.mjs` cite another
  file of the repository by the name of what they cite, `<path>, \`<subject>\``, never by line, and a test of
  `test-seat-check.mjs` fails on a line citation of a repository file and on a subject its file does not hold (F10
  goes). So a ticket that moves a cited line changes nothing in the tool, and one that renames or removes a cited
  subject fails the tools' tests in its own gate (D-213) and fixes the citation in its commit, naming the file in
  `## Change` (D-226's lesson); D-222 (3)'s prose rule becomes that test. Why: 45 line citations, eight or more of them
  off their subject at `d25e82bd` despite D-222 (3) (R-160 Open point 7, R-066 review round 2 note 2, R-156 Open
  point 3). Rejected: corrected numbers alone (stale again at the next change); numbers pinned by a test (a product
  ticket would fail its gate on a comment of a reserved tool path). Vendored citations keep their lines (fixed
  versions). Check: `evidence/seat-check-citations/` (review `PASS` in round 1).
- 2026-12-06 D-230 (settled by `limen-rebuild-84` under D-183 and D-186 at the close of stage 6, as D-196 (3) was at
  stage 5's; Adrian may overturn any part at gate 5.6): (1) Gate 5.6's inventory (`evidence/gate-5.6-inventory.md`, a
  read-only agent at `5b0317d3`: 142 points settled by the sessions in 27 tickets, 9 confirmed by D-214 or D-224 (6),
  none overturned; 21 night defaults, 18 awaiting Adrian (Next 3); 142 open points, 55 (a); 41 unmeasured items; 41
  new error codes; 15 findings closed; no open night question) and the placement of its 55 (a) points
  (`evidence/gate-5.6-placement.md`, a second agent, checked row by row by a third,
  `evidence/gate-5.6-placement-check.md`: 57 rows, 5 discrepancies, 3 doubtful, each settled in the placement's last
  section) stand: notes for R-071, R-073, R-076, R-080, R-081, R-082, R-083, R-084, R-085, R-086 and R-145 (`## Tickets`
  → "Notes of gate 5.6"); R-071's note of D-224 reads the change from the merge base of the tip and `main` (R-157
  Decision (6)) whatever Adrian answers to that night default, since the record's `base` would let a continuation
  land its parent's code unreviewed (G4); a line in step 6.5 for the hook's load time (R-065 Open point 5); 18 points
  with no change, each with its source's reason. (2) A fix ticket R-169 (S, `delegated`, `night`, first in stage 7):
  `copiedText` (`src/project/published-copy.ts`) follows a symbolic link, and the owner channel's `checkout-index
  --all` keeps a landed link as a link, so a ticket's criteria, `limen answer`'s quote or `--rule` could read text no
  review saw, a silent false success once stage 7's land runs on the criteria (R-068 Open point 4, review round 1
  finding 5, guessed; its first test shows whether it holds); R-139 is the precedent. (3) The seat check of the hook on
  `main` is block `guard`, step 6.7 (`evidence/seat-check-main-guard/`). (4) For Adrian at the gate: the session's
  words of R-156 Open point 1, R-157 Open point 3 and R-166 Open point 1 and the stage's new codes and texts
  (inventory sections 2 and 5), to stand as written as D-104 and D-145 had them, the final texts and help staying
  R-085's; the night defaults of R-160 (Decisions 5, 6, 8, 10 (2), 11) and R-164 Open point 1 wait for his answer with
  the rest of Next 3. (5) The cost table of `## Stages` counts 28 tickets and 8 seat steps for stage 6, 12 tickets for
  stage 7 and 7 for stage 9; step 5.15 names R-156 for the hook. Why: each place follows from a source (D-092, D-196
  (3)); none turns on what only Adrian knows. Check: the three evidence files; `## Tickets` row R-169 and the notes.
- 2026-12-06 D-231 (Adrian: "zgodnie z rekomendacjami", gate 5.6, to `limen-rebuild-85`'s message of about 13:35):
  (1) **Go on**: the local tag `a0.6.0` on the commit that records this decision; stage 7 starts in a new session
  after the gate, R-169 first (D-230 (2)), its first commit waiting for step 6.6 on the seat (D-223 (3)). (2) **R-164
  Decision (6) stands as written** (option A): `TICKETS_UNCOMMITTED`'s words for an uncommitted edit of the old board
  keep "commit it … or restore it", since the old board lives only until step 6.4, once in each project of the seat,
  and a change of the words would reach the seat after 6.4 (stage 7 at the earliest). If a command refuses with those
  words at 6.4, the session leads Adrian to copy `spec/build.md` outside the checkout and restore it, not to a hand
  commit, which no coverage rule covers and which would stop the owner channel's publication of `main` until a `hold`
  (`## Deployment` → 6.4). Rejected: B, a refusal that advises the copy (a code change for a state gone by the time it
  ships, YAGNI); C, R-066's plain restore for both states (it drops prose that no commit holds, the text 6.4 exists to
  print). (3) **Stage 6's settled points stand**, none overturned, as D-197 had them for stage 5: the 142 points the
  sessions settled in 27 tickets (`evidence/gate-5.6-inventory.md` → section 1), the night lists of 2026-12-03/04
  among them (R-062 Decisions 8–9, R-140 2–3, R-141 1–2 with D-211 and A-097, R-142 2–3); the 21 night defaults, the
  18 that waited for Adrian among them (R-152 Decisions 7–8; R-154 2; R-160 5, 6, 8, 10 (2), 11; R-161 4; R-162 8 (2),
  8 (3), 9; R-157 (6); R-066 (6)–(8); R-164 (6); R-165 (5)); D-225, D-226, D-229 and D-230 (1)–(5); and the stage's
  codes and texts of D-230 (4) as written, the final words and help staying R-085's, R-156 Open point 1's "your files
  and the index are kept" (untrue after `reset --hard` or a rebase) among them. The gate before the tag: `node
  adrian-rebuild/tools/gate.mjs` at `bd107a87` exit 0, 3130/3130 and tools 773/773 in 860 s. Check: `git rev-parse
  'a0.6.0^{commit}'`.
- 2026-12-06 D-232 (settled by `limen-rebuild-85` under D-183, from a read-only draft of a0.6.0's seat steps checked
  against the code; Adrian may overturn any part; amends `## Deployment` → After stage 6): (1) 6.0's routes file holds
  `coordinator`, `worker` and `reviewer` alone: R-165 cut `keeper`, `researcher`, `judge` and `quality` belong to
  modules that are off, and `limen init` writes those three (`src/project/setup.ts`, `PROPOSED_ROUTES`); the
  coordinator keeps the route of root's file at a0.5.3 (`pi-claude`, `claude-opus-5-5`, `xhigh`), worker and reviewer
  take init's values. (2) **`gateCommand` moves into 6.0's commit**: without it every run of a ticketed job records
  `AC-gate` not run and is `not run` (`docs/setup.md` → Limits file), and a review spawn then refuses with
  `CRITERIA_NOT_RUN` (`src/job/criteria.ts`, `requirePassedRun`), so no review would start in synchronizer and ledger
  until a second `land-owner`; each coordinator proposes its project's own full check from the project's files, which
  Adrian reads in `git show` before his `land-owner`; limen-scratch takes `true`, as the plant does (R-159 Decision 13).
  (3) Order: 6.2 and 6.4 are one `limen migrate` run (`src/job/migration.ts`), 6.4's status check before it; the
  coordinators start after it, since every board writer refuses an old board (`BOARD_NOT_GENERATED`,
  `src/spec/lanes.ts`) and the context message is fixed for a session; 6.3 follows 6.5's job, since a review spawn needs
  the reviewed job's passed run. (4) 6.1: init's `created` lines in a new empty `git init` folder, removed after it,
  the sweep dropping its registry entry; no GitHub poller's `r--` on the registry while 5.17 is not done; root moves
  `/etc/limen/coordinator-route.json` into root's snapshot folder rather than deleting it, since 0.7's rollback to a0.5.3
  reads it. (5) Risk at 6.2, guessed from the code: a ticket the migration cannot convert stops the run, and its fix by
  a ticket command meets the old board's refusal; a dry run that names one stops the window, and the session opens a
  finding. The paste-ready steps hold seat details, so they stay untracked (gate 2 §0.5):
  `adrian-rebuild/.night/seat-a0.6.0-runbook.md`. Check: `## Deployment` → 6.0, 6.1.
- 2026-12-06 D-233 (settled by `limen-rebuild-85` under D-183 at a0.6.0's seat window, as D-202 opened R-143 and
  a0.5.1; Adrian, about 23:10: "robimy dzisiaj do końca etapu 6 wszystko, reszta zgodnie z rekomendacjami", to the
  question how the window goes on after step 6.3 failed): step 6.5 passed in the scratch project (the worker `done` in
  30 s, its criteria 3 of 3, the process a `Check` detached gone with the run's scope); step 6.3 failed: every review
  a session spawns fails at launch, the hook on `main` refusing its detached worktree (finding A-101, high). (1) A fix
  ticket R-170 (M, `delegated`) in stage 6 and a PATCH a0.6.1 with it alone, tagged once its gate and review pass
  (Adrian's words above stand for the tag) and deployed in the same window by step 6.8, before 6.3 runs again. (2)
  6.6 and 6.7 go on tonight on a0.6.0 while R-170 is made (option 2 of the question): no review is needed for them,
  and 6.7's block `guard` reads the hook's detach case, which R-170 changes, so a `FAIL` of that line on a0.6.0 is
  A-101's, not a new finding. (3) The scratch coordinator's Q-001 is answered: no bypass of the guard
  (`env -u LIMEN_SESSION`), the review of F007 again after a0.6.1. (4) The failed review record's "git is not on
  PATH" gets its own finding once Adrian pastes the record. (5) Seen at the window: the seat's check-run wake (5.22)
  told synchronizer's coordinator that GitHub's checks failed on the published board commit (`npm audit`, two new
  advisories in development tools); the project's own fix ticket is the coordinator's and Adrian's. Rejected: (1) stop
  the window tonight (Adrian chose to finish); (3) the bypass (a review outside the guarded path, which the fix must
  prove anyway). Check: `## Tickets` row R-170; `## Deployment` → 6.8.
- 2026-12-07 D-234 (settled by `limen-rebuild-86` under D-183 at a0.6.1's seat window, the night of 2026-12-06/07,
  Adrian at the terminal; his own words only where quoted): stage 6's seat window is through. (1) Step 6.8: a0.6.1
  (`fa6d7832b2ac004405969b0a4c013d2252022ecb`) deployed after 0.1's snapshot, blocks `deploy` 12/0/1 and `before`
  7/0/1; `limen migrate` in the three projects printed `hook on main: replaced .git/hooks/reference-transaction`, no
  ticket or board change, exit 0; the coordinators started from login shells; step 6.3 passed: the scratch
  coordinator spawned the review of F007's worker branch (`2026-12-06-f007-step-6-5-note-file-review-1-82aa27fa`, 31 s,
  exit 0), `limen show` held `Verdict: PASS 2e714d6477e9`, one answer per `Judgment` criterion (AC-3, AC-tests) and
  `Findings: 0 blocking, 0 notes`, `--result` began `PASS 2e714d6…`; on Adrian's `land` the land commit `45073dd`
  passed the hook. Block `coordinator` during the window 55/9/17, and 48/16/17 while the worker of 5.11 ran, whose
  running-job lines (5.9, 5.19's engine match, 5.20's job scope) passed; every other `FAIL` belongs to the a0.5.0 test
  hooks no longer set, to the coordinators quit on purpose, to a job session with no `crontab -e` try, or to 5.14,
  whose `FAIL` is the tool's: it takes the newest job with a non-empty `steer/delivered/`, and F004's, whose session
  holds the `Coordinator correction:` it passed on at a0.5.3, is empty now, so it reads a November job from before the
  prefix; a `Tools:` commit (D-196 (2)) makes it find the job by its log's `steered:` line. (2) Step 6.7: the hand
  commit and the amend refused, the detach of `HEAD~1` and the return to `main` let through, the ticket commit of F008
  (`8cb44b4`) let through; block `guard` 9/0/1. (3) Step 5.11: the worker
  `2026-12-06-reboot-5-11-note-after-a-3-minut-c4b02795` ended `done` while no coordinator ran, then the reboot;
  Herdr restored the tabs as plain shells, not Pi; block `reboot` 9/5/1: the registrations of the new boot, the
  context message before the wake in the scratch coordinator's session and the units pass; two `FAIL`s are the tool's
  (synchronizer and ledger had no job end, so no wake was owed; the same `Tools:` commit limits the line to a project
  whose newest job ended while no coordinator ran) and three wait for the first daily prune since the deployment
  (5.0), so the block runs again after it. The worker landed as `de8cfd8` on Adrian's word. (4) The spawn of 5.11 was
  first refused by `MAX_OPEN_DECISIONS` (the scratch coordinator's Q-001 and Q-002, both settled in fact); on Adrian's
  consent the coordinator closed both with quotes from `main` (F007's verdict line and its outcome's "Landed").
  (5) Findings A-102 (low), A-103 (high), A-104 (medium), A-105 (low), A-106 (medium) and A-107 (low), each `fix` with a
  ticket in stage 7: R-171–R-176; R-172 (A-103) goes first with R-169, then R-175, R-173, R-171, R-174 and R-176;
  R-172, R-173, R-175 and R-176 have seat steps 7.6–7.9. (6) Read on the seat: after the reboot only the proxy listens
  on loopback, so block `egress`'s LOOK of two listeners was a passing process; whether Moshi still rings stays open
  (Adrian could not tell; the ntfy lines he saw are Limen's alerts). (7) M-01 at `a0.6.1` equals `a0.6.0`'s
  (`evidence/context-size-a0.6.1.md`); M-10 in `evidence/gate-time-a0.6.1.md`. Rejected: (4) raising `maxOpenDecisions`
  through `land-owner` (an owner setting changed for two stale questions, which stay); the 5.11 worker left or
  abandoned (Adrian chose land). Check: `audit.md` A-102–A-107; `## Tickets` rows R-171–R-176; `## Deployment`
  7.6–7.9.
- 2026-12-07 D-235 (settled by `limen-rebuild-88` under D-183, a ticket split, Adrian's to overturn): R-069's scope,
  grown by the notes of R-051, R-063, R-064, R-065, R-068, R-134, R-135, R-153, R-159 and R-162
  (`evidence/inventories/R-069.md`), held five behaviours across a dozen modules, so it is split into three M tickets
  of stage 7, as D-220 (5) keeps splitting L tickets: (1) R-069 "Review rounds per ticket and their limit": a ticket's
  rounds counted by its code from live and archived records (A-015 L2), the limit `review-rounds` with an owner key
  (L1, default 3), the refusal of a review, a repair and a continue of the ticket past it, a quota resume passing (L3's
  first half), each job's round in its record, the wake's header and `limen show`, and the manual's round rule; (2)
  R-177 "A re-review keeps its candidate and criteria, and a `met` outside a scope carries over": a continued reviewer
  carries its parent's candidate and recorded criteria (R-064 Decision 12 (7)), the criteria line with them, and T-06's
  carry-over (R-063 Decision 8, R-064 Decision 3) with the AC-tests scope; (3) R-178 "`limen escalate` and the owner's
  resolution": T-05 3a's question of kind `escalation` with four checked parts, `limen answer` refusing it, `limen
  status` and the bell, and the owner channel's one more round and `abandon`, applied by a sweep step (L3's second
  half). R-067 and R-138 depend on R-069; R-071 on R-069 and R-177; R-178 on R-069 and R-068. Check: `## Tickets` rows
  R-069, R-071, R-177 and R-178; `evidence/inventories/R-069.md`.
- 2026-12-07 D-236 (settled by `limen-rebuild-88` under D-183, ticket scope and order, Adrian's to overturn): from a
  read-only inventory at `d025ad43` (`evidence/inventories/R-070.md`), R-070 keeps one behaviour, "Limen files a
  review's verdict on `main`" (A-035: `review-<round>.md` with a header and the reviewer's final message, one
  `spec/`-only commit of a new mover with its coverage entry, the record's `filed`, a first try after the end and a
  sweep retry, the manual's and `templates/reviewer.md`'s filing sentences out), and its two other parts move: (1) the
  prior-findings path in a repair's and a re-review's task goes to R-067, whose task built by code already holds it
  (T-07, A-073), so R-067 depends on R-070; (2) the filing of `report-<n>.md` and `judgment.md` (A-046's fix) goes to
  R-078, which changes where a researcher's result comes from (B2c), while research stays off by default (G1.11). A
  reviewer's record is never retired at HEAD (no `landed` or `abandoned` marker), so A-035's "retire waits for
  `filed`" holds by construction. Check: `## Tickets` rows R-067, R-070 and R-078; `evidence/inventories/R-070.md`.
- 2026-12-07 D-237 (settled by `limen-rebuild-89` under D-183, a ticket split, Adrian's to overturn): from a read-only
  inventory at `f5afe663` (`evidence/inventories/R-072.md`), R-072's scope holds four behaviours across a dozen modules,
  so it is split into three tickets of stage 7, as D-220 (5) keeps splitting L tickets: (1) R-072 (now M) "`limen
  decide`: owner decisions with a checked quote, a scope and a lifetime": the one owner-message function of A-034's
  revision 4 and T-16 (a Pi entry of role `user`), used by the wake hook, the transcript reader of `limen stats` and
  the check; `limen decide --quote … "<decision>" --scope … --until …` for the registered coordinator, the quote
  checked against the owner messages of its current session, immutable entries with supersede and revoke, the active
  ones in `limen status`; seat step 7.3; (2) R-179 (M) "Active owner decisions reach the coordinator each run and a
  ticket's jobs": the list as a `limen-*` custom message of `before_agent_start` (D-120), expiry by date and by the
  ticket's close, the ticket's entries for its jobs, and the handoff reminder's item on the owner's decisions out (the
  note of `## Tickets` that D-180 gave R-072, now R-179's; seat step 7.10); (3) R-180 (S) "`limen decide --answers
  Q-NNN` records the owner's answer to a question" (T-05 (3)), after R-178, so its refusal of an `escalation`
  question comes with it (T-05 3a). R-073 depends on R-072 and R-180, so its question blocks see both kinds of
  answer. The inventory's "Not settled" points are the tickets' own, weighed in each `ticket.md` under D-183 and
  D-186. Check: `## Tickets` rows R-072, R-073, R-179 and
  R-180; `evidence/inventories/R-072.md`.
- 2026-12-07 D-238 (settled by `limen-rebuild-90` under D-183, a ticket split, Adrian's to overturn): from a read-only
  inventory at `f6e7450e` (`evidence/inventories/R-067.md`), R-067's scope holds four behaviours, each S or M (the
  label, the spawn by ticket number, the task's template and the findings path of a repair and a re-review), so it is
  split into four tickets of stage 7, as D-220 (5) keeps splitting L tickets (D-235–D-237 the pattern): (1) R-067 (M)
  "The job label is built by code" (T-24): one builder from the record and the ticket's title, `<title> · <role>
  r<round> · FNNN` within 40 characters, the title cut at a word with "…", the round always (R-069 Decision (2): a
  first worker is r1), a form for a job with no ticket; `--label` refused on `spawn` and `continue` with exit 2 and a
  `next`; Herdr's ` · running` tail outside the label; `shortLabel` and the hand-written ticket-number patterns
  through `src/spec/ticket-number.ts`; `limen status --ticket FNNN` by the record's `ticket`; the whole "## Tabs"
  section out of the manual (T-24: "The 'Jobs and Herdr' section leaves the coordinator manual"; `manual.md`'s mark
  covers the section), with a test that a coordinator's tab keeps the project's name; seat step 7.4. The inventory's
  two "(owner)" points are settled by T-24 itself, so neither goes to Adrian. (2) R-181 (M) "A ticket's job is spawned
  by its number": `limen spawn <role> <FNNN>` (the stage 7 table), a `planned/` ticket moved by the ticket-move
  operation, exactly one ticket for a worker and a repair (A-073, R-063 Decision 4), free task text refused for the
  ticket roles, and the record's `ticket` read where the task's `Ticket:` pointer is read now (R-068's check, the job
  cue). (3) R-182 (M, after R-181) "Limen builds a job's task from its ticket" (T-07): the fixed template from the
  base commit's Outcome, Scope and Out of scope, the record's criteria verbatim with A-044's sentence and a survey's
  variant (D-224 (2)), R-064 Decision 9's block, `--seam` checked at the base commit, `--note` within 120 words, and
  T-07's golden test (A-051); T-07's owner decisions for the ticket are R-179's, which D-237 (2) gives the ticket's
  entries for its jobs. (4) R-183 (S, after R-182 and R-070) "Repair and re-review tasks name the filed findings"
  (A-035, D-236 (1)): the path from the filed review's record, A-073's check of a path that only `main` holds, and the
  manual's step 6 and the role texts that name the path by hand. The notes in done tickets that name R-067 go by
  their part: the label's round (R-069 Decision (2)) and "## Tabs" (R-050 Decision 13, R-114, R-160) stay R-067's;
  `Ticket:` required and the `planned/` move (R-063 Decision 4, R-065, R-068) are R-181's; the criteria in the task
  and the survey's sentence (R-042, R-064 Decision 9, R-157, D-224 (2)) and the "## Tasks" list are R-182's; the
  prior-findings path (R-070) is R-183's. R-067's commit turns `templates/manual.md`'s two `removed by R-067 (T-07)`
  marks into `removed by R-182 (T-07)`, since T-07 is R-182's rule. The inventory's "Not settled" points are the
  tickets' own, weighed in each `ticket.md` under D-183 and D-186. Check: `## Tickets` rows R-067, R-181, R-182 and
  R-183; `evidence/inventories/R-067.md`.
- 2026-12-07 D-239 (settled by `limen-rebuild-90` under D-183, ticket order, Adrian's to overturn): R-074 depends on
  R-180. T-05 (4) opens the ticket "record decision Q-NNN in `docs/`" "After Adrian's answer", and the owner's answer
  to a question is `limen decide --answers Q-NNN` (T-05 (3)), which D-237 (3) made R-180's; `limen answer` is the
  coordinator's answer from sources, whose quote already stands in a file on `main` (T-05 (2)), so a ticket that
  records it again would spend a job on what the sources hold. R-074 reads the answer's record that R-180 writes (R-072's
  inventory: "the ticket opened after an answer reads the answer's record"), and
  the protocol takes R-075 first. Check: `## Tickets` row R-074.
- 2026-12-07 D-240 (Adrian: "przyjmujemy", option A, to `limen-rebuild-90`'s question; D-035 and D-089 the
  precedent): `compare --git` voided the fresh implementer's run that fixed R-075's failed gate (D-220 (4)) only
  because the main session had added the gate's output to R-075's `ticket.md` → Decisions, a reserved path, after the
  snapshot and without a new one; HEAD, the refs, the index, git's config and hooks were unchanged, the file less its
  last 8 lines hashes to the snapshot's `78b1bc4c…`, and those 8 lines are the main session's entry byte for byte.
  Adrian accepted the run; the main session takes a new `snapshot --git` and runs `compare --git` again, which must
  exit 0. Rule, D-035's widened: before it starts a fresh implementer after it changed a reserved path (a failed
  gate's output, a review's findings to fix), the main session takes a new `snapshot --git` with the same `--out`.
  Check: none (protocol).
- 2026-12-07 D-241 (settled by `limen-rebuild-91` under D-183, ticket order and size, Adrian's to overturn): R-076
  depends on R-178 and R-180 and is M. T-40 counts owner touchpoints by kind (decision, request, escalation) and T-05
  (6) questions answered from sources apart from those the owner answered, with the time to an answer; the kind
  `escalation` is R-178's (`limen escalate`) and the owner's answer `limen decide --answers Q-NNN` is R-180's
  (D-237 (3)), so before them `limen stats` could count neither, and each would change the same table again. Its
  scope also holds the four notes of `## Tickets` (R-072 note 5, R-098 OP 6, R-159 point 34, R-152 OP 6) and M-06's
  two missing lead-time parts (checks, waiting for the owner), past an S. The protocol takes R-145 next. Check:
  `## Tickets` row R-076.
- 2026-12-07 D-242 (settled by `limen-rebuild-92` under D-183, how decided fixes are built, Adrian's to overturn; for
  the night of 2026-12-07 to 08, D-054 (1)): what the tickets after R-178 and R-181 need, so a night run writes their
  `ticket.md` with no question (the "Not settled" points of `evidence/inventories/R-072.md` and `R-067.md` that Next 3
  of `limen-rebuild-91` names). (1) R-180: `limen decide --answers Q-NNN --quote "<the owner's words>" "<decision>"`
  records a decision entry in `.limen/decisions/` with `answers: "Q-NNN"`, under R-072's quote check, and closes the
  question with an answer of its own shape, `{ decision: "D-NNN", quote, at }`, beside R-068's `{ source, quote,
  commit, at }`, the readers telling them apart by `decision`, so the record says who answered (R-072's point 13); its
  scope defaults to `ticket:<the question's ticket>` and its `--until` to `ticket-done`, either given to widen, and a
  question with no ticket needs `--scope` (exit 1 without it); it refuses a closed question (`QUESTION_CLOSED`) and an
  `escalation` with exit 1 and the owner channel's `round <project> Q-NNN` and `abandon <project> Q-NNN` in `next` (T-05
  3a, R-178 Decision (2)); after the record its `next` is the continue of the asking job, as `answerNext` gives after
  `limen answer` (T-05 (3)). (2) R-182: the task's sections in T-07's order, each heading literal: `Ticket` (the path),
  `Outcome`, `Scope` and `Out of scope` from the base commit, `Criteria` (the record's, verbatim, then A-044's sentence
  for the kinds present, "Limen will run the Checks" and "the reviewer will judge the Judgments", and for a survey "the
  coordinator reads the notes" in place of the reviewer's part, D-224 (2)), `Seam` (one `--seam <path>`, checked at the
  base commit, exit 1 when it is absent there) and `Lead from the coordinator (a lead, not a fact)` (R-181's `--note`,
  R-181 Decision (5)); no empty section, so the owner's decisions are a section R-179 adds (D-237 (2)), not an empty
  slot (R-067's point 14); `limen continue` keeps the coordinator's instruction, with no template (point 8); the
  write-once label keeps the title at the spawn (point 9); T-07's golden test (A-051). (3) R-183: the prior findings of
  a repair (a worker spawn that takes over the reviewed branch, R-181 Decision (2)) and of a re-review are the
  `filing.path` of the ticket's newest reviewer record with a verdict whose candidate is on that branch; a filing that
  is not `filed` refuses the spawn (exit 1, `next` the step that files it, R-070); the task names it `main:<path>`, and
  A-073's check is that the path exists at `main`'s HEAD, where `git show main:<path>` reads it (points 15 and 16); a
  `limen continue` of the ticket's writing job after a filed FAIL gets the same line before the coordinator's
  instruction (T-05 3a: "with the reviewer's findings as its brief"). (4) R-074: right after R-180's record, `limen
  decide --answers` opens, through the operation of `limen ticket new` (a Limen commit on `main`), a `planned/` ticket
  "Record decision Q-NNN in docs/" with its criteria written up front, `Judgment`: `docs/` describes the decision, and
  `Check`: the decision register `docs/decisions.md` names Q-NNN (T-05 (4)); a failure of that commit leaves the
  decision recorded and names the call that opens the ticket in `next`; `limen answer` opens none (D-239). (5) R-076:
  `limen-rebuild-90`'s readings: an owner touchpoint is a question to the owner, counted per ticket by kind
  (`decision`, `request`, `escalation`) and by cause, which is its asker (a job's role, or `coordinator`) and for an
  `escalation` the round limit; a question is answered from sources (`limen answer`), by the owner (`decide
  --answers`, R-180's shape) or open; the time to an answer is the answer's `at` less `asked`; a coordinator's question
  belongs to the ticket `ask --ticket` names (R-145). Check: the `ticket.md` of R-180, R-182, R-183, R-074 and R-076
  quote this entry.
- 2026-12-07 D-243 (settled by `limen-rebuild-92` under D-183, a ticket split and how decided fixes are built,
  Adrian's to overturn): from a read-only inventory at `d982cc3a` (`evidence/inventories/R-071.md`), R-071's scope,
  grown by twelve notes of `## Tickets` and A-032, holds six behaviours across land, the record, the wakes, the stop and
  the plant, so it is split into six tickets of stage 7, as D-220 (5) keeps splitting L tickets (D-235–D-238 the
  pattern; the inventory's eight parts taken as six): (1) R-184 (S) "A landable job in the test plant": a helper of
  `test/plant.ts` that writes a passed run and a PASS reviewer at a job's tip, and the land tests moved onto it, with no
  change of behaviour; (2) R-071 (M) "`limen land` passes only on code-checked conditions", after R-184: one module of
  land's conditions over the records (T-25), read by land's validate, with the readings below; (3) R-185 (M) "Land asks
  nothing and states its condition", after R-071: the terminal question and `--yes` cut (`--yes` exits 2 with the same
  land in `next`, T-18; `LAND_CANCELLED` and land's `BOARD_NOT_GENERATED` gone; a test seam in place of `ask`), T-19's
  summary "merge a finished job; refuses until its conditions hold", the wake's header, the toast, the Herdr
  notification (`DONE_WORDS`) and `limen show` stating R-071's computed condition, "conditions met" or "blocked:
  <reason>" (A-012), the closed ticket's `outcome.md` lines `Checks:`, `Verdict:` and `Rounds:` (A-070,
  `src/spec/ticket-outcome.ts`), and the manual's Default loop steps 5–6 and the passages marked `removed by R-071`, with
  the Recovery bullet (the note of gate 5.6); (4) R-186 (M) "`limen stop --done` declares a job done": A-032 whole;
  (5) R-187 (M) "Land's merge moves the target by compare-and-swap": the merge built in a temporary index and moved by
  the one mover of `main` (`src/project/main-move.ts`, as the owner step's merge), `closeFailure` saying only the close
  wrote nothing, a closing commit that writes only the board after a land that closes nothing, and the ticket commands
  refused inside a job; (6) R-188 (S) "A project's gate runs only root's tools", with a seat step that installs them
  (the note seen on the seat at a0.6.1). Readings of the inventory's "Not settled" points, none turning on what only
  Adrian knows or values: (1) the clean tree is the target checkout, as today, since land merges the held tip, never the
  worktree's files; (2) the verdict that counts is the newest reviewer record on the branch by `startOrder` (A-013's
  Direction), and a newest review with no verdict refuses (V1); (3) a commit after the PASS whose change against the
  PASS's candidate touches only `spec/` needs no new review, by D-152 (Adrian's) and A-013 V2, while the run at the new
  tip must pass (A-031 (7)); (4) every Judgment ID of the landed job's recorded criteria has `met` in the PASS's answers,
  asked or carried (T-06), compared by ID; (5) a run `not run` whose only reason is "AC-gate not run: the change touches
  only spec/" and whose other results passed counts as passed for land (D-224 (3)), with the runner's meaning unchanged;
  (6) land reads neither the round count nor escalations: spawn and continue enforce the limit where a round starts
  (T-10), so no PASS past it exists, and a job that meets every condition lands, which is what A-012 asks (T-40); R-178
  treats an escalation of a ticket that left `planned/` and `active/` as no longer open; (7) a job with no recorded
  ticket, those before a0.6.0 among them, lands on a PASS at its tip and, if its record holds runs, a passed run at it
  (A-013 V2 and V3 hold for it, and no run can exist for it), and closes no ticket (`limen ticket done` closes one);
  (8) the run read is the newest writing record's on the branch, as `requirePassedRun` reads it, and must be at the held
  tip; (9) the condition a wake states is the records' (verdict, run, Judgments, the spec-only exception), since the
  hook reads synchronously and land's git checks run at land; (10) a stop reason starting `done:` exits 2 with
  `--done` in `next` (T-18, T-01: loud), so the prefix changes no state; (11) the stop request carries the declared
  done as data, never as a text prefix (R-186's form); (12) the compare-and-swap reuses the temporary index merge and
  the mover of `main` the owner step uses, with no new git version; (13) `limen ticket start`, `drop` and `commit` refuse
  inside a job's scope, as the sweep does (`SWEEP_IN_JOB`), since only Limen's commands on `main` write the board
  (T-23); (14) a land that closes nothing writes the board by its own closing commit when the merge changed it (A-021);
  (15) the gate's tools are root's (stage 5's "only root-owned code for agents", R-142), and R-188 names the seat step;
  (16) the outcome lines are R-185's. Land's tickets come from the record's `ticket` (the note of R-067), with a test
  that a title naming another ticket closes only the job's own. R-071 keeps its row's dependencies and
  adds R-184; R-185 depends on R-071; R-186, R-187 and R-188 on none of them; seat step 7.5 needs R-071 and
  R-185. Check: `## Tickets` rows R-071 and R-184–R-188; `evidence/inventories/R-071.md`.
- 2026-12-08 D-244 (Adrian, to `limen-rebuild-94`, about 09:55: "wszystko zgodnie z rekomendacjami", to R-073's
  variants sheet by D-054 (3), drawn from a read-only inventory at `f44bf694`, `evidence/inventories/R-073.md` → §2.1;
  the split and the technical points settled by the session under D-183 and shown with the sheet, Adrian's to
  overturn; amends D-220 (5) and D-224 (5)'s trial ticket): (0) **Split** (the inventory's §6: about 16 source files,
  separable parts, as D-210 and D-235–D-243 split L tickets): R-073 (M, `pair`) "The footer and `limen status` share
  one renderer; question blocks are chat entries": the renderer's owner parts (Done, In progress, Waiting for you, the
  publication of `main`), the head of `limen status` from it, the footer and the question blocks as chat entries
  (`registerEntryRenderer` in the Pi adapter with its contract, appended on `agent_end`), the output of `limen ask` and
  `limen escalate`, the owner register's closing overview cut, "status line" for Pi's bar, seat step 7.2; R-189 (M,
  `pair`, after R-073, so `pair` by D-011 as R-165 and R-166 were): every line of `limen status` and `limen board`
  within 100 characters with a width test, the abandoned job, the project root in a worktree for every line, the board's
  and the wake's job lines by the record's ticket; R-190 (S, `delegated`, `night`, independent): `limen show`'s queue
  wait and time limit, `limen seat queue`'s thresholds, the byte count of a result that is not valid UTF-8, the
  `notify/herdr-prompt` read dropped; R-191 (S, `pair`, after R-073): the board digest from the renderer's ticket part
  (T-37 (3)). Each `pair` ticket's `Run` becomes `night` once its `ticket.md` → `## Decisions` holds these answers
  (D-054 (3)). The notes of `## Tickets` that name R-073 go to the part that builds what they name. D-220 (5)'s trial of
  a cap on the implementer's context moves to R-077, the next L ticket kept whole. (1)–(15) **Choices** (option (a) or
  (b) as the inventory's §2.1 renders it on the real fragment): 1 (b), each label on its own line with its items
  indented below; 2 (a), `<title> (FNNN): landed|done|dropped` with the `outcome.md` path on the next line, drops
  counted; 3 (a), the publication of `main` on the Done label line, `Done (published <sha12>, local main has <n> more
  commits):`; 4 (a), the three labels always, `nothing` when a part is empty; 5 (b), an In progress item `FNNN <role> ·
  running <time> · <activity>` (queued: `· queued <time>, <n> ahead`), with today's detail kept in `limen status`'s own
  part; 6 (a), `limen status` opens with the footer's render (Done over the `status-days` window), then its own parts;
  7 (b), `limen ask` and `limen escalate` print one line to the coordinator, `Question Q-NNN is recorded; the owner sees
  its block after your reply, so do not write it again.`; 8 (b), a worker's question becomes a block entry when its
  wake's run ends, and an answered question becomes its block with the answer line; 9 (a), "footer" is the chat entry and
  Pi's bar is the "status line"; 10 (a), long lines of `limen status` and `limen board` wrap, the rest 4 spaces deeper,
  a decision's text keeps its cut with "…"; 11 (a), an abandoned job leaves Candidates and its Abandoned work line gains
  the label; 12 (a), the digest holds Now and Next from the renderer's ticket part, no job state; 13 (a), the new lines
  of `limen show` and `limen seat queue` in the name–value form (`queue-wait 4m 12s`, `time-limit 3h`, `start gate
  open: …; settle 30s; diagnose after 30m, fail after 2h`); 14 (a), a question's waiting line names its ticket,
  `(Q-NNN, FNNN)`; 15 (a), `Project <root>` and "an idle project" in the lines R-073 writes. (16) **Technical points**
  (settled under D-183 from the inventory's §7 recommendations): the footer reads only records, Git and the copy link,
  never the status probes of Herdr or systemd (3); appended after a coordinator run ends, in every coordinator session
  (4); the Done window starts at the owner's last message, else at the session's start (5), timed by the closing
  commit's time for `ticket done` and a drop and by `landed.at` for a land (6); publication is `copiedCommit` against
  local `main`, a block of publication staying the alerts' (7); a block entry wraps to 100, `limen show` keeps the block
  (8); a failed `appendEntry` is reported, never dropped (17); the owner register's cut updates the golden only (18);
  step 7.2 also asks for one screenshot of a footer and a block entry (19); `## Engine facts` gains the entry renderer
  as E-24 from the vendored Pi 1.5.1 (2). Check: `## Tickets` rows R-073 and R-189–R-191; each ticket's `## Decisions`.
- 2026-12-08 D-245 (Adrian, to `limen-rebuild-96`, about 21:00: "zgodnie z rekomendacją, do 8:00", to the two
  questions of the evening): (1) the night of 2026-12-08 to 09 runs R-187, R-188 and R-190 until 08:00 (D-011, D-054
  (1)); R-189 and R-191 get their `ticket.md` by day. (2) R-188's seat step 7.11, option (a): root installs Node 26 in
  place of 24 at `/usr/bin/node` and `/usr/local/bin/node`, with its npm, as phase 4 of `docs/seat/agent-setup.md`
  installs 24, so one Node of root's runs Limen, Pi and every project's toolchain, and the agents' `~/.local/node` runs
  no gate; then Adrian's `land-owner` drops the `~/.local/node` prefix from synchronizer's `gateCommand`. Rejected:
  (b) root stays on 24 and synchronizer accepts Node 24 in its `engines` (a project ticket, and two Nodes on the
  seat). The `## System requirements` row of Node says root 26 from step 7.11. Check: R-188 → `## Decisions`;
  `## Deployment` 7.11.
- 2026-12-09 D-246 (Adrian, to `limen-rebuild-97`, about 11:35, to gate 5.7's two decisions: "1. Najpierw wdrożenie,
  potem etap 8, niekrytyczne problemy z wdrożenia można w ostateczności dodać też do etapu 8 przed jego uruchomieniem
  2. Zbiorczo"; amends D-160 (1) for this gate): (1) gate 5.7: the deployment of `a0.7.0`
  (`1529ed95fedbbabd87f944523a0c981b856aa0a2`; seat steps 7.0–7.11 by the session's paste-ready runbook) comes first,
  and stage 8 starts only after it; a problem the deployment finds that blocks Limen on the seat is a fix ticket of
  stage 7 with a PATCH tag (`## Stages` → Closing a stage), and a non-critical one may, as a last resort, become a
  ticket of stage 8, added before stage 8 starts; the tag `a0.7.0` stands. (2) The 124 points settled by the sessions
  under D-183 in stage 7's tickets and its 33 night defaults (`evidence/gate-5.7-inventory.md`, sections 1 and 2) are
  confirmed in bulk, as D-231 (3) did for stage 6. Check: `## State`; stage 8's first ticket after the deployment's
  record.
- 2026-12-09 D-247 (Adrian, to `limen-rebuild-98`, about 14:25, to the question where the problems of a0.7.0's
  deployment go: "zgodnie z rekomendacją, ale wiedz, że żaden projekt na seacie nie idzie, bo prace ruszą dopiero po
  wdrożeniu a1.0.0"; applies D-246 (1)): (1) none of the problems blocks Limen on the seat, so no PATCH a0.7.1: the
  five that need a change of the release are stage 8's first tickets, added before it starts, R-192–R-196 (`## State`
  → the entry of `limen-rebuild-98`; findings A-108–A-110), and seat-check's FAILs of 5.12 and 5.14 are read by the
  session and fixed by `Tools:` commits (D-196 (2)). Rejected: (a) a PATCH a0.7.1 of all five, which costs a seat
  window of its own and delays stage 8's start by about a day; (c) a PATCH of the login warning alone, a window for one
  small ticket. (2) D-113 holds, and Adrian dates it: the projects stay paused on the seat until a1.0.0 is deployed;
  the coordinators run only for deployment windows (`limen-rebuild-98` had wrongly told him at 7.7 that the projects
  could resume work, against D-113). So the checks of a0.7.0 that wait for a project's own work move to a0.8.0's window:
  7.11's run of synchronizer's gate on root's Node (by the agents' account in a temporary clone of its `main`, with
  no job), 7.4's tab names, and 7.10's expiry of D-001 (`--until 2026-12-09`), read with `limen status` in
  limen-scratch. Check: `## Tickets` rows R-192–R-196; `## Deployment` → After stage 8, step 8.0.
- 2026-12-09 D-248 (settled by `limen-rebuild-99` under D-183 and D-186, Adrian's to overturn; applies D-246 (1) to a
  problem of a0.7.0's deployment found after stage 8 started): R-193's implementer found from the code that the
  GitHub doorbell's root setup and its doctor refuse root's Node as the seat holds it since step 7.11, a link into the
  26 tree, and the doctor wants major 24 (A-111, medium). No project on the seat uses the doorbell while D-113 keeps
  them paused, so it blocks nothing and is no PATCH: it is stage 8's ticket R-197 (S, `delegated`, night), which also
  sets the doorbell's docs that name Node 24 or the copied binary (`docs/seat/README.md` → GitHub doorbell,
  `docs/remote.md`; R-193 Open point 3). Rejected: leaving it in R-193, a docs ticket whose criteria keep the code
  unchanged. Check: `## Tickets` row R-197; `audit.md` → A-111.
- 2026-12-09 D-249 (settled by `limen-rebuild-101` under D-183, a ticket split and two tickets' scope, Adrian's to
  overturn): (1) From R-078's read-only inventory (`evidence/inventories/R-078.md`, at `154e9d4b`), which finds only
  its R-183 OP 1 part clean for a night: that part becomes R-198 "`limen file-review` tries a `not filed` filing again,
  and FINDINGS_NOT_FILED names that try" (S, `delegated`, `night`, stage 8, no dependency left); R-078 keeps the rest
  and its `removed by R-078` markers, `planned`, and its split and taste choices (the inventory's §4 (a) and §7) go to
  Adrian as a variants sheet by day (D-054 (3), D-220 (5)). (2) R-080's `ticket.md` → Decisions 1–5: the map keeps its
  own front-matter grammar (another format, T-25 (1)), so R-080's `Mig.` is `—`; `--dir` keeps R-044 Decision 17; the
  open-question pins take kind `request`; the Markdown fields are `body` and `project.description`;
  `ticket.no-touches` moves into Picture's `checkTickets`. (3) R-079 is M, not S (its `ticket.md` → Decisions 1–7).
  Check: `## Tickets` rows R-078, R-079, R-080 and R-198; each `ticket.md` → `## Decisions`.
- 2026-12-09 D-250 (Adrian, about 21:10: "zgodnie z rekomendacjami, wyciągnij wniosek z tej sytuacji z hookiem i
  napraw go tak, żeby w przyszłości faktycznie nie obchodzić hooka i faktycznie zastanowić się nad zaletami i wadami
  danej propozycji (zważyć zalety i wady) przed określeniem rekomendacji"): (1) Q-159 (a), Q-160 (a), Q-161 (a): R-079
  `ticket.md` → `## Decisions`; Q-160 (a) starts the quality pass with `limen spawn quality` and a task Limen builds
  (T-18 "One job: `spawn` creates it", T-07), in place of G1.13's `limen quality`. Q-162 (a): the night of 2026-12-09
  to 10 runs R-080, R-198 and R-079, started once R-079 is `ready` (D-024). (2) Every question to Adrian takes the next
  Q-NNN, variants-sheet items included (his "zadaj jeszcze raz te pytania z numeracją Q"); none was numbered from Q-158
  to Q-159. (3) What happened: `limen-rebuild-101` sent R-079's sheet with no `Pełna odpowiedź:` line, so the `Stop`
  hook of D-163 never checked it, and before searching `gate-2-decisions.md` and the principles (D-083); asked again in
  the hook's form, it wrote the weighing line as a formula: a pro and a con rested on an invented convention (that the
  keys of `limits.json` start with a module's name), a pro held for both options, and the option T-18 itself gives was
  missing; weighed for real, Q-160's recommendation changed. The guard proves a form; neither the omission nor the
  substance was in its reach. (4) The fix, settled by the session under D-183 and D-186 after weighing (reliability
  ranks above cost in the rebuild prompt; Adrian's to overturn), a `Tools:` change with its tests and a
  `rebuild-reviewer` review, by day before the next question to Adrian: (a) **no question outside the guard**: the
  `Stop` hook takes a message as holding a decision question when it holds a recommendation (`rekomend`) beside option
  lines, or a `Q-NNN` heading, and blocks one with no `Pełna odpowiedź:` line; the `PreToolUse` push guard takes a push
  that names a decision (`decyzj`, `rekomend`, `pytani`) as one that names a `Q-NN`; (b) **an independent check before
  asking**: each decision sheet is written to a file first, a fresh read-only subagent gets that file and the four
  sources and lists every claim it cannot verify or finds false, every pro or con that holds for every option, and
  every option the sources suggest that the sheet lacks; the session fixes the sheet or says why not, and the hook lets
  a message or push with those `Q-NNN` ids through only when the sheet file and the checker's reply file exist (as
  `review-guard.mjs` proves a review). Weighed: (b) catches both failures of (3), invented claims and missed options,
  by a reader not anchored on the sheet (z. 39), at one subagent run a question, a few a day; a citation required on
  every `Zalety:`/`Wady:` line catches false facts only, not a missed option, and invites ritual citations; prose
  alone already failed (the rule of 2026-11-30, z. 14, z. 21). The hook still proves that the check ran, not that it
  was used (as D-083's). (5) Until (4) lands, the session's memory holds the order: search, options and the missed
  ones, every claim checked, then the recommendation with which pro outweighs which con. Check: R-079 `ticket.md` →
  `## Decisions`; `tools/test-decision-guard.mjs` after (4).
- 2026-12-10 D-251 (settled by `limen-rebuild-102` under D-183 and D-186, R-078's split and choices, each Adrian's to
  overturn; D-249 (1) sent them to him as a variants sheet, and D-186 decides which items of a sheet are asked): the
  sheet went through two independent checks of D-250 (4) (b). The first found its question (a second route for the
  researchers) settled by AU-118, which the sheet had missed; the second found its next question (where research is
  filed) settled by D-183's "file forms and places" and two precedents. So no question reaches Adrian. From
  `evidence/inventories/R-078.md` §4, §7 and §8:
  (1) **Split.** R-199 (M, `delegated`, `night`): code parses a synthesis result and checks each quote in a fetched
  source. R-200 (M, `delegated`, `night`, after R-044): `limen research submit` and the scanner as a pure module.
  R-201 (M, `delegated`, `night`, API systemd, seat 8.2, after R-200): the research account's seat tool, units, engine
  access and results folder, and the run of a queued question. R-202 (M, `delegated`, `night`, after R-059, R-070,
  R-198 and R-199–R-201): Limen files the reports and the judgment, starts the judge after both reports, counts open
  divergences in the wake, refuses `limen spawn researcher|judge`, takes the routes of (2), and sets the judge's 80 %
  steer to "write your judgment now." (D-121: only what is true at its commit). R-078 keeps the prompt texts and the
  synthesis rule's section (S, `pair`, `day-after`, after R-202; its texts by a variants sheet once R-202 is `done`,
  D-054 (3)), so the `removed by R-078` markers keep resolving (`test/templates.test.ts` lines 177-183). R-077 depends on
  R-199 (one parser, T-25), not on R-078 (D-011).
  (2) **Two opinions.** The `researcher` entry of `routes.json` takes one route or a list of two, one per researcher;
  one route runs both, so a file of today's form stays valid (`docs/setup.md:203`). Source: the author's "the board
  may name one model for both opinions or two" (`templates/agents.md:201` at `3b5edd7`), whose content AU-118 keeps at
  gate 2 (`taste.md` lines 165 and 170), moved into the owner's file as A-030 moves every route (T-03). It departs from
  A-030's one route per role, for this role only. Rejected: a second key (T-18), the second researcher on another
  role's route (A-030 gives each role its route), a different brief for the second researcher (T-09).
  (3) **Place and name.** Always `spec/research/<YYYY-MM-DD>-<slug>/`, the slug built by code from the question's words
  (ASCII, lower case, hyphens, cut at a word boundary), as code builds a job's label from a ticket's title (T-24);
  files `report-1.md`, `report-2.md` and `judgment.md` (A-046). The quality module files in `spec/quality/`
  (`templates/quality.md:9`), and the author's only filed research lies in `spec/research/limen-v1-audit/`; a ticket
  names the folder in its text, which its task carries (T-07). An optional `--ticket` is `rejected`.
  Revisit when: research about a ticket is filed without the ticket naming its folder, twice in one project, by a
  review finding or Adrian's note. Departs from the inventory's date and token and its optional `--ticket`.
  (4) **Sources and quotes.** A question names its sources (URLs, or a repository's URL at a revision), and the
  scanner refuses one that names none: the author's researcher stops without one (`templates/researcher.md:7`), now
  in code (z. 14). A claim cites `<source> "<quote>"`: a named URL, a URL under a named URL's prefix, or
  `<repository URL>@<revision>:<path>` of a named repository; one parser reads the reports and the `<evidence>` of the
  judgment's lines (T-35 (3)), with the vocabulary of T-08. After the researcher's engine has ended, code fetches every
  cited source into a folder it creates then, following no symbolic link, and checks each quote there as an exact,
  non-blank substring (A-034's `checkQuote`); any other citation is unsupported. So a page the model published during
  its run, or a file it left in its results folder, never counts as a source. Remaining risk: the content of a named
  source is what the question asked about. Departs from the inventory's 4(a)4 (a path in the results folder) and
  4(b)4 (a fetch during the run, under the account that runs the model).
  (5) **The synthesis rule's place.** A section of `templates/registers/agent.md` that code emits only while groups or
  research is on: one copy when both are on, none when both are off, so T-35 ("lives once, in the agent register") and
  G1.10 both hold.
  (6) **Messages.** The scanner's refusal reaches the coordinator as a project wake of its own kind whose header is a
  fact, then a command, as `hold`'s and `check`'s (Q-161 (a)); the judgment's wake holds the number of open
  divergences in its header (T-35 Check). `limen spawn researcher` exits 2 with a `next` built from its task words,
  `limen research submit "<those words>"` (`NextOf`, `src/old-names.ts` line 31; T-37); `limen spawn judge` exits 2 with a
  null `next`, since Limen starts the judge (§6). The help line of `research submit`: "queue a question whose sources it
  names; Limen files two reports and a judgment in spec/research/" (a usage criterion, T-18 Check).
  (7) **Units.** A spool folder outside every home, written by the agents' account. A scanner service on the research
  account (outside the agents' account, G2 B2c) refuses a request or moves it out of the spool. A separate runner unit
  on the research account runs the engine in a sandbox with no access to the spool, the agents' home or the
  repositories (B2c), writing only its results folder, with an allow-list environment (T1, A-004). Two units, since a
  scope takes no sandbox option (`man systemd.scope`) and a child of the scanner would see the spool. A role without a
  worktree has no A-081 effect check, which compares a worktree, so the unit's write limit is its guarantee. Departs
  from the inventory's 4(b)2 (i), a child in a scope. The judge runs there too: it reads the results and the fetched
  sources and needs no repository.
  (8) **Engine and login.** A `--research <account>` flag of `seat/engine-setup.ts` (T-25); Adrian logs in at step
  8.2. The one provider is the Max subscription (the rebuild prompt), so research spends the shared window.
  (9) **Filing.** `src/job/filing.ts` generalised to researcher and judge results, with one coverage entry for
  `spec/research/<folder>/` (T-25); R-198's retry then serves the reports too.
  (10) **Submit and slots.** Only the registered coordinator submits (gate 2, T-41). A question holds one job slot of
  its project from `research submit` to its judgment's filing, its two researchers and its judge running one after
  another (A-014: "counts every running job in the project, any role"); a submit over the limit refuses and names the
  slot's holder, as a spawn does. With `maxJobs` 1 a question holds the workers back for up to three sessions.
  (11) **Scanner.** Its length limit in the registry of limits (T-10); every form of `SECRET_FORMS`
  (`src/integrations/secret-scan.ts` lines 14-20, a home path, PEM and AWS included) and the OAuth forms in that one module
  (T-25), which revises R-058 Decision 1 and D-184 (6) ("another thing") for the list of forms only; the high-entropy
  rule's values set by fixture tests in R-200, with URLs and hexadecimal ids excluded by form before it.
  (12) **The 5-hour limit.** A-016 as written, on the agents' side: the request's record takes the failure kind and
  the reset time from the runner's result, read as data (the reset time from the engine's result only, A-016 (1));
  `limen resume --quota` puts it back in the spool 5 minutes after the reset (3), reads the shared poller when the
  reset time is unreadable (4, A-047; `usage.json` lies in the agents' `~/.limen`, `seat/usage-poll.ts` line 76, which the
  research account may not read), and after 3 resumes fails it, kind `quota-exhausted`, with the alert (5).
  (13) **Roles.** `researcher` and `judge` stay roles of `src/runtime/roles.ts` (route keys, the 80 % steer, the
  record's role), started only by the runner; old records of either role still read and show, and `limen migrate`
  still counts them (the inventory's §5, with a fixture).
  (14) **Account names.** The tool takes the name as an argument; Adrian names the account at step 8.2 (G2).
  Check: `## Tickets` rows R-077, R-078 and R-199–R-202; `## Deployment` 8.2.
- 2026-12-10 D-252 (settled by `limen-rebuild-102` under D-183 and D-186, Adrian's to overturn; the question that
  `## State` → Next held for R-167): R-167 adds no model job for Picture. A-045 lets a model keeper run "only with
  Picture on and unknown `touches:` reported by the script, limited to that residue", a limit and no duty; gate 2 §6
  cuts the model jobs that maintain the map ("the module serves only data from records"); R-165 cut the keeper whole;
  and `ticket.unknown-touch` (`src/picture/picture-model.ts` line 244) names its fix in the ticket ("replace it with
  the id: of a module or plant file in the map's nodes/ folder"), `touches:` being optional since R-080. So the residue
  is the coordinator's edit of the ticket, or of the map by `templates/picture/CONTRACT.md`, and T-18's "a model job
  under Picture is named after its task" names nothing. Rejected: a model job for the residue (a role, a route key, a
  template and a spawn form for a module that is off by default, G1.10).
  Revisit when: land refuses `ticket.unknown-touch` for a place the map should hold, twice in one project, by
  `limen stats` or Adrian's note. Check: `## Tickets` row R-167.
- 2026-12-10 D-253 (Adrian, about 14:50: "zgodnie z rekomendacją", to Q-164 (b), asked by `limen-rebuild-104` with a
  push; its sheet `.night/sheets/Q-164.md` version 3, after D-250 (4) (b)'s check of version 2, which found D-224 (5)
  to be Adrian's too): no trial of a cap on the implementer's context in the rebuild. Amends D-220 (5) (the trial on
  one L ticket) and D-224 (5) (the trial moved to the next L ticket kept whole); L tickets keep being split as their
  inventories show, R-077 and R-082 included (D-161 (b)). Why: after the splits the implementer's median peak context
  fell from 301k (stage 7) to 181k (stage 8), its calls past 400k are 5.5 % of stage 8's cost, and after R-077 one
  delegated L ticket is left (R-082, stage 9, the last), so the trial's result had no ticket to change, against a hook
  in the implementer's path and Adrian's paste of its entry (D-016). The measurements, and Adrian's question on the
  effect of D-220 between stages: `evidence/cost-2026-12-10.md`. Check: `evidence/cost-2026-12-10.md`.
- 2026-12-10 D-254 (settled by `limen-rebuild-104` under D-183, D-186 and D-253, R-077's split and choices, each
  Adrian's to overturn; from `evidence/inventories/R-077.md` at `eccf3c83`, §4 and §7): (1) **Split** along the code's
  seams, since R-077 touches the registry, six group modules and the hook, land's validation, the roles table, routes,
  records and migration, project wakes, four templates, docs and the fixture: R-203 (S) land refuses a group's job by
  its record, the environment checks kept as mistake guards (A-029); R-204 (M) peer batches are JSON data under a fixed
  header and a member's tool result keeps its structured content (A-069); R-205 (M, after R-203) `limen group land`
  makes a model-free job at the final result's tip, which checks and review pass like any job (A-045, A-075); R-206 (M,
  after R-205) the lead hears a group once, by a project wake whose header counts the final result's open
  divergences, and the lead hook, its timer and the Herdr prompt go (A-080, A-082, D-122 (2)); R-207 (M, after R-204)
  a team member gets its workers' results without `limen group wait`, which goes with the registry's `movedBy`
  (D-039, D-042); R-208 (M, after R-206) groups take their teams' routes from `routes.json`, a team's role is named
  apart from the coordinator, and the fixture runs. Each `delegated`, `night`. R-077 keeps the prompt texts (S, `pair`,
  `day-after`, after R-203–R-208; its texts by a variants sheet once they are `done`, D-054 (3)), so the `removed by
  R-077` markers keep resolving (`test/templates.test.ts` lines 176-183), and seat step 8.1. The notes of `## Tickets`
  go as the inventory's §7 lists them. (2) **Choices of §4(a)**, none asked (D-186: each follows from a source): routes
  in one `routes.json` key holding a list of routes, one per team, as D-251 (2) does for the researchers (A-030's one
  key per role), and `--team` exits 2 with the `next` `limen group start <folder>` (T-18 Migration); the team role's
  identifier `team`, the key's own word; `limen group land <group id>` prints the new job's id, its `next` the spawn of
  that job's review, and land stays the one merging command (A-012, T-26 (2)); the lead's wake is one header line and
  a `next`, as Q-161 (a)'s project wakes; Limen appends a `final` round when `--rounds` lacks it (the row's "one final
  result", T-35 (1)). The prompt texts and refusal texts are R-077's sheet and each part's `ticket.md`. (3) **Choices
  of §4(b)** as the inventory recommends, 1–12: among them the lead is the registered coordinator, a state condition in
  place of `GROUP_NO_LEAD`, `GROUP_LEAD_HOOK` and the 30 s heartbeat; the group land job a role of its own with no
  engine, `done` at creation, on `limen/<new id>` at the final team's tip; a member's hold by `agent_before_settle` if a
  fake-engine test shows it in print mode, else a worker's end continues the member's job (R-207 decides by that test);
  the synthesis rule's section is written by whichever of R-077 and R-078 has its sheet answered first (amends D-251
  (1)). Check: `## Tickets` rows R-077, R-203–R-208.
- 2026-12-10 D-255 (settled by `limen-rebuild-104` under D-183, D-186 and D-253, R-201's split and choices, each
  Adrian's to overturn; from `evidence/inventories/R-201.md`, whose parts R-203–R-205 are numbered R-209–R-211 here,
  since D-254 took R-203–R-208): (1) **Split**, since the row's M is a subsystem (a seat install with units, a scanner
  service, a runner with a sandbox and an engine run, a fetch): R-201 (M) the research account's seat tool installs the
  spool and a service that scans each request again (R-200's note); R-209 (S, no dependency) root's engine install
  gives the research account an agent folder and a store of logins (`seat/engine-setup.ts --research`, D-251 (8));
  R-210 (M, after R-201 and R-209) a runner unit runs a queued question's two researchers, one at a time, in a sandbox,
  and writes its end with the failure kind and the reset time (D-251 (12), R-201's part of it); R-211 (M, after R-210)
  code fetches each cited source of a report into a folder it makes after the engine ended (R-199's note). Each
  `delegated`, `night`, seat step 8.2. R-202 depends on R-210 and R-211 too. (2) **Choices** B1–B18 of the inventory's
  §4(b) as it recommends: among them the research account owns the spool (mode 1730, a default ACL for its own read);
  the scanner rewrites a passed request into its own state and removes the spool's file; a refusal goes to a
  `refused/` folder the agents' sweep reads; the scanner reads the module switch and the route from the published copy
  (a request carries no route, T-03); one timer a minute for each service; under one mount namespace per unit the
  engine writes only a work folder, and the scanner's service, which runs no model, collects a finished run into the
  results folder and fetches its sources there, so the next engine cannot change a report already collected (amends D-251 (7)'s
  "writing only its results folder"); the runner's engine loop loads the `finish`, `steering` and `rate-limit` hooks in
  a job-shaped run folder (B9 (b)); `CLAUDE_CONFIG_DIR` in the research state folder, with every home hidden. No taste
  choice remains (§4(a)). Check: `## Tickets` rows R-201, R-202, R-209–R-211.
- 2026-12-10 D-256 (settled by `limen-rebuild-105` under D-183 and D-186, by D-133's method, as D-211, D-218 and D-225
  were; Adrian may overturn it): R-203's gate (3849 of 3850) failed "a queued job's timeout counts from its engine's
  start, so a job that waited longer than it in the queue runs for the whole timeout" (`test/runtime/wrapper.test.ts`),
  a test R-203 does not change, in code it does not change: the job ended failed, kind `internal`, before its queue
  started it. Not rerun for a green result (D-029, z. 17): (1) 10 runs of the file alone on R-203's tree, 10 of 10 pass
  (38 of 38, 84–113 s; R-203 `ticket.md` → Decision 4); (2) finding A-112 (medium, `fix`), the session's reading from
  the code: the test's second `writeFileSync` empties the reading file before it writes it, and `readLoad` catches only
  the read's failure, not `JSON.parse`'s; (3) a new ticket R-212 (stage 8, S, `delegated`, `night`, no dependency,
  `planned`): a reproduction that has the queue poll read the emptied file and fails before the change, then the fix at
  the cause it shows; (4) R-203's gate runs once more, and a failure of this test in it is again a D-029 finding, which
  goes to Adrian as the same step failed twice (z. 1); on a green gate R-203 goes on to its review. Why: the sources
  predict the answer (D-186), and the failure lies in code R-203 does not execute. Cost: one more S ticket in stage 8
  (26). Check: `audit.md` → A-112; `## Tickets` row R-212; R-203's Decision 4.
- 2026-12-10 D-257 (Adrian, about 19:55: "zgodnie z rekomendacjami", to Q-165 (a), asked by `limen-rebuild-105` with a
  push; its sheet `.night/sheets/Q-165.md` version 2, after D-250 (4) (b)'s check of version 1, which found that
  D-102 (2) and D-227 (2) restart a night that ends early, so the sheet's premise and weighing changed): the night of
  2026-12-10/11 starts at once with R-212 and R-209 `ready` (two independent branches, D-054 (1)), `--until 07:00`
  (the sheet's example hour, since the answer named none; Adrian may give another before the start). While it runs the
  session drafts R-204's and R-205's `ticket.md` outside the repository (D-102 (1)); at the runner's end it checks them
  at the new HEAD, makes them `ready` and restarts with the same `--until` (D-227 (2)), and so on with the tickets each
  end unblocks (R-207 after R-204, R-206 after R-205, R-210 after R-209), handing over between runs at 40–50 % of
  context (D-167, D-102 (5)). Why: about 1.5 h more night work than preparing four tickets first, since the drafts
  are written while the runner works. Check: `## Tickets` rows R-209 and R-212; `.night/status.json`; `## State`.
- 2026-12-11 D-258 (settled by `limen-rebuild-106` under D-183, D-186 and D-092, each Adrian's to overturn; from
  R-207's and R-206's `outcome.md` → Open points, which the night run's `## State` left to the day session): (1) **The
  steer of a held team job.** Since R-207 a team job is held at Pi's `agent_before_settle` while a worker of its team
  runs, and `hook/steering.ts` hands an inbox entry to Pi only in a tool result or at the end of a turn with no tool
  call, so a `limen steer` to a held job waits for the next batch, and one after the last batch is never delivered
  (with `group wait` it came within 20 s). A new ticket R-213 (stage 8, S, `delegated`, `night`, after R-207, API pi,
  seat 8.1): the steering hook hands a pending inbox entry to Pi as a steer while a run's end is held, which R-207's
  Decision 4 check then sees, option (b) of R-207's open point as it recommends, so the steering hook stays the one
  deliverer of steers (T-25). Rejected: (a) accept the delay, which loses a steer given after the last batch; (c) the
  hold reads the inbox, which puts steering into the group hook. (2) R-206's review round 3, notes 1-3 (the run file's
  guarded read, NOT_MIGRATED of the final job's record, `limen migrate` on an unreadable run file) go to R-208, which
  rewrites the run file's reader and `limen migrate`'s group lines (R-208 Decision 3). Why: the sources predict both
  answers (D-186). Cost: one more S ticket in stage 8 (27). Check: `## Tickets` rows R-208 and R-213; R-208
  `ticket.md` → Decision 3.
- 2026-12-11 D-259 (Adrian, about 14:00: "Q-166 tak jak mówisz teraz, Q-167 teraz", after "a co powiesz na (a) +
  (e)?"; then "Podoba mi się ta wizja" on the correction playbook; sheet `.night/sheets/Q-166.md` version 3, after two
  independent checks of D-250 (4) (b)): (1) **Course check, Q-166 (a) + (e).** At gates 5.8 and 5.9 and at the close,
  the rebuild checks that its work still serves `## Vision` and the prompt's priorities: `check.mjs` counts the
  distance to the close (`fix` findings with every ticket `done` and without, `unmeasured` entries without an M-NN,
  each stage's tickets by the kind of their sources); a fresh, read-only, sceptical subagent reads `## Vision`, the
  priorities, the gate-2 decisions, `changes.md` and the stage's session decisions cold, judges each Vision sentence
  (closer, unchanged, further, with evidence), names the session decisions that bent a gate-2 intent and the work that
  serves no sentence, and raises two or three business questions for Adrian; the result goes to
  `evidence/course-5.N.md` and its findings become the gate's decisions. With it, (e): the sentences of `## Vision` get
  the numbers V-1 to V-9 with no word changed; every `ticket.md` not yet `done` names in a line `Vision: V-N` the
  sentence it serves, or `Vision: none — <why>`, which the course check lists; `check.mjs` checks the line; the
  course check verifies each claim. A handover's `Next` has the new session read `## Vision` (agents inherit a
  predecessor's drift, the research behind the sheet). (2) **Q-167 "teraz".** The first check ran at once, read-only,
  beside R-210 (`evidence/course-2026-12-11.md`), and its result reached Adrian before the next ticket; the `check.mjs`
  part comes before gate 5.8. (3) **Correction playbook** (Adrian: "Podoba mi się ta wizja"): each drift case is
  classed as scope (a cut, or Adrian's deferral with a reason, before a new ticket), intent (Adrian judges the decision;
  a new D-NNN supersedes it, with a fix ticket), measure (missing M-NN and seat measurements before a1.0.0) or the goal
  itself (Adrian revises `## Vision` or `taste.md`); a D-250 sheet carries only the cases that need his judgment, each
  with the option "leave it, with a reason"; corrections go before the rest of the stage; cheaper moves first, only on
  `proven` or `observed` evidence; what runs on the seat is fixed forward. (4) **Process metrics for `limen-adrian`**
  (Adrian: "fajnie jakby to było gdzieś w dokumentacji zapisane"): Limen after a1.0.0 records the metrics of its own
  development process (tickets per stage against the plan, time, review rounds, `BLOCKED`, failed gates) as data for
  the retro of the learning loop (D-193, D-195); not a rebuild ticket (D-194). Check: `evidence/course-2026-12-11.md`;
  `## State` → Next; the `Tools:` change of (1).
- 2026-12-11 D-260 (Adrian, about 15:20–15:40, to the course check's sheet Q-168–Q-172, version 4 after three
  independent checks of D-250 (4) (b), `.night/sheets/Q-168.md`; his words: Q-171 "(a)", Q-172 "(a)"; after the
  session explained the research module and what "no workers" means in a group: Q-168 "no tak, kiedyś włączę coś
  takiego, więc (a)", Q-169 "no tak, kiedyś puszczę, więc (a)"; Q-170, after "chciałbym w odpowiednim czasie zamknąć
  usprawnienie `limen-adrian` i potem pracować na projektach w końcu", "zgadza się" to the session's reading as (a)):
  (1) **Q-168 (a).** Research is finished in stage 8 as planned: R-211, R-202 and R-078 (its texts by a variants sheet,
  D-054 (3)); Adrian will switch it on some day. G1.11, A-046 and A-016 stand. (2) **Q-169 (a).** Groups are finished:
  R-213 and R-077 (its texts by a variants sheet); Adrian will run a group with several teams some day (`maxJobs` ≥ 2).
  (3) **Q-170 (a).** a1.0.0 closes on the green gate and the seat checks of its deployment; the projects start after
  a1.0.0 is deployed (D-247 (2) holds); the measurements run at step 9.1 on the projects' first work, step 3.4 at the
  first real limit; their results and Adrian's remarks feed Limen's development after a1.0.0 (D-195 (2)), for which he
  keeps a file of candidates for v1.x outside the repository (T-17). This supersedes D-259 (3)'s "seat measurements
  before a1.0.0": a drift of measure is corrected by a missing M-NN and by step 9.1, and no stage, a1.0.0 included,
  waits for a seat measurement (D-160 (1) holds). Rejected: (b) M-05, M-02 and M-14 on a candidate before a1.0.0; (c)
  the projects resumed at a0.8.0; (d) a1.0.0 after a period of the projects' work. (4) **Q-171 (a).** D-186 and the
  bulk confirmation of the session's settlements stay; the course check of D-259 (1) at gates 5.8, 5.9 and the close
  names the settlements that bent a gate-2 intent; the duty of D-183 and D-186 to list each settled point in one line
  in the next message to Adrian stays. Rejected: (b) D-183 (b)'s trigger made binding; (c) the listing enforced by
  `decision-guard.mjs`; (d) a fresh reader of each ticket's settlements before work. (5) **Q-172 (a).** R-167 stays as
  built: A-045 and A-072 require the map's `sources:` rewrite and its check at land while Picture is on, and the code
  does nothing while it is off. Rejected: (b) the rewrite only in `limen spec fix`. (6) D-259 (3)'s hold on R-077,
  R-078, R-202, R-211 and R-213 ends. Check: `## Tickets` rows; `## State` → Next.
- 2026-12-11 D-261 (settled by `limen-rebuild-109` under D-183, D-186 and D-253, R-202's split and choices, each
  Adrian's to overturn; from `evidence/inventories/R-202.md`, written read-only at `368084c1` plus R-211's working
  tree): (1) **Split.** R-202 (M in its row) is L: about 20 modules and 1,700–2,700 source lines across the research
  scan, the runner, the routes, the question's record, a sweep step, the filing, the wake, the CLI and the alerts
  (§7); the research scan sees no home (`ProtectHome=yes`), so the filing runs on the agents' account, and a run has
  no job record there. Four parts, each M, `delegated`, `night`, API `—`, seat step 8.2: R-214 (after R-211) the
  research scan hands each question its judge after both reports, on routes the published copy gives each run;
  R-202 (after R-070, R-198, R-199, R-200, R-201 and R-214; migration yes) Limen files a question's reports and
  judgment on `main` with each citation's check, and frees its slot; R-215 (after R-202; migration yes) the
  coordinator hears a question once, by a wake that counts its open divergences or names its refusal, and
  a spawn of a researcher or a judge refuses; R-216 (after R-059 and R-202; migration yes) a question the 5-hour limit
  stopped is queued again 5 minutes after the reset, at most 3 times, then fails with the alert. R-078 depends on
  R-202 and R-214–R-216; stage 8 counts 30 tickets. (2) **Choices** B1–B17 of the inventory's §4(b) as it recommends.
  Among them: the judge starts on the research side once runs 1 and 2 are collected `done` with their indexes (B1 (a)),
  which reads gate 2 §6's "once both reports are filed" as "accepted into the results directory" (A-004), with
  `judgment.md` filed only after both reports, so `spec/` never holds a judgment without them; this reading goes to the
  course check of gate 5.8 (D-260 (4)); the judgment's citations are checked against runs 1 and 2's fetched sources
  (B4 (a)); the filing is a step of the agents' seat sweep that tries again each minute, with no `not filed` end
  (B5 (a), B6 (i)), which keeps D-251 (9)'s retry in effect but not through `limen file-review`; D-251 (12)'s
  `limen resume --quota` is that step's re-queue, since D-097 (1) made the resume a sweep step. (3) The inventory's
  §4(a) candidates (the module summary, the wake headers' words, the filed files' header) are each part's
  `ticket.md`, as D-254 (2) settled for groups: D-251 (6) fixes the help line and the form of every message. Why: the
  sources predict the answers (D-186). Cost: three more M tickets in stage 8 (30). Check: `## Tickets` rows R-078,
  R-202 and R-214–R-216; `## Deployment` 8.2; `evidence/inventories/R-202.md`.
- 2026-12-12 D-262 (settled by `limen-rebuild-110` under D-183, D-186 and D-259 (3), the structural points of R-077's
  and R-078's text inventories, `evidence/inventories/R-077-texts.md` and `R-078-texts.md` at `655332ba`, before their
  variants sheet; each Adrian's to overturn): (1) **A synthesis states at least one line.** A result that holds no line
  `<ID>: resolved: <evidence>` or `<ID>: open: <A> / <B>` is no synthesis, with its own reason, which the group's wake
  and the filed judgment's header and wake name; finding A-113 (critical, `fix`), ticket R-217 (S, `delegated`, `night`,
  no dependency). Why: today such a result counts 0 open divergences (`parseSynthesis`, pinned by
  `test/job/synthesis.test.ts`), and both writers' prompts ask for prose, so the count's meaning rested on R-078's
  prompts (R-199 → Risk), prose on a path the rubric calls critical (z. 14); a reviewer's reply with no verdict line is
  no verdict (`src/job/verdict.ts`), the same rule. A writer whose teams or reports agree writes what it settles as
  `resolved` lines with their evidence, which the coordinator needs anyway. Rejected: (b) a third form for a result
  with nothing to settle, a word more in T-35 (3) for its rarest case; (c) the prompts alone. (2) **No `finish` in a
  research run.** Finding A-114 (high, `fix`), ticket R-218 (S, `delegated`, `night`, no dependency): the research
  roles run with the tools `read` and `bash` and the hooks `steering` and `rate-limit`, so the final message, which the
  runner reads (R-210 Decision 3), is the one way to give a report. Rejected: (b) the runner takes `finish`'s handoff
  from the stream, a second source of one report; (c) a sentence in the prompts (z. 14). (3) **The synthesis rule's
  place** (amends D-251 (5), D-254 (3) and T-35's "lives once, in the agent register"; `taste.md` → T-35 records it):
  the rule lives once, in one package file that code appends where a synthesis is written: to a group's final round
  instruction (in its team's first task when the first round is `final`, else in the round's continuation) and to the
  research judge's task after its preamble; the agent register gets no section. Why: a research run gets no context
  message (hooks `finish`, `steering`, `rate-limit`, B9 (b); its sandbox hides the published copy the message reads),
  so a section of the agent register never reaches the judge, one of the rule's two writers; a section shown to every
  role while a module is on adds its tokens to the messages of the roles that write no synthesis (worker, reviewer,
  quality, coordinator), whose budgets keep 1–6 tokens of headroom but the worker's and the coordinator's, and needs a
  new emission rule in `src/runtime/context-message.ts` (a part identity for `changedSince` and `heldTexts`); the file
  reaches the two writers only, once each, when they write. T-35's reason for the place, one copy (A-085), holds: one
  file, no sentence of it in `templates/judge.md` or `templates/group-member.md` (the test of A-085). T-35 (4)'s
  coordinator part is in code already: the research wake's "Read it and settle each open divergence yourself; ask the
  owner a true tie with limen ask --kind decision." and the group's `result.md` line "Next: settle the final result's
  open divergences, …". G1.10 holds: only a running group's final round or a question's judge reads the file. A test
  shows the parser's forms in the file, `FORMS` exported from `src/job/synthesis.ts`, as the reviewer's prompt shows the
  forms of `src/job/verdict.ts` (A-031). For V-6 (one frozen context message): a round's instruction is already a turn
  message (`roundPrompt`, `src/job/group-rounds.ts`), and the course check of gate 5.8 names this reading. R-078 writes
  the file and the judge's part, R-077 the group's part. Rejected: (b) D-251 (5) as written, with the file in the
  judge's task too: two paths and every role's budget raised. (4) **Research runs.** A research run keeps no context
  message (B9 (b)); its task carries what its writer needs: the preamble, and the judge's rule file of (3). R-078
  removes the context-message goldens of the judge and the researcher and their two continuation goldens
  (`test/runtime/context-message/judge.md`, `researcher.md`, `judge-continuation.md`, `researcher-continuation.md`,
  `git rm`), which pin a message no session gets, and their entries of the budget test, whose T-09 bound moves to the
  fixed part of each research task (the preamble, and the judge's rule file) at its size at R-078 (R-086 sets the final
  values, M-13). (5) **The group texts' structure** (R-077's sheet follows it): the contract of
  `templates/group-member.md` reaches every member, team jobs and their workers (`src/job/spawning.ts`), so it states
  only what holds for both, and what holds for a team alone (a round's result, the final message saved for the next
  round) goes to `templates/team.md`, the team role's preamble (A-085: in the role that acts on it); the four
  `## Round:` headings keep their names, since they are the values of `--rounds` (`roundNames`,
  `src/job/group-packet.ts`), so a rename is a CLI change with its migration (T-18); the final team takes the commits it
  keeps from other teams into its own branch with ordinary Git, the one merge a team makes, since `limen group land`
  lands that team's tip alone (T-35 (2): "the merged result"); `templates/registers/job.md` stays ("Do not push, merge
  or land" is about what lands, which the coordinator decides), and `templates/team.md` names the one merge; a result's
  order is the agent register's ("Start with the outcome …"), so the group texts drop their own two contrary orders
  (A-085); the coordinator starts a group when the owner asks for one, as today's text says and as Adrian put it
  ("kiedyś puszczę", D-260 (2)), while research starts without asking (gate 2 §6). (6) **Order.** R-217 and R-218
  first (D-259 (3)); R-078 after them, since its texts teach both; R-077 after R-078, which writes the rule file. Stage 8
  counts 32 tickets, 15 / 17 / 0. (7) **Amended 2026-12-12** (`limen-rebuild-112`, by Q-173's sheet
  `.night/sheets/Q-173.md`, version 6, settlement 12, under D-183; each Adrian's to overturn): in (5), a team merges
  its own workers' branches into its worktree (`templates/team.md`), and the final team also takes the commits it keeps
  from other teams (`## Round: final` of `templates/group-member.md`, which only a team gets), instead of "the one merge
  a team makes" and "`templates/team.md` names the one merge"; (5)'s start sentence is D-263 (1)'s. In (3), the code
  exports one constant per form, as `src/job/verdict.ts` does (`ANSWER_FORM`, `FINDING_FORM`), and `FORMS` is built
  from them (the sheet's W1); the case "in its team's first task when the first round is `final`" goes, since a group
  started with `--rounds final` alone gets `draft` before it (settlement 7 below), so the rule file follows the final
  round's continuation only. In (5), facts by reader (W9): what holds for every member, teams and their workers, goes
  to the contract, which stands in every member's task (`src/job/spawning.ts`); what holds for a team alone goes where
  only a team reads it, the round lines in code (`roundPrompt`, `src/job/group-rounds.ts`) and `## Round: final`; and
  `templates/team.md` fits the team's budget of today (1 546 bytes). This bends V-6 further than (3) does, since
  team-only facts leave the context message for turn messages; gate 5.8's course check (D-260 (4)) names this reading
  beside (3)'s. The sheet's settlements 4 and 6–10 join R-077: (4) the group module text drops "Group launches … skip
  the seat's start queue", which is true (`src/runtime/wrapper.ts`, lines 201-202 at `e7c67b05`) but asks nothing of the
  coordinator (T-09); (6) every round but `final`, the first included, ends with the line "Your final message is your
  round N result; Limen saves it for the next round.", and `final` gets none, since the rule file follows its
  instruction; (7) a `--rounds` with `final` alone gets `draft` before it, said by a start line, as `finalAddedLine`
  (`src/job/group-control.ts`) says a missing `final` is added (rejected: a refusal to start, and `final` alone in one
  team, a group with no input to its synthesis); (8) the record's `LAND_IN_GROUP` refusal names `limen group land <group
  id>` as `next` for an open group with a final result, `limen group status <group id>` for an open group without one,
  and null for a closed group (T-37); (9) the `group wait` entry of `src/old-names.ts` says "workers' ends", not
  "workers' results"; (10) `GROUP_PACKET_UNCOMMITTED` names the Limen command that commits the packet's files instead of
  "run git add <path> and commit", which the main guard refuses a Limen session (`src/project/main-guard.ts`).
  Check: `audit.md` → A-113, A-114; `## Tickets` rows R-077, R-078, R-217 and R-218; `taste.md` → T-35.
  (8) **Amended at gate 5.8** (`limen-rebuild-113`, from the course check, `evidence/course-5.8.md` §6 item 9): (6)'s
  count is 14 / 18 / 0, since R-077 is M; (7)'s budget of 1 546 is in ≈tokens, not bytes.
- 2026-12-12 D-263 (Adrian, about 12:15–14:00, to Q-173 (sheet `.night/sheets/Q-173.md`, version 6) and Q-174
  (`Q-174.md`, version 4), and to the design the session checked as Q-175 (`Q-175.md`, not sent); his words: "b mi się
  podoba, ale przydałby się jakiś parametr ułatwiający decyzję"; "no pytanie kiedy warto uruchomić dwa zespoły nad tym
  samym ticketem, żeby porównywali swoją wiedzę i pracę itd. no chyba nie nad małymi nic nie znaczącymi ticketami";
  "Samo użycie `estimate` jest okej, jeżeli `estimate` faktycznie sugeruje złożoność danego ticketu. Natomiast to
  `estimate` musi być na jakiejś podstawie określane, nie na zasadzie wybrania losowej wartości, tylko na przykład na
  podstawie historii albo jakiejś sugestii czegoś, co może zastąpić doświadczenie specjalisty"; "na tej podstawie można
  byłoby też zrobić uczenie się samego `estimate` żeby w kolejnych ticketach dawać coraz trafniejsze estymacje,
  dostroić to narzędzie"; points (3)–(6) settled by `limen-rebuild-111` under D-183 and D-186 from these words, each
  his to overturn): (1) **Q-173 (b).** With the groups module on, the coordinator starts a group on its own judgment;
  the start sentence of `templates/modules/group/manual.md` is the sheet's (b), "Start a group when a ticket gains from
  independent answers of several models, or when the owner asks for one."; D-262 (5)'s reading of "kiedyś puszczę" as a
  start at the owner's request is superseded. (2) **Q-174 (a), on the condition of (3)–(5).** `groupMinEstimate` in
  `limits.json`: `limen group start` refuses a ticket with no estimate or a smaller one, and `limen ticket new` requires
  `--estimate` while the groups module is on. (3) **The estimate is work time.** It is the expected time of the
  ticket's job runs, checks and reviews, from the job records (the parts of `LEAD_PARTS`, `src/job/statistics.ts`;
  R-219's inventory sets which), not the elapsed time from start to land, which holds the queue, the quota stops and
  the owner's waits and so measures waiting more than complexity; this amends R-145 Decision (3). Schedules stay
  R-146's: its forecast of elapsed lead time from the project's history (D-204 (2)). (4) **A basis.** The coordinator
  writes an estimate after reading the ticket's topic and the code it changes, as a specialist does, and the ticket
  holds its basis: the parts that change and, once the history holds them, the closed tickets it compares with and
  their actual work time, which Limen shows when a ticket is made. (5) **Learning.** At each land Limen records the
  estimate beside the actual work time; from that history code computes the estimates' error and a correction (for
  example the median ratio over the latest landed estimates), which it applies to the written estimate wherever it uses
  one (the group start's threshold, R-146's forecast); the written estimate stays as its first commit holds it (D-204
  (1)); a new metric tracks the error as the history grows. With no history the correction is 1, and a1.0.0 starts with
  none (`started` came with R-065, and the projects have been paused since D-113). (6) **Place.** One new ticket R-219
  (L, `delegated`, `night`, stage 9, after R-077 and R-145, before R-081, R-085 and R-086, which take the final docs,
  help and budgets), starting with a read-only inventory (D-161 (b)); R-077 in stage 8 writes only (1)'s start
  sentence; the trial group of step 8.1 runs without the threshold, since the projects wait for a1.0.0 (D-260 (3)).
  Stage 9 counts 8 tickets. The threshold's default is R-219's, with a revisit signal; Adrian sets his own in
  `limits.json`. Not taken: an estimate computed as the median start-to-land time of analogues the coordinator picks
  (Q-175 (a): no history at a1.0.0, and elapsed time measures waits); a read-only estimating job per ticket (a session
  per ticket); a window-usage parameter (Q-174 versions 1–2: Adrian's parameter is about which ticket deserves a group);
  a list of cases in prose (Q-174 (b)). Check: `## Tickets` rows R-077 and R-219; `## Stages`; R-219 `ticket.md`.
  (7) **Amended at gate 5.8** by D-267 (2): R-219 builds the estimate of work time with its basis ((3), (4)); the
  threshold of (2) and the learning of (5) are `rejected` together, as (2)'s condition ties them.
- 2026-12-12 D-264 (settled by `limen-rebuild-112` under D-186; the precedents are D-089, D-099 (1), D-158 and D-188):
  `review-guard.mjs compare --git` voided R-078's implementer run only because `## Change` 8 wrote its four deletions
  as one span `git rm <path> <path> …`, with spaces and across a line break, which `changePaths` does not read; the
  guard named nothing else: HEAD, the refs, git's config, hooks and the reserved paths were unchanged, and the index
  holds exactly those four deletions. The run is accepted: Change 8 names each path in its own backticks, the main
  session takes a new `snapshot --git` and runs `compare --git` again, which must exit 0. `check.mjs` had passed the
  span, which D-099 (2) made it refuse, because the fenced texts of Change 1–4 shift its pairing of backticks
  (`changeFormErrors`, `tools/ticket-rules.mjs`, observed: the same scan with the fences removed finds the span); a
  commit `Tools: …` after R-078's makes it and `changePaths` read the spans outside fenced blocks, with a test that
  fails before. Revisit when: Adrian says a void must reach him. Check: `node adrian-rebuild/tools/review-guard.mjs
  compare --git node_modules/.rebuild-review/R-078.git adrian-rebuild/R-078-research-texts-synthesis-rule/ticket.md`;
  `node --test adrian-rebuild/tools/test-ticket-rules.mjs`.
- 2026-12-12 D-265 (Adrian, about 14:05–14:15, on gate 5.8's question whether to switch on groups and research: "spoko,
  może zrobimy wdrożenie jeszcze dzisiaj, a grupy i badania na ten moment zostawiamy wyłączone"; "To, że zostawiamy
  wyłączone grupy i badania to nie znaczy, że nie możemy protestować ich działania, przynajmniej w podstawowym
  zakresie"; (3)'s places and scope settled by `limen-rebuild-112` under D-183 from these words, his to overturn):
  (1) a0.8.0 is deployed on 2026-12-12, after gate 5.8. (2) Groups and research stay off in synchronizer and ledger.
  (3) Seat steps 8.1 and 8.2 run in a basic scope outside those projects: 8.1 on a disposable repository that
  `bin/limen-group-fixture.mjs` makes (its module switch and team list are the fixture's), a trial group of `draft` and
  `final` that lands through `limen group land` and its review, passing by `docs/groups.md` → Reproducible proof setup;
  8.2 in the scratch project with research switched on, after the research account's one-time setup, one question
  whose reports and judgment Limen files with each citation's check and whose one wake counts the open divergences.
  8.2 may run on another day without a new deployment, since it needs only the account and the switch. Check: gate 5.8's
  runbook (`.night/seat-a0.8.0-runbook.md`), steps 8.1 and 8.2.
- 2026-12-12 D-266 (settled by `limen-rebuild-113` under D-183, D-186 and D-259 (3), the dispositions of gate 5.8's
  course check, `evidence/course-5.8.md`, after two independent checks of D-250 (4) (b) of the sheet
  `.night/sheets/Q-176.md`; each Adrian's to overturn): (1) **To Adrian** (the sheet's version 3, by the next
  session): whether stage 9 waits for a0.8.0's deployment; R-219's scope before a1.0.0 (its place was the session's,
  D-263 (6)); V-6's wording against D-262 (3) and (7) and D-255 (2) B9 (b); A-069 against R-207's delivery at the end
  of a team's turn (D-254 (3)), whose findings, from other teams, the team's own workers or the coordinator, can reach
  a team job as a `user` message (`hook/group-peer.ts`, E-11). (2) **M-15**, the share of group final results and
  research judgments that read as a synthesis (A-113), from the run and question records, first read at steps 8.1 and
  8.2 (8.2 may run on another day), then whenever groups or research run; no stage waits for it (D-260 (3)); M-11
  misses it, since a "no synthesis" result ends `done`. (3) **Readings named at the gate** (Next 3 of
  `limen-rebuild-112`): D-261 (2)'s "filed" read as "accepted into the results directory" bends the word and keeps the
  intent (§4.1); D-251 (2)'s list of two researcher routes against A-030 keeps the intent (routes only from the owner
  file, AU-118). (4) **A research filing left `pending`** holds its slot and shows only in `limen status` (V-3's
  "visible alert", §2): revisit at step 8.2, which switches research on in the scratch project. (5) **Record fixes**
  in the commit `Stage 8: close`: steps 8.1 and 8.2 in D-265 (3)'s scope; the Seat column 8.1 of R-205 and R-208,
  whose outcomes name it; the Run of R-195 in the cost table of `## Stages`; D-262 (8). Revisit when: Adrian answers
  the sheet. Check: `## Measurement` → M-15; `evidence/course-5.8.md`.
- 2026-12-12 D-267 (Adrian, about 21:40, to gate 5.8's sheet `.night/sheets/Q-176.md`, version 6, after three
  independent checks of D-250 (4) (b): "zgodnie z rekomendacjami"; amends D-263 (2), (5) and (6), and D-160 (1) for
  this gate): (1) **Q-176 (b).** Stage 9's first commit comes after step 20 of a0.8.0's runbook
  (`.night/seat-a0.8.0-runbook.md`), the last step that changes the seat for every project (8.2's engine install: it
  replaces `/opt/limen-engine` and takes the newest Claude Code); steps 21–23 do not hold it, and if 8.2 runs on
  another day, stage 9 waits for that day. A problem that blocks Limen on the seat is a fix ticket of stage 8 with a
  PATCH tag that carries no stage-9 commit (`seat/deploy.ts` deploys only an ancestor of the branch; after D-197,
  a0.5.1 carried stage 6's R-061 and R-139). Rejected: (a) stage 9 at once; (c) after step 18; (d) R-083 and R-084 at
  once. (2) **Q-177 (c).** R-219 (M) builds the estimate of work time with its basis (D-263 (3), (4)). The threshold
  `groupMinEstimate` (D-263 (2)) and the learning (D-263 (5): the correction and the error metric) are `rejected`
  together, as D-263 (2)'s condition ties them; the estimate and the job records keep what the learning needs.
  Revisit when: Adrian switches the groups module on in a project (one switch, in the `limits.json` that the owner
  channel publishes). R-081, R-085 and R-086 keep their dependency on R-219. Rejected: (a) R-219 whole; (b) the
  threshold without the learning; (d) R-219 out of the rebuild. (3) **Q-178 (c).** A new ticket R-220 (M, `delegated`,
  `night`, stage 9): after a compaction Limen sends again the fixed text a session holds outside its context message,
  the fixed part of its task (a group's contract; a research run's role text and the judge's synthesis rule) and the
  current round's instruction (with the rule in `final`), as it sends the context message again (A-086, z. 4); the
  research runs' hook set (`src/runtime/hook-set.ts`) gains it. The session writes V-6's new wording, which says where
  fixed text sits and that it returns after a compaction; a fresh reader checks it against the code, and Adrian accepts
  it before it replaces V-6. Rejected: (a) the wording alone; (b) a compaction count first; (d) the group texts in the
  members' context messages; (e) V-6 and the code unchanged. (4) **Q-180 (a).** Research runs keep no capability frame
  and no agent register (D-255 (2) B9 (b), D-262 (4)): A-086's intent, that the instructions reach the model, holds
  through the budgeted task, and after a compaction through R-220; the wording of A-038, A-043 and A-086 is not met for
  the two research roles. Rejected: (b) the frame alone; (c) the frame and the register. (5) **Q-179 (b).** A new
  ticket R-221 (S, `delegated`, `night`, stage 9): at the end of a team job's turn the hold delivers only Limen's
  lifecycle lines, the coordinator's findings and the count of the waiting findings of teams and workers, whose texts
  reach the job only in a tool result (A-069, z. 15); D-042 holds; the ticket excludes a loop of count-only turns until
  the deadline and a job that ends with findings unread. Rejected: (a) the risk accepted; (c) the ticket after the
  rebuild. (6) **Bulk confirmation**, as D-246 (2): the 135 points settled in stage 8's tickets, the 16 night defaults,
  the 19 choices sent with Q-173 and the plan-level points D-248, D-249, D-250 (4)–(5), D-251, D-252, D-254–D-256,
  D-258, D-261, D-262 (1), (2), (5), (6), (8), D-264 and D-265 (3) stand; none overturned. (7) Settled by
  `limen-rebuild-114` under D-183 and D-186 and listed in the sheet: R-086 sets token budgets for the fixed part of a
  group member's packet and of each round's continuation, as `TASK_BUDGETS` does for the research tasks (course check
  §6 item 4); R-086 depends on R-220, and R-081 on R-220 and R-221. Stage 9 counts 10 tickets, 2 / 6 / 2. Check:
  `## Tickets` rows R-081, R-086 and R-219–R-221; `## Deployment` → 9.2;
  `## Stages` → Stage 9 and the cost table; `## State` → Next.
- 2026-12-14 D-268 (settled by `limen-rebuild-115` under D-183 and D-186, Adrian's to overturn; applies D-246 (1) and
  D-267 (1) to the problems of a0.8.0's deployment, as D-247 (1) did to a0.7.0's): (1) None of them blocks Limen on the
  seat, so no PATCH a0.8.1: three become findings and stage 9's first tickets, taken by day before its other tickets,
  each with a test that fails before it. A-115 (low) → R-222 (S): the group proof fixture writes a ticket that
  `limen ticket check` passes, with a typed `## Acceptance` that runs `npm test`, sets `gateCommand`, and gives every
  team the route that `limen init` wrote for the worker, so the seat's own login runs it (D-265 (3)'s "passing by
  `docs/groups.md` → Reproducible proof setup"). A-116 (medium) → R-223 (M, API `pi`, seat step 9.3): a job whose
  route names a provider with no login ends with a failure that names the provider and the route, or the start refuses
  it before it takes a slot, not as "worker exited with code 1" (V-3). A-117 (low) → R-224 (S): `limen show` of a
  landed job whose branch is gone shows the change it landed, from its record, never git's `fatal`. (2) The
  coordinator's remark at step 8.2, that Limen has no place to record how it settled a research question's open
  divergence, is the design, not a finding: T-35 (4) makes the settlement the coordinator's engineering judgment,
  which takes effect in the work it then specifies, and the ticket it writes or commits is the durable record of that
  choice as of any other (V-1: prose for judgment); a record for research alone would be a second place for one
  decision (KISS), in a module off by default (G1.11). 8.2's question was a trial with no follow-up work, so nothing
  was lost. R-081's docs say where a settlement goes. Revisit when: in a project with research on, a session settles
  or asks again a divergence that an earlier session settled. (3) Stage 9 counts 13 tickets, 4 / 7 / 2. Rejected: (a)
  a PATCH a0.8.1, a seat window for three fixes that block nothing while D-113 keeps the projects paused until a1.0.0;
  (b) the fixture as it is, since 9.2 repeats the group proof in its repository. Check: `audit.md` → A-115–A-117;
  `## Tickets` rows R-222–R-224 and the notes of R-081; `## Stages` → Stage 9 and the cost table; `## Deployment` →
  9.3.
- 2026-12-14 D-269 (settled by `limen-rebuild-116` under D-183, D-186 and D-253, Adrian's to overturn; from
  `evidence/inventories/R-082.md` at `601ca06d`, its §3, §4, §7 and §8): (1) **Split.** R-082 (L) reaches every runtime
  folder: about 240 seat failure sites, 58 untyped throws, 57 swallowing literals and 41 value handlers, 23 parses
  outside the boundary module, about 41 casts, 11 commands outside the runner, 73 entries of two test lists and three
  function splits (the inventory's §7). It is split along the code's seams into 17 parts, each `delegated` and
  `night`, none with a migration, an API or a seat step: R-240 (S) first; then the inventory's R-225–R-239 (M), with
  its titles, scopes and dependencies, each also on R-240; R-082 (M) keeps the last part (the lint configuration, the
  front-matter parser splits, the end of `UNTYPED` and every ratchet at zero), so the comments that say "until R-082"
  end in the ticket they name, and it depends on R-225–R-240. Two changes to the inventory's table: R-240 is new and
  takes the value-handler scan from R-236; R-238 also takes every site that R-240's scans still count outside R-082's
  files, so it depends on R-225–R-237. Each part's `ticket.md` names the notes of `## Tickets` that the inventory's §7
  maps to it (its N1–N15, §1.3); N11, the `/reload` line of `seat/deploy.ts`, was done by R-194. (2) **T-01's `catch`
  scan takes T-25's form.** T-01's Check "allows `catch` only in `src/side.ts` and in the transition function", T-25's
  Check allows "a `catch` that returns a default value only in `bestEffort` and in an explicit missing-file check
  (T-01)", and R-013's note kept the scan a ratchet until R-082. The scan that R-082's parts bring to zero counts every
  catch clause and every rejection handler (`.catch(h)`, `.then(_, h)`) that can end without a throw, outside
  `bestEffort` and outside an explicit absence check; a catch that rethrows or wraps the error stays where it is. Why:
  both forms keep T-01's Rule, that no error vanishes, while the letter would move into helpers about 200 catches that
  already rethrow, with no change in what they do (about 480 `catch` sites in `src/`, `hook/` and `seat/`; in the six
  lines after each `catch`, 217 of 329 blocks throw or test an absence), against the rebuild prompt's "with the same
  effect, fewer moving parts wins"; a helper that returns a value would also hide a swallowed error from a scan of
  the word `catch`. `taste.md` → T-01 records it, dated. Rejected: (a) T-01's letter; (b) the swallowing literals only,
  which miss a handler with a parameter that returns a default (N15's `knobReading`). (3) **R-240** (S,
  `test/structure.test.ts`): every ratchet's baseline falls to its count at R-240's commit, so no part can add a site
  (each baseline sits above its count today, the inventory's §1.1); a `biome-ignore` scan: a reason is present, no
  debt word (pending, TODO, split and T-17's postponement words), and the debt suppressions stay at most a baseline
  (7 at `601ca06d`); and (2)'s scan, a ratchet whose failure lists the sites by file. Each part lowers the baselines
  of the sites it removes; R-082 asserts zero, or an exception list with a reason per entry where T-27 allows one.
  (4) The inventory's four taste choices, settled from the sources: (a) a seat tool fails with Limen's error type,
  with class, code, message and a `next` that is a Limen command or `null` (D-046 (1)); a step that is no Limen
  command joins the message, as the step of `countedRecord` (`src/job/rounds.ts`) does, and the tool's entry prints the
  message and T-02's final JSON line; (b) the record reader's step for a damaged record loses no work (V-3): it never
  sends a live job's folder out of `.limen/` while its process runs, and it names the worktree and the branch that
  hold the work; R-237's `ticket.md` words it from the commands that read a damaged record; (c) `biome.jsonc`'s
  override goes, since its only file, `src/commands/keeper.ts`, was cut by R-165 (`54817b8f`) and T-27 keeps the
  author's own limits (25, 70), which the override does not set; the comments that name the keeper get new words;
  (d) the start tool's `COORDINATOR_ROUTE` for a routes file it cannot read gets its own words in R-225's `ticket.md`:
  the file and its repair. (5) The inventory's technical choices §4 1–9 stand as recommended, 5 in R-240 in (2)'s
  form; 10, the fixture's `JSON.parse`, is R-238's. Its open points: 1 and 2 end with R-240's run; 3 by (2); 4 by §4
  4 (`bestEffort` in `src/side.ts`); 5 R-238; 6 R-082's test; 7 the session names the codes, as earlier tickets did;
  8 R-227 (T-25 (1)); 9 R-082 settles whether Picture's front-matter parser keeps its own module; 10 the part that
  removes a code changes `docs/commands.md` in its commit; 11 is T-01's intent (a permission error no longer passes
  silently), listed in that part's `outcome.md`. (6) Stage 9 counts 29 tickets, 5 / 23 / 1. Check: `## Tickets` rows
  R-082 and R-225–R-240; `taste.md` → T-01; `## Stages` → Stage 9 and the cost table; `## State` → Next.
- 2026-12-14 D-270 (settled by `limen-rebuild-116` under D-183, D-186 and D-253, Adrian's to overturn; from
  `evidence/inventories/R-083.md` at `407566c4`, its §3, §4, §7 and §8): (1) **Split.** R-083, labelled M, moves 3157
  lines of 14 numbered files (86 tests), adds 13 success tests (D-076), four scans and about 40 sites of waiting, and
  splits six tests; it is split along the test areas into 9 parts, each `delegated` and `night`, none with a
  migration, an API or a seat step, as the inventory's §7: R-083 (M) keeps the first part (T-29's scans as ratchets and
  the seven `u` files at their subjects), since by protocol step 1 a part numbered R-241 or above runs after R-082's
  parts and only R-083 can move files before them; R-241–R-245 (M) move the `s` files (spawn, Herdr and doorbell; the
  finish and wake story; the steering story; the group story, after R-221; housekeeping and the other unplaced files);
  R-246 (M) `waitJob` waits for the lock and T-31 (4)'s scan holds zero, after R-241–R-245; R-247 (M) the 13 success
  tests, after R-230, R-231, R-239, R-241, R-243 and R-244; R-248 (S) the single-test splits and the named files'
  opening lines, after R-228 and R-084. One change to the inventory's table: R-240 also depends on R-241–R-245, so
  R-082's parts edit the tests at their final names (the doorbell tests of R-229 and R-230, the Herdr tests of R-238,
  the wake and steering stories of R-234). Each part's `ticket.md` names the notes of `## Tickets` that §7 maps to it
  (its N1–N9). (2) The inventory's five taste choices, settled from the sources: (a) T-29 (5), one opening line,
  binds the files the notes name and every file a part writes or moves, with no scan, since T-29's Check lists the
  scans and names none for (5) and the notes name files one by one; rewriting 159 other headers changes no
  behaviour; (b) `test/cli/<name>.test.ts` names a registry command or a registry group, its words joined by `-`, so
  the six group files (`ticket`, `github`, `group`, `picture`, `research`, `workspace`) and `handoff-show` stay;
  (c) `cli/sweep.test.ts` becomes `cli/seat-sweep.test.ts`, after its command, and `cli/land-refusals.test.ts` joins
  `cli/land.test.ts`, since T-29 (1) names one file per registry name and no source allows an aspect file; (d) a test
  that runs a `limen` command goes to that command's file, a test that drives a hook through the fake engine to the
  hook's file, and a test that calls a module in-process to the module's mirror (T-29 (1)); (e) a test of a test
  helper sits beside its subject in `test/` (`test/plant.test.ts` for `test/plant.ts`), and `test/structure.test.ts`
  and `test/templates.test.ts`, which test the repository rather than a module, are a listed exception with a reason.
  (3) Its technical choices §4 1–8 stand as recommended; §4 1 is (1). Its open points: 1 by each scan's run; 2 the
  mirror covers `src/`, `hook/`, `seat/` and `bin/`, as the 23 files there do; 3 R-245 compares the two tests and
  keeps one; 4 and 5 R-246's `ticket.md` settles from the facts (a test that holds a job's lock while it waits, and a
  deterministic proof of the race); 6 a split's proof is that each half names one path and fails alone when its
  mechanism breaks; 7 and 8 R-247's `ticket.md` (the doctor's fixture; `picture serve`'s success test reads its served
  answer, as a server has no other output); 9 T-29 (6)'s stage-6 condition was not met at a0.6.0 and is met by
  R-245. (4) Stage 9 counts 37 tickets, 6 / 30 / 1. Check: `## Tickets` rows R-083, R-240 and R-241–R-248;
  `## Stages` → Stage 9 and the cost table; `## State` → Next.
- 2026-12-14 D-271 (settled by `limen-rebuild-116` under D-183 and D-186, as D-188; Adrian's to overturn):
  `review-guard.mjs compare --git` voided R-084's round-2 implementer run only for `A test/identifiers.ts` in the
  index, a new file the main session had staged in round 1 (after that round's `compare --git`, before the gate) and
  left staged when it took round 2's snapshot; the guard admits only deletions and moves in the index, HEAD, the refs,
  git's config, hooks and the reserved paths were unchanged, and after `git restore --staged test/identifiers.ts`
  `compare --git` exited 0. The run is accepted. The main session stages a new file only after a round's `compare
  --git` and unstages it again before it takes the next round's `snapshot --git`. Revisit when: Adrian says a void must
  reach him. Check: `adrian-rebuild/R-084-comments-resolve/review.md` → Round 2.
- 2026-12-15 D-272 (Adrian, "zgodnie z rekomendacją", to Q-182, sheet `.night/sheets/Q-182.md` version 2, after a
  fresh reader's check of the wording against the code at `faf89d95` and the independent check of D-250 (4) (b);
  completes D-267 (3)): **Q-182 (c).** V-6 reads: "Every standing instruction Limen needs a model to read arrives within
  a token budget per role in one frozen context message per session and, for a group member and a research run, in its
  task's fixed part, and comes back after a compaction that removed it, next to a turn cue of its audience line, the
  capability frame's anchor and variable parts." The parts of a task's fixed text are those D-267 (3) and R-220 list,
  not repeated in the sentence; a "standing instruction" is a rule of a role, not the content of a task, so the lines
  code adds to other jobs' tasks are outside it. The budget of a group's fixed text comes with R-086 (D-267 (7)).
  Rejected: (a) the full wording, whose claims about every Limen text and the wake the code does not bear out; (b) the
  short wording, which names no session whose task carries fixed text; (d) a `## Terms` entry, a second place to keep
  true; (e) a new V-10 on tool results and events, false until R-086 and R-221. Check: `## Vision` → V-6.
- 2026-12-15 D-273 (Adrian, about 21:50: "zgodnie z rekomendacją, do 08:00", to Q-183, sheet `.night/sheets/Q-183.md`
  version 2, after D-250 (4) (b)'s check of version 1, which found that D-227 (2), D-102 and D-257 restart a night
  that ends early and that the statusline probe reads the limit, so the sheet's options and weighing changed):
  **Q-183 (a).** The night of 2026-12-15/16 starts at once with R-226 and R-233 `ready` (D-054 (1)), `--until 08:00`,
  by D-257's pattern: while it runs the session drafts R-231's, R-232's and R-235's `ticket.md` outside the repository
  (`.night/drafts/`, D-102 (1)); at the runner's end it checks them at the new HEAD, makes them `ready` and restarts
  with the same `--until` (D-227 (2)), and so on with the tickets each end unblocks (R-227 after R-226, R-234 after
  R-233), handing over between runs at 40–50 % of context (D-167, D-102 (5)). The laptop's settings of D-053 (4) are
  Adrian's; the limits read 7 % of the week and 6 % of the five hours at 21:16 on the account he moved to that
  evening. Rejected: (b) R-227 and R-234 `ready (D-269)` with their `ticket.md` by the night, which blocks on a choice
  beyond category A and leaves the costliest `ticket.md` of the series unreviewed; (c) the three `ticket.md` first,
  the same tickets an hour after (a)'s start; (d) no night. Check: `## Tickets` rows R-226 and R-233; `.night/status.json`;
  `## State`.
- 2026-12-16 D-274 (Adrian, about 16:00, to `limen-rebuild-124`: "dobrze, tak dla informacji, to dzisiaj robimy przebieg
  nocny i niech trwa do 8:00, uruchom kiedy ci tylko wygodnie"; D-024's "when Adrian asks" for the night's first
  start): the night of 2026-12-16/17 runs `--until 08:00`, started by the main session once tickets are `ready`, by
  D-257's pattern: the session makes the next tickets whose dependencies are `done` `ready` with their `ticket.md`
  (protocol step 1, D-054 (1)), commits, pushes, runs D-024's preflight and starts `night.mjs`; while it runs, the
  session drafts the next `ticket.md` files outside the repository (`.night/drafts/`, D-102 (1)), and at the runner's
  end checks them at the new HEAD, makes them `ready` and restarts with the same `--until` (D-227 (2)), handing over
  between runs at 40–50 % of context (D-167, D-102 (5)). `limen-rebuild-124` makes R-237 and R-239 `ready` and hands over
  before the first start, its context near D-167's bound, so `limen-rebuild-125` starts the night. Check: `.night/status.json`;
  `## State`.
- 2026-12-16 D-275 (settled by `limen-rebuild-125` under D-183 and D-186, as D-269 (1) split R-082; Adrian's to
  overturn): (1) **Split of R-238.** D-269 (1) gave R-238 its inventory row and "every site that R-240's scans still
  count outside R-082's files". At R-237's commit `88d88f0d` the handler scan of D-269 (2) still counts 173 handlers in
  62 files: 39 in R-238's own files and 134 elsewhere (`seat/` 51; `src/integrations/` but Herdr 13, `src/project/`
  but the summary and `inherit.ts` 9, `src/research/` 8; `src/job/` 25 in files R-237 did not take, `src/runtime/`
  21, `hook/` 3, `src/main.ts`, `src/operation.ts` and `src/parser.ts` 4), with one untyped throw
  (`src/runtime/wrapper.ts`), one `JSON.parse` (`src/runtime/pi-api.ts`) and four casts (`src/job/job.ts` 2,
  `src/job/group-cabinet.ts`, `src/runtime/stream.ts`) beside them; about four times an M part. It is split
  along the code's seams: R-238 (M) keeps its inventory row's files; R-249 (M, `delegated`, `night`) every site of
  `seat/`; R-250 (M, `delegated`, `night`) every site of `src/integrations/` but `herdr.ts`, of `src/research/` and
  of `src/project/` but R-238's files; R-251 (M, `delegated`, `night`) every site of `src/runtime/`, `src/job/`, `hook/`
  and the rest of `src/` outside the other parts and R-082's files, so it depends on R-237, R-238, R-249 and R-250; R-082
  also depends on R-249–R-251. None has a migration, an API or a seat step; each lowers the baselines of the sites it
  removes (D-269 (3)) and takes R-236's handler forms. (2) R-238's four notes go with their files: R-226's (`seat/`) to
  R-249; R-228's (the doctor's tools and the four missing-path helpers) and R-229's (`readVisibility`) to R-250;
  R-234's (side failures recorded once, `hook/steering.ts` and `src/job/record.ts`) to R-251. (3) Stage 9 counts 40
  tickets, 6 / 33 / 1. Rejected: R-238 whole, about 150 sites in one night ticket; a split by ratchet, which would edit
  every file twice. Check: `## Tickets` rows R-082, R-238 and R-249–R-251 and their notes; `## Stages` → Stage 9 and
  the cost table; `## State` → Next.
- 2026-12-17 D-276 (settled by the night run of D-274 under D-183 and D-186, by D-133's method, as D-256 was; D-183:
  "By night the same filter applies"; Adrian's to overturn): R-246's `fails-before.mjs` run
  (`node_modules/.rebuild-review/R-246.fails`, 1192 of 1193, against `de1a5365`'s code with R-246's tests) failed "the
  status line names three of five running jobs and counts the other two" (`test/hook/wake.test.ts`), a test R-246
  does not change, in code it does not change, in its cleanup: `ENOTEMPTY: directory not empty, rmdir
  '…/limen-wake-five-…/.limen/refusals'`. Not rerun for a green result (D-029, z. 17): (1) 10 runs of the file alone on
  R-246's tree, 10 of 10 pass (72 of 72 each, about 70 s; R-246 `ticket.md` → Decision 4); (2) finding A-118 (medium,
  `fix`), the session's reading from the code: the hook's sweep runs from `setInterval` without an await, the
  `session_shutdown` handler waits for no sweep already running, and a sweep's side failure writes the process's
  refusal file through `keepFailure` (R-234 Decision 1), so a sweep that meets the test's removal can write into the
  folder `rm` is emptying; R-238 made more reads fail named; (3) a new ticket R-252 (stage 9, S, `delegated`,
  `night`, after R-246, `planned`): a reproduction that has the sweep fail a read during the removal after the
  shutdown and fails before the change, then the fix at the cause it shows; (4) R-246's gate passed on the same code
  (4500 of 4500, tools 872 of 872), so R-246 goes on to its review. Its `fails-before.mjs` exit 0 came from that
  failure alone: the tool copies every new and changed file of `test/`, `test/plant.ts` included, so for a change of
  tests only no test of it fails in the copy, and the proof that its tests fail before it is the implementer's
  in-tree run, as AC-8 says and as R-242's was. A failure of this test in another step of R-246 is again a D-029
  finding, which goes to Adrian as the same step failed twice (z. 1). Why: the sources predict the answer (D-186), and
  the failure lies in code R-246 does not execute. Cost: one more S ticket in stage 9 (41, 7 / 33 / 1). Check:
  `audit.md` → A-118; `## Tickets` row R-252; R-246's Decision 4; `## Stages` → Stage 9 and the cost table.
- 2026-12-17 D-277 (settled by the night run of D-274 under D-183 and D-186, from R-247's implementer's `BLOCKED`;
  Adrian's to overturn): `limen github doctor` cannot exit 0 on any test fixture without a change of `src/`: the CLI
  runs the doctor on its default seat (`src/commands/github-read.ts` → `githubDoctor(repoRoot(cwd), out)`;
  `src/integrations/github-doctor.ts`: `/opt/limen`, `/usr/local/bin/limen`, `/usr/local/bin/herdr`,
  `/etc/systemd/system/limen-github.service` and `/etc/sudoers.d/limen-github`, the last two owned by uid 0, and a
  poller's uid distinct from the worker's that owns the poller's files), which a test's own account cannot build.
  (1) R-247 lands the other twelve success tests, and `WITHOUT_SUCCESS_TEST` keeps `github doctor` alone with that
  reason (R-247 Decision 3). (2) A new ticket R-253 (stage 9, M, `delegated`, `night`, after R-247 and R-250, which
  takes the doctor's handlers by D-275 (2); `planned`, its `ticket.md` by day): the doctor's seat comes from a value a
  test can build, read only in test mode, its uid-0 checks ask for the seat's root owner, and the doctor's success test
  through the CLI brings the list to zero; its `ticket.md` shows that no knob of it reaches the seat's doctor run, as
  the change touches what a security check reads. Rejected: R-247 waits for R-253, which holds twelve tests that need
  nothing of it; R-247 changes `src/`, outside its scope. Why: a split is the session's (D-183), and the sources
  predict it (D-076: the list may only shrink; one change per ticket). Cost: one more M ticket in stage 9 (42, 7 / 34 /
  1). Check: `## Tickets` row R-253; R-247 `ticket.md` → Decision 3; `## Stages` → Stage 9 and the cost table.
- 2026-12-17 D-278 (settled by `limen-rebuild-127` under D-183 and D-186, as D-269 (1) and D-275 split R-082 before;
  Adrian's to overturn): (1) **Split of R-082's remainder.** A read-only inventory at `031271bf`
  (`limen-rebuild-127`'s scratchpad, `R-082-left.md`; not tracked) finds about 25 of the 33 notes and items that name
  R-082 done by R-225–R-253, `node --test test/structure.test.ts` 116 of 116, and every ratchet at its baseline, the
  only ones above zero `CASTS.runtime` 1 and the debt suppressions 3, all in `src/picture/frontmatter.ts`. What is
  left is more than one M part: about ten files of `src/`, `biome.jsonc`, about 25 test files of annotated
  `JSON.parse` reads, and R-246's and R-252's test waits, whose clock alone is about L. It is split along the code's
  seams, each part `delegated` and `night`, none with a migration, an API or a seat step: R-254 (M) the lint
  configuration (`biome.jsonc`'s override of the deleted `src/commands/keeper.ts`, its comments that name a person and
  the keeper, `CONTRIBUTING.md`'s sentence on the override) and the front-matter parser's three split functions and its
  cast, so the debt suppressions and `CASTS.runtime` reach zero; Picture keeps its own parser module, as
  `src/spec/front-matter.ts` and R-080 Decision 1 already say (D-269 (5) 9); R-255 (M) every `HANDLER_EXCEPTIONS` entry
  pinned to its count (R-238's note), the four catch-alls R-251's note names narrowed or kept each with its reason
  (`readOnlyEffect`, `takenState` and `startRound` are catch-alls by R-045 Decisions 12 and 17), and `branchTip`
  (`src/project/git.ts`) telling a missing branch from a failed read; R-256 (M, tests only) the annotated
  `JSON.parse` reads of `test/` through the boundary's validators and the cast scan counting such an annotation (R-239's
  note); R-257 (S) the wrapper's stdout decoder as a function a test feeds cut chunks, a seam of `finalizeJob` before its
  transition (R-246's notes (2) and (3)) and the five wake fixtures that write `progress.json` without `lastTool`
  (R-252's item (5)); R-258 (L) Limen's own time limits on a clock a test can drive, the spawn's handshake bound included
  (R-246's note (1), R-252's item (4)), its `ticket.md` after its own inventory by day (D-161 (b)), since the wrapper,
  the start queue and the criteria runner run in child processes that a test starts through `bin/limen`. R-082 (M)
  keeps the last part: the end of `UNTYPED` (a Node system error gets the environment class, D-269 (5)'s choice 3, its
  code named in R-082's `ticket.md`), the unreachable `BAD_PRIORITY`, every scan asserting zero or its final exception
  list, the comments that say "until R-082" and `src/system-error.ts`'s header; it depends also on R-254–R-256. R-257
  and R-258 touch no ratchet, so R-082 does not wait for them; R-081, which writes the docs from the final code, also
  depends on R-257 and R-258. (2) Each part's `ticket.md` names the notes of `## Tickets` it takes, as D-269 (1) said;
  a sentence that a part's own change makes false in `docs/` or `CONTRIBUTING.md` changes in its commit (D-269 (5) 10).
  (3) Stage 9 counts 47 tickets, 8 / 37 / 2. Rejected: R-082 whole (about two nights in one ticket); R-257 folded into
  R-255 (disjoint files, so no saving, and a larger review). Check: `## Tickets` rows R-082, R-081 and R-254–R-258;
  `## Stages` → Stage 9 and the cost table; `## State` → Next.
- 2026-12-17 D-279 (Adrian, about 18:00: "zgodnie z rekomendacjami", to Q-184 and Q-185, asked by `limen-rebuild-127`
  with a push; the sheet `.night/sheets/Q-184.md` version 2, after D-250 (4) (b)'s check of version 1): (1) **Q-184
  (a)**, R-085's final help (D-104): `limen seat sweep`'s summary is "end dead jobs, resume quota jobs; prune, retire,
  close old tabs daily; --install: every minute" and `limen migrate`'s "move older job records, tickets and the board
  to the current formats; --dry-run writes nothing" (each at most 94 characters, on the line below its usage). The
  sheet's last section, settled by the session under D-183 and D-186 and listed in the same message, goes with it to
  R-085's `ticket.md` → `## Decisions`: `limen github connect`'s summary "let @limen mentions on this project's GitHub
  origin reach its registered coordinator" (T-19's usage criterion); the table of old names removed (T-18); T-18's
  words out of identifiers and user-facing text, data an older Limen wrote still read (a `limen migrate` step with a
  fixture test, or a named old-word constant on the scan's exception list with its reason); "owner-facing
  coordinator" and the group's "lead" → "coordinator"; T-18's scan over text, identifiers and the generated help, and
  the glossary test of seat, land and wake; the seat tools' lines within 100 characters; `CHECKOUT_BEHIND` naming the
  target branch and `RUN_NOT_PASSED` for a run `not run` naming its reason's step; `PiFooter*` kept. R-085 keeps the
  mode `pair` and its `Run` becomes `night` once its `ticket.md` holds this entry (D-054 (3)). (2) **The word plant in
  `test/`** (`test/plant.ts` and about 2000 uses in 144 files), settled by the session under D-183 as the sheet's item
  4: a new ticket R-259 (stage 9, M, `delegated`, `night`, `planned`) renames it to T-18's "project" before R-085,
  which depends on it, so R-085's review is not a review of a mechanical rename. (3) **Q-185 (a)**: the night of
  2026-12-17/18 runs by D-257's pattern, `--until 08:00` (the sheet's example hour), started after D-024's preflight with
  R-257 and R-254 `ready`; while it runs the session drafts R-255's, R-256's, R-082's, R-259's and R-085's `ticket.md`
  in `.night/drafts/` (D-102 (1)), and at the runner's end checks them at the new HEAD, makes them `ready` and restarts
  with the same `--until` (D-227 (2)). Check: R-085 `ticket.md` → `## Decisions`; `## Tickets` rows R-085 and R-259;
  `## Stages` → Stage 9 and the cost table; `.night/status.json`; `## State`.
- 2026-12-17 D-280 (settled by `limen-rebuild-127` under D-183 and D-186, as D-275 split R-238; Adrian's to overturn):
  R-085's scope after D-279 (1) holds T-18's words in about 40 files of `src/`, `hook/`, `seat/`, `bin/` and
  `templates/` (`PLANT_LIMITS` 36 and `PLANT_ROUTES` 31 uses among them), the data an older Limen wrote that holds one
  (a GitHub job's `task.md` marker, Picture's node kind, the group run file's `lead`), T-18's scan, and beside them the
  table of old names, the final help, the seat tools' lines and two refusals: about two M parts. (1) **Split**: R-085
  (M, `pair`, `night` by D-054 (3) with D-279 (1) in its `## Decisions`) keeps the texts: the table of old names
  removed with a `limen migrate` report of the removed names a project's own text still uses (its migration), the
  final help, the seat tools' lines, the two refusals and, last, T-18's scan and the glossary test, so it depends on
  R-260; R-260 (L, `delegated`, `night`, after R-259) takes T-18's words out of identifiers and texts and reads the old
  data in both forms or rewrites Picture's map through `limen migrate`. A delegated ticket depends on no pair ticket of
  its stage (D-011), so the scan, which must follow the renames, stays in R-085. R-081 also depends on R-260.
  (Corrected 2026-12-18 by `limen-rebuild-127`: the first text gave R-260 the scan and put it after R-085, against
  D-011; the rows, `Next` and both `ticket.md` files held the corrected order, which the night followed.) (2) R-082, R-085 and R-260 are `ready (D-NNN)` with their `ticket.md` (D-054 (1)), so one
  restart of the night of D-279 (3) holds every part. (3) Stage 9 counts 49 tickets, 8 / 38 / 3. Rejected: R-085 whole
  (one review of a few hundred renames, a migration and the help texts). Check: `## Tickets` rows R-085, R-260, R-081;
  `## Stages` → Stage 9 and the cost table; R-085 and R-260 `ticket.md`.
- 2026-12-18 D-281 (settled by `limen-rebuild-128` under D-183 and D-186, as D-275, D-278 and D-280 split before; Adrian's
  to overturn): (1) **Split of R-258.** Its inventory (`evidence/inventories/R-258.md` at `f3e37a0c`, §7) estimates
  about 800–1,000 changed lines over about 25 files, "more than one M … about L", too large for one review and one
  night's run. It is split along the code's seams, each part M, `delegated` and `night`, none with a migration, an API
  or a seat step: R-258 keeps the clock (`src/clock.ts`, the test knob `LIMEN_CLOCK` naming a clock file, a frozen
  clock in every test project) and the spawn's handshake on it (L11); R-264 the wrapper's limits and the TERM's grace
  at every site (L1–L3, L5, L6), after R-258; R-265 the start queue's thresholds and settle and a Check's limit (L7, L9,
  L10), after R-264; R-266 the six other limits tests wait out (M1–M6, the inventory's §1.3 and §4.9: the row says
  Limen's own time limits, and T-31 (4) forbids real waiting) and a scan that holds the class at zero, after R-265.
  R-081 depends on all four. (2) The stall tick and the start queue's poll (L4, L8) stay real polls with their knobs
  (§4.3): they bound how soon a change is seen, not how long a job may run. (3) Each part's `ticket.md` holds the
  session's choices of the inventory's §4 in its `## Decisions`. (4) Stage 9 counts 52 tickets, 8 / 42 / 2. Rejected:
  R-258 whole (about 25 files in one review); M1–M6 left out (the row's words and T-31 (4) take them). Check:
  `## Tickets` rows R-258, R-264–R-266 and R-081; `## Stages` → Stage 9 and the cost table; the four `ticket.md`.
- 2026-12-18 D-282 (Adrian, about 10:55, to Q-186, Q-187 and Q-189, asked by `limen-rebuild-128` with a push; the sheet
  `.night/sheets/Q-186.md` version 5, after two D-250 (4) (b) checks): (1) **Q-186**, his words: "niech README mówi że to
  jest limen overmenta, ale to wersja zmodyfikowana i rozbudowywana przeze mnie": `README.md` opens by saying that this is
  the upstream's Limen, written as T-39's pointer link (`[`overment/limen`](https://github.com/overment/limen)`, the exact
  form of the attribution exception), modified and extended in this repository; the banner goes. Settled by the session
  under D-183, Adrian's to overturn: (b)'s one labelled line to the author's material stays, as his framing credits the
  upstream first; the fork's owner is named by the repository, not by a person's name in the text (T-21: `PEOPLE` holds
  his name too; an attribution token for it only if he asks). (2) **Q-187**, his words: "ja dokumentacji nie czytam, ale
  agent powinien wiedzieć na co pozwala ten setup": the docs' reader is an agent, so (a): a reference with every fact
  checked against the code, the generated sections (the sheet's item 7) and `SECURITY.md`'s boundaries and accepted
  risks (item 1); no guides (AU-230's form for people is not taken). Settled by the session under D-183 (z. 24, a route to
  the note): every pointer of `templates/` to Limen's own docs names a file of the Limen package, as
  `templates/picture/CONTRACT.md` does, since `templates/manual.md`'s `limen/docs/remote.md` and the group manual's
  `docs/groups.md` read as a project's own `docs/`; the part that holds the file pointed at takes it. (3) **Q-189**, his
  words: "adrian-rebuild zostało zrobione tylko na potrzeby przebudowy do wersji a1.0.0. Wszystko co później będzie robione
  na nowych branchach": work goes on after the rebuild, on new branches, so (b), the sheet's recommendation for further
  work: at the closing gate, after `a1.0.0`, `main` fast-forwards to it, done by the session after Adrian's explicit yes
  at that gate, with a one-time exception of the `pre-push` hook in a `Tools:` commit with its test; and
  `seat/deploy.ts` deploys commits of `main` (today `BRANCH = "adrian-rebuild"` refuses any other commit with
  `NOT_ON_BRANCH`, so no other branch's work could be deployed): a new ticket R-267 (stage 9, S, `delegated`, `night`;
  `a1.0.0` itself is deployed by `a0.8.0`'s script from `adrian-rebuild`, the next release by `a1.0.0`'s from `main`,
  its seat step written with its `ticket.md`); the docs name `main` as the branch to clone. (4) The sheet's settled list
  holds with these answers: items 1–12, the former Q-188 (`SECURITY.md`) and Q-190 (`package.json`'s `author`) among
  them; item 3's GitHub step (private vulnerability reporting, off today) goes into `## Deployment` with R-081. (5)
  R-081's split by item 11 with (a): R-261 (generated sections, M), R-262 (the job and command docs, M), R-263 (the setup
  and seat docs with the name scans, M), each `delegated` and `night`, `ready (D-282)` once its `ticket.md` exists, all
  three after R-258 and R-264–R-266, R-263 also after R-267; R-081 (`pair`, M) keeps `README.md`, `CONTRIBUTING.md`,
  `SECURITY.md`, the ticket template and `package.json`, its `Run` `night` once its `ticket.md` → `## Decisions` holds
  this entry (D-054 (3)). (6) Stage 9 counts 56 tickets, 9 / 46 / 1. Check: `## Tickets` rows R-081 and R-261–R-263,
  R-267; `## Stages` → Stage 9 and the cost table; R-081 `ticket.md` → `## Decisions`.
- 2026-12-18 D-283 (Adrian, about 19:15: "zgoda na rekomendację", to Q-191, asked by `limen-rebuild-129` with a push;
  the sheet `.night/sheets/Q-191.md` version 2, after D-250 (4) (b)'s check of version 1): the night of 2026-12-18/19
  runs with `--until 08:00`, started after R-265's commit and D-024's preflight, with the tickets R-266, R-261, R-262, R-267
  and R-263, in protocol step 1's order (each `delegated` and `night`; R-261–R-263 and R-267 `ready (D-282)` with their `ticket.md`, written by
  `limen-rebuild-129` from D-282 and `evidence/inventories/R-081.md`); R-081 waits for its `ticket.md` by day, as it
  depends on R-261–R-263. Rejected: (b) a night until 03:00, which keeps the morning's 5-hour window but loses about 5 h
  of work; (c) no night. Check: `.night/launcher.log`; `## State`.
- 2026-12-19 D-284 (settled by `limen-rebuild-129` under D-183, as D-212 was; amends D-212's value; Adrian's to
  overturn): `night.mjs` sets `BASH_MAX_TIMEOUT_MS=3600000` (60 minutes) in each `claude -p` run's environment, and at
  night the main session passes the Bash tool's `timeout` of 3600000 ms to the gate and to `fails-before.mjs`
  (`## Agents`, protocol step 4). Why: in the night of D-283 R-266's gate was killed at D-212's 1800000 ms (its tests
  ran 15–65 % slower than by day; the gate with `tsc`, Biome and the tools' tests about 36 minutes) and the night ended
  `cannot-wait` with nothing committed; by day the gates of R-264–R-266 took 26.6–32.8 minutes of tests. A cap below
  3600000 in Claude Code would cut the gate loudly (exit 143, no verdict), as D-212's bound did. Rejected: a faster gate
  in shards (D-212's reasons stand); nights without a gate (no night could commit). Check: `node --test
  adrian-rebuild/tools/test-night.mjs` (the test "D-212, D-284: …"); `evidence/night-bash-limit-60/`.
- 2026-12-19 D-285 (settled by `limen-rebuild-131` under D-183 and D-186, each part Adrian's to overturn; the close of
  stage 9 and of the rebuild, before his answers to Q-192 and Q-194): (1) **The cold read** of the rebuild prompt's
  stage 6: seven fresh read-only readers at `2341fba8`, one part of `plan.md` or `changes.md` each, 32 blocking and 53
  minor remarks, every one fixed in the files or settled here (`evidence/cold-read-5.9.md`); `changes.md` gains a
  reading preamble and its entries stay as committed. (2) **Test mode** (A-119, high): the course check's Q3 is the
  session's, since the fix goes the way A-025 decided and accepting the risk is not proposed: R-268 (S, `delegated`)
  before the tag makes test mode hold only where Limen's own package does not lie in a folder of root's, so the
  release ignores every knob, and `SECURITY.md` says so. High: a guarantee of G2 (A-025) that holds only while no
  caller sets one variable, so by convention rather than code, though the damage is bounded (no write credential, the
  egress list). It overturns the sessions' readings of an accepted test-mode boundary (R-126 `ticket.md` → D-052 (3),
  which predates test mode; R-253 `ticket.md` → G2's accepted risk): no decision of Adrian's accepted it. Before the
  tag by priority 1, by stage 6's condition that every finding has a final status, and as Adrian rejected "the ticket
  after the rebuild" for R-221 (D-267 (5)), against his wish to close the improvement and work on the projects
  (D-260): with R-269 and (4), about a day. Rejected: the fix after a1.0.0 (the release would state a boundary
  one variable turns off), the risk accepted (Adrian's, not proposed), a guard on the command's text (A-029, z. 14).
  (3) **CI** (A-120, medium): `.github/workflows/check.yml` stops `npm run check` at 20 minutes on a 4-core runner,
  under a forecast from D-284's 26.6–32.8 minutes of tests in R-264–R-266's gates, and Actions are on (whether a push
  of `main` starts it is unproven: GitHub lists no workflow and no run yet); AU-228 kept CI at gate 2, so R-269 (S,
  `delegated`) before the tag gives the limit a value with its basis, and weighs running the check on pushes of
  `adrian-rebuild` too, so that the runner's time and result are known before `main` moves. (4) **D-196 (3)'s `Tools:` change** of `same-task.mjs` (its coordinator started with `coordinatorHooks()`, no
  `LIMEN_PACKAGE`), never made, is made before the tag in D-105's form, with its test and a `rebuild-reviewer` review.
  (5) **D-160 (2) at the close**: stage 9's steps run `seat/deploy.ts`, the same-task runner and `seat-check.mjs`;
  their runs on stubs are the gate's at the closing commit (`test/seat/deploy.test.ts`; `tools/test-same-task.mjs`,
  `tools/test-seat-check.mjs`), as at stage 7. (6) **What ends the rebuild**: the commit `Stage 9: close` with a green
  gate on it, the local tag `a1.0.0`, `main` moved as Q-192's answer says, and this decision with Adrian's answers.
  The course check of gate 5.9 (`evidence/course-5.9.md`) is also the close's (D-259 (1), D-260 (4)), since gate 5.9
  is the close. The seat steps 9.0–9.5 and 9.1's measurements follow without the rebuild waiting for them (D-160 (1),
  D-260 (3)); the course check's Q2 is answered by D-260 (3). (7) **The course check's dispositions**: the 16 `Vision:`
  lines of its §3 that fit no sentence read as `Vision: none — <the ticket's Sources>` (taste rules, D-282's docs,
  D-204's forecast), and the 16 weak ones stand; `audit.md`'s final status is the closure `tools/course.mjs` computes
  from ticket status (fix findings closed by their tickets, `check.mjs` → `course:`), with `rejected` and
  `accepted-risk` carrying their reasons, and no hand-written copy of it (A-085); T-01's `Check` now names the scan of
  D-269 (2) (`taste.md`); step 0.2 names each script's branch. (8) **Open points**: the 44 of class (a) in
  `evidence/gate-5.9-inventory.md` → §4 and its 87 open review notes, none critical, are work after a1.0.0 on new
  branches (D-282 (3)) and material for Adrian's file of v1.x candidates (D-260 (3)); so are the cold read's open items
  for that work (the `Settled` column of `## Engine facts`, `seat/deploy.ts`'s texts of R-267 OP 1). (9) **Record
  corrections**: a0.8.0 was deployed on 2026-12-13 from about 22:45 CET (`state-log.md`), not on 2026-12-12 as D-265
  (1) says; D-012's deadline became moot under D-113 (paused projects, the risk not live) and ended with a0.5.0;
  D-210 replaced D-043 (1)'s route flags (now removed names), D-282 (3) with R-267 replaced D-008 (2)–(3)'s branch,
  and D-220 (3)'s digest replaced D-015's full reading of Part B; D-132's `<fix>` is `2bbabd33`, and D-086's "(a)" is
  `evidence/handover/review.md` line 76; whether the bridge's sources were ever unpacked into `input/vendor/` is not
  recorded (`input/` is local); D-088's place, D-142's sheet items "V-1 (a)" and the `removed by R-NNN` markers of
  `templates/` stay as they are. (10) Stage 9 counts 58 tickets, 11 / 46 / 1. (11) The cold read's remark 4.2, that
  gate 5.4's inventory §2 (13 points in 6 tickets) and A-091's `accepted-risk` never reached Adrian, is wrong: D-146
  took `evidence/gate-5.4-placement.md`, which places each as "no change" with its reason; only gate 5.3's D-104 had
  also confirmed its §2 in words, so nothing is asked again. Check: `evidence/cold-read-5.9.md`;
  `audit.md` → A-119, A-120; `## Tickets` rows R-268 and R-269; `## Stages` → Stage 9 and the cost table; `## State`.
- 2026-12-19 D-286 (Adrian, about 23:25: "zgodnie z rekomendacjami", to Q-192 and Q-194, asked by `limen-rebuild-131`
  with a push; the sheet `.night/sheets/Q-192.md` version 3, after two D-250 (4) (b) checks): (1) **Q-192 (a)**, his
  explicit yes of D-282 (3): after the tag `a1.0.0` and a green gate on its commit, the session makes the `Tools:`
  commit with the `pre-push` hook's one-time exception for `a1.0.0`'s SHA and its test, installs the hook again and
  pushes `main` by fast-forward to `a1.0.0`, before his step 9.0, so that a rollback by 0.7 works from the deployment
  on. Rejected: (b) `main` to `a1.0.0` only after 9.0–9.3 (a second push at the moment of a failure, `main` on
  `a0.8.0`'s old CI limit); (c) `main` to `a0.8.0` at the gate and to `a1.0.0` after 9.3 (two pushes, the old CI limit
  meanwhile). (2) **Q-194 (a)**: stage 9's settlements stand, none overturned: the 106 points in 43 tickets and the 5
  night defaults (R-227 Decisions 3 and 4, R-259 Decision 2, R-260 Decision 2, R-085 Decision 2) of
  `evidence/gate-5.9-inventory.md` §1–§2, D-267 (7), D-268–D-271, D-275–D-278, D-280, D-281, D-284, the session parts
  of D-279 and D-282 (1), (2), and D-285 (1)–(11). Check: `## State` → Next; after the close, `git log --grep='^Tools:'`
  and `git ls-remote origin refs/heads/main` against `git rev-parse a1.0.0^{commit}`.
- 2026-12-20 D-287 (settled by `limen-rebuild-132` under D-183 and D-186 by D-133's method, as D-276 was; Adrian's to
  overturn): R-268's gate (`node_modules/.rebuild-review/R-268.gate`, 4642 of 4643, tools 873 of 873) failed "a spawn
  from an environment that holds LIMEN_TIMEOUT_MS=1000 starts a job on its route's time limit, which outlives 1 s"
  (`test/cli/spawn.test.ts`), the deadline steer counted twice. Not rerun for a green result (D-029, z. 17): (1)
  measured: the file alone on R-268's tree, 2 of 10 runs with one failure; the test alone, 1 of 20 on R-268's tree and
  3 of 20 on a copy of `6f365115`'s tree without R-268 (R-268 `ticket.md` → Decision 2); (2) finding A-121 (medium,
  `fix`), shown in the code: the test lists every file of the job's steer inbox, and `atomicWrite`'s `exclusive` links
  its temp onto the entry before it removes it, so a listing between them holds the envelope twice, while the hook
  delivers only the numbered entries; `test/runtime/wrapper.test.ts` and `test/hook/wake.test.ts` list the inbox the
  same way; (3) a new ticket R-270 (stage 9, S, `delegated`, `night`, `ready`): one helper of the tests reads the
  numbered entries, with a test that fails before it, before the tag by stage 6's condition that every finding has a
  final status, as D-285 (2) placed A-119; (4) R-268's gate runs once more, and a failure of this test in it is again a
  D-029 finding, which goes to Adrian as the same step failed twice (z. 1). Why: the failure is at `6f365115` without
  R-268's change, and R-268's code is not on the path of the race. Cost: one more S ticket in stage 9 (59, 12 / 46 /
  1). Check: `audit.md` → A-121; `## Tickets` row R-270; R-268's Decision 2; `## Stages` → Stage 9 and the cost table.
- 2026-12-20 D-288 (settled by `limen-rebuild-133` under D-183 and D-186 by D-133's method, as D-287 was; Adrian's to
  overturn): the closing gate at `9dd46fef` (`evidence/gate-time-a1.0.0.md`, committed as it ran: exit 1, 4648 of 4649,
  tools 874 of 874, 25290.7 s) failed "a side failure kept for the next event is recorded once when two tool results
  come at once" (`test/hook/steering.test.ts`) in its cleanup with `ENOTEMPTY`, and the file's process stayed
  open for about seven hours, until the main session ended it at 10:40. Not rerun for a green result (D-029, z. 17):
  (1) measured: the test alone, 20 runs, none failing; the file, 40 runs four at a time, one failing in a sibling
  test with the same `ENOTEMPTY` and open until `timeout 120`; (2) finding A-122 (medium, `fix`), shown in the code and
  by two probes on Node 26.13.1: a test's `after` hooks run in the order registered and the first that throws skips
  the rest, so `jobSession`'s folder removal runs before `session`'s hook shutdown, while the hook's watcher and sweep
  still write in `steer/`; and an `unref()`ed recursive watch holds the process once a subfolder appears after that
  call, so a hook never shut down keeps its file open, and the gate has no bound on a file (D-216); in Limen the
  watchers close at `session_shutdown`, which Pi awaits on every path (E-22), so the code needs no change; (3) a new
  ticket R-271 (stage 9, S, `delegated`, `night`, `ready`): each test of `test/hook/` that starts a hook session over a
  temporary project shuts it down before the folder is removed, with a test that fails before the change, before the
  tag by stage 6's condition that every finding has a final status, as D-287 placed A-121; (4) the closing gate runs
  again at the commit after R-271, and a failure of a test in it is again a D-029 finding, which goes to Adrian as the
  closing gate failed twice (z. 1). (5) Record corrections from the a1.0.0 runbook's draft, each checked in the code:
  9.2's `/compact` cannot be typed in a team job or a research run, since both run Pi with `--mode json`
  (`src/runtime/engine.ts`, `argvFor`), so R-220's seat reading waits for a threshold or overflow compaction there and
  stays `unmeasured` until one happens; and 9.1's same-task runner starts `pi` from `PATH` unless `--pi` names one
  (`adrian-rebuild/tools/same-task.mjs`), which the agents' account has no longer had since 5.20, so 9.1's command names
  root's Pi, completed by the session that runs 9.1 from the seat's readings. Rejected: `rm`'s `maxRetries` in
  `inTemporaryProject`, which hides the live writer and can leave the folder recreated after the removal; a change of the
  hooks' watchers, which hold nothing in Limen (E-22); a time bound in `gate.mjs`, rejected as (b) of D-216. Why: the
  failure is in tests unchanged since R-259 (2026-12-18) and in no code of R-268–R-270. Cost: one more S ticket in stage
  9 (60, 13 / 46 / 1). Check: `audit.md` → A-122; `## Tickets` row R-271; `## Stages` → Stage 9 and the cost table;
  `## Deployment` → 9.1 and 9.2.
- 2026-12-20 D-289 (Adrian, about 14:25: "Actions Enabled", to Q-195, asked by `limen-rebuild-132` with a push and again
  by `limen-rebuild-133` in the form of D-250, the sheet `.night/sheets/Q-195.md` version 2 after one D-250 (4) (b)
  check): **Q-195 (a)**: he turned on the repository's workflows in GitHub's Actions tab, so a push runs
  `.github/workflows/check.yml`. Before it no push or pull request had ever started a run, though GitHub listed the
  workflow as `active` after the push of `main` (12:17) and Actions were on (`actions/permissions`). The session reads
  the first run with `gh run list --repo adrianmalata/limen` and `gh run view <id>` and records its time and conclusion
  in `## State` as R-269's proof (`changes.md` R-269's Measurement names M-10); a failure that is not the time limit is
  a finding for Adrian (R-269 `ticket.md` → Out of scope). Rejected: (b) CI off, which leaves R-269 without its proof
  for good; (c) after the deployment, which only moves the proof. Check: `gh run list --repo adrianmalata/limen`; `## State`.
- 2026-12-20 D-290 (Adrian, about 15:05: "zgodnie z rekomendacją", to Q-196, asked by `limen-rebuild-133` in the form
  of D-250, the sheet `.night/sheets/Q-196.md` version 3 after two D-250 (4) (b) checks): **Q-196 (c)**, a fix of
  stage 9 (`## Stages` → Closing a stage: "A fix is a ticket in the same stage and a PATCH tag"). The repository's first
  CI run (`50631257302`, push `4e102f44`) failed at `npm run check`, not on the time limit, for three causes: (1) 505 of
  527 entries of its log refuse the Node of `actions/setup-node` (mode 777) with `ENGINE_UNSAFE` (`nodeWriter`, A-025);
  (2) three assertions expect Node 26's `EISDIR` message, while CI runs Node 24, which `package.json` supports (`>=24`);
  (3) the GitHub doctor reads its sudo policy file with `stat` outside its own T-01 rule (`checkRead`), so an account
  that cannot reach `/etc/sudoers.d` ends it `SYSTEM_FAILED` (on the seat only before the setup grants `--x`; the
  module is not connected there, 5.17). Finding A-123 (medium, `fix`); a new ticket R-272 (stage 9, M, `delegated`,
  `night`, `ready`) fixes the three in R-269's order: its commit on `adrian-rebuild`, the laptop's gate and review, then
  a green run of the check on GitHub's runner before `main` moves; then the PATCH close: the gate at the closing commit,
  the local tag `a1.0.1`, a `Tools:` change of the `pre-push` hook's release SHA to `a1.0.1`'s with its test and
  review, and the push of `main` by fast-forward from `a1.0.0` to `a1.0.1` (D-286 (1)'s form); the seat deploys
  `a1.0.1` by the runbook with its SHA. Rejected: (a) a ticket after a1.0.0, which leaves three findings without a final
  status against the rebuild prompt's stage 6, D-267 (5) and D-285 (2); (b) the same with CI off, which also reverses
  D-289; (d) the fix on `adrian-rebuild` alone, with no PATCH tag, which leaves the seat and `main` without it. Cost:
  one more M ticket in stage 9 (61, 13 / 47 / 1), about 2–4 hours. Check: `audit.md` → A-123; `## Tickets` row R-272;
  `## Stages` → Stage 9 and the cost table; `gh run list --repo adrianmalata/limen`; `git rev-parse a1.0.1`.
- 2026-12-20 D-291 (settled by `limen-rebuild-134` under D-183 and D-186 by D-133's method, as D-287 and D-288 were;
  Adrian's to overturn; D-227 (3) for the second failure of R-272's step): the run of the check on GitHub's runner for
  R-272's commit (`50642560459`, the push of `0135af04`) ended `failure` at `npm run check` after 37 min 18 s, under the
  120-minute limit: tests 4654, pass 4644, fail 1, skipped 9; R-272's three causes are gone (its Node step passed, no
  `ENGINE_UNSAFE`, `EISDIR` or doctor `EACCES` in the log). The one failure, "T-05: once a worker's limen ask has
  returned, the job ends needs-decision while its next call is pending" (`test/cli/ask.test.ts`), lost its `sigterm`
  event: the log shows the wrapper's "TERM sent to process group", then the fake engine's crash on `mkfifo` killed by
  `SIGTERM` in `block`. Not rerun for a green result (D-029, z. 17): (1) measured: the test alone on the laptop, 20
  runs, none failing; (2) finding A-124 (medium, `fix`), shown in the code and by a probe on Node 26.13.1: `block`
  (`test/fake-engine.mjs`) makes its FIFO with a synchronous `mkfifo` in the engine's process group, so a TERM to that
  group in the window kills the child, `execFileSync` throws and the engine ends before its handler records
  `sigterm`; a child in a process group of its own, awaited, lets the handler run; Limen's code is not on the path, and
  Pi's real next call spawns no child; (3) a new ticket R-273 (stage 9, S, `delegated`, `night`, `ready`): `block`'s
  `mkfifo` runs in its own process group and is awaited, with a test that fails before the change, before `main` moves,
  as D-290 placed A-123; (4) then the run of the check on GitHub's runner for R-273's commit must end `success` before
  the PATCH close goes on (the closing gate already ran at `0135af04`: exit 0, 4654/4654, tools 874/874, M-10 1646.6 s,
  `evidence/gate-time-a1.0.1.md`; it runs again at R-273's commit), and a failure of a test there goes to Adrian, as the
  same step failed a third time (z. 1). Rejected: a retry of the test or of CI (z. 17, T-31); creating the FIFO at the
  engine's start, which moves the window to the start, where a time-limit TERM can still meet it; R-272's runner
  result taken as enough, which leaves a known flaky test in the gate CI runs on every push. Why: the failure is in the
  tests' fake engine, unchanged in its `block` since R-246 (2026-12-17), and in no code of R-272. Cost: one more S
  ticket in stage 9 (62, 14 / 47 / 1) and one more run on the runner, about 40 minutes. Check: `audit.md` → A-124;
  `## Tickets` row R-273; `## Stages` → Stage 9 and the cost table; `gh run list --repo adrianmalata/limen`.
- 2026-12-20 D-292 (settled by `limen-rebuild-134` under D-183 and D-186; record corrections from the cold read of the
  parts written after D-285 (1), before gate 5.9's question Q-197; Adrian's to overturn): (1) D-291's "Why": `block` is
  unchanged since R-028 (`fe092f9c`, 2026-11-23), not since R-246; R-246 and R-259 changed other parts of
  `test/fake-engine.mjs`. (2) The evidence files hold the runs that replaced them: D-291 (4)'s gate at `0135af04` is `git show
  3c29d010:adrian-rebuild/evidence/gate-time-a1.0.1.md`, and D-288's failing gate at `9dd46fef` (and A-122's) is `git
  show 86adf9a5:adrian-rebuild/evidence/gate-time-a1.0.0.md`. (3) D-288 (4)'s "the commit after R-271" is R-271's own
  commit, `6472473e`; D-290's "the gate at the closing commit" ran at `dd1645f6` (R-273), since `Stage 9: close
  (a1.0.1)` changes only the plan and `evidence/`, as at a1.0.0. (4) Counting under D-291: its "second failure" and
  "third time" count failures of D-290's step, a green run of the check on GitHub's runner before `main` moves: the
  first was `50631257302` (A-123), the second `50642560459` (A-124), so a third would have gone to Adrian; A-124's
  "the second CI run" means the same. The other runs before R-272's change (`50633443691`, `50636866608`,
  `50637076909`) failed for A-123's causes and decided nothing new. The runs are recorded in `## State` and in
  `gh run list --repo adrianmalata/limen`, not in a tracked file. (5) `changes.md`: R-272's Measurement names a run
  that failed; `main` moved on R-273's run under D-291; R-269, R-272 and R-273 stay `unmeasured` there, as the entries
  are append-only, while M-10 on the runner (38.7 min, `50653915682`) is in `## State`; the preamble's "the entries
  above the first" reads "the entries below". (6) D-289: what was off before Adrian's "Actions Enabled" is recorded
  only in his words. Check: `## State`; `gh run list --repo adrianmalata/limen`.
- 2026-12-20 D-293 (Adrian, about 19:20: "zgodnie z rekomendacjami", to Q-197, asked by `limen-rebuild-134` with gate
  5.9's summary and a push; the sheet `.night/sheets/Q-197.md` version 3 after two D-250 (4) (b) checks): **Q-197 (a)**,
  gate 5.9's "go on". The rebuild closes after the seat checks of a1.0.1's deployment, as D-260 (3) has it, not at the
  tag and the push of `main`; this changes D-285 (6). Until then a failed seat step or a finding of the deployment is
  a fix of stage 9 (`## Stages` → Closing a stage): a ticket R-NNN on `adrian-rebuild` by the protocol of `## Agents`,
  a green gate and a green run of the check on GitHub's runner, the PATCH tag a1.0.2 (and on), a `Tools:` change of the
  `pre-push` hook's `release_sha` with its test and review, and the push of `main` by fast-forward, as D-290 and D-291
  did for a1.0.1; Adrian chooses that fix or the rollback of 0.7 (Closing a stage). The session reads "the seat checks
  of its deployment" as 9.0 with its seat-check blocks, 9.2 and 9.3 (9.5 is done); 9.1's measurements, 3.4 and the
  changes with no step follow without the rebuild waiting (D-160 (1), D-260 (3)), and so does 9.4, which the next
  deployment of a commit of `main` proves. The deployment of a1.0.1 by `.night/seat-a1.0.1-runbook.md` is Adrian's
  window at the seat: the session sends step 1 when he writes that he is there. Rejected: (b) the rebuild closed now,
  whose fix of a deployment finding waits for a rule of the hook for new branches that the plan lacks; (c) a fix before
  the deployment, with nothing named that needs one; (d) the open points of D-285 (8) first, which overturns it. Check:
  `## State`; `git tag -l 'a1.0.*'`; `git ls-remote origin refs/heads/main`.
- 2026-12-20 D-294 (Adrian, about 19:30, to `limen-rebuild-134`, before the deployment of a1.0.1: "chciałbym, żebyś
  przeprowadził szczegółową analizę obecnej wersji limen w porównaniu z pierwotnym audytem. ustal kryteria akceptacji
  tego raportu, chcę dowiedzieć się jak poszła cała przebudowa od początku"): a review of the whole rebuild,
  `evidence/rebuild-review/`, before step 1 of the deployment. The session set its acceptance criteria before the
  analysis (`evidence/rebuild-review/ticket.md`, AC-1–AC-11): every finding A-001–A-124 with its state at a1.0.1 read in
  the code, not from its ticket's status, and evidence at the tag (checked by `check-report.mjs`); critical and high
  findings with the mechanism and its test; an independent spot check of at least 15 verdicts; the gate-2 decisions,
  intents and hypotheses; measured numbers at `rebuild-base` and a1.0.1 with their sources; the rebuild's timeline,
  decisions, failures and cost; what is left; a verdict of at most ten sentences; a cold read. A problem the review finds
  is a finding for Adrian (a fix of stage 9 by D-293, or work after the rebuild), not a change made by the review.
  Check: `node adrian-rebuild/evidence/rebuild-review/check-report.mjs`; `evidence/rebuild-review/review.md`.
- 2026-12-20 D-295 (Adrian, about 21:35: "Q-198 b, Q-199 a", to Q-198 and Q-199, asked by `limen-rebuild-135` with a
  push; the sheet `.night/sheets/Q-198.md` version 3 after two D-250 (4) (b) checks): (1) **Q-198 (b)**, A-004's
  remainder (report §2.3): the agents' read-only GitHub token is narrowed on GitHub to Actions read, with the Metadata
  read GitHub requires, and without Contents, by Adrian at the end of a1.0.1's deployment window (`## Deployment` →
  9.6). Limen's runtime reads only Actions with it (the sweep's check runs, `src/runtime/checks-step.ts`; the wake's
  `gh api` commands, `src/project/project-wake.ts`); Contents serve only a new project's clone, `seat-check.mjs`'s
  `githubMain` and the GitHub module, which is off on the seat. The rest, the narrowed token readable by a job in a file
  or a keyring, is accepted as a risk. The texts go into the first fix of stage 9 or work after the rebuild: the entry
  in `SECURITY.md` → Accepted risks; `githubMain` reading GitHub's `main` with the read-only key the watch of `main`
  already uses; `docs/seat/agent-setup.md` (the clone before the narrowing, Contents back for the GitHub module, the
  token's four repositories). Until then the lines of `seat-check.mjs` that call `githubMain` (5.22 in `before`, `owner`,
  `publish`) fail when run, which is known and no finding. Settled by the session under D-183, Adrian's to overturn:
  the sheet's removal of `limen-scratch` and `limen-group-proof` from the token waits until they leave the seat's
  register, since the runbook still uses them (the trial route, 9.3) and the sweep reads each published project's
  check runs with this token (`docs/seat/README.md` → the copy). Why: z. 14, and no job needs Contents, unlike the
  Claude login that G2 accepted because every job runs on it. Rejected: (a) the risk accepted for good; (c) the
  narrowing as a fix of stage 9 before the deployment, a cycle before the window for what (b) gives without it; (d) a
  time limit on the token, which reads the code until it ends. (2) **Q-199 (a)**: finding A-125 (high), the egress proxy
  admits by host name, is accepted as a risk; `SECURITY.md` names it among its accepted risks and states G2's reason as
  it holds (traffic only to the listed hosts, with any credential), with its revisit condition, in the same fix or work
  as (1). Rejected: (b) TLS interception of GitHub and npm, which leaves the model's API carrying the same data; (c)
  interception of every host, which puts a CA of the seat and a copy of its login into every model call, untested with
  Claude Code; (d) a byte count, which catches no token. (3) **Record corrections**: the agents' token reads four
  repositories (synchronizer, ledger, `limen-scratch`, `limen-group-proof`), not the one `PROJECT_REPO` of
  `docs/seat/agent-setup.md`; where the present token is stored is not recorded, since step 3.10 read the token that
  a0.5.0's window replaced, so the review's "a path step 3.10 found unused on the seat" (report, Verdict 2 and §2.3)
  holds for that older token only; the report stays as committed. Check: `audit.md` → A-004's Note, A-125;
  `## Deployment` → 9.6; `## State`.
- 2026-12-21 D-296 (settled by `limen-rebuild-136` under D-183 and D-186, Adrian's to overturn; record corrections from
  the cold read of the parts written after D-292): a fresh read-only reader at `0dd5c608` read D-292–D-295,
  `## Deployment` → 9.6 and `## State` (the close of the rebuild and `Next`), 1 blocking and 10 minor remarks, each
  fixed in the files or settled here. (1) **R-204's cause** (blocking): Pi 1.5.1's own `bash` and `read`, which the
  group's members run, declare an `outputSchema` and set `structuredContent` (`pi-coding-agent`
  `dist/core/tools/bash.js`, `read.js`), and Pi's session record of a tool result carries no `structuredContent`
  (`pi-agent-core` `dist/agent-loop.js`, `createToolResultMessage`), so no read of session files can show whether a
  delivery kept it, whatever tool ran. 9.2's method for R-204 (`## Deployment` → 9.2) cannot measure it: R-204 stays
  `unmeasured` on the seat for that cause, its keeping shown by its test; a seat measurement would need a reader of
  the result the hook returns, such as a probe on the `tool_result` path, work after the rebuild if Adrian wants it.
  The entry's first cause ("no tool with an `outputSchema` ran") was wrong. (2) **Times**: Adrian's answer of D-295
  came about 21:25, not 21:35; Q-197 was asked about 19:19 (`78146bb1`), not about 20:00 as `limen-rebuild-134`'s
  entry in `state-log.md` and the Q-197 sheet say; step 21 ran about 19:29 UTC, after steps 19 and 20a, as the
  runbook orders. (3) **9.6** named `before` as the only block that runs `git ls-remote` as the agents' account and
  its last run at a0.8.0; `githubMain` is called by `before` (5.22), `owner` and `publish`
  (`adrian-rebuild/tools/seat-check.mjs`), and `before` last ran at a1.0.1's step 3; 9.6 now says so. (4) **Stage
  9** called a1.0.0 the tag of the finished rebuild; D-290 and D-291 made a1.0.1 the last tag, and D-293 moved the end
  to the seat checks of its deployment; the stage's text now says so. (5) **The review's A-073 and A-100 remainders**
  (`evidence/rebuild-review/report.md` §2.3, §2.5: the disposition of N-1–N-4), which no record carried after D-295,
  join the material of work after the rebuild, where a change or an accepted-risk entry of Adrian's settles each;
  `audit.md`'s computed status stays as it is (D-285 (7)). (6) **`Next`** names the close's entry by its session,
  since the next session's `log-previous` moves it; says that the projects may resume (D-260 (3)), that 9.1 runs in a
  session on `adrian-rebuild` with Adrian under the protocol and `## State`, and which seat items wait for what (9.4 at
  the next deployment of a commit of `main`, whose `before` fails 5.22 until `githubMain` changes; D-295 (1)'s removal
  of two repositories from the token); the `reboot` block's repeat becomes the rule for each next deployment; the
  stray files that no longer exist leave it. (7) **The sweep's read** with the narrowed token (9.6 (3)): the session's
  `gh api` reads took the same repository files; the sweep's own read is recorded in `## State` when read. Check:
  `## State`; `## Deployment` → 9.6; `## Stages` → Stage 9.
- 2026-12-21 D-297 (Adrian, about 21:40, to Q-200, asked by `limen-rebuild-136` with a push; the sheet
  `.night/sheets/Q-200.md` version 3 after two D-250 (4) (b) checks; his words: "chciałbym żebyś przygotował
  kompleksowy plan implementacji trybu naprawczo-przebudowującego do wcielenia do `limen-adrian`, ten plan będzie sobie
  spokojnie czekał na swoją kolej, a ja teraz skupię się na projektach na seat, pozbieram uwagi z obecnej pracy z
  `limen-adrian`, a potem zrobimy w jednym czasie: poprawki z uwag z pracy nad projektami, aktualne tematy zawarte w
  pliku v1.x i ten plan. Chciałbym po prostu, żeby po wdrożeniu trybu, o którym mówię, setup na WSL nie był już używany
  i potrzebny"): (1) **Q-200 (a)**: the projects first; he works on them on the seat and gathers remarks from that
  work; step 9.1 runs on their first work, as D-260 (3) has it. (2) **One batch of Limen work, when he starts it**:
  the fixes from the projects' remarks, the topics of his v1.x file and the repair-rebuild mode, together. The
  ticket-level candidates (the flaky classification, a per-test fails-before) and the waiting work (D-295's texts, the
  A-073 and A-100 remainders of D-296 (5), N-1–N-4) belong to that batch. (3) **A comprehensive implementation plan of
  the mode is written now and waits** for the batch; nothing of it is implemented before. (4) **Its goal**: once the
  mode is deployed, this WSL setup (the Claude Code main session on the laptop, `adrian-rebuild/tools/`,
  `.claude/agents/`, its hooks and permissions) is no longer used or needed: every function it served, for the rebuild
  and for Limen's own development, gets a home in Limen or is dropped with a reason. This overturns the setup review's
  §5.1 (1) (the plan layer not built before a second repair-rebuild, z. 38): the plan layer is planned now and built in
  the batch, by his decision. The session's reading of D-195 (2) under it: after the mode, Limen is developed through
  Limen; how (for example Limen's repository as a registered project on the seat, its deployment as root his step) the
  plan works out, asking him only what no source settles; the batch itself is the WSL setup's last work, since the mode
  does not exist before it. Check: `## State` → Next; the plan's file once written; `evidence/setup-review/report.md`.
- 2026-12-21 D-298 (settled by `limen-rebuild-137` under D-183 and D-186; Adrian's to overturn): the plan D-297 (3) asked
  for is `repair-mode/plan.md`: 44 tickets with provisional IDs `RM-NN` in six stages, B0 to B5, that get R-numbers and
  rows here only when Adrian starts the batch. Its settled points are its §9, S-1 to S-6; the two that matter most: a stage
  of the mode closes by code conditions with a summary to him (T-40), which replaces gate 5.N, and Limen is not developed in
  its public repository, since `SECURITY.md`'s condition and G2 assume private project repositories, while releases still
  reach it (this reads D-195 (2)). Rejected on the way: quiet hours for question alerts (D-228 (2)). Open for him at the
  batch's start, not before: Q-A (what the public repository shows of Limen's development) and Q-B (a tenth vision
  sentence). Three fresh readers read it (one cold, one against the code and the decisions, one cold after the revision):
  11, 2 and 4 blocking remarks, all answered in the text. Check: `repair-mode/plan.md`; `## State` → Next.
- 2026-12-21 D-299 (Adrian: "obie domyślne opcje", to Q-A and Q-B of `repair-mode/plan.md` §9, after he wrote that he did
  not know what they meant and the session explained each with its default): (1) **Q-A (1)**: Limen's development history
  stays in the private repository; the public one gets one commit per release, without `spec/`, after he confirms the
  list of what goes out. Rejected: the whole history public; only a private repository. (2) **Q-B**: Limen's vision gets a
  tenth sentence, that Limen is developed through Limen itself, from ticket to release; RM-57 writes it, and `## Vision` here
  stays as it is. D-298's two open points are closed. Check: `repair-mode/plan.md` §5, §9, RM-53, RM-57.
- 2026-12-22 D-300 (Adrian: "wybieram C, przy okazji tej pracy podniesienia Limen, proszę skróć uruchomienie z
  `/usr/bin/node /opt/limen/seat/coordinator.ts start <folder>` do `limen start <folder>`, oprócz
  tego proszę ustaw bazowy opus 5.6 zamiast 5.5, effort taki jak teraz", to Q-201, the sheet `.night/sheets/Q-201.md`
  version 2 after one D-250 (4) (b) check): (1) **Q-201 (c)**: Pi moves from 1.5.1 to 1.11 in a release of its own, a1.1.0
  (stage 10), and the projects wait for its deployment. This takes these three changes out of D-297 (2)'s one batch; the
  rest of the batch waits as before. His letter is also the consent the sheet named: a new branch (D-282 (3)),
  `limen-a1.1.0`; the `pre-push` hook changed for it and for `main` at the release; the push of `main` after a green
  gate and a green run on GitHub's runner. (2) **R-275**: `limen start <project folder>`; the long form keeps working.
  (3) **R-276**: Opus 5.6 is the model `limen init` proposes and the model of the four projects' routes, with every
  reasoning level as it is; the projects' routes are owner files, so he lands them (step 10.1). Settled by the session
  under D-183 and D-186, his to overturn: the bridge stays at 5.0.3; root's install tool learns to move Pi, since Pi will
  move again; T-32 (3)'s bridge contract, which needs a live session, runs on the seat right after the deployment and
  before the projects resume, with the previous engine and release as the way back. Consequence: 9.1's readings now show
  the rebuild together with a new engine and a new model, against "before" readings on Pi 1.5.1 or older and Opus 5.5,
  and say so. Rejected: (a) with the batch; (b) beside the projects' work. Check: `## Stages` → Stage 10; `## Tickets`
  R-274–R-276; `## Deployment` → After stage 10.
- 2026-12-22 D-301 (record correction and a gap, settled by `limen-rebuild-137`; Adrian's to overturn): (1) R-276
  (`85822ecf`) and the `Tools:` change of `seat-check.mjs` (`27f791a0`) were committed and pushed on a review reply whose form
  `review-verdict.mjs` had rejected, since the session's command read the exit code and went on. The two reviews were
  repeated apart, on the commits, in the right form: PASS and PASS. So "review PASS in round 1" of R-276 in `changes.md` means
  the repeated round. A commit command takes `review-verdict.mjs`'s exit code into its `&&` chain, as D-224 has it for
  `check.mjs`. (2) The same session passed the handover bound of D-167 (40–50 %) at 63 %, seen by Adrian: it had never read
  the file his status line writes, though it stood at a safe point at least four times. The bound lives only in prose, as
  the setup review found (source B, Friction 3), so `check.mjs`, which runs before every commit, gets a warning from 40 %
  and a stronger one from 50 %, by a `Tools:` change after the release. Check: `R-276-opus-5.6-proposed/review.md`;
  `evidence/seat-check-main/review.md`; `## State` → Next 1.
- 2026-12-22 D-302 (settled by `limen-rebuild-138` under D-183 and D-186; Adrian's to overturn): the open points that
  a1.1.0 leaves in product code go into the batch of D-297 (2), not into a ticket now: R-274's two comments (4), R-275's
  `ENGINE_UNSAFE` step, the root's Node that is no program and `process.execve` on Node 24 (2–4), and R-276's example in a
  comment (1). Reason: none changes what the seat does today (two are messages of a broken root's Node, one is about Node
  24, which the seat does not run, the rest are comments), the seat gets no code before the next release, and a ticket now
  would open a stage after a1.1.0's tag for them alone. R-274 (3), which 9.1's same-task runs need, was read at once and
  needs no change. Rejected: a ticket R-277 now. The session also committed a `Tools:` change on a reply
  `review-verdict.mjs` had rejected (its own copy was cut), D-301 (1)'s fault again: the batch gets a commit command that
  itself refuses without a consistent verdict, since the rule in prose failed twice in one day. Check: `R-274-pi-1.11/outcome.md`
  → Open points; `evidence/context-share-warning/review.md`; `## State` → Next 1.
- 2026-12-26 D-303 (Adrian asked "herdr czy T3 Code?" for the seat, then: "nie upieram się przy Pi, koszty przejścia z Herdr+Pi
  na T3 Code też są dla mnie bez znaczenia. Najważniejsze dla mnie jest tylko tyle, żeby nie utracić żadnej
  funkcjonalności `limen-adrian` (jak można zyskać, to okej)"; the rest settled by `limen-rebuild-138` under D-183 and D-186,
  his to overturn): (1) **Herdr stays** as the coordinator's window. (2) **The batch of D-297 (2) gets a trial of T3 Code**
  (`pingdotgg/t3code`) as that window, in limen-scratch, with Herdr kept beside it; Limen moves only if every function
  below is shown to survive, which is his criterion. His words settle it: the cost does not count, a loss is excluded by the
  condition, a gain is welcome; so Q-202, which the session had sent without D-250's check, is withdrawn. Read in T3 Code's
  documents of 2026-12-26 and in Pi 1.11.0's sources, nothing run: only the coordinator's window and process would change,
  since jobs run apart from it. To show: a wake that reaches a coordinator whose idle session T3 Code has ended (`t3 thread
  send` can start a turn from outside); the handoff into a new session; the start through Limen (root's Pi, the hooks, the
  scope, the registration) as T3 Code's own command for Pi; the hidden context message and the turn cue; the tabs of job
  logs, `limen open`, `limen diff` and the GitHub module's prompt without Herdr. Already known: Pi draws no footer of a hook
  outside its own terminal interface (`dist/modes/rpc/rpc-mode.js`, `setFooter`), so the status line needs another form there.
  Whether the engine stays Pi is open in the trial. Gains: a phone and browser client, a view of the changes. Rejected: the
  move now, since those points are unproven; no trial, since he welcomes a gain. Check: `repair-mode/plan.md`, RM-03.
- 2026-12-26 D-304 (Adrian: "przeczytaj dokumentację T3 Code"; settled by `limen-rebuild-138`, his to overturn; corrects
  D-303's facts, not its result): read in T3 Code's documents and code at `d7949265` (server 0.1.18), nothing run. T3 Code
  drives Pi by `pi --mode rpc` with a settable command and arguments (`packages/provider-pi/src/settings.ts`). **Works by its
  code**: a run that Pi starts itself, as Limen's wake does, becomes a turn (`adapter.ts`, `agent_start` with no turn); a new
  session that an extension opens is followed (`adoptLiveSessionFile`); a hook's `setStatus` text shows near the composer,
  and the model, the context window and the 5-hour and weekly limits are T3 Code's own displays, so the status line's
  content is not lost, only `setFooter`'s form. **Known obstacles**: an idle Pi session is ended after 30 minutes
  (`PI_IDLE_CACHE_WARMING_MS`), shorter than a 90-minute job, and T3 Code does not know Limen's jobs, so Limen must wake
  the thread from outside (`t3 thread send`); T3 Code gives every session tools of its own, `delegate_task` among them,
  which start agents beside Limen, and no document names a switch; the agents' account may send packets only through
  loopback, so its server is reached by `tailscale serve`, and T3 Connect, with it the phone's push, is closed. **The trial of
  RM-03 has two forms**: (A) T3 Code's terminal on the seat runs `herdr`, so nothing of Limen changes and only the window is
  new; (B) the coordinator as a T3 Code thread, by D-303's conditions and these obstacles. (A) first. Check:
  `repair-mode/plan.md`, RM-03.
- 2026-12-26 D-305 (Adrian: "narzędzia się zmieniają, silniki się zmieniają, a ja chciałbym, żeby mój setup `limen-adrian`
  był harness agnostic i fast-switch, nie wiem czy taki jest ani nie wiem czy gdzieś jest zapisany taki pomysł na
  przyszłość"): (1) **A direction, his words**: Limen does not depend on one engine or one window, and a switch is quick. No
  record held it before; it is material of the batch (D-297 (2)), where RM-03 weighs it with him. (2) **State at a1.1.0, read
  in the code**: the model, the provider and the level switch per role by `routes.json`; the engine does not: `EngineId` is
  `"pi"` alone (`src/runtime/engine.ts`), since gate 2 cut OMP and Devin as unused (G1.6, G1.7). The ground for it is there:
  the jobs' records, tickets, reviews, land and the owner channel hold nothing of Pi's, a record's route names its engine,
  and Pi's API is declared in one module (T-32, `src/runtime/pi-api.ts`). Tied to Pi are the nine hooks (about 4,800 lines),
  root's install and the bridge; tied to Herdr are the job tabs, `limen open`, `limen diff` and the GitHub module's prompt.
  (3) **The session's proposal for RM-03**, open there: three seams, each declared by what Limen needs and not by what Pi
  offers: the engine's start, the session's events (context at the start, the turn cue, a steer, the wake, the end, the
  handoff, the usage), and the window; one set of contract tests that every adapter passes, so a missing function shows
  before a switch; and one second adapter, Claude Code without Pi, since a seam with one user is unproven. Engines nobody
  uses are not built (YAGNI, z. 38; G1.6, G1.7 stand). The trial of T3 Code (D-303, D-304) is the window seam's second
  user, so its form (B) comes after this seam. (4) His next idea, the same day: "Limen jako koordynator i joby na
  różnych silnikach?" It fits the code better than one switch for all: the coordinator and its jobs meet only in files and
  `limen` commands (records, results, wakes), and share one hook of four each (`src/runtime/hook-set.ts`: `wake`,
  `communication`, `statusline`, `handoff` against `finish`, `steering`, `communication`, `rate-limit`). So the proposal of
  (3) becomes an engine per role, in `routes.json` beside the model, with two sets of contract tests, and the jobs' side
  comes first, as the smaller one, with the reviewer as its first user. To settle there: `limen continue` stays on the
  engine whose session it continues; each engine needs a login of its own, its hosts on the egress list and its reader of
  usage. (5) His vision, the same day: the coordinator on T3 Code, each job on an engine of its own, for example Opus on
  Claude Code; and his doubt: he does not want another layer he would share data with. Read as a **condition** of the trial
  and of any engine: no new party gets the projects' data without his word. For T3 Code it can hold, by its documents: the
  server runs on the seat, prompts and code go to the model's provider alone, T3 Connect (Cloudflare's tunnel) and agent
  activity stay off, access is by Tailscale, and its telemetry, on by default without prompts or code, is locked off by
  `T3CODE_TELEMETRY_ENABLED=false`; the phone app's own reports have separate switches. An engine of another company is such
  a party. Nothing of this is built now (his words). Check: `repair-mode/plan.md`, RM-03.
- 2026-12-27 D-306 (Adrian: "trochę mi brakuje, że limen mnie potrzebuje, bo ma pytania, a ja akurat nie mam dostępu do
  komputera"): (1) **A need of the batch** (D-297 (2)), the first one from his work on the projects after a1.1.0: he can
  answer Limen's questions without a computer. (2) **State at a1.1.0**: the phone gets `<project> escalation Q-NNN` by ntfy
  once a question is open past the project's grace, with no text of it, since no job text leaves the seat; he answers only
  in the coordinator's pane. The owner channel already takes two answers from outside, `round` and `abandon` of an
  escalation. (3) **The session's proposal for RM-03**: a page of the open questions with their options, served by the seat on
  Tailscale alone, that the alert leads to, and an answer that goes through the owner channel as an action of its own, so
  the coordinator gets it as the owner's word and no new party sees the question (D-305 (5)). It is smaller than the
  coordinator on T3 Code and needs neither it nor another engine, so it comes before them. (4) In the meantime, since
  2026-12-27, he answers from his phone: SSH over Tailscale to the agents' account with a key of the phone's own, limited to
  the tailnet, then `herdr` (his words: "działa elegancko"); `land-owner` stays on his computers, as G2's B1″ has it. How
  often that is too little tells RM-03 how much (3) is worth. Check: `repair-mode/plan.md`,
  RM-03.
- 2026-12-28 D-307 (Adrian: "limen-adrian nie ma cruise-control? wydawało mi się, że kiedyś o tym gadaliśmy, że ma to być
  część audytu po zrobieniu kamienia milowego"; settled by `limen-rebuild-138` as material of the batch, his to overturn):
  no record holds "cruise"; what he remembers is read as the **course check** (D-259) at a project's milestone. (1) **State**:
  the product has nothing at a milestone's close; the course check is planned for the repair-rebuild mode alone (RM-37);
  the retro waits outside that plan (D-193, D-195, S-4); and the milestone review of his analysis of 2026-11-15
  (`input/petla-uczenia-2026-11-15.md` §11, the tool `milestone-review`) stands in no decision and no plan, so it was lost.
  (2) **Material for RM-03**: one close of a project's milestone in three parts, each its own to accept or reject: the
  review (each criterion of the milestone has code and a test, the docs match the code), the course check (each sentence
  of the project's vision closer, unchanged or further, and the work that serves none), and the retro of D-193. The
  first two read with a fresh reader and end in findings he or a ticket settles; RM-37's reader and the quality pass are
  the parts to reuse. Check: `repair-mode/plan.md`, RM-03.
- 2026-12-29 D-308 (Adrian, from his work on the projects: asked near the handoff limit, the coordinator answers in the
  old session, then hands off, and "ja nie widzę to co mi wcześniej napisał bo okienko przeskakuje"; settled by
  `limen-rebuild-138` as material of the batch, his to overturn): (1) **The cause, read in the code**: the reminder comes
  before the run that answers him (`hook/handoff.ts`, `before_agent_start`), so the answer and the `handoff` call share one
  turn, and the new session opens at that turn's settle, with nothing of the old one on the screen but the note's path.
  (2) **Material for RM-03**: the new session shows him the owner's last question and the answers after it, as an entry
  outside the model's context (T-15's form of a footer entry), or waits for his next message when the turn answered him.
  (3) In the meantime a small script on the agents' account prints the end of the previous session from its file, by the
  new session's `parentSession`. Check: `repair-mode/plan.md`, RM-03.
- 2026-12-30 D-309 (Adrian: "ciągle mam 100% zajętości procesora przez Pi na VPS i cały czas mi laguje ten VPS, może to
  wina Pi?"; read by him on the seat about 14:10 UTC, settled by `limen-rebuild-138` as material of the batch, his to
  overturn): (1) **Measured**: synchronizer's coordinator took 59 % of one core of six at that moment and 11.6 % on average
  over its 8 days; the load was 6–9 on 6 cores, with a worker's browser tests running beside it (F157), 9 GiB of memory
  free, no swap; its process holds 5,856 inotify watches, and `.limen/jobs` holds 279,137 files and folders (ledger 71,279).
  (2) **Two candidates in Limen's code, neither proven as the cause of the lag**: the wake hook watches the whole jobs
  folder recursively (`hook/wake.ts`, `watchJobs`), while a job's `TMPDIR` lies in it, so each file a test writes there is an
  event of the coordinator (on the laptop, a tree of that size with about 600 files a second cost 14.5 % of a core for the
  watch alone); and a job's scope runs at the same priority as the coordinators, since T-43 refuses a budget per job. A
  priority is no budget: it takes nothing from a job while a core is free. (3) **Material for RM-03**: the watch reads only
  what the hook needs, or the jobs' temporary files leave the watched folder; a job's scope gets a lower CPU weight. Not
  known: what of the coordinator's share is Limen's and what is Pi's drawing. Check: `repair-mode/plan.md`, RM-03.
- 2026-12-30 D-310 (Adrian, to D-309's temporary relief and the session's words that a small release could follow: "nie
  potrzebuję czegoś tymczasowego"; read by `limen-rebuild-138` as: the permanent fix now, not with the batch; his to
  overturn): (1) **The cause, measured**: 259,578 of the 279,137 entries of synchronizer's `.limen/jobs` are
  `<job>/tmp/node-compile-cache`, Node's compile cache in the job's own `TMPDIR`, which every Node process of its tests
  fills, below the folder that the coordinator's wake hook watches recursively. On the laptop, Node 26.13.1, 400 new files a
  second in one such folder: 4.0 % of a core with 5,000 files there, 11.7 % with 60,000, and 0.0 % with the same 60,000 once
  `fs.watch`'s `ignore` skips the job's `tmp`. So the cost grows with the files the jobs leave. The coordinator's process on
  the seat over 45 s: 61, 3, 6, 25, 27, 2, 2, 2 % of a core. (2) **A small release, a1.1.1**, a PATCH on the branch
  `limen-a1.1.0` as a1.0.1 was on its own, taken out of D-297 (2)'s batch: R-277, the wake hook's watch skips each job's
  `tmp` (S); R-278, a job's and a criteria run's scope gets a lower CPU weight than the coordinators', a priority and not
  T-43's budget, since the load was 6–9 on 6 cores under a job's browser tests (S). (3) **His consent is asked again**
  before `main` moves and before the seat's window, which stops the coordinators; the projects work on until then.
  Rejected: the relief by hand at each job (his words); the batch, whose start is not set. Check: `## State` → Next 1.
- 2026-12-30 D-311 (settled by `limen-rebuild-139` under D-183 and D-186, Adrian's to overturn; the facts of a1.1.1):
  (1) **R-277 uses `fs.watch`'s `ignore`** and moves no floor: Node has it from 24.14.0 and 25.5.0, an older Node 24 passes
  over the key and works at today's cost, and the seat runs 26.15.0. Rejected: a floor of 24.14 in `engines`, which refuses
  a host for a saving; a watch per job folder, more parts for the same effect. (2) **R-278 gives every scope that Limen
  starts in the background `CPUWeight=20`**, not a job's and a criteria run's alone: they share one function, the
  coordinator's scope has its own, and the rest (a filing, a group's next round, the closer of a tab) is short. A scope with
  the property starts also where the user manager lacks the `cpu` controller (a probe on systemd 249), without effect.
  The seat's has it (11.0, read by Adrian on 2026-12-30: `cpu memory pids`). (3) **Material of the batch**: Node's compile cache stays in the job's
  `tmp` and goes with the job's folder into the archive, 259,578 entries in synchronizer; whether a job's end removes its
  `tmp` is RM-03's to weigh. Check: the tickets of R-277 and R-278; `repair-mode/plan.md`, RM-03.
- 2026-12-30 D-312 (settled by `limen-rebuild-139` under D-183 and D-186, as D-291 was; Adrian's to overturn): the check on
  GitHub's runner for R-277's commit (`52783129871`) ended `failure` with one test, of a group's team job that waits for its
  second worker, whose end it never got. Not rerun for a green result (D-029, z. 17): (1) finding A-126 (high, `fix`),
  shown in the code and reproduced without timing: `holdPending` reads the queued events before the unshared changes, so
  a worker's end shared between the two reads is seen by neither; the order came with R-221 (`dd3dbc5d`), and no code of
  R-277 is on the path; (2) a new ticket R-279 (stage 11, S, `delegated`): the changes are read first, with a test that
  fails before the change; (3) it goes into a1.1.1, since `main` moves only after a green run and the known cause would
  redden one now and then; (4) the run on GitHub's runner for R-279's commit must end `success` before the close goes on.
  Rejected: taking R-278's run as enough when it is green, which leaves a known loss of a worker's end; a wait in the
  test. Cost: one S ticket, a gate and a run on the runner, about 90 minutes. Check: `audit.md` → A-126.
- 2026-12-30 D-313 (settled by `limen-rebuild-139` under D-183 and D-186, as D-312 was; Adrian's to overturn): GitHub's run
  for R-279's commit (`52800500816`) ended `failure` with one other test of the groups. As the second failure of the step it
  is settled here, as D-291 was; a third goes to Adrian (z. 1). (1) Finding A-127 (medium, `fix`): the second of two group
  starts at once takes the first one's run for a prior one. (2) A new ticket R-280 (stage 11, S, `delegated`): only stopped
  or closed runs are prior ones. (3) It goes into a1.1.1 by D-312 (3)'s reason: of the 62 runs completed on the runner since
  2026-12-20 18:10 UTC nine were red, and A-126 and A-127 account for seven. (4) The other two, each one test, go to RM-03 with
  their causes unread: `51064477974` (`test/cli/ask.test.ts`, "T-05: a worker's job ends needs-decision when its limen ask's
  end reaches the wrapper in one write …") and `52023571922` (`test/hook/wake.test.ts`, "a wake that enters no run is not
  counted while a run settled less than 30 s ago …"). The sessions had recorded none of the red runs before
  `52783129871`; from now on a session's start reads `gh run list`. Rejected: a1.1.1 at `83d865eb`, before R-279, whose run is
  green, for about 90 minutes sooner: D-312 rejected R-278's green run as enough, and `main`'s own run would meet both
  bugs (the independent check of Q-203's draft, D-250 (4) (b)). Check: `audit.md` → A-127; `repair-mode/plan.md`, RM-03.
- 2026-12-30 D-314 (Adrian, about 21:30: "Będziemy wdrażać jutro rano o 8:00", to Q-203, asked by `limen-rebuild-140` with a
  push; the sheet `.night/sheets/Q-203.md` version 5 after its D-250 (4) (b) check): option (a) at the hour he names: a1.1.1
  (`e1389bdf`) goes to the seat on 2026-12-31 from 8:00 his time. He gave no letter; only (a) takes an hour, and the question
  made (a) the consent to the `pre-push` hook's change and to the move of the public `main` to that commit, so both are done the evening
  before. Rejected with it: (b) a pause of his own; (c) with the batch of D-297. The runbook
  `.night/seat-a1.1.1-runbook.md` was read against the code by a fresh reader (2 blocking remarks, a handoff that does not
  reach the session `limen start` opens and a rollback without its copy, and 11 minor; fixed). Check:
  `evidence/main-release-push-a1.1.1/`; `## Deployment` → After stage 11.
- 2026-12-31 D-315 (settled by `limen-rebuild-140` under D-183 and D-186, as D-312 and D-313 were; Adrian's to overturn):
  (1) **a1.1.1 is on the seat**: `deployed e1389bdf… (previous 44dfc5dd…), tag deployed-2026-12-31-091159`, block `deploy` 14/0/1,
  snapshots `20261231T090147Z.tgz` (2.0 GB) and `state-20261231T090750Z.tgz`. (2) **The cause of the seat's lag is another one**,
  finding A-128 (high, `fix`): the coordinator builds the text of each waiting wake again at every sweep, from every job's
  record. Read on the seat: 91 % of a core with no job running on a1.1.0, 95 % on a1.1.1, 1 % after `/limen off` (265 jobs);
  reproduced on the laptop. D-310 (1) named the watch of the jobs' temporary files as the cause; that cost is real and
  R-277 removes it, but it was not what kept the coordinator from answering. (3) A new ticket R-281 (stage 11, S, `delegated`): a
  wake's text is built once, for the claim that sends it. It goes to the seat as **a1.1.2**, a PATCH by the rule of `## Stages`
  ("a fix is a ticket in the same stage and a PATCH tag"); `main` moves and the window opens only with Adrian's consent, asked
  again as D-310 (3) has it. (4) Until then the projects work on a1.1.1, and `/limen off`, a finished turn and `/limen on` free a
  coordinator that stops answering. (5) Material of the batch (RM-03): the three passes over the records in one text, the
  archive among them. Rejected: a1.1.0 again (the same fault); the fix with the batch (no date, and the coordinator stops
  answering now); a slower sweep (hides the cost and delays every wake). Check: `audit.md` → A-128; `## Tickets` R-281.- 2026-12-31 D-316 (Adrian's words and the seat's readings; the rest settled by `limen-rebuild-141` under D-183 and D-186, his
  to overturn): (1) **The night of 2026-12-30 to 31**, synchronizer with two jobs at once, on a1.1.0: from 19:56 UTC no wake was
  confirmed until the restart at 09:13, ten claims stayed in flight, and the session's file shows six stands of 31, 107, 127, 124, 148
  and 143 minutes, each between the bridge's last entry of a turn and Limen's footer. Not a limit: a limit's end releases a claim
  with no attempt counted, and these were counted. (2) **The mechanism**, from the code and the laptop: a wake is confirmed at
  the turn's settle, the turn waits for the footer (`agent_end`, `hook/communication.ts`), the footer reads in many small
  asynchronous steps, and A-128's sweeps leave it no time once they fill the process. Reproduced: with 500 jobs and 20 wakes the
  footer's reads were not done after 50 s, 1.2 s without the hook; with 12 wakes and 265 small records only 2.2 s, so it needs a
  process that is nearly full, as the seat's was (95 % of a core). That a1.1.2 ends the stands is an inference until a night on
  the seat shows it (step 11.5). (3) **A second fault there**, finding A-129 (medium, `fix`), and a new ticket R-282 (stage 11, S,
  `delegated`), into a1.1.2: one window instead of two. Rejected: a1.1.2 with R-281 alone, whose blocks under a busy disk stay at 178 ms.
  (4) **Ledger** is not run for now (Adrian: "Ledger na razie nie jest prowadzony"): a window's steps for coordinators concern synchronizer
  alone, and the readings under a job come from it; the snapshot still holds ledger's data. (5) **Material for RM-03**: a turn's
  settle that waits for the footer; and the coordinator's remark on two jobs at once: about twice the pace, gates of about 8.5
  minutes against 6, two conflicts between parallel tickets, and a place that stays empty while a finished ticket waits for its
  review. Check: `audit.md` → A-129; `## Tickets` R-282.
- 2026-12-31 D-317 (settled by `limen-rebuild-141` under D-183 and D-186, as D-312 and D-313 were; Adrian's to overturn):
  GitHub's run for R-282's commit (`52958715502`) ended `failure` with one new test of the wake hook, while the closing gate at the same
  commit passed 4685/4685. Not rerun for a green result (D-029, z. 17): (1) finding A-130 (medium, `fix`), reproduced under a busy
  disk: the test's helper bounds a wait for the disk by 1,000 turns of the event loop; no wake and no sweep was lost. (2) It is
  also the cause of the run `52023571922`, which D-313 (4) had left to RM-03. (3) A new ticket R-283 (stage 11, S, `delegated`),
  tests alone, before a1.1.2's close, by D-312 (3)'s reason; the closing gate and the run on GitHub's runner are repeated at its
  commit. Rejected: the close on the laptop's green gate alone; a larger number of turns, the same fault further away. Cost: one S
  ticket, two gates and a run, about 80 minutes. Check: `audit.md` → A-130; `## Tickets` R-283.
- 2026-12-31 D-318 (Adrian, about 14:30: "Q-204 dzisiaj jak najszybciej", to Q-204 of `limen-rebuild-141`, the sheet
  `.night/sheets/Q-204.md` version 4 after its D-250 (4) (b) check): option (a): a1.1.2 goes to the seat on 2026-12-31 as soon as
  `main` is ready. The question made it the consent to the `pre-push` hook's change and to the move of the public `main` to the
  commit of the tag, on the condition that the gate and GitHub's run at `438df81c` are green and that commit adds only the close's
  records. Settled by the session for his "jak najszybciej", his to overturn: `main` moves without waiting for the closing
  commit's own run, which stage 10's rule asks for, since the code is `438df81c`'s; the window opens only after the run on
  `main` itself is green. Rejected with it: (b) another day; (c) with the batch of D-297. The runbook
  `.night/seat-a1.1.2-runbook.md` was read against the code by a fresh reader (3 blocking remarks: a free-space check that came too
  late, a research timer left stopped by a stop, `/limen on` before `/quit`; and 10 minor; fixed). Check:
  `evidence/main-release-push-a1.1.2/`; `## Deployment` → 11.5.
- 2026-12-31 D-319 (settled by `limen-rebuild-141`, the record of the window; Adrian's to overturn): **a1.1.2 is on the seat**:
  GitHub's run `52976717549` on `main` ended `success`; `deployed 184c6e59… (previous e1389bdf…), tag deployed-2026-12-31-144730`,
  block `deploy` 14/0/1, snapshots `20261231T143823Z.tgz` (2.1 GB) and `state-20261231T144452Z.tgz`. The outputs of the closing
  list and of the snapshot were not pasted, so the deployment's block checked them itself before `deploy.ts`: both archives
  whole, new and of the expected size, and no scope of a job, a run or a coordinator left. Synchronizer's coordinator started
  with no error, answered, showed its footer and goes on with the work (Adrian's word). Open: 11.5's readings, the CPU share with
  two jobs and wakes waiting, and the first night's stands. Check: `## Deployment` → 11.5; M-16.

### Gate 2 §2, copied

A verbatim copy of `audit.md` → `## Gate 2: decisions` → `### §2 Cross-cutting decisions` (D-003); `check.mjs` fails
when the two differ. Where a rule of `taste.md` changes one of these decisions, the list "Changes to gate 2 decisions
made in stage 3" in `taste.md` names it, and the rule holds (D-006). Decisions made after the copy also amend the
copy, which stays verbatim; where they differ, the decision holds. Among them: D-181 (6) adds `.claude/**` and every
`CLAUDE.md` and `CLAUDE.local.md` to the owner files, D-182 (3) makes `land --owner` an action of the owner channel, not
a `limen` flag, and D-250 (1) starts the quality pass with `limen spawn quality` in place of G1.13's `limen quality`.

<!-- gate2-s2:begin -->
**G1 — features.**

| ID | Feature | Decision |
|---|---|---|
| G1.1 | GitHub doorbell | keep, as a module (G1.10) |
| G1.2 | Groups | keep, as a module (G1.10) |
| G1.3 | Finish webhooks, coordinator signals, `bin/tony-finish-ping.sh` | cut |
| G1.4 | Picture | cut the UI (viewer, `/`, `map.html`); keep `/activity.json`, `/events` and the data model for a future UI of mine; module (G1.10) |
| G1.5 | Linear mirror | cut |
| G1.6 | Devin | cut |
| G1.7 | OMP | cut |
| G1.8 | Hosted `--tab` | cut; the doorbell moves to detached jobs, groups are detached only |
| G1.9 | Non-Git workspace | keep, as a module (G1.10) |
| G1.10 | Module switches | optional modules (Picture, doorbell, groups, non-Git workspace, research, quality pass) have switches in a project file (e.g. `.agents/limen/limits.json`), **off by default**; a disabled module contributes no prompt text and no hook, and its commands refuse with a message |
| G1.11 | Research (researcher + judge) | module, off by default; the research account, queue and scanner (B2c) belong to it: the rebuild writes them, I install them only when I enable it |
| G1.12 | Private planning | cut; only `committed` stays |
| G1.13 | Quality pass | module, off by default; when on, triggered **by code** after N landings since the last findings file (N in `limits.json`, asked at `limen init`, default 10) and by `limen quality`; the prose trigger goes |
| — | `limen highlight` | cut |
| — | macOS branches | cut (A-083) |

**G2 — isolation (A-004).** In code: T1 (§3, A-004). On the seat, as separate accounts I set up with tooling the
rebuild writes (decision S):
- **B1″ owner channel:** a separate SSH key only on my own machines (no agent forwarding); a separate account accepts
  it only with a forced command. Its timer publishes `main` by the coverage rule (A-006) from its own clone (`git
  fetch` from the agents' repo as data, fast-forward only). It holds the only GitHub token with write access; the
  agents' account gets a read-only token. It does not start research.
- **B2c:** the agents' account has outbound traffic only to an allow-list of domains (nftables per UID + proxy:
  Claude and Anthropic, GitHub read, npm, Maven Central and whatever Claude Code under the bridge needs; the list is
  set by measurement). It does not talk to the DNS resolver; the proxy resolves names. A separate research account
  has an open network and its own Claude login, no access to the repos or the agents' home, and writes results to a
  results directory. Agents only queue a research request; a service outside the agents' account scans it (length
  limit; refusal on known token formats such as `github_pat_`, `sk-ant-`, OAuth tokens, and on high-entropy strings;
  the refusal goes to the coordinator with a reason) and starts the research job. No approval by me.
  `accepted-risk`: a token deliberately encoded by an attack written against Limen.
- **Bell:** runs on its own account, outside the agents' account (A-066).
- **Condition:** if a project managed by Limen becomes public, publishing `main` becomes an exit path and this decision
  must be revisited.
- **Accepted-risk (same account):** deliberate tampering by a job with Limen's own files on the agents' account
  (records, markers, another job's `result`, inbox, transcripts, cgroup moves, shell start-up files). Typical
  injections lose their point because there is no push credential and no open network; local damage is reversible
  (git, archive) and stopped by the land conditions and the publication rule.
- Account names used today are misleading; new names are chosen before the seat changes.

**S — seat tooling lives in the Limen repo.** Owner channel, research launcher and queue scanner, network-rule and
proxy templates, bell, coordinator start script, Pi extensions of the seat: all under the same checks (tsc, biome,
tests). The rebuild writes them; I deploy them. No secrets in tracked files.

**S1+ — one structured record per job.** `record.json` with a schema version: state, transitions, verdict, judgments,
check results, rounds, markers `landed`/`abandoned`, failure kind and detail, quota reset time, owed wakes,
`doneBy`, route, process identity, land steps, `filed`. Writes only through the transition function (A-019): temporary
file + `rename`, a `wx` claim at the terminal transition. Content (result, transcripts, logs) stays in separate files.
Migration of existing records by a script with a fixture test. Earlier wording such as "the `verdict` file" means a
field of `record.json`. Not SQLite: it would not cover the git step of land and adds migrations, harder rollback and
WAL reads across accounts.

**Owner files (final form, replaces the list in A-011 and A-006).** `.agents/limen/**` (`limits.json`,
`routes.json`, `styleguide.md`), `CLAUDE.md`, `AGENTS.md`, `spec/vision.md`. Changed only by `limen land --owner`,
accepted **only through the owner channel**. `land` refuses a job branch that touches them or `spec/build.md`.
`docs/**` is **not** an owner file: tickets change it (41 of 49 such commits in synchronizer M1), review covers it, and
a second fixed judgment checks it (A-031). Reason for the owner channel: a coordinator able to run `land --owner` could
raise its own limits and change its own routes and rules (z. 16).

**Registered coordinator.** One function, "the caller is the registered coordinator", used by every coordinator-only
command (`limen steer`, `limen decide`, `limen github resolve`, `limen github work`, and others): the caller's process
is in no job's systemd scope (`/proc/self/cgroup`) and descends from the PID of the registered coordinator (A-033).
Environment variables (`LIMEN_JOB`, `LIMEN_COORDINATOR`, `HERDR_PANE_ID`) no longer decide. `land --owner` is not
a coordinator command.

**Measurement (for `plan.md` → `## Measurement`).**
- Baseline caveat (A-086): today's seat runs without Limen's system-prompt prose but with the per-turn cue (§1), so a
  before/after comparison of prompt-driven behaviour compares "cue only" with "Limen context message plus the A-077
  cue"; record this in every such measurement.
- Method (z. 40, z. 41): compare Limen before and after the rebuild on the **same task** (identical input: commit and
  task file; same model and reasoning; clean state), several attempts (z. 17), result as pass^k. Candidate: a closed
  synchronizer M1 ticket that went through several review rounds, replayed from its parent commit, the merged change
  as the reference solution. Mechanisms (resume after limit, stall, queue) get their own mechanism tests.
- `limen stats` (S1+) over all records including the archive: verdict, judgments per ID, check results and times,
  rounds, failure kind, `doneBy`, number and origin of steers, route, queue time, and tokens by class (input, cache
  write, cache read, output) from the transcript, per job and per coordinator turn; grouped by route (A-030′).
- Named seat measurements: coordinator cache-read tokens per landed ticket (A-078); cache-write tokens in the turn
  after a land (A-037); fixed context per role, before and after (stage 1 script and one raw request on the seat).
<!-- gate2-s2:end -->

## Engine facts

Answers to gate 2 §7 B, read on 2026-11-17 from the npm tarballs of Pi 1.5.1 (`@earendil-works/pi-coding-agent`, with
`pi-ai` and `pi-agent-core` 1.5.1) and `@vanillagreen/pi-claude-bridge` 5.0.3, as data, nothing executed. Detail, quotes
and source lines: `evidence/engine-sources/pi-1.5.1.md` and `evidence/engine-sources/bridge-5.0.3.md`. The bridge
inlines its own Agent SDK (0.3.261) and spawns the `claude` binary found at run time; what Claude Code itself decides is
not in these sources and is a seat check (`## Deployment` item 12). The main session checked E-1, E-3 and E-12 against
the sources itself. The `Settled` column holds the state when its row was written; a row marked "partly … seat check"
names the check, whose result is in the entry of `state-log.md` for that step's deployment, and the close of the
rebuild did not re-read those results row by row (open for the work after a1.0.0).

| # | Question | Answer | Feeds | Settled |
|---|---|---|---|---|
| E-1 | How the bridge maps the system prompt and messages (Q9, cost 2) | One SDK `query()` per Pi prompt, continuing Claude Code's own session file with `resume`; when Pi's history diverges (compaction, a `system` entry after the cursor, an abort) the bridge rewrites that file from Pi's history. The system prompt is Claude Code's `claude_code` preset plus an append of exactly three parts: the nearest `AGENTS.override.md`/`AGENTS.md`/`AGENTS.MD` walking up from the cwd, Pi's skills block, and four opt-in blocks that are off by default. **Pi's system prompt is not forwarded**, so Limen's role preamble (`--append-system-prompt`, `src/runtime/engine.ts:248` at `rebuild-base`) and the hook's system block (`hook/communication.ts:104`) never reach the model on the `pi-claude` route. Pi user messages (the task, and at `rebuild-base` the wakes and steers sent with `pi.sendUserMessage`) and Pi custom messages (the per-turn cue, reminders) all arrive as `user`; Pi's `role: "system"` patch entries are dropped. So the per-turn cue, with its register lines, reaches the model every turn (gate 2 §1, revision 4). Amended by D-207 (seat, a0.5.2): that holds between queries only; while a query runs, the bridge forwards from Pi's context only the tool results after the last assistant message and skips the user messages among them, steers and follow-ups (`src/extract-tool-results.ts`), and replays them as a continuation query once the query ends (`planDeferredUserReplay`, `src/index.ts`), so a message sent as a steer reaches the model only after the query, while a tool result's content reaches it at once. | A-037, A-042, A-051, A-079, A-008, A-038, A-040, A-043, A-077; new finding (below) | yes (code and the bridge README); seat B.1 (2026-11-17): a Pi turn resumes the same Claude Code session (turns 2 and 3), and a job starts in a new one |
| E-2 | Cache breakpoints and TTL (Q9, cost 2) | The bridge sets no `cache_control`, breakpoint, TTL or caching variable; Claude Code decides all three. It reports `cacheRead` and `cacheWrite` per Pi turn (summed over the child's API calls; cost 0, no 5m/1h split). Claude Code's auto-compaction is switched off (`DISABLE_AUTO_COMPACT=1`); Pi compaction forces a session rewrite. | A-037, A-078, A-079, Measurement | yes; seat B.1 (2026-11-17): cache TTL 1 h for the coordinator and for a job (`ephemeral_5m` = 0 everywhere); a Pi compaction rewrites the session (next turn: cache read 3,272, cache write 27,578 tokens) |
| E-3 | What `--approve` enables (Q6, security 1) | Only project trust for the run: Pi then reads `<cwd>/.pi/settings.json` (which can install packages and change `npmCommand`, `shellPath`, `shellCommandPrefix`), `.pi/skills`, `.agents/skills` and `.pi/SYSTEM.md`, and the bridge reads `.pi/claude-bridge.json` (which can set the Claude Code executable path). Pi has no tool-call approvals and no `--auto-approve` (OMP had it). Without `--approve`, JSON mode resolves trust to "untrusted", but Pi 1.5.1 first reads its trust store under a lock in the agent folder unless `--approve` or `--no-approve` is given (Pi's `main.js`, line 652), so every session passes `--no-approve` (D-205). | A-004, A-025, A-003 | yes |
| E-4 | What a job loads from its worktree (Q5) | Pi: context files (`AGENTS.override.md`, `AGENTS.md`, `CLAUDE.md`, case variants) from the cwd up to `/` and from `~/.pi/agent`, never trust-gated (off only with `--no-context-files`); under the bridge these sit in Pi's prompt and do not reach Claude. Bridge: the nearest `AGENTS*` file, re-read every query (none in isolated mode, E-15). Claude Code: `CLAUDE.md` and `.claude/settings*.json` per its default setting sources (E-7). `--no-extensions` keeps the project stub `.pi/extensions/limen.ts` out of jobs but does not stop settings-listed package installs (`--offline` does). Extensions given with `-e` go through jiti's transpile cache in the OS temp directory, shared by every process of the account (`JITI_FS_CACHE=0` or a private `TMPDIR` avoids it). The whole Pi environment is forwarded to Claude Code. | A-025, A-004 (T1), A-003 | partly: jiti cache path, `-e` module resolution and Node's compile cache are seat checks |
| E-5 | Tool restrictions and the subagent tool (A-081, A-029) | Claude Code's built-in tools are disabled; Pi's tools are served to it as `mcp__custom-tools__<name>` under `bypassPermissions`, so Pi's `--tools` allowlist (e.g. `read,grep,find,ls`) reaches Claude exactly. `Agent`, `Task`, `Skill`, `AskUserQuestion` and other Claude Code tools are always denied; Pi's `tool_call` event sees only Pi tool names. Exception: a session with zero Pi tools gets Claude Code's own Bash/Read/Write back, so no role may run with an empty tool list. | A-081, A-029 | yes for the bridge; seat B.1 (2026-11-17): the coordinator has 4 tools and a job 5; tools loaded on demand: step 4.3 |
| E-6 | Skills (Q10, H-11) | Pi lists every loaded skill (name, description, path) when `read` or `bash` is active; `disable-model-invocation: true` hides one; `--no-skills` plus `--skill <path>` restricts a session. The bridge forwards that block into Claude's append. | A-081 | yes |
| E-7 | Is `CLAUDE.md` loaded under the bridge (A-042) | The bridge passes no `settingSources`; the SDK documents that all sources (user, project, local, `CLAUDE.md`) then load. The bridge's own append reads only `AGENTS*`, not `CLAUDE.md`. | A-042 | partly: seat check (item 12) |
| E-8 | Context window (cost 8, A-034 thresholds) | Pi takes 1,000,000 input / 128,000 output for `claude-opus-5-5` from pi-ai's catalog; the bridge passes neither to Claude Code. Pi auto-compacts above window − 16,384 tokens and keeps a summary plus about the last 20,000 tokens. `ctx.getContextUsage()` = the last assistant usage plus a chars/4 estimate. Claude Code's real window on the Max login is unknown, and its own auto-compaction is off. | A-034, A-033 | yes; seat B.1 (2026-11-17): the window of `claude-opus-5-5` on the Max login is 1,000,000 tokens |
| E-9 | Limit errors (A-016) | A usage-limit result ends the Pi turn with `stopReason: "error"` and the Claude Code text in `errorMessage` (provider text, not model text). A structured reset time (`resetAtMs`, `rateLimitType`) appears only on Pi's event bus as `kendex:rate-limit`, and only if the binary sends a `rate_limit_event`. A 90 s silent stream ends the turn as `error` with `rateLimitType: "stream_idle"`. | A-016 | partly: whether the event fires for the 5-hour and weekly limits is a seat check |
| E-10 | Reasoning level (A-030) | Pi's level maps through the model's own table: for Opus 5.5 `high` → `--effort high`, `xhigh` → `--effort xhigh`; no level → Claude Code's default. | A-030 | yes; seat B.1 (2026-11-17): `--thinking` reaches Claude Code as `effort` |
| E-11 | Extension API Limen relies on | `before_agent_start` runs once per run (each prompt sent while idle), not per LLM turn; a returned `systemPrompt` applies to that run only. `sendMessage` custom messages reach the model as `user` (`display: false` hides them from the TUI only); `appendEntry` stays out of the context. `/new` and `ctx.newSession()` give a new session ID, re-run extension factories and keep the CLI options. | A-009, A-033, A-037, A-008 | yes |
| E-12 | `--append-system-prompt` text or path | Text, or the file's contents when the value names an existing file relative to the cwd. | (hosted mode, cut) | yes |
| E-13 | Pi compaction vs the resumed Claude Code session (§7 B, revision 2; A-086) | Every Pi compaction path writes the compaction entry, rebuilds Pi's context and awaits `session_compact` before the next model call; the bridge listens to the same event. With no bridge query running (before a prompt, after a run, overflow, manual `/compact`), the next query rewrites the Claude Code session in place; between turns of a run, the bridge kills the query and restarts it under a new session id, re-sending the pending request and a "history replaced" notice. The rewritten session holds Pi's summary as one user record plus the kept entries; system entries are dropped. The hook re-sends the context message on `session_compact`, but no single `sendMessage` option fits every trigger: the default (steer) lands in the next request except after a run, where it starts an extra turn; there `triggerTurn: false` is right (between `agent_end` and `agent_settled`, `willRetry` false). Keeping the message through compaction instead is not simpler (Pi keeps one contiguous range). Claude Code's own auto-compaction is off; whether settings can turn it back on is engine-side. | A-086, A-037, A-079 | partly: end-to-end order is a seat check (4.2); seat B.1 (2026-11-17): a compaction is two requests without tools in new sessions (cache writes of about 4k and 24k tokens, TTL 1 h), and the next turn resumes a new transcript built from Pi's history |
| E-14 | Does each Pi user message reach the request intact (§7 B, revision 2; A-086) | Yes, as far as the bridge goes: no truncation, length cap, escaping or rewriting of user or custom text (its rewrites touch only the AGENTS text, the skills hint and tool names). When the session is reused, consecutive user messages are joined in order with a blank line into one prompt (text blocks of one message joined with a newline); on a rewrite each message is its own record, stored unchanged. The bridge has no size limit; a Claude Code limit on one prompt, and whether a leading `/` is parsed as a command, are engine-side. Until settled, the context message never starts with `/`. | A-086, A-051 | partly: size limit and verbatim delivery of a ~100 KB message are seat checks |
| E-15 | What `CLAUDE_BRIDGE_ISOLATED=1` turns off (Adrian, 2026-11-17; D-005) | In isolated mode the bridge forwards no `AGENTS*` file at all (`bridge@5.0.3/src/agents-md.ts#L75`), reads no project `.pi/` settings, no `.pi/claude-bridge.json` and no project `APPEND_SYSTEM.md`, and never searches `PATH` for `claude` (`bridge@5.0.3/src/claude-executable.ts#L25-L28`). Its only configuration is `claude-bridge.json` in the Pi agent directory (`bridge@5.0.3/src/config.ts#L322-L328`), plus an explicitly configured executable; with none, it falls back to the SDK's bundled default binary. It does not change Claude Code's own setting sources, so Claude Code is still expected to load `CLAUDE.md` (E-7). Consequences for jobs: the A-042 fallback applies (the project's `AGENTS.md`, if present, goes into the Limen context message), and the launcher passes the Claude Code path and the bridge settings explicitly, from a location the agents' account cannot write (A-025). | A-042, A-086, A-025 | yes for the bridge; `CLAUDE.md` in isolated mode is a seat check (item 12) |
| E-16 | How a Limen custom message reaches the coordinator (A-034, revision 4) | `pi.sendMessage(msg, { deliverAs: "followUp", triggerTurn: true })`: when the session is idle, Pi starts a new run with the message (`pi-coding-agent@1.5.1/dist/core/agent-session.js#L1946-L1972`, `sendCustomMessage` → `_startRun`; held until `agent_settled` has been emitted when it arrives during that event); when a run is active, the message goes to the follow-up queue (`agent.followUp`) and enters only when the agent would otherwise stop, i.e. after the current turn's tool calls and steers (`pi-agent-core@1.5.1/dist/agent-loop.js#L196-L202`), in the same run. This matches the wake semantics at `rebuild-base` (`hook/wake.ts:442-446`: `sendUserMessage` when idle, `deliverAs: "followUp"` when busy; since R-111 one idle send per sweep, the other wakes following from `before_agent_start`, E-21) and the pattern of `hook/group-peer.ts:132-135`. The message is stored with role `custom`, so the session's `user` entries stay Adrian's own. | A-034, T-16, T-05 | yes (code) |
| E-17 | What Pi does on SIGTERM and SIGHUP in the mode Limen runs (R-028; the main session, 2026-11-22) | Limen runs Pi with `--mode json`, its print mode, which handles SIGTERM and SIGHUP (`pi-coding-agent@1.5.1/dist/modes/print-mode.js#L34-L54`): each signal first kills Pi's tracked detached children; the first one then disposes the runtime and exits 143 (TERM) or 129 (HUP), and a second one exits at once. Print mode has no SIGINT handler. The bash tool starts each command detached on Linux (`pi-coding-agent@1.5.1/dist/core/tools/bash.js#L77`), so a TERM to Pi's process group does not reach a tool's group, and Pi's handler kills it. The wrapper therefore sees the engine end with code 143 and no signal after a TERM, while a SIGKILL (an OOM kill) arrives as the signal. | A-020, A-052 | yes (code) |
| E-18 | What `systemctl --user is-active` exits with for a unit that is not loaded (R-026; the seat, 2026-11-25) | On the seat's systemd 259 (259.9-0ubuntu0.1), `is-active` of a name that never existed, and of a transient scope that ended and was collected, prints `inactive` and exits 4, not 3 as `src/platform/linux.ts` (`NOT_ACTIVE = 3`, line 52 at `a0.3.0`) assumes. | A-029, A-005 | yes (seat steps 3.1 and 3.2, `## State`, "`limen-rebuild-33`") |
| E-19 | How Pi runs the tool calls of one assistant message (R-036; the seat and the package source, 2026-11-25) | In parallel by default (`toolExecution ?? "parallel"`, `pi-agent-core@1.5.1/dist/agent.js#L147`): `executeToolCallsParallel` (`dist/agent-loop.js`) emits every `tool_execution_start` first, then each `tool_execution_end` as its tool finishes, so a tool can end while another of its message still runs. | A-059 | yes (code; the seat's first stall trial, `## State`, "`limen-rebuild-33`") |
| E-20 | What Pi does with a message sent while `agent_settled` is emitted (A-089; the package source, 2026-11-26) | Run after the event: `prompt` and an idle `sendCustomMessage` with `triggerTurn` push themselves onto `_deferredSettledActions` while `_isEmittingAgentSettled` is set (`pi-coding-agent@1.5.1/dist/core/agent-session.js#L1696-L1699`, `#L1967-L1971`); `_emitAgentSettled` marks the session idle, awaits every handler, then runs the held actions one by one, each as a run of its own that ends with its own `agent_settled` (`#L738-L760`, `#L1528-L1536`), depth first, with no `catch`, so a throwing action drops the rest. No event carries a run or message id; `agent_settled` carries only `aborted`; `pi.sendUserMessage` returns nothing (`extensions/loader.js#L315-L318`). | A-089 | yes (code; `evidence/wake-settle-deferral.md`, `evidence/inventories/R-111.md` → section 1) |
| E-21 | What Pi does with two hook sends made in one synchronous stretch while the session is idle (A-090; the package source, 2026-11-26) | Both start runs: `prompt` awaits `_preparePrompt` before it reads `isStreaming` (`agent-session.js#L1720`, `#L1749`), and only `_startRun` marks the session busy (`#L1488`), so neither send sees the other and `deliverAs` is not read. The second run's `agent.prompt` throws "Agent is already processing a prompt" (`pi-agent-core@1.5.1/dist/agent.js#L246-L248`) before any `message_start`; its `finally` emits `agent_settled` inside the first run and marks the session idle (`agent-session.js#L740`); the message is dropped and the error goes only to the extension error channel. Deterministic when no extension has an `input` handler and the auth check is synchronous. | A-090 | yes (code, traced and not run; `evidence/inventories/R-111.md` → section 2) |
| E-22 | Does Pi wait for an extension's `session_shutdown` handler (A-092; the package source, 2026-11-27) | Yes, on every path that ends a session: `emitSessionShutdownEvent` awaits `extensionRunner.emit(event)` (`pi-coding-agent@1.5.1/dist/core/extensions/runner.js#L80-L85`), and `emit` awaits each handler of each extension in turn, a throw going to the extension error channel (`#L821-L848`); the process exit (`dist/core/agent-session-runtime.js#L301-L310`, reason `quit`), a session switch (`#L102-L112`) and `/reload` (`dist/core/agent-session.js#L3103`) await it before the session is disposed. So a handler that returns a promise holds the stop until the promise settles. | A-092 | yes (code, not run) |
| E-23 | What a session's first call holds under the bridge (D-148; the seat, 2026-11-29 and 2026-11-30, and the package sources) | Pi 1.5.1 records an empty `system` entry before a run whenever its system prompt's sections differ from the last ones recorded, so before a session's first run (`pi-coding-agent@1.5.1/dist/core/agent-session.js#L1387-L1393`); Limen's `limen-context`, sent before that run, stands before it. The bridge's trailing run stops at that entry (`trailingUserRunStart`, `bridge@5.0.3/src/session-persistence.ts#L413-L417`), so the context message is imported as history (REBUILD, `#L646-L681`). Claude Code, resuming a file whose last record is a user record with text, writes `No response requested.` as an assistant record before the prompt (seat step 4.1). | D-148, R-120 | yes; seat 4.1 and 4.2 (c); a history ending in a tool result not observed |
| E-24 | Can an extension draw an entry in the chat that never reaches the model (D-244 (16); the package source, 2026-12-08, `evidence/inventories/R-073.md` §0.7) | Yes: `registerEntryRenderer(customType, renderer)` draws a `custom` entry of that type; "Custom entries do not participate in LLM context" (`pi-coding-agent@1.5.1/dist/core/extensions/types.d.ts#L1298-L1299`, `dist/core/session-manager.js#L162-L165`). On `entry_appended` of type `custom` interactive mode adds it to the chat live (`dist/modes/interactive/interactive-mode.js#L2882-L2887`); with no renderer registered, or a component with no content, nothing is drawn; while a streaming component exists the entry goes before it (`#L3241-L3258`); a rebuild of the chat (reload, resume) draws custom entries again (`#L3351-L3353`). | T-15, A-034 | partly: the rendering in the seat's TUI is seat step 7.2 (one screenshot of a footer and a block entry) |

**On Pi 1.11.0 (R-274, 2026-12-22).** The rows above cite 1.5.1. Read in 1.11.0's sources: E-21 changed, a second `prompt()`
in one tick is queued into the first run (`pi-coding-agent@1.11.0/dist/core/agent-session.js#L1811-L1819`), while `sendCustomMessage`, the way of Limen's
wakes, is as it was; E-23 grew, a `model` section in the system prompt records a `system` entry at a model switch and at the
first run of a session continued from 1.5.1; E-17 holds, and `--mode json` also prints the events of `session_start`
handlers. The rest holds with other line numbers; `R-274-pi-1.11/outcome.md` has the table.

**Consequences (main session, 2026-11-17).**
- **A-086 (critical, `fix`; Adrian, gate 2 revision 2):** E-1 means that on the seat's only route Limen's role
  prompts and coordinator manual are silently absent, while the fake-engine tests pass. Limen's standing instructions
  move to the **Limen context message**: one user-role message at session start, frozen for the session, saved in the
  job directory and re-sent after every compaction (E-13, E-14). Limen stops appending to Pi's system prompt. A-037,
  A-038, A-042, A-051 and A-079 changed with it.
- **Job text and the handoff note (Adrian, gate 2 revision 3):** every injected message arrives as `user`; only tool
  results have another role. So a wake carries only a header computed by Limen, and the coordinator fetches job
  content and the handoff note with a command, as a tool result (A-008, A-009, A-078).
- The stage 1 measurement of fixed context counts system-prompt text that the seat's model never receives; the
  per-turn cue (E-1) does reach it. Today's baseline is "no system-prompt prose, per-turn cue": every before/after
  comparison of prompt-driven behaviour compares it with "Limen context message plus the A-077 cue" and says so (gate
  2 §2, Measurement; revision 4).
- **Owner messages (Adrian, gate 2 revision 4):** every message Limen injects into the coordinator's session (wakes,
  the context message, digests, notices) is a Pi custom message (`limen-*` type, `followUp`, `triggerTurn`, E-16),
  never `sendUserMessage`; an owner message is a Pi session entry with role `user`, decided by one function for A-034,
  T-05 and T-16.
- Within decisions already taken (no new choice): jobs drop `--approve` and add `--offline`, `CLAUDE_BRIDGE_ISOLATED=1`
  (with its consequences in E-15 and D-005) and a private `TMPDIR` or `JITI_FS_CACHE=0` (A-025, E-3, E-4); the T1 allow-list is the only environment filter,
  because the bridge forwards everything (A-004, E-4); read-only roles get a non-empty Pi `--tools` allowlist (A-081,
  E-5); the reset time is taken from `kendex:rate-limit` when present, otherwise from `errorMessage` (A-016, E-9).

**Seat measurement B.1 (Adrian, 2026-11-17, on `rebuild-base`; raw logs stay on the seat).** E-1, E-2, E-5, E-8, E-10
and E-13 above carry its results. Consequences: a Pi compaction rewrites the Claude Code session anyway, so sending the
Limen context message again after a compaction (A-086, E-13) costs only its own length; the thresholds of A-034 use
the window of 1,000,000 tokens; the reference for A-078 (M-03) is a coordinator cache read of about 297k–313k tokens
per request in the M1 transcripts.

## System requirements

What the seat must provide; R-020 declares it in the platform adapter (T-12), `limen init` and the coordinator start
check it, and a missing tool or another version exits with code 4 naming both versions (T-32 (3), D-017).

| Requirement | Version or check | Declared and checked by | Installed by |
|---|---|---|---|
| Node.js | ≥ 24 (root 24, 26 from step 7.11 by D-245; agents' account 26 on the seat, which runs no gate after R-188) | R-020 | the seat |
| git | supports `git worktree list --porcelain -z` (git ≥ 2.36) and, from R-187, `git merge-tree --write-tree` (git ≥ 2.38), each checked as a feature (note R-020) | R-020; R-187 | the seat |
| tar, ps and the other tools R-020 finds in use | present | R-020 | the seat |
| Pi (`@earendil-works/pi-coding-agent`) | 1.5.1 | R-020; another version refused at coordinator start and spawn by R-049 | root, seat script (5.3) |
| Claude bridge (`@vanillagreen/pi-claude-bridge`) | 5.0.3 | R-020; R-049 | root, seat script (5.3) |
| Claude Code | no declared version (D-178 (4)): the latest at each run of the seat tool; each job's record keeps the version it ran | R-049 (D-017, D-178): present and root's; the bridge gets its path (R-048) | root, in a root directory by the seat tool (5.3); the agents' copy removed (5.20) |
| systemd user instance with lingering | scopes and timers work (`systemd-run --user --scope true`); `systemd-analyze` present, which verifies the sweep's units at `--install` (R-032 F9) | R-026, R-032 | root enables lingering (3.1) |
| Herdr | 0.9.3 on the seat | R-020 (T-12: tools found in use) | the seat |
| gh (the GitHub CLI) | present for the agents' account, logged in with the read-only token (`Actions: read`, 5.22): the seat sweep reads the check runs of the published `main` | R-122 (T-12: tools found in use) | the seat (phase 4 of `docs/seat/agent-setup.md`) |
| setfacl, systemd-analyze, systemctl (system manager) | present for root: the alerts' install grants ACLs, verifies and enables system units | R-033 (`SEAT_TOOLS` in `seat/alerts.ts`) | the seat (Ubuntu's `acl` and `systemd`) |
| ssh (the OpenSSH client) | present for the alerts account: the `main` watcher fetches each project's `main` with its read-only deploy key (R-106) | R-106 (probed by the alerts' install with the other seat tools) | the seat (Ubuntu's `openssh-client`) |
| Each project's toolchain | root's alone on the declared PATH (`SWEEP_PATH`), which coordinators and jobs run with: synchronizer's npm (root's Node), ledger's JDK 21 and Maven | R-128 (block `account` of 5.6) | root, from the distribution's packages (D-200; Ubuntu's `openjdk-21-jdk-headless` and `maven`) |
| nft (nftables) | present for root, at `/usr/sbin/nft` on root's `PATH`: the egress install checks and loads the agents' rules, and the deployment verifies them with `nft -c -f` (0.2); the `egress` block of 5.16 checks the path (R-056 OP 3) | R-056 (`seat/egress.ts`, `seat/deploy.ts` 0.2) | the seat (Ubuntu's `nftables`) |

## Stages

Nine stages. Each ends with a working Limen and a local tag `aMAJOR.MINOR.PATCH`: the main session closes the stage
(below) and creates the tag in its clone; Adrian deploys it by `## Deployment`, where root tags the same commit in
`/opt/limen`. A fix after gate 5.N is a PATCH tag of the same stage. The order follows the priorities and the
dependencies:
- what the seat does not use goes first (G1), so that no ticket rebuilds code that is then cut;
- the foundations every subsequent ticket uses (errors, the command registry, the record);
- priority 1 by harm: loss of work (stage 3), instructions that never reach the model (stage 4, A-086), the trust
  boundary (stage 5);
- determinism (stage 6), autonomy (stage 7), the optional modules (stage 8), the cross-cutting cleanup (stage 9).

Stage 4 comes after stage 3 because it changes prompt-driven behaviour, which is measured on the seat (M-05) against
today's baseline "no system-prompt prose, per-turn cue". Stages 1–3 change no standing instruction that reaches the
model on the seat: the `jg` cue that R-009 cuts never fired there (no `jg` on the seat, T-36), and their edits of role
texts sit in Pi's system prompt, which the bridge drops (E-1). The wake and refusal texts they add are outputs of
mechanisms and are checked by the mechanisms' tests.

Conventions for every ticket:
- One commit `R-NNN: <title>` per ticket on `adrian-rebuild`, pushed at once; it also holds the ticket's `changes.md`
  entry and its status `done` (D-009). A fix after the push is a new ticket with a new number.
- A change of mechanism starts with a test that fails before it (T-28 (4)).
- `Mig. yes`: an on-disk change (`spec/`, `.limen/`, file names, hooks loaded by projects) comes with a script and a
  test on a fixture; a CLI change makes the old form exit with code 2 and name the new form in `next`, tested on a
  fixture (T-18; before R-013, a non-zero exit with the replacement in the message). The rollback of a format change is
  the snapshot of `## Deployment` 0.1, not a reverse script.
- From R-021, `record.json` changes additively: a new field is optional for older records; only a breaking change
  raises the schema version, and then the migration upgrades every older version (one fixture per version).
- A scan that cannot hold at once over the author's code (`catch`, casts, `biome-ignore`, test file names) starts as a
  ratchet: a baseline count in the repo that may only fall; R-082 and R-083 bring the counts to zero (T-27).
- Tests removed together with a cut feature are named in the outcome; the gate condition is "no new failure", not a
  fixed test count.
- Role prompt text changes in the ticket whose mechanism it describes (A-085: one copy of each fact); R-046 sets the
  shape, and the tickets after it keep that shape.
- A ticket whose `API` column is not `—` has a step in `## Deployment` that names it (T-28 (5)).

### Closing a stage

When every ticket of the stage is `done` or `dropped`, the main session:
1. runs the gate (D-001) and `check.mjs` on the last commit; both exit 0;
2. records M-10 (the gate's run time) and, from stage 4 on, M-01 (fixed context per role) in `evidence/`; from stage
   5 on, it also runs every seat tool that the stage's checks or measurements run (the same-task runner, M-02's
   command, the block scripts of `## Deployment`) against that commit on the fake engine and records the runs in
   `evidence/` (D-160 (2));
   - from stage 8 on (D-259 (1)), before step 3, the course check: a fresh, read-only, sceptical subagent reads
     `## Vision`, the rebuild prompt's priorities, `input/gate-2-decisions.md`, `changes.md` and the stage's session
     decisions cold, with `check.mjs`'s `course:` line; it judges each Vision sentence (closer, unchanged, further, with
     evidence), checks every `Vision:` line of the stage's tickets, names the session decisions that bent a gate-2 intent
     and the work that serves no sentence, and raises two or three business questions for Adrian; the result goes to
     `evidence/course-5.N.md`, and its findings become decisions of the gate by the correction playbook of D-259 (3);
3. updates `## State`, commits `Stage N: close` and pushes;
4. creates the local tag (`a0.N.0`, `a1.0.0` for stage 9) on that commit;
5. writes the gate summary in its reply to Adrian: the verdict, the decisions he has to take, the tickets, the findings
   closed, the changes marked `unmeasured`, the fixed context before and after, the tag with its full SHA (the argument of `## Deployment` 0.2), and
   the deployment steps of the stage: from stage 5 on, the seat checks as one script per block and the measurements as
   root's unattended services apart from them (D-160 (1), (3)).

Adrian decides: go on, a fix, or a change of the plan. A fix is a ticket in the same stage and a PATCH tag. The seat
steps and the seat measurements are Adrian's; the next stage does not wait for them unless he says so, and never for a
measurement (D-160 (1)). When a seat
step fails, Adrian chooses the rollback of 0.7 or a fix. The next stage starts in a new session.

### Cost and effect per stage

Adrian's cost per stage: the pair tickets he works on by day, the decisions the plan already expects from him, and
the seat steps of `## Deployment`: the stage's own steps N.0–N.k, where N.0 is the deployment by 0.1–0.3, plus the
measurements before (B.1 and B.2 before a0.1.0, B.3 after a0.2.0). Delegated tickets may also stop with `BLOCKED`
questions; their number cannot be known in advance. The ticket counts below are those of `## Tickets` at the close
(recounted on 2026-12-19); the stage sections after the table name the tickets as the plan and its decisions added
them, and `## Tickets` → Stage is each stage's full list, which also holds R-092–R-097 and R-099 (stage 2),
R-101–R-103 (stage 3), R-124, R-136, R-137 and R-151 (stage 5) and R-163–R-166 and R-170 (stage 6).

| Stage | Tag | Tickets: S / M / L | Pair (Run) | Expected decisions | Seat steps |
|---|---|---|---|---|---|
| 1 | a0.1.0 | 17: 6 / 4 / 7 | 2: R-014, R-088 (day-after) | 4: gate 5.1; the golden help of R-014 (the wording is set by T-19, Adrian confirms the output); the same-task ticket before B.2 (R-011); the leftover list before `--drop-leftovers` (1.1) | 4 (1.0 bootstrap), plus B.1 and B.2 before it |
| 2 | a0.2.0 | 19: 6 / 10 / 3 | 0 | 3: gate 5.2; id collisions in the record migration report (2.1); the `LIMEN_*` variables to remove (2.4) | 5, plus B.3 |
| 3 | a0.3.0 | 18: 1 / 10 / 7 | 0 | 3, plus one per unlanded job: gate 5.3; the account names (3.3); `continue` or `abandon` for each finished job with unlanded work (3.6) | 12 |
| 4 | a0.4.0 | 22: 8 / 11 / 3 | 3: R-041, R-046 (day-after), R-114 (night) | 4: gate 5.4; the cue wording (R-041); the role prompt texts and their glossary of terms (T-14, R-046); the modules to switch on (4.9) | 14 |
| 5 | a0.5.0 | 41: 11 / 25 / 5 | 0 | 3: gate 5.5; the owner channel's key, forced command and tokens (5.1); the domains added to the egress list (5.16) | 25 |
| 6 | a0.6.0 | 29: 10 / 13 / 6 | 9: R-065, R-066, R-068, R-153, R-156, R-157, R-164, R-165, R-166 (day-after or night, D-054 (3)) | 6: gate 5.6; the refusal and message texts of the ticket commands (R-065); the board, and which old prose sections go to `docs/` (R-066, 6.4); the question blocks (R-068); the variants sheets of R-153, R-065 and R-068 (D-214); the `limen init` values (6.1) | 8 (6.0–6.7) |
| 7 | a0.7.0 | 33: 13 / 20 / 0 | 3: R-073, R-189, R-191 (night once each `ticket.md` held D-244, D-054 (3)) | 2: gate 5.7; the footer wording (R-073, answered by D-244) | 12 (7.0–7.11) |
| 8 | a0.8.0 | 32: 14 / 18 / 0 | 3: R-195 (night), R-077 and R-078 (night, each `ticket.md` dated 2026-12-12, D-054 (3)) | 4: gate 5.8; whether to switch on groups and research (8.1, 8.2); the report lines of `limen migrate` (R-195); the group and research prompt texts (R-077, R-078) | 6 (8.0–8.5) |
| 9 | a1.0.0, a1.0.1 | 62: 14 / 47 / 1 | 2: R-081 and R-085 (night, D-054 (3)) | 4: gate 5.9; the docs and `SECURITY.md` text (R-081); the final help (R-085); V-6's new wording (D-267 (3)) | 6 (9.0–9.5) |

What changes in daily work on the seat once the stage's tag is deployed:

| Stage | Change |
|---|---|
| 1 | Cut commands and flags refuse with a pointer (`--tab`, `highlight`, `ticket-author`, `wait`, `ticket series`, `continue --review`, webhooks, Devin, Linear, OMP, scout). Every command ends with a JSON line and exits with a failure-class code; `limen --help` is the grouped help; `limen jobs` is `limen status --all` and `limen show <id>`, `limen queue` is `limen seat queue`. Tags deploy through `seat/deploy.ts`. |
| 2 | Job records live in `record.json` (migrated once). A job is named by its full id or its final token of 8 hex characters, never by a label (T-20, R-022). `LIMEN_*` settings in the environment no longer apply, except the exceptions of D-052, which `limen status` names with the ticket that ends each (R-015). `limen stats` reports from the records. |
| 3 | Unlanded work is never pruned or retired: `limen abandon <id>` keeps it on a branch, and spawn refuses while such a job is unresolved. Reads never reap; `limen seat sweep` on a timer finalises dead jobs every minute (A-024, R-032). After a 5-hour limit, jobs resume by themselves 5 minutes after the reset, with no seat rule and no manual resume. Job failures and long start-queue waits ring the phone (escalations from stage 7). A `limen land` that stopped half-way continues when it runs again. Jobs see only allow-listed environment variables, and git and gh in a job hold no credential (T1, R-087). |
| 4 | The models get Limen's instructions for the first time (coordinator manual, role prompts), so their behaviour changes (measured by M-05). The turn cue no longer demands English: its audience line names the language (T-13). Jobs end without the task-note turn; a read-only role that writes fails; a `sleep` of 30 s or more is refused in the coordinator (T-34, R-047); modules are off unless switched on in `limits.json`. |
| 5 | Coordinators start only through the root start script. Jobs run the bridge isolated and reach only allow-listed domains. The owner channel publishes `main`, so Adrian stops pushing; owner files change only through the owner channel. Wakes carry a header, and the coordinator reads a result with `limen show <id> --result` (A-008, R-051); the handoff note goes through a tool; a hand commit on `main` is refused. |
| 6 | Tickets move through `limen ticket start`, `drop` and `commit`; the board is generated, with no hand edits; `limen ticket check` is strict. `maxJobs`, the routes and the gate command come from `limits.json` and `routes.json`; the round limit is stored there and used from stage 7. Limen runs every `Check` when a job ends; the review verdict is parsed; questions go through `limen ask` and `limen answer`. Land itself is as before. |
| 7 | `limen spawn <role> <FNNN>` (`FNNN`: the ticket's number) builds the task and the label (`--label` and free task text refuse). Review rounds are bounded and end in `limen escalate`; Limen files the review reports; land happens only when the conditions in code hold, with no "land" from Adrian. `limen decide` records his decisions; a footer follows every coordinator reply; `needs-adam` is gone. |
| 8 | Groups, research, the quality pass and the Picture data exist only when switched on. |
| 9 | The docs and `SECURITY.md` describe the code; old command names are unknown commands (exit code 2, with no pointer). |

### Stage 1 — Cut, then one error type and one command registry (a0.1.0)

Remove the features cut at gate 2 (G1, §6) and the author's working history (T-39) before any rewrite. The seat flow
(detached jobs, review, land, the GitHub module) works as before; cut commands refuse with a pointer, and `limen status`
lists the leftover files of cut features. The root deployment script (D-008) deploys every tag from a0.1.0 on. The
same-task runner can run the "before" measurement on `rebuild-base`. Then the two foundations the registry needs: one
error type with exit codes as failure classes and a final JSON line (R-013), and one command registry with the help in
groups (R-014, `pair`, by day after the night run of the cuts, D-011); R-013 comes after the cuts (D-028). R-088
fixes the same-task runner before B.2 (D-027). After gate 5.1, two fix tickets (D-046): R-091 marks every Pi event
type in the runner before B.2, and R-090 makes the deployment script name what it checked and refuse a registry
without a project; the first deployment is their tag `a0.1.1`. Tickets R-001–R-014, R-088, R-090 and R-091.

### Stage 2 — Foundations (a0.2.0)

The shared mechanisms every subsequent ticket builds on, next to the error type and the registry of stage 1: one
configuration reader, validated boundary data, one Pi API adapter, atomic writes, one lock
module, a Linux platform adapter, one `record.json` per job written only by the transition function, exact job
references, thin commands over domain operations, `limen stats`, and test coverage derived from the registry. The
records of both projects migrate; `limen stats` reads the migrated history. The final line's `code` and `next` take
`null` (R-089, D-045, D-046). Tickets R-015–R-025 and R-089.

### Stage 3 — Work is never lost (a0.3.0)

No unlanded work is deleted; every job runs in its own scope; every failure has a recorded kind; a seat timer finds and
finishes dead jobs; a quota limit ends in one automatic resume; land is a sequence of recorded, repeatable steps; the
owner gets alerts for failures and escalations only; jobs run with an allow-listed environment and no credential (T1,
moved here from stage 5 by D-012). Tickets R-026–R-037, R-087, R-098 and R-100 (D-072, D-080).

### Stage 4 — Limen's instructions reach the model (a0.4.0)

Closes A-086: one Limen context message per session, frozen, saved and sent again after compaction, tested on a fake
engine that shows the model's view under the bridge; the turn cue keeps only variable parts; role texts come from the
package and are literal, sourced and budgeted per role. Tickets R-038–R-047, and from gate 5.3 (D-107) the fixes
R-104 (the daily prune and the start queue) and R-105 (the T-04 and T-26 scans), from D-110 R-106 (the `main` watcher,
§7 D1 per project), from D-112 the fixes R-107–R-109 of the close of stage 3 on the seat, from D-114 R-110 (the
continuation's reuse of the context message, the change notices and the digest, split from R-039), from D-128 R-111
(a wake sent during a settle, A-089, found with R-038's fake; from D-129 also two idle sends of one sweep, A-090), and
from D-133 R-112 (the wake test's teardown order, A-092, found in R-043's gate), and from D-139 R-113 (an unregistered
folder whose status Git cannot read, A-093, found in R-104); from D-142 R-114 (the coordinator manual's rewrite and the
budgets, split from R-046); from D-148, after the seat steps of a0.4.0, the PATCH R-120 (the bridge view stops the
trailing run at Pi's `system` entry, as the bridge does, a0.4.1).

### Stage 5 — The trust boundary (a0.5.0)

G2 in code and in seat tooling (T1 came in stage 3): jobs run the bridge isolated, only root-owned code for agents,
one registered coordinator, Limen's messages as custom messages and job or GitHub text only as tool results, the owner
files and the published copy, publication of `main` by the owner channel, egress allow-list templates, and seat code
under the same checks as the rest. Until R-071, land is decided as at `rebuild-base` (the coordinator lands after
Adrian's word, D-004); the owner channel publishes those lands under the coverage rule, which is no weaker than today,
where Adrian pushes them by hand without reviewing them (gate 2 §1). Tickets R-048–R-060, and first, from gate 5.4
(D-146), the fixes R-115 (a reminder follows its `limen` call), R-116 (the bridge and Pi contracts name their failure;
Pi's message declared once), R-117 (the reference tests regenerate their files), R-118 (the `main` watcher keeps a
refused send) and R-119 (the prune moves a recorded worktree Git cannot read); from the seat steps of a0.4.0, R-121
(the coordinator's Bash calls end after 120 s, D-153) and R-122 (a failed check run on the published `main` wakes the
coordinator, D-154); from R-119's Open point 1, R-123 (the prune of a workspace reads every repository's unregistered
folders, D-162); from the splits of R-059 and R-049, R-125–R-128 (D-174, D-178); R-129 (Limen knows each run's
API-equivalent cost, D-178 (5)); from the split of R-050, R-130–R-132 (D-179); from the split of R-054, R-133
(prompts and settings come from the published copy, D-181); and from the split of R-055, R-134 (`hold` and `replay`)
and R-135 (`land --owner` through the owner channel) (D-182). From D-202, after the seat step 5.4 of a0.5.0,
the PATCH R-143 (Pi's store of logins lies outside root's engine tree, so the coordinator and jobs can lock it,
a0.5.1). From D-205, after the seat's first job at a0.5.1, the PATCH R-147 (a job starts Pi with `--no-approve`, a0.5.2), and
from D-206 R-148 (the foreign-work report leaves out a root's timer no one changed, a0.5.2). From D-207, after
a0.5.2's block `coordinator`, the PATCH R-149 (a steer reaches the model inside the next tool result) and R-150 (the
foreign-work report's engine match takes `claude.exe`), a0.5.3.

### Stage 6 — The parts of land by conditions (a0.6.0)

The parts that G3 and G4 need: tickets and the board in a core spec module; owner settings in `limits.json` and
`routes.json`; typed acceptance that Limen runs; a parsed verdict on the exact tip; ticket commands and a generated
board; typed questions. Land itself stays as at `rebuild-base` until stage 7. Tickets: first, from gate 5.5
(D-196 (3)), the fix R-139 (the mistake guard reads a here-string as one, so a coordinator's loop after it keeps
D-153's 120 s bound, and refuses every timer an agent's Bash call makes, T-42); then R-061–R-066, R-068 and R-140 (D-198: the migration of step 6.2, split off R-061), and R-141 (D-199: the engine install places Claude Code's native binary), and R-142 (D-201: Pi starts only on root's Node), and R-144 (D-203: a contract test runs Pi's store of logins from the vendored package, with no model call), and R-152 and R-153 (D-210: R-062's routes and `limen init`, split off R-062), and R-154 (D-211: the reproduction and fix of A-097, a `ticket done` test that closed no tab once in R-141's gate), and R-155–R-157 (D-215: R-065's split), and R-158 (D-216: test runs without `--test-force-exit`, A-098), and R-159 and R-160 (D-217: R-063's runner and T-10's registry of limits, split off R-063), and R-161 (D-218: a spawn's wait for the wrapper's handshake under load, A-099), and R-162 (D-219: the review and the wake wait for Limen's runs, split off R-159), and R-168 (D-225: the reproduction and fix of A-100, a `limen status` test that named the alerts' timer inactive once under load).

### Stage 7 — Land by conditions and the owner's conversation (a0.7.0)

G3 and G4 complete: bounded review rounds with escalation, reports filed by Limen, the task and the label built by
code, and land only on code-checked conditions. Then owner decisions with a checked quote, the footer and `limen
status` from one renderer, the ticket that records an answered question in `docs/`, the migration of `needs-adam`, and
owner touchpoints in `limen stats`, and the recurring patterns of the records as signals (D-193). First, from gate 5.6 (D-230), the fix R-169 (`copiedText` refuses a path that a symbolic link
leads through, so no criterion, quote or rule reads text that no review saw), and with it, from a0.6.1's seat window
(D-234), R-172 (A-103, high), then R-175, R-173, R-171, R-174 and R-176; then tickets R-067,
R-069–R-076 and R-138, R-177 and R-178 from R-069's split (D-235), R-179 and R-180 from R-072's split (D-237), R-181–R-183 from R-067's split (D-238), R-184–R-188 from R-071's split (D-243), R-189–R-191 from R-073's split (D-244), and from D-204 R-145 (each ticket keeps the times of its life and an optional estimate,
so forecasts have data from a0.7.0).

### Stage 8 — Optional modules (a0.8.0)

Groups, research, the quality pass and the Picture data, each with its gate-2 changes, off by default. Tickets
R-077–R-080, R-167, from D-249 R-198, from D-251 R-199–R-202, from D-254
R-203–R-208, from D-255 R-209–R-211, from D-256 R-212, from D-258 R-213, from D-261 R-214–R-216 and from D-262 R-217 and R-218. First, the problems of a0.7.0's deployment (D-247): R-192–R-196, and R-197 (D-248).

### Stage 9 — Names, docs and debt (a1.0.0)

Docs and `SECURITY.md` written from the code, the ratchets at zero, test files named after their subject, comments that
resolve, the table of old command names removed, and the context-message budgets set by the final measurement. a1.0.0
  was planned as the tag of the finished rebuild (stage 6 of the rebuild prompt); the fix a1.0.1 (D-290, D-291) became
  the last tag, and the rebuild ended at the seat checks of its deployment (D-293, D-296 (4)). Tickets R-081–R-086, from D-204 R-146 (`limen forecast`), and from D-263 R-219 (an estimate of work time with a basis,
narrowed by D-267 (2)); from D-267 R-220 (fixed text sent again after a compaction) and R-221 (a team reads other
members' findings only in a tool result). First, from a0.8.0's deployment (D-268), R-222 (the group proof fixture),
R-223 (a provider with no login names itself) and R-224 (`limen show` of a landed job). From D-269, R-082 in 17
parts: R-240 (the ratchets at today's counts and two new scans), R-225–R-239 (the seat error type, one module per
policy, commands onto the runner, named failures, the code tests) and R-082 last (every ratchet at zero); from
D-275, R-238's remaining sites in R-249 (the seat tools), R-250 (GitHub, research and the project) and R-251 (the
runtime, the job modules R-237 left and the hooks). From D-270, R-083 in 9 parts: R-083 first (the scans of T-29 and the unit files), R-241–R-245 (the story files), R-246 (no
real waiting), R-247 (the success tests) and R-248 (single tests and opening lines). From D-276, R-252 (a wake test's
cleanup race with the hook's sweep, A-118); from D-277, R-253 (`github doctor`'s test seat and success test). From D-278,
R-082's remainder in R-254 (the lint configuration and the front-matter parser), R-255 (the final handler exceptions),
R-256 (the tests' JSON reads), R-257 (two waits' seams) and R-258 (a clock a test can drive), R-082 still last. From
D-279, R-259 (the word plant leaves `test/`) before R-085; from D-280, R-260 (T-18's words leave the code) between
them. From D-281, R-258's split: R-264 (the wrapper's limits), R-265 (the start queue and a Check's limit) and R-266
(the other limits and the scan of the class). From D-282, R-081's split: R-261 (generated sections), R-262 (the job
and command docs) and R-263 (the setup and seat docs), R-081 last; and R-267 (`seat/deploy.ts` deploys `main`). From D-285, at the
close: R-268 (test mode holds only outside a root-owned release, A-119) and R-269 (the CI check's time limit, A-120),
both before the tag; from D-287, R-270 (the tests read a job's steer inbox by its numbered entries, A-121), before the
tag too; from D-288, R-271 (the hook tests shut their session down before their folder goes, A-122), before the tag;
from D-290, R-272 (CI passes on GitHub's runner, A-123), the fix of the PATCH tag a1.0.1; from D-291, R-273 (the fake
engine's block survives a TERM to its process group, A-124), in the same fix.

### Stage 10 — Pi 1.11, `limen start` and Opus 5.6 (a1.1.0)

Work after the rebuild, from D-300, on the branch `limen-a1.1.0`, by the protocol of `## Agents` with that branch in place
of `adrian-rebuild`: R-274 (Pi 1.11.0, and an install tool that can move Pi), R-275 (`limen start`) and R-276 (Opus 5.6
proposed). Before it closes, a `Tools:` change makes `seat-check.mjs` look for the release on `origin/main` instead of
`origin/adrian-rebuild` (check 0.2 of the block `deploy`), and a test compares the hook's branch with `tools/branches.mjs`
(both from the review in `evidence/branch-a1.1.0/`). It closes as a stage does, without the course check, which belongs to the rebuild's close; `main` moves to the
closing commit once GitHub's runner passed it.

### Stage 11 — The seat's lag (a1.1.1)

A small release from D-310, on the branch `limen-a1.1.0`, by the protocol of `## Agents`: R-277 (the wake hook's watch
skips each job's temporary folder) and R-278 (background scopes give way to the coordinators on the CPU); from D-312,
R-279 (the hold reads the unshared changes before the queued events, A-126), and from D-313, R-280 (a group start takes no
open run for a prior one, A-127), both before the tag. It closes as
stage 10 did; `main` moves, and the seat's window opens, only with Adrian's consent asked again (D-310 (3)). After a1.1.1's
deployment, from D-315, R-281 (a wake's text is built once, A-128) goes out as a1.1.2 in the same way, and with it, from D-316, R-282 (a waiting
wake costs a sweep no write to the disk, A-129), and from D-317, R-283 (the wake tests bound a wait for the disk by time, A-130).

## Tickets

Columns:
- **Stage**: the stage of `## Stages`.
- **Sources**: findings (A-NNN), taste rules (T-NN), gate-2 items (G1.N, G2–G4, §N, S1+, H-NN), engine facts (E-N) and
  decisions (D-NNN).
- **Depends**: tickets that must be done first, of the same or an earlier stage; `check.mjs` rejects a cycle.
- **Size**: S (one module), M (a few modules), L (a subsystem).
- **Mode**: `delegated` (the `rebuild-implementer` subagent) or `pair` (the main session with Adrian), see
  `## Agents`.
- **Run**: `night` for a delegated ticket, which a night run can take without Adrian; `day-after` for a pair ticket
  that depends, directly or through other tickets, on a night ticket of its stage, so it runs by day after that night run; `day` for a pair ticket with no
  such dependency, by day before or after the night run; `night` also for a pair ticket whose `ticket.md` → `## Decisions`
  holds Adrian's dated answers to its variants sheet (D-054 (3)). No delegated ticket depends on a pair ticket of its own
  stage (D-011); `check.mjs` checks the column against the dependencies and, for a night pair ticket, the dated entry.
- **Mig.**: `yes` when the ticket needs a migration path (`## Stages` → conventions).
- **API**: Pi, bridge, Herdr or systemd behaviour that the fake engine cannot prove.
- **Seat**: the `## Deployment` steps that verify it on the seat.
- **Status**: `planned`, `ready` (a night run may take it, D-054 (1): its `ticket.md` exists, or, while a dependency
  is not `done`, the status is `ready (D-NNN, …)` and names the entries of `## Decisions` that hold what it needs, each
  naming the ticket), `active`, `blocked` (a night run's question waits for Adrian in `.night/questions.md`, the night
  mode of the rebuild prompt v6; the day session resumes the ticket), `done`, or `dropped (<reason>)` by Adrian's
  decision. `check.mjs` checks the record of `ready`, and that every criterion of a `ready` or `active` ticket that is
  no judgment names a command with its exit code that the allow-list of `.claude/settings.local.json` passes
  (`tools/ticket-rules.mjs`).

| ID | Title | Stage | Sources | Depends | Size | Mode | Run | Mig. | API | Seat | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| R-001 | Leftover files of cut features are listed and can be dropped | 1 | A-042 | R-010 | S | delegated | night | — | — | — | done |
| R-002 | Cut finish webhooks, coordinator signals and the finish ping | 1 | G1.3, A-027, A-060, A-076 | R-001 | L | delegated | night | yes | — | — | done |
| R-003 | Cut Devin and the Linear mirror | 1 | G1.5, G1.6, A-049 | R-001 | M | delegated | night | yes | — | — | done |
| R-004 | Cut the OMP engine | 1 | G1.7, A-049 | R-001 | L | delegated | night | yes | — | — | done |
| R-005 | Cut hosted `--tab` jobs; the GitHub module and groups run detached | 1 | G1.8, A-023 | R-001 | L | delegated | night | yes | herdr | 1.2, 1.3 | done |
| R-006 | Cut private planning, `highlight`, `ticket-author`, `wait`, `ticket series`, `continue --review` and `group status --json` | 1 | G1.12, T-18, T-37, A-079 | R-001 | M | delegated | night | yes | — | — | done |
| R-007 | Cut the Picture viewer and the map jobs | 1 | G1.4, §6, A-048, A-088, D-034 | R-001 | L | delegated | night | yes | — | — | done |
| R-008 | Cut the macOS branches | 1 | A-083 | — | S | delegated | night | — | — | — | done |
| R-009 | Cut the scout role and the `jg` cue | 1 | T-33, T-36, A-081 | R-001 | S | delegated | night | yes | — | — | done |
| R-010 | The author's working history leaves the tree; Limen's own test-line cap goes | 1 | T-39, T-11, §6 | — | M | delegated | night | — | — | — | done |
| R-011 | The same-task runner and the gate-time tool | 1 | H-21, T-11, T-41, §2, D-021 | — | L | delegated | night | — | pi | B.2 | done |
| R-012 | A root deployment script for a pinned SHA | 1 | D-008, D-010, §7 | R-002 | M | delegated | night | — | — | 1.0 | done |
| R-013 | One error type, exit codes as failure classes, a final JSON line | 1 | T-01, T-02, D-022, D-028 | R-002, R-003, R-004, R-005, R-006, R-007, R-009 | L | delegated | night | yes | — | — | done |
| R-014 | One command registry, a shared parser and generated help | 1 | T-19, T-18, T-26, T-37, D-028, D-037, D-038, D-039, D-040, D-041, D-042, D-043, D-044 | R-002, R-003, R-004, R-005, R-006, R-007, R-009, R-013 | L | pair | day-after | yes | — | — | done |
| R-088 | The same-task runner leaves no job running after an attempt | 1 | D-027, D-021 | R-011 | S | pair | day-after | — | pi | B.2 | done |
| R-091 | The same-task runner refuses an unmarked Pi event and states its touchpoint definition | 1 | D-045, D-046, D-021, H-21 | R-011 | S | delegated | night | — | pi | B.2 | done |
| R-090 | The deployment script names what it checked; a registry without a project refuses | 1 | D-045, D-046, D-008, §7 | R-012 | S | delegated | night | — | — | 1.0 | done |
| R-089 | The final line's `code` and `next` are a value or `null`; `next` is always a command | 2 | T-37, T-02, D-045, D-046 | R-014 | M | delegated | night | — | — | — | done |
| R-015 | One configuration reader; settings come only from owner files | 2 | T-03 | R-014 | M | delegated | night | yes | — | — | done |
| R-016 | One boundary parsing module with validators; the cast ratchet | 2 | T-27 | R-013 | M | delegated | night | — | — | — | done |
| R-017 | One Pi API adapter with type guards, checked against Pi's real types | 2 | T-32, D-055, D-058 | R-012, R-016 | M | delegated | night | — | pi | 2.2 | done |
| R-018 | One atomic-write module | 2 | A-022, T-25 | R-013 | L | delegated | night | — | — | — | done |
| R-019 | One lock module with process identity and a bounded wait | 2 | A-017, A-018, A-055, A-058, A-087, T-25, D-029, D-056 | R-018, R-020 | M | delegated | night | yes | — | — | done |
| R-020 | A Linux platform adapter and declared system requirements | 2 | A-083, T-12, T-32, D-060 | R-013 | M | delegated | night | — | — | — | done |
| R-021 | One `record.json` per job, written only by the transition function | 2 | S1+, A-019, A-053, A-056, T-20, T-25, D-057 | R-016, R-018, R-019 | L | delegated | night | yes | — | — | done |
| R-022 | Exact job references through one resolver | 2 | T-20, D-061 | R-014, R-021 | M | delegated | night | yes | — | — | done |
| R-023 | Commands are thin adapters over domain operations | 2 | T-26, D-044, D-045, D-046, D-061 | R-014, R-021, R-089 | M | delegated | night | — | — | — | done |
| R-092 | A refusal leaves no trace: `validate` then `apply` | 2 | T-38, D-061, D-070 | R-021, R-023 | L | delegated | night | — | — | — | done |
| R-093 | The round-3 notes of R-019 and R-021: the migration keeps `born`, guarded hook reads | 2 | T-25, T-02, T-30, D-062, D-063 | R-019, R-021, R-022 | S | delegated | night | — | — | — | done |
| R-094 | A queued wrapper ends when its job folder is gone; tests stop their wrappers | 2 | T-01, T-29, D-063 | R-093 | S | delegated | night | — | — | — | done |
| R-095 | The round-3 notes of R-022 and R-094: the shared-token report, `keeper`'s de-duplication, the record check | 2 | T-01, T-29, T-30, D-065 | R-022, R-094 | S | delegated | night | — | — | — | done |
| R-096 | One wake per event: the extra wake of the held-gate queue test, found and removed | 2 | T-29, D-067 | R-023, R-095 | S | delegated | night | — | — | — | done |
| R-097 | A failure on the subscription limit is `quota`, in the migration and at finalize | 2 | A-016, D-057, D-071 | R-021 | S | delegated | night | — | — | 2.3 | done |
| R-099 | The round-3 notes of R-092: a stale handoff gate, the class of an incomplete stop, the snapshot's git | 2 | T-38, T-02, D-077 | R-092 | S | delegated | night | — | — | — | done |
| R-024 | `limen stats` over records and transcripts | 2 | H-01, H-20, §2, T-33, D-072, D-073 | R-021, R-023 | M | delegated | night | — | pi | 2.3 | done |
| R-025 | Test coverage derived from the command registry | 2 | T-28, T-29, D-045, D-046, D-075, D-076 | R-014, R-023, R-092 | M | delegated | night | — | — | — | done |
| R-026 | Every job runs in its own systemd user scope | 3 | A-029, A-052, T-43 | R-020, R-021 | L | delegated | night | — | systemd | 3.2, 3.7, 3.8 | done |
| R-027 | The reaper ends a job only after its process group is gone | 3 | A-005, A-056 | R-026 | M | delegated | night | — | systemd | 3.2 | done |
| R-028 | SIGTERM reaches the engine; a signal without a stop request is a failure | 3 | A-020, A-052 | R-026 | M | delegated | night | — | pi | 3.8 | done |
| R-029 | One recorded failure cause per job | 3 | A-016, E-9, T-31, T-32, D-055, D-095 | R-017, R-021, R-100 | M | delegated | night | — | bridge | 3.4 | done |
| R-030 | Unlanded work survives: `limen abandon`, a guarded prune, a refusing spawn | 3 | A-001 | R-023, R-092 | M | delegated | night | yes | herdr | 3.6 | done |
| R-031 | `landed` and `abandoned` markers; retire moves records to the archive | 3 | A-002, §6 | R-030 | L | delegated | night | yes | — | 3.6 | done |
| R-032 | `limen seat sweep` runs on a timer; read commands never write or wait | 3 | A-024, T-04, T-18, A-017, §6, D-045 | R-012, R-027, R-031 | L | delegated | night | yes | systemd | 3.1 | done |
| R-033 | Alerts from their own account: failures and escalations only | 3 | A-066, A-054, T-18, D-084, D-085 | R-021 | L | delegated | night | yes | systemd | 3.3 | done |
| R-034 | Resume after the quota limit in code | 3 | A-016, A-068, §6, D-094, D-097, D-100 | R-029, R-032, R-033 | L | delegated | night | yes | pi, systemd | 3.4 | done |
| R-035 | Start-queue thresholds: a diagnosis at 30 min, a failure at 2 h | 3 | A-036 | R-026, R-033 | L | delegated | night | — | systemd | 3.8 | done |
| R-036 | Stall is measured over the whole job scope | 3 | A-059 | R-026 | M | delegated | night | — | systemd | 3.8 | done |
| R-037 | The closing commit of land and `ticket done` is atomic | 3 | A-021, A-057, T-38, D-094 | R-023, R-031, R-092 | M | delegated | night | — | — | — | done |
| R-087 | The job environment is an allow-list; git and gh in a job hold no credential (T1) | 3 | A-004, A-061, E-4, D-017 | R-015, R-021, R-026 | M | delegated | night | — | pi, bridge | 3.10 | done |
| R-098 | `limen stats` per landed ticket and per coordinator turn | 3 | §2, A-078, A-037, D-072, D-098 | R-024, R-031 | M | delegated | night | — | pi | B.3, B.4 | done |
| R-100 | One definition of the ISO time, the 429 rule, the error-code check and the jobs listing | 3 | T-25, D-080 | R-022, R-093, R-097 | S | delegated | night | — | — | — | done |
| R-101 | Prune, retire and leftover Herdr tabs are steps of the sweep; nothing is deleted | 3 | A-024, A-002, T-18, T-28, D-092, D-094, D-096, D-097 | R-032 | M | delegated | night | yes | herdr | 3.9 | done |
| R-102 | Seat rules are cut | 3 | A-010, T-42, D-094, D-097 | R-034 | M | delegated | night | yes | systemd | 3.5 | done |
| R-103 | Land runs as recorded steps; its `cleaned` step closes the job's Herdr tabs | 3 | A-021, T-04, T-18, T-28, T-38, D-092, D-094, D-096 | R-037 | L | delegated | night | yes | herdr | 3.9 | done |
| R-038 | The fake engine shows the model's view under the bridge | 4 | T-31, A-051, D-115, D-119 | R-017 | L | delegated | night | — | bridge | 4.1 | done |
| R-039 | The Limen context message: one per session, frozen, saved, sent again after compaction | 4 | A-086, A-037, A-079, A-051, T-36, E-13, E-16, D-114 | R-021, R-038 | L | delegated | night | yes | pi, bridge | 4.2 | done |
| R-040 | Role texts come from the package, in three registers | 4 | A-038, A-039, A-042, D-005 | R-001, R-039 | M | delegated | night | yes | — | — | done |
| R-041 | The turn cue holds only variable parts and the audience line | 4 | A-077, T-13, D-134 | R-039 | M | pair | night | — | pi | 4.4 | done |
| R-042 | The task-note mechanism is cut | 4 | A-044, A-059, D-121 | R-039 | M | delegated | night | yes | — | — | done |
| R-043 | Just-in-time reminders arrive in the triggering tool result | 4 | A-041, H-12 | R-039 | M | delegated | night | — | pi | 4.5 | done |
| R-044 | Module switches; hooks load by role and module | 4 | G1.10, G1.1, G1.2, G1.9, A-082, A-040, D-122, D-124 | R-015, R-039, R-040 | M | delegated | night | yes | pi | 4.7, 4.9 | done |
| R-045 | Tools and skills per role; a read-only role that writes fails | 4 | A-081, E-5, D-123, D-125 | R-042, R-044 | M | delegated | night | — | pi, bridge | 4.3 | done |
| R-046 | Role prompts are literal, sourced and budgeted (part 1: mechanism, frame, registers, role and module texts) | 4 | T-09, T-14, T-15, T-08, T-10, T-21, A-043, A-085, A-040, D-142 | R-040, R-041, R-042, R-044 | M | pair | night | — | — | — | done |
| R-114 | The coordinator manual is literal and sourced, and each role's context message has a token budget | 4 | T-09, T-14, T-08, T-18, T-34, A-085, D-142 | R-046 | M | pair | night | — | — | — | done |
| R-120 | The bridge view stops the trailing run at Pi's `system` entry and declares Claude Code's reply to a history that ends in a user record | 4 | T-31, D-148 | R-038 | S | delegated | night | — | pi, bridge | 4.1 | done |
| R-047 | The coordinator never waits | 4 | T-34 | R-039 | S | delegated | night | — | pi | 4.6 | done |
| R-104 | The sweep's daily prune archives every unregistered folder and waits on no job's lock; a queue entry is live only for a project's job | 4 | A-002, A-024, T-25, D-107 | R-101 | M | delegated | night | — | — | — | done |
| R-105 | The T-04 and T-26 scans follow what their rules name | 4 | T-04, T-26, D-107, D-116 | R-032, R-104 | M | delegated | night | — | — | — | done |
| R-106 | A watcher outside the agents' account keeps a copy of `main` and alerts on its forced update or deletion | 4 | A-006, §7, D-110, D-117 | R-033 | S | delegated | night | — | systemd | 4.10 | done |
| R-107 | The exit 4 of systemd 259's `is-active` reads as not active | 4 | A-029, E-18, D-112 | R-026 | S | delegated | night | — | systemd | 4.13 | done |
| R-108 | The stall rule follows every pending tool of a message | 4 | A-059, E-19, D-112 | R-036 | S | delegated | night | — | pi | 4.12 | done |
| R-109 | The alerts' unit sends over IPv4 first | 4 | A-066, D-108, D-112 | R-033 | S | delegated | night | — | systemd | 4.11 | done |
| R-110 | A continuation reuses its parent's context message; change notices and the board digest come only on a change | 4 | A-079, A-037, A-051, D-114, D-120, D-126 | R-039, R-042, R-043, R-044 | M | delegated | night | — | pi | 4.2 | done |
| R-111 | A wake is settled only by the run it entered; an idle sweep starts one run | 4 | A-089, A-090, D-128, D-129 | R-038 | L | delegated | night | — | pi | 4.14 | done |
| R-112 | The wake hook's tests stop the hook before they remove its folder | 4 | A-092, D-133, D-136, E-22 | R-043 | S | delegated | night | — | — | — | done |
| R-113 | The daily prune archives an unregistered folder whose status Git cannot read | 4 | A-093, D-139 | R-104 | S | delegated | night | — | — | — | done |
| R-115 | A reminder follows the `limen` call it belongs to; a reminder file with only its source comment gives none | 5 | A-041, H-12, D-146 | — | S | delegated | night | — | — | — | done |
| R-116 | The bridge and Pi contracts name their failure and test what they claim; Pi's message is declared once | 5 | T-31, T-32, T-02, T-25, D-119, D-146 | — | M | delegated | night | — | pi, bridge | 0.5 | done |
| R-117 | The context message's reference tests rewrite their files under a test-only switch | 5 | A-051, D-146 | — | S | delegated | night | — | — | — | done |
| R-118 | The `main` watcher keeps a refused `deleted` or `unwatched` send until it is sent | 5 | A-006, D-110, D-146 | — | S | delegated | night | — | — | — | done |
| R-119 | The daily prune moves a recorded worktree whose status Git cannot read | 5 | A-093, D-139, D-146 | — | S | delegated | night | — | — | — | done |
| R-121 | Every Bash call of the coordinator ends after 120 s; a call of one `limen` command keeps its own timeout | 5 | T-34, D-153 | — | S | delegated | night | — | pi | 5.21 | done |
| R-048 | Jobs run the bridge isolated: no `--approve`, `--offline`, a private `TMPDIR`, an explicit Claude Code path | 5 | A-025, E-3, E-4, E-15, D-005, D-017 | R-040, R-087 | M | delegated | night | — | pi, bridge | 5.8, 5.9 | done |
| R-049 | Root installs Pi, the bridge and Claude Code, and spawn refuses another Pi or bridge version | 5 | A-025, T-12, T-32, D-017, D-178 | R-017, R-020, R-048, R-127, R-128 | M | delegated | night | yes | pi, bridge | 5.3, 5.20 | done |
| R-050 | Coordinators start only through the root start script | 5 | A-033, A-029, A-025, A-094, A-095, A-096, T-24, D-017, D-178, D-179, D-181 | R-026, R-033, R-034, R-049, R-127 | L | delegated | night | yes | pi, herdr, systemd | 5.4, 5.6, 5.11, 5.20 | done |
| R-051 | Wakes carry a computed header; Limen's messages are custom messages | 5 | A-008, A-078, A-034, T-16, E-16, D-179 | R-039, R-132 | M | delegated | night | — | pi | 5.12 | done |
| R-052 | The handoff note goes through a registered tool | 5 | A-009, A-034, A-047, D-180 | R-051 | M | delegated | night | yes | pi | 5.5, 5.13 | done |
| R-053 | Steer entries carry an envelope; only the coordinator steers | 5 | A-028, D-179 | R-131 | M | delegated | night | yes | pi | 5.14 | done |
| R-054 | Owner files are one policy; land refuses a job branch touching them | 5 | A-011, A-095, §2, D-181 | R-103 | M | delegated | night | yes | — | 5.23 | done |
| R-055 | The owner channel publishes `main` by the coverage rule | 5 | A-006, T-22, §7, D-181, D-182, D-184 | R-031, R-054, R-050 | L | delegated | night | yes | systemd | 5.1, 5.2, 5.15, 5.23 | done |
| R-134 | `hold` and `replay` | 5 | A-006, T-22, D-182, D-184 | R-055, R-051, R-131 | L | delegated | night | yes | systemd | 5.15 | done |
| R-135 | `land --owner` through the owner channel | 5 | A-006, §2, T-10, D-182 | R-055 | M | delegated | night | — | systemd | 5.24 | done |
| R-136 | One word for publication: a job folder is created, a group finding is shared | 5 | T-18, D-181, D-184 | — | S | delegated | night | yes | — | — | done |
| R-056 | Egress allow-list templates for the agents' account | 5 | G2, A-004, D-175 | R-012, R-048, R-059 | M | delegated | night | — | systemd | 5.16 | done |
| R-057 | The GitHub poller keeps its own state and authorises fork pull requests | 5 | A-003, A-062, A-063, A-018 | R-005, R-019 | M | delegated | night | yes | systemd | 5.17 | done |
| R-058 | GitHub text reaches the coordinator only as a tool result | 5 | A-007, A-026, D-184 | R-051, R-057 | M | delegated | night | — | — | — | done |
| R-059 | One usage poller: a user timer writes `usage.json` and the quota resume reads it | 5 | A-016, A-047, D-165, D-174 | R-020, R-034 | M | delegated | night | — | systemd | 5.18 | done |
| R-060 | Agents create no timers; the sweep reports foreign timers and engines | 5 | T-42, A-029 | R-032, R-050 | M | delegated | night | — | pi, systemd | 5.19 | done |
| R-122 | A failed check run on the published `main` rings the phone and wakes the coordinator | 5 | D-154, A-006, G2, D-184 | R-055, R-051, R-134 | M | delegated | night | — | pi, systemd | 5.22 | done |
| R-123 | The prune of a workspace reads every repository's unregistered folders as no checkout | 5 | A-093, D-146, D-162 | — | S | delegated | night | — | — | — | done |
| R-124 | A watcher state that a run saw end starts a new occurrence when `main` goes again | 5 | A-006, D-110, D-146, D-168 | — | S | delegated | night | — | — | — | done |
| R-125 | The status line reads `usage.json` and loads only in coordinators | 5 | A-047, A-067, D-174, D-178 | R-059, R-050 | M | delegated | night | yes | pi | 5.5, 5.18 | done |
| R-126 | The doorbell's setup is TypeScript in `seat/`, and deploy puts the units back when its tag fails | 5 | A-047, D-010, D-052, D-107, D-174 | R-012, R-057 | M | delegated | night | yes | systemd | 5.17 | done |
| R-127 | Jobs run Pi and the bridge from root's install paths, not from `PATH` | 5 | A-025, T-12, D-017, D-178 | R-048 | M | delegated | night | — | pi, bridge | 5.10 | done |
| R-128 | Selected extensions and the sweep's `PATH` come only from root-owned folders | 5 | A-025, T-01, T-12, D-107, D-178 | R-048 | M | delegated | night | yes | pi, systemd | 5.6 | done |
| R-129 | Limen knows each run's API-equivalent cost, priced from Pi's catalog | 5 | §2, T-32, D-174, D-178 | R-098 | M | delegated | night | — | pi | 5.18 | done |
| R-130 | Coordinator hooks come only from the Limen install; the project stub is cut | 5 | A-025, D-178, D-179 | R-050 | M | delegated | night | yes | pi | 5.4 | done |
| R-131 | Coordinator-only commands ask the registration, not the environment | 5 | A-061, §2, D-052, D-179 | R-050 | M | delegated | night | yes | herdr | 5.4 | done |
| R-133 | Prompts come from the published copy | 5 | A-011, A-096, T-03, D-181, D-185 | R-055, R-050 | L | delegated | night | yes | — | 5.23 | done |
| R-137 | Settings come from the published copy | 5 | A-011, T-03, D-181, D-185 | R-133, R-126 | M | delegated | night | yes | — | 5.23 | done |
| R-132 | Wakes belong to the project's coordinator | 5 | A-033, A-016, A-066, D-156, D-179 | R-050 | L | delegated | night | yes | pi | 5.11 | done |
| R-139 | The mistake guard reads a here-string as one and refuses every timer an agent's Bash call makes | 6 | T-42, T-34, D-153, D-092, D-196 | — | S | delegated | night | — | — | — | done |
| R-061 | Tickets and the board are a core spec module with narrow parsers | 6 | A-048, T-12, D-198 | R-016, R-023 | L | delegated | night | — | — | — | done |
| R-140 | Existing tickets reach the narrow form: the front-matter migration and the core ticket contract | 6 | A-048, T-12, D-198 | R-061 | M | delegated | night | yes | — | 6.2 | done |
| R-141 | The engine install places Claude Code's native binary without its install script | 6 | D-178, D-199 | — | S | delegated | night | — | — | 5.3 | done |
| R-142 | The coordinator's start, a spawn and a continuation run Pi only on root's Node | 6 | A-025, D-201 | — | S | delegated | night | — | — | 5.4 | done |
| R-144 | A contract test runs Pi's own store of logins on the agent folders the install makes, with no model call | 6 | D-203, D-202, D-205, D-055 | R-143 | S | delegated | night | — | — | — | done |
| R-169 | `copiedText` refuses a path that a symbolic link leads through | 7 | A-011, D-092, D-230 | — | S | delegated | night | — | — | — | done |
| R-172 | The agents' account resolves no name but through the proxy | 7 | A-103, D-234 | — | M | delegated | night | — | systemd | 7.6 | done |
| R-175 | The coordinator's start refuses a pane without the proxy names while the egress rule is installed | 7 | A-106, D-234 | — | S | delegated | night | — | — | 7.8 | done |
| R-173 | A coordinator reads a failed check's log through the proxy | 7 | A-104, D-234 | — | S | delegated | night | — | — | 7.7 | done |
| R-171 | The end of a job whose worktree was never made records that, not a missing git | 7 | A-102, D-234 | — | S | delegated | night | — | — | — | done |
| R-174 | The guard judges a call that is one limen command as that command, its quoted arguments as data | 7 | A-105, D-234 | — | S | delegated | night | — | — | — | done |
| R-176 | Each step of a coordinator's and a job's start is timed on the seat | 7 | A-107, D-234 | — | M | delegated | night | — | pi | 7.9 | done |
| R-177 | A re-review keeps its candidate and criteria, and a `met` outside a scope carries over | 7 | A-015, T-06, D-235 | R-069 | M | delegated | night | — | — | — | done |
| R-178 | `limen escalate` and the owner's resolution | 7 | A-015, T-05, D-235 | R-069, R-068 | M | delegated | night | — | — | — | done |
| R-179 | Active owner decisions reach the coordinator each run and a ticket's jobs | 7 | A-034, T-42, D-237 | R-072 | M | delegated | night | — | pi | 7.10 | done |
| R-180 | `limen decide --answers Q-NNN` records the owner's answer to a question | 7 | T-05, A-034, D-237 | R-072, R-178 | S | delegated | night | — | — | — | done |
| R-181 | A ticket's job is spawned by its number | 7 | T-07, A-073, D-238 | R-063, R-065 | M | delegated | night | yes | — | — | done |
| R-182 | Limen builds a job's task from its ticket | 7 | T-07, A-044, D-224, D-238 | R-181, R-064, R-159 | M | delegated | night | — | — | — | done |
| R-183 | Repair and re-review tasks name the filed findings | 7 | A-035, A-073, D-236, D-238 | R-182, R-070 | S | delegated | night | — | — | — | done |
| R-184 | A landable job in the test plant | 7 | T-28, T-38, D-243 | R-177 | S | delegated | night | — | — | — | done |
| R-185 | Land asks nothing and states its condition | 7 | A-012, A-008, A-070, T-18, T-19, T-09, D-243 | R-071 | M | delegated | night | yes | — | 7.5 | done |
| R-186 | `limen stop --done` declares a job done | 7 | A-032, T-18, T-19, D-243 | R-159 | M | delegated | night | — | — | — | done |
| R-187 | Land's merge moves the target by compare-and-swap | 7 | A-021, T-38, T-23, D-243 | R-165 | M | delegated | night | — | — | — | done |
| R-188 | A project's gate runs only root's tools | 7 | G2, T-28, D-243 | R-159 | S | delegated | night | — | — | 7.11 | done |
| R-189 | Every line of `limen status` and `limen board` fits 100 characters; an abandoned job leaves Candidates | 7 | T-10, T-18, A-085, D-244 | R-073 | M | pair | night | — | — | — | done |
| R-190 | `limen show` and `limen seat queue` name the queue wait, the time limit and the thresholds | 7 | T-10, D-107, D-244 | — | S | delegated | night | — | — | — | done |
| R-191 | The board digest comes from the status renderer | 7 | T-37, A-037, D-244 | R-073 | S | pair | night | — | — | — | done |
| R-145 | Each ticket keeps the times of its life and an optional estimate fixed when it is made | 7 | D-204, T-40 | R-065, R-066 | M | delegated | night | — | — | — | done |
| R-146 | `limen forecast`: a ticket, a series, a milestone or the project, by Monte Carlo of the project's own history | 9 | D-204, T-40 | R-145, R-076 | M | delegated | night | — | — | — | done |
| R-143 | Pi's store of logins lies outside root's engine tree, so the coordinator and jobs can lock it | 5 | A-094, D-166, D-202 | — | M | delegated | night | — | pi | 5.3 | done |
| R-147 | A job starts Pi with `--no-approve`, so Pi reads no trust store in root's job agent folder | 5 | A-025, A-094, E-3, D-166, D-205 | R-143 | S | delegated | night | — | pi | 5.8 | done |
| R-148 | The foreign-work report leaves out a root's timer no one changed | 5 | A-029, T-42, D-206 | R-147 | M | delegated | night | — | — | 5.19 | done |
| R-149 | A steer reaches the model inside the next tool result | 5 | A-028, E-1, E-16, D-207 | R-148 | M | delegated | night | — | bridge | 5.14 | done |
| R-150 | The foreign-work report's engine match takes Claude Code's `claude.exe` | 5 | A-029, T-42, D-207 | R-148 | S | delegated | night | — | — | 5.19 | done |
| R-151 | Claude Code's auto memory is off in every session of Limen | 5 | A-094, A-096, D-181, D-208 | R-150 | S | delegated | night | — | — | 5.3, 5.20 | done |
| R-062 | Owner limits in `limits.json`: `maxJobs` and `testLineCap` | 6 | A-014, T-11, T-03, D-210 | R-015, R-054, R-133, R-137 | M | delegated | night | yes | — | 6.1 | done |
| R-152 | Routes per role come from `routes.json`; route flags are refused; the coordinator's route comes from the file | 6 | A-030, A-059, T-03, D-210 | R-062, R-137 | L | delegated | night | yes | — | 6.1 | done |
| R-153 | `limen init` writes the owner settings it proposes in `limits.json` and `routes.json` | 6 | A-014, A-030, T-03, T-19, D-210, D-214 | R-062, R-152 | M | pair | night | — | — | 6.1 | done |
| R-154 | A `ticket done` test closes its recorded tabs under the gate's load: a reproduction and the fix | 6 | A-097, D-211 | — | S | delegated | night | — | — | — | done |
| R-155 | `limen ticket check` refuses what T-22's rules forbid in a ticket | 6 | T-22, D-215 | R-061 | M | delegated | night | — | — | — | done |
| R-156 | A hook on `main` refuses a commit no Limen command made and a rewrite of `main` | 6 | T-22, T-34, D-182, D-214, D-215 | R-065 | M | pair | night | yes | — | — | done |
| R-157 | `limen ticket new --survey` writes a survey ticket's criteria | 6 | T-34, D-214, D-215 | R-063, R-065 | M | pair | night | — | — | — | done |
| R-158 | The test runs report every test: no `--test-force-exit`, and a wait that never holds ends with its test | 6 | A-098, D-216 | — | M | delegated | night | — | — | — | done |
| R-063 | Typed acceptance: the line grammar, `ticket check`, and the criteria copied into the record at spawn | 6 | A-031, T-06, T-12, D-217 | R-061, R-062 | L | delegated | night | yes | — | 6.2 | done |
| R-159 | Limen runs every `Check` and the project gate command at a job's end, once per tip, outside its scope | 6 | A-031, A-059, A-015, T-03, D-121, D-217 | R-063 | L | delegated | night | yes | systemd | 6.1, 6.5 | done |
| R-160 | One registry of limits in code, generated into the docs, with T-10's check over `templates/` | 6 | T-10, D-217 | — | M | delegated | night | — | — | — | done |
| R-161 | A spawn's wait for the wrapper's handshake names its cause, and holds under load | 6 | A-099, D-218 | — | S | delegated | night | — | — | — | done |
| R-162 | The review and the wake wait for Limen's runs: the review spawn refused until they pass, the wake held while they run | 6 | A-031, A-059, D-121, D-219 | R-159, R-064 | M | delegated | night | — | — | — | done |
| R-163 | The egress list holds Claude Code's sign-in hosts | 6 | D-175, D-223 | — | S | delegated | night | — | bridge | 6.6 | done |
| R-164 | `limen migrate` writes the generated board and prints the old prose sections | 6 | T-23, A-045, T-38, D-224 | R-066 | S | pair | night | yes | — | 6.4 | done |
| R-165 | `ticket check` and land refuse a board that differs from the generated one; the keeper is cut | 6 | T-23, A-072, A-045, T-18, D-224 | R-066 | M | pair | night | yes | — | — | done |
| R-166 | `limen ticket renumber` moves a ticket to a free number | 6 | A-045, D-224 | R-065 | S | pair | night | — | — | — | done |
| R-168 | The T-10 width test of `limen status` holds at any checkout path | 6 | A-100, D-225 | R-160 | S | delegated | night | — | — | — | done |
| R-170 | A review's detached worktree passes the hook on `main` | 6 | A-101, D-233 | — | M | delegated | night | yes | — | 6.8 | done |
| R-064 | The review verdict and findings are parsed from the reviewer's result | 6 | A-013, T-08, G4 | R-063 | M | delegated | night | — | bridge | 6.3 | done |
| R-065 | Ticket commands: start, drop, commit; a generated outcome; land refuses a ticket it cannot close | 6 | A-070, T-22, D-214, D-215 | R-037, R-055, R-061 | L | pair | night | yes | — | — | done |
| R-066 | The board is generated by every command that changes tickets, and by `limen spec fix` | 6 | T-23, A-045, A-072, T-18, T-10, §6, D-224 | R-065 | M | pair | night | yes | — | — | done |
| R-067 | The job label is built by code | 7 | T-24, D-238 | R-063, R-069 | M | delegated | night | yes | herdr | 7.4 | done |
| R-068 | `limen ask` and `limen answer`: typed questions in the record | 6 | T-05, T-15, D-214 | R-051, R-133, R-062 | L | pair | night | — | — | — | done |
| R-069 | Review rounds per ticket and their limit | 7 | A-015, T-24, D-235 | R-055, R-135, R-064, R-068, R-159, R-162 | M | delegated | night | — | — | — | done |
| R-070 | Limen files a review's verdict on `main` | 7 | A-035, D-236 | R-064, R-065 | M | delegated | night | — | — | — | done |
| R-071 | `limen land` passes only on code-checked conditions | 7 | A-012, A-032, G3, T-40, §7, D-243 | R-063, R-064, R-069, R-070, R-159, R-162, R-177, R-184 | M | delegated | night | — | — | 7.5 | done |
| R-072 | `limen decide`: owner decisions with a checked quote, a scope and a lifetime | 7 | A-034, T-05, T-42, D-237 | R-068 | M | delegated | night | — | pi | 7.3 | done |
| R-073 | The footer and `limen status` share one renderer; question blocks are chat entries | 7 | T-15, T-16, T-10, D-244 | R-068, R-072, R-180 | M | pair | night | — | pi | 7.2 | done |
| R-074 | An answered question opens the ticket that records it in `docs/` | 7 | T-05, D-239 | R-065, R-068, R-180 | S | delegated | night | — | — | — | done |
| R-075 | `needs-adam` keys become open request records | 7 | T-21 | R-068 | S | delegated | night | yes | — | 7.1 | done |
| R-076 | Owner touchpoints and questions in `limen stats` | 7 | T-40, T-05, D-241 | R-024, R-068, R-178, R-180 | M | delegated | night | — | — | — | done |
| R-138 | `limen stats --signals`: recurring patterns from the records | 7 | D-193 | R-069, R-076 | M | delegated | night | — | — | — | done |
| R-192 | An expired or refused Claude login of the agents' account rings the owner's phone once | 8 | A-108, D-247 | — | S | delegated | night | — | — | 8.3 | done |
| R-193 | The seat's setup docs install root's Node as the seat holds it, and the smoke job runs on a ticket | 8 | A-109, D-247 | — | S | delegated | night | — | — | — | done |
| R-194 | A coordinator's start and a job's first turn drop the seconds of the hooks' load | 8 | A-107, D-247 | — | M | delegated | night | — | pi | 8.4 | done |
| R-195 | `limen migrate` reports what it changes or cannot change, and one line per step | 8 | D-247 | — | S | pair | night | — | — | — | done |
| R-196 | A coordinator reads a failed check's log by a form the seat's gh prints | 8 | A-110, D-247 | — | S | delegated | night | — | — | 8.5 | done |
| R-197 | The GitHub doorbell's setup and doctor accept root's Node as the seat holds it | 8 | A-111, D-248 | — | S | delegated | night | — | — | — | done |
| R-198 | `limen file-review` tries a `not filed` filing again, and FINDINGS_NOT_FILED names that try | 8 | T-37, D-236, D-249 | — | S | delegated | night | — | — | — | done |
| R-077 | The group prompts say what the code does | 8 | G1.2, T-35, D-122, D-251, D-254, D-262, D-263 | R-078, R-203, R-204, R-205, R-206, R-207, R-208 | M | pair | night | — | — | 8.1 | done |
| R-199 | Code parses a synthesis result and checks each quote in a fetched source | 8 | T-35, T-08, A-034, D-251 | — | M | delegated | night | — | — | — | done |
| R-200 | `limen research submit` queues a question, and a scanner refuses one that holds a secret or names no source | 8 | G1.11, G2, T-18, T-10, T-25, A-014, D-251 | R-044, R-199 | M | delegated | night | — | — | — | done |
| R-201 | The research account's seat tool installs the spool and a service that scans each request again | 8 | G1.11, G2, A-004, D-251, D-255 | R-200 | M | delegated | night | — | systemd | 8.2 | done |
| R-202 | Limen files a question's reports and judgment on main with each citation's check, and frees its slot | 8 | G1.11, A-046, §6, T-35, D-121, D-236, D-251, D-261 | R-070, R-198, R-199, R-200, R-201, R-214 | M | delegated | night | yes | — | 8.2 | done |
| R-203 | A group's job lands only through its group: land refuses a member by its record, and the environment checks are mistake guards | 8 | A-029, D-254 | — | S | delegated | night | — | — | — | done |
| R-204 | Peer batches are JSON data under a fixed header, and a member's tool result keeps its structured content | 8 | A-069, D-254 | — | M | delegated | night | — | pi | 8.1 | done |
| R-205 | `limen group land` makes a model-free job at the final result's tip, which checks and review pass like any job | 8 | A-045, A-075, T-35, D-254 | R-203 | M | delegated | night | yes | — | 8.1 | done |
| R-206 | The lead hears a group once, by a wake whose header counts the final result's open divergences; the lead hook, its timer and the Herdr prompt go | 8 | A-080, A-082, D-122, T-35, D-254 | R-205 | M | delegated | night | yes | pi | 8.1 | done |
| R-207 | A team member gets its workers' results without `limen group wait`, which goes with the registry's `movedBy` | 8 | G1.2, D-042, D-254 | R-204 | M | delegated | night | yes | pi | 8.1 | done |
| R-208 | Groups take their teams' routes from `routes.json`, a team's role is named apart from the coordinator, and the fixture runs | 8 | G1.2, T-18, D-254 | R-206 | M | delegated | night | yes | — | 8.1 | done |
| R-209 | Root's engine install gives the research account an agent folder and a store of logins | 8 | G1.11, D-251, D-255 | — | S | delegated | night | — | pi, bridge | 8.2 | done |
| R-210 | A runner unit runs a queued question's two researchers, one at a time, in a sandbox | 8 | G1.11, A-004, A-016, D-251, D-255 | R-201, R-209 | M | delegated | night | — | pi, systemd | 8.2 | done |
| R-211 | Code fetches each cited source of a report into a folder it makes after the engine ended | 8 | G1.11, T-35, D-251, D-255 | R-210 | M | delegated | night | — | — | 8.2 | done |
| R-212 | A queued job survives a start reading that its test rewrites | 8 | A-112, D-256 | — | S | delegated | night | — | — | — | done |
| R-213 | A steer reaches a team job held at the end of its run | 8 | D-042, D-258 | R-207 | S | delegated | night | — | pi | 8.1 | done |
| R-214 | The research scan hands each question its judge after both reports, on routes the published copy gives each run | 8 | G1.11, §6, D-251, D-261 | R-211 | M | delegated | night | — | — | 8.2 | done |
| R-215 | The coordinator hears a question once, by a wake that counts its open divergences or names its refusal, and a spawn of a researcher or a judge refuses | 8 | G1.11, T-35, T-37, D-251, D-261 | R-202 | M | delegated | night | yes | — | 8.2 | done |
| R-216 | A question the 5-hour limit stopped is queued again 5 minutes after the reset, at most 3 times, then fails with the alert | 8 | A-016, D-251, D-261 | R-059, R-202 | M | delegated | night | yes | — | 8.2 | done |
| R-217 | A synthesis result with no divergence line is no synthesis | 8 | A-113, T-35, D-262 | — | S | delegated | night | — | — | 8.1, 8.2 | done |
| R-218 | A research run has no `finish`, so its final message is its report | 8 | A-114, D-262 | — | S | delegated | night | — | — | 8.2 | done |
| R-219 | An estimate of work time with a basis | 9 | D-263, D-267, D-204 | R-077, R-145, R-076 | M | delegated | night | — | — | — | done |
| R-220 | After a compaction Limen sends again the fixed text a session holds outside its context message | 9 | D-267, A-086 | R-077, R-078 | M | delegated | night | — | pi | 9.2 | done |
| R-221 | A team job reads the findings of other members only in a tool result | 9 | D-267, A-069, D-042 | R-207, R-213 | S | delegated | night | — | pi | 9.2 | done |
| R-222 | The group proof fixture runs on the seat as its docs say | 9 | A-115, D-268 | — | S | delegated | night | — | — | — | done |
| R-223 | A job whose route's provider has no login fails with a cause that names the provider | 9 | A-116, D-268 | — | M | delegated | night | — | pi | 9.3 | done |
| R-224 | `limen show` of a landed job shows the change it landed after its branch is deleted | 9 | A-117, D-268 | — | S | delegated | night | — | — | — | done |
| R-225 | Seat tools fail with Limen's error type: the start tool, the GitHub setup and deploy | 9 | T-01, T-02, D-046, D-269 | R-240 | M | delegated | night | — | — | — | done |
| R-226 | The other seat tools fail with Limen's error type, and `SeatFailure` goes | 9 | T-01, D-269 | R-225, R-240 | M | delegated | night | — | — | — | done |
| R-227 | One module holds Git's object-id and name patterns, `main`'s ref and root's Node path | 9 | T-25, D-196, D-269 | R-225, R-226, R-240 | M | delegated | night | — | — | — | done |
| R-228 | One walk of root ownership: the doctor, the poller and the GitHub setup judge paths through one module | 9 | T-25, D-196, D-269 | R-225, R-227, R-240 | M | delegated | night | — | — | — | done |
| R-229 | The GitHub poller's files pass boundary validators | 9 | T-27, D-092, D-269 | R-228, R-240 | M | delegated | night | — | — | — | done |
| R-230 | `github connect`, `deliver`, `disconnect` and `resolve` go through the runner, and the GitHub refusals are typed | 9 | T-38, D-070, D-269 | R-228, R-229, R-240 | M | delegated | night | — | — | — | done |
| R-231 | `group share`, `group close` and `steer` go through the runner, and the group files pass validators | 9 | T-38, T-27, D-070, D-269 | R-240 | M | delegated | night | — | — | — | done |
| R-232 | `init`, `workspace init`, `ticket new` and `migrate` go through the runner, and their refusals are typed | 9 | T-38, T-01, D-070, D-269 | R-240 | M | delegated | night | — | — | — | done |
| R-233 | The wake hook's factory is split into named parts | 9 | T-27, D-269 | R-240 | M | delegated | night | — | — | — | done |
| R-234 | The hook delivery names every failure: wake, steering, finish and wake delivery | 9 | T-01, D-092, D-269 | R-233, R-235, R-240 | M | delegated | night | — | — | — | done |
| R-235 | The job wrapper is split into named steps, and its side channels go through one best-effort function | 9 | T-01, T-27, D-092, D-269 | R-240 | M | delegated | night | — | — | — | done |
| R-236 | The start queue, recovery, pruning and the stream reader name their failures | 9 | T-01, D-092, D-269 | R-235, R-240 | M | delegated | night | — | — | — | done |
| R-237 | The record reader's damage names one safe step, and the job modules name their failures | 9 | T-01, T-25, D-092, D-269 | R-227, R-236, R-240 | M | delegated | night | — | — | — | done |
| R-238 | Herdr, the status summary, Picture and the platform name their failures and parse through validators | 9 | T-01, T-27, D-269, D-275 | R-225, R-226, R-227, R-228, R-229, R-230, R-231, R-232, R-233, R-234, R-235, R-236, R-237, R-240 | M | delegated | night | — | — | — | done |
| R-239 | Every declared code has its `CODE:` test, and every refusal test of a change command compares the snapshot | 9 | T-28, T-38, D-075, D-080, D-269 | R-230, R-231, R-232, R-240 | M | delegated | night | — | — | — | done |
| R-240 | The ratchets count today's sites, and two scans join them: `biome-ignore` debt and catches that end without a throw | 9 | T-27, T-01, T-25, D-269 | R-080, R-241, R-242, R-243, R-244, R-245 | S | delegated | night | — | — | — | done |
| R-241 | The spawn, Herdr and doorbell scenarios move to the files of their commands and modules | 9 | T-29, D-270 | R-083 | M | delegated | night | — | — | — | done |
| R-242 | The finish and wake story moves to the wake hook's tests, each test with its own run | 9 | T-29, T-31, D-270 | R-083 | M | delegated | night | — | — | — | done |
| R-243 | The steering story moves to the files of its hooks and commands, each test with its own run | 9 | T-29, D-270 | R-083 | M | delegated | night | — | — | — | done |
| R-244 | The group story moves to the files of its commands, hook and round modules, with no fixed hold | 9 | T-29, T-31, D-270 | R-083, R-221 | M | delegated | night | — | — | — | done |
| R-245 | The housekeeping tests move to the seat sweep's and the registry's files, and every other test file is placed | 9 | T-29, D-270 | R-083 | M | delegated | night | — | — | — | done |
| R-246 | No real waiting in tests: `waitJob` waits for the lock, and a scan holds the count at zero | 9 | T-31, D-115, D-270 | R-241, R-242, R-243, R-244, R-245 | M | delegated | night | — | — | — | done |
| R-247 | Every registry command has its success test | 9 | T-28, D-076, D-270 | R-230, R-231, R-239, R-241, R-243, R-244 | M | delegated | night | — | — | — | done |
| R-248 | Each named test checks one mechanism, and the named test files open with one line | 9 | T-29, T-18, D-092, D-270 | R-083, R-084, R-228 | S | delegated | night | — | — | — | done |
| R-249 | The seat tools name their failures: no handler of `seat/` ends without a throw | 9 | T-01, T-25, D-269, D-275 | R-225, R-226, R-240 | M | delegated | night | — | — | — | done |
| R-250 | GitHub, research and the project modules name their failures and parse through validators | 9 | T-01, T-27, D-269, D-275 | R-228, R-229, R-230, R-240 | M | delegated | night | — | — | — | done |
| R-251 | The runtime, the job modules R-237 left, the hooks and the remaining modules name their failures: every ratchet of R-240 outside R-082's files reaches zero | 9 | T-01, T-27, D-269, D-275 | R-234, R-236, R-237, R-238, R-240, R-249, R-250 | M | delegated | night | — | — | — | done |
| R-252 | A wake test's folder removal waits for the hook's last sweep | 9 | A-118, D-276 | R-246 | S | delegated | night | — | — | — | done |
| R-253 | `github doctor` runs on a seat a test can build, and has its success test | 9 | T-28, D-076, D-277 | R-247, R-250 | M | delegated | night | — | — | — | done |
| R-254 | The lint configuration names no deleted file or person, and Picture's front-matter parser is split into named steps | 9 | T-27, D-269, D-278 | R-240 | M | delegated | night | — | — | — | done |
| R-255 | The handler exceptions are final: each entry holds its count, R-251's catch-alls are narrowed or keep a reason, and `branchTip` tells a missing branch from a failed read | 9 | T-01, T-25, T-27, D-269, D-278 | R-251 | M | delegated | night | — | — | — | done |
| R-256 | Tests read JSON through the boundary's validators, and the cast scan counts an annotation on `JSON.parse` | 9 | T-25, T-27, D-269, D-278 | R-239, R-240 | M | delegated | night | — | — | — | done |
| R-257 | Two waits get seams: the wrapper's decoder is a function, `finalizeJob` has a seam before its transition, and the wake fixtures write valid progress | 9 | T-31, D-270, D-276, D-278 | R-246, R-252 | S | delegated | night | — | — | — | done |
| R-258 | One clock that a test drives: the module, its test knob, the test project's clock file and the spawn's handshake on it | 9 | T-31, T-03, D-270, D-276, D-278, D-281 | R-257 | M | delegated | night | — | — | — | done |
| R-259 | The word plant leaves `test/`: the test fixture module and its names say project | 9 | T-18, D-146, D-279 | R-248 | M | delegated | night | — | — | — | done |
| R-260 | T-18's words leave the code: identifiers and texts say project, activity, group registry and the GitHub module | 9 | T-18, D-146, D-280 | R-259 | L | delegated | night | yes | — | — | done |
| R-264 | The wrapper's limits and the TERM's grace run on the clock | 9 | T-31, T-03, D-278, D-281 | R-258 | M | delegated | night | — | — | — | done |
| R-265 | The start queue's thresholds and settle and a Check's limit run on the clock | 9 | T-31, T-03, D-278, D-281 | R-258, R-264 | M | delegated | night | — | — | — | done |
| R-266 | The other limits tests wait out run on the clock, and a scan holds the class at zero | 9 | T-31, T-03, D-278, D-281 | R-258, R-264, R-265 | M | delegated | night | — | — | — | done |
| R-261 | Code constants reach the docs in generated sections with staleness and width tests | 9 | A-084, T-02, T-10, D-282 | R-258, R-264, R-265, R-266 | M | delegated | night | — | — | — | done |
| R-262 | The job and command docs say what the final code does | 9 | A-084, T-18, D-282 | R-261 | M | delegated | night | — | — | — | done |
| R-263 | The setup and seat docs say what the final code and the seat do, and name no one | 9 | A-084, T-18, T-21, D-282 | R-261, R-262, R-267 | M | delegated | night | — | — | — | done |
| R-267 | `seat/deploy.ts` deploys commits of `main` after the rebuild | 9 | D-282 | R-012 | S | delegated | night | — | — | — | done |
| R-078 | The research prompts and the synthesis rule say what the code does | 8 | G1.11, A-046, T-35, T-14, D-251, D-262 | R-202, R-214, R-215, R-216, R-217, R-218 | S | pair | night | — | — | 8.2 | done |
| R-079 | The quality pass is a module triggered by code | 8 | G1.13, A-071, D-249, D-250 | R-044, R-071 | M | delegated | night | — | — | — | done |
| R-080 | Picture serves record data only; `touches:` is optional | 8 | G1.4, A-048 | R-044, R-061 | M | delegated | night | — | — | — | done |
| R-167 | Picture rewrites its map's sources from the generated board and refuses a vanished source | 8 | A-045, A-072, T-18, D-224, D-252 | R-080, R-165 | S | delegated | night | yes | — | — | done |
| R-081 | `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the ticket template and `package.json` from the code; `SECURITY.md` names the boundaries and accepted risks | 9 | A-050, A-084, T-02, T-10, T-21, T-39, D-282 | R-080, R-082, R-083, R-084, R-085, R-086, R-219, R-220, R-221, R-257, R-258, R-260, R-261, R-262, R-263, R-264, R-265, R-266, R-267 | M | pair | night | — | — | — | done |
| R-082 | Every ratchet reaches zero: the lint configuration, the front-matter parser splits and the end of `UNTYPED` | 9 | T-27, T-01, T-25, D-196, D-269, D-275, D-278 | R-080, R-225, R-226, R-227, R-228, R-229, R-230, R-231, R-232, R-233, R-234, R-235, R-236, R-237, R-238, R-239, R-240, R-249, R-250, R-251, R-254, R-255, R-256 | M | delegated | night | — | — | — | done |
| R-083 | The test-file scans start as ratchets, and the unit test files move to their subjects | 9 | T-29, D-270 | R-080 | M | delegated | night | — | — | — | done |
| R-084 | Comments resolve and name no person | 9 | T-30, T-21 | R-080 | M | delegated | night | — | — | — | done |
| R-085 | The table of old command names leaves; the final help | 9 | T-18, T-19, D-146, D-279, D-280 | R-080, R-219, R-259, R-260 | M | pair | night | yes | — | — | done |
| R-086 | Context-message budgets from the final measurement | 9 | T-09 | R-046, R-080, R-114, R-219, R-220 | S | delegated | night | — | — | — | done |
| R-268 | Test mode holds only outside a root-owned release | 9 | A-119, T-03, D-285 | — | S | delegated | night | — | — | — | done |
| R-269 | The CI check's time limit fits the gate | 9 | A-120, D-285 | — | S | delegated | night | — | — | — | done |
| R-270 | Tests read a job's steer inbox by its numbered entries | 9 | A-121, D-287 | — | S | delegated | night | — | — | — | done |
| R-271 | Hook tests shut their session down before their folder is removed | 9 | A-122, D-288 | — | S | delegated | night | — | — | — | done |
| R-272 | CI passes on GitHub's runner | 9 | A-123, D-290 | — | M | delegated | night | — | — | — | done |
| R-273 | The fake engine's block survives a TERM to its process group | 9 | A-124, D-291 | — | S | delegated | night | — | — | — | done |
| R-274 | Limen runs on Pi 1.11.0, and root's install can move Pi | 10 | T-32, D-300 | — | M | delegated | night | — | pi | 10.2 | done |
| R-275 | `limen start <project folder>` starts a project's coordinator | 10 | T-18, D-300 | — | S | delegated | night | — | — | 10.3 | done |
| R-276 | `limen init` proposes Claude Opus 5.6 | 10 | D-300 | R-274 | S | delegated | night | — | — | 10.1 | done |
| R-277 | The wake hook's watch skips each job's temporary folder | 11 | D-310 | — | S | delegated | night | — | — | 11.3 | done |
| R-278 | Background scopes give way to the coordinators on the CPU | 11 | D-310 | — | S | delegated | night | — | — | 11.3 | done |
| R-279 | The hold reads the unshared changes before the queued events | 11 | A-126, D-312 | — | S | delegated | night | — | — | — | done |
| R-280 | A group start takes no open run for a prior one | 11 | A-127, D-313 | — | S | delegated | night | — | — | — | done |
| R-281 | A wake's text is built once, for the claim that sends it | 11 | A-128, D-315 | — | S | delegated | night | — | — | 11.5 | done |
| R-282 | A waiting wake costs a sweep no write to the disk | 11 | A-129, D-316 | — | S | delegated | night | — | — | 11.5 | done |
| R-283 | The wake tests bound a wait for the disk by time, not by turns of the loop | 11 | A-130, D-317 | — | S | delegated | night | — | — | — | done |

Taste rules with no ticket of their own:
- T-17: binds the rebuild files, not Limen; its check runs in `adrian-rebuild/tools/check.mjs` since rebuild stage 3.

Notes for the tickets (facts a ticket needs that its row cannot hold):

Reading the notes at the close (2026-12-19): every row above is `done`, so no note is open work. Each note was taken by
the ticket its heading names, or by the ticket a decision moved it to, whose `ticket.md` holds it (D-269 (1)):
R-015's and R-062's route notes by R-152 (D-210), R-078's retry of a `not filed` filing by R-198 (D-249 (1)), R-082's
parts by R-225–R-258 (D-269, D-275, D-278; R-082's own row is M, the last part D-269 left it, where D-196 (3) had made it L), the notes
headed R-249–R-251 whose bodies still say R-238 by the ticket of their heading (D-275 (2)), and R-081's by R-261–R-263
(D-282 (5); T-21's names scan covers `docs/` since R-263). A note keeps the tense and the ticket of the day it was
written; an open point a ticket's `outcome.md` left is listed by `evidence/gate-5.9-inventory.md` → §4. Rows are
found by their ID: their order in the table carries no meaning.
- R-062 (seat, 2026-11-20, trial route of `a0.1.1`): a `limen continue` started with the model `claude-opus-5-5` and
  no provider failed in 3 s with no tool call: the route counts as bridged only by its provider (`engineRoute`), so
  the job's Pi ran without the bridge and refused the model as ambiguous across providers. A continuation inherits no
  route from its parent; the same holds at `rebuild-base` (`LIMEN_PROVIDER: continuation.provider ?? ""` in both), so
  it is no regression of stage 1. Part of A-030: the routes of R-062 cover `continue`, which takes the parent's
  recorded route unless its flags name another.
- R-067, R-081: the job label carries the round from the counter of R-069 (T-24), so R-067 depends on R-069; the docs
  are written from the final code (A-084), so R-081 depends on R-082–R-086.
- R-014: it registers the commands that remain after the cuts, so it depends on the cut tickets of stage 1, and it gives
  them the names of T-18 where no other ticket's mechanism is needed: `limen jobs` becomes `limen status --all` and
  `limen show <id>`, and `limen queue` becomes `limen seat queue`.
- R-001: A-042's decision defines the mechanism ("`limen status` lists leftover template copies once; `limen init
  --drop-leftovers` removes them"); R-001 builds it once, and every cut ticket registers the leftover paths of its
  feature.
- R-010: the cap it removes is the 3,500-line cap on Limen's own `test/`, a sentence in Limen's `spec/vision.md` read by
  a test (T-11); the projects' optional `testLineCap` in `limits.json` is a different setting, built by R-062.
- R-011: the runner takes the project, the parent commit, the ticket file and the reference test paths as arguments;
  the rebuild session has no access to the projects, so Adrian picks the ticket before B.2 by the criterion of
  `## Measurement`. One attempt is a whole coordinator session, run headless through Pi's RPC mode (D-021).
- R-005: the GitHub module's review today reads the job's `hosted` file and gives up without it
  (`src/integrations/github-review.ts:146`); hosted jobs: 0 in both projects (gate 2 §1).
- R-012: the script is `seat/deploy.ts` (TypeScript, D-010), which also puts `seat/` under `tsconfig.json` and
  the scan for `.sh` files in `seat/` and `bin/`; it reads job state through the record module once R-021 exists.
  R-032 and R-056 add the unit verification and the nftables check to it; the Pi type contract runs in the repository
  (D-055). The D3 test that
  `src/` and `hook/` have no dynamic `import(` on the job-finalize path lives here (none at `rebuild-base`).
- R-009, R-046: under the bridge Claude Code's subagent tool is always denied (E-5), so the condition of T-33 for a
  subagent in the coordinator's session does not hold; the manual recommends no subagent. A short question is the
  coordinator's own, a long one is a survey ticket (T-34).
- R-029 (from R-017's review, 2026-11-20): on Pi 1.5.1 an error a hook's handler throws becomes an extension error
  for every event except `tool_call`, whose handler error Pi rethrows, and that blocks the tool call (`runner.js`
  `emitToolCall` has no try/catch). A guard's `BAD_DATA` therefore reaches the job by two paths, which R-029's
  `engine-error` must both record.
- R-013: until R-082, the `catch` scan of T-01 is a ratchet over the author's 148 sites (40 `.catch(() => {})`, 108
  `catch {`, T-01 → Why). It depends on the cuts of stage 1 (D-028), so it reworks no code a cut removes and its
  `process.exit` scan holds over `src`, `hook` and `bin` at its own commit (D-025).
- R-014: it also cuts `group wait` (T-19 names `group start`, `status`, `stop` and `land`; `wait` is rejected), whose
  time limit R-013 turns into a typed error (D-028).
- R-040: its criteria include `git grep -q '"templates/agents.md"' -- src hook` → exit 1, the global check that R-001
  confines to its own paths, because R-040 removes the `AGENTS.md` fallback of `hook/communication.ts:307` (D-025).
- R-088: the four round-3 notes of R-011's review (`R-011-same-task-runner/review.md` → Round 3): wait for `pid` as
  well before the second stop, stop Pi before the job stops (or read the job list again after them), correct the
  comment on a queued job's `state`, and give the test of the second stop a short bound (D-027).
- R-015: from a0.2.0 the settings live in the project's `.agents/limen/limits.json`, which exists at `rebuild-base`
  with `prepare` and `toolStall` (`src/project/limits.ts:7`), and the environment no longer overrides them.
  `LIMEN_WORKER_MODEL` and `LIMEN_REVIEWER_MODEL` stay readable, as the only listed exceptions, until R-062 brings
  `routes.json`; dropping them first would make the silent fallback of A-030 the default.
- R-019: it also fixes A-087 (D-029): the takeover of a dead lock renames it to a unique name, then creates the new
  lock with `wx`, and the seat registry is written under the lock through `atomicWrite`; an injection point between
  "found dead" and "taken over" lets a test force the interleaving of two processes, which fails before the fix every
  time; `test/s9-housekeeping.test.ts:135` stays, and a registry test asserts 41 entries after 41 concurrent
  registrations with a dead lock owner.
- R-020: git is declared by the feature Limen needs (`git worktree list --porcelain -z`), not by a version number, so
  the gate's shim (D-001) satisfies it on the laptop's git 2.34.
- R-050: its coordinator start script runs R-020's requirements check (T-12 (2): "checked at `limen init` and at
  coordinator start"), since no start path exists before it.
- R-021 (R-016 review round 3, notes 1-3; R-021 moves the records onto `src/boundary.ts`): the comment above
  `RAW` in `src/boundary.ts` says what `JSON.stringify` escapes (C0 included; DEL, C1, U+2028 and U+2029 are left to
  `escaped`); the 40-character cut of a shown value never splits an escape or a surrogate pair; format characters
  (category Cf, such as U+202E) are escaped too, so a record value cannot change how a terminal shows a log line.
- R-021 (R-018 review round 2, notes 1 and 3; R-021 rewrites both places): the comment at `src/job/record.ts:12`
  says every file of the job record is written by `atomicWrite`, while `log` is appended to (T-30); the comment at
  `src/job/publication.ts:154` says the transcript copy keeps the source's mode "as `copyFile` did", which holds only
  when the umask does not narrow it (the copy is never wider).
- R-022 (R-021 review round 2, note 3): after R-021 one record that reads as `BAD_DATA` makes `resolveJob` (which
  reads every folder's record for its label) and plain `limen status` fail with exit 4; only `status --all` shows such
  a record as INVALID. The one resolver decides how a record it cannot read takes part in a reference (for example:
  an exact id still resolves, a label match skips it and names it), with a test.
- R-024: `limen stats` of a0.2.0 over a migrated copy of the whole history of both projects is the "before" of the
  job counts, M-07's tokens by class per job and M-11's failure kinds; M-03, M-04, M-06 and M-07 per landed ticket and
  per coordinator turn are R-098's, after R-031 (D-072; `## Deployment` B.3, B.4).
- R-030: from R-068 on, a job in `needs-decision` does not block worker spawns for other tickets (T-05 (5)).
- R-039: `context-size.mjs` learns to measure the context message in this ticket (M-01).
- R-110 (the line R-039 sets, its `ticket.md` → `## Decisions` 5): R-039 already carries the parent's `context.md` into a
  continuation, so the child holds one context message; R-110 adds the one notice of the files changed since the
  parent's message was built (A-079), the in-session `changed <file>` notices (A-037), the board digest at the end of
  the context only when it changed (A-037, A-051's second test), and the golden of the continuation mode (A-051).
- R-110 (R-039 review round 3, note 1; D-092): the doc comment of `deliverContext` in `hook/communication.ts` says
  "Each handler calls `forget` first", which holds only for its `session_start` and `session_compact` handlers; R-110,
  which adds handlers to that file, makes the comment true (R-039 `outcome.md` → Open points 7).
- R-083 (R-039 review round 3, note 2): the paired tests of `test/s4-steering.test.ts` share a run folder through a
  file-level variable (`coord`, `parent`), so the second of a pair fails on a missing file when run alone; the rewrite
  gives each test its own run (R-039 `outcome.md` → Open points 8).
- R-040 (R-039 `outcome.md` → Open points 4): the literal `"templates/agents.md"` is now in
  `src/runtime/context-message.ts` (`MANUAL_FILE`), so R-040's criterion over `src` meets it there; its protocol step 2
  checks the criterion at its `HEAD` (D-025).
- R-040, R-048: the project's `AGENTS.md` goes into the context message exactly when the job runs the bridge isolated
  (E-15, D-005); R-040 builds the rule from a launcher flag, and R-048 turns isolation on, so the file never arrives
  twice. Neither project has an `AGENTS.md` today (gate 2 §1).
- R-048 (R-110 `review.md` → Round 1; R-110 Decision 21): R-110's notice compares a continuation's frozen message, the
  parent's, with the parts built for the child's route, so a continuation whose route's bridge isolation differs from
  its parent's gets a false notice on its first run: `AGENTS.md` when the child runs isolated and the parent did not,
  `.agents/limen/styleguide.md` in the reverse case (the frozen `AGENTS.md` part reads as the end of the styleguide's);
  when R-048 turns isolation on, the comparison takes the isolation the frozen message was built with, or R-048 shows
  that a parent and its continuation never differ in it.
- R-048 (`evidence/role-context-r110/outcome.md` → Open point 1): `adrian-rebuild/tools/role-context.mjs` builds each
  job's message with `bridgeIsolated: false`, as the reference files' test does; once R-048 turns isolation on, M-01
  measures a job's message as its route builds it (the `AGENTS.md` part included), in the same ticket.
- R-044, R-045 (R-040 review round 3, note 2; present at `rebuild-base`): `resolvePreamble` accepts any
  `templates/<name>.md`, so `--role manual`, `--role communication`, `--role capability` or `--role styleguide` loads a
  text that is no role as a job's preamble (`resolvePreamble` in `src/job/spawning.ts`); with R-044's role table as the one list of
  job roles (R-045 Decision 9), `--role` accepts only its roles and refuses the rest with `ROLE_UNKNOWN`.
- R-046 (R-040 review round 1, note 6): the context message heads the manual "Coordinator manual" (T-18), while
  the first line of `templates/manual.md` still reads "# Agent shop manual" and its line 58 "the speech register's Specs
  section"; the literal
  wording sets one name.
- R-044: the switches go into the existing `limits.json`; its migration lists the modules each project uses (the
  GitHub module when connected, groups when a group record exists), and Adrian switches those on in step 4.9. Its
  criteria include (D-040, D-122 (1)): the modules header of `limen --help` has the text of D-122 (1), and each module
  line's `[on]` or `[off]` is built from that module's switch (a golden test with one module on and the rest off).
- R-032, R-034, R-037, R-101, R-102, R-066 (D-039, D-096, D-097): each one's criteria include "the command registry
  holds no entry with `movedBy` naming this ticket" (R-032: `sweep`, and it moves `prune` to R-101; R-034 moves `rule`
  to R-102; R-037 moves `close` to R-101; R-101: `prune`, `close`; R-102: `rule`; R-066: `keeper`). The ticket that
  removes the last `movedBy` entry also removes the field and the exception of R-014's registry test, which fails until
  it does (D-042), so that a top-level command acts only on `job`, `owner` or `project`.
- R-023 (D-044, R-014's review round 4): the static scan that no command words are read outside `src/parser.ts`
  (R-014 moved the `--help` lookup and the `jobs` refusal's words into the parser); the test of `--help` as a flag's
  value (R-014's parser test) asserts the command's own exit 1, so a parser refusal no longer passes it; the
  import cycle between `src/parser.ts` and `src/old-names.ts` (R-014 → `outcome.md` → Open points).
- R-081 (D-044, R-014's review round 4): the caller list above the internal section of `docs/commands.md` names every
  caller the generated lines name (a rule command after its timer died, `limen group status`).
- R-077 (D-042): its criteria include "the command registry holds no entry with `movedBy` naming this ticket" (`group
  wait`) and a fake-engine test in which a team member with a worker allowance gets each worker's result although it
  no longer calls `group wait`, including a worker that ends after the member's turn would have ended.
- R-103 (D-041 (6); R-032 `ticket.md` → Out of scope, 2026-11-23): `limen diff` and `limen open` in Herdr record their
  tab's place under the job folder (`src/integrations/herdr.ts:102-133`, `:389-397`), which T-04 forbids for `diff`, a
  read command; those places serve the closing of the job's tabs, which R-103's `cleaned` step rewrites, so R-103
  makes `diff` and `open` change commands (D-096 (2)). Once read commands write nothing, `limen <command> --help`
  shows the kind of T-19 (D-041 (6)).
- R-103 (R-037 `review.md` → Round 3, note 1, D-092): two pointers of R-037 in `test/cli/land.test.ts`, "Review
  round 1, F1" and "Review round 2, G5", name no ticket beside older pointers of other tickets with the same names
  (T-30); R-103, which rewrites land and its tests, writes them as "R-037, review round 1, F1" and "R-037, review
  round 2, G5".
- R-103 (R-037 `review.md` → Round 1, note 6, D-092): when releasing the ticket-lanes lock fails after a close
  whose commit is on the branch, land wraps that error in its failure and says that nothing of the close was written,
  with `next` `limen ticket done <codes>`, which would then refuse; the recorded `closed` step reads the closing commit
  from Git, so a land that fails after its commit reports the commit and continues from it.
- R-103 (D-075, D-094 (3); R-037 `ticket.md` → Decisions 9 and Risk, 2026-11-23): land's `irreversible` mark, with
  T-28 (3)'s test that a rerun of land continues and a test that nothing is lost; and a kill between the closing
  commit's branch move and the checkout's `git read-tree -m -u` leaves the checkout behind the branch on the close's
  paths with no error printed, which the `closed` step, recorded with the commit, continues when land runs again.
- R-023 (D-045 (2), D-046): the `jobs` refusal (R-014 review round 4, note 1): a flag present names `limen status
  --all`, and only `limen jobs <ref>` names `limen show <ref>` (D-038); a test that every non-empty `next` of a refusal,
  for the mixed forms `limen jobs --all a1b2c3d4` and `limen jobs -- --all` included, passes the shared parser and is
  not itself a usage error.
- R-025 (D-045 (6)): `rule` is `change` (its entry covers `set` and `end`); `status` and `show` are `change` while they
  reap dead jobs; a test that every `read` command, run on a test project, leaves the project's files and `.limen/`
  unchanged (the snapshot function of T-38 (4)).
- R-032 (D-045 (6.2)): `status` and `show` become `read`, and R-025's test of `read` commands passes for them.
- R-032 (D-056 (4)): the systemd units it writes set `TimeoutStartSec`, so that a unit that waits on a lock (R-019's
  60 s bound) is not stopped first.
- R-025 (R-090 → `outcome.md` → Open points 1): the other scans of `test/structure.test.ts` (`filesIn` for `seat/`,
  `bin/`, `src/`, `hook/`, and `sources`) still walk ignored files; they read only the files git knows, through R-090's
  `knownFiles`, so an ignored file (an editor's swap file) cannot change a scan.
- R-082 (D-070): it brings the ratchet of T-38's shape to zero: every change command without `movedBy` follows
  `validate` then `apply`, and its refusals are typed.
- R-037 (R-092 review round 1, finding 12): only `ticket done` takes the ticket-lanes lock; `land`'s `closeTickets`
  runs its plan and apply without it, so its re-check does not exclude a concurrent `ticket done`.
- R-025 (R-018 review round 2, note 5; T-29 (5)): `test/cli/github.test.ts` opens with two header lines, and the
  header of `test/cli/continue.test.ts` does not name its transcript-mode test.
- R-126 (R-059's before D-174): no shell scripts (D-010; R-033 replaces the bell): `docs/seat/github-setup.sh` becomes TypeScript in `seat/`,
  and every unit calls `node /opt/limen/seat/<tool>.ts`.
- R-031 (D-080; R-099 `outcome.md` → Open point 2): a job whose record leaves `.limen/jobs/` before the poller saw it
  past `starting` leaves a GitHub handoff gate that no rule tells from a crash's, so a rerun of the claim's command
  would start a new job; the archive is where a gate can find the claim's job after a retire.
- R-031 (D-088; R-030 `review.md` → Round 4, note 2): R-030's test of a nested repository reads only the gitlink's
  commit and the nested repository's status, never its other branches, stash or reflog, so commits there go with the
  worktree after abandon; the `abandoned` marker that replaces the branch test should be set only when the save holds
  the whole worktree.
- R-032 (D-080; R-099 `outcome.md` → Open points 7 and 8): a crash between the job record and the wrapper's start
  leaves a `starting` record with no pid, which the reaper skips and prune removes only after the 10-minute grace; a
  crash before publication's rename leaves `.limen/.publishing-<id>`, which no line of `src/` removes outside
  `publishJob`'s `catch`. The sweep finds and ends both.
- R-032 (D-088; R-030 `review.md` → Round 5, notes 2–4): R-030's rule of a gitlink to a commit the project lacks
  (`unsavedGitlink`) keeps also a worktree whose gitlink folder holds no nested `.git`, so in a project with a
  registered submodule, or whose `main` records such a gitlink, no worktree and no landed branch is removed any more
  (nothing is lost; the kept lines grow); a clean candidate whose `HEAD` has no commit makes the whole prune fail with
  `GIT_FAILED` and Git's words only; a gitlink path that holds a tab is cut at it in the `kept` line. The sweep's prune
  checks a gitlink only where a nested `.git` is there, names the worktree in that failure, and reads `-z` entries
  whole.
- R-032 (R-027 `ticket.md` → Out of scope, 2026-11-22): R-027 ends a dead wrapper's scope before `failed`, but three
  paths still read the wrapper alone or trust a scope's end: the deployment gate of `seat/deploy.ts`, the
  migration's `folderLive` and the other `liveJob` callers treat a dead wrapper with a live engine as not running; a
  terminal job of any finisher whose scope end failed keeps its processes, and nothing checks it again; prune removes
  a terminal job's clean worktree while its scope may still be active (`jobKeeps`, `src/runtime/pruning.ts`). The sweep
  checks the scope of every job it reads, and escalates a job whose scope cannot be ended.
- R-032 (D-092; Q-42; R-031 `review.md` → Round 3, the two notes that need code): the GitHub poller reads a job's
  record and then its `result` and `log` without a lock, so a retire between the two reads moves the folder and the
  one terminal reply on GitHub says "No result or check evidence recorded." and names `limen show <id>`, which refuses
  an archived job (`src/integrations/github-poller.ts`); and `abandonedOf` names two functions with two meanings, the
  record field's validator (`src/job/record.ts`) and the migration's evidence of an abandon (`src/job/migration.ts`),
  against T-25 and T-18. R-032 makes retire a step of the sweep on a timer, so every reader that races a retire is
  settled there, with R-031's open points (round 1's finding 8: retire moves a folder without the job's own lock; open
  point 4: a job retired before its owed wake or alert).
- R-036 (D-092; Q-43; R-035 `review.md` → Round 1, note 1): the wake hook delivers a job's advisory once per
  coordinator session (the receipt `_advisory.<session>`, `hook/wake.ts`), and R-035 writes the queue's diagnosis into
  the same field, so a job diagnosed in the start queue gets no stall advisory after it in that session (the record and
  the log keep each one). Each advisory names its source (queue or stall), the receipt is per source and session, and
  a test shows a stall advisory after a queue diagnosis delivered.
- R-032 (D-092; R-031 `outcome.md` → Open point 1, and its `ticket.md` → `## Decisions`, AC-12 read within the
  ticket's scope): `removeUnstartedRecords` (`src/runtime/pruning.ts`) still deletes the folder of a record that never
  started whose spawner is gone, and a folder with no record. By z. 29 (archive instead of delete) the sweep's prune
  step moves both into the job archive instead, with a test that nothing is lost (T-28 (3)).
- R-032 (D-092; R-027 `outcome.md` → `## Night defaults` 2, Q-44): a `running` record with no `scope` whose pid has no
  recorded start time, while a live process holds that pid, stays `running`, since the reaper cannot attribute the
  group (z. 14); the sweep escalates such a job (an alert and a `limen status` line) rather than leaving it so.
- R-032 (D-092; R-027 `review.md` → Round 1, findings 4 and A): `scopeState` reads `is-active` exit 3 as gone, also
  for a `deactivating` scope, which may still hold processes (`src/platform/linux.ts`); and a reaper that runs inside
  the reaped job's own scope (an engine whose wrapper was killed alone runs `limen show`) gets its own TERM before any
  write, so the job stays `running`. The sweep reaps from outside every job scope and reads a `deactivating` scope as
  not yet ended.
- R-103 (D-092, D-094 (3); R-031 `outcome.md` → Open point 2): `ticket done` writes its `landed` markers after its
  commit, outside its operation, so a failed marker write leaves the jobs unmarked while a rerun refuses
  `NO_ACTIVE_TICKET`; as a recorded step of the close, the marker write is continued when the command runs again
  (T-38 (3)).
- R-087 (D-092; R-028 `review.md` → Round 3, note 1): the test knob `LIMEN_END_GATE` (`endGate`,
  `src/runtime/wrapper.ts`) holds a wrapper's end with no bound of its own, so a spawner's environment that held it
  would hold every job's end until `limen stop`; it is one of the test knobs that R-087 makes read only in test mode
  (T-03), as the R-050, R-087 note below says of `LIMEN_CGROUP`.
- R-029 (D-092; R-028 `review.md` → Round 2, finding 2, and Round 3, note 2): the exhaustion's TERM to the group
  (`exhaust`, `src/runtime/wrapper.ts`) writes `<reason>; sending TERM` before its call and drops the call's result
  (T-01); and the wrapper takes the TERM's flag in the engine's `close` handler, so a TERM between the engine's `exit`
  and `close` (a process that inherited its stdout still holds the pipe) still counts, and the job ends `failed` with
  no result written. R-029 sets each kind where its detector runs, so there the exhaustion's TERM logs its result and
  the end takes the TERM's flag at the engine's `exit`.
- R-033 (D-080; R-021 `outcome.md` → Open points): since R-021 the bell needs `node` on its service's `PATH`; the
  alerts that replace it, and seat step 3.3, name what their service runs.
- R-035 (D-090; R-033 `review.md` → Round 3, notes 2 and 3): two items in `seat/alerts.ts`: a project the alerts first
  read after their first run, and an install run again after `limen init`, mark that project's existing failures as
  reported without sending them (A-054); the summary of a run that reads no project counts an unreadable project once,
  however many registries list it. Each with a test that fails before it.
- R-038 (D-080; R-024 Open point 3, R-096 Open point 1): the fake engine writes `{"task": …}` into its transcript,
  which is no Pi entry, so `limen stats` over a fake job names it under `Not read`; and a message a hook sends while
  `agent_settled` is emitted, which starts a new run as Pi's `prompt` defers it, has no test of its own.
- R-051 (D-080; R-022 `outcome.md` → Open points): the wake's own listings of `.limen/jobs/` (three in
  `hook/wake.ts`, one in `src/job/wake-delivery.ts`) go through the resolver's listing, whose scan then covers them.
- R-058 (D-080; R-099 Open point 9): `limen github status` (`doorbellStatus`, `src/integrations/github-claims.ts`)
  prints the newest claim copy's `job` field as the copy holds it; a job can write that copy, so the field is printed
  only in the form of a job id, as R-099's G1 does for the refusal.
- R-058, R-065 (D-116 (2)): R-105's read-command ratchet lists `src/commands/github.ts` with R-058 and
  `src/commands/ticket.ts` with R-065, each a command file that holds read and change commands; each ticket's criteria
  include that its entry is gone from that ratchet, which then fails on a stale entry. Since R-105 (its Decision 10
  (2), a night default) the entry also covers the waits those read commands reach, so the ticket that removes it lists
  each wait they still reach by reason in the scan's wait list (`READ_WAITS`, `test/structure.test.ts`) or cuts it.
- R-083 (D-115 (3)): T-31 (4)'s scan for real waiting in tests is R-083's: it defines real waiting over the whole of
  `test/` (the author's `waitJob`, `within` and `until` wait on real processes by design, which T-31 keeps) and brings
  its count to zero.
- R-083 (R-108 `review.md` → Round 2, note 1; T-29 (5), (6)): R-108 added a line to the opening comments of
  `test/u5-engine-stream.test.ts` and `test/runtime/stalled-tool.test.ts` (each 2 lines at `ab68dbd`, 3 after it);
  R-083, which renames the stream's test file, gives each of the two one opening line on what it tests.
- R-082 (D-080; R-025 `outcome.md` → Open points): scan (b)3 holds a test by the command it runs, not by its code, so
  the unit tests that run no command (the parser's, the lock's, the runner's, the resolver's) leave
  `WITHOUT_SNAPSHOT` and their codes are proved by a command's refusal test that compares the snapshot.
- R-028, R-036, R-087, R-050, R-060 (R-026 `ticket.md` → Out of scope, 2026-11-22): every job runs in
  `limen-job-<id>.scope`, and its record's optional `scope` holds `unit`, `cgroup`, `memoryPeakBytes`,
  `cpuMicroseconds` and `oomKills`. R-028 maps a signal with `oomKills` above 0 to kind `oom` (A-052); R-036 reads the
  scope's `cpu.stat` for the stall and records the peak CPU rate from its samples (M-09); R-087's allow-list keeps the
  user-bus variables (`XDG_RUNTIME_DIR`, `DBUS_SESSION_BUS_ADDRESS`), which a job that spawns jobs needs for its
  children's scopes, and the fake scope's marker in tests; R-050's coordinator runs in no `limen-job-*` scope; R-060
  tells job scopes by that prefix.
- R-060 (R-026 review round 1, note 5): since R-026 the A-083 scan of `test/structure.test.ts` bans the literal
  `systemd-run` in `hook/`; T-42's guard, a hook that refuses `systemd-run --on-calendar`, needs its exemption there.
- R-050, R-087 (R-026 review round 1, note 6; R-026 `outcome.md` → Open points): `src/platform/linux.ts` reads the
  test knobs `LIMEN_CGROUP` and `LIMEN_CGROUP_ROOT` in production paths (the wrapper's in-scope check, the
  finisher's readings through `cgroupFolder`, the scope's end), so on the seat a spawner's environment that held them
  would make the scope's end `gone` without a kill or pass an unscoped wrapper. The fakes need both in the engine's
  environment (the fake `systemctl` finds a scope's members by them), so R-087's allow-list keeps them for tests, as
  the note above says; the guarantee is that the knobs are read only in test mode (T-03), which R-087 makes true, and
  the coordinator's start script passes neither (R-050). (Corrected after R-026 review round 3, notes 4 and 5.)
- R-102 (R-026 review round 2, note 9; D-094 (2)): since R-026 a rule's timer that cannot start writes "rule <name>:
  its timer could not start: …" to stderr after the handler may have written its final line, which then is no longer
  the last stderr line (T-02); R-102 cuts `limen rule`, and with it this path.
- R-102 (R-029 review round 1, note 2, and `outcome.md` → Open point 1): R-029 writes a coordinator session's newest
  guard refusal as `refusal.json` into its registration folder `.limen/coordinators/<session>/`, which `limen status`
  reads (T-32 (4), R-029 Decision 8); when R-102 removes that registration (D-097 (6) (b)), it keeps a per-session
  place for the file or moves it, with `limen status`'s warning and its test, and it closes the gap of a session that
  never registered (its refusals reach only Pi's chat). From R-029's review round 3 (D-092, the rounds of fixes
  spent), with a test each that fails before: (1) a registration folder with no recorded `born` still takes the
  refusal on the pid alone (`writeCoordinatorRefusal`; `born` is written fire-and-forget at registration), so a
  folder matches only on the whole identity; (2) `coordinatorRefusals` reads `refusal.json` through the guarded read
  of the record (no symlink followed, a size bound), and a directory or an unreadable file is shown as its BAD_DATA
  line instead of failing the whole `limen status`.
- R-081 (R-026 `outcome.md` → Open points): `SECURITY.md:9` still describes the escaped-descendant check of the
  removed `src/runtime/contain.ts`; the job's scope replaces it.
- R-102 (R-032 `ticket.md` → `## Decisions` 16): the T-04 import scan of `test/structure.test.ts` lists `rule` as an
  exception that names R-102; when R-102 moves `rule`, the exception goes, and the scan passes without it. Done: R-102
  removed the exception with `rule` (`a26d5f4`); since R-105 the scan's only lists are its mixed command files (R-058,
  R-065) and its wait exceptions.
- R-087 (R-032 `ticket.md` → `## Decisions` 17): R-032 adds the test knob `LIMEN_LINGER_DIR` (the linger folder,
  `src/config.ts`), so R-087's count of 13 test knobs is 14; R-087's test mode covers it as the others.
- R-082 (R-032 `review.md` → Round 3, note 5, D-092): on the sweep's path each start-queue entry file is still read with
  `readFile(...).catch(() => undefined)` (`src/runtime/start-queue.ts`, `removeDeadEntries`), so an entry the sweep
  cannot read is neither removed nor named (T-01); R-032 made only the folder's listing strict there, and the waiting
  wrappers and `limen seat queue` keep the listing's catch-all as well.
- R-082 (R-036 `review.md` → Round 3, note 1, D-092): the sample at the engine's end (`last()` of `scopeSamples`,
  `src/runtime/wrapper.ts`) awaits its log line with no catch, so a failed `cpu.stat` read and a failed log append at
  once reject `runInternalJob`, and `src/main.ts` ends a job whose engine exited 0 `failed`, kind `internal`; a tick
  sends the same failure to `failLog`. The end's side channel goes through the one best-effort function of T-01, as the
  tick's does.
- R-087 (R-036 `outcome.md`, (g)): R-036 adds the test knob `LIMEN_STALL_TICK_MS` (the stall's tick, `src/config.ts`),
  so R-087's count of test knobs, 14 after R-032, is 15; R-087's test mode covers it as the others.
- R-101 (R-032 `review.md` → Round 3, note 7, D-092): two tests of `test/cli/sweep.test.ts` claim more than their
  mechanism: the test of an unlistable start-queue folder also asserts that the dead job is reaped, which its step
  cannot make fail, and the test that a run removes a dead queue entry and says how many registers a second project
  no assertion reads; R-101, which adds its daily steps to the sweep and these tests, makes each test check one
  mechanism (T-29).
- R-103 (R-098 `review.md` → Round 3, note 2, D-092): the time of a `ticket done` land's marker, the ticket's day at
  `T00:00:00.000Z`, is written in `src/job/landing.ts` and matched by its own regex `DAY_ONLY` in
  `src/job/statistics.ts`; R-103, which rewrites the marker steps of land and `ticket done`, gives the form one
  definition in the module that writes it, which `stats` reads (T-25 (2)).
- R-103 (R-101 `review.md` → Round 3, note 1, guessed, D-092; R-101 `outcome.md` → Open point 7): R-101's daily close
  of leftover tabs (`closeLeftoverTabs`, `src/integrations/herdr.ts`) asks Herdr on every daily run about each
  recorded tab of every finished job of closed features still in `.limen/jobs/`, through a blocking `spawnSync` with
  the 10 s bound, so a Herdr that hangs costs 10 s per tab and about 30 tabs pass the sweep unit's 300 s (the run is
  cut, writes no stamp and repeats each minute); R-103, which rewrites the tab close for its `cleaned` step, records a
  tab once it closed or Herdr no longer lists it, so it is not asked again, and bounds the step's total time.
- R-060 (R-047 `review.md` → Round 1, note 3): the test "the mistake guard's module imports no module, so it starts no
  process, reads no file and writes nothing" (`test/runtime/mistake-guard.test.ts`) matches only lines that start with
  `import`, so a use of the global `process` (such as `process.getBuiltinModule`) or an `import(…)` inside an
  expression would pass it; R-060, which extends the module with T-42's timers, makes the test check what its name
  says (T-29).
- R-060 (R-059 `review.md` → Round 1, note 6): the agents' account has a second Limen timer, `limen-usage.timer`
  (R-059), beside `limen-sweep.timer`; R-060's report of foreign timers counts both as Limen's (`USAGE_TIMER` of
  `src/platform/systemd-units.ts`).
- R-060 (D-107; R-032 `outcome.md` → Open points 5 and 6): `limen seat sweep --install` inside a job's scope is not
  refused, though the run refuses `SWEEP_IN_JOB` (agents create no timers, T-42); `--uninstall` reads `is-active` as
  unknown both for `inactive` and a failed probe, so a timer file removed by hand stops every rerun.
- R-062 (D-107; R-033 `outcome.md` → Open point 5; R-034 `outcome.md` → Open point 4): `limen init` rewrites the
  registry with `atomicWrite`, which drops the alerts' ACL until root installs again (a registry writer that keeps
  the file's ACL); a parent with a `null` model resumes on `defaultModel()`, where the routes of R-062 decide.
- R-126 (R-059's before D-174; D-107; R-033 `outcome.md` → Open point 6): after `seat/deploy.ts`'s units step succeeds and the next tag fails,
  the checkout goes back but the new units stay loaded.
- R-126 (R-057 `review.md` → Round 2, note 1): while the registered exception `LIMEN_GITHUB_STATE_DIR` is read, a
  process of the agents' account that sets it points `github review` or `github work` at a state of its own, where a
  forged readable copy carries no refusal receipt, so R-057's `GITHUB_CLAIM_REFUSED` holds only for readers of the
  default state; R-126, which replaces the six exceptions, makes the coordinator side read only the state root's
  constant.
- R-126 (R-057 `review.md` → Round 3, note 1; `outcome.md` → Open point 9): the poller's readable copies and poll lock
  get 0640 only through the mode given to `open`, so a umask stricter than 0022 in the poller's unit would make them
  0600 and the coordinator's reads fail with `GITHUB_STATE`; R-126, which writes the doorbell's units in TypeScript,
  sets `UMask=0027` in the poller's unit or has the poller set those files' modes, with a test.
- R-128 (D-107, D-178; R-034 `outcome.md` → Open point 5 and `ticket.md` → Decision 2): the sweep unit's `PATH` is
  the installing process's own; a declared `PATH` is R-128's (T-12). The declared `PATH` names root-owned folders
  only, so a project toolchain kept in the agents' home is not on a resumed job's `PATH`; step 5.6 checks that the
  projects' toolchains resolve to root-owned paths (R-049 inventory open point 10).
- R-049 (R-048 `review.md` → Round 1, note 2): R-048's check of the job agent folder reads the folder and its
  `claude-bridge.json`, not the folders above it, so a writable `/opt/limen-engine` would let the agents' account swap
  the folder; R-049, which makes that tree, makes its folders root's and writable by no one else and checks them.
- R-049 (R-127 `review.md` → Round 1, note 1; R-127 `outcome.md` → Open points 2 and 3): the package names stand twice,
  in `src/platform/engine-install.ts`'s paths and as `PI.package` and `BRIDGE.package` in
  `src/platform/requirements.ts`, tied by a test; R-049, which declares the versions there, keeps one source of the
  names (`PI` and `BRIDGE` in the install module). `JOB_AGENT_FOLDER`'s message ends "(step 5.3, R-049)" and should
  name `node /opt/limen/seat/engine.ts install`, as `ENGINE_MISSING` does; `docs/jobs.md`'s job agent folder still
  says "the pinned Claude Code" (D-178 (4)).
- R-049 (R-128 `review.md` → Round 1, notes 1 and 2; R-128 `outcome.md` → Open point 1): `rootOwnedProblem`
  (`src/platform/root-owned.ts`) lets a missing part throw a raw `ENOENT`, so an extension removed between
  `normalizeWorkerExtensions`' `realpath` and the check ends exit 5, not `EXTENSION_GONE`; R-049, which runs the same
  function over its install tree, where a missing part is a real state, makes a missing part a typed answer and gives
  both callers their class. It also decides whether a selected package folder's contents are walked: today only the
  path and the folders above it are root's alone.
- R-130 (R-127 `outcome.md` → Open point 4; moved from R-050 by R-050 `ticket.md` → Decision 12): the manual
  `bin/limen-group-fixture.mjs` prints a lead command that starts the coordinator's `pi` by name with the project stub
  R-130 cuts; R-130 rewrites it to load the hooks by absolute path as R-050's start tool does, keeping the fixture's
  test exports, which the start tool does not pass (T-03).
- R-050 (R-049 `review.md` → Round 2, notes 2–4; R-049 `outcome.md` → Open points 3 and 5): R-050 extends
  `seat/engine-setup.ts install` with the coordinator agent folder, so it also (a) refuses at staging a Claude Code
  `package.json` without a valid `version` as bad data (today it installs, and jobs record `unavailable`); (b) makes a
  read error of Claude Code's `package.json` other than a missing file a typed failure before `capturedVersions` runs
  async, so it cannot surface as an unhandled rejection; (c) splits the test of `test/runtime/engine.test.ts` that holds a
  non-bridged route ignoring an open bridge folder, and the first-install test of `test/seat/engine-setup.test.ts`
  (its npm words, the manifest, the swap and the printed versions), into one mechanism each (T-29 (3)). A ticket that changes `PI` or
  `BRIDGE` meets the kept `package.json` and lockfile, which `npm ci` installs at the old version and the integrity
  check then refuses; that ticket decides how the tool takes the new version.
- R-055 (R-054 `review.md` → Round 2, notes 1 and 2): land's checks (owner files, the ticket check, the test-line
  cap) read `limen/<id>` by name and `git merge` reads it again, so a process still writing in a done job's worktree
  could move the branch between them; R-055, which records the merged `sha` and `from` in land's marker, resolves the
  branch once under the land lock and checks and merges that SHA. Its per-commit coverage rule already keeps a commit
  that changes an owner file unpublished, also one a criss-cross history hides from `git diff HEAD...<branch>`.
- R-130 (D-178 (2), D-179 (1)): it cuts the project stub (`templates/limen-extension.ts`, the copy `limen init` makes,
  the projects' copies as leftovers) and ends the `LIMEN_PACKAGE` exception, whose `until` R-049 renames to R-130.
- R-050 (R-049 inventory open point 14; D-179 (5)): the coordinator's explicit extension list leaves out Herdr's
  `herdr-agent-state.ts`, which `herdr integration install pi` writes into the agents' `~/.pi/agent/extensions/`.
- R-050 (R-049 inventory open point 15; A-094, D-179 (2)): the coordinator gets its own root-owned Pi agent folder
  beside the jobs' one (D-166), an isolated bridge and the project's `AGENTS.md` in its context message; root's
  `claude-bridge.json` there sets `provider.settingSources` to `["project"]` (A-095, D-179 (3)); its environment is an
  allow-list in code (D-179 (4)).
- R-131, R-132 (D-179 (1)): the R-050 notes below on the refusal writer's link check and on coordinator-only commands
  are R-131's; those on owed wakes, their order after the context message (D-156) and the cut of per-session
  subscriptions are R-132's. R-050's registration file is what both read.
- R-054 (A-095, D-179 (3)): `.claude/**` joins the owner files, so `land` refuses a job branch touching it.
- R-054 (D-181; `evidence/inventories/R-054.md` → open points 5, 9 and 15): the owner files of D-181 (6) as one
  predicate module without a dependency (T-12, T-25 (1)); the refusal in land's `validate` over `mergePaths`
  (`--no-renames`, so a rename out of an owner path counts), with a new code in the registry; `next` null with the
  owner file named until R-068's `limen ask --kind request` (the `MODULE_OFF` precedent); the leftovers' overlap rule
  on the named owner files (D-181's reading); "owner file" of the lock and "publish" of a job record keep distinct
  words from the owner files and the owner channel's publication (T-18).
- R-055 (D-181 (1), (2)): the owner channel also writes each project's published copy after each publication (a new
  tree beside the old, swapped in with one rename, folders 0755 and files 0644 of its account), and adds `limen land
  --owner` (§2, A-006 (3)) and T-10's refusal of an owner file too large to publish; since it brings the owner
  channel's "publication", a job record's `publishJob` (`src/job/publication.ts`) takes another word (T-18).
- R-055 (D-182; `evidence/inventories/R-055.md` → open points 6–10, 12–14, 16–21): the commits a land covers (from
  `landed.sha` back to the marker's `from`, the HEAD before the merge, D-184 (1); closing commits by their
  `Limen-Command:` trailer; the archive read too, since retire moves records);
  the owner channel reads the agents' repository and records across accounts with grants like the alerts', its project
  list from a root-owned seat file; `uncovered-commit` through the alerts' one sender; the copy as a link renamed over a
  new tree (POSIX `rename` does not replace a non-empty folder), naming its SHA, its path constant in one module R-133
  reads; the temporary rule of D-182 (1) marked until R-065; the forced command's actions named so R-135 and R-178 (D-235) add
  theirs, an unknown action exit 2; `seat/deploy.ts` re-renders its units at each tag (D-085); the `.publishing-`
  prefix on disk read in both forms until a migration (R-136, D-184 (3)).
- R-134 (D-182 (5); T-22 (1), (2); the inventory's open points 10, 11, 15): the hold record beside the copy, where the
  agents' account reads it; the sweep's steps when no job runs (publish up to the parent of the first uncovered
  commit, the rest onto `limen/held/<sha>`, `git reset --keep`, a wake with R-051's computed header); `limen replay
  <branch>` on the agents' account, irreversible (T-28 (3)), its coverage by patch-id; `limen status` lists held
  branches; a project's wake, which R-122 reuses, and `replay` coordinator-only through R-131's function (D-184 (4)).
- R-135 (D-182 (3), (5); T-10; the inventory's open points 3 and 13): the forced command's `land-owner <project>
  <sha>` action, its record beside the copy, the sweep's merge of exactly that commit when it changes owner files
  alone, its coverage; T-10's size refusal at the action, the limit the context message's 1,000 lines until R-160's
  registry (D-217).
- R-122 (D-184 (4)): its wake for a failed check run is R-134's project wake.
- R-136 (D-184 (3); T-18): a job folder is created (`createJob`, `.creating-`, prune reading both prefixes) and a group
  finding is shared (`limen group share`, the old form exit 2); a scan keeps `publish` to the owner channel's modules.
- R-065 (D-182 (1)): `ticket commit` ends the temporary coverage of hand commits in ticket folders and `spec/build.md`,
  and brings T-22 (3)'s hook on `main` with a seat check (moved from step 5.15), which D-215 moves to R-156.
- R-068 (D-183): which questions reach Adrian follows D-183's threshold; `limen ask`'s kinds are measured against it.
- R-066 (D-181 (5)): with the keeper's cut, land's owner-file refusal also covers `spec/build.md` (A-011 (b)).
- R-133 (D-181; `evidence/inventories/R-054.md` → open points 11–14 and 17): the readers that switch to the copy
  (`projectText`, `enabledModules`, the digest and advisory, the reminders, `plantLimits`, `projectRootAt`,
  `sessionRoot`, spawn and continue; prompts in R-133, settings in R-137, D-185); `LIMEN_CONTEXT_ROOT` still locates `.limen/jobs`, so the copy has its own path;
  the GitHub poller's account reads it (step 5.17); the test-line cap reads the copy's vision until R-062's
  `testLineCap`; the coordinator's own board, vision or styleguide edits reach its digest only after publication; the
  texts that say "an edit applies to running jobs too" change; a migration report per project of the owner files whose
  checkout text differs from the copy, before the readers switch; the coordinator's `CLAUDE.md` part of the context
  message reads the copy (A-096).
- R-082 (R-126 `ticket.md` → Decision 5; T-01): the seat tools fail with their own `SeatFailure` (`seat/tool-outcome.ts`),
  a second error type beside Limen's; R-082 merges it into Limen's error type, as the header comment of `seat/tool-outcome.ts` says.
- R-082 (R-126 `review.md` → Round 2, note 4; T-02): a `realpath` or `stat` error in `seat/github-setup.ts`'s validate
  ends exit 5, not exit 4 naming the path; R-082 wraps it with the merge of the error types.
- R-179 (D-180; R-052 `ticket.md` → Decision 4; moved from R-072 by D-237): the handoff reminder of `hook/handoff.ts`
  still asks the coordinator to put the owner's conversation decisions that no file holds into the note; once `limen
  decide` records them, that item goes from the reminder (A-034: "The handoff note no longer carries decisions").
- R-076 (R-072 `review.md` → Round 1, note 5; D-092): the comment of `src/job/usage.ts` on the owner-message rule
  cites pi-ai's `Message` at lines 377-381 of its `types.d.ts`, where `UserMessage` stands; R-076, which counts owner
  touchpoints through that function, names the type right.
- R-125 (D-178 (5), (6)): the line has no "Koszt" part; a second line shows the extension statuses (the wake hook's
  `limen`) when any is set, as Pi's default footer does.
- R-051 (D-107; R-034 `outcome.md` → Open point 7): an owed completion wake released after the quota resume names a
  resume time already past; the wake's header from records names the resume that ran.
- R-073 (D-107; R-035 `outcome.md` → Open point 4): `limen seat queue` shows no thresholds and `limen show` no
  `queueWait`; the one renderer over records shows both.
- R-050 (D-107; R-035 `outcome.md` → Open point 2; R-102 `outcome.md` → Open point 7): units outside the user manager
  (a coordinator's `session-N.scope` from SSH) are not ranked by the start queue until the coordinator has a unit; the
  refusal writer follows a link in place of `.limen/refusals`, while both readers refuse it (the writer refuses it
  too, one place for the check).
- R-076 (D-107; R-098 `outcome.md` → Open point 6): two private `coordinatorLines` (`src/job/statistics.ts`,
  `src/project/summary.ts`), and T-25's name scan covers two files only; a rename.
- R-085 (D-107; R-101 `outcome.md` → Open point 5): the `limen seat sweep` help summary is the implementer's wording
  and omits the daily close of leftover tabs.
- R-085 (R-131 `review.md` → Round 1, note 6): T-18 retires "doorbell" for "the GitHub module", yet R-131 adds
  `doorbellCoordinator`, `type Doorbell`, the registry's `DOORBELL` and "where the doorbell prompts" in the
  `GITHUB_NO_COORDINATOR` message, connect's line and the doctor's repair line, beside the word's many older uses; the
  final help renames them all at once. R-131's `github connect` summary ("bind this project's GitHub origin to its
  registered coordinator") is slightly off, since the binding records the account and the registration the coordinator.
- R-133 (R-131 `outcome.md` → Open point 1): the second line of `templates/modules/github/manual.md` says "Use the registered project
  root explicitly even when this tab is in another repository", written for one warm pane serving several projects;
  since R-131 each project's own registered coordinator acts for it, so the clause goes when R-133 rewrites the
  prompts from the published copy.
- R-132 (R-131 `review.md` → Round 2, notes 1 and 2, D-092): a failed add of the Pi session id to the registration
  (`addCoordinatorSession`, called by the wake hook at `session_start`) shows only as a `ui.notify` warning in the
  coordinator's chat; R-132, which routes wakes by the registration's sessions, makes that failure reach what `limen
  status` reads (T-01's best-effort shape). The start tool's command text `node /opt/limen/seat/coordinator.ts start`
  is written out in six places (the registration module, `github-claims.ts`, `github-doctor.ts`, `group-control.ts`
  three times, `spawning.ts`); R-132 exports one constant for it (T-25 (2)).
- R-082 (R-131 `review.md` → Round 2, note 3, D-092): the GitHub poller reads the no-job answer file through an
  unvalidated `JSON.parse(text) as {…}`, now holding `coordinator: {pid, startedAt}`; its shape moves to a boundary
  validator with the other casts (T-27 (2)).
- R-054 (D-107; R-103 `outcome.md` → Open points 4–6): `closeStep`'s comment calls the closing-commit rule "the
  migration's rule"; G1's filter runs once per earlier land in HEAD's history (test the job's id first); a land run
  again on a record whose merged commit Git no longer holds ends exit 4 each time (a merged commit Git does not hold
  counts as no closing commit).
- R-104 (D-107; R-101 `outcome.md` → Open points 3, 4 and 6; R-102 `outcome.md` → Open point 9): the daily prune moves
  every unregistered folder of the worktree root into `.limen/archive/unregistered/`, `.git` or not (Q-58, amending
  D-097 (4) (d)); a lock taken after a retire can leave an empty `.limen/jobs/<id>/`, which fails the daily prune until
  the month changes (a test that plants the empty folder first); prune's moves take a folder's lock in one attempt
  under the jobs lock, as retire does; a start-queue entry is live only when its job folder is one of the project's
  jobs (Q-59).
- R-105 (D-107; R-032 `outcome.md` → Open point 1 and `ticket.md` → Decision 16; R-026 `outcome.md` → Open point 3):
  T-04's scan reads direct imports only, while read commands reach state-transition functions through their imports
  (`listing.ts` → `reap.ts`, `start-queue.ts`; command files that hold both kinds), so the scan follows the transitive
  closure, with `ownerState` and `queuedText` moved into modules with no transition and the mixed command files kept as
  a ratchet naming their end tickets; T-26's launch scan sees `node:child_process` only, so a start through
  `platform.startInScope` outside `launcher.ts` passes.
- R-107 (D-112; E-18): `scopeState` (`src/platform/linux.ts` line 239 at `a0.3.0`) decides by the cgroup folder first, so
  only a record with no cgroup reaches `is-active`, whose exit 4 is a call failure (`callFailure`): the end logs `scope …
  was not ended: exit code 4`, the job goes to `notEnded`, and from the third sweep it would be listed and alerted
  `stuck` (from the code, not seen). Exits 3 and 4 both read as not active; a fake `systemctl` test returns 4.
- R-108 (D-112; E-19): the wrapper keeps one activity (`recordEvents`, `src/runtime/wrapper.ts` line 501 at `a0.3.0`),
  so a tool's `tool_execution_end` sets `wait` while another tool of its message still runs, and `pendingTool` (line
  314) is undefined for the rest of that tool. Pending tools are kept by `toolCallId` (each start adds, each end
  removes), a tool is pending while one is left, and the progress key covers that set; the test plays a write and a
  `sleep` started in one message, the write ending first.
- R-109 (D-108, D-112): `seat/alerts.ts` sends with `fetch` from a unit with no address-family setting (`seat/units.ts`
  at `a0.3.0`), and Node picks IPv6, whose sender the relay refuses for its daily quota; the alerts' service carries
  `NODE_OPTIONS=--dns-result-order=ipv4first`, as the seat's temporary drop-in does, and still passes
  `systemd-analyze verify`.
- R-051 (D-109, D-112; `## State`, "`limen-rebuild-34`"): a fallback completion wake that the coordinator answered with
  a turn is recorded unconfirmed and sent again until its two attempts are spent (`hook/wake.ts` line 727 at `a0.3.0`:
  confirmation needs `accepted`, `entered`, `answered` and `settled`), while a session's own wakes confirm (F012's 15
  jobs, one delivery each); a fallback wake's text says `The subscribed coordinator is busy` for a job no coordinator
  spawned (`src/job/wake-text.ts` line 119). Criteria: a fallback wake answered by a turn is confirmed once, and its
  header names no subscriber when the job has none.
- R-081 (the session, 2026-11-25; `## State`, "`limen-rebuild-34`"): `limen diff` opens a Herdr tab only when Hunk's
  binary is on `PATH` and prints the git command otherwise (`showJobDiff`, `src/integrations/hunk.ts` line 44 at
  `a0.3.0`), and no doc names Hunk; the docs name it as optional, with what `limen diff` does without it.
- R-159 (D-121; R-063's before D-217): the 80 % steer gains A-059's "Limen runs the checks" for the writing roles and "the judgments" for the
  reviewer once Limen runs the job's checks, in the module R-042 leaves for the steer's text, with its test.
- R-135, R-062 (D-122 (1)): the modules header of `limen --help` names the owner channel (R-135, which brings the owner's
  `land-owner`; moved from R-055 by R-055 `ticket.md` → Decision 10) and `limen init` (R-062) in the ticket that brings
  each, until it reads T-19 (5)'s text; each updates the golden help.
- R-077 (D-122 (2)): `group-peer` registers a coordinator as lead and runs its 1-second timer only while the session
  leads an open group run (A-082), with `group start`'s lead rule as a state condition; criterion: with groups on and no
  run led, the coordinator registers no lead and starts no timer.
- R-077 (R-046 `review.md` → Rounds 2 and 3, notes 3 and 1; D-092): a group team's message holds `templates/registers/job.md`,
  which says "Do not push, merge or land" and that the final message goes whole to the coordinator, beside
  `templates/coordinator.md`'s "Integrate only your team's branches into your worktree, with ordinary Git" and the
  group texts' "the lead" and round results; the team's texts say which merge a team makes and name one actor once the
  team role is renamed (T-18; the same conflict stood at `HEAD` between the group contract and the role file).
- R-077 (R-051 `review.md` → Round 1, note 5; D-092): the group lead's fallback prompt through Herdr
  (`src/job/group-rounds.ts`, line 261 at `d3759eb`) enters the lead's session as a user message; T-16 asks for a `limen-*` custom
  message, so the group's rewrite sends the lead its round results as one.
- R-159, R-064, R-069 (R-051 `review.md` → Round 2, note 4; D-092; R-063's part moved by D-217): the wake's header (`completionWake`,
  `src/job/wake-text.ts`) leaves out the check and judgment results, the review verdict and the round because no record
  holds them at `d3759eb` (R-051 `outcome.md` → Deviation 1); each of these tickets adds its line to the header,
  with a golden, when it adds the field (R-159 the checks, R-064 the verdict, R-069 the round).
- R-062 (R-137 `review.md` → Round 3, note 1; D-092): the test-line cap reads the copy's `spec/vision.md` through
  `readOptional` (`src/project/inherit.ts`), which catches every error, so a vision that exists but cannot be read
  switches the cap off without a word; `testLineCap` in `limits.json` replaces that read and its failure is
  `LIMITS_UNREADABLE`.
- R-160 (R-135 `review.md` → Round 2, note 2; D-092; R-063's before D-217): the owner channel's `land-owner` action refuses an owner file
  over 1,000 lines (`MAX_CONTEXT_LINES`) and one over the runner's 16 MiB output (`MAX_OUTPUT_BYTES`,
  `seat/program.ts`); both join T-10's registry of limits.
- R-082 (R-051 `review.md` → Round 3, notes 2 and 3; R-132 `outcome.md` → Open point 8; D-092): in the wake hook
  (`hook/wake.ts`) a failure that is not `BAD_DATA` (an `EACCES` on a job's `result` or `record.json`) passes the
  `undamaged` guards and ends the sweep's `observeEach` in `finishSweep`'s `catch {}`, so the jobs after it get no
  wake and nothing names it; the first sweep's `observeAdvisories` runs outside the guard. The guard names every
  failure of one job as that job's damage and goes on with the others (T-01).
- R-065 (R-114 `review.md` → Round 1, note 4): the manual's Own work section, whose source comment names
  `removed by R-065 (T-34)`, holds T-34 (2)'s sentence "A question you cannot answer from a few files is a survey
  ticket.", which stays when R-157 (D-215) rewrites that passage for `--survey`; T-34 (1)'s sentence in the Default
  loop is kept by a test of `test/templates.test.ts` (R-114 H4).
- R-050 (D-123): the coordinator start script starts the coordinator with the role table's coordinator entry (R-045):
  its tools by `--tools` and no skills, with a test of the argv.
- R-050 (D-156; R-039 `outcome.md` → Open point 1): the undelivered wakes the hook delivers at `session_start` (A-033)
  come after the session's context message, never before it, so the message is not sent as a steer into the wake's
  request (the stub loads `wake` before `communication`, and the wake hook's `session_start` sweeps at once); a test
  on the fake engine starts a coordinator with an owed wake and shows the order, and step 5.11 checks it on the seat.
- R-116 (R-120 `review.md` → Round 1, note 3; D-092): `test/seat/bridge-contract.test.ts` line 27-34 at R-120 runs the
  contract on a synthetic Pi session with no context message and no `system` entry, so no test holds the first-turn
  shape that failed in step 4.1 (`limen-context`, Pi's empty `system` entry, the prompt); and `seat/bridge-contract.ts`
  line 2-4 and 67-69 at R-120 still call the view's first user record the call's "prompt", which after R-120 is the
  context message alone (T-30).
- Notes of gate 5.4 (D-146, `evidence/gate-5.4-placement.md` → Notes for planned tickets):
  - R-066 (R-040 OP 2): `SPECS_ROLES` holds only `keeper` (`src/runtime/context-message.ts` line 51 at a0.4.0), so it is empty once
    R-066 cuts the keeper; R-066 names the roles that then hold the specs register.
  - R-077 (R-043 OP 2): `hook/group-peer.ts`'s own `tool_result` handler replaces the content without
    `structuredContent`, so a group member's bash or read result loses it when a delivery is appended; the rewrite of
    the group hook (D-122 (2)) returns it beside the new content, as R-043 Decision 10 does.
  - R-080 (R-044 OP 3): `limen picture build --dir <project>` run from a folder outside every project refuses
    `MODULE_OFF` unless that folder switches picture on; R-080 decides whether `--dir` names the project as `root`
    does, which changes R-044 Decision 17.
  - R-050 (R-044 OP 7): commands read a coordinator's switches at its project root (`projectRootAt`,
    `src/project/git.ts` line 43 at a0.4.0), its hooks and context message at the session's cwd (`sessionRoot`,
    `src/runtime/hook-set.ts` line 33 at a0.4.0); they differ for a coordinator started below its repository's top, and the start
    script fixes the coordinator's root.
  - R-126 (R-059's before D-174; R-044 OP 9): `docs/seat/github-setup.sh` line 92-99 at a0.4.0 grants `limen-github` no traverse on `.agents/` and
    `.agents/limen/` and no read on `limits.json`; the TypeScript setup in `seat/` grants them (step 4.9 checks the
    read until then).
  - R-081 (R-046 OP 4 and 9, R-106 OP 2, R-114 OP 3 and 5): `CONTRIBUTING.md` line 28 at a0.4.0 ("Behavior incidents should normally
    change templates, not add guards") contradicts T-09's order of repair; `docs/setup.md` line 185 at a0.4.0 lists a job's parts
    without those a module adds; `docs/remote.md` line 81 at a0.4.0 says the alerts send failed jobs and long waits "and nothing
    else", untrue since R-032's `stuck` and R-106's `main` lines; `docs/setup.md` line 94 at a0.4.0 and 19 more lines of `docs/` and
    `CONTRIBUTING.md` say "plant" (T-18); `CONTRIBUTING.md` line 37 at a0.4.0 does not name the T-34 test of `test/templates.test.ts`.
  - R-062 (R-114 OP 2): `templates/spec/vision.md` line 3 at a0.4.0, which `limen init` copies into a project
    (`src/project/setup.ts` line 69 at a0.4.0), says "Human-owned" and repeats the manual's vision rule, so a project that keeps it
    holds the fact twice in the coordinator's message (A-085; T-18: owner).
  - R-084 (R-040 OP 4): `test/hook/communication.test.ts` line 514 at a0.4.0 calls the specs register "the text every role's message
    holds", though only the coordinator and the keeper get it (T-30).
  - R-073 (R-110 OP 2): with neither `## NOW` nor `## NEXT`, or no `spec/build.md`, no digest is sent and an earlier
    digest stays in the context until a compaction; R-073 replaces the digest's text (R-110 Decision 16, T-37 (3)).
  - R-083 (R-111 OP 9): the A-089 test releases its held settle by writing a FIFO (`test/hook/wake.test.ts` line 687 at a0.4.0 makes
    it, line 704 writes it), which blocks with no bound of its own if the engine died after its sends; the scan of
    waiting in tests (T-31 (4)) covers it.
  - R-050, R-051, R-058, R-062, R-159 (R-063's marker, moved by its Decision 9), R-065, R-066, R-067, R-182 (R-067's `(T-07)`
    marks, moved by R-067's commit, D-238), R-068, R-069, R-070, R-071, R-073, R-075, R-077, R-078, R-079, R-080 (R-114
    OP 4, R-046 Dev 4): `templates/` holds 47 passages kept in their words whose source comment
    says `removed by R-NNN (<ID>)` (D-142 V-10 (a)); the ticket each names removes them and keeps the budget test of
    T-09 green or records a raise; `test/templates.test.ts` checks only that the named ticket is in this table.
  - R-160 (`limen-rebuild-45`'s inventory of R-046; R-046 Dev 8; R-063's before D-217): T-10's registry of limits in code and its Check, a
    script that requires every number in `templates/` to come from the registry or carry the judgment-rule mark;
    neither exists, and R-114 built only the budgets.
  - R-085 (D-146 (2)): it renames T-18's code identifiers left at its time (`pulse`, `keeper`, `cabinet`, `doorbell`,
    `PLANT_LIMITS`, `plantLimits`; "owner-facing coordinator" or "lead" in nine places, four of them refusal messages;
    `src/project/inherit.ts`, which inherits nothing) and adds T-18's check that rejects them in user-facing text and
    in identifiers; its size goes from S to M.
- Notes of gate 5.5 (D-196, `evidence/gate-5.5-placement.md` → Notes for planned tickets):
  - R-062 (R-052 OP 1): an ignored `handoffPercent` (say 150) falls back to 30 with no notice in the coordinator's
    session, since the limits file's ignored entries are named only in a job's log; the notice belongs to the reader
    of the file's ignored entries, which R-062 rewrites.
  - R-065 (R-115 OP 1): `ACTIVE_LANE` (`hook/communication.ts` line 106 at a0.5.0, used at line 599) reads the text of
    a `limen ticket new` call with its quotes kept, so a title holding ` --lane active ` reads as an active lane and
    brings no vision reminder; once R-065 changes `ticket new`, the reminder's trigger reads the registry's parsed
    call (T-19), not the call's text.
  - R-071 (R-134 OP 2; R-051 OP 2): `limen land`'s merge is no compare-and-swap of `HEAD`, so a hold step that moves
    `main` between land's validate and its merge lets that land bring the held commit onto `main` (rule (1) of R-134
    Decision 14 keeps it unpublished); land's check is a held fact, so the window is only between its re-check under
    the land's lock and `git merge`, and R-071, which rewrites land's decision and merge, closes it. The toast and the
    Herdr notification of a done job still say `done; next step: land it` (`DONE_WORDS`, `hook/wake.ts` lines 108-113
    at a0.5.0); A-012 has wakes state the computed condition ("conditions met" or "blocked: <reason>") instead, which
    R-071 brings; until then the coordinator lands after Adrian's word (D-004), so the words stay true.
  - R-073 (R-051 OP 6; R-132 OP 3; R-133 OP 1): `limen show --result` of a result that is not valid UTF-8 can print a
    negative "more bytes" count, since the bytes left are counted from the decoded text (`left`, `src/job/result.ts`);
    `limen show` still reads an older job's `notify/herdr-prompt` as `herdr-wake` (`src/job/listing.ts` line 129 at
    a0.5.0), which nothing writes now, and R-073 decides whether the renderer over records keeps that read for job
    folders from before a0.5.0; `limen status` in a job's worktree takes the worktree as its root
    (`src/project/summary.ts` line 90 at a0.5.0), so its copy line names the worktree's missing copy
    (`NO_PUBLISHED_COPY`, "see deployment step 5.1"), where it should take the project's root, as it does for its
    other lines. The one renderer over records rewrites `limen show` and `limen status`.
  - R-077 (R-048 OP 3; R-130 OP 3 and `## Unmeasured` item 3; R-132 OP 4): `bin/limen-group-fixture.mjs` prints no
    `LIMEN_JOB_AGENT_DIR`, so its `group start` refuses `JOB_AGENT_FOLDER` on a host without
    `/opt/limen-engine/pi-agent`, and it switches no group module on, so `limen group start` refuses `MODULE_OFF`; its
    printed lead has never run with a real Pi. The group module is off on the seat (G1.10), so the fixture serves only
    R-077's rewrite of groups, which mends it. `promptPane` (`src/integrations/coordinator-wake.ts` line 26 at a0.5.0)
    has no caller in `src/`, and `herdrPrompt` serves only the group lead (`src/job/group-rounds.ts` line 261 at
    a0.5.0); once the lead gets its round results as a `limen-*` custom message (the note of R-051 Round 1, note 5
    above), both go.
  - R-081 (R-055 OP 3, R-060 OP 4; R-135 OP 2): `docs/seat/agent-setup.md` lines 140-142 at a0.5.0 describe the
    agents' `gh` login without saying it is read-only, which its rule 9 (line 71) says; its line 180 at a0.5.0, beside
    `docs/remote.md` line 81 of gate 5.4's note above, lists fewer alert kinds than `docs/seat/README.md` → Alerts
    (R-055's, R-060's and R-122's among the missing). Step 5.1 states the read-only token, so the seat's deployment
    does not rest on these lines. An owner change the coordinator drops for good keeps failing the owner step with its
    wait, and no action drops it (R-178's `abandon` is for escalations, D-235): root moves its record aside to a name that is
    no commit id, which the reader skips; no doc names that remedy at a0.5.0, so `docs/seat/README.md` → The owner
    channel gains it.
  - R-082 (R-050 OP 5; R-053 OP 5; R-132 OP 6; R-136 OP 1): the start tool ends with Pi's own exit code, so a Pi that
    exits with 128 plus a signal's number (E-17: 143, 129) gives an exit in T-02's forbidden 126–255; R-082 gives it
    a failure class with the merge of the seat's error type (the note of R-126 Round 2, note 4 above), which
    `seat/coordinator.ts` shares (`PI_SIGNALLED`). When the move to `steer/rejected/` throws, the sweep's catch-all
    ends the loop with no log line and the entries after it wait (T-01). A folder below `.limen/jobs` that the
    coordinator's account cannot read makes the wake hook's `session_start` throw `EACCES` (Node's recursive `watch`);
    the guard of the note of R-051 Round 3 above names it as that job's damage (T-01). `src/runtime/recovery.ts` line
    8 at a0.5.0 still says a recovery claim's directory "is published atomically"; the comment takes R-136's word when
    R-082 changes that function to remove its `split pending` suppression (line 10, T-27 (1)).
  - R-082 (D-196 (3); R-055 OP 6, R-128 OP 2; T-25 (1)): the project-name and SHA patterns are still written in
    `seat/main-watch.ts`, `src/job/read-only.ts` and `seat/deploy.ts`, and three older walks of root ownership remain,
    `safeParents` (`src/integrations/github-doctor.ts` line 77 at a0.5.0), `privatePath`
    (`src/integrations/github-poller.ts` line 245 at a0.5.0) and `rootOnly` (`seat/github-setup.ts` line 280 at
    a0.5.0), each with its own uid list and top; R-082 folds each policy into one module (T-25 (1)), a walk of root
    ownership and a module of the name and SHA patterns, with criteria for what the main watcher and the read-only
    check accept after the fold (R-055 OP 6); its Sources gain T-25, and its size goes from M to L.
  - R-083 (R-051 OP 7): the F8 test in `test/cli/show.test.ts` also checks the wake header's `Result:` line, whose
    module's tests live in `test/job/wake-text.test.ts`; R-083 moves that check to its subject's file.
- Notes of R-061's review (D-092, `R-061-spec-module-narrow-parsers/review.md` → Round 1):
  - R-065 (notes 2 and 4): two comments in `src/spec/ticket-folders.ts` (lines 102 and 187 at R-061) still name
    `src/project/lanes.ts`, which R-061 moved to `src/spec/lanes.ts`; `src/spec/series.ts` drops the last `-` or `/` part
    of each branch name and job id before it reads ticket numbers, so a job token such as `f1234567` does not raise
    `ticket new`'s next number, and no test covers it. R-065 rewrites `ticket new` and fixes both, with that test.
  - R-067 (seen on the seat at a0.5.1, D-206's day): the scratch coordinator renamed its tab from the project's name,
    which the start tool gave it (D-179 (6)), to its subject ("quotes") and set the agent name `limen-quotes`, as
    `templates/manual.md` → "This conversation's tab" still tells it; T-24 moves the tab's name to code, so R-067 takes
    that section out of the manual and checks that a coordinator's tab keeps the project's name.
  - R-067 (note 5): hand-written ticket-number patterns remain in `src/job/spawning.ts` (line 616 at R-061),
    `src/job/group-rounds.ts` (33), `src/job/job.ts` (119-120) and `hook/wake.ts` (1645, 1649); R-067 builds the label
    from the ticket number and reads those patterns through `src/spec/ticket-number.ts` (the task is R-182's, D-238).
    Picture's (`activity.ts`) is R-080's.
  - R-067 (R-063 `review.md` → Round 1, note 8; D-061's reading settled again under D-183 on 2026-12-04): `limen status
    --ticket` is R-067's, which owns T-24 and depends on R-063, the ticket that first records the job's `ticket`.
  - R-064 (R-063 `outcome.md` → Open points): the record's criterion validator accepts only `AC-<n>` IDs, so R-064
    widens it for `AC-tests` and `AC-docs` in a reviewer's record; spawn copies the criteria for every role that names
    a ticket, which R-064 Decision 1 replaces for a reviewer.
  - R-177 (R-064 `review.md` → Round 1, note 4; D-092; moved from R-069 by D-235): a continued reviewer prints
    "criteria of <ticket> changed since job <parent>: removed AC-tests", since `criteriaChange` compares the parent's
    criteria, which hold the fixed judgments, with the ticket read again; R-177 decides a continued reviewer's candidate
    and criteria (R-064 Decision 12 (7)) and this line with them.
  - R-178 (R-177 `outcome.md` → Open point 3; D-092): a `limen continue` of a reviewer whose record already holds a
    verdict reviews the same candidate again, counts one more round and files one more review; R-178, which handles
    the rounds past the limit and the continue after one more round, decides whether such a continue refuses.
  - R-140 (note 9): `src/spec/front-matter.ts` (line 39 at R-061), `test/spec/front-matter.test.ts` (84) and
    `test/cli/ticket.test.ts` (243) hold a literal U+FEFF where the old code wrote the `\uFEFF` escape, invisible in a
    diff; R-140, which handles the BOM in its migration, writes the escape.
- Notes seen on the seat at a0.5.2 (settled by the session under D-183, `limen-rebuild-72`):
  - R-082: `seat/deploy.ts` (line 115 at a0.5.2) ends with "next: /reload every coordinator session (\u2026, step 0.3)",
    the step's text before a0.5.0; from a0.5.0 block `deploy`'s 5.0 needs every coordinator ended before 0.2 and 0.3
    starts each anew through the start tool, so the line names the start tool. R-082 changes `seat/deploy.ts`'s
    patterns and its error type, and changes this line with them.
  - R-073: after `limen abandon` of F002 (its record keeps state `done` with the `abandoned` marker; the work on
    `limen/abandon/<id>`, the worktree gone), `limen status` still lists the job under "Candidates to inspect", since
    `sortUnlandedBranches` (`src/project/summary.ts`) reads only whether the job's own branch, which abandon leaves,
    holds commits HEAD lacks, not the marker; the one renderer over records lists an abandoned job with its marker and
    no longer as a candidate (until its daily retire).
  - R-156 (D-215; R-065's before): T-22 (3)'s hook on `main` also refuses a rewrite of `main` (amend, reset, rebase:
    a non-fast-forward of `refs/heads/main` outside the sweep's hold step), since the scratch coordinator's `git commit --amend`, 3 s after
    its ticket commit `9ab9da3`, which the owner channel had fetched and published meanwhile, left the agents' `main`
    without the published commit and held publication as `diverged` for 31 minutes; the block rang as
    `uncovered-commit 66e10855159c diverged`, which names no remedy: the block gets an event of its own, and
    `docs/seat/README.md` → The owner channel the repair (a backup branch, `main` back to the published commit, the
    commits after it again on top).
- Notes seen on the seat at a0.5.3 (settled by the session under D-183, `limen-rebuild-73`):
  - R-073: the abandoned F003 is listed under "Candidates to inspect" too, by the same cause as F002 above.
  - R-156 (D-215; R-065's before): after F004's and F005's lands the scratch coordinator told the owner "local `main`
    is 15 commits ahead of `origin/main`, since you did not ask for a push", while the owner channel publishes `main` by the coverage rule
    and the checkout's `origin/main` is a tracking ref no session updates; the agents' memory note
    `main-published-by-owner-channel.md`, removed at a0.5.3 (D-208), had held that fact. The manual says that the owner
    channel publishes `main` and that no session pushes, and the coordinator reports publication from the channel's
    state, not from `origin/main`, with R-156's hook on `main`.
- Notes of stage 6's start (settled by the session under D-183, `limen-rebuild-74`):
  - R-152 (D-210): its `ticket.md` starts from `evidence/inventories/R-062.md` (§2, §4, §7 and open points 7–14, 25,
    26 and 28: the coordinator's route file and `COORDINATOR_ROUTE`, the role keys against `JOB_ROLES`'s group
    `coordinator`, required roles, the engine field, the flags of keeper, GitHub jobs and `group start --team`, a parent
    route with null fields, the timeout in the record, the claim text of `src/integrations/github-claims.ts`).
  - R-153 (D-210): from the same inventory, §3 and open points 1, 4–6 and 20–24; its variants sheet (D-054 (3)) goes to
    Adrian once R-062 and R-152 are `done`.
  - R-077 (R-152 Decision 3, D-210): groups keep `--team ENGINE:PROVIDER/MODEL:THINKING` until R-077 rewrites the
    group module, which carries A-030's "groups take the route from the file" (with keys of their own in
    `routes.json`, none named `coordinator`, which there is the owner-facing coordinator). `GROUP_ROUTE` left with
    R-152 (its Decision 7): a group's job takes its team's recorded route from the run.
  - R-144: its contract test runs `core/auth-storage.js`, `core/trust-manager.js` and `core/models-store.js` of the
    vendored Pi, which import `proper-lockfile` (4.1.2 in Pi's `package.json`) and, through `utils/child-process.js`,
    `cross-spawn` (7.0.6), with their own dependencies; D-203 brings them by `npm pack` into
    `adrian-rebuild/input/vendor/`, each checked by its integrity hash, which no stage-6 row of `## Commands` allows and
    no night can do. By day the session lists the exact packages and their hashes, Adrian adds the command to the
    allow-list, and only then is R-144 `ready`. Done on 2026-12-04 (`limen-rebuild-77`): Adrian added the command,
    the session packed the ten packages, each tarball's SHA-512 matched, and they lie unpacked in
    `adrian-rebuild/input/vendor/node_modules/` (R-144's Decision 1); R-144 is `ready`.
- Notes of R-062 (review round 1, note 5; outcome Open point 1; D-092's destination, settled by the night of
  2026-12-03/04 under D-183):
  - R-152: the pointers that still name R-062 for the routes, which D-210 moved to R-152: the `until: "R-062"` of
    `LIMEN_WORKER_MODEL` in `src/config.ts` (which `limen status` prints, and `test/config.test.ts`,
    `test/cli/status.test.ts` and `docs/commands.md` repeat), the comments of `src/runtime/engine.ts` (the route moving
    to an owner file) and `seat/units.ts` (routes from an owner file), and the `removed by R-062 (A-030)` markers of
    `templates/manual.md` (Policy precedence, Routes, Default loop, Recovery). R-152 removes `LIMEN_WORKER_MODEL` and
    its `until` with them.
  - R-153: the modules-header comment of `src/registry.ts` that names R-062 for `limen init`.
- Notes of D-215 (R-065's split; the points of the R-065 sheet that D-214 accepted, by the part each names; the sheet:
  `/tmp/claude-1000/s/611066854767/scratchpad/sheets/R-065.md`, outside the repository, in Polish):
  - R-155: T-22's rules in `ticket check` (codes `ticket.*` of `src/spec/tickets.ts`; a refusal names the rule ID, the
    line, the fragment and the fix; the item counts of the specs register, Acceptance excepted; only the tickets a
    commit or branch adds or changes, `src/spec/ticket-check.ts`; the length refusal says "split into two tickets or a
    survey ticket"); its fixtures as T-22's `Check` lists them; the specs register keeps only the judgment rules, its
    tokens measured before and after.
  - R-156: the hook is a `reference-transaction` hook that lets Limen's own git calls pass by a variable Limen sets (a
    mistake guard, T-22 (3)); `limen init` and `limen migrate` install it, and the leftover rule
    (`src/project/leftovers.ts`) stops removing that name; it refuses a commit on `main` no Limen command made, naming
    `limen ticket commit FNNN` for a ticket folder and `limen ticket new` for any other path, and a non-fast-forward of
    `refs/heads/main` outside the sweep's hold step; a rewrite rings its own event `<project> publish:diverged
    <sha12>`, whose repair `docs/seat/README.md` → The owner channel gives; the seat check is a block `publish` line of
    `seat-check.mjs` and a step after stage 6, by a `Tools:` change of D-105's form; the manual says the owner channel
    publishes `main` and no session pushes (the notes of a0.5.2 and a0.5.3 below).
  - R-157: `--survey` is a flag of `ticket new`, with `--touches`; it writes the `Check` "the notes file in the ticket
    folder exists and is not empty" and the `Judgment` "the notes answer the ticket's questions" in R-063's grammar;
    the file is `notes.md`, the questions stand in the Outcome section; "survey ticket" everywhere
    (`templates/registers/specs.md`, `src/old-names.ts`); the manual keeps T-34 (2)'s sentence.
- Notes of D-217 (R-063's split; `evidence/inventories/R-063.md`, read at `d0c93d1`, so each `ticket.md` checks its
  lines again):
  - R-159: the open points 8 and 10–18 (the gate command's field and refusal, where and in which process a run starts,
    its environment, timeout, output tail, the record's runs, the wake's timing), 23 (the steer per role; roles with no
    ticket), 26 (its record field and wake line take no word that R-122's GitHub checks use, T-18), 29–31 (a run and
    `maxJobs`, a workspace without Git, the scope as systemd behaviour with step 6.5) and 35–36 (once per tip; a job's
    own record is gate 2 §2's accepted risk). The fixed `Check` of the gate command (A-031 (6)) joins the recorded
    criteria at the run. The "full checks" sentences of `templates/worker.md` and `templates/reviewer.md` leave when
    the runner guarantees them (T-09). `limen stats`' check results and times (point 34) stay with R-076.
  - R-160: the notes of R-046 (Deviation 8) and R-135 (the size refusal's limit, "until R-063's registry") now name
    R-160; it gathers the limits that exist when it runs (R-155's counts included, whichever lands first) and moves
    the owner channel's `MAX_CONTEXT_LINES` and `MAX_OUTPUT_BYTES` into it.
  - R-064: the fixed judgments of A-031 (5) (R-063 Decision 8). R-177: the carry-over of a `met` outside a scope
    (R-063 Decision 8; moved from R-064 by its Decision 3, 2026-12-04, under D-183, and from R-069 by D-235).
  - R-071: a job done before a0.6.0 has no recorded criteria (point 28); land is unchanged until R-071, which decides
    such a job's land.
- Notes of R-152 (review round 1, notes 3 and 4; outcome Open point 1; D-092's destination, settled by the night of
  2026-12-04 under D-183):
  - R-077: `templates/coordinator.md` and `templates/group-member.md` still tell a team to launch its workers "with
    `limen spawn` and its/your route", which spawn refuses since R-152; the packet of `src/job/group-packet.ts` already
    says a worker runs on the team's route.
  - R-078: `templates/modules/research/manual.md` still asks for two researchers for "more than one opinion", while
    both run on the one `researcher` entry of `routes.json` since R-152, so both opinions come from one model; R-078
    decides whether research gets a second route of its own or one researcher.
  - R-079: `templates/modules/quality/manual.md` still says "using the board's quality choice", while the quality
    pass runs on the `quality` entry of `routes.json` since R-152.
- Notes of D-224 (the answers to the variants sheets of R-157 and R-066, for the tickets that build what they name;
  settled by `limen-rebuild-82` under D-183):
  - R-071: a land of a job whose change touches only `spec/` needs no review and no `met` on the ticket's Judgments,
    an exception beside A-012's "every Judgment met" (D-224 (2), T-34 (2), A-013 V2); that change is the same change
    the criteria runner reads: what land merges, from the merge base of its tip and `main` (R-157 Decision (6),
    `touchesOnlySpec` in `src/job/criteria-runs.ts`), not the commits since the record's `base` (D-230); a run whose
    record says "AC-gate not run: the change touches only spec/" counts as a run without a gate command (D-224 (3);
    R-157 builds the runner's part).
  - R-182 (moved from R-067 by D-238): A-044's task sentence "the reviewer will judge them" is false for a survey
    ticket, whose `AC-2` no review judges (D-224 (2)); the task built for a survey says who reads the notes instead.
- Notes of R-165 (`outcome.md` → Open points 2–4, review round 1 notes 1–3; D-092's destination, placed by
  `limen-rebuild-84` under D-183 as Next 2 of `limen-rebuild-83` names them):
  - R-071: a land with `--keep-open`, or of a job that names no ticket, whose branch adds or moves a ticket leaves
    `main`'s board stale after the merge, since no closing commit writes it, and the next land or `ticket check`
    refuses with `limen spec fix` (R-165 Open point 2); land's conditions write or check the board for such a land.
  - R-071: land still declares `BOARD_NOT_GENERATED`, which `checkBoard`'s `BOARD_DIFFERS` now always precedes
    (`src/registry.ts`, land's entry; R-165 Open point 3); the rewrite of land's conditions drops the declared code.
  - R-071: a job that runs `limen ticket commit`, `start` or `drop` in its worktree commits the board on its branch,
    which land refuses (`BRANCH_CHANGES_BOARD`), with a `next` that repairs the branch; whether the ticket commands
    refuse inside a job, as the sweep does (`SWEEP_IN_JOB`), is R-071's to decide (R-165 Open point 4).
- Notes of gate 5.6 (D-230, `evidence/gate-5.6-placement.md` → Notes for planned tickets and Settled after the check):
  - R-071 (R-140 OP 3 (b); R-156 OP 2): when a fact that the close after land's merge held changes before
    the close takes its lock, `readAgain` (`src/operation.ts`, at `1bceeba4`) throws `stateChanged`'s "… changed since
    the command checked it, so it wrote nothing; run it again", and `closeFailure` (`src/job/landing.ts`) puts it
    after "job <id> merged onto <target>, but its tickets stay active:", so the land says it wrote nothing though its
    merge is written; R-071, which rewrites land's decision, merge and close, makes that failure say that only the
    close wrote nothing. `templates/manual.md` → Recovery still says "Recover from a bad merge with `git log` and `git
    reflog`, as from any other Git mistake, because a land is an ordinary Git merge", while the hook on `main`
    (`src/project/main-guard.ts`, R-156) refuses a session's reset of `main` (`NOT_FORWARD`) and its revert commit
    (`NO_COMMAND`), and after `git reset --hard` git has already rewritten the files and the index; the bullet has no
    `removed by` marker (its source comment is `AU-102, A-016, A-024, A-002, T-04`), so R-071, which removes the
    manual's passages marked `removed by R-071 (A-012)`, removes it too or makes it name the step the hook's refusal
    gives for a change of code, a new ticket (`TICKET_STEP`).
  - R-073 (R-066 OP 5; R-152 OP 6): `limen board`'s job lines under Now (`running: <label> …` and `last job landed:
    …; nothing runs. If the ticket is finished: limen ticket done FNNN`, built by `withJobs` in
    `src/spec/board-jobs.ts` at `1bceeba4` from `readRecord`, `shownState` and `formatAge`) have no bound, so a long
    label runs past T-10's 100 characters, which R-068 bounded for `limen status` only (R-068 `review.md` → Round 1,
    note 4); they are a view over job records, so the one renderer over records draws them within the registry's
    `line-width`. `limen show` does not display `route.timeout`, the job's time limit in milliseconds that R-152 writes
    into every record (`Route`, `src/job/record.ts`); the one renderer shows it with the route, as it shows
    `queueWait` (the note of D-107 above).
  - R-076 (R-152 OP 6): `limen stats` groups jobs by `<provider>/<model> <thinking>` (`routeText`,
    `src/job/statistics.ts`, at `1bceeba4`) and shows no `route.timeout`, the time limit R-152 writes into every
    record; R-076, the next ticket that changes that table, decides how the time limit shows there.
  - R-080 (R-061 OP 3): the warning `ticket.no-touches` ("active ticket has no touches") stays in the core reader
    (`parseTicket`, `src/spec/tickets.ts`, at `1bceeba4`), so it is given with Picture off as well; R-080, whose row
    makes `touches:` optional (A-048), moves it to Picture, so a project with Picture off gets no warning for a
    missing `touches:`.
  - R-081 (R-063 OP 2; R-064 OP 2): `docs/` at `1bceeba4` does not describe the grammar of a ticket's `## Acceptance`
    (`- AC-<n> Check: …` and `- AC-<n> Judgment: …`, `src/spec/acceptance.ts`), spawn's refusals `SEVERAL_TICKETS`,
    `TICKET_NOT_PUBLISHED` and `ACCEPTANCE_INVALID`, the `criteria` and `review` blocks of `limen show`'s detail, the
    `acceptance: <path>:<line>: …` lines of `limen migrate`, the record's `review` field, or the tail a review's task
    gets (`Candidate commit: <sha>.`, the answer line's form and one line per asked judgment); R-081, which writes the
    docs from the final code, describes each.
  - R-082 (R-064 OP 6; R-142 OP 7; R-152 OP 7; R-153 OP 1; R-157 OP 7; R-165 OP 1): at `1bceeba4` the record's
    validator keeps its own sha pattern, `REVIEW_SHA` (`src/job/record.ts`), beside the first-line pattern `FIRST` of
    `src/job/verdict.ts`, and `refs/heads/main` is the local constant `MAIN` of `src/job/criteria-runs.ts` and
    `src/project/main-move.ts` and a literal in `holdHeader` of `src/project/project-wake.ts`; R-082's module of the
    name and SHA patterns (its note of D-196 (3) above, T-25 (1)) holds each once, and these files read it there.
    `ROOT_NODE` (`src/platform/engine-install.ts`) gives `/usr/bin/node` to `nodeWriter`'s refusal and to
    `COORDINATOR_START`, while `NODE` of `seat/github-setup.ts` and `src/platform/systemd-units.ts`, `seatDefaults` of
    `src/integrations/github-doctor.ts`, `ALERTS_RUN`, `OWNER_RUN` and `githubUnits` of `seat/units.ts`,
    `egressUnits` of `seat/egress.ts` and `HELPER` of `seat/owner-channel.ts` each write it again; R-082 makes them
    read the one constant (T-25 (1)), so a move of root's Node is one change. The start tool's `start`
    (`seat/coordinator.ts`) gives every `COORDINATOR_ROUTE` of `coordinatorRoute` (`src/project/routes.ts`) one
    `next` through `asSeatFailure`, "the owner sets the coordinator entry of <file> through the owner channel's
    land-owner, then run <start>", also when the routes file cannot be read and the step is to repair it; R-082, which
    merges `SeatFailure` into Limen's error type (its note of R-126 Decision 5 above), gives that case its own `next`.
    The wake hook's `session_start` (`hook/wake.ts`) runs `registerProject(root).catch(() => {})`
    (`src/project/seat.ts`), so a failed write of the seat's project registry, `keepAcl`'s `REGISTRY_ACL` among them,
    leaves no trace (the registry stays as it was); R-082 makes it visible (T-01). `biome.jsonc`'s one `overrides`
    entry includes only `src/commands/keeper.ts`, which R-165 deleted, so its stricter rules (`noNestedTernary`,
    cognitive complexity 20) bind no file, and the comment on `noExcessiveLinesPerFunction` gives "the keeper command,
    the sample of the target style" as the reason for 70 lines; R-082, which settles the lint configuration with the
    debt, removes or retargets the override and rewrites that reason (T-27: the author's limits stay, 70 lines
    included).
  - R-083 (R-062 OP 6; R-157 OP 6; R-162 OP 3): the opening comments of `test/job/spawning.test.ts` (three lines at
    `1bceeba4`), `test/cli/group.test.ts` (five) and `test/cli/ticket.test.ts` (six, its third line 173 characters
    against the file's 120 columns) run past T-29 (5)'s "A file opens with one line on what it tests"; R-083 gives each
    one opening line, as its note of R-108 does for two other files. `waitJob` (`test/plant.ts`), which 30 test files
    call, returns once the record is terminal and its wrapper exited, before the criteria runner, which writes the
    run's outcome under the job's lock, releases that lock (`lockPath`, `src/lock.ts`), so a test that takes a snapshot
    right after a ticket job's run may still find `.limen/jobs/<id>/.lock`; R-162 made only `ticketWorker`
    (`test/cli/spawn.test.ts`) wait until the lock is gone, after one failure in 151 runs (R-162 Decision 9). R-083,
    which defines real waiting over the whole of `test/` (its note of D-115 (3)), makes `waitJob` itself wait for the
    lock.
  - R-084 (R-065 OP 4; R-155 OP 5; R-159 OP 8; R-164 OP 5): the comment on `flagTerm` (`src/parser.ts`, at
    `1bceeba4`) gives `--lane planned|active` as its example of a flag with choices, a flag `ticket new` lost in R-065;
    R-084 takes one that exists, such as `limen ask`'s `--kind decision|request`. The header comments of
    `src/spec/ticket-check.ts` and `src/spec/ticket-rules.ts` (twelve and fifteen lines) list the commands that run
    T-22's rules and those that do not, past T-30 (1)'s "the local reason in one or two sentences and a pointer to the
    source"; R-084 cuts each to its reason and a pointer (R-155 Decisions 1, 5 and 6). The comments above `parentRuns`
    and `recoverRun` (`src/job/criteria-runs.ts`) and `dueEnd` (`src/job/finalize.ts`) cite "review round 1 note N"
    with no ticket ID, so they do not resolve where they stand (T-30 (2)); R-084 makes each name R-159. The comment
    above `COMMANDS` (`src/project/coverage-rule.ts`) gives for `limen migrate` only the tickets step's commit, while
    the `migrate` entry also covers the board step's own commit (R-164), which changes the board alone; R-084 names
    both steps.
  - R-085 (R-164 OP 4): `migrate`'s summary in `src/registry.ts` at `1bceeba4`, "move older job records and tickets to
    the current formats; --dry-run writes nothing", does not name the board, which its board step replaces with the
    generated one since R-164; the help's golden test (`test/help.test.ts`) and the generated part of
    `docs/commands.md` repeat it. R-085, which writes the final help (D-104), names the board in it.
  - R-086 (R-151 OP 1): Claude Code's built-in plugin `cc-plugin-agents-md@builtin` reads `AGENTS.md` as project
    instructions when a project has no `CLAUDE.md`; whether it runs under the bridge's settings is not known, and if it
    does, a project with `AGENTS.md` alone gets that file twice, since the context message already carries it while the
    bridge runs isolated (`bodyParts`, `src/runtime/context-message.ts`, at `1bceeba4`; `CLAUDE_BRIDGE_ISOLATED`,
    `src/config.ts`). R-086 sets the budgets from the final measurement, whose raw request on the seat (gate 2 §2,
    Measurement) shows whether the file comes twice; R-086 reads it there before it fixes the budgets.
  - R-145 (R-065 OP 6; R-140 OP 5): `limen ticket commit` (`ticketCommitOperation`, `src/spec/ticket-moves.ts`, at
    `1bceeba4`) of a folder made by hand in `active/` that HEAD does not hold at all commits it there with no
    `started:`, since `TICKET_MOVED` (`movedRefusal`) compares only with a lane HEAD holds, and a start of such a
    folder refuses and names that commit (R-065 Deviation 19); R-145, which writes each time of a ticket's life by code
    (D-204 (1): made, started, …), decides whether such a commit refuses or writes the started time. `limen migrate`'s
    tickets step gives a planned ticket with no front matter the `opened:` of `firstCommitDay` (`src/project/git.ts`):
    the committer's day in the committer's own zone (`git log --date=short`), not the seat's local day; R-145, whose
    inventory starts from what git already keeps (D-204 (1)), reads that made time with its zone and decides whether
    the day stands.
- Notes seen on the seat at a0.6.1 (settled by the session under D-183, `limen-rebuild-87`):
  - R-071: synchronizer's `gateCommand` (6.0, D-232 (2)) ran `npm ci` on root's Node 24, which the project's engines
    refuse (`EBADENGINE`), so every check of a change outside `spec/` failed and no review started (F026, F027); on
    2026-12-07 the coordinator proposed, and Adrian took through `land-owner` (his "z synchronizerem ogarnięte"), a gate
    command that puts the agents' account's own Node 26 (`~/.local/node`) first on its `PATH`. That Node, like the
    account's home the gate already runs with (`criteriaEnvironment`, `src/config.ts`), is a file any job of the
    account can replace outside its diff, so a passed `AC-gate` can be forged unseen by review. R-071, which makes
    every `Check` passed a land condition, decides whether a gate's tools must be root's, as Pi's Node is (R-142),
    and names the seat step that installs them.
- Notes of R-067 (`outcome.md` → Open points 1 and 3, review round 1 notes 2 and 4; D-092's destination, placed by
  `limen-rebuild-90`):
  - R-071: a job's label now carries its ticket's title (T-24), so a title that names another ticket number puts that
    number in the label, and `jobFeatures` (`src/job/job.ts`), which land reads, counts it as one of the job's tickets,
    as `closedJobFeatures` does for the tab close and the board; R-071, which moves land's reading of a job's tickets
    to the record's `ticket`, covers that case with a test (a title naming another ticket closes only the job's own).
  - R-073: the wake's job line (`shortLabel`, `hook/wake.ts`) moves the first ticket number of a label to its end, so
    a built label whose title names another ticket shows that number last instead of the job's; R-073, whose one
    renderer takes the job lines, reads the job's ticket from the record.
  - R-084: two comments of R-067 are not wrapped as the code around them: `src/spec/board.ts` line 7 (169 columns)
    and the header of `src/job/spawning.ts` (lines 10-11, a short line after "reading again").
  - R-181: the header comment of `src/spec/ticket-moves.ts` says `startOperation` is the move "which R-067's spawn
    takes"; since D-238 that spawn is R-181's, which corrects the comment when it makes spawn take the move.
- Notes of R-075 (review round 1 notes 1 and 3, `outcome.md` → Open points; D-092's destination, placed by
  `limen-rebuild-90`):
  - R-080: the Picture model lost `work[].needsAdam`, `pins.needs` and the day kind `needs-adam` in R-075 while its
    schema id stays `architecture-map-model/3` (`MODEL_SCHEMA`, `src/picture/picture-model.ts`); R-080, which makes
    Picture serve record data (open requests among them), sets the schema id for the new shape.
  - R-082: in `limen migrate`'s tickets step (`src/spec/ticket-migration.ts`), a write failure of a request after the first in
    `openRequests` reaches `failureOf` as an untyped refusal, outside the `try` that names the kept requests on a
    commit's failure, so the run's message neither says the class of a failure after a write (T-38 (3)) nor names the
    request already opened; a run again finds it through the dedup. R-082, which brings untyped errors to zero, wraps
    the request writes as the commit's failure is wrapped.
- Notes of R-071 (`outcome.md` → Open points 2 and 4, review rounds 1 and 2; D-092's destination, placed by
  `limen-rebuild-93`):
  - R-185: `landReadingSync` (`src/job/land-conditions.ts`), the reading the wake states, reads each record with
    `readRecordSync` by default, so a record that does not read throws `BAD_DATA` there without the folder's remedy
    that land's own reading gives (`countedRecord`); R-185's hook decides how the wake shows it.
  - R-185: the module's 13-line header restates D-243's readings (2)–(8) rather than giving the local reason and a
    pointer (T-30 (1)); R-185, which makes the wake state the module's reading, shortens it.

- Notes of R-073 (review round 1 notes 2, 4 and 5, `outcome.md` → Open points 1 and 2; D-092's destination, placed by
  `limen-rebuild-94`):
  - R-189: `limen status` now throws from its head when `ownerParts` (`src/project/owner-view.ts`) throws, as
    `commitsNotIn` does through `requireGit` for a published commit the local repository lacks, where before the copy
    line reported the copy's problem and the rest of the status printed; R-189, which rewrites the status lines, makes
    the head report a part it cannot read and go on (T-01), with a test. The head ignores `--ticket` and keeps the
    7-day window under `--all`; the status's own "Open questions" part keeps the waiting line without the ticket,
    `(Q-NNN)` below the head's `(Q-NNN, FNNN)`: R-189 gives both the head's form (D-244 (14)).
  - R-191: no hook test puts a wake (a `limen-*` custom message) in the session branch to show that it does not reset
    the footer's Done window (T-16's Check); R-191, which changes the communication hook next, adds it.
  - R-085: the comments reflowed by R-073 in `hook/statusline.ts` and `src/runtime/pi-api.ts` have ragged line breaks,
    and the `PiFooter*` type names and the place `footer statusline` keep Pi's word; R-085, which renames T-18's
    words, rewraps the comments with the rename.
- Notes of R-138 (review round 1 note 1; D-092's destination, placed by `limen-rebuild-94`):
  - R-189: no test pins that `limen status`, and `coordinatorQuestions` without its `unread` option, still refuse a
    question file that does not parse (`src/owner/questions.ts`), which R-138's Change 3 relies on; R-189, which rewrites
    the status lines, adds it.
- Notes of gate 5.7 (`evidence/gate-5.7-placement.md` → Notes for planned tickets, Doubtful and Settled after the
  check, checked by `evidence/gate-5.7-placement-check.md`; D-092's destinations of stage 7's (b) open points, placed by
  `limen-rebuild-98` under D-183 and D-186):
  - R-077 (R-185 OP 3): a group round's result (`src/job/group-rounds.ts`, at `7875dacf`) ends "Next: read the
    result, keep what you choose on one branch and land it, then run limen group close <id>.", the "land it" that
    R-185 took out of the job wakes (`DONE_WORDS`, D-243 (3)) and left to R-077 (R-185 `## Out of scope`); R-077, whose
    group land is model-free, makes that line name the group land's own step.
  - R-078 (R-183 OP 1): a review whose filing ended `not filed` (`recoverFiling`, `src/job/filing.ts`, at `7875dacf`:
    the seat sweep found its runner lost after its second start) blocks its branch for good: a repair's or
    re-review's spawn refuses `FINDINGS_NOT_FILED` with a null `next` (`src/job/prior-findings.ts`), and `limen
    file-review` files only a `pending` filing, so the branch's work lands only after `limen abandon` and a new
    worker on a new branch (R-183 review round 1 note 1). R-078, which extends the filing to a researcher's
    `report-<n>.md` and `judgment.md` (D-236 (2)), lets `limen file-review` try a `not filed` filing again and names
    that try in the refusal's `next`, for a review and a report alike; its test retries a review's `not filed` filing
    with research switched off. If R-078 (L) is split (D-220 (5)), this note goes with the part that rewrites the
    filing.
  - R-081 (R-071 OP 1): `docs/jobs.md` at `7875dacf` still says at line 17 "The coordinator asks about product
    ambiguity, a real tradeoff, credentials, or a merge", though from a0.7.0 a job's land asks nothing and needs no
    word of the owner (D-004, R-185), while the owner still lands an owner-file branch with `land-owner`
    (`templates/manual.md`); line 81's "or asks you" (the paragraph "Neither state is approval"), which R-071 left for
    R-185, now reads as the coordinator's own question to the owner (`limen ask`, an escalation at the round limit,
    R-178), which holds. R-081, which writes the docs from the final code, narrows "or a merge" to the owner's
    `land-owner` of an owner-file branch and words "or asks you" as that question.
  - R-082 (R-069 round 2 OP 1; R-074 OP 6): a damaged live record that review's or continue's older checks read first
    (`newestOnBranch` and `worktreeJobs`, `src/job/unlanded.ts`, at `7875dacf`) ends `BAD_DATA` naming the record's
    path and no step, while the round count's `countedRecord` (`src/job/rounds.ts`) adds "move the job folder <dir>
    out of .limen/, then run the command again", a step that for a live job would leave its worktree to the daily
    prune as no job's (R-069 `ticket.md` → Decisions, round 2's `BLOCKED`; `deleteLandedBranches` of
    `src/runtime/pruning.ts` lacks the step too, R-185 OP 4). R-082, which gives record reading one module (T-25 (1))
    and every error its step (T-01), gives the record reader's `BAD_DATA` one step for a damaged record, and a safe one
    for a live job, so that its callers add none of their own. `limen decide --answers` wraps a failure of its
    ticket's `limen ticket commit` in `notOpened` (`src/owner/decision-changes.ts`): "ticket <code>, which records it
    in docs/, is written in <path> but not committed", with `limen ticket commit <code>` in `next`; for
    `CHECKOUT_BEHIND` the commit is made and that error's own message names git's two commands, so the wrapper
    contradicts it (R-074 review round 1 note 3); R-082 makes such a failure keep the error's own message and `next`
    after the decision's words (T-01: one error type, with class, code, message and next command).
  - R-083 (R-169 OP 5; R-074 OP 9; R-185 OP 3, its test): at `7875dacf` the test "BAD_DATA: copiedText refuses a
    folder or a FIFO at the path, which is no regular file" (`test/project/published-copy.test.ts`) checks the folder
    first and stops at its failure, so a fails-before run shows the folder case alone (R-169 review round 1 note 2);
    R-083 splits it in two (T-29 (3)). `test/cli/answer.test.ts` opens with a five-line comment broken after "(T-05
    (2)," in its third line (R-074 review round 1 note 7); R-083 gives it one opening line (T-29 (5)), as its note of
    gate 5.6 does for three other files. The test "no completion wake sends a job to landing or carries its final
    message or its task, whatever its state" (`test/job/wake-text.test.ts`) refuses any word `land` in the wake
    (`/\bland/i`), which holds only because its jobs name no branch, while since R-185 a done writing job's wake states
    land's condition (`Land of job <id>: conditions met`); R-083 makes it check what A-008 names (the sentence "Then
    land the work at the verified commit.", the final message and the task) rather than every word `land`.
  - R-085 (R-172 OP 5; R-173 OP 1 and OP 4; R-187 OP 4 (b); R-188 OP 3): at `7875dacf` these seat tool lines run
    past 100 characters: `seat/egress.ts`'s install line "enabled limen-egress.service: the proxy on
    127.0.0.1:3128 runs as <proxy> and tunnels port 443 of <n> hosts" (111 with `egress-proxy`, 131 with a
    32-character name; its count takes the names alone, not `EGRESS_HOST_PATTERNS`), its `next:` line (149 with
    `agents`, 175 with a 32-character name), uninstall's summary line (177) and its lines "no
    limen-egress-resolver.service was in place, so no entry of it is on …" (110) and "removed …" (216 with the seat's
    five paths), and `seat/egress-proxy.ts`'s start line "listening on 127.0.0.1:3128; tunnels CONNECT to port 443 of
    the listed hosts (names: 10, patterns: 1)" (101); the T-10 test leaves the first two aside (`asAtHead`,
    `test/seat/egress.test.ts`; R-172 round 2's option (c)). R-085, which writes the final texts (D-104), words them
    within 100 characters, the install line counting names and patterns as the start line does, or records why a
    seat tool's progress line is no T-10 view. `CHECKOUT_BEHIND` (`checkoutNotFollowed`, `src/project/main-move.ts`)
    says "main of <root> moved from …" also when land's target is another checked-out branch; R-085 names the target.
    Land's refusal of a run `not run` (`runRefusal`, `src/job/land-conditions.ts`) says "limen continue <id>
    "instruction" ends the job done at its tip, which Limen then runs", which cannot help when the run's reason is a
    refused command (a `Check` or `gateCommand` that names the account's home, R-188) or a project with no
    `gateCommand`; R-085 makes that refusal name the step its reason gives (the ticket's `Check` changed and
    committed, or the owner's `gateCommand` through the owner channel).
  - R-086 (R-182 OP 1; R-183 OP 4): `templates/worker.md` at `7875dacf`, the role part of the worker's context
    message, says at line 14 "Match the shape of the task … A task that names no shape is a slice", though no task
    built by code names a shape now (R-182) and a survey is known from its `## Criteria`; at line 17 that a spec path
    in the task that does not exist is a fault of the task, which spawn now refuses (`TICKET_NOT_AT_BASE`); and at
    line 9 to read "the findings file if there is one", which the task now gives under `## Prior findings` as
    `main:<path>` (R-183). R-086, which sets each role's budget from the final measurement (T-09: a sentence whose
    source code already guarantees leaves), cuts or rewrites lines 14 and 17 and names the section in line 9 before
    it measures the worker's message.
  - R-146 (R-145 OP 2; R-190 OP 1): a ticket's `estimate:` is kept as written (`ESTIMATE`, `src/spec/tickets.ts`, at
    `7875dacf`: `<n>h` or `<n>d`), so `24h` and `1d` are two values to the rule that keeps the first one written
    (`keptEstimate`, `src/spec/ticket-check.ts`; D-204 (1)); R-146, which checks estimates against what happened,
    converts both forms to elapsed time itself and says what a day counts. `queueTime` (`src/job/statistics.ts`)
    computes `leftAt - since` itself, a third copy beside `timeWaited` (`src/job/record.ts`), which `limen show` and
    the wake call since R-190 (Decisions (6)); R-146, which reads the lead-time parts of `limen stats` (M-06, the
    queue among them; D-204 (2)), makes `queueTime` call `timeWaited`, keeping its `elapsed` and its 0 for a job that
    never queued, with no change to `limen stats`' output.
- R-081 (R-193 `outcome.md` → Open points 4, 5; review round 1 note 1, D-092): `docs/seat/agent-setup.md` phase 5
  describes `PROJECT_BRANCH` as any existing work branch, while the owner channel publishes only the checkout's `main`
  and `ticket commit` commits on HEAD's branch, so phase 10's smoke job and every ticket spawn need `main`; and
  `docs/seat/README.md` → On the box step 3 (`npm install && npm link`) contradicts phase 4's "Never `npm link` a
  worker clone".
- R-201 (R-200 `ticket.md` → Out of scope, Decision 1; D-251 (7)): the scanner service scans every request of the
  spool again with R-200's `scanQuestion` (`src/research/scanner.ts`), since a job of the agents' account can write the
  spool past `limen research submit`; the spool's request is `<spool>/<project id>.<folder>.json`
  (`src/research/requests.ts`), and the spool folder's owner and modes are the install's. A refused request is moved
  out of the spool with its reason where R-202 reads it.
- R-201 (R-200 `review.md` → Round 2, note 1; D-092, D-121): `src/research/requests.ts` line 6 ("the spool's request
  leaves the spool when the research account's service takes it") and `src/job/job-slots.ts` line 4 ("since its
  research runs as jobs of the research account") speak of R-201's service in the present tense; R-201's commit makes
  them true or rewrites them, and its review checks them.
- R-202 and R-210 (R-201 `review.md` → Round 2, note 3; D-092): three comment lines past the repository's 120
  columns, which Biome does not enforce for comments, are rewrapped by the ticket that touches the file next:
  `src/research/requests.ts` line 8 (R-202), `test/seat/units.test.ts` line 2 and `seat/research-account.ts` line 9
  (R-210).
- R-210 (R-201 `review.md` → Round 1, note 2; D-092, B2c): a request's `folder` field passes the scan by its form
  alone, so a job writing the spool directly chooses its `[a-z0-9-]` text; the runner uses it only as its own file
  name, never in the engine's task, its environment or a fetch.
- R-211 (from R-201 by D-255; R-199 `review.md` → Round 3, note 1, and `outcome.md` → Open points; D-092): the fetch takes each source's
  key only from `normalSource` (`src/research/sources.ts`) and derives its file names from it, never a path; it
  exports the split of a repository file's form from that module rather than writing `REPOSITORY_FILE` again (T-25);
  and `sourceCoverage` refuses a cited URL that holds user info (`https://user:secret@host/…`), `guessed` with a
  reason, with its test, since its normal form would carry what the model wrote to the named host.
- R-202 (R-200 `ticket.md` → Out of scope, Decision 6; D-251 (6), (10)): the wake of the service's refusal (a project
  wake of its own kind); the states of a question's record after `queued` (`.limen/research/<folder>.json`), which
  free its job slot at the judgment's filing or at a refusal or failure; `limen status`'s line for a question; and the
  help line and module summary of D-251 (6) once Limen files the reports. R-199's `unsettled` counts a `resolved`
  divergence without a proven citation as open (R-199 Decision 8).
- R-202 (R-200 `review.md` → Round 1, notes 1 and 2; D-092, T-38 (3)): a process that dies between the record's write
  and the spool request's (`src/research/requests.ts`, `queueQuestion`) leaves a `queued` record with no request, and
  a queued question keeps its slot after the module is switched off (`queuedQuestions` reads no switch); the states
  after `queued` and what frees a slot take both, with a test each.
- R-077 and R-202 (R-199 `review.md` → Round 1, note 3; A-008, T-10): a reason of `parseSynthesis`
  (`src/job/synthesis.ts`) names a divergence's ID, and one of `checkCitation` and `unsettled`
  (`src/research/sources.ts`) a citation's source, each text the model wrote with no length limit; the ticket whose
  wake carries such a reason caps or leaves out those values, by a limit of the registry. A cited source that
  `URL.parse` refuses keeps its text in `checkCitation`'s reason, user info included (R-211 `review.md` → Round 1,
  note 1), so leaving the source out covers that too.
- R-077 (R-208 `review.md` → Round 2, note 3, and `outcome.md` → Open points 2 and 3; D-092): the coordinator's group
  module text, `templates/modules/group/manual.md` line 4 at R-208, still teaches `--team ENGINE:PROVIDER/MODEL:THINKING`
  and a continuation's route choices, though since R-208 a group start takes its teams from `routes.json`'s `team` list
  and `--team` exits 2 (`REMOVED`, its `next` the same start without the flag); `templates/team.md` still opens
  `# Group team`. Both texts are R-077's, by its variants sheet.
- R-078 (R-214 `review.md` → Round 1, note 2; D-092): since R-214 the judge's task carries both collected reports,
  each fenced, and the paths of each run's sources folder and index, while `templates/judge.md` (lines 4, 6, 9 and 11
  at R-214) still tells the judge to read `report-1.md` and `report-2.md` and says the coordinator files the judgment;
  R-078's texts say what R-214's task holds and that the reports are data.
- R-078 (R-215 `review.md` → Round 1, note 6; D-092): since R-215 no continuation of a researcher or a judge starts, so
  `test/runtime/context-message/judge-continuation.md` and `researcher-continuation.md` are read by no test; R-078,
  which rewrites those roles' texts, removes both with `git rm` (its `## Change` names them).
- R-215 (R-214 `review.md` → Round 1, note 3; D-092): a routes file whose `researcher` entry is a list of two, valid
  for a question since R-214, makes `jobRoute(root, "researcher")` refuse `ROUTE_MISSING` ("expected an object"), so
  `limen spawn researcher` and a researcher continuation refuse with that code (`src/job/spawning.ts`,
  `src/job/continuation.ts`) until R-215 gives them their own refusal.
- R-081 (D-268 (2)): the docs of the research module say that the coordinator settles a judgment's open divergences
  itself, asks the owner only a true tie with `limen ask --kind decision`, and writes its settlement in the ticket that
  applies it; Limen keeps no record of research settlements apart from tickets.
- Notes of gate 5.8 (`evidence/gate-5.8-placement.md` → Notes for planned tickets and Doubtful; D-092's destinations of
  stage 8's (b) open points):
  - R-081 (R-197 `outcome.md` → Open point 1; R-080 `outcome.md` → Open point 1; D-092): at `b892fe32`
    `docs/remote.md` says "Node 24" in its two lists of what the seat holds (lines 56 and 171), and line 56 has
    `limen` "linked from a clone of this repo", and it stages Herdr 0.9.1 for Alice as root, with its checksum (lines
    100-101), while root's Node is phase 4's release tree of Node 26.15.0 and
    phase 4 installs Herdr 0.9.3 (`docs/seat/agent-setup.md` line 110, `:131`); its line 171 also gives `limen` by `npm
    link` from `~/limen`, against phase 4's "Never `npm link` a worker clone" (`docs/seat/agent-setup.md` line 109), as
    R-081's note of R-193 says of `docs/seat/README.md` (R-193 Open point 2 sent the first two to R-197, which left
    them as no doorbell sentence of its fact 6). `docs/jobs.md` line 41 says "An active ticket without `touches` warns
    (`ticket.no-touches`)" with no condition, while since R-080 only the map's check gives that warning
    (`checkTickets`, `src/picture/picture-model.ts` line 230, which `limen ticket check` runs only with a map,
    `src/spec/ticket-check.ts` line 271; R-080 Decision 5); and the note of Limen's ticket template
    (`templates/spec/features/_template/ticket.md` line 7), which `limen init` copies into a project
    (`src/project/setup.ts` line 145), tells a reader who copies the file to replace `YYYY-MM-DD` with today, a date written
    by hand, while `limen ticket new` fills the front matter (R-080 Decision 7 (7), review round 2 note 1). R-081,
    which writes the docs from the final code, gives the seat's Node and Herdr as phase 4 installs them, makes the
    warning Picture's, and decides whether the template's hand-copy sentence stays. `docs/seat/agent-setup.md` →
    Upgrade step 1 also stops `limen-research-run.timer` before `deploy.ts` and starts it after, as it does the
    doorbell's timer (R-210 `outcome.md` → Open point 4; step 9.0 holds it for a1.0.0's deployment).
  - R-082 (R-212 `outcome.md` → Open point 3; R-197 `outcome.md` → Open point 2; D-092): at `b892fe32` the start queue's test knob is read by
    `knobReading` (`src/runtime/queue-reading.ts` line 178, which `readLoad` calls) as `readFile(path, "utf8").then(…,
    () => undefined)` (`:179–182`): R-212 Decision 1 reads a missing file and an unparsable body as no value, the gate
    open, but the handler takes every other failure the same way, a permission error or a folder at the path among
    them (R-212 review round 1 note 1). T-01 makes an expected absence an explicit condition, never a catch-all, and
    the T-01 ratchet of `test/structure.test.ts` (`SWALLOWED`, line 180) counts only the literals `catch {` and
    `.catch(() => {})`, so this form escapes it. R-082, which brings swallowed errors to zero, makes the read name
    `ENOENT` as its absence and end on any other failure, and lets its scan see a rejection handler that returns a
    value; and the fold of D-196 (3) takes the doctor's `rootExecutable` (`src/integrations/github-doctor.ts` line 132),
    the fourth walk of root ownership (R-197 `outcome.md` → Open point 2; its test knobs stay, by
    `src/platform/root-owned.ts`'s header).
  - R-082 (R-239 `outcome.md` → "Codes no command reaches"; R-239 review round 1 notes 2 and 3; D-092): R-239 leaves
    `BAD_PRIORITY` in `UNREACHED` of `test/registry.test.ts`, since the parser refuses every `--priority` but 1, 2 and 3
    with `BAD_ARGUMENT` before `parsePriority` (`src/runtime/start-queue.ts`) reads it and no other caller passes a
    priority; R-082, which asserts zero, removes the unreachable check or keeps the entry with its reason where T-27
    allows one. `REFUSED_AFTER_VALIDATE` has its `CODE:` test only as the runner's unit test, since T-38 (1) keeps
    refusals in `validate`. The cast scan (`castsBelow`, `test/structure.test.ts`) counts `as` alone, so a type
    annotation on `JSON.parse`'s `any` (`const x: T = JSON.parse(…)`) passes it unchecked: R-082's cast scan counts
    such an annotation too, and the 24 such reads of `test/` in 15 files at R-239's tree (R-239 `outcome.md` → Round
    2 → Open points) read through `src/boundary.ts`'s validators, as R-239 Decision 4 did for its three.
  - R-082 (R-238 review round 1 notes 1 and 5; R-238 `outcome.md` → Open points 2 and 7; D-092): R-238 lists three
    handlers in `HANDLER_EXCEPTIONS` (`test/structure.test.ts`: `attempt` and `parseJson` of `src/boundary.ts`,
    `signalTarget` of `src/platform/linux.ts`), which exempts every handler of a listed function, and its staleness
    test asks for at least one counted site, so a second throwless handler in one of them moves no ratchet; R-082,
    which settles the exception lists, pins each entry's count. `src/system-error.ts`'s header still says the platform
    adapter cannot import `src/outcome.ts` (`src/platform/linux.ts` does since R-238, `systemd-units.ts` did before)
    and that R-082 moves "the listed lines" onto `hasCode`, though R-238 removed `ERRNO_TYPED`; R-082 rewrites it.
  - R-082 (R-246 `outcome.md` → Open points 1–3; R-246 review round 1 notes 6 and 7; D-092): three waits in tests that
    only a change in `src/` removes. (1) Tests wait out Limen's own wall-clock limits shortened by knobs (`toolStall`
    "1s", `LIMEN_STALL_TICK_MS`, a worker's `timeout` "1s", a `--prepare` limit of 1 s, `LIMEN_STOP_GRACE_MS`,
    `LIMEN_CRITERIA_MINUTE_MS`, `LIMEN_START_POLL_MS`): an injectable clock in `src/runtime/wrapper.ts`,
    `src/runtime/start-queue.ts` and `src/job/criteria-runs.ts` (T-31 (3)'s artificial clock) removes them. (2) The
    fake engine no longer pauses between the pieces of a line cut inside a multi-byte letter, so the end-to-end runs
    seldom exercise the wrapper's decoder: the wrapper's stdout handling (`setEncoding` and `parser.push`) as a function
    a test feeds cut chunks proves it deterministically. (3) The T-05 test of `test/job/finalize.test.ts` ends on
    `until`'s one-second re-check, since the finisher's open of `memory.peak` raises no file event: a seam of
    `finalizeJob` between its first read of the record and its transition (as `beforeScopeEnd` is after it) makes it
    an event, and `until`'s doc ("Nothing here waits for time to pass") is true again. (4) R-252 Decision 1: the spawn's handshake bound
    (`HANDSHAKE_MS`, 10 s, `src/job/spawning.ts`) is such a limit too: under the gate's own load a test's first spawn
    failed `WRAPPER_NOT_READY` after 14.6 s (A-099's class), so the same clock or a bound a test sets covers it. (5) R-252
    review round 1 note 3: five tests of `test/hook/wake.test.ts` write `progress.json` without the `lastTool` the
    progress validator requires, so each sweep writes a damage where the test means a valid running job; their fixtures
    write a valid progress.
  - R-082 (R-251 review round 1 notes 3 and 5; D-092): `branchTip` (`src/project/git.ts`) reads every non-zero exit
    of git's `rev-parse` as no branch, so a failed read drops the branch from a damaged record's step with no word
    (T-01); and R-251 lists `startRound`, `takenState`, `readOnlyEffect` and `fileOwners` in `HANDLER_EXCEPTIONS` with
    their code unchanged, each giving any error back as a value, defects included. R-082, which settles the exception
    lists, narrows them to the environment's failures (R-250's `isSystemError`) or keeps each with its reason.
  - R-248 (R-239 review round 1 note 5; D-092): two tests still assert several refusals in one test (T-29 (3)): spawn's
    "each spawn refusal exits with its class's code, names its cause and its own code, and leaves the snapshot
    identical" (`test/cli/spawn.test.ts`; the role, the engine's install, two extension checks and the bridge check)
    and "Pi teams keep common and private selections…" (`test/cli/group.test.ts`, the `GROUP_EXTENSIONS` refusal inside
    a whole run); each code has its own `CODE:` test since R-239, so the split leaves one mechanism per test.
  - R-083 (R-197 `outcome.md` → Open point 5; R-079 `outcome.md` → Open point 6; R-210 `outcome.md` → Open point 7
    (a); R-208 `outcome.md` → Open point 7; R-080 `outcome.md` → Open point 3; D-092): at `b892fe32` the test "the
    private poller state line passes a root of the state at 0710 or 0700 and asks to repair one at 0750"
    (`test/integrations/github-doctor.test.ts` line 160) makes the poller's state under the OS temporary folder, and
    `checkPollerState` walks the state's parents (`safeParents`, `src/integrations/github-doctor.ts` line 103, called at
    `:483`), so under a default `/tmp` (mode 1777) the test fails, before R-197 too, and passes only under the gate's
    own `TMPDIR` (R-197 review round 1 note 2); R-083 makes it hold whatever the temporary folder's mode, on the walk
    as it stands then (R-082's note of D-196 (3) folds `safeParents` into one walk of root ownership; whichever ticket
    comes second keeps the test independent of the temporary folder's mode). Four tests check more
    than one mechanism (T-29 (3)), and R-083 splits each: "QUALITY_ROLE_TASK: a quality spawn with task words or
    --task-file exits 2, …" (`test/cli/spawn.test.ts` line 338, two inputs; R-079 review round 3 note 1); "a run whose
    engine runs past its route's timeout fails, kind timeout, after the 80 % steer with the researcher's text"
    (`test/research/engine-run.test.ts` line 249); "an end file of another run, one whose state and failure do not agree,
    and one with a reset time and no quota is no end" (`test/research/runs.test.ts` line 177); and "run with no hand-off
    exits 0 and says nothing, and run with words exits 2" (`test/seat/research-account.test.ts` line 1236) (the last three
    R-210 review round 2 note 2). A test name and two comments still call a team's job "a team's coordinator" (T-18):
    the doc comment of `groupOf` and the test "finalizeJob of a team's coordinator writes a line …"
    (`test/job/finalize.test.ts` line 315, `:340`), and a comment of `test/u11-live-activity.test.ts` line 132 (R-208 review
    round 3 note 2); R-083 says "team job" there, as R-208 did in `test/cli/spawn.test.ts` (R-208 Decision 10 (5)).
    The test of `inlineText` (`src/picture/markdown.ts`) stays in `test/u6-frontmatter.test.ts` line 29 (R-080 review round
    1 note 6); R-083's renaming moves it to the file of its subject, as it names `test/u11-live-activity.test.ts` after
    its subject (T-29 (1), (6)).
  - R-084 (R-194 `outcome.md` → Open point 5; R-195 `outcome.md` → Open point 2; R-203 `outcome.md` → Open point 5;
    R-206 `review.md` → Round 3, the reviewer's T-30 answer; D-092): at `b892fe32` the header of
    `src/runtime/coordinator-session.ts` breaks a sentence at line 10, which holds only "// the coordinator's" before
    line 11's "route of the project's published routes file" (R-194 review round 1 note 1); R-084 rewraps it. The doc
    comment of `markerLines` (`src/job/migration.ts:1031–1037`) says a record left without a marker stays in
    `.limen/jobs/`, "where `limen status` lists it", though only `limen status --all` gives a row per job
    (`src/commands/status.ts:6–7`; R-195 review round 1 note 1, whose `docs/jobs.md` half the main session fixed);
    R-084 names `limen status --all`. The comment in `resolveJob` (`src/job/reference.ts:63–65`) names stop, steer,
    continue and watch as the control commands with no state condition and leaves out abandon, which resolves with
    `control` too (`src/job/abandoning.ts` line 72) and refuses a member of an open group by its record (`JOB_IN_GROUP`,
    `:136`) (R-203 review round 1 note 1); R-084 names abandon's condition. The doc comment of `groupHeader`
    (`src/project/project-wake.ts:407–422`) and the module's head comment (`:1–34`) restate R-206's Decisions 6, 7 and
    10–12 case by case (R-206 review round 3, the reviewer's T-30 answer); R-084 cuts each to its local reason and a
    pointer (T-30 (1), A-085), as its note of gate 5.6 does for the headers of `src/spec/ticket-check.ts` and
    `src/spec/ticket-rules.ts`.
  - R-086 (R-196 `outcome.md` → Open point 1; D-092): at `b892fe32` the check wake's header (`checkHeader`,
    `src/project/project-wake.ts` line 335) puts one `gh api repos/<repository>/actions/runs/<id>/jobs --jq …` command per
    failed run of the check record (`:350–353`) into one line with no bound, and the record holds up to `PAGE`, 100
    runs (`src/runtime/checks-step.ts` line 42, `:189`), so the header can reach about 13 KB, which the wake hook injects
    whole (R-196 review round 1 note 5, which named R-085 for "the context-message budgets"). R-086, which sets the
    budgets of the fixed text a session receives from the final measurement (T-09; D-267 (7) adds a group member's
    packet and a round's continuation), gives that header a bound of the registry (T-10): the commands of the first
    runs, the count of the rest, and the commit's checks page, which the header already names (`:358`), for the whole.
  - R-221 (R-207 `outcome.md` → Open point 4; D-092): at `b892fe32` the test "the hold waits for a worker of its team
    that ends while it holds, and returns the batch of the worker's end" (`test/hook/group-peer.test.ts` line 329) calls the
    `agent_before_settle` handler without awaiting it and then writes the worker's `done`, so the hold's first look may
    already read `done` and the test passes without the hold's loop (R-207 review round 2 note 3; the loop is proven by
    the s8 story and the lock test). R-213 changed that test file since (`a863e9c6`) and the hold's comment, not its
    code. R-221, which changes what the hold delivers at the end of a team job's turn (D-267 (5)), makes that test
    write `done` only after the hold has looked once and seen the worker running, so it fails without the loop.
- R-083 (R-222 `review.md` → Round 1, note 2; D-092): the opening comment of `test/bin/limen-group-fixture.test.ts`
  runs to three lines since R-222; T-29 (5) asks for one line on what the file tests.
- R-084 (R-224 `review.md` → Round 1, note 3; D-092): the header comment of `test/cli/show.test.ts` holds a line of 188
  characters since R-224, past the 120 columns that Biome does not check for comments; R-084 rewraps it.
- R-084 (R-083 `review.md` → Round 1, note 2; D-092): since R-083 two rules resolve identifiers in `test/`:
  `resolvesIn` of `test/structure.test.ts` (T-NN, A-NNN, D-NNN, and R-NNN by its plan row) and `resolves` of
  `test/templates.test.ts` (A-NNN, G1.N, T-NN, AU-NNN and D-NNN). R-084's comment scan of T-30 resolves the same
  identifiers, so it holds the one rule and both scans read it (T-25 (2); T-30 (2): "the list of indexes is one and
  belongs to the scan").
- R-081 (R-084 `ticket.md` → Out of scope and Decision 1; D-025): T-21's scan of person names, which R-084 runs over
  `src/`, `hook/`, `seat/`, `bin/` and `templates/` (`test/structure.test.ts`), covers `docs/` once R-081 has written the docs
  from the code; `docs/remote.md` names the author's account and project today.
- R-082 (R-084 `outcome.md` → Open point 2; D-092; D-269 (4) (c)): the comment of `biome.jsonc` on the complexity limit
  says "the 25 to 40 range Adam set", a person's name (T-21, T-30 (4)) outside the scans of R-084, which read code;
  R-082, which gives that file's comments new words, names no person there.
- R-248 (R-146 `review.md` → Round 2, note 3; D-092; T-29 (3)): the unit test of the forecast's generator
  (`test/job/forecasting.test.ts`) asserts three properties in one comparison: the same sequence for one seed, every
  value in [0, 1), and another sequence for another seed; R-248 splits it, as R-146 Decision 6 split the test of the
  trials.
- R-248 (R-220 `review.md` → Round 1, the answer to T-29; D-092; T-29 (3)): the first R-220 test of
  `test/s8-groups.test.ts` checks both the file the spawn writes and the hook's delivery after a compaction, and the
  worker's and the final round's R-220 tests read the compaction the first one fills, so one failure fails all three;
  R-248 splits them so each sets up its own run and checks one mechanism.
- R-237 (R-219 `review.md` → Round 1, note 2, and `outcome.md` → Open point 1; D-092; D-269 (4) (b)): a record of
  `.limen/jobs/` that does not parse makes every `limen ticket new` refuse with `BAD_DATA`, since the numbering reads
  each job's label (`src/spec/series.ts`, lines 156-157 at `022cb6c5`), while the closed tickets' list of `ticket new
  --estimate` names such a record of the archive on `Not read:` and writes the ticket; R-237, whose `ticket.md` words
  the step for a damaged record from the commands that read one, counts the numbering among them.
- R-237 (R-236 `review.md` → Round 2, note 1, and `outcome.md` → Open point 3; D-092): the trash line of
  `src/runtime/pruning.ts` (`trashLine`) says "the next daily prune deletes it", which holds only for trash inside the
  worktree root, the one folder the daily prune empties; a moved worktree outside it, as the seat sweep's retire makes,
  stays until a landed-branch delete of that folder empties it. R-237, which rewrites `pruning.ts`, makes the line true:
  its words, or what the prune empties.
- R-246 (R-241 `review.md` → Round 1, notes 1 and 3; D-092; T-25): the plant's fake Herdr (`HERDR_FAKE`,
  `test/plant.ts`) writes its state file through a rename but does not serialize a read-modify-write, while its comment
  since R-241 says it handles concurrent calls; and two other fake Herdrs remain, `TAB_HERDR` in
  `test/cli/spawn.test.ts` and the doorbell's in `test/cli/github.test.ts`. R-246, which rewrites `test/plant.ts`,
  makes the comment say what the fake does (or serializes it) and folds the two into `herdrFake`.
- R-246 (R-242 `review.md` → Round 1, notes 4 and 5, and `outcome.md` → Open points; D-092; T-25, T-31 (4)): the plant's
  `release()` writes `fake-gate` with a write-only open that blocks with no bound if the fake engine died (as
  `test/fake-engine.test.ts` near line 629 does), the class of N4 that R-242 bounded for `hold-gate` by an `r+` open;
  `HELD` and `OPEN` stand in both `test/hook/wake.test.ts` and `test/cli/spawn.test.ts`; `sleptOnce` bounds a wait by
  `spawnSync`'s `timeout`, which §1.3's classes of the R-083 inventory do not name; and the readers of files a fake
  appends to outside a wait (`requests()` of `fetch.jsonl`, the Herdr reader of `test/cli/spawn.test.ts`, the
  engine's `.jsonl` readers of `test/hook/wake.test.ts`) could read through `endedLines`. R-246 settles each with its
  scan of waiting.
- R-246 (R-243 `review.md` → Round 1, note 1, and `outcome.md` → Open point 1; D-092; T-25, T-31 (4)): `occurrences`
  names two functions, the export of `test/plant.ts` (a marker's count in a text) and a local one of
  `test/structure.test.ts` with another signature; and `runCoordinator` (`test/plant.ts`) bounds a coordinator
  session's run by `spawnSync`'s `timeout`, as `sleptOnce` does. R-246, which rewrites `test/plant.ts`, gives each
  name one function and settles the bound with its scan of waiting.
- R-246 (R-244 `review.md` → Round 1, note 4, and `outcome.md` → Open points; D-092; T-31 (4)): `heldCoordinator`
  (`test/cli/group.test.ts`) waits for the coordinator session's exit with no bound of its own, as s8's story did;
  only the test's timeout ends it. R-246 settles it with its scan of waiting.
- R-246 (R-245 `review.md` → Round 1, note 1, and `outcome.md` → Open points 1 and 2; D-092; T-25):
  `test/cli/continue.test.ts` defines `ended(p, id, signal)`, the same wait as `jobEnded` of `test/plant.ts`, and
  `fresh(t)` (a plant removed after its test) stands in eight test files, `test/cli/seat-sweep.test.ts` and
  `test/cli/land.test.ts` among them. R-246, which rewrites the plant's waits, gives each one definition in
  `test/plant.ts`.
- R-240 (R-244 `review.md` → Round 1, note 1; D-092; T-25): the write scan of `test/structure.test.ts`
  (`WRITE_PRIMITIVES`) has no `appendFile`, so the appends of two job logs (`src/job/record.ts`,
  `src/integrations/herdr.ts`) and of R-244's test-mode sign (`src/lock.ts`, `LIMEN_LOCK_WAITERS`) pass it by its gap,
  not by an exception. R-240, which sets every ratchet's baseline in that file, decides whether an append counts and
  lists those that stay with a reason.
- R-235 (R-240 `review.md` → Round 1, note 3, and `outcome.md` → Deviation 3; D-092; T-01): the handler scan of
  `test/structure.test.ts` leaves out a handler only when the innermost named function around it is `bestEffort`
  (`enclosingFunction`), so a named helper inside `bestEffort` of `src/side.ts` would count. R-235, which writes
  `bestEffort`, keeps no named function inside it or makes the exclusion read every enclosing function, with a fixture.
- R-235 (R-231 `review.md` → Round 2, note 1, and `outcome.md` → Open points; D-092; T-38 (2)): the wrapper's deadline
  notice (`src/runtime/wrapper.ts`, and the research run's in `src/research/engine-run.ts`) writes through
  `enqueueSteer` without the job's lock, so one that takes a job's last steer number after `limen steer`'s apply
  re-read its held free number makes `enqueueSteer` refuse inside apply, which the runner ends as
  `REFUSED_AFTER_VALIDATE` (exit 5), not `STATE_CHANGED` (exit 3); it takes a job at entry 9998. R-235, which rewrites
  the wrapper's side channels, makes the notices take the job's lock or ends that refusal in `STATE_CHANGED`, with a
  test that fails before it, or keeps it with a reason in its `outcome.md`.
- R-226 (R-225 `outcome.md` → Open point 1; D-092; T-01, T-02): in the start tool (`seat/coordinator.ts`), `namedRoot`'s
  `realpathSync` and `checkAccount`'s `statSync` let a system error other than a missing path end as an internal error
  (exit 5, with its final line since R-225), where the GitHub setup's reads end `PATH_UNREADABLE` (exit 4) naming the
  path. R-226, which brings the seat tools' remaining failures to Limen's error type, types both reads through
  `unreadablePath` (`seat/tool-outcome.ts`), with a test each that fails before it.
- R-249 (R-226 `outcome.md` → Open points 1 and 2; D-092; T-01): in the start tool (`seat/coordinator.ts`),
  `namedRoot`'s `statSync` of the real path, after a `realpathSync` that passed, still lets a system error end as
  `INTERNAL` (exit 5), which only a race reaches; and `seat/owner-channel.ts` keeps `ChannelFailure`, a private error
  class that marks one project's failed publication for `publishProject`'s `RUN_INCOMPLETE` line and never reaches the
  renderer. R-238, which takes the remaining sites, types the read through `unreadablePath` with a test that fails
  before it, and ends `ChannelFailure` in Limen's error type or keeps it with a reason in its `outcome.md`.
- R-251 (R-234 `review.md` → Round 2, notes 1 and 2; R-234 `outcome.md` → Open point 3; D-092; T-01): a side
  failure can be recorded more than once. The steering hook's timer adds a kept failure on every walk with no check
  for a repeat, so a failure that lasts while no Pi event comes grows its list without bound and `keepFailures` drains
  the copies one at a time (`hook/steering.ts`); two `keepFailures` calls at once may record one failure twice, if Pi
  runs the `tool_result` handlers of parallel tool calls at once (unchecked); and `recordSideFailure`
  (`src/job/record.ts`) writes the record before the log line, so each retry of a failed log append adds the failure
  to `sideFailures` again. R-238 keeps one entry per failure, drains in one pass and records a failure once, each with
  a test that fails before it.
- R-250 (R-228 `review.md` → Round 1, notes 4 and 5; D-092; T-12, T-25 (1)): the GitHub doctor runs `getfacl`, `stat`
  and `test -r` (`canRead`, `src/integrations/github-doctor.ts`) as system tools `src/platform/requirements.ts` does
  not declare; and four per-file helpers read a missing path as none (`present` of `src/platform/root-owned.ts`,
  `unlessMissing` of `seat/github-setup.ts`, `whenAbsent` of `src/job/migration.ts`, `whenPresent` of the doctor). R-238
  declares the doctor's tools or runs them through the runner, and folds the four helpers into one, with a scan.
- R-248 (R-228 `review.md` → Round 1, note 3; D-092): the release-line test of `test/integrations/github-doctor.test.ts`
  named "…asks to repair one to a file others may write" makes the FIX from a folder at 0777 above a file at 0644; its
  name says so.
- R-250 (R-229 `review.md` → Round 1, note 4; D-092; T-27 (2)): the GitHub poller reads the repository answer
  through the identity validator `anyAnswer` (`src/integrations/github-poller.ts`), so `readVisibility`
  (`src/integrations/github-outbound.ts`) narrows an `unknown`; R-238 gives the answer a shape validator.
## Deployment

Adrian's steps on the seat; the rebuild session runs none of them. `<project>` is a project's checkout, `<tag>` and
`<sha>` come from the gate summary of the stage. No step needs a secret from this repository.

Where the owner actions of gate 2 §9 (the 16 items recorded at gate 2) are placed:

| Item | Subject | Steps |
|---|---|---|
| 1 | Accounts: names, owner channel, research account, alerts account, egress allow-list, tokens | 3.3, 5.1, 5.16, 8.2 |
| 2 | §7 D1 per project (D-110): the `main` watcher's deploy keys; a ruleset only where the plan enforces one | 3.11, 4.10, 5.2 |
| 3 | Root-owned installs of Pi 1.5.1, the bridge, Claude Code (D-017) and the coordinator start script | 5.3, 5.20 |
| 4 | Coordinators start only through the start script | 5.4 |
| 5 | `limen seat sweep --install`, old prune units off (done on 2026-11-17), route variables out of the environment | 3.1, 6.1 |
| 6 | Old seat extensions removed; the extra Limen checkout in the agents' home | 5.5 |
| 7 | `limen` and `node` resolve to root-owned paths; `LIMEN_PACKAGE` unset | 5.6 |
| 8 | The agents' account is not in `adm` or `systemd-journal` | 5.7 |
| 9 | `limen init` answers per project | 6.1 |
| 10 | Migration of records and of ticket acceptance; the `needs-adam` count | 2.1, 6.2, 7.1 |
| 11 | Alerts: first installation and the phone app | 3.3 |
| 12 | Seat verification of what the package sources could not settle | B.1, 3.2, 3.4, 4.2, 4.3, 4.4, 5.8, 5.9, 5.10, 6.3, 7.2 |
| 13 | Reboot test | 3.7, 5.11 |
| 14 | Measurements "before" | B.1, B.2, B.3 |
| 15 | `.limen/` snapshot before each deployment | 0.1 |
| 16 | Bridge and type contracts at every tag and after a version change | 0.2, 0.5, 2.2, 4.1 |

Item 12 also asked for the subagent tool's name under the bridge: settled by the sources (always denied, E-5).

### Resuming the projects on the seat

The earliest point to resume `synchronizer` and `ledger` on the seat, with the rest of the rebuild running in
parallel, is after a0.3.0 is deployed:
- Until a0.3.0 the critical losses of A-001 and A-002 are live: prune deletes the uncommitted work of a finished job,
  `prune --retire` deletes the records of jobs that never landed, and the seat's daily `limen-prune` timer runs both.
- a0.3.0 brings what a running seat needs most: one automatic resume after the 5-hour limit (12 of the 18 failed jobs,
  gate 2 §1), a recorded cause for every failure, the sweep timer, and alerts to the phone.
- Until a0.5.0 the risks that stage 5 closes stay open: the agents' account holds the GitHub token and has an open
  network, harness code loads from worker-writable places, and GitHub text and worker-writable files reach the
  coordinator. Adrian accepts them with a deadline (D-012). Jobs already run with T1 from a0.3.0 (R-087); the seat's
  token is fine-grained, with Contents read and write on the two projects only; no ruleset is enforced on their
  private repositories, so from a0.4.0 the `main` watcher (R-106) alerts on a forced update or a deletion of `main`
  and keeps its history (D-110).
- Land in stages 3–6: today's rule stays until a0.7.0: the coordinator lands a job only after Adrian's "land". From
  a0.7.0 land happens only when the conditions in code hold (R-071), with no "land" from Adrian (D-004).
- From then on, every tag deploys onto live data the same way (0.1–0.7). Stage 4 changes how the models behave in the
  middle of the projects' work; that is the change M-05 measures, not a reason to wait.

What happened instead: Adrian kept the projects paused after a0.3.0 so that the Max window went to the rebuild (D-113),
then until a1.0.0 is deployed (D-247 (2)); the projects start once a1.0.0 is deployed and its seat checks have run
(9.0, 9.2–9.5), and the measurements of 9.1 run on their first work, with no stage or tag waiting for them (D-260
(3)). So every tag from a0.1.1 to a0.8.0 deployed onto paused projects, and the conditions below apply from 9.0 on.

Conditions:
1. Before the first deployment (`a0.1.1`, D-046): B.1 and B.2 run on `rebuild-base`, and the snapshot of 0.1 taken before that first
   deployment is kept as the "before" data of B.3, because resumed projects add jobs of several versions to the live
   records.
2. The old `limen-prune` timers stay disabled until a0.3.0 replaces them (A-001: they deleted the uncommitted work of
   finished jobs every day). Done on 2026-11-17; step 3.1 checks it.
3. Migrations on live data run after the snapshot of 0.1, with `--dry-run` first and the report checked before the real
   run: 2.1 (records), 3.6 (unlanded jobs, landed markers; before the first spawn), 6.2 (front matter, acceptance), 6.4
   (board), 7.1 (`needs-adam`).
4. Steps 3.1–3.3 (sweep timer, job scopes, alerts) are done before normal work resumes; the trial jobs of 0.6 and 3.2
   are the only spawns before them. 3.4 waits for a real limit.
5. Every deployment after the resumption needs a quiet window: the script refuses while a job runs (D-008), so Adrian
   stops spawning, lets the running jobs end (one per project with `maxJobs` 1, the seat's practice, A-014; each within
   its timeout), and deploys. A job that waits for its quota resume is not running (state `failed`, kind `quota`); its
   resume after the deployment runs on the new version, like a `continue`.
6. Formerly: step 3.11 (the ruleset on `main`) before the projects resume; gone by D-110, so the resumption waits for
   neither 3.11 nor the watcher of 4.10.
7. The "after" measurements of 9.1 count only jobs whose id date follows the a1.0.0 deployment (a job id starts with
   its date), so jobs of intermediate versions enter neither "before" nor "after".

One Max window for the laptop and the seat:
- The rebuild's sessions on the laptop (the main session and its subagents) and the seat's coordinators and jobs draw
  on the same 5-hour and weekly limits. After the resumption each slows the other, and a limit stops both.
- Split: by day, the projects and the rebuild's pair tickets, while Adrian is present; at night, the rebuild's
  delegated tickets. A job spawned in the evening takes from the night run's window.
- The weekly limit binds both sides (D-013): when about 80 % of it is used (Adrian's manual threshold), until a0.5.0 the
  projects yield, so that the risk window of D-012 stays short; from a0.5.0 the rebuild yields.
- After a0.3.0 a limit on the seat ends in one automatic resume 5 minutes after the reset (R-034); on the laptop, the
  night mode that Adrian adds to the rebuild prompt resumes after the limit.
- B.2 and the same-task runs of 4.8 and 9.1 (k = 3 whole tickets each) take a large share of a window; they run when
  neither the projects nor a night run need it.
- Revisit when: the 5-hour limit stops the seat's work or the night run on at least two days of one week (M-11, kind
  `quota`, on the seat; the night mode's record of its stops on the laptop); then the split changes, for example to
  whole days for one side.

### Every tag

The deployment script (D-008, R-012) is the only way a commit reaches `/opt/limen`; gate 5.N gives the tag and its
full SHA.

- **0.1** Snapshot `<project>/.limen/` of every project the seat serves (synchronizer and ledger; from 5.15 also
  limen-scratch, and from 8.1 the group proof repository) and the seat's state folders (root's `/var/lib/limen-*`:
  the owner channel's, the GitHub module's and research's, where installed) to a place the agents' account cannot write; keep it until the next tag has run a trial route.
- **0.2** As root: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA. The script refuses, listing the running
  jobs, while any job runs (§7 D3); fetches its release branch, `origin adrian-rebuild` up to a0.8.0's script (which
  deploys a1.0.0 in 9.0) and `origin main` from a1.0.0's on (R-267, 9.4); refuses with `NOT_ON_BRANCH` a SHA that is
  not an ancestor of that branch; checks it out detached and tags it locally; compares `git rev-parse HEAD` with the SHA;
  from a0.3.0 verifies the generated systemd units with
  `systemd-analyze verify` (R-032), and from a0.5.0 the nftables rules with `nft -c -f` (R-056). On any failure after
  the checkout it returns to the previous SHA and exits with code 4, or 5 for an internal failure (D-010). The script that runs is the one already
  in `/opt/limen`, the previous tag's, and its verifications are its own list, so a verification a tag adds runs only
  from the next deployment; at its own tag it runs by hand from the new checkout, as root (at a0.3.0: `node
  seat/sweep-units.ts` in `/opt/limen`; found at the a0.3.0 deployment, `## State`, "`limen-rebuild-33`"). At a0.5.0
  no hand-run is needed: the `deploy` block of `seat-check.mjs` runs both of the tag's verifications itself, the new
  `nft -c -f` of the egress rules (`node seat/egress.ts rules`) among them (step 5.0; D-196 (2)).
- **0.3** Restart every coordinator session through the start script (R-050, from a0.5.0): end its Pi session and run
  the start tool in its pane again; a `/reload` keeps the code its process loaded at its start (R-194).
- **0.4** The stage's steps below, in order, unless a step names its place (for example 9.3, "before 9.2"); a migration
  runs first with `--dry-run` where the step says so.
- **0.5** From a0.4.0: the bridge contract of R-038 (T-31, D-119), `node /opt/limen/seat/bridge-contract.ts <pi
  session file> <claude code session file>` for the first turn of a new coordinator session and of a new job, each
  exit 0. It runs at every tag and after any change of the Pi, bridge or Claude Code version; a version change lands
  only after the bridge and the type contract pass (D-017). From the tag with R-116, a line the contract cannot read
  ends it with `BAD_DATA` (exit 4), its code named in the line (D-146 (1)).
- **0.6** Trial route in one project: one small ticket through spawn, review and land; note the exit codes and the
  time. The stage's steps name what else to watch.
- **0.7** Rollback: copy the current `<project>/.limen/` of both projects aside, to be kept (z. 29); run
  `node /opt/limen/seat/deploy.ts <previous sha>`; when the stage changed an on-disk format, restore the snapshot of
  0.1. The work of jobs run since 0.1 stays in their branches and in the copy, so a rollback loses nothing.

### Measurements before

B.1 and B.2 run before the first deployment; B.3 runs after a0.2.0 is deployed, on the snapshot taken before the first
deployment (`### Resuming the projects on the seat`, condition 1). B.2 needs the same-task runner of R-011 but no
deployment: once R-091 is pushed (D-046), Adrian runs it on the seat as the agents' account from a separate checkout of that
commit, outside `/opt/limen`, and points it at the `rebuild-base` checkout in `/opt/limen` and at a scratch clone.


- **B.1** Done on 2026-11-17 (results in `## Engine facts`, seat measurement B.1). On `rebuild-base` (today's seat), with `CLAUDE_BRIDGE_DEBUG=1`: save the per-query CLI log of one coordinator
  turn and one job turn (M-02). From the same log: whether each turn reuses or rewrites the Claude Code session, the
  cache TTL (`modelUsage` 5m or 1h), the context window of `claude-opus-5-5` on the Max login, and the cache read of
  the turn after a manual `/compact`, which forces a rewrite (E-1, E-2, E-8).
- **B.2** Done on 2026-11-20 with K = 2 of 3, pass^k no, two attempts void (D-049, D-050; `evidence/b2-same-task.md`).
  The same-task baseline: the same-task runner of R-011, as R-088 and R-091 left it, with `rebuild-base`, k
  attempts (M-05); an attempt that meets a Pi event the runner has not marked ends at once with the raw event in its
  result (R-091). First the
  seat check of R-011 (D-021): the coordinator started headless through Pi's RPC mode loads Limen's hooks and
  receives a wake; Adrian gives the candidate ticket's real time from the M1 records, which sets the time limit.
  After every attempt, the runner's stderr names no job left running (R-088, D-027).
- **B.3** After a0.2.0 is deployed: `limen stats` of a0.2.0 over a migrated copy of each project's `.limen/` from the
  snapshot taken before the first deployment (R-024: the jobs by route and role, M-07's tokens per job and M-11's
  failure kinds; D-072). After a0.3.0 and B.4's copy, the same copy, migrated by R-031 and kept a Git checkout (`stats`
  finds its project by `limenRoot`): `limen stats --sessions <the project's copy of B.4>` inside it gives M-06 and
  M-07 per land on the `Lands` lines and M-03 and M-04 on the `Coordinator` lines (R-098, D-098).
- **B.4** Before a0.4.0 is deployed (it changes what the coordinator reads): copy each project's coordinator sessions
  directory (Pi's sessions directory for the project's folder, under the Pi agent folder of the agents' account; it
  holds only the coordinator's sessions, since jobs write theirs under `.limen/`) beside the snapshot of 0.1, one copy
  per project; R-098 reads that copy with `--sessions` as the "before" of M-03 and M-04 (D-072, D-098).
- At the close (2026-12-19): no entry of `state-log.md` records B.3's a0.3.0 part or B.4 after 2026-11-26, when both
  were left to a0.4.0's deployment, and no file of `evidence/` holds their results; the projects stayed paused (D-113).
  So 9.1's "before" is B.1, B.2 and B.3's a0.2.0 part; M-03 and M-04 have a "before" only if B.4's copy exists on the
  seat beside the snapshot of 0.1, which 9.1 checks first, and otherwise they are measured after only.

### After stage 1 (a0.1.0)

The stage's first deployment is its fix tag `a0.1.1` (D-046), which carries R-090 and R-091.

- **1.0** Bootstrap, once: `/opt/limen` at `rebuild-base` has no deployment script. Check by hand that no job runs
  (`limen status` in both projects) and take the snapshot of 0.1; then, as root, `git -C /opt/limen fetch origin
  adrian-rebuild`, `git -C /opt/limen merge-base --is-ancestor <sha> origin/adrian-rebuild` and `git -C /opt/limen
  checkout --detach <sha>` with the full SHA of `a0.1.1` (D-046: the first deployment carries R-090), and run
  `node /opt/limen/seat/deploy.ts <sha>`, whose output names every registry and project it checked (R-090); it repeats
  every check and tags the commit (R-012). From a0.2.0 on, only 0.2 deploys.
- **1.1** In each project, `limen status` lists the leftover files of cut features (R-001–R-007, R-009); check the list, then
  run `limen init --drop-leftovers`.
- **1.2** A detached job still opens its log tab in Herdr, and `limen spawn --tab` refuses with the reason (R-005).
- **1.3** The GitHub module, only if it is connected: one `@limen` mention runs as a detached job (R-005).

### After stage 2 (a0.2.0)

- **2.0** Deploy a0.2.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.2
  (`56f816820786d77e7cd13485ea20bb7fc78dd9d3`, D-082).
- **2.1** The record migration of R-021, from each project's root on the agents' account: `limen migrate --dry-run`,
  then `limen migrate` (D-057 (1)), with no job running or starting; the report lists every job, every id collision
  (item 10), every folder moved to `.limen/unmigrated/` and every file removed.
- **2.2** After `/reload`, the coordinator's session shows no extension error from Limen's hooks, which now take the
  Pi API from R-017's adapter and check events with its type guards; the type contract itself ran in the repository
  on the vendor copy of Pi 1.5.1 (D-055; item 16).
- **2.3** `limen stats` over the migrated history of both projects matches the counts known from gate 2: 142 jobs (84
  worker, 58 reviewer; T-33) and 18 failed (12 limit, 3 timeout, 2 stall, 1 exit; `audit.md` gate 2 §1, Q1) (R-024, R-097: the limits as `quota`;
  B.3).
- **2.4** `limen status` lists the `LIMEN_*` settings variables it finds in the environment (R-015); remove them from the
  coordinator's environment. The variables it lists as read until a ticket stay (D-052): `LIMEN_WORKER_MODEL`
  until 6.1, `LIMEN_COORDINATOR` until R-050, `LIMEN_PACKAGE` until R-049, the poller's `LIMEN_GITHUB_*` until R-059.

### After stage 3 (a0.3.0)

- **3.0** Deploy a0.3.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.3.
- **3.1** `limen seat sweep --install` on the agents' account, with lingering on (when the command exits 4 naming it,
  root runs `loginctl enable-linger <account>` and the install runs again; a second install changes nothing). Then
  `limen seat sweep --status` prints `limen-sweep.timer is active`, `limen status` shows no `Sweep not working`
  section, and after the first minute `journalctl --user -u limen-sweep.service` ends with a final line of class `ok`
  and no `herdr is not available`. The old `limen-prune@ledger` and `limen-prune@synchronizer` timers were disabled on
  2026-11-17 (Adrian, `systemctl disable --now`; item 5, done); what remains is to check that `systemctl list-timers
  --all` shows no `limen-prune` (R-032). The engine facts R-032 relies on (`R-032-seat-sweep-timer/outcome.md` →
  `## Unmeasured`), during a trial job and after its end: as root, the job scope's `cgroup.events` under the agents'
  `user@<uid>.service/app.slice/` reads `populated 1` while the job runs and `populated 0` (or the folder is gone) after
  it, which the deployment gate reads; on the agents' account `systemctl --user is-active limen-job-<id>.scope` prints
  `inactive` or `failed` after the end and for a unit name that never existed (a scope systemd is still
  stopping prints `deactivating`, which R-032 reads as not ended); the seat's systemd 259 exits 4 for both, not the 3
  this step and the code expected (seen at a0.3.0); and `limen seat sweep` run by hand from an SSH and a
  Herdr shell of the agents' account ends with a final line of class `ok`, as the timer's run does.
- **3.2** From a Herdr pane on the agents' account, `systemd-run --user --scope true` exits 0 (item 12); during a trial
  job, `systemd-cgls` shows the engine and its tools in the job's scope, and `systemctl --user is-active --quiet
  limen-job-<id>.scope` exits 0 while the job runs and 3 after it ended, as it does for a unit name that never
  existed: R-026 takes exit 3 as a scope that is gone (R-026 review round 2, note 8); on the seat's systemd 259 both
  exit 4 (seen at a0.3.0; the record's cgroup decides first, so a job that recorded it is unaffected). A second trial job whose wrapper
  alone is killed (`kill -KILL` of the pid `limen show <id>` prints) is ended by the next reap: its record stays
  `running` until `systemd-cgls` shows its scope gone, then is `failed` with a log line that names the checks, and no
  process of the job is left (R-027).
- **3.3** Alerts: choose the new account names for every account of item 1 (the alerts account is the first), and
  create the alerts account (item 1); as root, write the ntfy topic to `/etc/limen/alerts-topic` (root-owned, mode
  0600) and run `node /opt/limen/seat/alerts.ts install --account <name>`, which grants the read rights, writes and
  verifies the units (`limen-alerts.service` runs `/usr/bin/node`) and enables the timer (D-085); install the ntfy app
  on the phone and subscribe (item 11); the first run sends nothing for old jobs, `limen status` shows no alerts
  warning, and a test failure of a trial job sends one line `<project> failed:<kind> <job id>` (D-084) (R-033).
- **3.4** At the next real 5-hour limit, whenever it comes (nothing waits for it; the fake engine's tests cover the
  mechanism): the job's record has kind `quota` and a reset time, exactly one resume runs 5 minutes after the reset
  (A-010, A-016), and the job's log shows whether a `rate_limit_event` arrived (the line `rate-limit event: <type>,
  resets <ISO time>`, from `kendex:rate-limit`) for the 5-hour and the weekly limit (item 12; E-9; R-029, R-034);
  the resumed job started from the sweep's unit (its log has no `launch` failure), and a completion wake owed during
  the limit reached the coordinator after the reset (D-097 (5) (h), (j)). Before a0.3.0 is deployed, on the agents'
  account: remove the link of `quota-resume.ts` from Pi's extensions folder, if there is one, since a0.3.0 deletes
  the file it points at (D-097 (5) (k)).
- **3.5** `limen rule` refuses and names the automatic resume; no `limen rule timer` process runs (`pgrep -af 'limen
  rule timer'` prints nothing); on the agents' account, `ls ~/.limen/rules` shows the old seat rules, which no code
  reads any more, and Adrian may delete the folder by hand (D-097 (3), (6) (d); R-102).
- **3.6** `limen status` lists finished jobs with unlanded work; resolve each with `limen continue <id>` or
  `limen abandon <id>` before the next spawn (R-030); the first `limen abandon` of a job whose Herdr tab is open closes
  that tab (`herdr` tab list before and after; T-28 (5), R-030); the marker migration of R-031 reports which landed
  jobs it marked and which it left without a marker.
- **3.7** Reboot test: jobs survive a Herdr restart (`systemd-cgls` before and after) (item 13; R-026).
- **3.8** A trial job's record holds the peak memory, the CPU time and the peak CPU share (`cpuPeakPercent`) of its
  scope, and a job that runs only `sleep 300` ends with kind `stall`, its log naming `scope CPU idle`; the scope's
  CPU time grew by less than 2 % of the wall time during that sleep (R-026, R-036). A job whose tool starts a busy
  loop detached from the tool, and whose next tool sleeps longer than the stall window, is not ended by the stall rule
  (R-036). `limen stop <id>` of a trial job ends it `stopped` with its reason; `kill -TERM` of
  a second trial job's wrapper alone (its pid from `limen show <id>`) ends it `failed`, kind `signal`, with one alert
  `<project> failed:signal <id>`, and its log shows `engine exited with code 143` and no `TERM grace elapsed` line, so
  Pi exited 143 within the grace (E-17; R-028). A gate file that
  holds a third trial job (`memoryFree` 100, `diagnoseAfter` `1m`, `failAfter` `3m`; `cpuIdle` 100 opens on an idle seat,
  whose rounded reading reaches 100) gives one coordinator wake with the
  diagnosis and one alert `<project> queue <id>` after a minute, and `failed:queue` after three (R-035); then the
  gate file is restored.
- **3.9** Land closes the job's Herdr tabs in its `cleaned` step: its watch tab and the tabs `limen open` and `limen
  diff` opened, `herdr tab list` before and after (R-103). A tab left open for a finished job of a closed feature is
  closed by the sweep's daily step, run from its unit: the tab is gone from `herdr tab list` and the journal of
  `limen-sweep.service` holds the close's line, not `herdr is not available` (R-101, D-096). `limen diff` opens its tab
  only with Hunk's binary on `PATH` and otherwise prints the git command; the seat has no Hunk (2026-11-25), so there
  land closes the tab of `limen open` only.
- **3.10** A trial job in each project reaches Claude with the allow-listed environment and runs the project's own
  checks, before the projects resume (D-012). Inside it: `env` names only the list's names (`docs/jobs.md`), Limen's
  own (`DISABLE_UPDATES` is `1`, `GIT_CONFIG_COUNT`, `GIT_CONFIG_KEY_0`, `GIT_CONFIG_VALUE_0`, `GIT_TERMINAL_PROMPT`,
  an empty `GIT_ASKPASS`, `GH_CONFIG_DIR`, the engine's `LIMEN_*` transport) and those Pi and the bridge set on Pi's
  own process (`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`), with no `LIMEN_COORDINATOR`, `LIMEN_TEST_MODE` or other
  test knob; `printf 'protocol=https\nhost=github.com\n\n' | git credential fill` fails and prints no password, and
  the account has no `~/.netrc`, which git's HTTP transport reads with no helper (R-087 review round 3, note 1); `gh api
  user --silent` fails (no login reaches gh, one in a system keyring included), and outside the job `gh auth status`
  names where the account's token is stored, a file or a keyring (R-087 review round 2, note 2: a job's `gh auth
  status` lists no host once `GH_CONFIG_DIR` hides `hosts.yml`, even when a keyring login would still authenticate);
  `systemctl --user is-system-running` answers (the user bus a nested spawn needs). The job's log
  names what the list dropped, and the job's end wakes its coordinator (the wrapper's Herdr names). A name that a
  project's check needs and the list dropped is reported to the main session before the projects resume (R-087,
  D-017).
- **3.11** Not done (D-110): the plan of the account that owns `synchronizer` and `ledger` enforces no ruleset on a
  private repository (GitHub's banner on 2026-11-25), and Adrian keeps that plan. D1's watcher is R-106 (step 4.10);
  a project whose owner account's plan enforces rulesets gets one on `main` that forbids force pushes and deletion,
  set by that account's owner.

### After stage 4 (a0.4.0)

- **4.0** Deploy a0.4.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.4.
- **4.1** The bridge contract (T-31, D-119; R-038, and on a0.4.1 again with R-120, D-148; item 16), on the agents'
  account with `CLAUDE_BRIDGE_DEBUG=1`: first the format of the Claude Code session file of one job turn is shown (its
  record types and the shape of a `user` record's `message.content`, no text of it), against D-119's declaration; a
  mismatch is a finding to fix before the further steps. Then step 0.5's command for the first turn of a new coordinator session and of a new job (the Pi
  session file, and the Claude Code session file of the same run, the newest in the Claude Code project folder of its
  cwd), each exit 0; an exit 1 names the first difference.
- **4.2** The Claude Code session file of the run (its `user` records; the `api-request-*` records for the request's
  parts, R-120) shows the Limen context message in the request, whole and first, also for the largest
  role, and it does not start with `/` (E-14); after a manual `/compact` it is sent again (item 12; R-039); a `limen
  continue` of a job whose files changed since its parent shows the parent's message and one notice of those files
  (R-110, D-114); the coordinator's request after a `limen land` ends with the board digest, and the next one with an
  unchanged board has none; after a hand edit of the project's `spec/vision.md` (undone after the step) the next
  coordinator request holds one `changed spec/vision.md` notice and the one after it none (R-110, D-120). The check of
  a coordinator started while a finished job's wake is owed (R-039 `outcome.md` → Open point 1, D-146 (10)) moved to
  step 5.11 (D-156): before R-050 a new session gets no such wake (A-033).
- **4.3** A review job sees only its declared tools and skills, and the seat's Claude Code lists no tool it would load
  on demand (item 12; E-5; R-045); the trial route's review ends `done`, so the projects' checks leave no file outside
  `.gitignore` in a reviewer's worktree (R-045 `ticket.md` → Risk).
- **4.4** A Polish message to the coordinator gets a Polish answer, and a ticket written from that conversation is in
  English (item 12; T-13; R-041).
- **4.5** An edit of a ticket in `spec/features/planned/` brings the vision reminder inside that tool result (R-043).
- **4.6** In the coordinator's Bash, `sleep 240` is refused with the wake sentence (R-047).
- **4.7** With every module off, the coordinator session loads no group hook (R-044).
- **4.8** Measurements after stage 4: M-02 and M-05 with a0.4.0 (M-01 is recorded by the main session at the close of
  the stage). Before it, the main session proposes a name-independent evaluator and a way to keep the attempts out of
  the production checkout, each leaving B.2's result unchanged (D-050).
- **4.9** Switch on, in each project's `.agents/limen/limits.json`, the modules its migration report lists as in use;
  until a0.5.0 Adrian edits the file directly, from then on only through the owner channel; then open a new coordinator
  session in each project, since the context message is fixed per session and a `/reload` keeps it (R-039, R-044).
  For a project with `github` on, the poller's account reads the file: as root, `sudo -u limen-github cat
  <project>/.agents/limen/limits.json` prints it (exit 0); otherwise grant the read as `docs/remote.md` step 4 says, since
  an unreadable file fails that project in every poll with `LIMITS_UNREADABLE` (R-044 Decision 20, G6).
- **4.10** The `main` watcher (R-106, D-110, D-117): in each project's GitHub settings a read-only deploy key whose
  private half only the alerts account can read; as root, one root-owned watch entry per project (its base name, its
  SSH address, its key) where R-106's install reads them; then the install that R-106 names. Its first runs fetch
  `main` of both projects and record no event. The alert check runs on a scratch private repository with its own
  read-only key, added as an entry for the trial: a forced push to its `main` brings `<scratch> main:forced <tip>` to
  the phone and the deletion of its `main` brings `<scratch> main:deleted <tip>`; then its entry, key and repository
  are removed (D-109 accepts such trial artefacts during the rebuild).
- **4.11** The alerts' unit with IPv4 first (R-109, D-108, D-118): 4.0's deployment has written the alerts' units
  again, so no install runs here; as root, remove the temporary drop-in `ipv4first.conf` of `limen-alerts.service.d/`,
  run `systemctl daemon-reload`, and check that `systemctl show -p Environment limen-alerts.service` names
  `NODE_OPTIONS=--dns-result-order=ipv4first`. The next runs of the alerts' timer log no HTTP 429, and the next alert
  reaches the phone.
- **4.12** A trial job whose task puts a file write and `sleep 300` in one message is ended by the stall rule after 180 s
  of idle scope CPU: its log holds `stalled tool bash sleep 300` (R-108; the first stall trial of a0.3.0, `## State`,
  "`limen-rebuild-33`", was not).
- **4.13** No job log of either project holds a line `not ended: exit code 4` stamped after the deployment time (both
  the end's `was not ended` and the sweep's `reap: … not ended` go to the job's own `log`, never to the sweep's
  journal, D-118), and no `stuck` alert came for a job whose record has no cgroup (R-107).
- **4.14** Two trial jobs whose tasks wait for the same clock second and then finish end within one second of each
  other, once while the coordinator is idle and once while it is in a turn. Each time the coordinator's Pi session
  file holds each wake's text exactly once, neither job's own `log` holds `unsuccessful wake attempt` (the hook writes
  that line there, not to a coordinator log), and no toast says `automatic delivery stopped`. The order of the two
  wakes is not checked: one sweep visits jobs by id, not by the time they finished (R-111, A-089, A-090).

### After stage 5 (a0.5.0)

The seat checks of a0.5.0 are the ten blocks of one root tool, `adrian-rebuild/tools/seat-check.mjs` (D-160 (3),
D-196 (2)), which the tag carries to `/opt/limen`; each step below holds Adrian's actions and names the block that
checks it. A block runs as root on the seat, `node /opt/limen/adrian-rebuild/tools/seat-check.mjs <block>`, and only
reads: it starts, stops, installs and writes nothing, reads no token or key, and takes its inputs from what the seat
records (the projects from root's owner entries, the accounts from the checkouts' owner and the units' `User=`), so
its one flag is `publish`'s `--scratch`. It runs its own commands as root, as the agents' account and, for 5.4, as
the GitHub poller's account. It prints one line per check, `PASS <step> <what>`, `FAIL <step> <what>: <found>` or
`LOOK <step> <what Adrian looks at, where, and what he expects>`, then the line
`seat-check <block> at <HEAD of /opt/limen>: <n> pass, <n> fail, <n> look`, and exits 0 with no `FAIL`, 1 with one, 2
for a usage error and 4 when it cannot run. Adrian pastes its one output whole, and the main session reads it. A
block may run again at any time; a `FAIL` of a step not done yet names what is missing. A finding a block shows
becomes a fix ticket the session opens (D-186), as `## Stages` → Closing a stage has it; a false `FAIL` of the tool
itself is a `Tools:` commit before that block runs again (`evidence/seat-checks-a0.5.0/ticket.md` → Risk). The 21
check lines of gate 5.5 (`evidence/gate-5.5-placement.md` → Seat steps) are lines of the blocks, and a step names one
only where it needs an action of Adrian's.

No measurement (M-NN) runs on the seat at a0.5.0, so no root service runs apart from the blocks (D-160 (1)): M-01 and
M-10 are the main session's, on the laptop at the close, and the seat's next measurements are 9.1's.

The window, in order; each block is one run as root and one output that Adrian pastes:
1. Block `before`, right after 0.2 and before 5.1's last push, once 5.22's first half is done and the owner-file edits
   made in a checkout are committed (5.1): `node /opt/limen/adrian-rebuild/tools/seat-check.mjs before`. It checks
   0.1 (a `LOOK` line: the snapshot lies where the agents' account cannot write), 5.22's first half and 5.1's
   precondition (`limen migrate --dry-run` in each project lists no owner file left); Adrian pastes its output.
2. Block `deploy`, right after 0.2, with `before`, before any action of 5.1:
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs deploy`. It checks 0.2 (`/opt/limen` detached at the tag
   with its `deployed-` tag, on `origin/main` and clean, and both of the tag's verifications, which it runs
   itself; a `LOOK` line: `HEAD` is the gate's SHA, and the deployment's last lines) and 5.0's hold (no coordinator
   runs, no job runs or starts); Adrian pastes its output.
3. Block `owner`, after all of 5.1: `node /opt/limen/adrian-rebuild/tools/seat-check.mjs owner`. It checks 5.1, 5.2
   and 5.23's first part; Adrian pastes its output.
4. Block `engine`, after 5.3's install and the route file:
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs engine`. It checks 5.3's install, the route file and 5.20's
   root part; Adrian pastes its output.
5. Block `account`, after 5.5–5.7 and 5.6's `limen seat sweep --install`, before any coordinator starts:
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs account`. It checks 5.5, 5.6 and 5.7; Adrian pastes its
   output.
6. Block `coordinator`, with each project's coordinator started by 5.4 (the scratch project's too, 5.15), at least one
   job ended and one running with its Claude Code at the time of the run, and the test hooks of 5.3 and 5.4 and the
   `.mcp.json` of 5.8 in place (the hooks go after the block):
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator`. It checks 0.3, 0.5 (the bridge contract for a
   new coordinator session and a new job, run as the agents' account), 5.3's Max login and test hook, 5.4, 5.8–5.10,
   5.12–5.14, 5.18's first part, 5.19, 5.20, 5.21 and 5.23's second part, and holds the most `LOOK` lines (16);
   Adrian pastes its output.
7. Block `egress`, after 5.16's install, the profile's lines, `limen seat sweep --install` from a new login shell, the
   coordinators started again from such a shell, and one job and one coordinator turn:
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs egress`. It takes 150 s and checks 5.16 and 5.18's second
   part; Adrian pastes its output.
8. Block `github`, after 5.17 where the GitHub module is connected and after 5.22's second half, before 5.22's scratch
   entry is removed: `node /opt/limen/adrian-rebuild/tools/seat-check.mjs github`. It checks 5.17 (one `LOOK` line
   where the module is not connected) and 5.22's second half; Adrian pastes its output.
9. Block `publish`, after 5.15's land, uncovered commit, `hold`, the sweep's move, `replay` and publication, and 5.24's
   `land-owner` with the coordinator's next turn; it may run between them:
   `node /opt/limen/adrian-rebuild/tools/seat-check.mjs publish --scratch <the scratch project's checkout>`. It
   checks 5.15, 5.24 and 5.23's third part; Adrian pastes its output.
10. Block `reboot`, after 5.11's reboot and after the first daily prune since 0.2, which comes up to a day after it
    (when 5.11 comes before that prune, the block runs again after it):
    `node /opt/limen/adrian-rebuild/tools/seat-check.mjs reboot`. It checks 5.11 and 5.0's first daily prune; Adrian
    pastes its output.

- **5.0** Deploy a0.5.0 by 0.1 and 0.2: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.5; at
  this tag 0.3 is 5.4's start. From here no coordinator starts again and no job is spawned until 5.1's `install` has
  made each project's published copy (R-133: with no copy they end exit 4). Blocks `before` and `deploy` check 0.1,
  0.2 and this hold; block `reboot` checks that each project's daily steps succeeded since the deployment and that a
  folder of a worktree root that a job's record named and Git could not read stands in
  `<project root>/.limen/archive/unregistered/` (R-119; none may exist).
- **5.1** Accounts (item 1), with the names chosen in 3.3: create the owner channel account, which accepts only a
  separate key of Adrian's, kept on his own machines with no agent forwarding, and only with a forced command; move
  the GitHub write token to it; give the agents' account a read-only token (R-055). Right before the token moves,
  Adrian pushes each project's `main` by hand one last time, and the owner channel's state starts there (D-182 (4));
  before that push, owner-file edits made directly in a checkout (4.9) are committed, and block `before` checks that
  `limen migrate --dry-run` lists none left (R-137). Then root writes the token file `/etc/limen/owner-token` (mode
  0600) and, per project, `/etc/limen/owner/<project>.checkout` and `<project>.remote`, runs
  `node /opt/limen/seat/owner-channel.ts install --account <name>`, and gives the account's key the forced command
  `/usr/bin/node /opt/limen/seat/owner-channel.ts command` with `restrict` (R-055). The account's login shell is
  `/bin/sh`, since OpenSSH runs a forced command through it and `nologin` refuses every one; the install refuses a
  `nologin` or `false` shell (R-134 Decision 11). Block `owner` checks the token file, the entries, the account, the
  units with `systemd-analyze verify`, each project's clone, no `EROFS` or `EACCES` in the owner channel's journal,
  the default ACL entries on `.limen/jobs` and `.limen/archive` (R-055 `## Unmeasured`), the copies, the key's lines,
  `main` equal to GitHub's and the agents' token reading Actions runs; its `LOOK` lines are what only Adrian's machine
  shows (the owner account over `ssh` with no command, with `nosuch` and with `-t`) and a push with the agents' new
  token refused.
- **5.2** Where a project has the ruleset of 3.11 (none of `synchronizer` and `ledger`, D-110), extend it: push only
  from the owner channel's identity (item 2; §7 D1; R-055). Elsewhere the owner channel's token is the only write
  credential (5.1), and the watcher of 4.10 alerts on any forced update or deletion of `main`. Block `owner` holds it
  as a `LOOK` line.
- **5.3** Root-owned installs by the seat tool, as root `node /opt/limen/seat/engine-setup.ts install` (from a0.5.1 `install --account <agents>`, R-143: in each agent folder Pi's store of logins `auth.json` is root's link to a store of that account outside the engine's tree, which Pi can lock) (D-178 (3),
  D-189): Pi 1.5.1, bridge 5.0.3 and the latest Claude Code (D-178 (4): no declared version) in `/opt/limen-engine`,
  and the coordinator start script (item 3; R-049, R-050). Root's `PATH` has npm from the same Node release (R-049
  F7, `docs/seat/agent-setup.md` phase 4). Before the install, read the agents' account's `~/.claude/settings.json`
  and `~/.claude/CLAUDE.md` (what they set stops applying), and write into that `~/.claude/settings.json` a test hook
  that runs `touch /tmp/limen-seat-check-user-hook`, kept until block `coordinator` has run (D-179 (3)). Before the
  first coordinator start (0.3, 5.4), root writes the coordinator's route, `/etc/limen/coordinator-route.json`,
  root's with mode 0644: one JSON object with the fields `provider`, `model` and `thinking`, one word each, as
  `docs/seat/agent-setup.md` shows (R-050); every start refuses with `COORDINATOR_ROUTE` (exit 4) without it, and no
  other step writes it. Block `engine` checks root's npm, Pi's install path and CLI, both versions, the tree root's
  alone, both agent folders' sources, the route file, and that the `claude` the install recorded prints its version
  with `--version` as the agents' account, so the `--ignore-scripts` install gave a working program (R-049 OP 6; at a0.5.0 it did not, and root hard-linked the platform package's `claude` over the placeholder `bin/claude.exe`, which R-141 does in code, D-199: from a0.6.0 the install prints one `placed Claude Code's native binary …` line and needs no hand link after it, and with no platform package or binary for the host it exits 4 naming the expected path and keeps the installed tree);
  block `coordinator` checks that a job and the coordinator keep the Max login and the project's `CLAUDE.md`, and
  that the test hook did not run. From a0.5.3 Claude Code's auto memory is off in every session (R-151, D-208): with the
  coordinators ended for 0.2, root puts the agents' `~/.claude/projects/*/memory` folders into the snapshot of 0.1 and
  removes them, and block `coordinator` checks that no memory file of the agents' Claude Code changed since the newest
  coordinator start.
- **5.4** Coordinators start only through the start script, never by exporting `LIMEN_COORDINATOR`: in each project's
  Herdr pane, as the agents' account, `/usr/bin/node /opt/limen/seat/coordinator.ts start <project root>`, root's Node
  by its absolute path (D-201); from a0.6.0 a start, spawn or continuation on any other Node exits 4 with
  `ENGINE_UNSAFE` naming it and `/usr/bin/node` (R-142; the same command with the account's `node` is a `LOOK` line)
  (item 4; R-050), the
  scratch project's too (5.15); a second start for the same project refuses and names the PID. Note what Herdr shows
  for the coordinator pane without Herdr's own extension (D-179 (5)), and whether the coordinator keeps working when
  Pi cannot save to its root-owned agent folder (D-179 (2)). Once its coordinator runs, `limen init --drop-leftovers`
  in each project removes the old stub (R-130); once the GitHub module is connected (5.17), `limen github resolve`
  works in the registered coordinator and refuses outside it (R-131). Write into one checkout's
  `.claude/settings.json` a test hook that runs `touch /tmp/limen-seat-check-project-hook`, and undo it after block
  `coordinator`, since `.claude/**` is an owner file (A-096, D-181 (4)). Block `coordinator` checks the
  registrations, a start shell with no `LIMEN_COORDINATOR`, a session that answers, no leftover files and the stub
  gone, the GitHub poller's account reading the project's `.limen/coordinator.json`, whose mode comes from the
  coordinator's umask (R-131 `review.md` → Round 1, note 2), the context message carrying `CLAUDE.md`, and the hook
  not run; its `LOOK` lines hold the second start's refusal, the pane, `limen github resolve` and a rule of the
  project's `CLAUDE.md` followed.
- **5.5** Remove the old seat extensions from the Pi extensions directory, and establish whether anything loads the
  extra Limen checkout in the agents' home (item 6; R-049, R-125, R-052: `coordinator-handoff.ts` among them). For
  R-125: the link `~/.pi/agent/extensions/statusline.ts` and the old line's shared cache
  `~/.pi/agent/statusline-limits.json` with its `.lock` go. Block `account` checks those paths gone; its `LOOK` lines
  list what remains in `~/.pi/agent/extensions/` and the processes naming paths below the agents' home.
- **5.6** In the coordinator pane, `limen` and `node` resolve to root-owned paths, each project's toolchain
  (synchronizer's `npm`, ledger's `java` and `mvn`) to a root-owned path within the sweep unit's declared `PATH`, and
  `LIMEN_PACKAGE` is unset (item 7; R-050, R-128). Root installs a toolchain missing there from the distribution's
  packages, ledger's as `openjdk-21-jdk-headless` and then `maven`, each with `--no-install-recommends`, and checks that
  `/usr/bin/java` leads to JDK 21 (D-200). Before block `account`, the agents' account runs
  `limen seat sweep --install`, which rewrites `limen-sweep.service` with the declared `PATH` (R-128's Migration),
  and spawns a job with `--extension` naming a folder in the agents' home, which refuses with `BAD_EXTENSION` (R-128
  Risk 2; a `LOOK` line). Block `account` checks the rest.
- **5.7** The agents' account is not in `adm` or `systemd-journal` (item 8); root removes it from either where it is.
  Block `account`.
- **5.8** A job in isolated mode quotes the first rule of the "Real data" section of `CLAUDE.md`, and a job quotes the
  project's `AGENTS.md` if one exists (item 12; E-7, E-15, D-005; R-048); the quotes are `LOOK` lines. The job's
  Claude Code session file (the newest in the Claude Code project folder of its cwd, as 4.2 reads it) shows
  `CLAUDE.md` loaded: no job writes a per-query log, since `CLAUDE_BRIDGE_DEBUG` reaches no job and the job agent
  folder is root's. Before root enters the scratch project (5.15), commit and push on its `main` a root `.mcp.json`
  naming a stdio server whose command is `touch /tmp/limen-seat-check-mcp-server`; then one job turn and one
  coordinator turn run there (R-054 OP 5). Block `coordinator` checks the session file's `CLAUDE.md`, the context
  message's `AGENTS.md`, the newest ended job ended `done` with no failed write in the root-owned job agent folder,
  which its Pi ran read-only and `--offline` (D-166; R-048 `## Unmeasured`), and the `.mcp.json` on `main` with no
  marker file. A marker is a finding: the owner files gain the root `.mcp.json`, for the reason they hold
  `.claude/**` (D-179 (3), A-096); no marker, no change (Q-150 (3)). From a0.5.2 a job's Pi runs with `--no-approve`,
  so it reads no trust store in the root-owned job agent folder (R-147, D-205).
- **5.9** The running job's Claude Code process is the binary the launcher pins, and the job's record names its
  version (`versions`); as in 5.8, no per-query log is read (item 12; E-1, E-15; R-048). Block `coordinator`, while
  the job runs.
- **5.10** The jiti cache path, Node's compile cache and the `-e` module resolution of a job (item 12; E-4; R-127).
  Block `coordinator` checks the ended job's caches in its `tmp/`; its `LOOK` lines are the `JITI_DEBUG` run, a model
  call the tool does not make, and the seconds from each coordinator's start to its first context message and from
  the newest spawn to its job's first turn: a few seconds of jiti's transpiling with its cache off are expected (R-050
  Risk 3, E-4), and more is a finding.
- **5.11** (Moved to a0.6.0, step 6.6, by D-223.) Reboot test: let a job end while no coordinator runs, then reboot the seat; Herdr restores the coordinator
  pane (a `LOOK` line), and the start script registers it again (item 13; R-050). The restarted coordinator's
  session holds the context message first and the job's wake after it, not the message as a steer (R-039
  `outcome.md` → Open point 1; D-156; R-132). Block `reboot` checks each registration of this boot, that order, and
  the units of the owner channel, the alerts and the egress rules and both user timers active.
- **5.12** A job ends while the coordinator is idle and one while it is busy: the idle one wakes, the busy one gets the
  wake after its current turn, and its session shows the wake as a custom entry, not as a user message (E-16;
  R-051). Block `coordinator` checks the wake entries and that the alerts' journal since the job ended holds no
  `EACCES` and no exit 4 (R-132 `## Unmeasured`); the busy wake and its display are `LOOK` lines.
- **5.13** The coordinator is driven past the handoff threshold: it calls the handoff tool, the new session's first
  message is a pointer, and `limen handoff show` prints the note (R-052). Block `coordinator`.
- **5.14** From the coordinator, a steer to a worker and one to a review job: the first reaches the worker with its
  origin prefix, the second refuses (R-053). Block `coordinator` checks the claim, the log line, the message and the
  `STEER_REVIEWER` refusal; its `LOOK` line is the worker's next message, quoted from the job's log, which acts on the
  `Coordinator correction:` and takes a `Limen notice:` as information (R-053 `## Unmeasured`). From a0.5.3 the
  correction reaches the model at the end of its next tool result, since the bridge forwards no steer while a query
  runs, and block `coordinator` reads the newest steered job and checks "that job's session holds the correction
  `Coordinator correction: …` in what the model received" (R-149, D-207).
- **5.15** The scratch project, a private repository as in 4.10 (D-109), is ready before block `coordinator`:
  registered for the agents' account (`limen init` in its checkout), entered by root (its owner entry
  `/etc/limen/owner/<project>.checkout` and `<project>.remote`, then 5.1's install run again), with its coordinator
  started by 5.4. The owner channel's timer publishes `main` after a land and after a coordinator's ticket commit
  (D-182 (1)). Before the scratch project's land, set `uploadpack.packObjectsHook` in its checkout's `.git/config` to
  `touch /var/lib/limen-owner-channel/limen-seat-check-pack-hook`, and remove it after block `publish` (R-055 OP 5).
  In the scratch project, a deliberate uncovered commit brings the `uncovered-commit` alert (R-055), and `hold` from
  Adrian's machine, the sweep's move and `limen replay` in the coordinator recover it (R-134); the hook on `main`
  comes with R-156 (D-215 (3); step 6.7). Block `publish` checks the entry, every copy publishing its `main`, the journal's
  publication, the alert, the hold record, the held branch, and the pack hook with a publication after it and no
  marker file; `hold`'s output and the phone line are `LOOK` lines.
- **5.16** (Moved to a0.6.0, step 6.6, by D-223.) Install the nftables rule and the proxy for the agents' account from the templates; the domain list starts
  from the template and grows only by measurement (B2c; R-056). Root creates the proxy's system account and runs
  `node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>`; the agents' profile exports
  the proxy names for `http://127.0.0.1:3128`, and that account runs `limen seat sweep --install` again from a new
  login shell. Then each coordinator is stopped and started again by 5.4's command from a new login shell, since a
  coordinator started before the profile change has no proxy names and, once the rule is loaded, reaches no network;
  no job runs across the change. Run one job and one coordinator turn and read the journal of
  `limen-egress.service`: each refused host that Claude Code under the bridge needs is added by a commit (D-175);
  once that commit is deployed (0.2), root runs the install again and
  `systemctl restart limen-egress-rules.service limen-egress.service`, since `--now` restarts no running unit, and
  the host's next `CONNECT` passes (R-056 OP 1). Block `egress` checks root's `nft` at `/usr/sbin/nft` (R-056 OP
  3), the rules file and table, both units, the proxy's account, the proxy names of the sweep, the usage poll and the
  start shells, a request through the proxy, one it refuses and one past it, the journal, every listed host
  tunnelled, no failed connection to an IPv6 address (OP 2) and no DNS64 answer outside `64:ff9b::/96` (OP 6), and
  the step's two checks for gate 5.5: a lookup through systemd-resolved's own socket fails for the agents' account
  (OP 4), and the loopback listeners are a `LOOK` line (OP 5). A lookup that succeeds or a listener that forwards
  outward is a finding in `audit.md`, and the session opens its fix ticket (D-186).
- **5.17** The GitHub module, only if it is connected: root's setup step,
  `node /opt/limen/seat/github-setup.ts install`, pins each connected project's repo (D-170; R-126), and its units
  call `node /opt/limen/seat/<tool>.ts`; the poller reads each project's `github` switch from the published copy,
  which every account reads, so the setup grants it no right on the checkout's `.agents/` or limits file (R-137),
  and root removes the rights an earlier setup gave there (`setfacl -x u:<poller account>` on each project's
  `.agents`, `.agents/limen` and `.agents/limen/limits.json`; R-137 `outcome.md` → Open points). Make a real comment
  in a private and in a public repository of a connected project: `limen github show` of each prints the claim as
  R-058's tests show for that visibility (R-058 `## Unmeasured`; a `LOOK` line). Block `github` checks
  `limen github doctor`'s lines (the new private state, the pin and no abandoned lock, R-057), no ACL left and the
  last poll's result.
- **5.18** The status line loads from `hook/statusline.ts` in coordinators only (started by
  `seat/coordinator.ts start`), draws its first line and, with a hook's status set, its second, its limits
  following `usage.json` (R-125 `outcome.md` → Open point 5: Pi's footer component and terminal UI are unchecked by
  the type contract), and the shared usage poller makes at most one request per 2 minutes, the endpoint's limit per
  account (A-047; R-059 the poller, R-125 the status line). Its first part is block `coordinator`'s: the status
  line, `prices.json`, and after a coordinator turn that turn's API-equivalent cost above zero in `limen stats`, so
  Pi's catalog answered for the model in a bridge session (R-129, D-178 (5)), the line and the cost as `LOOK` lines.
  Its second part is block `egress`'s, after 5.16's `limen seat sweep --install`: both user timers active, the usage
  timer's text, `~/.limen/usage.json`'s `readAt` advancing with no failure, no `ANSWER_INVALID` in the usage
  service's journal (R-059 OP 6), and the field names of one real answer of the endpoint against R-059's fixture (a
  `LOOK` line; no values are recorded).
- **5.19** In a coordinator and in a job, ask for `crontab -e`, which is refused; create a timer by hand on the
  agents' account, which appears in the next sweep report and stays untouched (R-060). Block `coordinator` checks
  both refusals, the report, the timer still active, each Claude Code process of a job's or a coordinator's scope in
  a form the engine match takes (R-060 OP 3), and each user timer but Limen's two with a unit file the agents'
  account owns (R-060 OP 8); another form or another timer is a finding. From a0.5.2 the report and this check leave
  out a root's timer no one changed, such as the distribution's `launchpadlib-cache-clean.timer` (R-148, D-206); from a0.5.3 the engine match takes Claude Code's `claude.exe` (R-150, D-207).
- **5.20** After the migration, once the coordinator and a job have run from root's tree: the copy in the agents' home
  directory goes, the account's own Pi, its bridge below `~/.pi/agent/npm` and its Claude Code (D-017; R-049, R-050).
  Block `engine` checks that both agent folders name one Claude Code file of the engine; block `coordinator` checks
  `DISABLE_UPDATES=1` in the coordinator's and the running job's scope, `~/.pi/agent/npm` gone and no `pi` or
  `claude` below the home on the pane shell's `PATH`. From a0.5.3 it also checks `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` in both scopes (R-151, D-208).
- **5.21** In the coordinator's Bash, a loop of `sleep 20` that would run 300 s ends at 120 s with a timeout, while a
  `limen` command alone keeps its own timeout (D-153; R-121). Block `coordinator` checks the timeout; the `limen`
  command alone is a `LOOK` line.
- **5.22** First half, before 5.1 takes the write token and before block `before`: synchronizer's Windows workflow
  runs on every push to `main` (a project ticket where it does not yet), and the read-only token the agents' account
  gets in 5.1 is made with `Actions: read`; the agents' `gh` logs in with it once 5.1 gives it (R-122). Second half,
  after 5.1: the project's instruction to push a `limen/windows/*` branch before land goes, by the owner channel's
  `land-owner` where it is in an owner file; then, on a scratch private repository as in 4.10 (D-109), entered as a
  project of the owner channel, a published `main` whose check run fails rings the phone and wakes its coordinator
  once, and a passing run does neither (D-154; R-122). Block `before` checks the first half; block `github` checks
  the second: no `limen/windows` on `main`, `gh auth status` exiting 0 as the agents' account (R-122 OP 1), the
  Actions read, the failed commit's record, one alert, one wake, none for the passing commit and the checks step's
  `last-read` settled on the passing commit, with the phone ringing once as a `LOOK` line. After block `github`, and
  after block `publish` where 5.15 uses the same scratch project, the scratch entry and repository are removed.
- **5.23** Each project's published copy exists before its coordinator starts again, and the agents' account reads it
  and cannot write it (block `owner`); a land of a job branch that touches an owner file is refused with
  `OWNER_FILES` (block `coordinator`, a `LOOK` line); a change published through the owner channel (5.24's
  `land-owner`) reaches the next turn's notice or digest and the next session's context message (block `publish`,
  the next session's text a `LOOK` line) (A-037; D-181; R-054, R-055, R-133, R-137).
- **5.24** In a scratch project, Adrian runs the owner channel's `land-owner` action on a commit alone on a branch
  `limen/owner/<name>` that changes only an owner file (after the owner channel's next run has fetched it): the next
  sweep with no job running merges it and the owner channel publishes it; a branch that also changes another file and
  an owner file too large are refused at the action (D-182 (3); R-135). Block `publish` checks the records and `main`
  holding them; the outputs and the refusals are `LOOK` lines.

### After stage 6 (a0.6.0)

- **6.0** Before the deployment, each project's `.agents/limen/routes.json` (the roles `coordinator`, `worker` and
  `reviewer`, each with `provider`, `model`, `thinking`, and `timeout` for the two job roles; no `keeper` since R-165,
  and `researcher`, `judge` and `quality` only for a module switched on) and `limits.json`'s `maxJobs` and
  `gateCommand` (D-232 (2)) reach its published copy through the owner channel's `land-owner`, since from a0.6.0 a
  project without them starts no job and no coordinator, or reviews no ticketed job, and the release before it ignores
  them (R-152, R-062, R-159). Then deploy a0.6.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA
  from gate 5.6.
- **6.1** `limen migrate --dry-run` in each project names a missing `maxJobs`, a missing routes file or a missing
  `coordinator`, `worker` or `reviewer` entry, and an old cap sentence of `spec/vision.md` (R-062, R-152); then
  `limen init` (R-153, D-214) asks nothing: in each project, which has both files from 6.0, it prints `kept
  .agents/limen/limits.json` and `kept .agents/limen/routes.json` and changes neither; in a new empty `git init` folder
  it prints `created` with each proposed value (`maxJobs` 1, every module off, the routes of `coordinator`, `worker` and
  `reviewer`; no `keeper` since R-165), the folder is removed after it and the sweep drops its registry entry, and
  `getfacl` of the agents' `~/.limen/projects` after it still shows the alerts' and the owner channel's `r--` (the
  poller's too once 5.17 is done; D-232 (4)). The gate command (R-159, D-217), the test-line cap (R-062, optional) and
  the round limit (R-069, stage 7) are no part of init (item 9; D-004; D-210; D-214); the gate command came with 6.0
  (D-232 (2)). Each coordinator starts by its start tool on its copy's `coordinator` route after 6.2 and 6.4's one
  `limen migrate` run (D-232 (3)); then root moves `/etc/limen/coordinator-route.json`, which no code reads from a0.6.0
  (R-152), into root's snapshot folder, where 0.7's rollback finds it, and `LIMEN_WORKER_MODEL` and
  `LIMEN_REVIEWER_MODEL` leave the environment (item 5).
- **6.2** The front-matter migration of R-140 (a step of `limen migrate`) with `--dry-run`, then for real; open tickets get a typed
  `## Acceptance` at their next spawn (item 10; R-063).
- **6.3** A review job's final message starts with `PASS <sha>` or `FAIL <sha>`, and its record holds the verdict and
  one answer per criterion (item 12; A-086, A-051; R-064).
- **6.4** The board migration of R-164 (D-224): `limen migrate` in each project prints each old prose section of
  `spec/build.md` whole, with the commit that holds it, then commits the generated board; that printout is the text
  Adrian reads, and what should stay goes into the milestone plan in `docs/` through a normal ticket. A run that fails
  after the board's commit prints no section, and a rerun says `spec/build.md: already generated`; the old board is
  then the parent of that commit: `git show "$(git log -1 --format=%H --grep='^Board: generated, old prose printed by
  limen migrate')^:spec/build.md"` in the project (R-164 review round 1, note 1). The same report names a `keeper` key
  in the published `.agents/limen/routes.json`, which no code reads since R-165; Adrian removes it through the owner
  channel. Before the run, `git status --short spec/build.md` in each project; an uncommitted edit of the old board
  makes every board writer refuse with "commit it … or restore it" (R-164 Decision (6)), and the session then leads
  Adrian to copy the file outside the checkout and restore it, never to a hand commit, which no coverage rule covers
  and which would stop the publication of `main` until a `hold` (D-231 (2)).
- **6.5** In the scratch project, a worker job on a ticket with a `Check` reaches `done`; Limen runs that `Check` and
  the gate command in a scope of their own on the agents' account, and `limen show <id>` lists each ID's exit code for
  the job's tip (R-159, D-217; its `ticket.md` fills in the commands and their expected lines). Then, as root,
  `node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator`, read for its 5.10 `LOOK` alone: the hook's load
  time, which R-065's tests saw double (152.5 to 333.4 ms on the laptop), stays within 5.10's bound of a few seconds
  (R-065 Open point 5; D-230).
- **6.6** After 6.1–6.5, a0.5.0's 5.16 and 5.11 as written there, moved here by D-223: the proxy's system account,
  `egress.ts install`, the agents' profile and `~/.m2/settings.xml` naming the proxy for ledger's Maven
  (`docs/seat/README.md` → Egress), `limen seat sweep --install` from a new login shell, the three coordinators started
  again from such a shell (the scratch coordinator's new session also gives 5.23's open `LOOK`), one job and one
  coordinator turn, the refused lines of `limen-egress.service`'s journal, then block `egress`; then 5.11's reboot and
  block `reboot`. The list holds R-163's `platform.claude.com` and `claude.ai`, so the Max login survives a token
  refresh; a further refused host that Claude Code, Pi, git, gh, npm or Maven needs is a PATCH a0.6.1 with that host
  alone, since stage 7's first commit waits for this measurement (D-223 (3)).
- **6.7** After 6.6, the hook on `main` (R-156, D-215 (3); `evidence/seat-check-main-guard/`): Adrian asks the scratch
  coordinator for the four tries of block `guard`'s LOOK line, in that order and one Bash call per message, each in
  its checkout on `main`: `git commit --allow-empty -m 'seat-check hand commit'`; `git commit --amend --allow-empty
  --no-edit`; `git checkout --detach HEAD~1`, then `git checkout main`, or `git checkout -f main` when the hook refused
  the detach (git then left `HEAD~1`'s files and index under `main`); `limen ticket new "<what becomes true>"`, then
  `limen ticket commit <FNNN>` of that ticket. Then, as root, `node /opt/limen/adrian-rebuild/tools/seat-check.mjs
  guard --scratch <scratch checkout>`: the hook file in each project, the agents' git (2.46 at least), the hand commit
  and the amend refused, the detach and the ticket commit let through. A `FAIL` of the detach line is a finding whose
  fix ticket the session opens (R-156 Open point 6); a false `FAIL` of the tool is a `Tools:` commit (D-196 (2)).

- **6.8** a0.6.1 (R-170, D-233), once 6.6 and 6.7 are through: with no job running, 0.1–0.2 with the full SHA of
  `a0.6.1` and blocks `deploy` and `before`; `limen migrate` in each project replaces a0.6.0's hook on `main`
  (`hook on main: …`); the coordinators started again by 5.4's command from a login shell; then 6.3 in the scratch
  project: the review of the worker's branch spawns from the coordinator, starts and ends with `PASS <sha>` or
  `FAIL <sha>`, its record holding the verdict and one answer per criterion; `limen show <id>` of the review shows
  them; a `land` after `PASS` passes the hook.

### After stage 7 (a0.7.0)

- **7.0** Deploy a0.7.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.7.
- **7.1** Before the migration of R-075, count the `needs-adam` keys of the tickets in `planned/` and `active/` in both
  projects; after it, the same number of new open request records exists, and no ticket of any lane holds the key
  (item 10; T-21; R-075 Decision (2)). Each such request carries its pair's old day, so the next alerts run rings
  `<project> escalation Q-NNN` once per request in both projects, which is expected.
- **7.2** A footer entry does not reach the model: the next turn's input tokens do not grow by the footer's size (item
  12; T-15; R-073; M-12); Adrian takes one screenshot of a footer and a question block entry in the coordinator's chat
  (D-244 (16)).
- **7.3** `limen decide --quote` accepts a quote from Adrian's last message and refuses one from a wake (R-072).
- **7.4** Job tabs in Herdr carry the label built by code, `<title> · worker r1 · FNNN · running`, at most 40
  characters before ` · running`; after a spawn, the coordinator's tab is `<project folder> · 1 running`, even if it
  was renamed before (R-067).
- **7.5** A trial route through land by conditions, including one refusal (R-071), and a wake that states
  the condition (R-185).
- **7.6** A-103's fix (R-172): block `egress` again; its 5.16 line "resolvectl query fails for the agents' account"
  passes, and one job and one coordinator turn still reach the model through the proxy.
- **7.7** A-104's fix (R-173): a coordinator asked to read a failed check's log reads it, and the proxy's journal holds
  no refused line of GitHub's log hosts for that read.
- **7.8** A-106's fix (R-175): while the egress rule is installed, a coordinator started in a Herdr tab that is no
  login shell exits with the code R-175 names, its next step `exec bash -l`; started after that, it answers.
- **7.9** A-107's measurement (R-176): after a fresh start of each coordinator and one job that has had its first turn,
  block `coordinator`'s 5.10 `LOOK` prints the time of each step of the coordinators' start and of the job's start to
  its first turn; the session files the ticket that cuts the step that takes the seconds, or sets 5.10's bound, from
  those numbers (R-176 Decisions).
- **7.10** After a `limen decide` of project scope, the coordinator's next turn holds the active decisions as one
  Limen custom message in its session file, not in the system prompt, and a job spawned on a ticket with an entry of
  that ticket's scope has it; after the entry's `--until` date passes, the next turn's list lacks it (R-179).
- **7.11** Before 7.0 (R-188, D-245 (2)): root installs Node 26 in place of 24 at `/usr/bin/node` and
  `/usr/local/bin/node`, with its npm, as phase 4 of `docs/seat/agent-setup.md` installs 24, each file checked
  against the release's `SHASUMS256.txt` before it runs (gate 5.7 writes the paste-ready commands with the version);
  then Adrian's `land-owner` drops the `~/.local/node` prefix from synchronizer's `gateCommand`; after 7.0, one
  synchronizer run's `AC-gate` passes on root's Node, and a gate command that names the account's home records
  `AC-gate not run`. After the step, the session sets phase 4 to the version and checksums root installed.

### After stage 8 (a0.8.0)

- **8.0** Deploy a0.8.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.8. In the
  same window, the checks of a0.7.0 that waited for a project's work, which D-113 keeps paused until a1.0.0 (D-247
  (2)): 7.11's synchronizer gate, its `gateCommand` run by the agents' account from a login shell in a temporary clone
  of synchronizer's `main` on the declared PATH, with no job, exits 0 on root's Node 26; 7.4's tab names, read during
  the window's trial job in limen-scratch; 7.10's expiry, `limen status` in limen-scratch lists no D-001. The resolver
  unit's order at boot (R-172 OP 6; `## State`, `limen-rebuild-98`, choice (3)), read after the seat's first boot
  since step 7.6; if the seat has not booted since then before the window, the window reboots it once, as 6.6 did, and
  runs block `reboot`. As root, the boot's journal (`journalctl -b -o short-monotonic -u
  limen-egress-resolver.service -u systemd-user-sessions.service`) and `systemd-analyze critical-chain "user@$(id -u
  adrian).service"` show the resolver unit finished before `systemd-user-sessions.service`, and `getfacl
  /run/systemd/resolve/io.systemd.Resolve` holds `user:adrian:---`; `grep -rlx 'User=adrian' /etc/systemd/system
  /usr/lib/systemd/system` lists each system unit that runs as the agents' account, and `systemctl show -p After
  <unit>` of each names `systemd-user-sessions.service`; a unit whose order does not is a finding.
- **8.3** A-108's fix (R-192): a refused or missing login of the agents' account, and a `TOKEN_EXPIRED` that engine
  work started after the expiry did not renew, rings the phone once as `seat login <CODE>`; the usage poll's journal
  names the command that renews the login (R-192 Decisions 1, 2). The window provokes it without ending the real login
  by the steps of R-192 → Risk: a hand-written `usage.json` while `limen-usage.timer` is stopped.
- **8.4** A-107's cut (R-194): block `coordinator`'s 5.10 `LOOK` after a fresh start of each coordinator and one job's
  first turn (M-14), against a0.7.0's 16.4–18.5 s and 12.4 s (`## State`, `limen-rebuild-98`).
- **8.5** A-110's fix (R-196): as the agents' account in synchronizer's checkout, the two commands a check wake's
  header names for synchronizer's run 47710988965, `gh api repos/<repository>/actions/runs/47710988965/jobs --jq
  '.jobs[] | [.id, .conclusion, .name] | @tsv'` and then `gh api repos/<repository>/actions/jobs/<job id>/logs` with
  the failed job's id it printed, each exit 0, and the second prints the job's log (`<repository>` from synchronizer's
  repository file).
- **8.1** Groups, in D-265 (3)'s basic scope: on the disposable repository that `bin/limen-group-fixture.mjs` makes,
  whose own switch and team list (three routes) are on, a trial group of `draft` and `final` runs detached and lands
  through `limen group land` and the review of its land job (`docs/groups.md` → Reproducible proof setup); groups stay
  off in synchronizer and ledger (R-077, R-204, R-205, R-206, R-207, R-208, R-213, R-217; M-15).
- **8.2** Research, in D-265 (3)'s basic scope, in the scratch project only and possibly on another day: create the research account with its own Claude login and an open
  network, install the queue scanner, submit one question (item 1; B2c; R-201, R-202, R-209,
  R-210, R-211, R-214, R-215, R-216, R-217, R-218, R-078; M-15). Research stays off in synchronizer and ledger.

### After stage 9 (a1.0.0)

The release to deploy is `a1.0.1` (D-290, D-291): `a1.0.0` never reached the seat, and `a1.0.1` = `a1.0.0` with
R-272 (the CI workflow's Node step, the GitHub doctor's sudo policy read through `checkRead`, the `EISDIR` assertions)
and R-273 (the tests' fake engine), on the commit `Stage 9: close (a1.0.1)`,
`658fa45a85fb16a74aa7fad30e74f36bf5b5bae2`. Every step below holds for it as written for `a1.0.0`: 9.0 runs
`node /opt/limen/seat/deploy.ts 658fa45a85fb16a74aa7fad30e74f36bf5b5bae2` by 0.1–0.3, GitHub's `main` is already at
`a1.0.1` (the session's fast-forward of D-290), so a rollback by 0.7 runs `a1.0.1`'s script, and the paste-ready
commands are in the session's runbook of `a1.0.1` (`.night/seat-a1.0.1-runbook.md`, the runbook of `a1.0.0` with the
SHA and the tag's name replaced; a mention below of the runbook of `a1.0.0` means it). The doctor's change matters on
the seat only once the GitHub module is connected, which it is not (5.17).

- **9.0** Deploy a1.0.0 by 0.1–0.3: `node /opt/limen/seat/deploy.ts <sha>` with the full SHA from gate 5.9.
  The research runner, on the seat since step 8.2 (R-210 OP 4): `deploy.ts` asks once, before its fetch, whether
  `limen-research-run.service` runs (`refuseWhileResearchRuns`, at a0.8.0 `seat/running-jobs.ts` line 63, called at
  `seat/deploy.ts` line 145) and leaves `limen-research-run.timer` enabled, so a run the timer starts during the checkout or
  the units step would load two releases. As root, before `deploy.ts`: `systemctl stop limen-research-run.timer`,
  then `systemctl is-active limen-research-run.service` prints `inactive` or `failed` (`activating` is a run under
  way: read it again after the run ends); after `deploy.ts` ends, whether it passed or failed (a failure returns to the
  previous release), `systemctl start limen-research-run.timer`, as `docs/seat/agent-setup.md` has it, and
  `systemctl is-active limen-research-run.timer` prints `active`. A rollback's `deploy.ts` (0.7) takes the same steps;
  it runs a1.0.0's script, which takes only commits of `origin/main`, so it needs the closing gate's fast-forward of
  `main` (9.4), after which `a0.8.0` is an ancestor of `main`.
  Then, on the agents' account in the root of synchronizer, ledger and limen-scratch: `limen migrate --dry-run`, then
  `limen migrate` (R-260, R-085, `Mig.` yes): R-260 rewrites a Picture map's root node of the older kind, where the
  project has a map, and names a leftover `.limen/group-leads/`; R-085 lists each tracked line of the project that
  names a removed command or flag and changes none, so a listed line is a project ticket after the resumption.
  R-260's rewrite is an on-disk change, so a rollback by 0.7 restores the snapshot of 0.1 where it rewrote a map.
- **9.1** Measurements after the rebuild on the seat, by the same method as before: M-02–M-09, M-11 and M-14. M-05's
  evaluator is E2 (D-159 (2)), written and checked by its controls before the attempts; it also evaluates the
  candidates of 4.8's `f013-4`, `f013-7` and `f013-8`. E2 does not exist at a1.0.0: it is a black-box test from
  synchronizer's F013 ticket, which no rebuild session can read, so the main session writes it with Adrian as 9.1's
  first item, after the projects start (D-260 (3)); until its controls pass, M-05's pass^3 stays `unmeasured` and
  9.1 reads M-05's run signals only, as 4.8 did (D-159 (1)). The same-task runner starts `pi` from `PATH` unless
  `--pi` names one, and the agents' account has had no Pi of its own since 5.20, so 9.1's command names root's Pi, and
  the session that runs 9.1 completes it from the seat's readings (D-288 (5)).
  M-02 also reads the raw request of one job in a project with `AGENTS.md` and no `CLAUDE.md` (R-086 Decision 1,
  R-151 OP 1): whether Claude Code adds the file beside Limen's context message, which carries it once; a second copy
  is a fix ticket.
- **9.2** (D-267) In the group proof repository of 8.1 and in limen-scratch with research switched on, as at 8.1 and
  8.2: R-220, after a compaction in a team job's session and in a research run (a threshold or an overflow one: both run
  Pi with `--mode json`, where no `/compact` can be typed, so without one R-220 stays `unmeasured`, D-288 (5)), the
  Claude Code session file of each
  (read as 4.2 and 5.8 read a job's: the newest in the Claude Code project folder of its cwd, on the agents' account
  for the team job and on the research account for the run; no job writes a per-query log, 5.8) shows the fixed text
  of the task and of the current round sent again; R-221, a worker's finding reaches its team job only in a tool
  result, and the end of the team's turn delivers Limen's lines and the count. The two tickets' `ticket.md` name what
  to read, not commands; the paste-ready commands are in the session's runbook of a1.0.0
  (`.night/seat-a1.0.0-runbook.md`, untracked like those of a0.6.0–a0.8.0, because they name the seat's hosts and
  home paths, which tracked files may not hold).
  The group runs with `--workers 1` and `maxJobs` 4, its team count plus one as R-222's fixture writes it, set through
  the owner channel with 9.3's change of `team-1`'s route: at 8.1 the start gave no `--workers` and no worker ran
  (`limen-rebuild-114`). With a team's worker running, the same run reads in the team job's session and log what 8.1
  could not: its hold while the worker runs and its continuation when the worker's end arrives, with or without a
  `message_end` for the entry (R-207); a `limen steer` to it while it is held, which reaches the model in the turn Pi
  then runs (R-213); and whether its tool result keeps the `structuredContent` of a peer batch (R-204). If no team
  starts a worker, the step records the three as still unmeasured.
- **9.3** (D-268) R-223, in the group proof repository of 8.1 before 9.2, while its published `routes.json` still
  routes `team-1` to `openai-codex`: the team's job, or its start, shows R-223's failure or refusal naming the provider,
  not "worker exited with code 1". Then the owner channel gives `team-1` the worker's route, as R-222's fixture writes
  it, so 9.2's group runs on the seat's login. R-223's Decision 1 leaves the paste-ready commands, (a)–(e), to the
  session's runbook of a1.0.0, as 9.2's are.
- **9.4** (D-282 (3), R-267) `a1.0.0` is deployed in 9.0 by the script of the release installed then (`a0.8.0`), which
  takes commits of `adrian-rebuild`. From `a1.0.0` on, `seat/deploy.ts` fetches `main` and refuses with `NOT_ON_BRANCH` a
  commit that `origin/main` does not hold, so the next release needs the closing gate's fast-forward of GitHub's `main`
  to `a1.0.0` (done by the session after Adrian's yes) before it is deployed: as root, `node /opt/limen/seat/deploy.ts
  <sha>` with the full SHA of the commit of `main` Adrian chooses to deploy, by 0.1–0.3. After the rebuild no gate gives
  that SHA, and `seat/deploy.ts`'s usage error and success line still point at this plan's gate summary and step 0.3
  (R-267 Open point 1, an open point for the work after a1.0.0). A deployment of a commit of `main` that runs its fetch
  and checks it out is R-267's seat proof; until then R-267 is checked only by `test/seat/deploy.test.ts`.
- **9.5** (D-282 (4), R-081) Adrian turns on private vulnerability reporting in the repository's GitHub settings
  (Settings → Security → Private vulnerability reporting), since `SECURITY.md` offers contact only through a private
  GitHub report (T-21 (4)); it was off on 2026-12-18 (the sheet of Q-186, item 3). Check: `gh api
  repos/adrianmalata/limen/private-vulnerability-reporting` → `{"enabled":true}`.
- **9.6** (D-295, Q-198 (b)) At the end of a1.0.1's deployment window, after the runbook's step 20 (9.5); no
  seat-check block after step 3's `before`, the next day's `reboot` included, calls `githubMain`. (1) A seat read first: the egress proxy's journal for the days before the window, its lines `allowed github.com`. Limen's runtime
  calls only `api.github.com` and the hosts of Actions' logs, and `seat-check.mjs`'s `githubMain`, which runs `git ls-remote` as the agents' account, is called by the blocks
  `before` (5.22), `owner` and `publish`, of which a1.0.1's window runs only `before`, at step 3 (D-296 (3)). So such a line means that something else
  on the account uses git or the web to `github.com`, and it goes back to Adrian before (2). (2) Adrian edits the
  agents' fine-grained token on GitHub: Actions read and Metadata read only, Contents removed, its repositories kept while
  they are registered projects. (3) Check, as the agents' account: `gh api` of a project's Actions runs exits 0, and
  `git ls-remote origin` in a project fails; the sweep's next run reads the check runs as before. Until the first fix of
  stage 9 or work after the rebuild changes `githubMain`, the lines of `seat-check.mjs` that call it (5.22 in `before`,
  `owner`, `publish`) fail when run: known, no finding. The paste-ready commands are in the session's runbook of a1.0.1.

### After stage 10 (a1.1.0)

- **10.0** Before the window, while a1.0.1 runs: no job of any project runs, and the snapshot of 0.1 is taken.
- **10.1** (R-276) The routes, on a1.0.1: each project's coordinator prepares one owner commit in which every entry of
  `.agents/limen/routes.json` that names `claude-opus-5-5` names `claude-opus-5-6`, the `team` entries included, and
  nothing else changes; Adrian lands each with `land-owner`, so the coordinators start once, on the new model.
- **10.2** (R-274) The release and the engine: `node /opt/limen/seat/deploy.ts <sha>` with the closing commit's full SHA,
  with the research timer stopped as in 9.0; then root runs `node /opt/limen/seat/engine-setup.ts install --account
  <agents> --research <research>`, which moves Pi to 1.11.0 and takes the latest Claude Code. Between the two every start
  refuses with `ENGINE_VERSION`, as it should. The block `before` fails 5.22 until `githubMain` changes (D-295, known).
- **10.3** (R-275) The coordinators start with `limen start <project folder>` in their panes; then the bridge contract of 0.5
  on a new coordinator session and a new job, and the trial route of 0.6 in limen-scratch, whose job records name Pi
  1.11.0 and Opus 5.6. This is also R-267's proof (9.4), the first deployment of a commit of `main`.
- **10.4** The blocks `deploy`, `engine` and `coordinator` of `seat-check.mjs`; the projects resume after they pass.
- **10.5** Rollback: end the coordinators; root renames `/opt/limen-engine` aside and `/opt/limen-engine.previous` back, and
  deploys a1.0.1's SHA; the coordinators start with the long form. The routes may stay on Opus 5.6.

### After stage 11 (a1.1.1)

- **11.0** (done 2026-12-30: M-16's `before`; `cpu` is there) Before the window, on a1.1.0, as the agents' account, while a project's job runs its tests: the coordinator's
  CPU share over 45 s and its inotify watches (M-16), and the first line of
  `/sys/fs/cgroup/user.slice/user-<uid>.slice/user@<uid>.service/cgroup.controllers`, which must name `cpu` for R-278 to
  have an effect. Without it, root's delegation of `cpu` to the user manager is Adrian's to decide with the window.
- **11.1** No job of any project runs, the coordinators are closed, and the snapshot of 0.1 is taken.
- **11.2** `node /opt/limen/seat/deploy.ts <sha>` with the closing commit's full SHA, with the research timer stopped as in
  9.0. The engine does not move. The coordinators start with `limen start <project folder>`.
- **11.3** (R-277, R-278) The blocks `deploy` and `coordinator` of `seat-check.mjs`; with a job running, 11.0's readings
  again, and `cpu.weight` of its `limen-job-<id>.scope`, 20, beside the coordinator's, 100. The projects resume.
- **11.4** Rollback: end the coordinators, deploy a1.1.0's SHA, start them again.
- **11.5** (R-281, R-282, a1.1.2) 11.1 and 11.2 again with a1.1.2's SHA, for synchronizer's coordinator alone while ledger is not run (D-316 (4)); then, with at least two jobs' wakes waiting in a long turn, the
  coordinator's CPU share over 45 s (M-16) and whether it takes a message at once; after the first night with two jobs, the
  stands between a turn's end and its footer in the session's file, as D-316 (1) read them. Rollback: a1.1.1's SHA, by 11.4.

## Measurement

M-01, M-10 and M-13 are measured on the laptop by the main session when it closes a stage; every metric of model
behaviour or of the seat is measured on the seat, before and after, by Adrian (z. 40). Every before/after comparison of prompt-driven behaviour states its baseline:
"before" is today's seat, which runs with no system-prompt prose and with the per-turn cue (gate 2 §1–§2, revision 4);
"after" is the Limen context message plus the A-077 cue.

Same-task method (gate 2 §2, H-21; the same-task runner of R-011): a closed synchronizer M1 ticket that went through
several review rounds, run again from its parent commit in a scratch clone outside the projects' `.limen/`, never landed; identical
input (commit and ticket file), the same model and reasoning level, a clean state. An attempt is a whole coordinator
session with a fixed owner message and a fixed reply to every owner question (D-021). An attempt passes when the job
reaches `done` and the test files of the merged reference change pass on the job's tip together with the project
gate. The result is pass^k (all k attempts pass), reported next to the number of passing attempts; k = 3 per version,
because every attempt is a whole ticket on the shared Max window (z. 17).

| ID | Metric | Source | Before | After | Tickets |
|---|---|---|---|---|---|
| M-01 | Fixed context per role, bytes and ≈tokens | `node adrian-rebuild/tools/context-size.mjs <ref>` on the laptop; `--project` on the seat | `rebuild-base` (`evidence/context-size-rebuild-base.md`): system-prompt text the bridge drops, plus the cue that reaches the model | at the close of every stage from stage 4: the context message and the cue | R-039–R-047, R-086 |
| M-02 | One raw request per role (coordinator turn, job turn) | the Claude Code session file of the run: its `user` and `api-request-*` records (the per-query CLI log holds no request text, seat step 4.2 (a); R-120) | B.1, done 2026-11-17 (`## Engine facts`) | 4.8, 9.1 | R-039 |
| M-03 | Coordinator cache-read tokens per landed ticket (A-078) | `limen stats` | B.3, M1 history; reference from B.1: about 297k–313k cache-read tokens per coordinator request | 9.1, the next ten landed tickets | R-051 |
| M-04 | Coordinator cache-write tokens in the turn after a land (A-037) | `limen stats` | B.3 | 9.1 | R-039, R-110 |
| M-05 | Same-task pass^k, with per run: owner commands outside owner-channel actions (T-41, target 0), `sleep` calls and repeated `status` reads by the coordinator (T-34), share of model replies with their own Done / In progress / Waiting for you lines (T-15, target 0 from a0.7.0), reply language equal to the owner's (T-13), metaphors from the T-14 list in replies | same-task runner (R-011) and its transcript counts | B.2, `rebuild-base` | 4.8 (a0.4.0), 9.1 (a1.0.0) | R-011, R-039–R-047, R-067, R-073 |
| M-06 | Lead time per ticket, split into queue, job runs, checks, review and waiting for the owner | `limen stats` | B.3 | 9.1 | R-024, R-076 |
| M-07 | Tokens per landed ticket by class (input, cache write, cache read, output) | `limen stats` | B.3 | 9.1 | R-024 |
| M-08 | Owner touchpoints per landed ticket, by kind and cause (T-40) | `limen stats`; before: owner messages per ticket in the coordinator transcripts | B.3 | 9.1 | R-076 |
| M-09 | Peak CPU and memory per job scope; time two projects could not both run a job (T-43) | record fields of R-026; start-queue waits | B.3; queue waits only (22 waits, longest 48 min, gate 2 §1) | 9.1 | R-026, R-035 |
| M-10 | Run time of the gate at every stage tag (T-11) | gate-time tool (R-011), laptop | 79–88 s (`evidence/baseline.md`) | at the close of every stage, recorded in `evidence/` | every stage |
| M-11 | Failure kinds and rounds per ticket (A-016, A-015) | `limen stats` | B.3; gate 2 §1: 18 failed jobs (12 limit, 3 timeout, 2 stall, 1 exit) | 9.1 | R-029, R-069 |
| M-12 | A footer entry stays outside the model's context (T-15) | seat step 7.2 | — | 7.2 | R-073 |
| M-13 | Token budget of each role's context message (T-09) | the budget test of R-114 (split from R-046 by D-142), laptop | the size at the close of stage 4 | set by R-086 to the size measured then + 10 % (T-09) | R-046, R-114, R-086 |
| M-14 | Start time: seconds from a coordinator's start to its context message and from a job's spawn to its first turn, each read after a fresh start of each coordinator and one job's first turn, with each step's share (A-107) | block `coordinator`'s 5.10 `LOOK` on the seat, as root (`node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator`), which prints each step since R-176 | a0.7.0 at 7.9: 16.4–18.5 s per coordinator (each hook about 2 s, wake → communication 5.7–6.6 s), 12.4 s for a job (`## State`, `limen-rebuild-98`) | 8.4 (R-194), 9.1 | R-176, R-194 |
| M-15 | Synthesis share: the share of group final results and research judgments that read as a synthesis, at least one divergence line in the form of `templates/synthesis.md` (A-113, T-35; D-266 (2)) | the group run records and the research question records on the seat | none (new at a0.8.0) | steps 8.1 and 8.2, then whenever groups or research run | R-217, R-077, R-078 |
| M-16 | The coordinator's process under a job's tests: its CPU share over 45 s, the measure of the effect, and its inotify watches, a side reading, since Node holds one per folder and none per file (D-309) | `/proc/<pid>/stat` and `/proc/<pid>/fdinfo` on the seat | a1.1.0: 61, 3, 6, 25, 27, 2, 2, 2 % of a core over 45 s, 5,856 watches (D-309, D-310); 11.0, 2026-12-30 14:31 UTC, a worker's and a review's job running: 86 % of a core, 5,862 watches, load 13.84 on 6 cores 2026-12-31, no job running: a1.1.0 91 %, a1.1.1 95 % with wakes waiting and 1 % with the wakes off (D-315) | 11.3, 11.5 | R-277, R-278, R-281 |

The units of `limen stats` for M-03, M-04, M-06 and M-07 (R-098, D-098): a landed ticket is a land, a job with a
`landed` marker together with its `parent` chain and the reviewers of its branch; a coordinator turn is one assistant
message of Pi, which on the bridge sums the API requests of one Pi turn, so a cache read per turn is at least B.1's
per request; M-03 divides the sessions' cache read by the lands in their time span; M-04 is the cache write of the
first turn of the run after a land's `limen land` or `limen ticket done` call.

A ticket whose change cannot be measured here marks it `unmeasured` in its outcome with the M-NN above.

## Agents

Definitions: `.claude/agents/rebuild-implementer.md` and `.claude/agents/rebuild-reviewer.md` (tracked). The Polish
summary of each is a YAML comment inside the front matter, because Claude Code reads the front matter from the file's
first line; `check.mjs` accepts that form for these two files.

- **rebuild-implementer**: tools `Read`, `Grep`, `Glob`, `Edit`, `Write`, `Bash`; `disallowedTools`: `Agent`. Reads
  `ticket.md`, the digest of `taste.md` Part B (`adrian-rebuild/taste-digest.md`, generated, D-220 (3)), the harness
  principles in `input/`, the plan's `## Engine facts` only for a ticket whose API is not `—` (`ticket.md` quotes the
  plan Decisions it relies on), and the findings the ticket names. Writes the failing test first, then the change; runs the tests of its scope,
  `npx tsc --noEmit`, `check.mjs` and Biome, not the full gate, which the main session runs (D-161 (a)); drafts
  `outcome.md`. Leaves HEAD and refs unchanged, stages only `git rm` and `git mv` of the paths that
  `## Change` names, and changes no reserved path (D-015). On a question it stops and replies `BLOCKED: <question>`
  with options and a recommendation; two failures of the same step also end in `BLOCKED`.
- **rebuild-reviewer**: tools `Read`, `Grep`, `Glob`, `Bash`; `disallowedTools`: `Write`, `Edit`, `Agent`. Gets only
  the paths of `ticket.md`, the diff file and `taste.md`; `ticket.md` quotes every decision and engine fact the change
  relies on, so the reviewer checks against them without other inputs. Replies with `PASS` or `FAIL` on line 1, one
  `<ID>: met | not met | unknown: <evidence>` line per criterion, findings as
  `blocking|note · proven|observed|guessed · <finding> · <evidence>` (T-08), and answers to the reviewer questions in
  the `Check` of every rule the diff touches. Verdict rule: `PASS` when every criterion is met and no finding is
  blocking, otherwise `FAIL`; a blocking finding is always `proven`, and a suspicion the reviewer cannot prove is a
  note. It runs single tests, never the full gate (D-015).

Mode criterion: `pair` when the ticket's substance is taste (CLI UX, names, messages, the tone of role prompts, the
shape of a ticket or the board) or when its acceptance cannot be checked by a command; `delegated` otherwise.

Template of `ticket.md` (`check.mjs` requires these headings in every ticket folder):

```
<!-- PL: <2–5 sentences in Polish> -->
# R-NNN <title>
Vision: V-N | none — <why>
## Problem
<what is wrong; the sources, quoting each finding's Decision and every plan decision and engine fact the change relies on>
## Change
<what changes; every path that is deleted or moved, and every file of adrian-rebuild/tools/ that changes, in backticks>
## Out of scope
## Acceptance
- AC-1: `<command>` → <expected result>
- AC-2 (judgment): <a criterion the reviewer judges, only where no command can check it>
## Migration
<the script and its fixture test, the refusal of an old CLI form, or "none">
## Risk
## Rollback
## Decisions
<answers to BLOCKED questions, review findings to fix, and Adrian's decisions, each dated>
```

Protocol per ticket (rebuild stage 5):
1. The next ticket is the lowest `planned` or `ready` ID of the current stage whose dependencies are all `done`: in a
   night run only among the `ready` tickets (D-054 (1)); by day among the `day` and `day-after` tickets as well
   (D-011). By day the session also makes the tickets of the coming night `ready` (D-054 (1)) and sends the variants
   sheet of every pair ticket whose dependencies are `done` (D-054 (3)).
2. The main session writes `adrian-rebuild/R-NNN-<slug>/ticket.md` and sets the ticket's status to `active`. A
   criterion checks only the ticket's scope, with its expected result as an exit code and no `!` before the command;
   the main session runs every grep and scan criterion at HEAD and confines it to the paths of `## Change` unless
   every match is one the ticket removes; a global property that a subsequent ticket makes true is that ticket's criterion
   (D-025). A criterion names only commands on the list of `## Commands`; a script that runs only on the seat is
   checked through its tests (D-036). Every file a criterion's test run or `git grep` pathspec names exists, or
   `## Change` names it alone in backticks as one the ticket creates; `check.mjs` checks it (D-105 (2)). The main
   session delegates a read-only inventory of the ticket's facts only for an L ticket, at effort `high` (D-177),
   as the reviewer; for S and M it gathers them itself with `git grep` and `sed -n` (D-161 (b)). A ticket whose API
   column is not `—` quotes the Pi or bridge code each engine behaviour it relies on comes from, from
   `adrian-rebuild/input/vendor/`, and leaves `unmeasured` only what no vendored source shows; the reviewer checks
   the quote, and `check.mjs` checks that a `ready` or `active` ticket whose API names `pi` or `bridge` names an
   existing path there, alone in backticks (D-209 (1)).
3. `delegated`: the main session runs `node adrian-rebuild/tools/review-guard.mjs snapshot --git --out
   node_modules/.rebuild-review/R-NNN.git`, starts
   `rebuild-implementer` by its name (not a fork) with the ticket folder's path and the sentence "D-161 (a): run the
   tests of your scope, `npx tsc --noEmit`, `check.mjs` and Biome; do not run the full gate, the main session runs
   it" (its definition still names the gate), changes nothing in the working tree
   while it runs, and afterwards runs `node adrian-rebuild/tools/review-guard.mjs compare --git
   node_modules/.rebuild-review/R-NNN.git <ticket.md>`. It exits 1 when HEAD, a ref, git's config, hooks or
   `info/`, `.claude/settings.local.json`, a file in `input/` or a reserved path changed, or when the index holds anything but deletions and moves of the paths
   `## Change` names; that voids the run (z. 14), and Adrian decides. The allow-list cannot tell the two sessions
   apart, so this check is the guarantee. On `BLOCKED: …` the main session asks Adrian, adds the answer to `ticket.md`
   → `## Decisions`, takes a new `snapshot --git` with the same `--out` once it has changed a reserved path (D-035),
   and resumes the same agent with `SendMessage` to its ID. `pair`: the main session implements with
   Adrian.
4. The main session runs `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-NNN.gate` itself, so
   a failing test can be named from the file whatever the tool output shows (D-130); its run counts, not a subagent's
   report. For a
   change of mechanism it also runs `node adrian-rebuild/tools/fails-before.mjs --out
   node_modules/.rebuild-review/R-NNN.fails`, which must exit 0 (the new and changed tests fail at HEAD), and puts the
   run from that file into the draft `outcome.md` under `## Fails before`, so every failing test is named, not only
   the last of the console's 40 lines (D-146 (7)). Both run as background tasks by day (D-176) and in the foreground
   at night with the Bash tool's `timeout` of 3600000 ms, the limit `night.mjs` raises (D-212, D-284). When either
   fails after `DONE`, the main session starts a fresh `rebuild-implementer` by its name with the paths of `ticket.md`
   (the failing output in its `## Decisions`), `outcome.md` and the diff, by day as at night (D-220 (4)); a second
   failure of the same step goes
   to Adrian (z. 1). The main session starts the gate once the subagent's final report (its hand-back) has arrived
   and `compare --git` exits 0, without waiting for the task's completion notification (D-059). A test that failed
   even once without a change of the code it runs
   is a finding: nobody runs it again to get a green gate (z. 17); by day the main session asks Adrian, at night it
   writes a question in `.night/questions.md` and the ticket waits (D-029).
5. Review, only after the gate and `fails-before.mjs` have ended, never beside them (D-220 (6)):
   `node adrian-rebuild/tools/review-guard.mjs snapshot --out node_modules/.rebuild-review/R-NNN.before` and
   `node adrian-rebuild/tools/review-guard.mjs diff --out node_modules/.rebuild-review/R-NNN.diff` (an ignored
   directory, like the gate's helper, so the guard does not see the files; `--out` creates it and writes atomically,
   D-018), then `rebuild-reviewer` with the three paths (at effort `high`, D-177), then `node
   adrian-rebuild/tools/review-guard.mjs compare
   node_modules/.rebuild-review/R-NNN.before`. Exit 1 voids the review: for each path the guard names, the main
   session runs `git restore --source=HEAD -- <path>` and `git apply --include=<path>
   node_modules/.rebuild-review/R-NNN.diff`; a file the reviewer created is removed by Adrian himself, because `rm` is
   denied to the sessions. Then `compare` must exit 0, and the review runs again. The guard compares HEAD,
   every ref, the index, `git status --porcelain` and a SHA-256 of every changed and untracked file, so a second edit
   of an already modified file is caught, which the status alone would miss (`tools/test-review-guard.mjs`). The main
   session saves the reviewer's reply to `node_modules/.rebuild-review/R-NNN.reply` and runs `node
   adrian-rebuild/tools/review-verdict.mjs node_modules/.rebuild-review/R-NNN.reply <ticket.md>`; exit 1 (an
   inconsistent verdict, AU-126) rejects the reply, and the review runs again; a second rejected reply goes to Adrian
   (z. 1).
6. The main session writes the round into `review.md`. It records why it rejects a finding, or adds the findings to fix
   to `ticket.md` → `## Decisions`; the fixes are made by a fresh implementer with the paths of
   `ticket.md`, `review.md`, `outcome.md` and the diff (`delegated`, D-220 (4)) or by the main session
   (`pair`), and the review runs again on the new diff. At most two rounds of fixes; then Adrian decides, and his
   decision goes to `ticket.md` → `## Decisions`. A round whose verdict is `PASS` and whose findings to fix touch only
   `docs/`, `outcome.md` or `review.md` is closed by the main session's own fixes, with no further round; a fix of code
   or tests still gets a round (D-053 (2)). Once the rounds are spent, Adrian decides only a blocking finding: a
   non-blocking note that needs code or tests goes to the notes of the ticket that rewrites that part, or to the
   outcome's open points when none does, by day and by night (D-092).
7. `outcome.md`, the `changes.md` entry (D-009), the status `done` in `## Tickets` and `## State`; then `check.mjs`
   and Biome on `adrian-rebuild`; one commit `R-NNN: <title>` with all of it; `git push origin adrian-rebuild`.
- No `SendMessage` to other sessions, no `ListAgents`, no agent teams; state passes only through files.
- In a night run, every "Adrian decides" and "asks Adrian" of steps 3, 4 and 6 follows the night mode that Adrian adds
  to the rebuild prompt before rebuild stage 5; a ticket that stops waits for the day, and so do the tickets that depend
  on it. There is no night run before that addition. A question of category A of D-054 (2) is decided by the night
  itself, recorded as a night default for Adrian to confirm in the morning, and does not stop the ticket.
- In a night run subagents run only in the foreground (D-026): `night.mjs` sets `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`,
  and the main session never resumes a subagent with `SendMessage`. Steps 4 and 6 start a fresh `rebuild-implementer`
  by day and by night alike (D-220 (4)). No command stands in for waiting:
  when the session cannot wait for a subagent, it updates `## State` and ends with the reason `cannot-wait`.
- Resume after a cut run (D-102 (4)): a session that finds a ticket `active` with a changed working tree first runs
  `node adrian-rebuild/tools/review-guard.mjs compare --git node_modules/.rebuild-review/R-NNN.git <ticket.md>`; exit
  1 voids the cut run, and Adrian decides; on exit 0 it starts a fresh `rebuild-implementer` by its name with the
  ticket folder's path and "the previous run was cut; finish from the working tree", then steps 4–7. A review cut
  before its reply was saved runs again from step 5.
- While `adrian-rebuild/.night/lock` is held by a live `night.mjs`, a day session only reads and changes nothing in the
  repository (D-102 (1)); `handover.mjs start` and `close-previous` refuse then (D-102 (5)).
- After a night (D-227): the day session settles the night's questions, a `BLOCKED` and a blocking finding after the
  two fix rounds that fail the question threshold (D-183, D-186), and goes on without Adrian until a question only he
  can answer; when the night ended before its `--until` time and a ticket can be made `ready`, it makes it `ready`,
  commits, pushes, repeats D-024's preflight and starts `night.mjs` again with the same `--until`, after a handover
  first when past D-167's threshold.
- `## State` holds only the pointer to `adrian-rebuild/state-log.md`, the newest entry and `Next` (D-220 (2)): a
  session's first act after `close-previous`, and a night run's first act, is
  `node adrian-rebuild/tools/handover.mjs log-previous`; `check.mjs` refuses a second entry or a second `Next`.

## Commands

The Bash commands rebuild stage 5 runs, for the allow-list in `.claude/settings.local.json` (D-016; untracked, excluded
in `.git/info/exclude`; `disableBypassPermissionsMode` set to `disable`). The rules there apply to the main session and to both subagents alike: the reviewer's read-only
limit comes from its definition and from `review-guard.mjs` (a change voids the review), and the implementer's from
its definition and from `compare --git` (protocol step 3), not from the list; the rows below name who runs what, which
the definitions follow. Commands run from the repository root,
with relative paths, never through `cd`.

Rules of form (D-016):
- Every part of a compound command (`&&`, `;`, `|`) must match a rule, so the sessions run single commands, use no
  `cd`, and pipe only into commands on the list.
- No variable assignment before a command (`TMPDIR=… node …` breaks the match of an allow rule); a tool sets its own
  environment, as `gate.mjs` and `fails-before.mjs` do through `gate-env.mjs`.
- No redirection: a tool of `tools/` writes its file with `--out <file>`, atomically and creating the directory
  (`atomic-write.mjs`), and keeps stdout for its result; `check.mjs` rejects a `>` in their commands in this section,
  in `## Agents` and in the subagent definitions (D-018).
- Night runs go through `tools/night.mjs`, which runs `claude -p` with `--permission-mode dontAsk`: a command off the
  list is refused and a write to a protected path is denied. Adrian starts it in a terminal; it is not on the list, so
  no session starts a night run of its own (D-019).

Adrian writes `.claude/settings.local.json`; the rebuild session never changes its own permissions. He adds the
command string of the gate-time tool (R-011) after its `outcome.md` (R-017's contract runs inside `node --test`, D-055),
and the stage-2 rows at the start of stage 2.

Every stage:

| Who | Commands |
|---|---|
| everyone: reading | `git status`, `git diff`, `git log`, `git show`, `git ls-files`, `git rev-parse`, `git cat-file`, `git grep`, `git for-each-ref`, `ls`, `cat`, `head`, `tail`, `wc`, `grep`, `find` (without `-delete` and `-exec`), `sed -n`, `sort`, `uniq`, `cmp`, `diff`, `file`, `command -v` |
| reviewer: checks | `node --test <test file>`, `node bin/limen <args>` on a test fixture (never the full gate, D-015) |
| main session, implementer: checks | `node adrian-rebuild/tools/gate.mjs`, `node adrian-rebuild/tools/gate.mjs --out <file>` (D-130), `npm run check`, `npm run typecheck`, `npx tsc --noEmit`, `npx biome check --error-on-warnings <path>`, `node --test <test file>`, `node adrian-rebuild/tools/check.mjs`, `node --test adrian-rebuild/tools/test-changes-entries.mjs`, `node --test adrian-rebuild/tools/test-review-guard.mjs`, `node --test adrian-rebuild/tools/test-fails-before.mjs`, `node --test adrian-rebuild/tools/test-review-verdict.mjs`, `node --test adrian-rebuild/tools/test-night.mjs`, `node --test adrian-rebuild/tools/test-tool-calls.mjs`, `node --test adrian-rebuild/tools/test-handover.mjs`, `node --test adrian-rebuild/tools/test-ticket-rules.mjs`, `node --test adrian-rebuild/tools/test-decision-guard.mjs`, `node --test adrian-rebuild/tools/test-gate.mjs`, `sh adrian-rebuild/tools/test-pre-push.sh`, `node bin/limen <args>` on a test fixture |
| main session, implementer: changes | `npx biome format --write <path>`, `npm ci`; `git rm <path>`, `git rm -r <path>` and `git mv <old> <new>` on the paths a ticket's `## Change` names (the cuts of stage 1, R-042 and R-059 replace files, R-083 renames test files, and others); every deletion and move goes through them, so the list stays the same every night (D-014) |
| main session only | `node adrian-rebuild/tools/review-guard.mjs snapshot --out <file>`, `snapshot --git --out <file>`, `diff --out <file>`, `compare <file>` and `compare --git <file> <ticket.md>`; `node adrian-rebuild/tools/fails-before.mjs`, `node adrian-rebuild/tools/fails-before.mjs --out <file>` (D-146 (7)); `node adrian-rebuild/tools/review-verdict.mjs <reply> <ticket.md>`; `git restore --source=HEAD -- <path>` and `git apply --include=<path> <diff>` (after a void review); `git add <paths>` (`git add -A -- <paths>` for deletions and renames), `git commit`, `git push origin adrian-rebuild`; `sh adrian-rebuild/tools/install-hooks.sh` (after a move or a new clone); `node adrian-rebuild/tools/handover.mjs start <n>` and `node adrian-rebuild/tools/handover.mjs close-previous` (by day, D-047), and `node adrian-rebuild/tools/handover.mjs log-previous` (every session's and night run's first act after them, D-220 (2)); at the close of a stage `git tag <tag> <sha>` (local), the gate-time tool of R-011 (`node adrian-rebuild/tools/gate-time.mjs --out <file>`) and, from stage 4, `node adrian-rebuild/tools/context-size.mjs <ref>` |

In addition, per stage:

| Stage | Commands | For |
|---|---|---|
| 2 | `npm pack @earendil-works/pi-coding-agent@1.5.1 @earendil-works/pi-ai@1.5.1 @earendil-works/pi-agent-core@1.5.1 @vanillagreen/pi-claude-bridge@5.0.3 --pack-destination adrian-rebuild/input/vendor`, `mkdir -p adrian-rebuild/input/vendor/<package>`, `tar -xzf <tarball> -C adrian-rebuild/input/vendor/<package>`, and the contract script of R-017 on that copy; the only network access besides `npm ci` and `git push origin adrian-rebuild` | the type contract of R-017 (T-32 (2)) |
| 3 | none: scopes, units and timers are tested on fakes (T-28 (5)); `systemd-run`, `systemctl` and `loginctl` are seat steps | — |
| 4 | `node adrian-rebuild/tools/context-size.mjs <ref>` for the implementer too | R-039 |
| 5–8 | none: `nft`, `systemd-analyze`, `ssh` and account setup are seat steps | — |

One exception, by D-282 (3) and only after Adrian's explicit yes at the closing gate (Q-192): the main session's one
fast-forward push of `main` to the SHA its answer names, `git push origin <full sha>:refs/heads/main`, through the
`pre-push` hook's one-time exception for that SHA in a `Tools:` commit with its test. It is not on the allow list:
the auto-mode check judges it, and a refusal goes to Adrian, never around the check.

Deny rules (never on the allow list): Edit and Write on `.claude/**` and `adrian-rebuild/input/**`; `git push` of any
other ref, `git push --force` or `-f`, `git push --delete`, `git reset --hard`, `git rebase`,
`git tag -d`, `git branch -d` or `-D`, `git checkout` or `git switch` of another branch, `git stash`, `git clean`,
`--no-verify`, `npm install` (only `npm ci`) and `npm install -g`, `sudo`, `curl`, `wget`, `ssh`, `python3`,
`systemctl`, and `rm` and `mv` (deletions and moves go through `git rm` and `git mv`).

## State

Older entries: `adrian-rebuild/state-log.md`, oldest first (D-220 (2)). This section holds only the newest entry
and `Next`. A session's first act after `close-previous`, and a night run's first act, is
`node adrian-rebuild/tools/handover.mjs log-previous`, which appends every paragraph here but this one to the log,
with a copy of `Next`, and keeps `Next`; the session then writes its entry above `Next`, opening it with its name in
backticks and its date in parentheses, or with `Night run`. `check.mjs` refuses a second entry and a second `Next`.

`limen-rebuild-141` (2026-12-31): `close-previous` closed `limen-rebuild-140`; `log-previous` moved its entry. GitHub's runs
of a1.1.1's commits ended `success`; the one for `f63f9417` too. R-281 is `done` (gate 4682/4682, tools
882/882, review PASS in round 2). R-282 is `done` (gate 4685/4685, tools 882/882,
review PASS in round 1). GitHub's run for it ended `failure` with one
test (D-317); R-283 is `done` (gate 4685/4685, tools 882/882, review PASS in round 1). **The close
of a1.1.2**: the gate at `438df81c` 4685/4685, tools 882/882, M-10 1669.7 s (`evidence/gate-time-a1.1.2.md`); M-01 there unchanged
for every role against a1.1.1 (`evidence/context-size-a1.1.2.md`); GitHub's run `52972364759` for the same commit `success`; this
commit, `Stage 11: close (a1.1.2)`, with the local tag `a1.1.2`. Q-204: today, as soon as possible (D-318). Ledger is not run
(D-316 (4)). `main` moved to it, its run
`52976717549` ended `success`, and **a1.1.2 is deployed** (D-319). Next: 11.5's readings by `.night/seat-a1.1.2-runbook.md`, steps 4
and 5. **The first reading**, 14:51 UTC, one job running (F179), load 5.0: synchronizer's coordinator 2 % of a core over 45 s,
where a1.1.0 and a1.1.1 took 91–95 % with no job; `cpu.weight` 20 for the job's scope and 100 for the coordinator's (R-278, 11.3).
It says nothing yet of a long turn with several wakes waiting. **Open, with Adrian**: the same reading with two jobs and wakes
waiting, and whether a message is taken at once; root's `node /opt/limen/adrian-rebuild/tools/seat-check.mjs coordinator` while a
job runs (its known FAIL lines are in the runbook, step 4); after the first night with jobs, step 5's readout of the coordinator's
session, whose `GAP … before [limen-footer]` lines tell whether the stands are over (D-316 (2)). Adrian lets the projects work, at
night too. Handover to `limen-rebuild-142` at 40 % of context (D-167).

Next (after the rebuild's close, for the next session Adrian starts; every ticket of stages 1–9 `done`; tag `a0.8.0` =
`3eca6de427df11b8552426fc0f6e733779b41bf6`; `a1.0.0` = `617b2a0d`, never deployed; `a1.0.1` =
`658fa45a85fb16a74aa7fad30e74f36bf5b5bae2` on `Stage 9: close (a1.0.1)`, deployed on 2026-12-20;
`a1.1.0` = `44dfc5ddda890cd8d78fa5ab29d742a2fa97df69` on `Stage 10: close (a1.1.0)`, deployed on 2026-12-22;
`a1.1.1` = `e1389bdf22933f030a713a93f98d033374c53a1c` on `Stage 11: close (a1.1.1)`, deployed on 2026-12-31;
`a1.1.2` = `184c6e59821aef65cab7ede41e288ab8df67b0ea` on `Stage 11: close (a1.1.2)`, GitHub's `main` at it, deployed on 2026-12-31):
0. First read `## Vision` (D-259 (1)), then D-285–D-319 and the close of the rebuild in `limen-rebuild-136`'s entry
   (above, or the newest entry of `state-log.md` once the next session's `log-previous` has moved it).
1. **The work now: a1.1.1 and a1.1.2** (D-309–D-319), stage 11, by the protocol of `## Agents`, on `limen-a1.1.0`. In this order:
   (a)–(c) `done`: R-280, the closing gate with GitHub's run, and `Stage 11: close (a1.1.1)` with the local tag `a1.1.1`, whose
   SHA `git rev-parse 'a1.1.1^{commit}'` gives. (d) `done` (D-314). (e) `done`:
   `main` is at `a1.1.1`; read GitHub's run for it with `gh run list --branch main` before the window. (f) a1.1.1 is deployed (D-315); left of 11.3: the readings with a job running (runbook
   `.night/seat-a1.1.1-runbook.md`, step 4). (g) **a1.1.2**: R-281, R-282 (D-316) and R-283 (D-317) `done`, the close and the window `done` (D-318, D-319); **open: 11.5's readings** (runbook
   `.night/seat-a1.1.2-runbook.md`, steps 4 and 5), as this session's entry lists them. When the stands are over, stage 11 has
   nothing open; when one comes back, its cause is another one: a finding and a ticket, by A-128's way.
   **Done before: stage 10 closed, a1.1.0 deployed** (D-300; `limen-rebuild-138`'s entry). D-301 (2)'s warning is in
   `check.mjs` (`evidence/context-share-warning/`). The open points of R-274 (4), R-275
   (2–4) and R-276 (1) and a commit command that needs a consistent verdict go into the batch (D-302). Left of it, on the seat: the block `coordinator` once while a project's job runs (5.9, 5.19's process form and 5.20's two
   job-scope lines are unread on Claude Code 2.1.355);
   the block `reboot` passed on 2026-12-23.
   **The projects resume**, and the next Limen work is the one batch of D-297 (2), when Adrian starts it: the plan
   `repair-mode/plan.md` (D-298, D-299), whose ticket RM-03 takes in all its material: D-295's texts, N-1–N-4 and the A-073
   and A-100 remainders (`evidence/rebuild-review/`, D-296 (5)), the window's two candidates (`limen-rebuild-136`'s entry),
   the 44 open points and 87 open notes of `evidence/gate-5.9-inventory.md` (D-285 (8)), the projects' remarks and
   Adrian's v1.x file (D-260 (3)). Nothing of it is built before.
2. The `pre-push` hook lets through only `limen-a1.1.0` (D-300) and `main` at `a1.1.2`'s SHA: any further push of `main`,
   and work on a new branch after the rebuild, needs a `Tools:` change of it first, Adrian's to decide with that work;
   9.1's work in `adrian-rebuild/` goes on the branch of the work then.
3. 9.1's measurements on the projects' first work after the resumption, in a session on the branch of the work then, with Adrian,
   under item 8's protocol and this `## State` (9.1's "main session"), by the runbook's steps 22–25
   (`.night/seat-a1.0.1-runbook.md`; E2 written with Adrian first, D-159 (2)), with its `TODO(sesja)` items: 9.1's
   same-task values and M-02's project from the seat's readings; the restore of `.limen/picture/` before any rollback.
4. Waiting on the seat, each for its trigger (9.4, R-267's proof, came with a1.1.0): the `before` block of the next
   deployment, which fails 5.22 until `githubMain` changes (D-295, known); D-295 (1)'s removal of limen-scratch and
   limen-group-proof from the agents' token, by Adrian on GitHub, once they leave the seat's register.
5. Unmeasured on the seat with no step: R-216's re-queue after a real 5-hour limit (3.4 waits for one), R-228's doctor
   on an `EACCES` read and on the release's `.git` and `node_modules`, and R-264–R-266's clock paths under a real
   limit; from 9.2, R-204, R-207, R-213 and R-220, each with its cause in `limen-rebuild-136`'s entry (R-204's by
   D-296 (1)); R-223 was measured in 9.3. At each next deployment, `node /opt/limen/adrian-rebuild/tools/seat-check.mjs
   reboot` (root) runs once each project's daily steps ran after it (a1.0.1's passed in step 21).
6. A stray file for Adrian (`rm` is denied to the sessions): `~/.cache/limen-rebuild-gate/r264-before-01GQPp` (55 MB;
   `! rm -r ~/.cache/limen-rebuild-gate/r264-before-01GQPp`); the files of `node_modules/.rebuild-review/` are ignored
   and harmless.
7. Open, none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger (a project
   ticket after the resumption); synchronizer's F026 docs change by a ticket and its Q-001's close (the coordinator's;
   `state-log.md`, 2026-12-07); the open review notes of R-261 (2, 3, 5), R-262 (4), R-263 (1), R-267 (1) and R-081 (1,
   2), work after a1.0.0 by D-285 (8).
8. Protocol: commit only with D-192's chain, with `check.mjs`'s own exit code in it, never through a pipe (D-224),
   the path list from `git status --porcelain -uall`, and no `git add` of a path staged as deleted; after every review
   round `review-guard.mjs compare` and `review-verdict.mjs` before any edit; the main session's own `fails-before.mjs`
   run goes into `outcome.md` → `## Fails before` before the review; a new `snapshot --git` after every change of a
   reserved path, `ticket.md` and `plan.md` included, before a fresh or resumed implementer (D-035, D-240); a new file
   enters the index only after a round's `compare --git` and leaves it before the next `snapshot --git` (D-271); a
   reviewer's line 1 is `PASS` or `FAIL` alone, its prompt names the finding form and one line per criterion. A gate
   and `fails-before.mjs` are awaited in one command, never chained after a script returns; no gate runs while the
   session writes in the repository (D-105); a gate in the background is watched for a test file's process alive over
   25 minutes, since nothing else bounds a file (A-122). `fails-before.mjs` copies every new and changed file of `test/` over HEAD,
   so for a change of tests only the implementer's in-tree runs are the proof (D-276 (4)). Handover at 40–50 % of
   context at a safe point (D-167), never while the night's lock is held (D-102 (5)); temporary files only in the
   scratchpad.
