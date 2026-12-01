<!-- PL: Specyfikacja zmiany hooka tools/decision-guard.mjs według D-163, w kształcie ticket.md, dla rebuild-implementer
i rebuild-reviewer (narzędzie przebudowy bez numeru R-NNN, jak decision-guard i same-task-first-land). Hook sprawdza
formę pytania o decyzję: nowy wpis `.night/questions.md` (PreToolUse, po angielsku) i ostatnią wiadomość tury
z linią `Pełna odpowiedź:` (nowe zdarzenie Stop, po polsku): linia rekomendacji z ważeniem oraz para zalet i wad
każdej opcji. Stan: zrobiony 1.12 rano (`limen-rebuild-58`), recenzja PASS w dwóch rundach. -->

# The decision guard checks the form of a decision question (D-163)

## Problem

D-163 (`plan.md` → `## Decisions`, 2026-11-30; Adrian: "wszystko zgodnie z rekomendacjami", option A), quoted: "every
decision put to Adrian names the recommendation as chosen after weighing the pros and cons of every option, and gives
why to choose it, its consequences, its pros and cons (obligatory whenever they exist, never invented) and the pros and
cons of each alternative. Enforced in code where code can see it: (1) `tools/decision-guard.mjs` checks a new entry of
`.night/questions.md` for the weighing line of its recommendation and a `Pros:` and `Cons:` line per option (`none`
with a reason allowed); (2) a new `Stop` hook reads the assistant text of the current turn and, when it holds a
decision question (a fixed marker), requires the same in Polish (`Zalety:`, `Wady:`), blocking the end of the turn
until the message is fixed. The hooks check the form, not the truth of the pros and cons, as D-083's guard proves
searching, not use. A `Tools:` commit with tests, by day; Adrian registers the `Stop` hook in
`.claude/settings.local.json` (the sessions may not write `.claude/**`)."

D-083 and D-086: the guard is a `PreToolUse` hook; exit 0 runs the call, exit 2 blocks it and gives stderr to the
session, and every failure on a decision question is exit 2 (fails closed). T-25 (1): one module for a policy; T-28
(4): a change of mechanism starts with a test that fails before it; T-29: one mechanism per test; T-01: a failure is
named.

Facts at `64888ff`:
1. `adrian-rebuild/tools/decision-guard.mjs`: `isQuestion` (`:37`) takes a `PushNotification` naming `Q-NN` or a
   `Write` or `Edit` of `adrian-rebuild/.night/questions.md` (`QUESTIONS`, `:22`) as a decision question; `decide`
   (`:260`) blocks an input that is not JSON or has no string `tool_name` and object `tool_input`, passes every call
   that is no question, and blocks a question when a source was not searched since the previous question
   (`missingSources`, `:252`). It reads no hook event name and checks no form.
2. Registered in `.claude/settings.local.json` → `hooks.PreToolUse`, matcher `PushNotification|Write|Edit`, command
   `node "$CLAUDE_PROJECT_DIR"/adrian-rebuild/tools/decision-guard.mjs`; no `Stop` entry.
