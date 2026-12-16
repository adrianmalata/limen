<!-- PL: Recenzja R-231 (`group share`, `group close` i `steer` przez runner T-38, typowane odmowy, pliki grupy przez
walidatory). Runda 1 (16.12, noc D-273): pierwsza odpowiedź recenzenta odrzucona przez `review-verdict.mjs` (dwie uwagi
bez czwartej części), druga PASS, AC-1–AC-6 spełnione, cztery uwagi bez blokujących. Uwaga 1 (klasa
`STEER_INBOX_FULL`) poprawiona w rundzie 2 według T-02 i T-38 (`ticket.md` → Decision 1), uwagi 2–4 bez zmiany kodu, z
powodem. Runda 2: PASS, dwie uwagi bez zmiany (wąski wyścig powiadomień o terminie oddany R-235). Stan: zamknięta. -->

# Review of R-231

## Round 1 (2026-12-16, night run of D-273)

- Before: `rebuild-implementer` → `DONE` with nine deviations and five open points (`outcome.md`); `compare --git` →
  "within its limits". The main session's gate → exit 0 (4330/4330, tools 872/872); its `fails-before.mjs` → exit 0,
  the fifteen new tests and the five lowered ratchets failing at `e46186d6` (`outcome.md` → Fails before). Then
  `review-guard.mjs snapshot` and `diff`.
- Process notes of the main session, no change asked: the implementer wrote the code before the tests (its Deviation
  1), against protocol step 2's order; the main session's `fails-before.mjs` run shows every new test failing at HEAD,
  each for the mechanism it checks but the three race tests, which fail for their missing operation and whose re-check
  the reviewer confirmed by reading (note in its reply). The implementer also ran `fails-before.mjs` itself, a
  main-session command of `## Commands`; it wrote only ignored files under `node_modules/.rebuild-review/`, and
  `compare --git` passed. The next implementer's prompt names both.
- Reply 1: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → exit 1, two
  findings in three parts (two confirmations without a separate evidence part). Rejected, the review ran again
  (protocol step 5), the prompt naming the four parts and that a confirmation is no finding.
- Reply 2: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (close's apply re-reads the held member list and each member's over-and-clean fact under
  the launch lock, every member claim runs under that lock; every validate only reads); four notes, none blocking;
  T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `STEER_INBOX_FULL` is classed transient, but the condition never clears (`highest` counts delivered and rejected entries, which keep their numbers), so a rerun fails the same way | fix in round 2 (`ticket.md` → Decision 1): T-02 names class 3 "safe to retry", which a full inbox is not, so it is a refusal; T-38 (1) lets a refusal arise only in `validate`, so steer's validate refuses it and holds a free number. The ticket's reason ("empties as the job reads it") was wrong |
| 2 | note · proven: Deviation 5 departs from Change 3's letter: the run file keeps `GROUP_RECORD` and its one cast | unchanged: R-206 Decisions 11 and 12 fix `GROUP_RECORD` for a run file that does not read, naming the field and never its value; a recorded decision wins over the ticket's wording, which overlooked it. The cast goes with R-082's zero `CASTS` ratchet (`outcome.md` → Open points) |
| 3 | note · observed: a share now waits for the group's launch lock, up to 60 s, then `LOCK_TIMEOUT` | unchanged: Change 1 names the launch lock for share, so share and close read and write `closed` in turn; already in `outcome.md` → Open points |
| 4 | note · observed: steer's ready mark is read with `view.text` instead of `textFile`: a read error other than a missing file ends as a failure instead of `STEER_NOT_READY`, and a mark of whitespace counts as ready; no deviation names it | `outcome.md` names it as a deviation (round 2's update), no code change: the named failure is T-01's (`textFile` swallowed every error), and the hook writes `1\n` with an exclusive atomic write (`hook/steering.ts:129`), so a mark of whitespace is no state Limen makes |

## Round 2 (2026-12-16, night run of D-273)

- Before: a fresh `rebuild-implementer` (protocol step 6, D-220 (4)) after a new `snapshot --git` → `DONE`: Decision 1
  made, its changed test and two new ones (`outcome.md` → Deviation 11) written first and failing at round 1's code;
  `compare --git` → "within its limits". The main session's gate → exit 0 (4332/4332, tools 872/872); its
  `fails-before.mjs` → exit 0, 22 of 277 failing at `e46186d6` (the seventeen new tests and the five lowered ratchets,
  `outcome.md` → Fails before). Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (`STEER_INBOX_FULL` refused in steer's validate, the free number held and re-read under the
  job's lock, `enqueueSteer` refusing before its `mkdir`, the code declared; the codes table's sites match the tree);
  two notes, none blocking; T-29, T-30, T-02 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a deadline notice takes no job lock, so one that takes the last number after steer's apply re-read the held fact makes `enqueueSteer` refuse inside apply, which the runner ends as `REFUSED_AFTER_VALIDATE` (exit 5), not `STATE_CHANGED` | unchanged here: closing it changes the wrapper's and the research run's notices, outside this ticket, and it takes a job at entry 9998; already in `outcome.md` → Open points, and a note of `plan.md` → `## Tickets` gives it to R-235, which rewrites the wrapper's side channels (D-092) |
| 2 | note · proven: at HEAD the last-number race test fails because `steerOperation` does not exist, so that its mechanism makes it fail rests on the implementer's run against round 1's code | unchanged: a confirmation of `outcome.md` → Round 2's run, which the reviewer's reading agrees with; nothing to fix |

The review is closed in round 2: no blocking finding, and no note asks a change of this ticket's code, tests or
documents.
