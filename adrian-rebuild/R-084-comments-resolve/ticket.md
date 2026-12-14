<!-- PL: Ticket R-084 (etap 9): komentarze w kodzie mówią „dlaczego” i każdy identyfikator w nich się rozwiązuje
(T-30), a produkt nie nazywa osób (T-21). Dochodzi skan komentarzy w `test/structure.test.ts` (identyfikatory A-, T-,
R-, D- w swoich indeksach, brak ciągów szesnastkowych poza komentarzami `regression:` w testach, brak znaczników
długu), skan nazwisk w kodzie i tekstach pakietu oraz jedna reguła rozwiązywania identyfikatorów dla wszystkich
skanów; do tego poprawki komentarzy z notatek planu. Stan: napisany 14.12 przy `d94b33dc`, do pracy delegowanej. -->

# R-084 Comments resolve and name no person
Vision: V-1

## Problem

- T-30 (`taste.md`), Rule: "A comment says why in a full sentence, as the author writes them, and every identifier in
  it must resolve. (1) A comment is the local reason in one or two sentences and a pointer to the source; it does not
  copy the content of a decision (A-085). (2) Identifiers resolve in index files of the same tree: A-NNN in
  `audit.md`, T-NN in `taste.md`, R-NNN and D-NNN in `plan.md`; the list of indexes is one and belongs to the scan
  (…). (3) No commit SHAs in code comments; the exception is `// regression: <sha>` in tests (T-29). (4) No debt
  markers (the T-17 list and TODO, FIXME, pending) and no names of people (T-21)." Check: "a comment scan in `src/`,
  `hook/` and `test/`: every A-, T-, R- or D- identifier exists in its index (an error with `file:line`); no hex
  strings of 7–40 characters outside regression comments in tests; no debt markers or names from the lists of T-17
  and T-21; a reviewer question: "does the comment say why, not what?"."
- T-21, Rule: "The product names a role, never a person"; Check: "a scan of `src/`, `hook/`, `templates/` and `docs/`
  finds no person's name (list in `tools/`) outside `LICENSE` and an explicit list of attribution exceptions".
- Notes of `plan.md` → `## Tickets` that name R-084 (verbatim in the plan, lines 5264, 5552, 5600, 5831, 5863 and
  5865 at `d94b33dc`):
  - N1 (R-040 OP 4): "`test/hook/communication.test.ts` line 514 at a0.4.0 calls the specs register "the text every
    role's message holds", though only the coordinator and the keeper get it (T-30)."
  - N2 (R-065 OP 4; R-155 OP 5; R-159 OP 8; R-164 OP 5): "the comment on `flagTerm` (`src/parser.ts`, at `1bceeba4`)
    gives `--lane planned|active` as its example of a flag with choices, a flag `ticket new` lost in R-065; R-084 takes
    one that exists, such as `limen ask`'s `--kind decision|request`. The header comments of `src/spec/ticket-check.ts`
    and `src/spec/ticket-rules.ts` (twelve and fifteen lines) list the commands that run T-22's rules and those that do
    not, past T-30 (1)'s "the local reason in one or two sentences and a pointer to the source"; R-084 cuts each to its
    reason and a pointer (R-155 Decisions 1, 5 and 6). The comments above `parentRuns` and `recoverRun`
    (`src/job/criteria-runs.ts`) and `dueEnd` (`src/job/finalize.ts`) cite "review round 1 note N" with no ticket ID,
    so they do not resolve where they stand (T-30 (2)); R-084 makes each name R-159. The comment above `COMMANDS`
    (`src/project/coverage-rule.ts`) gives for `limen migrate` only the tickets step's commit, while the `migrate` entry
    also covers the board step's own commit (R-164), which changes the board alone; R-084 names both steps."
  - N3: "two comments of R-067 are not wrapped as the code around them: `src/spec/board.ts` line 7 (169 columns) and
    the header of `src/job/spawning.ts` (lines 10-11, a short line after "reading again")."
  - N4 (gate 5.8): "the header of `src/runtime/coordinator-session.ts` breaks a sentence at line 10, which holds only
    "// the coordinator's" before line 11's "route of the project's published routes file" (…); R-084 rewraps it. The
    doc comment of `markerLines` (`src/job/migration.ts:1031–1037`) says a record left without a marker stays in
    `.limen/jobs/`, "where `limen status` lists it", though only `limen status --all` gives a row per job (…); R-084
    names `limen status --all`. The comment in `resolveJob` (`src/job/reference.ts:63–65`) names stop, steer, continue
    and watch as the control commands with no state condition and leaves out abandon, which resolves with `control`
    too (`src/job/abandoning.ts` line 72) and refuses a member of an open group by its record (`JOB_IN_GROUP`, `:136`)
    (…); R-084 names abandon's condition. The doc comment of `groupHeader` (`src/project/project-wake.ts:407–422`) and
    the module's head comment (`:1–34`) restate R-206's Decisions 6, 7 and 10–12 case by case (…); R-084 cuts each to
    its local reason and a pointer (T-30 (1), A-085), as its note of gate 5.6 does for the headers of
    `src/spec/ticket-check.ts` and `src/spec/ticket-rules.ts`."
  - N5 (R-224): "the header comment of `test/cli/show.test.ts` holds a line of 188 characters since R-224, past the 120
    columns that Biome does not check for comments; R-084 rewraps it."
  - N6 (R-083): "since R-083 two rules resolve identifiers in `test/`: `resolvesIn` of `test/structure.test.ts` (…) and
    `resolves` of `test/templates.test.ts` (…). R-084's comment scan of T-30 resolves the same identifiers, so it holds
    the one rule and both scans read it (T-25 (2); T-30 (2): "the list of indexes is one and belongs to the scan")."
