<!-- PL: Ticket R-199 (etap 8, pierwsza część podziału R-078 według D-251 (1)): czysty kod bez wejścia-wyjścia, który
czyta wynik syntezy (linie `<ID>: resolved: <dowód>` i `<ID>: open: <A> / <B>`, T-35 (3)), wyciąga z tekstu cytaty
`<źródło> "<cytat>"` i sprawdza każdy cytat w pobranym tekście źródła jako dokładny, niepusty podciąg (A-034). Z tego
parsera skorzystają grupy (R-077) i badanie (R-202); sam ticket nie dodaje polecenia ani zmiany zachowania Limena.
Stan: napisany 10.12, gotowy na noc. -->

# R-199 Code parses a synthesis result and checks each quote in a fetched source

## Problem

- T-35 (taste, Adrian's): "One synthesis rule serves groups and research; only the kind of evidence differs. (1) Every
  difference that evidence settles is settled; no averaging and no choice without evidence. (2) Evidence: in a group,
  the code, tests and Limen's `Check`s at the integration tip (A-031) […]. In research, a cited source: a claim is
  supported only when its quote appears in the saved source file in the results directory (B2c), checked by code as in
  A-034 (z. 21). (3) What evidence does not settle is an explicit divergence with the evidence of both sides, in a
  format code parses: "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>" (vocabulary of T-08)." Its Check: "a
  parser test of the synthesis result (resolved and open with evidence; resolved without evidence is an error); a
  quote-check test on a fixture of a saved source (present: supported; absent: not supported)".
- D-251 (1) (plan, settled under D-183): "R-199 (M, `delegated`, `night`): code parses a synthesis result and checks
  each quote in a fetched source." "R-077 depends on R-199 (one parser, T-25)".
- D-251 (4): "A question names its sources (URLs, or a repository's URL at a revision), and the scanner refuses one that
  names none […]. A claim cites `<source> "<quote>"`: a named URL, a URL under a named URL's prefix, or
  `<repository URL>@<revision>:<path>` of a named repository; one parser reads the reports and the `<evidence>` of the
  judgment's lines (T-35 (3)), with the vocabulary of T-08. After the researcher's engine has ended, code fetches every
  cited source into a folder it creates then, following no symbolic link, and checks each quote there as an exact,
  non-blank substring (A-034's `checkQuote`); any other citation is unsupported." The fetch is R-201's (D-251 (1)).
- T-08: "Claims use `proven` (with evidence […]), `observed` or `guessed` […]; a claim with no label counts as
  `guessed`". T-25 (2): "Code without a policy (a pure function with no I/O and no error handling) may stay local; when a
  second module needs it, it moves to the module that owns the concept".
- Facts at `d1cbdc93`:
  1. No synthesis parser, citation reader or research quote check exists: `git grep -n -i "synthesis" -- src` prints
     nothing.
  2. The test "a quote stands: exact and not blank" is written twice: `src/owner/decision-changes.ts` (`checkQuote`:
     `quote.trim() !== "" && words.some((text) => text.includes(quote))`) and `src/owner/question-changes.ts`
     (`quotedCommit`: `quote.trim() === "" || !line.includes(quote)`).
  3. `src/job/verdict.ts` is the one parser of a reviewer's reply: an answer line is
     `^([^\s:]+): (met|not met|unknown): (.*)$`, trailing blanks and `\r` are cut from every line, a reply that breaks a
     rule is no verdict, and its reason is Limen's own words with IDs and line numbers, never the reply's text (A-008,
     z. 15). `CERTAINTIES` there is T-08's vocabulary.
  4. Limen already uses `D-NNN` (decisions, `src/job/record.ts` `DECISION_ID`), `Q-NNN` and `AC-N` as ID forms.

## Change

1. **`src/quote.ts`** (new): `quoteStands(text, quote)`, true when `quote` is not blank and stands in `text` exactly, as
   A-034 and T-05 (2) check it. `checkQuote` in `src/owner/decision-changes.ts` and `quotedCommit` in
   `src/owner/question-changes.ts` call it in place of their own expression; their refusals and messages do not change
   (T-25 (2): a third module needs it).
2. **`src/job/synthesis.ts`** (new, pure, no I/O): `parseSynthesis(text)`, the one reader of a synthesis result, a
   group's or a judge's (T-35 (3)). A line `<ID>: resolved: <evidence>` or `<ID>: open: <A> / <B>`, `<ID>` of the
   verdict's form `[^\s:]+`, trailing blanks and `\r` cut as the verdict cuts them, is a divergence with its line number;
   every other line is free text. The result holds the divergences in order, and either no reason, or the reason of the
   first rule the text breaks, in Limen's own words with the ID and the line number, never the text (A-008, z. 15); a
   result with a reason is no synthesis, and its readers (R-077, R-202) treat it as no result. The rules:
   - `resolved` with blank evidence is an error (T-35 Check);
   - `open` needs exactly one ` / ` outside double quotes, with a non-blank side before and after it (T-35 (3): "the
     evidence of both sides");
   - an ID stands once in a result;
   - a line that holds `: resolved:` or `: open:` in any letter case but is not one of the two forms at the line's start
     (a list mark before it, another case, a missing blank) is an error, so a drift of the form is loud and never a
     count of zero open divergences.
   It also gives the number of open divergences of a result (`open` lines), which the wakes of R-077 and R-202 carry.
3. **`src/research/sources.ts`** (new, pure, no I/O): what a research source is and when a claim from it is proven.
   - `namedSources(question)`: the sources a question names: each `http://` or `https://` URL, its end at a blank,
     with a trailing `.`, `,`, `;`, `:`, `!`, `?`, `)`, `]`, `>` or quote mark taken off; a URL whose last `@` is
     followed by 7 to 40 lower-case hexadecimal digits and nothing else is a repository at that revision (Decision 4).
     R-200's scanner refuses a question for which it finds none (D-251 (4)).
   - `citationsIn(text)`: every citation `<source> "<quote>"` of a text, a report or a divergence's evidence alike: a URL,
     or `<repository URL>@<revision>:<path>`, then one blank, then a quote between two `"`, which holds no `"`, each with
     its line number (D-251 (4): one parser).
   - `checkCitation(citation, named, fetched)`, `fetched` being a function from a citation's source to the text the code
     fetched for it, or undefined: the citation is `proven` when its source is a named URL, a URL under a named URL
     (Decision 5) or `<repository URL>@<revision>:<path>` of a named repository at that revision with a relative path
     that holds no `..` segment, its fetched text exists, and the quote stands in it (`quoteStands`); otherwise it is
     `guessed`, with a reason in Limen's words that names the source and the rule it fails (not named, not fetched,
     the quote does not stand), never the quote (T-08: a claim with no proof counts as `guessed`; Decision 7).
   - `unsettled(synthesis, named, fetched)`: the IDs of the `resolved` divergences whose evidence holds no citation, or
     a citation that is not `proven`; under T-35 (1) and (3) such a divergence counts as open in research, each with its
     reason (Decision 8).
4. Tests first, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/quote.test.ts`,
   `test/job/synthesis.test.ts` and `test/research/sources.test.ts`. The quote-check tests use a fixture text standing for
   a fetched source (present: `proven`; absent: `guessed`), as T-35's Check asks; the files of R-201's fetch are R-201's.

## Out of scope

- The fetch of the cited sources, its folder and its layout (R-201), and who reads the results (R-202).
- The scanner and `limen research submit` (R-200), the filing, the wake's count and the judge's start (R-202), the
  group's final result (R-077).
- The synthesis rule's text and the prompts (R-078).
- No command, hook or prompt changes; no behaviour of Limen changes but the shared quote test of Change 1.

## Acceptance

- AC-1: `node --test test/job/synthesis.test.ts` → exit 0.
- AC-2: `node --test test/research/sources.test.ts` → exit 0.
- AC-3: `node --test test/quote.test.ts test/cli/answer.test.ts test/cli/decide.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/quote.ts src/job/synthesis.ts src/research/sources.ts src/owner test/quote.test.ts test/job/synthesis.test.ts test/research/sources.test.ts` → exit 0.
- AC-6: `git grep -n -F ".includes(quote)" -- src/owner` → exit 1.
- AC-7 (judgment): `src/job/synthesis.ts` and `src/research/sources.ts` read and write nothing and start no process; a
  citation counts `proven` only for a source the question names, or one under a named URL, whose fetched text holds
  the quote exactly; no line in a near form of a divergence passes as free text.

## Migration

None: new pure modules with no caller but the owner commands' quote test, whose behaviour does not change.

## Risk

- A model writes a quote from a page's rendered text while the fetch keeps its bytes (HTML entities, tags): the quote
  does not stand and the claim is `guessed`. The fetch keeps what it read (R-201); the prompts of R-078 say to quote
  the fetched text, as `templates/researcher.md` says today ("Quote or cite the fetched text").
- A quote that needs a `"` cannot be written; the model quotes a shorter part.
- A judgment with no divergence line counts no open divergence, even if its prose disagrees; the prompts of R-078 ask
  for the lines, and Change 2's near-form rule catches a drifted form.

## Rollback

`git revert $(git log --format=%H --grep='^R-199:' adrian-rebuild)`.

## Decisions

Settled by `limen-rebuild-103` on 2026-12-10 under D-183, from the code at `d1cbdc93`, each Adrian's to overturn:
1. Three modules, each named after what it owns (T-25): the synthesis parser in `src/job/` beside the verdict's parser,
   since groups and research both read it (T-35: one rule); research's sources and citations in `src/research/`, the
   module's own folder, as `src/picture/` is Picture's; the quote test in `src/quote.ts`, a pure function several
   domains need, as `src/word-cut.ts` is (T-25 (2)).
2. The ID of a divergence takes the verdict's form, `[^\s:]+`, chosen by the writer and unique in its result: one form
   of `<ID>: <word>: <evidence>` lines in Limen (T-18), with no new numbering, since a divergence lives only in its
   result.
3. A broken rule makes no synthesis, with the first rule's reason, as a reviewer's reply that breaks one is no verdict
   (`src/job/verdict.ts`): a drift is loud (z. 2), and the near-form rule keeps a list-marked line from counting zero.
4. A repository's revision is a commit id of 7 to 40 hexadecimal digits: the fetch after the run then reads the text the
   model read, where a branch or a tag may have moved (z. 14); the hexadecimal form also keeps a URL with an `@` in its
   path (an npm scope) a URL.
5. "Under a named URL's prefix" means the same scheme, host and port, and a path equal to the named one or below it at a
   `/`; a named URL with a query covers only itself; a fragment is ignored, since a fetch never sends it. A plain string
   prefix would let `https://host/docs-other` pass for `https://host/docs`.
6. A quote is checked against the fetched text as it is, with no change of blanks or case: A-034's exact test.
7. The certainty words are T-08's: code gives `proven` to a citation it checked, and `guessed` to any other, with the
   reason (D-251 (4)'s "unsupported"), so no third vocabulary appears (T-18).
8. In research a `resolved` divergence settles only when its evidence cites at least one source and every citation of
   it is `proven`; one unchecked citation beside a proven one is enough to keep it open, since a resolution that rests
   on a claim code could not check is not settled by evidence (T-35 (1), (3)). A group's evidence is not citations, so
   `unsettled` is research's alone.
9. `fetched` is a function, so the module holds no file layout: the folder's layout is R-201's, written and read in its
   one module (T-25), and T-35's Check uses a fixture text here.

Review round 1 (`review.md`), findings to fix, settled by `limen-rebuild-103` on 2026-12-10 under D-183:
10. Note 1: a near form is any line that holds `:`, then optional blanks, `resolved` or `open` in any letter case,
    optional blanks and `:` (`/:\s*(?:resolved|open)\s*:/i`), and is not one of the two forms at the line's start; a
    test shows `x:open: a / b`, `x: resolved : a` and `x:\tresolved: a` each make no synthesis, and a free-text line such
    as `Open: nothing.` still passes.
11. Note 2: a repository file's path is relative and holds no `%`, no `\`, and no empty, `.` or `..` segment; any other
    is `guessed` with its reason. R-201's fetch takes the path only through this module's rule (T-25), so the rule is
    exported for it.
12. Note 4: a trailing `)` is taken off a named URL only when the URL holds more `)` than `(`; a test shows
    `https://en.wikipedia.org/wiki/Foo_(bar)` named whole and `(see https://a.example/x)` named without the `)`.
13. Note 5: the test of a query's coverage and of the ignored fragment becomes two tests, one for each.

Review round 2 (`review.md`), findings to fix (the second and last fix round), settled by `limen-rebuild-103` on
2026-12-10 under D-183:
14. Note 1: `checkCitation` calls `fetched` with the source's normal form, never the cited text: for a URL its parsed
    `href` without the fragment, for a repository file `<repository URL>@<revision>:<path>` once `isRepositoryPath`
    holds; an exported function gives that form for a citation the question's sources cover, or none, so R-201 fetches
    and keys its files only by it (T-25). A test shows `https://example.com/docs/x/../../docs/y` under
    `https://example.com/docs` looked up as `https://example.com/docs/y`.
15. Note 2: the no-break space of `test/job/synthesis.test.ts` is written `\u00a0`, and the case of the trailing cut
    becomes a test of its own, named after its mechanism.
16. Note 3: the local functions `lineRead` (`src/job/synthesis.ts`) and `closes` (`src/research/sources.ts`) take names
    no other file of `src/` defines.
