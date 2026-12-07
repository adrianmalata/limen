<!-- PL: Recenzja R-069 (rundy recenzji na ticket i ich limit). Runda 1 (7.12): PASS, kryteria AC-1–AC-10 spełnione,
osiem uwag; poprawione w rundzie 2: wznowienie po limicie okna bierze rundę rodzica i nie czyta archiwum, odmowa przy
nieczytelnym rekordzie nazywa rekord i krok naprawy, zdanie podręcznika ze znacznikiem limitu. Runda 2: PASS, pięć
uwag; przebieg fails-before wklejony przez sesję główną. Stan: recenzja zamknięta. -->

# Review of R-069

## Round 1 (2026-12-07, by day, `limen-rebuild-88`)

- Before: `rebuild-implementer` made the change (`DONE`, four deviations and three open points in `outcome.md`);
  `review-guard.mjs compare --git` → "within its limits"; the main session's `fails-before.mjs` → exit 0 (the four
  files fail at `HEAD`); its gate → exit 0 (3193/3193, tools 800/800); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-10 met; eight notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: at `HEAD` the two CLI test files fail at their import (the new helpers of `test/plant.ts`), not on the mechanism; the implementer's pattern runs show the mechanism | no change: the pattern runs in `outcome.md` → Fails before show each refusal and the round failing at `HEAD` |
| 2 | note · observed: `outcome.md` → Fails before does not hold the main session's `fails-before.mjs` run yet | fixed by the main session after round 2 (protocol step 4) |
| 3 | note · proven: one damaged `record.json` in the job archive makes every spawn, continue and quota resume of a ticket's job fail with `BAD_DATA`, a reading spawn did not do before; no doc names it | to fix in round 2 (`ticket.md` → Decisions, round 1 (a) and (b)): a quota resume reads no other record; a refusal on an unreadable record names it and the step to set it aside; docs name the archive read |
| 4 | note · proven: the manual's new sentence states the registry's 3 with no `limit: review-rounds` mark, so T-10's scan misses it | to fix in round 2 (`ticket.md` → Decisions, round 1 (c)) |
| 5 | note · observed: a quota resume records the count plus one, so a round counted while it waited gives "Round: 4 of 3" | to fix in round 2 (`ticket.md` → Decisions, round 1 (a)): a resume keeps its parent's round |
| 6 | note · observed: Deviation 1 (`next` is a ready `limen ask --kind request`, the owner sentence in the message) is sound under T-37 and T-21 (1) | accepted |
| 7 | note · observed: Deviation 3 (no round line in the advisory wake, T-01's tick) is sound | accepted |
| 8 | note · guessed: each completion wake of a ticket's job reads every live and archived record in the coordinator's hook, and nothing measures the cost | no change: a project's archive holds hundreds of small records, read once per wake; `outcome.md` → Open points |

## Round 2 (2026-12-07, by day, `limen-rebuild-88`)

- Fixes: a fresh `rebuild-implementer` with the paths of `ticket.md`, `review.md`, `outcome.md` and the diff (D-220
  (4)) made (a) and (c), then returned `BLOCKED` on (b) (where the step for an unreadable record goes); the main session
  settled it under D-183 (`ticket.md` → Decisions, "round 2's BLOCKED": the count alone, `BAD_DATA` at exit 4 with the
  step) and resumed the same agent, which made (b) (`DONE`). The main session ran `review-guard.mjs compare --git` after
  its own edit of `ticket.md` instead of before it: the run was reported void with the one difference the hash of
  `ticket.md`, which that edit made; it took a new `snapshot --git`, and the `compare --git` after the agent's hand-back
  → "within its limits". `fails-before.mjs` → exit 0 (6 of 41 tests fail at `HEAD`); the gate → exit 0 (3200/3200,
  tools 800/800); `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with `ticket.md`, the new diff and `taste.md`; `compare` → "unchanged";
  `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-10 met; five notes, none blocking; T-29 and T-30
  answered. A PASS round whose one fix touches only `outcome.md` closes with the main session's fix (D-053 (2)).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the main session's `fails-before.mjs` run is not in `outcome.md` → Fails before | fixed by the main session: the run, its counts and why two files fail at their import |
| 2 | note · proven: at `HEAD` the two CLI files fail at the import of the new helpers, as in round 1 | no change: the pattern runs in `outcome.md` show each test failing on its mechanism |
| 3 | note · observed: the step "move the job folder … out of .limen/" also follows a damaged live record, which for a running job could orphan its worktree | no change: settled by the round-2 Decision; a safe step for a live job is the record reader's (`outcome.md` → Open points (round 2), 1) |
| 4 | note · observed: the archive listing bypasses the view, yet `view.hold` re-runs the count under the jobs lock, so a move into the archive between validate and apply ends in `STATE_CHANGED` | no action |
| 5 | note · observed: the count's `BAD_DATA` keeps the reader's quote of the damaged file, printed as the coordinator's own command output, as before R-069 | no action |
