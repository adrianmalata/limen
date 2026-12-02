<!-- PL: Wynik R-050 (noc 2.12, od `ae6504b`; bramka 2028/2028, trzy rundy recenzji PASS, otwarte punkty 2–6 na
bramkę 5.5): nowe narzędzie seata `seat/coordinator.ts start
<folder>` sprawdza wymagania, katalog główny projektu i jego właściciela, instalację silnika roota, folder agenta
koordynatora i plik trasy `/etc/limen/coordinator-route.json`, zapisuje rejestrację `.limen/coordinator.json` (odmowa
`COORDINATOR_LIVE` przy żywym koordynatorze, przejęcie martwego), nazywa kartę Herdra i uruchamia Pi w jednostce
`limen-coordinator-<id>.scope` z argv jak job i środowiskiem z allow-listy. `seat/engine-setup.ts` robi folder
`coordinator-agent` (`settingSources` = `[]`) i odmawia Claude Code bez wersji; koordynator z izolowanym bridge'em dostaje
w komunikacie kontekstowym `AGENTS.md` i `CLAUDE.md`. Poprawka decyzji 14: kod `COORDINATOR_LIVE` jest zadeklarowany we
wpisie narzędzia (`START_ENTRY`). Poprawki decyzji 15 (F1–F5, każda z testem napisanym najpierw): przy każdym starcie
sprawdzenie Pi i bridge'a funkcją spawn (`ENGINE_UNSAFE`), testy linii nieudanej zmiany nazwy karty i błędu
wewnętrznego, `CLAUDE.md` tylko przy izolowanym bridge'u, odmowa `COORDINATOR_ACCOUNT` dla konta, które nie jest
właścicielem katalogu projektu. Poprawki decyzji 16 (F6–F8): Pi zakończone sygnałem to błąd seata klasy 4
`PI_SIGNALLED` z poleceniem startu jako następnym krokiem (zamiast 128 plus numer sygnału z F2), test bridge'a na
trasie bez bridge'a, a sprawdzenie konta biegnie na prawdziwej ścieżce folderu przed każdym wywołaniem gita. -->

# R-050 outcome

## Done

Draft of the implementer's run (night of 2026-12-02, at `ae6504b`). Each item names the ticket's Change.

1. The start tool (Change 1, 7): `seat/coordinator.ts start <project folder>`, run by absolute path through the
   injected runner of `seat/program.ts`, which gains `cwd` and `terminal` (stdio inherited, no time bound). In order:
   `checkRequirements` (injected, so a test replaces it; a Limen failure keeps its class and code); the project root
   (the real path, a folder, holding `.agents/limen`, its own workspace root or Git top-level by the new
   `checkoutRoot` of `src/project/git.ts`, which reads no transport; else `BAD_PROJECT_ROOT`, exit 2, naming the
   top-level found); the coordinator agent folder by the root-owned tree check (`COORDINATOR_AGENT_FOLDER`, exit 4,
   naming the part and `ENGINE_SETUP`); the route file (`COORDINATOR_ROUTE`, exit 4: missing, not root's alone,
   unreadable, a field missing or not one word, naming the file and the field); the registration; in a Herdr pane the
   tab rename to the project folder's name (`herdr tab rename`, through the runner, with the coordinator's PATH); then
   Pi in the scope, with stdio inherited, the tool returning Pi's exit code. A refusal's first stderr line starts with
   its code, then `next:` with the command to run again. The usage error and a wrong argument exit 2.
2. The registration (Change 2): `src/runtime/coordinator-registration.ts`, `<root>/.limen/coordinator.json` with `root`,
   `pid`, `born`, `bootId`, `startedAt` and `pane` (when `HERDR_ENV=1`), written with `atomicWrite` under the lock
   module's lock of that file; a live owner by the lock module's rule refuses with `COORDINATOR_LIVE` (exit 1), naming
   the pid, when it started and its pane; a gone one is replaced; a file that is no registration is `BAD_DATA` (exit 4).
   `liveRegistration(root)` is the one read for R-131 and R-132. `src/lock.ts` exports what both share: `ProcessOwner`
   (the identity part of `LockRecord`), `ownerGoneNow` (the rule on what the system says now, which `abandoned` uses),
   `ownIdentity` (which `createLock` uses) and `ownerFields` (the identity validator, which `recordOf` uses).
3. The unit (Change 3): `src/runtime/coordinator-session.ts` holds `coordinatorId` (12 hex digits of the SHA-256 of the
   root), `coordinatorScope` (`limen-coordinator-<id>.scope`) and `coordinatorOfScope`; `queueDiagnosis` classes such a
   unit `coordinator`. The scope's words are the platform adapter's: `platform.scopedCommand(unit, command)` gives
   `systemd-run --user --scope --quiet --collect --unit=<unit> -- <command>`, the same words `startInScope` now takes
   from one function (A-083 keeps `systemd-run` out of `src/` outside the adapter).
