<!-- PL: Wynik R-061 (szkic implementera, 3.12, przy `94f90db`): tickety i tablica są rdzeniowym modułem `src/spec/`
(siedem plików przeniesionych `git mv`) bez statycznego importu z `src/picture/`; nowy wąski parser front matter
z jednym pisarzem, jeden czytnik sekcji, jeden wzorzec numeru ticketu i zamknięcia odmawiające ticketu, którego front
matter się nie parsuje. Sprawdzenie `touches:` z mapą idzie przez jedno bramkowane `import()` w
`src/spec/map-check.ts`, tylko przy włączonym Picture. Testy zakresu, `tsc`, Biome i `check.mjs` przechodzą; bramki
i `fails-before.mjs` nie uruchamiał implementer (D-161 (a)). -->

# R-061 outcome

## Done

1. Change 1, the module. `git mv` moved exactly the seven paths of `## Change` → 1 into `src/spec/` (the index holds
   only these seven renames): `tickets.ts`, `board.ts`, `ticket-check.ts`, `ticket-folders.ts`, `lanes.ts`,
   `series.ts`, `board-jobs.ts`. `closedFeatures` moved from `src/job/job.ts` to `src/spec/lanes.ts`. Every importer
   follows the new paths: `src/commands/{ticket,board-view,keeper}.ts`, `src/job/{landing,migration,statistics}.ts`,
   `hook/wake.ts`, `src/integrations/herdr.ts`, `src/picture/picture-build.ts`, and the tests. `src/runtime/resuming.ts`
   needed no change, because `jobFeatures` stays in `src/job/job.ts`. The comment "Ticket operations stay in
   src/project/ until R-061" is gone (AC-7). `Diagnostic` and `ID_PATTERN` now live in `src/spec/tickets.ts`.
   `src/picture/picture-model.ts` imports them from there and re-exports `Diagnostic` for `dataset.ts`. So the
   `tickets.ts` ↔ `picture-model.ts` cycle is gone. No file of `src/spec/` imports `src/picture/` statically.
2. Change 2, the front matter. `src/spec/front-matter.ts` (new) holds `TICKET_KEYS`, `parseFrontMatter` and
   `frontMatterText`.
   - Grammar: `---` on line 1, then `key: value` lines (the value is the rest of the line, literal, possibly empty),
     or under a key with an empty value a block list of `  - value` lines, then `---`.
   - Each refusal is a `{ line, problem, fix }`. `src/spec/tickets.ts` reports it as `ticket.bad-field` at its file
     and line, with `; fix:`. The refusals are: a BOM (line 1), a CR (the first front-matter line that holds one), a
     duplicate key (the second line), a value or list item that starts with `"`, `'`, `[` or `{`, a comment line,
     any other indentation, an unclosed fence (line 1, with no line inside read), and a key outside the seven.
   - The parser goes on after a refused line, so the other keys still load. This is what `u1`'s assertions need.
   - The writer `frontMatterText` renders the fields in their order. It throws a `TypeError` (an internal error, exit
     5) for anything the parser would refuse or read back otherwise: an unknown or repeated key, a value with CR or
     LF or a leading quote or bracket, and an empty list.
   - `limen ticket new` writes its front matter through the writer, and so does the close's `landed:` (`withLanded`
     in `src/spec/lanes.ts`). `src/picture/frontmatter.ts` stays for the map.
3. Change 3, the record (`src/spec/tickets.ts`).
   - One lane walk, `laneFolders`: exactly `planned/`, `active/`, `done/<YYYY-MM>/` and `dropped/<YYYY-MM>/`, with
     folders `FNNN-slug` (Decision 3). `readTickets` and `closedFeatures` use it.
   - Front matter is required in `active` only (Decision 4). The title comes from `# FNNN · title`, with the slug as
     the fallback (Decision 11).
   - `outcome` and `purpose` left the record. Picture computes them in `withOutcome` (`src/picture/picture-model.ts`)
     from the record's new `body` field, through the section reader and `markdown.ts`, so `src/spec/` does not import
     `markdown.ts`.
   - The record also gains `unparsed`, the parser's errors for that ticket, which the close reads (item 7).
   - `parseTicket` is split into small functions, and its two "split pending" `biome-ignore` lines are gone. Its
     `NodeJS.ErrnoException` reads became `hasCode` and `missingPath`, so three lines leave `ERRNO_TYPED`.
4. Change 4, the sections. `src/spec/sections.ts` (new) holds `sections` and `sectionNamed`. A section starts at a
   `## NAME` line, trailing blanks ignored, and ends at the next heading of level 1 or 2. A heading inside a fenced
   block (backticks or tildes, closed by the same character at least as long) is no heading (Decision 10). The four
   board readers use it: `src/spec/board.ts` (`readBoard`), `replaceSection` in `src/spec/lanes.ts`, `withJobs` in
   `src/spec/board-jobs.ts`, and `markdownSection` in `src/runtime/context-message.ts`, which serves the board digest
   of `hook/communication.ts`. The board's format did not change (Decision 9).
