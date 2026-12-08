<!-- PL: Ticket R-179 (A-034, T-42; D-237 (2)): decyzje właściciela zapisane przez `limen decide` leżą w
`.limen/decisions/` i widać je tylko w `limen status`, więc koordynator ich nie dostaje, joby ticketu też nie, a
przypomnienie o przekazaniu sesji wciąż każe przepisywać decyzje do notatki. Zmiana: lista aktywnych decyzji jako
wiadomość `limen-decisions` przy starcie przebiegu koordynatora (gdy w kontekście nie ma tej samej listy), decyzje
zakresu ticketu w sekcji `## Owner decisions` zadania jobów tego ticketu, wygaśnięcie z `decisionState`, pozycja o
decyzjach usunięta z przypomnienia handoff. Stan: ready, tryb delegated. -->

# R-179 Active owner decisions reach the coordinator each run and a ticket's jobs

## Problem

D-237 (2), quoted from `plan.md`: "R-179 (M) "Active owner decisions reach the coordinator each run and a ticket's
jobs": the list as a `limen-*` custom message of `before_agent_start` (D-120), expiry by date and by the ticket's close,
the ticket's entries for its jobs, and the handoff reminder's item on the owner's decisions out (the note of
`## Tickets` that D-180 gave R-072, now R-179's; seat step 7.10)".

A-034's Decision (`audit.md`): "The coordinator gets a short list of active entries at the end of its context each turn
(never in the system prompt); ticket-scoped entries also go into the tasks of that ticket's jobs. Expired entries drop
out automatically … The handoff note no longer carries decisions". T-42 (2): "`limen decide --quote "<his words>"
"<decision>" --scope project --until <date>` (A-034): delivered to the coordinator every turn, it expires by itself".

The note of `## Tickets` for R-179 (D-180; R-052 `ticket.md` → Decision 4): "the handoff reminder of `hook/handoff.ts`
still asks the coordinator to put the owner's conversation decisions that no file holds into the note; once `limen
decide` records them, that item goes from the reminder (A-034: "The handoff note no longer carries decisions")."

Seat step 7.10 (`plan.md` → `## Deployment`): "After a `limen decide` of project scope, the coordinator's next turn holds
the active decisions as one Limen custom message in its session file, not in the system prompt, and a job spawned on a
ticket with an entry of that ticket's scope has it; after the entry's `--until` date passes, the next turn's list lacks
it (R-179)."

Facts at the commit of R-073 (read by the main session with `git grep` and `sed -n`, D-161 (b); the read-only inventory
`adrian-rebuild/evidence/inventories/R-072.md` §5–§6 at `f5afe663`):
1. `src/owner/decisions.ts` (R-072, R-180): `projectDecisions(root)` reads the entries, `decisionState(decision,
   entries, todayIn(root))` gives `active`, `expired` (its day before the seat's local day, or its ticket closed,
   `closedFeatures`), `revoked` or `superseded`; `decisionLines` renders the active ones for `limen status` as `D-NNN
   <decision> (<scope>, until <until>)`, fitted to 100 characters.
2. `hook/communication.ts` returns the board digest with the run from `before_agent_start` only "when the context holds
   no digest or its last one has another text (T-15's text comparison)" (`boardDigest`, reading
   `piContextEntries`), none in a job.
3. A ticket's job task is built by `ticketTask` (`src/job/spawning.ts`, R-182, R-183): `## Ticket`, `## Outcome`,
   `## Scope`, `## Out of scope`, a worker's `## Criteria`, `## Prior findings`, `## Seam`, the lead; R-182's Decisions
   leave "no empty section, so the owner's decisions are a section R-179 adds (D-237 (2))".