3. Claude Code 2.1.333 (the laptop's version), read from its binary: a `Stop` hook's input holds `stop_hook_active`
   (a boolean, true while Claude continues because a stop hook blocked) and `last_assistant_message`, described as
   "Text content of the last assistant message before stopping. Avoids the need to read and parse the transcript
   file." (optional in its schema). A hook's JSON output may hold `systemMessage` (shown to the user) beside
   `stopReason` and `additionalContext`. After `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` consecutive blocks (default 8) Claude
   Code ends the turn itself with the warning "A hook blocked the turn from ending N consecutive times—overriding and
   ending turn. For Stop/SubagentStop hooks, check stop_hook_active in the input and return success while it's true."
   Exit 2 of a `Stop` hook blocks the stop and gives stderr to Claude (the hooks contract the guard already relies on
   for `PreToolUse`).
4. The real form, `limen-rebuild-56`'s message of 2026-12-01 with Q-122 and Q-123 (Adrian answered it): each question
   ends with a line `Pełna odpowiedź: „1” albo „2”.`; the recommendation is a bold line `**Rekomendacja (1), wybrana po
   zważeniu zalet i wad obu opcji: …**`; each option has a list item `- **Zalety:** …` and then `- **Wady:**`, whose
   text is either on the line or in nested list items on the next lines (`  - To koszt …`); a question may hold a
   table and an intro paragraph before it.
5. `.night/questions.md` entries start with `## Q-N R-NNN <title>` (the rebuild prompt, night mode) and run to the next
   `## ` heading; before D-163 they list `Options:` as a numbered list with an inline `Recommended:` and no pros and
   cons (Q-122, Q-123).

## Change

1. `adrian-rebuild/tools/decision-guard.mjs`:
   (a) One form rule for both languages (T-25 (1)): a function that takes a question's text and a label set (English:
       `Pros:`, `Cons:`, a recommendation word `recommend`, the weighing phrase `after weighing the pros and cons`;
       Polish: `Zalety:`, `Wady:`, `rekomend`, `po zważeniu zalet i wad`) and returns the missing parts. The rule:
       lines inside fenced code blocks are skipped; a label is read at the start of a line after leading spaces, one
       list marker (`-`, `*`, `+`, `N.`) and emphasis (`**`, `__`), case-sensitive; the pros and cons labels alternate,
       pros first, in at least two pairs (a decision has at least two options); each label has content: the rest of its
       line with emphasis removed, or, when that is empty, a list item on the next non-blank line indented deeper than
       the label's line; content that is only `none` or `brak` (punctuation aside) lacks its reason; and one line holds
       both the recommendation word and the weighing phrase (case-insensitive). Each missing part names its question
       and what is missing (for example a `Cons:` line before any `Pros:` line, a pair count under two, `Wady: brak`
       with no reason, no weighing line).
   (b) `PreToolUse`, a `Write` or `Edit` of `QUESTIONS`: besides the search, each new entry of the written text (the
       `content` of a `Write`, the `new_string` of an `Edit`) has the English form. An entry runs from a line
       `## Q-<n>` to the next line starting with `## `; it is new when no entry of the file on disk has its `Q-<n>`
       (no file: every entry is new). One block message names the sources not searched and the form's missing parts
       together; exit 2 as today. A file on disk that cannot be read for another reason than its absence blocks (fails
       closed, as an unreadable transcript does).
   (c) `Stop` (the input's `hook_event_name` is `Stop`): a message holds decision questions when a line, read as in
       (a), starts with `Pełna odpowiedź:`; each such line ends one question, which runs from the line after the
       previous one (or the message's start). No such line: exit 0, no output. With missing parts and
       `stop_hook_active` not true: exit 2, stderr naming each question's missing parts and asking for the whole
       question again in one message in the form (the labels and the weighing phrase spelled out). With missing parts
       and `stop_hook_active` true: exit 0 and stdout `{"systemMessage": "decision-guard: …"}` naming the missing
       parts and that the turn ends after one correction (D-163). An input with no string `last_assistant_message`:
       exit 0 and a `systemMessage` saying the form was not checked because the `Stop` input has no
       `last_assistant_message`. The `Stop` branch never reads the transcript.
   (d) The PL summary and the usage comment name both events and the form.
2. `adrian-rebuild/tools/test-decision-guard.mjs`: one test per mechanism, run as Claude Code runs the hook (stdin JSON,
   exit code, stderr, stdout); a test that needs `questions.md` on disk runs a copy of the tool in a temporary root
   with a fixture file there, never the real `adrian-rebuild/.night/questions.md`. Cases: (a) Fact 4's message (both
   questions, with the table, the bold labels and the nested lists) passes; (b) no `Pełna odpowiedź:` line passes with
   no output; (c) a marker inside a fenced code block, or after a backtick, is no question; (d) one option without its
   `Wady:` blocks; (e) a `Wady:` line before its `Zalety:` blocks; (f) one pair only blocks; (g) no weighing line blocks,
   and the weighing phrase on a line without the recommendation word does not count; (h) `Wady: brak` blocks and
   `Wady: brak, bo …` passes; (i) an empty label line followed by a deeper list item passes, followed by a plain line
   blocks; (j) the second of two questions malformed blocks and names question 2; (k) `stop_hook_active` true with
   missing parts exits 0 with a `systemMessage`; (l) no `last_assistant_message` exits 0 with a `systemMessage`;
   (m) a new well-formed `questions.md` entry after the four searches passes; (n) a new entry without `Pros:` and
   `Cons:` blocks; (o) an `Edit` of an entry whose id is already on disk is not checked for form; (p) missing sources and
   a missing form are named in one message; (q) every existing test keeps its result.

## Out of scope

- Whether the pros and cons are true or complete, and the why and consequences lines (D-163: the hooks check form).
- A decision question in a message without `Pełna odpowiedź:`, and a push naming `Q-NN` (its search check stays).
- Writing `.claude/settings.local.json`: the main session gives Adrian the `Stop` entry; he adds it.
- The night runner and `.night/status.json`.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-decision-guard.mjs` → exit 0.
- AC-2: the new tests fail with the `decision-guard.mjs` of `HEAD`: the main session's run of the test file against a
  copy of `HEAD`'s tool in a temporary directory (`fails-before.mjs` runs only `*.test.*` files under `test/`), each new
  test failing and every existing test passing, recorded in `outcome.md` → `## Fails before`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment): a Polish decision message in Fact 4's form passes and one missing a con, a pair or the weighing line
  is blocked once with each missing part named; a turn never loops on the hook (after one correction it ends with a
  warning Adrian sees); a new night entry is checked, an edit of an existing one is not; nothing in the `Stop` branch
  depends on the transcript.

## Migration

None on disk: the entries of `.night/questions.md` written before D-163 are not new, so they are not checked. The
`Stop` hook acts only once Adrian adds its entry to `.claude/settings.local.json`.

## Risk

- A model that keeps the marker but cannot fix the form ends the turn after one correction with Adrian's warning; the
  form then rests on Adrian's eye, as before D-163.
- An entry written well and edited afterwards is not checked again, as D-083 proves searching, not use.
- If a later Claude Code drops `last_assistant_message`, every decision turn warns that the form was not checked; the
  hook does not block then, so it cannot stall a session.

## Rollback

`git revert` of the commit `Tools: the decision guard checks the form of a decision question (D-163)`, and Adrian
removes the `Stop` entry from `.claude/settings.local.json`.

## Decisions

Settled when the spec was written (2026-12-01, by day; the main session's choices that D-163 leaves open):
1. The `Stop` branch reads `last_assistant_message`, not the whole turn from the transcript: a question to Adrian ends a
   turn (the session waits for his answer), and after a block the corrected question is the new last message, so an
   earlier malformed one cannot keep the turn blocked; the field exists to spare hooks the transcript (Fact 3).
2. The loop guard is one block a turn: with `stop_hook_active` true the hook passes and shows Adrian a `systemMessage`
   instead of blocking again, as Claude Code's own warning advises (Fact 3). This reads D-163's "until the message is
   fixed" through z. 1 (a hard limit ends the loop and goes to the human): the first malformed message is blocked with
   its missing parts named, the second is the limit and reaches Adrian as a warning. Claude Code's cap of 8 would bound
   the loop too, but by a harness default an environment variable changes, at up to eight further model turns a bad
   message; the guard cannot count further blocks without a state file, a moving part.
3. The marker is a line starting with `Pełna odpowiedź:`, since every decision message ends each question with what
   counts as a full answer (the rebuild prompt, "Komunikacja ze mną"); a marker in a code fence or after a backtick
   is quoting, not asking.
4. Options are counted from the alternating pros and cons labels, not from an option syntax, so Adrian's messages keep
   their free layout (Fact 4); a decision has at least two options.
5. One file: the `Stop` branch lives in `decision-guard.mjs` beside the `PreToolUse` branch, one module for the policy
   of decision questions (T-25 (1)) and one command for both hook entries.
6. What the model cannot fix (no `last_assistant_message`) passes with a warning rather than blocking, since a block
   would only spend turns; an input that is not JSON still exits 2 as today, as the event is then unknown.

At `e818ddf` (2026-12-01, by day, `limen-rebuild-58`, before the delegation): `git diff --stat 64888ff HEAD --
adrian-rebuild/tools/decision-guard.mjs adrian-rebuild/tools/test-decision-guard.mjs` is empty and `claude --version`
is still `2.1.333 (Claude Code)`, so Facts 1–3 hold.
7. Review round 1 (`review.md` → Round 1), findings to fix, for the same `rebuild-implementer`, resumed:
   - F1 (note 1): the fixture of "D-083: a write of questions.md without a search is blocked" holds a well-formed entry,
     so only the missing search blocks it.
   - F2 (note 2): the three comments that point at "`ticket.md` → Decisions N" name `evidence/decision-form/ticket.md`.
   - F3 (note 3): an error thrown while the `Stop` branch checks a message exits 0 with a `systemMessage` naming the
     error (Decision 6: what the model cannot fix passes with a warning), so it cannot block a turn up to Claude Code's
     cap; an input that is not JSON still exits 2; a test that fails before the change.
