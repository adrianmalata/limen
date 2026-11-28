<!-- source: T-14, T-18, D-142 -->
- seat: the always-on host that runs Limen, with its accounts, timers, Git checkouts, worktrees and queue of jobs.
- land: merge a finished job's branch onto the branch checked out in the project's checkout and close its ticket, with `limen land`.
- wake: the message Limen sends into the coordinator's session when a job ends.
- seam: the file, and the first edit in it, where a change starts.
- slice: the smallest coherent change that works on its own and is committed as one step.
- round: one pass of a repeated step: one review of a ticket's work, or one stage of a group (draft, critique, revise, final).
- candidate: the commit that a finished job offers for review and merge.
