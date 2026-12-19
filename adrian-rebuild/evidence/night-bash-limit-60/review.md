<!-- PL: Recenzja zmiany narzędzia night.mjs według D-284 (limit Bash nocnej sesji 60 min zamiast 30). Runda 1 (19.12): PASS,
każde kryterium spełnione, cztery uwagi: D-284 i tekst protokołu w tym samym commicie (zrobione), dwa identyfikatory w
nazwie testu (bez zmiany), brak outcome.md przy recenzji (napisany), brak innego cięcia przebiegu (potwierdzenie). Stan:
zamknięta w rundzie 1. -->

# Review of the `night.mjs` limit change (D-284)

## Round 1 (2026-12-19, `limen-rebuild-129`)

- Before: the test changed first and failed at `0272807b` (`+ '1800000'`, `- '3600000'`); then `night.mjs`; `node --test
  adrian-rebuild/tools/test-night.mjs` 44/44, `check.mjs` and Biome exit 0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → consistent. Verdict
  **PASS**: AC-1–AC-4 met; four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: D-284 and protocol step 4's 3600000 ms must land in the same commit | done in this commit (Change 3) |
| 2 | note · proven: the test name holds two identifiers (T-29 (2)) | unchanged: T-29's scans cover the product's tests, the name keeps D-212's mechanism and D-284's value, and `tools/test-changes-entries.mjs` already holds such a name |
| 3 | note · observed: no `outcome.md` with the failing run | `outcome.md` written with it |
| 4 | note · observed: nothing else in `night.mjs` cuts a run before the Bash limit | no change: a confirmation |
