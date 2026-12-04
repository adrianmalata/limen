<!-- PL: Recenzja ticketu R-158 (A-098: `--test-force-exit` gubił raporty testów czekające w stdout procesu pliku;
flaga usunięta z `package.json`, a `until()` kończy uchwyty z sygnałem testu). Runda 1 (4.12, za dnia, recenzent na
effort high): PASS z trzema uwagami bez zmian (dowód „fails before” testu `until()` jest z biegu implementera, dwie
porażki `WRAPPER_NOT_READY` w biegu `fails-before` idą do osobnego znaleziska, odstępstwo 2 uzasadnione). Stan:
recenzja zamknięta po jednej rundzie. -->

# R-158 review

## Round 1 (2026-12-04, by day, `limen-rebuild-77`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0 (product 2701/2701 in 605.1 s, tools 688/688) and `fails-before.mjs` → exit 0 (520 tests at
  `HEAD`, 3 fail: the structure test and two `WRAPPER_NOT_READY`), then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high` with `ticket.md`, the diff and `taste.md`; `review-guard.mjs compare` →
  unchanged; `review-verdict.mjs` → consistent. Verdict **PASS**: AC-1–AC-5 met; T-28, T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `fails-before.mjs` copies the fixed `test/plant.ts` into its `HEAD` copy, so only the implementer's run against `HEAD`'s `test/plant.ts` shows the `until()` test failing before | no change: `outcome.md` → `## Fails before` records both runs and why |
| 2 | note · observed: the two `WRAPPER_NOT_READY` failures of the `fails-before` run fail in `spawnJob`/`startedJob`, before any wait | no change here: `outcome.md` → Open point 6, a D-029 finding by D-133's method, the next session's |
| 3 | note · observed: Change 2 (a) adds `--test-isolation=none` and a SIGKILL at the bound, beyond the ticket | no change: `outcome.md` → Deviation 2 gives the reason (a killed isolated runner left the file's process orphaned); the mechanism checked is the same |
