<!-- PL: Specyfikacja zmiany narzędzia fails-before.mjs według D-146 (7), w kształcie ticket.md dla recenzji
rebuild-reviewer; bez numeru R-NNN, bo dotyczy narzędzi przebudowy, jak D-105 i D-130. `fails-before.mjs --out <plik>`
zapisuje cały przebieg testów na kopii HEAD (stdout i stderr w kolejności), werdykt narzędzia i kod wyjścia atomowo do
pliku, żeby przy kilku padających testach dało się nazwać każdy, a nie tylko ostatni z 40 linii ogona. Stan: napisany
29.11 przez sesję główną `limen-rebuild-47`; po rundzie 1 recenzji plik `--out` musi leżeć poza checkoutem albo być
ignorowany przez git (F1), a po rundzie 2 w checkoucie tylko pod `node_modules/` (G1); przebieg recenzji w
review.md, wynik w outcome.md. -->

# fails-before writes its whole run to a file with `--out` (D-146 (7))

## Problem

`adrian-rebuild/tools/fails-before.mjs` prints only the last 40 lines of the test run at `HEAD`
(`adrian-rebuild/tools/fails-before.mjs:82`), so with several failing tests its output names only the last one and the
end of the one before it: R-111 `outcome.md` → Open point 8 (four failing tests in `test/hook/wake.test.ts`, review
round 1, finding 4), and R-111 had to copy the full run into `## Fails before` by hand. No allowed command saves the
run otherwise (no redirection, D-016). `evidence/gate-5.4-placement.md` → question 7.

Relied on (quoted):
- D-146 (7): "a `Tools:` commit: `fails-before.mjs --out <file>` writes the whole run, as `gate.mjs` does by D-130, in
  D-105's form".
- D-130: "`gate.mjs` gains `--out <file>`: the whole output of `npm run check` and the gate's own lines, written
  atomically (D-018), with its exit code unchanged; built by the main session with its test and reviewed by
  `rebuild-reviewer` (a `Tools:` commit, as D-105 (1))".
- D-018: "the tools of `tools/` that wrote their result through `>` take `--out <file>` and write it atomically"
  (`adrian-rebuild/tools/atomic-write.mjs`: `writeAtomicWith`, `takeOut`).
- D-105 (2): `check.mjs` requires every file that a criterion's test run names to exist
  (`adrian-rebuild/tools/ticket-rules.mjs`: `FILE_LISTS` holds `node <path>fails-before.mjs`, and `namedFiles` takes
  each word that does not start with `-` as a file).
- Protocol step 4 (`## Agents`): "For a change of mechanism it also runs `node adrian-rebuild/tools/fails-before.mjs`,
  which must exit 0 (the new and changed tests fail at HEAD), and puts its output into the draft `outcome.md` under
  `## Fails before`."
- `.claude/settings.local.json` allows `Bash(node adrian-rebuild/tools/fails-before.mjs *)`, which matches the form
  with `--out`, so no allow-list entry is needed.
- T-01: an error never vanishes; T-25 (1): one rule has one definition; T-29 (3): one test, one mechanism.

## Change

