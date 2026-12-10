<!-- PL: Wynik ticketu R-199: trzy nowe czyste moduły bez wejścia-wyjścia. `src/quote.ts` to jeden test „cytat stoi
w tekście dokładnie i nie jest pusty”, którego teraz używają `limen decide` i `limen answer` (ich odmowy się nie
zmieniają); `src/job/synthesis.ts` czyta wynik syntezy (linie `resolved` i `open`, reguły formy, liczba otwartych
rozbieżności), a `src/research/sources.ts` czyta źródła pytania i cytaty oraz daje cytatowi `proven` albo `guessed` z
powodem, szukając pobranego tekstu po normalnej postaci źródła (`normalSource`). Dwie rundy poprawek po recenzjach
(Decyzje 10–16) poszerzyły regułę „prawie formy”, zawęziły ścieżkę pliku repozytorium i uporządkowały testy. Stan:
zamknięty 10.12 po trzech rundach recenzji (PASS); bramka zielona; uwaga o danych logowania w URL czeka na R-201. -->

# R-199 outcome

## What was done

- Change 1, `src/quote.ts` (new): `quoteStands(text, quote)` is `quote.trim() !== "" && text.includes(quote)`, the
  expression `checkQuote` held. `checkQuote` in `src/owner/decision-changes.ts` now calls
  `words.some((text) => quoteStands(text, quote))`, and `quotedCommit` in `src/owner/question-changes.ts` calls
  `line === undefined || !quoteStands(line, quote)`; both conditions are equal to the old ones, and their refusals and
  messages are unchanged. Each function's doc comment points at `src/quote.ts`.
- Change 2, `src/job/synthesis.ts` (new): `parseSynthesis(text)` cuts `[ \t\r]+$` from every line, as
  `src/job/verdict.ts` does, and reads `^([^\s:]+): (resolved|open):( .*)?$` as a divergence with its line number; every
  other line is free text, unless it holds `resolved` or `open` between two colons, in any letter case and with any
  blanks around the word (`/:\s*(?:resolved|open)\s*:/i`, Decision 10), which is a near form and breaks a rule. A `resolved` line keeps its trimmed evidence and breaks the rule when it is
  blank. An `open` line needs exactly one ` / ` outside double quotes (each `"` opens or closes a quote) and a non-blank
  side before and after it; it keeps `sides: [A, B]`. An ID stands once. The result is
  `{ divergences, reason: null, open }` or `{ divergences, reason, open: null }`, so a reader cannot take the open count
  of a result that is no synthesis without first checking its reason. `divergences` holds the lines in their form, in
  order, either way, as the verdict keeps its answers. The reason is the first line, in the text's order, that breaks a
  rule, in Limen's words with the ID and the line number:
  - `line N holds "resolved" or "open" between two colons but does not start with "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"`;
  - `the resolved divergence ID on line N has no evidence`;
  - `the open divergence ID on line N holds K separators " / " outside double quotes, and it needs exactly one between its two sides`;
  - `the open divergence ID on line N has a blank side before|after its " / "`;
  - `ID stands on lines M and N, and an ID stands once in a result`.
