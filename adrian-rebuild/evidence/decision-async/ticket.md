<!-- PL: Specyfikacja poprawki hooka tools/decision-guard.mjs, w kształcie ticket.md, dla rebuild-reviewer (narzędzie
przebudowy bez numeru R-NNN, jak evidence/decision-check). Claude Code 2.1.341 uruchamia każde wywołanie Agent
asynchronicznie, także bez `run_in_background`, więc wynik narzędzia przychodzi przy starcie, a hook brał to za
ukończone sprawdzenie D-250 (4) (b). Po poprawce takie sprawdzenie liczy się dopiero, gdy sesja dostanie jego koniec:
raport subagenta albo powiadomienie `completed` (w bezczynności lub w turze), czytane z nagłówka. Stan: zrobione,
recenzja PASS w rundzie 3 (review.md), wynik w outcome.md. -->

# The decision guard counts an asynchronous check only once its end reaches the session

## Problem

D-250 (4) (b) lets a decision question through only after an independent check: a completed `Agent` call in the
foreground, not a fork, whose prompt holds `D-250 question check`, the id and the sheet's path (`decision-guard.mjs`,
`checkOf`, `completedCalls`). The guard takes a call as completed when its `tool_result` arrives, and a call as run in
the background only when its input sets `run_in_background` (`evidence/decision-check/ticket.md` → Decisions 3).

The first live question (2026-12-10, `limen-rebuild-102`, `plan.md` → `## State`) showed that Claude Code 2.1.341 runs
an `Agent` call asynchronously although its input sets no `run_in_background`. Its `tool_result` comes at launch,
"Async agent launched successfully", and its entry carries `toolUseResult` with `isAsync: true`,
`status: "async_launched"` and the launched `agentId`. So the guard counts a check before it has run, and a session can
ask while its checker still reads (`evidence/decision-check/outcome.md` → Open point 2, now measured).

The end of such a call reaches the main session's transcript in three shapes (this session's transcript and the
seat's, read in review round 1, `review.md`):
1. The subagent's final report, a `user` entry with `origin.kind: "peer"`, `origin.senderTaskId` equal to the
   launched `agentId`, and an `origin.body` that starts with `[Subagent hand-back]`. The session reads the report
   here; a task notification follows it.
2. A task notification delivered while the session is idle: a `user` entry with `origin.kind: "task-notification"`
   whose `message.content` is the notification text; `resultEndsInWaitingNote: true` marks an agent that still waits
   on background work of its own.
3. A task notification delivered during a turn: an `attachment` entry with `attachment.type: "queued_command"` whose
   `attachment.prompt` is the notification text; it is written only after the session's next tool result.

A notification's text starts with a header Claude Code writes, `<task-notification>`, `<task-id>`, the call's
`<tool-use-id>`, an optional `<output-file>` and `<status>`, before the summary and the result, which may hold the
agent's own words.

## Change

1. `adrian-rebuild/tools/decision-guard.mjs`: a call whose result entry's `toolUseResult` has `isAsync: true` or
   `status: "async_launched"` is pending, with its `agentId`. An entry outside a sidechain completes it in shape 1
   (a report from that agent), 2 (a notification of status `completed` naming the call, without
   `resultEndsInWaitingNote`) or 3 (the same notification as an attachment). A notification is read by its header
   alone, anchored at its start, so a status quoted in its summary or result decides nothing. `checkOf` takes no
   pending call as a check.
2. A block for an id whose only check is pending says so: the check of that id runs asynchronously and has not
   completed; wait for its task notification, read the report, then ask. The procedure of D-250 (4) (b) stays.
3. `adrian-rebuild/tools/test-decision-guard.mjs`: tests first, failing at `HEAD`, for the cases of Acceptance.
4. The Polish summaries of both files say the new rule; the guard's summary is wrapped to 120 characters
   (`evidence/decision-check/outcome.md` → Open point 11).

## Out of scope

- How the session waits; the guard reads only the transcript.
- Searches, the form, pushes without an id, and the `questions.md` rules: unchanged.

## Acceptance

- AC-1: Check: `node --test adrian-rebuild/tools/test-decision-guard.mjs` → exit 0, with these cases among the tests:
  a launched check with no end does not count (the `Stop` hook exits 2 and says the check has not completed); a
  completed notification as an attachment, a completed notification as an idle `user` entry, and the launched agent's
  report each complete it (exit 0); a notification of status `failed` or `killed`, one of another call, one of a
  sidechain, a `failed` one whose result quotes `<status>completed</status>`, one still waiting on background work,
  another agent's report and a peer message that is no report complete nothing (exit 2); a push naming the id after
  a launched check with no end is refused (exit 2) and passes after its notification; a check whose result carries no
  `toolUseResult` counts as before (the fixtures of D-250 (4)).
- AC-2: Check: `npx biome check --error-on-warnings adrian-rebuild/tools/decision-guard.mjs adrian-rebuild/tools/test-decision-guard.mjs` → exit 0.
- AC-3: Check: `node adrian-rebuild/tools/check.mjs` → exit 0.

## Migration

None: the guard reads transcripts and writes nothing.

## Risk

- Another Claude Code version records the launch or the end in another shape. A launch it does not recognise counts
  as before (the risk of D-250 (4)). An end it does not recognise leaves the check pending: a push naming the id is
  refused on every try (PreToolUse has no one-block limit), and at `Stop` the guard blocks once, then the turn ends
  with a warning to Adrian. It fails closed, and the block names the cause.
- A notification of status `completed` for an agent that still waits on background work of its own completes the
  check in the attachment shape, and in the idle shape before 2.1.334, which has no `resultEndsInWaitingNote` (review
  round 2, note 3); 2.1.341 marks the idle case. A read-only checker starts no background work.

## Rollback

`git revert` of this change's `Tools:` commit.

## Decisions

Settled by `limen-rebuild-102` under D-183 (a rebuild tool, D-250 (4)):
1. The structured field `toolUseResult` decides a launch, not the text of the result (z. 2).
2. The end that reaches the session decides completion, in each of the three shapes, not the queue's `enqueue` entry.
   The report (shape 1) is the moment the session reads the checker's findings, so a question asked right after it,
   with no tool call between, passes; shapes 2 and 3 cover an end without a report. (Round 1 found that a delivered
   attachment alone left the idle shape and the moment of the report out, `review.md`.)
3. A notification is read by its header alone, anchored at its start (round 1, note 3).
