<!-- PL: Recenzja ticketu R-139 (here-string w czytniku wywołania powłoki, szerszy strażnik timerów). Runda 1 (3.12,
dzień, recenzent na effort high): PASS, AC-1–AC-8 spełnione, trzy uwagi bez blokującej; nieaktualną sekcję
`## Fails before` w `outcome.md` poprawiła sesja główna, dwie pozostałe uwagi bez zmian. Drugi przebieg implementera
unieważniony przez `compare --git` tylko za dopisek sesji głównej w `ticket.md` i przyjęty przez Adriana (Decision 7).
Stan: recenzja zamknięta po jednej rundzie. -->

# R-139 review

## Round 1 (2026-12-03, by day, `limen-rebuild-69`)

- Before: the implementer replied `DONE` twice (the second run after Decision 6); `review-guard.mjs compare --git` →
  exit 0 after the first run and exit 1 after the second, only for `ticket.md`, which the main session had changed by
  Decision 6 without a new `snapshot --git` (D-035); the file without those eight lines hashes to the snapshot's
  `8e21808…`. Adrian accepted the run (Decision 7); a new snapshot, then `compare --git` → exit 0. The main session ran
  `fails-before.mjs` → exit 0 (7 of 29 fail at `HEAD`) and `gate.mjs` → exit 0, 2495/2495 (565.7 s).
- Reply: `rebuild-reviewer` at effort `high`: 16 tool calls, 123 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; three notes, no blocking finding. Taste questions: T-29 yes (with note 2), T-30
  yes, T-40 no step that waits for the owner, T-41 not applicable.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: `outcome.md` → `## Fails before` records the run before Decision 6 (28 tests, 6 fail) and says it was not repeated, while the AC-3 file holds 29 and 7 | fixed by the main session (D-053 (2), only `outcome.md`): the section and the Polish summary give the current run |
| 2 | note, observed: at `HEAD` Decision 6's test fails for `"--on-active=30"` on two counts (option and quotes) and for `'--on-calendar=daily'` on the quotes alone | no change: the reverted-unquoting run shows the test checks the unquoting; `outcome.md` → `## Fails before` states both counts |
| 3 | note, observed: the runner's option test also reads the words of the command it starts, so `systemd-run --user --scope grep --on-x f` is refused | no change: Decision 6 keeps it, since the guard fails closed; `outcome.md` → Open point 1 |

The review is closed after one round.
