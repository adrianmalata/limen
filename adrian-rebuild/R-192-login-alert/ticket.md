<!-- PL: Ticket R-192 (D-247 (1), A-108): wygasły albo odrzucony login Claude Code konta agentów dzwoni na telefon
właściciela raz, linią `seat login <KOD>`, zanim zauważy to przy pierwszej nieudanej turze. Sam `TOKEN_EXPIRED` nie
dzwoni, bo przy bezczynnym seacie to normalny odczyt; dzwoni dopiero, gdy po wygaśnięciu Limen uruchomił joba albo
koordynatora, a 5 minut później token wciąż jest ten sam (odnowienie się nie udało). Stan: aktywny, tryb delegated. -->

# R-192 An expired or refused Claude login of the agents' account rings the owner's phone once

## Problem

A-108 (medium, autonomy), its Decision: "fix — R-192 (D-247)". Its Direction: "a login the usage poll finds expired or
refused rings the owner's phone once, with the command that renews it, before a turn or a job fails on it". D-247 (1),
quoted from `plan.md`: "none of the problems blocks Limen on the seat, so no PATCH a0.7.1: the five that need a change
of the release are stage 8's first tickets, added before it starts, R-192–R-196".

What happened (a0.7.0's window, 2026-12-09, `## State` → the entry of `limen-rebuild-98`): every coordinator turn
ended "Failed to authenticate: this login reached its time limit and cannot be renewed. Run `claude auth login` to
sign in again, or use `claude setup-token` and set CLAUDE_CODE_OAUTH_TOKEN for unattended jobs"; Adrian logged in
again as the agents' account, from a login shell, with
`/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe auth login`. The usage poll had recorded
`TOKEN_EXPIRED` since at least 2026-12-08, shown only as `Usage not read` in `limen status`; nothing rang the phone.

Facts at the commit before this ticket:
1. `seat/usage-poll.ts` reads `~/.claude/.credentials.json` and never refreshes it (R-059 Decision 2). Its login
   failures, exit class 4 with the next step `LOG_IN` ("log in to Claude Code on this account"), are `NO_CREDENTIALS`,
   `CREDENTIALS_UNREADABLE`, `NO_TOKEN`, `TOKEN_EXPIRED` (the access token's `claudeAiOauth.expiresAt` is past) and
   `TOKEN_REFUSED` (the endpoint answered 401 or 403). A failed run writes `failure: { code, detail }` into
   `~/.limen/usage.json` and keeps `readAt`, the time of the last reading that succeeded
   (`src/project/provider-usage.ts`, whose validator `usageFailureOf` accepts exactly the fields `code` and `detail`).
2. `TOKEN_EXPIRED` is also the poll's normal reading while no Claude Code runs on the account: the access token expires
   and only Claude Code renews it, before its next request (`state-log.md`, the entry of 2026-12-08: "the token had
   expired while no coordinator or job ran, and the poll never refreshes it, so it clears at the next Claude Code run
   there"). The poll alone cannot tell an idle seat from a login that cannot be renewed.
3. `seat/alerts.ts` runs every minute on the alerts account. It already reads, beside each registry it read, the seat
   sweep's report of foreign work in the agents' `~/.limen` (`reportAlerts`, `foreignWorkFile(dirname(registry))`) by
   the file's own mode through the passage of `--x` rights the install grants on every folder above it (`grantsOf`);
   `usage.json` lies in that folder and is written by the same `atomicWrite` with its default mode. It reads every
   registered project's job records (`scanProjects`: `startedAt`, `finishedAt` of `src/job/record.ts`) and each
   coordinator's registration (`lastRegistration`, `startedAt` of `src/runtime/coordinator-registration.ts`).
4. An alert's line is D-084's `<project folder's base name> <event> <subject>` (`alertLine`); a seat-wide one names the
   project `seat` (`SEAT_PROJECT`). It "leaves the seat through a public relay, so it carries no path, label, job text
   or command" (the module's header).
5. Jobs reach the same login: `HOME` passes to a job "where Pi, the bridge and Claude Code find their logins (E-4)"
   (`JOB_PASSES` in `src/config.ts`). A job whose engine stops on the provider's error ends `engine-error`
   (`engineStopKind`, `src/job/record.ts`), which already rings as `failed:engine-error`; a coordinator's failed turn
   rings nothing.
6. Claude Code's executable on the seat is the file that the `bin.claude` entry of its package.json names below
   `engineInstall().claudeCode` (`src/platform/engine-install.ts`; `docs/seat/README.md` → Engine: `bin/claude.exe`).

Rules: z. 1 (a hard stop escalates), z. 2 (a decision by a field, not by text), T-01, T-10 (lines of at most 100
characters), T-25 (1) (one definition of each rule), T-28 (4) (a failing test first).

## Change

1. `src/project/provider-usage.ts`: `UsageFailure` gains an optional `expiredAt`, an ISO time, which `usageFailureOf`
   accepts and a file without it still reads; the module's comment says only `TOKEN_EXPIRED` sets it. The format stays
   version 1 (an additive field, as `record.json` changes from R-021).
2. `seat/usage-poll.ts`: a `TOKEN_EXPIRED` failure records the token's expiry as `expiredAt`, the same instant its
   detail names. `LOG_IN` names the renewal: as this account, in a login shell (`bash -l`, so the proxy names are
   set), run Claude Code's executable of fact 6 with `auth login` and open its link; the path comes from
   `engineInstall()` and the `bin.claude` entry, not from a second literal. The header names R-192.
3. `seat/alerts.ts`: one new event in `EVENTS`, `login`, of a new source, the usage reading beside each registry the
   run read (`usageFile(dirname(registry))`), read as the report of foreign work is; a reading that does not read is
   named in the run's problems and fails the run, and the other alerts still go; a missing file holds none. It sends
   `seat login <CODE>` (`alertLine(SEAT_PROJECT, "login", code)`) for the login codes of fact 1, the poll's exit-4
   codes, named in one place (T-25 (1)), and for no other code:
   - `NO_CREDENTIALS`, `CREDENTIALS_UNREADABLE`, `NO_TOKEN` and `TOKEN_REFUSED` ring at once, keyed by the reading's
     path, the code and its `readAt` (`none` when null), so once per run of failures until a reading succeeds;
   - `TOKEN_EXPIRED` rings only when Limen started engine work after `expiredAt`: a job record of a registered project
     whose `startedAt` or `finishedAt`, or a coordinator registration whose `startedAt`, is later than `expiredAt` and
     at least `RENEWAL_GRACE` (5 minutes, a named constant whose comment gives the reason: the poll reads every 2
     minutes, and Claude Code renews an expired token before its first request) before the run's time, while the
     reading still holds that `expiredAt`. Keyed by the path and `expiredAt`, so once per token. A reading with no
     `expiredAt` (written before this ticket) rings nothing.
   The header lists the new event; the alert carries no command (fact 4).
4. Tests, each failing before the change: `test/project/provider-usage.test.ts` (a failure with and without
   `expiredAt` reads; a wrong type is refused), `test/seat/usage-poll.test.ts` (`TOKEN_EXPIRED` writes `expiredAt`; the
   login failures' `next` names the renewal command), `test/seat/alerts.test.ts` (each immediate code rings once over
   two runs; `TOKEN_EXPIRED` with no engine work after it rings nothing; with a job started after it and more than
   `RENEWAL_GRACE` ago it rings once over two runs; within the grace it rings nothing; a coordinator registration
   counts as a job does; a transient code such as `ENDPOINT_UNREACHABLE` rings nothing; an unreadable reading fails the
   run and the other alerts go).
5. Docs: `docs/seat/README.md` (Alerts: the `seat login <CODE>` line, when each code rings, and the renewal command;
   Sweep: `usage.json`'s `expiredAt`), `docs/seat/agent-setup.md` (phase 4 at A-108's location: the login has a time
   limit and the alerts ring when it is gone, with the renewal; phase 6's list of what the alerts send).

## Out of scope

- A refresh of the login by the poll or by any Limen tool: R-059 Decision 2 stands.
- `claude setup-token` and `CLAUDE_CODE_OAUTH_TOKEN`, the long-lived login that Claude Code's error names for unattended
  jobs: it would change how jobs and the coordinator get their login (T1 of A-004 keeps tokens out of a job's
  environment) and what the usage poll sends; an open point of the outcome, not this ticket.
- The `Usage not read` lines of `limen status` and `limen seat sweep --status` for an idle `TOKEN_EXPIRED` (the
  note of 2026-12-08 in `state-log.md`): unchanged.
- A coordinator's failed turn as an event of its own: the login alert covers its cause.

## Acceptance

- AC-1: `node --test test/project/provider-usage.test.ts` → exit 0.
- AC-2: `node --test test/seat/usage-poll.test.ts` → exit 0.
- AC-3: `node --test test/seat/alerts.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-192.gate` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-192.fails` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/project/provider-usage.ts seat/usage-poll.ts seat/alerts.ts
  test/project/provider-usage.test.ts test/seat/usage-poll.test.ts test/seat/alerts.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n "RENEWAL_GRACE" -- seat/alerts.ts` → exit 0.
- AC-8 (judgment): `TOKEN_EXPIRED` rings only on the engine-work rule of Change 3, decided by `expiredAt` and the
  records' times, never by the detail's text (z. 2); the alert line carries no path or command; the renewal command
  is derived from `engineInstall()`, and the docs name it as the poll prints it.

## Migration

None: `usage.json` gains an optional field, which the poll writes at its next run, every 2 minutes; a file without it
reads as before and its `TOKEN_EXPIRED` rings nothing until then. The alerts read the file through rights the install
already grants (fact 3), so no seat install runs again.

## Risk

- A seat whose agents' umask makes `usage.json` unreadable by others would fail every alerts run with the reading
  named; the report of foreign work beside it is read the same way on the seat today, so the risk is the report's.
- Engine work that never reaches a model request (a job that fails before its first turn) counts as work after the
  expiry and may ring for a login that would have renewed; such a job rings `failed:…` too, so the owner looks anyway.
- Seat step 8.3 provokes the alert without ending the real login: as the agents' account, stop `limen-usage.timer`,
  write a `usage.json` with `TOKEN_REFUSED` and a `readAt` of the window (rings at once), then one with `TOKEN_EXPIRED`
  and an `expiredAt` before the window's trial job in limen-scratch started (rings once the grace has passed), then
  start the timer again, whose next run rewrites the file from the real login.

## Rollback

`git revert $(git log --format=%H --grep='^R-192:' adrian-rebuild)`; a `usage.json` with `expiredAt` written meanwhile
is rewritten by the reverted poll at its next run.

## Decisions

Settled when the ticket was written (2026-12-09, by day, `limen-rebuild-99`, under D-183; Adrian may overturn any):
1. `TOKEN_EXPIRED` alone does not ring (fact 2): it rings when engine work started after the expiry and the token is
   still the same `RENEWAL_GRACE` later, the only sign the account gives that Claude Code tried and could not renew.
   Rejected: ringing on every `TOKEN_EXPIRED`, which would ring after each idle stretch of the seat (with D-113 the
   seat idles between windows until a1.0.0) and teach the owner to ignore the line; a refresh by the poll, against
   R-059 Decision 2.
2. The line names no command (fact 4, D-084's form): the renewal command is in the poll's `next`, which its journal
   holds, and in the docs, so A-108's "with the command" and step 8.3's wording are met one step from the line.
3. The other login codes ring at once: they mean the account has no usable login whatever runs.
4. `usage.json` stays version 1 with an optional `expiredAt`, as Limen's other files change additively.
