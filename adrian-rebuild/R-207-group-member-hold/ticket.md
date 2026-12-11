<!-- PL: Ticket R-207 (etap 8, część podziału R-077 według D-254): członek zespołu grupy z przydziałem workerów
dostaje wyniki swoich workerów bez `limen group wait`. Hook `group-peer` w sesji członka wstrzymuje koniec tury
zdarzeniem Pi `agent_before_settle`, dopóki żyje któryś worker jego zespołu, i podaje każdą partię zdarzeń grupy jako
własną wiadomość `limen-*` z kontynuacją, ograniczony terminem członka. `group wait`, jego limit i pole rejestru
`movedBy` znikają; stara nazwa odmawia z exit 2. Stan: napisany 10.12 z inwentarza R-077, sprawdzony 11.12 przy
`86d1918b`, w nocy 11.12 przy `3046ebf9` po R-206 (Decyzja 3); zrobiony w nocy 11.12, z poprawkami recenzji
(Decyzje 4 i 5). -->

# R-207 A team member gets its workers' results without `limen group wait`, which goes with the registry's `movedBy`

## Problem

- D-042: "`group wait` stays, as an internal command for team members with a worker allowance, because a member is
  itself a job, whose job ends with its turn, so it keeps its turn open with `group wait` while its workers run […] Its
  entry carries `movedBy: "R-077"`. […] R-077's criteria do not check only the removal: the cause stays after R-077,
  so they also check that a team member with a worker allowance gets its workers' results without `group wait` […]
  R-014's test fails once no entry has `movedBy` any more, with the message to remove the field and the exception, so
  whichever ticket removes the last entry also removes the field". D-039: the last moved entry "removes the field and
  the exception, and the test becomes the plain rule: a top-level command acts only on `job`, `owner` or `project`."
- The note of `## Tickets` (D-042), which D-254 (1) gives to R-207: "its criteria include "the command registry holds
  no entry with `movedBy` naming this ticket" (`group wait`) and a fake-engine test in which a team member with a
  worker allowance gets each worker's result although it no longer calls `group wait`, including a worker that ends
  after the member's turn would have ended."
- D-254 (1): "R-207 (M, after R-204) a team member gets its workers' results without `limen group wait`, which goes
  with the registry's `movedBy` (D-039, D-042)". (3), the inventory's §4(b) 4 and 10 as it recommends: "a member's
  hold by `agent_before_settle` if a fake-engine test shows it in print mode, else a worker's end continues the
  member's job (R-207 decides by that test)"; the adapter gains `agent_before_settle` (T-32); the deletion of the
  sentence of `templates/group-member.md` that carries `<!-- limit: group-wait-seconds -->`, "only, writes no new
  words, and keeps the `removed by R-077` marker on the rest".
