<!-- PL: Wynik R-048 (noc 1.12, przy `6f1dd7d`, szkic implementera po poprawkach F1–F3 z rundy 1 recenzji): joby
startują Pi z `--offline`, bez `--approve` i `--auto-approve`; każda trasa `pi-claude` uruchamia bridge izolowany,
a jedna wartość `runsBridgeIsolated` decyduje o `CLAUDE_BRIDGE_ISOLATED=1` w środowisku joba i o części `AGENTS.md`
w jego wiadomości kontekstowej. Środowisko joba ma własny `TMPDIR` (`<folder joba>/tmp`, 0700, robiony przez launcher)
i `PI_CODING_AGENT_DIR` z folderem agenta joba (`/opt/limen-engine/pi-agent`, stała adaptera platformy), a spawn,
continue i group start odmawiają kodem 4 (`JOB_AGENT_FOLDER`), zanim cokolwiek zapiszą, gdy folder albo jego
`claude-bridge.json` (od F1: właściciel i tryb pliku) jest niebezpieczny. F2 dodał test odmowy `group start`, F3
zawinął komentarze ponad 120 kolumn. Testy zakresu, `tsc`, `check.mjs` i Biome przechodzą; bramka sesji głównej po
poprawkach: 1671/1671, `fails-before.mjs` exit 0 (17 testów pada przy `HEAD`). -->

# R-048 outcome

## Done

1. `src/runtime/engine.ts` (Change 1): `EngineProfile` and `ENGINES.pi` lose `projectTrust` and `toolYolo`; `argvFor`
   starts with `--mode json --offline --no-extensions --session-dir <job>/session`, with no `--approve` and no
   `--auto-approve`, and a comment that gives E-3 and E-4 as the reason. `BRIDGE_ISOLATED` is gone and
   `runsBridgeIsolated(route)` is `route.bridged`. `preflightEngine` ends with the job agent folder's check (item 3).
2. `src/config.ts` (Change 2): `TMPDIR` leaves `JOB_PASSES` (the comment at `:323` goes with it; the allow-list's doc
   comment says that a job's `TMPDIR` is its own). `JOB_SETS` values take the job (`JobFacts`: the job folder and the
   new exported `JobEngine`, the job agent folder and whether the route runs the bridge isolated), and an `undefined`
   value leaves the name out, whatever the spawner holds. New entries: `TMPDIR` = `jobTemporaryFolder(jobDir)`
   (`<jobDir>/tmp`, a new exported function), `PI_CODING_AGENT_DIR` = the job agent folder, and
   `CLAUDE_BRIDGE_ISOLATED` = `1` exactly when the job's route runs the bridge isolated. `wrapperEnvironment` takes the
   `JobEngine` as its new second parameter. Two test knobs join the registry: `LIMEN_JOB_AGENT_DIR` and
   `LIMEN_JOB_AGENT_UID`.
3. `src/platform/job-agent-folder.ts` (new, Change 3; F1 of Decision 4): the constant `/opt/limen-engine/pi-agent`
   (Decision 1), `jobAgentFolder()` (the constant, or in test mode the knob `LIMEN_JOB_AGENT_DIR`), and
   `checkJobAgentFolder()`, which throws `JOB_AGENT_FOLDER` (class `environment`, exit 4, `next` null) when the folder
   is missing, is no folder, is not owned by root (in test mode by the knob `LIMEN_JOB_AGENT_UID`'s uid), is writable
   by its group or by others (mode `& 0o022`), or holds no regular file `claude-bridge.json`, and, since F1, when that
   file is not owned by the same required owner or is writable by its group or by others. One function,
   `writerProblem`, gives the owner and mode problem of the folder and of the file. The file is read through a link,
   as the bridge reads it, so a link's target must pass. The message names the folder, the problem (for the file
   `holds claude-bridge.json, which is owned by uid …, not by root` or `holds claude-bridge.json, which is writable by
   its group or by others (mode …)`), and that root's seat script makes the folder and the file, both owned by root
   and writable by no one else (step 5.3, R-049). It only reads (`statSync` with `throwIfNoEntry: false`, so a missing
   path is the one expected absence and any other error propagates, T-01). `preflightEngine` calls it, so spawn and
   continue refuse in their validate, before any write (Decision 2: no fallback to `~/.pi/agent`).
