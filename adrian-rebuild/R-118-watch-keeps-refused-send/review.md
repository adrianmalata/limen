<!-- PL: Recenzja ticketu R-118 (strażnik `main` trzyma odrzuconą wysyłkę `deleted` albo `unwatched`, dopóki nie
wyjdzie). Runda 1 (30.11/1.12, noc, recenzent na effort high jako trzeci z pięciu ticketów pomiaru D-161 (c)): PASS,
kryteria AC-1–AC-7 spełnione, trzy uwagi bez znaleziska blokującego. Uwaga o oknie jednego przebiegu zostaje otwartym
punktem 1 w `outcome.md` (D-092) i pytaniem Q-122 do Adriana; zbyt szerokie zdanie README poprawia sesja główna
(D-053 (2)); odchylenie 3 zostaje z powodem. Stan: recenzja zamknięta po jednej rundzie. -->

# R-118 review

## Round 1 (2026-11-30/12-01, night)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-118.gate` → exit 0, 1642/1642 (367.9 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-118.fails` → exit 0 (four new tests fail at `HEAD`, 19 of 23 pass).
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), the third of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-118.diff` and `taste.md`: 21 tool calls, 120 s, 59,581 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; three notes, no blocking finding, no `FAIL`. Taste questions: T-29, each mechanism
  test fails at `HEAD` for one cause (the refused line is not raised again), and the older form's test passes at
  `HEAD` as Change 3 says; T-30, the comments give reasons and every identifier cited resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a one-run window: a refused `deleted` line sent late in the run that sees `main` again, then `main` gone again before the next run, raises the first deletion's key, already sent, so the second deletion is not sent; the same for a run of failures; at `HEAD` the same sequence lost the first line instead | no change in this ticket: closing it needs a marker that a kept state ended, beyond Change 1's `<start> <tip>`, so it stays as `outcome.md` → Open point 1 (D-092), with Q-122 to Adrian whether a fix ticket follows |
| 2 | note · proven: the sentence "until its line was sent, `main` gone again … counts as the same deletion" (`docs/seat/README.md`) and the comment of `watchProject` are slightly too broad: the boundary is a run that sees `main` or reaches the remote after the send | fixed in `docs/seat/README.md` by the main session (D-053 (2)): "Until a run sees `main` again, or reaches the repository, after its line was sent, …". The comment of `watchProject` (`seat/main-watch.ts:332`) stays: its "until then" follows "removes the state only then", so it already names the removal as the boundary |
| 3 | note · observed: Deviation 3, a kept deletion also raises `deleted` in a run that cannot reach the remote, is not spelled out in `## Change` | no change: it is disclosed, tested, a reading of Change 1's "in every run", and harmless, since an event already in the record is not sent again (`seat/alerts.ts:308`) |

The only fix is in `docs/` and the round's verdict is `PASS`, so the round closes with no further round (D-053 (2)).
