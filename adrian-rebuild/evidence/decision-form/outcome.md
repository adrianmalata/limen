<!-- PL: Wynik zmiany hooka tools/decision-guard.mjs według D-163: forma pytania o decyzję w nowym
wpisie `.night/questions.md` (PreToolUse, po angielsku) i w ostatniej wiadomości tury z linią `Pełna odpowiedź:`
(nowe zdarzenie Stop, po polsku), jedna reguła formy dla obu języków; po rundzie 1 recenzji poprawki F1–F3 (test
D-083 z jednym powodem blokady, wskazania na ticket ze ścieżką, błąd wewnętrzny gałęzi Stop ostrzega zamiast
blokować). 91 testów przechodzi; na kopii narzędzia z `HEAD` (e818ddf) każdy z 28 nowych testów pada, a każdy z 63
dawnych przechodzi. Próba na 34 prawdziwych wiadomościach z markerem: 8 napisanych w formie D-163 przechodzi, 26
wcześniejszych jest blokowanych. Recenzja PASS w dwóch rundach; wpis Stop w `.claude/settings.local.json` dodaje
Adrian. -->


# Outcome: the decision guard checks the form of a decision question (D-163)

## Done

- `adrian-rebuild/tools/decision-guard.mjs`:
  - (a) one form rule for both languages, `formMissing(text, form)`, with the label sets `FORMS.english` (`Pros:`,
    `Cons:`, `recommend`, `after weighing the pros and cons`) and `FORMS.polish` (`Zalety:`, `Wady:`, `rekomend`,
    `po zważeniu zalet i wad`). `readLines` skips fence lines and the lines inside a fenced code block (`` ``` `` or
    `~~~`; a closing fence has the same character, at least the same length and nothing after it) and reads a label
    after leading spaces, one list marker (`-`, `*`, `+`, `N.`) and emphasis (`**`, `__`), case-sensitive.
    `orderMissing` checks that the labels alternate, pros first, in at least two pairs. `labelContent` takes the rest
    of the label's line with emphasis removed or, when that is empty, a list item on the next non-blank line indented
    deeper than the label's line. A content that is only `none` or `brak` (punctuation aside, any case) lacks its
    reason. One line has to hold the recommendation word and the weighing phrase (case-insensitive). Each missing part
    names its label and its number (`` `Wady:` no. 2 has no `Zalety:` before it ``, `1 pair of …`,
    `` `Wady:` no. 2 says only `brak.` ``, `no line holds both …`).
  - (b) `PreToolUse`, a `Write` or `Edit` of `questions.md`: `entryReason` splits the written text (`content` or
    `new_string`) into entries from a line `## Q-<n>` to the next line that starts with `## `. It checks each entry
    whose id no entry of the file on disk has, in English. A missing file makes every entry new. A file that cannot be
    read for any other reason blocks (`cannot read adrian-rebuild/.night/questions.md: <code>`). One block message
    names the sources not searched and the form's missing parts (`- Q-124: …`, one per line), then the form with its
    labels spelled out.
  - (c) `Stop` (`hook_event_name` `Stop`, dispatched before the `tool_name` check): `messageQuestions` cuts the
    message at each line that starts with `Pełna odpowiedź:` (read as in (a)), and text after the last marker is no
    question. No marker gives exit 0 with no output. When parts are missing and `stop_hook_active` is not `true`, the
    hook exits 2. Its stderr gives `- question N: …` per missing part and asks for each named question again, whole,
    in one message, with the form's example line, labels and `brak, bo …` spelled out. When `stop_hook_active` is
    `true`, the hook exits 0 and stdout is `{"systemMessage":"decision-guard: … after one correction, so the turn
    ends: …"}`. When `last_assistant_message` is not a string, the hook exits 0 with a `systemMessage` that says the
    form was not checked. The branch never reads the transcript.
  - (d) The PL summary and the usage comment name both events, the form in each language and the one block a turn.
- `adrian-rebuild/tools/test-decision-guard.mjs`: 28 new tests, all run as Claude Code runs the hook (stdin JSON,
  exit code, stderr, stdout). A test that writes `questions.md` runs a copy of the tool in a new temporary root
  (`repo()`) with its own fixture file or none, never the real file. Every `Stop` test sends a `transcript_path` that
  names no file. Case (a) is Fact 4's message quoted as data (both questions, the table, the bold labels, the nested
  `Wady:` items, the paragraph after the last question).
