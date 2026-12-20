<!-- PL: Ticket R-269 (etap 9, przed tagiem a1.0.0, D-285 (3)): check CI repozytorium dostaje limit czasu z
uzasadnieniem zamiast 20 minut, poniżej długości bramki (znalezisko A-120, medium), i uruchamia się na każdym pushu,
także `adrian-rebuild`, żeby czas i wynik runnera GitHuba były znane, zanim `main` się przesunie. Test sprawdza, że
workflow uruchamia tę samą bramkę (`npm run check`, AU-228) na każdym pushu z tym limitem. Stan: napisany 19.12 przez
`limen-rebuild-132`, zamknięty 20.12. -->

# R-269 The CI check's time limit fits the gate
Vision: V-9

## Problem

- A-120 (medium, `audit.md`; Decision: "fix — R-269 (D-285)"): `.github/workflows/check.yml` runs `npm run check` on
  every push to `main` and on pull requests with `timeout-minutes: 20` (`.github/workflows/check.yml:15` at
  `6f365115`). "The gate took 1705.7 s, 28.4 minutes, at `2a5a675d` on the laptop's 12 cores
  (`evidence/gate-time-a1.0.0.md`), and GitHub's runner for a public repository has 4. Actions are on …, and `main` has
  had no run since the rebuild began …, so the first push of `main` would end its check at the time limit."
- D-285 (3): "R-269 (S, `delegated`) before the tag gives the limit a value with its basis, and weighs running the check
  on pushes of `adrian-rebuild` too, so that the runner's time and result are known before `main` moves."
- D-284: "by day the gates of R-264–R-266 took 26.6–32.8 minutes of tests"; at night the gate with `tsc`, Biome and the
  tools' tests took about 36 minutes. `npm run check` is `tsc --noEmit`, Biome and
  `node --test --test-concurrency=4 --test-timeout=180000 'test/**/*.test.ts'` (`package.json`), so a hung test ends at
  180 s on its own; the job's limit only catches a hung step.
- AU-228 kept one gate command for a person, CI and an agent (gate 2).
- D-286 (1): `main` moves by fast-forward to `a1.0.0` after the tag and a green gate on its commit; the first CI run on
  `main` is read with `gh` (`## State` → Next 4).

## Change

1. `.github/workflows/check.yml`: `timeout-minutes: 120`, with a comment that states its basis: the tests took 26.6–32.8
   minutes on 12 cores at `--test-concurrency=4` (D-284), the runner of a public repository has 4 cores, so up to
   about three and a half times as long still fits, and `--test-timeout` already ends a hung test, so the limit only
   catches a hung step (Decision 1).
2. The same file: the `push` trigger has no branch filter, so every pushed branch runs the check, `adrian-rebuild`
   included; the push of this ticket's own commit is the check's first run on GitHub's runner, before `main` moves
   (Decision 2). `pull_request` and the steps stay as they are.
3. Tests in `test/structure.test.ts` (Decision 3), written first and failing at the start commit: they read
   `.github/workflows/check.yml` as text, without a YAML dependency, and assert that the workflow runs `npm ci` and
   then `npm run check`, the same gate as `package.json`'s `check` script (AU-228), that its `push` trigger names no
   branch filter, and that its `timeout-minutes` is at least 120.
4. `CONTRIBUTING.md`, the sentence on CI (line 11): CI runs on each push of any branch and each pull request, within
   the limit of Change 1 (Decision 3).

## Out of scope

- The gate's own length, its sharding and the `--test-concurrency` value (D-212's reasons stand).
- The first run's result: the main session reads it with `gh` after the push and records it at the close; a failure
  there that is not the time limit is a finding for Adrian before `main` moves.
- Branch protection and every other setting of GitHub (the rebuild prompt: no GitHub settings).

## Acceptance

- AC-1: `node --test test/structure.test.ts` → exit 0.
- AC-2: `git grep -n -F 'timeout-minutes: 20' -- .github/workflows/check.yml` → exit 1 (no match).
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test/structure.test.ts` → exit 0.
- AC-5 (judgment): the workflow's comment states the basis of Change 1; the trigger and the limit are its only changes;
  `CONTRIBUTING.md` names the new trigger; the new tests fail at the start commit (the main session's `fails-before.mjs` run in `outcome.md`) and reads the steps, the
  trigger and the limit from the file, not from a copy.

## Migration

None: no on-disk format, command or hook of a project changes.

## Risk

- The first run on the runner may fail for a reason the laptop does not show (a tool the tests need, the runner's
  speed): known before `main` moves, which is the point of Change 2.
- Each push of a branch runs about an hour of the runner, free for a public repository; the `pre-push` hook lets only
  `adrian-rebuild` and the one exception for `main` through.

## Rollback

`git revert $(git log --format=%H --grep='^R-269:' adrian-rebuild --)`.

## Decisions

1. (2026-12-19, settled by `limen-rebuild-132` under D-183 and D-186; Adrian's to overturn) The limit is 120 minutes: a
   limit too high costs only a hung step's free runner minutes, one too low a false red on the public `main`; GitHub's
   own ceiling for a hosted job is 360 minutes. The first run's time goes to the close's record, and a later ticket may
   tighten the value from it.
2. (2026-12-19, settled as 1) The check runs on every pushed branch rather than on `main` and `adrian-rebuild` by name:
   the same effect before `main` moves, no branch name of the rebuild left in `main`'s workflow after it, and work on
   new branches after a1.0.0 (D-282 (3)) checked on its push. Rejected: `adrian-rebuild` by name (a dead name after the
   rebuild); `workflow_dispatch` (GitHub runs it only from the default branch's workflow, which still has the old one).
3. (2026-12-20, the implementer's `BLOCKED`, settled by `limen-rebuild-132` under D-183 and D-186; Adrian's to
   overturn) A new file `test/ci-workflow.test.ts` fails the placement scan of T-29 (1) (`test/structure.test.ts`, the
   test "T-29: every test file sits at its subject, but the files that test the repository"): it names no module, and
   `REPOSITORY_TESTS` is final by D-270 (2) (e), which lists `test/structure.test.ts` as the file that "scans the code
   and the layout of the whole repository". A check of the CI workflow is a check of the repository's layout, so the
   tests go there and no exception is added; D-270 (2) (c) allows no aspect file. Change 2 makes `CONTRIBUTING.md:11`
   ("CI runs `npm ci` and the same command on Linux for each push to `main` and each pull request") untrue, so the
   sentence changes with it (Change 4). Rejected: (a) a third entry of `REPOSITORY_TESTS` (a change of a final list
   that the existing file makes needless); (c) the sentence left for later (a1.0.0 would state a trigger that no longer
   exists).
