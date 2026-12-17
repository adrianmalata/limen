<!-- PL: Recenzja R-257 (dekoder stdout wrappera jako funkcja, szew `finalizeJob` przed przejściem, poprawny
`progress.json` w fiksturach testu wake). Runda 1 (17.12, przebieg nocny D-279): PASS, pięć uwag bez znaleziska
blokującego; uwaga 4 poprawiona w `outcome.md`, pozostałe bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-257

## Round 1 (2026-12-17, the night run of D-279)

- Before: `rebuild-implementer` → `DONE` with four deviations and two open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4594/4594, tools 872/872. `fails-before.mjs` → exit 0 (2 of 105
  fail at `107de210`: the T-05 test and the decoder tests' file, which does not load). Then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: with deviation 3 no test covers the scope's readings on a `needs-decision` end; the remaining readings test checks a `failed` end, and the write does not depend on the end state | unchanged: as the reviewer shows, `finalizeJob` writes the readings in one expression for every end (`src/job/finalize.ts:205`), so a second test per end state would test the same line; the T-05 test keeps one reason to fail (T-29) |
| 2 | note · proven: `createStdoutDecoder` decodes the same events as HEAD's `setEncoding` path, the stream's end included | unchanged: a confirmation |
| 3 | note · proven: `beforeTransition` is set by no caller in `src/`, runs outside the lock, and the transition's re-read under the lock sees what it writes | unchanged: a confirmation |
| 4 | note · observed: `outcome.md` item 4's "no test of this ticket calls `until`" holds only for the tests the ticket writes or changes; other tests of the same files still call it | fixed by the main session in `outcome.md` → item 4 (protocol step 6: a PASS round whose fix touches only `outcome.md`) |
| 5 | note · observed: the research runner (`src/research/engine-run.ts`) still decodes with `setEncoding("utf8")`, untested on a cut letter; the decoder moves to `src/runtime/stream.ts` once a second module uses it (T-25 (2)) | unchanged here: `outcome.md` → Open point 1 keeps it, as no planned ticket rewrites the research runner's stream (D-092) |
