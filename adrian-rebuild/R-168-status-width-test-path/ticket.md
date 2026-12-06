<!-- PL: Ticket R-168 (A-100, D-225): test T-10 szerokości `limen status` pada w każdym biegu `fails-before.mjs`,
który go obejmuje, a przechodzi w bramce i w pojedynkę. Reprodukcja z 6.12 rano pokazała przyczynę: nie obciążenie
(test trwał 0,8 s), lecz linia podpowiedzi instalacji alertów, która zawiera ścieżkę pakietu i w kopii repo pod
długą ścieżką TMPDIR bramki ma 116 znaków. Poprawka jest w teście: uruchamia `limen status` z aktywnym timerem
alertów, więc jego sprawdzenie każdej linii nie zależy od miejsca checkoutu. Stan: napisany 6.12 przez
`limen-rebuild-83`; zamknięty tego samego dnia (bramka zielona, recenzja PASS). -->

# R-168 The T-10 width test of `limen status` holds at any checkout path

## Problem

A-100 (Decision: fix — R-168, D-225): "T-10: every line of an open question in limen status is at most 100
characters, a word of 150 characters cut across lines" (`test/cli/status.test.ts`) failed in every `fails-before.mjs`
run that held the file (8 of 8 on the night of 2026-12-05/06, among them R-161's 5 of 5), and passed in every gate and
in 10 of 10 runs of the file alone. D-225 (3) asked for "a reproduction that makes the unit question outlast its 3 s
bound and fails before the change, then the fix at the cause it shows".

Facts at `d2bbdaaf`:
1. The reproduction (2026-12-06, `node adrian-rebuild/tools/fails-before.mjs --out
   node_modules/.rebuild-review/R-168.repro test/cli/status.test.ts` → exit 0, so the file fails at HEAD): 49 tests,
   48 pass, 1 fails, this one, in 816 ms, far inside the unit question's 3 s bound (`UNIT_QUESTION_TIMEOUT_MS`,
   `src/platform/linux.ts:75`). Its last assertion, `lines.filter((line) => line.length > 100)` over every line of the
   output (`test/cli/status.test.ts:487`), found one line of 116 characters:
   `    node /home/<user>/.cache/limen-rebuild-gate/fails-before-<6>/seat/alerts.ts install --account <account>`.
2. That line is the alerts' install hint of `alertsLines` (`src/project/summary.ts:276`–`:291`), printed whenever
   `systemUnitState("limen-alerts.timer", "is-active")` is not `active`. Its width is 52 characters plus the length of
   `packageRoot()`. The plant's systemctl (`test/plant.ts`, `SYSTEMCTL`) answers only scopes, the sweep's listing and
   unit files, and exits 1 for `is-active limen-alerts.timer`, so every plant's `limen status` prints the hint unless
   its test puts `pathWithAlerts` (`test/cli/status.test.ts:611`) first on PATH. The test does not.
3. `fails-before.mjs` runs the tests in a copy under the gate's private `TMPDIR`
   (`adrian-rebuild/tools/fails-before.mjs:124`, `~/.cache/limen-rebuild-gate/fails-before-XXXXXX`, 64 characters on
   this laptop), so the hint is 116 characters there; in the checkout (`/home/<user>/limen`, 24) it is 76, and on the
   seat, whose root is `/opt/limen` (10), 62. The failure is deterministic at any root over 48 characters; load plays
   no part.
4. The product keeps T-10's width for a line that names a path "on the seat": R-133 Decision 12 F4, quoted at
   `copyLines` (`src/project/summary.ts:251`), "Each form is within T-10's 100 characters on the seat, whose link is
   37". The alerts' hint follows the same rule at 62 characters.

Rules: z. 17 (a failure is measured, not rerun), z. 2, T-10, T-29; D-029, D-225.

## Change

1. `test/cli/status.test.ts`, the T-10 test of an open question: run `limen status` with
   `{ env: { PATH: pathWithAlerts(p, "active", "inactive") } }`, so its output holds no line whose width is the
   checkout's path, and keep its check of every line; a comment above the test says why (A-100: the alerts' hint holds
   the package root). `pathWithAlerts` is declared below the test as a function, so it is in scope.
2. No change of `src/`: the hint's width on the seat is within T-10 (fact 4).

## Out of scope

- The plant's default answer for the alerts' units (every other status test keeps the hint, and none checks every
  line's width).
- Whether `limen status` should tell a unit question it could not answer from an inactive timer (A-100's Direction
  named it as one possible fix; the reproduction shows it is not the cause).

## Acceptance

- AC-1: `node --test test/cli/status.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-168.fails
  test/cli/status.test.ts` → exit 1 ("pass at HEAD": the whole file passes in the copy at the gate's long path, where
  `R-168.repro` failed this test at `d2bbdaaf`); its run in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-168.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings test/cli/status.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs`
  → exit 0.
- AC-5 (judgment): the test still checks the open question's eight lines and every line's width, and its output
  holds no line that names the checkout's path.

## Migration

None: a test's environment.

## Risk

- A future test that checks every line of a plant's `limen status` meets the same hint; the comment of Change 1 names
  it.

## Rollback

`git revert $(git log --format=%H --grep='^R-168:' adrian-rebuild --)`.

## Decisions

- 2026-12-06 (1) Settled by `limen-rebuild-83` under D-183 and D-186 (Adrian's to overturn): the reproduction of
  D-225 (3) shows a cause other than the one D-225 expected (fact 1: 816 ms, not past the 3 s bound; facts 2–3: the
  checkout's path), and D-225 (3) asks for "the fix at the cause it shows", so the fix is the test's environment, not
  the unit question's bound.
- 2026-12-06 (2) Settled by `limen-rebuild-83` under D-183: the product stays, since a line that names a path keeps
  T-10's width on the seat (fact 4, R-133 Decision 12 F4).
- 2026-12-06 (3) Settled by `limen-rebuild-83` under D-183: the change is no change of mechanism (protocol step 4), so
  `fails-before.mjs` is expected to exit 1 on the changed file (AC-2); the before-and-after proof is the same command
  at HEAD (`R-168.repro`, exit 0, this test failed) and after the change (exit 1, the file passes).
