<!-- PL: Wynik R-082 (18.12, przebieg 2 nocy D-279; bramka zielona, recenzja PASS w rundzie 2): koniec kodu
`UNTYPED` (błąd systemowy Node daje `SYSTEM_FAILED`, klasa środowiska, inny zwykły błąd jest wewnętrzny), odczyty gita
w sprawdzeniu ticketów przez `requireGit` (`GIT_FAILED`) i `tar` jako `CHECK_FAILED`, usunięty nieosiągalny
`BAD_PRIORITY`, każdy skan `test/structure.test.ts` jako asercja zera albo ostateczna lista wyjątków z powodem i testem
nieaktualnego wpisu, komentarze i `docs/commands.md` przepisane. Przegląd zmiany 1 sprawdzony linia po linii przy
`c2cca8dd`; nowe testy padały przed zmianą. Runda 2 poprawia uwagi recenzji: `JOB_FOLDER_READERS` ma powód w polu
każdego wpisu i test wpisu bez pliku, a komentarz w `test/job/job.test.ts` i zdanie o komendach zmiany w
`docs/commands.md` mówią, co jest prawdą teraz. -->

# R-082 outcome

## What was done

- **Change 1.** The survey below, checked line by line at the start commit `c2cca8dd`, finds three paths by which a
  child process's non-zero exit reached `failureOf` as a plain `Error`; each now ends with a named failure:
  - `gitText` (`src/project/git.ts`) runs git through `requireGit`, so a failed call is `GIT_FAILED` with git's words.
    Its callers are land's ticket check, the test-line cap and the renumber's history.
  - `extractTicketsAtTip` (`src/spec/ticket-check.ts`) has git write the tickets' archive through `gitText`
    (`git archive --format=tar --output=<tip>/tickets.tar`), so a branch git cannot read is `GIT_FAILED`.
  - `tar -x -f` then unpacks the archive in the tip folder. A tar that fails (a non-zero exit, or a spawn error) is
    `CHECK_FAILED`, class `environment`, `next` null. Its message is `tar cannot unpack the tickets of <branch> into
    <folder>: <tar's words>` (Decision 4 (a)).
- **Change 2.** `failureOf` (`src/outcome.ts`) maps a system error (`isSystemError`) to `SYSTEM_FAILED`, class
  `environment`, with Node's message, `next` null and the error as its cause; every other value that is no `LimenError`
  is `INTERNAL`. `UNTYPED` leaves `src/outcome.ts` and `SHARED_CODES` (`src/operation.ts`), and `SYSTEM_FAILED` joins
  `SHARED_CODES`. The `UNTYPED:` test of `test/outcome.test.ts` is now the `SYSTEM_FAILED:` test: `limen status` on a
  job whose Herdr tab file is a folder ends `EISDIR`, `environment`, `SYSTEM_FAILED`, exit 4. Two unit tests of
  `failureOf` cover the rest: a plain `Error` with no `syscall`, with no code or an `ERR_` code, ends `INTERNAL`,
  exit 5; an `Error` with `syscall` ends `SYSTEM_FAILED`, exit 4.
- **Change 3.** `parsePriority` (`src/runtime/start-queue.ts`) has no check of its own now. It reads the value the
  parser checked against the choices 1, 2 and 3 and returns it typed as the choice, `(typeof PRIORITIES)[number]`.
  `BAD_PRIORITY` leaves spawn's and continue's registry entries. `UNREACHED` of `test/registry.test.ts` is gone: the
  T-28 (1) test asserts that every declared code has a `CODE:` test, with no exception.
