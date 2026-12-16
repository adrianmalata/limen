<!-- PL: Recenzja R-238 (Herdr, podsumowanie statusu, Picture i platforma nazywają swoje błędy i czytają przez
walidatory). Runda 1 (17.12, przebieg nocny D-274): PASS, AC-1–AC-8 spełnione, siedem uwag bez blokujących. Uwagi 1 i 5
trafiają do notatki R-082 w planie, uwaga 2 do punktów otwartych `outcome.md` z poprawką jego opisu, uwaga 4 do
`## Unmeasured`, uwagi 3 i 6 zostają bez zmian, uwaga 7 jest odrzucona z powodem. Stan: zamknięta w rundzie 1, bez
rundy poprawek kodu. -->

# Review of R-238

## Round 1 (2026-12-17, the night run of D-274)

- Before: `rebuild-implementer` → `DONE` with nine deviations and five open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4497/4497, tools 872/872. `fails-before.mjs` → exit 0 (28 of 412
  fail at `4242f3b3`, one of them the A-066 status test by its checkout's path length, as R-202 recorded). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; seven notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `HANDLER_EXCEPTIONS` exempts every handler of a listed function, and the staleness test asks for one counted site, so a second throwless handler in `attempt`, `parseJson` or `signalTarget` would move no ratchet | to R-082's note in `plan.md` → `## Tickets` and `outcome.md` → Open point 7 (D-092): R-082 settles the exception lists ("R-082 asserts zero, or an exception list with a reason per entry", D-269 (3)) and pins each entry's count; the three functions hold one handler each today |
| 2 | note · proven: the detached closer's sink rejects, so a first refusal's line that the job's log does not take ends `closeJobTab` before its retry; `outcome.md`'s "after its close" is not true for that path | to `outcome.md` → Open point 6 (D-092), and the main session corrected the row of `:244` (D-053 (2)): no ticket of the plan rewrites the closer; a log that takes no line is a seat whose disk or permissions fail, the tab stays open and the sweep's daily close of leftover tabs closes it (R-103), so no work is lost |
| 3 | note · observed: `commandName` has no handler but drops `spawnSync`'s error with no trace | unchanged: it confirms `outcome.md` → Open point 3; the platform's contract (`src/platform/platform.ts`) gives "" when `ps` cannot say, and its one caller drops the part |
| 4 | note · observed: `processInfo` now throws on a read failure other than absence or ESRCH (EACCES under a `/proc` that denies reads), where `unavailable` counted the process as live | to `outcome.md` → `## Unmeasured`: the only `/proc` restriction a unit of the repository sets is the research runner's `ProtectProc=invisible` (`seat/units.ts`), under which another account's process reads as missing, so `absent`, before and after; the ticket's Risk accepts a read that now fails named (T-01), and `outcome.md` → "Failures that now surface" lists it |
| 5 | note · proven: `src/system-error.ts`'s header still says the platform adapter cannot import `src/outcome.ts` | to R-082's note in `plan.md` → `## Tickets` and `outcome.md` → Open point 2 (D-092), widened by the main session: the header also says R-082 moves "the listed lines" onto `hasCode`, though `ERRNO_TYPED` is gone; a comment of `src/` is code, so its fix would take a round, and R-082 rewrites the "until R-082" comments |
| 6 | note · observed: `groupRuns` now passes every error of a run's read to the sink, where the old handler rethrew all but `LimenError` | unchanged: a group's tree is a side channel of the page (R-206, R-208), and `bestEffort`'s contract names every failure of a side channel on its sink (R-234 Decisions 1 and 5); `picture serve` prints it with its words at each refresh, so a defect is not lost (T-01); `presentRun` wraps the file system's failures as `GROUP_UNREADABLE`, and Picture is a module off by default (G1.4, G1.10) |
| 7 | note · guessed: `UNIT_DIRECTIVE_INVALID` is class environment for the key's and the empty value's checks, which only Limen's constants can fail | rejected: the key is always a constant of the unit tables, and a bad key fails `test/platform/systemd-units.test.ts`, which renders every unit, before a seat runs it; the empty value and the control character can come from the installing shell (an empty or multi-line proxy name), the cause the class names (T-02); a second code for a key no runtime input reaches is a code no test can reach (KISS) |

Taste answers: T-29 "mostly yes" (three tests read several sites of one mechanism each, each failing before only for
the new behaviour; no finding); T-30 yes, but for `src/system-error.ts`'s header (note 5).
