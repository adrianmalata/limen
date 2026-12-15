<!-- PL: Recenzja R-220 (stały tekst sesji wraca po kompakcji). Runda 1 (15.12, dzień): PASS, kryteria AC-1–AC-6
spełnione, cytaty źródeł Pi zgodne, pięć uwag bez blokujących; uwaga 1 (hook czyta `fixed.md` przy każdej kompakcji
z folderu, który może zapisać sesja, w badaniach silnik z otwartą siecią) idzie jako Decyzja 3 do świeżego
implementera: tekst czytany raz na starcie sesji, jak `context.md`. Uwaga T-29 o testach s8 do notatek R-248, reszta bez
zmian z powodem. Runda 2: PASS, cztery uwagi; zakres zdania Decyzji 3 i notatka adresata jako Decyzja 4,
nieaktualne zdania `outcome.md` poprawione przez sesję główną. Stan: zamknięta w rundzie 2. -->

# Review of R-220

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE` (six deviations, two open points in `outcome.md`); `compare --git` →
  "within its limits". The main session staged the four new files (`hook/fixed-text.ts`,
  `hook/entry/fixed-text-entry.ts`, `src/runtime/compaction.ts`, `test/hook/fixed-text.test.ts`). The gate → exit 0
  (4273/4273, tools 872/872). `fails-before.mjs` with the six changed test files → exit 0: 8 of 12 tests fail at HEAD.
  Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; the quotes of Pi's source checked against the vendored copy; five notes, none
  blocking; T-29, T-30, T-40, T-41 and T-14 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the hook reads `fixed.md` at every compaction from a folder the session's account can write (for a research run, the engine's working folder), so text a session wrote there would return as a hidden Limen message, which the bridge gives the model as `user`; `communication` freezes `context.md` at the session's start | fix: Decision 3, since text a job writes must not reach a model as Limen's own (V-5, A-008), and the frozen read keeps z. 4's "from a file" |
| 2 | note · proven: every continuation copies its parent's `fixed.md` (Deviation 1); a coordinator's `limen continue` of a team job would carry the parent's round instruction | no change: a round changes only through `startRound`, which writes the new round's text, so a coordinator's continuation within a round carries that round's instruction, which is current |
| 3 | note · observed: no test drives a compaction in a later round's continuation, since the fake engine cannot script one there (Deviation 5); the file's content is checked | no change: the delivery is the same hook path the team, worker and fake-engine tests cover, and the file is what it sends |
| 4 | note · observed: after a compaction during a run, the fake's view of a research run shows the preamble twice (Open point 2) | no change: what the real bridge sends again is seat step 9.2's (`unmeasured`) |
| 5 | note · proven: the quoted Pi source matches the vendored copy | — |
| T-29 | answer: the first R-220 test of `test/s8-groups.test.ts` joins the spawn's file and the hook's delivery, and the worker and final-round tests read `compacted`, which the first fills | to R-248's notes (D-092): R-248 splits the tests that check more than one mechanism |

## Round 2 (2026-12-15, by day)

- Before: the main session unstaged the four new files before round 2's `snapshot --git` (D-271); a fresh
  `rebuild-implementer` with `ticket.md` (Decision 3), `review.md`, `outcome.md` and the diff → `DONE` (the read moves
  into the hook's factory; an unreadable `fixed.md` now fails the job at its start); `compare --git` → "within its
  limits". The main session staged the four new files again. The gate → exit 0 (4274/4274, tools 872/872).
  `fails-before.mjs` with the six changed test files → exit 0: 8 of 12 tests fail at HEAD. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met; the Pi quotes and the factory failure's exit checked against the vendored copy; four
  notes, none blocking; T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a continuation copies its parent's `fixed.md`, which a job can write, so Decision 3's last sentence does not hold for continuations (the quota resume included); `context.md` has the same exposure (A-079) | no code change: Decision 4 scopes the sentence; every source of the text lies in `.limen/`, which a job can write, so it is gate 2's accepted risk (G2, same account) |
| 2 | note · observed: the approach note, the coordinator's text, comes back in the fixed text, and Change 2's "packet files" overlaps Out of scope's "task text a coordinator wrote" | no code change: Decision 4 says the approach note is part of Limen's packet, as the task held it before |
| 3 | note · proven: `outcome.md` keeps three round-1 statements that round 2 made false | fixed by the main session (D-053 (2)): each is marked as round 1's |
| 4 | note · proven: the Pi quotes and the exit on a factory's failure match the vendored copy | — |
