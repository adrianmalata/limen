<!-- PL: Wynik R-133 (2.12, przy `ac9c875`, z Decyzjami 1–12; bramka 2335/2335, recenzja PASS w rundzie 3): prompty czytają pliki projektu (wizję,
styleguide, `AGENTS.md`, `CLAUDE.md` koordynatora, tablicę dla skrótu i ostrzeżenia, przypomnienia) z kopii opublikowanej,
którą wskazuje nowe `promptRoot` w `src/project/published-copy.ts`, a `.limen/` i przełączniki modułów zostają
w checkoucie. Bez kopii, także gdy link nie prowadzi do folderu (Decyzja 10), spawn i continue odmawiają w validate,
start koordynatora przed rejestracją, a hook rzuca; wszystkie z `NO_PUBLISHED_COPY` (kod 4), który nazywa link kopii
i krok 5.1, a `limen status` pokazuje jedną linię; `<id>`, który nie jest linkiem, to `BAD_DATA` w jednym sprawdzeniu
linku, a status drukuje go w tej samej krótkiej linii (Decyzje 11 i 12); kanał właściciela odtwarza drzewo kopii, które
zniknęło spod linku (Decyzja 12). Fikstura `plant()` pisze kopię,
`republish(root)` publikuje ponownie; zmienione teksty to `docs/setup.md`, `docs/commands.md`, `templates/manual.md`,
instrukcja modułu GitHub i referencja wiadomości koordynatora. -->
# R-133 outcome

## Done

