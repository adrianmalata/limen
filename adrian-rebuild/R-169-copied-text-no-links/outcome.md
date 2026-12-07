<!-- PL: Wynik R-169 (A-011, D-230 (2)), zamknięty 7.12 przez `limen-rebuild-87`. `copiedText` nie idzie już za dowiązaniem
symbolicznym: ścieżkę bezwzględną albo z częścią `..`, dowiązanie na dowolnej części ścieżki (sprawdzanej `lstat` od
drzewa w dół) i ostatnią część, która nie jest zwykłym plikiem, odrzuca jako BAD_DATA; wołający nie zmienili się
i dostają odmowę w swoim validate, przed pierwszym zapisem. Sześć nowych testów (moduł, spawn, `answer`) pada przed
zmianą z oczekiwanego powodu, a po zmianie przechodzą wszystkie testy zakresu. Bramka sesji głównej zielona,
recenzja PASS w rundzie 1 z dwiema uwagami (punkty otwarte 2 i 5). Stan: zamknięty. -->

# R-169 outcome: `copiedText` refuses a path that a symbolic link leads through

## Done

1. **`src/project/published-copy.ts`, `copiedText` (Change 2).** The read now goes in this order:
   - An absolute path or a path with a `..` part is BAD_DATA, before any look at the disk. The refusal is
     `refusedValue(path, { field: "", expected: "a path of the published copy, relative and with no .. part", got })`,
     where `got` is `"an absolute path"` or `"a .. part"`.
   - The new local function `unlinkedEntry` looks at each part of the path from `tree.folder` down with `lstatSync`,
     one prefix at a time. `lstat` follows a link at every part of a path except the last, so the loop stops at the
     first link before it looks deeper. A link is BAD_DATA: `refusedValue(<tree folder>/<path up to the link>, {
     field: "", expected: "a path of the published copy that no symbolic link leads through", got: "a symbolic link
     at <path up to the link>" })`.
   - A last part that is no regular file is BAD_DATA: `expected: "a regular file"`, `got: "a folder"` or `"another kind
     of file"`.
   - Then the file is read with `readFileSync`. A missing part (`ENOENT`, or `ENOTDIR` for a file where a folder
     should be) still reads as undefined through `missingPath`, as before. This is the one `catch` of the function,
     unchanged in kind.
   - The JSDoc of `copiedText` says why: the copy keeps a landed link as a link, and a text read through it is no text
     a review saw (D-230 (2)); the `..` and absolute refusal is there because a continuation's ticket path comes from
     a record (the ticket's Decisions). The JSDoc of `unlinkedEntry` says why the parts are looked at in turn and that
     `tree.folder` is the folder `copiedTree` resolved, so only the parts of `path` are looked at.
   - Imports: `lstatSync` and `type Stats` from `node:fs`, `isAbsolute` from `node:path`.
2. **Callers (Change 3).** No caller changed. Each calls `copiedText` in the validate step of its operation (T-38), so
   the refusal comes before the first write: spawn (`taskCriteria` → `copiedCriteria`), continue (`validateContinue`
   → `continuedCriteria`), `limen ask --rule` (`askOwner`'s validate → `checkRule`) and `limen answer`
   (`answerQuestion`'s validate → `quotedCommit`). The spawn and answer tests below show it with an identical
   snapshot.
3. **Tests (Change 1).**
   - `test/project/published-copy.test.ts`: a fixture `copiedFixture` builds a real tree (`{ commit, folder }`) in a
     temporary folder, with `docs/decisions.md` and a folder `outside` beside the tree. Six new tests:
     - "copiedText gives the text of a regular file of the copy's tree";
     - "copiedText gives undefined for a path the copy's tree does not hold: a missing file, a missing folder or a path
       under a file";
     - "BAD_DATA: copiedText refuses a file that is a symbolic link, to a file inside the tree or outside it, naming
       the path and the link";
     - "BAD_DATA: copiedText refuses a file under a folder that is a symbolic link, inside the tree or outside it,
       naming the folder's part of the path";
     - "BAD_DATA: copiedText refuses a path with a .. part and an absolute path, naming it";
     - "BAD_DATA: copiedText refuses a folder or a FIFO at the path, which is no regular file". The FIFO comes from
       `mkfifo`. A child `sh` opens it to write, so a read that opens the FIFO (as at `HEAD`) ends instead of
       hanging; the test kills the child after it ends.
     The first two pass before the change on purpose: they hold the behaviour that stays.
   - `test/cli/spawn.test.ts`: "BAD_DATA: a spawn of a ticket whose ticket.md in the published copy is a symbolic link
     to a valid ticket exits 4, names the link, and leaves the snapshot identical and no job folder". The ticket's text
     is committed as `text.md` in the ticket folder, `ticket.md` is a committed link to it, and the plant's
     `republish` keeps the link as a link in the copy, as the owner channel does.
   - `test/cli/answer.test.ts`: "BAD_DATA: an answer whose source is reached through a linked folder of the published
     copy exits 4, names the link, writes nothing, and the question stays open". `docs/linked` is a committed link to
     `../notes`, whose `decisions.md` holds the quoted line; the source is `docs/linked/decisions.md:2`.
   - Each file's opening comment names R-169's subject.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-169.fails
test/project/published-copy.test.ts test/cli/spawn.test.ts test/cli/answer.test.ts` → exit 0, run with the final
tests: "test/project/published-copy.test.ts, test/cli/spawn.test.ts, test/cli/answer.test.ts fail at HEAD (exit 1)";
115 tests, 109 pass, 6 fail. The six are the new BAD_DATA tests, each for the expected reason (from the `.fails`
file):

- answer through a linked folder: actual `0` and `{ class: 'ok', code: null, ids: { question: 'Q-007' }, next:
  "limen continue 2026-12-04-f001-export-1a2b3c4d 'Your question Q-007 is answered from main. … Answer:
  docs/linked/decisions.md:2 says \"Dates are exported in UTC\". …'" }`, expected `4` and `{ class: 'environment',
  code: 'BAD_DATA', next: null }`; the snapshot shows the job's `record.json` rewritten and `.limen/questions` made.
  So at `HEAD` the quote check read the text through the link and closed the question.
- spawn of a linked `ticket.md`: actual `0` and `{ class: 'ok', code: null, ids: { job:
  '2026-12-07-f002-implement-ticket-spec-featu-9f6f3bd2' }, next: null }`, expected `4` and BAD_DATA; the snapshot
  shows a new job folder with `record.json`, `task.md` and `context.md`. So at `HEAD` the job took its criteria from
  the linked text.
- copiedText, a file that is a link: `AssertionError [ERR_ASSERTION]: the read returned`.
- copiedText, a file under a linked folder: `AssertionError [ERR_ASSERTION]: the read returned`.
- copiedText, a `..` part and an absolute path: `AssertionError [ERR_ASSERTION]: the read returned` (the `..` path
  read the file outside the tree).
- copiedText, a folder or a FIFO: `AssertionError [ERR_ASSERTION]: Error: EISDIR: illegal operation on a directory,
  read`: at `HEAD` the folder gives the file system's raw error, no BAD_DATA.

A first run of the same command, before I changed the expected messages (see Deviations, 1), gave the same 6 failures
for the same reasons.

## Proof

All commands ran from the repository root on the laptop (Node 24), on the final tree. Under D-161 (a) I did not run
the full gate (AC-5); the main session runs it.

| Command | Exit | Tests |
|---|---|---|
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/project/published-copy.ts test/project/published-copy.test.ts test/cli/spawn.test.ts test/cli/answer.test.ts` (AC-6) | 0 | 4 files |
| `node --test --test-timeout=180000 test/project/published-copy.test.ts` (AC-1) | 0 | 25 / 25 pass |
| `node --test --test-timeout=180000 test/cli/spawn.test.ts` (AC-2) | 0 | 78 / 78 pass |
| `node --test --test-timeout=180000 test/cli/answer.test.ts` (AC-3) | 0 | 12 / 12 pass |
| `node --test --test-concurrency=4 --test-timeout=180000 test/cli/ask.test.ts test/cli/continue.test.ts test/job/continuation.test.ts test/job/criteria-runs.test.ts` (the other callers) | 0 | 72 / 72 pass |
| `node --test --test-timeout=180000 test/structure.test.ts` (scans of `src/`) | 0 | 84 / 84 pass |
| `node --test --test-concurrency=4 --test-timeout=180000 test/final-line.test.ts test/references.test.ts test/registry.test.ts test/limit-registry.test.ts` | 0 | 82 / 82 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-169.fails test/project/published-copy.test.ts test/cli/spawn.test.ts test/cli/answer.test.ts` (AC-4) | 0 | 115 at `HEAD`: 109 pass, 6 fail |
| `node adrian-rebuild/tools/check.mjs` (AC-6) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

The 115 tests of the three files after the change (25 + 78 + 12) are the same 115 the fails-before run counted.

The main session's runs: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-169.fails
test/project/published-copy.test.ts test/cli/spawn.test.ts test/cli/answer.test.ts` → exit 0 (the same six fail at
`HEAD`); `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-169.gate` → exit 0 (3143/3143, the
tools' tests 781/781, 881 s). Review: round 1 `PASS` (`review.md`).

Unmeasured: none. Every change is shown by a test here; no `plan.md` → `## Measurement` metric applies.

## Deviations

No deviation from the ticket's Change. The ticket leaves two message details open; I settled them this way:

1. **The `file` of the link refusal is the link's own path, not the path given.** `refusedValue` cuts the value it
   got after 40 characters (`quoted-value-characters`, `src/boundary.ts` → `cut`). A ticket path such as
   `spec/features/active/F002-typed/ticket.md` makes `"a symbolic link at …"` longer than that, so the part that
   names the link was cut. With the link's path in `file`, the message always names the link in full, and `got`
   stays the ticket's text: `<tree>/docs/linked: expected a path of the published copy that no symbolic link leads
   through, got "a symbolic link at docs/linked"`. For a link at the last part, the link is the path given, so the
   module test "naming the path given and the link" holds. For a linked folder, the message names the folder, as the
   ticket's test asks. This is the same shape as `src/job/record.ts`, whose refusal names the link as its file.
2. **The `..` and absolute refusal names the path given as its `file`**, with `got` `"a .. part"` or `"an absolute
   path"`, for the same reason: the path itself as `got` would be cut. Example: `../outside/decisions.md: expected a
   path of the published copy, relative and with no .. part, got "a .. part"`.

## Open points

1. Out of scope (the ticket's Out of scope): the other readers of the copy (context message, limits and routes files,
   board digest) still use their own reads, and the owner channel still writes a link into the copy at publication.
2. Between `unlinkedEntry`'s last `lstat` and `readFileSync`, the file is not looked at again. Only the owner channel's
   account writes the copy (A-011 (a)). Its `keepCopy` (`seat/owner-channel.ts`) checks a tree out before the link
   names it and removes it only once two newer publications have replaced it, so a tree does not change under a read;
   a tree removed under a read reads as missing (undefined), as before.
3. Whether a seat project's `main` holds a link under a ticket folder or a quoted file was not checked here. The ticket's
   Migration says none is known. If one does, its spawn or quote now ends in BAD_DATA, naming the link.
4. The intermediate-part rule is unchanged: a part that is a file or a FIFO where a folder should be reads as missing
   (`ENOTDIR`), not as BAD_DATA. Only the last part must be a regular file, as the ticket says.
5. Review round 1, note 2: the test "BAD_DATA: copiedText refuses a folder or a FIFO at the path" checks the folder
   first and stops at its failure, so the fails-before run shows the folder case failing at `HEAD` (`EISDIR`) and not
   the FIFO case; the FIFO case passes after the change. No round for it (a test's split, no code, D-092): the next
   ticket that changes `test/project/published-copy.test.ts` splits it in two.