5. Change 5, the ticket number. `src/spec/ticket-number.ts` (new, imports nothing) holds `TICKET_FORM`
   (`F\d{3,}`), `TICKET_NUMBER`, `TICKET_FOLDER_NAME`, `ticketNumbersIn` (case-insensitive, for labels and branches)
   and `ticketCode`, which moved here from `series.ts`. They replace the patterns in these places:
   - `src/spec/tickets.ts`: the folder and the title;
   - `src/spec/ticket-check.ts`: `TICKET_PATH`;
   - `src/spec/series.ts`: archive rows, folders, labels and branches;
   - `src/spec/board.ts`: the entry, which now takes `F1234`;
   - `src/spec/board-jobs.ts`: the NOW lines;
   - `src/picture/ticket-map.ts`: the map sources;
   - `src/project/coverage-rule.ts`: `TICKET_FOLDER`;
   - `src/job/job.ts`: `jobFeatures` and `closedJobFeatures`;
   - `src/parser.ts`: `TICKET`, still case-insensitive;
   - `src/outcome.ts`: `ids.ticket`.
6. Change 6, `touches:`.
   - `src/spec/map-check.ts` (new) is the one seam. `pictureMapCheck(root)` returns `undefined` while
     `moduleOn(root, "picture")` is false. While it is on, it loads `src/picture/ticket-map.ts` (new) through the one
     `import()` of a Picture file in core code (Decision 2).
   - `ticket-map.ts` holds `mapPlaces` (today's `checkPictureSources`: the no-map note, the source warnings and the
     place ids) and `checkTouches` (moved from `ticket-folders.ts`). It re-exports `checkTickets`, which moved from
     `tickets.ts` into `picture-model.ts`.
   - `landTicketCheck` (land, `limen ticket check`, keeper) and `limen ticket new --touches` go through the seam.
     With the module off they never read `.limen/picture`, and the core checks only that each `touches` entry is an
     item of a block list matching `ID_PATTERN`.
7. Change 7, the close.
   - `planTicketClose` refuses `TICKET_CHECK_FAILED` (`unparsedRefusal`) before anything is written. It does so
     after the `TICKETS_UNCOMMITTED` checks, when a ticket it closes has `unparsed` lines. The message lists each line
     as `error <path>:<line>: <problem>; fix: <fix>`, and `next` is the same retry command as for
     `TICKETS_UNCOMMITTED`. Land plans its close before the merge, so land refuses there too (Decision 14).
   - `earlierCloses` refuses the same for a done ticket it would read the `landed` date from.
   - `withLanded` parses before it writes and throws the same refusal. The validate step already refused, so in
     apply this would show as `REFUSED_AFTER_VALIDATE`.
   - The non-git close computes every new ticket text before it moves any folder.
   - Since the writer only re-renders a front matter that parsed, the BOM/CRLF double block of fact 7 cannot arise.
   - The `ticket done` registry entry declares `TICKET_CHECK_FAILED`.
8. Change 8, docs.
   - `docs/jobs.md:122` (Ticket check on land): the front matter must parse, and the map's place ids are checked only
     with the picture module on. With it off, only the syntax is checked and the map is not read.
   - `docs/commands.md`:
     - land's refusal list: the map is checked only with Picture on;
     - `ticket done`'s refusals: the new `TICKET_CHECK_FAILED`;
     - Ticket numbers: F and three or more digits; the last part of a branch or job id names no number.
9. Change 9, tests.
   - New: `test/spec/front-matter.test.ts` (32 tests), `test/spec/sections.test.ts` (5) and
     `test/spec/imports.test.ts` (2).
   - `test/cli/ticket.test.ts`:
     - the two existing `TICKET_CHECK_FAILED` tests run on `plant({ modules: ["picture"] })`, as guards that pass
       at `HEAD`;
     - new: ticket check with the module off passes an unknown place id;
     - new: `ticket new --touches nope` with the module off;
     - new: `ticket done` run again on a closed ticket with a BOM refuses (earlierCloses).
   - `test/project/lanes.test.ts`, new: the close of a CRLF ticket refuses `TICKET_CHECK_FAILED`, with the snapshot
     identical.
   - Import paths changed in `land.test.ts`, `operation.test.ts`, `lanes.test.ts`, `s6-keeper.test.ts` and `u1`.
   - `test/structure.test.ts`:
     - `ERRNO_TYPED` and `READ_WAITS` name the new paths; three `ERRNO_TYPED` entries leave and none is added;
     - the dynamic-import scan allows exactly `src/spec/map-check.ts`;
     - a new guard asserts that `src/job/finalize.ts` reaches that file through none of its imports (Deviation 1).