- Change 3, `src/research/sources.ts` (new), with the types `Source`, `Citation`, `Fetched`, `CitationCheck` and
  `Unsettled`:
  - `namedSources(question)`: each match of `https?://\S*`, with the marks `.`, `,`, `;`, `:`, `!`, `?`, `)`, `]`, `>`,
    `"`, `'`, the backquote and `“ ” ‘ ’` taken off its end one by one, a `)` only while the URL holds more `)` than `(`
    (Decision 12); a match of
    `^(.+)@([0-9a-f]{7,40})$` whose first part parses as an http or https URL is `{ kind: "repository", url, revision }`,
    any other text that parses as one (`URL.parse`, no `catch`) is `{ kind: "url", url }`. In the order of the text,
    once each.
  - `citationsIn(text)`: each match of `(https?://[^\s"]+) "([^"]*)"` per line, as `{ source, quote, line }`. An empty
    quote is a citation, so a blank quote makes a claim `guessed` and is not skipped.
  - `checkCitation(citation, named, fetched)`: a source of the form `^(.+?)@([0-9a-f]{7,40}):(.*)$` is a repository's
    file. It must be of a named repository with the same revision and the same URL once parsed (`href`), and its path
    must pass `isRepositoryPath`. Any other source must parse as a URL that a named URL
    covers: same scheme and `host` (host and port, the default port dropped by the parser), and a path equal to the
    named one or below it at a `/`. A named URL with a query covers only its own path and query, and the fragment is
    ignored. The parser resolves `..` and `%2e%2e` before the comparison. Only then is `fetched` called, with the
    source's normal form (`normalSource`, below), never the cited text (Decision 14). A
    citation is `proven` when that text exists and `quoteStands` holds; else `guessed`, with one of the reasons
    `<source> is neither a URL the question names nor a URL under one`, `<source> is a file of no repository the
    question names at that revision`, `<source> names a path that is blank or absolute, or holds a %, a \ or an empty,
    . or .. segment`, `<source> was not fetched` and `the quote does not stand, exactly and not blank, in the text
    fetched from <source>`. No reason holds the quote. The certainty words are typed from `CERTAINTIES` of
    `src/job/verdict.ts` (T-08).
  - `normalSource(citation, named)` (exported for R-201's fetch, Decision 14): the normal form of a citation's source
    when the question's sources cover it, else `undefined`. For a URL it is the parsed `href` without the fragment; for
    a repository's file it is the repository's parsed `href`, `@`, the revision, `:` and the path. `checkCitation` and
    `normalSource` both get the form from one local function, `sourceCoverage`, which gives the form or the reason, so
    the fetch keys a source by the same form that the check looks up.
  - `isRepositoryPath(path)` (exported for R-201's fetch, Decision 11): true when the path holds no `%` and no `\`, and
    none of its segments split at `/` is empty, `.` or `..`. A blank path and one that starts with `/` hold an empty
    segment, so the path is relative. A segment that only starts with a dot (`.github`) passes.
  - `unsettled(synthesis, named, fetched)` takes only a synthesis with no reason (its type is
    `Extract<Synthesis, { reason: null }>`). For each `resolved` divergence with no citation in its evidence it gives
    `{ id, line, reason: "the resolved divergence ID on line N cites no source as <source> \"<quote>\"" }`. For one with
    any citation that is not `proven` it gives `… rests on a guessed citation: <that citation's reason>`. Open
    divergences are left out.
- Change 4, tests: `test/quote.test.ts` (4 tests), `test/job/synthesis.test.ts` (16) and `test/research/sources.test.ts`
  (32), each fixture text standing for a fetched source.

### Fix round (review round 1, `ticket.md` → Decisions 10 to 13)

- Decision 10 (`src/job/synthesis.ts`): `NEAR` is `/:\s*(?:resolved|open)\s*:/i`. New test: "a line with a divergence
  word between two colons, a blank missing or a blank or a tab added around it, is no synthesis" (`x:open: a / b`,
  `x: resolved : a`, `x:\tresolved: a`). The reason's words follow the rule (see Deviations 4). The earlier near-form
  test keeps its seven lines; its name now says what they hold (`": resolved:" or ": open:"`), and its expected reason
  has the new words. The free-text test keeps `Open: nothing.` and gains `Next: open the page.` and `Status: resolved.`,
  two lines with a colon before the word and none after it.
- Decision 11 (`src/research/sources.ts`): the path rule is the exported `isRepositoryPath`, and `checkCitation` uses
  it in place of its own blank, `/` and `..` test. New tests: "a file of a named repository whose path holds a %, a
  backslash, or an empty or . segment is guessed, and its text is not read" (`docs/%2e%2e/%2e%2e/etc/hosts`,
  `docs\..\..\etc\hosts`, `./docs/setup.md`, `docs//setup.md`, `docs/`, with fixture texts, so that the earlier code
  called each one `proven`), and "a repository file's path is relative and holds no %, no backslash and no empty, . or
  .. segment" on `isRepositoryPath` itself. The earlier test of a blank, absolute or `..` path has the new reason.
- Decision 12 (`src/research/sources.ts`): `CLOSING` is a list of marks; `withoutClosing` takes the last one off while
  it closes something, and `closes` (now `closesAround`, Decision 16) counts a `)` as closing only when the URL holds
  more `)` than `(`. New test: "a ) at a URL's end is taken off only when the URL holds more ) than (, so a page
  whose name ends in brackets is named whole" (`https://en.wikipedia.org/wiki/Foo_(bar)` named whole,
  `(see https://a.example/x).` named without `).`, and `(https://en.wikipedia.org/wiki/Baz_(qux)).` named as
  `…/Baz_(qux)`).
- Decision 13 (`test/research/sources.test.ts`): the test of the query and the fragment is two tests, "a named URL with
  a query covers only its own path and query" (which now also asserts that the named URL itself is `proven`) and "the
  fragment of a cited URL is ignored, since a fetch never sends it".

