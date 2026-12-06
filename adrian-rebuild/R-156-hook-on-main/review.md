<!-- PL: Recenzja R-156 (hook na `main`). Runda 1 (noc 5/6.12): PASS z pięcioma uwagami bez rundy poprawek —
odmowa `checkout --detach` na `main` (przypuszczenie) do dziennej kontroli seata, słowa odmowy po `reset --hard` do
bramki 5.6, zdania manuala do dalszego ticketu, odchylenia naprawy opisane w wyniku, `check.mjs` w łańcuchu commita.
Stan: recenzja zamknięta. -->

# R-156 review

## Round 1 (2026-12-06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-156.diff` (the change at HEAD
`41876f07`, the implementer's run accepted by D-226), after the main session's gate (exit 0, 3064/3064, tools 745/745)
and `fails-before.mjs` (exit 0, 28 of 397 fail at HEAD); `review-guard.mjs compare` → unchanged;
`review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-7 met (AC-7: `LIMEN_MAIN_BY` only in the env of `mergeCommit` and `moveHead`, named by neither
list; the hook passes a person's shell and every line but `main`'s; one `next`; "a mistake guard, not a boundary" in
the hook's comment and the module's header).

Findings and what the main session does with each:
1. note · guessed · a session's `git checkout --detach <older sha>`, `git checkout <tag>` or `git bisect` while `HEAD`
   names `main` is probably refused as taking a commit off `main`, though `main` does not move, since git reports the
   detach as a line of `HEAD` while it still names `refs/heads/main` at `prepared`; untested, not run. **No change in
   this ticket**: unproven, and outside Limen's flows (the coordinator's checkout stays on `main`, a review's worktree
   is detached apart); the seat check of block `publish` by day (Out of scope, D-215 (3)) adds a detach in the
   coordinator's checkout beside the branch switch the outcome names, and a refusal found there is a fix ticket
   (`outcome.md` → Open point 6).
2. note · guessed · after `git reset --hard` or a rebase git has rewritten the files and the index before the ref
   transaction, so "your files and the index are kept" is untrue there. **No change**: the refusal's words are the
   session's, listed for Adrian at gate 5.6 (Decision (2)); `outcome.md` → Open point 1 names the case.
3. note · observed · `templates/manual.md` → Own work keeps "**Spawn** when the work outlives one sitting…", whose
   alternative left with Change 8, and Recovery still teaches a bad merge's repair with git. **No change**: within
   Change 8's list; `outcome.md` → Open point 2 names it for the ticket that rewrites those passages (T-34 (4)).
4. note · observed · the repair departs from Change 7's steps (1) and (2) (the held branch named after the first
   commit past the published one; `update-index` and `read-tree` in step (2)), justified and covered by the walk test.
   **No change**: `outcome.md` → Deviations 1 and 2 record it.
5. note · observed · `check.mjs`'s recorded run predates the main session's edits of `plan.md` (D-226) and `ticket.md`.
   **Done**: the commit's chain runs `check.mjs` and stops on its exit code (D-224).

Taste questions: T-29 yes (two tests pair two cases of one mechanism each, one of them as Change 9 asks); T-30 yes;
T-14 yes; T-40 no new wait on the owner; T-41 no new command.
