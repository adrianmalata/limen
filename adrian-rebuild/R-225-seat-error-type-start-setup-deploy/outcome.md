<!-- PL: Wynik R-225 (15.12): narzędzia seata startu koordynatora, konfiguracji GitHuba, wdrożenia,
odczytu limitu i kontraktu bridge'a oraz wspólne konta, biegnące joby, strażnik `main` i odczyt pliku rzucają teraz
`LimenError` z klasą, kodem i krokiem na końcu komunikatu, a jeden renderer `failureOutcome` w `seat/tool-outcome.ts`
kończy każde narzędzie seata komunikatem i linią końcową T-02 (do R-226 także stary `SeatFailure`). Doszły N6 (wyjście
4 z `PATH_UNREADABLE` przy nieczytelnej ścieżce walidacji GitHuba), N9 (status Pi 126–255 dostaje klasę) i N12
(nieczytelny plik tras ma krok ponownego zapisu kopii, rozpoznany po przyczynie błędu). Stan: zamknięty 15.12;
bramka sesji głównej zielona (4306/4306, narzędzia 872/872), `fails-before.mjs` z kodem 0, recenzja PASS w rundzie 1. -->

# R-225 outcome

## What was done

1. **One renderer** (Change 1, Decision 1). `seat/tool-outcome.ts` gains `failureOutcome(error)`, which gives a seat
   tool's exit code and its stderr text:
   - a `LimenError`: its message through `printable(…, "keep")`, then `finalLine` of `src/outcome.ts`
     (`class`, `code`, `next`), exit `EXIT_CODES[class]`;
   - a `SeatFailure` (R-226's tools): the two lines and exit code of today, unchanged;
   - any other value: `internal error: ` and `inspect(value)` (its stack), then the final line
     `{"class":"internal","code":"INTERNAL","next":null}`, exit 5.

   All ten entry points use it in place of their own `if`: `alerts.ts`, `bridge-contract.ts`, `coordinator.ts`,
   `deploy.ts`, `egress.ts`, `engine-setup.ts`, `github-setup.ts`, `owner-channel.ts`, `research-account.ts`,
   `usage-poll.ts`. Each keeps what it says before the failure (the start tool's lines on stderr, deploy's checked list
   and the setup's lines on stdout, the usage poll's line on stdout) and its `hidden` filter (alerts, usage poll) over
   the whole stderr. `tool-outcome.ts` also gains `unreadablePath(path, error, step)`, the constructor of
   `PATH_UNREADABLE` that `requiredText`, `running-jobs.ts`'s `unreadable`, `main-watch.ts`'s entry reads and
   `github-setup.ts` use; `main-watch.ts:785-788`, the read of the watch folder itself, builds the same code with its
   own words, "cannot read the watch folder …" (review round 1, note 2). Its header says the new state and that R-226
   ends `SeatFailure`.
2. **The nine files throw Limen's error type** (Change 2, Decision 2). Every `new SeatFailure` of the nine files is a
   `LimenError` through `refused`, `usageError`, `environmentError`, or `new LimenError` (class `transient`, and the
   rewraps that keep a code). Each message keeps the site's words without a code at its start, and the step joins its
   last line after `; `; every `next` is `null`, since no step of these tools is a `limen` command. The codes and their
   sites are listed below. `coordinator.ts`'s `asSeatFailure` became `withStep`, which keeps the class and the code of
   a Limen error of `src/`, joins the start's step to its message and keeps the error as its cause, as `countedRecord`
   does. `deploy.ts`'s rollback (`returned`, `unitsBack`) and `github-setup.ts`'s `changed` test for `LimenError`. The
   bridge contract's private `FileFailure` class became `fileFailure`, a `LimenError` of the reader's class and code
   with the contract's step. None of the nine files names `SeatFailure` (AC-3).
3. **N6** (Change 3). `github-setup.ts` gains `readOf(path, read, step)`: every read of the validate that follows an
   earlier read of the same path, so that no missing path explains its failure, ends with `PATH_UNREADABLE` (exit 4)
   naming the path and the reason: `sharedPart`'s `stat`, `rootOnly`'s `realpath`, `rootNode`'s `realpath` and
   `readlink`, `requireKeySource`'s `lstat`, `requireReal`'s and `requireRealGrants`' `realpath` (the last with the
   words it had). `unlessMissing` and the other reads that were already exit 4 now throw the same code.
