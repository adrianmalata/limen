<!-- PL: Wynik R-151 (3.12, przy `e2eb753`; recenzja PASS w rundzie 1, bramka 2589/2589): Limen ustawia `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`
w `JOB_SETS` i `COORDINATOR_SETS` (`src/config.ts`), więc Claude Code w jobie i w koordynatorze nie zapisuje notatek
modelu w `~/.claude/projects/<folder>/memory/` konta agentów i nie ładuje ich do następnej sesji. Blok `coordinator`
w `seat-check.mjs` sprawdza w 5.20 tę zmienną w procesach obu zakresów, a nowa linia 5.3, że żaden plik pamięci nie
zmienił się po najnowszym starcie koordynatora; dokumentacja środowiska joba i koordynatora wymienia nową nazwę. Nowe
testy padały przed zmianą (`fails-before.mjs`, exit 0); testy zakresu, `tsc`, Biome, `check.mjs` i pełna bramka sesji
głównej przechodzą. -->

# R-151 outcome

## Done

1. Change 1: `src/config.ts`.
   - `JOB_SETS` gets `CLAUDE_CODE_DISABLE_AUTO_MEMORY` with the value "1", after `DISABLE_UPDATES`. Its `carries`
     text: Claude Code keeps no notes of a model in the account's `~/.claude/projects/<folder>/memory/` and loads none
     into the next session of the job's worktree, which `limen continue` reuses; such a note is an instruction outside
     the owner files and the published copy (D-208). A comment says why the environment is the place: Claude Code's
     settings key would reach a job only from the project's own settings, an owner file (A-095).
   - `COORDINATOR_SETS` gets the same name and value, with the coordinator's `carries` text. Its comment: the
     coordinator's bridge loads no settings source (A-096), so the settings key never reaches it.
   - `wrapperEnvironment` and `coordinatorEnvironment` already apply every entry of the two lists over the spawner's or
     the shell's value, so no function changed. `engineEnvironment` keeps the name, since it removes only transport and
     `HERDR_*` names.
2. Change 2: tests first.
   - `test/config.test.ts`:
     - `limenSets` and `COORDINATOR_VALUES` hold the new name, so the existing A-004 and D-179 tests of the whole
       environment and "the coordinator's PATH, agent folder and bridge isolation are Limen's values, whatever the shell
       holds" assert it too.
     - New "D-208: a job's wrapper and engine hold CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 on either route, in and out of
       test mode, whatever its spawner holds". The spawner holds no value, `0`, or an empty value in test mode. A job's
       role reaches its environment only through its route's isolation (`JobEngine.bridgeIsolated`), so the two route
       kinds stand for every role.
     - New "D-208: the coordinator's environment holds CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 whatever its shell holds"
       (no value, `0`, empty).
   - `test/seat/coordinator.test.ts`:
     - The whole-environment test of the start tool's `systemd-run` holds the new name.
     - New "D-208: the coordinator's Pi runs with CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 from a shell that holds 0".
   - `test/s1-spawn.test.ts`: `LIMEN_NAMES` holds the new name. The test spawns a real job through the CLI with the fake
     engine, so the name is shown to reach a job's engine process.
