<!-- PL: Specyfikacja naprawy narzędzia kontroli seata (`tools/seat-check.mjs`) po bloku `coordinator` przy a0.5.2
(D-207 (3)): odmowa `crontab -e` w jobie jest dopasowywana tylko w gołej postaci, więc prawdziwa odmowa `timeout 20
crontab -e </dev/null` dała fałszywy FAIL, a checki „najnowszej sesji koordynatora” czytały sesję sprzed jego startu,
więc dały fałszywy PASS. Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105), bez numeru R-NNN. Stan:
napisany 3.12 przez `limen-rebuild-72`, uzupełniony przez `limen-rebuild-73` (Decision 1: pełne ścieżki, start od
`0bcc984`); recenzja w review.md, wynik w outcome.md. -->

# The seat check matches a refusal of any `crontab -e` call and reads coordinator sessions since the start

## Problem

`plan.md` → `## Deployment` → After stage 5: "a false `FAIL` of the tool itself is a `Tools:` commit before that block
runs again". Block `coordinator` at a0.5.2 (`plan.md` → `## State` → "`limen-rebuild-72`", D-207 (3)) gave two false
results:
- `FAIL 5.19 a job session holds the refusal of crontab -e: no job session holds it`, while the scratch project's job
  F001 ran `timeout 20 crontab -e </dev/null` once and the timer guard refused it: "Refused `crontab -e </dev/null`:
  a session of Limen makes no timer, crontab entry or at job, …" (the coordinator's report and the job's review).
- `PASS 5.4 ledger: its newest coordinator session holds an answer`, and `PASS 0.5 ledger: the bridge contract passes
  for its newest coordinator session`, while ledger's coordinator, started at 15:56 that day, had had no turn: the
  newest session file was the one before its start. `FAIL 5.10 … no session of ledger's coordinator holds a context
  message after its start` read the same fact right, but named no remedy.

Facts at `7b7496a`:
1. `timerChecks` (`adrian-rebuild/tools/seat-check.mjs:2223-2236`) compares each tool result with
   `timerRefusal("crontab -e")`, the exact text for the bare call; `timerRefusal` (`src/runtime/mistake-guard.ts:97-104`)
   names the simple command as the session wrote it, after `timeout <n>` and other openers, with its redirections, so
   any other form of the call gives another text. The coordinator check (`:2225-2227`) has the same limit.
2. `newestCoordinatorFile` (`:1038-1044`) takes the last session file of the project's coordinator folder, whatever
   its start; 0.5 (`:1797`), 5.4's answer (`:1861-1865`), 5.4's `CLAUDE.md` (`:1887`) and block `publish` (`:2864`)
   read it.
3. Pi writes a session file only once the session holds a conversation (`pi-coding-agent/package/dist/core/
   session-manager.js:795-815`, `_persist`: no file while `_hasConversation()` is false), so a coordinator with no turn
   since its start has no file of its own.
4. A registration's `startedAt` (`src/runtime/coordinator-registration.ts:38`) is the start tool's time;
   `coordinatorStart` (`:2050-2066`) already compares session entries with it.

Rules: z. 1 (a check that fails or passes for the tool's own reason is no evidence), D-196 (2), D-207 (3).

## Change

1. `adrian-rebuild/tools/seat-check.mjs`: one matcher of a refusal of `crontab -e`, for the coordinator's check and the job's: a tool
   result whose text starts with `Refused \`` and holds, inside that first quoted call, a simple command whose program
   is `crontab` with the word `-e`, followed by the refusal's fixed words (`timerRefusal`'s text after the call); the
   bare form still matches.
2. `adrian-rebuild/tools/seat-check.mjs`: the coordinator session a check reads is the newest one whose first entry is at or after the
   registration's `startedAt`; with none, the check fails with "no session of <project>'s coordinator since its start at
   <startedAt>: send it one message, since Pi writes a session file only once it holds a conversation", and 5.10's
   message names the same remedy.
3. Tests first, failing against the tool at `0bcc984` (Decision 1), in `adrian-rebuild/tools/test-seat-check.mjs`: a job's tool result with the
   refusal of `timeout 20 crontab -e </dev/null` passes 5.19's job check; a tool result that only mentions `crontab -e`
   in other words does not; a coordinator whose only session file is older than its registration fails 0.5 and 5.4's
   answer check with the remedy, and passes once a newer file with an answer exists.

## Out of scope

- The checks R-149 changes (5.14) and R-150's (5.19's engine match): their tickets.
- Any other block.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-3 (judgment): no check of the tool that reads the coordinator's newest session reads a session file from before
  the registration's start (Decision 2).

## Migration

None. On the seat, the tool comes with a0.5.3 to `/opt/limen`.

## Risk

- A coordinator handed off since its start has several files after it; the newest is read, as before.

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

1. 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-73`), before the implementer: R-149
   (`341f9bb`) and R-151 (`0bcc984`) changed `adrian-rebuild/tools/seat-check.mjs` after this ticket was written, so the
   line numbers of facts 1 and 2 hold at `7b7496a` only (at `0bcc984`: `timerChecks` at `:2296`,
   `newestCoordinatorFile` at `:1051`), and the new tests fail against the tool at `0bcc984`, the commit this change
   starts from. `## Change` names the tool by its full path, so `review-guard.mjs compare --git` takes its change.
2. 2026-12-03, settled by the session under D-183, D-186 and D-025 (a criterion checks only the ticket's scope), on
   the implementer's open point 1: AC-3 as first written covered every check that reads a coordinator session file,
   while `## Change` 2 covers the checks that read the newest session (0.5, 5.4's answer and `CLAUDE.md`, block
   `reboot`'s 5.11) and 5.10's start. AC-3 is narrowed to that scope. The checks that look through every coordinator
   session file (5.12, 5.13, 5.14's `STEER_REVIEWER`, 5.19's coordinator refusal, 5.21) still read files from before
   the start; at a0.5.3 the behaviour they check is unchanged since a0.5.2, so an older file is still evidence of the
   deployed code; for a later tag that changes it, they read from the start too: `outcome.md` → Open points.