## Proof

Each command was run from the repository root on the final tree.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/spec/front-matter.test.ts test/spec/sections.test.ts test/spec/imports.test.ts` | 0 | 39 / 39 |
| AC-2 `node --test test/cli/ticket.test.ts test/project/lanes.test.ts test/u1-ticket-diagnostics.test.ts` | 0 | 31 / 31 |
| AC-3 `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/project/coverage-rule.test.ts test/s6-keeper.test.ts test/cli/keeper.test.ts test/cli/picture.test.ts test/hook/communication.test.ts` (with `--test-concurrency=4`) | 0 | 172 / 172 |
| `node --test test/structure.test.ts test/registry.test.ts test/help.test.ts test/parser.test.ts test/outcome.test.ts test/final-line.test.ts test/operation.test.ts test/u6-frontmatter.test.ts test/u7-job-ids.test.ts test/job/id.test.ts test/runtime/context-message.test.ts test/picture/serve.test.ts test/boundary.test.ts test/lock.test.ts` | 0 | 381 / 381 |
| `node --test test/hook/wake.test.ts test/integrations/herdr.test.ts test/cli/migrate.test.ts test/cli/stats.test.ts test/job/statistics.test.ts test/job/landing.test.ts test/cli/sweep.test.ts test/s9-housekeeping.test.ts` | 0 | 199 / 199 |
| `node --test test/cli/old-names.test.ts test/templates.test.ts test/references.test.ts test/config.test.ts test/system-error.test.ts test/bin/limen-group-fixture.test.ts test/project/modules.test.ts` | 0 | 86 / 86 |
| `npx tsc --noEmit` | 0 | — |
| AC-6 `npx biome check --error-on-warnings .` | 0 | 393 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |
| AC-6 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| AC-7 `git grep -n -e 'until R-061' -- src` | 1 | — |

The main session's runs: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-061.gate` (AC-5) → exit 0, tests 2539, pass 2539, fail 0, 560.7 s; `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-061.fails` (AC-4) → exit 0 (below).

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-061.fails` → exit 0; at `HEAD` `94f90db` the new and changed tests give tests 152, pass 137, fail 15. Failing on their mechanism: the four A-048 tests (two import scans, `ticket check` and `ticket new --touches` with the module off), the `ticket done` rerun on a closed ticket whose front matter does not parse, the dynamic-import scan, and the T-04 and T-25 scans whose lists name the moved paths. Failing only because the file does not load at `HEAD` (`ERR_MODULE_NOT_FOUND` on a moved or new module): `test/cli/land.test.ts`, `test/operation.test.ts`, `test/project/lanes.test.ts`, `test/s6-keeper.test.ts`, `test/u1-ticket-diagnostics.test.ts`, `test/spec/front-matter.test.ts` and `test/spec/sections.test.ts`; for those whose mechanism matters (the close refusal, the four-digit board entry) the implementer's runs below, made before any source change, show the mechanism failing (review round 1, note 3).

The implementer's runs at the tree before any source change, with only the new and changed tests in place:

- `node --test --test-name-pattern "does not parse" test/project/lanes.test.ts` → 1 test, fail 1:
  ```
  ✖ TICKET_CHECK_FAILED: a close of a ticket whose front matter does not parse refuses before it writes, names the line, and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: the close succeeded
  ```
- `node --test --test-name-pattern "A-048" test/cli/ticket.test.ts` → 2 tests, fail 2:
  ```
  ✖ A-048: ticket check with the picture module off passes a ticket that touches a place id the map lacks
    AssertionError [ERR_ASSERTION]: error spec/features/active/F002-bad/ticket.md:3: unknown place id "nope"; …
    actual: [ 1, { class: 'refused', code: 'TICKET_CHECK_FAILED', next: 'limen ticket check bad' }, 'fix the tickets listed above' ]
    expected: [ 0, { class: 'ok', code: null, next: null }, 'ticket check: 1 changed ticket on bad pass against main' ]
  ✖ A-048: ticket new --touches with the picture module off writes a ticket whose place id the map lacks
    AssertionError [ERR_ASSERTION]: unknown map place id "nope"; choose the id: of a module or plant file in …/.limen/picture/nodes/
    {"class":"refused","code":"UNTYPED","next":null}
    1 !== 0
  ```
- `node --test --test-name-pattern "TICKET_CHECK_FAILED" test/cli/ticket.test.ts` → 2 tests, pass 2. These are the two
  guards with the picture module on, which pass at `HEAD` as the ticket asks.
- `node --test test/spec/front-matter.test.ts test/spec/sections.test.ts` → both files fail on load:
  `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/spec/front-matter.ts'` and `… '…/src/spec/board.ts'`.
