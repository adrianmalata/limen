<!-- PL: Wynik R-188: przebieg kryteriów nie uruchamia komendy, która ustawia PATH albo nazywa dom konta agentów (`~`
poza cudzysłowem na początku słowa albo po `=` lub `:`, `$HOME`, `${HOME}` albo ścieżkę domu); zapisuje wtedy `<ID> not run:` z tym,
co komenda robi, i idzie dalej, więc land odmawia przez RUN_NOT_PASSED. Jedna funkcja `commandRefusal` w
`src/job/criteria-runs.ts`, wołana w `runOne` przed startem zakresu, obejmuje Checki i bramkę; opisy w `docs/jobs.md`
i `docs/setup.md`. Testy padały przed zmianą (fails-before exit 0); bramka sesji głównej 3578/3578, narzędzia 800/800;
recenzja PASS w rundzie 1. Stan: done. -->

# R-188 outcome

## What was done

- Change 2, `src/job/criteria-runs.ts`: a new local function `commandRefusal(command, home)` gives the reason a
  command of a criteria run must not run, or undefined. It refuses a command that sets PATH (`SETS_PATH`,
  `(?<!\w)PATH\+?=`: `PATH=…`, `export PATH=…`, `env PATH=…`, but not `MANPATH=…`). It also refuses a command that
  names the account's home: a `~` that sh expands (`expandsTilde`: outside quotes, not after a backslash, at a word's
  start or after `=` or `:`), `$HOME` or `${HOME…}` anywhere (`HOME_VARIABLE`), or the home's path or a path below it
  (`namesFolder`, with a name boundary on both sides). `home` is the `HOME` of `criteriaEnvironment`, with a trailing
  `/` removed. The reason is `the command <sets PATH | names the account's home (<forms>)>[ and …]; a criteria run runs
  only root's tools, on the declared PATH of root's folders`. `runOne` calls it before it opens the output file and
  before the scope starts, and returns `{ notRun: "<ID> not run: <reason>" }`. `eachResult` already pushes a `notRun`
  to the run's reasons and goes on with the next ID, so the run's outcome is `not run` (or `failed` when another ID
  failed). `runOne` runs every Check and the gate, so the rule covers both (Decision (2)). The gate's reasons from
  `gateOf` (spec-only change, no `gateCommand`) come first, so a refused gate command does not stop a spec-only
  change. The header comment and the doc comments of `eachResult` and `runOne` say so.
