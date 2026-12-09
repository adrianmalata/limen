<!-- PL: Recenzja R-192 (alert `seat login <KOD>` z odczytu `usage.json`; TOKEN_EXPIRED tylko po pracy silnika
po wygaśnięciu i 5 minutach łaski). Runda 1 (9.12): PASS, AC-1–AC-8 spełnione, cztery uwagi bez blokujących, wszystkie
przyjęte z powodem. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-192

## Round 1 (2026-12-09, `limen-rebuild-99`)

- Before: `rebuild-implementer` (by its name) → `DONE`; `compare --git` → "within its limits"; the gate → exit 0
  (3640/3640, tools 800/800); `fails-before.mjs` → exit 0 (139 tests, 27 fail at HEAD); `review-guard.mjs snapshot`
  and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a job's `startedAt` is written at spawn (`src/job/creation.ts:135`), so a queued or abandoned job counts as engine work though Claude Code never ran for it | accepted: on the seat a spawn is a coordinator's command, a turn that itself needs the login after the expiry, or the owner's by hand; the cost is at most one ring per token; recorded in `outcome.md` → Open points for a later ticket of this part |
| 2 | note · guessed: a job can rewrite `~/.limen/usage.json` and ring again with each new key | accepted: the same account's exposure as `foreign-work.json` (gate 2 §2), and the line takes its code only from `LOGIN_CODES`, so no text of the file reaches the relay; `outcome.md` → Open points |
| 3 | note · observed: a stale reading (timer stopped) with `TOKEN_EXPIRED` rings once work is past the grace, even after a renewal | accepted: with the timer running a reading is at most 2 minutes old, inside the 5-minute grace; a stopped or failed timer shows under `Usage not read`; seat step 8.3 provokes the alert by exactly this |
| 4 | note · observed: `src/platform/engine-install.ts` and `seat/engine-setup.ts` changed beyond `## Change` | accepted: the move of `claudeEntry` to the module of the engine's paths serves Change 2's "not from a second literal" (T-25 (2)); `outcome.md` → Deviations; the gate passes |
