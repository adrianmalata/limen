<!-- PL: Recenzja R-205 (`limen group land` tworzy job bez silnika w czubku wyniku końcowego grupy, który kryteria,
recenzja i `limen land` biorą jak każdy job). Runda 1 (noc 10/11.12): PASS, kryteria AC-1–AC-7 spełnione, pięć uwag
bez blokady; uwaga 2 (po FAIL recenzji joba lądowania `land` wskazuje kontynuację, która odmawia `JOB_NO_WORKTREE`)
idzie do poprawki w rundzie 2 (Decision 5), uwaga 1 poprawia tekst Rollback (Decision 4), trzy bez zmian. Runda 2:
PASS, pięć uwag; dwie (zamknięcie grupy pada po zapisie przy uszkodzonym rekordzie joba lądowania; `--note` ponad limit)
idą do ostatniej rundy poprawek 3 (Decisions 7 i 8), trzy bez zmian. Runda 3: PASS, dwie uwagi bez zmian. Stan:
recenzja zamknięta w rundzie 3. -->

# Review of R-205

## Round 1 (2026-12-10, night run)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3890/3890, tools
  840/840); `fails-before.mjs` → exit 0 (28 of 100 tests of the six changed files fail at HEAD); `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; five notes, none blocking; T-18, T-29, T-30 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the ticket's Rollback says a record with the new field reads as before after a revert; a job record holding `landsGroup` reads as bad data then, since the record's key check refuses an unknown key | fixed in `ticket.md` (Decision 4): the Rollback says what a revert meets, and that no such record exists while groups are off in every project (D-113); `changes.md`'s Rollback line says the same |
| 2 | note · observed: after a FAIL review of the land job, land's `REVIEW_FAILED` names `limen continue <land job>`, which refuses `JOB_NO_WORKTREE` with no `next`; the working repair is `limen spawn worker FNNN` | to fix in round 2 (Decision 5): a refusal whose `next` ends in another refusal with none leaves the coordinator without a step (T-37: `next` is the command that follows; T-41: the coordinator drives the flow without Adrian); the ticket made this job kind, so its land refusal is this ticket's, and no later ticket rewrites land's refusals |
| 3 | note · observed: Deviations 1 (`countedCommits` without a worktree), 2 (the worker spawn takes over the land job's branch), 3 (`ROLE_NO_ENGINE`) and 6 (`docs/jobs.md`) reach past `## Change`'s list of files | no change: each is a consequence of Change 1–3 that the outcome names with its reason, and the land job is the only record without a worktree that the new count path meets; Deviation 2 is the repair path that Decision 5 names |
| 4 | note · observed: the `ticket.md` diff only moves a line reference (`docs/groups.md:101` → `:103` after R-204) | no change: the main session's correction before the run, at R-204's HEAD |
| 5 | note · guessed: a process cut between `createJob` and `finalizeJob` leaves a `starting` land job, which a rerun ignores and makes a new one beside | no change: that is the leftover of any cut spawn (a `starting` record whose spawner is gone shows as never started, `shownState` in `src/job/listing.ts`), not a new kind; the rerun records only a `done` land job, so the run never names the leftover |

## Round 2 (2026-12-11, night run)

- Fixes: Decision 5 (land's `REVIEW_FAILED` for the land job names the ticket's worker spawn) by a fresh
  `rebuild-implementer`; its report found two more refusals of the kind, which the night run added to the round as
  Decision 6 before the review (a second fresh implementer, `RUN_NOT_PASSED`, `REVIEW_GIVEN`, `JOB_NO_WORKTREE`'s
  `next`, and by its rule `BRANCH_CHANGES_BOARD` and `TICKET_CHECK_FAILED`'s fix line). Each run: `compare --git` →
  "within its limits". The gate → exit 0 (3899/3899, tools 840/840); `fails-before.mjs` → exit 0 (37 of 109 at HEAD);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; five notes, none blocking; T-18, T-29, T-30, T-38, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `group close` writes `run.json` closed under the launch lock, then reads the land job's record outside it for its line; a damaged record throws `BAD_DATA` or `NOT_MIGRATED` after the write, and every rerun fails the same way though the run is closed | to fix in round 3 (Decision 7): a failure after the write that no rerun clears is the trace T-38 rules out, in this ticket's own line (Change 4) |
| 2 | note · observed: `RUN_NOT_PASSED`'s `next` for a land job is `limen spawn worker FNNN --note '<instruction>'`, and past the `note-words` limit the spawn refuses `BAD_NOTE` with a null `next` | to fix in round 3 (Decision 8): round 2's own `next` must pass the command it names, as Decision 5 asked of every such `next` |
| 3 | note · observed: commands outside land and continue (`CRITERIA_FAILED` and `CRITERIA_NOT_RUN` on a reviewer spawn, `UNLANDED_WORK`, `limen ticket check`'s fix line) still name a continuation of the land job; each chain now ends in a step through `JOB_NO_WORKTREE`'s worker spawn, without the instruction | no change: Decision 6's safety net makes each chain end in a runnable step, which was the defect; carrying the instruction through those commands is a rewrite of their repair text, which is not this ticket's; `outcome.md` → Open points |
| 4 | note · observed: Decision 6 changed `src/job/landing.ts` and `src/spec/ticket-check.ts`, outside `## Change`'s list | no change: both are inside Decision 6's rule ("every refusal of land … names the ticket's worker spawn"), and a job an engine runs keeps the old line byte for byte |
| 5 | note · guessed: no race test of `group land` (a state change between validate and apply, exit 3) | no change: T-38's race test is the shared runner's (`test/operation.test.ts`, "STATE_CHANGED: a held fact another process changed after validate ends the apply with exit code 3, before it writes"), and `group land` holds the run, the land job and the final tip through `view.hold`, which that test covers |

## Round 3 (2026-12-11, night run)

- Fixes: Decisions 7 and 8 by a fresh `rebuild-implementer`; `compare --git` → "within its limits"; the gate → exit
  0 (3901/3901, tools 840/840); `fails-before.mjs` → exit 0 (39 of 111 at HEAD); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; two notes, none blocking; T-29, T-30, T-38, T-40 and T-41 answered. The two fix rounds are
  spent; neither note needs code.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the land job's line catches only a `LimenError`, so a file-system error that is not one still ends the close, against Decision 7's "never fails the close"; read before the write, it leaves no trace, and a rerun reads again | no change: T-01 rules out a catch-all (outcome → Deviation 15), and the defect Decision 7 named, a failure after the write that no rerun clears, is gone: an `EACCES` or `EIO` now fails before the write, as any read of the close does |
| 2 | note · observed: `failedRunNote` counts words as spawn's check does, so the note always fits; the wording "and 1 more IDs" cannot occur | no change: the reviewer's own reading shows the note fits in every case, and the singular form is unreachable |