- D-270 (2) (a): one opening line binds every test file a ticket writes (T-29 (5)).

Facts at `d94b33dc`:
1. No comment scan exists in `test/`; `test/templates.test.ts` (`resolves`, lines 162-176) checks only the package
   texts' source comments, and `test/structure.test.ts` (`resolvesIn`, R-083) only test names.
2. Every A-, D-, R- and T- identifier in `src/`, `hook/`, `seat/`, `bin/` and `test/` exists in its index today (a
   count of 11,319 matches by `git grep -o -E '\b[ADRT]-[0-9]{2,3}\b'`, none missing), so the identifier part of the
   scan passes once written; the other parts find sites.
3. Debt words in comments: no `TODO`, `FIXME`, `XXX`, `HACK`, `backlog` or `tbd`; "later" (147 lines), "pending" (114)
   and "deferred" (7) appear as ordinary English (a later entry, an entry pending then, Pi deferred the send). The
   seven "split pending" sites are `biome-ignore` reasons, which R-240's scan (T-27 (1)) owns.
4. Hex strings of 7–40 characters with a digit and a letter `a`–`f` in comments outside `regression:` lines: 47 lines,
   most of them fixture values (`0123abc` 34 times, `0123abd`, `0123abcd`, `1a2b3c4d`, `a1b2c3d4`, `0badc0de`), a few
   commit SHAs (`9f247a5`, `967ab4b`).
5. Names of people (`Adam`, `Gospodarczyk`, `overment`, `Adrian`, `Malata`, as words, any case): none in `src/`,
   `hook/` and `templates/`; in `seat/deploy.ts` the branch name `adrian-rebuild` (lines 2, 26, 121), the branch the
   seat deploys; in `docs/` the author's account and project (`docs/remote.md`), which R-081 rewrites from the code.
6. Each note's site holds at `d94b33dc`: `src/parser.ts:173` (`--lane planned|active`); the header comments of
   `src/spec/ticket-check.ts` (16 lines) and `src/spec/ticket-rules.ts` (21); `src/job/criteria-runs.ts:128`, `:575`
   and `src/job/finalize.ts:224` ("review round 1 note N"); `src/project/coverage-rule.ts` (`COMMANDS`, `migrate`);
   `src/spec/board.ts:7` (169 columns); `src/job/spawning.ts:10-11`; `src/runtime/coordinator-session.ts:10`;
   `src/job/migration.ts:1035`; `src/job/reference.ts:64-65`; `src/project/project-wake.ts` (head comment 34 lines,
   `groupHeader`); the "every role's message" comment of `test/hook/communication.test.ts` (line 891 today);
   `test/cli/show.test.ts:8` (188 columns).

## Change

1. Tests first, in `test/structure.test.ts`, each failing at `d94b33dc`:
   - (a) "T-30: every comment in src/, hook/, seat/, bin/ and test/ resolves its identifiers, cites no commit and marks
     no debt": over the comments of every tracked `.ts` and `.mjs` file there (`knownFiles`; the TypeScript scanner's
     comment ranges, so a string is no comment): an A-NNN, T-NN, R-NNN or D-NNN resolves in its index; a hex string of
     7–40 characters holding a digit and a letter `a`–`f` stands only in a `// regression: <sha>` comment of `test/`; a
     debt marker (`TODO`, `FIXME`, `XXX`, `HACK`, `backlog`, `tbd`, as words in any case) stands nowhere; a
     `biome-ignore` comment is skipped, since its reason is T-27 (1)'s scan. Each failure names `file:line` and the part
     broken. Fixtures of the scan's own cases (a string, a regression comment, a `biome-ignore`) in one test beside it.
   - (b) "T-21: no person's name in src/, hook/, seat/, bin/ and templates/, except the listed ones": the names of fact
     5 as words in any case, over whole files (code, strings and comments); `ATTRIBUTION` lists `seat/deploy.ts` with
     the branch name `adrian-rebuild` and its reason (the branch the seat deploys, named by the rebuild).
