<!-- PL: Recenzja R-241 (scenariusze s1, s2 i s10 w plikach swoich poleceń). Runda 1 (15.12, dzień): PASS, kryteria
AC-1–AC-6 spełnione, 27 testów przeniesionych bajt w bajt (poza usuniętym `S10: `), sześć uwag bez blokujących.
Uwagi 1 i 3 (komentarz fałszywego Herdra i dwa pozostałe fałszywe Herdry) idą do notatek R-246, który przepisuje
`test/plant.ts`; reszta bez zmian, z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-241

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE` (five deviations, four open points in `outcome.md`); `compare --git` →
  "within its limits"; the main session staged the two new files after it (D-271). `fails-before.mjs
  test/structure.test.ts` → exit 0: 2 of 94 tests fail at HEAD. The gate → exit 0 (4290/4290, tools 872/872). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met (all 27 tests byte for byte in their targets, `S10: ` alone removed); six notes,
  none blocking; T-29, T-30, T-38 and T-25 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the plant's fake Herdr writes its state whole but does not serialize a read-modify-write, while its new comment says it handles concurrent calls | to R-246's notes (D-092): R-246 rewrites `test/plant.ts`; the moved tests read `calls.jsonl`, not the state, so nothing they check depends on it |
| 2 | note · observed: `test/plant.ts`, which this ticket writes, opens with a 16-line comment | no change: T-29 (5) binds a test file ("one line on what it tests"), and `test/plant.ts` is a helper that tests nothing, as the reviewer reads it |
| 3 | note · observed: two other fake Herdrs remain, `TAB_HERDR` in `test/cli/spawn.test.ts` and the doorbell's in `test/cli/github.test.ts` | to R-246's notes (D-092; T-25): outside Change 2, which names `herdrSource` alone |
| 4 | note · observed: the fake's `status --json` answer and its socket are never reached from `src/`, so `asked` stays empty | no change: the empty `asked` is the moved test's assertion that a spawn prompts no pane (A-033), and the socket catches a prompt if code ever sends one |
| 5 | note · observed: the file-level plant of `test/cli/spawn.test.ts` is shadowed by locals in earlier tests, so a test that forgets its own `const p` would use it | no change: the moved bodies need the names (AC-6), and R-246 rewrites the waiting of these tests |
| 6 | note · observed: `taste.md` points to the deleted `test/s1-spawn.test.ts:37-62` | no change: `taste.md`'s references are read at `rebuild-base` (`check.mjs`), where the file stands |
| T-29 | answer: the two split tests each run one input | — |
| T-30, T-38, T-25 | answers: comments say why; each refusal test compares a snapshot; one fake serves the moved tests | — |
