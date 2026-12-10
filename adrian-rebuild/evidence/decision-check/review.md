<!-- PL: Recenzja zmiany hooka tools/decision-guard.mjs według D-250 (4): żadne pytanie o decyzję poza formą hooka
i żadne przed niezależnym sprawdzeniem arkusza. Runda 1 (10.12 rano, recenzent na effort high, D-177): PASS, AC-1–AC-4
spełnione, cztery uwagi bez blokujących; dwie stają się poprawkami F1–F2 (sprawdzenie musi wymieniać w poleceniu
numery pytań, które obejmuje; odmowa pushu bez numeru wskazuje procedurę), dwie odrzucone z powodem. Runda 2: FAIL, jedno
blokujące (blokada pytania bez nagłówka nie podaje procedury sprawdzenia) do poprawki jako F3 w drugiej i ostatniej rundzie
poprawek. Runda 3: PASS, trzy uwagi bez blokujących (dwie w otwartych punktach wyniku, jedna przyjęta). Stan:
zamknięta w rundzie 3. -->

# Decision check review

## Round 1 (2026-12-10, by day)

Inputs: `adrian-rebuild/evidence/decision-check/ticket.md`, `node_modules/.rebuild-review/decision-check.diff`
(the working tree against `5bb439b5`), `adrian-rebuild/taste.md`. Before the review: `compare --git` → "within its
limits"; `node --test adrian-rebuild/tools/test-decision-guard.mjs` → 125/125; the same test file against a copy of
`HEAD`'s guard → 101 pass, 24 fail (`fails-before.mjs` reads only `test/`); `check.mjs` → exit 0; Biome on both files
→ exit 0. After: `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent".

Verdict **PASS**: AC-1–AC-4 met.

| # | Finding | Decision |
|---|---|---|
| 1 | note · observed: a question asked only by a message starts no window, and a sheet is read when the hook runs, so a new heading added to an older checked sheet covers a new id with no new check | fix as F1 (`ticket.md` → Decision 5): a check counts for an id only when its prompt names that id; a sheet changed to hold a new question then needs a check that names it |
| 2 | note · observed: the refusal of a push about a decision without an id names what is missing but not the procedure of Change 3 | fix as F2 (Decision 6): the refusal adds the procedure, so the next push is not refused for the missing check |
| 3 | note · guessed: a fork is detected only as `subagent_type === "fork"`; a fork recorded another way would count | rejected: the Agent tool's own schema names a fork exactly as `subagent_type: "fork"`, and a call that omits it starts a fresh general-purpose agent, which is an independent reader; the live shape stays `outcome.md`'s open point |
| 4 | note · observed: a question written wholly inside a blockquote has no heading and no option lines, so it passes unchecked; `HEAD` did not see one either | rejected for this change: a status message that quotes a past question in a blockquote would then need a marker, a false positive on a form the sessions use to quote, against a form no session uses to ask; kept as an open point of `outcome.md` |

## Round 2 (2026-12-10, by day)

Inputs as in round 1, the diff rewritten after the fix round of F1 and F2. Before the review: `compare --git` →
"within its limits"; `node --test adrian-rebuild/tools/test-decision-guard.mjs` → 127/127; against `HEAD`'s guard →
101 pass, 26 fail; `check.mjs` → exit 0; Biome on both files → exit 0. After: `review-guard.mjs compare` →
"unchanged"; `review-verdict.mjs` → "consistent".

Verdict **FAIL**: AC-1–AC-3 met; AC-4 not met (finding 1).

| # | Finding | Decision |
|---|---|---|
| 1 | blocking · proven: a `Stop` block for a decision question with no question heading (a recommendation beside option lines, or a marker segment without `Q-NNN`) names the form and the heading but not the procedure of Change 3, so the one correction a turn allows cannot include the check and the corrected question reaches Adrian with only the warning; the case of D-250 (3) itself | fix as F3 (`ticket.md` → Decision 7), the second and last fix round |
| 2 | note · observed: Deviation 7, an id inside the sheet's path does not count as named, fits Decision 5's words, and the block says why | accepted |
| 3 | note · observed: Decision 5's implementation is sound beyond its tests (sheet paths stripped before ids are matched; coverage per check) | accepted; no change |

## Round 3 (2026-12-10, by day)

Inputs as before, the diff rewritten after the fix round of F3. Before the review: `compare --git` → "within its
limits"; `node --test adrian-rebuild/tools/test-decision-guard.mjs` → 129/129; against `HEAD`'s guard → 102 pass,
27 fail; `check.mjs` → exit 0; Biome on both files → exit 0. After: `review-guard.mjs compare` → "unchanged";
`review-verdict.mjs` → "consistent".

Verdict **PASS**: AC-1–AC-4 met.

| # | Finding | Decision |
|---|---|---|
| 1 | note · observed: text after the last marker with both a question heading and an unheaded recommendation beside two option lines is not counted as a question without an id, so with the heading's id checked the block leaves the procedure out; contrived | the fix rounds are spent and the note needs code: `outcome.md` → Open point 10 (D-092) |
| 2 | note · observed: Deviation 9 reads "verified" as written, and fits Decision 7 and Change 2 | accepted |
| 3 | note · observed: a broken line wrap in the header's Polish summary; cosmetic | `outcome.md` → Open point 11, for the next change of the tool |
