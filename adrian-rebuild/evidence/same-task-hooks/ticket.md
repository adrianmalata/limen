<!-- PL: Specyfikacja zmiany `Tools:` narzędzia same-task.mjs według D-196 (3) i D-285 (4), przed tagiem a1.0.0:
koordynator próby dostaje hooki pakietu `--limen` z jego własnego `coordinatorHooks()`, jak od narzędzia startu, a runner
przestaje ustawiać usunięte nazwy `LIMEN_PACKAGE` i `LIMEN_COORDINATOR`; pakiet bez tej funkcji (sprzed R-130) jest
odrzucany, zanim cokolwiek powstanie. Zmianę zrobiła sesja główna z testem, który padł przed nią. Stan: zrobione,
recenzja w `review.md`. -->

# The same-task runner starts its coordinator with the --limen package's hooks (D-196 (3))

## Problem

- D-196 (3) (2026-12-03): "a `Tools:` commit in D-105's form …: `same-task.mjs` (line 265 at a0.5.0) starts its
  coordinator with the hooks of its `--limen` checkout (`coordinatorHooks()`, as `bin/limen-group-fixture.mjs` does
  since R-130) and stops setting `LIMEN_PACKAGE`, with its test and a `rebuild-reviewer` review, while
  `role-context.mjs` stays as (1) has it." D-285 (4): "never made, is made before the tag in D-105's form".
- R-130 `outcome.md` → Open point 2: "unless the engine arguments after `--` name the hooks, its coordinator loads
  Limen's hooks only through that stub, which an old copy still reads straight from the environment; a project commit
  after step 5.4's drop gives that coordinator no Limen hook".
- At `3552ebad`, `coordinatorEnv` (`adrian-rebuild/tools/same-task.mjs:265`) sets `LIMEN_COORDINATOR: "1"` and
  `LIMEN_PACKAGE: limen`; both are `removed` names of `src/config.ts`, which Limen no longer reads. `coordinatorHooks()`
  (`src/runtime/coordinator-session.ts:83`) gives the absolute entries of the hooks a coordinator holds, from the package
  the module lies in, and the start tool passes each to Pi as `--extension` (`coordinatorArgv`).
- 9.1's same-task runs (M-05) start the coordinator of a1.0.0 through this runner.

## Change

1. `adrian-rebuild/tools/same-task.mjs`: before it creates `--out`, the runner imports the `--limen` package's
   `src/runtime/coordinator-session.ts` and calls its `coordinatorHooks()`; Pi gets each entry as `--extension <path>`
   after the engine arguments. A package with no such module or function is refused with exit 1, before any directory
   is made and before Pi starts. `coordinatorEnv` keeps the `bin` of the package first on `PATH` and drops the Herdr
   names, and sets neither `LIMEN_COORDINATOR` nor `LIMEN_PACKAGE`.
2. `adrian-rebuild/tools/test-same-task.mjs`: the fake package names two hook entries through its own
   `coordinatorHooks()`; the start test asserts the `--extension` words and the absence of both names; a new test
   refuses a package without the hooks.

## Out of scope

- `adrian-rebuild/tools/role-context.mjs`, which keeps `LIMEN_PACKAGE` for refs before R-127 (D-196 (1)).
- `adrian-rebuild/tools/fake-pi-rpc.mjs`, which still records both names, so the test can assert their absence.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0.
- AC-2: `git grep -n -E 'LIMEN_(PACKAGE|COORDINATOR): ' -- adrian-rebuild/tools/same-task.mjs` → exit 1 (no match).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/same-task.mjs adrian-rebuild/tools/test-same-task.mjs` → exit 0.
- AC-4 (judgment): the two new assertions failed before the change (`outcome.md`); the hooks come from the `--limen`
  package's own `coordinatorHooks()`, never from a list in the runner; a package without it is refused before anything
  is created; `role-context.mjs` is unchanged.

## Migration

None: a measurement tool of the rebuild.

## Risk

- A `--limen` package whose `coordinator-session.ts` fails to import ends the attempt as the runner's internal error
  (exit 5), before `--out` exists.

## Rollback

`git revert` of this `Tools:` commit.

## Decisions