3. Change 3: `adrian-rebuild/tools/seat-check.mjs`, block `coordinator`.
   - 5.20: `processChecks` runs its check once per name of `CLAUDE_CODE_SWITCHES` (`DISABLE_UPDATES`,
     `CLAUDE_CODE_DISABLE_AUTO_MEMORY`) for each scope. The new lines are "every process of a coordinator's scope has
     CLAUDE_CODE_DISABLE_AUTO_MEMORY=1" and "every process of a running job's scope has
     CLAUDE_CODE_DISABLE_AUTO_MEMORY=1", each after its `DISABLE_UPDATES` line.
   - 5.3: `memoryCheck`, after the 5.3 hook checks, adds the line "no memory file of the agents' Claude Code changed
     since the newest coordinator start".
     - `newestStart` takes the newest `startedAt` of the projects' registrations. A registration whose `startedAt`
       does not parse fails the line and names its file. No registration at all fails the line too.
     - The check lists `~/.claude/projects/` of the agents' account through `entriesOf`. For each folder or link there,
       `filesBelow` walks `<entry>/memory/` and every folder below it. Each entry that is no folder is a file, a link
       included, and is taken by its own modification time.
     - A FAIL names each file with its time and the start, e.g. `<path> changed at <time>, after <start>`.
     - A link on the way to a memory folder fails the line by `entriesOf`'s rule (review round 2, F12 of the tool), so
       no note is passed over.
   - The Polish summary names R-151's lines.
   - `adrian-rebuild/tools/test-seat-check.mjs`:
     - The fake seat's coordinator and job processes hold `CLAUDE_CODE_SWITCHES`.
     - The two `DISABLE_UPDATES` cases now drop that name alone. Two new cases drop the new name: the coordinator's Pi
       with no value, and the job's Claude Code process 5102 with `0`.
     - Four cases fail the 5.3 line: a `MEMORY.md` written a minute after the start; a file in a folder below
       `memory/`; a link in place of alpha's memory folder; a link `-srv-gamma` in `~/.claude/projects/` to a folder
       that holds `memory/MEMORY.md`.
     - Five tests check the 5.3 line alone:
       - a file written before the newest start passes;
       - a file between two starts passes, since the newest counts;
       - a file after the newest start fails, with the exact FAIL text;
       - a `startedAt` that is no time fails, naming the registration;
       - no registration fails, never passes.
     - The Polish summary names them.
4. Change 4: docs.
   - `docs/jobs.md` → A job's environment, "Set by Limen in every job": the new name, what it stops and why the
     environment is the place.
   - `docs/seat/README.md` (the start tool's environment) and `docs/setup.md` (the coordinator's engine): the new name
     beside `DISABLE_UPDATES=1`. `docs/seat/agent-setup.md` names neither environment.

## Proof

Each command was run from the repository root on the final tree.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/config.test.ts` | 0 | 26 / 26 |
| AC-2 `node --test test/seat/coordinator.test.ts` | 0 | 37 / 37 |
| AC-3 `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 292 / 292 |
| `node --test test/s1-spawn.test.ts` | 0 | 18 / 18 |
| `node --test test/runtime/job-setup.test.ts test/bin/limen-group-fixture.test.ts test/platform/systemd-units.test.ts test/project/seat.test.ts` (the other tests that import `src/config.ts`) | 0 | 24 / 24 |
| `node --test test/structure.test.ts test/boundary.test.ts` (the scans) | 0 | 125 / 125 |
| AC-4 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-151.fails` | 0 | 81 at `HEAD`, 69 pass, 12 fail |
| AC-6 `npx biome check --error-on-warnings .` | 0 | 394 files |
| AC-6 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx tsc --noEmit` | 0 | — |
| AC-7 `git grep -n -e 'CLAUDE_CODE_DISABLE_AUTO_MEMORY' -- src/config.ts` | 0 | lines 431 and 526 |
| AC-7 at `HEAD`: `git grep -n -e 'CLAUDE_CODE_DISABLE_AUTO_MEMORY' HEAD -- src/config.ts` | 1 | — |

The main session's runs (D-161 (a)), on the final tree:

| Command | Exit | Tests |
|---|---|---|
| AC-4 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-151.fails` | 0 | 81 at `HEAD`, 69 pass, 12 fail |
| AC-5 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-151.gate` | 0 | 2589 / 2589 (535.4 s) |

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-151.fails` → exit 0. It put the
changed test files `test/config.test.ts`, `test/s1-spawn.test.ts` and `test/seat/coordinator.test.ts` onto `HEAD`
`e2eb753`, whose `src/config.ts` equals `cabafe9`'s, and ran them: tests 81, pass 69, fail 12. It ends
`fails-before: test/config.test.ts, test/s1-spawn.test.ts, test/seat/coordinator.test.ts fail at HEAD (exit 1)` and
`fails-before: exit 0`. Each of the 12 fails because the name is missing:

- `test/config.test.ts`: the five A-004 whole-environment tests, the D-179 coordinator test and "the coordinator's
  PATH, agent folder and bridge isolation are Limen's values, whatever the shell holds" (each without
  `CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1'`), and the two new D-208 tests;