4. `src/runtime/launcher.ts` (Changes 1 and 2): `launchWrapper` builds the job's route from the `LIMEN_PROVIDER` and
   `LIMEN_MODEL` it passes to the wrapper (the values the wrapper reads to load the bridge), gives `wrapperEnvironment`
   `{ agentFolder: jobAgentFolder(), bridgeIsolated: runsBridgeIsolated(route) }`, and makes `<jobDir>/tmp` with mode
   0700 (`mkdir` with `recursive` and mode, then `chmod`, since the umask filters the mode) before it logs the dropped
   names and starts the wrapper's scope. The wrapper is unchanged: `engineEnvironment` keeps every name that is no
   wrapper transport, so the engine and `--prepare` get `TMPDIR`, `PI_CODING_AGENT_DIR` and `CLAUDE_BRIDGE_ISOLATED`.
5. Change 4 (R-110 Decision 21, ticket Decision 3): no recorded isolation; a test pins that a bridged parent and its
   bridged continuation build the same parts (item 8).
6. `adrian-rebuild/tools/role-context.mjs` (Change 5): a job's message is built with the ref's own
   `runsBridgeIsolated(engineRoute("pi-claude", "claude-opus-5-5"))`, the seat's job route (Decision 3), so from this
   ticket on M-01 with `--project` counts a project's `AGENTS.md` part; a ref without the function (before R-040) or
   without `src/runtime/engine.ts` builds none. Its Polish summary says so. The fixture without `--project` has no
   `AGENTS.md`, so each message still equals its reference file (`test-context-size.mjs` 5/5).
7. Docs (Change 6): `docs/jobs.md` → "A job's environment": `TMPDIR` leaves the spawner's names; "Set by Limen in every
   job" gains `TMPDIR=<job folder>/tmp` (0700, why: E-4) and `PI_CODING_AGENT_DIR`; a new bullet "Set by Limen on a
   bridged route" for `CLAUDE_BRIDGE_ISOLATED=1` and the one value that also decides the `AGENTS.md` part; new
   paragraphs "The engine's flags" (no `--approve`, `--offline`) and "The job agent folder" (what it holds, who makes
   it, the `JOB_AGENT_FOLDER` exit 4 of spawn, continue and group start, no fallback, and that a job on another route
   finds no login of Pi's there). `docs/remote.md:183` and `SECURITY.md` no longer say `pi --approve`; `SECURITY.md` names
   the isolated bridge, the root-owned folder and that a job's Pi uses that folder instead of `~/.pi`. Since F1 the
   paragraph "The job agent folder", `SECURITY.md` and `docs/commands.md`'s class 4 row also name the settings file's
   owner and mode as causes of the refusal.
8. Tests (Change 7):
   - `test/runtime/engine.test.ts`: "E-3: a job's argv holds --offline and neither --approve nor --auto-approve";
     "D-005: a route runs the bridge isolated exactly when it is bridged, by its provider or by its model id".
   - `test/config.test.ts`: the inventory lists the two knobs; the five A-004 tests pass the `JobEngine` and expect
     `TMPDIR=<jobDir>/tmp` and `PI_CODING_AGENT_DIR` among Limen's values, no longer `TMPDIR` among the spawner's
     (the spawner fixture also holds a `PI_CODING_AGENT_DIR` of its own); new "E-4: a job's environment holds its own
     folder's tmp as TMPDIR and the job agent folder as PI_CODING_AGENT_DIR, never its spawner's" (and no other `PI_*`
     name) and "D-005: a job's environment holds CLAUDE_BRIDGE_ISOLATED=1 exactly when its route runs the bridge
     isolated, whatever its spawner holds".
   - `test/s1-spawn.test.ts`: the engine's names list `TMPDIR` and `PI_CODING_AGENT_DIR` as Limen's and the two knobs as
     the plant's; new "E-4: a spawned job's own temporary folder, tmp in its job folder, exists with mode 0700, …";
     "JOB_AGENT_FOLDER: spawn exits 4 naming a job agent folder that is missing, no folder, not root's, writable by its
     group or others, or without claude-bridge.json, or whose claude-bridge.json is not root's or is writable by its
     group or others, and leaves the snapshot identical" (nine cases, each exit 4, code `JOB_AGENT_FOLDER`, the folder
     and its problem in the message, the snapshot of T-38 (4) unchanged, so no job folder: the six of the folder and,
     since F1, three of the settings file: mode 0664, mode 0646, and a file another uid owns, made by
     `foreignSettings`); "D-005: a bridged job's model gets the project's AGENTS.md once, as the last part of its
     context message, and not from the bridge" (its own plant with a committed `AGENTS.md`; the fake engine's view of
     the first call holds the marker exactly once, in the first record under `## Project context (AGENTS.md)`, so the
     bridge's append, which the fake builds from `CLAUDE_BRIDGE_ISOLATED`, holds none).
   - `test/cli/continue.test.ts`: "A-037: a bridged worker's continuation on a bridged route holds its parent's
     AGENTS.md part and gets no notice for it" (Change 4); "JOB_AGENT_FOLDER: continue exits 4 naming a missing job
     agent folder and leaves the snapshot identical".
   - `test/runtime/context-message.test.ts`: the helper's comment and the A-042 test's name no longer say that no job
     runs the bridge isolated; no assertion changed.
   - `test/cli/group.test.ts` (F2): "JOB_AGENT_FOLDER: group start with a missing job agent folder exits 4, names the
     folder and leaves the snapshot identical", beside its `NOT_MIGRATED` test: exit 4, code `JOB_AGENT_FOLDER`, the
     text names `the job agent folder <folder> is missing`, and the snapshot is unchanged, so no run and no team job.
   - `test/plant.ts`: every plant makes a job agent folder of the test's account (`<parent>/pi-agent`, 0755, with
     `claude-bridge.json` 0644) and sets `LIMEN_JOB_AGENT_DIR` and `LIMEN_JOB_AGENT_UID`; new helpers
     `agentFolder(parent, name, mode = 0o755, settings = 0o644)` (since F1 `settings` is the settings file's mode, set
     by `chmod` after the write so the umask does not decide it, or `null` for no file), `BRIDGED` (the `pi-claude`
     route flags) and `installBridge` (a link at Pi's bridge package path in the plant's home to a module whose
     extension adds nothing, so spawn's `BRIDGE_MISSING` check passes and the fake engine, which serves every route,
     imports it).
