<!-- PL: Recenzja R-246 (w testach nie ma prawdziwego czekania: `waitJob` czeka na blokadę, a skan trzyma zero).
Runda 1 (17.12, przebieg nocny D-274): PASS, AC-1–AC-8 spełnione, dziewięć uwag bez blokujących. Uwaga 1 prostuje
odchylenie 8 w `outcome.md` i idzie do punktu otwartego 8, uwagi 3–5, 8 i 9 do punktów otwartych 9–11, uwagi 6 i 7
do notatki R-082, uwaga 2 potwierdza punkt otwarty 4. Wcześniej jednorazowy błąd sprzątania testu wake w przebiegu
`fails-before` rozstrzygnięty jako A-118 i R-252 (D-276). Stan: zamknięta w rundzie 1, bez rundy poprawek kodu. -->

# Review of R-246

## Round 1 (2026-12-17, the night run of D-274)

- Before: `rebuild-implementer` → `DONE` with eight deviations and seven open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4500/4500, tools 872/872. `fails-before.mjs` → exit 0, but only
  for one failure of a test this ticket does not change, in code it does not change ("the status line names three of
  five running jobs and counts the other two", `ENOTEMPTY` on `.limen/refusals` in its cleanup), 1192 of 1193 passing:
  settled by the night under D-183 and D-186 by D-133's method (`plan.md` D-276; `ticket.md` → Decision 4): 10 runs of
  `test/hook/wake.test.ts` alone on this tree, 10 of 10 pass; finding A-118; fix ticket R-252. The tool copies every
  changed file of `test/`, so it cannot show this change of tests failing; the implementer's in-tree runs are the
  proof (AC-8). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; nine notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: Deviation 8's `build.exitCode === null` is not "the same fact" as `stopped === undefined`: `BUILD` waits in its FIFO open, which a removed FIFO does not wake, so the element can hardly fail; `busyState` still asserts the test's fact | the main session corrected Deviation 8 (D-053 (2)); the element to `outcome.md` → Open point 8 (D-092): no ticket of the plan rewrites the test, and the job's keeping on running, the fact the test is about, stays asserted |
| 2 | note · observed: an empty-callback timer counts as an idle stand-in whatever its delay, so the A-088 test's one-second tail passes uncounted | unchanged: it confirms `outcome.md` → Open point 4; the inventory read it as (G), and Decision 2's in-process check is where a later change can drop the tail |
| 3 | note · observed: the narrowed spin rule misses a `for` spin and a `while` body that does more than assign a call's result | to `outcome.md` → Open point 9 (D-092): no such site stands (the scan's count is zero); the next change of the scan widens it where one appears |
| 4 | note · observed: a template substitution read as `_` hides a form a child spells through it, and a child script joined from lines hides a timer's delay | to `outcome.md` → Open point 9, as note 3 |
| 5 | note · observed: a FIFO a local helper of a `.test.ts` file makes in another top-level statement than its open is not counted | to `outcome.md` → Open point 9, as note 3 |
| 6 | note · observed: `fifoWriter` ends on `until`'s one-second re-check, and `until`'s doc says nothing there waits for time | to R-082's note in `plan.md` → `## Tickets` and `outcome.md` → Open point 3, widened by the main session to name the doc comment (D-092): only a seam of `finalizeJob` in `src/` makes that wait an event, and the comment is true again with it |
| 7 | note · observed: without the fake engine's pauses the end-to-end runs seldom cut a line inside a multi-byte letter | to R-082's note in `plan.md` → `## Tickets` (D-092), as `outcome.md` → Open point 2 asked: the deterministic proof is a function of the wrapper's stdout handling in `src/`; the 20 ms pauses only made a separate read likely, never certain |
| 8 | note · observed: no test checks that `waitJob` passes `lockPath` to its child | to `outcome.md` → Open point 10 (D-092): a test of `waitJob` itself whose lock goes later is a wait in real time, which T-31 (4)'s scan forbids; the argument stands in `waitJob`'s one call of its child |
| 9 | note · observed: `once(child, "exit", { signal })` reads a child's own `error` event as "still running" | to `outcome.md` → Open point 11 (D-092): a misleading message on a failure path, no wrong result |

Taste answers: T-29 yes, but for the background build's weakened element (note 1); T-30 yes, but for `until`'s doc
comment (note 6).