- **Change 4** (`test/structure.test.ts`, Decision 4 (b)):
  - Every count at zero is an assertion of zero whose message lists the sites, with no baseline constant:
    - `UNTYPED_THROWS` and `JSON_PARSE` read `<path>:<line>` through `literalSites`.
    - `CASTS` (both counts) lists `<path>:<line>: <cast>`.
    - `OUTSIDE_RUNNER` lists the commands.
    - `THROWLESS_HANDLERS` lists `<path>:<line>: <function>`.
    - `DEBT_SUPPRESSIONS` lists `<path>: <rule>`.
    - `MIXED_COMMAND_FILES`, empty since R-065, is gone with its `mixed` mechanism. Its four fixture tests are now three
      tests of `reachedTransitions` and `unlistedWaits`.
  - `ratchetMessage`, `literalCount` and `handlerDifferences` are gone with the baselines, and so is the
    `handlerDifferences` fixture test.
  - One generic staleness check, `goneExceptions`, takes a list and its scan (`ExceptionScan`). It names each entry
    whose file is gone or whose file holds no site the entry excuses. A fixture test proves it, and it runs on
    `CAST_EXCEPTIONS` (final and empty), `LOCK_NAME_EXCEPTIONS`, `JOB_NAME_EXCEPTIONS`, `MATCHER_EXCEPTIONS` and
    `JOB_ID_PATTERN_EXCEPTIONS`.
  - Each of those lists has a `reason` per entry now. `LOCK_NAME_EXCEPTIONS` had none, and `MATCHER_EXCEPTIONS` and
    `JOB_ID_PATTERN_EXCEPTIONS` had them as comments. The scans read the entries through the same `keeps` as the
    staleness check.
  - The staleness check found two stale `MATCHER_EXCEPTIONS` entries. `src/job/spawning.ts` "`record?.label ===
    label`" and `src/integrations/herdr.ts` "`row.label !== name`" stand in no file at `c2cca8dd`, so they leave the
    final list. The fixture test of the matcher scan now passes its own exception (`jobMatchers` takes `exceptions`).
  - These lists already held a reason per entry and a check both ways: `HANDLER_EXCEPTIONS`, `WRITE_EXCEPTIONS`,
    `READ_WAITS`, `GIT_NAME_EXCEPTIONS`, `SHARED_WRITE_EXCEPTIONS`, `REPOSITORY_TESTS`, `ATTRIBUTION` and `KEPT_WAITS`.
    Each comment now says the list is final and what fails when an entry's site is gone. The `WRITE_EXCEPTIONS` type no
    longer offers "the ticket that removes them" as a reason.
  - `claimsType` takes `Promise<unknown>` as `unknown` only for an async function's return (`isAsync`, Decision 3). The
    cast scan's fixture adds a function and an arrow, neither async, declared `Promise<unknown>`, and both are counted.
- **Change 5.**
  - The comments that spoke of R-082 in the future say what holds: `src/boundary.ts:4`, `src/operation.ts:10` and
    `:27`, `src/outcome.ts:41`, `src/system-error.ts:2`, `test/outcome.test.ts:288`, `test/registry.test.ts:771`, and
    the seven of `test/structure.test.ts`.
  - The header of `src/system-error.ts` says what the module holds and that it imports nothing, so that any module,
    `src/outcome.ts` and what it loads among them, imports it with no cycle. The false claim about `src/platform/` and
    "the listed lines that R-082 moves" are gone.
  - `docs/commands.md`: the class-4 row names `SYSTEM_FAILED`, and the `UNTYPED` sentence is gone. "never `UNTYPED`"
    is gone, so the sentence names `CHECK_FAILED` alone. The `code` and `next` bullets name `SYSTEM_FAILED` in place of
    `UNTYPED`. "The other change commands move to this shape in later tickets" is gone.
  - The other comments that named `UNTYPED` in `src/` are rewritten (`src/operation.ts`: `checkFailure`,
    `isPlainError`, the header), and so is `test/operation.test.ts:190` ("never UNTYPED" → "never a refusal"). The
    historical comments of `test/` that say a code was `UNTYPED` before a named ticket stay (Out of scope).

## Change 1: survey

All lines are at `c2cca8dd`. Found with these commands:

- `git grep -n -E "\b(execFileSync|execSync|spawnSync|execFile|exec|spawn|fork)\(" -- src hook seat bin`, with the
  regular expressions' `.exec(` dropped;
- `git grep -n -E "from \"(node:)?child_process\"" -- src hook seat bin`;
- `git grep -n -E "new Error\(|\bError\(" -- src hook seat bin`;
- `git grep -n -w failureOf -- src hook seat bin`.

`execSync`, `exec`, `fork` and `promisify` have no call there. I checked each row below against the code and corrected
two of the draft's rows. The `git archive` row is no binary read now but a file that git writes. The `tar` row is no
open question now but `CHECK_FAILED` (Decision 4 (a)).

A plain `Error` that is no system error has no `syscall` and no code but an `ERR_` one (`isSystemError` of
`src/system-error.ts`). A child process gives one only in two ways:

- `execFileSync` with a non-zero exit: Node's `genericNodeError` with `status`, `stdout` and `stderr`, and no `code` or
  `syscall`;
- the callback of an asynchronous `execFile`.

`spawnSync` never throws for an exit, and its `result.error`, like the `error` event of `spawn`, is a system error. No
code of `src/` or `hook/` throws such an error itself: `throw new Error(` has no site. The one `new Error(`, at
`src/job/criteria-runs.ts:144`, goes into a side-failure sink and is never thrown.

### Paths that reached `failureOf` as a plain `Error` that is no system error

| Site | Call | Reached by | Failure now |
|---|---|---|---|
| `src/project/git.ts:1177-1179` (`gitText`) | `execFileSync("git", …)` | its callers below | `GIT_FAILED` through `requireGit` |
| `src/spec/ticket-check.ts:364` (`targetTicket`) | `gitText` (`ls-tree`) | `limen ticket check`, a read command ending through `failureOf` at `src/main.ts:36`; land's validate (`src/job/landing.ts:454`, `CHECK_FAILED` through `checkFailure` before) | `GIT_FAILED` |
| `src/spec/ticket-check.ts:379` (`changedTickets`) | `gitText` (`diff --name-status`) | the same two | `GIT_FAILED` |
| `src/spec/ticket-check.ts:412` (`duplicateTicketErrors`) | `gitText` (`ls-tree`) | the same two | `GIT_FAILED` |
| `src/spec/ticket-check.ts:446` (`removedTickets`) | `gitText` (`diff --name-status`) | the same two | `GIT_FAILED` |
| `src/job/landing.ts:1248` (`landTestCap`) | `gitText` (`diff --numstat`) | land's validate only (`CHECK_FAILED` before) | `GIT_FAILED` |
| `src/spec/ticket-moves.ts:818` (`renumberedFolder`) | `gitText` (`log --grep`) | `ticket renumber`'s validate through `view.hold` (`CHECK_FAILED` before) | `GIT_FAILED` |
| `src/spec/ticket-check.ts:390` (`extractTicketsAtTip`) | `execFileSync("git", ["archive", …])` | `limen ticket check`; land's validate | `GIT_FAILED`: `gitText` with `--output` into the tip folder |
| `src/spec/ticket-check.ts:394` (`extractTicketsAtTip`) | `execFileSync("tar", ["-x", …])` | `limen ticket check`; land's validate | `CHECK_FAILED` (Decision 4 (a)) |

One handler on these paths passes a caught value on as it is: the `try … finally` of `landTicketCheck`
(`src/spec/ticket-check.ts:298-332`), which passes the error of `gitText`, `git archive` and `tar` on to
`checkBranchTickets` and `main`. Land's and renumber's paths go through `checkFailure` (`src/operation.ts:152`) before
`failureOf`, which keeps a `LimenError` as it is, so land now names `GIT_FAILED` where it named `CHECK_FAILED`, both
exit 4.

### Every other start of a child process: its failure never reaches `failureOf` as such an error

| Site | Call | What its failure becomes |
|---|---|---|
| `hook/wake.ts:891` (`herdrCall`) | `execFile` | the callback ignores it: Herdr reporting is advisory (`bestEffortSync`) |
| `src/integrations/herdr.ts:290` (`notify`) | `execFile` | `false`, a value its caller reads |
| `src/runtime/checks-step.ts:174` (`listRuns`) | `execFile("gh", …)` | the words of `callFailure`, a value |
| `src/job/spawning.ts:1699` (`probeVersion`) | `spawn` | `""` on `error` or a non-zero exit, a value |
| `src/platform/linux.ts:283` (`startInScope`) | `spawn` | its `error` rejects with the system error; a scope that does not run is `SCOPE_START_FAILED` |
| `src/research/engine-run.ts:465` | `spawn` | the run's ending, a value |
| `src/research/fetch.ts:360` | `spawn("git", …)` | a resolved value |
| `src/runtime/job-setup.ts:50` | `spawn` | the failure's words, a value |
| `src/runtime/wrapper.ts:513` | `spawn` | the engine's outcome, a value |
| `src/integrations/github-claims.ts:629` | `spawnSync` (Herdr) | `HERDR_FAILED` |
| `src/integrations/github-claims.ts:760` | `spawnSync("getent", …)` | `GITHUB_GROUP` |
| `src/integrations/github-claims.ts:800` | `spawnSync("git", …)` | `GITHUB_GIT` |
| `src/integrations/github-coordinator.ts:17`, `:24` | `spawnSync("id")`, `spawnSync("sudo")` | `GITHUB_PRIVILEGED`, or a value |
| `src/integrations/github-doctor.ts:104` (`command`) | `spawnSync` | `undefined`, a value |
| `src/integrations/github-doctor.ts:189-191` | `spawnSync("test", …)` | `result.error` thrown as it is: a system error, which the doctor's `checkRead` names |
| `src/integrations/github-doctor.ts:279` | `spawnSync("sudo", …)` | a value of the report |
| `src/integrations/github-poller.ts:1482`, `:1483` | `spawnSync("id", …)` | `GITHUB_PRIVILEGED` |
| `src/integrations/github-review.ts:145` | `spawnSync("git", …)` | `undefined`, which its caller names `GITHUB_ORIGIN` |
| `src/integrations/herdr.ts:603` (`advisoryCall`) | `spawnSync` | not read, by design: the surfaces are additive |
| `src/integrations/herdr.ts:629` (`herdrAnswer`) | `spawnSync` | `HERDR_FAILED` |
| `src/integrations/hunk.ts:77` | `spawnSync` | `HUNK_FAILED` |
| `src/job/landing.ts:1253` (`landTestCap`) | `spawnSync("git", ["grep", "-c", …])` | `.stdout` read with no status check (Open point 1) |
| `src/platform/linux.ts:232`, `:389`, `:406`, `:432`, `:716`, `:752`, `:760` | `spawnSync` (`ps`, `systemctl`, `systemd-analyze`, `systemd-run`, `getfacl`, `setfacl`) | values (`callFailure`, `linesOf`), which the callers name |
| `src/platform/requirements.ts:186` | `spawnSync("git", …)` | `MISSING_TOOL` (`gitStartFailure`) or `MISSING_FEATURE` |
| `src/project/git.ts:809` (`blobTexts`) | `spawnSync("git", ["cat-file", "--batch"])` | `GIT_FAILED` |
| `src/project/git.ts:1197` (`git`) | `spawnSync` | its status read by `requireGit` (`GIT_FAILED`) or by the caller; a spawn error other than `ENOENT` or `EACCES` thrown as it is (`:1221-1224`), a system error |
| `src/project/summary.ts:780`, `:847` | `spawnSync` (Herdr) | lines or `undefined`, values |
| `src/runtime/launcher.ts:51` | `spawnSync` | the run's outcome with its error, a value |
| `src/spec/series.ts:146` | `spawnSync("git", ["for-each-ref", …])` | `.stdout ?? ""` with no status check (Open point 2) |
| `seat/deploy.ts:457` (`verify`) | `spawnSync` | `VERIFICATION_FAILED` |
| `seat/deploy.ts:522` (`git`) | `spawnSync("git", …)` | a value; its callers `gitText` and `ran` give `GIT_FAILED` |
| `seat/program.ts:52` | `spawnSync` | a value |
| `seat/sweep-units.ts:64` | `spawnSync("systemd-analyze", …)` | `UNITS_INVALID` |
| `bin/limen-group-fixture.mjs:36` | `spawnSync("git", …)` | a plain `Error` (`:38`) in a fixture script run by hand, which prints no final line and calls no `failureOf` |

The seat's tools end through `failureOutcome` of `seat/tool-outcome.ts`, never `failureOf`, so a plain `Error` there is
internal already. The one exception is `seat/research-account.ts:501`, which takes `stepFailure` first.

Several other callers of `failureOf` take the errors of the paths above only through `stepFailure` or
`checkFailure`, or take none of them:

- `src/lock.ts:455`, `src/operation.ts:207`;
- `src/job/landing.ts:809`, `:855`, `:903`, `src/job/filing.ts:251`, `src/job/group-control.ts:497`, `:498`, `:779`;
- `src/runtime/resuming.ts:144`, `src/runtime/sweeping.ts:298`;
- `src/spec/lanes.ts:826`, `:925`, `src/spec/ticket-folders.ts:426`, `src/spec/ticket-migration.ts:621`;
- `src/owner/decision-changes.ts:580`, `src/project/main-move.ts:68`, `src/integrations/github-poller.ts:1518`.

## Fails before

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-082.fails` → exit 0; the six new and changed test files copied over HEAD `c2cca8dd` ran
there with tests 382, pass 375, fail 7, each a test of this ticket:

- "GIT_FAILED: ticket check of a branch whose ticket git cannot read from its store exits 4 with git's words"
- "CHECK_FAILED: ticket check whose tar fails exits 4 and names tar, the branch and the folder it unpacks into"
- "failureOf makes a plain Error with no syscall, with no code or a Node ERR_ code, an internal error with exit code 5"
- "failureOf makes a Node system error SYSTEM_FAILED of class environment with exit code 4, Node's message and a null
  next"
- "SYSTEM_FAILED: a read of the file system that fails for another reason than its absence exits 4 with Node's message"
- "GIT_FAILED: gitText of a git call that fails throws an environment error with git's words"
- "T-28 (1): every declared code has a test named CODE: …" (`BAD_PRIORITY` and `UNTYPED` without a test)

The cast scan's fixture line for a non-async `Promise<unknown>` lives in the test file, so it passes in that copy
(D-276 (4)); its proof is the implementer's in-tree run below.

The implementer's runs: I ran each command in the tree with the new and changed tests and every source file still as
at `c2cca8dd`, before any source change:

1. `node --test --test-name-pattern="gitText" test/project/git.test.ts` → exit 1, 1 test, 0 pass, 1 fail:
   "GIT_FAILED: gitText of a git call that fails throws an environment error with git's words". The thrown value was
   `Error: Command failed: git rev-parse --verify gone\nfatal: Needed a single revision` (`execFileSync`'s plain
   `Error`), not `{ class: 'environment', code: 'GIT_FAILED', message: 'fatal: Needed a single revision' }`.
2. `node --test --test-name-pattern="GIT_FAILED: ticket check|CHECK_FAILED: ticket check whose tar" test/cli/ticket.test.ts`
   → exit 1, 2 tests, 0 pass, 2 fail:
   - "GIT_FAILED: ticket check of a branch whose ticket git cannot read from its store exits 4 with git's words": actual
     `[1, { class: 'refused', code: 'UNTYPED', next: null }, true]`, expected
     `[4, { class: 'environment', code: 'GIT_FAILED', next: null }, true]`. Stderr:
     `Command failed: git archive lost -- :(glob)spec/features/**/ticket.md` /
     `error: invalid object 100644 a581ab80… for 'spec/features/planned/F002-added/ticket.md'`.
   - "CHECK_FAILED: ticket check whose tar fails exits 4 and names tar, the branch and the folder it unpacks into":
     actual `[1, { class: 'refused', code: 'UNTYPED', next: null }]`, expected
     `[4, { class: 'environment', code: 'CHECK_FAILED', next: null }]`. Stderr:
     `Command failed: tar -x -C /tmp/limen-land-I2UJfn` / `tar: Unexpected EOF in archive`.
3. `node --test --test-name-pattern="failureOf makes a plain Error with no syscall|failureOf makes a Node system error|SYSTEM_FAILED:" test/outcome.test.ts`
   → exit 1, 3 tests, 0 pass, 3 fail:
   - "failureOf makes a plain Error with no syscall, with no code or a Node ERR_ code, an internal error with exit code
     5": both errors gave `'refused', 'UNTYPED', …, 1`, not `'internal', 'INTERNAL', …, 5`.
   - "failureOf makes a Node system error SYSTEM_FAILED of class environment with exit code 4, Node's message and a null
     next": `'refused', 'UNTYPED', …, 1`, not `'environment', 'SYSTEM_FAILED', …, 4`.
   - "SYSTEM_FAILED: a read of the file system that fails for another reason than its absence exits 4 with Node's
     message": `1 !== 4`, final line `{"class":"refused","code":"UNTYPED","next":null}` after
     `EISDIR: illegal operation on a directory, read '…/herdr/tab'`.
4. `node --test --test-name-pattern="the cast scan counts JSON.parse taken by a declared type" test/structure.test.ts`
   → exit 1, 1 test, 0 pass, 1 fail. The scan missed the new fixture lines `[26, 'return JSON.parse(said);', false]`
   (a `function promised(): Promise<unknown>`, not async) and
   `[28, '(): Promise<unknown> => JSON.parse(said)', false]`.
5. `node --test --test-name-pattern="T-28 \(1\): every declared code has a test named" test/registry.test.ts` → exit 1,
   1 test, 0 pass, 1 fail: actual `['BAD_PRIORITY', 'UNTYPED']`, expected `[]`. `BAD_PRIORITY` has no test, since no
   command line reaches it, and `UNTYPED`'s test became `SYSTEM_FAILED`'s.

## Proof

Run in the working tree after the change, from the repository root. The full gate is the main session's (D-161 (a)):
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-082.gate` → exit 0 in round 1 (tests
4608/4608, tools 873/873) and in round 2 (4609/4609, tools 873/873).

- AC-1: `node --test test/outcome.test.ts test/registry.test.ts test/structure.test.ts test/operation.test.ts` → exit
  0, 228 tests, 228 pass, 0 fail.
- AC-2: `git grep -n -w UNTYPED -- src hook seat bin docs test/outcome.test.ts` → no match. The tool showed no
  output and no error line, as for grep's exit 1, and the same command piped into `wc -l` printed `0`.
- AC-3: `git grep -n -i "until R-082" -- src hook seat bin test` → no match, the same way (`wc -l`: `0`).
- AC-4: `git grep -n -w BAD_PRIORITY -- src test docs` → no match, the same way (`wc -l`: `0`).
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src hook seat bin test` → exit 0, 475 files, no fixes.
- The other tests of the files this change touches, all exit 0:
  - `node --test test/project/git.test.ts`: 19 of 19.
  - `node --test test/cli/ticket.test.ts`: 135 of 135.
  - `node --test --test-name-pattern="TICKET_CHECK_FAILED: land|TEST_LINE_CAP|testLineCap|limen land:|ticket check passes|limen ticket check of a branch" test/cli/land.test.ts`:
    11 of 11. These are land's ticket check and test-line cap, which take the new `gitText`, archive and tar.
  - `node --test --test-name-pattern="a held gate starts its queued jobs by priority|continue resumes the parent's session, linked|BAD_ARGUMENT: continue with --priority given twice" test/cli/spawn.test.ts test/cli/continue.test.ts`:
    3 of 3, the tests that pass `--priority`.
  - `node --test test/help.test.ts`: 17 of 17, with the registry sections of `docs/commands.md`.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors" (PL summaries: 1081 files; ticket folders: 258).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files, no fixes.
- The Risk's grep: no unit of the seat reads exit 1 as "refused, try later".
  - `git grep -n -i -E "exit|Restart|status" -- seat/units.ts` → one line, `seat/units.ts:450`, a comment on a failure
    of class environment (exit 4). No unit sets `SuccessExitStatus`, `RestartPreventExitStatus` or another rule for
    exit 1.
  - `git grep -n -i -E "exit(ed)? (code )?1\b|status (=|==|===) ?1\b|\b1\) refus|SuccessExitStatus|RestartPreventExitStatus|exitCode === 1|status === 1" -- docs/seat seat/units.ts`
    → `docs/seat/README.md:30` and `:81` describe the engine install's and the owner channel's own refusals with
    exit 1. `docs/seat/agent-setup.md:119`, `:124`, `:132` and `:170` are `exit 1` lines of a setup shell script. None
    is a unit or timer that reads a Limen command's exit 1.

## Deviations

1. The ticket did not settle how the `git archive` call goes through `requireGit`. `requireGit` reads git's output as
   UTF-8 text, which would damage a tar stream, so git writes the archive into the check's own temporary folder
   (`--output=<tip>/tickets.tar`, mode 0700 from `mkdtemp`, removed with the folder), and tar reads that file
   (`tar -x -f <file> -C <tip>`). No reader of the tip lists its top folder (`laneFolders` reads `spec/features/<lane>`
   only).
2. `gitText` has no 64 MiB cap now: `requireGit` sets none, like every other git read of `src/project/git.ts`.
3. A tar that cannot start (missing or not executable) ends `CHECK_FAILED` with Node's message too, as `blobTexts`
   names a spawn error and a non-zero exit both `GIT_FAILED`. Decision 4 (a) names only the non-zero exit.
4. `parsePriority` keeps its name and its `string | undefined` parameter, as `limen ask`'s `--kind` reads a value the
   parser checked. A value outside the choices, which the parser refuses with `BAD_ARGUMENT`, gives no priority (the
   default), never a refusal.
5. `MIXED_COMMAND_FILES` is gone with its `mixed` parameter of `unlistedTransitions` (now `reachedTransitions`) and
   `unlistedWaits`. That removed one fixture test, "the comparison with the mixed command files finds an entry whose
   read commands reach no transition", and rewrote three. I read Change 4's "each ratchet … whose count is zero" to
   take it, since its comment called it a ratchet that may only shrink.
6. Two stale entries of `MATCHER_EXCEPTIONS` are removed (What was done), and `jobMatchers` takes its exceptions as a
   parameter, so its fixture test no longer depends on the real list.
7. Several test names of `test/structure.test.ts` changed with their assertions. "…as many as their baseline count"
   and "…except the listed ones, and no listed one does" are now "no … but …", and "…but those of the mixed command
   files" is gone. The T-28 (1) test of `test/registry.test.ts` lost "…, but a code no command can end with".
8. (Round 2) The proof of (a) for an entry whose file is gone is a new fixture test, not a case added to the listing
   scan's fixture test: that test's name would then pass 120 columns, and its expectation stays as it was.
9. (Round 2) Beside the paragraph Decision 5 (d) names, one line of "What was done" (Change 2) had 121 columns and is
   rewrapped too, with the same words; the Polish summary is rewritten, so that each line is within 120 columns.

## Round 2

Review round 1's notes 8, 9 and 10 and the main session's note on this file, `ticket.md` → Decision 5 (a)–(d), by a
fresh implementer. No behaviour of `src/` changed.

- (a) `JOB_FOLDER_READERS` (`test/structure.test.ts`) is a list of `FolderReader` entries, each with its `path`, the
  `listings` of `src/job/record.ts` it names and its `reason` as a field, the form of the file's other final lists.
  The reasons are those its comment gave in prose. The comment says the list is final and that an entry fails the
  scan when its file is gone or no longer imports a listing the entry names. `ownListings` takes the entries; its
  check is the same. The listing scan's fixture test keeps its expectation, which shows an entry whose file no longer
  imports its listing (`seat/deploy.ts: jobFolderNames`). A new fixture test, "the listing scan names a listed reader
  whose file is gone, and skips one whose file imports its listings", shows an entry whose file is gone. On the real
  list, an entry `seat/gone.ts` added for one run made "T-25: the readers of job folders and of the job archive list
  them only through src/job/record.ts" fail (`node --test --test-name-pattern="T-25: the readers of job folders"
  test/structure.test.ts` → exit 1, tests 1, fail 1, actual `[ 'seat/gone.ts: jobFolderNames' ]`, expected `[]`); the
  entry is gone again.
- (b) The comment above the `JOB_FIELD_EMPTY` test of `test/job/job.test.ts` (lines 30–32) keeps R-237's past: parseJob
  threw a plain `Error`. It says in the present tense that the wrapper ends a plain `Error` that is no Node system
  error as `INTERNAL` (exit 5), and that parseJob throws an internal error of its own. Only the comment changed.
- (c) `docs/commands.md:22` (the review's `:21`) opens with "Every change command of the registry (`src/registry.ts`),
  public or internal, has one shape (`src/operation.ts`)", with no count and no list; the T-38 test of
  `test/structure.test.ts` asserts it for each change command of the registry. No test reads that line:
  `test/help.test.ts` reads only the file's registry sections. Round 1's Open point 3 went with it.
- (d) The paragraph of "Fails before" that opens "The implementer's runs" is rewrapped, with the same words
  (Deviation 9 names the other line). Review note 12 is Open point 4.

Runs of round 2, from the repository root, after the change (the full gate is the main session's, D-161 (a)):

- `node --test test/structure.test.ts` → exit 0, tests 123, pass 123, fail 0 (one more than before this round: the
  new fixture test).
- AC-1, `node --test test/outcome.test.ts test/registry.test.ts test/structure.test.ts test/operation.test.ts` → exit
  0, tests 229, pass 229, fail 0 (228 in round 1, under "Proof").
- `node --test test/job/job.test.ts` → exit 0, tests 8, pass 8, fail 0.
- `node --test test/help.test.ts test/registry.test.ts` → exit 0, tests 55, pass 55, fail 0.
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings src hook seat bin test` → exit 0, 475 files, no fixes.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files, no fixes.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors" (PL summaries: 1082 files; ticket folders: 258), run
  after this file's last edit.
- Lines over 120 columns, a tab counted as 2, in the lines this round wrote: none. The test name of the listing scan's
  fixture test is longer, as it was at `c2cca8dd`, and this round leaves it as it is.

## Unmeasured

None. Each change is measured by a test here. The seat's timers' reading of the new classes is the Risk's grep, with no
run on the seat.

## Open points

1. `src/job/landing.ts:1253`: `git grep -c` reads `.stdout` with no status check, so a failed grep counts 0 lines
   towards `testLineCap` (T-01). Exit 1 (no match) is a normal answer there, and any other exit would need
   `GIT_FAILED`. Unchanged by Decision 4 (c), left for the gate's placement (D-092).
2. `src/spec/series.ts:146`: `git for-each-ref` reads `.stdout ?? ""` with no status check, so a failed listing takes
   no ticket number from a branch (T-01). Unchanged by Decision 4 (c), the same way.
3. `isSystemError` takes any code that does not start with `ERR_` as the system's, so Node's `AbortError` (code
   `ABORT_ERR`) would end `SYSTEM_FAILED` (exit 4) rather than `INTERNAL`. This is observed, not proven on a path: no
   path of the survey brings one to `failureOf`, since the waits that take a signal resolve, as `pause` of
   `src/runtime/queue-reading.ts` does.
4. `isSystemError` also takes a value that is no `Error` as a system error when it is an object with such a code, so a
   thrown `{ code: "tab_not_found" }` would end `SYSTEM_FAILED` (exit 4) with the message `[object Object]`, the
   `String` of the value that `failureOf` takes for a value that is no `Error`. Observed, not proven on a path: no code
   of `src/`, `hook/`, `seat/` or `bin/` throws or rejects with an object literal (`git grep -n -E "throw \{|reject\(\{"
   -- src hook seat bin` → no match). Review round 1, note 12; unchanged in code, since Change 2 names `isSystemError`
   as the test of a system error.
5. `failureOutcome` of `seat/tool-outcome.ts` maps every value that is no `LimenError` to `INTERNAL`, a system error
   too, so a seat tool's `EACCES` exits 5 where a `limen` command's now exits 4 (`SYSTEM_FAILED`). This is outside the
   ticket, which names `failureOf`.
6. `src/integrations/github-coordinator.ts:17` and `src/integrations/github-poller.ts:1482-1483` make a failed `id`
   call `GITHUB_PRIVILEGED`, a refusal (exit 1), though a failed call is the environment's (T-02). Observed in the
   survey, unchanged.
