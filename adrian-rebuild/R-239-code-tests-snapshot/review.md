<!-- PL: Recenzja R-239 (każdy zadeklarowany kod ma test `CODE:`, a każdy test odmowy polecenia zmieniającego porównuje
migawkę). Runda 1 (16.12, przebieg nocny D-274): PASS, AC-1–AC-6 spełnione, sześć uwag bez blokujących; uwagi 1, 2 i 6
idą do rundy 2 jako Decyzje 3–5 (skan poleceń zawodzi bezpiecznie, odczyty JSON przez strażników, nagłówek pliku testu
`stop`), uwaga 5 do notatek R-248, uwagi 3 i 4 potwierdzają `outcome.md`. Runda 2 (17.12): PASS, pięć uwag bez
blokujących, wszystkie bez zmian (potwierdzenia i przypadek graniczny opisany w `outcome.md`). Stan: zamknięta w rundzie
2. -->

# Review of R-239

## Round 1 (2026-12-16, the night run of D-274)

- Before: `rebuild-implementer` → `DONE` with five deviations; it ran `fails-before.mjs` on `test/registry.test.ts`
  itself (a main-session command by `## Commands`; its file is ignored and the main session's own runs count).
  `compare --git` → "within its limits". The main session's gate → exit 0 (tests 4477/4477, tools 872/872);
  `fails-before.mjs` on every changed test file → exit 1, all pass at `88d88f0d`, as Decision 1 expects; on
  `test/registry.test.ts` alone → exit 0 (4 of 37 fail at `88d88f0d`). Decision 2 (the implementer's Deviation 3,
  settled from T-38 (3), (4)) was written before the review. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; six notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the new scan reads a run only through a direct `limen` call or a named function of the file, not through a method (`f.start`) or a closure inside a called fixture, so a change command's refusal test run that way is held to nothing, where the old scan held it by its code: runs fail open | to fix in round 2 by a fresh implementer: `ticket.md` → Decision 3 (z. 14: the scan's guarantee holds by default) |
| 2 | note · proven: three of the six cast replacements annotate `JSON.parse`'s `any` (`const x: T = JSON.parse(…)`), as unchecked as the `as` they replace and hidden from the cast scan | to fix in round 2: `ticket.md` → Decision 4 (T-27 (2)); the scan's blindness to such an annotation goes to R-082's notes |
| 3 | note · proven: Deviation 2 holds, `BAD_PRIORITY` cannot be reached by any command | unchanged: it confirms `outcome.md`; the code goes to R-082's notes (the ticket's Risk) |
| 4 | note · proven: Deviation 1 holds, the group's whole run proved `GROUP_LEAD_HOOK`, which R-206 removed | unchanged: it confirms `outcome.md` |
| 5 | note · observed: spawn's remaining refusal table and "Pi teams keep common and private selections…" still assert several refusals in one test; neither is one of the ticket's splits | to `## Tickets` → a note of R-248 (D-092), which splits the single tests that check more than one mechanism (T-29 (3)) |
| 6 | note · observed: the header of `test/cli/stop.test.ts` gains a line that breaks short ("on a job whose") | to fix in round 2: `ticket.md` → Decision 5; the one opening line of T-29 (5) stays R-248's |

## Round 2 (2026-12-16/17, the night run of D-274)

- Before: a fresh `rebuild-implementer` (Decisions 3–5) → `DONE`, no deviation: the scan holds by its code a `CODE:`
  test of a change entry's code in which it reads no run, with a fixture that fails against round 1's scan; the four
  resolver unit tests of `test/job/reference.test.ts` it then names take the snapshot; the three reads of JSON go
  through `src/boundary.ts`'s validators; the header of `test/cli/stop.test.ts` is reflowed. `compare --git` →
  "within its limits". The main session's gate → exit 0 (tests 4478/4478, tools 872/872); `fails-before.mjs` on
  `test/registry.test.ts` → exit 0 (5 of 38 fail at `88d88f0d`). Then `review-guard.mjs snapshot` and `diff` of both
  rounds.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; five notes, none blocking; T-29, T-30, T-27, T-28 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a mixed test is decided by the run the scan reads: a `CODE:` test of a change entry's code whose one readable run is a read command and whose change command runs through a method is held to nothing; at this tree it hides no refusal (20 such tests, 19 take two snapshots, the last runs `show` alone) | unchanged: `outcome.md` → Round 2 → "What the rule leaves open" records it with that measure; holding such a test by its code again would hold the read commands' refusal tests of codes a change entry also declares, the rule N2 replaced |
| 2 | note · proven: Decision 3's branch rests on no shared code standing in a change entry's `refuses`, which the declaration test holds over the whole registry | unchanged: it confirms `outcome.md` → Round 2 → Technical choices |
| 3 | note · proven: Decision 4 holds, the three reads go through `parseJson`, `object` and `arrayOf` | unchanged: it confirms Decision 4; the 24 other annotated reads of `test/` go to R-082's note of the cast scan |
| 4 | note · proven: the four resolver tests compare the snapshot after their fixture and after all their refusals | unchanged: it confirms `outcome.md` |
| 5 | note · proven: Decision 5 changed only the header's layout | unchanged: it confirms Decision 5 |
