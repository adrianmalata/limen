<!-- PL: Recenzja ticketu R-114 (manual koordynatora dosłowny i ze źródłami, budżet tokenów na rolę). Runda 1 (28.11,
drugi przebieg weekendowy): PASS, kryteria AC-1–AC-10 spełnione, siedem uwag bez znaleziska blokującego; sześć idzie
do poprawki jako H1–H6 (wiszące „lanes”, trzy reguły bez powodu, dwie kopie faktów, test zdania T-34 (1), test granicy
linii dla każdej części pakietu, ścieżka `limen/docs/remote.md`), jedna zostaje bez zmiany (referencja dodana przy
commicie). Runda 2: PASS bez znalezisk. Stan: recenzja zamknięta po dwóch rundach. -->

# R-114 review

## Round 1 (2026-11-28, weekend run 2)

- Before: a fresh `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` →
  "within its limits", exit 0. The main session's `gate.mjs --out node_modules/.rebuild-review/R-114.gate` → exit 0,
  1612/1612 (368.1 s); `fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts` → exit 0.
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/R-114.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; seven notes, no blocking finding. Taste questions: T-14 mostly literal, with
  notes 1, 2 and 7; T-18 no help line changed, "lane", "lead" and "keeper" only in kept passages; T-29 yes, each new
  test fails at `HEAD` for one reason; T-30 yes; T-40 no new step waits for the owner.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: "the lanes" and "these lanes" (`templates/manual.md:45`, `:94`) refer to nothing, since the Project files section that defined them now says folders | fix: H1 |
| 2 | note · observed: three rewritten instructions state no reason (`:133`, `:180`, `:181`) | fix: H2 |
| 3 | note · observed: facts twice in the coordinator's message: the opening's "Start every worker and reviewer with `limen spawn`" beside the kept table row; the Seat section's "only the seat stays on" beside the glossary's "always-on host"; the vision template beside the manual's vision rule | fix: H3 for the first two; the vision template (`templates/spec/vision.md`, which `limen init` copies into a project) is outside `## Change` and stays `outcome.md` → Open point 2 |
| 4 | note · observed: T-34 (1)'s and T-34 (2)'s sentences, which stay for good, sit in sections whose source comment says a later ticket removes them, so R-062 or R-065 cannot tell which sentence stays | fix: H4 for T-34 (1), a test (z. 14); T-34 (2)'s survey sentence gets a note for R-065 in `plan.md` → `## Tickets` (the main session) |
| 5 | note · observed: the new T-10 test appends lines only to the manual, so a return of the line bound for the frame, the glossary, a role's text or a module part would pass every test | fix: H5 |
| 6 | note · proven: the regenerated coordinator reference is untracked while its deletion is staged, so the commit must add it | no change: the main session's commit adds it (`git add -A`), as protocol step 7 adds every path |
| 7 | note · observed: the Seat section names `docs/remote.md` bare, while the message names other package files `limen/<path>` | fix: H6 |

A round of fixes follows (the manual and a test change, D-053 (2)): a fresh `rebuild-implementer` (D-026) with
`ticket.md` and this file.

## Round 2 (2026-11-28, weekend run 2)

- Before: a fresh `rebuild-implementer` made H1–H6 and set the budgets again (the coordinator 11,816 → 11,832), and
  finished with `DONE`; the T-34 test passes at `HEAD`, whose manual holds the sentence, so `outcome.md` shows its one
  reason by a mutation. `review-guard.mjs compare --git` → "within its limits", exit 0. The main session's
  `gate.mjs --out node_modules/.rebuild-review/R-114.gate` → exit 0, 1613/1613 (367.1 s); `fails-before.mjs
  test/runtime/context-message.test.ts test/templates.test.ts` → exit 0.
- Reply: `rebuild-reviewer` with the ticket, the new diff and `taste.md`; `review-guard.mjs compare` → "unchanged",
  exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; no finding. Taste questions: T-14 yes, round 1's gaps closed; T-18 no help line
  changed, "window" now names only the subscription window; T-29 yes, each test fails for one reason; T-30 yes; T-40
  no new step waits for the owner.

The review is closed after two rounds; the ticket is committed.
