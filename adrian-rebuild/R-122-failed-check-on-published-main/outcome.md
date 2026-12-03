<!-- PL: Wynik R-122 (noc 3.12, przy `48af454`; recenzja zamknięta po dwóch rundach, bramka 2426/2426, `fails-before`
exit 0): kanał właściciela zapisuje obok kopii plik `<id>.repository` z repozytorium GitHub wpisu roota, a nowy krok sweepa `src/runtime/checks-step.ts` najwyżej co 5 minut czyta przez `gh api` przebiegi GitHub Actions dla SHA kopii opublikowanej. Nieudany przebieg zapisuje raz rekord `.limen/checks/<sha>` i zostawia koordynatorowi wake projektu `check`, którego nagłówek hook liczy tylko z rekordu i pliku repozytorium; alerty dzwonią `check:failed` raz na rekord i `check:unread` raz na 15 nieudanych odczytów z rzędu. Runda 1 (poprawka F1, Decyzja 11): `gh` dołącza do zadeklarowanych wymagań systemu, więc `limen init` i start koordynatora odmawiają bez niego (exit 4), a każdy plant testów ma własny `gh`, który odrzuca każde wywołanie. Testy zakresu, `tsc`, `check.mjs` i Biome przechodzą; pełną bramkę i `fails-before` uruchomiła sesja główna. -->

# R-122 outcome

## Done

