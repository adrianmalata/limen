<!-- PL: Recenzja R-208 (trasy zespołów z klucza `team` pliku `routes.json`, rola zespołu `team`, fikstura grup na
seacie, strzeżony odczyt pliku przebiegu). Runda 1: FAIL (fałszywe zdanie w `docs/commands.md` o kodzie `BAD_ENGINE`) i
cztery uwagi, poprawione w rundzie poprawek (Decyzja 9). Runda 2: FAIL (lista usuniętych nazw z budowanym `next` bez
`group start --team`) i pięć uwag, cztery poprawione w ostatniej rundzie poprawek (Decyzja 10). Runda 3: PASS, cztery
uwagi bez blokady: jedną w dokumentacji poprawiła sesja główna, trzy trafiły do otwartych punktów. Stan: zamknięta
w rundzie 3. -->

# Review of R-208

## Round 1 (2026-12-11, by day)

- Before: `rebuild-implementer` → `BLOCKED` on Change 5 (settled as Decisions 4–6), then `DONE`; `compare --git` →
  "within its limits". The main session made Change 9 (Decision 7). The gate → exit 1 (3959/3961; two expectations
  of the old role, Decision 8), fixed by a fresh `rebuild-implementer` (`compare --git` → "within its limits"); the
  gate again → exit 0 (3961/3961, tools 840/840). `fails-before.mjs` → exit 0: 70 of 577 tests of the 18 changed
  files fail at HEAD. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-6 met; one blocking finding, four notes; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `docs/commands.md:17` gives `BAD_ENGINE` as an example usage code, but the diff removes its only thrower (`resolveSpawnEngine`) and its registry entry, so the sentence is false (D-121) | to fix in round 2 (Decision 9 (1)); the same row's "a removed … engine … on the command line (`REMOVED`)" is false too, since `refuseRemovedEngine` is now called only for a record (`src/runtime/engine.ts:60`) |
| 2 | note · observed: the FIFO half of the wake test has a writer (`printf x > fifo`), so a blocking read at HEAD would read "x" and give GROUP_RECORD as well; it proves no no-wait read (T-29) | to fix in round 2 (Decision 9 (2)): the FIFO gets no writer, so a blocking read hangs and the test fails by its time limit; the read is R-206 note 1's subject, which this ticket takes |
| 3 | note · proven: `readRun`'s comment calls `readRunSync` "the one read of a run file (T-25 (1))", but `src/picture/activity.ts:319` and `src/project/git.ts:78` read `run.json` with a plain read and no guarded flags | to fix in round 2 (Decision 9 (3)): both read through `readRunSync` (or `readRun`), so the comment holds and a FIFO at `run.json` blocks no reader (R-206 note 1); this ticket rewrites the run file's reader (Decision 3, D-092) |
| 4 | note · proven: `docs/jobs.md:162` and `docs/commands.md:180` still call a group's team job a "team coordinator" (T-18) | to fix in round 2 (Decision 9 (4)): the round goes anyway, and the two sentences use the word T-18 keeps for the owner-facing coordinator |
| 5 | note · observed: the fixture's seat steps link `docs/seat/README.md#the-owner-channel`, not `docs/setup.md` as Decision 4 says; justified, as `setup.md` has no such section, and the test checks every anchor | no change: `outcome.md` → Deviation 1 gives the reason |

## Round 2 (2026-12-11, by day)

- Fixes: Decision 9 (1)–(4) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (3964/3964, tools 840/840); `fails-before.mjs` → exit 0 (73 of 601 tests of the 21 changed files fail at HEAD);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **FAIL**: AC-1–AC-6 met; one blocking finding, five notes; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `docs/commands.md:29`, the list of the removed names whose `next` is built from the words given, lacks `group start --team`, which now has one, so its "every other removed name has `null`" is false (D-121, Change 7) | to fix in round 3 (Decision 10 (1)) |
| 2 | note · proven: the new environment code `GROUP_UNREADABLE` (exit 4) and `unlessRunUnread`'s branch for it have no test (T-02's Check); a run with `.limen/groups/<id>` as a file gives it, ENOTDIR, as R-206 note 1 named | to fix in round 3 (Decision 10 (2)): the code is this ticket's |
| 3 | note · proven: `templates/modules/group/manual.md:4`, the coordinator's group module text, still teaches `--team ENGINE:PROVIDER/MODEL:THINKING` | no change in this ticket: the group texts are R-077's (D-254 (1); R-206 `outcome.md` → Open points); it goes to the notes of `## Tickets` for R-077 (D-092); the coordinator who follows it gets `REMOVED` with a `next` that runs, and the module is off on the seat (G1.10) |
| 4 | note · observed: `docs/setup.md:199`, the Routes file's intro, says the file gives "for every job role its time limit", while a `team` entry has none (Decision 1) | to fix in round 3 (Decision 10 (3)), D-121 |
| 5 | note · observed: `validateGroupStart` reads `teamRoutes(root)` before it looks for an open run, so the rerun that `GROUP_PARTIAL_START`'s `next` names refuses `ROUTE_MISSING` when the team list changed meanwhile, though the open run recorded its routes; `checkGroupPacket` checks the file's team names, not the run's | to fix in round 3 (Decision 10 (4)): a group's job takes its team's recorded route from the run (R-152 Decision 7), and the rerun is the recovery that refusal names |
| 6 | note · observed: test names and comments of `test/cli/spawn.test.ts` still call a team's job "a team coordinator" (T-18) | to fix in round 3 (Decision 10 (5)): the round goes anyway, and the role's name is this ticket's |

## Round 3 (2026-12-11, by day)

- Fixes: Decision 10 (1)–(5) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (3967/3967, tools 840/840); `fails-before.mjs` → exit 0 (76 of 731 tests of the 22 changed files fail at HEAD);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met; four notes, none blocking; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/groups.md:29` still says "Route flags remain explicit.", false with no route flag left (D-121) | fixed by the main session (D-053 (2)): the sentence is gone; with it, `outcome.md` → Open point 6, the line 21 sentence that a repeated start launches nothing, now names the exception of `GROUP_PARTIAL_START`; `node --test test/references.test.ts test/help.test.ts test/structure.test.ts` → 104/104 |
| 2 | note · proven: `test/job/finalize.test.ts:315` and `:340` (a test name and its comment) and `test/u11-live-activity.test.ts:132` (a comment) still call a team's job "a team's coordinator" (T-18) | no change: the two rounds of fixes are spent and a fix of tests gets a round (D-053 (2)), so it goes to `outcome.md` → Open point 7 (D-092) |
| 3 | note · observed: the `GROUP_UNREADABLE` wake test does not assert the hook's log line that Decision 10 (2) names | no change: the test asserts the header's `gone` and its reason; the log line of a gone project wake is the hook's existing path, tested at `test/hook/wake.test.ts:1228`; `outcome.md` → Open point 8 |
| 4 | note · observed: at HEAD the rerun test fails on the removed `--team` form, not on the routes file's read | no change: the implementer's run at the working tree before Decision 10 (4) shows the mechanism's own failure (`ROUTE_MISSING`, `outcome.md` → Proof); `outcome.md` → Open point 8 |
