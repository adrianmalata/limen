<!-- PL: Specyfikacja naprawy narzędzia pomiaru kontekstu ról (`tools/role-context.mjs`) dla refów od R-127,
w kształcie ticket.md dla recenzji rebuild-reviewer (forma D-105); bez numeru R-NNN, bo dotyczy narzędzi przebudowy.
Od R-127 `limen init` wymaga instalacji silnika roota, a od R-133 prompty czytają kopię opublikowaną, więc fiksturę
takiego refa robi `plant` z jego własnego `test/plant.ts`. Stan: napisany 3.12 przez sesję główną `limen-rebuild-68`
przy zamknięciu etapu 5 (D-160 (2)); recenzja w review.md, wynik w outcome.md. -->

# The context-size tool measures a ref from R-127 on

## Problem

`plan.md` → `## Stages` → Closing a stage, step 2, quoted: "records M-10 (the gate's run time) and, from stage 4 on,
M-01 (fixed context per role) in `evidence/`; from stage 5 on, it also runs every seat tool that the stage's checks or
measurements run [...] against that commit on the fake engine and records the runs in `evidence/` (D-160 (2))". The
close of stage 5 runs `node adrian-rebuild/tools/context-size.mjs` at `0d2fbe4`, and it fails.

Facts at `0d2fbe4`:
1. `node adrian-rebuild/tools/context-size.mjs 0d2fbe4 --out <file>` → exit 1: the fixture's `limen init`
   (`adrian-rebuild/tools/role-context.mjs`, `fixture`) ends with "Pi's CLI file
   /opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js is missing; every job runs on Pi
   1.5.1 (@earendil-works/pi-coding-agent) from root's install" and `{"class":"environment","code":"MISSING_TOOL"}`.
   Since R-127 (`fc781ea`) `limen init` checks Pi as the CLI file of root's install (`src/platform/requirements.ts:117-120`),
   never a `pi` on PATH, so the fixture's stub `pi` no longer counts; the install's root is
   `src/platform/engine-install.ts:41`, in test mode the knob `LIMEN_ENGINE_DIR` (`:90-92`).
2. Since R-133 every prompt reader finds the project's text through `promptRoot` (`src/project/published-copy.ts:126-134`),
   which throws `NO_PUBLISHED_COPY` (exit 4) while the project has no published copy; the copies' folder is the knob
   `LIMEN_COPY_ROOT` in test mode (`:61-63`). The fixture writes no copy, so with fact 1 fixed alone the measurement
   would still fail.
3. The ref's own test plant (`test/plant.ts:643`, `plant`) makes exactly that fixture: an install root of the engine in
   place of root's (`engineInstallRoot`, `:539`), the tests' fakes on PATH, a real `limen init`, a commit, and the
   published copy (`republish`, `:591`), with the knobs `LIMEN_ENGINE_DIR`, `LIMEN_ROOT_UID`, `LIMEN_ROOT_TOP` and
   `LIMEN_COPY_ROOT` in its environment (`:690-696`). The tool extracts only `bin`, `src`, `hook`, `templates` and
   `package.json`, so the plant is not there.
4. `node --test adrian-rebuild/tools/test-context-size.mjs` at `0d2fbe4` → 4 of 5 fail (each with `MISSING_TOOL`); the
   a0.3.0 test passes.
5. With `--project`, the tool copies a real project's guidance files (`AGENTS.md`, `.agents/limen`, ...) over the
   fixture; from R-133 on the prompts read the copy, not the checkout, so the copied files reach the measured messages
   only once the copy is published again.

Rules: z. 31 (the measurement before and after needs a working tool), z. 1 (no false success: a measurement that
leaves the project's files out reports a smaller message), T-25 (1), D-160 (2).

## Change

1. `adrian-rebuild/tools/role-context.mjs`:
   - `extract` also takes `test`, for the ref's own plant;
   - for a ref with `src/platform/engine-install.ts` (from R-127 on), the fixture is `plantFixture`: the ref's
     `plant()`, the project's files copied over it, the copy published again with the ref's `republish` when a project
     is given, and the probe job; the in-process reads run with the plant's environment without `PATH` and
     `NODE_OPTIONS`, which only its child processes use; the plant's `cleanup` runs after the measurement;
   - an older ref keeps today's fixture, split into `copyProject`, `probeJob` and `fixture`, with the same
     environment as before;
   - the Polish summary follows.
2. `adrian-rebuild/tools/test-context-size.mjs`: the scratch repository holds `test` too; a new test that with
   `--project` a project's `AGENTS.md` makes the worker's message larger by at least its size; the Polish summary
   follows.

## Out of scope

- The same-task runner (`tools/same-task.mjs`): no check or measurement of stage 5 runs it (M-05 is measured at 9.1);
  the stage that runs it checks it on the fake engine (D-160 (2)).
- The seat checks of `## Deployment` → After stage 5 as scripts per block (D-160 (3)): separate work of the close.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0, 6 of 6 (the a0.3.0 test runs where the local
  tag exists).
- AC-2 (judgment): the test file fails on the tool of `0d2fbe4` (4 of 5), and the new `--project` test fails when the
  fixture does not publish the copy again (the main session ran both; `outcome.md` → Fails before).
- AC-3: `node adrian-rebuild/tools/context-size.mjs 0d2fbe4 --out <file>` → exit 0, with a row per role of the ref's
  templates and each context message's size equal to its reference file of `test/runtime/context-message/`.
- AC-4: `npx biome check --error-on-warnings adrian-rebuild/tools/` → exit 0.
- AC-5: `node adrian-rebuild/tools/check.mjs` → exit 0.

## Migration

None.

## Risk

- The ref's plant is test code and may change its signature; a ref whose `plant` needs other arguments fails the tool
  loudly, which the next close finds, as now.
- `plant()`'s cleanup ends every process that carries the plant's `LIMEN_HOME`; the measurement starts none, so it ends
  none of the machine's.

## Rollback

`git revert` of the `Tools:` commit that holds this folder.

## Decisions

- 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-68`): the fixture of a new ref is the ref's
  own plant rather than a copy of its layout in the tool, so the next change of the install or the copy is followed by
  the code the gate already tests; an older ref keeps its fixture, so the measurements of `a0.3.0`–`a0.4.1` do not
  change.