1. **The repository file (Change 1, Decision 4).** `src/project/published-copy.ts` gains `<id>.repository` beside the
   state file: `RepositoryFile` (`{ version: 1, project, repository: "<owner>/<name>" }`), its validator (each field of
   this version and none other; the repository matches GitHub's owner and name characters, never `.`/`..`, so nothing
   else can stand in the API path or the URL), `repositoryFilePath`, `repositoryFile`, `githubRepository` (the
   repository of `https://github.com/<owner>/<name>[.git]`, undefined for any other address), a synchronous
   `readRepositoryFile` (undefined when absent, BAD_DATA when damaged or over 4 KiB; synchronous because the hook
   computes a wake's header synchronously) and `writeRepositoryFile` (mode 0644 under umask 0022, the hold record's
   writer, now one private `writeBesideCopy`). `copyStateFiles` still lists only `<12 hex>.state`, so an older owner
   channel and alerts ignore the new file. `seat/owner-channel.ts`'s run calls `keepRepositoryFile` for each entry
   before its publication and whatever the publication does (it needs no network): it writes the file when it is
   missing, damaged, or names another repository or project, says `main of <project>: wrote <path>, naming
   <owner>/<name>`, and returns a read or write failure as the run's problem (exit 4). A remote that is no GitHub address
   (which root's install refuses) gets no file and one line in the run's output.
2. **The checks step (Change 2).** `src/runtime/checks-step.ts` (new) exports `checksStep(root, out)`. For a project with
   a repository file and a published copy it reads `.limen/checks/last-read`, and returns without a call for a commit it
   settled or within 5 minutes of its last read (a time after now, as a set-back clock leaves it, counts as due). It runs
   `gh api /repos/<owner>/<name>/actions/runs?head_sha=<sha>&per_page=100` from PATH through `execFile` (asynchronous, so
   the projects the sweep runs in parallel are not blocked), bounded at 30 s and 8 MiB, with `GH_PROMPT_DISABLED` and
   `GH_NO_UPDATE_NOTIFIER` set. GitHub's answer goes through `parseJson` with validators that read only `total_count`,
   and each run's `status` and `conclusion` (lower-case words); no other field is read. No run, or a run not completed:
   the state is written unsettled, with a line (`… has no check run yet` / `… has <n> of <m> check runs not completed;
   the sweep reads them again in 5 minutes`). All completed: settled; when any concluded `failure`, `timed_out` or
   `startup_failure`, the record `.limen/checks/<sha>` (`{ version, sha, at, failed }`) is written once (exclusive), then
   the project's wake `check` is left (`leaveProjectWake`), then the state is settled, with the line `<n> of <m> check
   runs failed on the published commit <sha12> of <root>; its coordinator gets the wake check`; a passing commit writes
   no record and says `the <m> check runs of … passed`. A failed read (no `gh`, a non-zero exit, the bound, an answer
   that does not read, or more runs than one page lists) is the line `could not read the check runs of …: <reason>; <n>
   failed reads in a row since <time>`, counted in the state with the first one's time, and no failure of the step; a
   read that succeeds ends the count. `src/runtime/sweeping.ts` calls the step after `ringUnheard`, last before the
   daily steps (Decision 9), as a step whose throw the sweep names with the project's other failures.
3. **The files of `.limen/checks/`.** `src/project/check-records.ts` (new, Deviation 1) is their one module: the record
   and the state `last-read` (`{ version, sha, at, settled, failures: { reads, since } | null }`), each with its
   validator, reader and writer, and `checkRecordShas` for the alerts. The folder is taken only as a folder
   (`folderThere`) and each file only as a regular file with one name, never through a link (`jobFolderFileStart`, the
   record's read rule), at most 4 KiB; a record whose content names another commit than its file name is BAD_DATA. The
   folder is made 0755 and its files 0644 whatever the umask (Decision 6, Deviation 5).
4. **The wake kind `check` (Change 3).** `src/project/project-wake.ts`'s table of kinds holds each kind's header builder
   and the reason a wake with no header is not delivered; `check`'s header is `check runs failed on the published main
   <sha12>: <n> failed; https://github.com/<owner>/<name>/commit/<sha>/checks; open a fix ticket`, from the record's
   validated commit and count and the repository file beside the copy, the URL built by Limen (Decision 5). A record or
   repository file that is missing, damaged or a link gives no header. `projectWakeGone(kind)` gives the reason for the
   folder's log, which `hook/wake.ts` now uses (Deviation 2).
5. **The alerts (Change 4).** `seat/alerts.ts`'s one list `EVENTS` gains two events of kind `checks`, read from each
   listed project's `.limen/checks/` after its records: `<project> check:failed <sha12>` once per record (keyed
   `<root>/checks/<sha>/check:failed`) and `<project> check:unread` once per run of 15 failed reads in a row
   (`UNWATCHED_AFTER`, keyed by the first one's time), both through the one sender. A record or state that does not read
   is named and fails the run (exit 4) after the other alerts. They read the folder by its own modes through the `--x`
   passage the install already grants to `.limen` (no install change).
6. **Texts (Change 5).** `docs/seat/README.md`: the two events in Alerts, the `.limen/checks/` read in the alerts'
   service paragraph, `<id>.repository` in The owner channel → The copy, `Actions: read` for the agents' read-only token
   in install step 5, and the check read in Sweep. `docs/commands.md`: the step in the Seat sweep summary and a
   **Checks.** paragraph. `templates/manual.md`: one sentence on a check wake in Default loop step 4, with `D-154` in the
   section's source comment; the coordinator's context-message reference
   (`test/runtime/context-message/owner-facing-coordinator.md`) follows, and the coordinator's token budget still holds
   with no raise. Step 5.22's wording needs no change (it already names `Actions: read` and the scratch repository).
7. **Tests (Change 6).** `test/runtime/checks-step.test.ts` (new, 16 tests, a fake `gh` first on PATH that logs its
   words and prints a JSON file or fails): the record and its failed count (`failure`, `timed_out`, `startup_failure`
   count; `cancelled` and `success` do not); one wake and its line; a read again after the state was removed keeps one
   record and one wake; a settled failed commit is not read again; a run in progress waits; no run yet waits; a passing
   commit writes nothing and is not read again; the interval; a failed call (named with `gh`'s message, counted, nothing
   else); failed reads count on from the first time and a read that succeeds ends the count; the exact `gh api` words; no
   repository file, no read; no run name, title or URL in the record, the state, the wake file or the header; modes 0755
   and 0644 under umask 0077; more runs than listed is a failed read; a damaged state fails the step with its remedy.
   `test/project/project-wake.test.ts`: the `check` header, and none for a damaged record, a damaged repository file, a
   linked record. `test/seat/alerts.test.ts`: `check:failed` once, `check:unread` at 15 and not at 14 or again at 16, a
   damaged record named with exit 4. `test/seat/owner-channel.test.ts`: the repository file of a GitHub address (mode
   0644, written though the publication fails), written again when the remote names another repository, and none for a
   local remote. `test/project/published-copy.test.ts`: the file's path, round trip and mode, and no state file;
   `githubRepository`; the reader refuses a damaged file per field. `test/cli/sweep.test.ts`: the sweep runs the step
   (record and wake from a plant's fake `gh`). `test/hook/wake.test.ts`: a check wake with no record is not delivered and
   its log gives the check's reason (Deviation 2).
8. **Review round 1, fix F1 (Decision 11).** `src/platform/requirements.ts` declares `gh` among the system requirements
   (T-12 (2)), after `systemd-analyze`, with the adapter's presence probe (`present`): without `gh` on PATH, `limen
   init`, `limen workspace init` and the coordinator's start refuse with exit 4, `MISSING_TOOL`, and the message `gh is
   not on PATH; the seat sweep reads the check runs of the published main with it. Install the GitHub CLI (Ubuntu's gh)
   and log in with it on the agents' account (gh auth login).` The module's header comment names it.
   `test/platform/requirements.test.ts` gains the test (the probe passes with `gh` on PATH, and refuses without it,
   naming the check runs and the GitHub CLI). Each plant's `bin` holds a tests' `gh` (Deviation 11), and
   `docs/setup.md` → Requirements names `gh` among the tools `limen init` checks (Deviation 12).

## Deviations

Technical choices inside the ticket's direction, settled by the implementer:

1. **A new module `src/project/check-records.ts`** (Decision 10 allows another new file with a free basename; `git
   ls-files` holds no `check-records.*`). The record is written by the step, read by the hook's header and by the alerts,
   so its read rule and validators get one module (T-25 (1)); inside `checks-step.ts` it would make an import cycle with
   `project-wake.ts`, which the step imports for `leaveProjectWake`.
2. **`hook/wake.ts`, not named in Change**, changes one line and its comment: the undelivered wake's log line took the
   fixed reason "git no longer holds its branch", which would be false for a check wake; it now takes its kind's reason
   from the table (`projectWakeGone`). The hold wake's line is unchanged (its test passes as before); a new hook test
   covers the check's line.
3. **`GITHUB_ADDRESS` moved** from `seat/owner-channel.ts` to `src/project/published-copy.ts`, beside `githubRepository`;
   the install's check of an entry's remote imports it, unchanged in value and use.
4. **The hold record's writer** shares its umask policy with the repository file's through one private
   `writeBesideCopy` (T-25 (1)); `writeHoldRecord`'s behaviour is unchanged (the owner-channel hold tests pass).
5. **Modes whatever the umask** (Decision 6): the files are written by `atomicWrite` with `owner: { uid: -1, gid: -1 }`,
   which leaves owner and group as they are and sets the mode on the temp's descriptor before the rename; the folder's
   mode is set through an open with `O_DIRECTORY | O_NOFOLLOW` and `fchmod`, each time the step writes. Rejected: setting
   the process's umask as the hold record's writer does, since the sweep runs the projects' steps in parallel and the
   umask is the process's, so it would reach their writes.
6. **The owner channel and an entry it cannot name a repository for:** a damaged repository file is written anew (a
   repair, as the run rewrites a copy whose tree is gone); a remote that is no `https://github.com/<owner>/<name>[.git]`
   address writes no file and adds one line to each run's output (T-01: an explicit condition, not a silent skip), with
   no failure, since the fixtures of the owner channel use local remotes and root's install already refuses such an entry.
7. **Failures of the step's own files:** a `last-read` that does not read fails the step with `BAD_DATA` whose message
   ends with the remedy, removing it, which repairs it (the next run reads the commit's runs again; R-133 Decision 12);
   a repository file that does not read fails the step with the reader's `BAD_DATA`, which the owner channel's next run
   mends (Deviation 6).
8. **A commit with more runs than one page lists** (`total_count` above the 100 listed) is a failed read, so it is never
   settled on part of its runs (T-01).
9. **`gh`'s message in a failed read's line** is its last stderr line, with control and format characters replaced and
   cut at 200 characters; it goes only to the sweep's output (the journal), never to a file of `.limen/` or a wake (z.
   15). The failure count in `last-read` holds no reason.
10. **Alert kinds** are `check-failed` and `check-unread`, so the run's summary of record events (`failed job`, …) does
    not count them. They are events of the project, read with its records, so they follow the alerts' first-read rule
    (A-054): a record already there when the alerts first read a project is recorded as reported and not sent.

Review round 1 (fix F1):

11. **`test/plant.ts`, not named in Decision 11.** A plant's PATH is fixed (its `bin`, Node's folder, the runner's git,
    `/usr/bin`, `/bin`, `/usr/sbin`, `/sbin`), so with `gh` declared, a host whose `gh` is missing or sits in another
    folder would fail every plant's `limen init`. Each plant's `bin` now holds a tests' `gh` (`GH`) that fails every
    call with a line naming itself, as it holds the tests' `systemd-analyze`, so no test depends on the machine's GitHub
    CLI or reaches GitHub with its login. The sweep test that reads check runs writes its own `gh` over it, as before.
12. **`docs/setup.md`, not named in Decision 11.** Its Requirements → Tools line lists what `limen init` checks (`tar`,
    `ps`, …), so it now names `gh`, with why and `gh auth login`.

## Tests run

All from the repository root, after the last change:
- AC-1: `node --test test/runtime/checks-step.test.ts test/seat/alerts.test.ts test/seat/owner-channel.test.ts` → exit
  0, 138 tests, 138 pass (`test/runtime/checks-step.test.ts` alone: 16 of 16).
- AC-2: `node --test test/cli/sweep.test.ts test/project/project-wake.test.ts test/project/published-copy.test.ts` →
  exit 0, 85 tests, 85 pass.
- `node --test test/hook/wake.test.ts test/structure.test.ts test/templates.test.ts test/runtime/context-message.test.ts
  test/runtime/hold-step.test.ts test/cli/replay.test.ts test/references.test.ts` → exit 0, 225 tests, 225 pass (the
  context message's reference and the coordinator's budget included).
- Earlier in the run, after the source changes: `node --test test/seat/main-watch.test.ts test/seat/coordinator.test.ts
  test/cli/replay.test.ts` → exit 0, 76 pass; `node --test test/references.test.ts test/registry.test.ts
  test/boundary.test.ts test/help.test.ts test/atomic-write.test.ts` → exit 0, 120 pass.
- `npx tsc --noEmit` → exit 0. `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors. `npx biome check
  --error-on-warnings .` → exit 1 at first (the formatter's line breaks in five files and the import order in
  `src/runtime/sweeping.ts`), then exit 0 (378 files) after `npx biome format --write` on the changed files and the
  import order. `npx biome check --error-on-warnings adrian-rebuild` → exit 0 (36 files).
- The full gate was not run (D-161 (a)); AC-3, AC-4 and the gate are the main session's.

Review round 1 (fix F1), from the repository root:
- Before the change, with the new test written: `node --test --test-name-pattern="requirements declare gh"
  test/platform/requirements.test.ts` → exit 1, 1 test, 0 pass, 1 fail: `AssertionError [ERR_ASSERTION]: the
  requirements declare gh` (at `probeOf`, `test/platform/requirements.test.ts:150`), since no requirement named `gh`.
- After it: `node --test test/platform/requirements.test.ts` → exit 0, 10 tests, 10 pass.
- AC-2: `node --test test/cli/sweep.test.ts test/project/project-wake.test.ts test/project/published-copy.test.ts
  test/platform/requirements.test.ts` → exit 0, 95 tests, 95 pass.
- AC-1: `node --test test/runtime/checks-step.test.ts test/seat/alerts.test.ts test/seat/owner-channel.test.ts` → exit
  0, 138 tests, 138 pass.
- The tests that run `limen init`, `limen workspace init`, a plant or the coordinator's start: `node --test
  test/cli/init.test.ts test/cli/workspace.test.ts test/plant.test.ts test/runtime/checks-step.test.ts
  test/seat/coordinator.test.ts` → exit 0, 70 tests, 70 pass (the coordinator's tests replace the requirements' check,
  so they need no `gh`).
- `node --test test/structure.test.ts test/references.test.ts test/hook/wake.test.ts test/runtime/hold-step.test.ts
  test/cli/replay.test.ts` → exit 0, 161 tests, 161 pass.
- `npx tsc --noEmit` → exit 0. `npx biome check --error-on-warnings .` → exit 1 at first (the formatter's line breaks of
  `GH` in `test/plant.ts`), then exit 0 (378 files). After that reformat: `node --test test/cli/init.test.ts
  test/cli/workspace.test.ts test/plant.test.ts test/cli/sweep.test.ts` → exit 0, 78 tests, 78 pass.
- `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors. `npx biome check --error-on-warnings adrian-rebuild` → exit
  0 (36 files).
- The full gate was not run (D-161 (a)).

## Fails before

The main session's run (AC-3) after review round 1's fix, after the gate (AC-4: `node adrian-rebuild/tools/gate.mjs
--out node_modules/.rebuild-review/R-122.gate` → exit 0, 2426 tests, 2426 pass, 514.2 s): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-122.fails` → exit 0: at `48af454` with the
changed files under `test/` laid over it (`test/plant.ts`'s test `gh` included), the 8 test files fail (one run, exit
1): 250 tests, 235 pass, 15 fail: the 14 below and F1's "the requirements declare gh" (`test/platform/requirements.test.ts`:
no probe for `gh`). Before the fix, after the gate (2425/2425, 507.4 s): the 7 test files, 240 tests, 226 pass, 14 fail.
- `test/runtime/checks-step.test.ts` and `test/project/published-copy.test.ts` do not load (no
  `src/runtime/checks-step.ts`, no `src/project/check-records.ts`; the repository file's functions).
- `test/project/project-wake.test.ts`: the four `check` header tests (no kind `check` in the table).
- `test/seat/alerts.test.ts`: `check:failed` once, `check:unread` after 15 failed reads and none after 14, a record that
  does not read named with exit 4 (no `check:` event).
- `test/seat/owner-channel.test.ts`: the repository file written (`ENOENT`), written again for another repository
  (`ENOENT`), and no file with a line for a remote that is no GitHub address (no line).
- `test/cli/sweep.test.ts`: the checks step reads the runs and leaves the wake (no record, no wake).
- `test/hook/wake.test.ts`: a check wake whose record is gone is named in its folder's log (the bounded wait for the
  log ends).

## Open points

1. Settled in review round 1 by F1 (Decision 11): `gh` is a declared system requirement, so a seat without it is
   refused at `limen init` and at the coordinator's start. Its probe checks only that `gh` is on PATH, not its login or
   the token's `Actions: read`: a seat whose `gh` is not logged in, or whose token lost `Actions: read` or expired,
   fails every read, which counts and rings `check:unread` after 15 failed reads, about 75 minutes at one read per 5
   minutes (Decision 7).
2. A remote that root changes to a non-GitHub address leaves the earlier `<id>.repository` in place (the run then writes
   none and says so at each run); the install refuses such an entry, so only a hand edit of the entries reaches it.
3. Risk 1 of the ticket stays: a job that writes `.limen/checks/` or `.limen/project-wakes/` can silence an alert or a
   wake, or forge a check wake; the header still holds only a validated commit and count and the URL Limen builds.
4. Two sweeps at once (the timer and a manual run) can both call `gh` within one interval; the record (exclusive write)
   and the wake (`leaveProjectWake`) stay one, and the later state write wins.
5. Review round 1, note 2, no change (`review.md`; Decision 8): a commit whose runs never appear or never complete is
   read every 5 minutes and never rings, since neither `check:failed` nor `check:unread` covers it
   (`src/runtime/checks-step.ts:104-108`). Decision 8 accepts it: a project with no workflow has no run either, and the
   next published commit is read anew.

## Unmeasured

- `gh api` with the agents' read-only token and `Actions: read`, run by the sweep's user unit (its declared PATH, which
  holds `/usr/bin`, and its proxy names through the egress proxy to `api.github.com`): `unmeasured`, step 5.22.
- Step 5.22 on a scratch repository: a published `main` whose check run fails rings the phone once and wakes the
  coordinator once, and a passing run does neither: `unmeasured`, step 5.22.
- The check wake in a live coordinator session under the bridge: delivered once as `limen-wake` with the computed
  header and no GitHub text: `unmeasured`, M-02 (the session file shows the wake as a custom message) and step 5.22.
- The `gh` requirement on the seat (round 1, F1): the coordinator's start and `limen init` on the agents' account find
  Ubuntu's `gh` that phase 1 of `docs/seat/agent-setup.md` installs, and pass: `unmeasured`, step 5.22.
