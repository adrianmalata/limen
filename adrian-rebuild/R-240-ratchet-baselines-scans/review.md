<!-- PL: Recenzja R-240 (liczniki naruszeń z równością do dzisiejszych liczb, skan handlerów kończących się bez
rzucenia błędu, skan `biome-ignore`, `appendFile` jako zapis). Runda 1 (15.12, dzień): PASS, AC-1–AC-6 spełnione,
cztery uwagi bez blokujących; uwagi 1 i 2 (miejsca handlerów w komunikacie licznika, dwa testy z dwoma mechanizmami)
idą do rundy 2 przez Decyzję 5, uwaga 3 do notatek R-235, uwaga 4 bez zmian, z powodem. Runda 2: PASS, oba znaleziska Decyzji 5 poprawione; liczbę
bramki w `outcome.md` poprawiła sesja główna. Stan: zamknięta w rundzie 2. -->

# Review of R-240

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `BLOCKED` on Decision 1 (`missingPath` as an absence check), settled by the main
  session as Decision 3 (a) from the helper's own doc and the R-082 inventory's E2, not asked; `compare --git` →
  "within its limits", a new `snapshot --git` after the change of `ticket.md`, the same implementer resumed → `DONE`;
  `compare --git` → "within its limits". No `fails-before.mjs` (AC-6: no mechanism of Limen changes); the mutation
  runs and the fixture tests written first stand in its place (`outcome.md`). The gate → exit 0 (4297/4297, tools
  872/872). Decision 4 settled the implementer's Deviation 2 before the review. Then `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met (the four count ratchets compare by equality at 58, 23, 35 and 6; `SWALLOWED` gone;
  the handler map holds 87 files and 325 handlers, equal to HEAD's counts; one mutation run per scan); four notes,
  none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the handler ratchet's failure names each file with its count, not the lines of its handlers, which `throwlessHandlers` already returns; D-269 (3) says the failure "lists the sites by file" | fix in round 2 (Decision 5): fifteen parts of R-082 read this failure, and D-269 (3)'s words ask for the sites |
| 2 | note · observed: the fixture test "the handler scan does not count …" also asserts the `bestEffort` exclusion, and the suppression ratchet's test asserts the unreasoned list and the debt list in one `deepEqual` | fix in round 2 (Decision 5, T-29 (3)): each becomes two tests, one mechanism each |
| 3 | note · observed: `enclosingFunction` gives the innermost named function, so a named helper inside `bestEffort` would count, narrower than Decision 1's words (Deviation 3) | to R-235's notes (D-092; T-01): R-235 writes `bestEffort` and its sink, and either keeps no named helper inside it or makes the exclusion read every enclosing function, with a fixture |
| 4 | note · observed: `(error as X).code === "ENOENT"` and `"ENOENT" === error.code` read as no absence check, so their handlers count | no change: Decision 1's "a form the scan cannot read counts" holds them, and `## Risk` says a part that finds a form the scan misreads changes the scan with its fixture |
| T-29, T-30 | answers: each new test fails for one mechanism but the two of note 2; the comments say why; the name and comment scans pass | — |

## Round 2 (2026-12-15, by day)

- Before: a fresh `rebuild-implementer` with the paths of `ticket.md` (Decision 5), `review.md`, `outcome.md` and
  round 1's diff → `DONE` (the message test failed before the change; one mutation run of the new message, and one per
  split suppression test, each naming only its own site); `compare --git` → "within its limits"; the gate → exit 0
  (4300/4300, tools 872/872). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met (103/103 in the file); both findings of Decision 5 fixed; two notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Decision 5 (1) fixed, the handler ratchet's failure gives the count, the baseline and each handler as `<path>:<line>` | — |
| 2 | note · proven: Decision 5 (2) fixed, two tests became four, each with one mechanism | — |
| 3 | note · observed: `outcome.md` → Fails before gives round 1's gate figure, 4297, where round 2's gate ran 4300 | fixed by the main session (D-053 (2): a finding of `outcome.md` alone): both rounds' figures stand there |
| 4 | note · observed: each of the two suppression tests reads the code files once, about 1.4 s each | no change: T-29 (3) asks for the split, and 1.4 s of a gate of about 25 minutes buys a failure that names one mechanism |
| T-29, T-30 | answers: each new or split test fails for one reason; the comments say why | — |