1. `src/project/published-copy.ts` (Change 1): `promptRoot(projectRoot)` takes the real path of the root
   (`realpathSync`), its `copyLayout` (R-050's id), reads the link with `readlinkSync` and returns the copy's stable
   path, the link `<folder>/<id>` (the same `path` that `readCopy` gives). A missing link throws `NO_PUBLISHED_COPY`,
   class `environment` (exit 4), `next` null, whose message names the project, the missing link, why a prompt needs it,
   and "step 5.1 of the deployment makes it (as root: `node /opt/limen/seat/owner-channel.ts install --account
   <account>`)"; for a workspace without Git (`workspaceRoot`) it adds "<root> is a workspace without Git, which has no
   published main, so it has no copy." The link's check is one pair of functions, `linkTarget` (the one reader of the
   link) and `linkedCommit` (its name), which `readCopy` and `promptRoot` share (Decision 6); a link that names no tree
   of the project is `BAD_DATA`, and any other failed read is the file system's. Two more exports: `COPY_INSTALL`
   (root's install command, which the message and the coordinator start's `next` share) and `missingCopy(projectRoot)`
   (the missing copy's link and, for a link whose tree is gone, the tree it names; or undefined), which `limen status`
   uses.
   Decision 10 (a): after the name check `promptRoot` checks that the link, followed, is a folder (`isFolder`,
   `statSync`, a missing path by `missingPath`); a link whose tree is gone gives `NO_PUBLISHED_COPY` with "<link> names
   .<id>-<sha>, which is no folder", so no part is left out silently (AC-6). `missingCopy` takes the same check
   (`missingOf`), so `limen status` names such a link too.
   Decision 11 F2: `linkTarget` refuses an entry at the link's path that is no link (`readlink`'s `EINVAL`: a plain file
   or a folder) as `BAD_DATA` naming the path, "expected a link to .<id>-<commit>, got "another kind of file"", so
   `promptRoot` and `readCopy` refuse it alike (`readCopy` now reads the link through `linkTarget`, synchronously inside
   its asynchronous signature).
2. The readers (Change 2): `projectText(root, path)` in `src/runtime/context-message.ts` reads `path` from
   `promptRoot(root)`, so every caller passes the project root it already gets and the mapping is inside (Decision 2):
   `bodyParts` (the vision, a job's vision line, the styleguide, an isolated session's `AGENTS.md`, an isolated
   coordinator's `CLAUDE.md`), and so `contextMessage` and `changedSince` (Decision 4); `digestText` and
   `boardAdvisory` in `hook/communication.ts` now read `spec/build.md` through `projectText`; `guidance` already did.
   The module switches (`enabledModules`) and every `.limen/` path stay on the checkout root; the reminders still match
   the edited path against the worktree (`projectPath`).
3. Where the exit 4 shows (Change 3): spawn's validate builds the message, so it refuses there (comment added at
   `src/job/spawning.ts`); continue's validate calls `promptRoot(root)` after the module check and before it builds or
   carries the message (`src/job/continuation.ts`), so a continuation that carries its parent's `context.md` refuses
   too; `seat/coordinator.ts start` checks it right after Git's check and before the engine, the agent folder, the
   route and `registerCoordinator` (Decision 7), as a `SeatFailure` of exit 4 `NO_PUBLISHED_COPY: <message>` with
   `next: as root: <COPY_INSTALL> (step 5.1 of the deployment), then run <start>`; `limen status` prints one line
   before the alerts block, since Decision 11 F1 `NO_PUBLISHED_COPY: <link> is missing; see deployment step 5.1` (92
   characters on the seat) or, for a link whose tree is gone, `NO_PUBLISHED_COPY: <link> names no folder; see
   deployment step 5.1` (97), and since F2, for damaged data at the link, a `BAD_DATA` line after which the rest of
   the status prints, since Decision 12 F4 `BAD_DATA: <link> is no link to a published tree` (79); a hook handler that
   meets no copy throws, which Pi reports as an extension error.
4. `test/plant.ts` (Change 4): `plant()` sets `LIMEN_COPY_ROOT` to `<parent>/published` and publishes the project after
   its first commit; `republish(root, folder = copyFolder())` writes a copy in R-055's layout: the checkout's files (its
   `.git` and `.limen` left out) in a new tree `.<id>-<sha>`, a new link renamed over `<id>`, the older trees but the
   previous one removed. Its `<sha>` is a fresh id, since a test's edit is often not committed; it refuses the seat's
   folder.
5. Texts (Change 5): `docs/setup.md` (the start tool's new step 3, its later steps renumbered; the project-file
   parts, the note, the notice, the digest and the reminders come from the published copy, an edit reaches them once
   published; `NO_PUBLISHED_COPY` for spawn, continue and the start tool, the status line, the hook's error, the
   workspace); `templates/manual.md` (the vision and the styleguide are owner files that change only through the owner
   channel, every role reads them from the published copy; the board digest follows the published board; source
   comments gain `A-011`); `templates/modules/github/manual.md` loses "Use the registered project root explicitly even
   when this tab is in another repository." (Decision 8); the golden `owner-facing-coordinator.md`, rewritten with
   `node --test test/rewrite-references.ts` (exit 0, 90 tests). The coordinator's message with every module on goes
   from 11,295 to 11,371 ≈tokens, within its budget of 11,832 (T-09). Decision 10 (b): `docs/commands.md`'s row of
   exit code 4 (line 19, outside the generated sections) names `NO_PUBLISHED_COPY`: no copy, or a link that names no
   folder, at `spawn`, `continue` and the coordinator's start tool, the message naming the copy and the install, and
   the status line.
6. Tests (Change 6): `test/project/published-copy.test.ts` (a symlinked root finds its copy; `NO_PUBLISHED_COPY` with
   no copy; the same code and the workspace line for a workspace; `NO_PUBLISHED_COPY` for a link whose tree is gone,
   Decision 10 (a); `BAD_DATA` for a damaged link through the shared check; `BAD_DATA` for an `<id>` that is a plain
   file or a folder, from `promptRoot` and `readCopy`, Decision 11 F2); `test/runtime/context-message.test.ts` (an
   isolated coordinator's vision, styleguide and `AGENTS.md` from the copy while the checkout holds other text; its `CLAUDE.md` part from the copy; an isolated worker's vision line,
   styleguide and `AGENTS.md` from the copy; an unpublished styleguide edit names no path until published; no copy
   makes every role's message and notice refuse); `test/hook/communication.test.ts` (the digest follows the published
   board, an unpublished edit gives none; the board advisory at 121 and 120 lines, which no test covered; the advisory
   stays until a trim is published; the styleguide and vision reminders from the copy; an unpublished styleguide edit
   gives no notice; no copy fails `session_start` and each `before_agent_start` handler); `test/cli/spawn.test.ts` and
   `test/cli/continue.test.ts` (exit 4, the snapshot identical, no job folder); `test/cli/status.test.ts` (the line,
   none with a copy, the line of a link whose tree is gone (F1), the `BAD_DATA` line of an `<id>` that is a folder,
   with the rest printed (F2)); `test/seat/coordinator.test.ts` (exit 4 naming the link and the install, nothing run or
   registered). Existing tests that edit an owner file or the board and then read a prompt now publish the edit
   (`republish`).

## Proof

From the repository root on the finished tree. Every plant-based run below used the gate's private `TMPDIR`
(`TMPDIR=$HOME/.cache/limen-rebuild-gate`), as the gate sets it.

- AC-1: `node --test test/project/published-copy.test.ts test/runtime/context-message.test.ts
  test/hook/communication.test.ts` → exit 0; 144 tests, 144 pass, 0 fail; after Decision 10 (one more test) exit 0,
  145 tests, 145 pass.
- AC-2: `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/status.test.ts
  test/seat/coordinator.test.ts` → exit 0; 144 tests, 144 pass, 0 fail; the same after Decision 10.
- After Decision 10 (b): `node --test test/help.test.ts` (the generated sections of `docs/commands.md`) → exit 0; 13
  tests, 13 pass.
- The other test files that import `test/plant.ts` (84 files, changed fixture): `node --test --test-concurrency=4
  --test-timeout=180000 --test-force-exit <the 84 files>` → exit 1, 1,351 tests, 1,343 pass, 8 fail, every one a test
  that read a prompt after an unpublished owner-file edit, in a workspace or nested project with no copy, or listed the
  plant's environment names: `test/runtime/hook-set.test.ts`, `test/s1-spawn.test.ts` (3), `test/s4-steering.test.ts`
  (3), `test/s9-housekeeping.test.ts`. After their fixtures publish (and `LIMEN_COPY_ROOT` joined the plant's names):
  `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit test/runtime/hook-set.test.ts
  test/s1-spawn.test.ts test/s4-steering.test.ts test/s9-housekeeping.test.ts` → exit 0; 37 tests, 37 pass.
- The remaining 50 test files (no plant): `node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit
  <the 50 files>` → exit 1, 690 tests, 689 pass, 1 fail (`test/runtime/mistake-guard.test.ts`, "T-34: the
  coordinator's context message holds the wake sentence once", whose project had no copy); after its fixture publishes:
  `node --test test/runtime/mistake-guard.test.ts` → exit 0; 16 tests, 16 pass.
- On the final tree, after Biome's import order: the five fixture files above together → exit 0; 53 tests, 53 pass.
  Every test file of the repository ran once in these runs on this tree; none failed for a reason outside the change.
- `node --test test/rewrite-references.ts` → exit 0; 90 tests, 90 pass (rewrote only
  `test/runtime/context-message/owner-facing-coordinator.md`).
- `npx tsc --noEmit` → exit 0, before and after Decision 10.
- AC-5: `npx biome check --error-on-warnings .` → exit 0 (368 files); `node adrian-rebuild/tools/check.mjs` → exit 0
  (0 errors).
- AC-4, the full gate, is the main session's (D-161 (a)); AC-3 below.
- The main session's runs: AC-4 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-133.gate` →
  exit 0, 2335 tests, 2335 pass (491.7 s), after review round 2's fixes; after round 1's exit 0, 2333 of 2333 (494.1
  s); after Decision 10 exit 0, 2330 of 2330 (485.3 s).

## Fails before

The main session's run (AC-3), after review round 2's fixes: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-133.fails` → exit 0: at `ac9c875` with the changed files under `test/` laid over it,
the 13 test files fail (one run, exit 1; `test/seat/owner-channel.test.ts` joined with F5): 331 tests, 311 pass, 20
fail: the 16 of the implementer's run below, the status line's wording changed by F1 among them; F1's and F2's status
tests ("limen status names a copy link whose tree is gone as one that names no folder"; "BAD_DATA: limen status names
a copy <id> that is a folder on its one copy line and prints the rest"); F4's "T-10: each copy line of limen status,
for no link, a link whose tree is gone and an <id> that is no link, is at most 100 characters on the seat"; and F5's
"a run whose copy's link names main's tip but whose tree is gone writes the tree again".
`test/project/published-copy.test.ts`, which holds the tests of Decision 10 (a) and F2, does not load at `ac9c875`.
Its runs before: 297 tests, 16 fail (after Decision 10); 299 tests, 18 fail (after round 1).

AC-3, my run on the finished tree: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-133.fails` → exit 0: at `ac9c875` with the 14 changed files under `test/` laid over it
(12 test files, `test/plant.ts` and the coordinator's golden), the 12 test files fail (one run, exit 1): 297 tests, 281
pass, 16 fail. The 16, each with its reason at `ac9c875`:
- `test/project/published-copy.test.ts` and `test/seat/coordinator.test.ts` do not load: `SyntaxError: The requested
  module '../../src/project/published-copy.ts' does not provide an export named 'promptRoot'` (and `'COPY_INSTALL'`).
- `test/cli/spawn.test.ts` and `test/cli/continue.test.ts`, the `NO_PUBLISHED_COPY` tests: with an empty copy folder
  the spawn and the continue exit 0 with class `ok` and create a job (they read the checkout).
- `test/cli/status.test.ts`, the `NO_PUBLISHED_COPY` line: no such line (`[]`).
- `test/hook/communication.test.ts`: the reminders hold the checkout's styleguide and vision (`[false, false, true]`);
  an unpublished board edit gives a digest at once; the checkout's trim drops the advisory at once; an unpublished
  styleguide edit gives a notice at once; with no copy every handler runs (`['ran', 'ran', 'ran', 'ran']`).
- `test/runtime/context-message.test.ts`: the coordinator's golden (the manual's new text); the isolated coordinator's
  parts and its `CLAUDE.md` part hold the checkout's text; the worker's vision line comes from the checkout's vision
  (`[true, false, false, true]`); an unpublished styleguide edit is named at once; with no copy every message builds.
Tests that pass at `ac9c875` by design: the board advisory at 121 and 120 lines (new coverage of the existing advisory,
which the ticket asks for), status with a copy prints no copy line (a guard), and the fixture-only changes of
`test/runtime/hook-set.test.ts`, `test/runtime/mistake-guard.test.ts`, `test/s1-spawn.test.ts`,
`test/s4-steering.test.ts` and `test/s9-housekeeping.test.ts`, which `test/plant.ts`'s `republish` makes keep their
mechanism.

Decision 10 (a), the test added after that run, "NO_PUBLISHED_COPY: a link whose tree is gone is refused as a missing
copy, naming the link and the tree it names": on the tree before the fix, `node --test
--test-name-pattern='tree is gone' test/project/published-copy.test.ts` → exit 1, 1 test, 0 pass, 1 fail, `AssertionError
[ERR_ASSERTION]: the read returned` (`promptRoot` returned the dangling link); after the fix exit 0, 1 pass. At
`ac9c875` its file does not load (no `promptRoot`), as above. The main session's `fails-before.mjs` run is the one that
counts (D-161 (a)). Decision 10 (b) changes only `docs/commands.md`, which no test reads outside its generated sections.

## Review round 1

PASS with four notes (`review.md` → Round 1); Decision 11 fixes notes 2–4 as F1–F3, and note 1 stays as it is (Open
point 5).

- F1 (note 2): `copyLines` (`src/project/summary.ts`) says what the refusal says of a link whose tree is gone:
  `NO_PUBLISHED_COPY: <link> names no folder; see deployment step 5.1`, 97 characters on the seat. To keep that line
  within T-10's 100, the line's step words became `; see deployment step 5.1` for both cases (was `; deployment step 5.1
  makes it`), so a missing link reads `NO_PUBLISHED_COPY: <link> is missing; see deployment step 5.1` (92).
  `missingCopy` now gives the tree the link names (`MissingCopy`), so the refusal and the line come from one check
  (`missingOf`).
- F2 (note 3): `linkTarget`, the one reader of the link, turns `readlink`'s `EINVAL` (an `<id>` that is a plain file or
  a folder) into `BAD_DATA` naming the path, "expected a link to .<id>-<commit>, got "another kind of file"", the words
  status already shows for a damaged refusal file; `readCopy` reads through it too, so both readers refuse alike.
  `copyLines` catches that `BAD_DATA` alone and prints `BAD_DATA: <message>` as its one line, and the rest of the status
  prints; any other failure still fails the command. On the seat the line runs to about 120 characters, as status's
  damaged-refusal lines do.
- F3 (note 4): `test/cli/status.test.ts`'s comment above the missing-copy test no longer names a workspace, and
  `test/cli/spawn.test.ts`'s header comment is wrapped evenly.

Tests that fail before the fixes, each run on the tree before them:
- `node --test --test-name-pattern='an <id> that is a plain file' test/project/published-copy.test.ts` → exit 1, 1
  fail: "BAD_DATA: an <id> that is a plain file or a folder is refused by the prompt root and by the reader, naming its
  path", `AssertionError [ERR_ASSERTION]: Error: EINVAL: invalid argument, readlink '<copies>/<id>'` (the raw error, no
  `LimenError`).
- `node --test --test-name-pattern='NO_PUBLISHED_COPY: limen status|BAD_DATA: limen status prints a copy'
  test/cli/status.test.ts` → exit 1, 3 fail: "NO_PUBLISHED_COPY: limen status names a copy link whose tree is gone as
  one that names no folder" (the line said `<link> is missing; deployment step 5.1 makes it`); "BAD_DATA: limen status
  prints a copy <id> that is a folder on its one copy line and prints the rest" (status failed: `EINVAL: invalid
  argument, readlink '<copies>/<id>'`); and the missing-copy line test, whose expected words changed with F1 (the line
  ended `; deployment step 5.1 makes it`).
F3 changes comments only.

Runs after the fixes (gate's private `TMPDIR`):
- `npx tsc --noEmit` → exit 0.
- AC-1 → exit 0; 146 tests, 146 pass.
- AC-2 → exit 0; 146 tests, 146 pass.
- `node --test test/seat/owner-channel.test.ts test/seat/alerts.test.ts` (`readCopy`'s callers) → exit 0; 105 tests,
  105 pass.
- `node --test test/structure.test.ts test/help.test.ts` → exit 0; 94 tests, 94 pass.
- `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors).