- Change 3: `docs/jobs.md` → Criteria runs: the run's `PATH` is the declared PATH of root's folders, so the project's
  toolchain is root's. A command that changes `PATH` or names the account's home does not run, and the run records the
  reason and goes on. The text also gives the forms that still run, says that the rule reads only the command's text,
  and that the tools' caches stay in the account's home (Decision (1)). `docs/setup.md` → `gateCommand`: it runs on
  the declared PATH of root's folders, so the toolchain is root's (root's Node and npm). A command that puts
  `~/.local/node/bin` first on `PATH` does not run, and every run records `AC-gate` not run.
- Change 1, tests:
  - `test/job/criteria-runs.test.ts`: three new plant tests. (1) The seat's case: a gate command
    `PATH="$HOME/.local/node/bin:$PATH" true` gives `AC-gate not run: the command sets PATH and names the account's
    home ($HOME); …`, and the Check still runs. (2) Seven Checks are refused, one per form (`PATH=`, `export PATH=`,
    `env PATH=`, `~/`, `$HOME`, `"${HOME}"`, the home's absolute path). Each records `AC-<n> not run: …`, and the run
    goes on with AC-8 and the gate. (3) `echo '~/' "~/"`, `echo a~b` and `MANPATH=/usr/share/man true` run, and the run
    passes. The file's header line names the rule.
  - `test/cli/land-refusals.test.ts`: `RUN_NOT_PASSED: land of a job whose run recorded AC-gate not run for a gate
    command that sets PATH …`. A real done job runs with the published gate command `PATH=/usr/bin:/bin true`. Its land
    exits 1 with `RUN_NOT_PASSED` and `next` `limen show <id>`. The text names `AC-gate not run: the command sets PATH;
    …`, and the snapshot stays identical.

## Proof

From the repository root, on 2026-12-08, after the last change:

- AC-1: `node --test --test-reporter=tap --test-concurrency=4 --test-timeout=180000 test/job/criteria-runs.test.ts` →
  exit 0; 15 tests, 15 pass, 0 fail.
- AC-2: `node --test --test-reporter=tap --test-concurrency=4 --test-timeout=180000 test/cli/land-refusals.test.ts` →
  exit 0; 42 tests, 42 pass, 0 fail.
- The scans and the files next to the change: `node --test --test-reporter=tap --test-concurrency=4
  --test-timeout=180000 test/structure.test.ts test/references.test.ts test/limit-registry.test.ts test/registry.test.ts
  test/templates.test.ts test/config.test.ts test/job/land-conditions.test.ts test/cli/show.test.ts
  test/project/limits.test.ts` → exit 0; 250 tests, 250 pass, 0 fail.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-188.fails
  test/job/criteria-runs.test.ts` → exit 0 (below).
- AC-5: `npx biome check --error-on-warnings src/job/criteria-runs.ts test/job/criteria-runs.test.ts` → exit 0 (with
  `test/cli/land-refusals.test.ts`: 3 files); `npx biome check --error-on-warnings src test docs` → exit 0, 399 files;
  `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- `npx tsc --noEmit` → exit 0.
- AC-4: the main session's run, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-188.gate` →
  exit 0: tests 3578, pass 3578, fail 0; the tools' tests 800, pass 800. Its `fails-before.mjs` run of AC-3 → exit 0,
  15 tests, 2 fail at HEAD, as below.
- After review round 1, the main session changed only words of `docs/jobs.md` (review note 2); `node --test
  test/help.test.ts` → exit 0, 15 tests, 15 pass.

## Fails before

The new tests against the unchanged source, before any edit of `src/`:

- `node --test --test-reporter=tap --test-name-pattern="sets PATH|names the account's home|inside quotes"
  test/job/criteria-runs.test.ts` → exit 1; 3 tests, 1 pass, 2 fail. The gate test gave `['passed', null, [['AC-1',
  0], ['AC-gate', 0]]]`, not `not run` with the reason: the gate ran with the PATH from `$HOME`. The Checks test gave
  `passed` with AC-1 to AC-8 and AC-gate, each exit 0: every refused form ran. The test of the forms that run passed,
  as it must at HEAD too.
- `node --test --test-reporter=tap --test-name-pattern="gate command that sets PATH" test/cli/land-refusals.test.ts`
  → exit 1; 1 test, 0 pass, 1 fail. The run passed, so land went on to the review condition and refused `NO_REVIEW`
  (`land refused: no review of limen/<id> is recorded, …`, `next` `limen spawn reviewer F001 --head <tip>`), not
  `RUN_NOT_PASSED`.
- `fails-before.mjs` at HEAD (AC-3): `test/job/criteria-runs.test.ts`, 15 tests, 13 pass, 2 fail: the gate test and
  the Checks test, the same assertions as above (`actual: ['passed', null, […9 results]]`). "fails-before:
  test/job/criteria-runs.test.ts fail at HEAD (exit 1)", "fails-before: exit 0".

## Deviations from the ticket

- Change 2 says that `gateOf` gives the reason as the gate's `missing` and `eachResult` gives it as a Check's
  `notRun`. Here one call in `runOne`, which runs every Check and the gate, gives it as `notRun` before the output file
  opens and before the scope starts. The record is the same: `AC-gate not run: <reason>` for the gate and `<ID> not
  run: <reason>` for a Check. The rule has one call site, and `gateOf` keeps its two reasons (a spec-only change, no
  `gateCommand`), which come first.
- The function is local to `src/job/criteria-runs.ts` and not exported, so the tests reach it through the run. That
  way the test file loads at HEAD, and the new tests fail there on their assertions, not on a missing export.

## Unmeasured

- The seat's effect: after the deployment of the tag that carries this ticket, synchronizer's gate command with
  `~/.local/node` records `AC-gate not run` until seat step 7.11 (root's Node 26, then `land-owner` drops the prefix,
  D-245 (2)). No `plan.md` → `## Measurement` ID covers it, so it is `unmeasured` here. Its check is step 7.11 in
  `plan.md` → `## Deployment`: one synchronizer run's `AC-gate` passes on root's Node, and a gate command that names
  the account's home records `AC-gate not run`.

## Open points

- The rule reads the command's text (ticket → Risk). A `~` in an inner `sh -c '…'` in single quotes is not refused,
  since the ticket lets a `~` inside quotes run. `$HOME` is refused anywhere, quotes included, since sh expands it
  inside double quotes and an inner `sh -c` expands it inside single quotes. Other forms run as before, such as
  `~` inside `${x:-~/…}` or after `{` or `,` in a bash brace expansion, `unset PATH`, and a bare `cd` (which moves to
  the home) before a relative path (review round 1 note 2); `docs/jobs.md` names the forms the rule refuses.
- `PATH=` inside quotes, as in `grep 'PATH=' file`, is refused too, since `env "PATH=…"` sets PATH. A false refusal
  is loud (`AC-<n> not run: …`), never a silent pass.
- Land's `next` for a run `not run` is `limen show <id>`, and its text suggests a `limen continue`. A continue does
  not help when the command itself is refused. This is the same as for a missing `gateCommand` today, and land is out
  of the ticket's change.
