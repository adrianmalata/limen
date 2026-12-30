<!-- PL: Wynik R-278: każdy scope, który Limen uruchamia w tle (job, runner kryteriów, każde kryterium i reszta przez
`startInScope`), startuje z `CPUWeight=20`, a scope koordynatora zachowuje domyślne 100 systemd. To priorytet przy pełnym
obciążeniu, bez limitu CPU (T-43). Testy zmienione najpierw nie przechodziły bez zmiany w kodzie. Efekt na seacie zmierzy
krok 11.3 (M-16). Stan: zamknięty, recenzja PASS w rundzie 1. -->

# R-278 outcome

## What was done

1. `src/platform/linux.ts`: `startInScope` starts its scope with `--property=CPUWeight=20`, from the constant
   `BACKGROUND_CPU_WEIGHT`, whose comment says that it is a priority under contention and no budget (T-43, D-310).
   `scopeWords` takes the words of properties; `scopedCommand` gives none, so a coordinator's argv is unchanged.
   `src/platform/platform.ts`: the comments of both functions say which has the lower weight.
2. `test/test-project.ts`: the tests' systemd-run takes `--property=CPUWeight=<n>`, and its comment names the form and step
   11.3, which checks the real one.
3. Tests: `test/runtime/launcher.test.ts` expects the property on a job's scope, `test/job/criteria-runs.test.ts` on the
   runner's scope, on each Check's and on the gate's. The expressions of `test/cli/group.test.ts` and
   `test/cli/spawn.test.ts` follow. `test/seat/coordinator.test.ts` is unchanged.
4. `docs/jobs.md`, "The job's scope": two sentences on the weight, on when it acts, and on the `cpu` controller, without
   which it has no effect.

## Proof

- AC-1 `node --test test/runtime/launcher.test.ts test/seat/coordinator.test.ts test/platform/linux.test.ts` → exit 0 (96
  of 96)
- AC-2 `node --test test/job/criteria-runs.test.ts` → exit 0 (18 of 18)
- AC-3 `node --test test/cli/group.test.ts test/cli/spawn.test.ts` → exit 0 (266 of 266)
- AC-4 `npx tsc --noEmit` → exit 0
- AC-5 `npx biome check --error-on-warnings src test` → exit 0
- `node --test test/structure.test.ts test/doc-sections.test.ts test/doc-links.test.ts` → exit 0 (162 of 162)
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0

## The tests that failed before the change

With the changed tests and the tests' systemd-run over HEAD's `src/`, each for the missing property alone:

`node --test test/runtime/launcher.test.ts` → exit 1 (4 of 5 pass), "a spawned job's wrapper starts in its own systemd
user scope limen-job-<id>.scope, which its record names" (the unit's name and the paths shortened here):

```text
+ actual - expected
+     '--user --scope --quiet --collect --unit=limen-job-….scope -- …/bin/node …/bin/limen'
-     '--user --scope --quiet --collect --unit=limen-job-….scope --property=CPUWeight=20 -- …/bin/node …/bin/limen'
```

`node --test --test-name-pattern="limen criteria: a worker's done end runs each Check in ID order"
test/job/criteria-runs.test.ts` → exit 1 (0 of 1 pass); `weighted` holds the runner's scope, then the two Checks' and the
gate's:

```text
actual:   weighted: [ false, false, false, false ]
expected: weighted: [ true, true, true, true ]
```

`node --test --test-name-pattern="a job's end closes its Herdr tab from a systemd user scope of its own"
test/cli/spawn.test.ts` → exit 1 (0 of 1 pass): `The expression evaluated to a falsy value`. The changed expression of
`test/cli/group.test.ts` was not run over HEAD's `src/`.

## Deviations from the ticket

None. The full gate was not run by the implementer (D-161 (a)).

## Unmeasured

- `unmeasured`: the coordinator's CPU share while a job's tests run, M-16, at step 11.3, with `cpu.weight` of a job's scope
  (20) and of the coordinator's (100).

## Open points

1. The tests' systemd-run only logs the property. That the real one sets the weight rests on the ticket's probe on systemd
   249, which read the exit code, and on step 11.3.
2. The tests' systemd-run takes any value that starts with a digit; the tests of the argv hold the exact value.
3. The weight is asserted inside the scope test and the criteria-run test; no test's title names it.
4. `docs/jobs.md` holds the value 20 by hand; no test compares it with `BACKGROUND_CPU_WEIGHT`.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-278.fails` → exit 0:
the changed test files over HEAD's code fail in these tests alone (285 of 289 pass)

```text
✖ a job's end closes its Herdr tab from a systemd user scope of its own
✖ a second group runs two routes through draft, critique and final, and the coordinator hears it once, by its wake, and no other message of it
✖ a spawned job's wrapper starts in its own systemd user scope limen-job-<id>.scope, which its record names
✖ limen criteria: a worker's done end runs each Check in ID order, then the gate as AC-gate, at its tip in a worktree of its own, each in its own scope
```

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-278.gate` → exit 0: tests 4673, pass
4673; tool tests 882, pass 882.
