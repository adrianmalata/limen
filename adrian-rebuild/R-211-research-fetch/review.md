<!-- PL: Recenzja R-211 (usługa skanera konta research pobiera cytowane źródła zebranego przebiegu badacza do folderu
`sources/`, który tworzy po końcu silnika). Runda 1 (11.12, dzień): PASS, kryteria AC-1–AC-7 spełnione, siedem uwag
bez blokady; dwie (podział testów łączących mechanizmy, test trybu 0700 folderu klonów) idą do rundy poprawek 2
(Decyzja 9), jedna do notatki R-202, cztery bez zmian z powodem. Runda 2: PASS, dwie uwagi o sile testów do otwartych
punktów. Stan: zamknięta w rundzie 2. -->

# Review of R-211

## Round 1 (2026-12-11, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (4057/4057, tools
  869/869); `fails-before.mjs` → exit 0: 13 of 111 tests of the 7 new and changed files fail at HEAD. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; seven notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a cited source with user info that `URL.parse` refuses keeps its text, the password included, in `checkCitation`'s reason; it gets no key and is never fetched (`src/research/sources.ts`, the URL branch) | to R-202's note in `## Tickets` (D-092): R-202 is the ticket whose wake carries `checkCitation`'s reasons and already caps or leaves out the source there (the note of R-077 and R-202); the text is the model's own report, and nothing is sent anywhere |
| 2 | note · observed: AC-7's "at the next scan run" holds only while no other question takes the scan run's one fetch slot; the index still comes before any later hand-off (`seat/research-account.ts:506`) | no change: the guarantee AC-7 exists for, no hand-off before the index, holds; one fetch a scan run is Decision 3's bound, and `outcome.md` words it so |
| 3 | note · observed: five tests check two mechanisms each (T-29 (3)): coverage and de-duplication; a repository's folder and a refused path; a body's cap by its stream and by its declared length; a clone past its time and the repository's next file; a sources folder made once and `keepSource`'s `EEXIST` (`test/research/fetch.test.ts`, `test/research/runs.test.ts`) | to fix in round 2 (Decision 9 (1)) |
| 4 | note · observed: "a scan fetches nothing for a collected failed run: it writes no index" passes at HEAD | no change: it guards the new trigger against a `failed` run and checks no new mechanism of its own (T-28 (4) asks a mechanism's test to fail first) |
| 5 | note · observed: Deviation 2 (`atomicWrite` with `exclusive`) gives the guarantee of `O_EXCL|O_NOFOLLOW`: a temporary file opened `wx`, then `link`ed, which fails on any entry, a dangling link included (`src/atomic-write.ts:107-109`) | no change: confirms the deviation |
| 6 | note · guessed: `runGit` kills git's process group only while the leader runs, so a child that kept stdout open after the leader's exit would hold the key past its time until the unit's bound (`src/research/fetch.ts:359`) | no change: git waits for its children, and the unit's bound (Change 4) ends such a run; a guess with no reproduction (T-08) |
| 7 | note · observed: no test asserts the clones folder's mode 0700, and the research install does not probe git (`src/research/fetch.ts:294`) | the mode's test to fix in round 2 (Decision 9 (2)); the probe stays in `outcome.md` → Open points: git is a declared requirement of the seat (`## System requirements`), and a missing git shows as failed keys with their reason |

## Round 2 (2026-12-11, by day)

- Fixes: Decision 9 (1) and (2) by a fresh `rebuild-implementer`, tests only; `compare --git` → "within its limits".
  The gate → exit 0 (4063/4063, tools 869/869); `fails-before.mjs` → exit 0 (13 of 111 tests of the 7 changed files
  fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; two notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: "a clone that passes its key's time fails the key, and its git is ended" passes, only slower, with the process group's kill removed, since the wrapped `sleep 30` ends by itself (`test/research/fetch.test.ts`) | `outcome.md` → Open points (D-092: the fix rounds are not spent, but the note asks a stronger assertion of a test whose mechanism, the key's time, it does check, as R-210's round 2 left its notes) |
| 2 | note · observed: the sources folder's 0755 assertions run under umask 0022, so they would pass with no mode given (`test/research/runs.test.ts`, `test/research/fetch.test.ts`) | `outcome.md` → Open points: the mode holds on the seat, whose scan's umask is 0022 (`docs/seat/README.md` → The scan) |
