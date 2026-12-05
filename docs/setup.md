# Setup

[README](../README.md) · [Command reference](commands.md)

Install Limen, define the project, and ask an agent to do the work.

## Requirements

- **Operating system:** Linux. Limen supports no other operating system.
- **Tools:** Node.js 24 or later; Git with `git worktree list --porcelain -z` (Git 2.36 or later); `tar`; `ps`; `gh`, the GitHub CLI, with which the seat sweep reads the check runs of the published `main` (log in with `gh auth login`).
- **systemd:** a running systemd user instance for the account, so that `systemd-run --user --scope true` exits 0: every job runs in its own user scope. On a server, root keeps the instance running with lingering (`loginctl enable-linger <account>`).
- **Engine:** Pi 1.5.1, with the bridge `@vanillagreen/pi-claude-bridge` 5.0.3 for Claude models and Claude Code, all three installed by root in `/opt/limen-engine` (see [Package fallbacks](#package-fallbacks)). Claude Code has no declared version: root's install takes its latest each time root runs it. A `pi` on `PATH` does not count: no job runs it.
- **Herdr:** 0.9.3, needed only when you run Limen inside a Herdr pane.
- **Check:** `limen init` and `limen workspace init` check these tools first. When one is missing, Git lacks the feature, or no user scope starts, the command exits with code 4 and names it. When root's install holds another version of Pi or the bridge than these, the command exits with code 4, `ENGINE_VERSION`, naming both versions; `spawn`, `continue` and `group start` refuse the same way. Limen never refuses Claude Code for its version. Each job's record keeps the versions of Pi, the bridge and Claude Code it ran with.

## Install

### 1. Install Limen

You do this part, one time:

```bash
git clone https://github.com/overment/limen.git
cd limen
npm install
npm link
```

For the coordinator pane in Herdr, install the Pi integration:

```bash
herdr integration install pi
```

`npm link` puts that clone on `PATH`. The binary reads `hook/` and `templates/` from the directory next to it. Projects do not copy those files, so when you update the clone, every project on that computer gets the update. After `git pull` on the clone, `/reload` the coordinator.

### 2. Start each project

Open a terminal in the project's Git repository. Before you start a worker, the repository must have at least one commit.

```bash
cd /path/to/your-project
limen init
```

`limen init` asks nothing. It writes the two settings files with the values it proposes and prints each value: `.agents/limen/limits.json`, with one job at a time and every module off ([Limits file](#limits-file)), and `.agents/limen/routes.json`, with the routes of the coordinator, the worker, the reviewer and the keeper ([Routes file](#routes-file)). Check both files, and change a value you do not want, before you commit them.

Before you assign work, define these two files:

- `spec/vision.md`: what the product should do, for whom, and within what scope.
- `.agents/limen/styleguide.md`: how to write and organize the code.

Commit them with the two settings files. Limen reads all four only from the project's published copy, which the owner channel writes after it publishes `main` (see [Owner files](#owner-files)); every job start requires the `maxJobs` of `limits.json` and its role's entry in `routes.json`. `limen init` ends with the same step.

Start the project's coordinator in a Herdr pane with the start tool of the root-owned release, run by root's Node, `/usr/bin/node /opt/limen/seat/coordinator.ts start /path/to/your-project` (see [Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)). Describe the task to the coordinator in plain language, for example:

> Add a settings page. Follow the project vision and coding styleguide.

You can also ask the agent to help define the vision and styleguide before it changes code. The worker's and the reviewer's models, like every role's route, come from `.agents/limen/routes.json`, which the owner changes through the owner channel (see [Routes file](#routes-file) and [Models](#models)).

### What `limen init` does

- **Project files:** It creates the files that the project owns: the vision, the board, the feature lanes, and the styleguide (see [Project files](#project-files)). It does not overwrite existing project files.
- **Owner settings:** In a Git repository it writes `.agents/limen/limits.json` with `maxJobs` 1 and every module off, and `.agents/limen/routes.json` with the coordinator, the worker, the reviewer and the keeper on `pi-claude/claude-opus-5-5`, at the reasoning levels high, high, xhigh and medium, and the time limits 90, 60 and 15 minutes for the three jobs. It asks nothing, with a terminal or without one, and prints each value it writes, as `created .agents/limen/limits.json (maxJobs 1, every module off)`. A file already at its path keeps every byte and gets a `kept` line. It writes no `testLineCap` and no route of another role: a start of the researcher, the judge or the quality pass refuses until the owner adds its entry ([Routes file](#routes-file)). `limen workspace init` writes neither file, since a workspace has no published copy that a reader would take them from.
- **No hook file:** It writes no file that loads Limen's hooks. The coordinator's start tool passes every coordinator hook by its absolute path from the root-owned release, with `--no-extensions` (see [Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)); each hook that a session does not need, such as the group hook while the group module is off (see [Modules](#modules)), registers nothing. Steering does not load in a coordinator: it acts only in a job.
- **Old hook copies:** It deletes old `limen-*.ts` hook copies, so that they cannot load.
- **Leftover files:** `limen status` lists the files that cut features left in the project, among them the project's own copies of the speech register and the role prompts, which nothing reads, the `.pi/extensions/limen.ts` that an older `limen init` wrote, which the start tool never loads, and an `AGENTS.md` that is still the same as the package's coordinator manual. `limen init --drop-leftovers` deletes the files in that list. It keeps a changed `AGENTS.md`, which is the project's own context.

### Limits file

The project's `.agents/limen/limits.json` holds three settings of the owner and the limit of open decisions beside the limits with defaults ([Limits](jobs.md#limits)) and the module switches ([Modules](#modules)). It is an owner file, which the owner changes only through the owner channel's `land-owner` ([Owner files](#owner-files)), and Limen reads it only from the project's published copy:

```json
{ "maxJobs": 1, "gateCommand": "npm ci && npm run check", "testLineCap": { "lines": 3500, "path": "test" } }
```

- `maxJobs`, required: an integer of at least 1, the most jobs of the project that run at once. Every job whose state is `starting` or `running` holds a slot, whatever its role: a review, a keeper, a group's team job and its members, and a GitHub job count too. A start that would pass it, a spawn, a `continue`, a keeper, `limen github review` and `work` or a team's launch, refuses with `MAX_JOBS` (exit 1), which names `maxJobs`, the file and each job that holds a slot, before it writes anything; `limen group start` refuses when the running jobs and its teams together pass it; the seat sweep's resume after the subscription limit that it holds back is the line `not resumed <id>: … (MAX_JOBS)` and no failure, and stays due for a later run ([Job limit](commands.md#start-and-continue-jobs)). It has no default: while the copy's file is missing, is no JSON object or sets no valid `maxJobs`, every start ends with `LIMITS_FIELD` (exit 4), which names the file, the field, what it expects and the owner channel's `land-owner`, with the ready `limen ask --kind request` for it in `next`. A group run needs a `maxJobs` of at least its teams and the workers they launch.
- `gateCommand`: the project's gate command, a shell command that is not empty, which `sh -c` runs. When a job on a ticket ends done, Limen runs the ticket's `Check` criteria and then this command, as `AC-gate`, at the job's tip in a fresh worktree of its own, so the command installs what the project needs first, as `npm ci && npm run check` does ([Criteria runs](jobs.md#criteria-runs)). `limen init` does not write it. While the copy's file is missing, is no JSON object or sets no valid `gateCommand`, every run records `AC-gate` not run, with a reason that names the file and the field, and the run is `not run` unless a `Check` failed; `limen migrate --dry-run` names it ([The job record](jobs.md#the-job-record)).
- `maxOpenDecisions`, optional: an integer of at least 1, 2 when the file sets none, the most open questions of kind decision the project holds before a worker spawn refuses with `MAX_OPEN_DECISIONS` ([Questions for the owner](commands.md#questions-for-the-owner)); requests do not count.
- `testLineCap`, optional: `lines`, an integer of at least 1, and `path`, a path in the project with no `..` segment, which git reads as a literal path, so it takes no glob. With it, `limen land` refuses a branch that adds lines in the files below `path` and leaves them over `lines`, stating the excess, with the ready `limen ask --kind request` for a higher cap in `next` (`TEST_LINE_CAP`, [Land and clean up](commands.md#land-and-clean-up)); a branch that removes as many as it adds lands. Without it there is no cap. A sentence `` `test/` holds at most N lines `` in `spec/vision.md` caps nothing; `limen migrate --dry-run` names it, with the `testLineCap` to set, and names a copy whose file sets no valid `maxJobs` ([The job record](jobs.md#the-job-record)).

An entry that Limen ignores, such as a value of the wrong form or a key it does not know, is named in the coordinator's context message, one line each, under `## Ignored limits (.agents/limen/limits.json)`, and in the log of each job, and keeps its default; an ignored `maxJobs` leaves none, so every start refuses, and an ignored `gateCommand` leaves none, so every run's `AC-gate` is not run. No environment variable sets any of these fields.

### Routes file

The project's `.agents/limen/routes.json` gives each role its route: the provider, the model and the reasoning level Pi runs it with, and for every job role its time limit in the `--timeout` form, such as `90m`. It is an owner file, which the owner changes only through the owner channel's `land-owner` ([Owner files](#owner-files)), and Limen reads it only from the project's published copy, at each start, so a published change reaches the next job and never a running one:

```json
{
  "coordinator": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high" },
  "worker": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "90m" },
  "reviewer": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "xhigh", "timeout": "60m" },
  "keeper": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "medium", "timeout": "15m" },
  "researcher": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" },
  "judge": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" },
  "quality": { "provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high", "timeout": "45m" }
}
```

- `coordinator` is the project's coordinator, which its start tool runs ([Start a coordinator in a Herdr pane](#start-a-coordinator-in-a-herdr-pane)); `worker`, `reviewer` and `keeper` are the jobs of `limen spawn`, `spawn --review` and `limen keeper`, and the worker's and the reviewer's routes run the GitHub module's `github work` and `github review`; `researcher`, `judge` and `quality` are the roles of the research and quality modules. A group's teams and their members take no route from the file: each team runs the route its `--team` names ([Groups](groups.md)).
- Each field is one word, and a job role's `timeout` takes the `--timeout` form. A start reads only its own role's entry: while the copy's file is missing, is no JSON object, or lacks the role or one of its fields, or a field holds another form, the start refuses with `ROUTE_MISSING` (exit 4), and the coordinator's start with `COORDINATOR_ROUTE` (exit 4), before anything is written, each naming the copy's file, the role and the field and the owner channel's `land-owner`; a start's `next` is the ready `limen ask --kind request` for that entry or field, which the coordinator asks the owner with, and the coordinator's start's is null. There is no default route and no fallback model.
- A key that is no role and a field a role does not have, such as `engine` (Pi is the only engine), are ignored, and the coordinator's context message names each, one line each, under `## Ignored routes (.agents/limen/routes.json)`.
- No flag and no environment variable sets a route: `--engine`, `--provider`, `--model`, `--thinking` and `--timeout` exit 2 with `REMOVED` ([Routes](commands.md#start-and-continue-jobs)), and `LIMEN_WORKER_MODEL` is no longer read. A continuation, and the seat sweep's resume after the subscription limit, runs on its parent's recorded route and time limit; a record that lacks a part takes it from the role's entry here. The job's record keeps the route each job ran on, with its time limit, and `limen stats` counts the jobs by route.
- `limen migrate --dry-run` names a copy with no routes file, and each of the coordinator's, the worker's and the reviewer's entries it lacks ([The job record](jobs.md#the-job-record)).

### Modules

Six optional modules are off by default: `github` (answers `@limen` mentions on GitHub pull requests), `group` (several agents on one ticket), `picture` (the architecture map check and the job activity feed), `workspace` (a folder outside Git with several Git repositories), `research` (researcher and judge jobs) and `quality` (the quality pass). The owner switches a module on in the project's `.agents/limen/limits.json`, an owner file, through the owner channel's `land-owner` ([Owner files](#owner-files)), with one boolean per module in the field `modules`:

```json
{ "modules": { "group": true } }
```

Limen reads the switches only from the project's published copy, `/var/lib/limen/published/<id>`, never from the checkout, which every job can write, so no job switches a module on (see [Project files](#project-files)); a switch made only in the checkout switches nothing, and `limen migrate --dry-run` names it. A module that is off adds no text to the context messages and loads no hook. Its commands, and a spawn or continuation of its roles (`researcher` and `judge` for research, `quality` for the quality pass, a group's team for groups), refuse with `MODULE_OFF`, which names the copy's file, the field and the owner channel's `land-owner`; its `next` is the ready `limen ask --kind request` for the switch, which the coordinator asks the owner with ([Questions for the owner](commands.md#questions-for-the-owner)). So does `limen keeper --group` while `group` is off; each refuses before it writes anything. A project with no published copy has no switch on: a module's command, and a spawn, a continuation or a keeper there, end with `NO_PUBLISHED_COPY` (exit 4), which names the copy, before they write anything. A workspace without Git has no published `main` and so no copy, so its module cannot be switched on ([Adjacent-repository workspaces](#adjacent-repository-workspaces)). The seat's `github poll` does not refuse: it skips a project whose `github` switch is off and names it, and names a project with no copy as failed, while every other `limen github` command refuses. A name that is no module, or a value that is not `true` or `false`, is ignored, and the module stays off. A limits file that is there but cannot be read, such as a folder at its path or a file the account may not read, is no missing file: a command ends with `LIMITS_UNREADABLE` (exit 4) naming the copy's file, a running job ends failed, kind `internal`, and `github poll` names that project as failed. `limen --help` marks each module `[on]` or `[off]` from the published copy of the project at the working directory, every module `[off]` where there is no copy, and `limen migrate --dry-run` lists the modules a project uses.

When a switch takes effect, once the owner channel has published it:

- A command reads the file at each use, so it follows a published switch at once.
- The specs reminder after an edit under `spec/` reads the switches at each tool result, so it follows a published switch at once too.
- The set of hooks follows it at the coordinator's next `/reload` or new session.
- The context message is fixed for a session, so its module text changes only in a new session.

Switch `group` off only while no group run is open: the commands of an open run refuse once the module is off, and its members keep their hooks.

### The coordinator session

The agent you talk to is the coordinator. Give it the task in plain language. It manages Limen jobs and reports the results in that session.

**Roles**

- Ordinary `limen spawn` starts workers and reviewers. It does not start a coordinator.
- Team groups have separate lead and hook requirements. Follow the [group setup](groups.md#prepare-and-start) before you use `limen group start`.

**Herdr layout**

- Use a Herdr space with the name of the plant (`limen`, or `alice limen`). Do not use a space with the name `workers` only.
- The coordinator's start tool names its tab with the project's folder name (`synchronizer`). Limen adds ` · N running` to that name while its jobs run.
- Worker tabs get their names from spawn labels (see [Job IDs and labels](jobs.md#job-ids-and-labels)).
- The coordinator manual (`templates/manual.md`) has the same layout rules. It always comes from the package: a project `AGENTS.md` is project context beside it, never in its place.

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

**Auth.** Pi keeps its auth store in `~/.pi`; authenticate Pi before the first job. Limen does not change Pi's settings or credentials.

### Personal model routes and Pi extensions

A job's provider, model and reasoning level are its role's in the routes file ([Routes file](#routes-file)); a selected extension can serve the provider or the model a route names, but it never chooses the route. Keep personal extension paths outside shared project Git. A job loads a selected extension only from root's folders: its real path and every folder above it, and for a package directory every entry below it, must be owned by root and writable by neither group nor others, so on the seat an extension goes under a folder root makes, never into the agents' home, and a copy into it gives every file to root (`cp -a` and `rsync -a` keep the agents' account as owner); any other path is refused with `BAD_EXTENSION`, which names the first part or entry that is not root's alone. Limen does not parse aliases, scan installed packages, or choose a route from installation alone; the one package it looks up is the `pi-claude` bridge above, by its fixed name. Resolve conflicts with project policy before launching; do not silently substitute an engine, provider or model.

For a Pi worker, pass each selected path explicitly; the job runs on the worker's route of the routes file:

```text
limen spawn --extension /path/to/trusted-entry.ts --label "what this changes" "instruction"
```

`--extension` accepts local files and package directories. Limen does not install or import them; Pi loads them. A directory can expose several extensions and other package resources, so prefer the exact entry file when that is the intended selection. Ambient extensions stay disabled. See [command details](commands.md#start-and-continue-jobs) for path rules and continuation replacement.

Extensions run with the worker process's permissions and can read files, credentials and session data. Path validation does not prove API compatibility, provider availability, instruction forwarding or successful inference. Keep installation, native model-catalog registration and a successful worker check as separate claims. Limen runs no `pi auth check` before a job (`LIMEN_PREFLIGHT` is no longer read), so an extension-only provider is first checked by the job itself. For native Pi groups, the owner selects common or team-only extensions at `group start`; members inherit the fixed team lists. See [group selection](groups.md#prepare-and-start). Ordinary selections do not automatically propagate to GitHub launches or native subagents.

### Start a coordinator in a Herdr pane

A coordinator starts only through the start tool of the root-owned release, run by its absolute path with root's Node, `/usr/bin/node`, in the Herdr pane where you talk to it, never by a `pi`, a `node` or an exported variable of your own:

```bash
/usr/bin/node /opt/limen/seat/coordinator.ts start /path/to/your-project
```

The folder must be the project's root: its real path holds `.agents/limen` and is its own Limen workspace or Git top-level. A folder below the top-level is refused with `BAD_PROJECT_ROOT` (exit code 2), which names the top-level it found, so the coordinator's hooks, its context message and its commands read one root. In order, the tool:

1. checks the system requirements, as `limen init` does, and refuses with exit code 4 naming the tool that is missing or of another version;
2. checks that the account that runs it owns the folder's real path, else `COORDINATOR_ACCOUNT` (exit code 4), naming both uids, so that neither root nor another account becomes the project's coordinator; it checks this before any git call in the folder, so that a run by another account gets this refusal and not git's refusal of a repository that another account owns;
3. checks that the project has its published copy, `/var/lib/limen/published/<id>` (`<id>` as in step 9), from which the coordinator's hooks read the project's files of its prompts and its settings, the module switches among them (see [Project files](#project-files)), else `NO_PUBLISHED_COPY` (exit code 4), naming the copy and root's `node /opt/limen/seat/owner-channel.ts install --account <account>`, which makes it; a workspace without Git has no published `main`, so it gets the same refusal;
4. checks the Node that runs it, on which Pi runs, as `limen spawn` does before a job: with every folder above it up to `/`, it must be owned by root and writable by neither group nor others, else `ENGINE_UNSAFE`, or `ENGINE_MISSING` for a part of its path that is gone (exit code 4), naming that Node's path, the part and root's Node, `/usr/bin/node`, with the start by root's Node, `/usr/bin/node /opt/limen/seat/coordinator.ts start <folder>`, as the next step, so a start typed with the agents' own `node` never runs the coordinator on a Node that a job can replace; then the install's folder, Pi's CLI file and the bridge's folder of root's install as `limen spawn` does before a job, else `ENGINE_UNSAFE`, `ENGINE_MISSING` or `BRIDGE_MISSING` (exit code 4), naming the part and root's `node /opt/limen/seat/engine-setup.ts install --account <agents>`;
5. checks that the coordinator agent folder `/opt/limen-engine/coordinator-agent` and every folder above it, with what it holds, are owned by root and writable by neither group nor others, but for its `auth.json`, which must be root's link to exactly the agents' store `/var/lib/limen-engine-auth/coordinator-agent.json`, else `COORDINATOR_AGENT_FOLDER` (exit code 4), naming the part and root's `node /opt/limen/seat/engine-setup.ts install --account <agents>`;
6. reads the coordinator's route, the `coordinator` entry of the routes file of the project's published copy, with the fields `provider`, `model` and `thinking` ([Routes file](#routes-file)); a file that is missing or no JSON object, or an entry that is missing or lacks a field, is refused with `COORDINATOR_ROUTE` (exit code 4), naming the copy's file and the field, with the owner channel's `land-owner` and the start again as the next step, and no flag or variable gives the route instead;
7. registers the coordinator in `.limen/coordinator.json` of the project: the project root, the pid of the tool's own process, its start time, the boot, when it started and the Herdr pane; the wake hook adds each Pi session the coordinator starts. A command only the coordinator may run (`limen steer`, and `limen github connect`, `resolve`, `review` and `work`) runs only in a process that descends from that pid and runs in no job's scope, else it refuses with `NOT_COORDINATOR` (exit code 1), naming which of the three failed; no environment variable decides it. A second start while that process lives is refused with `COORDINATOR_LIVE` (exit code 1), which names its pid and when it started; a registration of another boot or of a process that is gone is replaced;
8. in a Herdr pane, names the pane's tab with the project's folder name;
9. runs Pi in the systemd user scope `limen-coordinator-<id>.scope`, `<id>` the first 12 hex digits of the SHA-256 of the project root, on this terminal and in the project root, and ends with Pi's exit code; when a signal ended Pi, it ends with `PI_SIGNALLED` (exit code 4), naming the signal, with the start command as the next step.

The engine runs as a job's does: Pi's CLI file of root's install on the Node that runs the tool, root's (step 4), with `--offline --no-extensions --no-approve`, the coordinator's five tools (`--tools read,bash,edit,write,handoff`, the last one the handoff hook's) and `--no-skills`, Limen's coordinator hooks by absolute path from the release and the bridge's folder of root's install, its sessions in `~/.limen/coordinator-sessions/<id>`, and the route's `--provider`, `--model` and `--thinking`. Its environment holds only the shell's home, user and login names, shell, locale, terminal and colour names, time zone, user bus, Herdr pane names and proxy names, plus `DISABLE_UPDATES=1`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` (Claude Code keeps no notes of the model in the account's `~/.claude/projects/<folder>/memory/` and loads none into the next session), the PATH of root's system folders, the coordinator agent folder as `PI_CODING_AGENT_DIR`, `CLAUDE_BRIDGE_ISOLATED=1`, `JITI_FS_CACHE=0` and `NODE_DISABLE_COMPILE_CACHE=1`; no `LIMEN_*` name passes. The bridge runs isolated and the coordinator's Claude Code loads no project settings file, so the coordinator's context message carries the project's `AGENTS.md` and `CLAUDE.md` (see [Project files](#project-files)).

### Start a worker

For an ordinary worker:

```bash
limen spawn --label "what this changes · FNNN" 'Implement FNNN: <outcome>. Ticket: spec/features/active/FNNN-slug/ticket.md'
```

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
spec/build.md                         TRACK / NOW / NEXT / PROVEN; NOW and PROVEN generated from the lanes
spec/features/                        planned, active, done, and dropped work
.limen/jobs/<id>/                     runtime evidence
```

### Owner files

Some project files set the limits, the routes and the rules that every later role reads, or the settings and hooks that Claude Code loads, so no job may change them: a job that could would raise its own limits or rewrite its own rules. These owner files are every path under `.agents/limen/` (among them `limits.json`, `routes.json` and `styleguide.md`), every path under `.claude/`, `AGENTS.md` and `spec/vision.md` at the project's root, and every `CLAUDE.md` and `CLAUDE.local.md` at any depth; a file, a link or a submodule in place of `.agents`, `.agents/limen`, `.claude` or `spec` counts too, since it would put another tree under those paths. Owner files change only through the owner channel's action `land-owner`: the coordinator prepares the change as one commit that changes owner files alone, on a branch `limen/owner/<name>` from the current `main`, the owner runs `land-owner <project> <commit>` on it, and the seat sweep brings exactly that commit into `main` once no job runs, which the owner channel then publishes ([The owner channel](seat/README.md#the-owner-channel), [Seat sweep](commands.md#seat-sweep)). Every reader takes them from the project's published copy, never from the checkout: the context message, the notice and the reminders ([Hooks](#hooks)), the job limit, the test-line cap, the limits and the module switches of `limits.json`, and the routes of `routes.json` ([Limits file](#limits-file), [Routes file](#routes-file), [Modules](#modules), [Limits](jobs.md#limits)); so a change reaches them once it is published, and an edit made directly in a checkout reaches none, which `limen migrate --dry-run` names ([The job record](jobs.md#the-job-record)). `limen land` refuses a job branch that changes one, whatever else it changes, a rename away included, with `OWNER_FILES`: the message names the first 20 such files and counts the rest, and `next` is the ready `limen ask --kind request` for their land through the owner channel, since no command of the coordinator changes an owner file. `docs/` and `spec/build.md` are no owner files; a branch that changes them lands. In a workspace the paths are those of the child repository the job works in.

### Hooks

Limen's standing text reaches the model in one context message per session, a hidden Pi custom message of type `limen-context`, because the Claude bridge does not forward Pi's system prompt. Every Limen text in it comes from the package. The speech register has three parts, one per audience: the agent register (`templates/registers/agent.md`) for every role, the specs register (`templates/registers/specs.md`) for the roles that write tickets, and the owner register (`templates/registers/owner.md`) for the coordinator, the one role that talks to the owner. The message opens with a marker that names the role (`<limen-context role="coordinator">` for the coordinator, `role="group team"` for a group's team, otherwise the job's role), then a glossary that holds only the terms of `templates/registers/glossary.md` that the rest of the message uses. For the coordinator the message then holds the capability frame, the coordinator manual, the agent, specs and owner registers, the vision, and the styleguide; for a job, the capability frame, the role's prompt, the part that every job role shares (`templates/registers/job.md`), the agent register (the keeper's also the specs register), a line that points at `spec/vision.md` when the project has one, and the styleguide. A job on a `pi-claude` route, and a coordinator that its start tool started, runs the Claude bridge isolated (`CLAUDE_BRIDGE_ISOLATED=1`), which then forwards no `AGENTS.md`, so the session gets the project's `AGENTS.md` after the styleguide. The Claude Code of a coordinator that its start tool started loads no project file, since a job can write the checkout it runs in, so that coordinator's message carries the project's `CLAUDE.md` last; a coordinator started by hand and a job have a Claude Code that loads `CLAUDE.md` itself, a job's from its worktree, so their message never holds it. A package text that is missing is a broken install: the job's spawn or the coordinator's session start fails. Each section of a package text carries a source comment for its maintainers, `<!-- source: … -->`, which no message, cue or reminder holds; a project's own files keep their comments. A part from a project file (the vision, the styleguide, `AGENTS.md`, `CLAUDE.md`) is cut at 1000 lines with a notice that names the file; a part from the package comes whole, and a test bounds each role's whole message by a token budget instead. Every part from a project file, and every other project file of the note, the notice, the digest and the reminders below, comes from the project's published copy: the tree of the published `main` that the owner channel keeps in `/var/lib/limen/published/<id>` after each publication, where the agents' account cannot write, never from the checkout, which every job can write. So an edit of these files, the coordinator's own included, reaches them once it is published, and an edit that is not committed never does. Without a copy, `limen spawn`, `limen continue` and the coordinator's start tool refuse with `NO_PUBLISHED_COPY` (exit code 4), which names the copy and root's `node /opt/limen/seat/owner-channel.ts install --account <account>` that makes it, before they write anything; `limen status` names the missing copy on one line, and a hook that meets none fails its handler, which Pi reports as an extension error. A workspace without Git has no published `main`, so it gets the same refusal. The capability frame (`templates/capability.md`) tells every role to decide engineering questions itself, because the owner's attention is the scarcest resource, and to spend tokens on evidence, because every job on the seat draws on one subscription window. The communication hook sends the message once, when the session starts, before its first prompt and with no turn of its own, and again only after a compaction has summarised it away; a session that already holds one, after `/reload` or in a continued job, gets no second copy. The message does not change during the session, so its cached prefix stays: a published change of the vision or the styleguide reaches the next session, and the session gets a notice that names the file; a job's message holds only the line that points at the vision, so a job's notice names `spec/vision.md` only when the file appears or goes. A job's message is built when the job is created and saved as `context.md` in the job's folder. The board digest is not in it.

A short note on each turn, a hidden Pi custom message of type `limen-turn-cue`, repeats no register section: its audience line names the audience and carries the language of the reply that the registers' rule names (for the coordinator the language of the owner's last message, for a job plain technical English), then come the lines that apply (that the last turn failed and why, a job's ticket, the file the last turn edited or wrote, and in the coordinator a published board over 120 lines), and last the one sentence of the capability file's own `## Cue` section, apart from its `## Frame`, which the context message holds. A wake gets the same note as a message from the owner. A tool result carries the text of the guidance that applies to what the call wrote, with one line that names the file and its lines: after an edit of code, the styleguide sections for that file; after an edit under `spec/`, the `## Specs` section of the specs register, for the roles whose message holds it; and when a ticket in `spec/features/planned/` is created or edited, by a write, an edit, `limen ticket new` or a shell command, the vision, in the coordinator and in jobs. `limen spawn` and `git merge` bring no vision. Each section comes once until a compaction or a new session start, such as `/reload`, cut at 1000 lines with a notice.

After the note, a run gets two more hidden Pi custom messages, each only when the context the model holds lacks it, so they come last in the run's prompt and the cached prefix stays. A notice of type `limen-notice`, in the coordinator and in jobs, names each file whose part of the context message changed in the published copy since the message was built, one line per path, such as `changed .agents/limen/styleguide.md; the next session gets the new text`; a file removed since is named too, and so is each text of a module switched on or off since. A path comes once in a session's context, also when its file changes again, and again after a compaction has summarised its notice away. The board digest, of type `limen-board`, comes in the coordinator only, last: the `## NOW` and `## NEXT` sections of the published `spec/build.md`, cut at 1000 lines with a notice. A session's first run gets it; a later run gets it again only after the text of the `## NOW` or `## NEXT` section changed, with the new text, or after a compaction has summarised it.

In the coordinator's session the wake hook refuses a Bash `sleep` of 30 s or more, or of a length it cannot read, such as `sleep "$T"`: the model gets the call's error result, which ends with "Limen wakes you when a job ends; end your turn instead of waiting.", and a job's `sleep` is not refused.

In every session, the coordinator's and a job's, the communication hook refuses a Bash call whose command word, at the start of any of its commands, is `crontab`, `at` or `batch`, or `systemd-run` with a timer option (`--on-…` or `--timer-property`), since the work it schedules would run later, outside every check of Limen: the model gets the call's error result, which names the call and says to do the work now or name it in the reply. A word inside another command's argument passes, such as `echo at noon`. It is a guard against a mistake, not a boundary: it reads the call's text, so `bash -c "crontab -l"` passes, and the seat sweep reports any timer, crontab entry or `at` job of the agents' account that Limen did not create ([Seat sweep](commands.md#seat-sweep)).

A job's first `finish` call ends it: its handoff becomes the job's result, and the session exits. A job's first prompt gets the same turn note as every other prompt, and a steer reaches the model as it was sent, after its origin, `Coordinator correction:` or `Limen notice:` ([Steer, stop, and resume](jobs.md#steer-stop-and-resume)). Nothing reads a project's `.agents/limen/reminders.md`; `limen status` lists it as a leftover file.
