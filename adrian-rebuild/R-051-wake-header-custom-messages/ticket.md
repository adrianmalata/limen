<!-- PL: Ticket R-051: budzenie niesie tylko nagłówek liczony przez Limena z rekordu (id, stan, werdykt, wyniki sprawdzeń,
rodzaj awarii, runda, ścieżka do pełnego `result`), bez tekstu joba i bez zdania „land it”; treść joba koordynator
pobiera poleceniem `limen show <id> --result` jako wynik narzędzia; budzenia i powiadomienia Limena trafiają do sesji
jako wiadomości własne Pi (`limen-*`), nie jako wiadomości użytkownika. Napisany 1.12 w dzień (`limen-rebuild-60`)
z A-008, A-078, A-034, T-16, E-16 i notatek R-051; odczytania sesji w `## Decisions`. Stan: `ready` (D-179), za R-132. -->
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
