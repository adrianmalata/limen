<!-- PL: Ticket R-220 (etap 9, D-267 (3)): po kompakcji Limen wysyła ponownie stały tekst, który sesja trzyma poza
wiadomością kontekstową: u członka grupy kontrakt i jego miejsce w grupie oraz instrukcję bieżącej rundy (z regułą
syntezy w `final`), w przebiegu badawczym tekst roli i u sędziego regułę syntezy. Limen zapisuje ten tekst w pliku
joba, a nowy hook wysyła go po `session_compact` z tymi samymi opcjami co wiadomość kontekstową (E-13). Stan:
napisany 15.12 przy `03820d53`, do pracy delegowanej. -->

# R-220 After a compaction Limen sends again the fixed text a session holds outside its context message
Vision: V-6

## Problem

- D-267 (3), quoted from `plan.md`: "**Q-178 (c).** A new ticket R-220 (M, `delegated`, `night`, stage 9): after a
  compaction Limen sends again the fixed text a session holds outside its context message, the fixed part of its task
  (a group's contract; a research run's role text and the judge's synthesis rule) and the current round's instruction
  (with the rule in `final`), as it sends the context message again (A-086, z. 4); the research runs' hook set
  (`src/runtime/hook-set.ts`) gains it. The session writes V-6's new wording, which says where fixed text sits and that
  it returns after a compaction; a fresh reader checks it against the code, and Adrian accepts it before it replaces
  V-6." D-267 (4): research runs keep no capability frame and no agent register; "A-086's intent, that the
  instructions reach the model, holds through the budgeted task, and after a compaction through R-220".
- A-086's Decision: Limen's instructions reach the model in one context message per session, "re-sent after every
  compaction (E-13, E-14)". The harness principle z. 4: rules are protected from compaction by injecting them again
  from a file.
- E-13 (`plan.md` → `## Engine facts`), quoted: "Every Pi compaction path writes the compaction entry, rebuilds Pi's
  context and awaits `session_compact` before the next model call … The hook re-sends the context message on
  `session_compact`, but no single `sendMessage` option fits every trigger: the default (steer) lands in the next
  request except after a run, where it starts an extra turn; there `triggerTurn: false` is right (between `agent_end`
  and `agent_settled`, `willRetry` false)." D-114 (1) set those options for the context message.
- Pi 1.5.1, from the vendored source: `agent-session.js` appends the compaction entry, refreshes the context and then
  emits `{ type: "session_compact", compactionEntry, fromExtension, reason, willRetry }` (lines 2393-2406 for a manual
  `/compact`, `reason: "manual"`, `willRetry: false`; lines 2682-2697 for the threshold and the overflow);
  `extensions/types.d.ts` lines 634-641 types the event (`reason: "manual" | "threshold" | "overflow"`; `willRetry`
  "True when the aborted turn is retried after this compaction (overflow recovery)").
  `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js`
  `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/extensions/types.d.ts`
- Gate 5.8's sheet (`.night/sheets/Q-176.md`, Q-178, the facts Adrian decided on): the only handler of
  `session_compact` is `deliverContext` in `hook/communication.ts`, and a research run does not load `communication`,
  so the text of its task and of a round's continuation does not return after a compaction; no source has yet shown a
  compaction in a team's session or a research run.
- No note of `plan.md` → `## Tickets` names R-220.

Facts at `03820d53`:
1. `hook/communication.ts:353-421` (`deliverContext`): at `session_start` it sends the context message unless the
   session's context holds it (`heldContext`); at `session_compact`, unless the context still holds it, it sends it
   again, with `{ triggerTurn: false }` between `agent_end` and `agent_settled` when `willRetry` is false, else with
   the default options; `agent_start`, `agent_end` and `agent_settled` keep that window (`ending`).
2. `src/runtime/hook-set.ts:37-45` (`hookSet`): a job loads `finish`, `steering`, `communication`, `rate-limit`, and a
   group's member also `group-peer`; a research run loads `steering` and `rate-limit` only; `hookEntry` names a hook's
   entry `hook/entry/<name>-entry.ts`; `ownHooks` gives a factory its session's set.
3. `src/job/group-packet.ts:58-84` (`memberPacket`): a member's packet, which `jobTaskBody`
   (`src/job/spawning.ts:1170-1188`) puts before its task: the contract of `templates/group-member.md`, its place
   (canonical root, group, team and feature, the `limen` path, for a team job its worker allowance), its packet files,
   and for a team's first job its round's instruction (`roundInstruction`) and the round's end line (`roundEnd`).
4. `src/job/group-rounds.ts:178-224`: a later round of a team is a continuation (`startContinue`) whose instruction is
   `roundPrompt`: the round's instruction, in `final` the synthesis rule (`synthesisRule()`), the teams' results of the
   rounds it reads, and the round's end line; a continuation's task is its instruction (`src/job/continuation.ts`,
   `continuationTask`).
5. `src/research/engine-run.ts:405-411`: a research run's task is its role's preamble, for the judge the synthesis
   rule, then the question and the judge's inputs, written to its job folder's `task.md`; the run's work folder is its
   hooks' project root. A job's context message is a file of its folder (`CONTEXT_FILE`, `context.md`,
   `src/runtime/context-message.ts:29`) that `communication` reads.

## Change

1. Tests first, each failing at `03820d53`, through the fake engine where a session is driven (T-31), the hook's own in
   `test/hook/fixed-text.test.ts`, which this ticket creates:
   - a group's team job: after a compaction its session receives, as a Limen custom message, its contract and place
     and its round's instruction; in a later round's continuation, that round's instruction (in `final` with the
     synthesis rule); a worker of the group receives its contract and place and no round;
   - a research run: after a compaction its session receives its role's preamble, and the judge's also the synthesis
     rule;
   - the options follow E-13 as the context message's do: the default send, and `{ triggerTurn: false }` after a run
     (`agent_end` before `agent_settled`, `willRetry` false); nothing is sent when the context after the compaction
     still holds the fixed text;
   - a job that is no group member, and the coordinator, receive nothing new after a compaction, and the context
     message is sent again as before (`test/hook/communication.test.ts` passes as it is);
   - the hook sets of `src/runtime/hook-set.ts` as Change 4 sets them.
