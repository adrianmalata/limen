<!-- PL: Recenzja R-207 (członek zespołu z przydziałem workerów dostaje ich wyniki bez `limen group wait`, przez
wstrzymanie końca przebiegu zdarzeniem Pi `agent_before_settle`; `group wait` i `movedBy` znikają). Runda 1 (noc
11.12): PASS, kryteria AC-1–AC-8 spełnione, pięć uwag bez blokady; dwie kodowe (wstrzymanie nie widzi oczekujących
wiadomości ani przerwania; odpytywanie partii w trybie `wait` zamiast `skip`) idą do rundy poprawek 2 (Decisions 4 i
5), jedna to poprawka tekstu `outcome.md` przez sesję główną, dwie bez zmian. Runda 2: PASS, cztery uwagi bez
blokady i bez kolejnej rundy; opóźnienie `limen steer` przy wstrzymaniu wymaga zmiany `hook/steering.ts` poza zakresem i
czeka w otwartych punktach na sesję dzienną. Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-207

## Round 1 (2026-12-11, night run)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3944/3944, tools
  840/840); `fails-before.mjs` → exit 0 (26 of 404 tests of the 11 changed files fail at HEAD); `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; five notes, none blocking; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the hold does not see the queue, though Pi's handler context gives `hasPendingMessages()` and `signal` (vendored `core/extensions/types.d.ts` lines 256-264); a steer to a held team job waits for the next batch or the deadline, the whole run of a worker, where `group wait` let it in within 20 s | to fix in round 2 (Decision 4): the hold is this ticket's, and a steer it delays without bound is a regression of the coordinator's control (T-41) that the vendored context answers |
| 2 | note · proven: the hold polls `acceptBatch(…, "wait")` where `waitGroup` polled with `"skip"`, so a tick can block on the group lock and a LOCK_TIMEOUT throws out of the handler: Pi reports an extension error and the team job settles while its worker runs | to fix in round 2 (Decision 5): a member that settles with a live worker loses that worker's result, the failure the ticket exists to remove (priority 1) |
| 3 | note · proven: `fails-before.mjs` keeps the test tree, so the changed `test/fake-engine.mjs` runs at HEAD and the three new fake-engine tests pass there; `outcome.md`'s "every file fails" overstates for them | fixed by the main session in `outcome.md` → Fails before (D-053 (2)): the sentence names the files whose output shows no failing test line and points to the implementer's run before the change for the fake-engine tests |
| 4 | note · observed: at HEAD the s8 story fails at its template assertion, not at the hold; with only the template gone and no hold, it would wait in `until` for the settle instead of failing an assertion at once | no change: `until` is bounded and fails with "the condition did not hold in time", so the story still fails without the hold; the hold's own tests in `test/hook/group-peer.test.ts` fail at HEAD for the missing handler (the reviewer's T-29 answer) |
| 5 | note · observed: scope beyond `## Change` (`CONTRIBUTING.md` line 19, `docs/commands.md` line 117, the Pi contract's fixture and tests, the hold limited to the team's own job) | no change: each is in `outcome.md` → Deviations with its reason (D-121, T-32, and the worker that would hold itself to its deadline) |

## Round 2 (2026-12-11, night run, after 07:00)

- Fixes: Decisions 4 and 5 by a fresh `rebuild-implementer` (the hold gives way to a queued message or an aborted
  signal; it polls with `"skip"` and keeps holding while `batchPending` reports a batch); `compare --git` → "within its
  limits". The gate → exit 0 (3952/3952, tools 840/840); `fails-before.mjs` → exit 0 (33 of 412 tests of the 11
  changed files fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-8 met; four notes, none blocking; T-18, T-28, T-29, T-30 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Decision 4's queue check never sees a `limen steer`, since `hook/steering.ts` hands an inbox entry to Pi only in a tool result or at the end of a turn with no tool call; a steer to a held team job waits for the next batch, where `group wait` let it in within 20 s | no change in this ticket: the fix is in `hook/steering.ts`, outside `## Change` (a departure from the ticket, which the night does not take); `outcome.md` → Open points holds the options, recommended (b), a ticket in which the steering hook hands a pending inbox entry to Pi as a steer while a run's end is held, which Decision 4's check then sees; for the day session to settle (`plan.md` → `## State` → Next); groups are off on the seat and the projects paused (D-113), so no team job meets it before then |
| 2 | note · proven: the abort check does nothing under Pi 1.5.1, which gives a handler no signal at a run's end; Pi's `abort()` during a hold waits for it, bounded by the next batch, the last worker's end or the deadline; `limen stop` is unaffected (E-17) | no change: Decision 4 asked for it as a guard for an engine that keeps the run's signal; `outcome.md` → Open points says it fires on no Pi 1.5.1 run |
| 3 | note · observed: the test "the hold waits for a worker of its team that ends while it holds" writes `done` at the same time as the hold's first look, so it may pass without the loop | no change in this ticket: the loop is proven by the s8 story (the second worker released only after `agent_before_settle`) and the lock test (first ticks skip); the race goes to `outcome.md` → Open points, for the ticket that next changes the hold |
| 4 | note · observed: a team job with no workers gets one more turn when a peer finding is pending at its run's end, which changes its final message, its round result | no change: Change 1's "or a batch for the member is pending" asks for it, so a finding that came during the turn reaches the team before its result stands; the delivery keeps R-204's form |
