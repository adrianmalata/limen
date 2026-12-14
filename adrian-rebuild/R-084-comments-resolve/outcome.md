<!-- PL: Wynik R-084 (14.12): w `test/structure.test.ts` doszły skan
komentarzy T-30 (identyfikatory A-, T-, R-, D- w swoich indeksach, brak ciągów szesnastkowych poza `// regression:` w
`test/`, brak znaczników długu i nazwisk) oraz skan nazwisk T-21 nad `src/`, `hook/`, `seat/`, `bin/` i
`templates/`; oba czytają jedną listę nazwisk i jedną listę trzech tokenów-wyjątków z powodami (Decyzja 4). Nowy moduł
`test/identifiers.ts` trzyma jedną regułę rozwiązywania identyfikatorów dla trzech skanów; miejsca z ciągami
szesnastkowymi, komentarz `test/templates.test.ts` z nazwiskiem (Decyzja 3) i komentarze z notatek planu są poprawione.
Bramka sesji głównej 4205/4205, recenzja FAIL w rundzie 1, PASS w rundzie 2. Stan: zamknięty. -->

# R-084 outcome

## What was done

1. **The scans** (Change 1, `test/structure.test.ts`, written first; four tests at the end of the file).
   - **One list of names and one list of exceptions** (Decision 4), which both scans read:
     - `PEOPLE` holds the names of fact 5, matched as words in any case. The list stands in the scan, not in a tool
       (Decision 1);
     - `ATTRIBUTION` holds three tokens, each with its reason: `adrian-rebuild` (the rebuild's folder and branch,
       which the pointers of T-30 (1) and `seat/deploy.ts` name), and `needs-adam` and `needs-adam-on` (the old
       ticket keys that the migration of T-21 (2) reads and its tests write);
     - `namesIn(line)` gives each name of a line, except a name that stands inside a token. It blanks each token's
       text before it matches the names.
   - (a) `commentsOf(path, text)` parses the file with TypeScript. It takes the leading and trailing comment ranges of
     every node and token, from `getChildren`, so the text of a string, a template or a regular expression is not a
     comment. It does not enter doc-comment tags, because a doc comment is already the leading comment of the token
     after it.
   - `commentFaults(path, text, indexes)` checks each comment line except a `biome-ignore` comment, and gives
     `<path>:<line>: <part> <text>` for:
     - `identifier X resolves in no index`: an A-NNN, T-NN, R-NNN or D-NNN that does not resolve;
     - `hex X stands outside a regression comment of test/`: a hex string of 7 to 40 characters with a digit and a
       letter `a`-`f`, unless the comment is exactly `// regression: <sha>` in `test/`;
     - `debt marker X`: TODO, FIXME, XXX, HACK, backlog or tbd, as a word in any case (Decision 2);
     - `person's name X`: a name of `PEOPLE` outside a token of `ATTRIBUTION` (Decision 4).
   - "T-30: every comment in src/, hook/, seat/, bin/ and test/ resolves its identifiers, cites no commit, marks no
     debt and names no person" runs the scan over every `.ts` and `.mjs` file that `knownFiles` gives in those
     folders (Decision 1; its name, Deviation 5). The fixture test beside it covers both sides:
     - found: an ID that does not resolve, a hex string in a doc comment, a trailing comment, a comment before a
       closing brace, a regression comment in `src/`, and a name in a test comment, on the same line as the token
       `adrian-rebuild`;
     - skipped: a string (which also holds a name), a regular expression with `\/\/`, a template with `//` after a
       `${}`, a regression comment in `test/`, a `biome-ignore` reason, and a comment with each token.
   - (b) `personNames(path, text)` gives the names of `namesIn` in whole files: code, strings and comments. "T-21: no
     person's name in src/, hook/, seat/, bin/ and templates/, except the listed ones" asserts `{ found: [], unused:
     [] }`; `unused` is a token that no file of the names scan holds any longer. A fixture test covers:
     - found: a name in a comment, in a string, in `@OVERMENT/limen`, on the same line as a token, and in
       `adrian-main`, which is no token;
     - skipped: each token, and the longer words `adamant` and `malatas`.
2. **One rule resolves identifiers** (Change 2, N6). The new module `test/identifiers.ts` holds the rule:
   - `readIndexes(repo)` reads `audit.md`, `taste.md` and `plan.md`;
   - `KINDS` maps each kind to its form and to how it resolves: A-NNN, G1.N, T-NN, AU-NNN, D-NNN, and R-NNN (a row of
     the plan's ticket table);
   - `identifierPattern(kinds)` and `resolves(indexes, id, kinds)` take the kinds that the calling scan names.

   The three scans read it, each with its own kinds:
   - `identifiersOf` (the test-name scan, `NAME_KINDS`: T, A, D, R) replaces `resolvesIn` and `REFERENCE`;
   - `test/templates.test.ts` replaces its own `resolves` and its index constants. `SOURCE_KINDS` (A, G1, T, AU, D)
     resolves a source entry, and `["R"]` resolves the ticket of a `removed by R-NNN (<ID>)` entry, as before. The
     comment on `SOURCE_KINDS` names a rule of `taste.md` (T-NN) and no person (Decision 3);
   - the comment scan of 1 (a) uses `COMMENT_KINDS` (A, T, R, D).
3. **The sites the scans find** (Change 3). The comment scan found eight, all in `test/` (see Failing before the
   change): the comment on `SOURCE_KINDS` of item 2, and seven hex strings:
   - Fixture values:
     - `test/cli/migrate.test.ts` (`SHARED_WITH_UNMIGRATED`) now names "a done job" and "the folder of an orphan";
     - `test/cli/old-names.test.ts` (`NEXTS`) now says "a job's token";
     - `test/cli/sweep.test.ts` (`lostRun`) names the constant `LOST_RUNNER`;
     - `test/runtime/pruning.test.ts` (`recordedStaleFolder`) now says "a finished job"; the function returns the
       job's id.
   - Commit SHAs:
     - `test/config.test.ts` said "held at 9f247a5". That commit fixed nothing: it is the commit at which R-015's
       ticket was written. The comment now says "held when that ticket was written";
     - in `test/s3-finish-wake.test.ts`, 967ab4b and 7e43d23 are the author's fixes, which fixed no rebuild ticket or
       finding. Each sentence now says what an older Limen did, followed by a `// regression: <sha>` line (Deviation
       2).
