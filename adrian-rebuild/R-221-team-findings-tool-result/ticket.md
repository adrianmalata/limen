<!-- PL: Ticket R-221 (etap 9, D-267 (5), A-069): na końcu tury joba zespołu hold podaje wiadomością tylko linie cyklu
życia pisane przez Limena, ustalenia koordynatora i liczbę czekających ustaleń zespołów i workerów, a ich teksty
docierają wyłącznie w wyniku narzędzia. Ticket wyklucza dwie pułapki z arkusza Q-179: pętlę tur z samą liczbą do
terminu (tura z liczbą tylko przy nowym ustaleniu) i job, którego ustalenia przepadają (Limen dopisuje nieprzeczytane
do wyniku rundy zespołu jako dane). Stan: napisany 15.12 przy `88e210e3`, do pracy delegowanej. -->

# R-221 A team job reads the findings of other members only in a tool result
Vision: V-5

## Problem

- D-267 (5), quoted from `plan.md`: "**Q-179 (b).** A new ticket R-221 (S, `delegated`, `night`, stage 9): at the end
  of a team job's turn the hold delivers only Limen's lifecycle lines, the coordinator's findings and the count of the
  waiting findings of teams and workers, whose texts reach the job only in a tool result (A-069, z. 15); D-042 holds;
  the ticket excludes a loop of count-only turns until the deadline and a job that ends with findings unread."
- The sheet's two traps (`.night/sheets/Q-176.md` → Q-179, facts): "hold trzyma, póki czeka paczka (`batchPending`,
  `hook/group-peer.ts:188-211`), więc zespół bez wywołania narzędzia dostawałby same liczby aż do terminu; a hold, który
  drugi raz nie trzyma, kończy job zespołu z nieprzeczytanymi ustaleniami, które nie trafią do jego wyniku. Ticket musi
  wykluczyć obie."
- A-069's Decision: "fix — A peer batch is structured data: under a fixed header, a JSON-encoded list of messages
  (author = team id, length, text as a JSON string); the tool-result channel stays (groups module)." z. 15: a tool
  result is data, not instructions.
- At `88e210e3`:
  - `hook/group-peer.ts` `onBeforeSettle` and `heldBatch` (lines 155-211): at a completed run's end of a team's job
    the hold gives the job's whole next batch (`acceptBatch`) as one hidden `custom_message` of type
    `limen-group-delivery` with `continue: true`, and holds while a worker of its team runs or `batchPending` is true.
    `onToolResult` (lines 121-143) appends a batch to each tool result; that channel stays.
  - `src/job/group-events.ts`: a `lifecycle` event's text is Limen's (`sweepLifecycle`, lines 149-157: `${role}
    ${id}: ${field} ${value}`); a `finding` is a model's text from `limen group share` (`shareEvent`, lines 48-81), its
    `author` the member's job id or `coordinator` (`COORDINATOR_RECIPIENT`, `src/job/group-cabinet.ts:350`) for the
    coordinator's; `eligibleEvents` keeps an event eligible for a member's continuation unless an ancestor processed
    it (`processedByAncestor`); `deliveryText` writes the header line and one JSON line.
  - `src/job/group-rounds.ts` `saveRoundResults` (lines 161-173) writes each team's final message as its round result
    (`roundResultText`), which the next round's continuation names under "Team results" and the group's result reads;
    `findingLines` (line 289) lists every finding in the group's result.
  - Note of `## Tickets` for R-221 (R-207 OP 4): the test "the hold waits for a worker of its team that ends while it
    holds, and returns the batch of the worker's end" (`test/hook/group-peer.test.ts:329-337`) starts the handler
    without awaiting it and then writes the worker's `done`, so the hold's first look may already read `done` and the
    test passes without the loop; "R-221 … makes that test write `done` only after the hold has looked once and seen
    the worker running, so it fails without the loop."
- Engine facts, quoted from the vendored code (Pi 1.5.1,
  `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js`):
  - Lines 1630-1652, `_runBeforeSettleBoundary`: it awaits `emitBoundary({ type: "agent_before_settle", … })`, commits
    the returned `entries`, flushes the pending custom messages, and returns `result.continue ||
    this.agent.hasQueuedMessages()`; line 1525 then `await this.agent.continue()`, one more turn of the run (review
    round 1, note 1).
  - Line 673, `_buildBoundaryContext`: `convertToLlm(projection.messages)`, which turns a custom message into a `user`
    message (`core/messages.js` lines 89-95, `case "custom"` → `role: "user"`; E-11).
  - `core/extensions/types.d.ts` lines 1129-1140: a `tool_result` handler that replaces the content alone drops the
    structured content, so the hook returns both (R-043 Decision 10).

## Change