### Fix round 2 (review round 2, `ticket.md` → Decisions 14 to 16)

- Decision 14 (`src/research/sources.ts`): `unnamedReason`, which gave a reason or none, is now `sourceCoverage`. It
  gives `{ form }` or `{ reason }`. The reasons have not changed. `checkCitation` calls `fetched(coverage.form)`, and
  the new export `normalSource(citation, named)` gives the same form or `undefined`. `cited.hash = ""` takes the
  fragment off the parsed URL, also an empty one (`…#`). The repository's URL in the form is its parsed `href`, which
  the check already compared with the named one. `sameUrl` is gone, because `sourceCoverage` keeps that `href` for the
  form. The type `Fetched` takes `form`, and its doc comment, the header comment and the doc comment of `checkCitation`
  say that the fetch reads and keys a source only by this form. In `test/research/sources.test.ts`, the fixture map now
  has `https://example.com/docs/y`. It no longer has `https://example.com/docs#part`, `https://example.com:443/docs` and
  `https://example.com/search?q=url#top`, because no lookup reads those keys after the fix. So the tests of the
  default port and of the fragment now also prove the lookup by the normal form. New tests:
  - "a cited source's text is looked up by its normal form, never by the text the citation holds": the test of
    Decision 14. `https://example.com/docs/x/../../docs/y` is looked up as `https://example.com/docs/y`, and
    `https://GitHub.com/example/repo@0123abc:docs/setup.md` as `https://github.com/example/repo@0123abc:docs/setup.md`.
    Both are `proven`.
  - "the normal form of a URL the question's sources cover is its parsed href without the fragment" (plain and
    encoded `..`, an upper-case host with the default port and a fragment, an empty fragment);
  - "the normal form of a named repository's file is the repository's parsed URL, its revision and its path";
  - "a source the question's sources do not cover has no normal form, so the fetch never reads it".
- Decision 15 (`test/job/synthesis.test.ts`): the no-break space of case `y` is written as the escape `\u00a0`, and the
  file holds no character outside ASCII. Case `z` is now a test of its own: "the cut of trailing blanks takes the
  blank of a separator at a line's end with it, so that line holds no separator". It holds `z: open: a / ` and
  `z: open: a / \t`. The comment above the blank-side test now says only why a no-break space makes a blank side.
- Decision 16: `lineRead` in `src/job/synthesis.ts` is now `synthesisLineRead`, and `closes` in
  `src/research/sources.ts` is now `closesAround`. No other file of `src/`, `hook/` or `bin/` defines either name, and
  none defines the new names `normalSource` or `sourceCoverage`.

## Proof

Each command was run from the repository root, on the final code of fix round 2.

- AC-1: `node --test test/job/synthesis.test.ts` → exit 0: tests 16, pass 16, fail 0.
- AC-2: `node --test test/research/sources.test.ts` → exit 0: tests 32, pass 32, fail 0.
- AC-3: `node --test test/quote.test.ts test/cli/answer.test.ts test/cli/decide.test.ts` → exit 0: tests 58, pass 58,
  fail 0.
- AC-4: `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings src/quote.ts src/job/synthesis.ts src/research/sources.ts src/owner
  test/quote.test.ts test/job/synthesis.test.ts test/research/sources.test.ts` → exit 0 (12 files).
- AC-6: `git grep -n -F ".includes(quote)" -- src/owner` → exit 1, no line.
- Scans that read every source file (D-161 (a)): `node --test test/structure.test.ts test/references.test.ts` → exit 0:
  tests 88, pass 88. `node --test test/config.test.ts test/registry.test.ts test/runtime/pi-api.test.ts
  test/spec/imports.test.ts test/job/verdict.test.ts test/word-cut.test.ts` → exit 0: tests 141, pass 141.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0 (44 files). The full gate was not run here, in round 1 or in either fix round (D-161 (a)); the main session
  runs it.
- In round 1, the first structure run failed "T-11: no module of src/, hook/, bin/ or seat/ but the migrate report names the vision
  and matches a digit with a regular expression" with `+ 'src/research/sources.ts'`: the scan takes an identifier that
  holds `VISION` as a name of the vision, and the constant was `AT_REVISION`. It is now `REPOSITORY_AT`, and the scan
  passes. The failure came from this change, not from a flaky test.

## Fails before

