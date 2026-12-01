<!-- PL: Recenzja ticketu R-059 (jeden poller endpointu zużycia: timer użytkownika zapisuje `usage.json`, a wznowienie
po limicie go czyta). Runda 1 (1.12, noc, recenzent na effort high jako czwarty z pięciu ticketów pomiaru D-169):
PASS, kryteria AC-1–AC-13 spełnione, sześć uwag bez blokujących. Trzy uwagi stają się poprawkami F1–F3 (Decision 8:
unikalna nazwa funkcji ostrzeżenia, prawdziwe zdanie w `docs/jobs.md`, odczyt `usage.json` tylko gdy job go
potrzebuje) dla świeżego implementera; T-04 dostała datowaną linię według D-107 (3), uwaga o R-060 idzie do jego
notatek, szerokość linii instalacji bez zmian. Runda 2: PASS, trzy uwagi; ostatnia runda poprawek F4–F5 (Decision 9:
prawdziwe komentarze o pollu status line do R-125, własna nazwa helpera testowego). Runda 3: pierwsza odpowiedź
odrzucona przez `review-verdict.mjs` (PASS z AC-11 `unknown`), powtórzona: PASS, cztery uwagi bez zmian. Stan: recenzja
zamknięta po trzech rundach. -->

# R-059 review

## Round 1 (2026-12-01, night)

