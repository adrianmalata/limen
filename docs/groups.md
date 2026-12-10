# Groups

A group is several agents, often on different models, working one ticket in rounds. The owner-facing lead starts it with one command; each `--team` is one agent on its own engine, provider, model and reasoning level. Limen starts every round, hands each round every team's results, and tells the lead the result once, after the last round. The lead remains the sole landing owner; group messages are informational data, not owner steering or permission to take over jobs.

Ordinary jobs keep their existing spawn, wake, steering and pruning behavior. A `group/` folder alone launches nothing. Groups use no runtime dependencies, database, remote transport, automatic merge, push or model fallback.

## Start

From the lead's tool, with the repository as its working directory. A Sol and two Opus, drafting, critiquing, and one final result:

```sh
limen group start spec/features/active/FNNN-name \
  --team pi:openai-codex/gpt-6.1-sol:high \
  --team pi:pi-claude/claude-opus-5-5:high \
  --team pi:pi-claude/claude-opus-5-5:high \
  --rounds draft,critique,final
```

- `--team ENGINE:PROVIDER/MODEL:THINKING`, once per team. Teams are `team-1`, `team-2`, and so on, in flag order. The model may contain `/` and `:`; the reasoning level (`off`, `minimal`, `low`, `medium`, `high`, `xhigh`) comes last. Each team's jobs and workers run on its route; Limen checks every route before it records the run.
- `--rounds` (default `draft`): a comma list of the rounds in `templates/group-member.md`. `draft`: each team works alone. `critique`: each team reads every other team's result and checks it against the code. `revise`: each team fixes its own work after the critiques. `final`: the first team reads every round and writes the group's one result; it must be the last round. Put the team you want as the final writer first.
- `--workers N` (default 0): each team may launch N jobs of its own (workers, worker continuations, reviews) with `limen spawn`, which runs them on the team's route. With 0, a team does the work itself.
- `--timeout D` (default 90m): one wall-clock deadline for the whole group, with a 60-second wrap-up reserve.
- Every team job runs detached. Started inside Herdr, each team's own job gets a tab that follows its log; the workers a team launches get none, because a detached job runs without Herdr's environment. `--detached` is accepted and changes nothing. The final output line is the group ID. Activation selects the root from the feature and working directory, not an inherited `LIMEN_CONTEXT_ROOT`.

Each feature holds one open group; several features run groups at the same time ("3 groups × 3 models" is three `group start` commands on three tickets). Repeating `group start` returns the feature's group ID and launches nothing until that group is closed or stopped, also after it finished, so a retried command never pays for a second run. Once it is closed or stopped and none of its jobs is live, the next `group start` records a new run.

The packet is the feature's `ticket.md`, committed. A shared `group/brief.md` and a per-team approach note `group/teams/team-N.md` are optional; when they exist, they must be committed too. Markdown is not executable configuration.