Tests written, source unchanged: `node --test test/quote.test.ts test/job/synthesis.test.ts
test/research/sources.test.ts` → exit 1: tests 3, pass 0, fail 3, each file at its import:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/…/src/job/synthesis.ts' imported from /…/test/job/synthesis.test.ts
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/…/src/quote.ts' imported from /…/test/quote.test.ts
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/…/src/job/synthesis.ts' imported from /…/test/research/sources.test.ts
```

The modules are new, so each test fails at its file's import. `test/cli/answer.test.ts` and `test/cli/decide.test.ts`
guard behaviour that stays, and pass before and after.

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-199.fails` → exit 0: `test/job/synthesis.test.ts`, `test/quote.test.ts` and
`test/research/sources.test.ts` fail at HEAD, 3 of 3. The gate: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-199.gate` → exit 0 (3768/3768, tools 836/836).

### Fix round

The new tests were written first and run on round 1's code, with no change to `src/` yet and no change to the
expectations of the earlier tests.

1. `node --test test/job/synthesis.test.ts test/research/sources.test.ts` → exit 1: tests 42, pass 39, fail 3:
   - "a line with a divergence word between two colons, a blank missing or a blank or a tab added around it, is no
     synthesis" (Decision 10): each of the three lines gave `[null, 0]`, a synthesis with zero open divergences, where
     the test expects a reason and `null`:

     ```
     actual: [ [ null, 0 ], [ null, 0 ], [ null, 0 ] ],
     ```
   - "a ) at a URL's end is taken off only when the URL holds more ) than (, so a page whose name ends in brackets is
     named whole" (Decision 12):

     ```
     +   'https://en.wikipedia.org/wiki/Foo_(bar',
     -   'https://en.wikipedia.org/wiki/Foo_(bar)',
         'https://a.example/x',
     +   'https://en.wikipedia.org/wiki/Baz_(qux'
     -   'https://en.wikipedia.org/wiki/Baz_(qux)'
     ```
   - "a file of a named repository whose path holds a %, a backslash, or an empty or . segment is guessed, and its
     text is not read" (Decision 11): all five sources came out `proven`, and the fetched text of each was read:

     ```
     actual: [ [ 'proven', 'proven', 'proven', 'proven', 'proven' ], [ 'https://github.com/example/repo@0123abc:docs/%2e%2e/%2e%2e/etc/hosts', … ] ],
     expected: [ [ 'guessed', 'guessed', 'guessed', 'guessed', 'guessed' ], [] ],
     ```
2. With the test of `isRepositoryPath` added: `node --test test/research/sources.test.ts` → exit 1: tests 1, pass 0,
   fail 1, at the file's import:

   ```
   SyntaxError: The requested module '../../src/research/sources.ts' does not provide an export named 'isRepositoryPath'
   ```

Decision 13 changes only a test, so no test fails before it: both halves of the split test passed on round 1's code
(they are among the 39 that passed in run 1) and pass after it. After the fix, two earlier tests had their expected
reason changed to the new words: the near-form test (Decision 10) and the test of a blank, absolute or `..` path
(Decision 11).

### Fix round 2

The tests of Decision 14 were written first and run on round 2's code, with no change to `src/` yet. The run used the
fixture map with `https://example.com/docs/y` added and the three keys removed, and no earlier test's expectation
changed.

1. `node --test test/research/sources.test.ts` → exit 1: tests 29, pass 26, fail 3. `fetched` got the cited text:
   - "a cited source's text is looked up by its normal form, never by the text the citation holds" (the test of
     Decision 14):

     ```
     actual: [ [ 'guessed', 'guessed' ], [ 'https://example.com/docs/x/../../docs/y', 'https://GitHub.com/example/repo@0123abc:docs/setup.md' ] ],
     expected: [ [ 'proven', 'proven' ], [ 'https://example.com/docs/y', 'https://github.com/example/repo@0123abc:docs/setup.md' ] ],
     ```
   - "a URL with another scheme or port than the named one is guessed, and the scheme's default port is the same
     port": `https://example.com:443/docs` was looked up by that text, which the fixture no longer holds:

     ```
     actual: [ 'guessed', 'guessed', 'guessed' ],
     expected: [ 'guessed', 'guessed', 'proven' ],
     ```
   - "the fragment of a cited URL is ignored, since a fetch never sends it": both URLs were looked up with their
     fragment:

     ```
     actual: [ 'guessed', 'guessed' ],
     expected: [ 'proven', 'proven' ],
     ```
2. With the three tests of `normalSource` added: `node --test test/research/sources.test.ts` → exit 1: tests 1, pass 0,
   fail 1, at the file's import:

   ```
   SyntaxError: The requested module '../../src/research/sources.ts' does not provide an export named 'normalSource'
   ```

