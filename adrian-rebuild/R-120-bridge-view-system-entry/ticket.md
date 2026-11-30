<!-- PL: Ticket R-120 (D-148, T-31): widok bridge'a z R-038 zrzuca wpisy `system` Pi przed szukaniem końcowego ciągu
wiadomości użytkownika, a bridge zatrzymuje ten ciąg na wpisie `system`. Dlatego pierwsza tura nowej sesji (wiadomość
kontekstowa, pusty wpis `system`, prompt) była w widoku jednym rekordem `fresh`, a na seacie jest REBUILD: wiadomość
kontekstowa jako historia, odpowiedź Claude Code `No response requested.` i prompt. Ticket poprawia widok, fake engine
(pusty wpis `system` Pi przed pierwszym przebiegiem sesji) i testy; potem tag PATCH a0.4.1 i ponowny krok 4.1. Stan:
napisany 30.11 przy `8edf365`; zamknięty 30.11 (`done`), z poprawkami F1–F2 po recenzji rundy 1 w decyzji 1. -->

# R-120 The bridge view stops the trailing run at Pi's `system` entry and declares Claude Code's reply to a history that ends in a user record

## Problem

Seat step 4.1 (2026-11-29, `plan.md` → `## State` → "`limen-rebuild-47`"): `seat/bridge-contract.ts` exited 1 on the
first turn of a new coordinator session. The first user record of the Claude Code session file differed from the
view's at byte 48277: the file's record ends with the context message, where the view goes on with `\n\n` and the
prompt. The Pi session holds `limen-context` (48,201 B), an empty `system` entry, the user prompt, `limen-turn-cue` and
`limen-board`; the Claude Code file holds the context message alone (48,201 B), then an `assistant` record `No response
requested.` (22 B), then the prompt with the cue and the board (694 B). Step 4.2 (c) (2026-11-30) showed the same order
in a job's session: `limen-context`, an empty `system` entry, the user prompt, the cue.

D-148 (`plan.md` → `## Decisions`), quoted: "the cause is R-038's view, not the model's input: Pi 1.5.1 puts an empty
`system` entry between the session's `limen-context` message and the first prompt, the bridge's trailing user run
stops at it (`trailingUserRunStart`, `bridge@5.0.3/src/session-persistence.ts#L413-L417`), so the context message is
imported as its own history record (REBUILD), and Claude Code adds `No response requested.` as the assistant record
after it on resume; `src/runtime/bridge-view.ts` drops `system` entries before it finds the run (`trailingRun`), so it
declares one joined `fresh` record. A fix, not the rollback of 0.7: a stage-4 fix ticket R-120 (the view finds the run
as the bridge does and declares Claude Code's record after a rebuilt history that ends in a user record, with its tests
and the fake's reference views), the PATCH tag a0.4.1, its deployment, and step 4.1 again". D-149: the model receives
the context message whole and first either way, so only the declaration is wrong. T-31 (1): the view is one pure
function that the fake engine and the seat contract both use, so the fake cannot drift from what is compared.

Engine facts (to be added to `plan.md` → `## Engine facts` as E-23 by the main session in this ticket's commit):
1. Pi 1.5.1 records a `system` entry with empty `content` before a run whenever the system prompt's sections differ
   from the last ones the session recorded (`_preparePromptAndToolLoadout`,
   `pi-coding-agent@1.5.1/dist/core/agent-session.js#L1387-L1393`), so always before the first run of a session. A
   custom message sent before that run with no trigger (Limen's `limen-context`) stands before the entry; the run's
   trigger, its `nextTurn` messages and the `before_agent_start` messages come after it. A continuation's copied
   session already holds the entry, and its new run added none on the seat (step 4.2 (c)).
2. The bridge walks back from the end over `role === "user"` messages only (`trailingUserRunStart`,
   `bridge@5.0.3/src/session-persistence.ts#L413-L417`), on Pi's messages, where custom messages arrive as `user`
   (E-11) and the `system` entry stays; the prior messages are converted with `system` entries dropped, and zero
   converted records is a clean start, any other number a REBUILD that imports them (`#L562`, `#L646-L681`).
3. Claude Code, resuming a session file whose last record is a user record with text, writes an `assistant` record
   whose text is `No response requested.` before the query's prompt (observed on the seat, step 4.1, 2026-11-29). A
   history that ends in a tool result was not observed.

Facts at `8edf365`:
1. `serve` (`src/runtime/bridge-view.ts:237-267`): with no cursor, `trailingRun(messages)`, then `fresh` when `history`
   is empty, else `rebuild`; with a cursor, `restart`, `rebuild` or `proceed`, or REUSE when the tail is all user turns
   (`:259-266`).
2. `trailingRun` (`:343-350`) drops every `system` entry first, then walks back over `isUserTurn` (`:335-337`: `user`,
   `custom`, `compactionSummary`); `history` (`:356-359`) also drops them. So `[custom, system, user, custom, custom]`
   gives a run of four, an empty history, and `fresh` with one joined record.
3. `rebuild` (`:282-285`) and `restart` (`:291-298`) put `historyRecords(history(messages, run))` before the prompt.
4. The fake engine never writes a `system` entry: `prepare` (`test/fake-engine.mjs:373-390`) builds a run from its
   trigger, `nextTurn` and the handlers' messages; `modelCall` (`:523-528`) drops `system` entries only for the
   `context` event; `writeView` (`:503-517`) passes every message to `bridgeView`.
5. `test/cli/spawn.test.ts:548` expects a job's first call as `{ prompt: [{ role: "user", text:
   [`${context}\n\n${task}\n\n${cue}`] }], path: "fresh" }`, the declaration the seat contradicts.
   `test/runtime/bridge-view.test.ts:114-133` ("a Pi system entry is dropped, …") covers `[system, user]`, a first
   turn with nothing before the entry, which stays `fresh`.
6. `seat/bridge-contract.ts:82` compares the view's first user record of the first call with the Claude Code file's
   first user record; after the fix that record is the context message alone, as on the seat.

## Change

1. `src/runtime/bridge-view.ts`:
   - `trailingRun` walks back over the messages as Pi hands them, `system` entries included, and stops at the first
     message that is no user turn, a `system` entry included (engine fact 2). `history` is every message before the
     run, `system` entries dropped. So a first call of `[custom, system, user, custom…]` takes REBUILD with the custom
     message as its history, and `[system, user]` stays `fresh`.
   - After the history records of `rebuild` and `restart`, when the last of them is a user record with text (not a
     tool result), the view declares `{ role: "assistant", text: ["No response requested."] }` before the prompt
     record (engine fact 3), the text as an exported constant whose comment cites E-23.
   - The comments of `serve`, `trailingRun`, `history`, `rebuild` and `restart` say this and cite D-148 and E-23.
2. `test/fake-engine.mjs`: before a run, when the session holds no `system` entry yet, the fake appends Pi's empty
   `system` entry (`{ role: "system", content: "" }`) ahead of the run's messages, so the first run of a session has
   it after any custom message sent before the run (engine fact 1); a continuation's copied session holds it already.
   The comment cites `agent-session.js#L1387-L1393` and E-23. The `context` event still gets no `system` entry.