2. The fixed text, written by the code that builds the task into a file of the job's folder, `fixed.md`, which the
   new hook reads (z. 4: injected again from a file); its builders take it from the same functions as the task, so the
   two cannot differ (T-25 (2)):
   - a group member's job (`src/job/spawning.ts`, `src/job/group-packet.ts`): the packet without its round lines
     (contract, place, packet files) and, for a team's job, the round's instruction as the task holds it: in a team's
     first job `roundInstruction` and `roundEnd`; in a round's continuation (`src/job/group-rounds.ts`) its whole
     `roundPrompt`, the synthesis rule included in `final`;
   - a research run (`src/research/engine-run.ts`): its preamble and, for the judge, the synthesis rule;
   - every other job: no `fixed.md`.
3. A new hook `hook/fixed-text.ts` with its entry `hook/entry/fixed-text-entry.ts`: on `session_compact` it reads
   `fixed.md` of its job's folder and, unless the session's context after the compaction holds its message already,
   sends it as a custom message of its own type with no display; the choice of the send's options (E-13, D-114 (1))
   moves from `deliverContext` into one function both hooks call (T-25 (2)); a `fixed.md` that cannot be read is an
   error Pi reports (T-01), and a job folder with none sends nothing, since only Limen's task builders write one.
4. `src/runtime/hook-set.ts`: a group member's job and a research run load `fixed-text`; the comments of the module say
   why.
5. `docs/` sentences whose words this change makes false, where they say what a session holds after a compaction.

## Out of scope

- V-6's new wording: the main session's after this ticket's commit, checked by a fresh reader, then Adrian's
  (D-267 (3)).
