<!-- PL: Recenzja ticketu R-122 (nieudany przebieg sprawdzenia na opublikowanym `main`: krok sweepa czyta przebiegi
przez `gh`, rekord w `.limen/checks/`, budzenie projektu `check`, alerty `check:failed` i `check:unread`, plik
repozytorium obok kopii). Runda 1 (3.12, noc, recenzent na effort high): PASS z czterema uwagami; poprawka F1 w Decyzji
11 ticketu (`gh` zadeklarowany jako wymaganie systemu, T-12), F2 to tekst wycofania w tickecie, dwie bez zmiany
(przebiegi, które nigdy się nie pojawią, przyjęte w Decyzji 8; jedna linia `hook/wake.ts` przyjęta jako odchylenie 2).
Runda 2: PASS z trzema uwagami bez zmiany (sonda obecności `gh` jak inne narzędzia, `gh` poza `/usr/bin` do kroku
5.22, tekst wycofania trafny). Stan: recenzja zamknięta po dwóch rundach. -->

# R-122 review

## Round 1 (2026-12-03, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2425/2425 (507.4 s), and `fails-before.mjs` → exit 0 (14 of 240 tests in 7 files fail at
  `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 30 tool calls, 315 s, 156,877 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; four notes, no blocking finding. Taste questions: T-29 yes; T-30 yes; T-40 no;
  T-14 the manual's sentence is literal.
- The implementer's deviations 1–8 accepted (Decision 11).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: Limen now runs `gh`, which is no declared system requirement (T-12), so a seat without it shows only `check:unread` after about 75 minutes (`src/runtime/checks-step.ts:159`, `src/platform/requirements.ts:185-199`, `plan.md` → `## System requirements`) | fix F1 (`ticket.md` → Decision 11) |
| 2 | note, proven: a SHA whose runs never appear or never complete is read every 5 minutes and never rings (`src/runtime/checks-step.ts:104-108`) | no change: Decision 8 accepts it, since a project with no workflow has no run either, and the next published SHA is read anew; `outcome.md` → Open points |
| 3 | note, proven: after a revert, R-134's hook names a `.limen/project-wakes/check-*` folder in the chat as no project's wake, which the Rollback does not say | fix F2: the main session's text in `ticket.md` → `## Rollback` |
| 4 | note, observed: `hook/wake.ts` is outside Change's list; its one line gives an undelivered check wake its own reason | Deviation 2 accepted: Change 3's "as a hold wake whose branch is gone" needs the log line to be true, and a hook test covers it |

## Round 2 (2026-12-03, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F1 (`review-guard.mjs compare --git` after a new snapshot → within
  its limits, exit 0); its deviations 11–12 accepted (a test `gh` in `test/plant.ts`, as the plant's `systemd-analyze`;
  `docs/setup.md` names `gh` among the tools `limen init` checks). The main session ran `gate.mjs` → exit 0, 2426/2426
  (514.2 s), and `fails-before.mjs` → exit 0 (15 of 250 tests in 8 files fail at `HEAD`), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 36 tool calls, 253 s, 133,963 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; three notes, no blocking finding. Taste questions: T-14 yes; T-29 yes; T-30 yes;
  T-40 no.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: T-12 (2) speaks of pinned versions, while `gh` has a presence-only probe | no change: the existing presence rows (ssh, setfacl, tar, ps) set the form, and only `gh`'s presence and login matter to the step |
| 2 | note, observed: the probe reads the `PATH` of `limen init` and the coordinator's start, the step `SWEEP_PATH`; a `gh` outside `/usr/bin` would pass the probe and fail every read until `check:unread` | no change: Ubuntu's `gh` is in `/usr/bin`, on both; `outcome.md` → `## Unmeasured` names it for step 5.22 |
| 3 | note, proven: F2's Rollback text is accurate | no change |
