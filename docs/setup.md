# Setup

[README](../README.md) · [Command reference](commands.md)

Install Limen, define the project, and ask an agent to do the work.

## Requirements

- **Operating system:** Linux. Limen supports no other operating system.

The tools Limen declares, each with what it needs of it, generated from `REQUIREMENTS` (`src/platform/requirements.ts`); a test fails when they differ:

<!-- requirements:begin -->
- `node`: Node.js 24 or newer
- `git`: git that runs `git worktree list --porcelain -z` and `git merge-tree --write-tree`, as git
    2.38 and newer do
- `tar`: limen land unpacks the tickets of a job's branch with tar
- `ps`: Limen reads the name of a process's program with ps
- `systemd-run`: systemd-run --user --scope --quiet true starts a user scope, since every job runs
    in its own systemd user scope, which needs the account's systemd user instance; root keeps it
    running with lingering (loginctl enable-linger <account>)
- `systemd-analyze`: limen seat sweep --install verifies the sweep's units with it
- `gh`: the seat sweep reads the check runs of the published main with it
- `pi`: Pi 1.11.0 (@earendil-works/pi-coding-agent), the CLI file of root's install; a pi on PATH
    does not count
- `bridge`: @vanillagreen/pi-claude-bridge 5.0.3, Pi's provider for Claude models, in root's install
- `herdr`: Herdr 0.9.3, only inside a Herdr pane, where Limen opens job tabs with it
<!-- requirements:end -->

