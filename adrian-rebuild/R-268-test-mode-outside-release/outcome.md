<!-- PL: Wynik R-268 (20.12, przy 6f365115, zamknięty): tryb testowy Limena działa tylko wtedy, gdy
`LIMEN_TEST_MODE` to 1 i folder pakietu Limena (dwa poziomy nad `src/config.ts`, po prawdziwej ścieżce) nie należy do
uid 0, więc wydanie roota ignoruje znacznik i każdy knob testowy. Jeden predykat w `src/config.ts` czytają `testKnob`
i `wrapperEnvironment`; brak folderu wyłącza tryb, a inny błąd odczytu leci dalej (T-01). Dwa nowe testy w
`test/config.test.ts` padają przed zmianą; `SECURITY.md` i `docs/jobs.md` podają warunek. Bramka zielona za drugim
razem (pierwsza padła na wyścigu testu A-121, D-287), recenzja PASS w rundzie 1. -->

# R-268 outcome

## What was done

1. **One predicate of test mode** (`src/config.ts`, Change 1 and 2). `testMode(environment, packageFolder)` holds when
   `environment.LIMEN_TEST_MODE` is `1` **and** `outsideRoot(packageFolder)`: the stat of the folder's real path
   (`statSync(realpathSync(folder))`) gives an owner that is not uid 0. Root's uid is the literal `ROOT_UID = 0`, never
   `rootOwnedUid()`. Limen's own package folder is `PACKAGE_FOLDER = fileURLToPath(new URL("..", import.meta.url))`,
   the folder two levels up from `src/config.ts`, never `packageRoot()`, `LIMEN_PACKAGE_ROOT` or any other variable.
   A folder that is not there answers no through `unlessMissing` (Decision 1); any other failure of the read is thrown
   on (deviation 1). The marker is tested first, so a process with no marker, such as every process of the release on
   the seat, never reads the folder. The answer is kept per folder path in `OUTSIDE_ROOT`, so each process reads each
   folder once.
2. **Every reader goes through it.** `testKnob(name, packageFolder = PACKAGE_FOLDER)` and
   `wrapperEnvironment(values, engine, spawner = process.env, packageFolder = PACKAGE_FOLDER)` ask `testMode`; no other
   code read `LIMEN_TEST_MODE` (`git grep -n "LIMEN_TEST_MODE\|testMode(" -- src seat bin hook`). So under a
   root-owned package a job's environment holds no knob, no marker and none of `NODE_OPTIONS`, `NODE_NO_WARNINGS`,
   `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_NOSYSTEM`, whose `JOB_PASSES` entries are `only: "test"`. The last parameter of
   each is the seam of Change 2: only a test gives it, and no variable reaches it (deviation 2).
3. **Tests** (`test/config.test.ts`, Change 3), written first:
   - "A-119: testKnob reads every knob in test mode under a package folder its own account owns, and none under one
     root owns or one that is missing": with every knob set and `LIMEN_TEST_MODE=1`, the repository's folder reads all
     31 knobs, `/` and a missing folder below the OS temporary folder read none.
   - "A-119: a spawner with LIMEN_TEST_MODE=1 gives a job every knob, the marker and the tests' Node and git names under
     a package folder its own account owns, and none under one root owns": the repository's folder carries all 36 such
     names into the wrapper's environment, `/` carries none.
4. **Docs** (Change 4). `SECURITY.md`, bullet **Root-owned code**: one sentence that Limen's test mode, in which the
   tests relax these checks of root's ownership and run Limen's clock from a file, holds only where Limen's package
   folder is not root's, so root's release ignores `LIMEN_TEST_MODE` and every test knob (`src/config.ts`).
   `docs/jobs.md`, bullet **Test mode**: the same condition, that root's release in `/opt/limen` therefore ignores the
   marker and every knob, and that the tests need a checkout that root does not own.
5. **Comments** (Change 5): `src/config.ts`'s header, the `carries` of `LIMEN_TEST_MODE`, the doc comments of
   `testMode`, `testKnob` and `wrapperEnvironment`, and `setTestKnob`'s (deviation 3). The header of
   `src/platform/root-owned.ts` stays: its sentence "each is read only in test mode" is still true.

## Proof

From the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/config.test.ts` → exit 0; tests 34, pass 34, fail 0.
- AC-2 `node --test test/platform/root-owned.test.ts test/runtime/wrapper.test.ts test/clock.test.ts
  test/integrations/github-doctor.test.ts` → exit 0; tests 113, pass 113, fail 0.
- AC-3 `node --test test/structure.test.ts` → exit 0; tests 134, pass 134, fail 0.
- AC-4 `git grep -n -F 'test mode' -- SECURITY.md` → exit 0 (`SECURITY.md:18`).
- AC-5 `npx tsc --noEmit` → exit 0.
- AC-6 `npx biome check --error-on-warnings src/config.ts test/config.test.ts` → exit 0 ("Checked 2 files").
- The links of the changed docs: `node --test test/doc-links.test.ts` → exit 0; tests 3, pass 3, fail 0.
- A load of `src/config.ts` through Node's own `require`, as the hook entries load Limen's code:
  `LIMEN_TEST_MODE=1 LIMEN_HOME=/x node --input-type=commonjs -e "…require('…/src/config.ts')…"` printed
  `/x undefined` for `testKnob('LIMEN_HOME')` and `testKnob('LIMEN_HOME', '/')`.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-268.gate` → exit 1,
  4642/4643, tools 873/873, the race of A-121 in `test/cli/spawn.test.ts` (D-287, `ticket.md` → Decision 2); once
  more, `--out node_modules/.rebuild-review/R-268.gate2` → exit 0, tests 4643, pass 4643; the tools' tests 873, pass 873.