4. **N9** (Change 4, Decision 4). `piEnd` returns a status of 0–125; 129–255 end with `PI_SIGNALLED` naming the signal
   by `os.constants.signals` (`SIGTERM (15)`), or `signal <n>` for a number Node does not know, and the status; 126–128
   end with `SCOPE_FAILED` naming the status; both class `environment`, with `run <the start>` as their step. A Pi that
   a signal ended with no status and a scope that could not run keep their codes and steps.
5. **N12** (Change 5, Decision 3). `readRoutes` (`src/project/routes.ts`) throws `new LimenError({ …, cause: error })`
   for both codes, so the read's system error is the cause. The start tool tells the case by `codeOf(error.cause)`, never
   by the words: its step is "as root, write the project's published copy again so this account can read `<file>`
   (`COPY_INSTALL`, step 5.1 of the deployment), then run `<start>`". Every other `COORDINATOR_ROUTE` keeps the owner's
   step.
6. **Tests** (Change 6). The tests of the nine files that read a `next:` line or a code at the message's start read the
   final line through `readOutcome` of the tests' reader, `test/final-line.ts` (which checks the class against the exit
   code) and the step at the end of the message's last line; `test/seat/accounts.test.ts` expects a `LimenError` with
   `ACCOUNT_MISSING`. Tests of R-226's tools that read a converted shared failure read the new text: `alerts.test.ts`
   and `egress.test.ts` (missing account) and `engine-setup.test.ts` (the running-job list, whose last line now ends
   with the step). New and changed tests are listed under "Fails before".
