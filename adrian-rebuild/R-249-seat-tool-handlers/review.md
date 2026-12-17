<!-- PL: Recenzja R-249 (narzędzia seata nazywają swoje błędy). Runda 1 (17.12, przebieg nocny D-274, po godzinie
końca przy bieżącym tickecie): FAIL, dwa znaleziska blokujące (ujścia `bestEffort` sortujące błędy głównej ścieżki
po klasie; wyjątek `readRegistry` z powodem, któremu przeczą `unentered` i `grantsOf`) i siedem uwag; poprawki idą do
rundy 2 (Decyzja 1). Runda 2: PASS, trzy uwagi (dwa przesadzone komentarze do punktów otwartych, jedna poprawka
`outcome.md`). Stan: zamknięta w rundzie 2. -->

# Review of R-249

## Round 1 (2026-12-17, the night run of D-274, the ticket begun before its 08:00)

- Before: `rebuild-implementer` → `DONE` with six deviations and three open points (it also ran `fails-before.mjs`,
  a main-session command, whose run does not count); `compare --git` → "within its limits". The main session's gate →
  exit 0, tests 4532/4532, tools 872/872. `fails-before.mjs` → exit 0 (8 of 234 fail at `9635aa49`). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-5 met, AC-6 not met; two blocking findings, seven notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `asProblem` (`seat/main-watch.ts`) and `publishProject` (`seat/owner-channel.ts`) give `bestEffort` a sink that keeps a `WatchFailure`/`ChannelFailure` and rethrows the rest, a sorter of a main path's errors, which R-234 Decision 5 forbids | fix in round 2 (`ticket.md` → Decision 1 (1)); the main session checked the code and R-234 Decision 5's text |
| 2 | blocking · proven: `HANDLER_EXCEPTIONS`' reason for `readRegistry` and `rootLine` says every caller names, refuses or skips the error as not its own, but the owner channel's `unentered` and `grantsOf` drop an unreadable registry, and `unentered` an unreadable line, with no word (T-01; D-269 (5) open point 11) | fix in round 2 (`ticket.md` → Decision 1 (2)); the main session checked `seat/owner-channel.ts` (`read.kind === "read" ? read.lines : []`, `if (read.kind === "read")`) |
| 3 | note · observed: the non-sorting `problemSink` items are each run's per-item work, not side channels, but none goes on silently: every one ends its run non-zero, as R-238's `sortUnlandedBranches` | unchanged: no failure passes silently and no read newly stops a tool (the Risk); `outcome.md` names each |
| 4 | note · observed: `orFailure` (`seat/usage-poll.ts`) is a generic catch-to-value helper exempted whole, so a later call in the file could swallow a failure unseen | fix in round 2 (`ticket.md` → Decision 1 (3)) |
| 5 | note · observed: the sweep units' check and the proxy's start wrap every non-Limen error as environment `STEP_FAILED`, a bug of the tool's own code included (T-02: internal) | to `outcome.md` → Open points (D-092): the sweep check's old code gave exit 4 too; R-082, which ends `UNTYPED` and maps system errors to their class, takes the split of a system error from a defect for every tool |
| 6 | note · observed: `unitsBack` turns a non-Limen error of the previous commit's units step into a "second error" line, losing its stack and internal class | unchanged: it confirms Deviation 5; the deployment's own failure, the first, keeps its class, and the second line keeps the error's words |
| 7 | note · proven: the proxy's `STEP_FAILED` branch (a listen failure other than `EADDRINUSE`) has no test of its exit code and code (T-02's Check) | fix in round 2 (`ticket.md` → Decision 1 (4)) |
| 8 | note · observed: `repositoryFileOrDamage` (`src/project/published-copy.ts`) is a change outside `seat/` | unchanged: it confirms Deviation 2; it changes no counted site, and the owner channel's site needs it |
| 9 | note · observed: the `UNITS_INVALID` test's name joins two mechanisms ("… and its final line, and leaves no folder behind") | fix in round 2 (`ticket.md` → Decision 1 (5)) |

Taste answers: T-29 yes, but for the `UNITS_INVALID` test's name (note 9); T-30 yes, but for `seat/registries.ts`'s
header and the exception's reason, which finding 2 contradicts.

## Round 2 (2026-12-17, the night run of D-274)

- Before: a fresh `rebuild-implementer` made Decision 1's five fixes → `DONE`; `compare --git` → "within its limits".
  The main session's gate → exit 0, tests 4540/4540, tools 872/872; `fails-before.mjs` → exit 0 (13 of 346 fail at
  `9635aa49`, the four new tests of fix (2) and the proxy's `STEP_FAILED` among them). Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met; three notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `orWatchFailure`'s doc comment says its type makes a caller read the returned `WatchFailure`; the type does not force it | to `outcome.md` → Open point 6 (D-092): the rounds are spent, its one caller reads it, and only the module's private class comes back |
| 2 | note · observed: `unentered` skips a registry closed to its account, as the alerts' scan does and the exception's reason says, but `seat/registries.ts`' header does not mention it | to `outcome.md` → Open point 7 (D-092); Open point 1 already states the skip and why |
| 3 | note · observed: `outcome.md` → "Failures that now surface" says `grantsOf` dropped only an unreadable registry, though it also dropped an unreadable line | the main session corrected `outcome.md` (D-053 (2)) |