4. The engine (Change 4): `coordinatorArgv` gives `process.execPath` and Pi's CLI file (`engineCommand`), `--offline
   --no-extensions --no-approve`, `--tools read,bash,edit,write --no-skills` and a `--skill` per entry of
   `COORDINATOR_SESSION` (none), one `--extension` per hook of `hookSet({ session: "coordinator", group: true })`
   (`wake`, `communication`, `group-peer`) by absolute path from the package, then the bridge's folder,
   `--session-dir ~/.limen/coordinator-sessions/<id>` (made 0700 before Pi starts), and `--provider`, `--model`,
   `--thinking` from the route. `src/platform/engine-install.ts` declares `coordinator-agent` beside `pi-agent`;
   `seat/engine-setup.ts install` makes both folders with `claude-bridge.json` (`bridgeSettings(executable, sources)`:
   `JOB_SETTING_SOURCES` = `["project"]`, `COORDINATOR_SETTING_SOURCES` = `[]`) and `auth.json` = `{}`.
5. The environment and the context message (Change 5): `COORDINATOR_PASSES`, `COORDINATOR_SETS` and
   `coordinatorEnvironment(shell, facts)` in `src/config.ts`; no registered `LIMEN_*` name of the shell passes, in test
   mode either; `LIMEN_COORDINATOR`'s `until` is `R-131`. `ContextAudience`'s coordinator gains `bridgeIsolated`:
   `coordinatorAudience()` reads `CLAUDE_BRIDGE_ISOLATED === "1"`, the variable the bridge reads, and the communication
   hook uses it; an isolated coordinator gets `## Project context (AGENTS.md)` after the styleguide, and every
   coordinator gets `## Project context (CLAUDE.md)` last, read from the root its other parts read; no job gets it.
6. The route file (Change 6): `COORDINATOR_ROUTE_FILE = "/etc/limen/coordinator-route.json"` beside `TOPIC_FILE` in
   `seat/units.ts`.
7. Texts (Change 8): `templates/manual.md` loses the "Coordinator session" passage and, of "Tabs", the coordinator tab's
   sentence and R-050's marker (R-067's stays); the "Watched jobs" marker names R-132; the golden copy
   `test/runtime/context-message/owner-facing-coordinator.md` was rewritten by `node --test test/rewrite-references.ts`
   (only those two passages differ). `docs/setup.md` (start, Herdr layout, project skills, a rewritten "Start a
   coordinator in a Herdr pane", the context message's parts), `docs/seat/agent-setup.md` (phase 4's two folders,
   phase 7 with the route file and the tool, phase 12, Upgrade step 2), `docs/seat/README.md` (On the box, Engine, a new
   "Coordinator" section, Pi extensions, From the Mac) and `docs/commands.md` (`LIMEN_COORDINATOR` until R-131). The 14
   lines naming R-050 name the start tool or the ticket that now holds the part; `git grep -n 'R-050' -- src seat test
   docs templates hook bin` finds none.
