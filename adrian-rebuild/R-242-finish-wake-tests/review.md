<!-- PL: Recenzja R-242 (opowieść o końcu joba i wake'u w `hook/wake` i `cli/spawn`). Runda 1 (15.12, dzień), po
naprawie wyścigu z pierwszej bramki (Decyzja 3): PASS, kryteria AC-1–AC-7 spełnione, pięć uwag bez blokujących.
Uwagi 1 i 2 (opis odchylenia 1) poprawiła sesja główna w `outcome.md`; uwagi 4 i 5 idą do notatek R-246; uwaga 3
bez zmian. Stan: zamknięta w rundzie 1. -->

# Review of R-242

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; `fails-before.mjs
  test/structure.test.ts` → exit 0 (2 of 94 tests fail at HEAD). The gate → exit 1: the T-24 test of
  `test/hook/wake.test.ts` read the fake Herdr's `calls.jsonl` before its first line ended (Decision 3). A fresh
  `rebuild-implementer` (protocol step 4, D-220 (4)) → `DONE`: `endedLines` in `test/plant.ts` behind `calls()` and
  `pids()`, with a test of `test/plant.test.ts` that fails before it; `compare --git` → "within its limits". The gate
  → exit 0 (4291/4291, tools 872/872). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met (the nine s3 tests in their files under their names, each on its own plant; every
  wait of `test/hook/wake.test.ts` through the plant's `within` or `until`; the FIFO opened `r+`); five notes, none
  blocking; T-29, T-30, T-31 and T-01 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: two assertions of the cleanup for the next test went with it, though `outcome.md` Deviation 1 said none did | fixed by the main session in `outcome.md` (D-053 (2)); removing them is within Change 1, as the reviewer says |
| 2 | note · proven: for `:196` the whole comment line above the delivery wait went, not one clause | fixed by the main session in `outcome.md` |
| 3 | note · observed: in the R-185 shutdown test a rejected shutdown is first reported as an unhandled rejection, since `await shutdown` comes after `within` | no change: the test still fails, so no defect is hidden; only the report is noisier |
| 4 | note · observed: `HELD` and `OPEN` are defined in two test files | to R-246's notes (D-092; T-25): R-246 rewrites `test/plant.ts`, beside `writeStartReading` |
| 5 | note · guessed: the plant's `release()` writes `fake-gate` with a write-only open that blocks with no bound if the engine died (N4's class) | to R-246's notes (D-092), with the implementer's open points (`outcome.md`) |
| T-29, T-30, T-31, T-01 | answers: each scan fails for one reason; comments say why; no real waiting in `test/hook/wake.test.ts`; no error vanishes in `endedLines` | — |