- `node --test test/spec/imports.test.ts` → 2 tests, fail 2.
  - The static-import test lists seven imports of `src/picture/`. Four are from `src/project/ticket-folders.ts` and
    `src/project/ticket-check.ts` (`picture-build.ts`, `picture-model.ts`, `tickets.ts`), two from
    `src/project/lanes.ts` and `src/project/board-jobs.ts`.
  - The import-call test finds `[]`, where it expects the call in `src/spec/map-check.ts`.
- The earlierCloses test (`TICKET_CHECK_FAILED: ticket done run again on a closed ticket whose front matter does not
  parse …`) was written after the change. At `HEAD` the old reader accepts a BOM, so the run again exits 0 with "F001
  was closed in … already". That is unproven here: `fails-before.mjs` is the main session's tool.

## Deviations from the ticket

1. `test/structure.test.ts`, the scan "no TypeScript file in src/ or hook/ loads a module with a dynamic import" (gate
   2 §7 D3, R-012). The ticket does not name it, but Decision 2's `import()` fails it.
   - It now asserts exactly `["src/spec/map-check.ts"]`.
   - D3's own wording is "no dynamic `import(` on the job-finalize path". A new guard therefore asserts that
     `src/job/finalize.ts` reaches the seam through none of its imports, so that wording holds by a test.
   - The main session should confirm that this reading of D3 stands.
2. The ticket says the existing tests keep their assertions. These tests changed anyway:
   - The three existing `TICKET_CHECK_FAILED` tests that fail on a place id the map lacks (`ticket.test.ts` ×2,
     `land-refusals.test.ts` ×1) keep their assertions and now switch the picture module on. Their fault is a
     Picture check now.
   - `u1`'s `purpose` assertion now reads through `withOutcome(record).purpose`, with the same expected value, since
     Change 3 removes `purpose` from the record.
3. `TicketRecord` gains `body` and `unparsed`, which the ticket does not name. `body` is the text Picture computes
   `outcome`/`purpose` from. `unparsed` is what the close refuses on.
4. The parser refuses two shapes beyond the list of Change 2, as lines outside the grammar (T-12 (1), "a refusal
   outside it"): a blank line, and `key:value` with no space. I scanned `rebuild-base`'s 83 front matters with a
   scratch script: none has a blank line or any line outside the grammar.
5. `series.ts` drops the last `-` or `/` part of each branch name and job id before it scans for numbers. The old
   `\bf(\d{3,4})\b` cap kept a job token such as `f1234567`, or a keeper branch's short commit such as `f123456`, from
   reading as a ticket number. With the one `F\d{3,}` it would read as one and push `ticket new` to `F1234568`.
6. `closedFeatures` now uses the shared lane walk. It reads only `YYYY-MM` month folders and an upper-case `F`, where
   before it took any subfolder and was case-insensitive (Decision 3: one lane model).
7. `markdownSection` uses the section reader for all its callers: the capability frame and cue, and the specs register
   in a test. Those sections also end at a `#` heading now, and ignore fenced headings. The templates have neither.
8. `docs/commands.md` changed beyond the ticket check text: `ticket done`'s new refusal and the ticket-number
   paragraph. Both describe behaviour that this change adds.
9. `src/lock.ts`'s comment on `ownerOf` said `src/boundary.ts` reaches the lock module through `job.ts` and
   `series.ts`. That stopped being true when `job.ts` stopped importing `series.ts`, so the comment now says only
   why the function holds either load order.
10. `buildModel` (`picture-model.ts`, with its "split pending" suppression) changed only in its parameter type:
    `tickets?: readonly PictureTicket[]`. It was not split, because that is Picture's code and out of this ticket's
    scope (T-27 (1) is a judgment here).

## Unmeasured

None of M-01–M-13 measures this change. What the seat's tickets hold that the narrow parser refuses is shown by
R-140's dry run at step 6.2 (D-198), not by a metric here.

## Open points

1. `jobFeatures` and `closedJobFeatures` scan the job id with its token, as they did with `F\d+`. A token of `f` and
   seven digits names a ticket that does not exist, so `closedJobFeatures` never counts that job as closed. This is
   not new; Deviation 5's trim would fix it there too.
2. `moduleOn` reads the published copy, so a ticket check with changed tickets, and `ticket new --touches`, now exit 4
   with `NO_PUBLISHED_COPY` in a project with no copy. Every Limen project has one since R-133.
3. The `ticket.no-touches` warning, on an active ticket with no `touches:`, stays in the core reader, also with
   Picture off. Moving it to Picture fits R-080 (A-048: "`touches:` is optional").
4. `limen keeper` still checks that `.limen/picture` exists before `moduleOn` for its `Map:` line. That is a stat, not
   a read, and keeper is R-066's.
5. The `withLanded` refusal in apply cannot be reached after validate, so no test covers it.
