<!-- PL: Wynik zmiany hooka tools/decision-guard.mjs według D-250 (4) i Decyzji 1–7 ticketu (szkic implementera po
rundzie poprawek 2, ostatniej). Stop blokuje pytanie bez nagłówka Q-NNN albo bez własnej linii `Pełna odpowiedź:` oraz
rekomendację z listą opcji bez tej linii, a każda blokada pytania bez potwierdzonego sprawdzenia (także bez numeru
i za samą formę) podaje procedurę sprawdzenia; push o decyzji bez numeru Q jest odrzucany razem z tą procedurą; każdy
zadany numer wymaga niezależnego sprawdzenia arkusza przez subagenta (na pierwszym planie, nie fork) po poprzednim
pytaniu, którego polecenie wymienia ten numer. 129 testów przechodzi; na kopii z `HEAD` pada 27, na hooku sprzed
rundy 1 padały 4 testy F1 i F2, a na hooku sprzed rundy 2 padają 3 testy F3. Próba na prawdziwych wiadomościach:
jeden znany fałszywy alarm. Stan: zrobiony, recenzja PASS w rundzie 3. -->

# Outcome: the decision guard lets no question pass outside its form, and none before an independent check (D-250 (4))

## Done

- Round 2 (the fix F3, `ticket.md` → Decision 7): every `Stop` block now gives the procedure of Change 3 whenever a
  question of the message has no verified check, also when the block is for the form, a missing marker or a missing
  heading. So the one correction a turn allows can include the check (the case of D-250 (3)).
  - `markerMissing` returns its block lines and `withoutId`, the number of questions with no id: each question (a
    segment that ends at a marker) with no question heading, and the text after the last marker when it holds a
    recommendation beside two option lines and no heading. A question without an id cannot have its check.
  - `decideStop` adds `CHECK_PROCEDURE` to a block when `withoutId` is above 0, when an asked id has no check
    (`check.missing`, as before), or when the check of an asked id cannot be verified (`check.note`: no
    `transcript_path`, or a transcript that does not read; Deviation 9). A block for the form alone of a question whose
    id has a verified check does not give the procedure. The warning after one correction (`stop_hook_active`) is
    unchanged.
  - The `/* PL: … */` summary, the usage comment and the comment of `CHECK_PROCEDURE` say so.

