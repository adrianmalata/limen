<!-- PL: Recenzja R-075 (klucze `needs-adam` zamieniane na otwarte prośby do właściciela). Runda 1 (7.12): PASS,
kryteria AC-1–AC-8 spełnione, cztery uwagi nieblokujące: błąd zapisu kolejnej prośby po pierwszej klasyfikowany jako
odmowa (do R-082), dzwonek `escalation` po migracji niewspomniany w kroku seata 7.1 (dopisany), zmieniony kształt JSON
Picture przy tym samym identyfikatorze schematu (do R-080) i dwa pliki spoza listy zmian (przyjęte, w odchyleniach).
Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-075

## Round 1 (2026-12-07, by day, `limen-rebuild-90`)

- Before: `rebuild-implementer` made the change (`DONE`, six deviations, four open points); `compare --git` → "within
  its limits"; the main session's gate → exit 1 (3283/3284: the T-38 snapshot scan of `test/registry.test.ts` found the
  new `STATE_CHANGED` test without the shared snapshot), recorded in `ticket.md` → Decisions; a fresh implementer fixed
  the test (Deviation 7); its run was voided by `compare --git` for the main session's own entry in `ticket.md` and
  accepted by Adrian (D-240); the gate again → exit 0 (3284/3284, tools 800/800); `fails-before.mjs` → exit 0 (three
  files fail at `HEAD`, 20 of 145 tests); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a write failure of a later request in `openRequests` (`ticketRequests` outside the try of `src/spec/ticket-migration.ts`) reaches `failureOf` as an untyped refusal, against T-38 (3), and its message does not name the request already opened | no change in R-075 (code, so a round for a disk-full case of a one-time step whose run again finds the request through the dedup, losing and doubling nothing): a note of `## Tickets` on R-082, which brings swallowed and untyped errors to zero; `outcome.md` → Open points |
| 2 | note · observed: the first alerts run after seat step 7.1 rings `escalation Q-NNN` once per migrated request, which step 7.1 does not say | fixed by the main session: step 7.1 says it, so the rings are expected |
| 3 | note · observed: the Picture model's JSON loses `needsAdam`, `pins.needs` and the `needs-adam` day kind under the same schema id `architecture-map-model/3` | no change in R-075 (no reader in the repository; the module is off by default): a note of `## Tickets` on R-080, which rewrites Picture's model to serve record data and sets its schema id |
| 4 | note · observed: `docs/commands.md` and `src/job/migration.ts` change beyond `## Change` | accepted: the caller takes the new `TicketRun`, and the doc's "nothing written" no longer held; `outcome.md` → Deviations 1–2 |