8. Tests (Change 9): `test/seat/coordinator.test.ts` (24, new), `test/runtime/coordinator-registration.test.ts` (5,
   new: the read function), and new tests in `test/seat/engine-setup.test.ts`, `test/runtime/queue-diagnosis.test.ts`,
   `test/runtime/context-message.test.ts`, `test/config.test.ts`, `test/runtime/roles.test.ts`,
   `test/hook/communication.test.ts` (the hook's isolated coordinator) and `test/platform/engine-install.test.ts`
   (the folder in the install's paths); `test/hook/communication.test.ts` and `test/runtime/mistake-guard.test.ts`
   give the coordinator's audience its new field.
9. R-049's review notes 2–4 (Change 10): (a) `checkClaudeCodeVersion` refuses at staging, before the swap, a Claude
   Code `package.json` with no version string (exit 4, the file named); (b) `capturedVersions` never rejects on a
   package: a missing `package.json` stays `unavailable`, another read error or a file with no version string gives
   `<package> unreadable (<code>)`, the code from the new `codeOf` of `src/system-error.ts`; (c) the `ENGINE_UNSAFE`
   test of `test/runtime/engine.test.ts` is three tests (Pi's folder, the bridge's folder, a route that is not bridged)
   and the first-install test of `test/seat/engine-setup.test.ts` four (npm's words, the manifest, the swap, the
   printed versions).

## Fix of Decision 14

The second implementer run (night of 2026-12-02), after the main session's gate failed on one test, "T-28 (1): every
refusal and usage code of src/ and hook/ is declared by an entry or the shared list, and each declared code is thrown"
(`test/registry.test.ts:549`).

- What was done: `COORDINATOR_LIVE` is declared in the start tool's entry, with its class 1 unchanged (Change 7).
  `seat/coordinator.ts` exports `START_ENTRY` = `{ name: "seat/coordinator.ts start", refuses: ["COORDINATOR_LIVE"] }`:
  the refusal and usage codes of `src/` that the start's own path throws, which is only `COORDINATOR_LIVE`
  (`checkRequirements`, `checkoutRoot`, the lock and the boundary throw environment and transient classes only; the
  tool's other codes are its own `SeatFailure` lines in `seat/`, which the scan does not read). `test/registry.test.ts`
  declares `DECLARING` = the registry's entries and `START_ENTRY`, and both T-28 (1) scans read it: the declaration
  scan (`declarationProblems`) and the scan that every declared code has a test named `CODE: …`
  (`test/seat/coordinator.test.ts` has "COORDINATOR_LIVE: a start while the registered coordinator's process lives …").
- Why the start tool's entry and not the shared list (Decision 14 names both): `SHARED_CODES` holds the codes every
  `limen` command can end with, the runner's and those of the shared command-line path (D-075, the comment of
  `src/operation.ts`), and no `limen` command ends with `COORDINATOR_LIVE`. As a shared code, its `CODE:` test would
  also join the T-38 scan of shared codes' tests that compare no snapshot, whose `WITHOUT_SNAPSHOT` list may only
  shrink. The start tool has no registry entry (Decision 1: a seat file, not a `limen` subcommand), and no other seat
  tool throws a refusal of `src/` yet, so `START_ENTRY` is the first declaration of a seat tool.
- Failing before the fix: `node --test test/registry.test.ts` → 34 tests, 33 pass, 1 fail: the T-28 (1) test above,
  `problems: [ 'COORDINATOR_LIVE is undeclared: src/runtime/coordinator-registration.ts:88' ]`.
- Proof after the fix (D-161 (a): the tests of the scope, `tsc`, `check.mjs` and Biome; no full gate):
  - `node --test test/registry.test.ts` → exit 0, 34/34.
  - `node --test test/seat/coordinator.test.ts` → exit 0, 24/24.
  - `node --test test/structure.test.ts` → exit 0, 76/76 (the basename failure of the first run is gone with the
    untracked `src/runtime/coordinator.ts`, which the main session removed under D-190).
  - `npx tsc --noEmit` → exit 0.
  - `npx biome check --error-on-warnings .` → exit 0 ("Checked 346 files").
  - `node adrian-rebuild/tools/check.mjs` → exit 0.

## Fixes of Decision 15

The third implementer run (night of 2026-12-02), after review round 1 (`review.md`): F1–F5 of `ticket.md` → Decision
15, each test written and run before its fix. The start's order after this run: requirements, project root, account,
engine, coordinator agent folder, route file, registration, tab, Pi (F8 of Decision 16 moves the account check before
the Git top-level check, `## Fixes of Decision 16`).

- F1 (note 1): `engineWriter` of `src/runtime/engine.ts`, the check that spawn runs before a job, is exported, and the
  start tool runs it (`checkEngine`) after the account check and before the coordinator agent folder, always with the
  bridge (`bridged` = true), since `coordinatorArgv` loads the bridge whatever the route. The install's folder, Pi's CLI
  file and the bridge's folder must be root's alone up to `/`, else `ENGINE_UNSAFE` (or `ENGINE_MISSING`,
  `BRIDGE_MISSING` for a part that is gone), exit 4, through `asSeatFailure`, with `next` = `as root: node
  /opt/limen/seat/engine-setup.ts install, then run <the start>`. Tests: "ENGINE_UNSAFE: a folder of Pi's CLI file that
  its group can write exits 4 naming it and the seat step, and runs and registers nothing" and "ENGINE_UNSAFE: a bridge
  folder of root's install that its group can write exits 4 naming it, since every coordinator loads the bridge". The
  tests' fixture now builds root's whole install with `engineInstallRoot` of `test/plant.ts` (Pi's CLI file, the
  bridge, Claude Code, the job agent folder) and the coordinator agent folder beside it.
- F2 (note 2): `Ran` (`seat/program.ts`) gains `signal`, which `runProgram` takes from `spawnSync`. The start tool's new
  `piEnd` returns Pi's status; for a run with a signal and no status it prints `Pi ended by <signal>` on stderr and
  returns 128 plus the signal's number (`os.constants.signals`). `SCOPE_FAILED` (exit 4) stays for a run with `error`
  set, and for one with neither status nor signal, which `spawnSync` does not give. Test: "Pi ended by a signal ends the
  tool with 128 plus the signal's number, naming the signal on stderr" (SIGTERM, 143). Replaced by F6 of Decision 16:
  the exit 128 plus the signal's number is outside T-02's classes, so a signal is now `PI_SIGNALLED`, exit 4.
- F3 (note 3): two tests of paths the tool already has: "in a Herdr pane a tab rename that fails is said on stderr with
  Herdr's reason, and Pi starts still" (stderr exactly `the tab tab-3 keeps its name: herdr tab rename failed: no tab
  tab-3`, exit 0, Herdr then systemd-run) and "an unexpected exception ends the tool with exit 5 and the error on
  stderr, and runs and registers nothing". No code changes for F3, so both pass before the fixes too (T-02's Check asks
  for the tests, not for a change).
- F4 (note 4): `bodyParts` (`src/runtime/context-message.ts`) gives the `CLAUDE.md` part only to a coordinator whose
  bridge runs isolated (`bridgeIsolated`, which `coordinatorAudience` reads from `CLAUDE_BRIDGE_ISOLATED=1`), as it gives
  the `AGENTS.md` part. Tests: the part's test, renamed "A-096: a coordinator whose bridge runs isolated gets the
  project's CLAUDE.md as the last part of its message" (its audience now isolated), and the new "A-096: a project's
  CLAUDE.md changes no message of a coordinator whose bridge does not run isolated, as one started by hand". The golden
  copy `owner-facing-coordinator.md` does not change: its project has no `CLAUDE.md`.
- F5 (note 5): `CoordinatorInput` gains `uid`, the caller's (`process.getuid()` at the entry point, as the other seat
  tools pass it). Right after the project root, `checkAccount` refuses unless that uid owns the project root
  (`statSync(root).uid`), root's uid included: `COORDINATOR_ACCOUNT: the project root <root> belongs to uid <owner>, and
  the tool runs as uid <uid>; the coordinator runs as the account that owns its project`, exit 4, `next` = `as the
  account of uid <owner>, run <the start>`, before anything is written. Test: "COORDINATOR_ACCOUNT: a run by an account
  that does not own the project root, root's included, exits 4 naming both uids, and writes and runs nothing" (no
  `.limen/` in the project or in the home, no runner call).
- Texts: `ENGINE_UNSAFE`'s message says "the code that every job and the coordinator run" in place of "the code every
  job runs", since both callers print it. `docs/setup.md` (the start's steps 2, 3 and 8; the context message's
  `CLAUDE.md` sentence), `docs/seat/README.md` ("Coordinator": what it checks, the signal's exit code, the refusals) and
  `docs/seat/agent-setup.md` (phase 7's refusals) follow F1, F2, F4 and F5. The comments of `seat/coordinator.ts`,
  `src/runtime/coordinator-session.ts` (`coordinatorAudience`) and `src/runtime/context-message.ts` (`CLAUDE_FILE`,
  `bodyParts`) follow too.
- Failing before the fixes (the tests written, the code as round 1 left it): `node --test test/seat/coordinator.test.ts
  test/runtime/context-message.test.ts` → exit 1, 80 tests, 75 pass, 5 fail:
  - "A-096: a project's CLAUDE.md changes no message of a coordinator whose bridge does not run isolated, as one
    started by hand": `Expected values to be strictly equal`, the actual message 70 characters longer than the expected
    one (`… 28332 more characters` against `… 28262 more characters`), the `CLAUDE.md` part.
  - "Pi ended by a signal ends the tool with 128 plus the signal's number, naming the signal on stderr": actual `[4,
    "SCOPE_FAILED: the coordinator's scope limen-coordinator-e2fd68823e9d.scope did not run Pi to its end: it ended with
    no exit code, by a signal\nnext: check systemd-run --user --scope true in this pane, then run …"]`, expected `[143,
    'Pi ended by SIGTERM\n']`.
  - "COORDINATOR_ACCOUNT: a run by an account that does not own the project root, …": actual `[0, false, false, false,
    [{ argv: ['systemd-run', '--user', '--scope', …] }], …]`: the start ran Pi.
  - "ENGINE_UNSAFE: a folder of Pi's CLI file that its group can write …" and "ENGINE_UNSAFE: a bridge folder of root's
    install that its group can write …": actual `[0, false, false, …, [{ argv: ['systemd-run', …] }], …]`: the start
    ran Pi.
  - F3's two tests passed, as said above.

## Fixes of Decision 16

The fourth implementer run (night of 2026-12-02), after review round 2 (`review.md`): F6–F8 of `ticket.md` → Decision
16, each test written or changed and run before its fix. The start's order is now: requirements, the named folder (its
real path, a folder, holding `.agents/limen`; no git), account, its own workspace root or Git top-level (the first git
call), engine, coordinator agent folder, route file, registration, tab, Pi.

- F6 (note 1; T-02): for a run with a signal and no status, `piEnd` throws a seat failure of class 4,
  `PI_SIGNALLED: Pi ended by <signal> in the coordinator's scope <unit>, with no exit code of its own`, whose `next` is
  the start command (`node /opt/limen/seat/coordinator.ts start <folder>`). F2's `Pi ended by <signal>` line,
  `SIGNAL_EXIT_BASE` and the `os.constants` import go. `SCOPE_FAILED` stays for a run with `error` set. F2's test is
  renamed and asserts the class and the code: "PI_SIGNALLED: Pi ended by a signal ends the tool with exit 4 naming the
  signal, with the start command next" (exit 4, a line that starts `PI_SIGNALLED: ` and names SIGTERM, and the `next:`
  line of the start command last).
- F7 (note 2): a new test, "ENGINE_UNSAFE: a bridge folder of root's install that its group can write exits 4 on a route
  that is not bridged too": the route file names the provider `anthropic` and the model `claude-opus-5-5`, which
  `engineRoute` of `src/runtime/engine.ts` does not take as bridged; the bridge's folder is mode 775; the start exits 4
  with `ENGINE_UNSAFE` naming it and runs nothing. No code changes: F1 already checks the bridge with `bridged` = true.
- F8 (note 3): `projectRoot` is split into `namedRoot` (the real path, a folder, `.agents/limen`; no git), then
  `checkAccount` on that real path, then `checkOwnRoot` (`checkoutRoot`, the first git call; `BAD_PROJECT_ROOT` for a
  folder below its top-level), which is now the only step whose `next` is "fix git". Test: "COORDINATOR_ACCOUNT: a run by
  an account that does not own the folder is refused before any git call on it": with `GIT_TRACE` set to a file of the
  fixture, a run as another uid exits 4 with `COORDINATOR_ACCOUNT`, and the trace file does not exist, so no git
  started.
- Texts: the comments of `seat/coordinator.ts` (the header, `piEnd`, `namedRoot`, `checkOwnRoot`, `checkAccount`);
  `docs/setup.md` ("Start a coordinator in a Herdr pane": step 2, the account check before any git call; step 8,
  `PI_SIGNALLED`); `docs/seat/README.md` ("Coordinator" → "What it does": the order of the checks and `PI_SIGNALLED`).
- Failing before the fixes (the tests written, the code as round 2 left it): `node --test test/seat/coordinator.test.ts`
  → exit 1, 32 tests, 30 pass, 2 fail:
  - "PI_SIGNALLED: Pi ended by a signal …": actual `[143, false, true, false]`, expected `[4, true, true, true]`
    (stderr `Pi ended by SIGTERM`).
  - "COORDINATOR_ACCOUNT: a run by an account that does not own the folder is refused before any git call on it":
    actual `[4, true, true]`, expected `[4, true, false]`: the refusal came, but after a git call (the trace file
    exists).
  - F7's test passed, since F7 changes no code. Against a route-dependent check (a temporary change of `start`: the route
    read first and `engineWriter(install, route.provider === "pi-claude")`; removed before the fixes), `node --test
    --test-name-pattern="ENGINE_UNSAFE: a bridge folder" test/seat/coordinator.test.ts` → exit 1, 2 tests, 1 pass,
    1 fail: F1's bridge test passed, and F7's failed with actual `[0, false, false, [{ argv: ['systemd-run', …,
    '--provider', 'anthropic', …] }]]`, expected `[4, true, true, []]`: the start ran Pi.

