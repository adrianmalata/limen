<!-- PL: Wynik zmiany `fails-before.mjs --out` (D-146 (7)), zrobionej przez sesję główną `limen-rebuild-47` 29.11:
z `--out <plik>` narzędzie zapisuje cały przebieg testów na kopii HEAD, werdykt i kod wyjścia atomowo do pliku, a
konsola ma tę samą postać (werdykt i 40 ostatnich linii); `--out` bez pliku, nieznana opcja i plik `--out` w checkoucie
poza `node_modules/` dają kod 2, stary plik znika, a `check.mjs` nie wymaga istnienia pliku po `--out` w kryterium.
Siedem nowych testów pada na narzędziu z HEAD, a mutacje wywracają właściwe testy. Stan: zamknięty po trzech
rundach recenzji (FAIL, PASS, PASS). -->

# Outcome: `fails-before.mjs --out` (D-146 (7))

## Done

1. `adrian-rebuild/tools/fails-before.mjs`: `--out <file>` read by `takeOut` before anything runs. With it, the test
   run at `HEAD` writes stdout and stderr into the temporary file of `<file>` through one descriptor
   (`writeAtomicWith`), the tool adds its verdict line and `fails-before: exit <code>`, and the file appears by the
   rename; the console shows the verdict and the run's last 40 lines, read from that file in the order the run wrote
   them (without `--out`, stdout then stderr, as before), then `fails-before: exit <code>; the whole run is in
   <file>`. `verdict` and `report` are the one exit rule and the one console form of both forms. Before anything is
   removed or run, three refusals exit 2 with the usage: `--out` without a file, any other argument that starts with
   `-`, and an `--out` file inside the checkout but outside its `node_modules/` (a test path written after `--out` by
   mistake, a tracked file, or an ignored file only this laptop holds; review round 1, F1, and round 2, G1). Then an
   earlier run's file is removed.
2. `adrian-rebuild/tools/test-fails-before.mjs`: seven D-146 (7) tests (a run longer than the console's tail is whole
   in the file, with the verdict and exit 0; a test that passes at `HEAD` gives its verdict and exit 1 in the file;
   `--out` without a file; an unknown option; an earlier run's file; an `--out` file in the checkout outside
   `node_modules/`, tracked, untracked or ignored, refuses and stays intact; a file outside the checkout is written);
   the fixture's `--out` files lie in `node_modules/out/`, and each new test passes run alone.
3. `adrian-rebuild/tools/ticket-rules.mjs`: `namedFiles` drops `--out` and its file, so `check.mjs` does not require
   the file a criterion's `fails-before.mjs --out <file>` writes to exist; `adrian-rebuild/tools/test-ticket-rules.mjs`
   has that case.
4. `plan.md`: `## Agents` → protocol step 4 runs `fails-before.mjs --out node_modules/.rebuild-review/R-NNN.fails` and
   copies the run from the file into `## Fails before`; `## Commands` names the form with `--out`, which the allow-list
   entry `node adrian-rebuild/tools/fails-before.mjs *` already covers.

## Proof