- Review round 1 fixes (`ticket.md` → Decision 7):
  - F1: the fixture of `D-083: a write of questions.md without a search is blocked` is a well-formed entry
    (`entry("Q-36")`), so the missing search is the only reason it blocks. Its stderr names the four sources and no
    form part. The English entry fixtures (`OLD_ENTRY`, `WEIGHING`, `ENGLISH_OPTIONS`, `entry`) moved above the first
    test, so the D-083 test can use them.
  - F2: the three comments of `decision-guard.mjs` that pointed at "`ticket.md` → Decisions N" name
    `evidence/decision-form/ticket.md`. The two test-file comments that named "Fact N of the ticket" now name
    `evidence/decision-form/ticket.md` → Problem, Fact N too (Deviation 7).
  - F3: in `decide`, an error thrown while `decideStop` checks a message exits 0 with
    `{"systemMessage":"decision-guard: the form of a decision question was not checked: internal error: <message>"}`
    (Decisions 6 and 7). An input that is not JSON still exits 2 (`an unreadable hook input blocks`), and every other
    error still exits 2 through the shared handler. `errorText` gives the error's message to both handlers. Test:
    `an error while the Stop branch checks a message passes with a systemMessage naming it`. The `Stop` branch does
    only string work, so no message makes it throw. The test therefore injects the fault: it runs the tool with
    `node --require <preload>`, where the preload makes `String.prototype.split` throw on a text that holds a
    sentinel, and only the message holds it. The tool is not changed for the test.
  - The PL summaries and the usage comment of the tool name the warning on an internal error of the `Stop` branch.

## Proof

| Criterion | Command | Exit | Result |
|---|---|---|---|
| AC-1 | `node --test adrian-rebuild/tools/test-decision-guard.mjs` | 0 | tests 91, pass 91, fail 0 |
| AC-2 | the same test file against a copy of `HEAD`'s tool (`## Fails before`) | 1 | tests 91, pass 63, fail 28 |
| F3 | the same test file against the round-1 tool (`## Fails before`) | 1 | tests 91, pass 90, fail 1 (the F3 test) |
| AC-3 | `npx biome check --error-on-warnings adrian-rebuild` | 0 | `Checked 36 files … No fixes applied.` |
| AC-3 | `node adrian-rebuild/tools/check.mjs` | 0 | `… PL summaries: 437 files; ticket folders: 88; changes: 88 entries; 0 errors` |

`npx tsc --noEmit` does not apply: `tsconfig.json` includes only `src/`, `hook/`, `seat/` and `test/`. The full gate
was not run (D-161 (a)).

Cases of `## Change` 2 and their tests:

| Case | Test |
|---|---|
| (a) | `D-163: a decision message in the form of Fact 4 passes` |
| (b) | `a message without a Pełna odpowiedź: line passes with no output` |
| (c) | `a marker inside a fenced code block is no question`; `a marker after a backtick is no question`; `a marker after a closed code fence ends a question` |
| (d) | `an option without its Wady: line blocks` |
| (e) | `a Wady: line before its Zalety: line blocks` |
| (f) | `a question with one pair of Zalety: and Wady: lines blocks` |
| (g) | `a question without a weighing line blocks`; `the weighing phrase on a line without the recommendation word does not count` |
| (h) | `Wady: brak with no reason blocks`; `Wady: brak with its reason passes` |
| (i) | `an empty label line followed by a deeper list item passes`; `an empty label line followed by a plain line blocks` |
| (j) | `a malformed second question blocks and is named` |
| (k) | `after a block a question that still lacks parts passes with a systemMessage` |
| (l) | `a Stop input without last_assistant_message passes with a systemMessage` |
| (m) | `D-163: a new questions.md entry in the English form passes, and with Polish labels it blocks` |
| (n) | `D-163: a new questions.md entry without Pros: and Cons: lines blocks` |
| (o) | `an edit of an entry whose id is on disk is not checked for form` |
| (p) | `missing sources and a missing form are named in one message` |
| (q) | the 63 tests of D-083 and D-086, all passing |
| `## Change` 1 (b) | `with no questions.md on disk every entry is new`; `a questions.md that cannot be read blocks`; ``an entry ends at the next line that starts with `## ` `` |
| `## Change` 1 (c) | `the block asks for the whole question again with the labels and the weighing phrase spelled out`; `after a block a corrected question passes with no output` |
| fail closed (Deviation 2) | `a write of questions.md without a string content blocks` |
| F3 (Decision 7) | `an error while the Stop branch checks a message passes with a systemMessage naming it` |