## Proof

The fourth implementer run, after the fixes of Decision 16 (D-161 (a): the tests of the scope, `tsc`, `check.mjs` and
Biome; no full gate), from the repository root:

- AC-1 `node --test test/seat/coordinator.test.ts` → exit 0, 32/32.
- The readers of `seat/coordinator.ts` and the scans over the changed files and docs: `node --test
  test/seat/coordinator.test.ts test/registry.test.ts test/structure.test.ts test/references.test.ts
  test/help.test.ts` → exit 0, 159/159.
- AC-10 `git grep -n 'R-050' -- src seat test docs templates hook bin` → exit 1, no line (with `--untracked` too).
- `npx tsc --noEmit` → exit 0.
- AC-9 `npx biome check --error-on-warnings .` → exit 0 ("Checked 346 files").
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- AC-7 and AC-8 are the main session's (`fails-before.mjs`, `gate.mjs`).

The third implementer run, after the fixes of Decision 15 (D-161 (a): the tests of the scope, `tsc`, `check.mjs` and
Biome; no full gate), from the repository root:

- AC-1 `node --test test/seat/coordinator.test.ts` → exit 0, 30/30.
- AC-4 `node --test test/runtime/context-message.test.ts` → exit 0, 50/50.
- The tests of the files the fixes change and of their readers: `node --test test/seat/coordinator.test.ts
  test/runtime/context-message.test.ts test/runtime/engine.test.ts test/hook/communication.test.ts
  test/runtime/mistake-guard.test.ts test/seat/alerts.test.ts test/seat/main-watch.test.ts test/registry.test.ts
  test/structure.test.ts test/runtime/coordinator-registration.test.ts` → exit 0, 380/380; the other runners of
  `seat/program.ts`, `node --test test/seat/egress.test.ts test/seat/engine-setup.test.ts
  test/seat/github-setup.test.ts` → exit 0, 64/64.