4. **The notes' sites** (Change 4, fact 6):
   - N1: `test/hook/communication.test.ts`. The A-039 comment says the specs register is "as the coordinator's message
     does". `holdsSpecs` (`src/runtime/context-message.ts`) gives it only to the coordinator.
   - N2:
     - `flagTerm`'s examples are `--dry-run`, `--onto <branch>` and `--kind decision|request` (see Deviation 3 on
       `--yes`);
     - the header of `src/spec/ticket-check.ts` (16 lines) and the header of `src/spec/ticket-rules.ts` (15 lines) are
       each cut to two sentences with their reason and a pointer to R-155 Decisions 1, 5 and 6. The details stay in
       the doc comments of `checkTicketText`, `keptEstimate` and `checkMapSources` and in the constants;
     - `parentRuns` and `recoverRun` (`src/job/criteria-runs.ts`) and `dueEnd` (`src/job/finalize.ts`) cite "R-159
       review round 1 note 7/3/5";
     - the `COMMANDS` comment (`src/project/coverage-rule.ts`) names the tickets step of `migrate` and its board step,
       which writes the generated board alone (R-164). The paragraph is reflowed.
   - N3:
     - `src/spec/board.ts`: the head comment is reflowed, so line 7 (169 columns) is gone;
     - `src/job/spawning.ts`: the head comment is reflowed, so the short lines after "the commit the job", "It reads
       the" and "reading again" are gone.

     A word-for-word comparison with `HEAD` shows the same words in each.
   - N4:
     - `src/runtime/coordinator-session.ts`: the head comment is reflowed, so the line "// the coordinator's" is gone
       (same words);
     - `markerLines` (`src/job/migration.ts`) names `limen status --all`;
     - the comment in `resolveJob` (`src/job/reference.ts`) says that abandon refuses a member of an open group by its
       record (`JOB_IN_GROUP`, `src/job/abandoning.ts`);
     - the head comment of `src/project/project-wake.ts` (34 lines) is cut to 5 lines. They say what a project's wake
       is, why its file is read only as a regular file and holds no text a model reads, and point to R-134, R-052
       Decision 8, A-008 and R-206 for the group kind. Each kind's own header function keeps its doc comment;
     - the doc comment of `groupHeader` (14 lines) is cut to 5 lines: what the header holds and when it is undefined,
       then the reason (no text a team wrote, no damaged file ends the delivery) and the pointer (A-008; R-206
       Decisions 2, 6, 7 and 10-12).
   - N5: `test/cli/show.test.ts`. The header, with its line of 188 characters, is now one line (Change 5).
