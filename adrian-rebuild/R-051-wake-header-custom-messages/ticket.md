<!-- PL: Ticket R-051: budzenie niesie tylko nagłówek liczony przez Limena z rekordu (id, stan, werdykt, wyniki sprawdzeń,
rodzaj awarii, runda, ścieżka do pełnego `result`), bez tekstu joba i bez zdania „land it”; treść joba koordynator
pobiera poleceniem `limen show <id> --result` jako wynik narzędzia; budzenia i powiadomienia Limena trafiają do sesji
jako wiadomości własne Pi (`limen-*`), nie jako wiadomości użytkownika. Napisany 1.12 w dzień (`limen-rebuild-60`)
z A-008, A-078, A-034, T-16, E-16 i notatek R-051; odczytania sesji w `## Decisions`; 2.12 (`limen-rebuild-65`)
sprawdzony przy `d3759eb`, Decisions 3–5 (potwierdzenie wejścia budzenia czyta wiadomość własną Pi). Stan: `done` (2.12, trzy rundy recenzji, poprawki F1–F8 w Decyzjach 6 i 8, pytanie F4 w Decyzji 7). -->
# R-051 Wakes carry a computed header; Limen's messages are custom messages

## Problem

A completion wake pastes the job's whole final message into the coordinator's session as a user message, with a
"land it" sentence: text a job wrote reaches the model with the owner's role, and every report stays in the
coordinator's history (A-008, A-078, T-16).

Sources (each quoted as decided):
- A-008 Decision: "A wake contains **only a header computed by Limen** (id, state, verdict, check and judgment results,
  failure kind, round, path to the full `result`), never text written by the job. The coordinator fetches the job's
  content with a command (e.g. `limen jobs <id> --result`), length-limited and with the path to the full file, so it
  arrives as a tool result (z. 15) … No 'land it' sentence."
- A-078 Decision: "Wakes carry no job text, so job reports no longer accumulate in the coordinator's history.
  Measurement: coordinator cache-read tokens per landed ticket, before and after."
- T-16: "Every message Limen injects into the coordinator's session (wakes, the context message, digests, notices) is
  a Pi custom message (`pi.sendMessage` with a `limen-*` type, `deliverAs: "followUp"`, `triggerTurn: true`; E-16),
  never `sendUserMessage`."
- A-034 Decision: the code checks a quote against "a user-role message in the registered coordinator's current session
  transcript … (tool results … never pass)"; Limen's own text must therefore never have the user role.
- Notes of R-051 in `## Tickets`: the wake's own listings of `.limen/jobs/` go through the resolver's listing (R-022
  OP 1); an owed wake released after the quota resume names the resume that ran (R-034 OP 7); a fallback wake's
  confirmation (D-109, D-112).

Facts at `8221982`:
- `jobEnding` builds "stop reason, bounded commits, the whole final message, and undelivered steers"; the final message
  is never cut (`src/job/wake-text.ts:1-35`); `completionWake` adds "Job done. Next step: land it, or name the check
  that still blocks landing." (`:85`) or "… Then land the work at the verified commit." (`:94`).
- The wake hook sends with `pi.sendUserMessage(message)` or `{ deliverAs: "followUp" }` (`hook/wake.ts:443-445`); the
  communication hook already sends its context message with `pi.sendMessage` (`hook/communication.ts:216-234`).
- `limen show <id>` prints one job's record and has no flag for its result (`src/registry.ts:494-506`).
- The wake lists `.limen/jobs/` itself at `hook/wake.ts:353`, `:994`, `:1361` and `src/job/wake-delivery.ts:318`.
- R-132 cuts the fallback wake (R-132 `ticket.md` → Change 4), so the fallback confirmation note has no subject left.

## Change

1. The header: a wake's text is built only from the record and Limen's own counts: id, state, the review verdict and
   the check and judgment results the record holds, the failure kind, the round, the commits' count and the path to the
   full `result`, each part left out when the record lacks it; no `result` text, no steer text, no "land" sentence.
   An owed wake released after a quota resume names the resume the record shows ran.
2. Content on request: `limen show <id> --result` prints the job's `result`, cut at a code constant with the cut
   marked and the full file's path named (Decision 1), so the text reaches the model as a tool result.
