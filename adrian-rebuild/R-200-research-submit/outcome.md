<!-- PL: Wynik ticketu R-200 (szkic implementera): `limen research submit "<pytanie>"` kolejkuje pytanie badawcze
zarejestrowanego koordynatora, gdy moduł research jest włączony. Czysty skaner (`src/research/scanner.ts`) odmawia
pytania za długiego, z formą sekretu z jednej listy `secret-scan.ts` (teraz też tokeny OAuth) albo ze słowem o formie
losowego klucza (cyfra i litera, co najmniej 20 znaków, co najmniej 3,5 bita na znak, Decyzja 9), oraz pytania bez
źródła; pytanie w kolejce zajmuje slot joba projektu. Runda 2 (Decyzja 11) poprawia dwa teksty, by mówiły tylko o tym,
co jest prawdą teraz: nagłówek skanera (drugi skan w spoolu należy do R-201) i linię grupy research w `limen --help`.
Stan: zamknięty; bramka główna 3807/3807 po rundzie 2, recenzja PASS w rundzie 2. -->

The main session's gate after round 2, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-200.gate`
→ exit 0: tests 3807, pass 3807; the tools' tests 840, pass 840. Review PASS in rounds 1 and 2 (`review.md`).

# R-200 outcome

## What was done

- Change 1, `src/research/scanner.ts` (new, pure): `scanQuestion(question)` gives the first refusal or `undefined`:
  - `RESEARCH_TOO_LONG` past `research-question-characters` (2,000), counted in code points: `the question has 2,001
    characters, more than the 2,000 a research question may have; shorten it and submit it again`;
  - `RESEARCH_SECRET` when `secretIn` finds a form: `the question holds <form>, which no question sent to the research
    account may carry; take it out and submit the question again`;
  - `RESEARCH_SECRET` for a word of a random key's form (Decision 9): the question is split at blanks, each word loses
    its URLs (`withoutUrls`) and the marks around it (`"'`([{<` before, `"'`)]}>.,;:!?` after); a part refuses when it
    is not only hexadecimal digits, holds a digit and a letter, has at least `research-random-characters` (20) code
    points and at least `research-random-bits` (3.5) bits a character of Shannon entropy over its code points. The
    message names the word's place among the blank-separated words, never the word: `word N of the question has the
    form of a random key: a digit and a letter, 20 characters or more and 3.5 bits a character or more; take it out, or
    write it otherwise, and submit the question again`;
  - `RESEARCH_NO_SOURCE` when `namedSources` finds none, naming both forms.
  Each is exit 1 with `next` null.
- Change 2, `src/integrations/secret-scan.ts`: `SECRET_FORMS` gains `a JSON Web Token`
  (`eyJ…` and two more dot-separated parts), `a Google OAuth token` (`ya29.…`, `1//0…`), `a Slack token` (`xox?-…`) and
  `a bearer value` (`Bearer`/`bearer`, then a token of 16 or more characters that holds a digit, so prose about bearer
  authentication is no hit). The module comment now says the GitHub outbound scan and the research scanner take the
  one list; "another thing" is gone.
- Change 3, `src/limit-registry.ts`: the unit `bits` and four limits, each with its place, reason (the random-key
  condition named in both random limits' reasons, Decision 9), source T-10 and test: `research-question-characters`
  (2,000, `scanner.ts` `QUESTION_CHARACTERS`), `research-random-characters` (20, `RANDOM_CHARACTERS`),
  `research-random-bits` (3.5, `RANDOM_BITS`), `research-slug-characters` (40, `src/research/requests.ts`
  `SLUG_CHARACTERS`). `docs/setup.md`'s generated table shows them.
- Change 4, `src/registry.ts` and `src/commands/research.ts` (new): the `research` object and module group
  ("questions for the research account, each naming its sources" since round 2, Decision 11 (b), after `workspace`),
  and the entry `research submit`: `public`,
  `change`, summary "queue a question whose sources it names, for the research account", one positional `question` of
  type `text`, no `ids`, refuses `GROUP_CONTEXT`, `MAX_JOBS`, `MODULE_OFF`, `NOT_A_PROJECT`, `NOT_COORDINATOR`,
  `RESEARCH_NO_SOURCE`, `RESEARCH_SECRET`, `RESEARCH_TOO_LONG`. The handler goes through the runner
  (`operationHandler`). The operation is `src/research/submission.ts` (new, Decision 10 (4)). Its validate, after the
  shared step's `MODULE_OFF`, does: `limenRoot`, `registeredCoordinator` (`NOT_COORDINATOR`), `scanQuestion`,
  `holdJobSlots(view, root, 1, "this question")`, the spool folder (`RESEARCH_NO_SPOOL`, an `environmentError`, exit 4,
  naming the folder), then `questionFolder` for the local day, held. The lock is `jobsLock(root)`, `again` is `null`
  (Decision 10 (3)). The success text is `queued <folder>: ` and the question's first line that holds a word, cut at a
  word (`fitted`) within the line width; `next` is null.
- Change 5, `src/research/requests.ts` (new):
  - the folder name `<local day>-<slug>`: the slug of `slugOf(withoutUrls(question))`, its words taken while the slug
    stays within 40 characters (a first word longer than 40 is cut there), or `question` when it has none (Decision 10
    (2)); `-2`, `-3`, … while `.limen/research/<name>.json` or `spec/research/<name>` of the project exists;
  - `queuedQuestions(root)`: the records of `.limen/research/*.json` in name order, each through a boundary validator
    (`version` 1, `folder` of lower-case letters and digits joined by `-` and equal to its file's name, `question`,
    `submitted` ISO time, `session` string or null, `state` `queued`); a damaged record throws BAD_DATA;
  - `queueQuestion`: `makeDurableFolder(.limen/research)`, the record (exclusive), then the request
    `<spool>/<project id>.<folder>.json` with `version`, `project`, `root`, `folder` and `question` (exclusive); a
    request that fails removes the record through `cleanedUp` (Decision 10 (9)). The record's `session` is the
    registration's newest session, or null (Decision 10 (1)).
  - `RESEARCH_SPOOL = "/var/spool/limen-research"`, and `LIMEN_RESEARCH_SPOOL` of kind `test` in `src/config.ts`.
- Change 6, `src/job/job-slots.ts`: `slotHolders` adds each queued question after the jobs, shown as `<folder>
  (research question)`. The message counts both: `1 job holds a slot` and `2 jobs hold a slot each` are unchanged;
  with questions it says `1 research question holds a slot` or `1 job and 1 research question hold a slot each`, and
  `until the owner raises maxJobs` while no job holds one (Decision 10 (10)).
- Change 7, `src/word-cut.ts`: `slugOf(text)`, the transform `writeNewTicket` held inline, which
  `src/spec/ticket-folders.ts` now calls; the research folder calls it too.
- Change 8, docs: `docs/commands.md`: the generated command list (the research module line), a section "Research
  questions" (the command, the coordinator and the module, the three scanner refusals, the slot, `RESEARCH_NO_SPOOL`,
  the two files and the folder name, and that nothing runs a queued question yet), `RESEARCH_NO_SPOOL` in the exit-code
  table's row 4, "Nineteen change commands" with `research submit`, and its null `next` after `STATE_CHANGED`.
  `docs/setup.md`: the modules paragraph names `limen research submit`, and the limits table has the four new limits.
  `src/project/modules.ts`'s comment: `research` has `limen research submit`, though nothing runs a queued question
  yet.
- `src/research/sources.ts` exports `withoutUrls(text)` (Decision 10 (5)): each `https?://\S*` match becomes a blank.
- Change 9, tests:
  - `test/research/scanner.test.ts` (new, 13): each refusal, the order, the registry's values. The fixtures of keys that
    refuse are base62 (20 and 32 characters), base64 with `+ / =`, base64url, and hex with other letters (`tok_`,
    `key-`, `shpat_`). The boundaries are 19 against 20 characters, and 3.42 against 3.52 bits.
    - Honest words with no digit pass: `getOwnPropertyDescriptors`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY`,
      `src/integrations/github-outbound.ts`, `java.util.concurrent.ConcurrentHashMap` and others.
    - Words with a digit pass under 20 characters or 3.5 bits: `v24.11.1`, `--test-concurrency=4` and others.
    - Honest words with a digit that refuse: `CanvasRenderingContext2D`, `@biomejs/biome@2.5.8`.
    - A 40-digit commit id, mixed-case hex and the words of a URL pass.
  - `test/cli/research.test.ts` (new, 13):
    - three success tests: the two files with their fields, the spool file's name and the text; `<date>-question`;
      `-2` from `spec/research/`, then `-3`;
    - a refusal test for each of `RESEARCH_TOO_LONG`, `RESEARCH_SECRET` (form, and random word), `RESEARCH_NO_SOURCE`,
      `RESEARCH_NO_SPOOL` (exit 4), `NOT_COORDINATOR` and `MODULE_OFF`, each with the snapshot of the project and the
      spool before and after;
    - `MAX_JOBS` for a submit and for a spawn while a queued question holds the last slot;
    - a request the spool refuses exits 4 with no record kept, and the next submit takes the slot.
  - The other test files: `test/integrations/secret-scan.test.ts` (seven OAuth samples, two lines of ordinary text);
    `test/research/sources.test.ts` (`withoutUrls`); `test/word-cut.test.ts` (`slugOf`);
    `test/limit-registry.test.ts` (the four limits); `test/help.test.ts` (the module line in both goldens);
    `test/registry.test.ts` (`research` among the objects); `test/config.test.ts` (`LIMEN_RESEARCH_SPOOL`).

## Proof

Each command was run from the repository root on the final code.

- AC-1: `node --test test/research/scanner.test.ts` → exit 0: tests 13, pass 13, fail 0.
- AC-2: `node --test test/cli/research.test.ts` → exit 0: tests 13, pass 13, fail 0, skipped 0.
- AC-3: `node --test test/integrations/secret-scan.test.ts test/limit-registry.test.ts test/registry.test.ts
  test/help.test.ts` → exit 0: tests 63, pass 63, fail 0.
- AC-4: `node --test --test-concurrency=4 --test-timeout=180000 test/cli/spawn.test.ts test/cli/ticket.test.ts` →
  exit 0: tests 232, pass 232, fail 0, skipped 0.
- AC-5: `npx tsc --noEmit` → exit 0, no output.
- AC-6: `npx biome check --error-on-warnings src/research src/commands/research.ts src/integrations/secret-scan.ts
  src/job/job-slots.ts src/limit-registry.ts src/registry.ts test/research test/cli/research.test.ts` → exit 0 (12
  files). `npx biome check --error-on-warnings .` → exit 0 (505 files).
- AC-7: `git grep -n "another thing" -- src/integrations/secret-scan.ts` → exit 1, no line.
- AC-8: `git grep -n "no command yet" -- src/project/modules.ts` → exit 1, no line.
- The scans and the tests beside the scope (D-161 (a)): `node --test --test-concurrency=4 test/structure.test.ts
  test/references.test.ts test/templates.test.ts test/registry.test.ts test/help.test.ts test/limit-registry.test.ts
  test/research/*.test.ts test/cli/research.test.ts test/integrations/secret-scan.test.ts
  test/integrations/github-outbound.test.ts test/word-cut.test.ts test/config.test.ts test/operation.test.ts` → exit 0:
  tests 279, pass 279, fail 0. The other starts that hold the job limit: `node --test --test-concurrency=4
  --test-name-pattern="MAX_JOBS|job limit|maxJobs" test/cli/continue.test.ts test/cli/group.test.ts
  test/runtime/resuming.test.ts test/cli/github.test.ts` → exit 0: tests 4, pass 4 (continue, group start and the
  seat sweep's resume keep their `MAX_JOBS` texts with jobs alone).
- After the last edit (`questionSlug` made private), again: `npx tsc --noEmit` → exit 0; `npx biome check
  --error-on-warnings .` → exit 0 (505 files); `node --test test/research/scanner.test.ts test/cli/research.test.ts
  test/integrations/secret-scan.test.ts test/limit-registry.test.ts test/registry.test.ts test/help.test.ts
  test/research/sources.test.ts test/word-cut.test.ts test/structure.test.ts` → exit 0: tests 209, pass 209, fail 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0 (44 files). The full gate was not run here (D-161 (a)); the main session runs it.
- Two failures came from this change while it was written, not from a flaky test:
  - The first structure run failed "T-25: outside src/job/id.ts no file of src/, hook/, bin/ or seat/ writes a pattern
    of a job id or its token, except the boot id" with `src/research/requests.ts:35: \d{4}-\d{2}-\d{2}-`. The record's
    folder pattern spelled the date. It is now lower-case letters and digits joined by `-`, and the folder must equal
    its file's name.
  - The first run of the spool test failed in its own `t.after` (`ENOENT: … chmod '…/spool'`), since the plant's
    cleanup had already removed the folder. The hook is gone; the test sets the mode back itself.

## Fails before

Tests written, source unchanged (HEAD `eccf3c83`), each file run alone with `node --test --test-reporter=spec <file>`:

- `test/research/scanner.test.ts` → exit 1, at its import: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '/…/src/research/scanner.ts' imported from /…/test/research/scanner.test.ts`.
- `test/cli/research.test.ts` → exit 1: tests 13, pass 0, fail 13, each `AssertionError [ERR_ASSERTION]: unknown
  command "research"` (`{"class":"usage","code":"UNKNOWN_COMMAND","next":"limen --help"}`).
- `test/integrations/secret-scan.test.ts` → exit 1: tests 2, pass 1, fail 1: "the scan names the form of each
  credential it finds anywhere in a text" (`Expected values to be strictly deep-equal`; the OAuth samples gave
  `undefined`).
- `test/research/sources.test.ts` → exit 1: `SyntaxError: The requested module '../../src/research/sources.ts' does not
  provide an export named 'withoutUrls'`.
- `test/word-cut.test.ts` → exit 1: `SyntaxError: The requested module '../src/word-cut.ts' does not provide an export
  named 'slugOf'`.
- `test/limit-registry.test.ts` → exit 1: tests 11, pass 10, fail 1: "the registry holds the research question's four
  limits, each with its value, unit and place in src/research/".
- `test/config.test.ts` → exit 1: tests 29, pass 28, fail 1: "the registry holds every name of R-015's inventory with
  the kind it gives, and no other name".
- `node --test test/help.test.ts test/registry.test.ts` → exit 1: tests 50, pass 45, fail 5: the four `limen --help`
  goldens and "A-084: the docs section of the public commands shows the modules header and every module [off]" (no
  research line).

`test/cli/spawn.test.ts` and `test/cli/ticket.test.ts` (AC-4) guard behaviour that stays: the spawn's `MAX_JOBS` text
with jobs alone, and a ticket's folder name.

The main session's run (D-146 (7)), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-200.fails` → exit 0: "test/config.test.ts, test/help.test.ts,
test/integrations/secret-scan.test.ts, test/limit-registry.test.ts, test/registry.test.ts,
test/research/sources.test.ts, test/word-cut.test.ts, test/cli/research.test.ts, test/research/scanner.test.ts fail
at HEAD (exit 1)". The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-200.gate` →
exit 0: tests 3807, pass 3807; the tools' tests 840, pass 840.

## Deviations from the ticket

- Decision 9 amends Change 1's entropy rule (a digit and a letter besides the two values). Decision 10's points are
  implemented as written there: the session, `<date>-question`, `again` null, `src/research/submission.ts`,
  `withoutUrls`, `slugOf` in `src/word-cut.ts`, `MODULE_OFF` from the shared step before `NOT_COORDINATOR`,
  `RESEARCH_NO_SPOOL` outside `refuses`, the record before the request with its removal, the `MAX_JOBS` wording, and
  the four edits beyond `## Change`'s files.
- The record's `folder` is validated as lower-case letters and digits joined by `-` and equal to its file's name, not
  by a date pattern: the job id's module alone may write the date's pattern (T-25 (2), the scan above).
- `docs/commands.md` also names `RESEARCH_NO_SPOOL` in the exit-code table's row 4 and says `research submit`'s
  `STATE_CHANGED` has a null `next`, so the page says what is true at this commit (D-121).
- The spool-refusal test skips under uid 0, where a folder of mode 0555 does not stop a write.

## Unmeasured

- The entropy rule's false refusals and misses on real questions: measured here only on the fixtures and on the
  first implementer's random samples (Decision 9); no `plan.md` → `## Measurement` ID covers it.
- The spool on the seat (`/var/spool/limen-research`, its owner and modes) is R-201's install; no `## Measurement` ID.

## Round 2 (Decision 11)

The two notes of review round 1 that `ticket.md` → Decision 11 settles, and what they force; no mechanism changes.

- (a) `src/research/scanner.ts`, the header (lines 1-9, rewrapped at 120 columns): `limen research submit` runs the
  scanner before a question is queued, so the coordinator learns of a refusal at once (R-200 Decision 1); "the second
  scan of every request of the spool by the research account's service, since a job of the agents' account can write
  there, is R-201's (D-251 (7))", in place of the present-tense "R-201's service on the research account runs it again
  on every request of the spool". The rest of the header is unchanged.
- (b) `src/registry.ts`: the research group's summary is "questions for the research account, each naming its
  sources" (was "questions answered from the sources they name"); its comment cites R-200 Decision 11 in place of
  Decision 6. The line no longer fits beside the 24-character usage within 100 characters, so the help generator puts
  it on the next line at an indent of 6, as for `picture` and `workspace`:
  `  limen research submit …` / `      [off] questions for the research account, each naming its sources`.
- What (b) forces: `test/help.test.ts`, the research line in both goldens (`MODULES_OFF`, `MODULES_GROUP_ON`) as those
  two lines, and the golden's comment cites Decision 11; `docs/commands.md`, the generated public list
  (`registry:public`) the same two lines.

Proof of round 2 (D-161 (a): the tests of the scope, not the full gate), from the repository root:

- `node --test --test-concurrency=4 test/help.test.ts test/registry.test.ts test/research/scanner.test.ts
  test/structure.test.ts test/references.test.ts` → exit 0: tests 151, pass 151, fail 0 (the goldens, the docs
  section's staleness test, and the comment and reference scans over the new header).
- AC-1: `node --test test/research/scanner.test.ts` → exit 0: tests 13, pass 13, fail 0.
- AC-3: `node --test test/integrations/secret-scan.test.ts test/limit-registry.test.ts test/registry.test.ts
  test/help.test.ts` → exit 0: tests 63, pass 63, fail 0.
- AC-5: `npx tsc --noEmit` → exit 0, no output.
- AC-6, with `test/help.test.ts` added: `npx biome check --error-on-warnings src/research src/commands/research.ts
  src/integrations/secret-scan.ts src/job/job-slots.ts src/limit-registry.ts src/registry.ts test/research
  test/cli/research.test.ts test/help.test.ts` → exit 0 (13 files).
- AC-7 and AC-8: both `git grep` → exit 1, no line.
- `node bin/limen --help` shows the two research lines above.
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- Fails before: no test was written first in this round, since both fixes change words, not a mechanism; the help
  goldens and the docs section's staleness test hold the new line, and at `HEAD` `test/help.test.ts` fails already
  (`## Fails before` above).