9. Review round 1 (`ticket.md` → Decision 4): F1 is items 3, 7 and 8 above (the settings file's owner and mode). F2 is
   the group start test of item 8. F3: `test/plant.ts`'s header comment (line 5) and the `JOB_ROUTE` comment of
   `adrian-rebuild/tools/role-context.mjs` (line 32) are rewrapped to at most 120 columns, and so are six more comment
   lines this ticket added (Deviation 10); only line breaks changed, and `role-context.mjs`'s Polish summary still
   holds.

## Proof

All commands from the repository root on the final tree after the fix round of Decision 4, at `HEAD` `6f1dd7d`. As
D-161 (a) says, the implementer ran the tests of its scope, the type check, `check.mjs` and Biome; the gate (AC-7) and
`fails-before.mjs` (AC-6) are the main session's. Each test run below exited 0 (seen with `--test-reporter=dot`, whose
dots give the same totals); the counts come from the default reporter's summary.

- `node --test test/runtime/engine.test.ts` (AC-1): exit 0; tests 5, pass 5, fail 0.
- `node --test test/config.test.ts` (AC-2): exit 0; tests 19, pass 19, fail 0.
- `node --test test/s1-spawn.test.ts` (AC-3): exit 0; tests 12, pass 12, fail 0 (the refusal test with its nine
  cases among them).