- T-16: Limen's messages to a session are `limen-*` custom messages. T-37: a removed name exits 2 with its `next`.
- Engine facts, quoted from the vendored code (Pi 1.5.1, `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js`):
  - Lines 1515-1523: after each run the loop calls `await this._runBeforeSettleBoundary()` and, when it returns true,
    `await this.agent.continue()`, so a continued boundary starts another turn of the same run.
  - Lines 1630-1652, `_runBeforeSettleBoundary`: it awaits `emitBoundary({ type: "agent_before_settle", … })`, commits
    the returned `entries`, flushes the pending custom messages, and returns `result.continue ||
    this.agent.hasQueuedMessages()` unless `!finalContext.canContinue`, which reports "requested continuation without
    runnable model context" and settles.
  - Lines 676-685, `_buildBoundaryContext`: `canContinue` holds when the final LLM message's role is not `assistant`
    (`contextCanContinue`) or custom messages are pending; a custom message reaches the model as `user` (E-11), so a
    boundary entry of type `custom_message` makes the context continuable.
  - `core/extensions/runner.js` lines 767-787, `emitBoundary`: each handler is awaited (`await handler(event, ctx)`), its
    `entries` and `continue` kept, so a handler may hold the boundary for as long as it awaits.
  - `core/extensions/types.d.ts` lines 778-784 (`CustomMessageEntryDraft`: `type: "custom_message"`, `customType`,
    `content`, `display`) and 811-818 (`BoundaryResult { entries?, continue? }`; "Fired before final settlement. May
    append entries and ensure one next provider request.").
  - `modes/print-mode.js` lines 111-115: print mode (`--mode json`, a job's) runs `await session.prompt(…)`, the same
    loop, so the boundary holds a job's run before Pi exits.
  - So mechanism (i) holds by the code: the inventory's open point 3 is answered by these lines, and the fake engine
    emulates them (Change 2); the real Pi under the bridge is checked at seat step 8.1.
- Today at `3046ebf9` (Decision 3): `src/commands/group-wait.ts` (`groupWaitCommand`, `waitGroup`, `waitCapped`); the
  registry's entry `group wait` with `movedBy: "R-077"`, the only one (`src/registry.ts` lines 1583-1608, the field at
  lines 92 and 110); the limit `group-wait-seconds` (`src/limit-registry.ts` lines 241-248); `test/registry.test.ts` lines 58
  (`MOVED`), 121, 151-165 ("D-039: the moved entries are exactly …") and 361 and 369 (filters by `movedBy`);
  `test/structure.test.ts` lines 201-226 (T-38's ratchet exempts `movedBy`) and 1965-1977 (`movedCommandFiles`, used
  at lines 2009 and 2060); `templates/group-member.md` line 6's last sentence; `docs/groups.md` lines 60-61, 67, 71
  and 140, `docs/commands.md` lines 11, 15, 145 and 427, `docs/setup.md`'s limits table row, and `src/parser.ts` line 75's
  example. A member's events come by `acceptBatch` (`src/job/group-events.ts`): its
  team's workers' terminal states and advisories as `lifecycle` events, peer findings and results; `hook/group-peer.ts`
  appends a batch to a member's tool result, acknowledges it at the `message_end` of a `toolResult` or `custom` message
  and records its observation at the next assistant message. `src/runtime/pi-api.ts` declares no
  `agent_before_settle`.

## Change

1. **The hold** (`hook/group-peer.ts`, in a group member's session only; the lead and a job that is no member get no
   handler): an `agent_before_settle` handler. While the member's run is neither stopped nor closed, its deadline is
   ahead, and a worker of the member's team (`run.members`, role `worker`, same team) has a record that is not
   terminal or a batch for the member is pending, it awaits the next batch (`acceptBatch`, polled as `waitGroup`
   polls, every 100 ms) and returns it as one `custom_message` entry (`customType` `limen-group-delivery`, `display`
   false, the batch's text under its fixed header) with `continue: true`. Otherwise it returns nothing and the member
   settles. A batch delivered this way is acknowledged and observed as a tool result's is, and released when the
   session ends before the member's next turn read it.
2. **The adapter and the fake engine** (T-32): `src/runtime/pi-api.ts` declares `agent_before_settle` and its result,
   with a checked reader of the event; `test/fake-engine.mjs` emits it as Pi 1.5.1 does at the end of a run (the lines
   quoted above): it awaits each handler, appends the returned entries to the session as custom messages that the
   hooks' `context` and `message_end` handlers see, and on `continue` with a continuable context runs one more turn,
   which records the delivered texts where a test reads them; its header lists the new behaviour.
3. **`group wait` goes**: `git rm` of `src/commands/group-wait.ts`; the registry entry goes, and with it the field `movedBy`
   and its doc comment (`src/registry.ts`), the exceptions of `test/registry.test.ts` (the moved list and its test
   become the plain rule of D-039, and the filters at lines 361 and 369 read the registry without the field) and of
   `test/structure.test.ts` (the ratchet's `movedBy` clause and `movedCommandFiles` with its two uses); the limit `group-wait-seconds` leaves `src/limit-registry.ts`, and `docs/setup.md`'s generated
   table follows.
4. **The old name** (`src/old-names.ts`, T-37): `limen group wait` exits 2, `next` null, saying a member's turn stays
   open while its workers run and their results reach it as messages.
5. **Texts**: the last sentence of `templates/group-member.md` line 6, with its `<!-- limit: group-wait-seconds -->`,
   is deleted, no word added, the `removed by R-077` marker kept; `docs/groups.md` (the two `group wait` lines of the
   example, lines 67 and 71, and line 140's guard list), `docs/commands.md` (line 11's sentence on the command a later
   ticket moves, line 15's `group wait` clause, line 145's usage, line 427 and the
   internal commands' list) and `src/parser.ts` line 75's comment say what is true at this commit (D-121); help and
   context-message goldens follow.
6. **Tests first**, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/hook/group-peer.test.ts`
   (the hold returns a batch with `continue` while a worker lives, nothing once none lives and no batch waits, nothing
   past the deadline or after a stop; no handler in a lead's session); a fake-engine test (in `test/s8-groups.test.ts`
   or a new `test/group-member-hold.test.ts`) in which a member with a worker allowance that never calls `group wait`
   gets each worker's result, including a worker that ends after the member's turn would have ended, each batch
   acknowledged once; `test/registry.test.ts` (no entry has `movedBy`; the plain rule); `test/cli/old-names.test.ts`
   (`group wait` exits 2 with `next` null); `test/cli/group.test.ts` (its `group wait` tests go or become the old
   name's); `test/limit-registry.test.ts` and `test/templates.test.ts` (no `group-wait-seconds`).

## Out of scope

- The lead's hearing of the group, its hook, timer and Herdr prompt (R-206); routes, the team role's name and the
  fixture (R-208); the prompt texts beyond the one deleted sentence, among them how a team launches its workers (R-077).
- Peer batches' form and a tool result's structured content (R-204, done).

## Acceptance

- AC-1: `node --test test/hook/group-peer.test.ts test/s8-groups.test.ts` → exit 0.
- AC-2: `node --test test/registry.test.ts test/structure.test.ts test/cli/old-names.test.ts test/cli/group.test.ts` → exit 0.
- AC-3: `node --test test/limit-registry.test.ts test/templates.test.ts test/help.test.ts test/fake-engine.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings hook src/registry.ts src/old-names.ts src/runtime/pi-api.ts src/limit-registry.ts test` → exit 0.
- AC-6: `git grep -n -w -e movedBy -e group-wait-seconds -e groupWaitCommand -- src hook templates test` → exit 1.
- AC-7: `git grep -n -e "limen group wait" -- templates docs/groups.md` → exit 1.
- AC-8 (judgment): a member's turn stays open only while a worker of its team lives or a batch waits, never past its
  deadline or a stop; every batch reaches it as a `limen-*` custom message, acknowledged once and released when the
  session ends first; no lead and no non-member session holds.

## Migration

The refusal of the old CLI form: `limen group wait` exits 2 through `src/old-names.ts`, with its test (T-37). Nothing
on disk changes: events, receipts and runs keep their form. The group module is off on the seat (G1.10), so no member
runs the old prompt at the deployment, which runs with no job (D-079).

## Risk

- A held member spends no tokens while it waits, but holds its job slot and its route's window until its workers end
  or its deadline: as `group wait` did, bounded by the same deadline.
- The real Pi under the bridge may differ from the vendored code's reading (a boundary handler's long await, a custom
  entry's `message_end`): seat step 8.1 runs a trial group whose team has a worker (T-28 (5)).

## Rollback

`git revert $(git log --format=%H --grep='^R-207:' adrian-rebuild)`.

## Decisions

Settled by `limen-rebuild-106` on 2026-12-10 under D-183, D-186 and D-254, each Adrian's to overturn:
1. Mechanism (i), the hold by `agent_before_settle`, since the vendored code quoted in `## Problem` shows that a
   boundary handler is awaited and that a custom entry with `continue` starts another turn in print mode; D-254 (3)'s
   fallback (ii), a worker's end continuing the member's job, is not built. The fake engine emulates the quoted
   lines, so its test shows the hook's side; the engine's side is seat step 8.1's.
2. `limen group wait`'s old name has `next` null, as `limen spawn judge`'s (D-251 (6)): Limen delivers the results
   itself, so no command replaces it.

The night run of 2026-12-11, at protocol step 2:
3. The facts of `86d1918b` checked at `3046ebf9`, after R-206, which changed `src/registry.ts`, `src/limit-registry.ts`,
   `test/structure.test.ts`, `test/registry.test.ts`, `test/cli/group.test.ts`, `test/s8-groups.test.ts`,
   `hook/group-peer.ts`, `src/job/group-events.ts` and the docs: the registry entry moved to lines 1583-1608 and
   `movedCommandFiles` to lines 1965-1977 with its uses at 2009 and 2060; the other places hold. `hook/group-peer.ts`
   is a member's hook only since R-206 (no coordinator loads it), with one function per handler (`onToolResult`,
   `onContext`, `onMessageEnd`, `onShutdown`), so the hold of Change 1 is one more such function. `docs/commands.md`
   line 11 ("The command that a later ticket moves (`group wait`) still prints as it goes until that ticket moves
   it.") is false after this ticket, so Change 5 names it (D-121). AC-6's and AC-7's `git grep` at `3046ebf9` find
   only lines the ticket removes.

Night run of 2026-12-11, review round 1 (`review.md`), the findings to fix in round 2 (protocol step 6):
4. Note 1: the hold returns nothing (no entries, no `continue`) as soon as the handler's context has pending messages
   (`ctx.hasPendingMessages()`) or its signal is aborted (`ctx.signal?.aborted`), checked before each poll, so Pi's
   `_runBeforeSettleBoundary` continues the run for a queued steer (`result.continue ||
   this.agent.hasQueuedMessages()`, `agent-session.js` lines 1630-1652) and settles on an abort; the next settle of
   the continued run holds again while the condition of Change 1 holds. The vendored source: `ctx.signal` and
   `ctx.hasPendingMessages()` in `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/extensions/types.d.ts`
   lines 259-264. The adapter (`src/runtime/pi-api.ts`) declares the two members it reads (T-32), the type contract
   checks them, and the fake engine gives them. Tests: a hold with a pending message returns nothing at once; an
   aborted signal ends the hold at its next check.
5. Note 2: the hold polls `acceptBatch(identity, Date.now(), "skip")`, as `waitGroup` did, so a tick that meets the
   group lock held skips to the next tick and no LOCK_TIMEOUT leaves the handler. Test: a hold whose first tick meets
   the lock held by another process still returns the batch once the lock is free, with no error.
