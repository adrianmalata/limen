<!-- PL: Recenzja R-065 (komendy ticket start, drop i commit, generowany outcome.md, odmowa land i spawnu). Runda 1
(4.12): FAIL. Cztery blokujące: spawn naprawy odmawia przez commit `review-N.md` na gałęzi joba (Change 8 liczy
ostatni commit folderu na bazie spawnu; Decision 8 przenosi to na czubek `main`), `docs/picture.md` nadal opisuje
usunięte `--lane`, a AC-3 i AC-4 czekały na przebiegi sesji głównej (bramka: 4 testy grupowe padły na fiksturach).
Siedem uwag: cztery do poprawy, jedna do R-066, jedna do zmierzenia, jedna odrzucona. Runda 2: FAIL tylko przez
dwa wystąpienia A-099 pod obciążeniem (bramka i przebieg recenzenta obok niej) oraz dwie uwagi do poprawy
(Decisions (10)). Runda 3 (bramka bez niczego obok
zielona): PASS z trzema uwagami, jedna poprawiona w outcome.md, dwie jako punkty otwarte. Stan: recenzja zamknięta. -->

# R-065 review

## Round 1 (2026-12-04, by day, `limen-rebuild-79`)

- Before: the implementer's `DONE` (all 13 Changes); `review-guard.mjs compare --git` → "within its limits";
  `review-guard.mjs snapshot` and `diff` (4537 lines); the gate beside the review: product 2819/2823 in 765.8 s, tools
  689/689, exit 1. The four failures, each `exit 1` of a spawn in a group test: `test/group-extensions.test.ts:94`,
  `:148` and `:184` (`TICKET_NOT_PUBLISHED`: the fixture's ticket changed on the spawn's base after the copy) and
  `test/s8-groups.test.ts:251` (`TICKET_CHECK_FAILED`: its F002 fixture has no front matter). `fails-before.mjs` not
  run yet (after the fixes).
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **FAIL**: AC-1, AC-2, AC-5, AC-6 and AC-7 met; AC-3 and AC-4 unknown; four blocking findings,
  seven notes. The reviewer wrote a probe test outside the repository
  (`/tmp/claude-1000/s/182829321318/scratchpad/probe/repair-spawn.test.ts`), which no guard sees; it changed nothing
  in the tree.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: a repair spawn on a branch whose ticket folder holds a committed `review-N.md` always refuses `TICKET_NOT_PUBLISHED`, since Change 8 reads the last commit on the spawn's base | fix: `ticket.md` → Decision 8 (the last commit on the plant's branch, not the spawn's base) and Decisions (9) 1 |
| 2 | blocking · proven: `docs/picture.md:24` documents `ticket new … [--lane planned\|active]` | fix: Decisions (9) 2 |
| 3 | blocking · proven: AC-3 unknown, no `R-065.fails` of the main session | no change in the code: the main session's `fails-before.mjs` runs after the fixes (protocol step 4) |
| 4 | blocking · proven: AC-4 unknown, the gate still running | the gate ended `exit 1` with the four group tests above: fix, Decisions (9) 3 |
| 5 | note · observed: `ticket commit` of a hand move between `planned/` and `active/` is a second path to `active/` without `started:` | fix: Decisions (9) 4 (Change 2's one function) |
| 6 | note · observed: no race test (`STATE_CHANGED`) for start, drop and commit, which T-38's Check asks for | fix: Decisions (9) 5 |
| 7 | note · observed: `indexFollows` writes a 40-digit zero id, wrong for SHA-256 | fix: Decisions (9) 6 |
| 8 | note · observed: the manual's Board section still names the old writers of the board | no change: `outcome.md` → Open points 1 and 2, R-066 |
| 9 | note · observed: the hook imports `src/registry.ts` (52 to about 156 modules at load), start cost unmeasured | measure: Decisions (9) 7 |
| 10 | note · observed: two comment lines over 120 columns (`src/project/coverage-rule.ts:7`, `src/spec/ticket-folders.ts:111`) | fix: Decisions (9) 8 |
| 11 | note · guessed: `Landed:` line not clipped for a long job id | rejected: `JOB_ID` (`src/job/id.ts:20`) bounds an id at 52 characters, so the line is at most 96 |

## Round 2 (2026-12-04, by day, `limen-rebuild-79`)

- Before: a fresh `rebuild-implementer` (D-220 (4)) made Decisions (8)–(9); `compare --git` → "within its limits";
  `snapshot` and `diff` (5033 lines). Beside the review: the gate (product 2830/2831 in 1886 s, tools 689/689, exit 1)
  and `fails-before.mjs` (598 tests at `HEAD`, 62 fail, every one new or changed, exit 0).
- Reply: `rebuild-reviewer` at effort `high`; `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **FAIL**: AC-1, AC-2, AC-3, AC-5, AC-6 and AC-7 met; AC-4 not met; one blocking finding, three notes.
- The gate's one failure, `test/cli/land.test.ts:497`, `WRAPPER_NOT_READY` ("detached wrapper did not start (it ended
  with SIGKILL)"), and the reviewer's own AC-1 run beside the gate, `test/cli/land.test.ts:695`, `WRAPPER_NOT_READY`
  (SIGTERM), are two occurrences of A-099 under load (D-218): the gate ran 1886 s instead of about 780 s while the
  review ran its tests beside it; both tests pass alone. Not run again for a green gate (D-029); Adrian decides.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: AC-4 not met, the gate's one `WRAPPER_NOT_READY` | A-099 occurrence, for Adrian (D-029); the next gate runs after fix round 2 with nothing beside it |
| 2 | note · proven: `TICKET_MOVED`'s `next` (`ticket start`) on a hand-moved folder exits 0 "started already" with no commit | fix: `ticket.md` → Decisions (10) 1 |
| 3 | note · observed: `templates/manual.md:28` ("only with `limen ticket commit`") conflicts with step 6's hand commit of `review-N.md` on the candidate branch | fix: Decisions (10) 2 |
| 4 | note · observed: the round-1 fixes check out | no change |

## Round 3 (2026-12-04, by day, `limen-rebuild-79`)

- Before: a fresh `rebuild-implementer` made Decisions (10); `compare --git` → "within its limits"; the gate with
  nothing beside it (product 2833/2833 in 1107.5 s, tools 689/689, exit 0), then `fails-before.mjs` (600 tests at
  `HEAD`, 64 fail, every one new or changed, exit 0); then `snapshot` and `diff` (5391 lines).
- Reply: `rebuild-reviewer` at effort `high`, alone; `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; three notes, none blocking; T-19, T-29, T-30, T-41, T-14 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `outcome.md` → Fails before quotes round 2's run (598/62), not the final one (600/64) | done: `outcome.md` (D-053 (2)) |
| 2 | note · observed: the start after a hand move has no race test of its own; `readAgain` covers it | no change: the rounds are spent and no ticket rewrites it, so `outcome.md` → Open point 7 (D-092) |
| 3 | note · observed: `ticket commit` of a folder made by hand in `active/` that `HEAD` lacks gives no `started:` | no change: `outcome.md` → Open point 6 (D-092) |
