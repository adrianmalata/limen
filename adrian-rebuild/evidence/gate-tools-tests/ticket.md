<!-- PL: Specyfikacja zmiany bramki `gate.mjs` według D-213: po `npm run check` bramka uruchamia też testy narzędzi
przebudowy (`node --test` na plikach `adrian-rebuild/tools/test-*.mjs`), bo narzędzia importują moduły produktu,
a R-152 zepsuł `seat-check.mjs`, czego nie zauważyła ani bramka, ani recenzja. Kod wyjścia to kod pierwszej porażki;
brak plików testów też jest porażką. Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105), bez numeru
R-NNN. Stan: zamknięty 4.12 przez `limen-rebuild-76`: trzy rundy recenzji PASS (review.md), wynik w outcome.md. -->

# The gate also runs the tests of `adrian-rebuild/tools/`

## Problem

D-213 (settled by `limen-rebuild-75` under D-183, 2026-12-04): "`gate.mjs` also runs the tests of
`adrian-rebuild/tools/` (`node --test adrian-rebuild/tools/test-*.mjs`) after `npm run check`, and its exit code is the
first failure's; a `Tools:` change by D-105's form (its test first, a review) … Why: R-152 removed an export of
`seat/units.ts` that `seat-check.mjs` imported, and the tool could not load while R-152's gate and review passed
(`evidence/seat-check-routes/outcome.md` → Open point 1); the tools import product modules, and only a gate run
catches their breakage at the ticket that causes it. Cost: about 27 s (679 tests on the laptop, 2026-12-04) on a gate
of about 580 s. … Check: `node --test adrian-rebuild/tools/test-gate.mjs`."

Facts at `32beef1`:
1. `adrian-rebuild/tools/gate.mjs:72-93` runs only `npm run check` (`spawnSync("npm", ["run", "check"], …)`) in
   `gateEnv(repo)`, then `verdict` lists the ignored files and returns the check's code, or 1 for a new ignored file
   or a failed listing; with `--out` the check writes into the gate's temporary file, so its output keeps its order.
2. `package.json`'s `check` runs no file of `adrian-rebuild/tools/`; their tests are `test-*.mjs` beside the tools.
3. `adrian-rebuild/tools/test-gate.mjs` runs the gate on fixture repositories whose `check` is a script the plan
   steers; no fixture has an `adrian-rebuild/tools/` folder.

Rules: z. 31 (a regression the gate must see), D-105 (a `Tools:` change with its test first and a review), D-130 (the
`--out` file holds the whole run in order), T-29 (one test, one mechanism).

## Change

1. Tests first, in `adrian-rebuild/tools/test-gate.mjs`: each fixture gets an `adrian-rebuild/tools/test-fixture.mjs`
   whose one test the plan steers (prints a line, writes paths, fails or passes; it passes by default); new tests:
   a failing tools test fails a gate whose check passes; a failing check's code wins over a failing tools test, and
   the tools' tests still run; with `--out`, the tools' output follows the check's in the file, after a gate line that
   names them; a fixture with no `test-*.mjs` in `adrian-rebuild/tools/` fails the gate with a line naming the folder;
   a new ignored file that a tools test leaves is named.
2. `adrian-rebuild/tools/gate.mjs`: after `npm run check`, whatever its code, it lists `adrian-rebuild/tools/test-*.mjs`
   of the repository (sorted) and runs `node --test` on them with the running Node (`process.execPath`), in the same
   `gateEnv(repo)`, cwd and stdio as the check, after the line `gate: the tests of adrian-rebuild/tools (D-213)`. The
   exit code is the first failure's: the check's when it is not 0, else the tools' tests' when not 0, else 1 for a new
   ignored file or a failed listing (unchanged), else 0. A missing folder or one with no such file is a line and a
   failure (exit 1), never a pass. The ignored files are listed after both runs. A run ended by a signal is a line, as
   now. Both runs start without `NODE_TEST_CONTEXT`, since a `node --test` that inherits a test runner's context skips
   its files and exits 0 (Decision 2). Its `PL:` summary says so.
3. `test-gate.mjs`'s `PL:` summary names the new cases.

## Out of scope

- `fails-before.mjs` and `check.mjs`: unchanged (D-213 names the gate alone).
- The tools' tests are not part of `npm run check`: the product's own gate stays the product's.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-gate.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/gate-tools.gate` → exit 0, and the file
  holds the line `gate: the tests of adrian-rebuild/tools (D-213)` and the tools' test summary after the check's.
- AC-4 (judgment): no path lets a failing or missing tools test end the gate with 0.

## Migration

None.

## Risk

- The gate grows by about 27 s; at night its foreground limit is 30 minutes (D-212).
- A flaky tools test now fails a ticket's gate; such a failure is named from the `--out` file (D-130) and treated as
  any failed test (D-029).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

- 2026-12-04 (1) Settled by `limen-rebuild-76` under D-183: the tools' tests run even when the check fails, so one
  gate run names both failures; the exit code stays the check's (D-213's "the first failure's").
- 2026-12-04 (2) Found by the tests of Change 1, settled by `limen-rebuild-76` under D-183: a gate started from inside a
  test run (each fixture gate of `test-gate.mjs`) passed its tools' `node --test` the variable `NODE_TEST_CONTEXT`, and
  Node answered "node:test run() is being called recursively within a test file. skipping running files." with exit
  0, a pass with no test run; the gate removes the variable from both runs' environment, and the D-213 tests fail
  without that line.
- 2026-12-04 (3) Review rounds 1 and 2 (`review.md`), settled by `limen-rebuild-76` under D-183: the tools' run takes
  the product check's `--test-timeout=180000` but not its `--test-force-exit`, which cut a run to 69 of 98 tests with
  exit 0 (F7); `gate-time.mjs` reads the product's counts before `TOOLS_LINE` and the tools' after it (F8), so this
  change also touches `adrian-rebuild/tools/gate-env.mjs`, `adrian-rebuild/tools/gate-time.mjs` and
  `adrian-rebuild/tools/test-gate-time.mjs`, beyond Change's two files.
