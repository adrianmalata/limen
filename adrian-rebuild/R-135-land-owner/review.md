<!-- PL: Recenzja ticketu R-135 (akcja `land-owner` kanału właściciela, gałęzie `limen/owner/*` w klonie kanału, rekordy
`<id>.owner/<sha>`, krok sweepa wprowadzający commit do `main`, reguła pokrycia (3), jedna funkcja przesuwania `main`
sprawdzająca też indeks). Runda 1 (3.12, noc, recenzent na effort high): PASS z czterema uwagami; poprawki F1–F2 w
Decyzji 12 ticketu (pusty merge zmiany, którą `main` już ma, nie powstaje; plik właściciela za duży na bufor odmawiany
kodem 1), dwie bez zmiany (odchylenie kolejności sprawdzeń akcji; stały folder stanu także pod usługą). Runda 2: PASS
z dwiema uwagami bez zmiany (krok właściciela po nieudanym kroku hold naprawia się sam; limit 16 MiB do rejestru
R-063). Stan: recenzja zamknięta po dwóch rundach. -->

# R-135 review

## Round 1 (2026-12-03, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2462/2462 (513.0 s), and `fails-before.mjs` → exit 0 (15 of 175 tests in 8 files fail at
  `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 31 tool calls, 343 s, 164,541 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; four notes, no blocking finding. Taste questions: T-18 yes; T-29 yes; T-30 yes;
  T-40 no new owner step beyond D-182 (3); T-41 no new `limen` command.
- The implementer's deviations accepted (Decision 12), among them `src/project/main-move.ts` (a free basename) and the
  action's order of checks (note 2).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the owner step does not skip a merge whose tree equals `main`'s; two records with the same change make the second an empty merge, which the coverage rule judges `uncovered`, and a `hold` does not end it, since the record stays due (`src/runtime/owner-step.ts:190-206`, `src/project/coverage-rule.ts:215`) | fix F1 (`ticket.md` → Decision 12) |
| 2 | note, observed: a commit on the agents' `main` that no proposed ref reaches exits 1, not 0 as Change 1 says (`seat/owner-channel.ts:391-393`) | Deviation accepted: such a commit was not prepared as an owner change (a hand commit on `main`), so a refusal names it; nothing is written either way |
| 3 | note, observed: an owner file larger than the runner's 16 MiB output buffer fails `cat-file` with exit 4, not the size refusal (`seat/owner-channel.ts:552`, `seat/program.ts:14`) | fix F2 |
| 4 | note, observed: the action always reads the fixed state folder; Change 1 says `STATE_DIRECTORY` under the service (`seat/owner-channel.ts:423`) | no change: the forced command never runs under the service, so the one constant is the whole rule; `ticket.md` → Decision 12 records it |

## Round 2 (2026-12-03, in the night, run 1)

- Before: a fresh implementer replied `DONE` with F1–F2 (`review-guard.mjs compare --git` after a new snapshot →
  within its limits, exit 0); its deviations 12–13 accepted (F1's line printed once, in the sweep that moves `main` onto
  the change; the held-change check before the parent check). The main session ran `gate.mjs` → exit 0, 2465/2465
  (514.2 s), and `fails-before.mjs` → exit 0 (the same 15 of 175 tests in 8 files), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 32 tool calls, 298 s, 155,356 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-18 yes; T-14 yes; T-29 yes, the
  paired coverage tests fail at `HEAD` for one reason; T-30 yes; T-40 no new wait beyond D-182 (3); T-41 no new command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the owner step runs in the same sweep when the hold step failed, so Decision 8's order holds only when the hold step moves or waits (`src/runtime/sweeping.ts:295-317`) | no change: publication still stops at the held commit, so nothing rides with the owner change; the next hold moves the merge aside, and the record, still due (Change 3), is merged again onto the moved `main`; `outcome.md` → Open points |
| 2 | note, observed: the action's 16 MiB bound is a second size limit beside the 1,000 lines, not yet from R-063's registry (`seat/program.ts`, `seat/owner-channel.ts` `largeFiles`) | no change: as `MAX_CONTEXT_LINES`, it waits for R-063's registry of limits (D-092: the note goes to the ticket that rewrites that part); `outcome.md` → Open points |