7. **Docs and comments** (Change 7). `docs/seat/README.md` (Coordinator) and `docs/setup.md` (the start's step 9) say
   that the tool ends with Pi's status from 0 to 125, that 129–255 end with `PI_SIGNALLED` and 126–128 with
   `SCOPE_FAILED`, exit 4, and that a failure ends with the message, its step at the end, and the final line with `next`
   null; both also name the step of an unreadable routes file (the start's step 6 in `docs/setup.md`). `START_ENTRY`'s
   comment says the tool's own codes are Limen errors thrown in `seat/`, outside the scans of `src/` (D-075).
8. **Ratchets** (Change 8). No count of `test/structure.test.ts` changed: the handlers this ticket touched all rethrow
   (the scan counts none of them), the entry points keep their one catch each, and no cast was added or removed.
   `node --test test/structure.test.ts` passes with every baseline as it was.

## Codes and their sites

Lines are at the working tree of this change. "src" marks a code `src/` already uses for the same failure (Decision 2).

| Code | Class | Sites |
|---|---|---|
| `PATH_UNREADABLE` | environment | `seat/tool-outcome.ts:55` (`unreadablePath`), `:91` (`requiredText`, also through `github-setup.ts:180, 596, 600, 611, 612`, `running-jobs.ts:165`, `bridge-contract.ts:68, 69`); `seat/running-jobs.ts:205` (`unreadable`, called at `:168`, `:173`, `:198`, `deploy.ts:298`); `seat/main-watch.ts:785`, `:835`, `:855`; `seat/github-setup.ts:293` (`unlessMissing`), `:305` (`readOf`, called at `:315`, `:338`, `:361`, `:366`, `:417`, `:480`, `:495`), `:436`, `:440`, `:529` |
| `ACCOUNT_MISSING` | refused | `seat/accounts.ts:46` |
| `RESEARCH_RUNNING` | refused | `seat/running-jobs.ts:72` |
| `CHECK_FAILED` (src) | environment | `seat/running-jobs.ts:77` (`systemctl is-active` fails); `seat/github-setup.ts:271` (`id -nG` fails) |
| `NO_REGISTERED_PROJECT` | environment | `seat/running-jobs.ts:131` |
| `JOBS_RUNNING` | refused | `seat/running-jobs.ts:155` |
| `NO_PROJECT_REGISTRY` | environment | `seat/running-jobs.ts:181` |
| `WATCH_FOLDER_INVALID` | refused | `seat/main-watch.ts:771` (`refuse`, thrown at `:777`, `:794`, `:812`, `:819`, `:826`, `:839`) |
| `STEP_FAILED` (src) | environment | `seat/main-watch.ts:872` (`makeWatchFolder`); `seat/github-setup.ts:798` (`changed`), `:809` (`step`) |
| `BAD_ARGUMENT` (src) | usage | `seat/coordinator.ts:112`; `seat/github-setup.ts:128`, `:156`, `:215`, `:222`, `:243`; `seat/deploy.ts:284`; `seat/usage-poll.ts:110`; `seat/bridge-contract.ts:62` |
| `UNKNOWN_COMMAND` (src) | usage | `seat/github-setup.ts:129` |
| `PI_SIGNALLED` (kept) | environment | `seat/coordinator.ts:180` (status 129–255), `:192` (signal, no status) |
| `SCOPE_FAILED` (kept) | environment | `seat/coordinator.ts:186` (status 126–128), `:197` (scope could not run) |
| `PROXY_NAMES_MISSING` (kept) | environment | `seat/coordinator.ts:247` |
| `BAD_PROJECT_ROOT` (kept) | usage | `seat/coordinator.ts:258` (`badRoot`, thrown at `:275`, `:280`, `:283`, `:297`) |
| `COORDINATOR_ACCOUNT` (kept) | environment | `seat/coordinator.ts:312` |
| `COORDINATOR_AGENT_FOLDER` (kept) | environment | `seat/coordinator.ts:358` |
| the code of `src/` (kept) | its own | `seat/coordinator.ts:221` (`withStep`, at `:115` `MISSING_TOOL`/`NODE_VERSION`/`MISSING_FEATURE`, `:121` `GIT_FAILED`, `:126` `NO_PUBLISHED_COPY`/`BAD_DATA`, `:130` and `:132` `ENGINE_UNSAFE`/`ENGINE_MISSING`/`BRIDGE_MISSING`, `:140` `COORDINATOR_ROUTE`, `:148` `COORDINATOR_LIVE`/`BAD_DATA`); `seat/bridge-contract.ts:38` (`fileFailure`, at `:98`, `:106`, `:119`: `BAD_DATA`, `BRIDGE_UNMAPPED`) |
| the code of `placeUnitFiles` (kept, e.g. `UNITS_INVALID`) | environment | `seat/github-setup.ts:771` |
| `NOT_ROOT` | refused | `seat/github-setup.ts:159`, `:173` |
| `BAD_ACCOUNT_NAME` | usage | `seat/github-setup.ts:226` |
| `BAD_APP_ID` | usage | `seat/github-setup.ts:232` |
| `BAD_KEY_PATH` | usage | `seat/github-setup.ts:235` |
| `BAD_REPOSITORY` | usage | `seat/github-setup.ts:246` |
| `WORKER_NOT_OWN_ACCOUNT` | refused | `seat/github-setup.ts:254` |
| `KEY_IN_WORKER_HOME` | refused | `seat/github-setup.ts:260` |
| `WORKER_HAS_SUDO` | refused | `seat/github-setup.ts:275` |
| `ROOT_FILE_UNSAFE` | refused | `seat/github-setup.ts:388` |
| `MISSING_TOOL` (src) | environment | `seat/github-setup.ts:403` |
| `KEY_SOURCE_UNSAFE` | refused | `seat/github-setup.ts:419` |
| `REGISTRY_MISSING` | refused | `seat/github-setup.ts:433` |
| `NOT_REAL_PATH` | refused | `seat/github-setup.ts:481`, `:497` |
| `POLLER_ENTRY_UNSAFE` | refused | `seat/github-setup.ts:539` |
| `PIN_NOT_REGISTERED` | refused | `seat/github-setup.ts:554` |
| `POLLER_ACCOUNT_MISSING` | environment | `seat/github-setup.ts:614` |
| `SUDO_POLICY_INVALID` | environment | `seat/github-setup.ts:744` |
| `RELEASE_UNSAFE` | environment | `seat/deploy.ts:189` |
| `SERVICE_ACCOUNT_MISSING` | environment | `seat/deploy.ts:263` |
| `FETCH_FAILED` | transient | `seat/deploy.ts:306` |
| `NOT_ON_BRANCH` | refused | `seat/deploy.ts:323` |
| `CHECKOUT_DIRTY` | refused | `seat/deploy.ts:340` |
| `GIT_FAILED` (src) | environment | `seat/deploy.ts:367`, `:490`, `:507` |
| `VERIFICATION_FAILED` | environment | `seat/deploy.ts:469` |
| the code of the failure after the checkout (kept) | environment | `seat/deploy.ts:416` (`returned`) |
| `USAGE_UNWRITTEN` (kept) | environment | `seat/usage-poll.ts:152` |
| the poll's codes (kept): `NO_CREDENTIALS`, `CREDENTIALS_UNREADABLE`, `NO_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_REFUSED`; `ENDPOINT_UNREACHABLE`, `ENDPOINT_STATUS`, `ANSWER_INVALID` | environment; transient | `seat/usage-poll.ts:164` |
| `BRIDGE_MISMATCH` | refused | `seat/bridge-contract.ts:80` |
| `INTERNAL` (src) | internal | `seat/tool-outcome.ts:45` (the renderer, any value that is no Limen error) |

## Proof

All from the repository root, with the gate's private TMPDIR for single `node --test` runs.

| Command | Exit | Counts |
|---|---|---|
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-225.gate` | 0 | 4306 / 4306 pass (`npm run check`), tools 872 / 872 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |
| AC-1: `node --test test/seat/coordinator.test.ts test/seat/github-setup.test.ts test/seat/deploy.test.ts test/seat/main-watch.test.ts test/seat/usage-poll.test.ts test/seat/accounts.test.ts test/seat/bridge-contract.test.ts` | 0 | 194 / 194 pass |
| AC-2: `node --test test/seat/alerts.test.ts test/seat/egress.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/seat/research-account.test.ts test/project/routes.test.ts test/outcome.test.ts` | 0 | 391 / 391 pass |
| AC-3: `git grep -n -e SeatFailure -- seat/coordinator.ts … seat/running-jobs.ts` | 1 | no line |
| AC-4: `git grep -n -e 'instanceof SeatFailure' -e 'internal error: ' -- seat/alerts.ts … seat/usage-poll.ts` | 1 | no line |
| AC-5: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 139 / 139 pass |
| AC-6: `npx tsc --noEmit` | 0 | |
| AC-7: `npx biome check --error-on-warnings seat src/project test/seat test/project` | 0 | 74 files |

The first gate run exited 1 with two failures. `D-046 (3): no test file but the reader … reads the final line through
src/outcome.ts` (`test/final-line.test.ts`) was this change's: six new test helpers imported `readOutcome` and
`outputText` from `src/outcome.ts`; they now import them from the tests' reader, `test/final-line.ts`, which also checks
each `next`. `UNLANDED_WORK: a repair spawn on a candidate's own branch …` (`test/cli/spawn.test.ts`) ended with
`WRAPPER_NOT_READY` ("detached wrapper did not start (it did not leave starting within 10 s)") after 17,992 ms, while
`check.mjs` and two waiting loops of mine ran beside the gate. The spawn's path runs `src/project/routes.ts`, which this
change touches only in the error path of `readRoutes`. Alone the file passed (`node --test test/cli/spawn.test.ts
test/final-line.test.ts`: exit 0, 190 / 190, that test in 9,173 ms), and the second gate run, with nothing beside it,
is the one above.

## Fails before

The main session's run, after its own gate (`gate.mjs --out node_modules/.rebuild-review/R-225.main.gate` → exit 0,
4306/4306, tools 872/872): `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-225.main.fails`
→ exit 0 (the changed files fail at HEAD as expected): 457 tests, 376 pass, 73 fail, 8 skipped, the same counts as the
implementer's run (`R-225.fails-before`); each new test below is among the failures (`✖` lines of the run's file) (engine-setup's tests that need the
vendor copy or a read-only folder, skipped at HEAD and after). The failing files: `test/seat/coordinator.test.ts` 27,
`usage-poll.test.ts` 21, `deploy.test.ts` 9, `bridge-contract.test.ts` 5, `github-setup.test.ts` 4,
`engine-setup.test.ts` 2, and one each in `accounts.test.ts`, `alerts.test.ts`, `egress.test.ts`, `owner-channel.test.ts`
and `test/project/routes.test.ts`. Most of them read a final line that HEAD does not print. The new tests of Change 6,
each with its failure at HEAD:

