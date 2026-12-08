<!-- PL: Recenzja R-138 (`limen stats --signals`: pięć sygnałów liczonych kodem od 3 zdarzeń, oraz trzy poprawki
liczenia pytań z R-076: stan `abandoned`, pytanie po ostatnim land bez landu, uszkodzony plik pytania na `Not read`).
Runda 1 (dzień 8.12, `limen-rebuild-94`): PASS, AC-1–AC-6 spełnione, sześć uwag bez blokujących; uwaga 1 do notatek
R-189 (D-092), uwagi 2 i 3 do otwartych punktów `outcome.md`, reszta przyjęta. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-138

## Round 1 (2026-12-08, `limen-rebuild-94`)

- Before: `rebuild-implementer` stopped once at `BLOCKED` before any edit (fact 4 named an envelope file that delivery
  does not keep), settled under D-183 in `ticket.md` → Decisions (7) and (8), fact 4 corrected, a new `snapshot --git`,
  the same agent resumed; then `DONE` (two deviations, three open points); `compare --git` → "within its limits"; the
  main session's gate → exit 0 (3519/3519, tools 800/800); `fails-before.mjs` → exit 0 (58 tests, 17 fail at HEAD);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; six notes, none blocking; T-29,
  T-30, T-18, T-19, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: no test pins that `limen status` (or `coordinatorQuestions` without `unread`) still refuses a damaged question file, which Change 3 relies on | to R-189's notes (`plan.md` → Notes of R-138), which rewrites the status lines next and adds the test (D-092) |
| 2 | note · proven: a `steer/delivered` that is a file reads as "no steers delivered" (`ENOTDIR` taken for absent by `missingPath`) and is named nowhere | to `outcome.md` → Open point 4: no ticket of the plan rewrites the steer folders; a job's hook creates the folder, so only a hand-made file hits it |
| 3 | note · observed: a question file whose id differs from its name is shown as one "that does not parse" | to `outcome.md` → Open point 5: the file is refused either way; only the words of the `Not read` item are loose |
| 4 | note · observed: `--signals` can refuse with `NO_PUBLISHED_COPY` or `LIMITS_UNREADABLE` through `roundLimit` once a ticket used a round | accepted: `outcome.md` → Open point 2 already names it; every seat project has its published copy |
| 5 | note · observed: `src/limit-registry.ts`, `docs/setup.md`, `test/help.test.ts` and `test/job/signals.test.ts` change outside Change and Decisions (7)–(8) | accepted: they follow from T-10's registry and the help golden; `outcome.md` → Deviations 2 explains them |
| 6 | note · observed: the cost-window test asserts the 8-week window and the width in one assertion (T-29 (3)) | accepted: both are properties of the one cost line, and the T-10 width has its own test in `test/cli/stats.test.ts` |
