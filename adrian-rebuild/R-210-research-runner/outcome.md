<!-- PL: Wynik ticketu R-210: jednostka runnera na koncie research uruchamia co minutę jeden silnik
badacza z przekazania, które skaner pisze dla pytania z kolejki, w piaskownicy systemd, i zapisuje plik końca tylko
wtedy, gdy w jej cgroup nie został żaden inny proces. Skaner, który nie uruchamia modelu, zbiera zakończony przebieg do
`results/` i dopiero potem przekazuje drugiego badacza; instalacja i wdrożenie odmawiają, gdy runner działa (słowo
wypisane przez `is-active` decyduje, Decyzja 9). Runda poprawek 2 (Decyzja 12): plik końca powstaje przed przejściem
rekordu, który silnik może zepsuć, B12 sprawdza też rzeczywistą ścieżkę korzenia z rozwiązanymi dowiązaniami, długie
komentarze są zawinięte, a dwa testy łączące kilka mechanizmów są rozdzielone. Stan: zamknięty 11.12;
bramka 4026/4026, recenzja PASS w rundzie 2. -->

# R-210 outcome

## What was done

- **Change 1, the layout** (`src/research/runs.ts`, new): the one module of a run's files.
  - Hand-off `runs/<project>.<folder>.<n>.json` in `researchState()`: a new file, mode 0600, in a folder of mode 0700,
    never replaced. It holds `version`, `project`, `folder`, `n`, `role` (a role of `src/runtime/roles.ts` whose
    module is `research`), `question` and `route`.
  - Work folder `work/<SHA-256 hex of the hand-off's name>` in `runState()`. That is `/var/lib/limen-research-run`, or
    the test knob `LIMEN_RESEARCH_RUN` (kind `test`, `src/config.ts`).
  - End file `end.json`, written once (`exclusive`, mode 0600). Its fields are `version`, `project`, `folder`, `n`,
    `role`, `state`, `failure` (`{kind, detail}` or null), `resetAt`, `report`, `startedAt` and `endedAt`.
    `startedAt` is null for a reaped run (Decision 10 (4)).
  - Collected run `results/<project>.<folder>/<n>/end.json` in the scan's state: folders 0755, file 0644, never
    replaced.
  - Readers in the form of `readSpoolRequest`:
    - The capped read moved from `src/research/requests.ts` into the exported `researchFileText(path, bytes, noun)`.
      It opens with `O_NOFOLLOW|O_NONBLOCK`, takes a regular file within its cap, and reads no more than one byte past
      the cap.
    - `refusedField` is shared too, so every reason names a field and never a value.
    - The end reader also refuses an end of another run, a state that disagrees with its failure, and a `resetAt`
      without a `quota` failure.
    - Cap: the registry's new `research-end-bytes` (1,048,576), on the end file and the hand-off.
  - `src/research/requests.ts` exports `PROJECT`, `FOLDER` and their texts, `jsonText` and `queuedRouteOf`. It gains
    `queuedNames` and `readQueuedRequest` for `queue/`.
- **Change 2, the scan advances each queued question** (`seat/research-account.ts`, `advance` and `advanceRun`). This
  happens after the spool's files, in name order of `queue/`:
  - n is the lowest of 1 and 2 with no collected run. A collected `failed` run stops the question, and so does a
    question with both runs collected.
  - When run n's work folder holds an end file, the scan reads it through the reader and collects it, then removes
    the hand-off. A rejected end file, or one of another role, is collected as `failed`, kind `internal`, with the
    reason. After a `done` run 1 the scan writes hand-off 2 at once. With no hand-off n, it writes one with role
    `researcher`.
  - One journal line per change, such as `handed run 1 of a question of project <id> to the runner` or
    `collected run 1 of a question of project <id>: failed, kind timeout`. A line never holds the question or the
    folder.
  - A question the scan cannot advance is named after the others, and the scan exits 4.
