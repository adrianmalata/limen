<!-- PL: Ticket R-149 (A-028, E-1, E-16, D-207): naprawa etapu 5 znaleziona w bloku `coordinator` przy wdrożeniu
a0.5.2. Steer trafia do sesji Pi joba jako wiadomość użytkownika, ale bridge 5.0.3 w trakcie zapytania przekazuje
modelowi tylko wyniki narzędzi i odkłada wiadomości użytkownika do odtworzenia po końcu zapytania, więc korekta
koordynatora dociera po pracy, którą miała poprawić. Zmiana: hook dokleja steer do treści najbliższego wyniku
narzędzia, a gdy tura kończy się bez narzędzia, wysyła go jak dotąd; check 5.14 czyta najnowszy job ze steerem. Stan:
napisany 3.12 przez `limen-rebuild-72`, gotowy dla `rebuild-implementer`; po nim R-150 i tag a0.5.3. -->

# R-149 A steer reaches the model inside the next tool result

## Problem

Seen on the seat at a0.5.2 (`plan.md` → `## State` → "`limen-rebuild-72`", D-207 (1)): in the scratch project the
coordinator steered the running worker F003 (15 steps of `sleep 55`, route `pi-claude` / `claude-opus-5-5` / `low`)
twice with "w każdej linii dopisz też słowo steered"; each `limen steer` exited 0 and the job's log says `steered: …`,
the job's Pi session holds the correction as a user message, but no step after either steer wrote the word, and the
job's Claude Code session held neither while the job ran. Block `coordinator`'s 5.14 check failed besides, for a
reason of its own (fact 7).

Facts at `7b7496a` (Pi 1.5.1 is `adrian-rebuild/input/vendor/pi-*/package/dist/`; the bridge 5.0.3 is the tarball
`adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz`, quoted here, since stage 5's allow-list
unpacks nothing):
1. Limen delivers an inbox entry with `pi.sendUserMessage(sent, { deliverAs: "steer" })` from a sweep that runs on a
   file watch and every 500 ms (`hook/steering.ts:44-130`, `:136-176`), so Pi queues it as a steering message.
2. Pi's loop takes the steering queue after a turn's tool results and its `turn_end` event, pushes the queued messages
   into the context as user messages, and calls the provider again (`pi-agent-core/package/dist/agent-loop.js:170-195`,
   `:119-124`). A turn whose message made no tool call goes on only when a steering or follow-up message is queued
   (`:191-201`); otherwise the run ends with `agent_end`.
3. While its SDK query runs, the bridge hands the running query only the tool results after the last assistant
   message and skips the user messages among them (`package/src/extract-tool-results.ts`, `extractAllToolResults`:
   `// user messages: skip (steer/followUp injected mid-tool-execution)`), and defers a trailing run of user
   messages for replay as a continuation query once the query ends (`package/src/index.ts`,
   `planDeferredUserReplay`: "The bridge can't forward these mid-query (the SDK query is in progress), so we save them
   for replay as continuation queries after consumeQuery ends"). One query runs until the model stops calling tools,
   so on `pi-claude` a steer reaches the model only after the job's work in that query.
4. A tool result's content reaches the running query at once: the bridge forwards each `toolResult`'s content as the
   MCP result of the waiting call (`extractAllToolResults`, `toolResultToMcpContent`, text and image parts). Limen
   relies on it already: `hook/group-peer.ts:118-135` appends a group's progress to a tool result in a `tool_result`
   handler, and R-043's reminders arrive inside the triggering tool result, which the seat showed at a0.4.0 (step 4.5,
   `## State`: "`[limen] Vision (spec/vision.md lines 1-17): check this edit against it.` in that tool result").
5. Pi's `tool_result` handler may return `{ content }`, which replaces the result's content
   (`pi-coding-agent/package/dist/core/extensions/types.d.ts:1130-1140`, `ToolResultEventResult`); Limen's typed
   wrapper is `src/runtime/pi-api.ts:302` (`PiToolResultPatch`).
6. The same path carries a review job's `Limen notice:` (origin `limen-deadline`, written by the wrapper at 80 % of
   the time limit; `ORIGIN_PREFIX`, `hook/steering.ts:28-31`; `docs/jobs.md:115`).
7. Block `coordinator`'s 5.14 checks (`adrian-rebuild/tools/seat-check.mjs:2190-2212`) take `steered()`, the first
   job of `allJobs` with a delivered claim, and `allJobs` is sorted by start, oldest first (`:1058-1062`), so they
   read the oldest steered job of every project, not the newest; and they look for the correction as a user message
   only.

