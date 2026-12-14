<!-- PL: Recenzja R-083 (pierwsza część według D-270: skany T-29 jako zapadki i siedem plików `u<N>-` przy swoich
przedmiotach). Runda 1 (14.12, dzień): PASS, kryteria AC-1–AC-7 spełnione, cztery uwagi bez blokady: jedna (dwie
reguły rozwiązywania identyfikatorów w `test/`) do notatek R-084 według D-092, jedna poprawiona w `outcome.md`
przez sesję główną, dwie bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-083

## Round 1 (2026-12-14, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The main session staged the new
  `test/picture/markdown.test.ts`. The gate → exit 0 (4201/4201, tools 872/872). `fails-before.mjs` with
  `test/structure.test.ts` → exit 0: 2 of 90 tests fail at HEAD. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met (AC-1–AC-6 run by the reviewer, AC-7 by a script over the old files at HEAD: 20 of
  21 moved tests byte for byte, the 21st differs only by the comment Change 2 orders); four notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the five tests from `u11` read the target file's `NOW`, not their old one | no change: `src/picture/activity.ts` reads `now` only in differences, the bodies are unchanged and pass; outcome Deviation 1 |
| 2 | note · proven: `resolvesIn` (`test/structure.test.ts`) beside `resolves` (`test/templates.test.ts`), two rules for resolving identifiers | to R-084's notes (D-092): R-084's comment scan of T-30 resolves the same identifiers, so it folds both into one rule (T-25 (2), T-30 (2)); outcome Open point 1 |
| 3 | note · proven: the outcome said `test/picture/markdown.test.ts` is untracked, but the index holds it | fixed by the main session in `outcome.md` (D-053 (2): a `PASS` round whose fix touches only `outcome.md`) |
| 4 | note · observed: the identifier scan counts distinct identifiers, so one code twice counts once | no change: T-29 (2) bounds identifiers, not their repetitions, and the scans of T-28 read one identifier either way; outcome Deviation 4 |
