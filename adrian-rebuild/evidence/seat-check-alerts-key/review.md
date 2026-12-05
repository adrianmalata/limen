<!-- PL: Recenzja naprawy narzędzia kontroli seata: kontrola 5.15 bloku `publish` czyta klucz, który alerty zapisują
dla wstrzymanego commitu (`<plik stanu kopii>/<sha>/<since>/uncovered-commit`). Runda 1 (5.12): PASS, cztery uwagi
bez zmiany kodu (zakres zgodny z ticketem, klucz z tego samego źródła co alerty, przypadek regresji pada z jednego
powodu, komentarz jako wskaźnik do źródła). Stan: recenzja zamknięta. -->

# Review of the seat check's uncovered-commit key

## Round 1 (2026-12-05, by day, `limen-rebuild-81`)

- Before: the main session wrote the change itself (a `Tools:` fix, D-196 (2)) and ran AC-1
  (`node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, 300/300), AC-2 (the new tests over the check of
  `ca145f72` → exit 1, 12 of 300 failed, each on check 5.15), AC-3 (Biome on the two files → exit 0) and AC-4
  (`check.mjs` → exit 0, 0 errors); `review-guard.mjs diff` and `snapshot`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-4 met; four notes, none
  blocking; T-29 answered yes, T-30 "mostly" (the comments point to the source and give the key's shape).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the scope matches `## Change`; `seat/alerts.ts` and the other `publish` checks untouched | no change: confirms the ticket's scope |
| 2 | note · proven: the check's key and `copyAlerts`'s key read the state file name from the same `copyLayout` | no change: confirms the ticket's Risk |
| 3 | note · proven: the regression case fails for one reason only, since the case loop asserts the exact FAIL lines | no change: confirms AC-2 |
| 4 | note · observed: the comment above check 5.15 states the key and its source; the reason is implied | no change: T-30 (1) allows a pointer to the source, and the failure message names the expected key |
