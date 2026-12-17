<!-- PL: Recenzja R-254 (konfiguracja Biome bez usuniętego pliku i nazwiska, parser front matter Picture podzielony na
nazwane kroki). Runda 1 (17.12, przebieg nocny D-279): pierwsza odpowiedź recenzenta odrzucona przez review-verdict
za formę (lista szczegółów pod AC-8), druga PASS z pięcioma uwagami bez znaleziska blokującego; żadna nie wymaga
zmiany. Stan: zamknięta w rundzie 1. -->

# Review of R-254

## Round 1 (2026-12-17, the night run of D-279)

- Before: `rebuild-implementer` → `DONE` with three deviations and four open points; `compare --git` → "within its
  limits"; deviation 1 settled as `ticket.md` → Decision 1. The main session's gate → exit 0, tests 4592/4592, tools
  872/872. `fails-before.mjs` → exit 0 (3 of 143 fail at `a1d69592`, the two ratchets and the names scan). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply 1: `rebuild-reviewer` (effort `high`, D-177), PASS; `compare` → "unchanged"; `review-verdict.mjs` → exit 1,
  rejected for its form only (an "AC-8 details" list inside `## Criteria`, 17 lines no criterion pattern reads). The
  review ran again with the form spelled out (protocol step 5; the first rejected reply).
- Reply 2: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-8 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: under T-29 (3) three characterization tests (`test/picture/frontmatter.test.ts:83`, `:104`, `:206`) bundle several inputs of one step in one `deepEqual`, so each can fail for more than one input | unchanged: each pins one step's output on one kind of input, as the reviewer says; a failure names the step and the `deepEqual` diff names the input; the tests are Change 1's characterization, which R-254 needs unchanged before and after the split, and splitting them now would change the tests the split was measured with |
| 2 | note · proven: deviation 3 (a repeated key's dropped line map is `emptyLineMap()`, not `{}`) cannot change the output | unchanged: a confirmation |
| 3 | note · proven: deviation 2 (`rootSources` and `NAMED_FILES` for `biome.jsonc`) reads the file as the scan reads the others; at HEAD it found `biome.jsonc:26: Adam` | unchanged: a confirmation |
| 4 | note · proven: the ratchet edits change only `CASTS.runtime` and `DEBT_SUPPRESSIONS` | unchanged: a confirmation |
| 5 | note · observed: the implementer's scratch file `node_modules/.rebuild-review/r254-explore.mjs` exists, untracked and ignored | unchanged: ignored and harmless, as `## State` records such files; `rm` is denied to the sessions |
