<!-- PL: Wynik R-139 (3.12, przy `39c4877`, `limen-rebuild-69`): czytnik wywołania powłoki nie bierze już here-stringu
`<<<` za heredoc, więc pętla w następnej linii po `limen status <<<EOF` dostaje limit 120 s, a `crontab` po
here-stringu jest odrzucany. Strażnik timerów odrzuca `batch` obok `crontab` i `at` oraz `systemd-run` z każdą opcją
zaczynającą się od `--on-` i z `--timer-property`, także w cudzysłowie (Decision 6); `atq`, `atrm`, `echo batch`
i `mvn --batch-mode` przechodzą. Siedem nowych testów pada przy `HEAD` (`fails-before.mjs` exit 0), bramka sesji
głównej 2495/2495, recenzja `PASS` w rundzie 1. -->

# R-139 outcome

## Done

1. `src/job/session-commands.ts` (Change 1): `HEREDOC` starts with the lookbehind `(?<!<)`, so it matches no `<<`
   that a `<` stands right before. In `<<<word` the first `<<` was never a match (a `<` is no word start), and the last
   two `<` are no longer one, so a here-string's word stays on its line and the next line is read as commands. A
   heredoc elsewhere on the same line still runs to its terminator. The comment above the pattern says so (R-139).
   Nothing else in the reader changed (quotes, separators, comments, `PREFIX`, `RUNS_LIMEN`).
