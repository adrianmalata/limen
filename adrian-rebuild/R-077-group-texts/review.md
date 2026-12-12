<!-- PL: Recenzja R-077 (nowe teksty grup, linie rund, dopełnienie samotnego `final`, odmowy grup, „coordinator”
zamiast „lead”). Runda 1 (12.12, dzień): FAIL, AC-8 niespełnione przez dwie linie `docs/setup.md` z „lead”; pięć uwag,
z których cztery idą do poprawki w rundzie 2, a jedna (zakończenie pierwszego zadania zespołu) zostaje jako
odchylenie z poprawką opisu w `docs/groups.md`. Runda 2 (12.12): PASS po poprawkach R1-1–R1-7, cztery uwagi bez blokady: jedna poprawiona w `docs/` przez sesję główną, dwie do otwartych punktów `outcome.md`, jedna bez zmian z powodem. Stan: zamknięta w rundzie 2. -->

# Review of R-077

## Round 1 (2026-12-12, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (`npm run check`
  4172/4172, tools 872/872); `fails-before.mjs` → exit 0: the 8 changed test files fail at HEAD, 15 tests. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-7 met; AC-8 not met (the three texts match the ticket word for word, but two owner-read
  lines of `docs/setup.md` still call the group's coordinator "lead"); T-09, T-14, T-18, T-29, T-30, T-35, T-37 and
  T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `docs/setup.md` lines 66 ("the coordinator, a group's lead") and 257 ("A team group's lead is the project's registered coordinator") call the coordinator "lead" (AC-8) | fix (Decision R1-1) |
| 2 | note · proven: a record whose `group` is not of the group-id form now refuses land with `RECORD_GROUP_ID`, which land's `refuses` does not declare, instead of `LAND_IN_GROUP` (`groupNext` → `presentRun`, which checks the id first) | fix (Decision R1-2): such a record keeps `LAND_IN_GROUP` with `next` null, as before the change |
| 3 | note · observed: `groupNext` joins `finalJob(run).id`, read from a run file, into a record path without the `SESSION_ID` check the group's wake makes (`src/project/project-wake.ts`) | fix (Decision R1-3): the same check as the wake's; an id that fails it gives no land command |
| 4 | note · proven: Change 10 says "a team's first task ends with the round line of round 1", while the start's line `Work the ticket as team-N of the group. Ticket: …` follows the packet (outcome Deviation 5); `docs/groups.md` says the first round "ends with its round line" | no change of code (Decision R1-4): Change 4 places the first round's line in the packet (`src/job/group-packet.ts`), which the code does; `docs/groups.md` says what the code does |
| 5 | note · observed: `finalJob` compares the round with the literal `"final"`, while `FINAL_ROUND` is to be the one constant | fix (Decision R1-5) |
| 6 | note · observed: "a repeated start keeps the original selections" (`test/group-extensions.test.ts`) now pins the lone-`final` completion too, two mechanisms in one test (T-29) | fix (Decision R1-6): the test gives `--rounds draft,final`, as Change 5 allows for a test not about the rounds |
| T-30 | `withAdded` and `addedRound` comments say what, not why | fix (Decision R1-7) |
| T-14 | "A merge inside a team's branch is no land, which the coordinator decides" (a sentence of the sheet's text): "which" may be unclear | no change: the text is Adrian's sheet's, word for word (Change 2, Q-173 version 6), and "which" reads as the land, the nearest noun, which the coordinator decides |

## Round 2 (2026-12-12, by day)

- Before: a fresh `rebuild-implementer` with the paths of `ticket.md`, `review.md`, `outcome.md` and the diff (the
  fixes R1-1–R1-7 of `ticket.md` → `## Decisions`) → `DONE`; `compare --git` → "within its limits". The gate → exit 0
  (`npm run check` 4174/4174, tools 872/872); `fails-before.mjs` → exit 0: the 8 changed test files fail at HEAD, 15
  tests, R1-3's among them. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met (AC-8 by a byte comparison of the three texts with the ticket's fences, and a grep
  for "lead" that finds only the senses Change 8 leaves); four notes, none blocking; T-14, T-18, T-29, T-30, T-35,
  T-37 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: land's newly declared `GROUP_RECORD` is not in land's refusals of `docs/commands.md` nor in `docs/groups.md` → Land | fixed by the main session (D-053 (2), a `PASS` round whose fix touches only `docs/`): both name `GROUP_RECORD` and `GROUP_UNREADABLE` (exit 4) |
| 2 | note · observed: `GROUP_PACKET_UNCOMMITTED`'s fallback for a feature folder with no ticket number has no test | no further round: a non-blocking note that needs a test goes to `outcome.md` → Open points 4 (D-092) |
| 3 | note · observed: for a final job whose record does not read, land refuses with the read's error, while the wake names `limen group status` | no change: a record that does not read is an error that land names (T-01, outcome Deviation 2); the wake only informs and refuses nothing |
| 4 | note · observed, before the change: `--rounds critique,final` lets a first round ask for results its packet does not name | no change in this ticket (out of its scope, settlement 7 completes only a lone `final`): `outcome.md` → Open points 5 (D-092) |
