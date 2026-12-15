<!-- PL: Recenzja R-245 (testy sprzątania w `cli/seat-sweep` i `project/seat`, jedenaście innych plików z listy
UNPLACED w plikach swoich podmiotów, listy UNPLACED i NUMBERED na zero). Runda 1 (15.12, dzień): PASS, kryteria
AC-1–AC-11 spełnione, trzy uwagi bez blokujących. Uwaga 1 (zdublowane pomocniki `ended` i `fresh`) idzie do notatek
R-246; uwagi 2 i 3 bez zmian, z powodami. Stan: zamknięta w rundzie 1. -->

# Review of R-245

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". `fails-before.mjs --out
  node_modules/.rebuild-review/R-245.fails` → exit 0 (5 of 702 tests fail at HEAD: the two T-29 scans, and three
  that fail because the copy of HEAD keeps the deleted and moved files beside their new copies, `outcome.md` → Fails
  before); the gate → exit 0 (4293/4293, tools 872/872). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-11 met (every test name of the twelve files in the file Change names, `:305` under
  Decision 2's name; 48 of land-refusals' 51 bodies identical and 3 differing only by `toTicketJob`; the renamed files
  equal to HEAD but their openings and old-names' paths; each s9 test on its own plant; every wait through `until`,
  `within`, `release`, `waitJob`, a signalled `once` or an `r+` FIFO; each shared helper defined once in
  `test/plant.ts`; every written or moved file opens with one line); three notes, none blocking; T-29 and T-30
  answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `test/cli/continue.test.ts:65` still defines `ended(p, id, signal)`, the same function as the new `jobEnded` of `test/plant.ts` (T-25) | to R-246's notes (D-092; T-25), with `outcome.md`'s open points 1 and 2 (`fresh(t)` defined in eight test files): R-246 rewrites the plant's waits and reaches the files that hold them |
| 2 | note · observed: of fails-before's five failures at HEAD only the two T-29 scans test the change; the other three come from the tool's copy keeping the old files beside the new | no change: `outcome.md` → Fails before says so; each T-29 scan fails for one reason, the files the change places |
| 3 | note · guessed: `survivors` now reads the orphans again once a second and on file events, not every 50 ms; the bound and the outcome stay | no change: the plant's `within` is the one bounded wait T-31 (4) and the inventory's §4 item 4 allow, an exit raises no file event, and the result after the bound reads the processes again, so only a dead orphan's wait can grow, by at most a second |
| T-29, T-30 | answers: each scan fails only when a file sits at no subject or carries a number; the moved tests keep their content; `:72` and `:253` keep several mechanisms, R-248's by Out of scope; the new comments say why | — |