- **Change 3, the runner** (`seat/research-account.ts run` → `src/research/engine-run.ts`, new, `runResearchRun`):
  - **Settling old work folders.**
    - A work folder whose run is collected is removed (`rm`, which follows no link), and so is one no hand-off names.
    - A work folder with no end file whose hand-off is there gets an end file: `failed`, kind `reaped`, detail
      "the run ended with no end file".
  - **Choosing and launching a run.**
    - The runner runs the first hand-off, in name order, that has no work folder and no collected run.
    - The run fails, kind `launch`, with no engine started, in two cases. The first is when `researchAgentStore` is
      no regular file. The second is when the route's timeout plus `stopGraceMs()` passes `research-run-minutes`.
  - **The job-shaped folder.**
    - The work folder is the engine's cwd and `LIMEN_CONTEXT_ROOT`.
    - `.limen/jobs/<id>/` is named through `withNewJobId`. It holds a record from `createRecord` with the hand-off's
      role and route; `transition` moves it to `running`, then to `done` or `failed`.
    - The task file holds the preamble from `resolvePreamble`, without its comments, then the question, and nothing
      else.
  - **The engine.**
    - Pi starts through `argvFor`: the role's tools, no skill, `hookSet({ session: "research" })`, the route, and the
      record's id as the label. It is spawned detached, so the runner signals its process group.
    - The steer is `deadlineSteer(timeout, STEER_PERCENT)` → `enqueueSteer(…, "limen-deadline",
      deadlineSteerText({ role }, minutes))`.
    - The runner ends the engine at the timeout (kind `timeout`) and at `limitValue("tool-calls")` tool events (kind
      `tool-cap`). It sends a TERM, then a KILL of the group after the grace.
  - **The end, from the stream alone.**
    - The report is the last non-empty assistant text.
    - A failed stop reason gives `engineStopKind`'s kind. For `quota`, the reset is the record's `rateLimit.resetAt`,
      else `limitReset` of the provider's text.
    - With no stop reason, a signal gives `signal` and a non-zero exit gives `exit`. A clean exit with no report gives
      `exit`, detail "the engine ended with no report".
  - **The cgroup check.** After the engine's exit, the runner reads its own cgroup's `cgroup.procs` through the new
    platform function `cgroupProcesses`.
    - If only its own pid is there, it waits for the pipes to close, writes the end file, and then moves the record
      to its end (round 2, fix 3).
    - If any other pid is there, or the read fails, it writes nothing. It destroys the pipes and names the pids in one
      line, and the seat tool exits 4.
    - An end file the engine wrote first fails the run in the same way.
- **Change 4** (`src/config.ts`): `researchEnvironment(unit, facts)` builds the engine's environment from
  `RESEARCH_PASSES` (`LANG`, `LC_*`, `TZ`) and `RESEARCH_SETS`: `PATH` `/usr/local/bin:/usr/bin:/bin`, `HOME`,
  `TMPDIR`, `DISABLE_UPDATES`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY`, `CLAUDE_BRIDGE_ISOLATED`, `PI_CODING_AGENT_DIR` and
  `CLAUDE_CONFIG_DIR`. It then adds `LIMEN_JOB`, `LIMEN_JOB_ID` and `LIMEN_CONTEXT_ROOT`, and nothing else.
- **Change 5** (`seat/units.ts`): `researchUnits` returns the scan's pair, then `limen-research-run.service` and
  `.timer` with every directive of the ticket.
  - `TimeoutStartSec=10800` is `RUN_BOUND_SECONDS`, from `research-run-minutes`.
  - `ReadWritePaths=-` names `RESEARCH_STORES`, now exported from `src/platform/engine-install.ts` (Decision 10 (7)).
  - `CapabilityBoundingSet=` is empty: `renderUnit` allows an empty value only for that key (Decision 10 (1),
    `src/platform/systemd-units.ts`).
- **Change 6** (`seat/research-account.ts`):
  - `install` places the four units and enables both timers.
  - `install` and `units` run `refuseVisibleRoots` (B12). Every registry of the password file's homes is read as
    `seat/running-jobs.ts` reads them (Decision 10 (5)), and a registered root outside `/home` and `/root` is refused
    with exit 1, naming it.
  - The header, the usage (now four subcommands) and the install's lines are updated. The header is wrapped within
    120 columns.
- **Change 7** (`seat/running-jobs.ts`, `refuseWhileResearchRuns(run, retry, why)`, Decision 9): exit 0, or exit 3 or 4
  with a printed state other than `inactive`/`failed`, refuses with exit 1 and a `next`. Exit 3 or 4 with `inactive` or
  `failed` goes on. Any other exit, or a call that does not run, gives exit 4.
  - `seat/engine-setup.ts` calls it inside its running-job check, both before npm and before the swap.
  - `seat/deploy.ts` calls it beside its own check. `DeployInput` gains `run`, which is `runProgram` at the entry
    point (Decision 10 (6)).
- **Change 8** (`src/limit-registry.ts`): new `research-run-minutes` (180; places `seat/units.ts` `RUN_BOUND_SECONDS`
  and `src/research/engine-run.ts` `RUN_BOUND_MS`) and `research-end-bytes` (1 MiB; `src/research/runs.ts`
  `RUN_FILE_BYTES`).
  - `deadline-steer-percent` and `tool-calls` name `src/research/engine-run.ts` (`STEER_PERCENT`, `TOOL_CALLS`).
  - `deadlineSteer` now takes the percent from its caller (Decision 10 (2)), and `wrapper.ts` passes
    `limitValue("deadline-steer-percent")`.
  - The limits table in `docs/setup.md` is regenerated.
- **Change 9** (`adrian-rebuild/tools/seat-check.mjs`): 5.3's bridge-settings loop now includes the research agent
  folder (`RESEARCH_SETTING_SOURCES`). 5.20 now reads "the job, coordinator and research agent folders name one Claude
  Code executable in the engine" and compares all three. `test-seat-check.mjs` has two new failing cases, and its 5.20
  case is renamed. Both Polish summaries are updated.
- **Change 10, docs and comments**:
  - `docs/seat/README.md` → `## Research`: the opening paragraph; new bullets for the runs, the runner and its sandbox,
    a run, its end (cut run, cgroup rule), and what a run can read; install step 2, the B12 refusal and four units,
    and a new step 4, the login with `CLAUDE_CONFIG_DIR=/var/lib/limen-research-run/claude`; and the deploy and stop
    paragraph.
  - The `## Engine` refusal sentence; `docs/setup.md` (Modules); `docs/commands.md` (Research questions);
    `src/job/job-slots.ts` header; `seat/research-account.ts` header and install line; `test/seat/units.test.ts`
    header, wrapped.