**The lead is this plant's Herdr coordinator pane, not a limen job.** The owner switches the group module on first (`"modules": {"group": true}` in `.agents/limen/limits.json`, through the owner channel's `land-owner`, see [Modules](setup.md#modules)): Limen reads the switch from the project's published copy, and with it off there, every `limen group` command refuses with `MODULE_OFF`. Start the coordinator with its start tool, `/usr/bin/node /opt/limen/seat/coordinator.ts start /path/to/your-project` (see [Start a coordinator in a Herdr pane](setup.md#start-a-coordinator-in-a-herdr-pane)), or `/reload` a running one after you switch the module on: the start tool registers the coordinator and passes every coordinator hook from the release through its entry, `hook/group-peer.ts` among them (by `hook/entry/group-peer-entry.ts`), which registers nothing while the group module is off. The hook registers the lead's session and process under `.limen/group-leads` and refreshes that registration about once a second; `group start` refuses a registration older than 30 seconds, with a reload hint. Do not write that file by hand. Pi passes `PI_SESSION_ID` to the lead's commands; a command without it is recognized as the lead when that registered process is its ancestor. That ancestor check grants group authority only. Jobs set `LIMEN_JOB=1`, so they cannot register as lead, and `group start` refuses them; do not `limen spawn` a substitute lead.

Repeat `--extension PATH` for trusted local extensions shared by every team, or `--team-extension team-N=PATH` for team-only additions. Common paths come first. Paths use the lead command's directory/home, resolve symlinks and deduplicate in first-seen order. Quote the whole `team-N=PATH` argument when it contains spaces; paths may contain `=`. All selections are checked before activation. See [path rules and trust limits](commands.md#start-and-continue-jobs).

The run records complete effective `teamExtensions` lists, including empty lists. Team jobs, workers, authorized reviews and worker continuations inherit their team's list through the ordinary job record and loaders. Omit member `--extension` flags, or repeat the identical canonical list; a different list fails before consuming a launch slot. Continuation also checks the parent's list. Route flags remain explicit. Malformed maps are errors. A repeated start does not change the extensions or recheck old targets; each actual launch checks its targets again. Every check of a start, each team job's own included, runs before `run.json` is written, so a refused start leaves nothing. The team jobs then start one by one, and each is a step that `run.json` records as the team's member. A team whose job fails to start is recorded as the run's `startFailure`, and the start exits with `GROUP_PARTIAL_START`, with the same command in `next`; that command, run again, starts the teams that have no job yet, and a team whose job never ran because its launch failed after its member was recorded, and leaves the started ones alone. `limen group status` shows the recorded failure.

## Rounds

The first round starts with `group start`: one job per team, labeled `FNNN team-N MODEL · ROUND`. Its task is the group contract (`templates/group-member.md`), the team's route and allowance, the packet, and the round's instruction.

A team's final message is its round result. When every team of a round has ended, Limen saves each result to `.limen/groups/GROUP-ID/rounds/R-NAME/team-N.md` and continues each team whose job ended `done` into the next round, in its own engine session and worktree. The next round's task names every team's result file, branch and worktree; the final round names every round. A team that failed or stopped sits out the rest of the run; its round file and its line in the lead's result say what ended it. A launch that fails records its reason in the round folder. The group finishes after its last round, when no team is left, or when the deadline leaves no time for another round.

A team job ends when its engine exits, as every job does. A team job whose worktree is gone or is no Git checkout when its engine would start fails at once with that reason.

Each team job that ends starts `limen group advance GROUP-ID` in its own process. The advance waits for that job's process to exit, takes the launch lock, and does nothing until the round is complete, so the finishes of several teams start a round once. `limen group status GROUP-ID` starts one too, which moves on a round whose last finish could not.

When the group finishes, Limen writes `.limen/groups/GROUP-ID/result.md` and tells the lead once: the final team's whole final message, or without a final round each team's whole final message from the last round, with the result paths; each team's route, state and branch; and the next step. With a live lead hook it is one group event that starts a lead turn. Without one it is a Herdr prompt to the pane the lead started the group from; `result-delivery` in the cabinet records which. A long result travels whole as a job wake does, over the Herdr socket ([Herdr wakes](jobs.md#wakes)). A result past the 1 MiB that Herdr reads in one request cannot travel as a Herdr prompt: `result-delivery` records the failed attempts with `prompt_too_large`, and `result.md` keeps the whole text. Team jobs never send ordinary completion wakes, and the lead does not hear their starts and ends.

## Work and share

Every member receives its canonical root, group and team IDs, feature pointer, the exact `limen` executable of the package that started the group (a member's shell may put another installed Limen first on PATH), and, for a team job, its route and worker allowance.

Only a team's own job launches that team's workers, through ordinary `limen spawn`, which takes the team's route from the run, since no flag gives a route; `limen continue` of a team's worker runs on the worker's recorded route. Worker continuations and separately authorized reviews each consume another slot, even if their predecessor finished. Reviews require a candidate branch owned by that team. Exhaustion never replenishes a run. Built-in helper agents do not bypass the allowance. A team's own job continues only into its next round, which Limen starts.

Members use one canonical `.limen/jobs/` cabinet while each team has its own Git worktree. Worker continuation retains its own worktree and same-engine session in a new linked record, without erasing predecessor receipts. Group members can read any job with `limen show` and `limen diff`. They cannot stop, steer, continue, watch, or land another team's job, and `limen land` refuses every job whose record names a group, from any shell, the lead's included. This is process isolation, not a hostile-code sandbox.

Rounds carry most of the exchange. Share only what a peer must not miss before the round ends: a disproved assumption, a help request, a checked candidate:

```sh
limen group share 'Finding: stale revisions can conflict. Check: … Commit/artifact: … Uncertainty: …'
limen group share --team team-2 'Question for team-2: …'
limen group wait
limen group wait --timeout 5s
limen group status
```

Members inherit verified membership and omit the group ID. The lead supplies it after the subcommand, for example `limen group status GROUP-ID` or `limen group share GROUP-ID 'Lead checkpoint: …'`.

`limen group wait` is a member-only command, internal to Limen ([Internal commands](commands.md#internal-commands)). A member is itself a job, and its work ends with its turn, so a team with a worker allowance keeps its turn open with `group wait` while its workers run. The lead never waits: it gets the group's result once, when the group ends. A caller outside a team, the lead with the group ID among them, gets exit 1 with the code `GROUP_WAIT_MEMBERS_ONLY` and, in `next`, `limen group status` with the group ID it gave, or without one when it gave none. The check reads the job's environment (`LIMEN_GROUP_ID`), which a member's own shell sets, so it is a guard against mistakes, not a security boundary.

Sharing writes only `.limen/groups/GROUP-ID/`, never the primary checkout's tracked packet. Member starts, terminal states and advisory changes are derived automatically from job records and reach only the member's own team. An uncertain tool-stall observation stays in the job record for the operator and is not broadcast. Findings attach to members' normal tool results; the lead receives findings and the result as compact, agent-attributed custom messages. No manual `watch` or `steer` setup is needed. Recorded seat opt-ins are not repurposed as peer transports.

A team with live workers stays inside its turn. When idle, it re-enters `group wait` each time a wait times out, until its workers are done, the group stops or its deadline expires. A wait that times out exits 0 with a text line that says its limit passed, `code` `null` and, in `next`, the same `limen group wait` call, `--timeout` as it was given ([the final line](commands.md#exit-codes-and-the-final-line)). Each call ends so after at most 20 seconds: at its `--timeout`, or at the 20-second cap on the whole call. There is no process watchdog: when the cap cuts off an in-flight cabinet operation, the call prints no events after its final line, and the process ends when the operation returns. Inspect any uncertain receipt before deliberate recovery. Waits and acknowledgments share no new events. Unread events alone never keep a finished worker alive.

The group has one wall-clock deadline. Each worker's deadline is the group deadline minus the recorded 60-second wrap-up reserve. A launch with no remaining worker time is refused. Each job's wrapper enforces the recorded deadline; a group launch refuses an ordinary `spawn --timeout`.

## Delivery evidence

`limen group status GROUP-ID` shows the feature, the round now running (or where the result is, once finished), the local deadline and minutes left, stopped and closed flags, and one state row per member with its team and round. A reserved member whose job has no record yet reads `no job record yet`. Members omit `GROUP-ID`. The full run, its events and their receipts are JSON files in `.limen/groups/GROUP-ID/`. Job records remain authoritative for job state.

Each event has one receipt per recipient. A receipt moves from queued to accepted, observed and processed. None of these states proves that a member agreed with or acted on the event. A receipt marked `uncertain` means a delivery was interrupted, so the event may or may not have reached its recipient. Inspect it before you act on it. Limen tries each recipient and event at most twice automatically.

A message is two lines: the header `[limen-group-delivery:TOKEN]`, then one JSON line, `{"events":[{"author":TEAM,"job":JOB,"kind":KIND,"length":N,"text":TEXT}],"omitted":N,"evidence":PATH}`. Each event's text is a JSON string, so no text a member wrote starts a line of the message, and its one header line is Limen's. `author` is the team (`lead` for the lead, `limen` for the group's result), `job` the member's job the event comes from (`lead-SESSION` for the lead, `limen` for the group's result), `kind` is `finding`, `lifecycle` or `result`, `length` counts the characters of the text, and `evidence` is the folder of the recipient's receipts. The hook reads a delivery's token only from a line that is the header alone.

One message carries at most eight events and 8,000 characters of shared text. A single longer event, such as a group result, goes alone and whole. Omitted detail stays in the cabinet: `omitted` counts the events left out, and the `retained` field, present when it is above 0, names the cabinet's events folder that keeps them. Processed events are not delivered again. A finished member keeps its unread events for a deliberate continuation; Limen does not respawn it.

When the cabinet is busy, routine sweeps skip it instead of failing the member. A later sweep shares the updates. Group spawn and continue wait for a launch in progress to finish, up to 60 seconds; a launch that holds the launch lock longer makes them fail with `LOCK_TIMEOUT`, and they can run again.

## Stop, recover and close

```sh
limen group stop GROUP-ID
limen group status GROUP-ID
limen group close GROUP-ID
```

Stop blocks new launches and new rounds, waits for a launch in progress to finish, and then stops the group's members only. `stop-report.json` lists the processes that survived or that Limen cannot confirm stopped; then the stop ends with `GROUP_STOP_INCOMPLETE`, and running it again does its steps again. While running it again can still stop each of them, the stop exits 3 with `limen group stop GROUP-ID` in `next`. A cause that no rerun changes gives the stop the exit code of its class instead: a member whose record runs with no recorded pid names no process to signal, so the stop exits 4 with `limen seat sweep` in `next`, which ends such a job, and then `limen group stop GROUP-ID` finishes the stop. Stop keeps branches, worktrees, round results, findings and unread events. A team job that fails or stops early sits out the later rounds; there is no roster repair.

Every unclosed group's member worktree and job record is protected from the daily prune and the daily retire of `limen seat sweep`. Close decides from each member's job state and recorded processes, never from whether its worktree still exists. It refuses while a member is not over: its state is running, a process it recorded (its pid, its Herdr agent, its owner) still runs or cannot be checked, or it has no record yet. The refusal names that reason and the pid; close never signals a process. A pid no process holds counts as gone at once; one that exists is checked against its recorded start time. Close also refuses while a member's worktree has uncommitted Git work. A worktree that is gone or is no Git checkout holds none: close names each such folder, and prune removes it after close. Refusal preserves all protection. Commit or recover dirty work deliberately; never force-delete it to make close succeed. Successful close releases clean member paths for ordinary pruning, but retains the group cabinet and the events shared in it.

Resume the original lead session to recover its subscription and bounded catch-up. A different session does not silently inherit lead authority. A command that fails with `LOCK_TIMEOUT` (exit code 3) names a cabinet or launch lock and its owner: the pid, the process's start time, the boot and since when it holds the lock. Run the command again once that process has ended. Limen takes over a lock whose owner is gone (another boot, no process under its pid, or another process there); it never evicts a live owner, nor one the system cannot describe. An uncertain or interrupted recovery is evidence to inspect, not a reason to launch a replacement roster. Retained evidence is addressed by group ID, independently of the feature's current lane.

When the result needs filing, the lead puts selected round results in the feature's `group/findings/` and writes `group/synthesis.md`. The lead commits them as an ordinary documentation change. Moving the feature does not move or strand its live cabinet. The lead lands the group's result before the close ([Land](#land)); `limen group close` names the land job and its state, or, when its record cannot be read, the reading's code (`BAD_DATA`, `NOT_MIGRATED`); the land job is no member, so it never holds the close back.

## Land

```sh
limen group land GROUP-ID
```

The group's one result is the job of its `final` round. Once the group has finished, the lead runs `limen group land GROUP-ID`. It makes a job that no engine runs, of the role `group-land`, on a branch of its own, `limen/<id>`, at the tip of the final job's branch, with no worktree, and ends it done at once. Its record names the group in `landsGroup` and no `group`, and holds the ticket's criteria from the published copy, as a spawn's record does ([How a job gets its ticket](jobs.md#how-a-job-gets-its-ticket)). Its done end, as every done job's end, records Limen's run of the criteria at that tip and starts it ([Criteria runs](jobs.md#criteria-runs)). The command prints the job and its tip, and in `next` the review of that tip, `limen spawn reviewer FNNN --head <tip>`: a reviewer of a ticket reviews the ticket's newest finished job with unlanded work, and the land job is one. `limen land <job>` lands it by land's conditions, as any job: a passed run and a PASS at its tip ([Land and clean up](commands.md#land-and-clean-up)). A worker of the ticket works on the land job's branch, as the repair after a failed review does; the land job has no worktree and no session, so `limen continue` refuses it (`JOB_NO_WORKTREE`), with that worker's spawn, `limen spawn worker FNNN`, in `next`. So every refusal of `land` and `continue` that would name a continuation of the land job names that worker's spawn in its place. After a FAIL of the review at its tip, land's `REVIEW_FAILED`, and `REVIEW_GIVEN` of a continue of that reviewer, name `limen spawn worker FNNN` in `next` once Limen filed the review on `main`, and the worker's task names the filed review, as a continuation's does. After a failed run of the criteria at its tip, land's `RUN_NOT_PASSED` names `limen spawn worker FNNN --note "<instruction>"`, with the instruction built from the failed IDs that a continuation would get; a note takes at most 120 words, so when the failed IDs do not fit, the note names as many as fit, how many more failed, and `limen show <job>`, which lists them all; `BRANCH_CHANGES_BOARD` and the fix line of `TICKET_CHECK_FAILED` give their instruction as `--note` the same way.

The run records the land job as `landJob` in `run.json`, its last step. The same `group land` run again prints that job and the review of its tip, writes nothing and exits 0, so a lead that lost the output gets the job again. A land whose last step failed records the land job it made when it runs again. Before it writes anything, `group land` refuses a member (`GROUP_LEAD_ONLY`), a group that has not finished, or that was stopped before it finished (`GROUP_NOT_FINISHED`), a closed group (`GROUP_CLOSED`), and a group with no final result: one that ended in a round that is not `final`, or whose final job is not done with a branch and a base, or whose branch is gone (`GROUP_NO_FINAL`, which names the group's rounds). The land job's branch holds the final team's commits since its base, so the review sees the final team's work, and the earlier rounds' work only as far as that team took it into its branch.

A member's job never lands on its own: `limen land` refuses a job whose record names a group, from any shell, the lead's included, and a call from a member's shell before it reads the job (`LAND_IN_GROUP`).

## Reproducible proof setup

The real-agent proof is separate from native regressions. Prepare, but do not automatically launch, its disposable repository:

```sh
node /path/to/candidate/bin/limen-group-fixture.mjs /absolute/new/disposable/repository
```

The generator commits a small ticket and its acceptance test, with no remote, and prints the interactive-lead setup and a three-team draft, critique and final command. The task source intentionally does not exist yet; the teams write it. No dependency install is needed for the fixture's native Node tests.

A pass needs: every round's jobs on their recorded routes, each later round's task naming the earlier results, the final result committed on the first team's branch with `npm test` green, and exactly one result message in the lead's session after the last round, with no wake for any team job. Retain the candidate SHA, fixture path, command, group and member IDs, round folders, `result-delivery`, real check output and the lead transcript excerpt. Queue acceptance or a clean worker exit is not a pass. Quota or engine failure preserves evidence without changing models.

## How it works

You do not need these mechanics to run a group. They explain the evidence that status, receipts and errors show.

- **Cabinet:** the group's folder, `.limen/groups/GROUP-ID/`. It holds `run.json`, immutable event files and `receipts/RECIPIENT/EVENT.json`.
- **Occurrence:** one observed lifecycle transition. An unchanged advisory produces no new event, but the same advisory after an observed clear is a new occurrence. Limen records a pending occurrence before it shares it. After an interruption, the next sync finishes that event and its missing recipient receipts before it observes the next value. It keeps receipts that are already accepted or processed.
- **Lock:** a `.lock` file in the cabinet, so that one process at a time changes the cabinet. It holds its owner's record: the PID, the process's start time, the boot ID, a random token and the time it was taken. The file appears with the whole record in it, never empty. A command waits up to 60 seconds for it, then fails with `LOCK_TIMEOUT` (exit code 3, safe to retry), naming the lock and its owner. Routine supervisor, hook and finalization sweeps skip a held lock. Unchanged state and advisory markers do not take the lifecycle lock; delivery and the sharing of lifecycle events take one hold when work is pending.
- **Takeover:** how Limen recovers the lock of a gone owner. It takes a claim on the record it found dead, itself such a lock, reads the lock again, and renames it away only while it still holds that record. So two recoveries cannot both win, and a lock taken in the meantime is never moved. Then it takes the lock like any other process.
- **Launch lock:** a second lock that one launch holds while it creates its job. Membership is claimed only after Limen takes this lock, so the allowance, stop and deadline checks run against the current roster. Spawn, continue, stop and close wait for it up to 60 seconds, then fail with `LOCK_TIMEOUT`. A gone owner is taken over as above; a stuck live owner is never evicted.
- **Launch fence:** the `stopped` flag in `run.json`. Stop sets it first, so no new launch starts while stop drains the launch lock.
- **Delivery claim:** a token and owner PID written into a receipt while one process delivers that event to that recipient. Claims run one at a time per recipient. Continuation inherits proven processing from its predecessor chain.
- **Lease:** the 30 seconds after a claim during which no other process retries it. After the lease, a dead owner's claim becomes retryable; a live owner is not displaced.
- **Transport acceptance:** the point at which the transport took the message: CLI output was produced, a tool or custom message was emitted, or the lead transport accepted the custom message.
- **Mistake guards:** the checks that read the caller's environment or a tool's name, which a member's own shell and tools control, so each is a mistake guard, not a boundary. They are: `limen land` from a member's shell, `limen group start` from a Limen job or a member, `limen group stop`, `limen group land` and `limen group close` from a member, `limen group wait` outside a team, a member's stop, steer, continue, watch or land of another team's job, a group worker's spawn, the continue of a team's worker by anyone but its team's own job or the lead, and the group hook's block of Pi's `task` tool. State conditions hold without them: `limen land` refuses a job whose record names a group, from any shell; every job that starts or runs holds a slot of `maxJobs`, a group's included, so a job a member spawns outside its allowance still takes one; `limen group start` needs the lead's live registration under `.limen/group-leads/`; `limen abandon` refuses a member of an open group by its record. The other checks have none: the processes of one account can read and change each other's files and environment (gate 2's accepted risk of the same account).

The receipt states mean:

- **Queued:** durable event and recipient work, including a claimed delivery whose transport has not accepted it yet.
- **Accepted:** transport acceptance happened. This does not prove that a model consumed the message.
- **Observed:** `observedAt` records that the delivery token appeared in the hook's next model-context event.
- **Processed:** a non-errored assistant response followed that observed context. It does not prove agreement, adoption or successful collaboration.

A crash between transport and observation is ambiguous; delivery is not exactly once. Retained tokens, owners and `uncertain` receipts expose that ambiguity. The two automatic attempts count separately for each recipient. Receipt processing never shares another event.
