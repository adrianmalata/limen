<!-- PL: Ticket R-061 (A-048, T-12): tickety i tablica stają się rdzeniowym modułem `src/spec/` bez importu z Picture,
z wąskim parserem front matter, jednym parserem sekcji tablicy, jednym wzorcem numeru ticketu i czytnikami zamknięcia,
które odmawiają zepsutego ticketu. Operacje na ticketach przenoszą się z `src/project/` i `src/picture/` do
`src/spec/`; sprawdzenie `touches:` z mapą działa tylko przy włączonym Picture. Bez zmiany plików na dysku: migracja
kroku 6.2 to osobny ticket R-140 (D-198). Stan: napisany 3.12 przy `bfd21b2` z inwentarza
`evidence/inventories/R-061.md`. -->

# R-061 Tickets and the board are a core spec module with narrow parsers

## Problem

Tickets and the board are read through the Picture module's code, with a wide front-matter grammar, four board-section
readers and at least five ticket-number patterns; the land gate, every close and `limen board` load 2,122 lines of
`src/picture/` (inventory section 3).

Sources, quoted as decided:
- A-048 Decision (`audit.md`): "fix — Tickets and board become their own core: `tickets.ts`, `frontmatter.ts`,
  `board.ts` move from `src/picture/` to a spec module (e.g. `src/spec/`) with no import from Picture; `limen ticket
  check` is the only ticket check on the land path. Picture is an optional module […] `touches:` is optional;
  validated and maintained only with Picture on; ignored otherwise. A test asserts that with Picture off no core file
  imports from `src/picture/`."
- T-12 (1) (`taste.md`): "Narrow formats: ticket front matter is a strict subset (`key: value`, block lists, a known
  key list) with a refusal outside it; Markdown is parsed only for section headings and the fixed line format of
  `## Acceptance` (A-031); shorter parsers with tests on synthetic fixtures." Check: "parser tests (valid input, every
  refusal, edge cases)"; "the empty-`dependencies` test stays".
- D-061 (`plan.md` → `## Decisions`, 2026-11-20): "ticket operations stay in `src/project/` until R-061 creates
  `src/spec/`; a converted refusal carries its own code (T-01, T-28 (1))".
- D-198 (`plan.md` → `## Decisions`, 2026-12-03, settled by the session under D-183): R-061 is split; the migration of
  step 6.2, the ticket front-matter contract in core text and the core template's pointer to Picture go to R-140.
- T-01: an expected condition is explicit and typed; T-25 (1): one module for a policy; T-28 (4): a test that fails
  before the change; T-29: one mechanism per test.

Facts at `bfd21b2` (`evidence/inventories/R-061.md`, read-only agent at effort `high`; spot-checked by the main
session with `git grep`):
1. No `src/spec/` exists. The static importers of `src/picture/` outside it and outside the module's own command
   (`src/commands/picture.ts`) are `src/project/board-jobs.ts:9`, `src/project/lanes.ts:8`,
   `src/project/ticket-check.ts:11-12` (`readPicture`, `checkTickets`, `readTickets`) and
   `src/project/ticket-folders.ts:22-24` (`readPicture`, `ID_PATTERN`, `readTickets`).
2. `src/picture/tickets.ts` (327 lines) reads the lanes `planned`, `active`, `done/<group>/`, `dropped/<group>/`
   (`:39-44`), the keys `touches`, `opened`, `landed`, `needs-adam`, `needs-adam-on`, `wrong`, `wrong-on`
   (`:24-32`), the title from `# F…` (`:144`) and `outcome`/`purpose` from `## Outcome` through `markdown.ts`
   (`:146-150`); it imports the `Diagnostic` type from `picture-model.ts`, which imports `tickets.ts` back (a cycle).
   Unknown keys are refused (`ticket.bad-field`, `:179-183`); front matter is required only in `active`
   (`:167-176`).
3. `src/picture/frontmatter.ts` (399 lines) is the map's parser: quoted strings with escapes, inline lists, block lists
   of maps, numbers, booleans, null, comments, BOM and CRLF (`:5-8`, `:38-40`); a duplicate key keeps the first value
   (`:82-85`). The map reader needs inline lists (`picture-model.ts:686-704`).
4. Four board-section readers with different bounds: `src/picture/board.ts:26` (ends at any `#{1,6}`),
   `src/project/lanes.ts:582` and `src/project/board-jobs.ts:56` (`#{1,2}`), `src/runtime/context-message.ts:306-320`
   (`##` only); `board.ts:11` reads exactly three digits (`F(\d{3})`), `board-jobs.ts:58` and `lanes.ts` `F\d+`.