5. **Opening lines** (Change 5, D-270 (2) (a)). Each test file this ticket writes opens with one comment line of at
   most 120 characters:
   - `test/structure.test.ts`: its line now also covers the names scan of `templates/`;
   - `test/templates.test.ts`, `test/hook/communication.test.ts`, `test/cli/show.test.ts`, `test/cli/migrate.test.ts`,
     `test/cli/sweep.test.ts`, `test/runtime/pruning.test.ts` and `test/s3-finish-wake.test.ts`: a new line;
   - `test/cli/old-names.test.ts` and `test/config.test.ts` already had one.

   One part of the old opening of `test/s3-finish-wake.test.ts` said how the file proves absence: "by order, never by
   waiting". That part now stands in the doc comment of `delivered`, where the order is made. Its sentence on the
   coordinator session repeated the doc comment of `coordinator`, so it was dropped.

## Proof

Run from the repository root on the working tree after round 2's changes, `HEAD` `d94b33dc`. Per D-161 (a), the main
session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/structure.test.ts test/templates.test.ts` (AC-1) | 0 | 110 tests, 110 pass |
| `node --test test/hook/communication.test.ts test/cli/show.test.ts` (AC-2) | 0 | 140 tests, 140 pass |
| `git grep -q -e '--lane' -- src/parser.ts` (AC-3) | 1 | no match |
| `git grep -q -E '[(]review round 1 note' -- src/job/criteria-runs.ts src/job/finalize.ts` (AC-4) | 1 | no match |
| `git grep -q -E 'where .limen status. lists it' -- src/job/migration.ts` (AC-5) | 1 | no match |
| `npx tsc --noEmit` (AC-6) | 0 | no output |
| `npx biome check --error-on-warnings src test hook seat bin` (AC-7) | 0 | 463 files, no fixes |
| `node --test --test-concurrency=4 test/cli/migrate.test.ts test/cli/old-names.test.ts test/cli/sweep.test.ts test/config.test.ts test/runtime/pruning.test.ts test/s3-finish-wake.test.ts` (the other test files whose comments changed) | 0 | 253 tests, 253 pass |
| `node --test test/registry.test.ts` (T-28's scans read every test name) | 0 | 36 tests, 36 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |
| `node adrian-rebuild/tools/fails-before.mjs --out <a file in the system's temporary folder> test/structure.test.ts test/identifiers.ts` | 0 | at `HEAD`: 94 tests, 93 pass, 1 fail (the T-30 scan; see Fails before) |

AC-8 (judgment):
- Each comment the notes name gives its local reason in one or two sentences and a pointer: the two ticket headers,
  `groupHeader` and the head of `project-wake.ts`. The `COMMANDS` comment stays a list with one clause for each
  command (Open point 4).
- A script that counts a tab as two columns, as Biome does, found no added comment line over 120 columns. The reflowed
  heads of `board.ts`, `spawning.ts` and `coordinator-session.ts` are 120 columns at most.

## Failing before the change

### Round 1

The scans and the module were written first and run before any site changed, with the ticket's `ATTRIBUTION`
(`seat/deploy.ts` only):

