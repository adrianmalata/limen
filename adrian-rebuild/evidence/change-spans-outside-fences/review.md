<!-- PL: Recenzja zmiany narzędzi D-264 (spany `## Change` czytane poza blokami kodu). Runda 1 (12.12): PASS, AC-1–AC-4
spełnione, siedem uwag bez blokady; jedna udowodniona luka (linia zaczynająca się spanem inline z trzema backtickami
otwierała blok) poprawiona z testem, dwie uwagi o komentarzach i jedna o ryzyku poprawione, trzy bez zmian. Runda 2
po poprawce kodu: PASS, AC-1–AC-4 spełnione, sześć uwag bez blokady; opis zmiany w ticket.md poprawiony, outcome.md
napisany, luka niezamkniętego bloku kodu w otwartych punktach outcome.md (D-092). Stan: zamknięta w rundzie 2. -->

# Review of the tools change of D-264

## Round 1 (2026-12-12, by day)

- Before: the main session wrote the change and its two tests, which failed before it (`ℹ fail 1` in each file, the
  new test); `node --test` of both files → 70/70, `check.mjs` → 0 errors, Biome → exit 0; then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-4 met; seven notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: both new tests fail before the change, each for its one mechanism (run on HEAD's tools in the scratchpad) | no change: it confirms the tests; `outcome.md` → Fails before records it |
| 2 | note · proven: R-078's `ticket.md` at `6844313e` gives its one-span `git rm` through `withoutFences` | no change: it confirms D-264's case |
| 3 | note · proven: a line that starts with an inline span of three backticks opens a fence, so the scan drops what follows (fails open in `changeFormErrors`) | fixed: a backtick fence opens only on a line with no other backtick, as CommonMark's info string holds none; test "D-264: a line that starts with an inline span of three backticks opens no fence" failed before the fix (26 pass, 1 fail) |
| 4 | note · observed: `namedFileErrors` (D-105) reads through `withoutFences` too, which `## Risk` did not name | fixed: `## Risk` names it |
| 5 | note · observed: `section()` and `withoutFences` read fences in two ways | no change: `## Out of scope`; an indented fence's `## ` lines start with blanks, so neither `section()` nor `changePaths`' split takes them for a heading, and no `ready` ticket has an unindented fence holding a `## ` line in `## Change` (AC-3) |
| 6 | note · observed: an edited `PL:` line of `test-ticket-rules.mjs` was 160 columns | fixed: rewrapped to 120 |
| 7 | note · observed: the new test's comment names a SHA outside the `// regression: <sha>` form | fixed: `// regression: 6844313e (R-078's ticket.md): …` |

## Round 2 (2026-12-12, by day)

- Before: the fix of round 1's note 3 with its test, which failed before the fix (26 pass, 1 fail); the comments and
  `## Risk` fixed; `node --test` of both files → 71/71, `check.mjs` → 0 errors, Biome → exit 0; then `snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-4 met; six notes, none blocking; T-22, T-25, T-29 and T-30 answered. A PASS whose fixes touch only
  the folder's own texts closes here (D-053 (2)); a note that needs code goes to the open points (D-092).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `test-review-guard.mjs` fails at HEAD at its import of `withoutFences`; with a stub export only the `changePaths` test fails, on its mechanism | no change: it confirms the test; `outcome.md` → Fails before names both readings |
| 2 | note · proven: an unclosed fence drops the rest of `## Change`, so a later `git rm` span goes unchecked (fails open) | no change here (round 2, D-092): `outcome.md` → Open points; an unclosed fence is a malformed ticket, and the guard itself fails closed on it |
| 3 | note · observed: `## Change` 1 and 3 of `ticket.md` did not give round 1's opening rule or its third test | fixed in `ticket.md` |
| 4 | note · observed: no `outcome.md` in the folder | fixed: `outcome.md` written |
| 5 | note · proven: D-264's case is caught through `withoutFences` | no change: it confirms the change |
| 6 | note · proven: tilde fences, longer and shorter marks, an inner ```js, CRLF and inline spans read right | no change: it confirms the reading |
