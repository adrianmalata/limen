<!-- PL: Wynik R-269 (20.12, przy e382d50b, zamknięty): check CI w `.github/workflows/check.yml` ma limit
120 minut z komentarzem o jego podstawie (D-284) i trigger `push` bez filtra, więc każdy wypchnięty branch, także
`adrian-rebuild`, uruchamia bramkę na runnerze GitHuba, zanim `main` się przesunie. Cztery nowe testy w
`test/structure.test.ts` czytają workflow jako tekst; dwa z nich (trigger i limit) padają przed zmianą. `CONTRIBUTING.md`
podaje nowy trigger i limit. Pierwszy przebieg na runnerze jest `unmeasured` (M-10) do pushu sesji głównej. Bramka
zielona, recenzja PASS w rundzie 1. -->

# R-269 outcome

## What was done

1. **The limit** (`.github/workflows/check.yml`, Change 1): `timeout-minutes: 120`, under a comment with its basis:
   the tests took 26.6–32.8 minutes on 12 cores at `--test-concurrency=4` (D-284), the runner of a public repository
   has 4, so 120 minutes leaves room for about three and a half times as long; `--test-timeout` already ends a hung
   test, so the limit only catches a hung step (Decision 1).
2. **The trigger** (the same file, Change 2): `push:` has no branch filter, so a push of any branch runs the check,
   with a one-line comment that says why (deviation 2). `pull_request` and the steps are unchanged.
3. **The tests** (`test/structure.test.ts`, Change 3, Decision 3), written first, next to the A-098 test of
   `package.json`'s scripts:
   - `yamlKey(text, path)` reads a key of a YAML mapping in block form by indentation alone (its value and the lines
     of its block), past blank lines, comment lines and a trailing comment; no YAML dependency (T-12).
   - "the workflow reader gives a key's value and block by indentation, past comments, and no key of another block":
     the reader on a synthetic workflow with a branch filter, comments and a missing key.
   - "A-120: the CI workflow's job runs npm ci and then npm run check, a script of package.json": the `run:` steps of
     `jobs.check.steps` are exactly `npm ci`, then `npm run check`, and `package.json` has a `check` script (AU-228).
   - "A-120: the CI workflow's push trigger has no filter, so a push of any branch runs the check": `on.push` has no
     value and no block (deviation 3).
   - "A-120: the CI workflow's job may run for at least 120 minutes": `jobs.check.timeout-minutes` is at least 120.

   Each test reads `.github/workflows/check.yml` and `package.json` from the repository, not from a copy.
4. **The doc** (`CONTRIBUTING.md:11`, Change 4): "CI runs `npm ci` and the same command on Linux for each push of any
   branch and each pull request, with a limit of 120 minutes for the job (`.github/workflows/check.yml`)."

## Proof

From the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/structure.test.ts` → exit 0; tests 138, pass 138, fail 0 (134 before, plus the 4 new ones).
- AC-2 `git grep -n -F 'timeout-minutes: 20' -- .github/workflows/check.yml` → exit 1, no match.
- AC-3 `npx tsc --noEmit` → exit 0.
- AC-4 `npx biome check --error-on-warnings test/structure.test.ts` → exit 0 ("Checked 1 file").
- `node --test --test-name-pattern="A-120|the workflow reader" test/structure.test.ts` → exit 0; tests 4, pass 4.
- The links of the changed doc: `node --test test/doc-links.test.ts` → exit 0; tests 3, pass 3, fail 0.
- `npx biome check --error-on-warnings .` → exit 0 ("Checked 531 files").
- `node adrian-rebuild/tools/check.mjs` → exit 0.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-269.gate` → exit 0,
  tests 4649, pass 4649; the tools' tests 873, pass 873.
- Review: PASS in round 1, four notes, none blocking (`review.md`).

## The test that failed before the change

`node --test --test-name-pattern="A-120|the workflow reader" test/structure.test.ts`, with the new tests in
`test/structure.test.ts` and `.github/workflows/check.yml` as at the start commit `e382d50b` (the run came before any
edit of the workflow) → exit 1; tests 4, pass 2, fail 2:

```text
✔ the workflow reader gives a key's value and block by indentation, past comments, and no key of another block (2.07913ms)
✔ A-120: the CI workflow's job runs npm ci and then npm run check, a script of package.json (3.334377ms)
✖ A-120: the CI workflow's push trigger has no filter, so a push of any branch runs the check (1.637215ms)
✖ A-120: the CI workflow's job may run for at least 120 minutes (1.26217ms)

✖ A-120: the CI workflow's push trigger has no filter, so a push of any branch runs the check (1.637215ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    {
  +   lines: [
  +     '    branches: [main]'
  +   ],
  -   lines: [],
      value: ''
    }

✖ A-120: the CI workflow's job may run for at least 120 minutes (1.26217ms)
  AssertionError [ERR_ASSERTION]: timeout-minutes is 20
```

Both fail for the reason of A-120: at the start commit, only a push to `main` runs the check, and the job ends at 20
minutes.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-269.fails` → exit 0 at `e382d50b` with this ticket's tests: tests 138, pass 136, fail 2,
both in `test/structure.test.ts`: "A-120: the CI workflow's push trigger has no filter, so a push of any branch runs the
check" and "A-120: the CI workflow's job may run for at least 120 minutes". The steps test and the reader's own test pass
at the start commit (deviation 1).

## Deviations from the ticket

1. **Two of the four new tests pass at the start commit.** AC-5 says that the new tests fail there. The steps test
   cannot fail at the start commit, because Change 2 keeps the steps as they are; it guards AU-228's one gate command
   from now on. The reader's own test checks a test helper on a fixture. The two tests of the change, the trigger and
   the limit, fail there.
2. **A comment on the trigger.** Change 2 asks for no comment. One line above `push:` says why it has no branch filter,
   so a later edit does not put `branches: [main]` back without a reason. It is part of the trigger's change, so the
   trigger and the limit are still the workflow's only changes (AC-5).
3. **The trigger test asserts no filter of any kind.** Change 3 asks that the `push` trigger names no branch filter.
   The test asserts that `on.push` is bare, so a `paths`, `tags` or `branches-ignore` filter fails it too: any filter
   would keep some push from running the check, which Decision 2 wants every push to do.

## Unmeasured

- The first run of the workflow on GitHub's runner, its time and its result: `unmeasured`, M-10 (the gate's run time).
  It happens only after the main session pushes this ticket's commit; the main session reads it with `gh` and records
  it at the close (`## Out of scope`). A failure there that is not the time limit is a finding for Adrian before
  `main` moves.

## Open points

- Review note 4: the workflow reader of `test/structure.test.ts` reads only block mappings, so a valid flow form such as
  `on: [push, pull_request]` would fail the trigger test, a false red and never a false pass; its doc comment says so.
  Work after a1.0.0 (D-285 (8)) only if the workflow ever takes that form.
