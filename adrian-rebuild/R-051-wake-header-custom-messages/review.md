<!-- PL: Recenzja ticketu R-051 (budzenie jako nagłówek z rekordu, `limen show <id> --result`, budzenia jako wiadomości
własne Pi `limen-wake`). Runda 1 (2.12, dzień, recenzent na effort high): PASS z sześcioma uwagami; poprawki F1–F5 w
Decyzji 6 ticketu (test potwierdzenia padający z właściwego powodu, liczba sterowań bez łapania wszystkiego, `--result`
odmawia linku, powiadomienie o starcie z rekordu zamiast z pliku w folderze joba, test `completionWake` przeniesiony i
komentarz z powodem), jedna do notatek R-077. Runda 2: PASS z czterema uwagami; poprawki F6–F8 w Decyzji 8
(ograniczony odczyt `--result`, porada w budzeniu bez tekstu notatki, nagłówek i `--result` z jedną regułą pliku),
jedna do notatek R-063, R-064 i R-069. Runda 3: PASS z czterema uwagami, rundy poprawek wyczerpane, więc wszystkie
do otwartych punktów 4–7 i do notatek R-082 (D-092). Stan: recenzja zamknięta po trzech rundach. -->

# R-051 review

## Round 1 (2026-12-02, by day, `limen-rebuild-65`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session ran `gate.mjs` → exit 0, 2231/2231 (472.4 s), and `fails-before.mjs` → exit 0 (46 tests in 9 files fail at
  `HEAD`), and put that run into `outcome.md` → `## Fails before`. One command of the main session's own (a
  compound with `python3` and `node -e`) was refused by the permissions; nothing ran, and the same text went in with
  Edit before the snapshot.
- Reply: `rebuild-reviewer` at effort `high`: 48 tool calls, 285 s, 153,052 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; six notes, no blocking finding. Taste questions: T-18 yes; T-29 yes but one test
  (note 1); T-30 mostly (the `jobIds` comment says what, not why).
- The implementer's deviations accepted: 1 (no verdict, checks or round until R-063, R-064 and R-069 write them:
  Change 1's "left out when the record lacks it"), 2 (label, branch, repository and role are record fields Limen
  writes at spawn), 3 (the boundary read is in `pi-api.ts`), 4 and 5.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: the owner-text confirmation test fails at `HEAD` because its `pi` lacks `sendUserMessage`, not on its own assertion (`test/hook/wake.test.ts:688`) | fix F1 (`ticket.md` → Decision 6): T-29, a test fails before for its own reason |
| 2 | note, proven: T-01: the steer count swallows every `readdir` error, not only `ENOENT` (`src/job/wake-text.ts:111-117`) | fix F2 |
| 3 | note: the wake's size reads the `result` with `lstat`, while `show --result` follows a link to its target (`src/job/result.ts:29`, `:41`) | fix F3: `--result` takes only a regular file, as the refusal files' readers do |
| 4 | note: the start-notice wake and the completion wake's missed-start line still read `start-notice` from the job folder, where a job can write (`src/job/wake-text.ts:179`, `hook/wake.ts:669`; Open point 1) | fix F4: built from the record's `queueWait` (A-008: only what Limen computes from the record); the gate's reading stays in the job's log |
| 5 | note: the group lead's fallback prompt through Herdr enters the lead's session as a user message (`src/job/group-rounds.ts:261`) | no change here: the group module, off by default, is rewritten by R-077; a note there (`plan.md` → `## Tickets` notes, D-092) |
| 6 | note: T-29 (6): `test/u3-turn-signal.test.ts:13-23` holds a `completionWake` test that belongs in `test/job/wake-text.test.ts` | fix F5, with the `jobIds` comment's reason (T-30) |

## Round 2 (2026-12-02, by day, `limen-rebuild-65`), the first round of fixes

- Before: the resumed `rebuild-implementer` made F1–F3 and F5, replied `BLOCKED` on F4 (`queueWait.leftAt` is set
  for every queued job), which the session settled as `ticket.md` → Decision 7 under D-183 and D-186 (the file's
  existence as the marker, its text never read), then made F4 and replied `DONE`; `review-guard.mjs compare --git` →
  within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2235/2235 (496.4 s), and `fails-before.mjs` →
  exit 0 (42 tests in 9 files fail at `HEAD`, F1's on its own assertion), and put that run into `outcome.md`.
- Reply: a fresh `rebuild-reviewer` at effort `high`: 44 tool calls, 258 s, 144,665 tokens; `review-guard.mjs
  compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; four notes, no blocking finding. Taste questions: T-01, T-10 (but the read, note
  1), T-16, T-18, T-25, T-27/T-32, T-29 and T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: `show --result` reads the whole file before it cuts at 8,000 characters, and a job can write a result of any size (`src/job/record.ts:637`, `:651`, `src/job/result.ts:46`) | fix F7 (`ticket.md` → Decision 8): priority 1, a coordinator command that a job can make fail |
| 2 | note: the advisory wake still carries `record.advisory.text`; the queue's diagnosis quotes systemd unit names a job can choose (`src/job/wake-text.ts:67`, `src/runtime/start-queue.ts:261`) | fix F6: the advisory wake is a header too (A-008); `limen show` prints the note |
| 3 | note: the wake names a result with a second hard link, which `show --result` refuses (`src/job/result.ts:29-30`; Deviation 6, untested) | fix F8: one rule of a readable result for the header and the command |
| 4 | note: Change 1's verdict, checks, judgment and round wait for R-064, R-063 and R-069, which add the fields | no change here: notes on R-063, R-064 and R-069 (`plan.md` → `## Tickets` notes, D-092) |

## Round 3 (2026-12-02, by day, `limen-rebuild-65`), the second and last round of fixes

- Before: the resumed `rebuild-implementer` made F6–F8 (`ticket.md` → Decision 8) and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session ran `gate.mjs` → exit 0, 2239/2239
  (527.5 s), and `fails-before.mjs` → exit 0 (45 tests in 9 files fail at `HEAD`, the three of Decision 8 among
  them), and put that run into `outcome.md`.
- Reply: a fresh `rebuild-reviewer` at effort `high`: 39 tool calls, 247 s, 137,217 tokens; `review-guard.mjs
  compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; four notes, no blocking finding. Taste questions: T-18 and T-30 yes; T-29
  mostly (note 4).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: `show --result` of a result that is not valid UTF-8 prints a negative "more bytes" count (`src/job/result.ts:78`) | no change (rounds spent, D-092): `outcome.md` → Open point 6; only the number is wrong |
| 2 | note, proven: a failure to open `result` other than `ENOENT` or `ELOOP` passes the hook's `undamaged` guards and ends the sweep's `observeEach` in `finishSweep`'s `catch {}`, so the jobs after it get no wake (`hook/wake.ts:1300-1309`); an unreadable `record.json` does the same at `HEAD` | no change (D-092): a note on R-082, which takes swallowed errors to zero; `outcome.md` → Open point 4, shown at gate 5.5 |
| 3 | note: the first sweep's `observeAdvisories` runs outside `undamaged`, so a bad steer inbox costs that sweep (`hook/wake.ts:820-826`) | no change (D-092): R-082's note; `outcome.md` → Open point 5 |
| 4 | note: T-29: the F8 test in `test/cli/show.test.ts` also checks the wake header's `Result:` line | no change (D-092): R-083 names test files after their subject; `outcome.md` → Open point 7 |

The review is closed after three rounds: round 3 is `PASS`, and with the two rounds of fixes spent its notes go to
the tickets that rewrite those parts or to the outcome's open points (D-092).
