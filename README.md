# Limen

This is the Limen of [`overment/limen`](https://github.com/overment/limen), modified and extended in this repository.
The original workflow is explained in [Towards Autonomous Product Development](https://mega.dev/autonomous-product-development).

Limen runs coding jobs for one owner on one Linux seat. A coordinator session, which the owner talks to, writes tickets and starts workers and reviewers, each job in its own Git worktree with its task, branch, log, record and session. A change lands only while the conditions that code checks hold; the owner answers the questions the coordinator asks, and changes the owner files only through the owner channel. Jobs run as the seat's agents' account, with an environment built from an allow-list and no credential that can push: read the [security notes](SECURITY.md) before you install Limen.

Experimental software. Commands, prompts, and project files can change.

## Requirements

- Linux; Limen supports no other operating system.
- The tools that [Requirements](docs/setup.md#requirements) lists with their versions, generated from the code, among them Node.js, Git, systemd's user scopes, `gh`, and Herdr inside a Herdr pane, where Limen opens job tabs.
- The engine, Pi with the Claude bridge and Claude Code, which root installs in a folder of its own ([Engine](docs/seat/README.md#engine)); a `pi` on `PATH` does not count.

## Install

Limen runs on the seat from root's release: root clones this repository's `main` into a folder that only root can write, links `limen` to its `bin/limen`, and deploys each later release as a commit of `main`; nothing runs `npm install` or `npm link` there ([Install](docs/setup.md#install), [Upgrade](docs/seat/agent-setup.md#upgrade)). The seat's accounts, the owner channel and the alerts among them, are set up as the [seat bring-up](docs/seat/README.md) gives the steps.

## Start

In the project's Git repository, which must have at least one commit before a worker starts, run:

```bash
cd /path/to/your-project
limen init
```

`limen init` asks nothing and overwrites no existing project file. It writes `.agents/limen/limits.json`, which sets the limits and switches the optional modules on ([Limits file](docs/setup.md#limits-file)), and `.agents/limen/routes.json`, which gives each role its provider, model, reasoning level and time limit ([Routes file](docs/setup.md#routes-file)), and prints each value it writes. Before you ask for code, define these project files:

- `spec/vision.md`: what the project should do, for whom, and within what scope.
- `.agents/limen/styleguide.md`: how to write and organize the code.

Commit them with the two settings files. All four are owner files: Limen reads them only from the project's published copy, which the owner channel writes after it publishes `main`, and the owner changes them through the owner channel's `land-owner` ([Owner files](docs/setup.md#owner-files)).

Start the project's coordinator with the start tool of root's release, run by root's Node, in the Herdr pane where you talk to it:

```bash
/usr/bin/node /opt/limen/seat/coordinator.ts start /path/to/your-project
```

A Pi started by hand is no coordinator and gets no wake ([Start a coordinator in a Herdr pane](docs/setup.md#start-a-coordinator-in-a-herdr-pane)). A coordinator keeps the code it loaded at its start, also through `/reload`, so after a deployment start it again with the same tool.

You can ask the coordinator to help:

> Help me define the project vision and code styleguide before we start work.

## Work

1. Tell the coordinator the result you need, such as “Add email sign-in.”
2. The coordinator writes a ticket with its criteria, commits it with `limen ticket commit`, and starts a worker of it once the owner channel has published the ticket, then a reviewer.
3. Limen wakes the coordinator when a job ends. The coordinator lands the work with `limen land`, which merges only while the conditions that code checks hold, among them a passed run of the ticket's Checks and the project's gate command at the commit it merges and, for a change outside `spec/`, a reviewer's PASS and every Judgment met ([Land and clean up](docs/commands.md#land-and-clean-up)). Nothing asks you to approve it.
4. The coordinator asks you with `limen ask` for a decision on product ambiguity or a real tradeoff, and for what it cannot get itself, such as a credential. A branch that changes an owner file lands only through your owner channel's `land-owner`.

The owner channel publishes `main` to GitHub only up to the commits that a land, a Limen command or the owner's `land-owner` covers ([The owner channel](docs/seat/README.md#the-owner-channel)). The tickets live in `spec/features/`, and the board, `spec/build.md`, is generated from them.

## Documentation

| Topic | Guide |
| --- | --- |
| Setup, models, skills, and project files | [Setup](docs/setup.md) |
| Jobs, reviews, continuation, and recovery | [Jobs](docs/jobs.md) |
| CLI commands and options | [Command reference](docs/commands.md) |
| Code structure, features, and journeys as data | [Picture](docs/picture.md) |
| Several teams on one ticket | [Groups](docs/groups.md) |
| The seat, the window you work from, and the GitHub module | [Remote seat](docs/remote.md) |
| Pane status and job status | [Herdr status](docs/herdr-status.md) |
| The seat's setup steps and tools | [Seat bring-up](docs/seat/README.md) |
| The seat's setup by a coding agent | [Seat setup for a coding agent](docs/seat/agent-setup.md) |

See [Contributing](CONTRIBUTING.md) for development and checks, and [Security](SECURITY.md) for the boundaries and the accepted risks.

## History

The working history of the original author up to `3b5edd7` (the tickets, research and reviews of Limen's own development, which were in `spec/`) is in the git history of this branch at that commit, for example `git show 3b5edd7:spec/vision.md`, and in the upstream [`overment/limen`](https://github.com/overment/limen).
