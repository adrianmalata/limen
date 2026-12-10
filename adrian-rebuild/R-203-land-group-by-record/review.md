<!-- PL: Recenzja R-203 (land odmawia joba, którego rekord nazywa grupę; strażniki grup oparte na zmiennych
środowiskowych opisane jako ochrona przed pomyłką). Runda 1 (10.12, w dzień): PASS, kryteria AC-1–AC-9 spełnione,
dwie uwagi bez blokady: komentarz w `src/job/reference.ts` nie wymienia `abandon` (prawdziwy, niepełny; punkt otwarty)
i tłumienie T-27 w `groupPeer` (precedens R-002, rozstrzyga R-082). Przed recenzją pierwsza bramka padła na teście
wrappera spoza ticketu (D-256, znalezisko A-112, ticket R-212), druga była zielona. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-203

## Round 1 (2026-12-10, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the first gate → exit 1 (3849/3850,
  "a queued job's timeout counts from its engine's start …" in `test/runtime/wrapper.test.ts`, which this ticket does
  not touch), measured by D-133's method and settled as D-256 (10 of 10 runs of the file alone pass; finding A-112,
  ticket R-212; `ticket.md` → Decision 4); `fails-before.mjs test/cli/land-refusals.test.ts` → exit 0; the second
  gate → exit 0 (3850/3850, tools 840/840); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-9 met; two notes, none blocking; T-29, T-30, T-37 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the comment at `src/job/reference.ts` lines 63-65 names stop, steer, continue and watch as the control commands with no state condition and leaves out abandon, which resolves with `control` too and refuses a member of an open group by its record (`JOB_IN_GROUP`); nothing in it is false | rejected for this ticket: the comment is true at its commit (D-121), and abandon's condition is named where the ticket puts the list of conditions, `docs/groups.md` → How it works ("the record's standing at abandon"); a code round and a 20-minute gate for an omission that misleads no check is not worth it; kept as `outcome.md` → open point 5 for the ticket that next rewrites `resolveJob` |
| 2 | note · proven: T-27, the change adds three comment lines inside `groupPeer`, which keeps its "split pending" suppression (`hook/group-peer.ts` line 19) | rejected for this ticket: R-002's review settled the same case for the same function (`R-002-cut-finish-webhooks/review.md`, round 1, note 2): the split is R-082's ratchet; `outcome.md` → open point 1 |
