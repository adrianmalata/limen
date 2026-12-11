<!-- PL: Ticket R-213 (etap 8, z D-258, opcja (b) otwartego punktu R-207): hook sterowania podaje wpis skrzynki
joba zespołu do Pi jako steer, póki koniec jego przebiegu jest wstrzymany przez hook grupy, więc `limen steer` do
wstrzymanego joba dociera w ciągu sekundy zamiast czekać na następną paczkę albo przepaść po ostatniej. Kod
wstrzymania z R-207 (Decyzja 4) się nie zmienia: widzi wiadomość w kolejce Pi i ustępuje. Stan: napisany 11.12 podczas
R-208, sprawdzony przy `1981002f` i `368084c1`, gotowy na noc. -->

# R-213 A steer reaches a team job held at the end of its run
Vision: V-2, V-3

## Problem

- D-042: a team's job is held open at its run's end while a worker of its team runs or a batch for it waits. D-258
  (1): "the steering hook hands a pending inbox entry to Pi as a steer while a run's end is held, which R-207's
  Decision 4 check then sees, option (b) of R-207's open point as it recommends, so the steering hook stays the one
  deliverer of steers (T-25). Rejected: (a) accept the delay, which loses a steer given after the last batch; (c) the
  hold reads the inbox, which puts steering into the group hook."
- R-207 `outcome.md` → Open points: "`limen steer` writes the job's inbox, and `hook/steering.ts` hands an inbox entry
  to Pi only in a tool result or as a steer at the end of a turn with no tool call; its watcher and timer deliver
  nothing […]. A held run has neither, so nothing enters Pi's queue, `hasPendingMessages()` stays false, and the steer
  waits for the turn the next batch starts; one that comes after the last batch is never delivered."
- At `aadd7d96` (checked at `1981002f` and `368084c1` too): `hook/steering.ts:46-60` (the doc comment: "The watcher and the timer deliver nothing");
  `steerAtTurnEnd` (`hook/steering.ts:176-187`) is the only `sendUserMessage` call; the hold is `onBeforeSettle` and
  `givesWay` in `hook/group-peer.ts:155-221`, for a member whose role is `TEAM_ROLE` (`:165`) (`context.hasPendingMessages() || context.signal?.aborted === true`); a
  job's hooks load in the order `finish`, `steering`, `communication`, `rate-limit`, `group-peer`
  (`src/runtime/hook-set.ts:36-45`, "in the order Pi loads them"; a research run loads `finish`, `steering` and `rate-limit`).
- The Pi 1.5.1 behaviour the change relies on (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js`
  unless named otherwise):
  - The run stays active through the settle boundary: `get isStreaming() { return this._isAgentRunActive; }`
    (`:1127-1129`), set at `_startRun` (`:1488`) and cleared only in `_emitAgentSettled` (`:738-745`), after the loop
    that calls `_runBeforeSettleBoundary` (`:1513-1526`).
  - An extension's `sendUserMessage(content, { deliverAs: "steer" })` goes to `prompt` with `streamingBehavior:
    options?.deliverAs` (`:2012-2040`), which while streaming queues it: `if (this.isStreaming) { … await
    this._queueSteer(expandedText, currentImages); … return undefined;` (`:1748-1759`); `_queueSteer` pushes
    `this._steeringMessages` and calls `this.agent.steer(message)` (`:1879-1889`). The extension API catches its
    error into `runner.emitError` (`:2870-2876`), so the hook cannot see a refusal.
  - The hold sees it: `hasPendingMessages: () => this.pendingMessageCount > 0` (`:2922`), `pendingMessageCount` being
    `this._steeringMessages.length + this._followUpMessages.length` (`:2056-2058`).
  - Pi goes on with it: in `_runBeforeSettleBoundary`, `const shouldContinue = result.continue ||
    this.agent.hasQueuedMessages();` (`:1630-1652`), and `canContinue` holds after the model's reply when
    `finalRole === "assistant" && this.agent.hasQueuedMessages()` (`:683-686`); `hasQueuedMessages()` is the
    steering or follow-up queue's (`adrian-rebuild/input/vendor/pi-agent-core/package/dist/agent.js:208-210`).
  - Boundary handlers run one after another in extension order, each awaited (`core/extensions/runner.js:767-787`),
    so a steering handler returns before the group hook's hold starts.
  - The next run of the loop starts with `agent_start` (`adrian-rebuild/input/vendor/pi-agent-core/package/dist/agent-loop.js:73`);
    a run that settles emits `agent_settled` (`core/agent-session.js:744`).

## Change

1. **Steering while a held run's end waits** (`hook/steering.ts`): in a team's job (the record's role `team`), the
   hook's `agent_before_settle` handler, when the run completed (`outcome === "completed"`), marks the run's end as
   held and returns nothing; the mark clears at `agent_start` (Pi went on), `agent_settled` and `session_shutdown`.
   While it is set, the sweep (the watcher's and the timer's) hands each pending entry to Pi with
   `sendUserMessage(sent, { deliverAs: "steer" })`, through the same claim, accept and log steps as `steerAtTurnEnd`,
   and the handler itself hands over the entries pending when it runs. A turn whose last tool call was `finish` sets
   no mark (the job ended, R-149 Decision 3). Any other job, and a review job's rule (only Limen's notice), are as
   today.
2. **The hold** (`hook/group-peer.ts`): no change of code; its doc comment names the steering hook as what puts a steer
   into Pi's queue during a hold.
3. **Docs** (D-121): the doc comment of `hook/steering.ts` (three points of delivery), `docs/groups.md` (a steer to a
   held team job arrives while it is held, replacing the delay R-207 wrote there) and `docs/commands.md` → `limen
   steer` if it names the delay.
4. **Tests first**, failing at `HEAD` (T-28 (4)): `test/hook/steering.test.ts` (a team job's entry written during a
   held end is sent as a steer within the sweep's bound; none after `agent_start` or `agent_settled`; a worker's and an
   ordinary job's `agent_before_settle` sends nothing; a `finish` turn sets no mark); `test/hook/group-peer.test.ts`
   (a story on the fake engine: a steer given while a team job is held reaches the model in its next turn, and the hold
   gives way through `hasPendingMessages()`).

## Out of scope

- The steer delay of a job that is not held (R-149's two points stay); the hold's own logic (R-207).
- A real Pi run: seat step 8.1 (T-28 (5)).

## Acceptance

- AC-1: `node --test test/hook/steering.test.ts test/hook/group-peer.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings hook test/hook` → exit 0.
- AC-4 (judgment): the steering hook is the only code that hands an inbox entry to Pi; the group hook reads no inbox;
  outside a held team job's end, no entry is sent at a point it was not sent before.

## Migration

none (no format on disk changes).

## Risk

- A steer handed over while Pi settles at once (no worker runs) starts one more turn of the team's job: the steer is
  delivered, which is what `limen steer` asks for.
- Pi refuses a queued steer silently (`emitError`): the entry is recorded delivered, as at a turn's end today.

## Rollback

`git revert $(git log --format=%H --grep='^R-213:' adrian-rebuild)`.

## Decisions