- AC-10 `git grep -n 'R-050' -- src seat test docs templates hook bin` → exit 1, no line (with `--untracked` too).
- `npx tsc --noEmit` → exit 0.
- AC-9 `npx biome check --error-on-warnings .` → exit 0 ("Checked 346 files").
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- AC-7 and AC-8 are the main session's (`fails-before.mjs`, `gate.mjs`).

The first implementer run, before the fixes of Decisions 14 and 15, from the repository root (D-161 (a): the tests of
the scope, `tsc`, `check.mjs` and Biome; no full gate):

- AC-1 `node --test test/seat/coordinator.test.ts` → exit 0, 24/24.
- AC-2 `node --test test/seat/engine-setup.test.ts` → exit 0, 25/25.
- AC-3 `node --test test/runtime/queue-diagnosis.test.ts` → exit 0, 8/8.
- AC-4 `node --test test/runtime/context-message.test.ts` → exit 0, 49/49.
- AC-5 `node --test test/config.test.ts` → exit 0, 23/23.
- AC-6 `node --test test/runtime/roles.test.ts` → exit 0, 8/8.
- AC-12 `node --test test/runtime/engine.test.ts` → exit 0, 12/12.
- AC-13 `node --test test/job/spawning.test.ts` → exit 0, 3/3.
- `node --test test/runtime/coordinator-registration.test.ts` → exit 0, 5/5.
- The modules the change touches: `node --test test/platform/engine-install.test.ts test/hook/communication.test.ts
  test/runtime/mistake-guard.test.ts test/lock.test.ts test/platform/linux.test.ts test/project/git.test.ts
  test/seat/units.test.ts test/system-error.test.ts test/platform/root-owned.test.ts test/project/modules.test.ts
  test/templates.test.ts test/platform/requirements.test.ts test/runtime/hook-set.test.ts test/cli/continue.test.ts`
  → 230/230; `node --test test/seat/alerts.test.ts test/seat/main-watch.test.ts test/seat/github-setup.test.ts
  test/seat/deploy.test.ts test/s1-spawn.test.ts test/runtime/start-queue.test.ts` → 184/184.
