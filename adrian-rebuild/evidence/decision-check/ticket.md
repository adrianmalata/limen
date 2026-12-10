<!-- PL: Specyfikacja zmiany hooka tools/decision-guard.mjs według D-250 (4), w kształcie ticket.md, dla
rebuild-implementer i rebuild-reviewer (narzędzie przebudowy bez numeru R-NNN, jak evidence/decision-form). Hook ma
(a) nie przepuścić pytania o decyzję poza swoją formą: wiadomości z rekomendacją przy opcjach albo z nagłówkiem
Q-NNN bez linii `Pełna odpowiedź:` i pushu o decyzji bez numeru Q; (b) przepuścić pytanie z numerem Q dopiero po
niezależnym sprawdzeniu arkusza przez świeżego subagenta. Stan: zrobiony 10.12, recenzja PASS w rundzie 3. -->

# The decision guard lets no question pass outside its form, and none before an independent check (D-250 (4))

## Problem

D-250 (`plan.md` → `## Decisions`, 2026-12-09; Adrian: "wyciągnij wniosek z tej sytuacji z hookiem i napraw go tak,
żeby w przyszłości faktycznie nie obchodzić hooka i faktycznie zastanowić się nad zaletami i wadami danej propozycji
(zważyć zalety i wady) przed określeniem rekomendacji"), item (3), quoted: "`limen-rebuild-101` sent R-079's sheet with
no `Pełna odpowiedź:` line, so the `Stop` hook of D-163 never checked it, and before searching `gate-2-decisions.md`
and the principles (D-083); asked again in the hook's form, it wrote the weighing line as a formula: a pro and a con
rested on an invented convention […], a pro held for both options, and the option T-18 itself gives was missing;
weighed for real, Q-160's recommendation changed. The guard proves a form; neither the omission nor the substance was
in its reach." Item (4) settles the fix: "(a) **no question outside the guard** […]; (b) **an independent check before
asking** […]". D-083: the guard proves the search of the four sources before a push naming a `Q-NN`. D-163 and D-187:
the form in Polish (`rekomend` with `po zważeniu zalet i wad`, `Zalety:`/`Wady:` per option, `Zależy od Ciebie:`), a
question ending at its `Pełna odpowiedź:` line. D-250 (2): every question to Adrian takes a `Q-NNN`.

Facts at `5bb439b5` (`adrian-rebuild/tools/decision-guard.mjs`):
1. `isQuestion`: a `PushNotification` is a question only when its message matches `QUESTION_ID` (`\bQ-\d+\b`); the
   first push of D-250 (3) ("R-079: 3 nazwy do decyzji … — rekomendacja a/a/a") passed with no check.
2. `messageQuestions` and `decideStop`: the `Stop` event checks only the segments that end at a line starting with
   `Pełna odpowiedź:` (`MARKER`); a message with none exits 0, so the first sheet of D-250 (3) was never checked. It
   reads only `last_assistant_message`, never the transcript (`evidence/decision-form/ticket.md` → Decisions 1).
3. The `PreToolUse` check of the search reads the session transcript (`transcript_path`) for reads and searches of the
   four sources since the previous decision question of the session.
4. `.claude/settings.local.json` registers the guard for `PreToolUse` (`PushNotification|Write|Edit`) and `Stop`; no
   registration changes.

## Change

1. **No question outside the guard** (D-250 (4) (a)), in `adrian-rebuild/tools/decision-guard.mjs`:
   - A *question heading* is a line outside a code fence that starts, after the lead `LEAD` allows, with `Q-<digits>`
     and holds a `?`. An *option line* is a list item whose text starts with `(<letter or digit>)`. A message holds
     *decision content* when it has a question heading, or a line with `rekomend` (any case) and at least two option
     lines.
   - `Stop`: the text after the last marker line (the whole message when there is none) must hold no decision content,
     and each segment that ends at a marker holds at most one question heading; otherwise the hook blocks as it does
     for a missing part of the form (once a turn; with `stop_hook_active`, the warning), naming each question that
     lacks its `Pełna odpowiedź:` line, and the form it needs.
   - `PreToolUse`: a push whose message names a decision (`/decyz|rekomend|pyta[nń]/i`) but no `Q-NN` is refused (exit
     2): "a push about a decision names its question ids (Q-NNN, D-250 (2))".
2. **An independent check before asking** (D-250 (4) (b)):
   - A question asked by a message (each question heading's `Q-NNN`) or by a push (each `Q-NN` it names) passes only
     when, since the previous decision question of the session, the transcript holds an `Agent` tool call whose
     `subagent_type` is not `fork`, whose prompt holds the words `D-250 question check` and the path of a sheet,
     `adrian-rebuild/.night/sheets/Q-<n>.md`, and which has its tool result; and the sheets those calls name hold,
     between them, a question heading for every id asked (each sheet file is read when the hook runs). A missing check
     blocks the `Stop` (once a turn, then the warning) and refuses the push, naming the ids that lack it and the
     procedure of item 3. A `Write` or `Edit` of `.night/questions.md` keeps today's rules (a night question is checked
     when the day session asks it, as a message).
   - The `Stop` event now reads the transcript (`transcript_path`) for this, as `PreToolUse` does; with no
     `transcript_path` or a transcript that does not read, it warns and exits 0, as for a missing
     `last_assistant_message` (Fact 2).
3. **The procedure in the guard's block texts and its header comment**: write the question(s) to
   `adrian-rebuild/.night/sheets/<first Q-NNN>.md` in the form of D-163 and D-187; start a fresh subagent (not a fork)
   whose prompt holds `D-250 question check`, the sheet's path and the four sources' paths, and asks it to list, with
   evidence: every claim of the sheet it cannot verify or finds false, every pro or con that holds for every option,
   every option the sources suggest that the sheet lacks, and whether the recommendation follows from the pros and
   cons; fix the sheet or say why not; then ask. `adrian-rebuild/.night/` is ignored by Git, so the sheets are not
   tracked.
4. The header comment (`/* PL: … */`) and the usage comment of `decision-guard.mjs` say what (a) and (b) check, and
   that the hook proves the check ran, not that its findings were used (as D-083's search).
5. Tests in `adrian-rebuild/tools/test-decision-guard.mjs`, failing at `HEAD` where they check new behaviour, on
   fixture transcripts as today:
   - `Stop`: a message with a question heading and no marker blocks; a message with `rekomendacja` and two option lines
     and no marker blocks; a segment with two question headings blocks; a status message with `zgodnie z
     rekomendacjami` and no option lines passes; a heading inside a code fence passes.
   - `Stop`: a correct question whose id has no check in the transcript blocks; with an `Agent` call naming its sheet
     and `D-250 question check`, with a result, after the previous question, it passes; a `fork` call, a call before
     the previous question, a call without its result, and a sheet without the id's heading each still block.
   - `PreToolUse`: a push naming a decision with no `Q-NN` is refused; a push with a `Q-NN` and the search but no check
     is refused; with both it passes; a push with no decision word and no id passes as today.

## Out of scope

- The form rules of D-163 and D-187 themselves, and the English form of `.night/questions.md` entries.
- `.claude/settings.local.json` and `.claude/agents/` (Adrian's).
- Whether the checker's findings were used: no hook proves it (D-250 (4)).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-decision-guard.mjs` → exit 0.
- AC-2: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/decision-guard.mjs adrian-rebuild/tools/test-decision-guard.mjs` → exit 0.
- AC-4 (judgment): no decision question the guard saw before passes unchecked now, and a message with no question
  (a status report, a gate summary that quotes "zgodnie z rekomendacjami") passes; each block names what is missing
  and the procedure of Change 3.

## Migration

None: the hook's registration and inputs stay; the sheets are new untracked files.

## Risk

- A false positive blocks a status message once a turn, then warns: the triggers need a question heading, or a
  recommendation word beside two option lines.
- The check costs one subagent run a question, a few a day (D-250 (4): reliability ranks above cost).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

Settled on 2026-12-10 by `limen-rebuild-101` from the implementer's `BLOCKED`, under D-183 and D-186 (technical
choices; Adrian's to overturn), after weighing each option's pros and cons:
1. **Asking the same question again opens no new window for the check** (option (a)). For Change 2 only, a previous
   decision question whose ids are all among the ids asked now counts as the same question, so the window runs back to
   the question before it: the push that announces a message, or a reminder push, needs no second check. Writes of
   `questions.md` and transcript lines that do not read still start a window; D-083's search window does not change.
   Weighed: (a) keeps one check a question and parses nothing new; its cost, a reworded question of the same id with
   no other question between reusing the earlier check, is rare and still leaves the sheet's own form checked. (b) a
   window per turn needs Adrian's prompt told apart from the other `user` entries of an internal format. (c) the
   wording as written costs two checks for every pushed question.
2. **A Markdown heading counts as a question heading** (option (a)): for question headings only, one heading marker
   (`#` to `######` and a space) may stand before what `LEAD` allows; the labels keep `LEAD`. Fact 4's fixture
   (`## Q-122: …?`) then needs a check in its transcript, and the comment that the `Stop` branch never reads the
   transcript goes. Weighed: (a) covers the form the guard's own reference message uses and sheets headed `##`; (b)
   would let such a question pass unchecked, against AC-4; (c) widening `LEAD` changes how every label is read.
3. **A check run in the background does not count** (option (a)): an `Agent` call with `run_in_background` `true` or
   `"true"` is no check, and the block text says to run the check in the foreground. Weighed: (a) proves the check
   finished with no new parsing, at the cost of the session waiting for it, minutes a question; (b) reading a
   `<task-notification>` parses another internal text format; (c) would count a check that has not run.
4. **Every question asked by a message has its heading**: a segment that ends at a marker holds exactly one question
   heading (D-250 (2): every question takes a `Q-NNN`), not "at most one", so no question in the hook's form escapes
   the check of Change 2 by lacking an id. Fixtures without a heading get one. The implementer's other readings stand:
   an option line is `(`, one letter or digit, `)`; a sheet that does not read adds no headings and the block names the
   read error's code; the `Stop` branch reads the transcript only when the message asks an id, which by this decision
   is every message with a marker.

Settled on 2026-12-10 by `limen-rebuild-101` from review round 1 (`review.md`), under D-183, the fixes for a fresh
implementer (D-220 (4)):
5. F1 (note 1): a check counts for an asked id only when its `Agent` prompt holds that id as a word (`Q-160`), beside
   `D-250 question check` and the sheet's path, and the sheet holds that id's heading. So adding a new question to a
   sheet that was checked before needs a new check that names it. The block text of Change 3 says the prompt names
   every id it checks. Tests: a check whose prompt names the sheet but not the asked id blocks; one naming both passes.
6. F2 (note 2): the refusal of a push about a decision with no `Q-NN` ends with the procedure of Change 3, as the
   blocks about a missing check do. Its test asserts the procedure's words in stderr.

Settled on 2026-12-10 by `limen-rebuild-101` from review round 2 (`review.md`), the second and last fix round:
7. F3 (blocking finding 1): every `Stop` block names the procedure of Change 3 whenever the message holds decision
   content and not every question of it has a verified check: also when the block is for the form, a missing marker
   or a missing heading, so the one correction of the turn can include the check (the case of D-250 (3)). Tests: the
   blocks of "a recommendation with two option lines and no `Pełna odpowiedź:` line" and of "a question without its
   question heading" assert the procedure's words in stderr; a block for the form alone of a question whose id has a
   verified check does not repeat the procedure.