1. Tests first, each failing at `88e210e3`, in `test/hook/group-peer.test.ts` (and `test/job/group-events.test.ts`,
   `test/job/group-rounds.test.ts` for the parts there):
   - With a lifecycle event, a coordinator's finding, a finding of another team and a finding of a worker of its team
     waiting, the hold gives one hidden `limen-group-delivery` message whose events are the lifecycle line and the
     coordinator's finding, and whose JSON names how many findings wait (2) with neither finding's text; the two stay
     queued, unleased, and come whole with the job's next tool result.
   - With only findings of teams or workers waiting and no worker running, the hold gives one count-only message
     (no event text) with `continue: true`; at the run's next end with the same findings still waiting and nothing
     new, it gives nothing and the run ends (no second count-only turn, trap 1). A finding shared after the count
     gives one more count-only message at the next end (the waiting set holds a finding not counted before).
   - Trap 2: a team job whose run ends with findings it did not read: the round result Limen saves for its team holds
     the team's final message, then a Limen line with their count and one line per finding, each team, job and text
     a JSON string (`escapedJson`), as `findingLines` writes them; with none unread, the result is the final message
     alone, as today.
   - R-207 OP 4: the test of `:329` writes the worker's `done` only after the hold has looked once and seen the worker
     running (a test seam that observes the hold's look, or a poll of a mark the look leaves), so it fails when the
     hold returns after its first look.
2. `src/job/group-events.ts`: the hold's batch takes only `lifecycle` events and findings whose author is
   `COORDINATOR_RECIPIENT`, and its JSON gains the count of the findings of teams and workers that wait for the job,
   which stay queued; a function gives the findings a member's job left unread (eligible and not processed) for the
   round result. The tool result's batch is unchanged.
3. `hook/group-peer.ts`: the hold gives the batch of Change 2; a count-only message only when the waiting findings
   hold one the session's hold has not counted before (kept in the session's memory, as its leases are); otherwise it
   holds only while a worker of its team runs or a lifecycle line or a coordinator's finding waits.
4. `src/job/group-rounds.ts`: `saveRoundResults` appends the unread findings of Change 2 to the team's round result.
5. `docs/groups.md` (the hold's paragraphs and **Delivery evidence**): what the hold gives, the count, and where
   unread findings go.

## Out of scope

- The tool-result channel (`onToolResult`) and the delivery format's other fields.
- The coordinator's `limen steer`, which reaches a job as `user` at a turn's end (`hook/steering.ts`): A-028's
  accepted channel.
- A command that reads the waiting findings: any tool call's result carries them.

## Acceptance

- AC-1: `node --test test/hook/group-peer.test.ts test/job/group-events.test.ts test/job/group-rounds.test.ts` → exit 0.
- AC-2: `node --test test/s8-groups.test.ts test/structure.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings hook/group-peer.ts src/job/group-events.ts src/job/group-rounds.ts test/hook/group-peer.test.ts` → exit 0.
- AC-5 (judgment): no text a team or a worker wrote reaches a team job outside a tool result; no count-only turn
  repeats without a new finding; a finding a job did not read is in its round result.

## Migration

None: the delivery's JSON gains a field; a session started before the change keeps its hook (E-11).

## Risk

- A team that never calls a tool after a count reads its peers' findings only in the next round or not at all; the
  round result carries them (Change 4).
- The real Pi under the bridge: `unmeasured` until seat step 9.2.

## Rollback

`git revert $(git log --format=%H --grep='^R-221:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-118` under D-183 and D-186, Adrian's to overturn): trap 2 is excluded by its
   harm, that unread findings "nie trafią do jego wyniku" (the sheet): the round result carries them as data. A hold
   that keeps a job from ending until it reads them would need a channel other than a tool result to force the read,
   which A-069 rules out, or count-only turns until the deadline, which is trap 1.
2. 2026-12-15 (the implementer's `BLOCKED` before its first edit; settled by `limen-rebuild-118` under D-183 and
   D-186, Adrian's to overturn): Change 4 holds for every round but the final one, whose result file the group's wake
   reads as the synthesis (`src/project/project-wake.ts`, the placeholder check and `parseSynthesis`): a finding in a
   divergence's form would change the wake's count, and a block after the placeholder would hide a missing final
   message (the implementer's script on the repository's functions). No round reads the final result after it, and
   the coordinator gets every finding the teams shared in the group's result (`findingLines`), so no finding is lost
   and the wake's reader does not change. AC-5's last clause reads: a finding a job did not read is in its round's
   result, or for the final round in the group's result. Rejected: (b) every round, with the wake's reader cut at
   Limen's block, a second reader in scope whose cut a final message could imitate; (c) the final round too, where a
   peer's text decides the wake's count (z. 15, A-008).
3. 2026-12-15 (settled under D-183, from the same reply's open points): (1) the R-207 OP 4 test cannot fail at
   `88e210e3`, whose hold already loops; it writes `done` only on the hold's second look (counted through
   `hasPendingMessages()`, which `givesWay` calls once per look), and `outcome.md` records a run with the loop removed
   that fails; (2) the hold message's count field is `findingsForToolResult`, present only in the hold's message;
   (3) unread for the round result: a finding that reaches the member and that neither it nor an ancestor processed,
   whatever its attempts, the coordinator's included, lifecycle lines excluded; (4) the hold reads a lock-free
   pending state and takes the cabinet's lock only when a held event or an uncounted finding waits.