- N6, `test/seat/github-setup.test.ts`: "PATH_UNREADABLE: the install with a registered project whose realpath fails
  with EACCES exits 4 naming the path, and changes nothing": `internal error: Error: EACCES: permission denied, realpath
  '<root>/srv/project'` … `5 !== 4`.
- N9, `test/seat/coordinator.test.ts`: "PI_SIGNALLED: a Pi that exits 143 or 129, 128 plus the number of SIGTERM or
  SIGHUP, ends the tool with exit 4 naming the signal and the status": the exit codes were `[143, 129]`, expected
  `[4, 4]`; "SCOPE_FAILED: a scope that exits 126 ends the tool with exit 4 naming the status, with the start again as
  its step": `126 !== 4`.
- N12, `test/seat/coordinator.test.ts`: "COORDINATOR_ROUTE: a routes file of the copy that the account cannot read exits
  4 naming it, with root's new write of the copy and the start as its step, and runs nothing": `the final line on
  stderr: expected JSON, got "next: the owner sets the coordinator entry of <copy>/.agents/limen/routes.json …"`, the
  owner's step for a file root must write again; and `test/project/routes.test.ts`: "the refusal of a routes file that
  cannot be read keeps the read's system error as its cause, for a job's route and for the coordinator's": the causes
  were `undefined`, expected `EISDIR`.
- A final line whose class matches the exit code and whose code is the site's, one per tool with an entry point: the
  start tool (every code test of `coordinator.test.ts`, e.g. "BAD_DATA: a registration that is no registration …"), the
  GitHub setup ("NOT_ROOT: the install refuses a run that is not root's …"), deploy ("JOBS_RUNNING: a job its spawner
  still sets up refuses the deployment …", "NOT_ON_BRANCH: …", "CHECKOUT_DIRTY: …", and the entry point's own run, "the
  entry point exits 2 with the final line of a usage error …"), the usage poll (each code of `FAILURES`,
  "USAGE_UNWRITTEN: …", the usage error), the bridge contract ("BRIDGE_MISMATCH: …", "BAD_DATA: …", "BRIDGE_UNMAPPED:
  …"): each fails at HEAD reading a final line that is not there.
- A tool of R-226 meeting a converted shared failure: `test/seat/owner-channel.test.ts` "PATH_UNREADABLE: install with
  a password file it cannot read exits 4 naming the file, with its final line, and runs nothing": `the final line on
  stderr: expected JSON, got "next: make <dir>/passwd readable, then run node /opt/limen/seat/owner-channel.ts install
  --account owner-test"`; `alerts.test.ts` and `egress.test.ts` "ACCOUNT_MISSING: install refuses … when the account
  does not exist …": the stderr held the `next:` line and no final line.