- `adrian-rebuild/tools/fails-before.mjs`: `--out <file>` (read by `takeOut`). With it, the test run at `HEAD` writes
  its stdout and stderr into the temporary file of `<file>` (one descriptor, so their order is kept), the tool appends
  its verdict line (`… fail at HEAD (exit N)` or `… pass at HEAD, so they do not show the change`) and a last line
  `fails-before: exit <code>`, and the file appears whole by the rename (`writeAtomicWith`). The console output is the
  same as without `--out` (the verdict and the run's last 40 lines), followed by `fails-before: exit <code>; the whole
  run is in <file>`; the exit code is the same as without `--out`. An earlier run's file at `<file>` is removed first,
  so a run that ends before its rename (no test file, a copy of `HEAD` that cannot be made) leaves none. `--out`
  without a file, or any other argument that starts with `-`, refuses before the copy is made with exit 2 and the
  usage, as `gate.mjs` refuses another argument (and not through `takeOut`'s uncaught error, `evidence/gate-out/`
  `outcome.md` → Open point 3). Without `--out` the tool runs as today.
- `adrian-rebuild/tools/test-fails-before.mjs`: five tests: with `--out` the file holds every failing test's message
  of a run longer than the 40-line tail (which the console's tail lacks), the verdict and the exit line, with exit 0
  kept; with `--out` a test that passes at `HEAD` gives the verdict and `fails-before: exit 1` in the file and exit 1;
  `--out` without a file and an unknown option each exit 2 with the usage and run no test; an earlier run's file is
  gone when the run ends before its own file is written.
- `adrian-rebuild/tools/ticket-rules.mjs`: `namedFiles` skips `--out` and the word after it, so a criterion that runs
  `fails-before.mjs --out <file> <test>` names only its tests (D-105 (2)); `adrian-rebuild/tools/test-ticket-rules.mjs`
  gains that case in the test of the files a criterion names.
- `plan.md` → `## Agents` → protocol step 4 runs `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-NNN.fails` and copies the file into `## Fails before`; `## Commands` → the row of the
  main session names the form with `--out` (D-146 (7)).

## Out of scope

- `.claude/agents/rebuild-implementer.md` and `.claude/agents/rebuild-reviewer.md`: they name the tool and where its
  output goes, not its options; the sessions do not write `.claude/**`.
- A spawn error of the test run (`result.error`, status and signal `null`), which the tool reads as a failure at
  `HEAD`: a separate point, recorded in `outcome.md` → Open points.
- `gate.mjs`, `gate-env.mjs` and the copy of `HEAD` itself.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-fails-before.mjs` → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-ticket-rules.mjs` → exit 0.
- AC-3: the new tests fail with the `fails-before.mjs` and `ticket-rules.mjs` of `HEAD` (run by the main session on a
  copy of `HEAD` with the new test files, recorded in `outcome.md`).
- AC-4: `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): the file holds everything the run printed, in order, the verdict and the exit line; the exit code
  with `--out` equals the one without; a run that ends before its file is written leaves no file and no temporary
  file; without `--out` the tool's behaviour is unchanged.

## Migration

None: no file format changes. Without `--out` only an argument that starts with `-` changes: it now refuses with exit
2 instead of being copied as a path, which ended the run with `ENOENT`.

## Risk

- A run cut by a signal leaves the temporary file in the target's folder (no rename); the next run is unaffected, and
  in `node_modules/.rebuild-review/` it is ignored by the gate's listing.

## Rollback

`git revert` of this `Tools:` commit; nothing on disk changes.

## Decisions

1. 2026-11-29 D-146 (7) (Adrian: "zgodnie z rekomendacjami", gate 5.4, Q-108 option 1, question 7 (a)).
2. 2026-11-29 review round 1 (`review.md`, FAIL with one blocking finding), fixed by the main session, each new test
   failing under a mutation of the changed `fails-before.mjs`:
   - F1 (blocking): a test path written after `--out` by mistake (`--out test/x.test.ts`) was removed, and the run of
     the changed tests was renamed onto it, so an untracked test was lost. The `--out` file must lie outside the
     checkout or among its ignored files (`git check-ignore`; a tracked file is never ignored), else the tool refuses
     with exit 2 and the usage before it removes or runs anything. This protects every file of the working tree, not
     only the test paths the reviewer named. Two tests: a tracked file and an untracked test path each refuse and stay
     intact, and nothing runs; a file outside the checkout is written. The fixture ignores `out/`.
   - F2 (note): the ticket-rules case is a test of its own beside the test of the files a criterion names (T-29 (3)),
     not a line in it: `outcome.md` → Deviations.
   - F3 (note): with `--out` the console's tail is read from the file, in the order the run wrote it; without it,
     stdout then stderr: `outcome.md` → Done and Open points say so.
   - F4 (note): the earlier-file test's check for a temporary file could not fail (the run ends before the write), so
     it is removed; the cleanup rests on `writeAtomicWith`, tested by `test-gate.mjs` and `test-review-guard.mjs`.
3. 2026-11-29 review round 2 (`review.md`, PASS with two notes), the last round of fixes, by the main session:
   - G1: an ignored file may exist only on this laptop (`adrian-rebuild/input/**`, `.claude/settings.local.json`), so
     F1's rule still let `--out` replace it. Inside the checkout the `--out` file must lie below `node_modules/`, where
     the protocol puts it; outside the checkout any path is written. The `git check-ignore` call is gone. The refusal
     test adds an ignored `local/keep.txt`, and the fixture's `--out` files move to `node_modules/out/`.
   - G2: the test of a file outside the checkout writes its own failing test file instead of using the first `--out`
     test's, so each new test passes run alone (`--test-name-pattern`).
