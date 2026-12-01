<!-- PL: Recenzja ticketu R-056 (allow-lista ruchu wychodzącego konta agentów: własne proxy CONNECT i reguła
nftables per UID). Runda 1 (1.12 rano, w dzień, recenzent na effort high jako piąty z pięciu ticketów pomiaru D-169):
PASS, kryteria AC-1–AC-10 spełnione, pięć uwag bez blokujących. Trzy uwagi stają się poprawkami F1–F3 (Decision 6:
jeden moduł odczytu konta z passwd, adres NAT64 oceniany po osadzonym IPv4, błąd serwera proxy w trakcie pracy nie
zatrzymuje go) dla świeżego implementera; dwie (resolver przez systemd-resolved, cały loopback) idą do kroku 5.16 jako
kontrole na seacie i do otwartych punktów. Runda 2 (po F1–F3, bramka 1810/1810): PASS, trzy uwagi
bez zmian. Stan: recenzja zamknięta po dwóch rundach. -->

# R-056 review

## Round 1 (2026-12-01, by day)

- Before: the night's `rebuild-implementer` ended `DONE` (no `BLOCKED`); the night's two gate runs were cut by the
  session's 600 s tool limit with no failed test (Q-131). By day, D-176 (Q-131 option 1): no leftover `node` process
  (`pgrep -af node`, about 08:27); `review-guard.mjs compare --git node_modules/.rebuild-review/R-056.git <ticket.md>`
  → "the implementer's run is within its limits", exit 0 (D-102 (4)); the main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-056.gate` → exit 0, 1804/1804 (435.2 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-056.fails` → exit 0 (7 of 119 tests in six files fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` (D-169, the fifth of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-056.diff` and `taste.md`: 25 tool calls, 221 s, 124,249 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; five notes, no blocking finding, no `FAIL`. Taste questions: T-18, no help line
  changes; T-29, each fails-before test fails for one reason; T-30, the new comments give reasons with their source;
  T-41, no registry command is added (root's seat tool, Decision S).

Notes and what the main session does with each:
1. (guessed) B2c's "does not talk to the DNS resolver" holds only for port 53: on a seat with systemd-resolved, any
   account can make the resolver send queries through its D-Bus or varlink socket, which nftables does not see. Not
   provable here (whether the seat runs resolved, and whether its socket answers the agents' account, is a fact of the
   seat): step 5.16 gains a check that a lookup through the resolver's socket fails as the agents' account, and
   `outcome.md` → Open points records it, so gate 5.5 decides what closes it if it succeeds.
2. (observed) The rule accepts every packet through `lo`, so a service on the seat's loopback that forwards outward
   would bypass the list; D-175 as recorded says "reach only that proxy on loopback". Kept as the ticket says (Change
   2, AC-10): B2c limits outbound traffic, which loopback is not, and jobs' own test servers listen on loopback; D-175's
   phrase was the main session's summary of B2c, not a word of Adrian's on loopback (Q-130 asked only which proxy),
   which D-176 records. Step 5.16 gains a check that lists the seat's loopback listeners, any that forwards outward
   being a finding; `outcome.md` → Open points records it.
3. (proven) T-25 (2): `accountUid` (`seat/egress.ts:322-330`) copies the passwd lookup of `accountEntry`
   (`seat/alerts.ts:680-693`) with its refusal. Fix F1: one module owns the account lookup, which both tools use.
4. (observed) The address policy has no NAT64 range, so on a network with DNS64 a listed name could map to a private
   IPv4 address inside `64:ff9b::/96`. Fix F2 (priority 1, small): an address in `64:ff9b::/96` is judged by the IPv4
   address it embeds, as an IPv4-mapped one is.
5. (observed) The listen error handler is registered with `once` and closes the server on any error, so an accept error
   at run time (EMFILE) stops the proxy and a second error event is unhandled. Fix F3: an error before the server
   listens ends the run as today; an error after it is logged as one line and the server keeps serving. No limit on
   concurrent connections (one account; YAGNI).

Fixes F1–F3 go to a fresh `rebuild-implementer` (`ticket.md` → Decision 6); the review runs again on the new diff.

## Round 2 (2026-12-01, by day), the last round of fixes

- Before: a fresh `rebuild-implementer` made F1–F3 (`ticket.md` → Decision 6), each test failing first (`DONE`, no
  `BLOCKED`; 112 tool calls, 772 s, 218,563 tokens); `review-guard.mjs compare --git` → "the implementer's run is
  within its limits", exit 0. The main session ran `gate.mjs --out node_modules/.rebuild-review/R-056.gate` → exit 0,
  1810/1810 (426.5 s), and `fails-before.mjs --out node_modules/.rebuild-review/R-056.fails` → exit 0 (8 of 184 tests
  in eight files fail at `HEAD`; every test of the changed `test/seat/alerts.test.ts` passes there, as F1 keeps the
  alerts' refusal text).
- Reply: `rebuild-reviewer` at effort `high` with the ticket, the new diff and `taste.md`: 21 tool calls, 119 s,
  113,848 tokens; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; three notes, no blocking finding. Taste questions: T-18, no help line changes and
  the new names are plain; T-29, each fails-before test fails for one reason; T-30, the new comments give their reason
  and source; T-41, no registry command.

Notes and what the main session does with each:
1. (observed) F1 is made without regressions: `seat/accounts.ts` is the one passwd lookup with the refusal;
   `seat/registries.ts` still splits passwd to list every home, which is no lookup of one account. No change.
2. (observed) F3 is made; its test raises synthetic `error` events, enough for the handler; `outcome.md` → Open point 7
   records that libuv usually absorbs EMFILE itself. No change.
3. (observed) The diff carries the main session's state edits outside `## Change` (`plan.md`: D-176, step 5.16's checks,
   `## State`; one confirmation line each in R-057's and R-059's `ticket.md`); they go into R-056's commit with its
   status, as protocol step 7 puts `## State` there. No change.

The review is closed after two rounds; R-056 `done`.