3. Custom messages: the wake hook sends every wake, advisory and summary with `pi.sendMessage` and a `limen-wake`
   type, `deliverAs: "followUp"`, `triggerTurn: true` (E-16); no hook sends the coordinator a user message; the Pi API
   in `src/runtime/pi-api.ts` drops `sendUserMessage` from the coordinator hooks' pick.
4. The wake's listings of `.limen/jobs/` go through the resolver's listing (R-022 OP 1).
5. Texts: the manual says a wake is a header and names `limen show <id> --result`; `docs/commands.md` and
   `docs/jobs.md` describe the flag and the header.
6. Tests: `test/job/wake-text.test.ts` (golden headers: a worker done, a review with its verdict, a failure with its
   kind, a quota resume; no `result` text in any), `test/cli/show.test.ts` (`--result` cut and whole, the path named),
   `test/hook/wake.test.ts` (the fake engine sees a custom message of type `limen-wake`, never a user message),
   `test/runtime/pi-contract.test.ts`.

## Out of scope

- One function deciding "owner message" for A-034, T-05 and T-16: it comes with its first reader (R-068's `limen ask`,
  a0.7.0's `limen decide`); the footer's "Done" line (T-16).
- Steers to jobs, which stay user messages of the job's session with their envelope (R-053).

## Acceptance

- AC-1: `node --test test/job/wake-text.test.ts test/cli/show.test.ts` → exit 0.
- AC-2: `node --test test/hook/wake.test.ts test/runtime/pi-contract.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-051.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-051.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n 'sendUserMessage' -- hook/wake.ts` → exit 1.
- AC-7: `git grep -n 'Next step: land it' -- src hook` → exit 1.
- AC-8 (judgment): no wake carries text a job wrote; everything Limen sends the coordinator has a custom type; the
  manual tells the coordinator where the content is.

## Migration

No file changes format; `limen show` gains a flag. M-03 of `## Measurement` (A-078's coordinator cache-read tokens per
landed ticket) is measured on the seat before and after (step 5.12).

## Risk

- The coordinator now needs one tool call to read a job's report before a repair brief; A-008 accepts it, and A-078's
  measurement shows the net cost.

## Rollback

`git revert $(git log --format=%H --grep='^R-051:' adrian-rebuild --)`; nothing on disk changes.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. `limen jobs` of A-008 is `limen show` since T-19's names; the cut is a code constant of 8,000 characters (T-03: a
   mechanic Adrian does not configure), marked and followed by the path, as z. 6 asks for large tool results.
2. The fallback confirmation note (D-109, D-112) is closed by R-132's cut of the fallback wake, which R-051 follows.

Added 2026-12-02 by day (`limen-rebuild-65`), when the ticket became `active` (protocol step 2); settled by the session
under D-183 and D-186 (technical, no taste):
3. The facts' places at `d3759eb` (R-039's successors, R-131 and R-132 moved them; what they say holds, but for the
   listing in `src/job/wake-delivery.ts`, which R-132 removed): `jobEnding` `src/job/wake-text.ts:21`, the "land"
   sentences `:77` and `:82`, R-132's `summaryWake` in the same module; the wake hook's sends `hook/wake.ts:473-475` and
   its factory's pick `:150`; the communication hook's custom sends `hook/communication.ts:243-263`; `show`'s registry
   entry `src/registry.ts:501`; the hook's own listings of `.limen/jobs/` `hook/wake.ts:384`, `:853`, `:1366`, and the
   resolver's listing `jobFoldersSync` (`src/job/record.ts:431`), which the hook already calls at `:1247`. AC-6 finds 3
   lines at `HEAD` and AC-7 1, each one the ticket removes.
