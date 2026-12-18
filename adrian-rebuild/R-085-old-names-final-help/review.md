<!-- PL: Recenzja R-085 (tabela starych nazw usunięta, ostateczna pomoc, linie seata, dwie odmowy, skan T-18). Runda 1
(18.12, dzień, `limen-rebuild-127`): PASS, siedem uwag bez znaleziska blokującego; uwaga 1 dopisana do odchyleń
`outcome.md`, uwagi 2 i 6 do jego otwartych punktów, reszta bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-085

## Round 1 (2026-12-18, by day)

- Before: the night's implementer was cut by the five-hour limit; `compare --git` → "within its limits"; a fresh
  implementer → `DONE` with six deviations; the main session's gate stopped at `tsc` (Decision 3), a fresh implementer
  fixed it (`DONE`); `compare --git` → "within its limits"; gate → exit 0, tests 4577/4577, tools 873/873;
  `fails-before.mjs` → exit 0, 28 of 1360 fail at `f3e37a0c`. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; seven notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the scan's fixture test passes at HEAD; the real-tree scan is what fails before, and `outcome.md` does not list it as a deviation | fixed by the main session in `outcome.md` → Deviations (protocol step 6: a PASS round whose fix touches only `outcome.md`) |
| 2 | note · proven: a removed flag's pattern can span two commands on one line, so the report can name a flag of the wrong command | unchanged in code: the report writes nothing and names the file and line; `outcome.md` → Open point 4 (D-092) |
| 3 | note · proven: `docs/groups.md` and `docs/setup.md` still say `REMOVED` | unchanged here: R-081's (Out of scope); already `outcome.md` → Open point 1 |
| 4 | note · observed: `docs/commands.md` changes outside its generated part | unchanged: AC-2 needs every `REMOVED` gone from that file; only those words changed (Deviation 1) |
| 5 | note · observed: `/limen <removed command>` in the owner's session now toggles the wake display | unchanged: follows from Change 1; `outcome.md` → Open point 3 |
| 6 | note · guessed: a git failure of the report's second read after the migration's writes ends with `GIT_FAILED` | unchanged in code: guessed; `outcome.md` → Open point 5 (D-092) |
| 7 | note · observed: `test/structure.test.ts` names `src/old-names.ts` as an invented path in a placement fixture | unchanged: invented paths of a fixture, no dependency on the deleted files |
