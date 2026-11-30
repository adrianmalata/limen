<!-- PL: Recenzja ticketu R-115 (przypomnienie idzie za wywołaniem `limen`, do którego należy; plik pakietu z samym
komentarzem źródłowym nie daje nagłówka). Runda 1 (30.11, dzień): PASS, kryteria AC-1–AC-10 spełnione, trzy uwagi bez
znaleziska blokującego: błędny przykład w Open point 1 poprawiony w `outcome.md` przez sesję główną, a dwie zmiany
zachowania wynikające z `## Change` 1 i z zakresu (`limen --version` jako wywołanie, PowerShell czytany jak powłoka
POSIX) zapisane jako Open points 2 i 3. Stan: recenzja zamknięta po jednej rundzie (D-053 (2)). -->

# R-115 review

## Round 1 (2026-11-30, by day)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session's `gate.mjs --out
  node_modules/.rebuild-review/R-115.gate` → exit 0, 1622/1622 (419.3 s); `fails-before.mjs --out
  node_modules/.rebuild-review/R-115.fails` → exit 0 (the four new tests fail at `HEAD`, 56 of 60 pass).
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/R-115.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; three notes, no blocking finding. Taste questions: T-29, each new test fails at
  `HEAD` for the one mechanism its open point names; T-30, the comments of `createsPlannedTicket` and `guideOf` give
  their reasons and every cited ID resolves (the reviewer adds that the ticket's AC-10 says "says what the code does"
  where T-30 asks "why, not what"; the comments pass under either reading).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `outcome.md` Open point 1's example is wrong: in `limen ticket new "do not use --lane active"` the closing quote stops `ACTIVE_LANE`, so that call does bring the vision; the gap holds for ` --lane active ` followed by a space | fix, by the main session in `outcome.md` (D-053 (2)): the example is `"use --lane active here"`, and the open point says a title ending in `--lane active` brings the vision |
| 2 | note · observed: `RUNS_LIMEN` takes a bare `limen` or `limen --flag` as a limen call, where `HEAD` needed `limen\s+[a-z]`, so `limen --version && mkdir -p spec/features/planned/F1` now brings no vision | no change: Change 1 defines a limen call by its first word, and R-043 Decision 14 F3 stays (Decision 2); recorded as `outcome.md` → Open point 2 |
| 3 | note · observed: a `powershell` command is read by `simpleCommands`, which reads POSIX shell (a backtick splits, a backslash escapes); no test covers it | no change: `simpleCommands`' rules are out of scope, and the seat's agents run Pi's `bash` tool on Linux; recorded as `outcome.md` → Open point 3 |

The round is closed by the main session's own fix of `outcome.md`, with no further round (D-053 (2)).