```
node --test --test-name-pattern='^(T-30: every comment|T-21: no person|the comment scan|the names scan|the identifier scan|T-29: a test name)' test/structure.test.ts
exit 1 · tests 6 · pass 4 · fail 2
✖ T-30: every comment in src/, hook/, seat/, bin/ and test/ resolves its identifiers, cites no commit and marks no debt
  + 'test/cli/migrate.test.ts:297: hex 1a2b3c4d stands outside a regression comment of test/',
  + 'test/cli/old-names.test.ts:470: hex a1b2c3d4 stands outside a regression comment of test/',
  + 'test/cli/sweep.test.ts:468: hex 0badc0de stands outside a regression comment of test/',
  + 'test/config.test.ts:99: hex 9f247a5 stands outside a regression comment of test/',
  + 'test/runtime/pruning.test.ts:333: hex 1a2b3c4d stands outside a regression comment of test/',
  + 'test/s3-finish-wake.test.ts:125: hex 967ab4b stands outside a regression comment of test/',
  + 'test/s3-finish-wake.test.ts:232: hex 7e43d23 stands outside a regression comment of test/'
✖ T-21: no person's name in src/, hook/, seat/, bin/ and templates/, except the listed ones
  found: 'src/help.ts:3: adrian', 'src/platform/engine-install.ts:22: adrian',
         'src/platform/engine-install.ts:31: adrian', 'src/platform/linux.ts:94: adrian',
         'src/runtime/foreign-work.ts:190: adrian', 'src/runtime/mistake-guard.ts:3: adrian',
         'src/spec/ticket-migration.ts:117: adam', 'src/spec/ticket-migration.ts:118: adam'
```

Each name the T-21 run found stands inside a token of Decision 4, so by Decision 5 the names scan passes at
`d94b33dc`, and its proof is its fixture test.

### Round 2

1. The new fixture cases of Decision 4 were written first: a name in a test comment, and a comment with each token. Run
   before the comment scan read names, the test fails only because the name is not found:

   ```
   node --test --test-name-pattern='^the comment scan finds' test/structure.test.ts
   exit 1 · tests 1 · pass 0 · fail 1
   ✖ the comment scan finds an identifier that resolves nowhere, a hex string, a debt marker and a person's name, and skips a string, a regression comment of test/, a suppression and a listed token
     + actual - expected
       [
         'test/a.test.ts:1: identifier T-99 resolves in no index',
         'test/a.test.ts:6: hex 1a2b3c4d stands outside a regression comment of test/',
         'test/a.test.ts:10: debt marker Fixme',
         'test/a.test.ts:11: debt marker hack',
     -   "test/a.test.ts:13: person's name Adrian"
       ]
   ```
2. With the names read, and before Decision 3's fix, the comment scan found the one site that round 1 wrote:

   ```
   node --test --test-name-pattern='^(T-30: every comment|T-21: no person|the comment scan|the names scan|the identifier scan|T-29: a test name)' test/structure.test.ts
   exit 1 · tests 6 · pass 5 · fail 1
   ✖ T-30: every comment in src/, hook/, seat/, bin/ and test/ resolves its identifiers, cites no commit, marks no debt and names no person
     + [
     +   "test/templates.test.ts:153: person's name Adrian"
     + ]
     - []
   ```

## Fails before

My run after round 2, `node adrian-rebuild/tools/fails-before.mjs --out <a file in the system's temporary folder>
test/structure.test.ts test/identifiers.ts` → exit 0: the two scan files at `HEAD` `d94b33dc` → 94 tests, 93 pass,
1 fail. The one failure is the comment scan, at eight sites:

```
✖ T-30: every comment in src/, hook/, seat/, bin/ and test/ resolves its identifiers, cites no commit, marks no debt and names no person
  + 'test/cli/migrate.test.ts:297: hex 1a2b3c4d stands outside a regression comment of test/',
  + 'test/cli/old-names.test.ts:470: hex a1b2c3d4 stands outside a regression comment of test/',
  + 'test/cli/sweep.test.ts:468: hex 0badc0de stands outside a regression comment of test/',
  + 'test/config.test.ts:99: hex 9f247a5 stands outside a regression comment of test/',
  + 'test/runtime/pruning.test.ts:333: hex 1a2b3c4d stands outside a regression comment of test/',
  + 'test/s3-finish-wake.test.ts:125: hex 967ab4b stands outside a regression comment of test/',
  + 'test/s3-finish-wake.test.ts:232: hex 7e43d23 stands outside a regression comment of test/',
  + "test/templates.test.ts:159: person's name Adrian"
```