5. Ticket-number patterns: `F\d+` (`tickets.ts:45`, `ticket-check.ts:16`, `coverage-rule.ts:42`, `parser.ts:154`),
   `F\d{3,}` (`src/outcome.ts:61`), `F(\d{3})` (`board.ts:11`), `\bf(\d{3,4})\b` (`series.ts:115`); `ticketCode` pads to
   three digits (`series.ts:27`).
6. The land check reads the map whenever `.limen/picture` exists, with no module switch (`ticket-check.ts:130-133`),
   and refuses on `ticket.unknown-touch` (`:79-82`).
7. Fail-open readers on the close path: `planTicketClose` and `earlierCloses` read `readTickets(root).tickets` and drop
   the diagnostics (`lanes.ts:282-284`, `ticket-folders.ts:262`), so a ticket with broken front matter is closed;
   `withLanded` prepends a second front-matter block to a BOM or CRLF file (`lanes.ts:588-595`).
8. The author's 199 tickets at `rebuild-base` use only the seven keys, plain values and block lists of plain strings:
   no inline list, quoted value, comment, BOM or CRLF (inventory section 6).
9. Tests: `test/u6-frontmatter.test.ts`, `test/u1-ticket-diagnostics.test.ts`, `test/cli/ticket.test.ts`,
   `test/cli/picture.test.ts`, `test/project/lanes.test.ts`, `test/s6-keeper.test.ts`, `test/cli/keeper.test.ts`,
   `test/cli/land-refusals.test.ts`, `test/cli/land.test.ts`, `test/project/coverage-rule.test.ts`,
   `test/hook/communication.test.ts` (board digest); `test/structure.test.ts` lists moved paths in its ratchets
   (`ERRNO_TYPED` `:1752-1774`, `MIXED_COMMAND_FILES` `:1355`, the wait list `:1382`); `test/imports.ts:28` is the
   import helper. No test asserts A-048's import rule.

## Change

1. A core module `src/spec/` holds tickets, front matter and the board; nothing in it imports `src/picture/`
   statically. Moved with `git mv` and then changed:
   - `src/picture/tickets.ts` → `src/spec/tickets.ts`
   - `src/picture/board.ts` → `src/spec/board.ts`
   - `src/project/ticket-check.ts` → `src/spec/ticket-check.ts`
   - `src/project/ticket-folders.ts` → `src/spec/ticket-folders.ts`
   - `src/project/lanes.ts` → `src/spec/lanes.ts`
   - `src/project/series.ts` → `src/spec/series.ts`
   - `src/project/board-jobs.ts` → `src/spec/board-jobs.ts`

   `closedFeatures` moves from `src/job/job.ts` to `src/spec/lanes.ts`. Every importer follows the new paths
   (`src/job/landing.ts`, `src/job/migration.ts`, `src/job/statistics.ts`, `src/commands/ticket.ts`,
   `src/commands/board-view.ts`, `src/commands/keeper.ts`, `hook/wake.ts`, `src/integrations/herdr.ts`,
   `src/runtime/resuming.ts` and the others `npx tsc --noEmit` names); the comment "Ticket operations stay in
   src/project/ until R-061" goes. The `Diagnostic` type and the place-id syntax (`ID_PATTERN`) move to `src/spec/`,
   and Picture imports them from there (the direction Picture → spec is allowed), which ends the
   `tickets.ts` ↔ `picture-model.ts` cycle.
2. A narrow ticket front-matter parser in `src/spec/front-matter.ts` (Decision 1): `---` on line 1, then lines
   `key: value` (the value is the rest of the line, literal, possibly empty) or, under a key with an empty value, block
   list items `  - value`; a closing `---`. It refuses, each as a diagnostic with file, line and a `fix:` as today's
   `ticket.*` diagnostics: a BOM, a CR, a duplicate key, a value that starts with a quote, `[` or `{`, a comment line,
   any other indentation, an unclosed fence, and a key outside the known list (`touches`, `opened`, `landed`,
   `needs-adam`, `needs-adam-on`, `wrong`, `wrong-on`; Decisions 6, 7). One writer in the same module renders a front
   matter from a record; `ticket new`'s template and the close's `landed:` (today `withLanded`) both write through it.
   `src/picture/frontmatter.ts` stays for the map until R-080.
3. The ticket record (`src/spec/tickets.ts`): the lane layout is exactly the four lanes, `done/` and `dropped/` with
   `<YYYY-MM>/` (Decision 3); front matter is required in `active` only, as today (Decision 4); the title is read from
   `# FNNN · title` with the slug as the fallback, as today, and no new error (Decision 11); `outcome` and `purpose`
   leave the record, and Picture's model computes them from the ticket's `## Outcome` itself, so `src/spec/` does not
   use `markdown.ts`.