2. `src/runtime/mistake-guard.ts` (Change 2): `SCHEDULERS` is `crontab`, `at` and `batch`. `ON_CALENDAR` is replaced
   by `TIMER_OPTION = /^--(?:on-|timer-property(?:=|$))/`: any word that starts `--on-`, and `--timer-property` alone
   or with its value after `=` (Decisions 1, 2). `makesTimer` tests the runner's words against it. Under Decision 6,
   added after the first hand-back, `makesTimer` takes the quotes around each word off before the option test, as it
   does for the program word. It uses one local function, `unquoted`, for both, so `systemd-run --user
   "--on-active=30" make` and `systemd-run --user '--on-calendar=daily' make` are refused too. The comments of
   `SCHEDULERS` (with Decision 4: `atq` and `atrm` pass), `TIMER_RUNNER`, `TIMER_OPTION` (it is tested on a word
   without its quotes), `timerRefusal` and `makesTimer` (with Decision 6) say what is refused. The refusal text did not change. The file still names the runner only once, on
   `TIMER_RUNNER`'s line, as the A-083 scan (`test/structure.test.ts`) requires. The module's header comment ("a timer,
   a crontab entry or an `at` job") already covers `batch`, so it did not change.
3. `docs/setup.md` (Hooks, line 212; Change 3): the refused calls are now "`crontab`, `at` or `batch`, or `systemd-run`
   with a timer option (`--on-…` or `--timer-property`)". `docs/seat/README.md` (line 94): the hook "already refuses
   a Bash call that makes one ([Hooks](../setup.md#hooks))". The list is no longer repeated there (A-085, Decision 5).
4. Tests (Change 4):
   - `test/job/session-commands.test.ts`: two new tests. The first holds the two here-string cases: `limen status
     <<<EOF` + loop, and `cat <<<word` + `limen land f1`. The second holds `cat <<<x && cat <<EOF` + `sleep 300` +
     `EOF` → `cat <<<x`, `cat`.
   - `test/runtime/mistake-guard.test.ts`: six new tests:
     - D-153: the loop after a here-string → 120.
     - D-153: `limen status <<<word` keeps none. This is a guard and passes at `HEAD`.
     - T-42: `batch` and `echo make | batch`.
     - T-42: `systemd-run --user <option> make` for each of the ticket's nine options.
     - T-42: a timer option in double or single quotes, `"--on-active=30"` and `'--on-calendar=daily'` (Decision 6).
     - T-42: `cat <<<x` + `crontab -l`.

     The existing passing test now also holds `atrm 3`, `echo batch` and `mvn -B --batch-mode verify`, and its name
     says "crontab, at, batch or a timer option" (Deviation 1).

## Proof

All commands were run from the repository root on the final tree, at `HEAD` `39c4877`. Under D-161 (a), the
implementer ran the tests of its scope, `npx tsc --noEmit`, `check.mjs` and Biome. The gate (AC-4) is the main
session's run.

- `node --test test/job/session-commands.test.ts test/runtime/mistake-guard.test.ts` (AC-1): exit 0; tests 29, pass 29,
  fail 0 (28 of 28 before Decision 6's test).
- `node --test test/hook/communication.test.ts test/hook/wake.test.ts test/job/statistics.test.ts` (AC-2): exit 0;
  tests 133, pass 133, fail 0, cancelled 0, skipped 0, before and after Decision 6's change. These three files hold the
  reader's other users and the two hooks.
- `node --test test/structure.test.ts test/templates.test.ts` (the A-083 scan that reads the guard's file, the T-30
  comment scan, and the other importer of `mistake-guard.ts`), after Decision 6's change: exit 0; tests 89, pass 89,
  fail 0. The literal name of the runner still stands once in `mistake-guard.ts`. An earlier run, before the final
  comment edits, also included `test/project/owner-files.test.ts` (it lists `docs/setup.md`) and exited 0 with 95 of
  95.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-139.fails` (AC-3): exit 0. See
  `## Fails before`.
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-139.gate` (AC-4), the main session's run
  after Decision 6: exit 0; tests 2495, pass 2495, fail 0; 565.7 s (`duration_ms 565729`), with `tsc --noEmit` and
  `biome check --error-on-warnings .` inside it.
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings .` (AC-5): exit 0 (385 files). `npx biome check --error-on-warnings
  adrian-rebuild`: exit 0 (38 files).
- `node adrian-rebuild/tools/check.mjs` (AC-5): exit 0 ("0 errors").
- `git grep -n -e 'timer-property' -- docs/setup.md` (AC-6): exit 0 (line 212).
- `git grep -n -e 'on-calendar' -- docs/seat/README.md` (AC-7): exit 1.
- AC-8 (judgment), for the reviewer:
  - A here-string now ends on its line. The heredoc pattern changed only by the lookbehind, so `<<EOF` and `<<-'EOF'`
    still run to their terminator (the existing D-153 heredoc case and the new `cat <<<x && cat <<EOF` case).
  - The runner is refused with every `--on-…` option and with `--timer-property`, in quotes or not. `batch` is refused
    as `at` is.
  - A word inside another command's argument still passes (`echo batch`, `echo at noon`,
    `git commit -m "run at 5; crontab later"`). So does a longer word (`--batch-mode`, `atq`, `atrm`).
  - The guard's module still imports only `../job/session-commands.ts`, which imports nothing, and neither names
    `process` nor `globalThis` (the existing import test, unchanged and passing).

## Fails before

The main session's run on the final tree, after Decision 6:
`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-139.fails` → exit 0:

```
fails-before: test/job/session-commands.test.ts, test/runtime/mistake-guard.test.ts fail at HEAD (exit 1)
```

From the file: `ℹ tests 29`, `ℹ pass 22`, `ℹ fail 7`. The seven failing tests, each on its assertion (both files load
at `HEAD`):

```
✖ simpleCommands reads a here-string as no heredoc: its word stays on its line, and the next line is commands
    actual: [ [ 'limen status <' ], [ 'cat <' ] ],
    expected: [ [ 'limen status <<<EOF', 'while true', 'do sleep 20', 'done' ], [ 'cat <<<word', 'limen land f1' ] ],
✖ simpleCommands reads a heredoc after a here-string on the same line up to its terminator, its body no command
    actual: [ 'cat <', 'cat <<EOF' ],
    expected: [ 'cat <<<x', 'cat' ],
✖ D-153: a limen call with a here-string and a loop on its next line runs at most 120 s
    actual: undefined,
    expected: 120,
✖ T-42: batch is refused as at is, alone and at the end of a pipe
    actual: [],
    expected: [ 'batch', 'echo make | batch' ],
✖ T-42: systemd-run is refused with each of its timer options, any that starts --on- and --timer-property
    actual: [],
    expected: [ 'systemd-run --user --on-active=30 make', … 'systemd-run --user --timer-property=AccuracySec=1s make' ],
✖ T-42: systemd-run is refused with a timer option in double or single quotes
    actual: [],
    expected: [ 'systemd-run --user "--on-active=30" make', "systemd-run --user '--on-calendar=daily' make" ],
✖ T-42: crontab on the line after a here-string is refused
    actual: [],
    expected: [ 'cat <<<x\ncrontab -l' ],
```

The implementer's own run before Decision 6 gave tests 28, pass 22, fail 6, the six other tests above. The guards pass
at `HEAD`, as the ticket expects: `limen status <<<word` keeps none, and `atrm 3`, `echo batch` and
`mvn -B --batch-mode verify` pass.

At `HEAD`, Decision 6's test fails for `"--on-active=30"` on two counts (the option was not refused, and its quotes were
not taken off) and for `'--on-calendar=daily'` on the quotes alone (review round 1, note 2). That it checks the
unquoting itself the implementer showed on the working tree:

- It was run before the fix was written. It failed again with the fix reverted in `makesTimer` (the program word
  unquoted, the other words read as written). The command was `node --test --test-name-pattern='in double or single
  quotes' test/runtime/mistake-guard.test.ts` → exit 1; tests 1, pass 0, fail 1:

  ```
  ✖ T-42: systemd-run is refused with a timer option in double or single quotes
      actual: [],
      expected: [ 'systemd-run --user "--on-active=30" make', "systemd-run --user '--on-calendar=daily' make" ],
  ```

- With the fix restored (byte-identical to the saved copy, `cmp`), the same command exits 0 (1 of 1).

## Deviations from the ticket

1. The ticket lists the passing cases "besides today's list". They join the existing passing test of
   `test/runtime/mistake-guard.test.ts`, not a new test. That test's name changes from "crontab, at or --on-calendar"
   to "crontab, at, batch or a timer option", and its comment cites Decision 4 for `atq` and `atrm`.
2. The ticket's refused and passing cases are spread over separate tests, one mechanism each (T-29 (3)): the reader's
   here-string, the reader's heredoc after a here-string, D-153's bound, the guard's bound for a one-line here-string,
   `batch`, the runner's options, a quoted option (Decision 6), and `crontab` after a here-string.
3. The name `TIMER_OPTION` and the lookbehind `(?<!<)` are the implementer's choices. The ticket says only "the option
   pattern" and "matches no `<<` that a `<` stands right before".
4. `test/hook/communication.test.ts` did not change. T-42's Check names the three calls, so that test still holds
   them. The wider set is tested on the pure function, and the hook calls it unchanged
   (`hook/communication.ts:219`).

## Unmeasured

- `unmeasured`: the wider refusal and the 120 s bound after a here-string, in a real Pi session on the seat. In the
  tests the hooks run on the fake engine (Migration), and no M-NN of `plan.md` → `## Measurement` covers the timer
  guard or the bound itself. M-05 counts the coordinator's `sleep` calls (T-34), which this change does not affect.
  Seat steps 5.19 (`crontab -e`) and 5.21 (a `sleep 20` loop) already exercise the same two hook paths with other
  calls. The ticket adds no seat step.

## Open points

1. `makesTimer` tests every word of the runner's simple command, including the words of the command it runs. So
   `systemd-run --user --scope grep --on-x f` is refused. This was already true of `--on-calendar`, and it fails closed
   (R-047 Decision 4). Decision 6 keeps it as it is.
2. With this ticket, R-121 Open point 3 and R-060 Open point 2 are closed in code. The first hand-back's Open point 1
   (a quoted option) is closed by Decision 6 (see `## Done`, item 2).
