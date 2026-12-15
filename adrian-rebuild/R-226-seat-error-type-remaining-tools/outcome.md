<!-- PL: Wynik R-226 (szkic wykonawcy, rundy 1 i 2, 15–16.12, noc D-273): pięć pozostałych narzędzi seata (alerty,
egress, instalacja silnika, kanał właściciela, konto badań) rzuca `LimenError` z klasą, kodem i krokiem na końcu
komunikatu, a `SeatFailure` znika razem z gałęzią renderera. Niezmienniki kodu seata i opakowanie nieoczekiwanego błędu
wdrożenia to `INTERNAL` ze stosem; nieczytelne wpisy stanu konta badań to `BAD_DATA` z nazwą pliku; dwa odczyty
narzędzia startu kończą się `PATH_UNREADABLE` (wyjście 4). Runda 2 poprawia uwagi recenzji: jedna funkcja
`placeSystemUnits` (`seat/units.ts`) umieszcza jednostki systemowe narzędzi, wybór najgorszej porażki to `worstFailure`
(`src/outcome.ts`), test renderera stoi we własnym pliku, a nowy test wdrożenia sprawdza błąd wewnętrzny po checkoucie.
Stan: zamknięty 16.12, recenzja PASS w rundzie 2; dwa otwarte punkty przeszły do notatek R-238. -->

# R-226 outcome

## What was done

1. **The five files throw Limen's error type** (Change 1, R-225 Decision 2). Every `new SeatFailure` of `alerts.ts`,
   `egress.ts`, `engine-setup.ts`, `owner-channel.ts` and `research-account.ts` is a `LimenError` through `refused`,
   `usageError`, `environmentError`, `new LimenError` (class `transient`, and the rewraps that keep a reader's code) or
   one of the shared constructors of `seat/tool-outcome.ts` (`unreadablePath`, `internalFailure`). The class is the
   site's exit code at `e2f7d7f3`; each message keeps the site's words without a code at its start, and its step joins
   the message's last line after `; `; every `next` is `null`, since no step of these tools is a `limen` command with
   its values. Each file's `usage` builds a usage error whose usage lines are its step (as `github-setup.ts`'s, R-225
   Deviation 2). A failed placement of a tool's system units keeps the code of `placeUnitFiles` (`UNITS_INVALID` …) with
   class environment and the failure as its cause, through the one function `placeSystemUnits` of `seat/units.ts`
   (round 2). The codes and their sites are below.
2. **`SeatFailure` goes** (Change 2). `seat/tool-outcome.ts` loses the class and the renderer's branch for it; its
   header says that every seat tool fails with Limen's error type, a broken invariant included. No file of `seat`,
   `src`, `hook`, `bin`, `test` or `docs` names `SeatFailure` (AC-2).
3. **The plain errors of `seat/` get a class** (Change 3, Decision 1).
   - `seat/tool-outcome.ts` gains `internalFailure(message, cause?)`, a `LimenError` of class `internal`, code
     `INTERNAL`. The five invariants of `alerts.ts` (the list of events), the three of `egress.ts` (`agentsUid`,
     `egressUnits`, `egressBusPolicy`) and the three of `units.ts` throw it; deploy's wrap of an unexpected failure
     after the checkout (`returned`) returns it with the failure as its cause, and so treats a Limen error of class
     internal as unexpected too, so an invariant thrown after the checkout keeps class 5.
   - The research account's four (`advance`, `advanceRun`, `handOver`) throw `BAD_DATA` through `unreadEntry`, naming
     the file (`queuedFile` of `src/research/requests.ts`, `collectedPath`, `handOffFile` of `src/research/runs.ts`)
     and the reader's `why`, with the step `as root, move <file> out of <its folder>`.
   - `failureOutcome` prints, for a Limen error of class `internal`, the stack of its cause when the cause is an error
     with a stack, else its own, after the message and before the final line, as `src/main.ts` does.
   - `git grep -n 'new Error(' -- seat` finds none (AC-3).
4. **The start tool's two reads** (Change 4). `namedRoot`'s `realpathSync` that fails for another reason than a
   missing path, and `checkAccount`'s `statSync`, end with `PATH_UNREADABLE` (exit 4) through `unreadablePath`, naming
   the folder and the reason, with `make <folder> readable for this account, then run <the start>` as the step.