- `node --test test/structure.test.ts` → 75/76: the one failure is "runtime remains dependency-free and TypeScript
  basenames stay unambiguous" (`301 !== 302`), from the untracked `src/runtime/coordinator.ts` beside the ticket's
  `seat/coordinator.ts` (Open point 1); `git ls-files --cached --others --exclude-standard -- '*coordinator*.ts'` shows
  it as the one repeated basename.
- AC-10 `git grep -n 'R-050' -- src seat test docs templates hook bin` → exit 1, no line (and none in the new
  untracked files).
- `npx tsc --noEmit` → exit 0.
- AC-9 `npx biome check --error-on-warnings .` → exit 0 ("Checked 347 files").
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- AC-7 and AC-8 are the main session's (`fails-before.mjs`, `gate.mjs`).

The main session's runs (protocol step 4), after it removed `src/runtime/coordinator.ts` (D-190):
- AC-8 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-050.gate` → exit 1, 2018/2019 (429.7
  s): the T-28 (1) test of `test/registry.test.ts` (`COORDINATOR_LIVE is undeclared`), the change's own deterministic
  failure, fixed as Decision 14 by a fresh implementer; then → exit 0, 2019/2019 (407.4 s); after the fixes of
  Decision 15 → exit 0, 2026/2026 (403.9 s); after the fixes of Decision 16 → exit 0, 2028/2028 (409.7 s).
- AC-7 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-050.fails` → exit 0 after
  Decision 14, again after Decision 15 and again after Decision 16 (`## Fails before`).

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-050.fails` → exit 0, run again after the fixes of Decision 15 and of Decision 16 (the
first run, after Decision 14, gave 208 tests, 191 pass, 17 fail). The last run took the 14 new and changed test files
against `HEAD`'s code: 209 tests, 192 pass, 17 fail. The new tests of `test/seat/coordinator.test.ts` (F1–F3, F5–F8)
are inside a file that fails to load at `HEAD`; each failed against the code before its fix, F3's two and F7's excepted,
which pin code that already held (`## Fixes of Decision 15`, `## Fixes of Decision 16`).

- Six files fail to load at `HEAD`: `test/config.test.ts` (`SyntaxError: The requested module '../src/config.ts' does
  not provide an export named 'coordinatorEnvironment'`), `test/registry.test.ts`,
  `test/runtime/coordinator-registration.test.ts`, `test/runtime/queue-diagnosis.test.ts`,
  `test/runtime/roles.test.ts` and `test/seat/coordinator.test.ts` (the modules or exports they import do not exist).
- `test/hook/communication.test.ts`: "a coordinator's session whose bridge runs isolated (CLAUDE_BRIDGE_ISOLATED=1)
  starts with the project's AGENTS.md in its message".
- `test/job/spawning.test.ts`: "a package of root's install whose package.json cannot be read is recorded as
  unreadable with the error's code, and the versions still resolve".
- `test/platform/engine-install.test.ts`: "the install is /opt/limen-engine with the packages of Pi, the bridge and
  Claude Code and the job's and the coordinator's agent folders below it, also when LIMEN_ENGINE_DIR is set outside
  test mode"; "in test mode LIMEN_ENGINE_DIR names the folder in place of /opt/limen-engine, with the same paths below
  it".
