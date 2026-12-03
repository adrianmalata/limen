<!-- PL: Recenzja R-149 (steer dociera do modelu na końcu najbliższego wyniku narzędzia). Runda 1 (3.12): PASS,
AC-1–AC-9 spełnione, pięć uwag bez blokujących: podwójne wysłanie przy `turn_end` jak przed zmianą, przypomnienia
R-043 mogą stanąć po korekcie, jeden test łączy dwa mechanizmy, nazwa testu s3 nie mówi, co sprawdza, i za długie
linie D-207 w planie (poprawione przez sesję główną). Stan: recenzja zamknięta. -->

# Review of R-149

## Round 1 (2026-12-03, by day, `limen-rebuild-72`)

- Before: the implementer's first run stopped with `BLOCKED` on T-09's budgets; the main session wrote Decisions 2–4
  into `ticket.md`, took a new `snapshot --git` (R-148's lesson) and resumed the same agent; `review-guard.mjs compare
  --git` after its second run → "the implementer's run is within its limits". Decision 5 (its Deviations 1 and 2)
  written by the main session after that. The main session's `fails-before.mjs` → exit 0 (19 tests failing at `HEAD`
  in six files); the gate → exit 0, 2584/2584 (808.9 s).
- Reply: `rebuild-reviewer` at effort `high` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met; five
  notes, none blocking; T-29, T-30, T-14, T-09, T-32 and T-31 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: on the `turn_end` path an entry goes twice when the send succeeds and the write of `accepted` fails | no change: as before the change; `outcome.md` → Open point 3 |
| 2 | note · observed: R-043's reminders, appended by the communication hook after the steering hook, can follow a correction in the same result, so "ends a tool result" is not always literal | no change: the correction still comes after the tool's own output, which the Risk's argument needs; `outcome.md` → Open point 5 |
| 3 | note · observed: one test covers two mechanisms (a result left unpatched; an entry delivered once), T-29 (3) | no change (D-092): `outcome.md` → Open point 6 |
| 4 | note · observed: the test of `test/s3-finish-wake.test.ts` is still named "…; 80% of a timeout steers once", while it now asserts the entry stays in the inbox | no change (D-092): `outcome.md` → Open point 7 |
| 5 | note · observed: two lines of D-207 in `plan.md` run past the wrap width | fixed by the main session, docs only (D-053 (2)) |
