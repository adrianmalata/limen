<!-- PL: Specyfikacja zmiany narzędzia `tools/fails-before.mjs` (forma D-105, bez numeru R-NNN): w bramce R-171 test
narzędzia „a copy that cannot be made is removed…” padł raz, bo w prywatnym folderze została kopia `fails-before-…`;
osobno ten plik testów przeszedł 10 razy na 10. Zmiana: polecenia gita w kopii idą bez automatycznej konserwacji i gc,
a usuwanie kopii ponawia się przy błędach przejściowych; test pada przed zmianą. Stan: napisany 7.12 przez
`limen-rebuild-87`; recenzja w review.md, wynik w outcome.md. -->

# fails-before.mjs leaves no copy behind under load

## Problem

On 2026-12-07 at about 06:05 the main session's gate of R-171 (`node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-171.gate`) passed the product's tests (3165/3165) and failed one test of the rebuild's
tools, 796 of 797: `adrian-rebuild/tools/test-fails-before.mjs`, "R-018 open point 3: a copy that cannot be made is
removed, so the private folder keeps no leftover", with `actual: [ 'fails-before-qBUSw0' ]`, `expected: []`. R-171
changes nothing under `adrian-rebuild/tools/`; the test passed in every earlier gate of the day (R-169, R-172 twice,
R-175, R-173: 781 or 797 of 781 or 797). Not rerun for a green result (z. 17, D-029); by D-133's method the file alone
ran 10 times on R-171's tree: 10 of 10 pass (13 of 13 tests each). So the leftover comes with the gate's load.

Facts at `9ce59e73`:
1. `adrian-rebuild/tools/fails-before.mjs`: `work = mkdtempSync(join(env.TMPDIR, "fails-before-"))`; `fillWithHead`
   extracts `git archive HEAD` into it, then runs `git init`, `git add -A` and `git ... commit` in it (with
   `GIT_CONFIG_GLOBAL=/dev/null` and `GIT_CONFIG_NOSYSTEM=1`), then copies the changed test paths; the `finally` runs
   `rmSync(work, { recursive: true, force: true })`.
2. `git commit` runs Git's automatic maintenance after it (`maintenance.auto`, default true; git-maintenance(1),
   "--auto"), and recent Git runs it detached, in the background, after the command returns (git-maintenance(1),
   "--detach"; the laptop's git is 2.56.1); `gc.auto` sets when `git gc --auto` packs. A background process that writes
   in `work/.git` while `rmSync` walks it makes the removal meet a folder that is not empty.
3. `rmSync` with `recursive` and no `maxRetries` throws at once on `EBUSY`, `EMFILE`, `ENFILE`, `ENOTEMPTY` or `EPERM`
   (Node's `fs.rmSync`, "maxRetries" defaults to 0), so a removal under load stops with the copy left, and the throw
   replaces the tool's own outcome.
4. Which of facts 2 and 3 made `fails-before-qBUSw0` is not shown: the test's fixture folder was removed by its
   `after` hook, the leftover with it.

Rules: z. 17 (a test that failed once without a change of its code is a finding, not a rerun), z. 1, D-105 (a `Tools:`
change with its test and a review), D-133 (the method of a load-dependent failure).

## Change

1. `adrian-rebuild/tools/test-fails-before.mjs`, written first, failing at `9ce59e73`: a test that runs the tool with
   a `git` shim first on `PATH` which records its arguments and runs the real git, and asserts that every git call the
   tool makes inside its copy (`init`, `add`, `commit`) carries `-c maintenance.auto=false` and `-c gc.auto=0`, so no
   background process of Git outlives the call in the copy.
2. `adrian-rebuild/tools/fails-before.mjs`: the git calls in the copy carry those two settings (beside `IDENTITY`, as
   one constant with a comment that says why: a detached maintenance would write in the copy while the tool removes
   it); the copy's removal is `rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })`, with a
   comment that says why (a removal under the gate's load meets transient errors, fact 3). The Polish summary says so.

## Out of scope

- The rest of `gate.mjs` and the product's tests.
- The leftover folders of earlier runs in the laptop's `~/.cache/limen-rebuild-gate/`: none of them is in a test's way
  (each test uses its own cache folder).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-fails-before.mjs` → exit 0.
- AC-2: the new test over the tool of `9ce59e73` fails (by the tool's method by hand, recorded in `outcome.md` →
  `## Fails before`).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/fails-before.mjs
  adrian-rebuild/tools/test-fails-before.mjs` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment): the tool's outcome and its files are as before for every case its tests cover.

## Migration

None.

## Risk

- The guessed cause may not be the one (fact 4): the retry of the removal covers fact 3 either way; a second failure
  of this test in a gate is a finding again, and its leftover is kept for reading by a run with `TMPDIR` named.

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183 and D-186, as D-225 settled R-160's failure; technical, the
  rebuild's own tool): the failure is recorded here and fixed at both guessed causes before R-171's gate runs again,
  since a gate is rerun only for new code (D-221 (1)); R-171 waits for this change, its own change untouched.
