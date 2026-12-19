<!-- PL: Wynik R-261 (19.12, przy 34e4f823): fakty będące stałymi kodu trafiają do dokumentacji w
sekcjach generowanych przez jeden moduł, src/doc-sections.ts, z testem nieaktualności, testem położenia pod nagłówkiem i
testem szerokości do 100 znaków; tabela limitów stała się listą. Komentarz szablonu ticketu pod ## Acceptance jest
generowany z gramatyki w src/spec/acceptance.ts. Proza wokół sekcji, którą sekcja nie zastępuje, zostaje dla R-262 i
R-263. Stan: bramka zielona, fails-before exit 0, recenzja PASS w rundzie 1; uwagi w otwartych punktach, w R-262 i R-081. -->

# R-261 outcome

## What was done

1. **One module of doc sections**, `src/doc-sections.ts` (new): `DOC_SECTIONS`, a table `{ marker, file, heading,
   text(), unmarked? }` of all 15 generated sections, the two of today among them (`docsSections()` and `limitTable()`),
   with markers `<!-- <name>:begin -->` / `<!-- <name>:end -->` as today; `sectionIn` reads a section from a file's
   text and `withSection` writes one, `DOC_SECTION_MISSING` (exit 5) when its markers do not stand once. Every
   section's text goes through `wrappedView` (`src/word-cut.ts`), so no line is wider than the registry's `line-width`.
   Each section's text function takes its constant as a parameter with the real one as default, which the fixture tests
   change.
2. **The new sections** (item 7), each in place of the hand copy where it stood:
   - `docs/commands.md`: `exit-codes` (each code, its class and a one-line meaning, then the final line's keys in
     order) replaces the hand-written table; `refusals` under a new `### Refusal codes` lists `SHARED_CODES` and each
     registry entry's `refuses`.
   - `docs/jobs.md`: `acceptance` under a new `### Ticket acceptance` (item 8); `failure-kinds` under
     `### Job states`, the research's two kinds included.
   - `docs/setup.md`: `requirements`, `limits-file` (every key with the registry limit that gives its default),
     `modules`, `owner-files`, `hooks` (per kind of session, from `hookSet`).
   - `docs/seat/README.md`: `alerts` (every event of `EVENTS` with its alert's words) and `egress` (`EGRESS_HOSTS` and
     the source of each `EGRESS_HOST_PATTERNS` pattern).
