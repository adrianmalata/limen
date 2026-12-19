<!-- PL: Recenzja R-267 (seat/deploy.ts wdraża commity main po przebudowie). Runda 1 (19.12): PASS, każde kryterium
spełnione, dwie uwagi bez blokującej: dwa inne komunikaty skryptu wskazują jeszcze materiał przebudowy (otwarty punkt
outcome.md), a krok 9.4 był już w HEAD. Stan: zamknięta w rundzie 1. -->

# Review of R-267

## Round 1 (2026-12-19, `limen-rebuild-130`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md` with its run of the rewritten NOT_ON_BRANCH test against the
  start commit's script); `compare --git` → "within its limits"; the main session's gate → exit 0, 4635/4635, tools
  873/873 (1757 s and 28 s); `fails-before.mjs` → exit 0 (26 of 51 fail at `e2525a22`); then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-6 met; two notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the usage error (`seat/deploy.ts:288`, "the full SHA from the stage's gate summary") and the success line (`:125`, `adrian-rebuild/plan.md, ## Deployment, step 0.3`) still point at the rebuild's material, which stops meaning much once `a1.0.0` deploys from `main` | `outcome.md` → Open points (D-092): no ticket of stage 9 rewrites `seat/deploy.ts`; the plan step it names stays in the tree on `main`, so the line still resolves |
| 2 | note · observed: Change 4 (step 9.4) was committed at HEAD before the run, so it is not in the diff | no action: the main session wrote it with `ticket.md` (D-282 (3)) |

Closed in round 1: PASS, and no finding needs a fix in this ticket (D-053 (2), D-092).
