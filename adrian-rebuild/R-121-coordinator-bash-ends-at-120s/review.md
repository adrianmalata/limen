<!-- PL: Recenzja ticketu R-121 (każde wywołanie Bash koordynatora kończy się po 120 s; jedno polecenie `limen` zachowuje
własny limit). Runda 1 (1.12, noc, recenzent na effort high jako czwarty z pięciu ticketów pomiaru D-161 (c)): PASS,
kryteria AC-1–AC-8 spełnione, dwie uwagi. Uwaga o podstawieniu polecenia w cudzysłowie albo w heredocu staje się
poprawką F1 (Decision 4) dla świeżego implementera; uwaga o blokadzie wywołania po wyjątku handlera potwierdzona przez
sesję główną w źródłach Pi. Runda 2: PASS z dwiema uwagami; luka parsera przy `<<<` zostaje otwartym punktem 3 w
`outcome.md` (D-092). Stan: recenzja zamknięta po dwóch rundach. -->

# R-121 review

## Round 1 (2026-12-01, night)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-121.gate` → exit 0, 1652/1652 (364.4 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-121.fails` → exit 0 (4 of 32 tests fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), the fourth of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-121.diff` and `taste.md`: 23 tool calls, 130 s, 61,580 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; two notes, no blocking finding, no `FAIL`. Taste questions: T-29, each new test
  fails at `HEAD` for one reason (the missing `timeout: 120`, or the missing export); T-30, the comments give reasons
  and every identifier cited resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a limen call whose text holds a command substitution inside double quotes or in an unquoted heredoc body stays one simple command, so it keeps having no timeout (`limen ask "$(while true; do sleep 20; done)"`), a gap in D-153's "every other call runs at most 120 s" | to fix, F1 (`ticket.md` → Decision 4): the limen exception also needs a text with no command or process substitution; the guard fails closed (R-047 Decision 4, T-01), and D-153 keeps the timeout only for "one `limen` command and nothing else" |
| 2 | note · observed: `setBashTimeout`'s comment says Pi blocks a call whose `tool_call` handler throws; the reviewer traced the throw to Pi's session but did not read what `agent-loop.js` does with it | no change: the main session read it: `prepareToolCall` (`pi-agent-core/package/dist/agent-loop.js:496-545`, vendor copy of D-055) runs `beforeToolCall` inside a `try` whose `catch` returns an error result of kind `immediate`, so the tool is not executed and the comment holds |

F1 is a fix of code and tests, so a fresh `rebuild-implementer` makes it (D-026) and the review runs again (D-053 (2)).

## Round 2 (2026-12-01, night)

- Before: a fresh `rebuild-implementer` made F1 (`DONE`, no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-121.gate` → exit 0, 1653/1653 (366.0 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-121.fails` → exit 0 (4 of 32 tests fail at `HEAD`, as in round 1).
- Reply: `rebuild-reviewer` at effort `high` with the same three paths: 18 tool calls, 108 s, 63,628 tokens by the
  harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; two notes, no blocking finding, no `FAIL`. Taste questions: T-29, T-30, T-25 (the
  limen test in one place, `runsLimen`), T-38 (the guard stays pure), T-32 and T-27 (the input written only through the
  adapter, no cast): each answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a here-string followed by a line break (`limen status <<<EOF`, then a loop of `sleep 20` on the next line) keeps no timeout, since `simpleCommands`'s heredoc pattern also matches the last two `<` of `<<<` and drops the following lines as a body; the gap predates the ticket | no change in this ticket: Decision 4 keeps `simpleCommands` unchanged for its other users (M-05's count, the communication hook), and no ticket of `## Tickets` rewrites that reader, so it stays as `outcome.md` → Open point 3 (D-092) |
| 2 | note · observed: `test/runtime/pi-api.test.ts` changes though Change 5 does not list it | no change: Change 3's rename and new writer require it, and `outcome.md` → Deviation 2 records it |

No finding to fix, so the review closes after round 2 (one round of fixes).
