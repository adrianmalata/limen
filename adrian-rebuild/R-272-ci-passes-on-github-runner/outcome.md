<!-- PL: Wynik R-272 (20.12, przy 3cc6c4a6, zamknięty na laptopie): workflow CI ma krok po `actions/setup-node`,
który odbiera grupie i innym prawo zapisu do folderu zainstalowanego Node, znalezionego z prawdziwej ścieżki `node`;
trzy asercje `EISDIR` przyjmują komunikat Node 24 i Node 26 i nic innego; doctor GitHuba czyta plik sudo przez
`checkRead` i nazywa `EACCES` w linii FIX, zamiast kończyć się `SYSTEM_FAILED`. Testy doctora i workflow padają
przed zmianą, bramka sesji głównej zielona, recenzja PASS w rundzie 1; zielony przebieg na runnerze GitHuba jest
`unmeasured` tutaj i rozstrzyga ruch `main`. -->

# R-272 outcome

## What was done

1. **Cause 1, the runner's Node** (`.github/workflows/check.yml`, Change 1): a step named "Make the installed Node
   writable by its owner alone" stands after `actions/setup-node@v4` and before `npm ci` and `npm run check`. It finds
   the `bin` folder from the real path of the `node` on PATH (`readlink -f "$(command -v node)"`), stops when that
   folder is not named `bin` (`test … = bin`, so it never reaches a folder outside a Node install), and runs
   `chmod -R go-w` on the folder above it, the Node that `setup-node` installed. It uses no `sudo`, so it changes
   only files the runner's account owns. A comment names A-025 and A-123. No check in `src/` changed.
2. **The workflow's tests** (`test/structure.test.ts`, Change 1), written first:
   - `workflowSteps(workflow)` splits `jobs.check.steps` into one YAML mapping per step, which R-269's `yamlKey`
     reads; `stepIndex(steps, key, holds)` finds a step by a key's value.
   - "A-123: the CI workflow makes the installed Node writable by its owner alone after setup-node and before npm run
     check": the step of that name stands after the `actions/setup-node@` step and before `run: npm run check`.
   - "A-123: the CI workflow's Node step takes the write right of group and others from the folder of the Node that
     node's real path names, and from nothing outside it": the step's `run` block, read from the workflow, runs in
     `bash -e` on a fixture where `path/node` links to `cache/node/24/x64/bin/node` and every entry is mode 777;
     after it, `x64` and everything below it is 755, and `cache/node/24`, a file beside `x64`, `path` and the link stay
     777 (deviation 2).
3. **Cause 2, the three assertions** (Change 2):
   - `test/outcome.test.ts:325`: the pattern is `read(?: '\S+\/herdr\/tab')?\n$`, so the path is matched when Node
     gives it and not required when it does not; the comment above says why.
   - `test/seat/owner-channel.test.ts` (the run's and the install's tests of a registry they cannot read): the
     expected line holds Node 24's words, `FOLDER_READ`; `inNode24Words(text, path)` replaces only the exact
     `` `${FOLDER_READ} '${path}'` `` of Node 26 with `FOLDER_READ`, so a line with another path, another call or
     other text is still unequal.
4. **Cause 3, the doctor** (`src/integrations/github-doctor.ts`, Change 3): the sudo policy file is read with
   `checkRead(() => info(policy))`. A missing file stays an absence (`unlessMissing` inside `info`) with the setup's
   FIX line; a read that fails in the environment puts `cannot read <path>: <Node's words>` on that check's FIX line,
   as the settings check does, and the doctor goes on, so the run ends `GITHUB_DOCTOR_FAILED`, not `SYSTEM_FAILED`.
   A seat with no sudo policy path (`seat.sudoers` undefined) still gives the setup's FIX line.
5. **The doctor's test** (`test/integrations/github-doctor.test.ts`), written first: "the sudo policy line names the
   read's EACCES of a file below a folder the doctor's account cannot search, and the checks after it still report".
   On `doctorSeat`'s healthy seat, it takes the report of a passing run, sets `etc/sudoers.d` to 0600 (no search),
   and asserts that the second report equals the first except that the sudo line is
   `FIX root-owned narrow sudo policy file — cannot read <path>: EACCES: permission denied, stat '<path>'`. The folder
   gets 0755 back in the test's teardown, before the project's removal. As root it skips. `SEAT_SUDOERS` is now
   exported from `test/doctor-seat.ts`, and `SUDO_ROW` names the label that `UNIT_ROWS` already held.

## Proof

