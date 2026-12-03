<!-- PL: Recenzja naprawy narzędzia kontroli seata: polecenie innego konta biegnie w `/`, gdy kontrola nie podaje
folderu (fałszywy FAIL kroku 5.23 w bloku owner uruchomionym z `/root`). Runda 1 (3.12): PASS, trzy uwagi bez zmiany
kodu (dodatkowa linia stanu w streszczeniu, zapisana w outcome.md jako odchylenie; poprawność domyślnego folderu;
mechanizm atrapy). Stan: recenzja zamknięta. -->

# Review of the seat check's working directory fix

## Round 1 (2026-12-03, by day, `limen-rebuild-70`)

- Before: `review-guard.mjs compare --git` after the implementer → "within its limits"; the main session ran AC-1
  (`node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, 264/264), AC-3 (Biome on the two files → exit 0)
  and AC-4 (`check.mjs` → exit 0, 0 errors), and for AC-2 the new test file over an extract of `bca9775` in its
  scratchpad: the new test alone → 1 of 1 failed, every command behind `runuser` asked with cwd `undefined`; the whole
  file → 201 of 264 failed.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff from `review-guard.mjs diff` and
  `taste.md`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-4
  met; three notes, none blocking; T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the tool's Polish summary also gains a state line (blocks run on the seat on 3.12), beyond Change 1 | no change: recorded in `outcome.md` → Deviations, and true (`plan.md` → `## State`, "`limen-rebuild-69`") |
| 2 | note · proven: the default sits on `runWith`, so it covers `runAs` and the `--version` call; callers with a folder keep it; no command without a folder uses a relative path | no change: confirms the ticket's Risk |
| 3 | note · proven: the fake keys an unnamed folder `-` for every account and a fixture of another account without one as `/`, so every such test checks the mechanism | no change: confirms AC-2's 201 failures |