- **Change 11, tests**: see Proof. Two further tests sit beside the ticket's list: `test/platform/systemd-units.test.ts`
  (the empty `CapabilityBoundingSet=`) and `test/platform/linux.test.ts` (`cgroupProcesses`). The engine-setup fixture
  answers `systemctl is-active` with `inactive`/4 by default and keeps those calls apart from npm's.

### Round 2: the review's fixes (Decision 12)

1. **Comment widths (T-27).** Every comment line this change adds is now within 120 columns (a tab counts 2, as in
   Biome). The rewrapped places are `seat/deploy.ts`, `src/runtime/hook-set.ts` and `test/platform/linux.test.ts`
   (their headers), and the other lines a scan of the change found: `src/research/runs.ts` (header),
   `src/research/engine-run.ts` (`TOOL_CALLS`), `test/config.test.ts` (above the environment test),
   `test/seat/units.test.ts` (above the runner's golden test) and `adrian-rebuild/tools/test-seat-check.mjs` (above
   the research folder's case).
2. **The cgroup types** (`src/platform/platform.ts`): `CgroupContent`'s doc comment sits above `CgroupContent` again,
   and `CgroupProcesses` follows with its own.
3. **The end file before the record** (`src/research/engine-run.ts`):
   - `runHandOff` writes the end file first, then moves the record (`closeRecord`).
   - If `transition` throws, or moves nothing because the record is missing or not `running`, the failure is named in
     the job's `log` (`appendLimenLog`). The end does not change.
   - The record's rate-limit reset (E-9) is now read only for a `quota` end, by `recordedReset`. Before, every run read
     the record before it wrote the end file. So a record the engine broke threw there and lost the end, the same as
     a failed `transition`.
   - A record that does not read gives no recorded reset. That failure is named in the same way, and the end keeps the
     reset that the limit's text names (A-016 (1)).
   - `ending` no longer takes the recorded reset; its caller puts the event's reset first, as before.
   - New tests (`test/research/engine-run.test.ts`): "a run whose engine breaks its record before it ends gets its
     end file from the stream, and the record's failed move is named in the job's log and the report", and "a run
     whose engine breaks its record and stops on a limit's error fails, kind quota, with the reset its text names".
     The engine stops at a `block`. While it waits, the test writes text that is not JSON into `record.json`, as the
     engine's bash could, and then releases it.
4. **B12 by the real path** (`seat/research-account.ts`, `refuseVisibleRoots`):
   - A registered root that exists is resolved with `realpath` (`realRoot`). The root is refused when its text or
     its real path lies outside `/home` and `/root` (`hiddenByUnit`).
   - When the real path differs from the text, the refusal names both: "the project root <text> of <registry>,
     whose real path is <real>, lies outside /home and /root".
   - A root that does not exist is checked by its text, as before. A root whose real path cannot be resolved for
     another reason ends with exit 4, as an unreadable root does.
   - `docs/seat/README.md`, install step 2, says so (D-121).
   - New test (`test/seat/research-account.test.ts`): "install and units refuse with exit 1 and run nothing for a
     registered project root that links outside /home and /root, naming its text and its real path". The root
     `<fixture>/agents/project` is a link to `/usr`.
5. **One mechanism per test (T-29 (3)).**
   - The scan's test is now two tests: "a scan collects an end file the reader rejects as failed, kind internal, with
     the reader's reason", and "a scan collects an end file whose role is not its hand-off's as failed, kind
     internal, with its hand-off's role".
   - `test/research/engine-run.test.ts`'s test of settled work folders is now three tests: "the work folder of a
     collected run is removed, with a line that says the scan collected it", "a work folder that no hand-off names
     is removed, with a line that names no run", and "a hand-off whose run the scan collected does not run again".
   - The first of the three checks that a marker file in the folder is gone. It does not check that the folder is
     absent, so a rerun, which the third test covers, cannot make it fail.

## Proof

All commands run from the repository root, on the working tree of this run:

- AC-1: `node --test test/research/runs.test.ts test/research/engine-run.test.ts`: exit 0, 27/27.
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/seat/engine-setup.test.ts
  test/seat/deploy.test.ts`: exit 0, 154/154.
- AC-3: `node --test test/runtime/hook-set.test.ts test/config.test.ts test/limit-registry.test.ts`: exit 0, 52/52.
- AC-4: `node --test adrian-rebuild/tools/test-seat-check.mjs`: exit 0, 356/356.
- AC-5: `npx tsc --noEmit`: exit 0.
- AC-6: `npx biome check --error-on-warnings seat src/research src/runtime src/config.ts src/limit-registry.ts
  test/seat test/research test/runtime`: exit 0 (115 files).
- AC-7: `git grep -n -i -e "nothing runs a queued question" -e "which is R-210's" -e "none runs yet" -e "comes with
  R-210" -- src seat docs`: exit 1, no match.
- Further suites:
  - `node --test test/platform/systemd-units.test.ts test/platform/linux.test.ts test/research/requests.test.ts
    test/research/scanner.test.ts test/cli/research.test.ts test/platform/engine-install.test.ts`: exit 0, 101/101.
  - `node --test test/structure.test.ts test/references.test.ts`: exit 0, 88/88.
  - `node --test test/hook/entry.test.ts test/seat/egress.test.ts`: exit 0, 44/44.
  - `node --test --test-name-pattern="80 %|steer" test/runtime/wrapper.test.ts`: exit 0.
- `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0. `npx biome check --error-on-warnings src test`:
  exit 0.
- The full gate was not run (D-161 (a)); the main session runs it.
- **After the main session's gate (Decision 11).** The gate failed one test,
  `test/seat/research-account.test.ts` "install and units refuse with exit 1 and run nothing for a registered project
  root outside /home and /root, naming it", because its root lay in the temporary folder, which the gate puts below
  `/home`. After the fix (Deviation 9):
  - `TMPDIR="$HOME/.cache/limen-rebuild-gate" node --test test/seat/research-account.test.ts`, the gate's folder
    (`adrian-rebuild/tools/gate-env.mjs`, `gateEnv`), where `os.tmpdir()` lies below `/home`: exit 0, 31/31, the B12
    test included.
  - AC-2 in the default environment: exit 0, 154/154.
  - AC-5 `npx tsc --noEmit`: exit 0.
  - AC-6 Biome: exit 0 (115 files).
  - `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
  - `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- **After round 2's fixes (Decision 12)**, on the working tree of that run:
  - AC-1: exit 0, 31/31 (27, plus the two tests of fix 3, plus two from the split of fix 5).
  - AC-2: exit 0, 156/156 (154, plus the test of fix 4, plus one from the split of fix 5).
  - AC-3: exit 0, 52/52.
  - AC-4: exit 0, 356/356.
  - AC-5 `npx tsc --noEmit`: exit 0.
  - AC-6 Biome: exit 0 (115 files).
  - AC-7: exit 1, no match.
  - `TMPDIR="$HOME/.cache/limen-rebuild-gate" node --test test/seat/research-account.test.ts
    test/research/engine-run.test.ts`, where the temporary folder lies below `/home`: exit 0, 53/53.
  - The further suites as above: exit 0, 101/101; exit 0, 88/88; `node --test test/hook/entry.test.ts
    test/seat/egress.test.ts`: exit 0, 44/44.
  - `npx biome check --error-on-warnings src test seat`: exit 0 (443 files).
  - `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
  - `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
  - A scan of the comment lines that the change adds (tracked changes and new files, a tab counted 2): none is wider
    than 120 columns.
  - The full gate was not run (D-161 (a)).

## Fails before

The main session's runs after review round 1's fixes (Decision 12):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-210.gate` → exit 0, 4026 / 4026, tools
  842 / 842. Its first run after the fixes exited 1 with every test passing (4026 / 4026, 842 / 842), because the
  main session wrote a decision sheet into `adrian-rebuild/.night/sheets/` while the gate ran, and the gate refuses a
  new ignored file in the checkout (D-105); no code had changed when it ran again.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-210.fails` → exit 0, the same 12
  files with the code of `HEAD` (`1981002f`): 225 tests, 210 pass, 15 fail. The new tests of Decision 12 (3) and (4)
  sit in `test/research/engine-run.test.ts` and `test/seat/research-account.test.ts`, which do not load at `HEAD`
  without `src/research/runs.ts` and `src/research/engine-run.ts`; their own failures before the fix are the
  implementer's runs (round 2 section above).

The main session's runs (protocol step 4, D-146 (7)), after the fix of Decision 11:
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-210.gate` → exit 0, 4020 / 4020, tools
  842 / 842. Its first run, after the first `DONE`, exited 1 at 4019 / 4020, with the test of Decision 11.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-210.fails` → exit 0. It ran the 12
  new and changed test files with the code of `HEAD` (`1981002f`): 225 tests, 210 pass, 15 fail. The tool names every
  file as failing: `test/config.test.ts`, `test/limit-registry.test.ts`, `test/platform/linux.test.ts`,
  `test/platform/systemd-units.test.ts`, `test/runtime/hook-set.test.ts`, `test/runtime/wrapper.test.ts`,
  `test/seat/deploy.test.ts`, `test/seat/engine-setup.test.ts`, `test/seat/research-account.test.ts`,
  `test/seat/units.test.ts`, `test/research/engine-run.test.ts`, `test/research/runs.test.ts`.

The implementer's run of the same tool, with its file list:

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-210.fails-before
test/research/runs.test.ts test/research/engine-run.test.ts test/seat/research-account.test.ts
test/seat/units.test.ts test/seat/engine-setup.test.ts test/seat/deploy.test.ts test/runtime/hook-set.test.ts
test/config.test.ts test/limit-registry.test.ts test/platform/systemd-units.test.ts test/platform/linux.test.ts`
exited 0 ("fails-before: exit 0"), which means the tests fail at `HEAD`: 187 tests, 172 pass, 15 fail.

- Whole files fail to load:
  - `test/research/runs.test.ts` and `test/research/engine-run.test.ts` with `ERR_MODULE_NOT_FOUND`
    (`src/research/runs.ts`, `src/research/engine-run.ts`).
  - `test/seat/research-account.test.ts` with `ERR_MODULE_NOT_FOUND` (`src/research/runs.ts`).
  - `test/config.test.ts` with "does not provide an export named 'researchEnvironment'".
  - `test/seat/units.test.ts`, which fails to import `RESEARCH_RUN_SERVICE`.
- Single tests fail on their assertions:
  - The two registry tests of the research limits.
  - `cgroupProcesses`.
  - The empty `CapabilityBoundingSet`.
  - The research hook set.
  - The deploy refusal for an active or activating runner, and the deploy exit 4 when `is-active` exits 1.
  - The three engine-setup runner tests. For example, the asks-again test expected 2 `is-active` calls and got 0.

### Round 2: the new tests before their fixes

At `HEAD`, `test/research/engine-run.test.ts` does not load (`ERR_MODULE_NOT_FOUND`, above), and the B12 tests fail
because `HEAD` has no B12 check. So each new test of Decision 12 was run first against the round-1 code, before its
fix. At that point the code under test differed from round 1 only in rewrapped comments. The outputs below are
excerpts, with the home folder's path shortened to `…`.

- **Fix 3.** `node --test --test-name-pattern="breaks its record" test/research/engine-run.test.ts`: exit 1, tests 2,
  pass 0, fail 2. Both tests fail with the same throw, before any assertion. The runner reads the broken record and
  writes no end file, so the next run would record the run `reaped`:

  ```
  ✖ a run whose engine breaks its record before it ends gets its end file from the stream, and the record's failed move is named in the job's log and the report
    Error [LimenError]: /tmp/limen-engine-run-9MfKXa/run/work/725ac4f6…/.limen/jobs/2026-12-11-researcher-310cd2dd/record.json: expected JSON, got "a record the engine rewrote\n"
      code: 'BAD_DATA',
        at readRecord (file:///…/src/job/record.ts:837:9)
        at async runEngine (file:///…/src/research/engine-run.ts:353:17)
        at async runHandOff (file:///…/src/research/engine-run.ts:215:16)
        at async runResearchRun (file:///…/src/research/engine-run.ts:100:3)
  ```

  After that run, the first test's expected problem text was changed ("its record did not move to done at the run's
  end"). The failure above is a throw that happens before any assertion, so the change does not affect it.
- **Fix 4.** `node --test --test-name-pattern="links outside /home and /root" test/seat/research-account.test.ts`:
  - With the gate's temporary folder (`TMPDIR="$HOME/.cache/limen-rebuild-gate"`): exit 1, 1 test, 1 fail. The
    fixture lies below `/home`, so the root's text passes the old check, and the install goes on:

    ```
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    0 !== 1
        at refusedInstall (file:///…/test/seat/research-account.test.ts:188:9)
    ```

    `fails-before.mjs` runs in this environment (`gateEnv`).
  - In the default environment (`/tmp`): exit 1, 1 test, 1 fail. The root's text alone lies outside, so the old
    check refuses it, but it does not name the real path:

    ```
    AssertionError [ERR_ASSERTION]: refused: the project root /tmp/limen-research-mx7P2G/agents/project of /tmp/limen-research-mx7P2G/agents/.limen/projects lies outside /home and /root, which the research runner's unit does not hide, so a research run could read its repository (/tmp/limen-research-mx7P2G/passwd names the homes)
    ```
- **Fixes 1, 2 and 5** change no mechanism. The split tests check code that round 2 does not change, as the combined
  tests did, and they pass.

## Deviations from the ticket

1. **The hand-off's cap.** The ticket names a cap only for the end file. The hand-off reader uses the same
   `research-end-bytes` cap, and the registry entry says so ("the runner reads no larger hand-off").
2. **Collected hand-offs.**
   - The scan removes the hand-off of a run that is already collected, with the line
     `removed the hand-off of run <n> …, which is collected`. This finishes a scan that stopped between collecting and
     removing.
   - The runner skips a hand-off whose run is collected. Without these two guards, such a run would run again.
3. **An end of another role.** The scan collects an end file whose `role` is not its hand-off's as `failed`, kind
   `internal`, as it does an end the reader rejects. The collected end of a rejected file has `startedAt` null.
4. **The queue is read whole.** `readQueuedRequest` reads `queue/` with a plain read and the boundary validator, not
   the capped read. Only the scan writes that folder, and the runner's unit sees it read-only (Decision 7).
5. **B12 scope.** B12 checks every absolute registered root, not only lines that hold `.limen/`.
6. **Extra files written.**
   - Pi's stderr goes to the job folder's `log`. A failed write of it, or a failed deadline steer, is named and the
     runner exits 4 after the end file.
   - A role with no entry in the role table fails the run, kind `launch`. This path is defensive: the hand-off reader
     accepts only research roles.
7. **Two more docs sentences** name the new refusal, so each stays true (D-121): `docs/seat/README.md` → `## Engine`
   (the install refuses while the runner runs), and `docs/seat/agent-setup.md` → `## Upgrade` step 1 (the deployment
   refuses so too).
8. **Decision 10 (1)–(8)** is carried out as settled.
9. **The B12 test's root is fixed (Decision 11).** The test of the B12 refusal now registers `/srv/agents/project`. It
   no longer registers a folder of the fixture, so its result no longer depends on where the temporary folder lies.
   The test makes no folder for it, so it writes nothing outside the fixture. The registry reader takes a missing root
   for "not a project", and the check refuses such a root as it refuses a project. The root mirrors the fixture's
   `/home/agents/project`, which need not exist either. The test still proves the refusal, for both `install` and
   `units`, and its exact message names the root and the registry.
10. **A failure of the record after the end is named in the journal too (Decision 12 (3)).** Decision 12 (3) asks
    that a failed `transition` be named in the job's `log`. `sideProblem` also adds it to the runner's problems, so
    the seat tool prints it and exits 4 after the end file is written, as it does for a failed write of the log or
    of the deadline steer (Deviation 6). The job's `log` lies in the work folder, which the next run removes once the
    scan has collected the run. A note only there would be lost, which T-01 rules out. An unreadable record at a
    `quota` end is named in the same two places.
11. **The record's reset is read only at a quota end (Decision 12 (3)).** Decision 12 (3) names the order of the end
    file and `transition`. In round 1, every run also read the record for its reset before it wrote the end file, so
    a broken record lost the end there first (the failure in Fails before). The read is now made only for a `quota`
    end, and a record that does not read gives no recorded reset. Without this, the decision's "a record the engine
    rewrote or broke cannot lose the run's real end" would not hold.
12. **The B12 sentence of `docs/seat/README.md`** (install step 2) now says how a root is checked, so it stays
    complete (D-121).

## Unmeasured

- **The sandbox and the login on the seat.** Not measurable here, and no M-NN covers them; this is seat step 8.2
  (T-28 (5)). It covers:
  - every directive of `limen-research-run.service`, including `RestrictAddressFamilies=` for Node and Claude Code,
    `ProtectProc=invisible` and the `-` prefixes;
  - `systemd-analyze verify` and `security`;
  - the hidden paths;
  - Claude Code keeping its login under `CLAUDE_CONFIG_DIR`, and the login command in `docs/seat/README.md` step 4;
  - `cgroup.procs` of the real unit holding the runner alone after a clean run;
  - one question end to end.
- **The reset time on the real bridge.** Whether `kendex:rate-limit` fires for the 5-hour limit in a research run is
  E-9's seat check. Failure kinds of research runs: `unmeasured` (M-11).

## Open points

- **A linked work folder.** The engine can replace its own work folder with a symbolic link while it runs. The scan
  then reads `end.json` through the link, and a later reap writes through it to a folder the research account can
  write. Both stay within the ticket's accepted risk of a forged end. The runner's removal never follows the link.
- **`test/hook/entry.test.ts`.** Its `SESSIONS` list does not name the research set. That set is a subset of a job's,
  so the test still covers every hook.
- **Deployments while research runs.** While questions run, the runner is `activating` for up to 180 minutes per run,
  and a deployment or engine install must be retried in the minute between runs. The refusal's `next` says so.
- **A run the timer starts during a deployment** (review round 1, note 4; no change, as `review.md` decides).
  - `refuseWhileResearchRuns` asks once, before the fetch, and the runner's timer stays enabled.
  - So a run the timer starts during the checkout or the units step can load two releases.
  - This is B17 as the ticket words it, in the shape of the running-job check. It is for the seat steps of 8.2.
- **A report given only in `finish`'s handoff** (review round 1, note 6; no change, as `review.md` decides).
  - A researcher may put its report in the `finish` tool's handoff and say nothing more. The run then ends `exit`
    with no report.
  - Decision 3 takes the report from the stream's last assistant text, and the researcher's prompt asks for the
    final message.
  - The question run of step 8.2 shows whether this happens.
- **A `/home` that is itself a link.** B12 compares the real path of a root with `/home` and `/root` as written. On a
  system where `/home` is a link, such as `/home` → `/var/home`, every existing root would be refused, and the
  refusal would name both paths. This was not checked for the seat. No test here can make `/home` a link, since that
  needs root. The install of step 8.2 would show it.
- Review round 2 (`review.md` → Round 2, notes 2–4), left here (D-092): three tests still combine mechanisms
  (`test/research/engine-run.test.ts:246`, `test/seat/research-account.test.ts:672`, `test/research/runs.test.ts:171`);
  three rewrapped comments end on a short line (`src/config.ts:14`, `src/job/job-slots.ts:6`,
  `seat/engine-setup.ts:307`); the runner reads `cgroup.procs` once at Pi's exit, so a tool child that exits a moment
  later turns a timeout end into `reaped` (guessed; step 8.2). The course check of 2026-12-11 puts the research
  module's future to Adrian (`evidence/course-2026-12-11.md`), so no ticket takes them yet.