- `test/runtime/context-message.test.ts`: "A-051: the context message of the coordinator for a project as limen init
  leaves it is its reference file, owner-facing-coordinator.md"; "D-179: a coordinator whose bridge runs isolated gets
  the project's AGENTS.md after its styleguide"; "A-096: a coordinator whose bridge runs isolated gets the project's
  CLAUDE.md as the last part of its message"; "A-096: a coordinator whose bridge runs isolated gets the project's
  AGENTS.md, then its CLAUDE.md".
- `test/seat/engine-setup.test.ts`: "the coordinator agent folder beside the job agent folder holds claude-bridge.json
  naming the installed Claude Code's claude entry with no settings source, and an empty auth.json"; "the job agent
  folder's settings name the project as Claude Code's one settings source and the coordinator agent folder's none";
  "BAD_DATA: a Claude Code package whose package.json names no version ends the install with exit 4 naming the file,
  before the swap" (at `HEAD` the install exits 0 and swaps: `+ 0, + false, - 4, - true`).
- Pass at `HEAD` by design: the split tests of Change 10 (c) (three in `test/runtime/engine.test.ts`, four in
  `test/seat/engine-setup.test.ts`), which hold the same assertions as the tests they replace, one mechanism each; and
  three guards of behaviour `HEAD` already has: "A-096: a project's CLAUDE.md changes no job's message, whether its
  bridge runs isolated or not", "A-096: a project's CLAUDE.md changes no message of a coordinator whose bridge does not
  run isolated, as one started by hand" (F4) and "A-042: a project's AGENTS.md changes the message of no role whose
  bridge does not run isolated, the coordinator's included" (renamed).

## Deviations from the ticket

1. The coordinator module is `src/runtime/coordinator-session.ts`, not a file named `coordinator.ts`: the ticket names
   `seat/coordinator.ts`, and `test/structure.test.ts` refuses a repeated basename (D-189's rule). The first name,
   `src/runtime/coordinator.ts`, is an untracked file of this run that the implementer may not delete; it now holds
   only `export {};` and a comment (Open point 1).
2. Change 5's allow-list also passes `XDG_RUNTIME_DIR` and `DBUS_SESSION_BUS_ADDRESS`, read as D-179 (4)'s "the
   session's names": `systemd-run --user`, which starts the coordinator's scope with this environment, finds the user
   manager only through them (the requirements test's "Failed to connect to bus: No medium found"), and every
   `limen spawn` of the coordinator starts a job's user scope the same way (A-029; `JOB_PASSES` passes both for that,
   R-026). "Terminal and colour names" are `TERM` and `COLORTERM`; the locale names `LANG` and `LC_*`; the Herdr names
   `HERDR_*`.
3. The scope's words are those of the jobs' scopes (`--quiet --collect --unit=<unit>.scope --`), not literally
   `--unit limen-coordinator-<id>`: the unit is the same `limen-coordinator-<id>.scope`, `--collect` lets a restart take
   the name after a failed scope, and `--quiet` keeps systemd-run's line out of the pane.
4. Change 1 (c) uses R-128's tree form (`rootOwnedTreeProblem`), so an entry of the folder that another account can
   write (its `claude-bridge.json`) refuses too, not only the folder and the folders above it. Change 6's route file
   is refused also when it is not root's alone (`rootOwnedProblem`), as "the root-owned seat file" reads.
5. `capturedVersions` (Change 10 (b)) gives `unreadable (BAD_DATA)` for a `package.json` that reads but names no version
   string, which the ticket's text puts in neither case; `unavailable` stays for a missing file alone (T-01: the record
   says why).
6. A failed tab rename does not stop the start: the tool prints `the tab <id> keeps its name: herdr tab rename failed:
   …` on stderr and starts Pi (the name only shows the owner which tab it is). The entry point ignores SIGINT and
   SIGQUIT while Pi runs, as `system(3)` does, so the registered process stays the scope's parent.
7. Beyond the ticket's test list: `test/runtime/coordinator-registration.test.ts` (the read function has no other
   caller yet) and one test in `test/hook/communication.test.ts`; `coordinatorSession` there now unsets
   `CLAUDE_BRIDGE_ISOLATED`, so the existing test does not depend on the runner's environment.
8. Decision 14's fix changes the T-28 (1) test file too: the start tool has no registry entry, so its entry
   (`START_ENTRY`) reaches the scans only when `test/registry.test.ts` reads it beside `REGISTRY` (`## Fix of Decision
   14`); the scans' rules in `test/coverage.ts` are unchanged.
9. F1 checks the bridge's folder whatever the route file names (`engineWriter(install, true)`), since
   `coordinatorArgv` always loads the bridge; spawn checks it only on a bridged route. Spawn's `ENGINE_UNSAFE` message
   is one clause wider ("every job and the coordinator"), since the start tool prints the same message.