4. One section parser in `src/spec/` for Markdown headings: a section starts at a `## <NAME>` line (trailing blanks
   ignored) and ends at the next heading of level 1 or 2; headings inside fenced code blocks are ignored (Decision 10).
   The board's four readers use it: `src/spec/board.ts`, the close's section rewrite in `src/spec/lanes.ts`,
   `src/spec/board-jobs.ts`, and the board digest of `src/runtime/context-message.ts`. The board format does not
   change (Decision 9).
5. One exported ticket-number pattern (`F` and three or more digits, `ticketCode`'s form; matched case-insensitively
   where a branch or label is read) replaces the patterns of fact 5 in `src/spec/`, `src/project/coverage-rule.ts`,
   `src/job/job.ts` (`jobFeatures`), `src/parser.ts` and `src/outcome.ts` (Decision 12).
6. `touches:` is checked against the map only with Picture on (A-048): with the `picture` module off, the core checks
   only the syntax of `touches` (a block list of place ids) and never reads `.limen/picture`; with it on, the place-id
   check runs as today. The check against the map leaves `src/spec/tickets.ts` for a Picture module file, and the
   core reaches it only through one gated dynamic `import()` in one named `src/spec/` file, run only when the module is
   on (Decision 2); `limen ticket new --touches` follows the same rule.
7. The readers on the close path read through the narrow parser and refuse a ticket that does not parse before they
   rewrite it, with `TICKET_CHECK_FAILED` and its diagnostics (Decision 14): `planTicketClose`, `earlierCloses` and the
   `landed:` writer; the BOM/CRLF double block of fact 7 cannot arise.
8. Docs: `docs/jobs.md` and `docs/commands.md` where they describe `limen ticket check` and land's ticket check (the
   map is read only with Picture on). The Picture module's own texts and `templates/spec/features/_template/ticket.md`
   are R-140's and R-080's.