## Review round 2

PASS with three notes (`review.md` → Round 2); Decision 12 fixes all three as F4–F6, the last round of fixes.

- F4 (note 1): `copyLines`' `BAD_DATA` line is `BAD_DATA: <link> is no link to a published tree`, 79 characters on the
  seat (a link of 37), in place of the whole message (118 there); it takes the link from the project's layout
  (`copyLayout` of the root's real path), as `missingCopy` does. A command's refusal keeps the whole `BAD_DATA` message.
- F5 (note 2): the owner channel's `keepCopy` (`seat/owner-channel.ts`) returns early only when the link names `sha`
  and the shared check finds the copy whole; a link whose tree is gone is written again, its tree checked out anew and
  the link renamed over itself, so the next publication run, or step 5.1's install, which runs the service once, repairs
  what the refusal names. The check is `missingOf` of `src/project/published-copy.ts`, now exported, the one that
  `promptRoot` and `missingCopy` use; `keepCopy` is the only change in R-055's module.
- F6 (note 3): `test/plant.ts`'s header comment is wrapped evenly, its later lines too (they broke early since before
  this ticket).

Tests that fail before the fixes, each run on the tree before them:
- `node --test --test-name-pattern='BAD_DATA: limen status names a copy|T-10: each copy line' test/cli/status.test.ts` →
  exit 1, 2 fail: "BAD_DATA: limen status names a copy <id> that is a folder on its one copy line and prints the rest"
  (the line held the whole message, `<link>: expected a link to .<id>-<commit>, got "another kind of file"`); "T-10:
  each copy line of limen status, for no link, a link whose tree is gone and an <id> that is no link, is at most 100
  characters on the seat" (`[true, true, false]`: the `BAD_DATA` line, with the test's link replaced by a seat link of
  `/var/lib/limen/published/` and 12 digits, ran over 100).
