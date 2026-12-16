<!-- PL: Recenzja R-237 (jeden bezpieczny krok uszkodzonego rekordu zadania i nazwane błędy modułów zadań). Runda 1
(16.12, przebieg nocny D-274): PASS, AC-1–AC-6 spełnione, osiem uwag bez blokujących. Uwagi 1, 5 i 6 trafiają do
punktów otwartych `outcome.md`, uwagi 2 i 3 są odrzucone z powodem, uwagi 4, 7 i 8 potwierdzają `outcome.md`. Stan:
zamknięta w rundzie 1, bez rundy poprawek kodu. -->

# Review of R-237

## Round 1 (2026-12-16, the night run of D-274)

- Before: `rebuild-implementer` → `DONE` with seven deviations and two open points; `compare --git` → "within its
  limits". The main session's gate → tests 4440/4440, tools 872/872, exit 1 only for D-105's check, which named two
  new ignored files the day session wrote into `adrian-rebuild/.night/drafts/` while the gate ran (D-102 (1)), none of
  them the gate's own; it runs again on the tree that is committed, as R-217's did. `fails-before.mjs` → exit 0 (17 of
  824 fail at `7415ef0b`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; eight notes, none blocking; T-29, T-30 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `limen show` of a job whose record names a workspace repository that is gone now ends with exit 2 `BAD_REPO`, a usage error for a `show` with no `--repo`, where it showed an `INVALID` row | to `outcome.md` → Open point 3 (D-092): the class is `workspaceRepository`'s (`src/project/git.ts`), which the removed catch-all hid (T-01); a gone repository is the environment's, so the ticket that next edits that reading gives it its own code; the non-Git workspace is a module off by default (G1.9, G1.10) |
| 2 | note · observed: on a launch failure the cleanup awaits `versions` before `finalizeJob`, so a failed write of the versions' side failure leaves the job's `failed` end to the reaper | rejected: the promise rejects only when `recordSideFailure`'s own writes fail (the record's read under the job's lock, the log's append), the same writes `finalizeJob` makes next, so `finalizeJob` would meet that failure too; `cleanedUp` names both failures, so none vanishes (T-01), and the reaper ends the job; awaiting the versions after `finalizeJob` would drop them from every launch-failed record, since nothing writes after a terminal state |
| 3 | note · guessed: `knownZone` takes only `Intl.supportedValuesOf("timeZone")` and `UTC`, so a zone alias the list leaves out gives no reset | rejected: the provider names `UTC` and `Europe/Warsaw` (D-071; `limitReset`'s doc comment; the texts of the tests), both taken; a name the list lacks gives no reset and the usage reading takes over (A-016 (4)), so no work is lost; the old form, a `RangeError` check, is a handler the scan of D-269 (2) counts |
| 4 | note · observed: `openGroup` rethrows `GROUP_RECORD` for a damaged run file, so every reading of unlanded work ends on it | unchanged: `outcome.md` → "Failures that now surface" lists it, D-269 (5) open point 11 asks for that list, and the prune's `retainedGroupJob` already ended so; nothing is deleted |
| 5 | note · observed: the step runs `git worktree list` whenever a `BAD_DATA` is built, also for callers that drop it (the reference resolver, the summary, the hooks) | to `outcome.md` → Open point 2, widened by the main session to name those callers (D-053 (2)): a cost only while a record is damaged |
| 6 | note · observed: a job whose worktree is gone but whose branch `limen/<id>` holds work gets "git's worktree list names no worktree of job <id>", with no branch named; Change 1's letter, not D-269 (4) (b)'s | to `outcome.md` → Open point 4 (D-092): naming a branch with no worktree is one more read in `damageStep`; meanwhile no work is lost, since the prune's and land's deletes of branches end on the same `BAD_DATA` first (`outcome.md` → the commands table) |
| 7 | note · observed: Deviation 3's guard holds; the poller never runs as the workers' account (A-064), so it starts no git (A-063) | unchanged: it confirms `outcome.md` → Deviation 3 |
| 8 | note · observed: Deviation 6 does not lengthen `limen stop`; only the line `<id> is already <state>` prints after the grace | unchanged: it confirms `outcome.md` → Deviation 6 |
