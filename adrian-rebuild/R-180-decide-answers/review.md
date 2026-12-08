<!-- PL: Recenzja R-180 (`limen decide --answers Q-NNN`: wpis decyzji z `answers` i odpowiedź właściciela
`{ decision, quote, at }` zamykająca pytanie). Runda 1 (noc 7/8.12): PASS, AC-1–AC-10 spełnione, trzy uwagi; dwie
(przerwany przebieg bierze wpis odwołany, brak testu wyścigu w `closeQuestion`) idą do R-074, który przepisuje tę
operację (D-092), jedna przyjęta. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-180

## Round 1 (2026-12-08, the night run)

- Before: two `rebuild-implementer` runs stopped at `BLOCKED` before any edit (the exit classes of `DECISION_FORM`;
  the operation's module under T-04's check), settled by the night under D-183 and D-186 (`ticket.md` → Decisions
  (5)–(7)); between them `compare --git` voided the second run's start only by the main session's own entry in
  `ticket.md` after the snapshot, with no edit of the implementer's (`git diff --stat`: the entry's 14 lines), D-240's
  class, so a new snapshot was taken; a third `rebuild-implementer` made the change (`DONE`, five deviations, three open
  points); `compare --git` → "within its limits"; the main session's gate → exit 0 (3431/3431, tools 800/800);
  `fails-before.mjs` → exit 0 (155 tests, 19 fail at HEAD, each for the expected reason); `review-guard.mjs snapshot`
  and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-10 met; three notes, none blocking;
  T-14, T-18, T-29 and T-30 answered (T-14: the manual's sentence is dense, a trade for T-09's budget, Deviation 3).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a re-run that finds a cut run's entry takes any entry whose `answers` names the question, whatever its state, so an entry revoked or superseded after the cut still closes the question and the job continues with its old text | to R-074, which rewrites `decide --answers`'s apply (it opens a ticket right after the record): the cut run reuses only an active entry; `plan.md` → Notes of R-074 and its `ticket.md` (D-092: a note that needs code goes to the ticket that rewrites that part); `outcome.md` → Open points |
| 2 | note · observed: no test covers `closeQuestion`'s `STATE_CHANGED` branch (the question closed by another command between validate and the re-read under the questions lock), which T-38's Check asks of a re-read | to R-074 with note 1, the same function; `outcome.md` → Open points |
| 3 | note · observed: a run that ends in `STATE_CHANGED` inside `closeQuestion` may leave an empty `.limen/questions/` behind, since the lock makes its folder | accepted: `limen answer` does the same, the folder is the one every question uses, and an empty folder changes no reading |
