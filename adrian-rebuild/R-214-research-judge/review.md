<!-- PL: Recenzja R-214 (skaner research przekazuje sędziego po obu raportach, trasy każdego przebiegu z opublikowanej
kopii). Runda 1 (11.12, noc): PASS, kryteria AC-1–AC-6 spełnione, siedem uwag bez blokady; cztery (raport w zadaniu
sędziego w ogrodzeniu, którego treść nie zamknie; podział testu przebiegu 3; jedna stała liczby badaczy;
`docs/commands.md` z sędzią) idą do rundy poprawek 2 (Decyzja 1), dwie do notatek R-078 i R-215, jedna bez zmian
z powodem. Runda 2: PASS, trzy uwagi; podział testu kolejki idzie do rundy 3 (Decyzja 2), dwie bez zmian. Runda 3:
PASS bez uwag. Stan: zamknięta w rundzie 3. -->

# Review of R-214

## Round 1 (2026-12-11, night)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (4088/4088, tools
  869/869); `fails-before.mjs` → exit 0: 13 of 137 tests of the 6 changed files fail at HEAD. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; seven notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: each researcher's report enters the judge's task as is, only trimmed, so a report, model text from a run with web access, can hold its own `## Report 2` or `Sources folder: <path>` lines and fake the task's structure (`src/research/engine-run.ts:332-333`, `:352`) | to fix in round 2 (Decision 1 (1)): the task's structure must not depend on what a report holds (A-008, V-5's "only as data"); the words telling the judge to treat the reports as data stay R-078's (Risk) |
| 2 | note · proven: until R-078 the judge's preamble tells it to read `report-1.md` and `report-2.md` and says the coordinator files the judgment, while its task now carries the reports and the paths (`templates/judge.md:4`, `:6`, `:9`, `:11`) | to R-078's note in `## Tickets` (D-092): the role's texts are R-078's (Out of scope); research is off on every project |
| 3 | note · proven: a routes file valid for a question (a `researcher` list) makes `jobRoute(root, "researcher")` refuse `ROUTE_MISSING` "expected an object", so `limen spawn researcher` and a researcher continuation refuse until R-215 refuses them (`src/job/spawning.ts:788`, `src/job/continuation.ts:479`) | to R-215's note in `## Tickets` (D-092): R-215 makes both refuse by their own refusal (D-261 (1)); research is off on every project and no seat file holds the list form before step 8.2 |
| 4 | note · proven: "a scan collects a failed run 2 and hands no judge, then and at the next scan" passes at HEAD, which hands no judge at all | no change: it guards the new hand-off against a `failed` run and checks no new mechanism of its own (T-28 (4)), as R-211's round 1 note 4 |
| 5 | note · observed: "a scan collects the judge's run 3, fetches none of its cited sources and hands no run after it" checks two mechanisms, no fetch for the judge and no hand-off after run 3 (`test/seat/research-account.test.ts`) | to fix in round 2 (Decision 1 (2)), T-29 (3) |
| 6 | note · observed: the number of a question's runs is fixed in three places with nothing tying them: `RESEARCHERS = 2` (`src/project/routes.ts:43`), `RESEARCHER_RUNS` and `JUDGE_RUN` (`src/research/runs.ts:85-87`), and a literal `["0", "1", "2"]` with a length-3 check (`src/research/requests.ts:92`, `:459`) | to fix in round 2 (Decision 1 (3)), T-25 (2): a constant a second module needs moves to the module that owns it |
| 7 | note · proven: `docs/commands.md` still names only the two researchers in its research section (`docs/commands.md:453`) | to fix in round 2 (Decision 1 (4)), D-121 |

## Round 2 (2026-12-11, night)

- Fixes: Decision 1 (1)–(4) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (4090/4090, tools 869/869); `fails-before.mjs` → exit 0 (15 of 139 tests of the 6 changed files fail at HEAD);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met; three notes, none blocking; T-29, T-30 and T-25 answered (Decision 1 (3) met).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: "a queued request with one route, or with the routes of two runs only, is none, and the reason says which form it lacks" checks two mechanisms, the field validator of `queuedOf` and the count check of `readQueuedRequest` (`src/research/requests.ts:463`) | to fix in round 3 (Decision 2), T-29 (3), as round 1's note 5 |
| 2 | note · observed: `JUDGE_RUN` (`src/research/runs.ts:90`) and `QUEUED_ROUTES` (`src/research/requests.ts:92`) each derive `RESEARCHERS + 1`, and the reader's message says "two researchers and a judge" in words | no change: the reviewer finds Decision 1 (3) met, one number with every count derived from it (T-25 (2)); the message is text for a reader, which a test checks word for word |
| 3 | note · observed: the judge's no-fetch test fails at HEAD only on its precondition, "the scan collected run 3", since the no-fetch check is R-211's (`seat/research-account.ts:512`) | no change: the judge's run exists only from this ticket, so the test is the first that holds R-211's check for it, as the reviewer says (a judge report citing a page the question names would reach the local server) |

## Round 3 (2026-12-11, night)

- Fix: Decision 2 by a fresh `rebuild-implementer`, tests only; `compare --git` → "within its limits". The gate → exit
  0 (4091/4091, tools 869/869); `fails-before.mjs` → exit 0 (16 of 140 tests of the 6 changed files fail at HEAD, both
  split tests among them); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met; no finding; T-29 and T-30 answered (each split test fails for one reason).