- The internal error: `test/seat/coordinator.test.ts` "an unexpected exception ends the tool with exit 5, the error on
  stderr and the final line of class internal, and runs and registers nothing": `the final line on stderr: expected
  JSON, got "    at async Test.processPendingSubtests (…)"`, the last line of the stack.

## Deviations from the ticket

1. **The usage poll's own failure is thrown.** The poll's failed request was no `SeatFailure`: `pollRun` returned its
   exit code with a `<code>: <detail>` and a `next:` line. Change 6 has its tests read the final line instead of that
   `next:` line, so `pollRun` now throws a `LimenError` of the poll's code (class `environment` for the login's codes,
   `transient` for the rest, as the exit codes were), with the renewal or the timer's step at the message's end, and
   pushes its `usage not read (…)` line to stdout first, as before. `usage.json` and the exit codes do not change.
2. **A usage error that ends with the usage lines has no other step.** `github-setup.ts`'s `usage` and the usage poll's
   usage error print what is wrong, then the usage lines, whose first command was the old `next:`; joining that
   command again after `; ` would print it twice, so the usage lines are the step. The start tool's, deploy's and the
   bridge contract's usage errors join their step (`in the coordinator's Herdr pane: …`, `run node …/deploy.ts <the
   full SHA …>`, `run node seat/bridge-contract.ts …`).
3. **A failure inside deploy's checkout switch gets its step from `returned`.** The steps of `gitText`, `headOf`,
   `verify` and `ran` are optional, and inside `switchTo` they are left out, so the rollback's message ends, after the
   lines that say where the checkout is, with one step: the same command again, or the return by hand when the
   checkout did not come back (the Risk's "ends with it on its last line"). A git that cannot start inside the switch,
   whose own step named root's PATH, now gets that general step; its message still says git could not run.
4. **Steps that were a bare command read as a step.** Where the old `next` was only a command (the start's own
   `retry` after `PI_SIGNALLED` and `ENGINE_UNSAFE`, `checkOwnRoot`'s start of the found root, deploy's and the bridge
   contract's usage), the joined step is `run <command>`. The worker of uid 0 (`WORKER_NOT_OWN_ACCOUNT`), whose old
   `next` was the same failing command, now says "name such an account with --worker, then run the setup again", so
   `requireWorker` lost its unused `again`.
5. **`checkOwnRoot` takes the root it compares.** `withStep` would have joined "fix git" to the start's own
   `BAD_PROJECT_ROOT`, now a Limen error too, so `withStep` wraps `checkoutRoot` alone and `checkOwnRoot(root, found)`
   compares outside it.
6. **The N6 test makes `realpath` fail through a mock.** A path whose earlier `lstat` or `stat` passed cannot fail
   `realpath` by its modes (both walk the same folders), so the test makes `node:fs/promises`' `realpath` reject with
   `EACCES` for one registered project (`t.mock.method` with `syncBuiltinESMExports`, as `test/hook/steering.test.ts`
   does for `child_process`) and restores it after the test.
7. **The tests read the final line through the tests' reader.** Change 6 names `readOutcome` of `src/outcome.ts`;
   D-046 (3)'s scan (`test/final-line.test.ts`) lets only `test/final-line.ts` and `test/outcome.test.ts` import it,
   so the seat tests import `readOutcome` and `outputText` of `test/final-line.ts`, which calls it and checks `next`.
8. **Two test names avoid two identifiers and a shared code's prefix.** The routes test names no code (T-29 allows one
   identifier), and deploy's entry-point test does not start with `BAD_ARGUMENT:`, which the registry's snapshot scan
   would read as a refusal test of a shared code (`WITHOUT_SNAPSHOT` may only shrink).

## Unmeasured

None: every change runs in the tests above; the start tool on the seat, with a real Pi that exits 143, is the same
`piEnd` the fake runner drives.

## Open points

- `namedRoot`'s `realpath` and `checkAccount`'s `statSync` in the start tool still let a system error other than a
  missing path end as an internal error (exit 5, now with its final line). Neither is named by N6, N9 or N12; a later
  part of R-082 can type them as the setup's reads are typed here.
- `test/cli/spawn.test.ts`'s "UNLANDED_WORK: a repair spawn on a candidate's own branch …" ended once with
  `WRAPPER_NOT_READY` under the load of a gate run with other processes beside it (Proof); its 10-second wait for the
  wrapper is the cause the message names, and this change does not touch the wrapper's start.
