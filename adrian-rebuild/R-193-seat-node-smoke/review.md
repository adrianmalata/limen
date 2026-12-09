<!-- PL: Recenzja R-193 (Node roota w dokumentacji seata jako drzewo z czterema dowiązaniami, zadanie próbne na
tickecie, kanał właściciela przed startem koordynatora). Runda 1 (9.12): PASS, AC-1–AC-11 spełnione, cztery uwagi bez
blokujących; uwagę 2 (README bez kroku kanału właściciela) poprawiła sesja główna, pozostałe przyjęte z powodem. Stan:
recenzja zamknięta w rundzie 1. -->

# Review of R-193

## Round 1 (2026-12-09, `limen-rebuild-99`)

- Before: `rebuild-implementer` (by its name) → `DONE`; `compare --git` → "within its limits"; Decisions 3–5 added
  from its Open points 1, 2 and 4, a new `snapshot --git`, a fresh `rebuild-implementer` → `DONE`; `compare --git` →
  "within its limits"; the gate → exit 0 (3640/3640, tools 800/800); no `fails-before.mjs` (Decision 1);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-11 met; four notes, none blocking;
  T-19, T-24 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: phase 10 works only when `PROJECT_BRANCH` is `main`, which phase 5 does not require; true before this change | accepted: outside the ticket (phase 5); a note for R-081 in `## Tickets`, `outcome.md` → Open point 5 |
| 2 | note · observed: `docs/seat/README.md` → On the box starts the coordinator with no owner channel step before it | fixed by the main session (D-053 (2), a PASS round whose finding touches only `docs/`): step 7 installs the owner channel with a link to phase 7, the start is step 8; `node --test test/references.test.ts` → exit 0 |
| 3 | note · observed: the diff also holds `audit.md` (A-111) and `plan.md` (D-248, R-197) | accepted: the state record Decision 5 names, committed with the ticket as every ticket's plan edits are |
| 4 | note · observed: Herdr's lines change although Change 1 kept them | accepted: Decision 4 (`|| exit 1`) and the dropped `/root/install/node`, which the new block no longer makes; `outcome.md` → Deviations |