- Before: the first `rebuild-implementer` replied `BLOCKED` on the header's width against T-10, its change otherwise
  complete; the main session answered with night defaults (`ticket.md` → Decisions 6 and 7: a 99-character header; a
  reading taken before the stop is not used) and a fresh `rebuild-implementer` made them (`DONE`); `review-guard.mjs
  compare --git` → "the implementer's run is within its limits", exit 0, after each run. The main session ran
  `gate.mjs --out node_modules/.rebuild-review/R-059.gate` → exit 0, 1769/1769 (377.7 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-059.fails` → exit 0 (15 of 136 tests in eleven files fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` (D-169, the fourth of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-059.diff` and `taste.md`: 41 tool calls, 296 s, 147,025 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-13 met; six notes, no blocking finding, no `FAIL`. Taste questions: T-29, each mechanism
  test fails for one reason (the owed-wake test also tells `since` from `finishedAt`); T-30, the comments mostly say
  why; T-40, no step waits for the owner; T-41, no new `limen` command; T-10, the header is 99 characters and a test
  bounds every line of the warning.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: two exported functions named `usageLines` in different files with different meanings (`src/parser.ts:211`, `src/project/summary.ts:237`), against T-18 and T-25 | to fix, F1 (`ticket.md` → Decision 8): the warning's function gets a name of its own; the ticket's Change 5 chose the clashing name, an error of the ticket |
| 2 | note · proven: `docs/jobs.md` says "Nothing else in Limen calls the endpoint", false until R-125, whose status line still polls it | to fix, F2: the sentence names the status line's own poll until R-125, as `docs/seat/README.md` does |
| 3 | note · observed: `limen status` now takes four bounded 3 s probes of user units, where T-04's dated line names two (R-032) | no code change: D-107 (3) lets a read take a bounded reading of an outside system, each bound named in T-04 by a dated line, so the main session added that line (`taste.md` → T-04, 2026-12-01); `outcome.md` → Open point 2 is closed by it |
| 4 | note · observed: when `usage.json` does not parse, every sweep run prints "the usage reading was not used" even when no job or owed wake needs a reset from it | to fix, F3: the sweep reads the file only when a `quota` job or an owed wake with no reset of its own is there, so the line appears only when the reading was needed (T-01: a failure named where it matters, no noise in the journal) |
| 5 | note · observed: the install and uninstall lines now name four units and run past 100 characters | no change: T-10 bounds the generated views (the help, the board, the footer, `limen status`), and these lines are the output of a seat installer, which T-10 does not list |
| 6 | note · guessed: R-060 will have to count `limen-usage.timer` as a Limen timer | no change here: the note joins R-060's notes in `## Tickets` |

F1 and F3 change code and tests, so a fresh `rebuild-implementer` makes F1–F3 (D-026) and the review runs again
(D-053 (2)).

## Round 2 (2026-12-01, night)

- Before: a fresh `rebuild-implementer` made F1–F3 (`DONE`, no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-059.gate` → exit 0, 1770/1770 (382.6 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-059.fails` → exit 0 (15 of 137 tests fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` with the same three paths: 38 tool calls, 240 s, 135,082 tokens by the
  harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-13 met; three notes, no blocking finding, no `FAIL`. Taste questions: T-29, yes; T-30,
  mostly (one false claim in a header comment); T-40, T-41, no; T-18, one test helper's name has two meanings.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: F2's false claim stays in comments: `seat/usage-poll.ts:4-5` ("nothing else calls the endpoint"), `src/platform/systemd-units.ts:106-107` ("the endpoint's one caller on the account"), `src/project/provider-usage.ts:3` ("one request per 2 minutes") | to fix, F4 (`ticket.md` → Decision 9): the three comments name the status line's own poll until R-125, as F2's docs do (T-30: a comment is true) |
| 2 | note · proven: the test helper `usageFile(seat, reading)` writes a reading, while `src/project/provider-usage.ts` exports `usageFile(folder)`, the path | to fix, F5: the helper gets a name of its own (T-18, T-25), as F1 did for the warning |
| 3 | note · observed: Decision 8 (F1–F3) and night defaults 6 and 7 are done as written | no change: confirms them |

F4 and F5 change code and test files, so a fresh `rebuild-implementer` makes them (D-026) and the review runs again
(D-053 (2)); this is the last round of fixes of protocol step 6.

## Round 3 (2026-12-01, night)

- Before: a fresh `rebuild-implementer` made F4 and F5 (`DONE`, no `BLOCKED`, comments and a test helper's name
  only); `review-guard.mjs compare --git` → exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-059.gate` → exit 0, 1770/1770 (383.1 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-059.fails` → exit 0 (15 of 137 tests fail at `HEAD`, as after F1–F3).
- First reply (28 tool calls, 173 s, 134,312 tokens): `PASS` on line 1 with AC-11 `unknown` and one blocking finding
  (the reviewer had run neither Biome nor `check.mjs`); `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs`
  → exit 1, "PASS with 1 criteria not met or unknown and 1 blocking findings", so the reply was rejected (the first
  rejection, protocol step 5). The main session then ran `npx biome check --error-on-warnings .` → exit 0 ("Checked
  320 files") and `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors") on the same tree, and ran the review
  again, its call naming the gate file's Biome line and that `check.mjs` only reads.
- Second reply: `rebuild-reviewer` at effort `high` with the same three paths: 48 tool calls, 275 s, 182,385 tokens;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-13 met (AC-11 from the gate's Biome line and the reviewer's own `check.mjs` run); four
  notes, no blocking finding, no `FAIL`. Taste questions: T-29, T-30 (one loose header), T-40, T-41, T-18: yes or
  no change needed.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: Decision 9 (F4, F5) is done; Decisions 6–8 still hold | no change: confirms them |
| 2 | note · observed: the header of `src/platform/systemd-units.ts` still says the install "starts the one poller of the usage endpoint (D-165)", less exact than F4's comments while the status line still polls until R-125 | no change (D-092; the rounds of fixes are spent): it is D-165's wording for Limen's one poller, and R-125, which moves the status line onto `usage.json` and reaches the seat with this ticket (D-174), makes it exact; recorded as `outcome.md` → Open point |
| 3 | note · guessed: the poll takes a missing or `null` `five_hour` or `seven_day` as `ANSWER_INVALID`, while today's status line accepts it, so an answer without a window would never give a fresh reading | no change: Change 2 makes `utilization` required, and the ticket's `## Risk` has step 5.18 compare a real answer's field names with the fixture; recorded as `outcome.md` → Open point for that step |
| 4 | note · observed: an earlier `usage.json` that does not read is taken as no reading and overwritten, named nowhere | no change: as Change 2 specifies, and an unwritable folder still fails as `USAGE_UNWRITTEN` |

The review closes after round 3 (two rounds of fixes). D-169's measurement, ticket 4 of 5 (R-059, M): 3 rounds (one
reply rejected for its form and run again), 0 `FAIL`, 1 blocking finding (in the rejected reply, on the reviewer's
own missing run, not on the change), 13 notes (5 led to fixes F1–F5); the reviewer 41, 38, 28 and 48 tool calls,
296, 240, 173 and 275 s, 147k, 135k, 134k and 182k tokens.
