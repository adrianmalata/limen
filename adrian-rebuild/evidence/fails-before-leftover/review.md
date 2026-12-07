<!-- PL: Recenzja zmiany narzędzia `fails-before.mjs` po jednorazowym błędzie testu w bramce R-171 (konserwacja gita
w kopii wyłączona, usuwanie kopii ponawiane). Runda 1 (7.12): PASS, kryteria AC-1–AC-4 spełnione, cztery uwagi bez
zmiany kodu, zapisane w outcome.md. Stan: recenzja zamknięta. -->

# Review of fails-before.mjs's leftover copy

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session's gate on the tree with R-171's change → exit 0 (3165/3165, the tools' tests 798/798);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`, beside R-171's
  review of the same tree; `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-4
  met; four notes, none blocking; T-29, T-30, T-01, T-13 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: fact 2 holds on the laptop: `GIT_TRACE` shows auto maintenance after a commit without the settings and none with them | no change: it confirms the ticket's guessed cause |
| 2 | note · guessed: the test file's own fixture repository commits without the settings and is removed by `rmSync` with no retries | no round (D-092): `outcome.md` → Open points, for the next change of `test-fails-before.mjs` |
| 3 | note · observed: the shim's script quotes its paths through `JSON.stringify` in `/bin/sh` double quotes, so a `$` or a backtick in `tmpdir()` would expand | no change: test-only, and the laptop's temporary folder holds neither |
| 4 | note · observed: the removal's retry has no test of its own | no change: no transient error can be made on purpose; the ticket's Risk names the signal |
