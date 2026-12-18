<!-- PL: Ticket R-085 (etap 9, pair z arkuszem wariantów D-054 (3), odpowiedzi w D-279): tabela starych nazw poleceń
znika, pomoc dostaje ostateczne podsumowania (seat sweep, migrate, github connect), linie narzędzi seata mieszczą się w
100 znakach, a odmowy CHECKOUT_BEHIND i RUN_NOT_PASSED nazywają właściwy krok; `limen migrate` raportuje stare nazwy w
plikach projektu; na końcu skan T-18 i test słownika, po zmianie nazw w R-260 (D-280); wartości fikstur testów z
plant dostają słowo T-18 (Decyzja 2). Stan: napisany 17.12, sprawdzony ponownie w nocy przy `f3e37a0c`, `active`. -->

# R-085 The table of old command names leaves; the final help
Vision: V-7

## Problem

- R-085's row: "The table of old command names leaves; the final help" (T-18, T-19, D-146). T-18 Migration: "an old name
  exits with code 2 (T-02) and names the new one in `next`; a ticket in the last stage of the plan removes the table of
  old names". D-104: "R-065 and R-085 write the final texts and help". `## Stages` → Stage 9 (what changes): "old
  command names are unknown commands (exit code 2, with no pointer)".
- Adrian's answers (D-279 (1), Q-184 (a)) and the sheet's settled items, recorded in `## Decisions` 1 below.
- Notes of `## Tickets` it takes, quoted in part:
  - (D-107; R-101 OP 5) "the `limen seat sweep` help summary … omits the daily close of leftover tabs."
  - (R-131 note 6) "R-131's `github connect` summary ("bind this project's GitHub origin to its registered
    coordinator") is slightly off, since the binding records the account and the registration the coordinator."
  - (R-164 OP 4) "`migrate`'s summary … does not name the board …; the help's golden test (`test/help.test.ts`) and the
    generated part of `docs/commands.md` repeat it."
  - (R-073) "the comments reflowed by R-073 in `hook/statusline.ts` and `src/runtime/pi-api.ts` have ragged line breaks".
  - (R-172 OP 5; R-173 OP 1 and 4; R-187 OP 4 (b); R-188 OP 3) the seat tool lines past 100 characters
    (`seat/egress.ts`'s install line, its `next:` line, uninstall's summary line, "no limen-egress-resolver.service was
    in place …", "removed …"; `seat/egress-proxy.ts`'s start line), which the T-10 test leaves aside (`asAtHead`,
    `test/seat/egress.test.ts`); "`CHECKOUT_BEHIND` (`checkoutNotFollowed`, `src/project/main-move.ts`) says "main of
    <root> moved from …" also when land's target is another checked-out branch; R-085 names the target"; land's refusal
    of a run `not run` (`runRefusal`, `src/job/land-conditions.ts`) gives `limen continue <id> "instruction"`, "which
    cannot help when the run's reason is a refused command (a `Check` or `gateCommand` that names the account's home,
    R-188) or a project with no `gateCommand`; R-085 makes that refusal name the step its reason gives".
- Checked again at `f3e37a0c` (after R-259, R-082 and R-260): R-260 `outcome.md` → "Old words left in the code" lists
  the old-word constants of data an older Limen wrote (`OLDER_GITHUB_MARKER`, `OLDER_PROJECT_KIND`, `CUT_ROUTE`, the
  `keeper` entry of `ROLE_COPIES`, `OLDER_RUN_FIELDS`, `OLDER_COORDINATOR_ROLE`, `OLDER_GROUP_REGISTRATIONS`), and its
  Open point 2 notes that `planTicketClose` and `planTicketMigration` hold "plant" to a case-blind match. R-259
  `outcome.md` → "What keeps the word in `test/`", item 4, lists the fixture values of `test/` that still say plant
  (the demo ticket's text and the texts that compare it, the reviewer fixtures, the README text `plant\n`, the older
  board of `test/cli/migrate.test.ts`, a synthetic test name of `test/registry.test.ts`, the folder prefixes
  `limen-plant-` and `limen-plant-write-`), and item 2 the place ids `plant.*` of `test/spec/`. "bell" stands once, in
  a comment of `test/seat/alerts.test.ts:851`. `git grep -c -i -E 'plant|pulse|cabinet|doorbell|keeper' -- src hook
  seat bin templates test` → 35 files, `src/old-names.ts` and `test/old-names.test.ts` among them.