- **Engine:** Pi, the bridge and Claude Code are all three installed by root in `/opt/limen-engine` (see [Package fallbacks](#package-fallbacks)). Claude Code has no declared version: root's install takes its latest each time root runs it. A `pi` on `PATH` does not count: no job runs it.
- **GitHub CLI:** the agents' account logs `gh` in with a token that can only read, since only the owner channel holds a token that writes ([The owner channel](seat/README.md#the-owner-channel)); the seat sweep reads the check runs of the published `main` with it.
- **Check:** `limen init` and `limen workspace init` check these tools first. When one is missing, Git lacks the feature, or no user scope starts, the command exits with code 4 and names it. When root's install holds another version of Pi or the bridge than these, the command exits with code 4, `ENGINE_VERSION`, naming both versions; `spawn`, `continue` and `group start` refuse the same way. Limen never refuses Claude Code for its version. Each job's record keeps the versions of Pi, the bridge and Claude Code it ran with.

## Install

### 1. Install Limen

Limen runs on the seat from root's release, `/opt/limen`: a checkout of this repository's `main` that root owns and no other account can write. Root makes it once, as phase 4 of [agent-setup.md](seat/agent-setup.md#4--tools-and-logins) gives the commands:

```bash
git clone --branch main <this repository's HTTPS address> /opt/limen
git -C /opt/limen checkout --detach <full sha of a commit of main>
chown -R root:root /opt/limen && chmod -R go-w /opt/limen
ln -sfnT /opt/limen/bin/limen /usr/local/bin/limen
```

The runtime has no npm dependencies, so nothing runs `npm install` or `npm link` there. Each later release is `node /opt/limen/seat/deploy.ts <full sha>`, run as root: it fetches `main` from the checkout's `origin`, refuses a commit that is not on it, and refuses while a job or the research runner runs ([Upgrade](seat/agent-setup.md#upgrade)).

For the coordinator pane in Herdr, the agents' account installs the Pi integration:

```bash
herdr integration install pi
```

Every project on the seat runs the release's code, and no project copies it: `limen` reads `templates/` from the release, and the coordinator's start tool loads Limen's hooks by the absolute path of each entry in `/opt/limen/hook/entry/`. A coordinator keeps the hooks' code it loaded when it started, through `/reload` too, so after a deployment start it again with its start tool ([Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)).

### 2. Start each project

Open a terminal in the project's Git repository. Before you start a worker, the repository must have at least one commit.

```bash
cd /path/to/your-project
limen init
```

`limen init` asks nothing. It writes the two settings files with the values it proposes and prints each value: `.agents/limen/limits.json`, with one job at a time and every module off ([Limits file](#limits-file)), and `.agents/limen/routes.json`, with the routes of the coordinator, the worker and the reviewer ([Routes file](#routes-file)). Check both files, and change a value you do not want, before you commit them.

Before you assign work, define these two files:

- `spec/vision.md`: what the product should do, for whom, and within what scope.
- `.agents/limen/styleguide.md`: how to write and organize the code.

Commit them with the two settings files. Limen reads all four only from the project's published copy, which the owner channel writes after it publishes `main` (see [Owner files](#owner-files)); every job start requires the `maxJobs` of `limits.json` and its role's entry in `routes.json`. `limen init` ends with the same step.

Start the project's coordinator in a Herdr pane with `limen start /path/to/your-project` (see [Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)). Describe the task to the coordinator in plain language, for example:

> Add a settings page. Follow the project vision and coding styleguide.

You can also ask the agent to help define the vision and styleguide before it changes code. The worker's and the reviewer's models, like every role's route, come from `.agents/limen/routes.json`, which the owner changes through the owner channel (see [Routes file](#routes-file) and [Models](#models)).

### What `limen init` does

- **Project files:** It creates the files that the project owns: the vision, the board, the feature lanes, and the styleguide (see [Project files](#project-files)). It does not overwrite existing project files.
- **Owner settings:** In a Git repository it writes `.agents/limen/limits.json` with `maxJobs` 1 and every module off, and `.agents/limen/routes.json` with the coordinator, the worker and the reviewer on `pi-claude/claude-opus-5-5`, at the reasoning levels high, high and xhigh, and the time limits 90 and 60 minutes for the two jobs. It asks nothing, with a terminal or without one, and prints each value it writes, as `created .agents/limen/limits.json (maxJobs 1, every module off)`. A file already at its path keeps every byte and gets a `kept` line. It writes no `testLineCap` and no route of another role: a start of the researcher, the judge or the quality pass refuses until the owner adds its entry ([Routes file](#routes-file)). `limen workspace init` writes neither file, since a workspace has no published copy that a reader would take them from.
- **The hook on `main`:** In a Git repository it writes one git hook, the guard on `main`: a `reference-transaction` hook where git reads it (`git rev-parse --git-path hooks/reference-transaction`, so a `core.hooksPath` outside the tree counts, and every job worktree reads the same file). It refuses, with two lines that name what it refused and the step that takes the change to `main`, a commit or move of `main` that a process of a Limen session makes outside a Limen command, and every move of `main` back but the seat sweep's hold step; the coordinator and each job carry the session's marker, `LIMEN_SESSION`, and a person's shell, which carries none, commits as before. It is a mistake guard, not a boundary: a session can unset the marker, and the owner channel's coverage rule holds whatever passes ([The owner channel](seat/README.md#the-owner-channel)). A hook of the project's own at that place, or a `core.hooksPath` inside the working tree, makes `limen init` refuse before it writes anything (`MAIN_HOOK_FOREIGN`, `MAIN_HOOK_IN_TREE`): chain or move your own hook, then run it again. The hook of the cut map watch is replaced. `limen migrate` writes the hook in an existing project ([Migrate a project](commands.md#migrate-a-project)), and `limen status` names one that is missing, out of date or not Limen's.
- **No file that loads Limen's Pi hooks:** The coordinator's start tool passes every coordinator hook by the absolute path of its entry in the root-owned release, with `--no-extensions` (see [Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)); each hook that a session does not need registers nothing. The group hook and steering do not load in a coordinator: the group hook loads only in a group's member job, since the coordinator, which starts a group, hears the group once by its wake ([Groups](groups.md#rounds)), and steering acts only in a job.
- **Old hook copies:** It deletes old `limen-*.ts` hook copies, so that they cannot load.
- **Leftover files:** `limen status` lists the files that cut features left in the project, among them the project's own copies of the speech register and the role prompts, which nothing reads, the `.pi/extensions/limen.ts` that an older `limen init` wrote, which the start tool never loads, and an `AGENTS.md` that is still the same as the package's coordinator manual. `limen init --drop-leftovers` deletes the files in that list. It keeps a changed `AGENTS.md`, which is the project's own context.

### Limits file

The project's `.agents/limen/limits.json` holds three settings of the owner and the limits of open decisions, review rounds and quality's landings beside the limits with defaults ([Limits](jobs.md#limits)) and the module switches ([Modules](#modules)). It is an owner file, which the owner changes only through the owner channel's `land-owner` ([Owner files](#owner-files)), and Limen reads it only from the project's published copy:

```json
{ "maxJobs": 1, "gateCommand": "npm ci && npm run check", "testLineCap": { "lines": 3500, "path": "test" } }
```

Every key it holds, generated from `LIMIT_KEY_MEANINGS` (`src/project/limits.ts`), with the limit of the [limit registry](#limit-registry) that gives a key its default; a test fails when they differ:

<!-- limits-file:begin -->
- `prepare`: the time a job's `--prepare` command may run, in the `--timeout` form; default: the
    limit `prepare-minutes`
- `toolStall`: the window of the stalled-tool rule, in the `--timeout` form; default: the limit
    `tool-stall-minutes`
- `toolCalls`: the tool starts after which a job ends, a positive integer; default: the limit
    `tool-calls`
- `wakeGrace`: how long a finished job's wake or an open question waits before an alert, in the
    `--timeout` form; default: the limit `wake-grace-minutes`
- `handoffPercent`: the percent of its context window, 1 to 99, at which the coordinator's handoff
    reminders begin; default: the limit `handoff-percent`
- `maxJobs`: required: the most jobs of the project that run at once, an integer of at least 1
- `testLineCap`: the test-line cap of land: at most `lines` lines in the files below `path`; no cap
    without it
- `maxOpenDecisions`: the open questions of kind decision before a worker spawn refuses, a positive
    integer; default: the limit `open-decisions`
- `maxReviewRounds`: the review rounds of a ticket before its review, repair and continue refuse, a
    positive integer; default: the limit `review-rounds`
- `gateCommand`: the project's gate command, which `sh -c` runs at a job's tip after the ticket's
    Checks
- `qualityLandings`: the landings after the newest quality findings at which a quality pass is due,
    a positive integer; default: the limit `quality-landings`
- `modules`: the module switches, one boolean per module; a module it does not set `true` is off
<!-- limits-file:end -->

In detail:

- `maxJobs`, required: an integer of at least 1, the most jobs of the project that run at once. Every job whose state is `starting` or `running` holds a slot, whatever its role: a review, a group's team job and its members, and a GitHub job count too. A start that would pass it, a spawn, a `continue`, `limen github review` and `work` or a team's launch, refuses with `MAX_JOBS` (exit 1), which names `maxJobs`, the file and each job that holds a slot, before it writes anything; `limen group start` refuses when the running jobs and its teams together pass it; the seat sweep's resume after the subscription limit that it holds back is the line `not resumed <id>: … (MAX_JOBS)` and no failure, and stays due for a later run ([Job limit](commands.md#start-and-continue-jobs)). It has no default: while the copy's file is missing, is no JSON object or sets no valid `maxJobs`, every start ends with `LIMITS_FIELD` (exit 4), which names the file, the field, what it expects and the owner channel's `land-owner`, with the ready `limen ask --kind request` for it in `next`. A group run needs a `maxJobs` of at least its teams and the workers they launch.
- `gateCommand`: the project's gate command, a shell command that is not empty, which `sh -c` runs. When a job on a ticket ends done, Limen runs the ticket's `Check` criteria and then this command, as `AC-gate`, unless the job's branch changed only files under `spec/` since it left `main`, at the job's tip in a fresh worktree of its own, so the command installs what the project needs first, as `npm ci && npm run check` does ([Criteria runs](jobs.md#criteria-runs)). It runs on the declared PATH of root's folders, so the project's toolchain is root's, such as root's Node and npm: a command that changes `PATH` or names the agents' account's home, such as one that puts `~/.local/node/bin` first on `PATH`, does not run, and every run records `AC-gate` not run with what the command does. `limen init` does not write it. While the copy's file is missing, is no JSON object or sets no valid `gateCommand`, every run records `AC-gate` not run, with a reason that names the file and the field, and the run is `not run` unless a `Check` failed; `limen migrate --dry-run` names it ([The job record](jobs.md#the-job-record)).
- `maxOpenDecisions`, optional: an integer of at least 1, 2 when the file sets none, the most open questions of kind decision the project holds before a worker spawn refuses with `MAX_OPEN_DECISIONS` ([Questions for the owner](commands.md#questions-for-the-owner)); requests do not count.
- `maxReviewRounds`, optional: an integer of at least 1, 3 when the file sets none, the review rounds of a ticket. Limen counts them from the job records, the archive's included: each review with a verdict and each failed run of the ticket's checks at a job's tip is one, and a job that ended on a limit, a timeout, a stall or an error with neither, a run copied from a parent and a question to the owner are none. Once a ticket's count reaches it, a review, a worker spawn and a `continue` of the ticket refuse with `ROUNDS_SPENT` before they write anything, all but the seat sweep's resume after the subscription limit ([Review rounds](commands.md#start-and-continue-jobs)). `limen init` does not write it.
- `qualityLandings`, optional: an integer of at least 1, 10 when the file sets none, the landings after the newest findings file under `spec/quality/` at which a quality pass is due. While the quality module is on, the seat sweep counts the closing commits of `limen land` and `limen ticket done` on `main` since the commit that added that file, or since the project's first landing with none, and leaves the coordinator the wake `quality` once they reach it ([Seat sweep](commands.md#seat-sweep)). `limen init` does not write it.
- `testLineCap`, optional: `lines`, an integer of at least 1, and `path`, a path in the project with no `..` segment, which git reads as a literal path, so it takes no glob. With it, `limen land` refuses a branch that adds lines in the files below `path` and leaves them over `lines`, stating the excess, with the ready `limen ask --kind request` for a higher cap in `next` (`TEST_LINE_CAP`, [Land and clean up](commands.md#land-and-clean-up)); a branch that removes as many as it adds lands. Without it there is no cap. A sentence `` `test/` holds at most N lines `` in `spec/vision.md` caps nothing; `limen migrate --dry-run` names it, with the `testLineCap` to set, and names a copy whose file sets no valid `maxJobs` ([The job record](jobs.md#the-job-record)).

An entry that Limen ignores, such as a value of the wrong form or a key it does not know, is named in the coordinator's context message, one line each, under `## Ignored limits (.agents/limen/limits.json)`, and in the log of each job, and keeps its default; an ignored `maxJobs` leaves none, so every start refuses, and an ignored `gateCommand` leaves none, so every run's `AC-gate` is not run. No environment variable sets any of these fields.

### Limit registry

The bounds in Limen's code that refuse, cut (with a notice or without), stop, hold back or warn on what a role, the owner or a person gives, reads or runs, an excerpt inside a message, a list cut at a count, a warning about a job or a run after a time (a silence, a quiet job, a deadline) or after a count of runs in a row (a job the seat sweep failed to end, a watched `main` out of reach, a commit that holds publication), the start queue's gate and a time window that decides which jobs a view lists included, generated from the registry of limits (`src/limit-registry.ts`); a test fails when this list differs from it. Not in it: the shown length of a format, such as a commit's 12 characters, a date's 10 or the slug of a job id's 32, which cuts nothing a reader needs; Limen's own timing, which no role or owner acts on: its polls, its retries and waits (how often it tries a step again, a quota resume, a lock), the bounds after which it treats its own claim, lock, cache or reading as stale, and the timeouts of its calls to the network or to a tool and of the connections it carries, such as the egress proxy's idle tunnel; the size of one request it makes, such as a page of check runs; a value `limen init` writes into an owner file, such as a route's time limit, which the owner's file then holds; a read guard of a file only Limen writes, but the job record's (`record-bytes`); and the layout of the help, but its width (`line-width`). Each place reads its value from the registry, and each limit names a test that shows it. A limit with an owner key is the default that the project's limits file may set ([Limits file](#limits-file)). A number of a bound in a package text carries a mark for its maintainers, `<!-- limit: <id> -->` for a limit of this list or `<!-- judgment -->` for a rule of judgment that no code checks, which no message holds. The files `limen init` copies into a project (its styleguide and `spec/`) carry no mark, since a project's files keep their comments in every message; `test/templates.test.ts` lists their lines of a bound with the same marks.

<!-- limits:begin -->
- `context-lines`, 1,000 lines: a project file in a context message is cut there with a notice, and
    land-owner refuses a longer owner file (T-10); enforced at `src/runtime/context-message.ts`
    `boundLines`; `seat/owner-channel.ts` `longFiles`
- `output-bytes`, 16 MiB: a seat tool's program that writes more is ended, so land-owner refuses a
    larger owner file (T-10); enforced at `seat/program.ts` `runProgram`; `seat/owner-channel.ts`
    `largeFiles`
- `job-minutes`, 90 minutes: a job whose start gives it no time limit of its route is ended after
    this, kind timeout (A-059); enforced at `src/runtime/wrapper.ts` `runInternalJob`
- `deadline-steer-percent`, 80 percent: at this share of its time limit a job, and a research run of
    its route's, gets one Limen notice to commit, or give its verdict, report or judgment, now
    (A-059); enforced at `src/runtime/wrapper.ts` `deadlineSteer`; `src/research/engine-run.ts`
    `STEER_PERCENT`
- `tool-calls`, 900 tool calls: a job is ended when it starts one more tool, kind tool-cap, so a
    loop of calls stops; a research run is ended at this count, since its unit hides the limits file
    (A-059); enforced at `src/runtime/wrapper.ts` `toolCallCap`; `src/research/engine-run.ts`
    `TOOL_CALLS`; owner key `toolCalls`
- `tool-stall-minutes`, 3 minutes: a job whose pending tool leaves its scope idle this long is
    ended, kind stall (A-059); enforced at `src/runtime/stalled-tool.ts` `toolStallMs`; owner key
    `toolStall`
- `stall-idle-percent`, 2 percent: a scope whose CPU time grows by less than this share of the wall
    time is idle for the stall rule (A-059); enforced at `src/runtime/stalled-tool.ts` `stallStep`
- `prepare-minutes`, 5 minutes: a job's --prepare command is ended after this, and the job's log
    says it timed out (T-10); enforced at `src/runtime/job-setup.ts` `setUpJob`; owner key `prepare`
- `wake-grace-minutes`, 15 minutes: a finished job's wake that no coordinator takes for this long
    rings no-coordinator to the owner (A-033); enforced at `src/job/wake-delivery.ts` `wakeGraceMs`;
    owner key `wakeGrace`
- `stuck-attempts`, 3 attempts: the alerts ring stuck, and limen status names the job, once the seat
    sweep failed to end it this many times in a row (T-02); enforced at `src/job/record.ts`
    `escalatedStuck`
- `failed-runs`, 15 runs: the alerts ring once this many runs in a row failed to reach a watched
    main, to publish through the owner channel or to read check runs (T-02); enforced at
    `seat/main-watch.ts` `UNWATCHED_AFTER`
- `held-commit-runs`, 2 runs: the alerts ring uncovered-commit, or publish:diverged, once this many
    runs of the owner channel found the same commit held (T-22); enforced at `seat/alerts.ts`
    `BLOCKED_AFTER`
- `handoff-percent`, 30 percent: from this share of its context window the coordinator gets a
    reminder to hand off (A-034); enforced at `hook/handoff.ts` `registerReminder`; owner key
    `handoffPercent`
- `handoff-step-percent`, 10 percent: after a reminder the coordinator gets the next one once its
    context grows by this share (A-034); enforced at `hook/handoff.ts` `registerReminder`
- `line-width`, 100 characters: a line of a view Limen generates (the help, limen status, the
    footer, outcome.md, an alert, a unit, the board) is at most this wide (T-10); enforced at
    `src/parser.ts` `WIDTH`; `src/spec/ticket-outcome.ts` `OUTCOME_WIDTH`;
    `src/runtime/foreign-work.ts` `foreignWorkLines`; `seat/alerts.ts` `alertLine`;
    `src/platform/systemd-units.ts` `renderUnit`; `src/spec/board.ts` `BOARD_WIDTH`;
    `src/project/owner-view.ts` `OWNER_WIDTH`; `src/word-cut.ts` `wrappedView`
- `group-reserve-seconds`, 60 seconds: group start refuses a --timeout this short or shorter, since
    the teams keep this long to wrap up (T-10); enforced at `src/job/group-control.ts`
    `groupSettings`
- `group-minutes`, 90 minutes: a group started with no --timeout has this long, its one deadline for
    every round (A-075); enforced at `src/job/group-control.ts` `groupStartOptions`
- `title-characters`, 78 characters: ticket new and the rules of a ticket a command commits refuse a
    longer title, the room a board's line of Proven leaves it (T-10); enforced at
    `src/spec/ticket-rules.ts` `TITLE_MOST`
- `title-quote-characters`, 40 characters: the refusal of a title too long quotes this much of it,
    then an ellipsis (T-22); enforced at `src/spec/ticket-rules.ts` `TITLE_QUOTED`
- `label-characters`, 40 characters: a job's whole label, its ticket's title or its task's first
    line cut at a word with … to fit (T-24); enforced at `src/job/label.ts` `jobLabel`
- `github-answer-characters`, 1,600 characters: github resolve refuses a longer no-job answer, and
    the poller posts none (T-10); enforced at `src/integrations/github-claims.ts`
    `recordNoJobAnswer`; `src/integrations/github-poller.ts` `takeAnswer`
- `github-request-characters`, 24,000 characters: github show cuts a request's text there, says how
    much it left out and names the thread (T-10); enforced at `src/integrations/github-copy.ts`
    `requestBlocks`
- `github-title-characters`, 500 characters: a GitHub claim keeps this much of its thread's title,
    which github show prints, and a line naming the thread (T-10); enforced at
    `src/integrations/github-poller.ts` `newClaim`
- `github-body-characters`, 6,000 characters: a GitHub claim keeps this much of its thread's body,
    which github show prints, and a line naming the thread (T-10); enforced at
    `src/integrations/github-poller.ts` `newClaim`
- `github-discussion-characters`, 12,000 characters: a GitHub claim keeps this much of its thread's
    discussion, which github show prints, and a line naming the thread (T-10); enforced at
    `src/integrations/github-poller.ts` `newClaim`
- `github-comment-characters`, 4,000 characters: a GitHub claim keeps this much of the comment that
    asked for Limen, and a line naming that comment (T-10); enforced at
    `src/integrations/github-poller.ts` `newClaim`
- `github-fragment-characters`, 1,600 characters: a terminal GitHub comment in a private repository
    carries at most this much of the job's result or log (T-10); enforced at
    `src/integrations/github-outbound.ts` `terminalComment`
- `github-log-lines`, 10 lines: a terminal GitHub comment of a job that wrote no result takes this
    many last lines of its log (T-10); enforced at `src/integrations/github-outbound.ts`
    `evidenceOf`
- `job-token-characters`, 8 characters: a job command takes a job's full id or the token of this
    many hex characters that ends it (T-20); enforced at `src/job/id.ts` `TOKEN_FORM`;
    `src/job/reference.ts` `problemOf`; `src/job/job.ts` `jobToken`
- `note-words`, 120 words: spawn --note refuses a longer lead for the job's task, and land --note a
    longer note for the closed ticket's outcome.md (T-07); enforced at `src/job/spawning.ts`
    `leadSection`; `src/job/landing.ts` `checkNote`
- `open-decisions`, 2 questions: a worker spawn refuses while this many questions of kind decision
    are open (T-05); enforced at `src/owner/questions.ts` `holdOpenDecisions`; owner key
    `maxOpenDecisions`
- `review-rounds`, 3 rounds: a review, a repair or a continue of a ticket refuses once its reviews
    with a verdict and failed runs of its checks count this many, plus each one more round the owner
    gave (A-015); enforced at `src/job/rounds.ts` `requireRoundLeft`; owner key `maxReviewRounds`
- `quality-landings`, 10 landings: the seat sweep leaves the coordinator a quality wake once this
    many landings follow the newest findings file (A-071); enforced at
    `src/project/quality-window.ts` `dueWindow`; owner key `qualityLandings`
- `ticket-words`, 500 words: a ticket check refuses a longer body, without its front matter, fenced
    code and ## Acceptance (T-22); enforced at `src/spec/ticket-rules.ts` `lengthProblems`
- `scope-fewest-bullets`, 3 bullets: a ticket check refuses a ## Scope with fewer list items (T-22);
    enforced at `src/spec/ticket-rules.ts` `countProblems`
- `scope-most-bullets`, 6 bullets: a ticket check refuses a ## Scope with more list items (T-22);
    enforced at `src/spec/ticket-rules.ts` `countProblems`
- `out-of-scope-fewest-bullets`, 2 bullets: a ticket check refuses a ## Out of scope with fewer list
    items (T-22); enforced at `src/spec/ticket-rules.ts` `countProblems`
- `out-of-scope-most-bullets`, 4 bullets: a ticket check refuses a ## Out of scope with more list
    items (T-22); enforced at `src/spec/ticket-rules.ts` `countProblems`
- `check-minutes`, 30 minutes: a criteria run stops a Check with no [timeout] of its own, and the
    gate, after this, and it fails (A-031); enforced at `src/spec/acceptance.ts`
    `CHECK_TIMEOUT_MINUTES`
- `check-tail-lines`, 20 lines: a criterion's record keeps this many last lines of its output, and
    its output file the whole (T-10); enforced at `src/job/criteria-output.ts` `outputTail`
- `check-tail-bytes`, 4 KiB: a criterion's record keeps at most this many last bytes of its output,
    and its output file the whole (T-10); enforced at `src/job/criteria-output.ts` `outputTail`
- `check-wake-runs`, 5 runs: the check wake's header names the jobs command of this many failed runs
    of a commit, then how many more failed, which its checks page lists (T-10); enforced at
    `src/project/project-wake.ts` `checkHeader`
- `proven-tickets`, 10 tickets: the board's Proven names this many newest landed tickets, then one
    line counts the earlier ones (T-23); enforced at `src/spec/board.ts` `PROVEN_SHOWN`
- `dropped-tickets`, 3 tickets: the board's Dropped names this many newest dropped tickets (T-23);
    enforced at `src/spec/board.ts` `DROPPED_SHOWN`
- `estimate-tickets`, 10 tickets: limen ticket new --estimate lists this many closed tickets with a
    work time, the last landed first, then one line counts the earlier ones (T-10); enforced at
    `src/spec/ticket-folders.ts` `ESTIMATE_TICKETS`
- `record-bytes`, 1 MiB: a job's record.json larger than this is refused as damaged, before it is
    read (T-10); enforced at `src/job/record.ts` `readRecord`
- `result-characters`, 8,000 characters: show --result and handoff show cut a longer text there,
    with what they left out and where the whole is (A-008); enforced at `src/job/result.ts`
    `resultView`; `src/project/handoff-archive.ts` `noteLines`
- `verdict-bytes`, 64 KiB: a reviewer's result larger than this gives no verdict, since a cut could
    hide it (A-013); enforced at `src/job/result.ts` `verdictSource`
- `share-characters`, 4,000 characters: group share refuses a longer finding, which a team links
    instead (T-10); enforced at `src/job/group-events.ts` `shareOperation`
- `research-question-characters`, 2,000 characters: research submit refuses a longer question before
    it is queued for the research account (T-10); enforced at `src/research/scanner.ts`
    `QUESTION_CHARACTERS`
- `research-random-characters`, 20 characters: research submit refuses a question with a word of a
    random key's form: a digit and a letter, this many characters or more and research-random-bits a
    character or more; it reads no URL and no word of only hexadecimal digits (T-10); enforced at
    `src/research/scanner.ts` `RANDOM_CHARACTERS`
- `research-random-bits`, 3.5 bits: research submit refuses a question with a word of a random key's
    form: a digit and a letter, research-random-characters or more and this much Shannon entropy a
    character or more (T-10); enforced at `src/research/scanner.ts` `RANDOM_BITS`
- `research-slug-characters`, 40 characters: a research question's folder name takes the slug of its
    words cut at a word within this length (T-10); enforced at `src/research/requests.ts`
    `SLUG_CHARACTERS`
- `research-request-bytes`, 16 KiB: the research account's scan removes a larger file of the spool
    as no request, since the submit writes none so large, and reads no more of it (T-10); enforced
    at `src/research/requests.ts` `REQUEST_BYTES`
- `research-run-minutes`, 180 minutes: the research runner's unit is stopped after this
    (TimeoutStartSec=), so a run whose route's timeout and stop grace exceed it fails before its
    engine starts, kind launch (T-10); enforced at `seat/units.ts` `RUN_BOUND_SECONDS`;
    `src/research/engine-run.ts` `RUN_BOUND_MS`
- `research-end-bytes`, 1 MiB: the research scan collects a larger end file of a run as failed, kind
    internal, and reads no more of it; the runner reads no larger hand-off (T-10); enforced at
    `src/research/runs.ts` `RUN_FILE_BYTES`
- `research-sources`, 20 sources: the research scan fetches at most this many cited sources of a
    report and records the rest failed; its unit is stopped after 120 s and this many times
    research-fetch-seconds (T-10); enforced at `src/research/fetch.ts` `SOURCES`
- `research-source-bytes`, 5 MiB: the research scan records a cited source with a larger body failed
    and keeps none of it, and the reader of a run's fetched sources reads no larger file (T-10);
    enforced at `src/research/fetch.ts` `SOURCE_BYTES`; `src/research/runs.ts` `SOURCE_BYTES`
- `research-fetch-seconds`, 60 seconds: the research scan ends the fetch of a cited source, its
    redirects, or its repository's clone and read, after this and records it failed (T-10); enforced
    at `src/research/fetch.ts` `KEY_MS`
- `research-fetch-hops`, 5 redirects: the research scan follows at most this many redirects of a
    cited URL, each to a URL the question's sources cover, and records it failed past them (T-10);
    enforced at `src/research/fetch.ts` `HOPS`
- `research-reason-characters`, 200 characters: a filed research report's or judgment's header cuts
    a guessed citation's reason, which names the cited source as the model wrote it, to this length
    with a visible … (T-10); enforced at `src/job/filing.ts` `REASON_CHARACTERS`
- `research-results-days`, 14 days: the research scan removes, once a day, a question's results and
    refusal older than this, but those of a question it still runs; a result the agents' sweep has
    not filed by then is lost (T-10); enforced at `seat/research-account.ts` `RESULTS_MS`
- `sleep-seconds`, 30 seconds: the coordinator's session refuses a Bash sleep this long or longer,
    since Limen wakes it (T-34); enforced at `src/runtime/mistake-guard.ts` `sleepRefusal`
- `bash-call-seconds`, 120 seconds: a coordinator's Bash call that is not one limen command is ended
    after this (T-34); enforced at `src/runtime/mistake-guard.ts` `callTimeout`
- `status-days`, 7 days: limen status counts a job that ended earlier as older, and limen status
    --all shows it (T-10); enforced at `src/project/summary.ts` `scanJob`
- `signal-events`, 3 events: limen stats --signals shows a recurring pattern only from this many
    events, and a week of its cost trend only from this many landed tickets (T-10); enforced at
    `src/job/signals.ts` `SIGNAL_MIN`
- `signal-weeks`, 8 weeks: limen stats --signals shows the cost per landed ticket of this many
    latest weeks that reach its minimum (T-10); enforced at `src/job/signals.ts` `COST_WEEKS`
- `forecast-lands`, 5 landings: limen forecast refuses while the records hold fewer lands with a
    ticket and a lead time (T-10); enforced at `src/job/forecasting.ts` `HISTORY_MIN`
- `forecast-trials`, 10,000 trials: limen forecast of several tickets runs its simulation of the
    history's days this many times (T-10); enforced at `src/job/forecasting.ts` `TRIALS`
- `foreign-work-characters`, 300 characters: the seat sweep's report of foreign work keeps this much
    of a timer, crontab or at line or an engine's command (T-10); enforced at
    `src/runtime/foreign-work.ts` `kept`
- `picture-files`, 10,000 files: the picture check reads this many map files and reports more as an
    error (T-10); enforced at `src/picture/dataset.ts` `readDataset`
- `picture-summary-characters`, 200 characters: a picture place's summary, its body's first
    sentence, is cut at a word to this many, with an ellipsis (T-10); enforced at
    `src/picture/picture-model.ts` `firstSentence`
- `picture-reason-characters`, 160 characters: the picture page shows this much of the reason of a
    job that failed or was stopped (T-10); enforced at `src/picture/activity.ts` `jobActivity`
- `quiet-minutes`, 5 minutes: the picture page shows a live job as quiet, not working, once it has
    had no event this long (T-10); enforced at `src/picture/activity.ts` `QUIET_MS`
- `check-quiet-minutes`, 15 minutes: the picture page shows a live job that runs a test or check
    command as quiet after this long instead (T-10); enforced at `src/picture/activity.ts`
    `CHECK_QUIET_MS`
- `finished-shown-minutes`, 60 minutes: the picture page lists a finished job for this long after
    its end, then leaves it out (T-10); enforced at `src/picture/activity.ts` `FINISHED_SHOWN_MS`
- `tool-detail-characters`, 80 characters: a job's log keeps this much of a tool call's command or
    path, and the picture page shows as much of it (T-10); enforced at `src/runtime/stream.ts`
    `toolDetail`; `src/picture/activity.ts` `commandDetail`
- `github-excerpt-characters`, 1,200 characters: a GitHub claim's discussion keeps this much of each
    comment, with a note that it is an excerpt (T-10); enforced at
    `src/integrations/github-poller.ts` `writersOnly`
- `github-listing-characters`, 3,500 characters: a GitHub claim's discussion keeps a listing's
    comments until they hold this much, then names the thread (T-10); enforced at
    `src/integrations/github-poller.ts` `writersOnly`
- `github-listing-comments`, 100 comments: a GitHub claim's discussion reads this many first
    comments of a listing, and a line says more may exist (T-10); enforced at
    `src/integrations/github-poller.ts` `discussionOf`
- `github-receipt-characters`, 250 characters: the receipt of a GitHub claim whose handoff Herdr did
    not confirm keeps this much of Herdr's words (T-10); enforced at
    `src/integrations/github-poller.ts` `unconfirmedReceipt`
- `github-unconfirmed-seconds`, 90 seconds: a GitHub claim whose accepted prompt has shown no job
    this long gets a notice on its thread that none started (T-10); enforced at
    `src/integrations/github-poller.ts` `reconcileWithoutJob`
- `team-reason-characters`, 240 characters: a group's result for its coordinator keeps this much of
    the reason a team did not finish (A-075); enforced at `src/job/group-rounds.ts` `teamEnding`
- `group-delivery-events`, 8 events: one delivery of a group's events to a member holds this many,
    and says how many wait (A-075); enforced at `src/job/group-events.ts` `acceptBatch`
- `group-delivery-characters`, 8,000 characters: one delivery of a group's events holds at most this
    much of their text, but its first event whole (A-075); enforced at `src/job/group-events.ts`
    `acceptBatch`
- `steer-log-characters`, 120 characters: a job's log names a delivered steer by this much of its
    first line, the last an ellipsis (A-028); enforced at `hook/steering.ts` `preview`
- `start-wakes`, 3 wakes: a coordinator that starts with more owed wakes than this gets them as one
    summary (A-033); enforced at `hook/wake.ts` `SUMMARY_ABOVE`
- `tab-jobs`, 3 jobs: the coordinator's status line and tab title name this many jobs of a kind and
    count the rest (T-10); enforced at `hook/wake.ts` `jobDisplay`
- `status-value-characters`, 160 characters: limen status and the human view of limen show cut a
    longer label, branch or tool, the last an ellipsis (T-10); enforced at `src/job/listing.ts`
    `displayed`
- `status-tool-characters`, 24 characters: the line of a running job shows this much of the tool it
    runs, the last an ellipsis (T-10); enforced at `src/job/view.ts` `runningFacts`
- `silence-seconds`, 90 seconds: limen status and limen show warn that a running job is silent once
    its log has had no line this long (T-10); enforced at `src/job/view.ts` `runningFacts`;
    `src/project/summary.ts` `runningAttention`
- `silence-red-minutes`, 5 minutes: limen show in a terminal paints that warning red once a running
    job's log has had no line this long (T-10); enforced at `src/job/view.ts` `runningFacts`
- `log-tail-lines`, 20 lines: the human view of limen status and limen show shows this many last
    lines of a job's log (T-10); enforced at `src/job/listing.ts` `readLog`
- `log-tail-bytes`, 4 KiB: the human view shows at most this many last bytes of those lines, after a
    line that marks the cut (T-10); enforced at `src/job/listing.ts` `readLog`
- `reference-candidates`, 10 jobs: a refused job reference lists this many matching jobs, newest
    first, and counts the rest (T-20); enforced at `src/job/reference.ts` `listed`
- `reference-hint-characters`, 3 characters: a refused job reference shorter than this lists no job
    by an end of its id or a start of its label (T-20); enforced at `src/job/reference.ts` `hints`
- `changed-paths`, 5 paths: the change a read-only job made to its worktree names this many changed
    paths and counts them all (T-10); enforced at `src/job/read-only.ts` `difference`
- `named-files`, 20 files: a refusal of land or land-owner for owner files names this many of them
    and counts the rest (T-10); enforced at `src/job/landing.ts` `checkOwnerFiles`;
    `seat/owner-channel.ts` `named`
- `failure-tail-lines`, 20 lines: the failure of a git hook that rejects or of a deploy's
    verification holds this many last lines of output (T-10); enforced at `src/spec/lanes.ts`
    `passHook`; `seat/deploy.ts` `verify`
- `quoted-value-characters`, 40 characters: a message about a value Limen refuses, or one a
    migration does not know, quotes this much of it (T-10); enforced at `src/boundary.ts` `cut`;
    `src/job/migration.ts` `migrateFolder`
- `ticket-quote-characters`, 60 characters: a problem of a ticket check quotes this much of its
    line, the last an ellipsis (T-22); enforced at `src/spec/acceptance.ts` `quoted`
- `ask-fewest-options`, 2 options: limen ask refuses a decision with fewer options (T-05); enforced
    at `src/owner/question-changes.ts` `checkedParts`
- `ask-most-options`, 3 options: limen ask refuses a decision with more options (T-05); enforced at
    `src/owner/question-changes.ts` `checkedParts`
- `gh-reason-characters`, 200 characters: a failed read of the published commit's check runs keeps
    this much of the last line gh said (T-10); enforced at `src/runtime/checks-step.ts`
    `callFailure`
- `engine-line-characters`, 200 characters: a job or a research run whose route's provider has no
    login fails, kind launch, with this much of the engine's first stderr line, cut at a word, the
    last an ellipsis (A-116); enforced at `src/runtime/engine-login.ts` `noLoginLine`
- `ranked-units`, 3 units: the start queue's diagnosis names this many largest units by memory and
    by CPU (A-036); enforced at `src/runtime/queue-diagnosis.ts` `ranked`
- `queue-diagnosis-minutes`, 30 minutes: a job that waits this long in the start queue gets a
    diagnosis its coordinator hears; the seat's start-gate.json may set another (A-036); enforced at
    `src/runtime/queue-reading.ts` `DEFAULT_WAIT`
- `queue-fail-hours`, 2 hours: a job that waits this long in the start queue ends failed; the seat's
    start-gate.json may set another (A-036); enforced at `src/runtime/queue-reading.ts`
    `DEFAULT_WAIT`
- `queue-cpu-idle-percent`, 25 percent: a job waits in the start queue while the seat's CPU is less
    idle than this; the seat's start-gate.json may set another (A-036); enforced at
    `src/runtime/queue-reading.ts` `DEFAULT_GATE`
- `queue-memory-free-percent`, 20 percent: a job waits in the start queue while less than this share
    of the seat's memory is free; the seat's start-gate.json may set another (A-036); enforced at
    `src/runtime/queue-reading.ts` `DEFAULT_GATE`
- `queue-settle-seconds`, 60 seconds: a job waits in the start queue until this long after the
    seat's last start; the seat's start-gate.json may set another (A-036); enforced at
    `src/runtime/queue-reading.ts` `DEFAULT_GATE`
- `egress-target-characters`, 260 characters: the egress proxy's log line shows this much of a
    refused target or method, above a DNS name's 253 (T-10); enforced at `seat/egress-proxy.ts`
    `shortened`
- `egress-head-bytes`, 8 KiB: the egress proxy refuses a request head longer than this, its empty
    line included (T-10); enforced at `seat/egress-proxy.ts` `HEAD_LIMIT`
- `bridge-excerpt-bytes`, 60 bytes: the bridge contract's mismatch shows this many bytes of each
    side from the first byte that differs (T-31); enforced at `seat/bridge-contract.ts` `excerpt`
<!-- limits:end -->

### Routes file

The project's `.agents/limen/routes.json` gives each role its route: the provider, the model and the reasoning level Pi runs it with, and for every job role but `team`, whose entries have none, its time limit in the `--timeout` form, such as `90m`. It is an owner file, which the owner changes only through the owner channel's `land-owner` ([Owner files](#owner-files)), and Limen reads it only from the project's published copy, at each start, and for a research question when the research account queues it, so a published change reaches the next job or question and never a running one:

```json
{
  "coordinator": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high" },
  "worker": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "90m" },
  "reviewer": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "xhigh", "timeout": "60m" },
  "researcher": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" },
  "judge": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" },
  "quality": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" },
  "team": [
    { "provider": "openai-codex", "model": "gpt-6.1-sol", "thinking": "high" },
    { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high" }
  ]
}
```

- `coordinator` is the project's coordinator, which its start tool runs ([Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)); `worker` and `reviewer` are the jobs of `limen spawn worker FNNN` and `limen spawn reviewer FNNN`, and their routes run the GitHub module's `github work` and `github review` too; `researcher`, `judge` and `quality` are the roles of the research and quality modules; the research runner alone starts a question's researchers and judge on their routes, so `limen spawn` and `limen continue` of either role refuse with `ROLE_BY_RUNNER` before they read this file ([Start and continue jobs](commands.md#start-and-continue-jobs)).
- `researcher` is one route, on which both researchers of a research question run, or a list of two routes, one per researcher, the first for run 1 and the second for run 2, each with `provider`, `model`, `thinking` and `timeout`, so the second opinion may come from another model, such as `"researcher": [{ "provider": "openai-codex", "model": "gpt-6.1-sol", "thinking": "high", "timeout": "45m" }, { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" }]`; a file of one route stays valid. The research account's scan reads the researchers' routes and the `judge`'s when it queues a question, and refuses the question with `ROUTE_MISSING`, naming the copy's file and the field, while either entry is missing, the list holds another number of routes, or an entry lacks a field or holds one of another form, such as `researcher.1.timeout` for the second researcher's; the queued question keeps the three routes for its three runs ([Research](seat/README.md#research)). A field of a list's entry that no job route has is ignored, and the coordinator's context message names it.
- `team` is a list of routes, one per team of a group, `team-1` first, each with `provider`, `model` and `thinking` and no `timeout`, since every team runs on its group's `--timeout` ([Groups](groups.md#start)). Only a group start that records a new run reads it, so a project needs it only with the group module on, which `limen init` leaves off: with the module on, such a start whose copy's file has no `team` key, an empty list or an entry that lacks a field or holds one of another form refuses with `ROUTE_MISSING` (exit 4), naming the copy's file and the field, such as `team.0.provider` for the first team's, with the ready `limen ask --kind request` for it in `next`. The group's run records each team's route, which the team's jobs and their workers take, and the same start run again on that open run, as after `GROUP_PARTIAL_START`, starts its teams on those routes and reads no routes file; `group start`'s `--team` exits 2 with `REMOVED`. A field of an entry that is no route's field, such as `timeout`, is ignored, and the coordinator's context message names it.
- Each field is one word, and a job role's `timeout` takes the `--timeout` form. A start reads only its own role's entry: while the copy's file is missing, is no JSON object, or lacks the role or one of its fields, or a field holds another form, the start refuses with `ROUTE_MISSING` (exit 4), and the coordinator's start with `COORDINATOR_ROUTE` (exit 4), before anything is written, each naming the copy's file, the role and the field and the owner channel's `land-owner`; a start's `next` is the ready `limen ask --kind request` for that entry or field, which the coordinator asks the owner with, and the coordinator's start's is null. There is no default route and no fallback model.
- A key that is no role and a field a role does not have, such as `engine` (Pi is the only engine), are ignored, and the coordinator's context message names each, one line each, under `## Ignored routes (.agents/limen/routes.json)`.
- No flag and no environment variable sets a route: `--engine`, `--provider`, `--model`, `--thinking` and `--timeout` exit 2 with `REMOVED` ([Routes](commands.md#start-and-continue-jobs)), and `LIMEN_WORKER_MODEL` is no longer read. A continuation, and the seat sweep's resume after the subscription limit, runs on its parent's recorded route and time limit; a record that lacks a part takes it from the role's entry here. The job's record keeps the route each job ran on, with its time limit, and `limen stats` counts the jobs by route.
- `limen migrate --dry-run` names a copy with no routes file, and each of the coordinator's, the worker's and the reviewer's entries it lacks ([The job record](jobs.md#the-job-record)). It names a `keeper` entry too, the route of the cut spec role, which no start reads, with the line `keeper route in .agents/limen/routes.json: no longer read; remove it through the owner channel`; until the owner removes it, the coordinator's context message names it among the ignored routes.

### Modules

The optional modules, each off by default, generated from `MODULES` and `MODULE_SUMMARIES` (`src/project/modules.ts`); a test fails when they differ:

<!-- modules:begin -->
- `github`: answer @limen mentions on GitHub pull requests
- `group`: several agents on one ticket
- `picture`: the architecture map check and the job activity feed
- `workspace`: a folder outside Git with several Git repositories; each job works in one (--repo)
- `research`: questions answered from the sources they name
- `quality`: a pass over the work landed since the last findings file, which writes one under
    spec/quality/
<!-- modules:end -->

The research module's `limen research submit` queues a question whose sources it names for the research account, whose runner runs the question's two researchers and then its judge, one after the other, and Limen files the two reports and the judgment in `spec/research/<folder>/` on `main` ([Research questions](commands.md#research-questions)). The owner switches a module on in the project's `.agents/limen/limits.json`, an owner file, through the owner channel's `land-owner` ([Owner files](#owner-files)), with one boolean per module in the field `modules`:

```json
{ "modules": { "group": true } }
```

Limen reads the switches only from the project's published copy, `/var/lib/limen/published/<id>`, never from the checkout, which every job can write, so no job switches a module on (see [Project files](#project-files)); a switch made only in the checkout switches nothing, and `limen migrate --dry-run` names it. A module that is off adds no text to the context messages and loads no hook. Its commands, and a spawn or continuation of its roles (`quality` for the quality pass, a group's team for groups), refuse with `MODULE_OFF`, which names the copy's file, the field and the owner channel's `land-owner`; its `next` is the ready `limen ask --kind request` for the switch, which the coordinator asks the owner with ([Questions for the owner](commands.md#questions-for-the-owner)); each refuses before it writes anything. The research module's roles, `researcher` and `judge`, which the research runner alone starts, refuse a spawn and a continuation with `ROLE_BY_RUNNER` before the switch is read, whether it is on or off ([Start and continue jobs](commands.md#start-and-continue-jobs)). A project with no published copy has no switch on: a module's command, and a spawn or a continuation there, end with `NO_PUBLISHED_COPY` (exit 4), which names the copy, before they write anything. A workspace without Git has no published `main` and so no copy, so its module cannot be switched on ([Adjacent-repository workspaces](#adjacent-repository-workspaces)). The seat's `github poll` does not refuse: it skips a project whose `github` switch is off and names it, and names a project with no copy as failed, while every other `limen github` command refuses. A name that is no module, or a value that is not `true` or `false`, is ignored, and the module stays off. A limits file that is there but cannot be read, such as a folder at its path or a file the account may not read, is no missing file: a command ends with `LIMITS_UNREADABLE` (exit 4) naming the copy's file, a running job ends failed, kind `internal`, and `github poll` names that project as failed. `limen --help` marks each module `[on]` or `[off]` from the published copy of the project at the working directory, every module `[off]` where there is no copy, and `limen migrate --dry-run` lists the modules a project uses. After them both runs of `limen migrate` name what the groups of an older Limen left, and change none of it: `group leads: .limen/group-leads/ is left over from the lead hook, which Limen no longer runs, and nothing reads it; remove it`, and for each group run neither stopped nor closed, `group <id> (<feature>): neither stopped nor closed; run limen group stop <id>, then limen group close <id>, before the deployment`, which runs with no job; a run whose file does not read is named with its code.

When a switch takes effect, once the owner channel has published it:

- A command reads the file at each use, so it follows a published switch at once.
- The specs reminder after an edit under `spec/` reads the switches at each tool result, so it follows a published switch at once too.
- The context message is fixed for a session, so its module text changes only in a new session.

Switch `group` off only while no group run is open: the commands of an open run refuse once the module is off, and its members keep their hooks.

### The coordinator session

The agent you talk to is the coordinator. Give it the task in plain language. It manages Limen jobs and reports the results in that session.

**Roles**

- Ordinary `limen spawn` starts workers and reviewers. It does not start a coordinator.
- The project's registered coordinator is every group's coordinator: only it starts, stops, lands and closes a group. Follow the [group setup](groups.md#start) before you use `limen group start`.

**Herdr layout**

- Limen opens each job's tab in a Herdr space of the job's role for the project, which it makes when Herdr lists none, labelled `<project folder> <role>s · <project root>`, such as `shop workers · /home/<account>/shop`. Two spaces of that label are a Herdr state in which no tab can be placed: the job then runs with no tab and its log says why, and `limen open` exits 4 with `HERDR_FAILED`.
- The coordinator's start tool names its tab with the project's folder name (`shop`). Limen adds ` · N running` to that name while its jobs run, and ` · N finished` for the jobs that finished since the owner's last message.
- Job tabs get their names from the job's label (see [Job IDs and labels](jobs.md#job-ids-and-labels)).
- The coordinator manual (`templates/manual.md`) always comes from the package: a project `AGENTS.md` is project context beside it, never in its place.

### Project skills

Jobs load no skill a project adds: each job's engine runs with `--no-skills`, and a role loads only the skills its entry in the role table (`src/runtime/roles.ts`) names, which no role does now. Pi's `--no-skills` still loads the skills that a package given with `--extension` declares; the extensions Limen selects itself, its hooks and the bridge, declare none, so only a package you select with `--extension` can bring a skill into a job (see Pi extensions in [Start and continue jobs](commands.md#start-and-continue-jobs)). The coordinator that its start tool starts loads none either: its engine runs with `--no-skills` and the coordinator session's entry beside the role table names no skill, and with `--no-approve` Pi does not trust the project, so its `.agents/skills/` and `.pi/skills/` stay unread.

## Models

Use this reference when you need to set model choices or run commands yourself.

Each role's provider, model, reasoning level and time limit come from the project's routes file, `.agents/limen/routes.json`, an owner file of the published copy ([Routes file](#routes-file)). The coordinator passes no route on a command line, and no flag or environment variable gives one; a route changes only by a change of that file through the owner channel.

### Package fallbacks

There is no fallback for a route: a start whose role has no route in the routes file refuses ([Routes file](#routes-file)).

**Engine.** Every job runs Pi from root's install of the engine (below): the Node that runs Limen runs Pi's CLI file, so a job finds neither `pi` nor the `node` that runs it on its `PATH`. Pi is the only engine, so no command takes `--engine`. Old job records without an engine stay on Pi. A continuation keeps its parent's engine, and refuses a parent recorded with a removed engine.

**Model.** A job's model is its role's in the routes file, a continuation's its parent's recorded one; nothing falls back to a built-in model.

**The engine's install.** Root installs Pi, the bridge and Claude Code by npm into its folder `/opt/limen-engine` with the seat step `node /opt/limen/seat/engine-setup.ts install --account <agents>`, which also makes the job agent folder there, with Pi's store of logins as root's link to a store of the agents' account in `/var/lib/limen-engine-auth`, since Pi locks the store at every read ([The job agent folder](jobs.md#a-jobs-environment)); the seat's own steps are in [Seat bring-up](seat/README.md#engine). A job runs only these paths, never a `pi` on `PATH` or a package in the account's home, which a job could replace:
- Pi's CLI file: `/opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`;
- the bridge's folder: `/opt/limen-engine/node_modules/@vanillagreen/pi-claude-bridge`;
- Claude Code: the `claude` entry of the `bin` of `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/package.json`, which the job agent folder's `claude-bridge.json` names;
- the job agent folder: `/opt/limen-engine/pi-agent`.

`limen init` checks Pi's CLI file there, and the versions that the package.json files of Pi and the bridge name. `spawn`, `continue` and `group start` refuse with exit code 4 before any job exists, first when the Node that runs Limen, with every folder above it up to `/`, is not owned by root or is writable by its group or by others (`ENGINE_UNSAFE`) or a part of its path is gone (`ENGINE_MISSING`), naming its path and root's Node, `/usr/bin/node`, to start Limen with ([The engine's checks](jobs.md#a-jobs-environment)); then when Pi's CLI file or its package.json is missing (`ENGINE_MISSING`) or, on a `pi-claude` route, the bridge's folder or its package.json is (`BRIDGE_MISSING`); when the install's folder, Pi's CLI file or, on a `pi-claude` route, the bridge's folder, with every folder above it up to `/`, is not owned by root or is writable by its group or by others (`ENGINE_UNSAFE`); and when Pi or, on a `pi-claude` route, the bridge is another version than Limen supports (`ENGINE_VERSION`). The message names the path, or both versions, and the seat step.

**The `pi-claude` bridge.** A `pi-claude` model runs on the Claude Code bridge, which Limen names with `--extension`, because jobs otherwise start with `--no-extensions`. Pi loads the bridge's folder of root's install, by its package.json, and takes `--provider pi-claude --model claude-opus-5-5` or `--model pi-claude/claude-opus-5-5` as given. Spawn and continue run no `pi auth check`; `LIMEN_PREFLIGHT` is no longer read.

**Auth.** A job's Pi keeps its store of logins at the job agent folder's `auth.json`, root's link to the agents' store in `/var/lib/limen-engine-auth` ([Engine](seat/README.md#engine)). On a `pi-claude` route the bridge runs Claude Code on the agents' own Claude Code login, which the owner makes once on the seat (phase 4 of [agent-setup.md](seat/agent-setup.md#4--tools-and-logins)). Limen writes no login into either.

### Personal model routes and Pi extensions

A job's provider, model and reasoning level are its role's in the routes file ([Routes file](#routes-file)); a selected extension can serve the provider or the model a route names, but it never chooses the route. Keep personal extension paths outside shared project Git. A job loads a selected extension only from root's folders: its real path and every folder above it, and for a package directory every entry below it, must be owned by root and writable by neither group nor others, so on the seat an extension goes under a folder root makes, never into the agents' home, and a copy into it gives every file to root (`cp -a` and `rsync -a` keep the agents' account as owner); any other path is refused with `BAD_EXTENSION`, which names the first part or entry that is not root's alone. Limen does not parse aliases, scan installed packages, or choose a route from installation alone; the one package it looks up is the `pi-claude` bridge above, by its fixed name. Resolve conflicts with project policy before launching; do not silently substitute an engine, provider or model.

For a Pi worker, pass each selected path explicitly; the job runs on the worker's route of the routes file:

```text
limen spawn worker FNNN --extension /path/to/trusted-entry.ts
```

`--extension` accepts local files and package directories. Limen does not install or import them; Pi loads them. A directory can expose several extensions and other package resources, so prefer the exact entry file when that is the intended selection. Ambient extensions stay disabled. See [command details](commands.md#start-and-continue-jobs) for path rules and continuation replacement.

Extensions run with the worker process's permissions and can read files, credentials and session data. Path validation does not prove API compatibility, provider availability, instruction forwarding or successful inference. Keep installation, native model-catalog registration and a successful worker check as separate claims. Limen runs no `pi auth check` before a job (`LIMEN_PREFLIGHT` is no longer read), so an extension-only provider is first checked by the job itself. For native Pi groups, the owner selects common or team-only extensions at `group start`; members inherit the fixed team lists. See [group selection](groups.md#start). Ordinary selections do not automatically propagate to GitHub launches or native subagents.

### Start a coordinator in a Herdr pane

A coordinator starts only through the start tool of the root-owned release, never by a `pi` or an exported variable of your own. `limen start` runs that tool, in the Herdr pane where you talk to the coordinator:

```bash
limen start /path/to/your-project
```

The command gives its own process over to the tool, run with root's Node, `/usr/bin/node`, so the tool's process is the one the pane started, and the command ends with the tool's exit code and its output. It checks only that root's Node is there and can run, else `ENGINE_MISSING` (exit code 4), naming it; every other check is the tool's. A pane whose `PATH` finds no `limen` starts the tool by its path ([Coordinator](seat/README.md#coordinator)).

The folder must be the project's root: its real path holds `.agents/limen` and is its own Limen workspace or Git top-level. A folder below the top-level is refused with `BAD_PROJECT_ROOT` (exit code 2), which names the top-level it found, so the coordinator's hooks, its context message and its commands read one root. In order, the tool:

1. checks the system requirements, as `limen init` does, and refuses with exit code 4 naming the tool that is missing or of another version; while the egress rule is installed (root's `/etc/limen-egress/rules.nft` is there), it also checks that the shell holds the seven proxy names of the account's profile, else `PROXY_NAMES_MISSING` (exit code 4), naming the missing names, with `exec bash -l` and then the start again as the next step, since a shell that is no login shell holds none ([Egress](seat/README.md#egress));
2. checks that the account that runs it owns the folder's real path, else `COORDINATOR_ACCOUNT` (exit code 4), naming both uids, so that neither root nor another account becomes the project's coordinator; it checks this before any git call in the folder, so that a run by another account gets this refusal and not git's refusal of a repository that another account owns; a folder whose real path, kind or owner the account cannot read, for another reason than a missing path, ends with `PATH_UNREADABLE` (exit code 4), naming the folder and the reason, with the start again, once the account can read it, as the next step;
3. checks that the project has its published copy, `/var/lib/limen/published/<id>` (`<id>` as in step 9), from which the coordinator's hooks read the project's files of its prompts and its settings, the module switches among them (see [Project files](#project-files)), else `NO_PUBLISHED_COPY` (exit code 4), naming the copy and root's `node /opt/limen/seat/owner-channel.ts install --account <account>`, which makes it; a workspace without Git has no published `main`, so it gets the same refusal;
4. checks the Node that runs it, on which Pi runs, as `limen spawn` does before a job: with every folder above it up to `/`, it must be owned by root and writable by neither group nor others, else `ENGINE_UNSAFE`, or `ENGINE_MISSING` for a part of its path that is gone (exit code 4), naming that Node's path, the part and root's Node, `/usr/bin/node`, with `limen start <folder>` in `next`, so the tool run with the agents' own `node` never runs the coordinator on a Node that a job can replace; then the install's folder, Pi's CLI file and the bridge's folder of root's install as `limen spawn` does before a job, else `ENGINE_UNSAFE`, `ENGINE_MISSING` or `BRIDGE_MISSING` (exit code 4), naming the part and root's `node /opt/limen/seat/engine-setup.ts install --account <agents>`;
5. checks that the coordinator agent folder `/opt/limen-engine/coordinator-agent` and every folder above it, with what it holds, are owned by root and writable by neither group nor others, but for its `auth.json`, which must be root's link to exactly the agents' store `/var/lib/limen-engine-auth/coordinator-agent.json`, else `COORDINATOR_AGENT_FOLDER` (exit code 4), naming the part and root's `node /opt/limen/seat/engine-setup.ts install --account <agents>`;
6. reads the coordinator's route, the `coordinator` entry of the routes file of the project's published copy, with the fields `provider`, `model` and `thinking` ([Routes file](#routes-file)); a file that is missing or no JSON object, or an entry that is missing or lacks a field, is refused with `COORDINATOR_ROUTE` (exit code 4), naming the copy's file and the field, with the owner channel's `land-owner` and the start again as the next step, and no flag or variable gives the route instead; a routes file there that the account cannot read is refused with `COORDINATOR_ROUTE` too, naming the file and the reason, with root's new write of the project's published copy (`node /opt/limen/seat/owner-channel.ts install --account <account>`, step 5.1 of the deployment) and the start again as the next step;
7. registers the coordinator in `.limen/coordinator.json` of the project: the project root, the pid of the tool's own process, its start time, the boot, when it started and the Herdr pane; the wake hook adds each Pi session the coordinator starts. A command only the coordinator may run (`limen steer`, and `limen github connect`, `resolve`, `review` and `work`) runs only in a process that descends from that pid and runs in no job's scope, else it refuses with `NOT_COORDINATOR` (exit code 1), naming which of the three failed; no environment variable decides it. A second start while that process lives is refused with `COORDINATOR_LIVE` (exit code 1), which names its pid and when it started; a registration of another boot or of a process that is gone is replaced;
8. in a Herdr pane, names the pane's tab with the project's folder name;
9. runs Pi in the systemd user scope `limen-coordinator-<id>.scope`, `<id>` the first 12 hex digits of the SHA-256 of the project root, on this terminal and in the project root, and ends with Pi's exit code from 0 to 125, since an exit code of 126 to 255 is no failure class: when a signal ended Pi, or Pi exited with 128 plus a signal's number, as Pi's own handlers of TERM and HUP do (143, 129), it ends with `PI_SIGNALLED` (exit code 4), naming the signal and the status, and a scope that exits 126 to 128 ends with `SCOPE_FAILED` (exit code 4), naming the status, each with the start again in `next`. Every failure of the tool ends, as a `limen` command's does, with its message, then the final line on stderr with its class and code ([Exit codes and the final line](commands.md#exit-codes-and-the-final-line)). When the next step is exactly a start, `next` holds it; every other step ends the message's last line, and `next` is null. After a Pi that exits 0 the final line of class `ok` ends stdout; a Pi that exits with a status of its own from 1 to 125 is no failure of the tool, so no final line follows it.

The engine runs as a job's does: Pi's CLI file of root's install on the Node that runs the tool, root's (step 4), with `--offline --no-extensions --no-approve`, the coordinator's five tools (`--tools read,bash,edit,write,handoff`, the last one the handoff hook's) and `--no-skills`, Limen's coordinator hooks, each by the absolute path of its entry in the release's `hook/entry/` ([The engine's flags](jobs.md#a-jobs-environment)), and the bridge's folder of root's install, its sessions in `~/.limen/coordinator-sessions/<id>`, and the route's `--provider`, `--model` and `--thinking`. Its environment holds only the shell's home, user and login names, shell, locale, terminal and colour names, time zone, user bus, Herdr pane names and proxy names, plus `DISABLE_UPDATES=1`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` (Claude Code keeps no notes of the model in the account's `~/.claude/projects/<folder>/memory/` and loads none into the next session), the PATH of root's system folders, the coordinator agent folder as `PI_CODING_AGENT_DIR`, `CLAUDE_BRIDGE_ISOLATED=1`, `JITI_FS_CACHE=0` and `NODE_DISABLE_COMPILE_CACHE=1`; no `LIMEN_*` name passes. Both caches stay off because their folders lie in the temporary folder that every process of the account shares, which a job can write; the entries need neither, since Node's own `require` loads the hooks' code once for the process and caches nothing on disk. The process keeps that code until it ends: `/reload` and `/new` run the hooks again with the code it loaded at its start, so a new release reaches a coordinator when its start tool starts it again. The bridge runs isolated and the coordinator's Claude Code loads no project settings file, so the coordinator's context message carries the project's `AGENTS.md` and `CLAUDE.md` (see [Project files](#project-files)).

### Start a worker

For an ordinary worker, by its ticket's number, with an optional lead of at most 120 words:

```bash
limen spawn worker FNNN --note '<a lead: where to start>'
```

Limen writes the job's task from the ticket, moves a planned ticket to `active/` first, and names the job from its ticket's title, its role and its round, such as `Sessions survive · worker r1 · FNNN` ([Start and continue jobs](commands.md#start-and-continue-jobs)).

This job is detached, also in Herdr: a log-tail tab, the worker's route and time limit of the routes file ([Routes file](#routes-file)), a tool-call cap, and its own systemd user scope, whose every process ends with the job. To correct a running job, use `limen steer`; to give a finished one more work, use `limen continue`, which runs on the job's recorded route.

## Adjacent-repository workspaces

A parent directory that is not a Git repository can hold several independent Git repositories as children. Such a workspace has no published copy: there is no `main` of the parent for the owner channel to publish, and Limen reads a project's prompts and settings, the workspace switch among them, only from its published copy, never from a folder a job can write ([Project files](#project-files)). So the workspace module cannot be switched on until a workspace has a published copy, which the owner channel makes only of a Git repository's published `main`: `limen workspace init`, a spawn and a continuation in a workspace, and the start of its coordinator end with `NO_PUBLISHED_COPY` (exit 4), which names the copy and says that a workspace without Git has none, before they write anything, whatever the parent's own `.agents/limen/limits.json` says.

Once a workspace has a copy that switches the module on, the coordinator gives exactly one `--repo` to each job. Tickets stay in the parent. Branches, worktrees, diffs, and review stay in the selected child.

## Project files

The installed `limen` package supplies the coordinator manual, the role prompts, the speech registers, and the hooks; no project file replaces them. `limen init` creates only the files that the project owns:

```text
.agents/limen/styleguide.md           project coding practice
.agents/limen/limits.json             the job limit and the module switches (Git repository only)
.agents/limen/routes.json             each role's provider, model, reasoning level and time limit (Git repository only)
spec/vision.md                        durable product intent
spec/build.md                         the board, generated from the ticket folders (limen spec fix)
spec/features/                        planned, active, done, and dropped work
.limen/jobs/<id>/                     runtime evidence
```

### Owner files

Some project files set the limits, the routes and the rules that every later role reads, or the settings and hooks that Claude Code loads, so no job may change them: a job that could would raise its own limits or rewrite its own rules. These owner files are, generated from `src/project/owner-files.ts` (a test fails when they differ):

<!-- owner-files:begin -->
- every path under `.agents/limen/` and `.claude/`
- `AGENTS.md` and `spec/vision.md` at the project's root
- every `CLAUDE.md` and `CLAUDE.local.md` at any depth
<!-- owner-files:end -->

Among the paths under `.agents/limen/` are `limits.json`, `routes.json` and `styleguide.md`. A file, a link or a submodule in place of `.agents`, `.agents/limen`, `.claude` or `spec` counts too, since it would put another tree under those paths. Owner files change only through the owner channel's action `land-owner`: the coordinator prepares the change as one commit that changes owner files alone, on a branch `limen/owner/<name>` from the current `main`, the owner runs `land-owner <project> <commit>` on it, and the seat sweep brings exactly that commit into `main` once no job runs, which the owner channel then publishes ([The owner channel](seat/README.md#the-owner-channel), [Seat sweep](commands.md#seat-sweep)). Every reader takes them from the project's published copy, never from the checkout: the context message, the notice and the reminders ([Hooks](#hooks)), the job limit, the test-line cap, the limits and the module switches of `limits.json`, and the routes of `routes.json` ([Limits file](#limits-file), [Routes file](#routes-file), [Modules](#modules), [Limits](jobs.md#limits)); so a change reaches them once it is published, and an edit made directly in a checkout reaches none, which `limen migrate --dry-run` names ([The job record](jobs.md#the-job-record)). `limen land` refuses a job branch that changes one, whatever else it changes, a rename away included, with `OWNER_FILES`: the message names the first 20 such files and counts the rest, and `next` is the ready `limen ask --kind request` for their land through the owner channel, since no command of the coordinator changes an owner file. `docs/` and `spec/build.md` are no owner files; a branch that changes them lands. In a workspace the paths are those of the child repository the job works in.

### Hooks

The hooks each kind of session loads, in the order Pi loads them, each from its entry `hook/entry/<name>-entry.ts`, generated from `hookSet` (`src/runtime/hook-set.ts`); a test fails when they differ:

<!-- hooks:begin -->
- the coordinator: `wake`, `communication`, `statusline`, `handoff`
- a job: `finish`, `steering`, `communication`, `rate-limit`
- a group's member job: `finish`, `steering`, `communication`, `rate-limit`, `group-peer`,
    `fixed-text`
- a research run: `steering`, `rate-limit`, `fixed-text`
<!-- hooks:end -->

Limen's standing text reaches the model in one context message per session, a hidden Pi custom message of type `limen-context`, because the Claude bridge does not forward Pi's system prompt. Every Limen text in it comes from the package. The speech register has three parts, one per audience: the agent register (`templates/registers/agent.md`) for every role, the specs register (`templates/registers/specs.md`) for the coordinator, the one role that writes tickets, and the owner register (`templates/registers/owner.md`) for the coordinator, the one role that talks to the owner. The message opens with a marker that names the role (`<limen-context role="coordinator">` for the coordinator, otherwise the job's role, `role="team"` for a group's team), then a glossary that holds only the terms of `templates/registers/glossary.md` that the rest of the message uses. For the coordinator the message then holds the capability frame, the coordinator manual, the agent, specs and owner registers, the vision, and the styleguide; for a job, the capability frame, the role's prompt, the part that every job role shares (`templates/registers/job.md`), the agent register, a line that points at `spec/vision.md` when the project has one, and the styleguide. Right after each of these parts come the texts of the modules that are on in the project's published copy and have a package file of that part's file name, `templates/modules/<module>/<file>`, each under its module's heading and in the order of the modules, such as `templates/modules/github/manual.md` after the coordinator manual and `templates/modules/picture/worker.md` after a worker's prompt; a module that is off adds nothing ([Modules](#modules)). A job on a `pi-claude` route, and a coordinator that its start tool started, runs the Claude bridge isolated (`CLAUDE_BRIDGE_ISOLATED=1`), which then forwards no `AGENTS.md`, so the session gets the project's `AGENTS.md` after the styleguide. The Claude Code of a coordinator that its start tool started loads no project file, since a job can write the checkout it runs in, so that coordinator's message carries the project's `CLAUDE.md` after its `AGENTS.md`; a coordinator started by hand and a job have a Claude Code that loads `CLAUDE.md` itself, a job's from its worktree, so their message never holds it. A coordinator's message ends with the entries of the copy's limits file and routes file that Limen ignores, when there are any ([Limits file](#limits-file), [Routes file](#routes-file)). A package text that is missing is a broken install: the job's spawn or the coordinator's session start fails. Each section of a package text carries a source comment for its maintainers, `<!-- source: … -->`, which no message, cue or reminder holds; a project's own files keep their comments. A part from a project file (the vision, the styleguide, `AGENTS.md`, `CLAUDE.md`) is cut at 1000 lines with a notice that names the file; a part from the package comes whole, and a test bounds each role's whole message by a token budget instead. Every part from a project file, and every other project file of the note, the notice, the digest and the reminders below, comes from the project's published copy: the tree of the published `main` that the owner channel keeps in `/var/lib/limen/published/<id>` after each publication, where the agents' account cannot write, never from the checkout, which every job can write. So an edit of these files, the coordinator's own included, reaches them once it is published, and an edit that is not committed never does. Without a copy, `limen spawn`, `limen continue` and the coordinator's start tool refuse with `NO_PUBLISHED_COPY` (exit code 4), which names the copy and root's `node /opt/limen/seat/owner-channel.ts install --account <account>` that makes it, before they write anything; `limen status` names the missing copy on one line, and a hook that meets none fails its handler, which Pi reports as an extension error. A workspace without Git has no published `main`, so it gets the same refusal. The capability frame (`templates/capability.md`) tells every role to decide engineering questions itself, because the owner's attention is the scarcest resource, and to spend tokens on evidence, because every job on the seat draws on one subscription window. The communication hook sends the message once, when the session starts, before its first prompt and with no turn of its own, and again only after a compaction has summarised it away; a session that already holds one, after `/reload` or in a continued job, gets no second copy. Some text of Limen's sits in a task and in no context message: a group member's packet, the group contract, its place and a team's round ([Groups](groups.md#rounds)), and a research run's role text, the judge's with the synthesis rule ([Research](seat/README.md#research)). The code that builds the task writes that text as `fixed.md` in the job's folder too, and the fixed-text hook, which only a group's member and a research run load, sends it again after a compaction has summarised the task away, as a hidden Pi custom message of type `limen-fixed-text`, after the context message and with the same options, unless the context still holds it; a round's continuation holds its own round there, and a continued worker its parent's text. At Pi's start, before the message, the hook appends one `limen-start-times` entry to the session, which holds the time the process started and the time each Limen hook's factory began, so that the seat check can name each step of the start; Pi keeps such an entry out of the model's context, so the model never reads it. The message does not change during the session, so its cached prefix stays: a published change of the vision or the styleguide reaches the next session, and the session gets a notice that names the file; a job's message holds only the line that points at the vision, so a job's notice names `spec/vision.md` only when the file appears or goes. A job's message is built when the job is created and saved as `context.md` in the job's folder. The board digest is not in it.

A short note on each turn, a hidden Pi custom message of type `limen-turn-cue`, repeats no register section: its audience line names the audience and carries the language of the reply that the registers' rule names (for the coordinator the language of the owner's last message, for a job plain technical English), then come the lines that apply (that the last turn failed and why, a job's ticket, the file the last turn edited or wrote), and last the one sentence of the capability file's own `## Cue` section, apart from its `## Frame`, which the context message holds. A wake gets the same note as a message from the owner. A tool result carries the text of the guidance that applies to what the call wrote, with one line that names the file and its lines: after an edit of code, the styleguide sections for that file; after an edit under `spec/`, the `## Specs` section of the specs register, for the roles whose message holds it; and when a ticket in `spec/features/planned/` is created or edited, by a write, an edit, `limen ticket new` or a shell command, the vision, in the coordinator and in jobs. `limen spawn` and `git merge` bring no vision. Each section comes once until a compaction or a new session start, such as `/reload`, cut at 1000 lines with a notice.

After the note, a run gets up to three more hidden Pi custom messages, each only when the context the model holds lacks it, so they come last in the run's prompt and the cached prefix stays. A notice of type `limen-notice`, in the coordinator and in jobs, names each file whose part of the context message changed in the published copy since the message was built, one line per path, such as `changed .agents/limen/styleguide.md; the next session gets the new text`; a file removed since is named too, and so is each text of a module switched on or off since. A path comes once in a session's context, also when its file changes again, and again after a compaction has summarised its notice away. The board digest, of type `limen-board`, comes in the coordinator only: the ticket part of the renderer that also gives `limen status` and the footer their owner parts ([The footer and question blocks](jobs.md#the-footer-and-question-blocks)), which is the `## Now` and `## Next` sections of the published `spec/build.md`, cut at 1000 lines with a notice. It holds no job state, since the wakes carry job state, and `limen status` does not print it, since `limen board` shows Now and Next. A session's first run gets it; a later run gets it again only after the text of the `## Now` or `## Next` section changed, with the new text, or after a compaction has summarised it. When the published copy holds no board, or a board with neither section, a session that got a digest gets one line in its tag pair instead, `Board digest: none; the published spec/build.md holds no Now or Next section.`, once, so the model does not keep a digest that no longer holds; a session that never got one gets nothing. The list of the owner's active decisions, of type `limen-decisions`, comes in the coordinator only, last, by the same text comparison, read from the project's `.limen/decisions/`, not from the published copy ([Owner decisions](jobs.md#owner-decisions)).

In the coordinator's session the wake hook refuses a Bash `sleep` of 30 s or more, or of a length it cannot read, such as `sleep "$T"`, unless the call is one limen command with no command substitution, whose quoted arguments are data, such as `limen spawn worker "step 1; sleep 120"`: the model gets the call's error result, which ends with "Limen wakes you when a job ends; end your turn instead of waiting.", and a job's `sleep` is not refused.

In every session, the coordinator's and a job's, the communication hook refuses a Bash call whose command word, at the start of any of its commands, is `crontab`, `at` or `batch`, or `systemd-run` with a timer option (`--on-…` or `--timer-property`), since the work it schedules would run later, outside every check of Limen: the model gets the call's error result, which names the call and says to do the work now or name it in the reply. A word inside another command's argument passes, such as `echo at noon`. It is a guard against a mistake, not a boundary: it reads the call's text, so `bash -c "crontab -l"` passes, and the seat sweep reports any timer, crontab entry or `at` job of the agents' account that Limen did not create ([Seat sweep](commands.md#seat-sweep)).

A job's first `finish` call ends it: its handoff becomes the job's result, and the session exits. A job's first prompt gets the same turn note as every other prompt, and a steer reaches the model as it was sent, after its origin, `Coordinator correction:` or `Limen notice:` ([Steer, stop, and resume](jobs.md#steer-stop-and-resume)). Nothing reads a project's `.agents/limen/reminders.md`; `limen status` lists it as a leftover file.