2. One rule resolves identifiers for every scan (N6, T-25 (2)): a module of `test/` named after that responsibility
   holds the indexes (`audit.md`, `taste.md`, `plan.md`) and resolves A-NNN, G1.N, T-NN, AU-NNN, R-NNN (a row of the
   plan's ticket table) and D-NNN; `resolves` of `test/templates.test.ts`, `resolvesIn` of `test/structure.test.ts` and
   the scan of 1 (a) read it, each counting the kinds it names.
3. The sites the scans find: a fixture value in a comment is written without its hex (the comment names the constant or
   says "a short sha"), and a commit SHA in a comment gives way to the ticket or finding it fixed.
4. The notes' sites (fact 6): N1 says the specs register reaches the coordinator; N2 `flagTerm`'s example is `--kind
   decision|request`, the two headers keep their reason and a pointer (R-155), the three comments name R-159, and the
   `COMMANDS` comment names both steps of `migrate`; N3, N4's first part and N5 rewrapped within 120 columns; N4
   `markerLines` names `limen status --all`, `resolveJob`'s comment names abandon's condition (a member of an open group
   refused by its record), and `groupHeader`'s doc comment and the module's head comment keep their local reason and a
   pointer to R-206.
5. One opening line (D-270 (2) (a)) in every test file this ticket writes: `test/structure.test.ts` already has it;
   `test/templates.test.ts`, `test/hook/communication.test.ts`, `test/cli/show.test.ts` and each test file a site of 3
   changes.

## Out of scope

- `docs/`: R-081 writes the docs from the code, and T-21's scan of `docs/` is its criterion (D-025).
- Comment lines past 120 columns other than the notes' (no source asks for a width scan of comments).
- `biome-ignore` reasons (R-240, R-082) and test names (R-083's identifier scan, R-248).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/templates.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts test/cli/show.test.ts` → exit 0.
- AC-3: `git grep -q -e '--lane' -- src/parser.ts` → exit 1.
- AC-4: `git grep -q -E '[(]review round 1 note' -- src/job/criteria-runs.ts src/job/finalize.ts` → exit 1.
- AC-5: `git grep -q -E 'where .limen status. lists it' -- src/job/migration.ts` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src test hook seat bin` → exit 0.
- AC-8 (judgment): each comment the notes name says its local reason in one or two sentences and a pointer to its source
  (T-30 (1)), and each rewrapped line is within 120 columns.

## Migration

None: comments and tests only.

## Risk

- A comment rewritten to drop a fixture's hex could lose what it pointed at; the comment names the constant instead.

## Rollback

`git revert $(git log --format=%H --grep='^R-084:' adrian-rebuild)`.

## Decisions

1. 2026-12-14 (settled by `limen-rebuild-116` under D-183): the comment scan covers `seat/` and `bin/` beside T-30's
   `src/`, `hook/` and `test/`, as the other code scans do (`JSON_PARSE`, D-270 (3)); T-21's names scan covers them
   too, and its list of names stands in the scan, since a product test reads no rebuild tool.
2. 2026-12-14 (settled under D-183): T-30 (4)'s debt markers are the words that mark code unfinished; "later",
   "pending" and "deferred" in their ordinary sense (fact 3) are none, and the `biome-ignore` reasons are R-240's.
3. 2026-12-14 (review round 1, finding 1, blocking): the comment of `test/templates.test.ts` that names the kinds of ID
   (line 153 of round 1) names no person: a taste rule is "a rule of `taste.md` (T-NN)".
4. 2026-12-14 (review round 1, finding 2; T-30's Check, "no debt markers or names from the lists of T-17 and T-21"):
   the comment scan of Change 1 (a) also refuses the names of T-21's list in the comments of `src/`, `hook/`,
   `seat/`, `bin/` and `test/`, and the names scan of Change 1 (b) and it read one list of names and one list of
   exceptions. `ATTRIBUTION` lists tokens, each with its reason, not files: `adrian-rebuild` (the rebuild's folder and
   branch, which T-30 (1)'s pointers and `seat/deploy.ts` name) and `needs-adam`, `needs-adam-on` (the old ticket keys
   that the migration of T-21 (2) reads and its tests write); a name is refused unless it stands inside one of them.
   The scan's own fixture test gains a name in a test comment (refused) and each token (passed).
5. 2026-12-14 (review round 1, finding 3; settled by `limen-rebuild-116` under D-183): fact 5 missed the
   `adrian-rebuild/` pointers of five `src/` comments and the old keys of `src/spec/ticket-migration.ts`, so the names
   scan of Change 1 (b) passes at `d94b33dc`, where the code names no person outside the tokens of Decision 4; its
   proof is its fixture test, and the comment scan, which now also reads names, fails at `d94b33dc` (the comment of
   `test/templates.test.ts` named a person there too, line 159).
