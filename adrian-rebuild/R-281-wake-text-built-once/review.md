<!-- PL: Recenzja R-281 (tekst powiadomienia powstaje raz, dla wysyłki): runda 1 to FAIL z dwiema uwagami blokującymi, dwie
ścieżki przeglądu budują jeszcze tekst, którego nie wysyłają (plik joba nie do odczytania; limit prób sprawdzany po
zbudowaniu). Obie poprawione według Decyzji 1 i 2 ticketu; runda 2
to PASS. Stan: zamknięta w rundzie 2. -->

# Review of R-281

## Round 1 (2026-12-31, `limen-rebuild-141`)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the main session's `fails-before.mjs` →
  exit 0 and gate → exit 0, 4680/4680, tools 882/882; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **FAIL**,
  AC-1 to AC-4 met, AC-5 not met.

| Finding | Decision |
|---|---|
| blocking · proven: a job whose own file makes the text fail is built at every sweep, from every record | to fix: `ticket.md` → Decision 2 |
| blocking · proven: after the recovery of a dead session's claim the text is built, then the attempts' ceiling removes the claim unsent | to fix: `ticket.md` → Decision 1 |
| note · proven: no test counts the builds on these two paths | to fix: `ticket.md` → Decision 3 |
| note · proven: a text that fails takes and removes a claim at every sweep | accepted: the claim must come before the text; it stays in the job's own folder, no attempt is spent, and the damage is named once for its owner to repair |
| note · proven: `sendProjectWake` builds its header before its claim | out of scope (Change 1 and 2 name a job's wakes); open point 3 of `outcome.md` |
| note · proven: the tests' counts include the Herdr notification's one read | accepted: the comments say so, and the notification stays as it is by Change 1 |

## Round 2 (2026-12-31, `limen-rebuild-141`)

- Before: a fresh `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the main session's `fails-before.mjs` →
  exit 0 (5 of 81 fail over HEAD) and gate → exit 0, 4682/4682, tools 882/882; then `review-guard.mjs snapshot` and `diff`.
- Reply: a fresh `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **PASS**,
  AC-1 to AC-5 met.

| Finding | Decision |
|---|---|
| note · proven: a text that fails on another job's unreadable file is still read for at each sweep, and no test covers it | open point 2 of `outcome.md`, by `ticket.md` → Decision 4 |
| note · proven: the sixth new test guards freshness and passes over HEAD | accepted: `outcome.md` says so |

Closed: PASS with no blocking finding.