3. Tests:
   - `test/runtime/bridge-view.test.ts`: (a) a first call of `[custom("ctx"), system, user("task"), custom("cue")]`
     takes `rebuild` with the records `[ctx]`, `No response requested.`, and `task\n\ncue` as the prompt; (b) a call
     whose rewritten history ends in an assistant record gets no added record; (c) a REBUILD whose history ends in a
     tool result gets no added record; (d) the test at `:114-133` stays. (a) fails at `HEAD`.
   - `test/cli/spawn.test.ts:548` and every other expectation of a job's or coordinator's first view that the fake's
     entry changes (in `test/cli/continue.test.ts`, `test/fake-engine.test.ts` and the rest): the new declaration,
     not a weaker assertion. Each changed expectation fails at `HEAD`.
4. `docs/`: wherever a doc says what the model receives on a session's first call under the bridge, it says the
   context message comes as its own record, then Claude Code's `No response requested.`, then the prompt (search
   `docs/` for it; none may need a change).

The main session makes, in this ticket's commit, the `plan.md` changes D-148 lists beside the code: E-23 in `## Engine
facts`; step 4.2's text and M-02's method name the Claude Code session file (its `user` and `api-request-*` records)
instead of the per-query CLI log (`## State`, 4.2 (a)).

## Out of scope

- The contract's scope (`seat/bridge-contract.ts`): it still compares the first user record; comparing every record
  of the first call is R-116's (stage 5), which this ticket does not change.
- A history that ends in a tool result: no added record, as today (engine fact 3; not observed).
- The bridge's later turns (REUSE, `proceed`) and compaction paths other than the shared `trailingRun`/`history`.
- `plan.md`, `taste.md` and the rest of `adrian-rebuild/`: the main session's.

## Acceptance

- AC-1: `node --test test/runtime/bridge-view.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/cli/continue.test.ts` → exit 0.
- AC-4: `node --test test/fake-engine.test.ts` → exit 0.
- AC-5: `git grep -q 'No response requested' -- src/runtime/bridge-view.ts` → exit 0.
- AC-6: `git grep -q 'D-148' -- src/runtime/bridge-view.ts test/fake-engine.mjs` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-120.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-120.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): the view's run and history follow engine facts 1–3 and nothing else; the fake writes the `system`
  entry only where Pi 1.5.1 would; no expectation is weakened to pass.

## Migration

None: no format on disk changes.

## Risk

- Engine fact 3 was observed once, on a first turn; the view declares it for every rewritten history ending in a user
  record with text. Step 4.1 again on a0.4.1 checks the first-turn case; a later REBUILD with such a history is the
  same resume of the same file.
- The fake's `system` entry changes the view of every first call in the suite; the gate shows each.

## Rollback

`git revert $(git log --format=%H --grep='^R-120:' adrian-rebuild)`; the seat goes back to a0.4.0 by
`seat/deploy.ts` with its full SHA.

## Decisions

Review round 1 (2026-11-30, by day; `review.md` → Round 1), the findings to fix:
1. F1 (note 2): `rebuiltHistory` (`src/runtime/bridge-view.ts`) drops `&& last.text.length > 0`, which never fails,
   because the bridge stores every user record with text (`storedText`: `[empty]` or `[image]` when nothing else is
   left) and a summary record always has text; a tool result is a `tool` record, so the role alone excludes it. The
   comments of `rebuiltHistory` and `NO_RESPONSE_REQUESTED` state the rule as "the last record is a user record" (an
   empty or image-only message stands there as `[empty]` or `[image]`), and Change 1's "user record with text (not a
   tool result)" is read that way. No test changes: the behaviour is the same. F2 (T-30): `restart`'s comment says
   what the bridge sends (Pi's messages before the trailing run, the request the killed query answered unless the
   run holds it, the run, the notice) and, apart from it, that Claude Code's reply stands after the history's records
   when they end in a user record (E-23, D-148), so no sentence reads as if the bridge sent that reply.