- The budgets of the fixed text (R-086, D-267 (7)), and the fixed lines of the turn cue and the tool results (A-077,
  A-041, R-204), which return with each turn or tool call.
- The question and the inputs of a research run, and the task text a coordinator wrote: they are no fixed text of
  Limen's (D-267 (3) names the fixed part).

## Acceptance

- AC-1: `node --test test/hook/fixed-text.test.ts test/hook/communication.test.ts test/hook/entry.test.ts` → exit 0.
- AC-2: `node --test test/job/group-packet.test.ts test/job/group-rounds.test.ts test/research/engine-run.test.ts test/s8-groups.test.ts` → exit 0.
- AC-3: `node --test test/structure.test.ts test/templates.test.ts test/fake-engine.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings hook src/runtime/hook-set.ts src/job/spawning.ts src/job/group-packet.ts src/job/group-rounds.ts src/research/engine-run.ts` → exit 0.
- AC-6 (judgment): after a compaction a group member's session and a research run's session receive again exactly
  the fixed text D-267 (3) names, from the file Limen wrote with the task, through one function of the send's options
  shared with the context message (E-13); no other session's behaviour changes.

## Migration

None: a job started before this change holds no `fixed.md` and its process loads no new hook, since a session's
hooks are fixed when it starts (E-11); a research run is started anew for each hand-off.

## Risk

- A compaction with the fixed text in its kept range would duplicate it; the hook sends nothing when the context holds
  its message, and the task, the first entry, is kept only when nothing is compacted (E-13: one contiguous range).
- Whether the bridge carries the message into the resumed Claude Code session in every trigger is engine-side:
  `unmeasured` until seat step 9.2.

## Rollback

`git revert $(git log --format=%H --grep='^R-220:' adrian-rebuild --)`; a `fixed.md` left in a job folder is read by
nothing then.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-117` under D-183 and D-186, Adrian's to overturn): the fixed text goes into a
   file of the job's folder at the task's build, beside `context.md`, which `communication` reads the same way, so the
   hook computes nothing at a compaction (z. 4: "from a file"); a round's continuation is a job of its own, so its file
   holds its round. A new hook rather than `communication` or `steering`: a research run loads no `communication` (no
   context message, D-262 (3)), and `steering` delivers steers (one responsibility per hook, T-25); D-267 (3) names the
   research set's gain.
2. 2026-12-15 (settled under D-183): a member's fixed text is its whole packet but the round, as the packet is
   Limen's text that the task carries for the session's whole life, and a team's round instruction is the text Limen
   sent for that round, its results' paths included, which the round needs as much as its instruction.
3. 2026-12-15 (review round 1, note 1, `review.md`; the fix of round 2): the hook reads `fixed.md` once, when the
   session starts (its factory or its `session_start`, as `deliverContext` freezes `context.md`), and after a
   compaction sends the text it read then, never a later version of the file; a file it cannot read at the start is
   the error of Change 3, and one that is missing sends nothing. A test that fails before: a session whose `fixed.md`
   changes after its start receives the text of its start after a compaction. Text a session writes into its folder
   therefore never reaches a model as Limen's message (V-5, A-008). The other notes: 2, 3 and 4 unchanged, and the
   T-29 answer to R-248's notes (`review.md`).
4. 2026-12-15 (review round 2, notes 1 and 2, `review.md`; settled by `limen-rebuild-117` under D-183): Decision 3's
   last sentence holds for a session's own folder after its start; a continuation carries its parent's `fixed.md` as
   it carries `context.md` (A-079), so text a parent session wrote there reaches the continuation, which is gate 2's
   accepted risk of a job that tampers with Limen's own files on the agents' account (G2, "Accepted-risk (same
   account)"), since every source a continuation could take the text from lies in `.limen/`, which a job can write; a
   research run is never continued. The approach note is part of the packet Limen builds (Change 2, Decision 2), so it
   is fixed text; Out of scope's "task text a coordinator wrote" means the task's own body.
