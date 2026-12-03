<!-- PL: Recenzja ticketu R-062 (limity właściciela w `limits.json`: wymagane `maxJobs` pilnowane w każdej ścieżce
startu, opcjonalny `testLineCap` zamiast zdania w wizji, zignorowane wpisy w wiadomości koordynatora, raport
`limen migrate`). Runda 1 (3.12, noc, recenzent na effort high): PASS z sześcioma uwagami; poprawka docs sesji głównej,
poprawki F1–F3 w Decyzji 8 ticketu (komentarz startu grupy zgodny z wyścigiem, linie ponad 120 kolumn, skan z `Check`
T-11), jedna odrzucona, jedna do notatek R-152 i R-153. Runda 2: PASS z dwiema uwagami, ostatnia runda poprawek F4–F5
(deterministyczny test wyścigu o slot, dwa nagłówki testów). Runda 3: PASS z dwiema uwagami bez zmiany (nagłówki do
otwartych punktów, asercja sprzątająca). Stan: recenzja zamknięta po trzech rundach. -->

# R-062 review

## Round 1 (2026-12-03, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2603/2603 (573.5 s), and `fails-before.mjs` → exit 0 (21 of 356 tests in 11 files fail at
  `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 52 tool calls, 315 s, 168,218 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0. The reviewer's `check.mjs` run was refused by the
  permissions (its AC-5 rests on the gate's Biome and on reading `check.mjs`); the main session's `check.mjs` runs at
  the commit.
- Verdict: **PASS**. AC-1–AC-7 met; six notes, no blocking finding. Taste questions: T-29 yes (each new test one
  reason); T-30 mostly, but the doc comment of `holdTeamSlots` claims more than a race allows (note 2).
- The implementer's deviations 1–7 accepted (Decision 8).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: `docs/commands.md` → Job limit lists the seat sweep's resume among the starts that exit 1 with `MAX_JOBS`, while a held-back resume is a `not resumed … (MAX_JOBS)` line and no failure (`docs/jobs.md`, `src/runtime/resuming.ts:139-144`) | fixed by the main session (D-053 (2)): the resume leaves the list and gets its own clause with a link to Seat sweep |
| 2 | note, observed: group start's slot fact is read again under the cabinet lock (`.limen/groups`), not the jobs lock, so a concurrent spawn can take a slot between; each team spawn's own hold under the jobs lock keeps the limit, but the start can launch some teams and stop at the next, against the doc comment "rather than start some teams" (`src/job/group-control.ts:139`, `:207`) | fix F1 (`ticket.md` → Decision 8): the comment and the docs say what a race does; the mechanism stays, since the limit holds |
| 3 | note, observed: the resume test drives `resumeAfterQuota` with a stubbed starter that throws `MAX_JOBS`, so it proves only `heldBack` (`test/runtime/resuming.test.ts:345-365`) | no change: that test's subject is the run's handling of the refusal; the refusal itself comes from `validateContinue` → `holdJobSlots` (`src/job/continuation.ts:305`), which the resume reaches through `startContinue` and which `test/cli/continue.test.ts`'s `MAX_JOBS` test covers |
| 4 | note, proven: lines over 120 columns, which Biome does not wrap: comments at `src/project/limits.ts:138` and `:155`, the header lines of `test/cli/spawn.test.ts:2`, `test/cli/continue.test.ts:3`, `test/runtime/resuming.test.ts:3` | fix F2: the diff's own lines wrapped at 120 (taste's Biome limits, tabs and 120 columns) |
| 5 | note, proven: pointers that name R-062 for the routes and `limen init`, which D-210 moved to R-152 and R-153, stay (`src/config.ts:148`, `src/runtime/engine.ts:81`, `seat/units.ts:21`, `src/registry.ts:121`; outcome Open point 1) | to R-152's and R-153's notes under `## Tickets` (D-092's destination): R-152 removes `LIMEN_WORKER_MODEL` and its `until`, R-153 the init line |
| 6 | note, proven: T-11's `Check` names "a script that forbids reading numbers from `vision.md`", which the diff does not add; the one read left is the migrate report's (`src/project/owner-drift.ts:188`) | fix F3: R-062 is the last ticket whose sources hold T-11, so its scan comes here, with the report's read as the one named exception (Change 5) |

## Round 2 (2026-12-03, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F1–F3 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0); its deviations (F3's scan expects exactly the report's file; a number read with no
  regular expression passes it; F1's docs name the race before the start's own check too) accepted. The main session
  fixed the twin of note 1 in `docs/setup.md` → Limits file, which the implementer named (`outcome.md` → Open point 5).
  `gate.mjs` → exit 0, 2604/2604 (577.2 s), `fails-before.mjs` → exit 0 (22 of 439 tests in 12 files fail at `HEAD`,
  F3's scan among them), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 52 tool calls, 386 s, 159,110 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-29 yes; T-30 yes, but two test
  headers read badly (note 2).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the race test of two spawns does not force them to interleave, so it shows the limit holds, but reaches the re-check under the jobs lock only by chance (`test/cli/spawn.test.ts`, the race test) | fix F4 (`ticket.md` → Decision 9): a test that checks two starts before either writes, as `test/job/continuation.test.ts:13` does for two continuations |
| 2 | note, observed: two new test headers read badly: "a start of more teams than maxJobs leaves room for refuses", "the owner settings the copy lacks or no longer has read" (`test/cli/group.test.ts:3-4`, `test/cli/migrate.test.ts:7-8`) | fix F5, as R-137's F7 fixed a header sentence in a round |

## Round 3 (2026-12-03/04, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F4–F5 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0); its choices (F4 in `test/job/spawning.test.ts` by T-29 (1); exit 3 checked as class
  `transient` inside the test process) accepted. `gate.mjs` → exit 0, 2605/2605 (576.6 s), `fails-before.mjs` → exit 0
  (23 of 443 tests in 13 files fail at `HEAD`, F4's test among them), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 20 tool calls, 77 s, 90,666 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-29, T-30, T-14 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the headers of `test/job/spawning.test.ts` (two lines) and `test/cli/group.test.ts` (five) run past T-29 (5)'s one line on what the file tests; both were longer than one line before this diff (`test/job/spawning.test.ts:1-2`, `test/cli/group.test.ts:1-5`) | no change (D-092: the rounds of fixes are spent): `outcome.md` → Open points, as R-137's round-3 comment note went; the form predates this diff |
| 2 | note, observed: F4's test ends with `assert.equal(waitJob(p, id), "done")`, an assertion on the blocked job's end rather than the re-check; it works as cleanup and does not change why the test fails at `HEAD` | no change: the wait is the test's cleanup, so no blocked process outlives it, and the reviewer finds the one failure reason intact (T-29) |
