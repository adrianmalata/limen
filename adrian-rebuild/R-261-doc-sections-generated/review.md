<!-- PL: Recenzja R-261 (fakty będące stałymi kodu w sekcjach dokumentacji generowanych przez jeden moduł, z testem
nieaktualności i szerokości). Runda 1 (19.12): PASS, każde kryterium spełnione, pięć uwag bez blokującej; uwaga 1 trafia
do R-262, uwaga 4 do R-081, trzy pozostałe do otwartych punktów outcome.md. Stan: zamknięta w rundzie 1. -->

# Review of R-261

## Round 1 (2026-12-19, `limen-rebuild-130`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md` with its run of the new test before any change of
  `src/` and before the docs); `compare --git` → "within its limits"; the main session's gate → exit 0, 4633/4633,
  tools 873/873 (1578 s and 27 s); `fails-before.mjs` → exit 0 (3 of 21 fail at `34e4f823`, two of them whole files at
  load); then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-5 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: two hand enumerations stay beside their generated sections as prose "in detail" (the `failed` row of `### Job states` names every failure kind; the per-class list after `exit-codes` names codes the `refusals` section generates), and no staleness test covers them | R-262's `ticket.md` → `## Decisions` (D-092): that prose is R-262's (this ticket's Out of scope), which keeps only what the sections do not say |
| 2 | note · observed: `src/doc-sections.ts` imports `seat/`, which `package.json` → `files` does not ship, so a published package would hold a module whose imports do not resolve; only the tests and the rewrite file load it | `outcome.md` → Open points: no command loads the module, the seat's release is a full clone, and R-081 makes the package `"private": true` (D-282 (4), item 4) |
| 3 | note · observed: each per-section staleness test asserts `{current, stale}` together, so it also fails when the docs are merely out of date, which the equality test already covers (T-29) | `outcome.md` → Open points (D-092): no later ticket rewrites the test |
| 4 | note · observed: `wrappedView` cuts a form's meaning inside the fenced block of the `acceptance` section and inside the template's comment (`… a folder ends in /, no` / `glob`) | R-081's `ticket.md` → `## Decisions` (D-092): R-081 holds the template's sentences, and shorter meanings beside `ACCEPTANCE_FORMS` keep each line whole |
| 5 | note · observed: `withSection` throws `DOC_SECTION_MISSING` before it writes a file, so a rewrite run that stops partway has written the earlier files; the rewrite file's header says so | `outcome.md` → Open points: a developer tool; git shows every written file |

Closed in round 1: PASS, and no finding needs a fix of code or tests in this ticket (D-053 (2), D-092).
