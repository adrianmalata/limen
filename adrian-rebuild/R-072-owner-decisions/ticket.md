<!-- PL: Ticket R-072 (A-034, T-05, T-42; D-237): decyzje Adriana z rozmowy z koordynatorem żyją tylko w transkrypcie
i w notatce przekazania, bez sprawdzenia, czy to jego słowa. Zmiana: `limen decide --quote "<jego słowa>"
"<decyzja>" --scope … --until …` dla zarejestrowanego koordynatora; cytat musi być podciągiem wiadomości właściciela
(wpis Pi z rolą `user`) w bieżącej sesji koordynatora, a jedna funkcja rozpoznaje taką wiadomość dla hooka wake,
statystyk i tego sprawdzenia. Wpisy są niezmienne (`.limen/decisions/D-NNN.json`), stan wynika z daty, ticketu,
`--supersedes` i `--revokes`, aktywne widać w `limen status`. Dostarczanie co turę to R-179, `--answers` to R-180.
Stan: aktywny od 7.12, tryb delegated. -->

# R-072 `limen decide`: owner decisions with a checked quote, a scope and a lifetime

## Problem

A-034 (`adrian-rebuild/audit.md`), its Decision: "`limen decide --quote "<my exact words>" "<decision>" --scope
ticket:<FNNN>|project --until <date|ticket-done|revoked>`, a registered-coordinator command. Code checks that the quote
is a substring of a user-role message in the registered coordinator's current session transcript; otherwise it
refuses … (tool results, e.g. GitHub comments, never pass). Entries are immutable, ADR-style: `active`, `expired`,
`revoked`, `superseded by #N`; a change is a new entry. … Expired entries drop out automatically; `limen status` lists
them." Its revision 4: "every message Limen injects is a Pi custom message; 'owner message' = a Pi session entry with
role `user`; One function decides it, used by this check, by every rule that depends on the owner's last message, and
by `limen stats`"; its tests: a fixture session (owner message, wake, context message, cue) "yields only the owner
message; a quote from the context message or from a wake is refused; a scan finds no `sendUserMessage` in hooks
loaded in the coordinator session". Accepted risk (G2): "a job forging a line in the coordinator's transcript".

T-16 (`taste.md`): an owner message is a Pi entry of role `user`; its Check: "A-034 refuses a quote from the context
message and from a wake". T-42 (2): "a time-bound instruction from Adrian's plain words is `limen decide --quote "<his
words>" "<decision>" --scope project --until <date>` (A-034) … unlike `limen rule` it needs Adrian's verified words
and works in one project". T-13: the record's text for agents is plain technical English; the owner's words stay his.
T-19 (5): full ids.

