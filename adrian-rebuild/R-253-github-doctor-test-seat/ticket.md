<!-- PL: Ticket R-253 (etap 9, z D-277): `limen github doctor` dostaje seat, który test może zbudować (wartość czytana
tylko w trybie testowym), a jego sprawdzenia „właścicielem jest uid 0” pytają o właściciela roota seata, jak w R-228.
Dzięki temu doktor ma test sukcesu przez CLI i lista `WITHOUT_SUCCESS_TEST` spada do zera. Ticket pokazuje, że żadne
pokrętło nie sięga przebiegu doktora na seacie, bo zmiana dotyka tego, co czyta sprawdzenie bezpieczeństwa. Stan:
napisany 17.12 przy `2732ad41`, `ready`. -->

# R-253 `github doctor` runs on a seat a test can build, and has its success test
Vision: V-9

## Problem

- D-277, quoted from `plan.md`: "`limen github doctor` cannot exit 0 on any test fixture without a change of `src/`: the
  CLI runs the doctor on its default seat (`src/commands/github-read.ts` → `githubDoctor(repoRoot(cwd), out)`;
  `src/integrations/github-doctor.ts`: `/opt/limen`, `/usr/local/bin/limen`, `/usr/local/bin/herdr`,
  `/etc/systemd/system/limen-github.service` and `/etc/sudoers.d/limen-github`, the last two owned by uid 0, and a
  poller's uid distinct from the worker's that owns the poller's files), which a test's own account cannot build."
  (2): "the doctor's seat comes from a value a test can build, read only in test mode, its uid-0 checks ask for the
  seat's root owner, and the doctor's success test through the CLI brings the list to zero; its `ticket.md` shows that
  no knob of it reaches the seat's doctor run, as the change touches what a security check reads."
- R-247 Decision 3 (a): "`WITHOUT_SUCCESS_TEST` keeps `github doctor` alone with that reason"; D-076: the list may
  only shrink. T-28: every registry command has a success test through the CLI.
- At `2732ad41`:
  - `githubDoctor(root, out, seat = seatDefaults())` (`src/integrations/github-doctor.ts`); `seatDefaults` holds the
    fixed paths `release`, `herdr`, `cli`, `service`, `alternateNode` and `sudoers`, and already reads `registry`
    through `testKnob("LIMEN_HOME")` and `key`, `settings` and `state` through their own modules.
  - The service and sudoers checks ask `service.uid === 0` and `sudoers.uid === 0`; the rest of the doctor's root
    checks go through R-228's walk, whose owner is `rootOwnedUid()` (`src/platform/root-owned.ts`): `ROOT_UID`, or in
    test mode the knob `LIMEN_ROOT_UID`, with `LIMEN_ROOT_TOP` for the walk's top.
  - The worker's uid is `process.getuid()` (`workerUid` in `githubDoctor`); the poller's comes from its account
    (`POLLER`), and the doctor requires the two to differ and the poller's files to be the poller's.
  - `test/registry.test.ts`: `WITHOUT_SUCCESS_TEST = ["github doctor"]`.
  - The precedent for a test's own account in place of root: `settingsOwner()` (`src/integrations/github-settings.ts`),
    the tests' own uid when the settings knob is set.
- Why no knob reaches the seat's run (`src/config.ts`): `testKnob` gives every knob of kind `test` only in a process
  whose `LIMEN_TEST_MODE` is 1; "outside it every knob is undefined, so on the seat a spawner's environment that holds
  one changes nothing, and a job's environment carries the knobs only from a spawner in test mode
  (`wrapperEnvironment`); the coordinator's environment carries none, even from a shell in test mode
  (`coordinatorEnvironment`)". The seat sets no `LIMEN_TEST_MODE`. A job that sets it in its own shell changes only
  its own doctor's report, which is G2's accepted risk of a job's deliberate tampering on the agents' account
  (`audit.md` → Gate 2 §2, G2), as for R-228's `LIMEN_ROOT_UID`.

## Change

1. **The doctor's seat in test mode.** The fixed paths of `seatDefaults` come, in test mode only, from one test knob
   registered in `src/config.ts` (kind `test`, read through `testKnob`), for example a folder below which the seat's
   paths are laid out; outside test mode `seatDefaults` gives exactly today's paths.
2. **The seat's root owner.** The service's and the sudoers file's owner checks ask for `rootOwnedUid()` in place of
   the literal 0.
3. **The worker and the poller.** The check that the poller's uid differs from the worker's can pass on a fixture the
   test's own account builds, in test mode only, through a knob of kind `test` (or the one knob of Change 1), never
   through a value the seat's run reads.
4. **The success test.** `limen github doctor` exits 0 through the CLI (the plant) on a seat fixture built under the
   test's folder, with the stubs of R-247 Decision 1 (`id`, `systemctl`, a live registered coordinator in the fake
   Herdr pane), and `WITHOUT_SUCCESS_TEST` becomes empty.
5. **No knob on the seat.** A test runs the doctor with every knob of Changes 1 and 3 set but no test mode and shows
   that it reads the default seat's paths and uid 0's ownership (the defaults' FIX lines on the test machine), and the
   knobs' entries in `src/config.ts` say what each carries.
6. `docs/commands.md` or the doctor's docs change only if a generated part lists the knobs.

## Out of scope

- The doctor's checks themselves (what each asks of the seat), apart from the owner of Change 2.
- `ownedText` of `src/integrations/github-settings.ts` (R-250 `outcome.md` → Open point 7).

## Acceptance

- AC-1: `node --test test/registry.test.ts` → exit 0.
- AC-2: `node --test test/cli/github.test.ts test/integrations/github-doctor.test.ts` → exit 0.
- AC-3: `node --test test/config.test.ts test/platform/root-owned.test.ts test/structure.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): every new knob is of kind `test` and read only through `testKnob`; outside test mode the doctor
  reads exactly today's seat and owner; Change 5's test fails if a knob is read without test mode.

## Migration

None: no on-disk format changes, and the seat's doctor run is unchanged.

## Risk

- A knob read outside `testKnob` would let an environment change what a security check reads; Change 5's test and
  AC-6 guard it.

## Rollback

`git revert $(git log --format=%H --grep='^R-253:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, the main session, protocol step 4, D-220 (4)) The main session's gate
   (`node_modules/.rebuild-review/R-253.gate`) → exit 1: `npm run check` passed (4567 of 4567), and the tools' tests
   failed 5 of 872, every test of `adrian-rebuild/tools/test-context-size.mjs` that measures a ref ("for a ref with the
   context message module, the report gives each role's context message …" and four more), each with
   `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/limen-size-…/pkg/seat/units.ts' imported from
   …/pkg/test/plant.ts`: `context-size.mjs` copies a ref's `src`, `hook`, `bin`, `templates`, `test`, `picture`,
   `docs/seat`, `.pi`, `.omp` and `.agents` (`AREAS`), no `seat/`, and this change's `doctorSeat` made
   `test/plant.ts` import `githubUnitFiles` of `seat/units.ts`. The fix: `test/plant.ts` imports nothing of `seat/`;
   the doctor's seat builder (`doctorSeat`, with its imports of `seat/units.ts` and of the GitHub constants) moves to
   its own helper in `test/` that the two test files using it import (T-29 (e)), so the plant every test loads stays
   as it was; `adrian-rebuild/tools/` does not change. Check: `node --test adrian-rebuild/tools/test-context-size.mjs`
   → exit 0, with the criteria of `## Acceptance`.