9. Tests, failing at `HEAD` unless marked (T-28 (4)):
   - `test/spec/front-matter.test.ts` (created): valid input (keys, empty value, block list, `needs-adam` with `?`,
     `,`, `(`, `~/`); each refusal of item 2 with its line; the writer's output read back equal; passes nothing it
     refuses.
   - `test/spec/sections.test.ts` (created): a section ends at a `#` or `##` heading and not at `###`; a heading inside a
     fenced block is no heading; trailing blanks after `## NOW`; the board reader takes a four-digit `F1234` entry.
   - `test/spec/imports.test.ts` (created): no file of `src/` outside `src/picture/` and `src/commands/picture.ts`, and
     no file of `hook/`, imports `src/picture/` statically; the one dynamic `import()` of a Picture file stands in the
     one `src/spec/` file item 6 names (A-048's test).
   - `test/cli/ticket.test.ts`: with the module off and a `.limen/picture` map present, `limen ticket check` passes a
     ticket that touches a place id the map lacks; with it on, it refuses with `TICKET_CHECK_FAILED` as today (a guard
     that passes at `HEAD`).
   - `test/project/lanes.test.ts`: a close of a ticket whose front matter does not parse refuses with
     `TICKET_CHECK_FAILED` and writes nothing.
   - The existing tests of the moved modules keep their files and assertions, with import paths changed; the ratchet
     lists of `test/structure.test.ts` name the new paths, and no count rises.

## Out of scope

- The step-6.2 migration of existing tickets, the ticket front-matter contract in core text, and the core template's
  pointer to `limen picture build --strict` (`templates/spec/features/_template/ticket.md:7`): R-140 (D-198).
- Front matter required in `planned`: R-140, with the migration that writes it (Decision 4).
- `milestone:`, the generated board, `limen spec fix`: R-066 (T-23). `needs-adam`'s cut: R-075 (T-21 (2)).
- Picture's map grammar, `outcome`/`purpose` beyond moving their computation, `touches:` made optional in Picture's
  docs: R-080.
- Skipping inline code in patterns, the title rule on changed tickets, `ticket start`/`drop`/`commit`: R-065 (T-22).
- Untyped throws that the move only carries: R-082 (D-061: "a converted refusal carries its own code" for those R-061
  rewrites).
- T-18 names in the moved code (`TICKET_PATH`, "plant", "keeper"): R-085 and R-066.

## Acceptance

- AC-1: `node --test test/spec/front-matter.test.ts test/spec/sections.test.ts test/spec/imports.test.ts` → exit 0.
- AC-2: `node --test test/cli/ticket.test.ts test/project/lanes.test.ts test/u1-ticket-diagnostics.test.ts` → exit 0.
- AC-3: `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/project/coverage-rule.test.ts test/s6-keeper.test.ts test/cli/keeper.test.ts test/cli/picture.test.ts test/hook/communication.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-061.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-061.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n -e 'until R-061' -- src` → exit 1.
- AC-8 (judgment): one front-matter parser and one writer for tickets, one section parser for the board, one
  ticket-number pattern; with Picture off no core path reads `.limen/picture`; the close refuses a ticket it cannot
  parse; no ticket file on disk is rewritten by this ticket.

## Migration

None in this ticket: no file on disk is rewritten, no command or file name changes. The parser is narrower than
today's (BOM, CR, quoted values, comments, duplicate keys refused); the author's 199 tickets hold none of them (fact
8), and R-140's step of `limen migrate` brings the seat projects' tickets to the narrow form at step 6.2, deployed with
this ticket at a0.6.0 (D-198).

## Risk

- A ticket on the seat in a form the narrow parser refuses fails `limen ticket check` once a branch changes it, and a
  close of it refuses, until step 6.2's migration runs; 6.2 follows 6.0's deployment in the same window.
- A hand-made folder whose number has fewer than three digits (`F24-x`) is no ticket to the reader any more; R-140's
  dry run reports such shapes.
- Many importers change paths in one commit; `npx tsc --noEmit` and the gate catch a missed one.

## Rollback

`git revert $(git log --format=%H --grep='^R-061:' adrian-rebuild --)`; no file on disk changed.

## Decisions

Settled when the ticket was written (2026-12-03, by day, `limen-rebuild-69`, under D-183, from the inventory's open
points; each Adrian's to overturn):
1. A new narrow ticket parser in `src/spec/`; Picture keeps `frontmatter.ts` for its map until R-080 (open point 1,
   option (a)). A-048 names `frontmatter.ts` among the files that move, but the map needs inline lists (fact 3) and
   T-12 (1) wants the ticket grammar narrow; moving the wide parser into core would keep the grammar T-12 rejects, and
   narrowing it would refuse map files outside git that this session cannot see. Cost: two front-matter parsers until
   R-080 (T-25), each in its own module.
2. The place-id check against the map runs through one gated dynamic `import()` (open point 2, option (a)), so land
   keeps refusing an unknown place id with Picture on and never reads the map with it off (A-048: "validated and
   maintained only with Picture on; ignored otherwise").
3. The reader takes exactly the lane shapes Limen writes (open point 3); other shapes are reported by R-140's dry run;
   `series.ts` still counts every `FNNN-` folder for numbers.
4. Front matter stays required only in `active` here; R-140 extends it to `planned` with the migration that writes it,
   and done and dropped tickets stay valid without it (history; z. 10) (open point 4).
5. R-140's migration is a step of `limen migrate` with `--dry-run` that rewrites only ticket files and commits them
   with its own `Limen-Command: migrate …` trailer (open point 5; D-057 (1), D-182 (2)); recorded in D-198.
6. `needs-adam` and `needs-adam-on` stay in the key list until R-075 (open point 6, settled by T-21 (2)).
7. `wrong` and `wrong-on` stay in the key list (open point 7); R-066 decides the board's use of them.
8. `milestone:` is R-066's (open point 8, T-23); the key list is the one place it will extend.
9. The board's format does not change in R-061 (open point 9); R-066 generates it.
10. The section parser ignores headings inside fenced code and nothing more (open point 10); R-065 adds inline-code
    skipping for its patterns.
11. The core record keeps the title in today's forms with the slug fallback and drops `outcome`/`purpose`, which
    Picture computes (open point 11).
12. The modules of item 1 move, and one ticket-number pattern of three or more digits replaces the others (open point
    12); `ticketCode` already pads to three.
13. The split into R-061 and R-140 (open point 13), recorded as D-198.
14. The close reads through the narrow parser and refuses a ticket it cannot parse (open point 14, T-01); a land whose
    unchanged ticket is malformed now refuses at its close, where today it closes a broken file.
15. Untyped throws the move only carries stay for R-082 (open point 15, D-061).

After the implementer's hand-back (2026-12-03, by day, `limen-rebuild-69`, settled by the session under D-183; Adrian
may overturn it):
16. The implementer's Deviation 1 and review note 6: Decision 2's one gated `import()` stands in
    `src/spec/map-check.ts`, and the structure test's dynamic-import scan allows that one file, with a guard test that
    `src/job/finalize.ts` reaches it through none of its imports. Gate 2 §7 D3 asks for "no dynamic `import(` on the
    job-finalize path (no mixed versions inside one job)"; the seam runs in `limen ticket check`, `limen land` and
    `limen ticket new`, never at a job's end, and the deployment script waits until no job runs (D3's other half), so
    D3's intent holds. The alternative, a static import of a Picture file, breaks A-048's import rule.