| Command | Exit | Result |
|---|---|---|
| `node --test adrian-rebuild/tools/test-fails-before.mjs` (AC-1) | 0 | 12/12 |
| `node --test adrian-rebuild/tools/test-ticket-rules.mjs` (AC-2) | 0 | 37/37 |
| `npx biome check --error-on-warnings adrian-rebuild` (AC-4) | 0 | 36 files |
| `node adrian-rebuild/tools/check.mjs` (AC-4) | 0 | "0 errors" |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/fails-before-out.gate` (the final tree, after round 3) | 0 | 1613/1613 |

## Fails before (AC-3)

- Before the change, with `HEAD`'s `fails-before.mjs` and `ticket-rules.mjs` and the new tests (the working tree then
  differed from `HEAD` only in the two test files and this folder's `ticket.md`): `node --test
  adrian-rebuild/tools/test-fails-before.mjs` → exit 1, 10 tests, 5 pass, 5 fail, exactly the five D-146 (7) tests of
  the first draft: `HEAD`'s tool copied `--out` and `--output` as paths (`ENOENT, copyfile '…/--out'`), so it wrote no
  file, kept the earlier one and exited 1, not 0 or 2; `node --test adrian-rebuild/tools/test-ticket-rules.mjs` → exit
  1, 37 tests, 36 pass, 1 fail, the new test: `namedFiles` asked for `node_modules/.rebuild-review/R-001.fails` before
  `test/e.test.ts`.
- The first draft let `--out` without a file end through `takeOut`'s uncaught error (exit 1 and a stack); before the
  review it became exit 2 with the usage, and its test asserts exit 2 and the line.
- After review round 1, two mutations of the changed `fails-before.mjs`, each in a copy of the tool files in the
  session's scratchpad, with the new test file: `replaceable` always `true` → 12 tests, 11 pass, 1 fail: "D-146 (7): an
  --out file the checkout tracks or does not ignore refuses with exit 2 and stays intact"; without the branch for a
  path outside the checkout → 1 fail: "D-146 (7): an --out file outside the checkout is written" (`git check-ignore`
  exits 128 on a path outside the repository, and the tool throws).
- After review round 2 (G1 replaced the `git check-ignore` rule), three mutations of `replaceable`'s last line in such
  a copy: `return true` → 12 tests, 11 pass, 1 fail: "D-146 (7): an --out file in the checkout outside node_modules/
  refuses with exit 2 and stays intact"; without the branch for a path outside the checkout → 1 fail: "D-146 (7): an
  --out file outside the checkout is written"; without the branch for `node_modules/` → 3 fail: the whole-run test,
  the pass-at-HEAD test and the earlier-file test, whose files lie in `node_modules/out/`. Each of the twelve tests
  passes alone (`node --test --test-name-pattern=<name>`, G2).
- After review round 3, the final test file against `HEAD`'s `fails-before.mjs` (in a copy in the session's
  scratchpad, with `HEAD`'s tool and the current `gate-env.mjs`, unchanged by this change): 12 tests, 5 pass, 7 fail,
  exactly the seven D-146 (7) tests, the two added after round 1 among them (review round 3, note 1).

## Deviations from the ticket

1. The ticket-rules case is a test of its own, beside the test of the files a criterion names, not a line of that
   test as `## Change` says (one test, one mechanism, T-29 (3); review round 1, F2).
2. The `--out` file must lie outside the checkout or below its `node_modules/` (review round 1, F1, and round 2, G1;
   `ticket.md` → Decisions 2 and 3); `## Change` did not name this refusal.

## Open points

1. A spawn error of the test run (`result.error` with status and signal `null`) reads as a failure at `HEAD`, so the
   tool would exit 0 without a run; with `--out` the output no longer passes through a buffer, so the one practical
   cause, `ENOBUFS` past 1 GiB, is gone there, and without `--out` it is unchanged (`## Out of scope`).
2. No test checks the order of stdout and stderr in the file: `node --test` itself forwards a test file's output with
   its stdout lines before its stderr lines (a probe in the session's scratchpad: `O-one`, `O-three`, `E-two`), so the
   order is the runner's; the one descriptor keeps whatever order the runner writes, as `gate.mjs` does. For the same
   reason the console's tail with `--out` can order its lines differently from the form without it (review round 1,
   F3).
3. A run ended by a signal to the tool itself leaves its temporary file beside the target; in
   `node_modules/.rebuild-review/` the gate's listing ignores it. That a throw inside the write leaves no temporary
   file rests on `writeAtomicWith`, tested by `test-gate.mjs` and `test-review-guard.mjs` (review round 1, F4).
4. `gate.mjs --out` replaces any path it is given, a tracked or local-only file included; it takes no test paths, so
   the mistake of F1 has no form there, and it is left as it is.
5. An `--out` that names a folder below `node_modules/` (the file name forgotten, `--out node_modules/.rebuild-review`)
   passes `replaceable`, and `rmSync` without `recursive` should throw `ERR_FS_EISDIR`: exit 1 with a stack, not the
   exit-2 refusal, and nothing is removed (review round 3, note 2, guessed; the rounds of fixes are spent, D-092).
