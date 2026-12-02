<!-- PL: Recenzja ticketu R-132 (budzenia należą do zarejestrowanego koordynatora projektu; wycięte subskrypcje sesji,
budzenie zastępcze i trasa przez panel Herdra; alert `no-coordinator`). Runda 1 (2.12, dzień, recenzent na effort
high): PASS z ośmioma uwagami; poprawki F1–F6 w Decyzji 10 ticketu (awaria startu dostarczeń w pliku odmów, podsumowanie
bez joba z roszczeniem w toku, zaległe bez wylądowanych i porzuconych, tylko brak folderu jako pusta lista, pozostałości
z `*` jako jedna linia, test s3 rozdzielony i nazwy usuniętych testów w outcome), dwie bez zmian. Runda 2: PASS z
dwiema uwagami, obie bez zmian (otwarte punkty 8–9 w outcome). Stan: recenzja zamknięta po dwóch rundach. -->

# R-132 review

## Round 1 (2026-12-02, by day, `limen-rebuild-65`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session ran `gate.mjs` → exit 0, 2211/2211 (444.0 s), and `fails-before.mjs` → exit 0 (46 tests in 21 files fail at
  `HEAD`), and put that run into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 50 tool calls, 429 s, 224,902 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-12 met; eight notes, no blocking finding. Taste questions: T-14, T-18, T-19 and T-30 yes;
  T-29 mostly (two tests combine checks; the D-156 test's order assertion is not shown to bite).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: T-27 (1): `limenWake` is changed and keeps its "split pending" suppression (`hook/wake.ts:141`) | no change: as in R-002, R-003, R-004 and R-131, R-082's ratchet owns the split (`outcome.md` → Open point 1) |
| 2 | note: T-01: a failure of `startDeliveries` shows only in the chat, not in `limen status` (`hook/wake.ts:1016-1019`) | fix F1 (`ticket.md` → Decision 10): the gap R-131's note 1 closed for the registration read |
| 3 | note: the summary is built from every owed id before the claims, and `completionOwed` ignores claims in flight, so a job an earlier session is delivering is announced twice (`hook/wake.ts:572-597`) | fix F2 |
| 4 | note: `completionOwed` does not leave out a landed job, so a start summary and the `no-coordinator` alert can name one (`src/job/wake-delivery.ts:28-33`) | fix F3, abandoned jobs too: land and abandon are the coordinator's own acts on the job |
| 5 | note: `deliveredSlots` reads every error, `EACCES` included, as no delivery, so the alerts' account could ring `no-coordinator` falsely (`src/job/wake-delivery.ts:250-255`) | fix F4: T-01's explicit absence; step 5.11's seat check stays for the modes |
| 6 | note, guessed: the context message goes first only because the registration read settles on a later event-loop turn than Pi's next `session_start` handler (`hook/wake.ts:1009-1015`) | no code change: D-156 puts the check of the order on the seat (step 5.11), and the fake-engine test runs the real hook order; `outcome.md` gains it as an open point (F6) |
| 7 | note, proven: the outcome does not name every removed test (three s3 and coordinator-wake tests) | fix F6 (the implementer's `outcome.md`) |
| 8 | note: every job folder holds `notify/subscribers`, so `limen status` lists one leftover line per job folder until the drop (`src/project/leftovers.ts:95`, `:685-707`) | fix F5: a `*` entry's matches are one status line with their count |

The T-29 answer's s3 test ("a job spawned from another session's shell or from no session wakes the registered
coordinator's session once" also asserts the null origin) is split by F6; the alerts test of four negative cases of one
rule stays, one mechanism.

## Round 2 (2026-12-02, by day, `limen-rebuild-65`), the first round of fixes

- Before: the resumed `rebuild-implementer` made F1–F6 (`ticket.md` → Decision 10) and replied `DONE` (one command
  of its own, a chained `git stash list`, refused by the permissions; nothing ran); `review-guard.mjs compare --git` →
  within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2219/2219 (487.0 s), and `fails-before.mjs` →
  exit 0 (53 tests in 22 files fail at `HEAD`, the seven of Decision 10 among them), and put that run into
  `outcome.md` → `## Fails before`.
- Reply: a fresh `rebuild-reviewer` at effort `high`: 40 tool calls, 358 s, 161,822 tokens; `review-guard.mjs
  compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-12 met; two notes, no blocking finding. Taste questions: T-06, T-14, T-18, T-19, T-29
  and T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: a session's first sweep calls `observeAdvisories` before the registration read settles, so it delivers nothing and sits outside F4's guard (`hook/wake.ts:797-803`, `:1047`) | no change: the same sweep runs every tick and delivers once the read settles; R-082 owns the hook's split (`outcome.md` → Open point 8) |
| 2 | note: `sendSummary` names its `free` jobs before each claim, so a claim taken between the filter and `claimDelivery` leaves a job named twice | no change: two synchronous reads in one sweep, one coordinator process writes claims, nothing is lost (`outcome.md` → Open point 9) |

The review is closed after two rounds: round 2 is `PASS` and leaves nothing to fix (D-053 (2), D-092).