- Review: PASS in round 1, three notes, none blocking (`review.md`).

## The test that failed before the change

`node --test --test-name-pattern="A-119" test/config.test.ts`, with the two new tests in `test/config.test.ts` and
`src/config.ts` as at the start commit `6f365115` (the run came before any edit of `src/config.ts`) → exit 1:

```text
✖ A-119: testKnob reads every knob in test mode under a package folder its own account owns, and none under one root owns or one that is missing (8.087039ms)
✖ A-119: a spawner with LIMEN_TEST_MODE=1 gives a job every knob, the marker and the tests' Node and git names under a package folder its own account owns, and none under one root owns (1.993026ms)
ℹ tests 2
ℹ suites 0
ℹ pass 0
ℹ fail 2

test at test/config.test.ts:338:1
✖ A-119: testKnob reads every knob in test mode under a package folder its own account owns, and none under one root owns or one that is missing (8.087039ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    [
      31,
  +   31,
  +   31
  -   0,
  -   0
    ]
```

The second test failed the same way: under `/` the wrapper's environment carried all 36 names, where it expects none.
Both fail for the reason of A-119: at the start commit test mode is the marker alone, so a package folder of root's
changes nothing.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-268.fails` → exit 0 at `6f365115` with this ticket's tests: tests 34, pass 32, fail 2,
both in `test/config.test.ts`: "A-119: testKnob reads every knob in test mode under a package folder its own account
owns, and none under one root owns or one that is missing" and "A-119: a spawner with LIMEN_TEST_MODE=1 gives a job
every knob, the marker and the tests' Node and git names under a package folder its own account owns, and none under
one root owns". The other 32 pass at the start commit.

## Deviations from the ticket

1. **A failed read of the package folder.** Change 1 and Decision 1 say that a stat that fails leaves test mode off.
   Here a folder that is not there (`ENOENT`, `ENOTDIR`, through `unlessMissing`) answers no, and any other failure of
   the read (`EACCES`, `EIO`) is thrown on, so the reader's command ends with it, of the environment's class. Neither
   turns test mode on, so the check fails closed (AC-7). The reason: T-01 allows an expected absence and no catch-all,
   the T-01 scan of `test/structure.test.ts` (AC-3) counts a handler that returns without a throw, and its list of
   exceptions is final (R-255). The read runs only when the marker is `1`, so on the seat, where no Limen process sets
   it, no command ever reads the folder; and a process that loaded `src/config.ts` from that folder has search access
   to it, so a failure other than a removed folder is not expected.
2. **The seam.** `testKnob` and `wrapperEnvironment` take Limen's package folder as an optional last parameter, whose
   default is the module's own; the predicate itself stays private. A parameter, like `wrapperEnvironment`'s existing
   `spawner`, is a seam that no variable reaches, and it lets the tests drive both readers, as Change 3 asks, rather
   than the predicate alone.
3. **`setTestKnob`'s doc comment.** It said that the function "turns test mode on"; with a package of root's that is no
   longer true, so it now says that the function sets the marker that turns test mode on where the package is not
   root's. Change 5 does not list this comment, but its first sentence covers every comment that states when test mode
   holds.

## Unmeasured

- The release on the seat: that `LIMEN_TEST_MODE=1` before a `limen` command of `/opt/limen` now changes nothing is
  proven here only by the tests on `/`. No M-NN of `plan.md` → `## Measurement` measures it; a seat check would be one
  command run as the agents' account, for example `LIMEN_TEST_MODE=1 LIMEN_ROOT_UID=1000 limen status`, whose
  behaviour must equal the same command without the two names.
- M-10 (the gate's run time): each test process now reads its package folder once, when it first reads a knob.
  `unmeasured` here; the main session re-records M-10 at the close.

## Open points

- A test fixture that runs Limen from a copy whose package folder root owns would lose test mode. `git grep` of
  `cp(`, `cpSync(` and `symlink(` in `test/` found none that copies `src/` (the copies are of `templates/` and of a
  project's tree); the full gate will show any other.
- The seat check of `## Unmeasured`: settled by the main session, no step of `## Deployment`. `seat/deploy.ts` deploys
  only into a release folder that it finds root's alone, and the tests prove the predicate on a real folder of root's
  (`/`), so the release's case is the tested one; a seat step would repeat it at Adrian's cost.
- Review note 1: the first A-119 test asserts the root-owned and the missing folder in one `deepEqual`; a split into
  two assertions would name the branch that broke. With it, the comment on `OUTSIDE_ROOT` (`src/config.ts`) could say
  why the answer is kept (the folder's owner does not change while a process runs), the reviewer's answer to T-30.
  Work after a1.0.0 (D-285 (8)).