Decisions 15 and 16 change no behaviour, so no test fails before them. Decision 15 changes only a test, and Decision 16
only renames two local functions. The blank-side test and the new test of the trailing cut pass after the change. No
scan checks for a name that two files define (the scan of T-25 is planned but not built), so no test fails before the
renames.

## Deviations from the ticket

1. Change 3 lists the marks taken off a URL's end. "Quote mark" is read as `"`, `'`, the backquote `` ` `` and the
   typographic `“ ” ‘ ’`. Without the backquote, a question that writes a URL as Markdown code (`` `https://…` ``)
   would name a URL that ends in a backquote, which no citation matches.
2. "The reason of the first rule the text breaks" is read as the first line, in the text's order, that breaks a rule.
   For a repeated ID, that line is its second one.
3. A repository's file in a citation is split at the first `@` that 7 to 40 lower-case hexadecimal digits and `:`
   follow, so a path that holds an `@` (`packages/@scope/x`) stays the path. The revision must equal the named one
   exactly: a named short id does not cover a longer one, nor the other way round. A citation in the repository form
   is checked only against named repositories, never as a URL under a named URL: the question names a repository at a
   revision, and a URL of the repository's pages names no revision (Decision 4).
4. Fix round, Decision 10: the near form's reason said the line holds `": resolved:" or ": open:"`, which a line such as
   `x:open: a / b` does not hold. It now says `holds "resolved" or "open" between two colons`, so the reason stays
   true for every line the wider rule catches. Decision 10 does not name the words of the reason.
5. Fix round, Decision 11: the exported rule is named `isRepositoryPath`, and the reason of a path that breaks it is
   `<source> names a path that is blank or absolute, or holds a %, a \ or an empty, . or .. segment`. Decision 11 names
   neither.
6. Fix round, Decision 12: only `)` is counted against `(`; a trailing `]` is still always taken off, as Decision 12
   names only `)`.
7. Fix round 2, Decision 14: the exported function is named `normalSource`. It takes the `Citation` and the named
   sources, as `checkCitation` does, and gives `undefined` for a source the sources do not cover. In the repository
   form, "repository URL" means the repository's parsed `href`, as the URL form uses the parsed `href`. This `href`
   equals the named repository's `href`, but it can differ from the text the question wrote (a host in upper case, a
   default port). Decision 14 names neither the function nor its inputs. The reasons still name the source as the
   citation wrote it, so a reader can find it in the report. Decision 14 does not change the reasons.
8. Fix round 2, Decision 14: three keys of the test's fixture map are removed (see "Fix round 2" above), because no
   lookup reads them after the fix. Decision 14 does not name this change. It is part of making the fixture match the
   lookup.
9. Fix round 2, Decision 15: in `ticket.md`, the text of Decision 15 holds a no-break space where the escape should
   stand, not the escape itself. The tool input decodes `\u00a0` to the character, and the same thing happened here
   (the file was then fixed with a script that writes the escape from character codes). The decision is read as the
   escape `\u00a0`, which the reviewer's note asks for. The test of the trailing cut also has a plain blank case
   (`z: open: a / `) next to the tab case that the old test held.

## Measurement

Nothing here is unmeasured. The modules are pure, no command calls them yet, and no `plan.md` → `## Measurement`
metric covers them.

## Open points

- A divergence's ID is the writer's text (`[^\s:]+`, no length limit), and the reasons name it, as Change 2 says. When
  R-077 or R-202 put a reason into a wake, the wake carries a model-written token of any length (A-008). Those tickets
  could bound the ID's length or leave the ID out of the wake's reason.
- R-201's fetch gets the key of each source from `normalSource` (Decision 14), a string. To fetch a repository's file,
  it must split that form into the repository's URL, the revision and the path. That split is still the module-local
  `REPOSITORY_FILE`. R-201 can export the split (or a structured form) from here rather than write it a second time
  (T-25). The form may also hold characters that are not safe in a file name (`:`, `/`, `?`). R-201 should derive file
  names from the form and never use the form itself as a path.
- Since a trailing `]` is always taken off (Deviations 6), a named URL whose host is an IPv6 literal and that has no
  path (`https://[::1]`) loses its `]`, does not parse and is not named. That fails toward `guessed`, as Note 4 did.
- Review round 3, note 1 (D-092, the fix rounds spent): a cited URL with user info (`https://user:secret@host/…`)
  under a named URL is covered, and its normal form keeps the user info, so the fetch would send what the model wrote
  to the named host. `## Tickets` → the note of R-201 asks R-201, which changes this module for its fetch, to make
  `sourceCoverage` refuse such a URL (`guessed`, with a reason), with its test.
