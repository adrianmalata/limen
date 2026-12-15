<!-- PL: Recenzja R-243 (opowieść o sterowaniu i kontekście w `cli/init`, `hook/communication`, `hook/steering` i
`cli/continue`). Runda 1 (15.12, dzień): PASS, kryteria AC-1–AC-8 spełnione, pięć uwag bez blokujących. Uwaga 1
(dwie funkcje `occurrences` w `test/`) idzie do notatek R-246 razem z punktem otwartym o limicie `spawnSync`; uwagi
2–5 bez zmian, z powodami. Stan: zamknięta w rundzie 1. -->

# Review of R-243

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; `fails-before.mjs
  test/structure.test.ts` → exit 0 (2 of 94 tests fail at HEAD, the two T-29 scans); the gate → exit 0 (4291/4291,
  tools 872/872). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met (the nine s4 tests in their files under their names, each on its own plant, no
  file-level `let` in the four files, each passing alone; five of the nine runs alone repeated by the reviewer); five
  notes, none blocking; T-29, T-30, T-25 and T-31 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `occurrences` names two functions, the new export of `test/plant.ts` and a local one of `test/structure.test.ts` with another signature (T-25) | to R-246's notes (D-092; T-25): R-246 rewrites `test/plant.ts`, and T-25's name scan covers `src/` only |
| 2 | note · observed: `runCoordinator` makes the fixed folder `coord`, so a second call on one plant throws `EEXIST` | no change: no caller calls it twice (YAGNI), and `mkdirSync`'s `EEXIST` names the path; the doc comment's "the new folder" says it makes it |
| 3 | note · observed: the one opening line of `test/hook/communication.test.ts` names neither the board digest nor the system prompt | no change: T-29 (5) asks for one line on what the file tests, which "the context message, start times, turn cue, decision list, reminders and timer guard it gives" is; the board digest and the system prompt are what the hook gives, and one line cannot list every assertion (`outcome.md` → Open point 2) |
| 4 | note · observed: `asCoordinator(p)` is a one-line wrapper of `registerThisProcess(p.root)` | no change: its name states the role the test takes, the project's registered coordinator from which `limen steer` must come (gate 2 §2), which the bare call does not; Decision 2 keeps it in its file |
| 5 | note · observed: the changes of `plan.md` (R-243 `active`) and `state-log.md` (`log-previous`) are outside `## Change` | no change: they are the main session's records of protocol steps 2 and 7, which the ticket's commit carries by the protocol |
| T-29, T-30, T-25, T-31 | answers: each failing scan fails for one reason, and no moved test can fail by another's state; comments say why; `firstView` and `occurrences` moved once a second file needed them; no real waiting in the moved tests, `runCoordinator`'s bounded `spawnSync` left to R-246 | — |