- `node --test test/runtime/context-message.test.ts` (AC-4): exit 0; tests 45, pass 45, fail 0.
- `node --test test/runtime/bridge-view.test.ts` (AC-5): exit 0; tests 22, pass 22, fail 0.
- `node --test test/cli/continue.test.ts` (the continuation's tests): exit 0; tests 31, pass 31, fail 0.
- `node --test test/cli/group.test.ts` (F2's test file): exit 0; tests 23, pass 23, fail 0.
- `node --test test/plant.test.ts test/help.test.ts test/structure.test.ts` (the changed plant, the generated
  sections of `docs/commands.md`, the scans): exit 0; tests 89, pass 89, fail 0.
- `node --test test/runtime/launcher.test.ts test/u5-engine-stream.test.ts test/runtime/roles.test.ts
  test/fake-engine.test.ts` (the first run's changed modules' other tests): exit 0; tests 44, pass 44, fail 0.
- `node --test test/hook/communication.test.ts` (the notice's reader of `jobAudience`): exit 0; tests 60, pass 60,
  fail 0.
- `node --test adrian-rebuild/tools/test-context-size.mjs` (the changed `role-context.mjs`): exit 0; tests 5, pass 5,
  fail 0.
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings .` (AC-8): exit 0 ("Checked 315 files in 678ms. No fixes applied.");
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- `node adrian-rebuild/tools/check.mjs` (AC-8): exit 0.
- `git grep -n -e '"--approve"' -e '"--auto-approve"' -e 'BRIDGE_ISOLATED = false' -- src/runtime/engine.ts` (AC-9):
  no line; run as `git grep -q … || echo …`, it printed the fallback, so git grep exited non-zero.
- `git diff -U0 -- src test adrian-rebuild/tools | grep -n -E '^\+.{121,}$'` (F3): no added comment line is over 120
  columns; the lines it lists are test names and string literals.
- AC-6, AC-7: the main session's runs (`## Fails before`; the gate's file `node_modules/.rebuild-review/R-048.gate`).
- AC-10 (judgment), for the reviewer: no `--approve` (Pi trusts no `.pi/` file) and `--offline` in every job's argv
  (`argvFor` has no other path); the bridge configuration is `claude-bridge.json`, which must be root's and writable
  by no group or other, in a folder that must be the same (F1), and an isolated bridge reads no project
  `.pi/claude-bridge.json` (E-15); `TMPDIR` is `<job folder>/tmp`, made 0700 by the launcher; `PI_CODING_AGENT_DIR` is
  the platform adapter's constant, which no file or variable of the agents' account sets outside test mode (T-03); an
  unsafe folder or settings file stops spawn, continue and group start in their validate with exit 4 (the T-38
  snapshot tests); `AGENTS.md` reaches a bridged job once, through the context message (the D-005 spawn test).

## Fails before

The first implementer run's runs, before review round 1, with the new and changed tests and `test/plant.ts` in the
working tree and `src/` as at `HEAD`:

- `node --test test/runtime/engine.test.ts` → exit 1; tests 5, pass 3, fail 2:
  ```
  ✖ E-3: a job's argv holds --offline and neither --approve nor --auto-approve
      actual: [ false, true, false ],
      expected: [ true, false, false ],
  ✖ D-005: a route runs the bridge isolated exactly when it is bridged, by its provider or by its model id
      actual: [ false, false, false, false ],
      expected: [ true, true, false, false ],
  ```
- `node --test test/config.test.ts` → exit 1; tests 19, pass 11, fail 8: the inventory test (the two knobs are not
  registered), the five A-004 tests (no `TMPDIR` or `PI_CODING_AGENT_DIR` of Limen's; at `HEAD` the second argument is
  the spawner), and the two new ones:
  ```
  ✖ E-4: a job's environment holds its own folder's tmp as TMPDIR and the job agent folder as PI_CODING_AGENT_DIR, never its spawner's
    + actual - expected
    [
  +   undefined,
  +   undefined,
  +   []
  -   '/jobs/a/tmp',
  -   '/engine/pi-agent',
  -   [ ... ]
    ]
  ✖ D-005: a job's environment holds CLAUDE_BRIDGE_ISOLATED=1 exactly when its route runs the bridge isolated, whatever its spawner holds
    (actual [ undefined, undefined ], expected [ '1', undefined ])
  ```
- `node --test test/s1-spawn.test.ts` → exit 1; tests 12, pass 8, fail 4: the A-004 names test (no `TMPDIR` of
  Limen's, no `PI_CODING_AGENT_DIR`, and the unregistered knobs dropped), and the three new ones:
  ```
  ✖ E-4: a spawned job's own temporary folder, tmp in its job folder, exists with mode 0700, which only the account opens
    Error: ENOENT: no such file or directory, stat '/tmp/limen-plant-Ainl20/repo/.limen/jobs/2026-12-01-say-temporary-c88439e7/tmp'
  ✖ JOB_AGENT_FOLDER: spawn exits 4 naming a job agent folder that is missing, …
    AssertionError [ERR_ASSERTION]: is missing
    [
  +   0,
  +   null,
  -   4,
  -   'JOB_AGENT_FOLDER',
      { files: { …, '.limen/jobs/2026-12-01-say-never-fdde44f6': 'directory', … } }
  ✖ D-005: a bridged job's model gets the project's AGENTS.md once, as the last part of its context message, and not from the bridge
    actual: [ 1, false ],
    expected: [ 1, true ],
  ```
  (At `HEAD` the bridged job runs unisolated: the marker comes once, from the bridge's append, and the context message
  has no `AGENTS.md` part.)
- `node --test --test-name-pattern='^(A-037|JOB_AGENT_FOLDER)' test/cli/continue.test.ts` → exit 1; tests 2, fail 2:
  ```
  ✖ A-037: a bridged worker's continuation on a bridged route holds its parent's AGENTS.md part and gets no notice for it
    actual: [ 0, 'say next' ],
    expected: [ 1, 'say next' ],
  ✖ JOB_AGENT_FOLDER: continue exits 4 naming a missing job agent folder and leaves the snapshot identical
    [ + 0, + null, - 4, - 'JOB_AGENT_FOLDER', … '.limen/jobs/2026-12-01-say-first-continue-43f541f5': 'directory' … ]
  ```

`test/runtime/context-message.test.ts` changed only a comment and a test's name, so it passes at `HEAD` too.

The fix round's runs (Decision 4). Each test ran against the working tree with only the change it tests taken out. Each
run's output went through `grep`, so the shell showed grep's exit code; `node --test` exits 1 when a test fails.

- F1, with the new rows of the spawn refusal test and `test/plant.ts`'s new `agentFolder` in the working tree, and
  `src/platform/job-agent-folder.ts` as the first run left it (the folder checked, not its settings file):
  `node --test --test-name-pattern='^JOB_AGENT_FOLDER' test/s1-spawn.test.ts` → tests 1, pass 0, fail 1:
  ```
  ✖ JOB_AGENT_FOLDER: spawn exits 4 naming a job agent folder that is missing, …, or whose claude-bridge.json is not root's or is writable by its group or others, and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: holds claude-bridge.json, which is writable by its group or by others
    [
  +   0,
  +   null,
  -   4,
  -   'JOB_AGENT_FOLDER',
      { files: { …, '.limen/jobs/2026-12-01-say-never-60f205b8/tmp': 'directory', … } }
  ```
  The loop stops at its first failing row (`settings-group`, mode 0664), so each of the other two new rows was put
  first for one run of its own and then taken out again: `settings-others` (mode 0646) → fail 1, `[0, null]` against
  `[4, 'JOB_AGENT_FOLDER']`, message `holds claude-bridge.json, which is writable by its group or by others`; the
  foreign settings file (a link to `/etc/passwd`, since the tests ran as an account other than root) → fail 1,
  `[0, null]` against `[4, 'JOB_AGENT_FOLDER']`, message `holds claude-bridge.json, which is owned by uid 0`. Each
  spawn the old check let through wrote a job folder, a branch and a worktree.
- F2, with `checkJobAgentFolder()` taken out of `preflightEngine` (`src/runtime/engine.ts`) for the run and put back
  after it: `node --test --test-name-pattern='^JOB_AGENT_FOLDER' test/cli/group.test.ts` → tests 1, pass 0, fail 1:
  ```
  ✖ JOB_AGENT_FOLDER: group start with a missing job agent folder exits 4, names the folder and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    [
  +   0,
  +   null,
  +   false,
  -   4,
  -   'JOB_AGENT_FOLDER',
  -   true,
  +       '.limen/groups/eed66b2a-a22c-4707-ada0-ad8da4ee716c': 'directory',
  +       '.limen/jobs/2026-12-01-f001-team-1-m-draft-2b9d48cb': 'directory',
  ```
  This round changed `test/cli/group.test.ts`, so `fails-before.mjs` now runs it too. At `HEAD` group start has no
  folder check at all, so the test should fail there as it did here; not run here, since the tool is the main
  session's.
- F3 changes only line breaks in comments, so it has no failing test.

The main session's run (AC-6) on the final tree, after F1–F3: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-048.fails` → exit 0 (`fails-before: test/cli/continue.test.ts, test/cli/group.test.ts,
test/config.test.ts, test/runtime/context-message.test.ts, test/runtime/engine.test.ts, test/s1-spawn.test.ts fail at
HEAD (exit 1)`). It ran the six changed test files against `HEAD`'s code: tests 135, pass 118, fail 17. From that file,
every failing test:

```
✖ A-037: a bridged worker's continuation on a bridged route holds its parent's AGENTS.md part and gets no notice for it
✖ JOB_AGENT_FOLDER: continue exits 4 naming a missing job agent folder and leaves the snapshot identical
✖ JOB_AGENT_FOLDER: group start with a missing job agent folder exits 4, names the folder and leaves the snapshot identical
✖ the registry holds every name of R-015's inventory with the kind it gives, and no other name
✖ A-004: outside test mode a job's wrapper gets only the list's names of its spawner, Limen's values and what the spawn passes, and the rest is named as dropped
✖ A-004: in its spawner's test mode a job's wrapper gets the knobs, the marker and the tests' Node and git names too
✖ A-004: a job's engine gets the wrapper's names without the wrapper's transport and Herdr names, in and out of test mode
✖ A-004: the list applied to an engine's environment, a nested spawn, keeps the account, the user bus and the crossing exceptions and drops the parent's transport
✖ A-004: a spawner with no name of its own gives a job Limen's values and what the spawn passes, and drops nothing
✖ E-4: a job's environment holds its own folder's tmp as TMPDIR and the job agent folder as PI_CODING_AGENT_DIR, never its spawner's
✖ D-005: a job's environment holds CLAUDE_BRIDGE_ISOLATED=1 exactly when its route runs the bridge isolated, whatever its spawner holds
✖ E-3: a job's argv holds --offline and neither --approve nor --auto-approve
✖ D-005: a route runs the bridge isolated exactly when it is bridged, by its provider or by its model id
✖ A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine with only the list's names and Limen's, and its log names the dropped ones
✖ E-4: a spawned job's own temporary folder, tmp in its job folder, exists with mode 0700, which only the account opens
✖ JOB_AGENT_FOLDER: spawn exits 4 naming a job agent folder that is missing, no folder, not root's, writable by its group or others, or without claude-bridge.json, or whose claude-bridge.json is not root's or is writable by its group or others, and leaves the snapshot identical
✖ D-005: a bridged job's model gets the project's AGENTS.md once, as the last part of its context message, and not from the bridge
```

The main session's gate (AC-7) on the final tree: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-048.gate` → exit 0; tests 1671, pass 1671, fail 0 (370.5 s). Before F1–F3 the same
gate gave 1670/1670 (368.6 s), and `fails-before.mjs` 16 failing of 112 in five files.

## Deviations from the ticket

1. Two test knobs instead of one: beside `LIMEN_JOB_AGENT_DIR` (the folder), `LIMEN_JOB_AGENT_UID` (the uid that
   must own it, in place of root's 0). The tests cannot give a folder to root, and "not root's" needs an owner that
   differs from the folder's; both are read only through `testKnob`, in test mode (T-03).
2. Refusal cases beyond the four the ticket names, same code: "is no folder" (a path that exists but is no directory)
   and a folder writable by others (the rule is "group or others"; the ticket's test list names group-writable). The
   spawn test covers all six, and the three of the settings file that F1 adds (Deviation 7).
3. The check sits in `preflightEngine`, beside `BRIDGE_MISSING`, so `group start` (whose preflight calls it) refuses
   too; `docs/jobs.md` says so, and since F2 a test in `test/cli/group.test.ts` shows it. The ticket's Change names
   spawn and continue.
4. Change 1 puts the rule "the job's environment carries `CLAUDE_BRIDGE_ISOLATED=1` exactly when `runsBridgeIsolated`
   holds" in `src/runtime/engine.ts`; the decision is `runsBridgeIsolated` there, called by `launchWrapper`, and the
   name's entry sits in `JOB_SETS` with the other names Limen sets, so `src/config.ts` stays the one builder of a job's
   environment and `config.test.ts` tests it directly. `src/config.ts` cannot import the engine or the platform adapter
   (both import it), hence the `JobEngine` parameter.
5. Docs beyond Change 6: `docs/setup.md` (its sentence "no job runs the bridge isolated yet" became false) and
   `docs/commands.md`'s exit-code table (class 4 lists `JOB_AGENT_FOLDER`, and since F1 also the settings file).
6. Change 4's test and a continue refusal test are in `test/cli/continue.test.ts`, and F2's test is in
   `test/cli/group.test.ts`, which no AC names (AC-3 covers spawn only); the plant's helpers are in `test/plant.ts`.
7. F1's mode case is two rows, mode 0664 (group) and mode 0646 (others), as the folder's mode case is, so the spawn
   refusal test gains three rows where Decision 4 names two cases.
8. F1's "a file not the required owner's, where the test can make one": the test makes one on any account. An account
   other than root links `claude-bridge.json` to `/etc/passwd`, which root owns. The check follows the link, as the
   bridge reads the file the link names, so the link stands for the file. Root, whose knob uid is 0, writes the file
   and gives it to uid 65534 with `chown`. Only the link path ran here.
9. The docs follow F1, though Decision 4 names only `outcome.md`: `docs/jobs.md` ("The job agent folder"),
   `SECURITY.md` and `docs/commands.md`'s class 4 row name the settings file's owner and mode as causes of the
   refusal, so no doc claims fewer causes than the check has.
10. F3 also rewraps six more comment lines this ticket added that were over 120 columns, beyond the two of review
    note 6: `jobTemporaryFolder`'s doc comment in `src/config.ts`, the R-110 Decision 21 comment in
    `test/cli/continue.test.ts`, three comments in `test/config.test.ts` and the E-3 comment in
    `test/runtime/engine.test.ts`; only line breaks changed. Two comment lines of the fix round's own edits (the header
    of `src/platform/job-agent-folder.ts`, the comment above the spawn refusal test) are kept within 120 columns too.

## Unmeasured

- `unmeasured` (`plan.md` → `## Measurement`: M-01): with `--project` on the seat a job's message now holds the
  project's `AGENTS.md` part; neither project has an `AGENTS.md` (gate 2 §1), so M-01 does not change today.
- `unmeasured` (M-02, a job turn's raw request; seat steps 5.8 and 5.9): that the bridge, given
  `CLAUDE_BRIDGE_ISOLATED=1`, appends no `AGENTS*` text, that Claude Code still loads `CLAUDE.md` (E-7), and that the
  per-query log shows the binary that `claude-bridge.json` names.
- No M-NN: D-166's seat check, that Pi 1.5.1 starts, works and ends a job with the job agent folder read-only (it writes
  `auth.json` when missing, settings on a change, migrations and a crash log there; Pi's evidence also names
  `<agentDir>/tmp/extensions`), and that `--offline` changes nothing a job needs (it also stops Pi's model catalog
  refresh). The fake engine cannot show either (`## Risk`).

## Open points

1. Every job gets `PI_CODING_AGENT_DIR`, and every spawn requires the folder, whatever its route. A job on a route that
   is not `pi-claude` reads Pi's logins (`auth.json`) from that folder, empty by D-166, so it cannot sign in; the seat
   has only bridged routes (Decision 3). A continuation without `--model` takes `defaultModel()`
   (`LIMEN_WORKER_MODEL`, else `openai-codex/gpt-6-astra:high`), so a bridged parent continued without `--model` on a
   host where that is not a `pi-claude` route runs unisolated, cannot sign in, and with an `AGENTS.md` in the project
   gets R-110 Decision 21's notice on its first run.
2. Closed by F1 (Decision 4): the check now reads `claude-bridge.json`'s own owner and mode too, so a file that root
   made writable for the agents' account, or that another uid owns, stops a spawn with exit 4. The check follows a
   link, as the bridge does, so a link's target must pass. What it does not read are the folders above the job agent
   folder, or above a link's target. A folder there that the agents' account can write would let it put another folder
   or file in place. Those folders are R-049's (step 5.3), and review round 1's note 2 joins R-049's notes in
   `## Tickets`.
3. `bin/limen-group-fixture.mjs` prints exports for a manual lead in test mode with no `LIMEN_JOB_AGENT_DIR`, so its
   `group start` refuses with `JOB_AGENT_FOLDER` on a host without `/opt/limen-engine/pi-agent` (a laptop); on the seat
   after step 5.3 it passes.
4. The bridge package is still found under the account's `~/.pi/agent/npm` (`bridgePath`); R-049 moves it to root's
   install. In isolated mode the bridge reads its settings from `PI_CODING_AGENT_DIR`, not from there.