The T-21 scan passes at `HEAD` (Decision 5). Round 1's run of the main session gave the same result with the first
seven sites (the gate: exit 0, 4205/4205, tools 872/872). Round 2's run of the main session, `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-084.fails test/structure.test.ts
test/identifiers.ts` (2026-12-14) → exit 0, 94 tests, 93 pass, the comment scan fails; its gate, `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-084.gate` → exit 0 (4205/4205, tools 872/872).

The tool must get these two paths. Without paths, it copies every changed file of `test/`. That includes the eight
fixed sites, which then pass at `HEAD`, and the other changed test files change only comments.

## Deviations from the ticket

1. **`ATTRIBUTION`, settled by Decisions 4 and 5.** Round 1 listed seven entries by file, because fact 5 missed two
   kinds of site in `src/`: five comments that point to a source in the rebuild's folder `adrian-rebuild/` (T-30 (1)
   asks for that pointer), and the keys `needs-adam` and `needs-adam-on` of `src/spec/ticket-migration.ts`, which the
   migration of T-21 (2) reads. Decision 4 turns the list into the three tokens of item 1, and Decision 5 records that
   the names scan passes at `d94b33dc`, so its proof is its fixture test. No site of `src/` changes.
2. **The author's two commit SHAs became `// regression: <sha>` lines.** Change 3 says that a SHA gives way to "the
   ticket or finding it fixed". 967ab4b ("fail runs on final provider errors") and 7e43d23 ("preserve wake delivery
   claims across listeners") are the author's commits from before the rebuild and fixed no A-, R- or T- entry. T-30 (3)
   and T-29 (4) keep the commit in this one form in `test/`. 7e43d23 already stands so above a test of
   `test/job/wake-delivery.test.ts`, and `test/s8-groups.test.ts` has a regression line inside a test, as these two
   now do. 9f247a5 fixed nothing, so its sentence names R-015's ticket instead (item 3). Review round 1 (note 4) keeps
   this form.
3. **`flagTerm`'s `--yes` is also replaced**, by `--dry-run` (`limen migrate`). `--yes` is a removed flag (R-185,
   `{ removed: "yes" }` in `src/registry.ts`), so the example had the same problem as `--lane`.
4. **Fact 4's 47 lines are seven comment sites.** The rest of those lines are strings, mostly fixtures of
   `test/research/`, which the comment scan does not read, as Change 1 (a) says ("a string is no comment").
5. **The T-30 scan's name ends "marks no debt and names no person"**, not "and marks no debt" as Change 1 (a) quotes
   it. Decision 4 makes the scan also refuse names, and a test's name says what it checks (T-29 (2)). The name of the
   fixture test beside it names the person's name and the listed token for the same reason.

Unmeasured: none. The change is comments and tests only, and every part of it is measured by the commands above.

## Open points

1. `bin/limen` has no extension, so the comment scan does not read it: Change 1 (a) names `.ts` and `.mjs` files. Its
   comments resolve today (T-02 only). Adding the file is one more condition in the scan's filter.
2. Two files outside the scanned folders name the author:
   - `biome.json`, in a comment: "25 is the low end of the 25 to 40 range Adam set";
   - `package.json`, in its `author` field, an attribution like `LICENSE`.

   Neither is in a folder of T-21's Check. `docs/remote.md` stays R-081's (Out of scope).
3. The new one-line openings drop the thesis paragraphs of seven test files, as T-29 (5) asks. The test names still
   describe what each test checks. The one sentence that said why a whole file works (`test/s3-finish-wake.test.ts`)
   moved to `delivered`.
4. The notes ask only for a reflow of the heads of `src/job/spawning.ts` (24 lines) and
   `src/runtime/coordinator-session.ts` (12 lines), and for one clause of the `COMMANDS` comment. All three are still
   longer than T-30 (1)'s "one or two sentences".
5. In `test/s3-finish-wake.test.ts`, the two regression lines stand inside the test, above the assertion they explain,
   not above the test as T-29 (4) says. That test checks several ends at once, which R-242's split of the file can
   change.
6. A name inside `needs-adam-on` also stands inside `needs-adam`, so the token `needs-adam-on` passes no name that
   `needs-adam` does not. It stays, as Decision 4 lists it; removing it changes no result.
7. `unused` counts a token only in the files of the names scan. A token that stood only in a test comment, which the
   comment scan reads, would fail the T-21 test. All three tokens stand in `src/` or `seat/` today.