4. `hook/handoff.ts` (two places, the reminder and the tool's note description) lists "the decisions the owner gave in
   this conversation that no file holds yet"; `test/hook/handoff.test.ts` asserts it; `docs/seat/README.md` describes it.
5. Pi 1.5.1 (vendored, `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/extensions/types.d.ts`, lines
   1145–1149): `BeforeAgentStartEventResult { message?: Pick<CustomMessage, "customType" | "content" | "display" |
   "details">; systemPrompt?: string }`; E-11: "`before_agent_start` runs once per run … `sendMessage` custom messages
   reach the model as `user`".

Rules: A-034, T-42, T-15 (the text comparison), T-07 (the task), T-25 (one reader of the active entries), T-09 (budget),
T-37.

## Change

1. Tests first, failing at the commit of R-073:
   - `test/hook/communication.test.ts`: in a coordinator session with an active decision, `before_agent_start` returns a
     `limen-decisions` custom message listing each active entry whole (`D-NNN <decision> (<scope>, until <until>)`);
     with the same list as the newest such message in the context it returns none; once the list changes (a new
     entry, a revoke, a date past, a ticket closed) it returns the new list; with an earlier list in the context and no
     active entry left, it returns `Owner decisions: none active.`; with no entry ever and none in the context, nothing;
     a job session gets none; the board digest still comes in its place in the order (D-120).
   - `test/job/spawning.test.ts`: the task of a job of a ticket with an active entry of `ticket:FNNN` scope holds
     `## Owner decisions` with that entry, after the ticket's sections and before `## Prior findings`, the seam and the
     lead; an expired or revoked entry, and an entry of another ticket, are left out; with none, no section.
   - `test/hook/handoff.test.ts`: the reminder and the tool's note description name no owner decisions.
2. `src/owner/decisions.ts`: one reader of the active entries of a project, by scope (`activeDecisions(root, scope?)`),
   used by `decisionLines`, the hook and the task (T-25), and the whole line of an entry for the model (no cut: the
   model reads the text, not a view of 100 characters).
3. `hook/communication.ts`: the `limen-decisions` message of a coordinator's run, returned from `before_agent_start` by
   the digest's text comparison, after the digest (D-120's order).
4. `src/job/spawning.ts`: `## Owner decisions` in `ticketTask`.
5. `hook/handoff.ts`, `test/hook/handoff.test.ts`, `docs/seat/README.md`: the decisions item goes from the reminder and
   the note's description.
6. `templates/manual.md` (the owner decisions' sentence: the coordinator gets the active list with its runs; a job of
   the ticket gets its entries in the task), within the coordinator's budget (T-09: words replace words);
   `docs/commands.md` (`limen decide`) and `docs/jobs.md` (the task's sections).

## Out of scope

- Entries of `project` scope in a job's task (A-034 names the ticket's entries only).
- The footer and `limen status`'s render: R-073.

## Acceptance

- AC-1: `node --test test/hook/communication.test.ts` → exit 0.
- AC-2: `node --test test/job/spawning.test.ts` → exit 0.
- AC-3: `node --test test/hook/handoff.test.ts` → exit 0.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-179.fails
  test/hook/communication.test.ts test/job/spawning.test.ts test/hook/handoff.test.ts` → exit 0; its run in
  `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-179.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/owner/decisions.ts hook/communication.ts src/job/spawning.ts
  hook/handoff.ts test/hook/communication.test.ts test/job/spawning.test.ts test/hook/handoff.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): the coordinator's context holds the current active list after every change, never in the system
  prompt; a ticket's jobs get that ticket's entries; the handoff note no longer carries decisions.

## Migration

None: the entries' format does not change; the message and the section are written per run and per spawn.

## Risk

- An unchanged list is not sent again, so after many runs it may stand far up the context; a compaction that summarises
  it brings it again (the digest's rule), and every change sends it anew.

## Rollback

`git revert $(git log --format=%H --grep='^R-179:' adrian-rebuild)`.

## Decisions

- 2026-12-08 (settled by `limen-rebuild-94` under D-183 and D-186 while writing this ticket from D-237 (2) and the
  inventory's "Not settled" points 10–12, Adrian's to overturn): (1) the list goes with a run when the context holds
  none or its newest one has another text, the digest's rule (T-15's text comparison, D-120), not with every run: an
  identical list adds tokens and no information (cost, priority 4), and the current list stays in the context, since a
  compaction that summarised it and every change send it again; A-034's "each turn" and T-42's "every turn" read as
  "the coordinator holds the current list on every turn"; (2) a list that empties after an earlier one sends `Owner
  decisions: none active.`, so the model learns of the expiry; (3) a job's entries are in its task, as A-034 says, in a
  section `## Owner decisions` of R-182's template, ticket scope only; a job spawned before an entry does not get it,
  since its task is written at the spawn; (4) the handoff item goes entirely, since `limen decide` records each decision
  with the owner's words at the time it is given, not at a handoff.