3. **One-line meanings beside their constants**: `EXIT_CODE_MEANINGS` (`src/outcome.ts`, which also exports
   `OUTCOME_CLASSES` now), `FAILURE_KIND_MEANINGS` (`src/job/record.ts`), `QUESTION_FAILURE_MEANINGS`
   (`src/research/requests.ts`), `LIMIT_KEY_MEANINGS` (`src/project/limits.ts`), an `about` and a `subject` (and a
   `word` where the code computes the event's word) on each entry of `EVENTS` with `alertEvents()` exported
   (`seat/alerts.ts`), an `about` on each `Requirement` (`src/platform/requirements.ts`, built with `onPath` so each
   probe's message stays byte-identical), and `MODULE_SUMMARIES` (`src/project/modules.ts`), whose five module
   summaries `GROUPS` in `src/registry.ts` now reads, so the help's text is unchanged and `quality` has a summary too.
   Each typed `Record` makes a new kind, key or module fail `tsc` until it has its line.
4. **The template's comment** (`templates/spec/features/_template/ticket.md`, Change 3): generated from
   `ACCEPTANCE_FORMS` and `ACCEPTANCE_RULES`, new in `src/spec/acceptance.ts`, whose header comment no longer copies
   the grammar but names those constants. The comment's first line still starts `<!-- Replace this comment`, so
   `limen ticket check` refuses it as before (`test/cli/ticket.test.ts` passes unchanged). A new test in
   `test/spec/acceptance.test.ts` fills each form's placeholders and asserts the parser reads all four, so the shown
   grammar and the parser cannot drift apart unseen.
5. **Width** (Change 4): `limitTable()` returns a list, one item per limit (id, value: reason (source); enforced at
   places; owner key), which `doc-sections` lays out; `docsSections()` needed no change (its lines were already at most
   100). `docs/setup.md` says "list" instead of "table" in the two sentences that named the form.
6. **One copy of a value** (Change 5): the `### Limits` table of `docs/jobs.md` names the registry limits
   `tool-calls`, `prepare-minutes`, `tool-stall-minutes` and `wake-grace-minutes` with a link to the limit registry
   instead of copying 900, 5, 3 and 15.
7. **Tests** (Change 6): `test/doc-sections.test.ts` (new, 18 tests): every section equals its `text()`; every
   section stands once in its file under its heading (fenced blocks skipped when the heading is found); no line of a
   section is over 100 characters; `withSection` on fixtures (marked, unmarked, missing markers); and one test per new
   section that changes its constant in a fixture and asserts the section in the file is current and stale against
   the fixture's text. `test/rewrite-doc-sections.ts` (new) writes every section: `node --test
   test/rewrite-doc-sections.ts`. `test/limit-registry.test.ts`: its equality test moved to the table's test (the
   section is now the laid-out list); in its place a test asserts one item per limit in the registry's order; its
   placement test is unchanged.

## Proof

- `node --test test/doc-sections.test.ts test/help.test.ts test/limit-registry.test.ts` (AC-1) with
  `test/spec/acceptance.test.ts test/platform/requirements.test.ts test/seat/alerts.test.ts`: exit 0, 187 tests, 187
  pass, 0 fail.
- `node --test test/structure.test.ts test/cli/ticket.test.ts test/templates.test.ts test/cli/init.test.ts
  test/registry.test.ts` (AC-2 among them), after the last change: exit 0, 352 tests, 352 pass.
- Earlier in the run, the files that the change could touch: `test/structure.test.ts test/templates.test.ts
  test/seat/alerts.test.ts test/cli/ticket.test.ts test/cli/init.test.ts test/registry.test.ts test/outcome.test.ts
  test/research/requests.test.ts test/job/record.test.ts test/project/limits.test.ts test/project/modules.test.ts
  test/integrations/github-doctor.test.ts test/runtime/hook-set.test.ts test/seat/egress.test.ts
  test/bin/limen-group-fixture.test.ts`: exit 0, 706 tests, 706 pass.
- `npx tsc --noEmit` (AC-3): exit 0.
- `npx biome check --error-on-warnings src seat test` (AC-4): exit 0 (461 files).
- `node adrian-rebuild/tools/check.mjs`: exit 0 (0 errors). `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- The implementer did not run the full gate (D-161 (a)). The main session's gate: `node adrian-rebuild/tools/gate.mjs
  --out node_modules/.rebuild-review/R-261.gate` → exit 0, tests 4633, pass 4633 (1578 s); the tools' tests 873, pass
  873 (27 s).
- Review: PASS in round 1, five notes, none blocking (`review.md`).

## The test that failed before the change

Written first, run before any change of `src/` (`node --test test/doc-sections.test.ts`), exit 1:

```text
  code: 'ERR_MODULE_NOT_FOUND',
  url: 'file:///…/limen/src/doc-sections.ts'
}
✖ test/doc-sections.test.ts
ℹ tests 1
ℹ pass 0
ℹ fail 1
```

Then with `src/` changed and the docs not yet (same command), exit 1, the two checks of the files failing for the
expected reason (no section in place) and the rest passing:

```text
✖ A-084: every generated section equals the text the code gives
✖ A-084: every generated section stands once in its file, under its heading
✔ T-10: no line of a generated section is wider than 100 characters
```

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-261.fails` → exit 0 at `34e4f823` with this ticket's tests: tests 21, pass 18, fail 3,
in three files. Two of them fail as whole files at load: `test/doc-sections.test.ts` (`ERR_MODULE_NOT_FOUND`:
`src/doc-sections.ts` does not exist at the start commit) and `test/spec/acceptance.test.ts` (`SyntaxError`: the start
commit's `src/spec/acceptance.ts` exports no `ACCEPTANCE_FORMS`), so this run shows nothing about their single tests,
and the implementer's run before the docs changed (above) is the proof that the staleness tests fail on a stale section
(D-276 (4)). One test fails on its own: "the limits section of docs/setup.md holds one item per limit of the registry, in
its order" (`test/limit-registry.test.ts`; the start commit's section is a table).

## Deviations from the ticket

1. **The table's shape**: `{ marker, file, heading, text(), unmarked? }` instead of `{ file, marker, text() }`:
   `heading` is what the placement test checks, and `unmarked` holds the text before and after the template's comment,
   which has no markers (Change 3).
2. **Prose that a section does not replace stays**, outside the markers, for R-262 and R-263 (Out of scope): a hand copy
   is replaced where it enumerates the constant, and the details beside it that are no constant stay as prose next to
   the section, unchanged in content. So: the exit-code table's long cells, which name the codes of each class, stay as
   a list keyed by class after the section ("each failure class covers"); the six bullets of `### Limits file` stay
   after the generated key list ("In detail:"); the `failed` row of `### Job states` keeps its details ("The kinds of
   the list below the table, in detail:"); the research module's sentence, the Engine note, `gh auth login`, the
   owner-file details and the egress hosts' reasons stay as sentences after their sections. Dropping them would have
   removed true facts the generated one-liners do not hold. The alert paragraph's enumeration is gone; its links to
   other sections and its example line (which named one of the owner's projects) went with it.
3. **Exit codes' meanings**: Change 2 names one-line descriptions only for failure kinds, alert events and limits-file
   keys; the exit-code section also prints one per class (`EXIT_CODE_MEANINGS`, T-02's words), since a list of bare
   numbers and names would say less than the help's last line. Likewise each requirement has an `about`.
4. **`src/` imports `seat/`** for the first time: `src/doc-sections.ts` reads `EVENTS` and the egress lists. Only the
   test and the rewrite import the module, so no command loads `seat/`, which the npm package's `files` does not ship.
5. **`MODULE_SUMMARIES`** moved the five module summaries out of `GROUPS` into `src/project/modules.ts`, since
   `quality` has no group and the section needs a summary of every module; `GROUPS` reads them, the help is unchanged.

## Open points

- `templates/registers/specs.md:10` (the specs register) still holds its own one-line copy of the grammar; item 8 names
  only the template's comment and `docs/jobs.md`, and the register is a role text under its token budget (T-09), so it
  was left.
- `test/help.test.ts`'s "A-084: both registry sections of docs/commands.md equal the text the registry generates"
  now duplicates the table's test for those two sections; it was kept, so no existing test was removed.
- Review note 1 (prose "in detail" beside the `failed` row and the exit codes, which repeats generated members) is
  R-262's (its `## Decisions`); note 4 (a form's meaning cut inside the fenced `acceptance` block and the template's
  comment) is R-081's (its `## Decisions`).
- Review note 2: `src/doc-sections.ts` imports `seat/`, which `package.json` → `files` does not ship; no command loads
  the module, the seat's release is a full clone, and R-081 makes the package private (D-282 (4)).
- Review note 3: each per-section staleness test asserts `{current, stale}` together, so it has two reasons to fail
  (T-29); comparing the fixture's text with `text()` alone would leave one.
- Review note 5: a rewrite run that stops at a missing marker has already written the earlier files; git shows them.
- Not measurable here: what a project's agent does with the new template comment, which a project gets only from a new
  `limen init` (Migration); no `## Measurement` metric covers it (unmeasured, no M-NN).