4. Change 3 also moves the hook's confirmation that a wake entered a run: its `message_start` handler reads only
   `role: "user"` messages (`hook/wake.ts:1051-1071`, the role check `:1055`). Pi emits `message_start` for every
   message a run takes in, the prompt and each queued follow-up (`pi-agent-core@1.5.1/dist/agent-loop.js:57-59`,
   `:121-123`), and a custom message has `role: "custom"` with its `customType` (`pi-coding-agent@1.5.1/dist/core/
   agent-session.js:1948`). So a wake enters when a `message_start` of a custom message of type `limen-wake` carries
   its content; `eventMessage` (`src/runtime/pi-api.ts`) reads that role and type at the boundary; the fake engine emits
   the same; and every `user` message is the owner's turn, with no "Limen job" prefix test.
5. The start notices of queued jobs and R-132's summary are wakes too: both go as `limen-wake` custom messages, the
   summary keeping its id, state and record path per job, which are Limen's own (R-132 `outcome.md` → Open point 5).
6. Review round 1 (`review.md`), the findings to fix (2026-12-02, `limen-rebuild-65`), each with a test that fails
   before its fix for its own reason:
   F1: the owner-text confirmation test (`test/hook/wake.test.ts:688`) fails at `HEAD` on its own assertion: its `pi`
   also offers `sendUserMessage`, so the code at `HEAD` sends the wake and the owner's user message confirms it.
   F2: the steer count (`src/job/wake-text.ts:111-117`) takes only a missing folder (`ENOENT`) as no steers; any other
   error propagates (T-01).
   F3: `limen show <id> --result` takes the `result` only as a regular file, read without following a link (as
   `resultSize` reads it); a link or anything else refuses with `BAD_DATA` naming the file.
   F4: the start-notice wake and the completion wake's missed-start line are built from the record (its label, id and
   `queueWait`: `since` to `leftAt`) and Limen's own constant text, never from the `start-notice` file; whether a job
   waited is the record's `queueWait.leftAt`; the start queue writes no `start-notice` (the gate's reading stays in the
   job's log, `appendLimenLog`), and an older job folder's file stays unread.
   F5: the `completionWake` test of `test/u3-turn-signal.test.ts:13-23` moves to `test/job/wake-text.test.ts` (T-29
   (6)); the `jobIds` comment (`hook/wake.ts:393-394`) says why the hook lists through the resolver (T-30).
7. The implementer's `BLOCKED` on F4 (2026-12-02, `limen-rebuild-65`), settled by the session under D-183 and D-186
   (technical, no taste): `queueWait.leftAt` is written for every job that entered the start queue, also one the gate
   admitted at its first poll, so it cannot say that a job waited. Whether a job waited stays what it is at `HEAD`: the
   `start-notice` file exists, which the start queue writes only after a poll held the job
   (`src/runtime/start-queue.ts:138-139`, unchanged). The hook reads only that the file exists, never its text; the
   start notice and the completion wake's missed-start line are built from the record (label, id, `queueWait` from
   `since` to `leftAt`) and Limen's constant text, the missed-start line as "Start queue: waited <wait>", true also for
   a job that ended in the queue. Rejected: a new `queueWait.heldAt` field, since the record's reader refuses an unknown
   field (`object` in `src/boundary.ts:339`), so a revert of R-051 would refuse every record written meanwhile; a
   notice for every queued job (one more wake and turn per job on a gated seat, A-078); a wait of one poll interval
   counted as waited (a slow first decision would send a false notice). A job that creates or removes the file only
   adds or drops a notice whose text Limen computes. The ticket's Migration holds: no file changes format.
8. Review round 2 (`review.md`), the findings to fix (2026-12-02, `limen-rebuild-65`), the second and last round of
   fixes, each with a test that fails before its fix:
   F6: the advisory wake (both sources, `queue` and `stall`) carries no note text: its header names the job, the
   note's source and time and `limen show <id>`, which prints the note from the record; the queue's diagnosis quotes
   unit names a job can choose (`src/runtime/start-queue.ts:261`), so only the command's tool result carries it (A-008).
   F7: `limen show <id> --result` reads at most the bytes that 8,000 characters can take (four per character) and the
   file's size from the open handle (`fstat`), so a result of any size prints the marked cut with the full size and
   the path, at a bounded cost (T-10).
   F8: one rule says whether a result reads: the wake's header and `show --result` both take it only as a regular file
   with one name, read without following a link; a result the rule refuses is named in the header as not readable,
   with no size, so the header never points at a command that refuses.