- The code at `a1d69592`: `src/old-names.ts` (the table, `removedCommand`, `removedFlag`, `removedRefusal`), read by
  `src/parser.ts`; `REMOVED` in `SHARED_CODES` (`src/operation.ts`) and in `docs/commands.md` (the `next` bullet lists
  each removed name); `test/old-names.test.ts`. `limen jobs` ends `{"class":"usage","code":"REMOVED","next":"limen status
  --all"}`; an unknown command ends `UNKNOWN_COMMAND` with next `limen --help`, an unknown flag `BAD_ARGUMENT` with next
  `limen <cmd> --help`.

## Change

1. **The table goes.** `src/old-names.ts`, its use in the parser, `REMOVED` (code, `SHARED_CODES`, docs) and
   `test/old-names.test.ts` go; a removed command then ends `UNKNOWN_COMMAND` and a removed flag `BAD_ARGUMENT`, both
   exit 2, which tests of three former names (`limen jobs`, `limen spawn --role worker`, `limen land --yes`) show; they
   fail at the start commit.
2. **Migration report.** `limen migrate` (and `--dry-run`) lists each removed command or flag that the project's own
   tracked text names (`CLAUDE.md`, `AGENTS.md`, `.agents/limen/**`, `docs/`, `spec/` but tickets' history), one line
   per file and line with the current command, and changes nothing there; a fixture test shows it. The list of removed
   names this step reads is its own, held where the migration lives, so no parser reads it.
3. **The final help** (`## Decisions` 1): the summaries of `seat sweep`, `migrate` and `github connect` in
   `src/registry.ts`, the golden test `test/help.test.ts` and the generated part of `docs/commands.md`.
4. **The seat tools' lines** named above fit 100 characters: the install line counts names and patterns as the start
   line does, the list of removed paths goes one per line; `asAtHead` leaves `test/seat/egress.test.ts`, whose T-10 test
   then covers every line of the two tools.
5. **Two refusals.** `CHECKOUT_BEHIND` names the target branch it moved, not always `main`; `RUN_NOT_PASSED` for a run
   `not run` names the step its reason gives (the ticket's `Check` changed and committed, or the owner's `gateCommand`
   set through the owner channel) instead of `limen continue`, each with a test that fails before.
6. **T-18's scan**, after R-260 renamed the words (D-280): a test in `test/structure.test.ts` rejects plant, pulse,
   cabinet, doorbell, bell and keeper as words of identifiers, strings and comments in `src/`, `hook/`, `seat/`, `bin/`,
   `templates/` and `test/`, and in the generated `limen --help`, but on a list of old-word constants, each with its
   reason (those R-260's `outcome.md` lists, and Change 2's list of removed names); its fixture test fails before the
   change. A test reads the glossary (`templates/registers/glossary.md`) for seat, land and wake. The scan splits
   identifiers into words (camelCase and `_`), so `planTicketMigration` is no hit; the fixture values of `test/` that
   still say plant are handled as `## Decisions` 2 says.
7. The comments of `hook/statusline.ts` and `src/runtime/pi-api.ts` that R-073 reflowed break evenly; `PiFooter*` and
   `footer statusline` keep Pi's word.

## Out of scope

- T-18's words in identifiers and text, and the data an older Limen wrote: R-260 (D-280), done before this ticket.
- Every other help line (T-19's words stand) and `docs/` beyond the generated part and the `REMOVED` bullet (R-081).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/help.test.ts test/registry.test.ts test/cli/migrate.test.ts test/seat/egress.test.ts test/seat/egress-proxy.test.ts test/cli/land.test.ts` → exit 0.
- AC-2: `git grep -n -w REMOVED -- src docs/commands.md` → exit 1 (no match).
- AC-3: `git grep -n -F 'asAtHead' -- test/seat/egress.test.ts` → exit 1 (no match).
- AC-4: `node bin/limen jobs` → exit 2.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src hook seat test` → exit 0.
- AC-7 (judgment): the help lines are D-279's words; each refusal of Change 5 names a step that ends it; the migration
  report names no false positive in its fixture (a word that is no command).

## Migration

Change 2: `limen migrate` reports where a project's own text names a removed command or flag, with the current one,
and writes nothing; its fixture test is the migration's test. No on-disk format changes.

## Risk

- A coordinator or script that still types an old name gets `UNKNOWN_COMMAND` with `limen --help` and no pointer to
  the new name; the coordinator's manual and the help are generated from the registry and name none (T-19).

## Rollback

`git revert $(git log --format=%H --grep='^R-085:' adrian-rebuild --)`.

## Decisions

- 2026-12-17 Decision 1 (Adrian, about 18:00: "zgodnie z rekomendacjami", to Q-184, D-279 (1); the sheet
  `.night/sheets/Q-184.md` version 2): option (a). `limen seat sweep`: "end dead jobs, resume quota jobs; prune, retire,
  close old tabs daily; --install: every minute"; `limen migrate`: "move older job records, tickets and the board to
  the current formats; --dry-run writes nothing". With the sheet's settled items, listed in the same message:
  `limen github connect`: "let @limen mentions on this project's GitHub origin reach its registered coordinator"
  (T-19's usage criterion); the table of old names removed (T-18); the seat tools' lines within 100 characters;
  `CHECKOUT_BEHIND` naming the target branch and `RUN_NOT_PASSED` for a run `not run` naming its reason's step;
  `PiFooter*` kept; T-18's scan and the glossary test. The sheet's items on T-18's words and the data an older Limen
  wrote went to R-260 by D-280.
- 2026-12-18 Decision 2 (settled by the night run of D-279 (run 2) under D-183 and D-054 (2) (b), a test-data choice
  inside Change 6; Adrian's to overturn): a value of `test/` that is the tests' own example (the demo ticket's text,
  the reviewer fixtures, the README text, the synthetic test name, the place ids `plant.*`, the folder prefixes, the
  comment that says bell) is renamed to T-18's word together with every text that compares it, so the scan's list
  holds only data an older Limen wrote; a value that stands for such data (the older board of
  `test/cli/migrate.test.ts`, the fixtures of R-260's older-data tests) stays and is read through, or listed beside,
  the named constant of that data with its reason. A renamed folder prefix keeps its length (`limen-plant-` is 12
  characters), since a test output that wraps on a temporary path, as A-066's does (R-202 open point 4), would move.
- 2026-12-18 Decision 3 (settled by `limen-rebuild-127` under D-183 and D-186, as R-253 Decision 1 was; Adrian's to
  overturn): the main session's gate (`node_modules/.rebuild-review/R-085.gate`, exit 2) stopped at `tsc`:
  `src/registry.ts(1399,23): error TS2322: Type 'boolean' is not assignable to type 'true'`, in the `github ensure` entry
  that the resumed implementer put back as at HEAD (its `ENSURE_ROOT` revert) after this ticket changed the parser's
  types. The ticket causes it, so a fresh implementer fixes it in the smallest form that keeps the entry's behaviour, then
  runs `npx tsc --noEmit` last; the gate runs again on its tree. `fails-before.mjs` ran on the same tests
  (`node_modules/.rebuild-review/R-085.fails`, exit 0, 29 test files fail at HEAD).