- `node --test --test-name-pattern='tree is gone writes the tree again' test/seat/owner-channel.test.ts` → exit 1, 1
  fail: "a run whose copy's link names main's tip but whose tree is gone writes the tree again", `false` against
  `'kept\n'` (the second run returned early, and the link's tree stayed gone).
F6 changes a comment only.

Runs after the fixes (gate's private `TMPDIR`):
- `npx tsc --noEmit` → exit 0.
- AC-1 → exit 0; 146 tests, 146 pass.
- AC-2 → exit 0; 147 tests, 147 pass.
- `node --test test/seat/owner-channel.test.ts test/seat/alerts.test.ts` → exit 0; 106 tests, 106 pass.
- `node --test test/structure.test.ts test/help.test.ts test/templates.test.ts` → exit 0; 102 tests, 102 pass.
- `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors).

## Deviations

Decision 10 (c) accepted deviations 1–6.

1. `templates/manual.md` says the vision and the styleguide "change only through the owner channel", as
   `docs/setup.md` already says of every owner file, and does not name `land-owner`: R-135, which builds that action,
   is `ready`, not done, at `ac9c875`, so the name would describe behaviour absent at this commit (D-122 (1)); and it
   says "the owner", not a person's name (T-21).
2. `promptRoot` returns the link's stable path, not the tree it names: each read resolves the link, and the owner
   channel keeps the previous tree for a reader that resolved the old link (R-055's `keepCopy`).
3. Two exports beyond `promptRoot`: `COPY_INSTALL` (the one text of root's install command for the message and the
   start's `next`) and `missingCopy` (so `limen status` reads the missing link without catching the refusal). No new
   file. Since Decision 11, `missingCopy` returns the type `MissingCopy`, also exported, and status catches only
   `BAD_DATA` (Review round 1, F2); since Decision 12, `missingOf`, the check of a copy's layout, is exported for the
   owner channel (Review round 2, F5).
4. The status line is not the refusal's whole message, which runs to about 300 characters: it names the code, the link
   and the step within T-10's 100 characters on the seat (its words since Decision 11: Review round 1, F1).
5. Fixtures outside Change 6's list publish too: `test/runtime/hook-set.test.ts`, `test/s1-spawn.test.ts`,
   `test/s4-steering.test.ts`, `test/s9-housekeeping.test.ts` and `test/runtime/mistake-guard.test.ts`. The tests that
   spawn in a workspace (`test/cli/continue.test.ts`, `test/cli/status.test.ts`, `test/s1-spawn.test.ts`) give the
   workspace a copy of the test's own, since on the seat a workspace never has one (D-181 (3)), so they keep testing
   what they tested.
6. `republish` copies the checkout's files as they are, committed or not, under a fresh id in place of a commit, so a
   test can publish an edit without a commit; the copy's layout is R-055's.

## Unmeasured

- That on the seat the coordinator's and a job's messages, notices, digest, advisory and reminders read the published
  copy, and that a published change reaches the next turn's notice or digest and the next session's message:
  `unmeasured`, M-02 (one raw request per role shows the parts), and deployment step 5.23, which checks it.

## Open points

The first draft's open points 1 and 2 are done by Decision 10 (b) and (a) (Done 5 and 1); its points 3–6 stay, as 1–4
here (Decision 10 (c)).

1. `limen status` run in a job's worktree takes the worktree's top-level as its root (`limenRoot`), as it does for its
   other lines, so its copy line would name the worktree's missing copy.
2. In a workspace a spawn with its module on now ends `NO_PUBLISHED_COPY` after the module check (D-181 (3)); `limen
   workspace init`, `docs/setup.md`'s workspace text and the workspace tests' exit 4 are R-137's (Out of scope).
3. `limen init`'s last line ("write spec/vision.md and .agents/limen/styleguide.md, commit, then open a coordinator in
   this folder", `src/project/setup.ts`) does not say the files reach the prompts only once published; not in Change 5.
4. The module switches that decide which module texts a message holds are still read from the checkout's
   `limits.json` until R-137 (Out of scope).
5. Review round 1, note 1 (Decision 11, no change): each `projectText` call resolves the link again, so a publication
   that lands while one message is built can give it parts of two commits. Reading through the link never reads a tree
   the owner channel removed, while one tree held for a whole build could vanish and drop a part silently (AC-6), and
   the next run's notice names the files that differ (A-037).
6. Review round 3, note 1 (no change, D-092: the rounds of fixes are spent): the header comment of
   `test/cli/status.test.ts` breaks its line 4 early, a wrap that was there at `ac9c875`.