Rules: z. 1 and T-01 (a delivery that reports success while the model cannot see it is a silent false success),
A-028 and R-053 (the envelope, the origin prefix, only the coordinator steers, a review job takes Limen's notice only),
E-1 as amended by D-207, E-16, T-28 (5) (Pi and bridge behaviour on a fake engine here, the seat step 5.14 there),
D-207 (1).

## Change

1. `hook/steering.ts`: the sweep no longer sends an entry. An entry is delivered at one of two points, in the inbox's
   order, with the claim, `accepted`, `delivered/`, inbox removal and the `steered: …` log line as today:
   - a `tool_result` handler: every entry pending when the handler runs is appended to the result's content as one
     text part each, `<origin prefix> <text>`, after the result's own parts, which stay unchanged; the handler returns
     `{ content }` only when it appended something;
   - a `turn_end` handler whose `toolResults` is empty (the model made no tool call, so no tool result follows, fact
     2): every pending entry goes with `pi.sendUserMessage(sent, { deliverAs: "steer" })` as today, so the loop takes
     it before the run would end, and the bridge, whose query has ended, starts a new one with it (fact 3).
   A rejected entry still moves to `steer/rejected/` at the sweep, as today. The watcher and the timer stay, to move
   rejected entries and to recover stale claims; the comments say where delivery happens and why (facts 2-4).
2. `templates/registers/job.md:6`: "A steer arrives between tool calls." becomes a sentence that says a steer arrives
   at the end of a tool result, after the tool's own output, or as a message when you made no tool call; the rest of
   the line stays. `docs/jobs.md:115` and `docs/commands.md:227` say the same.
3. `adrian-rebuild/tools/seat-check.mjs`, block `coordinator`, 5.14: `steered()` takes the newest job (by start) whose
   `steer/delivered/` holds a claim; "that job's session holds a user message" becomes "that job's session holds the
   correction in what the model received": a `toolResult` or `user` entry whose text holds `Coordinator correction:`.
   Its test in `adrian-rebuild/tools/test-seat-check.mjs` covers an older steered job beside a newer one and a
   correction inside a tool result.
4. Tests first, failing at `7b7496a`: in `test/hook/steering.test.ts` (or `test/s4-steering.test.ts`, whichever holds
   the fake Pi's events), an entry that arrives during a tool call is returned inside that call's `tool_result`
   content, after its own parts, with no `sendUserMessage`; an entry pending at a `turn_end` with no tool results goes
   by `sendUserMessage` with `deliverAs: "steer"`; two entries keep their order; a rejected entry still moves; a
   review job's `Limen notice:` takes the same way.

## Out of scope

- Any other message Limen sends while a query runs (the context message after a compaction, E-13; wakes and group
  progress go as follow-ups or tool results already): the inventory of D-207 names only the steer.
- A change of the envelope, the prefixes, who may steer or `STEER_REVIEWER` (R-053).
- The bridge itself: it stays as the vendor ships it.

## Acceptance

- AC-1: `node --test test/hook/steering.test.ts` → exit 0.
- AC-2: `node --test test/s4-steering.test.ts` → exit 0.
- AC-3: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-149.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-149.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n -e '"tool_result"' -- hook/steering.ts` → exit 0 (exit 1 at `7b7496a`).
- AC-8: `git grep -n -e 'between tool calls' -- templates docs` → exit 1 (exit 0 at `7b7496a`).
- AC-9 (judgment): no path of `hook/steering.ts` delivers an entry twice or drops one: an entry pending at a
  `tool_result` goes there, else at the next `turn_end` with no tool results, and a claim left by a crash is recovered
  as today.

## Migration

No format on disk changes: the inbox, the envelope, `claims/`, `delivered/` and `rejected/` stay. On the seat: a0.5.3's
deployment, the coordinators started again, then 5.14's worker half once more (a worker steered while it runs; the
correction quoted from its next step) and block `coordinator`.

## Risk

- A correction inside a tool result has the weight the model gives a tool result, not a user message's; the job's
  register names where it comes from, as R-043's reminders do (H-12), and the origin prefix stays (R-053).
- A file a job reads could hold the words `Coordinator correction:`; the register's sentence ties a correction to the
  end of a tool result, after the tool's own output, which a file's text cannot place itself after. The coordinator's
  corrections are work corrections, and the job's task and ticket still set the asked outcome (the register's rule).
- Pi may call `turn_end` handlers after its steering poll in a later release; the type contract of R-017 and the seat's
  5.14 show it.

## Rollback

`git revert $(git log --format=%H --grep='^R-149:' adrian-rebuild --)`; on the seat, the deployment of a0.5.2.

## Decisions

- Decision 1 (2026-12-03, settled by the main session under D-183 and D-207; Adrian may overturn it): delivery inside
  the next tool result, the way R-043 (H-12) and `hook/group-peer.ts` already reach the model under the bridge, with
  the steer kept for a turn that made no tool call. Rejected: a follow-up alone (on `pi-claude` it comes after the
  work it corrects, fact 3), ending the bridge's query to resend the history (a new Claude Code session and a cache
  write of the whole context per steer, and a job's run may end with the abort), and a pointer in the tool result
  that the job reads with a command (one more tool call and one more command for the same text).
