<!-- PL: Recenzja R-202 (krok przeglądu seata zapisuje raporty i ocenę sędziego na `main` i zwalnia slot pytania).
Runda 1 (11.12, noc): PASS, kryteria AC-1–AC-7 spełnione, siedem uwag bez blokady; trzy (test gałęzi utraconego
żądania przy istniejącym folderze wyników, podział testu przycinania na trzy, nieaktualne komentarze w `sweeping.ts`,
`lanes.ts` i `modules.ts`) idą do rundy poprawek 2 (Decyzja 1), cztery bez zmian z powodem. Runda 2: PASS, cztery
uwagi; trzy potwierdzają Decyzję 1, jedna (ucięta próba rozpoznana po tytule pliku, nie po całym nagłówku) zostaje bez
zmiany kodu jako odchylenie z powodem (Decyzja 2). Stan: zamknięta w rundzie 2. -->

# Review of R-202

## Round 1 (2026-12-11, night)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (4123/4123, tools
  869/869); `fails-before.mjs` → exit 0: 29 of 268 tests of the 10 changed files fail at HEAD (one of them, A-066's
  status test, unchanged here, by its checkout's path length: `outcome.md` → Fails before). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met (AC-4 and AC-5 from the gate's log, since the reviewer's `tsc` and `git grep` were
  refused; AC-6 by `grep -r` over the same paths); seven notes, none blocking; T-18, T-29, T-30, T-10, T-25 and T-35
  answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: no test holds the branch of `lostRequest` that keeps a question past the grace `queued` while its results folder exists, the guard that stops each question whose run 1 takes over two minutes from ending `request-lost`; removing the `hasResultsFolder` check leaves every test green (`src/runtime/research-step.ts:200`) | to fix in round 2 (Decision 1 (1)), T-28: a mechanism has a test that fails without it |
| 2 | note · observed: the prune test checks three mechanisms, the 14-day cutoff, the keep of a question `queue/` holds and the once-a-day stamp (`test/seat/research-account.test.ts`) | to fix in round 2 (Decision 1 (2)), T-29 (3), as R-214's round 1 note 5 |
| 3 | note · observed: a results folder with no record is named on every one-minute sweep run until the prune removes it, about 20,000 journal lines a stray folder (`src/runtime/research-step.ts:81-88`) | no change: B8 (a) asks for the line, and a line each run keeps an anomaly visible until the prune, as a damaged record's BAD_DATA is named each minute; naming it once would need a state of what was named, a moving part more (KISS); `outcome.md` → Open points 1 |
| 4 | note · observed: comments now incomplete or false: `sweepProject`'s doc comment lists its steps without the research step (`src/runtime/sweeping.ts:320-330`); `src/spec/lanes.ts`'s header names the filing's board only for reviews, not `board: "unchanged"`; `src/project/modules.ts:14-16` says nothing runs a queued question, false since R-210 | to fix in round 2 (Decision 1 (3)), D-121: each sentence true at this commit; `src/project/modules.ts` is added to the files the change touches |
| 5 | note · observed: the diff changes files `## Change` does not name, `src/spec/lanes.ts`, `src/config.ts` and the MAX_JOBS message, each needed by a named change and none in `## Out of scope` | no change: the reviewer finds each needed (the coverage rule's "exactly", the hook on `main`, D-121); `outcome.md` → Deviations 1, 2 and 6 record them |
| 6 | note · observed: one damaged record of `.limen/research/` makes `questionRecords` throw BAD_DATA, which stops the step for every open question of the project and stops `limen status` (`src/runtime/research-step.ts:79`) | no change: the same as a damaged job record in a start's slot count, a failure that names its file each minute (T-01: no silent skip of a record that may hold a slot); `outcome.md` → Open points 3 |
| 7 | note · guessed: `research-step.ts` defines its own `SHORT` and `QUESTION_RUNS`, which `src/job/filing.ts` and `seat/research-account.ts` define too (`src/runtime/research-step.ts:56-58`) | no change: `SHORT = 12` is the repository's form in six modules (`seat/owner-channel.ts`, `src/runtime/checks-step.ts`, `hold-step.ts`, `owner-step.ts`, `src/job/filing.ts` and this one), so one constant for all is no part of R-202; `QUESTION_RUNS` derives from the shared `RESEARCHER_RUNS` and `JUDGE_RUN`, so the number lives once (T-25 (2), as R-214's round 2 note 2) |

## Round 2 (2026-12-11/12, night)

- Fixes: Decision 1 (1)–(3) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (4126/4126, tools 869/869); `fails-before.mjs` → exit 0 (30 of 270 tests of the 10 changed files fail at HEAD; the
  once-a-day prune test passes there, since `HEAD` prunes nothing, and guards the new stamp: `outcome.md` → Fails
  before); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met (AC-4, AC-5 from the gate's log, AC-6 by `grep -r`); four notes, none blocking; T-18, T-29,
  T-30, T-10, T-25, T-35 and T-38 answered (Decision 1 (1)–(3) met).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a file already on `main` at its path counts as an earlier cut try's filing when only its first line, the title, matches, where Change 3 says "with its header"; the path is unique to the question's folder and only a `file-research` commit may add it, so the case needs a hand-made commit (`src/job/filing.ts:489`) | no change (Decision 2): the title `# Report <n> of <folder>` or `# Judgment of <folder>` names one file of one question; a check of the whole header would hold a question `pending` with FILING_NAME_TAKEN, and its slot, forever once a deployment between the cut try and the next changed the header's form, against V-3, for a case only a hand-made commit makes; `outcome.md` → Deviation 9 |
| 2 | note · observed: Decision 1 (1) met; the new test fails on the `hasResultsFolder` check alone (`test/runtime/research-step.test.ts:320-329`) | no change: it confirms the fix |
| 3 | note · observed: Decision 1 (2) met; three prune tests, one a mechanism; the first carries T-10 and the fragment `src/limit-registry.ts` names (Deviation 8) | no change: it confirms the fix |
| 4 | note · observed: Decision 1 (3) met; the comments of `src/runtime/sweeping.ts`, `src/spec/lanes.ts` and `src/project/modules.ts` are true at this tree | no change: it confirms the fix |
