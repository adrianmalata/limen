# Reading Herdr and Limen status

A pane can be ready for your next message while its Limen jobs are still
`RUNNING`. Herdr describes the conversation; `limen status` and `limen show <id>`,
which read the job's record, describe the job. Neither tells you that a candidate landed.

`limen status` is the project's inbox for the owner. `Running` lists every
RUNNING job record (including workers in another Herdr workspace) with its tab,
minutes since start, activity, and last tool. `Candidates to inspect` lists
`done` jobs whose branch still has commits outside the checked-out branch; a
clean exit is not approval, so `limen land` refuses each one until its
conditions hold, and `limen show <id>` prints the unmet one. `Failed or
stopped with unlanded commits` lists `failed` or `stopped` jobs in the same
position. A commit counts
as landed when it is an ancestor of the checked-out branch or a patch-equivalent
copy of one there (cherry-pick, or through an integration branch).
The daily retire of `limen seat sweep` moves each finished, failed, or stopped job that its record
marks `landed` or `abandoned`, at least 24 hours before, to the job archive, never judged from the branch, and skips a job whose worktree or
branch still holds unlanded work (it prints a `kept` line for its worktree). Jobs with no unlanded commits appear
under no heading. Both lists cover the last seven days; `Older: N records` counts the
rest, and `limen status --all` lists them under the same headings.
Open groups appear once with their member-branch count and `limen group status <id>`;
the coordinator decides what lands. Closed groups leave the inbox.
The status command also lists agent tabs whose working directory is the project or one of its
repositories, from Herdr's agent list alone, since a job's record names no tab that
spawned it. If that list fails, `status` says so on one line, and coordinator
status is unknown; the project's registered coordinator is the one that root's
start tool registered. A missing repository leaves landing
status unconfirmed. A `done` Herdr tab does not prove a merge. `status` does
not judge review acceptance or choose the next lane.

## Role spaces belong to a project root

Job log views and diff views share role spaces labeled
`repo workers · /canonical/path/to/repo` (or the corresponding role). The full
canonical root distinguishes projects with the same directory name; symlink
aliases reuse the same space. An adjacent repository can supply the tab's cwd
without changing the requested role-space root.

An unqualified legacy label such as `repo workers` does not establish project
identity. Limen leaves that space alone and creates a qualified one; it does not
rename, move, or close human spaces. Existing job records still focus their
recorded tabs. If several spaces have the same qualified label, Limen logs an
`ambiguous Herdr role space` advisory instead of selecting one.

## Pane readiness is not job completion

| Herdr state | What it means |
| --- | --- |
| `working` | Herdr sees the agent working. This is not a count of Limen jobs. |
| `idle` | The agent is ready for input and its tab has been seen in the focused UI. |
| `done` | The same underlying idle state after unseen background work finishes. Seeing the tab changes it to `idle`, not the job state. |
| `blocked` | Herdr recognized an approval or question UI. Inspect that evidence. |
| `unknown` | Herdr cannot confidently classify the agent. It does not prove completion. |

Limen adds labels to native `idle` and `done`, without changing Herdr's lifecycle.
For example, `2 RUNNING` means there are two unfinished
job records visible here even though the coordinator can take input. The job
names and activity follow, with useful words before the feature number:
`team-2 coordinator · F773 tool`, or `session repair · F012 done`.
Legacy feature-first group labels use the same word order in the display.
Details stop after three jobs in each group, but counts include all RUNNING jobs.
The status line shows the same job line. A warning such as `1 of 14 needs attention`
counts only dead jobs, not every running job.

The status line, `limen status`, and the reaper use the wrapper's PID, start time and
boot id to judge its owner. When the owner is gone, the status line and `limen status`
show it and change nothing; the reaper of `limen seat sweep`, which its timer runs
every minute, ends the job's scope before it records the job as failed.

A finished job stays on the job line until it lands or closes. It lands when
its recorded commits are in the checked-out branch, by the same test as
`limen status`. It closes when its feature folder moves to `done/` or
`dropped/`, or when the sweep's daily retire moves its record to the job archive. A job without
commits cannot land, so it stays until it closes. Limen checks lands and closes
after each coordinator turn and every 30 seconds. When no running or finished
job remains, the overlay clears. That is not a merge verdict.

Every job of the project is its registered coordinator's, whichever session or tab
spawned it ([Wakes](jobs.md#wakes)), so the job line names no job as watched or
unwatched. Only the registered coordinator's session gets the project's wakes and
writes its tab's name: the project folder's name, which the start tool gave the
tab, then a suffix that counts the project's jobs: `· 2 running` counts
live jobs, and `· 1 finished` counts finished jobs that have not landed or closed
and that finished after the owner's last message. A Limen wake message does not
reset it. Each change of the suffix writes the folder's name again, so a rename of
the tab lasts only until then.

A job tab's label ends in `· running` while the job runs. The tab follows the
job's log; the job runs detached, so nobody types into it.

When a job finishes, Limen closes its tab. The job log records the result:
`herdr tab close <tab>: closed`, `already closed`, or the refusal. Limen retries a
refused close once. If the retry also fails, the log says
`failed after one retry`, and the tab label changes to the final state, for
example `· done`. `limen open <job>` opens a log view again, and `limen diff <job>`
opens the job's diff in a tab of its own; Limen records the place of each.

`limen land`, in its `cleaned` step, `limen ticket done` and `limen abandon`
close the job's recorded tabs, its log tab and its diff tab, before they end, with
the same close and retry, and print one line for each tab. They leave a tab whose
label is not the job's and the tab of the pane they run in. The daily steps of
`limen seat sweep` close the tabs still open of finished jobs whose features are
all closed.

## Activity is evidence, not a human blocker

`think` is the last recorded thinking activity, not proof that tokens are arriving
now. `think` can persist through a long silent turn while the job remains
RUNNING. `tool` names tool activity;
`wait` records a turn boundary or waiting activity. Neither silence nor `wait`
says the owner needs to answer a question.

`dead` means the job's wrapper is gone (its PID, start time or boot no longer
match) while the job record still says RUNNING; the job's scope may still hold
its engine until the seat sweep ends it, within a minute on its timer. Keep that
warning separate from waiting; inspect the job and its wrapper rather than
treating it as successful completion. Likewise, preserve a real Herdr `blocked`
prompt instead of replacing it with a generic idle label.

## A candidate is not landed work

A job marked `DONE` ended; it may have produced a candidate, partial work, or
nothing. Read its handoff, commits, diff, and exact check results. A candidate
waits for the conditions that `limen land` checks, among them Limen's run of
its criteria at its tip and, for a change outside `spec/`, a review's PASS
there, then for the coordinator's land, even if its tests passed; it waits for
the owner only when its branch changes an owner file, which lands through the
owner channel. When the owner must decide, the coordinator asks with
`limen ask --kind decision`; do not infer a question from `wait`.

“Merge-ready” is a judgment supported by review and evidence, not a pane state
or an automatic consequence of `DONE`. “Landed” requires the accepted change in
the target branch, with its landing commit named. Limen does not derive either
judgment from activity, and it has no merge-readiness state.

## A wake is separate evidence

A completion toast or queued message is not a confirmed coordinator response.
The local wake hook records delivery only after its injected message enters a
turn, gets an assistant answer without error or abort, and the run it entered has
settled. The records
under a job's `notify/claims/` and `notify/delivered/` distinguish pending from
confirmed delivery. Confirmation is not the owner's review or proof that a separate
recipient observed a notification.