D-237 (`plan.md`, settled by `limen-rebuild-89` under D-183): R-072 keeps "the one owner-message function of A-034's
revision 4 and T-16 (a Pi entry of role `user`), used by the wake hook, the transcript reader of `limen stats` and the
check; `limen decide --quote … "<decision>" --scope … --until …` for the registered coordinator, the quote checked
against the owner messages of its current session, immutable entries with supersede and revoke, the active ones in
`limen status`; seat step 7.3"; the delivery of active entries each run and to a ticket's jobs is R-179, and `limen
decide --answers Q-NNN` is R-180.

Engine facts and the Pi code they come from (D-209 (1)), in `adrian-rebuild/input/vendor/`:
- `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js` lines 813-827: on `message_end` a
  message of role `custom` is persisted by `appendCustomMessageEntry(event.message.customType, …)`, and one of role
  `system`, `user`, `assistant` or `toolResult` by `this.sessionManager.appendMessage(event.message)`. So a wake, the
  context message and the cue (custom messages, D-114, D-120) are `custom_message` entries, never `user` ones.
- `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/session-manager.js` lines 839-849: `appendMessage`
  writes `{ type: "message", id, parentId, timestamp, message }`.
- `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/tools/bash.js` lines 159-171: the bash tool deletes
  `PI_SESSION_ID` and `PI_SESSION_FILE` from the shell's environment and, with `exposeSessionEnvironment` (default
  `true`, line 185), sets `env.PI_SESSION_ID = ctx.sessionManager.getSessionId()` and `env.PI_SESSION_FILE =
  sessionFile`; so a command the coordinator runs knows the file of its own current session. E-5: under the bridge the
  coordinator's bash is Pi's tool.

Facts at `f6e7450e` (`adrian-rebuild/evidence/inventories/R-072.md`, checked here):
1. Two places decide "owner message" today, with no shared function: `hook/wake.ts` (`message_start`, `message.role
   === "user"` sets `ownerTurnAt`) and `src/job/usage.ts` (`messageOf` counts an entry of role `user`, with no text;
   the module is "the one reader of Pi's session files", which `limen stats --sessions` reads through, `readSessionFile`).
   `test/structure.test.ts` scans that no hook the coordinator's session loads calls `sendUserMessage`.
2. The caller check is `registeredCoordinator(root)` (`src/runtime/coordinator-registration.ts`); the registration
   lists the coordinator's Pi session ids; its session files are in `coordinatorSessions(id)`
   (`src/runtime/coordinator-session.ts`), named `<timestamp>_<sessionId>.jsonl`.
3. R-068's questions are the pattern of a coordinator's owner record: `.limen/questions/Q-NNN.json`, one file each,
   written under one lock (`src/owner/questions.ts`, `src/owner/question-changes.ts`); `limen answer`'s quote check
   refuses `QUOTE_NOT_FOUND` unless the trimmed quote is non-empty and the line includes it exactly; `questionLines`
   gives `limen status` its lines (`src/project/summary.ts`). Closed tickets: `closedFeatures` (`src/spec/lanes.ts`).
4. `src/old-names.ts`: `rule`'s refusal says that "no command replaces them yet", `next` null (D-046 (1), D-097 (6) (c)).

Rules: z. 14, z. 15 (the owner's words are evidence; text from tools or wakes is not), T-16, T-42, T-13, T-25 (1)
(one function, one reader, one store), T-38 (validate before any write), T-19 (5), T-10.

## Change

1. Tests first, failing at `f6e7450e`:
   - `test/cli/decide.test.ts` (new), on a plant project with a registered coordinator and a fixture session file in
     its sessions folder holding an owner message (`user`, text parts), a wake (`custom_message`, `limen-wake`), the
     context message, the cue, a tool result (`toolResult`) and a footer entry (`custom`): `limen decide --quote
     "<words of the owner message>" "<decision>" --scope project --until <date>` writes `.limen/decisions/D-001.json`
     and prints its id; a quote from the wake, the context message, the cue, the tool result or the footer, a quote
     that is empty or only spaces, a session file that is not the registered coordinator's, and a caller that is no
     registered coordinator each exit 1 with their code and write nothing; `--scope ticket:F001 --until ticket-done`
     is accepted, `--scope project --until ticket-done` and a malformed date or scope are refused; `--supersedes D-001`
     and `--revokes D-001` write new entries and make D-001 inactive; a supersede or revoke of an unknown or already
     inactive entry is refused; ids follow one another (`D-002`, `D-003`).
   - `test/job/usage.test.ts`: the one owner-message function yields only the owner message of the fixture, with its
     text (string content and text parts joined); `limen stats --sessions` counts as before.
   - `test/cli/status.test.ts`: `limen status` lists each active entry on one line, `D-NNN <decision> (<scope>, until
     <until>)`, within `WIDTH` (T-10), and one line counting the entries no longer active; nothing while none exists.
   - `test/registry.test.ts` and `test/cli/old-names.test.ts`: what the registry's tests require of a new public
     command; `rule`'s refusal names `limen decide`.
2. The one owner-message function (T-16, A-034 revision 4), in `src/job/usage.ts` or a module beside it that the hooks
   may import: whether a Pi message (or a session file's `message` entry) is the owner's, role `user`, and its text;
   `hook/wake.ts`'s `message_start` and `src/job/usage.ts`'s `messageOf` call it; the session file reader gives the text
   of owner messages to the check.
3. `src/owner/decisions.ts` (new), the one store of owner decisions (T-25 (1)): entries `.limen/decisions/D-NNN.json`,
   each `{ id, quote, decision, scope: "project" | "ticket:FNNN", until: "YYYY-MM-DD" | "ticket-done" | "revoked",
   supersedes?, revokes?, session, at }`, written once, atomically, under one lock, never changed; an entry's state is
   derived, never stored: `revoked by D-MMM` or `superseded by D-MMM` when a later entry names it, `expired` when its
   date has passed (the seat's local date, the date itself still active) or its ticket is in `done/` or `dropped/`
   (`closedFeatures`), else `active`. Its reader refuses a file it cannot read as `BAD_DATA`.
4. `limen decide` (`src/commands/decide.ts` (new), `src/registry.ts`: object `owner`, kind `change`, public): the
   registered coordinator alone (`registeredCoordinator`); the session file is `PI_SESSION_FILE`, accepted only when it
   is a file directly in `coordinatorSessions(id)` whose session id the registration lists, else a refusal that names
   why; the quote must be a non-empty (trimmed) substring of the text of an owner message of that file, as `limen
   answer`'s check (`QUOTE_NOT_FOUND`); `--scope` and `--until` required and checked together (`ticket-done` only with
   a ticket scope; a ticket scope names an existing ticket); `--supersedes D-NNN` or `--revokes D-NNN` names an active
   entry (a revoke takes no decision text); every refusal before any write (T-38); its line prints the id and the
   entry, its `next` null. The decision's text is the coordinator's plain technical English (T-13); the quote is the
   owner's words as he wrote them.
5. `src/project/summary.ts`: `limen status` prints the active entries and the count of the others (Change 1);
   `src/old-names.ts`: `rule`'s `instead` names `limen decide` for a time-bound instruction from the owner (T-42),
   `next` still null.
6. `templates/manual.md`, "Questions for the owner": one sentence that a decision the owner gives in the conversation
   is recorded with `limen decide --quote "<his words>" "<decision>" --scope … --until …`, within T-09's budget.
   `docs/commands.md` (the command, its refusals, the status lines) and `docs/jobs.md` or the page of `.limen/`'s files
   (`.limen/decisions/`).

## Out of scope

- The active entries in the coordinator's context each run and in a ticket's jobs, and the handoff reminder's item on
  the owner's decisions: R-179 (D-237).
- `limen decide --answers Q-NNN`: R-180 (D-237).
- A decision with a revisit signal (D-193), the footer's renderer (R-073), owner touchpoints in `limen stats` (R-076).

## Acceptance

- AC-1: `node --test test/cli/decide.test.ts` → exit 0.
- AC-2: `node --test test/job/usage.test.ts` → exit 0.
- AC-3: `node --test test/cli/status.test.ts` → exit 0.
- AC-4: `node --test test/registry.test.ts` → exit 0; `node --test test/cli/old-names.test.ts` → exit 0.
- AC-5: `node --test test/hook/wake.test.ts` → exit 0; `node --test test/structure.test.ts` → exit 0.
- AC-6: `node --test test/runtime/context-message.test.ts` → exit 0; `node --test test/templates.test.ts` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-072.fails
  test/cli/decide.test.ts test/job/usage.test.ts test/cli/status.test.ts` → exit 0; its run in `outcome.md` → `##
  Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-072.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/owner/decisions.ts src/commands/decide.ts src/job/usage.ts
  src/registry.ts src/project/summary.ts src/old-names.ts hook/wake.ts test/cli/decide.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): one function decides an owner message and its three users call it; the check reads only owner
  messages of the registered coordinator's current session file, never a custom entry, a tool result or a footer
  entry; an entry is never rewritten and its state is derived; no refusal writes.

## Migration

None: `.limen/decisions/` is new and optional; a project without it has no decisions.

## Risk

1. `PI_SESSION_FILE` is missing when Pi's bash runs with `exposeSessionEnvironment` off, or under a tool that is not
   Pi's: `limen decide` refuses and names the variable; seat step 7.3 checks it on the seat.
2. A consent such as "zgodnie z rekomendacjami" passes as a quote, so the decision's text is the coordinator's reading
   of it; the entry keeps the quote and the session beside it, which is A-034's evidence, and the owner sees the
   active entries in `limen status`.
3. A job that writes `.limen/decisions/` or a line into the coordinator's session file forges an entry: G2's accepted
   risk, as for records and transcripts.

## Rollback

`git revert $(git log --format=%H --grep='^R-072:' adrian-rebuild --)`; `.limen/decisions/` stays as unread files.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-89` under D-183 and D-186, how a decided fix is built; the inventory's "Not
  settled" points 1–9 and 14, none turning on what only Adrian knows or values): (1) entries in `.limen/decisions/`,
  one file each, as R-068's questions in `.limen/questions/` (T-25 (1)), under G2's accepted risk as every record; (2)
  ids `D-NNN` per project, as `Q-NNN`; (3) the current session is the file `PI_SESSION_FILE` names, checked against the
  registration, read whole (every branch holds the owner's words); (4) any owner message of it (A-034), not only the
  last (step 7.3 checks the last one as an example); (5) the match is `limen answer`'s: exact, non-empty after trim,
  no minimum length, since A-034 chose a substring and R-068 the same rule; (6) the decision's text in plain technical
  English, the quote in the owner's words (T-13); (7) a date entry is active through that date, local to the seat;
  `ticket-done` only with a ticket scope, and a dropped ticket ends it too; `--scope` and `--until` required; (8)
  `--supersedes D-NNN` and `--revokes D-NNN`, each with its own quote, A-034's words for the states; (9) `limen status`
  lists the active entries and counts the others, since the expired ones are no longer instructions and their files
  stay; (14) `rule`'s refusal names `limen decide`, `next` null (D-046 (1)).
