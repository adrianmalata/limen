<!-- PL: Ticket R-261 (etap 9, pierwsza część podziału R-081 przez D-282 (5)): fakty, które są stałymi kodu (kody wyjścia
i klucze linii końcowej, kody odmów, rodzaje awarii, przełączniki modułów, pliki właściciela, wymagania, klucze pliku
limitów, hooki sesji, zdarzenia alertów, hosty egress, gramatyka `## Acceptance`), trafiają do dokumentacji w sekcjach
generowanych przez jeden moduł, z testem nieaktualności i testem szerokości do 100 znaków. Stan: napisany 18.12 przy
`6a45e200`, `ready (D-282)`, po R-258 i R-264–R-266. -->

# R-261 Code constants reach the docs in generated sections with staleness and width tests
Vision: V-1

## Problem

- A-084 (low, `fix`), Decision: "Documentation is rewritten from the code at the end of the rebuild (with
  `SECURITY.md`). Facts that are code constants (timeouts, hook list, failure kinds, module switches) are generated from
  code into marked sections; a test fails when a section is stale." Direction: "check doc facts that are code constants
  (timeouts, hook list) with a test."
- T-02 Check: "the code table is generated from the code into the docs (A-084)". T-10 Rule: "One registry of limits in
  code (value, place of enforcement, reason) is generated into the docs (A-084)"; "Every generated view … has lines of
  at most 100 characters"; Check: "a width test for every generated view". T-25: one module per concern.
- D-282 (5) (Adrian, 2026-12-18): R-081 splits into R-261 (generated sections, M), R-262, R-263 and R-081, "each
  `delegated` and `night`, … all three after R-258 and R-264–R-266". D-282 (2): the docs' reader is an agent, so "a
  reference with every fact checked against the code, the generated sections (the sheet's item 7)"; D-282 (4): the
  sheet's settled list holds. Its items for this part (`.night/sheets/Q-186.md`, version 5, untracked; in English):
  - item 7: "Generated sections: the exit codes with their classes and the final line's keys, the codes each command
    refuses with, the failure kinds, the module switches, the owner files, the requirements, the limits-file keys, the
    session hooks, the alert events and the egress hosts (inventory §4 1), in one module of sections with a staleness
    test (§4 2). Every generated section has lines of at most 100 characters, because T-10 asks for a width check of
    every generated view; a section whose table row would be longer (e.g. the exit codes) is a list, not a table, and
    the width test covers the two existing sections too."
  - item 8: "The `## Acceptance` grammar has one source, `src/spec/acceptance.ts`: the ticket template's comment (today
    a hand copy that `limen init` copies into projects) and the section in `docs/jobs.md` are generated from it, with
    a staleness test (z. 22; inventory §8 9)."
- The facts and their hand copies: `evidence/inventories/R-081.md` §1.4 (at `f3e37a0c`; lines may have moved), and
  §4 1, 2 and 7, which this ticket follows. At `fadc3153`: `EXIT_CODES` `src/outcome.ts:11`, `FINAL_LINE_KEYS` `:70`
  (hand copy `docs/commands.md:15-29`); `Entry.refuses` (`src/registry.ts`) with `SHARED_CODES` `src/operation.ts:29`;
  `FAILURE_KINDS` `src/job/record.ts:189` and `QUESTION_FAILURE_KINDS` `src/research/requests.ts:95`; `MODULES`
  `src/project/modules.ts:20` with the summaries in `src/registry.ts` `GROUPS`; the limits file's keys, `LIMITS` in
  `src/project/limits.ts`; the owner files, `src/project/owner-files.ts:9-21`; `REQUIREMENTS`
  `src/platform/requirements.ts:231` (`NODE_MAJOR` `:25`, `HERDR` `:27`; Pi and the bridge in
  `src/platform/engine-install.ts`); `hookSet` `src/runtime/hook-set.ts:42`; `EVENTS` `seat/alerts.ts:216`;
  `EGRESS_HOSTS` `seat/egress.ts:43`, `EGRESS_HOST_PATTERNS` `:65`; the grammar in the header of
  `src/spec/acceptance.ts`, copied by hand into the comment of `templates/spec/features/_template/ticket.md:23`.
