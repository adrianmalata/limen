<!-- PL: Recenzja ticketu R-134 (`hold` kanału właściciela, krok wstrzymania sweepa, budzenie projektu, `limen replay`,
gałęzie held w `limen status`, odmowa powłoki `nologin`, decyzja 14: land z wstrzymanym commitem niczego nie pokrywa i
jest odmawiany). Runda 1 (3.12, noc, recenzent na effort high): PASS z siedmioma uwagami; poprawki F1–F6 w Decyzji 15
ticketu (ponowne sprawdzenie pod blokadą, pusta lista ścieżek, jedna funkcja `folderThere`, test zastąpienia rekordu,
log budzenia bez linku, podział testu), dwie bez zmiany (zatrzymanie replay na pierwszym konflikcie i exit 4 kroku przy
brudnym checkoucie: wybory ticketu, do otwartych punktów). Runda 2: PASS z trzema uwagami, ostatnia runda poprawek
F7–F9 w Decyzji 16 (`liveJobs` nie omija linku `record.json`, HEAD sprawdzany ponownie pod blokadą, dwa komentarze).
Runda 3: PASS z jedną uwagą bez zmiany kodu (zmiana tylko w indeksie wykryta po ruchu `main`; otwarty punkt 6),
dokumentację poprawiła sesja główna. Stan: recenzja zamknięta po trzech rundach. -->

# R-134 review

## Round 1 (2026-12-03, in the night, run 1)

- Before: the implementer replied `BLOCKED` (the first run; Decision 14), then a fresh implementer replied `DONE` with
  Decision 14, each run followed by `review-guard.mjs compare --git` → within its limits, exit 0 (after a new snapshot
  for Decision 14, D-035). The main session ran `gate.mjs` → exit 0, 2385/2385 (512.7 s), and `fails-before.mjs` →
  exit 0 (36 of 351 tests in 13 files fail at `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 35 tool calls, 431 s, 188,666 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; seven notes, no blocking finding. Taste questions: T-18 yes; T-29 mostly, one test
  checks two refusal paths (fix F6); T-30 yes, some headers restate decisions at length (no change: each points to its
  source); T-40 no new owner step; T-41 `replay` is the coordinator's, `hold` the owner channel's by design.
- The implementer's deviations 1–13 accepted (Decision 15), Deviation 5 with F5.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: under the jobs lock the step reads `main`'s tip again but does not check again that the held commit is still on it, so a second sweep that passed the outer check fails spuriously, or with the held branch deleted moves later covered commits aside (`src/runtime/hold-step.ts:61`, `:105`, `:163`) | fix F1 (`ticket.md` → Decision 15) |
| 2 | note, observed: `changedInCheckout(root, [])` lists every dirty or untracked file, so a move that nets to no path change refuses on unrelated files (`src/project/git.ts:778-785`) | fix F2 |
| 3 | note, proven: `folderThere`, the link-refusing folder check of R-052 Decision 8, is copied verbatim into `src/project/project-wake.ts` beside `src/project/handoff-archive.ts` (T-25 (1)) | fix F3 |
| 4 | note, observed: Change 1's "another SHA replaces the record" has no test | fix F4 |
| 5 | note, observed: the missing-branch line goes to the wake folder's own `log`, not the hook's, and that file is opened through a possible link (`hook/wake.ts:908`) | Deviation 5 accepted (a job wake's attempts are logged in its folder too); fix F5: the wake folder's `log` is opened only as a regular file, never through a link (Change 4, R-052 Decision 8) |
| 6 | note, guessed: replay stops at the first commit whose diff does not apply, and a run again stops there too, so later covered commits come back only through tickets | no change: Change 5 prescribes it (validate refuses with `main` unchanged, T-38); the commits stay on the held branch (z. 29); `outcome.md` → Open points |
| 7 | note, guessed: `HOLD_UNCOMMITTED` and `HOLD_NOT_ON_MAIN` fail every sweep while the checkout stays so, which can raise "Sweep not working" | no change: Change 3 makes them failures, so the state is visible in `limen status` and not a silent wait; `outcome.md` → Open points (no wake tells the coordinator before the move) |

## Round 2 (2026-12-03, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F1–F6 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0). The main session ran `gate.mjs` → exit 0, 2392/2392 (510.3 s), and `fails-before.mjs` →
  exit 0 (42 of 364 tests in 15 files fail at `HEAD`), both in `outcome.md`. The implementer's deviations 14–17
  accepted (Decision 16).
- Reply: `rebuild-reviewer` at effort `high`: 41 tool calls, 352 s, 162,811 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; three notes, no blocking finding. Taste questions: T-18 yes; T-14 yes; T-29 yes,
  two tests borderline with two sides of one mechanism (no change); T-30 mostly, long headers (no change, as round 1);
  T-40 no; T-41 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: `liveJobs` tests a record with `existsSync`, which follows links, so a dangling `record.json` link counts as an older folder that is not live, where `seat/running-jobs.ts` before read it through `readRecord`'s `O_NOFOLLOW` open and stopped with `BAD_DATA` (`src/job/migration.ts:377`) | fix F7 (`ticket.md` → Decision 16): a regression of root's "no job runs" check that this diff brings |
| 2 | note, guessed: the HEAD-is-`main` check runs only before the lock, so a switch to another branch at the same tip while the step waits would make `moveHead` move that branch (`src/runtime/hold-step.ts:79`, `:88-102`, `:130`) | fix F8 |
| 3 | note, observed: two doc comments break mid-sentence (`src/runtime/sweeping.ts:277`, `seat/owner-channel.ts:5-6`) | fix F9 |

## Round 3 (2026-12-03, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F7–F9 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0); its deviations 18–19 accepted. The main session ran `gate.mjs` → exit 0, 2394/2394
  (501.7 s), and `fails-before.mjs` → exit 0 (42 of 364 tests in 15 files fail at `HEAD`), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 32 tool calls, 361 s, 163,158 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; one note, no blocking finding. Taste questions: T-18 yes; T-29 yes, two coverage
  tests borderline (no change); T-30 mostly, as before; T-40 no; T-41 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, guessed: a change staged in the index alone on a path the move changes escapes the check before the move (`changedInCheckout` reads the worktree against the index), so the hold step and `replay` fail with `CHECKOUT_BEHIND` after `main` moved, while the docs say each refuses before anything moves, as `git reset --keep` does (`src/runtime/hold-step.ts:123-124`, `src/project/replaying.ts:195-196`, `docs/commands.md`) | no code change (D-092: the two rounds of fixes are spent, no ticket rewrites this part): `outcome.md` → Open point 6, with the fix named (`stagedAgainst`); nothing is lost. The docs' promise is corrected by the main session (D-053 (2)): `docs/commands.md` → Seat sweep **Hold.** and Replay held commits name the staged-only case; `node --test test/help.test.ts` → exit 0, 13/13 |