10. F5's uid is an input of the tool (`CoordinatorInput.uid`), as `requirements` and `run` are, since a test cannot
    make a project that another account owns. "Root included" is read as the rule says: root is refused as any account
    that does not own the project root, and passes only on a project root that root owns.
11. F3 changes no code, so its two tests pass before the fixes as after them (`## Fixes of Decision 15`).
12. F1, F2, F4 and F5 change what `docs/setup.md`, `docs/seat/README.md` and `docs/seat/agent-setup.md` say of the start
    and of the coordinator's message (Change 8's docs), so those passages follow; F6 and F8 change them again
    (`docs/setup.md` steps 2 and 8, `docs/seat/README.md` → "What it does"), so F2's exit 128 plus the signal's number
    is in no doc now and `PI_SIGNALLED` is.
13. F7 changes no code, so its test passes before the fixes as after them; it fails against a route-dependent check of
    the bridge, a temporary change of `start` that was removed (`## Fixes of Decision 16`).
14. F8's premise, read in the round-2 code and not run as root (observed): git's refusal of a repository that another
    account owns did not reach the owner as `GIT_FAILED`. `workspaceRoot` (`src/project/git.ts`) takes a failing `git
    rev-parse --show-toplevel` as "no Git repository", so a folder holding `.agents/limen` passed as its own workspace
    root and the account check refused next. The fix is made as decided: the order no longer rests on that reading, and
    no git runs in the folder for another account (Open point 4).

## Unmeasured

- The coordinator's context message is smaller by the two manual passages and grows by the project's `AGENTS.md` and
  `CLAUDE.md` parts: `unmeasured`, M-01 (`context-size.mjs --project` on the seat) and M-13 (the budget test holds).
- One raw coordinator request with the new message, an isolated bridge and `settingSources` = `[]`: `unmeasured`, M-02.
- Seat behaviour the repository cannot show: an interactive Pi with a root-owned agent folder (step 5.4), what Herdr
  shows without `herdr-agent-state.ts` (5.4), the coordinator following `CLAUDE.md` and a checkout hook not running
  (5.4), the reboot and the pane restore (5.11), `DISABLE_UPDATES` and the root Claude Code (5.20), jiti's transpile
  time with its cache off (Risk 3): deployment steps, no M-NN.
- Fixes of Decisions 15 and 16 on the seat: that `systemd-run --user --scope` hands the tool Pi's end by a signal as
  the run's signal, which `PI_SIGNALLED` reports (F6, in place of F2's exit), and that the start passes for the agents'
  account, which owns each project's checkout (F5), with no git call before the account check (F8): step 5.4, no M-NN.

## Open points

1. Closed: the main session removed the untracked `src/runtime/coordinator.ts` (D-190: `git add` then `git rm -f`)
   before the gate, in which `test/structure.test.ts` passes.
2. A coordinator that its start tool starts loads neither `coordinator-handoff.ts` nor `statusline.ts` from
   `~/.pi/agent/extensions/` (`--no-extensions`, root's agent folder), so between this deployment and R-125 (the status
   line as a hook) and R-052 (the handoff tool) the seat's coordinator has neither; `docs/seat/README.md` → "Pi
   extensions" says so.
3. `docs/groups.md` and `docs/remote.md` still describe a coordinator opened with `LIMEN_COORDINATOR=1` by hand: they
   belong to R-130 and R-131 (the stub and the variable), which the ticket's doc list leaves out.
4. Observed, not changed (outside the ticket): `workspaceRoot` (`src/project/git.ts`) takes every failing `git rev-parse
   --show-toplevel` as "no Git repository", so a Git checkout that git refuses, such as another account's, and that
   holds `.agents/limen` counts as a Limen workspace for every caller of `checkoutRoot` and `projectRootAt`, not only
   for the start tool (Deviation 14).
5. Observed, not changed (Change 1 (g)): the tool ends with Pi's own exit code, unchanged. A Pi that handles a signal
   itself and exits with 128 plus its number (E-17 shows that for print mode: 143 after a TERM, 129 after a HUP; the
   coordinator's interactive mode is not read) gives the tool an exit code in T-02's forbidden 126–255, which F6 does not
   cover, since `spawnSync` then reports a status and no signal. Review round 3's note 2 restates it; the rounds of
   fixes are spent and no planned ticket rewrites the tool's exit, so it stays here for gate 5.5 (D-092).
6. Review round 3's note 1, not changed: the start tool's own process reads the test knobs when its shell has
   `LIMEN_TEST_MODE=1` (`LIMEN_ENGINE_DIR`, `LIMEN_ROOT_TOP`, `LIMEN_ROOT_UID`), so such a shell could make it accept an
   engine the account owns as root's; the allow-list keeps the knobs from Pi (T-03), and spawn reads them the same way
   at `HEAD`. Setting them in the owner's pane takes a write to the account's shell start-up files, which gate 2's G2
   accepts as a risk of the shared account; the main session's reading, for gate 5.5 (D-092).