From the repository root, on Node 26.13.1 (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/integrations/github-doctor.test.ts test/cli/github.test.ts` → exit 0; tests 131, pass 131,
  fail 0 (130 before, plus the new one).
- AC-2 `node --test test/outcome.test.ts test/seat/owner-channel.test.ts` → exit 0; tests 124, pass 124, fail 0.
- AC-3 `node --test test/structure.test.ts` → exit 0; tests 140, pass 140, fail 0 (138 before, plus the 2 new ones).
- AC-4 `npx tsc --noEmit` → exit 0.
- AC-5 `npx biome check --error-on-warnings src test` → exit 0 ("Checked 444 files"); `npx biome check
  --error-on-warnings .` → exit 0 ("Checked 531 files").
- `node adrian-rebuild/tools/check.mjs` → exit 0.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- Cause 2's forms, outside the tree (a scratch script, not committed): the new pattern of `test/outcome.test.ts` and
  `inNode24Words` with its expected line accept Node 24's words (no path) and Node 26's (the path), and reject
  another path, another call (`open`) and trailing or unquoted text.

## The tests that failed before the change

Both runs came before any edit of the file they test, with `src/` and `.github/` as at the start commit `3cc6c4a6`.

`node --test --test-name-pattern="the sudo policy line names the read's EACCES" test/integrations/github-doctor.test.ts`
→ exit 1; tests 1, pass 0, fail 1:

```text
✖ the sudo policy line names the read's EACCES of a file below a folder the doctor's account cannot search, and the checks after it still report (1140.788987ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    Comparison {
  +   code: 'EACCES'
  -   code: 'GITHUB_DOCTOR_FAILED'
    }
  ...
    actual: Error: EACCES: permission denied, stat '/tmp/lim-project-wyww5O/seat/etc/sudoers.d/limen-github'
        at async stat (node:internal/fs/promises:1908:18)
        at async checkPollerService (file:///home/…/src/integrations/github-doctor.ts:395:33)
        at async githubDoctor (file:///home/…/src/integrations/github-doctor.ts:251:2)
```

It fails for A-123's cause 3: the doctor ends on the stat's EACCES instead of a FIX line.

`node --test --test-name-pattern="A-123|A-120" test/structure.test.ts` → exit 1; tests 5, pass 3, fail 2:

```text
✖ A-123: the CI workflow makes the installed Node writable by its owner alone after setup-node and before npm run check (2.33806ms)
  AssertionError [ERR_ASSERTION]: steps 1, -1, 3
  + actual - expected

    [
      true,
  +   false,
      true,
  -   true
    ]

✖ A-123: the CI workflow's Node step takes the write right of group and others from the folder of the Node that node's real path names, and from nothing outside it (13.828219ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    {
      'cache/node': '777',
      'cache/node/24': '777',
      'cache/node/24/notes': '777',
  +   'cache/node/24/x64': '777',
  +   'cache/node/24/x64/bin': '777',
  +   'cache/node/24/x64/bin/node': '777',
  -   'cache/node/24/x64': '755',
  -   'cache/node/24/x64/bin': '755',
  -   'cache/node/24/x64/bin/node': '755',
      'path/node': '777',
      cache: '777',
      path: '777'
    }
```

Both fail for A-123's cause 1: at the start commit no step stands between the setup and the check, so the Node keeps
mode 777. The three A-120 tests pass in that run, the changed one included (deviation 1).

The three assertions of cause 2 pass on this laptop's Node 26 before and after the change; no Node 24 is here (see
`unmeasured`).

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-272.fails` → exit 0 at `3cc6c4a6`: tests 290, pass 287, fail 3, in the four new and
changed test files copied over HEAD. The three that fail are the new ones:

- "the sudo policy line names the read's EACCES of a file below a folder the doctor's account cannot search, and the
  checks after it still report" (`test/integrations/github-doctor.test.ts`);
- "A-123: the CI workflow makes the installed Node writable by its owner alone after setup-node and before npm run
  check" (`test/structure.test.ts`);
- "A-123: the CI workflow's Node step takes the write right of group and others from the folder of the Node that
  node's real path names, and from nothing outside it" (`test/structure.test.ts`).

The three widened `EISDIR` assertions and the changed A-120 test pass at HEAD on Node 26, as they should: they accept
what they accepted before, and Node 24's form is `unmeasured` here. The main session's gate at the change:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-272.gate` → exit 0, tests 4654, pass 4654;
tools 874, pass 874 (1578 s); no test file's process lived over 25 minutes (A-122).

## Deviations from the ticket

1. The existing test "A-120: the CI workflow's job runs npm ci and then npm run check, a script of package.json"
   compares the `npm ` commands of the `run:` steps with `["npm ci", "npm run check"]`, not every `run:` line: the new
   step's `run: |` block adds a `run:` line that is no npm command. What it checks (CI's npm commands are `npm ci`,
   then the gate's one command) is unchanged.
2. The ticket asks for one structure test (the step's place). A second test runs the step's own script on a fixture,
   the proof for AC-6's "changes only the mode of the installed Node" and for the Risk's "found from node's real
   path, not a fixed one".

## Unmeasured

- The green run of the check on GitHub's runner for R-272's commit (D-290: before `main` moves): `unmeasured` here,
  since it runs after the commit and the push. No M-NN of `plan.md` → `## Measurement` names a CI run's result; M-10
  (the gate's run time) is the nearest, as R-269 marked its first run.
- The three assertions on Node 24: `unmeasured` here, no M-NN; only Node 26.13.1 is on the laptop, and installing
  another Node is outside this run's rules. The forms were checked on both messages outside the tree (`## Proof`).
- The step on the runner: `unmeasured` here, no M-NN. If a part of the installed Node is owned by another account
  than the runner's, `chmod` fails, the step stops, and the run fails at it, visibly (the ticket's Risk: a second
  failure of the same step goes to Adrian, z. 1).

## Open points

- The first run hid most tests behind `ENGINE_UNSAFE` (505 of 527 entries), so a further difference of Node 24 or of
  the runner can only show in the next run.
- `CONTRIBUTING.md:11` says CI "runs `npm ci` and the same command"; that stays true with the new step, so it is
  unchanged (no doc is in `## Change`).
