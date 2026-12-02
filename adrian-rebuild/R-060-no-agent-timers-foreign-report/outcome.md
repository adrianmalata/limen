<!-- PL: Wynik R-060 (noc 2.12, przy `cb90a59`, cztery przebiegi implementera; bramka sesji głównej 2143/2143,
`fails-before` exit 0, recenzja PASS w rundzie 2; stan: zamknięty): strażnik pomyłek `timerRefusal`
w hooku `communication` odmawia w każdej sesji `crontab`, `at` i `systemd-run --on-calendar`; sweep co przebieg pisze
`~/.limen/foreign-work.json` (obce timery, crontab, `at`, silniki poza scope'ami jobów i żywego koordynatora), pokazuje
go w `limen seat sweep --status` i niczego nie zatrzymuje; dzwonek wysyła `seat unattributed-engine <pid>` raz na pid
i czas startu; `--install` w scope'ie joba odmawia `SWEEP_IN_JOB`. Drugi przebieg dokończył drzewo pierwszego: hook
czyta komendę przez `piBashInput` (T-32 (4)), doszły testy ścieżek błędu i poprawki komentarzy. Trzeci przebieg
(decyzja 8) dopisał nowe pokrętło testów `LIMEN_PROC_ROOT` do listy `PLANT_NAMES` w `test/s1-spawn.test.ts`, na
której padła bramka sesji głównej. Czwarty przebieg (decyzja 9, poprawki
F1–F3 po rundzie 1 recenzji) dodał same testy: tabelę sześciu przypadków hooka, test pominięcia procesu innego konta
(z eksportem `accountProcess`) i osobny test linii `found foreign work`, każdy widziany najpierw na czerwono przy
wyłączonym mechanizmie. -->

# R-060 outcome

## Done

The first implementer run made Changes 1–5 and stopped on the five-hour limit before it wrote this file; the second
run reviewed that working tree against `ticket.md` → `## Change`, `## Acceptance` and `## Decisions`, kept it, and
made the fixes of item 7; the third run, after the main session's gate (Decision 8), made the test fix of item 8; the
fourth run, after review round 1 (Decision 9), made the test fixes of item 9. Items 1–6 describe the tree as it now
stands, but for the tests of item 5 that item 9 replaces or splits.

1. The timer guard (Change 1, Decision 1). `src/runtime/mistake-guard.ts` gains `timerRefusal(command)` beside
   `sleepRefusal`: over the simple commands of `simpleCommands` (the one reader of a shell call), with the opening
   words of a body or a wrapper taken off (`if`, `then`, `do`, `while`, `nohup`, `exec`, `env`, `timeout N`,
   assignments), it refuses the first call whose program, by any path or quote, is `crontab` or `at`, or `systemd-run`
   with a word `--on-calendar` or `--on-calendar=…`; the command word at a call's start only, so `git log --at`,
   `echo at noon`, `atq` and `man systemd-run` pass (`## Risk`). The reason names the call and T-42's reason, then
   what to do: "Refused `<call>`: a session of Limen makes no timer, crontab entry or at job, since the work it
   schedules would run later, outside every check of Limen. Do the work now, or name what should run later in your
   reply." The module's header names both guards mistake guards and no boundary (A-029, z. 14, AC-6). `hook/
   communication.ts`, which coordinator and job sessions both load, registers a `tool_call` handler (`refuseTimers`)
   through `recorded` that returns `{ block: true, reason }`. The A-083 scan of `test/structure.test.ts` exempts
   exactly one line, the guard's `TIMER_RUNNER = "systemd-run"`, and asserts that the exemption stays one.
2. The report (Change 2, Decisions 5 and 6). `src/runtime/foreign-work.ts` (new) is the one module of the report:
   `gatherForeignWork(projects, now)` lists the user timers other than `limen-sweep.timer` and `limen-usage.timer`
   (`SWEEP_TIMER`, `USAGE_TIMER`), the `crontab -l` lines that are neither blank nor a comment, the `atq` lines, and
   each engine process of the account whose cgroup is neither a `limen-job-*` scope (`jobOfScope`) nor the scope of a
   coordinator whose registration is live (`liveRegistration` per registered project, matched with `coordinatorOfScope`
   and `coordinatorId`, Decision 5); an engine is a program named `pi` or `claude` by any path, or Node with Pi's
   `pi-coding-agent/…/cli.(m)js` or Claude Code's `claude-code/…/cli.(m)js` among its words (`engineOf`, Decision 6);
   each with pid, start in clock ticks (`born`, checked with the lock module's `BORN`, now exported), start as an ISO
   time, and its command line cut at 300 characters. A listing that fails (`FOREIGN_LISTING_FAILED`), a registration
   that does not read and a process tree that does not read are named under `unread` and returned as failures; the other
   readings are still made. `writeForeignWork` writes `~/.limen/foreign-work.json` whole with `atomicWrite` (version 1);
   `readForeignWork` gives undefined for ENOENT, `BAD_DATA` through `parseJson` and hand-written validators (T-27), and
   `REPORT_UNREADABLE` for any other read failure. The platform adapter gains `accountProcesses()` (from `/proc`, or the
   test knob `LIMEN_PROC_ROOT` in test mode, registered in `src/config.ts`), `userTimers()` (`systemctl --user list-units
   --type=timer --all --plain --no-legend --no-pager`), `crontabLines()` (`crontab -l`; cron's "no crontab for" and a
   host with no cron give none) and `atJobs()` (`atq`; a host with no `at` gives none), in `src/platform/linux.ts`, the
   only code that runs those programs or reads `/proc` (A-083). The sweep run (`src/runtime/sweeping.ts`) writes the
   report after the start queue's cleanup, prints `found foreign work: <n> timers, <n> crontab entries, <n> at jobs and
   <n> engines; limen seat sweep --status lists it` when it found any, and names a failed reading with the run's other
   failures (T-01). `limen seat sweep --status` prints, after the timers' lines, `Foreign work (N) found at <time>;
   Limen stops and removes none of it:` and one line per item, `No foreign work found at <time>`, or `No report of
   foreign work yet; the next run of the sweep writes it`, then one `not read:` line per failed reading, each line with
   control characters escaped (`shownField`) and cut at 100 characters; a report that does not read exits 4 after the
   timers' lines. Nothing it finds is stopped, removed or signalled (A-029, AC-6).
3. The alerts (Change 3, Decisions 2, 3 and 6). `seat/alerts.ts` adds a `ReportEvent` `unattributed-engine` to the one
   list `EVENTS`; each run reads the report beside every registry it read (`reportAlerts`), and sends for each engine
   one line `seat unattributed-engine <pid>` (A-066's fixed fields: project `seat`, the event, the pid; no command
   text, AC-6), keyed by the report's path, the pid, the start and the event, so an engine rings once per pid and start
   time. Timers, crontab entries and `at` jobs ring nothing (Decision 3). A report that does not read is named, fails
   the run, and the other alerts still go. The install grants passage (`--x`) to every folder above the report, which
   the alerts then read by the file's own mode, as they read the records (Decision 6), with a test of the grant.
4. The install (Change 4): `limen seat sweep --install` inside a job's scope refuses with `SWEEP_IN_JOB` before any
   write and before it asks the user manager anything, with its own message ("a job makes no timer").
5. Tests (Change 5): `test/runtime/mistake-guard.test.ts` (the reason's text; twelve refused forms; nine near misses;
   the module test now reads imports through the syntax tree, so an `import(…)` counts, and finds no `process` or
   `globalThis` identifier, T-29); `test/hook/communication.test.ts` (refused in a job, `crontab -e`, and in a
   coordinator's session, `systemd-run --on-calendar`; a passing command and another tool not blocked; a malformed
   command refused, item 7); `test/cli/sweep.test.ts` (a foreign timer, crontab entry and `at` job reported and Limen's
   two timers not; a second run reports them again with the files unchanged, `crontab` called only with `-l`, `atq`
   with no words, and no stop or disable of a unit; engines in a job's scope and in a live coordinator's scope not
   reported, one outside both and one in a dead coordinator's scope reported; `FOREIGN_LISTING_FAILED`; `--status`'s
   lines; `--status` on a report that does not read, item 7; `SWEEP_IN_JOB` for `--install`); `test/seat/alerts.test.ts`
   (one alert per engine and none again on the next run; a report that does not read; the grant);
   `test/structure.test.ts` (the exemption); `test/runtime/foreign-work.test.ts` (new: `engineOf`, the file, the round
   trip, `BAD_DATA`, `REPORT_UNREADABLE`, the `--status` lines); `test/platform/linux.test.ts` (the parsers of a command
   line and of the timer listing, `accountProcesses` on a fake tree, `crontabLines` and `atJobs`); `test/config.test.ts`
   (the new knob). `test/plant.ts` gives every plant a fake `crontab` and `atq` that log their calls, a timer listing in
   the fake `systemctl` (not logged, so a stop or disable still shows), and an empty process tree, so no test reads the
   machine's own.
6. Docs: `docs/commands.md` → "Seat sweep" (the new paragraph "Foreign work", `--install`'s refusal, `--status`'s
   lines); `docs/seat/README.md` → "Alerts" and "Sweep"; `docs/setup.md` → "Hooks" (the guard in every session, a
   mistake guard and no boundary); the registry's `--status` summary.
7. This run's changes to the first run's tree:
   - The hook read the command with the file's lenient `stringField`, so a bash input whose command is not a string
     was passed over. It now reads it through the adapter's guard `piBashInput`, as the wake hook's sleep guard does, so
     such an input is refused as `BAD_DATA` (T-32 (4): never a silent skip; T-25 (1): one reader); new test
     "BAD_DATA: a tool_call of bash whose command is no string is refused, naming the field", seen failing first
     (`## Fails before`).
   - Two error-path tests of what the docs state: "REPORT_UNREADABLE: a report path that holds a folder reads as the
     environment's typed error that names it" and "BAD_DATA: --status with a report that does not read prints the
     timers' lines, then exits 4 naming the file" (T-01: every command has an error-path test). They cover the first
     run's code and change no mechanism.
   - Comments: `TIMER_RUNNER`'s doc said systemd's runner "makes a timer only with `ON_CALENDAR`", which is not so; it
     now says the guard refuses only that option, the one T-42 names, and that the report lists a timer the other
     `--on-*` options make. The last sentence of the guard module's header, which did not parse, is rewritten, and
     fourteen added comment lines of 121–123 characters are wrapped to at most 120 (T-27), with their text unchanged
     but for three one-line docs shortened by a few words.
8. The third run's change (`ticket.md` → `## Decisions` → Decision 8): the main session's gate failed on
   `test/s1-spawn.test.ts` "A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine with
   only the list's names and Limen's, and its log names the dropped ones", because `test/plant.ts` now sets the test
   knob `LIMEN_PROC_ROOT` in every plant's environment, the spawn passes the plant's names in test mode (R-087 (b)),
   and the test's list `PLANT_NAMES` lacked it. The list now names `LIMEN_PROC_ROOT`, in the plant's order after
   `LIMEN_CGROUP`; the test again fails only when the job's environment differs from the list's names and Limen's
   (T-29 (3)). No code changed. `git grep -n "LIMEN_ROOT_TOP" -- test` and a search for the other names of the list
   show one other list of the knobs, `INVENTORY` in `test/config.test.ts`, which already names `LIMEN_PROC_ROOT`
   (item 5).
9. The fourth run's changes (`ticket.md` → `## Decisions` → Decision 9, review round 1): tests, and the one export F2
   needs.
   - F1 (review note 1, T-42's Check): `test/hook/communication.test.ts` "T-42: crontab, at and systemd-run
     --on-calendar are each blocked with the timer guard's reason in a job's session and in a coordinator's" fires the
     hook's `tool_call` with `crontab -e`, `at now + 5 minutes` and `systemd-run --user --on-calendar=daily make` in a
     job's session and in a coordinator's, and compares two objects keyed by case (`<command> in a job's session`), so
     a failure names each case that differs. It replaces item 5's two hook tests (`crontab -e` in a job, `systemd-run
     --on-calendar` in a coordinator), which are two of its six cases. It sets the coordinator's variables once with
     the file's `environment`, which gives each back after the test, and moves between the two kinds of session with
     `assign`, since a coordinator's variables include every name a job's sets.
   - F2 (review note 4): `src/platform/linux.ts` exports `accountProcess`, the reader of one folder of the process
     tree that `accountProcesses` calls; its doc and the module's header say why (a test cannot chown a folder). No
     test knob is added. `test/platform/linux.test.ts` "accountProcess gives nothing for a process folder that another
     account owns" writes the folder of pid 7 and reads it as the uid one above the folder's owner, which gives
     nothing, and as the owner, which gives pid 7, so only the account decides.
   - F3 (taste T-29 (3)): the sweep test "the sweep reports each user timer but Limen's two, each crontab entry and
     each at job in the report of its Limen home" asserts the report only. The new test "a run that finds foreign work
     says in one line how many timers, crontab entries, at jobs and engines, and names limen seat sweep --status"
     asserts that one line, on a run that finds 2 timers, 2 crontab entries, no `at` job and 1 engine, so the line's
     plural, irregular plural, zero and singular forms are each read.
   No other code changed; each mutation of the runs in `## Fails before` was put back.

## Proof

All from the repository root, at `HEAD` `cb90a59`, on the final tree. As D-161 (a) says, I ran the tests of the
scope, `npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-4) and not `fails-before.mjs` (AC-3). The test
counts were read from `node --test`'s summary through `tail` or `grep`; `node --test` exits 1 when a test fails, so a
summary with fail 0 is exit 0.

- AC-1 `node --test test/runtime/mistake-guard.test.ts test/hook/communication.test.ts`: tests 86, pass 86, fail 0.
- AC-2 `node --test test/cli/sweep.test.ts test/seat/alerts.test.ts test/structure.test.ts`: tests 200, pass 200,
  fail 0.
- The other tests of the changed modules: `node --test --test-concurrency=4 test/runtime/foreign-work.test.ts
  test/platform/linux.test.ts test/config.test.ts test/lock.test.ts test/plant.test.ts test/runtime/pi-api.test.ts
  test/hook/wake.test.ts test/help.test.ts test/registry.test.ts`: tests 218, pass 218, fail 0.
- Earlier in this run, before item 7's hook line, its three tests and the comment wraps (since then only those
  changed): `node --test --test-concurrency=4 test/help.test.ts test/registry.test.ts test/hook/wake.test.ts
  test/plant.test.ts test/lock.test.ts test/templates.test.ts test/cli/old-names.test.ts test/cli/status.test.ts
  test/s9-housekeeping.test.ts`: tests 194, pass 194, fail 0; `node --test --test-concurrency=4
  test/runtime/reap.test.ts test/runtime/resuming.test.ts test/runtime/pruning.test.ts
  test/runtime/coordinator-registration.test.ts test/project/seat.test.ts test/platform/systemd-units.test.ts
  test/platform/requirements.test.ts test/seat/deploy.test.ts test/seat/units.test.ts test/seat/coordinator.test.ts
  test/seat/main-watch.test.ts test/integrations/coordinator-refusals.test.ts`: tests 209, pass 209, fail 0.
- `node --test --test-concurrency=4 test/cli/abandon.test.ts test/cli/github.test.ts test/cli/stats.test.ts`, run
  with the shell's `TMPDIR` (`/tmp`), not the gate's: tests 109, pass 86, fail 23, every failure in
  `test/cli/github.test.ts`. One of them run alone for its message, "github poll skips a project root has pinned no
  repository for, says so on its line, and asks no GitHub API": `unsafe owner or permissions on /tmp`,
  `{"class":"environment","code":"GITHUB_CONFIG","next":"limen github doctor"}`, from `privatePath` in
  `src/integrations/github-poller.ts`, which refuses a parent folder that a group or others may write, and `/tmp` is
  mode 1777. That is why `adrian-rebuild/tools/gate-env.mjs` runs the gate with a private `TMPDIR` (its summary says
  so). I did not run the file under that `TMPDIR`: the command was refused by the permission system here. Open point 1.
- `npx tsc --noEmit`: exit 0, no output.
- AC-5 `npx biome check --error-on-warnings .`: exit 0 ("Checked 354 files in 805ms. No fixes applied."; its run
  before that asked for one assertion of the new hook test on separate lines, which I changed by hand).
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0 ("Checked 36 files in 293ms. No fixes applied.");
  `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 484 files; ticket folders: 111; changes: 97 entries;
  0 errors"). Both ran after this file was written.
- Comment widths: `git diff -U0 -- hook src seat test | grep -E '^\+[^+].{120,}$'`, without string and test-name
  lines, lists no line; in the two new files only two test names and one template string pass 120.
- The third run (item 8), after its one-line change to `test/s1-spawn.test.ts`, on the same tree otherwise:
  - `node --test test/s1-spawn.test.ts`: tests 18, pass 18, fail 0.
  - AC-1 `node --test test/runtime/mistake-guard.test.ts test/hook/communication.test.ts`: tests 86, pass 86, fail 0.
  - AC-2 `node --test test/cli/sweep.test.ts test/seat/alerts.test.ts test/structure.test.ts`: tests 200, pass 200,
    fail 0.
  - `node --test test/config.test.ts test/runtime/foreign-work.test.ts test/platform/linux.test.ts`: tests 66, pass 66,
    fail 0.
  - `npx tsc --noEmit`: exit 0, no output. AC-5 `npx biome check --error-on-warnings .`: exit 0 ("Checked 354 files
    in 782ms. No fixes applied."). `node adrian-rebuild/tools/check.mjs` and `npx biome check --error-on-warnings
    adrian-rebuild`: exit 0, both run after this file was written (their output in the reply to the main session).
  - Not run, by D-161 (a): the gate (AC-4) and `fails-before.mjs` (AC-3).
- The fourth run (item 9), on the final tree, after every mutation of `## Fails before` was put back:
  - AC-1 `node --test test/runtime/mistake-guard.test.ts test/hook/communication.test.ts`: tests 85, pass 85, fail 0
    (two hook tests became one).
  - AC-2 `node --test test/cli/sweep.test.ts test/seat/alerts.test.ts test/structure.test.ts`: tests 201, pass 201,
    fail 0 (one sweep test added).
  - `node --test test/platform/linux.test.ts`: tests 36, pass 36, fail 0.
  - `npx tsc --noEmit`: exit 0, no output. AC-5 `npx biome check --error-on-warnings .`: exit 0 ("Checked 354 files
    in 799ms. No fixes applied."; its run before asked to wrap one line of the new hook test, which I shortened by
    taking the session's context out of the loop, then ran AC-1 and that test's mutation again).
    `node adrian-rebuild/tools/check.mjs` and `npx biome check --error-on-warnings adrian-rebuild`: exit 0, both run
    after this file was written (their output in the reply to the main session).
  - Not run, by D-161 (a): the gate (AC-4) and `fails-before.mjs` (AC-3).
- The main session's runs (they count, D-130): AC-4 `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-060.gate` exit 1 after the second run, 2141 of 2142 (426.6 s; Decision 8), then exit 0
  after the third run, tests 2142, pass 2142, fail 0 (427.1 s), so Open point 1's 23 failures do not occur under the
  gate's private `TMPDIR`; AC-3 `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-060.fails` exit 0 (`## Fails before`). After the fourth run (F1–F3): `gate.mjs` exit
  0, tests 2143, pass 2143, fail 0 (425.0 s); `fails-before.mjs` exit 0, the same nine files failing at `HEAD`.
- AC-6 (judgment), for the reviewer: the guard is a "mistake guard" and "no boundary" in the module's header, the
  hook's doc and `docs/setup.md`; `src/runtime/foreign-work.ts` and the sweep step call no stop, disable, removal or
  signal, and the sweep test asserts no such call to the fake `systemctl`, `crontab` or `atq`; the alert line is
  `alertLine("seat", "unattributed-engine", String(pid))`, and the alerts test's report holds a command that no sent
  line contains.

## Fails before

The main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-060.fails` (AC-3),
after the gate's exit 0, run after the third run and again on the final tree after the fourth (both the same): exit
0, "test/cli/sweep.test.ts, test/config.test.ts,
test/hook/communication.test.ts, test/platform/linux.test.ts, test/runtime/mistake-guard.test.ts, test/s1-spawn.test.ts,
test/seat/alerts.test.ts, test/structure.test.ts, test/runtime/foreign-work.test.ts fail at HEAD". Every failure the
file names:
- Six files do not load at `HEAD`, so none of their tests run: `test/cli/sweep.test.ts`,
  `test/runtime/foreign-work.test.ts` and `test/seat/alerts.test.ts` (`ERR_MODULE_NOT_FOUND`:
  `src/runtime/foreign-work.ts`), `test/hook/communication.test.ts` (the same kind of missing import),
  `test/platform/linux.test.ts` ("does not provide an export named 'parseCmdline'") and
  `test/runtime/mistake-guard.test.ts` ("does not provide an export named 'timerRefusal'").
- `test/config.test.ts`: "the registry holds every name of R-015's inventory with the kind it gives, and no other name"
  (`LIMEN_PROC_ROOT` is not registered at `HEAD`).
- `test/s1-spawn.test.ts`: "A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine
  with only the list's names and Limen's, and its log names the dropped ones" (`HEAD`'s plant sets no
  `LIMEN_PROC_ROOT`, which the list now names).
- `test/structure.test.ts`: "A-083: outside src/platform/ no file of src/ or hook/ reads /proc/, names ps, calls cpus,
  signals with process.kill, runs systemd-run or systemctl, or reads the cgroup hierarchy, but the timer guard's one
  name" (`[[], 0]` where `[[], 1]` is expected: `HEAD` has no guard's name to exempt).

The first run left no record of tests run before its code; the run above stands for it.

This run's one change of a mechanism (item 7, the hook's reader) was seen failing first: with the hook's line put back
to the first run's `stringField(event.input, "command")`, `node --test --test-name-pattern="BAD_DATA: a tool_call of
bash whose command is no string" test/hook/communication.test.ts` → tests 1, pass 0, fail 1:

```
✖ BAD_DATA: a tool_call of bash whose command is no string is refused, naming the field (10.82587ms)
  AssertionError [ERR_ASSERTION]: Missing expected rejection.
      at async TestContext.<anonymous> (file:///…/test/hook/communication.test.ts:1313:2)
    actual: undefined,
    operator: 'rejects',
```

The handler returned nothing for the malformed command, so the call ran unguarded; with `piBashInput` back, the file
passes, tests 70, pass 70, fail 0.

The third run's test fix (item 8) changes no mechanism. It was seen failing first, on the tree the main session's
gate ran: `node --test --test-name-pattern="A-004: a spawn from an environment with a token"
test/s1-spawn.test.ts` → tests 1, pass 0, fail 1, the gate's failure (Decision 8):

```
✖ A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine with only the list's names and Limen's, and its log names the dropped ones (1241.476294ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
      at TestContext.<anonymous> (file:///…/test/s1-spawn.test.ts:224:9)
```

The actual list of names holds `'LIMEN_JOB_ID', 'LIMEN_PROC_ROOT', 'LIMEN_ROOT_TOP'` where the expected one has
`'LIMEN_JOB_ID', 'LIMEN_ROOT_TOP'`, and the dropped names are equal. With the knob in the list, the file passes,
tests 18, pass 18, fail 0.

The fourth run's three tests (item 9) test mechanisms already in the tree, and their three files already fail at
`HEAD` (the list above). So each test was seen failing with its mechanism switched off in the working tree, and the
mechanism was then put back (`git diff --stat` of the three source files shows the same counts as before):
- F1: with `SCHEDULERS` of `src/runtime/mistake-guard.ts` narrowed to `crontab`, the two hook tests that F1 replaces
  passed, `node --test --test-name-pattern="T-42: a" test/hook/communication.test.ts` → tests 2, pass 2, fail 0;
  the new test, on its final text, failed and named both `at` cases, `node --test --test-name-pattern="T-42: crontab,
  at and systemd-run" test/hook/communication.test.ts` → tests 1, pass 0, fail 1:

  ```
  ✖ T-42: crontab, at and systemd-run --on-calendar are each blocked with the timer guard's reason in a job's session and in a coordinator's (10.53387ms)
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    + actual - expected
    +   "at now + 5 minutes in a coordinator's session": undefined,
    +   "at now + 5 minutes in a job's session": undefined,
    -   "at now + 5 minutes in a coordinator's session": {
    -     block: true,
    -     reason: undefined
    -   },
    -   "at now + 5 minutes in a job's session": {
    -     block: true,
    -     reason: undefined
    -   },
  ```

  The expected reason is `timerRefusal`'s, so it is undefined under the mutation; the unit tests of
  `test/runtime/mistake-guard.test.ts` hold its text.
- F2: before the export, the file did not load ("The requested module '../../src/platform/linux.ts' does not provide
  an export named 'accountProcess'"). With the export, and `accountProcess`'s uid comparison made never true,
  `node --test --test-name-pattern="accountProcess" test/platform/linux.test.ts` → tests 3, pass 2, fail 1: the two
  `accountProcesses` tests passed, and the new one got the process where it expects nothing:

  ```
  ✖ accountProcess gives nothing for a process folder that another account owns (2.584974ms)
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    + actual - expected
      [
    +   {
    +     argv: [
    +       'pi',
    +       '--mode',
    +       'json'
    +     ],
    +     born: '250',
    +     cgroup: '/user.slice/user-1000.slice/user@1000.service/app.slice/x.scope',
    +     pid: 7,
    +     startedAt: null
    +   },
    -   undefined,
        7
      ]
  ```

- F3: with the run's `out.line(found)` in `src/runtime/sweeping.ts` made unreachable, `node --test
  --test-name-pattern="the sweep reports each user timer but Limen|a run that finds foreign work"
  test/cli/sweep.test.ts` → tests 2, pass 1, fail 1: the report's test passed, so it no longer reads the line, and the
  new test failed:

  ```
  ✖ a run that finds foreign work says in one line how many timers, crontab entries, at jobs and engines, and names limen seat sweep --status (691.940785ms)
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    + actual - expected
    + []
    - [
    -   'found foreign work: 2 timers, 2 crontab entries, 0 at jobs and 1 engine; limen seat sweep --status lists it'
    - ]
  ```

With each mechanism back, the files pass (Proof, the fourth run).

## Deviations from the ticket

1. Files outside those `## Change` names, each where the change has to live: `src/platform/platform.ts` and
   `src/platform/linux.ts` (the adapter is the only code that reads `/proc` and runs `systemctl`, `crontab` and `atq`,
   A-083); `src/config.ts` and `test/config.test.ts` (the test knob `LIMEN_PROC_ROOT`, T-03); `src/lock.ts` (exports
   `BORN`, so the report checks a start time with the one pattern, T-25 (1)); `src/registry.ts` (the `--status`
   summary); `test/plant.ts` (the fakes of item 5); `test/platform/linux.test.ts` and `test/runtime/foreign-work.test.ts`
   (the new adapter members and the new module); the three docs of item 6.
2. Error codes the ticket does not name: `FOREIGN_LISTING_FAILED` (environment, exit 4, `next` `limen seat sweep`)
   for a listing that fails, and `REPORT_UNREADABLE` (environment, exit 4) for a report that exists but does not read,
   so a file-system fault is not taken for "no report yet" (T-01).
3. `--status` before any run wrote the report prints `No report of foreign work yet; the next run of the sweep writes
   it`, a case the ticket does not name.
4. A test file outside `## Change`: `test/s1-spawn.test.ts`, whose list `PLANT_NAMES` names the new test knob
   `LIMEN_PROC_ROOT` that `test/plant.ts` sets (item 8, Decision 8). One line added; the test's assertion is
   unchanged.

## Unmeasured

- Whether a coordinator or a job on the seat tries to schedule work, and what it does after the refusal: `unmeasured`,
  no M-NN; seat step 5.19 checks the refusal of `crontab -e` in both kinds of session.
- The report and the alert on the seat (a timer made by hand appears in the next report and stays; an engine started
  outside every scope rings once): `unmeasured`, no M-NN; seat step 5.19.

## Open points

1. `test/cli/github.test.ts` fails 23 of its tests under a plain `node --test` with `TMPDIR=/tmp` (Proof), by the
   poller's own folder check, which the gate's private `TMPDIR` meets. This change touches no code of the poller, but it
   does touch `test/plant.ts`, `src/config.ts`, `src/lock.ts`, `src/registry.ts` and the platform adapter, which those
   tests run, so the main session's gate is their check: it passed them (2142 of 2142, Proof), so nothing is left open
   here.
2. The guard refuses `systemd-run` only with `--on-calendar`, as T-42 says. Its other timer options (`--on-active`,
   `--on-boot`, `--on-startup`, `--on-unit-active`, `--on-unit-inactive`) and `batch`, which queues an `at` job, pass;
   the report lists the transient timer or the `atq` line they make. A wider guard would change T-42's wording.
3. The engine match covers a program named `claude` and Node running `claude-code/…/cli.js`, the entry the tests'
   engine install names (`bin.claude: "cli.js"`). If the seat's Claude Code package names its executable otherwise (for
   example `bin/claude.exe`), a Claude Code started by that path outside every scope would go unreported; under the
   bridge it runs in its Pi's scope anyway. Seat step 5.19 can compare `ps -o args` of a coordinator's Claude Code with
   the match.
4. `docs/remote.md:81` ("and nothing else": `failed:<kind>` and `queue`) and `docs/seat/agent-setup.md:180` list fewer
   alert kinds than `docs/seat/README.md` → "Alerts"; both already lacked R-055's events at `HEAD`. Not changed here
   (outside `## Change`).
5. The run's line `found foreign work: …` is 104 characters with one-digit counts. T-10's width rule names the help,
   the board, the footer and `limen status`, and `--status` cuts every line at 100; the run's line goes to the
   journal, as the run's other lines with paths do. Left as it is.
6. A crontab's environment lines (such as `MAILTO=""`) count as entries: only blank and comment lines are dropped, as
   "a non-empty `crontab -l`" reads.
7. A coordinator's registration that does not read leaves an engine in its scope reported (and rung) and fails the
   run, so the error is named rather than an engine passed over (T-01).
8. Review round 1, note 2 (guessed): a user manager may hold timers its distribution enables for every user (for
   example `systemd-tmpfiles-clean.timer`); the report lists any timer but Limen's two, so such a timer would show in
   every run's `found foreign work` line and in `--status`, ringing nothing (Decision 3). Not checked here (a listing
   outside the repository is refused to the session). Seat step 5.19 can run `systemctl --user list-timers --all` as
   the agents' account; if such timers show, a fix ticket reports only transient timers and those whose unit file the
   account owns.
9. Review round 1, note 3 (guessed): if the seat bars the agents' account from cron or `at` (`cron.allow`, `at.deny`),
   `crontab -l` or `atq` exits non-zero with a refusal, and every run fails with `FOREIGN_LISTING_FAILED`; only cron's
   "no crontab for" and a missing program read as none. No seat document sets such a bar today; a ticket that adds one
   also reads that refusal as none.