- `adrian-rebuild/tools/decision-guard.mjs`:
  - Change 1 (a) and Decisions 2 and 4:
    - `headingId` reads a question heading: a line outside a code fence that starts with `Q-<digits>` and holds a `?`.
      Before the id it allows one Markdown heading marker (`#` to `######` and a space, `HEADING_MARKER`), then what
      `LEAD` allows. The labels still use `LEAD` alone.
    - `isOption` reads an option line: a list item whose text (after `LEAD`) starts with `(`, one letter or digit, and
      `)`.
    - `messageParts` cuts the message at its marker lines into questions and `rest`.
    - `markerMissing` names three kinds of gap:
      - a question with no heading: `- question N: no question heading; …`;
      - each heading but the last in one question: `- Q-201: no … line of its own; question 1 holds Q-201, Q-202`;
      - in `rest`, each heading (`- Q-201: no \`Pełna odpowiedź:\` line after it`), or, when `rest` has no heading, a
        line with `rekomend` (any case) beside two or more option lines (`- the message holds a recommendation and 2
        option lines but no … line`).
    - `decideStop` puts these parts together with the form parts of D-163 and D-187 and the check parts below into one
      block, under "a decision question in your last message is not ready to ask:". The block asks for the form, the
      heading and the marker (`QUESTION_REQUEST`) when a form or marker part is missing, and gives the check procedure
      when a question has no verified check (since round 2, the first item above). It still blocks once a turn; while
      `stop_hook_active` is set it warns instead.
    - `decideTool` refuses a push whose message matches `/decyz|rekomend|pyta[nń]/i` but names no `Q-NN`, before it
      reads the transcript. The message is the ticket's sentence plus a hint (`PUSH_WITHOUT_ID`), then the procedure
      of Change 3 (`CHECK_PROCEDURE`, Decision 6).
  - Change 2 and Decisions 1, 3 and 5:
    - `checkOf` takes a completed call as a check only when all of these hold:
      - its name is `Agent`;
      - its `subagent_type` is not `fork`;
      - its `run_in_background` is neither `true` nor `"true"`;
      - its prompt holds `D-250 question check`.
      It returns the sheet paths the prompt names (`adrian-rebuild/.night/sheets/Q-<n>.md`) and the ids the prompt
      names as words of their own: the `Q-<digits>` words left after the sheet paths are taken out (Decision 5,
      Deviation 7).
    - `uncheckedIds` builds the window from `completedCalls` (completed, not an error, main session). The window starts
      after the last line that does not read, or the last decision question by `isQuestion`. A push whose ids are all
      among the ids asked now is skipped as the same question (`sameQuestion`, Decision 1). Writes of `questions.md`
      always start a window. It reads each named sheet now, once a run (`sheetHeadings`, `sheetText`); a sheet that
      does not read adds no heading and gives `cannot read <path>: <code>`. An asked id is covered only when one check
      names it and one of that check's sheets holds its heading (Decision 5). It returns the asked ids no check
      covers. Each one's block line ends "a check counts for Q-201 only when its prompt names Q-201 beside the path
      of a sheet that holds its heading".
    - At `Stop`, `stopCheck` asks for the ids of every question heading in the message. It reads the transcript only
      when the message asks an id. With no `transcript_path`, or a transcript that does not read, it gives a note,
      "the check of Q-201 was not verified: …". That note is a warning (exit 0) when nothing else is missing, and one
      more line of the block or warning otherwise.
    - `pushCheckReason` gives the same check for a push that names `Q-NN`. It joins the D-083 reason in one block
      (exit 2). A write of `questions.md` keeps today's rules.
  - Change 3 and Decisions 5 and 6: `CHECK_PROCEDURE` spells the procedure out in the block. It covers writing the
    sheet to `adrian-rebuild/.night/sheets/<first Q-NNN>.md`, and starting a fresh subagent in the foreground, not a
    fork, whose prompt holds the check's words, every Q-NNN it checks, the sheet's path and the four sources' paths.
    It lists the four things the subagent reports with evidence, then: fix the sheet or say why not, then ask. The
    refusal of a decision push without an id ends with it too (Decision 6).
  - Change 4: the `/* PL: … */` summary and the usage comment say what (a) and (b) check. They also say that the hook
    proves the check ran, not that its findings were used. Since round 1 they also say that the check's prompt names
    each id it checks, and that the refusal of a push without an id gives the procedure.
- `adrian-rebuild/tools/test-decision-guard.mjs`:
  - 31 new tests, 2 of them from round 1 (Decision 5) and 2 from round 2 (Decision 7). Round 1 also added one
    assertion to each of two tests: `D-250: a push about a decision without a question id is refused` asserts the
    procedure in stderr (Decision 6), and `D-250: a question without an independent check blocks and spells the
    procedure out` asserts "every Q-NNN it checks" (Decision 5).
  - Round 2 (Decision 7): `a recommendation with two option lines and no Pełna odpowiedź: line blocks` and `a question
    without its question heading blocks` each assert the procedure in stderr. Two new tests: `a block for the form
    alone of a question whose id has its check does not give the check's procedure`, and `a block for the form of a
    question whose check cannot be verified gives the check's procedure` (Deviation 9). The procedure's pattern is one
    constant, `PROCEDURE`; the Decision 6 assertion uses it too, with the same pattern as before.
  - The fixtures changed so that the 98 existing tests keep their results (Deviations 1 and 2).
  - Since round 1, the fixture `check()` names in its prompt every id its sheet holds, unless `names` gives the ids.
    Three tests name only Q-201, so that each still turns on its own mechanism: the sheet without the heading, the
    prompt without the check's words, and the sheet that does not read.
  - Every test that runs the hook on a transcript runs a copy of the tool in a temporary root (`BASE`, or `repo()` as
    before), so sheets are fixtures and the real `adrian-rebuild/.night/` is never read.

## Proof

