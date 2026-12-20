<!-- PL: Wynik zmiany `Tools:` narzędzia same-task.mjs (D-196 (3), 20.12, przy 3552ebad): runner importuje
`coordinatorHooks()` pakietu `--limen` i przekazuje Pi każdy hook jako `--extension`, nie ustawia już usuniętych nazw
`LIMEN_PACKAGE` i `LIMEN_COORDINATOR`, a pakiet bez tej funkcji odrzuca z kodem 1 przed utworzeniem `--out`. Dwa nowe
testy padły przed zmianą (76 z 78), po niej 78 z 78. Stan: zrobione. -->

# Outcome: the same-task runner starts its coordinator with the --limen package's hooks

## What was done

1. `adrian-rebuild/tools/same-task.mjs`: `coordinatorHooks(limen)` imports `<limen>/src/runtime/coordinator-session.ts`
   by its file URL and returns its `coordinatorHooks()`; a missing module or function throws the runner's `Refusal`
   ("--limen … names no coordinator hooks …; measure a Limen from R-130 on"), exit 1. `attemptOnce` asks it right after
   `checkRun` and before `mkdirSync(checked.out)`, and `startPi` gets
   `[...options.engineArgs, ...hooks.flatMap((hook) => ["--extension", hook])]`. `coordinatorEnv` sets only `PATH`
   (the package's `bin` first) and drops the Herdr names. The Polish summary names the change.
2. `adrian-rebuild/tools/test-same-task.mjs`: `fakeLimen` writes `src/runtime/coordinator-session.ts` with a
   `coordinatorHooks()` that names `hook/entry/wake-entry.ts` and `hook/entry/handoff-entry.ts` of the fake package,
   unless `hooks: false`; `attempt` returns them. The start test asserts `argv.slice(6)` equals the `--extension` words
   of those entries and that `LIMEN_COORDINATOR` and `LIMEN_PACKAGE` are absent; the new test "D-196 (3): a --limen
   package with no coordinator hooks is refused with exit 1, starts no Pi and leaves no output".

## Proof

- Before the change of `same-task.mjs`, with the tests changed: `node --test adrian-rebuild/tools/test-same-task.mjs`
  → exit 1; tests 78, pass 76, fail 2: the refusal test ran a full attempt (`same-task: finished, 1 touchpoints`, exit 0
  where 1 is expected), and the start test found no `--extension` words (`[]` against the two entries).
- After: the same command → exit 0; tests 78, pass 78, fail 0.
- AC-2 `git grep -n -E 'LIMEN_(PACKAGE|COORDINATOR): ' -- adrian-rebuild/tools/same-task.mjs` → exit 1.
- AC-3 `npx biome check --error-on-warnings adrian-rebuild/tools/same-task.mjs adrian-rebuild/tools/test-same-task.mjs`
  → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- `role-context.mjs` is unchanged (`git diff --stat` names only the two files).

## Unmeasured

- The runner against the real `/opt/limen` of a1.0.0 on the seat, 9.1's first same-task attempt (M-05).
