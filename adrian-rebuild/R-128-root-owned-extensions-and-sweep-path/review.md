<!-- PL: Recenzja ticketu R-128 (jedno sprawdzenie ścieżki roota w `src/platform/root-owned.ts`, wybrane rozszerzenia
spoza folderów roota odmawiają `BAD_EXTENSION`, unit sweepa ma zadeklarowany `PATH`). Runda 1 (1.12, dzień, recenzent
na effort high): PASS, AC-1–AC-15 spełnione, sześć uwag bez blokującej. Dwie (wyścig ENOENT kończy się exit 5 zamiast
`EXTENSION_GONE`, zawartość folderu pakietu niesprawdzana) idą do R-049, który rozszerza ten moduł o drzewo instalacji;
cztery bez zmian. Stan: recenzja zamknięta po jednej rundzie. -->

# R-128 review

## Round 1 (2026-12-01, by day, `limen-rebuild-63`)

- Before: the implementer replied `BLOCKED` (where the walk stops in test mode), answered by Decision 4 (settled by
  the session under D-183, D-186), and after its resumption `DONE`; `review-guard.mjs compare --git` → within its
  limits, exit 0. The main session ran `gate.mjs` → exit 0, 1865/1865 (576.3 s), and `fails-before.mjs` → exit 0 (54
  of 148 at `HEAD` in ten files), and put that run into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 11 tool calls, 215 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-15 met; six notes, no blocking finding. Taste questions: T-29 yes (one test pins
  `SWEEP_PATH`'s literal, which the golden service test also covers), T-30 yes, T-01, T-02, T-03, T-12, T-25, T-38 hold.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: an extension removed or swapped between `realpath` and the new check makes `statSync` in `rootOwnedProblem` throw a raw `ENOENT` (exit 5, internal), not `EXTENSION_GONE` (exit 1 or 2); the error still propagates (T-01) | to R-049, which extends `src/platform/root-owned.ts` to its install tree, where a missing part is a real state that must be a typed refusal; the same change gives this caller its class (a note on R-049 in `## Tickets`; settled by the session under D-183, D-186: a race of one call's window, no silent drop) |
| 2 | note: a selected package folder is checked as a path with the folders above it, not its contents, so a root-owned package folder with a subfolder the agents' account can write would pass | to R-049 with note 1: its install-tree check decides whether a package folder's contents are walked (only root can lay out such a folder; Change 1's definition holds) |
| 3 | note: the sweep's install with no `PATH` is proven where the service text is rendered, not through `--install` | no change: `outcome.md` → Deviation 1 gives the reason (no `PATH` cannot start the fake `systemctl` by name) |
| 4 | note: AC-15's "depends on no process environment" read literally is false: the service still copies the proxy names (R-056) | no change: the ticket's Problem and Change 3 concern `PATH`; the proxy names are R-056's decided design |
| 5 | note, guessed: the test of the walk outside test mode would fail if run as root with `tmpdir()` under `/tmp` | no change: the gate and the night run as an ordinary user; a guess, not a defect |
| 6 | note: the diff goes beyond `## Change` in `docs/jobs.md:179` and `test/registry.test.ts`, both needed | no change: `outcome.md` → Deviations 2 and 3 |

The review is closed after one round.