5. **Tests** (Change 5). Each test of the five tools that asserts a failure's exit code reads the final line through
   `test/final-line.ts` and asserts its code; the `next:` lines of `egress.test.ts` and `owner-channel.test.ts` became
   the step at the message's end. `units.test.ts` asserts no exit code (its tests assert the thrown message). New
   tests: the two start-tool reads (`coordinator.test.ts`), a damaged queued request (`research-account.test.ts`,
   `BAD_DATA: a scan whose queued request does not read …`) and the internal invariant: `egress.test.ts` asserts that
   `egressRules(0)` throws an `INTERNAL` Limen error with the invariant's message, and `test/seat/tool-outcome.test.ts`
   that the renderer ends an internal Limen error with exit 5, the message, the stack and the final line (round 2);
   for each tool, the converted `NOT_ROOT: …` test (alerts, research account, owner channel, engine install) and
   egress's refusal table with codes end with the full final line.
6. **Docs** (Change 6). `docs/setup.md` (the start's step 2) and `docs/seat/README.md` (Coordinator, When it refuses)
   say that a folder whose real path or owner the account cannot read exits 4 with `PATH_UNREADABLE`, naming it;
   `docs/seat/README.md` (Research, The journal) says that a queued request, a hand-off or a collected run that does not
   read ends the scan with `BAD_DATA`, naming the file and its move as the step.
7. **Ratchets** (Change 7). No count of `test/structure.test.ts` changed: every handler this change touched rethrows;
   round 2 removes five such handlers (the rewraps of `placeUnitFiles`' failure in the five tools) and adds one in
   `placeSystemUnits`, and none of them can end without a throw; `node --test test/structure.test.ts` passes with every
   baseline as it was.

## Round 2

The fixes of `ticket.md` → Decision 2, from round 1's review (`review.md`).

1. **The doc comment of `refuseVisibleRoots`** (`seat/research-account.ts:299-306`) is wrapped within 120 columns
   (note 3, T-27). Five other comment lines round 1 added ran one column past the limit and are wrapped too
   (Deviation 10).
2. **Deploy's internal failure has a test** (note 2). `test/seat/deploy.test.ts` → "INTERNAL: an internal Limen error
   after the checkout ends the deployment with exit 5, the checkout back in its message and the error as its cause":
   the units step of an installed alerts service, the fake `steps` of `deployTo` that the deploy tests already use,
   throws an internal Limen error after the checkout; the deployment exits 5 with the final line `INTERNAL`, its first
   line is `unexpected failure after the checkout of <sha>; the checkout is back at the previous commit <older>`, the
   thrown error's stack follows it (the renderer prints the cause's stack), and HEAD and the tags are as before. No new
   seam.
3. **The renderer's test sits in its module's mirror** (note 5, T-29 (1), (3), (5)). The new
   `test/seat/tool-outcome.test.ts` opens with one line on what it tests and holds two tests of `failureOutcome`: an
   internal Limen error ends with exit 5, its message, its own stack and the final line; one with a cause ends with the
   cause's stack instead. Each builds its `LimenError` itself, so it fails at `e2f7d7f3` for the missing stack alone.
   `test/seat/egress.test.ts` keeps "INTERNAL: the rules for uid 0 throw an internal Limen error with the invariant's
   message".
4. **One placement of the seat's system units** (note 4, T-25 (1)). `placeSystemUnits(run, folder, files, rerun)` of
   `seat/units.ts` builds the `systemd-analyze verify` verifier from the tool's runner, places the units through
   `placeUnitFiles` and rewraps its failure: its code kept, class environment, the failure as its cause, and the
   message `<the failure's message>; <fix the units | fix it>, then <rerun>`. The alerts', egress's, the GitHub
   module's, the owner channel's and the research account's installs call it; each keeps its reload and its lines.
   `rerun` is `run the same command again` for four of them and `run <the install with its flags>` for egress, whose
   message takes the shared form (Deviation 11). Its two failure paths are tested in its module's mirror,
   `test/seat/units.test.ts` ("UNITS_INVALID: a placement whose verification fails …" and "UNIT_FILE_UNREADABLE: a
   placement that cannot read a unit file …"); its success runs in each tool's install and units tests.
5. **One choice of the worst failure** (the main session's finding, T-25 (2)). `worstFailure(failures)` of
   `src/outcome.ts`, beside `failureOf` and `EXIT_CODES`, returns of items that each carry a `failure` the one whose
   class has the highest exit code, the first among equals; `runFailure` (`src/runtime/sweeping.ts`) and `scanFailure`
   (`seat/research-account.ts`) call it, with no change of behaviour. `test/outcome.test.ts` gains its unit test.
6. **Docs.** `docs/seat/README.md` (Egress, step 2) says that a failed placement of the units puts them back and names
   the fix and the command to run again, as every seat tool's does; two comments of `src/platform/systemd-units.ts`
   name `placeSystemUnits` as the seat tools' way to `placeUnitFiles`.

Choices of round 2 that `taste.md` leaves open (Decision 2 (4) lets the implementer place and name the function):

- `placeSystemUnits` sits in `seat/units.ts`, the module that owns the seat's system units, rather than beside
  `placeUnitFiles` in `src/platform/systemd-units.ts`: its verifier runs the seat tools' `Runner` (`seat/program.ts`)
  and its step is a seat tool's, and no file of `src/` imports from `seat/`.
- `placeSystemUnits` takes the folder and the units as `{ file, text }`, the form `alertsUnitFiles` and its siblings
  give, so the join of each path is in it too.
- `worstFailure` is generic over items with a `failure` field, so `scanFailure` keeps the thrown value, whose stack the
  tool prints, and `runFailure` the step and the project, each beside the typed failure; it returns the item.

## Codes and their sites

Lines are at the working tree of this change. "src" marks a code `src/` already uses for the same failure, "R-225" one
the seat files used before this change (R-225 Decision 2).

| Code | Class | Sites |
|---|---|---|
| `BAD_ARGUMENT` (src) | usage | `seat/alerts.ts:403`, `:412`, `:430`; `seat/egress.ts:328`, `:337`, `:365`; `seat/engine-setup.ts:219`; `seat/owner-channel.ts:227`, `:242`, `:251`, `:307`, `:423`, `:669`, `:761` (no action), `:776`; `seat/research-account.ts:184`, `:189`, `:200`, `:224` |
| `UNKNOWN_COMMAND` (src) | usage | `seat/alerts.ts:413`; `seat/egress.ts:338`; `seat/owner-channel.ts:228`, `:761` (an unknown action); `seat/research-account.ts:201` |
| `BAD_ACCOUNT_NAME` (R-225) | usage | `seat/alerts.ts:436`; `seat/egress.ts:372`; `seat/engine-setup.ts:224`; `seat/owner-channel.ts:257`; `seat/research-account.ts:232` |
| `NOT_ROOT` (R-225) | refused | `seat/alerts.ts:1191`; `seat/egress.ts:484`; `seat/engine-setup.ts:184`; `seat/owner-channel.ts:1373`; `seat/research-account.ts:357` |
| `ACCOUNT_NOT_OWN` | refused | `seat/alerts.ts:1212`, `:1219`; `seat/egress.ts:409` (both flags one account), `:504`; `seat/engine-setup.ts:272`, `:288`, `:292`; `seat/owner-channel.ts:1493`, `:1506`; `seat/research-account.ts:373`, `:379`, `:386` |
| `ACCOUNT_NO_UID` | environment | `seat/egress.ts:500`; `seat/engine-setup.ts:258` |
| `MISSING_TOOL` (src) | environment | `seat/alerts.ts:1142`; `seat/engine-setup.ts:328`; `seat/owner-channel.ts:1344`; `seat/research-account.ts:267` |
| `STEP_FAILED` (src) | environment | `seat/alerts.ts:851` (state write), `:1387` (`step`); `seat/egress.ts:417` (the install's step, at `:442`, `:708`), `:563` (the removal's step, at `:569`, `:580`, `:589`, `:645`, `:708`), `:690` (temporary file); `seat/engine-setup.ts:435` (npm); `seat/owner-channel.ts:324`, `:454`, `:691` (record writes), `:1629` (`step`); `seat/research-account.ts:434` (`step`); an untyped failure of the scan, by `stepFailure` (`:491`) |
| `PATH_UNREADABLE` (R-225) | environment | `seat/alerts.ts:799`, `:837`, `:1239`, `:1289`, `:1299`, `:1337`, `:1350`; `seat/egress.ts:613`; `seat/owner-channel.ts:271` (`unreadRecord`, at `:316`, `:728`, `:741`, for a reason that is no Limen error), `:478`, `:809`, `:893`, `:1390`, `:1434`, `:1500`, `:1595`; `seat/research-account.ts:403`, `:748` (spool unreadable); `seat/coordinator.ts:308` (`unreadableRoot`, at `:276` and `:323`) |
| `BAD_DATA` (src) | environment | `seat/research-account.ts:689` (`unreadEntry`, at `:565`, `:576`, `:657`, `:710`); `seat/engine-setup.ts:478` (`withEngineStep`, the reader's code, at `:468`, `:528`, `:624`); `seat/owner-channel.ts:271` (`unreadRecord`, the reader's code of a record that does not read) |
| the code of `placeUnitFiles` (kept, e.g. `UNITS_INVALID`) | environment | `seat/units.ts:473` (`placeSystemUnits`, at `seat/alerts.ts:1369`, `seat/egress.ts:547`, `seat/github-setup.ts:758`, `seat/owner-channel.ts:1612`, `seat/research-account.ts:416`) |
| `RUN_INCOMPLETE` | environment | `seat/alerts.ts:756`; `seat/owner-channel.ts:879`; `seat/research-account.ts:731` (the runner) |
| `ALERT_UNSENT` | transient | `seat/alerts.ts:763` |
| `NOT_IN_SERVICE` | environment | `seat/alerts.ts:781`, `:821`; `seat/owner-channel.ts:830` |
| `CREDENTIAL_INVALID` | environment | `seat/alerts.ts:806`; `seat/owner-channel.ts:815`, `:899` |
| `ROOT_FILE_UNSAFE` (R-225) | refused | `seat/alerts.ts:1237`, `:1243`; `seat/owner-channel.ts:1410`, `:1416` |
| `NO_PROJECT_TO_READ` | refused | `seat/alerts.ts:1271` |
| `NOT_REAL_PATH` (R-225) | refused | `seat/alerts.ts:1354`; `seat/owner-channel.ts:1599` |
| `RULES_INVALID` | environment | `seat/egress.ts:425` (the install's `nft -c`), `:670` (deploy's check) |
| `RESOLVER_UID_UNKNOWN` | environment | `seat/egress.ts:624` |
| `LOCK_HELD` | environment | `seat/engine-setup.ts:197` |
| `ENGINE_UNSAFE` (src) | environment | `seat/engine-setup.ts:390` |
| `NPM_PAIR_MISSING` | environment | `seat/engine-setup.ts:423` |
| `INTEGRITY_MISMATCH` | environment | `seat/engine-setup.ts:502` |
| `CLAUDE_CODE_LAYOUT` | environment | `seat/engine-setup.ts:533`, `:541`, `:595`, `:620`, `:637` |
| `STORES_FOLDER_UNSAFE` | environment | `seat/engine-setup.ts:720` |
| `STORES_FOLDER_INVALID` | environment | `seat/engine-setup.ts:727` |
| `SWAP_FAILED` | environment | `seat/engine-setup.ts:798`, `:806`, `:811` |
| `PROJECT_AMBIGUOUS` | refused | `seat/owner-channel.ts:362` |
| `PROJECT_NOT_FOUND` | refused | `seat/owner-channel.ts:369` |
| `COMMIT_ID_FORM` | refused | `seat/owner-channel.ts:382`, `:430` |
| `NOTHING_TO_HOLD` | refused | `seat/owner-channel.ts:386` |
| `COMMIT_NOT_BLOCKING` | refused | `seat/owner-channel.ts:392` |
| `MAIN_DIVERGED` | refused | `seat/owner-channel.ts:398` |
| `CLONE_MISSING` | refused | `seat/owner-channel.ts:484` |
| `CLONE_INVALID` | environment | `seat/owner-channel.ts:490` |
| `GIT_FAILED` (src) | environment | `seat/owner-channel.ts:506`, `:622` |
| `COMMIT_NOT_FOUND` | refused | `seat/owner-channel.ts:527` |
| `OWNER_CHANGE_INVALID` | refused | `seat/owner-channel.ts:559` (`invalidChange`, at `:550`, `:574`, `:577`, `:585`, `:590`, `:596`) |
| `QUESTION_ID_FORM` | refused | `seat/owner-channel.ts:675` |
| `QUESTION_CLOSED` (src) | refused | `seat/owner-channel.ts:713` |
| `ENTRIES_INVALID` | refused | `seat/owner-channel.ts:1441`, `:1445`, `:1457` |
| `LOGIN_SHELL_REFUSES` | refused | `seat/owner-channel.ts:1478` |
| `NO_GIT_FOLDER` | refused | `seat/owner-channel.ts:1532` |
| `PROJECT_OUTSIDE_HOMES` | refused | `seat/research-account.ts:325` |
| `SPOOL_MISSING` | environment | `seat/research-account.ts:748` |
| the class and code of the worst failure of the scan (`scanFailure`, through `worstFailure` of `src/outcome.ts:161`) | its own | `seat/research-account.ts:491` |
| `INTERNAL` (src) | internal | `seat/tool-outcome.ts:47` (`internalFailure`, at `seat/alerts.ts:519`, `:548`, `:687`, `:1010`, `:1085`; `seat/egress.ts:121`, `:158`, `:272`; `seat/units.ts:61`, `:147`, `:303`; `seat/deploy.ts:412`) |

The shared failures R-225 converted keep their codes in these tools: `ACCOUNT_MISSING` (`seat/accounts.ts`),
`JOBS_RUNNING`, `RESEARCH_RUNNING`, `CHECK_FAILED`, `NO_PROJECT_REGISTRY` and `PATH_UNREADABLE` (`seat/running-jobs.ts`),
`WATCH_FOLDER_INVALID` (`seat/main-watch.ts`).

## Proof

All from the repository root, by D-161 (a) without the full gate; plain `node --test`, no private TMPDIR.

### Round 2, at the working tree of this change

| Command | Exit | Counts |
|---|---|---|
| AC-1: `node --test test/seat/alerts.test.ts test/seat/egress.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/seat/research-account.test.ts test/seat/units.test.ts test/seat/coordinator.test.ts test/seat/deploy.test.ts test/seat/accounts.test.ts` | 0 | 443 / 443 pass |
| AC-2: `git grep -n -e SeatFailure -- seat src hook bin test docs` | 1 | no line |
| AC-3: `git grep -n -e 'new Error(' -- seat` | 1 | no line |
| AC-4: `node --test test/structure.test.ts test/registry.test.ts test/final-line.test.ts` | 0 | 174 / 174 pass |
| AC-5: `npx tsc --noEmit` | 0 | |
| AC-6: `npx biome check --error-on-warnings seat test/seat` | 0 | 37 files |
| `npx biome check --error-on-warnings src/outcome.ts src/runtime/sweeping.ts src/platform/systemd-units.ts src/research test/outcome.test.ts` | 0 | 11 files |
| `node --test test/cli/seat-sweep.test.ts test/platform/systemd-units.test.ts test/seat/github-setup.test.ts test/seat/tool-outcome.test.ts test/outcome.test.ts` | 0 | 169 / 169 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

Before round 2's changes, the AC-1 files with `test/seat/github-setup.test.ts` and `test/outcome.test.ts` passed
514 / 514 at round 1's working tree.

### Round 1, at round 1's working tree

| Command | Exit | Counts |
|---|---|---|
| AC-1 (as above) | 0 | 440 / 440 pass |
| AC-4 (as above) | 0 | 174 / 174 pass |
| `npx biome check --error-on-warnings seat test/seat src/research` | 0 | 43 files |
| `node --test test/seat/*.test.ts` | 0 | 556 / 556 pass |
| `node --test test/limit-registry.test.ts test/config.test.ts test/structure.test.ts test/research/*.test.ts` | 0 | 285 / 285 pass |
| `node --test test/cli/replay.test.ts test/integrations/github-doctor.test.ts test/research/engine-run.test.ts` | 1 | 58 / 59 pass; the one failure is environmental (Open points) |

### The tests at the code of `e2f7d7f3`

Round 1, before any change to `seat/` or `src/`, with the new and converted tests in place (the implementer's run; the
main session's `fails-before.mjs` run is below):

| File | Pass / tests | Failing |
|---|---|---|
| `test/seat/coordinator.test.ts` | 46 / 48 | both new `PATH_UNREADABLE` tests: `5 !== 4`, `{ class: 'internal', code: 'INTERNAL' }` against `PATH_UNREADABLE`, the stderr `internal error: Error: EACCES: permission denied, stat '<tmp>/project'` |
| `test/seat/egress.test.ts` | 22 / 33 | 11, the `INTERNAL` test among them: its first line was `internal error: Error: the uid 0 is no whole number …`, not the invariant's message |
| `test/seat/alerts.test.ts` | 69 / 99 | 30: each reads a final line the stderr does not end with |
| `test/seat/engine-setup.test.ts` | 41 / 63 | 22, the same way |
| `test/seat/owner-channel.test.ts` | 43 / 72 | 29, the same way |
| `test/seat/research-account.test.ts` | 41 / 54 | 13; `BAD_DATA: a scan whose queued request does not read …`: `the final line on stderr: expected JSON, got "next: fix the cause; the next run of the scan takes each again"` |

The converted tests that pass at `e2f7d7f3` read a failure that R-225 had already typed (`ACCOUNT_MISSING`, the
`main` watcher's `WATCH_FOLDER_INVALID`, the running-job refusals).

Round 2, the files round 2 adds or changes, at HEAD (whose code is `e2f7d7f3`'s): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-226-round2-implementer.fails
test/seat/tool-outcome.test.ts test/seat/deploy.test.ts test/seat/egress.test.ts test/seat/units.test.ts
test/outcome.test.ts` → exit 0 (they fail at HEAD): 153 tests, 136 pass, 17 fail. The 17 are egress's 11 of round 1,
the narrowed `INTERNAL` test among them, and the six new tests:

- `test/seat/deploy.test.ts` "INTERNAL: an internal Limen error after the checkout ends the deployment with exit 5, …":
  `4` against `5` and `{ class: 'environment', code: 'INTERNAL' }` against class `internal`, the stderr ending
  `{"class":"environment","code":"INTERNAL","next":null}`;
- `test/seat/egress.test.ts` "INTERNAL: the rules for uid 0 throw an internal Limen error with the invariant's
  message": `name: 'Error'` against `'LimenError'`, with no `class` or `code`;
- `test/seat/tool-outcome.test.ts`, both tests: `between: ''` against the stack, the message and the final line equal;
- `test/seat/units.test.ts` "UNITS_INVALID: a placement …" and "UNIT_FILE_UNREADABLE: a placement …":
  `TypeError: units.placeSystemUnits is not a function`, as the function is new;
- `test/outcome.test.ts` "worstFailure takes the failure of the highest exit code among several, …":
  `TypeError: outcome.worstFailure is not a function`, as the function is new; it checks no changed behaviour.

## Fails before

The main session's runs, each after its own gate and run alone.

**Round 2** (the change as committed): gate `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-226.r2.gate` → exit 0, 4316/4316, tools 872/872; then `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-226.r2.fails` → exit 0
(`test/outcome.test.ts`, `test/seat/alerts.test.ts`, `coordinator.test.ts`, `deploy.test.ts`, `egress.test.ts`,
`engine-setup.test.ts`, `owner-channel.test.ts`, `research-account.test.ts`, `units.test.ts` and `tool-outcome.test.ts`
fail at HEAD): 489 tests, 368 pass, 113 fail, 8 skipped (engine-setup's tests that need the vendor copy or a read-only
folder, as at R-225). Each new test of Change 5 and of Decision 2 is among the failures (`✖` lines of the run's file):

- the start tool's two reads, `test/seat/coordinator.test.ts`: "PATH_UNREADABLE: a project folder whose real path
  fails with EACCES exits 4 naming the folder, …" and "PATH_UNREADABLE: a project folder whose owner the account check
  cannot read exits 4 naming the folder, …";
- the damaged spool entry, `test/seat/research-account.test.ts`: "BAD_DATA: a scan whose queued request does not read
  exits 4 naming the file and the reader's reason, and leaves the file";
- the internal invariant, `test/seat/egress.test.ts`: "INTERNAL: the rules for uid 0 throw an internal Limen error with
  the invariant's message";
- the renderer, `test/seat/tool-outcome.test.ts`: "INTERNAL: an internal Limen error ends with exit 5, its message, its
  own stack and the final line of class internal" and "an internal Limen error with a cause ends with its message, then
  the cause's stack, and the final line" (HEAD prints no stack between the message and the final line);
- deploy's internal failure, `test/seat/deploy.test.ts`: "INTERNAL: an internal Limen error after the checkout ends the
  deployment with exit 5, the checkout back in its message and the error as its cause" (HEAD: class environment, exit
  4);
- the shared placement, `test/seat/units.test.ts`: "UNITS_INVALID: a placement whose verification fails …" and
  "UNIT_FILE_UNREADABLE: a placement that cannot read a unit file …" (`placeSystemUnits` is not a function at HEAD),
  and `test/outcome.test.ts`: "worstFailure takes the failure of the highest exit code among several, the first of
  those with the same" (a new function, no behaviour change);
- one failure of its own per tool with its final line: "NOT_ROOT: …, and ends with the final line" in
  `alerts.test.ts`, `engine-setup.test.ts`, `owner-channel.test.ts` and `research-account.test.ts`, and egress's
  "NOT_ROOT: units refuses with exit 1 …" and "NOT_ROOT: uninstall refuses …", each reading a final line that HEAD
  does not print.

**Round 1**: gate `R-226.gate` → exit 0, 4310/4310, tools 872/872; `fails-before.mjs --out
node_modules/.rebuild-review/R-226.fails` → exit 0, 369 tests, 254 pass, 107 fail, 8 skipped (coordinator 2, egress 11,
alerts 30, engine-setup 22, owner-channel 29, research account 13), each new test of Change 5 among them.

## Deviations from the ticket

1. **The research spool's damaged entry was exit 4 already.** The ticket's Problem has the four plain errors of
   `research-account.ts` end as `INTERNAL` (exit 5); at `e2f7d7f3` the scan catches each question's failure and ends
   with one `SeatFailure` of exit 4 (`docs/seat/README.md`: "a question the scan cannot advance ends the run with exit 4
   too"). The change gives that failure `BAD_DATA` and the final line; no doc line stated exit 5, so the docs gain the
   code instead of a changed exit.
2. **The scan ends with the class and the code of its worst failure.** The ticket's `BAD_DATA` test needs the scan's
   one failure to carry the entry's code, so `scanFailure` takes the class and the code of the worst value thrown, the
   first among equals, as the seat sweep's `runFailure` does (`src/runtime/sweeping.ts`; both through `worstFailure` of
   `src/outcome.ts` since round 2), each typed by `failureOf(stepFailure(…))`: a Limen error keeps its own, an untyped
   error of the file system is `STEP_FAILED` (exit 4, as before), and any other value is `INTERNAL` (exit 5, before 4),
   with that value as the cause, whose stack the tool prints. A transient Limen error in the scan would now end it with
   exit 3.
3. **Two path functions in `src/research/`.** To name the file, `src/research/requests.ts` exports `queuedFile(name)`
   and `src/research/runs.ts` `handOffFile(name)`, the modules that own those paths (T-25); each module's own joins of
   those paths use them.
4. **Codes of `src/` with another class are not reused.** `src/` gives `BAD_COMMIT` and `BAD_QUESTION_ID` class
   `usage` (exit 2), and `running-jobs.ts` gives `NO_REGISTERED_PROJECT` class `environment`; the owner channel's
   commit and question forms and the alerts' install with no project exit 1 at `e2f7d7f3`, so they are
   `COMMIT_ID_FORM`, `QUESTION_ID_FORM` and `NO_PROJECT_TO_READ`, so that no code has two classes.
5. **The egress step failure takes a code.** The install's and the removal's `failure(step, cause, code)` give
   `STEP_FAILED` unless the step names another: the install's `nft -c` gives `RULES_INVALID`, as the `rules` check
   does, and the read of the resolver unit `PATH_UNREADABLE`. The placing of the units fails through
   `placeSystemUnits` since round 2 (Deviation 11).
6. **Steps of the forced command.** Where the old `next` was an action's words (`hold <project> <commit>`, …), the
   message ends with `usage: <the words>` for a usage error or a form refusal, `name one of them: <the words>` for an
   unknown project, and `run hold <project> <commit>` with the blocked commit for `COMMIT_NOT_BLOCKING`.
   `QUESTION_CLOSED`'s step names `limen status` in the project as prose, since it runs in that project and the forced
   command has no folder of it, so `next` stays `null`.
7. **The internal tests do not run a tool.** An invariant cannot be reached through a tool's input, since the tool's
   checks guarantee it. Since round 2, `test/seat/egress.test.ts` asserts that `egressRules(0)` throws the `INTERNAL`
   Limen error, and `test/seat/tool-outcome.test.ts` ends an internal Limen error it builds with `failureOutcome`, the
   one ending of every seat tool, and reads exit 5, the message as the first line, the stack and the final line. The
   deployment's internal failure runs through its entry point (Round 2, item 2).
8. **The start tool's reads are failed through mocks.** As R-225's N6 test (Deviation 6 there), the tests make
   `node:fs`' `realpathSync` fail with `EACCES` for the project folder, and `statSync` from its second call for it, the
   account check's, after the folder check's passed (`syncBuiltinESMExports`), since a folder whose modes let one read
   pass lets the next pass too.
9. **A test helper of the alerts drops the joined step.** `noProjectLine` returns the `read no project:` line up to its
   first `; `, since the run's step now joins the message's last line, which that line often is.
10. **Five more comment lines are wrapped** (round 2). Decision 2 (1) names one comment over 120 columns, and round 1's
    review found no other; five more lines that round 1 added ran to 121 columns and are wrapped as well:
    `seat/coordinator.ts:264` (`namedRoot`), `seat/engine-setup.ts:474` (`withEngineStep`), `seat/owner-channel.ts:519`
    (`askedCommit`) and `:542` (`refuseUnproposed`), and `seat/research-account.ts:206` (`usage`). No other added
    comment line of the change passes 120 columns (`git diff HEAD -U0 -- seat src test` searched for such lines).
11. **The messages of a failed placement of units change words** (round 2, Decision 2 (4)). Egress's was `placing the
    units failed: <the failure>; in place: <what this run placed>; fix the cause, then run <the install>`; it is now
    the shared `<the failure>; fix the units, then run <the install>` (`fix it` for an unreadable or unwritten file),
    which names no longer what is in place, the rules file at most, since the placement puts the units back;
    `docs/seat/README.md` (Egress) says so. The GitHub module's ended `…; fix the units, then fix the cause, then run
    the same command again`, which named the fix twice; it now ends `…; fix the units, then run the same command
    again`. No test read either message.
12. **The tests of the new functions read them through a namespace import** (round 2). `test/seat/units.test.ts` and
    `test/outcome.test.ts` import `* as units` and `* as outcome` beside their named imports, as `test/seat/egress.test.ts`
    does for R-173's names, so each file loads at `e2f7d7f3` and only the tests of `placeSystemUnits` and `worstFailure`
    fail there.
13. **`worstFailure` has a unit test** (round 2). Decision 2 (5) asks for none; the test in `test/outcome.test.ts`
    checks the highest class and the first among equals, which the seat sweep's tests and the scan's tests read only
    through their final lines. It fails at `e2f7d7f3` because the function is not there, not for a changed behaviour.

## Unmeasured

None: every change runs in the tests above; a real `EACCES` of the seat takes the same path as the mocked one.

## Open points

- `namedRoot`'s `statSync(real)` after a `realpathSync` that passed still lets a system error end as `INTERNAL` (exit
  5); only a race reaches it, and the ticket names `realpathSync` and `checkAccount`'s read alone. To R-238's notes in
  `plan.md` → `## Tickets` (D-092), with the next point.
- `seat/owner-channel.ts` keeps `ChannelFailure`, a private error class that marks one project's failed publication,
  which `publishProject` turns into a problem line of `RUN_INCOMPLETE`; it never reaches the renderer, and this ticket
  does not name it. To R-238's notes (D-092).
- A queued request's file name holds the question folder's slug, which the journal lines of a question's runs leave
  out (`docs/seat/README.md`, The journal); the ticket asks for the file, so `BAD_DATA` names it, as the spool's own
  lines name their files.
- `test/integrations/github-doctor.test.ts` "the private poller state line passes a root of the state at 0710 or 0700
  and asks to repair one at 0750" failed once under plain `node --test` in round 1: its fixture lies under the
  world-writable `/tmp`, and `checkPollerState` requires parents no worker writes (`safeParents`); the gate runs it
  under its private TMPDIR. This change touches neither `src/integrations/github-doctor.ts` nor `githubUnitFiles`; it
  was not run again, in round 1 or round 2.
- Round 2's `fails-before.mjs` run left its file `node_modules/.rebuild-review/R-226-round2-implementer.fails`, beside
  the main session's files there; it stays, an ignored file like the others.
