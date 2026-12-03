<!-- PL: Wynik R-148 (szkic implementera, 3.12, przy `e8b7bd4`): raport obcej pracy pomija tylko nietknięty timer
roota, czyli taki, którego plik, plik uruchamianej przez niego jednostki i każdy drop-in obu należą do roota na ścieżce
i pod prawdziwą ścieżką (drop-in liczy się według właściciela, Decyzja 1); każdy inny timer zostaje na liście,
a nieudany odczyt jego plików trafia do `unread` i oblewa przebieg. Regułę trzyma jedna funkcja `reportedTimers` w `src/runtime/foreign-work.ts` nad nowym
wywołaniem platformy `userUnitFiles` (`FragmentPath`, `DropInPaths`, `Unit`), a kontrola 5.19 bloku coordinator
w `seat-check.mjs` stosuje tę samą funkcję i porównuje wynik z `timers` raportu. Nowe testy padały przed zmianą; testy
zakresu, `tsc`, Biome i `check.mjs` przechodzą; bramka sesji głównej 2572/2572, `fails-before.mjs` exit 0, recenzja
PASS z sześcioma uwagami (otwarte punkty 5–8). Stan: zamknięty. -->

# R-148 outcome

## Done

1. Change 1, the rule, in `src/runtime/foreign-work.ts`.
   - `reportedTimers(units, readings)` is the one rule. It drops Limen's two timers, as before. It also drops a timer
     only when the timer is a root's timer no one changed (`timerFinding`, `unitFinding`):
     - the user manager names the timer's own unit file;
     - that file and each of the timer's drop-ins (`DropInPaths`) is root's (uid 0) both at its path (`lstat`) and at
       its real path (`stat`): a drop-in counts by its owner, as a unit file does (`ticket.md` → Decision 1);
     - the timer names the unit it triggers (`Unit=`), and that unit's file and drop-ins pass the same test.
   - Every other timer is listed: one whose file the account owns, a transient one, one with a drop-in that is not
     root's at path and real path, a link the account made to a root's file, a root's link to a file of the
     account's, and one whose file the manager does not name.
   - A reading that fails also lists the timer. It returns `{ what, detail }` in `unread`, for example `the files of
     x.timer` or `the files of x.service, which x.timer triggers`.
   - The rule reads nothing itself. It takes `TimerReadings`: `unitFiles(unit)`, which is the platform call, and
     `owners(path)`. This lets the seat check give the same rule its own readings as root.
   - `fileOwners(path)` gives the owners for the sweep. A missing path (`missingPath`: `ENOENT`, `ENOTDIR`) has no
     owner, and that includes a link whose target is gone. Any other error is `failed`, with its message.
   - `gatherForeignWork` puts each failed reading of a timer's files in the report's `unread` as `<what>: <detail>`. It
     also adds the reading to the run's failures as `FOREIGN_LISTING_FAILED` (environment, `next` `limen seat sweep`),
     as it does for the other listings.
2. Change 2, the platform call.
   - `src/platform/platform.ts` gains the type `UnitFiles` (`read`: `fragment`, `dropIns`, `triggers`; or `failed`)
     and the member `userUnitFiles(unit)`.
   - `src/platform/linux.ts` runs `systemctl --user show -p FragmentPath,DropInPaths,Unit -- <unit>`, one `show` of
     the three properties, through `systemctl()`, which is bounded by `SCOPE_CALL_TIMEOUT_MS`. The words are the
     exported `UNIT_FILES_SHOW`. `parseUnitFiles` reads the `Name=value` lines in any order. A property the answer
     lacks is empty: a service has no `Unit`, and an empty array may not be printed.
   - The tests' fake systemctl (`test/plant.ts`) answers the same words for every unit with no file named, and does not
     log the call. A timer the sweep tests make is listed, as before.
