<!-- PL: Recenzja R-081 (README.md, CONTRIBUTING.md, SECURITY.md, szablon ticketu i package.json z kodu; SECURITY.md podaje
granice i ryzyka zaakceptowane). Runda 1 (19.12): PASS, każde kryterium spełnione, cztery uwagi bez blokującej; dwie do
otwartych punktów outcome.md, dwie bez działania. Stan: zamknięta w rundzie 1. -->

# Review of R-081

## Round 1 (2026-12-19, `limen-rebuild-130`)

- Before: `rebuild-implementer` (the mode stays `pair`; D-054 (3) has the implementer take it once Adrian's answers stand
  in `## Decisions`, D-282) → `DONE` (draft `outcome.md` with its in-tree runs before the change); `compare --git` →
  "within its limits"; the main session's gate → exit 0, 4641/4641, tools 873/873 (1671 s and 27 s); `fails-before.mjs`
  → exit 0 (4 of 156 fail at `787bdcf9`); then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-6 met; four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `SECURITY.md` names A-061 without a link of its own (its anchor holds a T-18 old word); the A-029 link on the same line resolves | `outcome.md` → Open points (D-092): A-029's entry holds the same accepted risk |
| 2 | note · observed: `CONTRIBUTING.md` lists `src/integrations/` as "Herdr, Hunk and the GitHub module", leaving out `coordinator-refusals.ts` | `outcome.md` → Open points (D-092): incomplete, not false; no later ticket rewrites the file |
| 3 | note · observed: `fails-before.mjs` copies the changed helper `test/doc-links.ts` with its test, so the linked-image case passes there; the implementer's in-tree run is its proof | no action: `outcome.md` → Fails before says so (D-276 (4)) |
| 4 | note · observed: `package.json` names the GitHub owner account in `homepage`, `repository` and `bugs`, as item 4 requires; no seat detail | no action: D-282 (4), item 4 |

Closed in round 1: PASS, and no finding needs a fix in this ticket (D-053 (2), D-092).