| Criterion | Command | Exit | Result |
|---|---|---|---|
| AC-1 | `node --test adrian-rebuild/tools/test-decision-guard.mjs` | 0 | tests 129, pass 129, fail 0 |
| fails before | the same test file against a copy of `HEAD`'s tool (`## Fails before`) | 1 | tests 129, pass 102, fail 27 |
| fails before round 1 | the round-1 test file against the guard as reviewed in round 1 (`## Fails before`) | 1 | tests 127, pass 123, fail 4 |
| fails before round 2 | the same test file against the guard as reviewed in round 2 (`## Fails before`) | 1 | tests 129, pass 126, fail 3 |
| AC-2 | `node adrian-rebuild/tools/check.mjs` | 0 | `… PL summaries: 847 files; ticket folders: 188; changes: 188 entries; 0 errors` (with this file) |
| AC-3 | `npx biome check --error-on-warnings adrian-rebuild/tools/decision-guard.mjs adrian-rebuild/tools/test-decision-guard.mjs` | 0 | `Checked 2 files in 325ms. No fixes applied.` |

`npx tsc --noEmit` does not apply to these `.mjs` tools. The full gate was not run (D-161 (a)).

Cases of `## Change` 5 and the Decisions, with their tests:

| Case | Test |
|---|---|
| Stop: heading, no marker | `D-250: a question heading without its Pełna odpowiedź: line blocks` |
| Stop: `rekomendacja` and two option lines, no marker | `a recommendation with two option lines and no Pełna odpowiedź: line blocks` |
| Stop: two headings in one segment | `a question with two question headings blocks and names the one without its own line` |
| Stop: status with `zgodnie z rekomendacjami` | `a status message quoting zgodnie z rekomendacjami passes, and with two option lines it blocks` |
| Stop: heading in a code fence | `a question heading inside a code fence is no question, and outside it blocks` |
| Stop: no check | `D-250: a question without an independent check blocks and spells the procedure out` |
| Stop: check after the previous question | `a check after the previous question passes` |
| Stop: fork | `a fork is no check` |
| Stop: check before the previous question | `a check before the previous question does not count` |
| Stop: check without its result | `a check without its result does not count` |
| Stop: sheet without the id's heading | `a check of a sheet without the question's heading does not count` |
| PreToolUse: decision push, no `Q-NN` | `D-250: a push about a decision without a question id is refused` |
| PreToolUse: `Q-NN`, search, no check | `D-250: a push of a question after the search but without a check is refused` |
| PreToolUse: search and check | `a push of a question after the search and the check passes` |
| PreToolUse: no decision word, no id | `D-083: a push without a question id passes` (existing, unchanged) |
| Decision 1 | `a push of the same question opens no new window for the check, and a push of another question does`; `a reminder push of the same question needs no second check, and after another question it does` |
| Decision 2 | `one Markdown heading marker may stand before a question heading`; `D-187: Fact 4 as sent …` (its `## Q-122` and `## Q-123` now need, and get, a check) |
| Decision 3 | `a check run in the background does not count` (`"true"` and `true`) |
| Decision 4 | `a question without its question heading blocks` |
| Decision 5 (F1): a check whose prompt names the sheet but not the asked id blocks; one naming both passes | `a check counts only for the question ids its prompt names` (the review's case: a sheet holding Q-201 and Q-202, a check naming only Q-201); `a question id in the sheet's path is not named by the prompt` (Deviation 7); the procedure's "every Q-NNN it checks" in `D-250: a question without an independent check blocks and spells the procedure out` |
| Decision 6 (F2): the refusal of a decision push without an id ends with the procedure | `D-250: a push about a decision without a question id is refused` (its second assertion) |
| Decision 7 (F3): the blocks of a recommendation with two option lines and no marker, and of a question without its heading, give the procedure | `a recommendation with two option lines and no Pełna odpowiedź: line blocks` and `a question without its question heading blocks` (their procedure assertions) |
| Decision 7 (F3): a block for the form alone of a question whose id has a verified check does not repeat the procedure | `a block for the form alone of a question whose id has its check does not give the check's procedure` |
| Decision 7 (F3), "verified": a block for the form of a question whose check cannot be verified gives the procedure | `a block for the form of a question whose check cannot be verified gives the check's procedure` (Deviation 9) |
| Change 2, "has its tool result" | `a check whose result is an error does not count` |
| Change 2, prompt words | `a check whose prompt lacks the check's words does not count` |
| Change 2, "between them" | `the sheets of several checks hold the asked ids between them` |
| Change 2, unreadable sheet | `a sheet that does not read is named in the block` |
| Change 2, once a turn | `after a block a question still without its check passes with a systemMessage` |
| Change 2, no transcript | `a question with no readable transcript passes with a systemMessage` |
| Decision 4, reading the transcript | `a message that asks no question id does not read the transcript` |
| Change 1, "the form it needs" | `the block asks for each question with its heading and its own Pełna odpowiedź: line` |

Trial on real messages (read-only, nothing written). I ran the `Stop` branch on every distinct main-session assistant text block in this project's local Claude Code transcripts. Each run had no `transcript_path`, so the check could only warn, and blocks came from the form, the heading and the marker alone. Texts with no `rekomend`, no marker and no line holding both `Q-<n>` and `?` cannot trigger anything, so they were counted as passing without a run.

- **The 25 most recent transcripts (2026-12-06 to 2026-12-10):** 1,029 texts. 1,019 pass silently, 2 warn (questions in the full form, check not verified) and 8 are blocked:
  - the two sheets of D-250 (3): 2026-12-09T19:38Z, the R-079 sheet with a recommendation and 8 option lines, and 19:55Z, Q-159 to Q-162 with no marker;
  - two decision messages that end with "Pełna odpowiedź to …" rather than the marker (2026-12-08T19:27Z, 2026-12-09T10:18Z);
  - three gate-5.6 and stage-6 questions with a marker but no `Q-NNN` heading (Decision 4);
  - one false positive: 2026-12-10T07:17Z, a message that explains this change with list items `(a)` and `(b)` and the word "rekomendację".
- **All 165 local transcripts:** 5,941 texts. 5,798 pass, 3 warn and 140 are blocked:
  - 72 hold a question heading or a recommendation with option lines outside a marker. I read the trigger lines of 8 of them: 7 are decision questions and 1 is the false positive above.
  - The other 68 have markers but lack a heading (Decision 4) or parts of the form. Before D-163 and D-250, the guard checked none of these.

The trial ran before round 2. Round 2 changes the text of a block, not which messages block or warn (the exit code
depends on the same lines as before), so these counts stand.

## Fails before

The final test file, run against a copy of `HEAD`'s tool (`5bb439b5`) in a temporary directory, from the repository root
(I ran it with a scratch directory in place of `mktemp -d`):

```
T=$(mktemp -d) && mkdir -p "$T/adrian-rebuild/tools" \
  && git show HEAD:adrian-rebuild/tools/decision-guard.mjs > "$T/adrian-rebuild/tools/decision-guard.mjs" \
  && cp adrian-rebuild/tools/test-decision-guard.mjs "$T/adrian-rebuild/tools/" \
  && node --test "$T/adrian-rebuild/tools/test-decision-guard.mjs"
```

Exit 1: `tests 129, pass 102, fail 27` (the test file of round 2; with the round-1 file it was `tests 127, pass 101,
fail 26`).

- **The 98 existing tests all pass,** with their changed fixtures (Deviations 1 and 2). They also passed against the unchanged tool before I made the change: `tests 98, pass 98`.
- **22 of the 27 failures are a block that `HEAD` does not raise:** `AssertionError … 0 !== 2`. `HEAD` passes:
  - a heading or a recommendation with no marker;
  - a segment with two headings, or with none;
  - `## Q-201 …?`;
  - a decision push with no id;
  - every message or push with no check, or with a fork, a call before the previous question, a call without a result or with an error result, a background call, a prompt without the check's words, a prompt without the asked id, a sheet without the heading, or an unreadable sheet.
- **2 fail with `SyntaxError: Unexpected end of JSON input`:** `HEAD` writes no `systemMessage` for an unchecked question after a block, nor for a missing transcript.
- **2 fail on a regular expression against an empty stderr:** the heading-and-marker request, and the second half of the reminder-push test.
- **1 fails on a regular expression against `HEAD`'s form block:** `a block for the form of a question whose check cannot be verified gives the check's procedure`. `HEAD` blocks for the form but names no check (`/- the check of Q-201 was not verified: the Stop input has no transcript_path/`).
- **4 new tests pass at `HEAD` (Deviation 4):** `a check after the previous question passes`, `a push of a question after the search and the check passes`, `a message that asks no question id does not read the transcript` and, from round 2, `a block for the form alone of a question whose id has its check does not give the check's procedure`.

### Round 1: the fixes F1 and F2

I wrote the tests of Decisions 5 and 6 first and ran the test file against the guard as it stood after the first round,
before my fix. That guard is the one in `node_modules/.rebuild-review/decision-check.diff`: its `checkSheets` and its
`return block(PUSH_WITHOUT_ID);` are in that diff. I copied it to `$T/adrian-rebuild/tools/` in a scratch directory
`$T` before my first edit, put the final test file beside it, and ran:

```
node --test "$T/adrian-rebuild/tools/test-decision-guard.mjs"
```

Exit 1: `tests 127, pass 123, fail 4`. The 123 that pass include every test whose fixture changed in round 1. The 4
that fail are the new and changed tests, each for the expected reason:

- `D-250: a push about a decision without a question id is refused`: `The input did not match the regular expression
  /adrian-rebuild\/\.night\/sheets\/<first Q-NNN>\.md.*"D-250 question check"/s. Input: 'decision-guard: a push about
  a decision names its question ids (Q-NNN, D-250 (2)); name each question it is about, as in "Q-NNN: …".\n'`. The
  refusal gave no procedure (F2).
- `D-250: a question without an independent check blocks and spells the procedure out`: `The input did not match the
  regular expression /whose prompt holds "D-250 question check", every Q-NNN it checks, the sheet's path/`. The
  procedure said `whose prompt holds "D-250 question check", the sheet's path and …` (F1's block text).
- `a check counts only for the question ids its prompt names`: `AssertionError … 0 !== 2`. A check naming only Q-201
  covered Q-202 too, because its sheet held Q-202's heading (review note 1).
- `a question id in the sheet's path is not named by the prompt`: `AssertionError … 0 !== 2`. A prompt naming only
  `adrian-rebuild/.night/sheets/Q-201.md` covered Q-201.

The same file against the fixed guard: exit 0, `tests 127, pass 127, fail 0`.

### Round 2: the fix F3

Before my first edit I copied the guard as reviewed in round 2 (the one in
`node_modules/.rebuild-review/decision-check.diff`, whose `decideStop` adds `CHECK_PROCEDURE` only when
`check.missing.length > 0`) to `$T/adrian-rebuild/tools/` in a scratch directory `$T`. I then wrote the assertions of
Decision 7 and the two new tests, put the test file beside that copy, and ran:

```
node --test "$T/adrian-rebuild/tools/test-decision-guard.mjs"
```

Exit 1: `tests 129, pass 126, fail 3`. Each of the 3 fails on `The input did not match the regular expression
/adrian-rebuild\/\.night\/sheets\/<first Q-NNN>\.md.*"D-250 question check"/s`: the block holds the form request and
no procedure (F3).

- `a recommendation with two option lines and no Pełna odpowiedź: line blocks`. Input: `'decision-guard: a decision
  question in your last message is not ready to ask:\n- the message holds a recommendation and 2 option lines but no
  \`Pełna odpowiedź:\` line\nWrite each question named here again, whole, in one message, in this form: … (D-250 (2),
  (4) (a)).\n'`.
- `a question without its question heading blocks`. Input: `'… not ready to ask:\n- question 1: no question heading;
  a question starts with a line that begins with its id and holds its question, such as "**Q-NNN: …?**" (D-250
  (2))\nWrite each question named here again, … (D-250 (2), (4) (a)).\n'`.
- `a block for the form of a question whose check cannot be verified gives the check's procedure`. Input: `'… not
  ready to ask:\n- question 1: 1 pair of \`Zalety:\` and \`Wady:\` lines; …\n- the check of Q-201 was not verified:
  the Stop input has no transcript_path\nWrite each question named here again, … (D-250 (2), (4) (a)).\n'`.

The fourth test of round 2, `a block for the form alone of a question whose id has its check does not give the check's
procedure`, passes before the fix as well: it guards against the procedure in a block that needs none (Deviation 4).
The same file against the fixed guard: exit 0, `tests 129, pass 129, fail 0`.

## Deviations from the ticket

1. The existing tests that run the hook on a transcript now run a copy of the tool in a temporary root, `BASE`, made
   once by `repo()`. The check reads its sheets from the tool's root, and the tests must not read the real
   `adrian-rebuild/.night/sheets/`. `read`, the Grep tests, the absolute-path test and the `questions.md` write
   fixture name paths in `BASE`. Every result is unchanged.
2. Fixtures that now need the new parts:
   - `ask` (the push of Q-36 in the D-083 tests) and the torn-line transcript end with a check of a Q-36 sheet, so
     those tests turn on the search alone.
   - `stop()` adds a check of a sheet holding the message itself, so the form tests turn on the form alone; `stopAfter`
     takes explicit entries.
   - `polish()` starts each question with a heading (Decision 4). The second question of `a malformed second question
     blocks and is named` uses Q-202.
   - The comment saying that the `Stop` branch never reads the transcript is gone (Decision 2). The comment above the
     fault-injection test now also says that the branch names its own read failures.
3. Tests beyond Change 5's list: the rows "Decision 1" to "Decision 4" and "Change 1" or "Change 2, …" of the table
   above. Each covers a mechanism that the ticket or its Decisions name.
4. Three new tests pass at `HEAD`, as listed in `## Fails before`. They check that the new mechanisms accept the
   right input, which `HEAD` does trivially since it blocks nothing there. Two tests that check a pass also carry a
   second assertion that fails at `HEAD` (the status message with two option lines, and the heading outside a fence),
   as in `evidence/decision-form/outcome.md` → Deviation 3. Change 5's "a push with no decision word and no id passes
   as today" is the existing test `D-083: a push without a question id passes`, not a new copy.
5. Readings where the ticket is silent (besides those Decision 4 confirms):
   - The `?` of a heading may stand anywhere on its line. The heading marker stands at the start of the line, before
     what `LEAD` allows (leading spaces included).
   - An option's letter is ASCII. Emphasis after the list marker is allowed (`- **(b)**`).
   - "A line with `rekomend`" is a line outside a code fence.
   - The ids that need a check include the headings after the last marker, which also block for their missing marker.
   - A sheet path counts wherever it stands in the prompt (inside an absolute path too) and is read from this
     repository's root.
   - The refusal of a decision push with no id comes before the transcript is read.
   - Unreadable sheets are named only when an id lacks its check.
6. The headline of a `Stop` block changed from "lacks parts of the form of D-163" to "is not ready to ask", and the
   warning to "is still not ready to ask after one correction, so the turn ends". One message now names form, marker
   and check parts. The existing tests match on the parts and the request, so their results did not change.
7. Round 1, readings of Decision 5 where it is silent:
   - **An id inside a sheet's path is not named.** Decision 5 lists three things in the prompt: the id "as a word",
     `D-250 question check`, and the sheet's path. So I read the id as a word of its own, beside the path. The guard
     takes the sheet paths out of the prompt before it looks for ids. A sheet is named after its first question
     (`<first Q-NNN>.md`), so its first id must be named on its own too, as the procedure says ("every Q-NNN it
     checks"). Test: `a question id in the sheet's path is not named by the prompt`.
     - Cost: a check prompt that a session writes from the old procedure, naming only the sheet's path, blocks once.
       The block line then names the rule.
     - The other reading, where the id in the path counts, would let a check of a one-question sheet name only the
       path. It would not reopen the gap of review note 1, because an added question has a new id that differs from
       the sheet's name. If the main session prefers it, the change is one line (`checkOf` matches ids in the whole
       prompt), and that test goes.
   - **The id and the heading come from one check.** "Its `Agent` prompt holds that id … and the sheet holds that
     id's heading": the sheet is one that the same check names, so one check's named id is not covered by another
     check's sheet. Several checks still cover the asked ids between them (Change 2).
8. Round 1, beyond Decisions 5 and 6:
   - The block line for each unchecked id now ends "a check counts for Q-201 only when its prompt names Q-201 beside
     the path of a sheet that holds its heading". A session whose check named only the sheet then sees why the check
     did not count (z. 12). The push refusal for a missing check keeps "not checked: Q-36." and the procedure.
   - `a question id in the sheet's path is not named by the prompt` is one test beyond Decision 5's list. It covers
     the reading of Deviation 7.
9. Round 2, readings of Decision 7 where it is silent:
   - **A question without an id** is a segment that ends at a marker and holds no question heading, or the text after
     the last marker when it holds a recommendation beside two option lines and no heading. These are the two
     questions of the message that `markerMissing` reports without an id, so neither can have its check.
   - **"Verified" is read as written:** when the transcript cannot be read (no `transcript_path`, or a file that does
     not read), no asked id has a verified check. A block for the form then gives the procedure too. Test: `a block for
     the form of a question whose check cannot be verified gives the check's procedure`, one test beyond Decision 7's
     list.
     - Cost: a session that ran its check but whose transcript does not read may run it again. The ticket treats a
       `Stop` input without a readable transcript as a fault the session cannot fix (Change 2), not as the normal
       input; how often it happens live is part of open point 2.
     - With nothing else missing, the unverified check stays a warning (exit 0), as before; there is no block to
       carry the procedure.
   - **Only blocks give the procedure.** The warning while `stop_hook_active` is set ends the turn and reaches Adrian,
     not the session, so it is unchanged.

## Open points

1. **False positives the ticket's Risk accepts, each blocked once a turn:**
   - a message that explains options `(a)` and `(b)` beside a word with `rekomend` (the trial's 2026-12-10T07:17Z
     message);
   - a push that says it holds no decision, such as "bez pytań" or "bez decyzji", matches `/decyz|pyta[nń]/i` and is
     refused, so the session has to reword it.
2. `unmeasured` (no M-NN: a rebuild tool, not Limen): how Claude Code handles the check live is read from real
   transcripts of 2.1.341, not run here. That covers:
   - that the `Agent` calls of a turn are in the transcript when the `Stop` hook runs (the 2026-12-04T10:15Z
     transcript shows the final message written before the hook's feedback);
   - the field names `subagent_type` and `run_in_background` (the latter the string `"true"`);
   - that a background call gets a result at launch.

   The first live question after the commit settles them.
3. A question in an earlier text block of a turn whose last message holds none is still not seen at `Stop`, which reads
   `last_assistant_message` only (`evidence/decision-form/ticket.md` → Decisions 1). A push naming its `Q-NNN` is
   still checked.
4. The window of the check uses the guard's existing boundaries: completed pushes naming `Q-NN`, writes of
   `questions.md`, and lines that do not read (Fact 3, Decision 1). A question asked only by a message is no
   boundary. So two questions checked together and asked in two messages with no push between share their checks, as
   does a reworded question of the same id (Decision 1's accepted cost).
5. No registration changes. `.claude/settings.local.json` and `.claude/agents/` were not touched.
6. Review note 3, rejected in `review.md` and kept open here: a fork is detected only as `subagent_type === "fork"`.
   A fork recorded another way would count as a check. The Agent tool's schema names a fork exactly so, and a call
   without `subagent_type` starts a fresh general-purpose agent. The live shape is part of open point 2.
7. Review note 4, rejected in `review.md` for this change and kept open here: a question written wholly inside a
   blockquote has no question heading and no option lines, so it passes unchecked. `HEAD` did not see one either.
   Catching it would make a status message that quotes a past question in a blockquote need a marker, a false
   positive on a form the sessions use to quote.
8. The hook proves that a check's prompt named an id, not that the subagent checked that question. It proves the
   check ran, not how it was done or whether its findings were used (Out of scope; D-250 (4)).
9. A false positive of open point 1 (a status message with `(a)` and `(b)` beside a word with `rekomend`) now also
   gets the procedure in its block, since it reads as a question without an id (Decision 7). The session can still
   answer it by rewording the message, which passes at the next `Stop` once it holds no decision content; a session
   that follows the procedure instead runs one needless check.
10. Review round 3, note 1 (D-092: the fix rounds are spent, and no planned ticket rewrites this tool): when the text
    after the last marker holds a question heading and also an unheaded recommendation beside two option lines, it is
    not counted as a question without an id (`after.length === 0`, `decision-guard.mjs`), so with the heading's id
    checked the block leaves the procedure out; a contrived case the hook cannot tell from one question.
11. Review round 3, note 3: the header comment's Polish summary breaks a line in the middle of a sentence ("…dla
    Adriana. Hook dowodzi" / "szukania, …"); cosmetic, for the next change of this tool.
