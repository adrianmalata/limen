<!-- PL: Recenzja R-167 (Picture przepisuje źródła mapy z wygenerowanej tablicy i odmawia źródła, którego ticketu już
nie ma). Runda 1 (10.12, w dzień): PASS, AC-1–AC-9 spełnione, osiem uwag bez blokujących; dwie poprawia świeży
implementer (zdanie instrukcji Picture fałszywe po zmianie i nieprzełamany wiersz komentarza), sześć przyjętych z
powodem. Runda 2: PASS, poprawki zrobione; brakująca sekcja Fails before dopisana przez sesję główną. Stan:
recenzja zamknięta w rundzie 2. -->

# Review of R-167

## Round 1 (2026-12-10, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3726/3726, tools
  836/836); `fails-before.mjs` → exit 0 (235 tests, 15 fail at HEAD), which the main session failed to put into
  `outcome.md` → Fails before until round 2's note 1; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met (AC-5 and AC-6 from the Proof; the
  main session's gate runs both); eight notes, none blocking; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a header comment line of `src/spec/ticket-check.ts` (line 7) is 185 characters, not wrapped | to fix: `ticket.md` → Decisions 6 |
| 2 | note · observed: when the rewrite fails after land's closing commit, `closeFailure` gives a null `next`, and a land run again records the commit without rewriting | accepted: the map is never stale unseen, since the next land or `ticket check` refuses `MAP_SOURCE_MOVED` with `next: limen spec fix` (Change 3); one `next` cannot name both the land's run again and the rewrite; `outcome.md` → Open points says so, and its Change 2 line no longer claims `limen spec fix` for land's close |
| 3 | note · guessed: a land that closes nothing passes `mapSources: null`, so a branch that moved a ticket folder is not rewritten at once | accepted: lane moves are Limen's commands, each of which rewrites (Change 2); a folder moved some other way is refused by the next check with `next: limen spec fix` (Change 3) |
| 4 | note · proven: with Picture off, `sourcesCheck` tests that `.limen/picture` exists before it reads the switch | accepted: no file of the map is read or written (AC-9); the test spares a project with no map the read of its limits file |
| 5 | note · observed: the manual's "land refuses only a changed ticket whose `touches:` names a place the map lacks" is false now that land refuses map sources too | to fix: `ticket.md` → Decisions 7 (D-121) |
| 6 | note · guessed: a person's edit of a map file between the rewrite's read and its `rename` would be lost | accepted: a window of milliseconds on a gitignored dataset, as any whole-file write; no Limen writer races it, since `spec fix` and the lane moves hold the ticket lanes' lock |
| 7 | note · observed: the module-off test covers two commands and passes at `HEAD` | accepted: its one subject is AC-9's last clause, with the module off Limen neither reads nor writes the map, checked through the two commands that would; a guard of behaviour that stays need not fail before (T-28 (4) asks it of new behaviour) |
| 8 | note · observed: `spec fix`'s help line names the map's sources with Picture off too | accepted: with no map there is nothing to rewrite, so the line stays true; a module-dependent help line would break T-10's width for one clause |

## Round 2 (2026-12-10, by day)

- Before: a fresh `rebuild-implementer` made Decisions 6 and 7 (D-220 (4)) → `DONE`; `compare --git` → "within its
  limits"; the gate → exit 0 (3726/3726, tools 836/836); no `fails-before.mjs`, since neither fix changes a mechanism;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-9 met; Decisions 6 and 7 made; two notes, none blocking; T-09, T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `outcome.md` has no `## Fails before`, though round 1's entry said it was put there | fixed by the main session in `outcome.md` (D-053 (2)): the section names the run and its 15 failing tests by file; round 1's entry says it was missed |
| 2 | note · proven: seven new comment lines are 121 characters and two edited headers are partly rewrapped | accepted: layout only, Biome passes them, and `HEAD` holds 416 comment lines over 120; no rule of `taste.md` sets a comment's width |

The review is closed in round 2 (D-053 (2): the only finding to fix touched `outcome.md`).
