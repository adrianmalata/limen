<!-- PL: Recenzja ticketu R-140 (krok ticketów w `limen migrate`: front matter w `planned` z datą `opened` z gita,
BOM, CR, cudzysłowy i listy inline, jeden commit z trailerem `Limen-Command: migrate tickets`, reguła pokrycia,
kontrakt front matter w `docs/jobs.md`). Runda 1 (4.12, noc, recenzent na effort high): PASS z czterema uwagami i jedną
uwagą T-30; poprawki F1–F2 w Decyzji 3 ticketu (commit ticketów przed pierwszym zapisem folderów jobów, żeby komunikaty
porażki były prawdziwe; nagłówek modułu z numerem ticketu), trzy uwagi bez zmiany. Runda 2: PASS z dwiema uwagami
(poprawka `outcome.md` sesji głównej; `CHECKOUT_BEHIND` po commicie ticketów bez zmiany, do otwartych punktów). Stan:
recenzja zamknięta po dwóch rundach. -->

# R-140 review

## Round 1 (2026-12-04, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2653/2653 (564.4 s), and `fails-before.mjs` → exit 0 (15 of 144 tests in 7 files fail at
  `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 28 tool calls, 266 s, 137,612 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; four notes, no blocking finding. Taste questions: T-18, T-19, T-29 yes; T-30
  mostly (the module header's bare "Decision 1").
- The implementer's deviations 1–9 accepted (Decision 3); the ticket's own literal U+FEFF in Problem and Change 6
  (outcome Open point 2) rewritten as `\u{FEFF}` by the main session.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: when the job steps of the same run already migrated folders, the tickets step's `HOOK_REJECTED` says "nothing of the migration was written" and its `STATE_CHANGED` "it wrote nothing", both false then (`src/job/migration.ts:237`, `:246`, `:250`; `src/spec/ticket-migration.ts:390`; `src/spec/lanes.ts:619`; `src/operation.ts:233`) | fix F1 (`ticket.md` → Decision 3): the tickets step commits before the first job-folder write, so its failure leaves nothing written and the shared messages stay true |
| 2 | note, observed: rule (2) accepts any argument after `migrate ` in the trailer, since `coveredByTrailer` checks the command prefix and the paths (`src/project/coverage-rule.ts:394-397`) | no change: the same as `land` and `ticket done`, and the paths still bound it to ticket files (Change 3) |
| 3 | note, observed: the tickets step takes no shared lock before its re-check of `HEAD` and the ticket files | no change: as the close, it relies on the re-check and the compare-and-swap of `HEAD`; no `migrate` or close path takes a lock today |
| 4 | note, observed: the 38 tests of `test/spec/ticket-migration.test.ts` fail at `HEAD` only by the module's absence | no change: a new module's tests cannot fail otherwise; the CLI tests (`test/cli/migrate.test.ts`, `test/cli/ticket.test.ts`, u1) fail each for its own reason |
| T-30 | the module header's bare "(Decision 1)" does not say it is R-140's | fix F2 |

## Round 2 (2026-12-04, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F1–F2 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0); its F1 test failed on the tree before the move (the job folder migrated while the message
  said nothing was written) and passes after it; its deviation 10 (`docs/commands.md` says the job folders migrate on
  the run after a `CHECKOUT_BEHIND` and git's two commands) accepted. `gate.mjs` → exit 0, 2654/2654 (560.4 s),
  `fails-before.mjs` → exit 0 (16 of 145 tests in 7 files, F1's test among them), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 26 tool calls, 153 s, 108,501 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; two notes, no blocking finding. Taste questions: T-18, T-19, T-29, T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: `outcome.md` → What was done item 1 still says the step runs "after the job steps", which F1 made stale | fixed by the main session (D-053 (2)): item 1 names the new place and points to item 10 |
| 2 | note, observed: with F1's order, a `CHECKOUT_BEHIND` after the tickets commit ends the run before the job folders migrate, `next` null, and a rerun before git's two commands refuses `MIGRATE_TICKETS_BLOCKED` (`src/spec/ticket-migration.ts:396`, `src/job/migration.ts:239`) | no change: the message gives git's two commands, `docs/commands.md` says the next run migrates the folders, and every command that reads jobs exits 4 naming `limen migrate --dry-run` while an old folder remains, so nothing is lost or silent; `outcome.md` → Open point 3 (a) for gate 5.6 |