- `test/s1-spawn.test.ts`: "A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine with
  only the list's names and Limen's, …";
- `test/seat/coordinator.test.ts`: the whole-environment test and the new D-208 test.

```
✖ D-208: the coordinator's Pi runs with CLAUDE_CODE_DISABLE_AUTO_MEMORY=1 from a shell that holds 0
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

  undefined !== '1'
✖ the coordinator's environment holds the allow-list's names of the shell and Limen's values, and no other name, LIMEN_ name or test knob
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    {
      CLAUDE_BRIDGE_ISOLATED: '1',
  -   CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
      COLORTERM: 'truecolor',
```

The tool tests are not under `test/`, so `fails-before.mjs` does not take them. They were run with the new tests and
the unchanged `seat-check.mjs`:

1. `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1: tests 291, pass 281, fail 10.
   - The five new 5.3 tests failed.
   - Cases 106 and 108 (the new 5.20 lines) and cases 109–111 (the 5.3 line) failed: the old tool prints no such line.
2. The link case `-srv-gamma` (case 112) came after a first version of `memoryCheck` that skipped every entry of
   `~/.claude/projects/` that was no folder. `node --test --test-name-pattern='5\.3 no memory file'
   adrian-rebuild/tools/test-seat-check.mjs` → tests 4, pass 3, fail 1 (case 112). The check now walks a link too.

## Deviations from the ticket

- `docs/setup.md` is not named in Change 4. It lists the coordinator's environment with `DISABLE_UPDATES=1`, so it
  gets the new name too.
- The 5.3 line also fails, and never passes, when no coordinator is registered, when a registration's `startedAt` is no
  time, and when a link stands in place of a folder of `~/.claude/projects/` or of a memory folder (z. 1). The ticket
  names only the modification time.
- New names not in Change 3: `CLAUDE_CODE_SWITCHES`, `memoryCheck`, `newestStart` and `filesBelow` in `seat-check.mjs`;
  `CLAUDE_CODE_SWITCHES`, `MEMORY_CHECK`, `ALPHA_MEMORY`, `memoryLine` and `registeredAt` in `test-seat-check.mjs`.
- `CLAUDE_CODE_ENVIRONMENT` in `seat-check.mjs`, the environment of the check's `claude --version` run as the agents'
  account, stays without the new name. It starts no session and its `HOME` is `/nonexistent`, so it can write no
  memory. Its READ_ONLY entry and the F5 tests stay unchanged.

## Unmeasured

- That Claude Code under the bridge honours `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` is a fact of Claude Code, which no
  vendored source here holds (D-209 (2)). The seat shows it after a0.5.3's deployment, in block `coordinator`: 5.20's
  two new lines and 5.3's memory line. No metric of `plan.md` → `## Measurement` covers it. The only metric this
  change touches is M-10, the gate's run time: 3 new tests under `test/` and 11 in `test-seat-check.mjs`.

## Open points

1. Out of scope, from the ticket: Claude Code's built-in plugin `cc-plugin-agents-md@builtin` reads `AGENTS.md` as
   project instructions when no `CLAUDE.md` is present. Whether it runs under the bridge's settings, and so doubles
   Limen's context message for a project with `AGENTS.md` alone, is for R-144's contract test and the seat.
2. The 5.3 line counts from the newest registration's start, as the ticket says. A coordinator that was not restarted
   at the deployment, and wrote a note before the newest start, passes this line. 5.20's coordinator line names such a
   process, since its environment lacks the name.
3. The memory folders already on the seat are left alone (Out of scope). The 5.3 line passes them, because they were
   written before the coordinators' start of a0.5.3, until the seat step of `plan.md` → `## Deployment` moves them into
   root's snapshot.
4. Review round 1's note 1: inside a memory folder, `filesBelow` (`adrian-rebuild/tools/seat-check.mjs`) takes a link
   by its own time and does not follow it, so a link to a folder made before the start would hide notes written later
   through it, while a link at the memory folder itself fails the line. Claude Code makes no such link; failing on any
   link below `memory/` is for the next change of that check.
