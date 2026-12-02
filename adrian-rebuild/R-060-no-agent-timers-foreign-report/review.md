<!-- PL: Recenzja ticketu R-060 (strażnik pomyłek przeciw timerom, crontab i `at`; raport obcej pracy sweepa; alert
`unattributed-engine`). Runda 1 (noc 2.12, przebieg 2, recenzent na effort high): PASS z czterema uwagami, bez
znaleziska blokującego; dwie uwagi i odpowiedź taste T-29 poprawia świeży implementer jako F1–F3 (decyzja 9 ticketu),
dwie zgadywane uwagi o seacie idą do otwartych punktów `outcome.md` do sprawdzenia w kroku 5.19. Runda 2: PASS z
dwiema uwagami, obie bez zmian. Stan: recenzja zamknięta po dwóch rundach. -->

# R-060 review

## Round 1 (2026-12-02, in the night run 2)

- Before: run 1's implementer was cut by the five-hour limit; run 2's fresh implementer finished from the working tree
  and replied `DONE`; `review-guard.mjs compare --git` voided it only for the main session's own `## State` note
  (D-191, the precedent D-035), then exit 0 after a new snapshot. The main session's `gate.mjs` → exit 1, 2141/2142,
  on the change's own `test/s1-spawn.test.ts` list (Decision 8); a fresh implementer fixed it (`DONE`, `compare --git`
  exit 0); `gate.mjs` → exit 0, 2142/2142 (427.1 s); `fails-before.mjs` → exit 0 (nine files fail at `HEAD`), put into
  `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 38 tool calls, 325 s, 145,146 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; four notes, no blocking finding. Taste questions: T-29 mostly (the sweep test
  asserts the run's `found foreign work` line beside the report), T-30 yes, T-18 yes, T-40 no step waits, T-41 no new
  command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: T-42's Check asks for a hook test of `crontab`, `at` and `systemd-run --on-calendar`, each refused in both kinds of session; the hook tests cover `crontab -e` in a job and `systemd-run --on-calendar` in a coordinator only (`test/hook/communication.test.ts`) | fix F1 (`ticket.md` → Decision 9): each of the three forms refused in a job and in a coordinator's session |
| 2 | note, guessed: a user manager's distribution timers (for example `systemd-tmpfiles-clean.timer`) would be listed as foreign work every run (`src/runtime/foreign-work.ts` `OWN_TIMERS`) | no change: guessed, the listing could not be checked here (the session's `ls` outside the repository was refused), and it rings nothing (Decision 3); `outcome.md` → Open point 8, for seat step 5.19 |
| 3 | note, guessed: if the seat bars the agents' account from cron or `at`, `crontab -l` or `atq` exits non-zero and every run fails with `FOREIGN_LISTING_FAILED` (`src/platform/linux.ts` `crontabLines`, `atJobs`) | no change: no seat document sets such a bar; `outcome.md` → Open point 9 |
| 4 | note, observed: nothing checks that `accountProcesses` skips another account's process (`src/platform/linux.ts:582`) | fix F2: a test of that skip |
| — | taste T-29 (3): the sweep test "the sweep reports each user timer but Limen's two, each crontab entry and each at job …" asserts the run's `found foreign work` line in the same `deepEqual` | fix F3: the line in its own test |

The fixes touch tests, so round 2 reviews the new diff (protocol step 6, D-053 (2)).

## Round 2 (2026-12-02, in the night run 2), the first round of fixes

- Before: a fresh `rebuild-implementer` made F1–F3 (`ticket.md` → Decision 9; one export, `accountProcess`, for F2)
  and replied `DONE`, each new test seen failing with its mechanism switched off; `review-guard.mjs compare --git` →
  within its limits, exit 0. The main session's `gate.mjs` → exit 0, 2143/2143 (425.0 s), and `fails-before.mjs` →
  exit 0 (the same nine files fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high`: 20 tool calls, 177 s, 117,009 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; two notes, no blocking finding. Taste questions: T-29 yes (F1 one table keyed by
  case, F2 only the uid check, F3 the line in its own test), T-30 yes, T-40 no step waits, T-41 no new command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: F1's hook test builds its expected reason from `timerRefusal(command)`, so it pins the hook's wiring, not the reason's text, which only the unit test "T-42: crontab -e is refused with a reason that names the call…" pins | no change: by design, the text has one source and one test (T-25 (1)); the hook test checks that the hook passes the guard's reason on, the unit test checks the text |
| 2 | note, observed: F1 sets the coordinator's environment once and switches sessions with `assign`; the restore holds because the coordinator's keys include every key a job session sets (`test/hook/communication.test.ts:52-68`) | no change: sound at `HEAD`, as the note says; a future key of `jobSession` alone fails no test silently but leaks into later tests, which the gate's run of that file would show |

Review closed after round 2: no finding to fix (protocol step 6).