Trial on real messages (read-only, nothing written): the `Stop` branch was run on every distinct main-session
assistant message that has a `Pełna odpowiedź:` line in this project's local Claude Code transcripts. There were 34
such messages. All 8 written in D-163's form pass (2026-11-30T22:23Z to 2026-12-01T00:42Z: Q-122 to Q-130). The 26
written before it are blocked. 25 of them lack both the pairs and the weighing line. The other one (22:18Z) is the
message that first gave pros and cons, before the weighing line joined the form, and it lacks only the weighing line.
No message in the form was blocked.

## Fails before

Run of the new test file against a copy of `HEAD`'s tool (`e818ddf`; `git diff --stat 64888ff HEAD` of both files is
empty, as the ticket records) in a temporary directory, from the repository root:

```
T=$(mktemp -d) && mkdir -p "$T/adrian-rebuild/tools" \
  && git show HEAD:adrian-rebuild/tools/decision-guard.mjs > "$T/adrian-rebuild/tools/decision-guard.mjs" \
  && cp adrian-rebuild/tools/test-decision-guard.mjs "$T/adrian-rebuild/tools/" \
  && node --test "$T/adrian-rebuild/tools/test-decision-guard.mjs"
```

Exit 1: `tests 91, pass 63, fail 28` (rerun after F1–F3; round 1's run gave `tests 90, pass 63, fail 27`). The 63
tests that existed before pass, F1's changed fixture included, and each of the 28 new tests fails:

- Each `Stop` test fails because `HEAD` has no `Stop` branch. It reads a `Stop` input as a tool call without
  `tool_name` and exits 2. For example (a):
  `+ status: 2, + stderr: 'decision-guard: cannot read the hook input: no tool_name and tool_input; the hook input
  format changed\n', - status: 0, - stderr: ''`. The tests that expect a block fail on their missing-part regex
  (``The input did not match the regular expression /question 1: 1 pair of `Zalety:` and `Wady:` lines/``).
- Each `questions.md` test fails because `HEAD` checks no form and reads no file on disk. After the four searches
  it exits 0 where the test expects 2 (`0 !== 2`: (n), no file on disk, an unreadable file, the end of an entry, no
  string content). (p) fails on `/not searched: .*taste\.md.*Q-124: 0 pairs/s`, since `HEAD` names only the sources.
- (m) and (o) fail on their second assertion (`0 !== 2` at the test file's lines 407 and 422): `HEAD` passes the
  entry with Polish labels and the old entry's text under a new id. Their first assertions (a well-formed entry
  passes, an entry whose id is on disk passes) hold at `HEAD` too (Deviation 3).
- The F3 test fails with `2 !== 0` (line 701), since `HEAD` has no `Stop` branch.

F3 against the tree before its change: the final test file, run against round 1's tool, rebuilt in a temporary
directory from `HEAD`'s tool and the main session's round-1 diff. The run below was made while
`node_modules/.rebuild-review/decision-form.diff` still held round 1's diff; review round 2's `diff --out` wrote the
round-2 diff over it, so the same command now builds the fixed tool, and the result below stands as recorded (review
round 2, note 4):

```
R=$(mktemp -d) && mkdir -p "$R/adrian-rebuild/tools" \
  && git show HEAD:adrian-rebuild/tools/decision-guard.mjs > "$R/adrian-rebuild/tools/decision-guard.mjs" \
  && (cd "$R" && git apply --include=adrian-rebuild/tools/decision-guard.mjs \
       "$OLDPWD/node_modules/.rebuild-review/decision-form.diff") \
  && cp adrian-rebuild/tools/test-decision-guard.mjs "$R/adrian-rebuild/tools/" \
  && node --test "$R/adrian-rebuild/tools/test-decision-guard.mjs"
```

Exit 1: `tests 91, pass 90, fail 1`. Only `an error while the Stop branch checks a message passes with a systemMessage
naming it` fails: `AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: 2 !== 0` (line 701). Run by
hand with the same preload, the round-1 tool printed `decision-guard: internal error: injected-fault-7f3a thrown` and
exited 2: the shared handler blocked the stop. Before the change, the same test on the working tree failed in the
same way (`2 !== 0`).

## Deviations from the ticket

1. The two existing tests that send a `Write` or `Edit` of `questions.md` to the hook (`D-083: a write of
   questions.md without a search is blocked`, `an edit of questions.md without a search is blocked`) now run a copy
   of the tool in a temporary root. The changed tool reads `questions.md` from disk, and with the real root those
   tests would read the real file. Their result, exit 2, is unchanged. Since F1, the `Write` test's fixture is a
   well-formed entry, so it blocks for the missing search alone.
2. Added to `## Change` 1 (b): a `Write` or `Edit` of `questions.md` whose `content` or `new_string` is not a string
   blocks (`cannot read the written text: the Write has no string content`). Without it, a renamed field would make
   every entry look absent and turn the form check off. This follows the guard's rule that every failure on a decision
   question is exit 2 (D-083, D-086), as the existing `tool_name` and `tool_input` check does. It has its own test.
3. (m) and (o) each carry a second assertion so that they fail at `HEAD` (AC-2). Without it, both pass at `HEAD`,
   which checks no form. (m): the same entry with `Zalety:` and `Wady:` in place of `Pros:` and `Cons:` blocks.
   (o): the same text under an id that is not on disk blocks. Each test still checks one mechanism: the English label
   set of an entry for (m), and newness by the id on disk for (o).
4. Seven tests beyond the listed cases cover mechanisms that `## Change` 1 names (rows `## Change` 1 (b) and (c) and
   the closed fence in (c) of the table above), plus Deviation 2.
5. Interpretations where the ticket is silent: `none` and `brak` count in both languages and in any case
   (`Brak.` starts a sentence). A fence is `` ``` `` or `~~~` at any indentation and closes as in CommonMark. Block
   messages give one missing part per line.
6. Case (a)'s fixture is Fact 4's message in Polish, verbatim, as data. The test code and its own fixtures are in
   English, apart from the Polish labels, marker and weighing phrase that the hook reads.
7. F2 names the ticket's path in the three tool comments that Decision 7 lists. It also does so in two test-file
   comments that pointed at "Fact 4 of the ticket" and "Fact 5 of the ticket", which had the same unresolved pointer
   (T-30 (1)).
8. F3's test injects its fault with a `--require` preload (see `## Done`), because no message makes the `Stop`
   branch throw. The tool has no test hook.

## Open points

1. Adrian adds the `Stop` entry to `.claude/settings.local.json` (D-163; the sessions may not write `.claude/**`). A
   `Stop` hook takes no matcher. Next to the existing `PreToolUse` entry (Fact 2) it would read:
   `"Stop": [{ "hooks": [{ "type": "command", "command": "node \"$CLAUDE_PROJECT_DIR\"/adrian-rebuild/tools/decision-guard.mjs" }] }]`.
   Until then only the `PreToolUse` branch acts.
2. `unmeasured` (no M-NN: a rebuild tool, not Limen): Claude Code's live handling of the `Stop` entry is read from its
   binary (Fact 3), not run here. That covers exit 2's stderr reaching the model, `stop_hook_active` on the next stop,
   and the `systemMessage` shown to Adrian. The first live decision message after the entry is added settles it, as
   the first live push settled D-083's guard on 2026-11-23.
3. Closed by F3: an internal error while the `Stop` branch checks a message now exits 0 with a `systemMessage`, so
   it cannot block a turn up to Claude Code's cap. An error before the dispatch (stdin, `JSON.parse` other than a
   `SyntaxError`) or in writing the warning itself still goes through the shared handler and exits 2.
4. Several decisions under one `Pełna odpowiedź:` line are one question for the hook, so one weighing line covers all
   of them. The 22:18Z message of the trial had three decisions and one marker. The ticket's (c) defines a question by
   its marker line.
5. A weighing phrase wrapped over two lines does not count. The block message names the missing line, so the session
   can join it. The English example line, `Recommended (1), chosen after weighing the pros and cons of both options:`,
   is 77 characters and fits the 120-column wrap.
