<!-- PL: Recenzja R-178 (`limen escalate`, pytanie rodzaju `escalation` zamykane tylko akcją kanału właściciela `round`
albo `abandon`, krok sweepa, `REVIEW_GIVEN`). Runda 1 (noc 7/8.12): PASS, AC-1–AC-14 spełnione, sześć uwag; trzy do
poprawy przez świeżego implementera (dokończenie przerwanego `abandon`, `next` po PASS, wyłączny zapis rekordu), trzy
przyjęte jako otwarte punkty. Runda 2: PASS, AC-1–AC-14 spełnione, jedna uwaga (chwilowe dwie nazwy rekordu przy
wyścigu dwóch akcji właściciela) przyjęta jako otwarty punkt. Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-178

## Round 1 (2026-12-07/08, the night run)

- Before: a first `rebuild-implementer` stopped at `BLOCKED` before any edit (two `next` values against T-37), settled
  by the night under D-183 and D-186 (`ticket.md` → Decisions (9)–(11)); a fresh `rebuild-implementer` made the change
  (`DONE`, five deviations, three open points); `compare --git` → "within its limits"; the main session's gate → exit 0
  (3405/3405, tools 800/800); `fails-before.mjs` → exit 0 (93 tests, 29 fail at HEAD, each for the expected reason);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-14 met; six notes, none blocking; T-14,
  T-18, T-19, T-29, T-30, T-40 and T-41 answered (T-29: `test/cli/continue.test.ts` fails at HEAD as a file, at load,
  so its `REVIEW_GIVEN` test's own failure was not shown; `outcome.md` → `## Fails before` says so).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a sweep cut after an `abandon`'s drop and before the resolution leaves the question unresolved with its ticket in `dropped/`; the next sweep applies nothing, leaves no wake and prints the same line every sweep, against T-38 (3) "continued when the command runs again" | fix: `ticket.md` → Decisions, round 1 (1) |
| 2 | note · observed: a damaged `.limen/questions/Q-NNN.json` of any kind now stops every ticket's spawn, review and continue (exit 4), and a completion wake of a ticket's job reads as "" with the damage put on that job, since the round line reads the question files | accepted: a damaged file may be a resolved `round` of the ticket, so its limit cannot be known, the rule R-069 gave a record that does not read (`countedRecord`); the error names the file and a person sets it aside; `outcome.md` → Open points |
| 3 | note · observed: `REVIEW_GIVEN`'s `next` says "Address the blocking findings of review <id>" after a PASS too, where nothing blocks | fix: `ticket.md` → Decisions, round 1 (2) |
| 4 | note · guessed: two owner-channel actions on one question at the same moment can both pass the "recorded already" check, and the second write replaces the first | fix: the record is written exclusively, so one owner action per escalation holds in code, not by timing; `ticket.md` → Decisions, round 1 (3) |
| 5 | note · observed: a record that changes nothing (the owner's `round` on a question of kind `decision`) prints its line on every sweep for good, and the owner channel cannot remove it | accepted: Change 1 asks the step to print why such a record changes nothing, and a silent record would hide an owner's mistake; root moves the record aside, as with a hold record (`## Deployment`); `outcome.md` → Open points |
| 6 | note · observed: the `abandon` wake's header lists the `limen/abandon/` branch of every abandoned job of the ticket, including jobs abandoned before the escalation | accepted: each of those branches keeps the ticket's abandoned work, which is what the header says; the coordinator needs all of them to split the ticket |

## Round 2 (2026-12-08, the night run)

- Before: a fresh `rebuild-implementer` made the fixes of round 1 (`DONE`; each new test failed before its fix;
  Deviations 6 and 7 in `outcome.md`); `compare --git` → "within its limits"; the main session's gate → exit 0
  (3410/3410, tools 800/800); `fails-before.mjs` → exit 0 over AC-11's seven files and
  `test/project/published-copy.test.ts` (95 tests, 31 fail at HEAD); the main session's fix of `outcome.md` →
  `## Fails before` to its own run; `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with `ticket.md`, the diff and `taste.md`; `compare` → "unchanged";
  `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-14 met; one note, not blocking; T-14, T-19, T-29,
  T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the exclusive write links the temp onto the record before it removes the temp, so for that moment the record has two names; the losing owner action, reading right after its `EEXIST`, can meet it as BAD_DATA and exit 4 with "as root, move the damaged record aside", which would remove the winning record | accepted, not fixed: it needs two owner actions on one question within microseconds of each other, and its worst end is an unresolved escalation the owner acts on again, with nothing lost; `outcome.md` → Open points 5 |