- Generated today: the command lists (`docsSections()`, `src/help.ts:163`; markers `registry:public` and
  `registry:internal` in `docs/commands.md`; `test/help.test.ts`) and the limits (`limitTable()`,
  `src/limit-registry.ts:1324`; markers `limits` in `docs/setup.md:91-208`; `test/limit-registry.test.ts:23`). The
  limits table has rows over 100 characters (e.g. `docs/setup.md:152`).

## Change

1. **One module of doc sections**, `src/doc-sections.ts` (created): a table `{ file, marker, text() }` of every
   generated section, the two of today among them (it imports `docsSections()` and `limitTable()`), with markers
   `<!-- <name>:begin -->` / `<!-- <name>:end -->` as today (inventory §4 2).
2. **The new sections** (inventory §4 1, item 7): the exit codes with their classes and the final line's keys, and the
   codes each command refuses with, in `docs/commands.md` (the first replaces the hand-written table); the failure
   kinds, the research's two included, in `docs/jobs.md` → Job states; the module switches with their summaries, the
   owner files, the requirements and the limits file's keys in `docs/setup.md`; the hooks per session in
   `docs/setup.md` → Hooks; the alert events and the egress hosts in `docs/seat/README.md`; the `## Acceptance`
   grammar in `docs/jobs.md` (item 8). A failure kind, an alert event and a limits-file key get a one-line
   description beside its constant, in its own module, which the section prints (inventory §4 1). Each section
   replaces the hand copy where it stands; the other hand copies of §1.4 are the files of R-262, R-263 and R-081.
3. **The template's comment** under `## Acceptance` of `templates/spec/features/_template/ticket.md` is generated
   from `src/spec/acceptance.ts` and checked by the staleness test, with no markers in the template, since `limen
   ticket check` refuses every other line of that section; the template's other sentences are R-081's.
4. **Width**: every line of every generated section, the two of today included, is at most 100 characters; a section
   whose table row would be longer is a list (item 7), so `limitTable()` and, if needed, `docsSections()` change
   their form; their tests keep their placement checks.
5. **One copy of a value** (inventory §4 7): `docs/jobs.md:222-228` links to the generated limits section instead of
   copying its four values.
6. **Tests**: `test/doc-sections.test.ts` (created) iterates the table: each file's section equals its `text()`, and
   every line of it is at most 100 characters; a constant changed in a fixture makes its section stale. A rewrite file
   `test/rewrite-doc-sections.ts` (created), run as `node --test test/rewrite-doc-sections.ts` as
   `test/rewrite-references.ts` is, writes every section from the code (no new allow-list entry, D-036).

## Out of scope

- The prose of the docs outside the marked sections: R-262 (`docs/commands.md`, `jobs.md`, `groups.md`,
  `picture.md`, `herdr-status.md`), R-263 (`docs/setup.md`, `docs/seat/`, `docs/remote.md`), R-081 (`README.md`,
  `CONTRIBUTING.md`, `SECURITY.md`, the template's other sentences, `package.json`).
- Status headings and record fields (inventory §4 1: not generated).
- The help text and the refusal texts (R-065, R-085; D-104).

## Acceptance

- AC-1: `node --test test/doc-sections.test.ts test/help.test.ts test/limit-registry.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src seat test` → exit 0.
- AC-5 (judgment): every fact of item 7 and item 8 stands in one generated section under its heading; each new
  section's staleness test fails at the start commit; no generated line is over 100 characters; each description
  beside a constant is one true line; the hand copies the sections replace are gone.

## Migration

None: no on-disk format, command or hook changes. A project gets the new template comment only from a new `limen
init`, which never overwrites an existing copy (inventory §5).

## Risk

- A section that moves text between headings can break a link another doc file holds; R-262's link check covers the
  docs once it lands.

## Rollback

`git revert $(git log --format=%H --grep='^R-261:' adrian-rebuild --)`.

## Decisions
