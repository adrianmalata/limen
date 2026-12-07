<!-- PL: Recenzja R-176 (czas każdego kroku startu koordynatora i joba). Runda 1 (7.12): PASS, kryteria AC-1–AC-9
spełnione, cytaty z kodu Pi sprawdzone; sześć uwag bez zmiany kodu: odstępstwo 1 (zapis porażki wpisu, T-01) przyjęte,
trzy ograniczenia zapisane jako otwarte punkty wyniku, dwie uwagi bez działania. Stan: recenzja zamknięta. -->

# Review of R-176

## Round 1 (2026-12-07, by day, `limen-rebuild-88`)

- Before: `rebuild-implementer` made the change (`DONE`, five deviations in `outcome.md`); `review-guard.mjs compare
  --git` → "within its limits"; the main session's `fails-before.mjs` → exit 0 (3 of 6 tests fail at `HEAD`); its gate
  → exit 0 (3176/3176, tools 800/800); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met (AC-9: every quoted range of the
  vendored Pi code read and found to say what the ticket relies on; Pi's `session-manager.js` keeps a plain custom
  entry out of the context); six notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the failure of `appendEntry` is kept like the price capture's (channel `start-times`, field `pi.appendEntry`, code `START_TIMES_NOT_RECORDED`), beyond Change 5's "caught and the handler goes on" | accepted: T-01 forbids a failure that vanishes, and the price capture in the same handler already kept its own; `ticket.md` → Decisions |
| 2 | note · proven: in a coordinator, when both side channels fail at one start, the price failure overwrites the start-times failure, since the refusal file keeps the newest of a process | no change: the refusal file's one-per-process form is R-129's and T-32 (4)'s; a start without its entry shows in 5.10 as one without start times; `outcome.md` → Open point 1 |
| 3 | note · proven: `keepFailures` stops at the first failure it cannot keep, so a second is neither kept nor named | no change: both are kept in the same place, so a place that refuses the first refuses the second for the same reason, which the error to Pi names; `outcome.md` → Open point 2 |
| 4 | note · observed: two of the three files fail at `HEAD` at their import, the mechanism shown only by the implementer's extra run | no change: a new module cannot be imported at `HEAD`; the hook-set scan fails there on the mechanism, and the extra run in `outcome.md` → Fails before shows the hook's tests failing for their own reason |
| 5 | note · guessed: 5.10 prints the hook names of a job's entry with no check but their type, and a job can write its session file | no change: the LOOK lines already quote a job's session data, and the main session reads seat output as data (the rebuild prompt's trust boundary); `outcome.md` → Open point 3 |
| 6 | note · proven: Limen's guard of context entries and `usage.ts` pass a plain custom entry | no action |