3. Change 3, block `coordinator`'s 5.19 check in `adrian-rebuild/tools/seat-check.mjs`.
   - The check "every user timer but Limen's two has a unit file the agents' account owns" became "the report lists
     every user timer but Limen's two and the root's timers no one changed, and no other" (`reportTimersFinding`).
   - The check reads the listing as the agents' account with `parseTimerUnits`, the sweep's own parser. It applies
     `reportedTimers`: the unit files are asked as the agents' account with `UNIT_FILES_SHOW`, and the owners are read
     as root with `info` and `followed`. It then compares the result with `timers` of `~/.limen/foreign-work.json`.
   - A failed reading is a FAIL that names it (z. 1). A difference is a FAIL that names each timer the report lists or
     leaves out against the rule. It also gives the report's time, since a timer made or removed after that run differs
     too.
   - `READ_ONLY` holds the new words in place of the old `show -p FragmentPath --value`. `LIMEN_TIMERS` and the
     `SWEEP_TIMER` import are gone. The Polish summary is updated.
   - The tests in `adrian-rebuild/tools/test-seat-check.mjs`:
     - The passing seat now holds the distribution's `launchpadlib-cache-clean.timer` and its service, as root's files
       below `/usr/lib/systemd/user`, beside the account's transient `hand.timer`. The report lists only `hand.timer`
       and the check passes. The test "5.19: a report that leaves out the distribution's timer no one changed and lists
       the account's passes" asserts its PASS line.
     - "5.19: a root's timer whose service has a drop-in the account owns passes when the report lists it" is the case
       with the account's drop-in.
     - "5.19: a root's timer whose service has a root's drop-in passes when the report leaves it out" is Decision 1's
       passing case, with `/usr/lib/systemd/user/service.d/10-timeout-abort.conf` as root's file.
     - Five cases fail only this check: a drop-in of the account's on the service that the report leaves out, a report
       that also lists
       the distribution's timer, a report without the account's timer (which also fails "each timer of
       foreign-work.json stays active"), a root's link to a file of the account's, and a reading of `hand.timer`'s
       files that fails.
     - The Polish summary is updated.
4. Change 4, tests first.
   - `test/runtime/foreign-work.test.ts` holds the five tests the ticket names:
     - "D-206: a root's timer whose service is root's, at path and real path, with no drop-in on either, is left out"
     - "a root's timer is listed when its service or the timer itself has a drop-in the account owns"
     - "a timer whose unit file the account owns is listed, though the service it triggers is root's"
     - "a transient timer, whose unit file lies in the account's runtime folder, is listed"
     - "a timer whose files or whose service's files do not read is listed, and each failure is named under unread"
   - Decision 1's tests: "a root's timer whose service has a root's drop-in, at path and real path, is left out", and
     "a root's timer whose service's drop-in's owners do not read is listed, and the failure is named under unread".
   - It also holds these tests: the path or the real path root's alone, a timer whose file the manager does not name,
     Limen's two timers, a unit file's owners that do not read, and two tests of `fileOwners`. The second one is
     skipped as root.
   - `test/platform/linux.test.ts` adds `parseUnitFiles` and `userUnitFiles` (the words asked, and a failure with its
     first line of error).
5. Change 5, the docs.
   - `docs/commands.md` → "Foreign work" defines a root's timer no one changed (every unit file and drop-in of it and
     of its unit root's at path and real path) and gives why it is left out: it runs nothing the account wrote. A
     drop-in counts by its owner: one in `~/.config/systemd/user/<unit>.d/` would change what it runs, a root's one
     does not, and either kind of link leads to a file the account controls.
   - It lists the timers that stay in the report, and says that a timer whose files do not read is listed and fails
     the run with `FOREIGN_LISTING_FAILED`.
   - `docs/seat/README.md` → Sweep names the timers left out and why.

## Proof

Each command was run from the repository root on the final tree.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/runtime/foreign-work.test.ts test/platform/linux.test.ts` | 0 | 59 / 59 |
| AC-2 `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 278 / 278 |
| `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/runtime/foreign-work.test.ts test/platform/linux.test.ts test/cli/sweep.test.ts test/seat/alerts.test.ts test/structure.test.ts test/references.test.ts test/help.test.ts test/plant.test.ts test/runtime/queue-diagnosis.test.ts test/config.test.ts` | 0 | 332 / 332, 0 skipped |
| `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings .` | 0 | 394 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 38 files |
| AC-5 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

AC-3 (`fails-before.mjs`) and AC-4 (the gate) are the main session's runs.

The implementer's own runs before the source change, with the new tests in place:

- `node --test test/runtime/foreign-work.test.ts` gave exit 1: tests 1, fail 1. The file does not load:
  `SyntaxError: The requested module '../../src/runtime/foreign-work.ts' does not provide an export named
  'fileOwners'`. The rule and the owners' reading did not exist.
- `node --test test/platform/linux.test.ts` gave exit 1: tests 1, fail 1. The file does not load:
  `SyntaxError: The requested module '../../src/platform/linux.ts' does not provide an export named 'parseUnitFiles'`.
- `node --test adrian-rebuild/tools/test-seat-check.mjs` against the unchanged `seat-check.mjs` gave exit 1: tests
  277, pass 212, fail 65. The failures are "coordinator: every check passes on a seat that holds what the block's
  steps leave", every coordinator case, which starts from that seat, and the two new 5.19 tests.
  - The old check asks `show -p FragmentPath --value`, which the new fixture no longer answers, so it failed first on
    `hand.timer`.
  - With the old form's answers added to the fixture for one run, then removed, it failed on the distribution's timer
    itself: `FAIL 5.19 every user timer but Limen's two has a unit file the agents' account owns:
    launchpadlib-cache-clean.timer: a finding, the report lists only transient timers and those whose unit file the
    account owns`.
- After the change, each of the five new failing cases was run once with its FAIL line printed, then the print was
  removed. Each failed for its own reason: `it leaves out launchpadlib-cache-clean.timer, which the rule lists` (drop-in
  and link), `it lists launchpadlib-cache-clean.timer, which the rule leaves out`, `it leaves out hand.timer, which the
  rule lists`, and `the files of hand.timer: exited 1: Failed to connect to bus`.
- Decision 1, with its tests in place and the first rule unchanged:
  - `node --test test/runtime/foreign-work.test.ts` gave exit 1: tests 21, pass 19, fail 2.
    "a root's timer whose service has a root's drop-in, at path and real path, is left out" got `actual: { timers:
    [ 'launchpadlib-cache-clean.timer' ], unread: [] }` for `expected: { timers: [], unread: [] }`.
    "a root's timer whose service's drop-in's owners do not read is listed, …" got the same `actual`, with no
    `unread` entry.
  - `node --test adrian-rebuild/tools/test-seat-check.mjs` gave exit 1: tests 278, pass 277, fail 1. "5.19: a root's
    timer whose service has a root's drop-in passes when the report leaves it out" failed with `FAIL 5.19 the report
    lists …: the report of 2026-12-03T08:00:00.000Z: it leaves out launchpadlib-cache-clean.timer, which the rule
    lists; …`.

## Fails before

This section holds the main session's run:
`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-148.fails` (AC-3). The implementer's
own runs before the change are under `## Proof`. At `HEAD` both changed test files under `test/` fail to load on a
missing export.

The main session's run gives exit 0: at `HEAD` `e8b7bd4`, `test/platform/linux.test.ts` and
`test/runtime/foreign-work.test.ts` give tests 2, pass 0, fail 2, ending with "fail at HEAD (exit 1)", each file on a
missing export: `linux.test.ts` while it loads `test/plant.ts` (`UNIT_FILES_SHOW`), `foreign-work.test.ts` on
`fileOwners`; the rule itself fails at its assertions in the implementer's runs
under `## Proof` (Decision 1's two tests, the seat check's 65 and 1). The gate, the main session's run:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-148.gate` gives exit 0, tests 2572, pass
2572, fail 0, in 517.1 s.

## Deviations from the ticket

1. `test/plant.ts` is not named in `## Change`. It is the tests' fake platform that Change 2 names: its fake
   systemctl answers the new call. Without that answer the sweep tests' timers would fail their reading and every such
   run would exit 4.
2. A failed reading of a timer's files fails the sweep run (exit 4, `FOREIGN_LISTING_FAILED`, `next` `limen seat
   sweep`), besides its `unread` line. This is how I read "as the other listings' failures are": R-060 names those in
   `unread` and returns them as the run's failures (T-01).
3. The call puts `--` before the unit's name, so a unit name that starts with a dash cannot read as an option. The call
   does not use `--value`: the manager prints the properties in its own order and may leave out an empty one, so
   `Name=value` lines read safely.
4. `adrian-rebuild/tools/seat-check.mjs` cites two lines of `src/platform/linux.ts` that this change moves. They are
   now `BOOT_ID_FILE` (`:659` → `:700`, which test F10 checks) and `TIMER_LISTING` (`:84` → `:86`).
5. The tests go beyond Change 3 and Change 4's lists (see Done 3 and 4). The "a root timer with no drop-in left out and
   passing" and "the account's timer listed" of Change 3 are the passing seat, which has its own test.
6. I took no `review-guard.mjs snapshot --git` (the main session's step). I ran no git command that changes the index,
   a ref or HEAD.

## Unmeasured

None of M-01–M-13 measures this change. The seat shows it at a0.5.2's deployment, step 5.19: the sweep's report leaves
`launchpadlib-cache-clean.timer` out, and block `coordinator`'s new check passes.

## Open points

1. Settled by Decision 1 (`ticket.md` → `## Decisions`): a drop-in counts by its owner, as the unit files do, so a
   root's drop-in for every user service no longer keeps the distribution's timer in the report. A drop-in the account
   owns, or one whose owners do not read, keeps the timer listed.
2. `systemctl` 259's handling of `--` and of empty properties under `show -p` was tested only against the fakes.
   - If the manager refused the words, every sweep run with a timer other than Limen's would exit 4, with a
     `not read: the files of …` line.
   - Block `coordinator`'s check sends the same words as the agents' account and would FAIL with the manager's message.
3. Risk 1 of the ticket stays: a root's service that names an environment file or a program in the account's home is
   left out. The report is a mistake guard, not a boundary (T-42).
4. The 5.19 check compares the listing at the time it runs with the last run's report. A timer made or removed between
   the two is a difference, and the FAIL line names the report's time so a person can tell.
5. Review round 1, note 1 (observed, no change, D-092): the rule judges a file by its owner, not its mode, so a root's
   unit file or drop-in that the account may write by its mode (`o+w`, or `g+w` for a group of the account's) is left
   out. A root's file writable by others below `/usr/lib/systemd/user` or `/etc/systemd/user` would be a seat defect of
   its own; the next ticket that touches the rule may judge it as `src/platform/root-owned.ts` does.
6. Review round 1, note 2 (proven, no change): the seat check reads owners more strictly than the sweep (a path
   failing with `ENOTDIR`, or a triggered unit outside `READ_ONLY`'s unit pattern, fails it), so a seat can get a false
   `FAIL` at 5.19 and never a false `PASS`; one seen is a `Tools:` commit (D-196 (2)).
7. Review round 1, note 4 (observed, no change, D-092): no sweep test reaches a left-out timer or a failed reading
   through `gatherForeignWork`, since the plant answers every unit with no file; `reportedTimers` itself is tested,
   and the step that turns a failed reading into an `unread` line and `FOREIGN_LISTING_FAILED` is read, not run. The
   seat's sweep journal after a0.5.2 shows the run; a plant answer per unit is the next ticket's that touches it.
8. Review round 1, note 6 (observed): whether systemd 259 names a link the account made or its target as
   `FragmentPath` is not seen on the seat; either way the content that runs is the file's owner's.
