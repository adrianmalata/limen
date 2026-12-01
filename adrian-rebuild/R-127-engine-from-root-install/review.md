<!-- PL: Recenzja ticketu R-127 (joby uruchamiają Pi i bridge ze ścieżek instalacji roota w `/opt/limen-engine`
zamiast z `PATH` i domu konta agentów; Pi startuje tym samym Node co Limen; jedno przejście po `PATH`). Runda 1 (1.12,
dzień, recenzent na effort high): PASS, AC-1–AC-14 spełnione, cztery uwagi bez blokującej. Nazwy pakietów w dwóch
miejscach idą do R-049, pozostałe trzy bez zmian. Stan: recenzja zamknięta po jednej rundzie. -->

# R-127 review

## Round 1 (2026-12-01, by day, `limen-rebuild-63`)

- Before: `rebuild-implementer` replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session ran `gate.mjs` → exit 0, 1854/1854 (451.1 s), and `fails-before.mjs` → exit 0 (22 of 44 at `HEAD`: 21 files
  fail to load without the new module, `test/config.test.ts` fails one assertion), and put that run into `outcome.md`
  → `## Fails before` beside the implementer's runs with the module present.
- Reply: `rebuild-reviewer` at effort `high`: 27 tool calls, 336 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-14 met; four notes, no blocking finding. Taste questions: T-29 yes, T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: the package names stand twice, as literals in `PI_CLI` and `BRIDGE_FOLDER` (`src/platform/engine-install.ts`) and as `PI.package` and `BRIDGE.package` (`src/platform/requirements.ts:21-23`), tied by a test; moving `PI` and `BRIDGE` into the install module would leave one source | to R-049, which declares Pi's and the bridge's versions beside these names and imports the install paths from this module (a note on R-049 in `## Tickets`); the test ties the two now (settled by the session under D-183, D-186) |
| 2 | note: the main session's `fails-before` run shows only load failures for 21 of 22 files; the mechanism's failures are in the implementer's runs | no change: `outcome.md` → `## Fails before` says so and quotes both runs |
| 3 | note: Pi runs on the Node of the `limen` process that spawned the job, which `bin/limen`'s `#!/usr/bin/env node` takes from the caller's `PATH` | no change: the ticket's Decision 2 accepts it; R-050 starts the coordinator with R-128's declared `PATH` of root-owned folders (R-050 `ticket.md` → Change), so its `limen` runs root's Node |
| 4 | note: the fake engine loads a folder extension through `pi.extensions`, as the real bridge 5.0.3 declares | no change: a confirmation, not a defect |

The implementer's open points 2 and 3 (`JOB_AGENT_FOLDER`'s message names a ticket, `docs/jobs.md:244` says "the
pinned Claude Code") go to the same note on R-049, and open point 4 (the group fixture's lead command runs `pi` by name)
to a note on R-050. The review is closed after one round.
