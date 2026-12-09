<!-- PL: Recenzja R-195 (raport `limen migrate` nazywa to, co zmienia albo czego nie może zmienić, po jednej linii
na krok, a resztę liczy). Runda 1 (9.12): PASS, AC-1–AC-5 spełnione, dwie uwagi do `docs/jobs.md`, które poprawiła
sesja główna (D-053 (2)); ten sam błąd w komentarzu `src/job/migration.ts` trafia do punktów otwartych dla R-086.
Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-195

## Round 1 (2026-12-09, `limen-rebuild-100`)

- Before: `rebuild-implementer` (by its name) → `DONE`; `compare --git` → "within its limits"; the gate → exit 0
  (3658/3658, tools 800/800); `fails-before.mjs` → exit 0 (8 of 76 fail at HEAD); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met; two notes, none blocking; T-29,
  T-30, T-01 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/jobs.md:79` and `markerLines`' doc comment say `limen status` lists a finished job left without a marker; plain `status` prints no job rows, `status --all` does | fixed by the main session in `docs/jobs.md` and the ticket's Risk (D-053 (2)): `limen status --all`; the same words in the doc comment of `markerLines` (`src/job/migration.ts`) are a code file's, whose fix gets a round, so they go to `outcome.md` → Open points for R-086, which makes comments resolve |
| 2 | note · observed: `docs/jobs.md:79` gives the `markers:` line only in its `written` form and does not say the ending comes only when a job is left without a marker | fixed by the main session in `docs/jobs.md` (D-053 (2)): `(would be written in a dry run)` and "when it counts at least one"; `node --test test/references.test.ts` → exit 0 |
