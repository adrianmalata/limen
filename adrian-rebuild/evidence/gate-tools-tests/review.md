<!-- PL: Recenzja zmiany bramki `gate.mjs` według D-213 (testy narzędzi przebudowy po `npm run check`). Runda 1
(4.12): PASS z dziewięcioma uwagami; sześć poprawionych przez sesję główną jako F1–F6 (podział testu, brakujące
przypadki pustego folderu i `NODE_TEST_CONTEXT`, limity czasu biegu narzędzi, streszczenie PL), trzy bez zmian
z powodem w punktach otwartych outcome.md. Runda 2: PASS; poprawki F7 (bez `--test-force-exit`, który raz obciął bieg
do 69 z 98 testów) i F8 (`gate-time.mjs` liczy testy produktu i narzędzi osobno). Runda 3, ostatnia: PASS, F10
(streszczenie i komunikat testu). Stan: recenzja zamknięta. -->

# Review of the gate's run of the tools' tests (D-213)

## Round 1 (2026-12-04, by day, `limen-rebuild-76`)

- Before: the main session wrote the tests first; at `32beef1`'s `gate.mjs` 5 of 19 tests failed, the five new ones
  (`ticket.md` → Decision 2 names a sixth cause they found, `NODE_TEST_CONTEXT`); after the change 19/19, Biome on
  `adrian-rebuild/tools` and `check.mjs` 0 errors; `review-guard.mjs snapshot --git`.
- Reply: `rebuild-reviewer` with `ticket.md`, the working-tree diff against `32beef1` and `taste.md`;
  `review-guard.mjs compare --git` → "within its limits". Verdict **PASS**: AC-1–AC-4 met (AC-3 from the code and the
  tests; the main session's full gate: 2699/2699 and 684/684, exit 0); nine notes; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: T-29 (3), the test of the check's code and the run after a failed check holds two mechanisms, and the first held at HEAD already | fixed as F1: two tests, the code's one marked as a guard |
| 2 | note · observed: the test of a failing tools test also asserts the gate's line, which the order test covers | fixed as F2: that assertion goes |
| 3 | note · observed: no test of a folder that exists with no `test-*.mjs` | fixed as F3: a test with only `notes.md` there, which also asserts no "cannot list" line |
| 4 | note · observed: `NODE_TEST_CONTEXT`'s removal is tested only because `test-gate.mjs` runs under `node --test` | fixed as F4: a test sets the variable in the gate's environment |
| 5 | note · observed: `gate.mjs`'s `PL:` summary names neither the variable nor both runs in the `--out` file | fixed as F5 |
| 6 | note · observed: the tools' run has no `--test-timeout` or `--test-force-exit`, which the product check and `fails-before.mjs` use, so a hanging test holds the gate unnamed | fixed as F6: the product check's two bounds |
| 7 | note · observed: T-25, the removal of `NODE_TEST_CONTEXT` lives in `gate.mjs` and `fails-before.mjs` | no change: `fails-before.mjs` is out of scope (`ticket.md`); `outcome.md` → Open point 1 |
| 8 | note · observed: `fails-before.mjs` takes only `*.test.*` files, so it cannot show these tests fail before | no change: the run before is in `outcome.md` → `## Fails before` |
| 9 | note · observed: `test-pre-push.sh` is a tools test the `test-*.mjs` pattern leaves out | no change: D-213 names the pattern; `outcome.md` → Open point 2 |

## Round 2 (2026-12-04, by day, `limen-rebuild-76`)

- Before: F1–F6 made; AC-1 (22/22), AC-2 (Biome, `check.mjs` 0 errors); a new `review-guard.mjs snapshot --git`.
- Reply: `rebuild-reviewer`; `review-guard.mjs compare --git` → "within its limits". Verdict **PASS**: AC-1–AC-4 met;
  seven notes; T-29 and T-30 answered. The main session's second full gate (`gate-tools-2.gate`): 2699/2699, then the
  tools' 671/671 where a direct run counts 687, exit 0, which F6 caused (F7).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: F1–F6 do what round 1's table says | no change |
| 2 | note · proven: `gate-time.mjs` keeps the last count lines, so after this change M-10 would record the tools' counts as the gate's tests | fixed as F8: `gate-time.mjs` reads the product's counts before the tools line and the tools' after it (`- Tool tests:`), the line one constant `TOOLS_LINE` of `gate-env.mjs` that both import, with a test |
| 3 | note · observed: the three tests F1, F3 and F4 added have no recorded run before the change | fixed in `outcome.md` → `## Fails before` |
| 4 | note · proven: F3 passes a file that is not ignored through `existing`, whose comment says ignored files | fixed as F9: the comment says files in place before the run |
| 5 | note · observed: two tests pass no message to `assert` | fixed as F9: each passes the gate's stderr or the file's text |
| 6 | note · observed: answer 7 (T-25) holds | no change |
| 7 | note · observed: answer 9 (`test-pre-push.sh`) holds | no change |
| F7 | the main session's own finding from the second gate: with `--test-force-exit` (F6), `test-decision-guard.mjs` reported 69 of its 98 tests in one of four runs, every one passing, exit 0; without the flag 98 in each of five runs | fixed: the tools' run keeps the test timeout and drops `--test-force-exit`, with the reason in a comment; the product check's own use of the flag is `outcome.md` → Open point 3 |

## Round 3 (2026-12-04, by day, `limen-rebuild-76`; the last, D-092)

- Before: F7–F9 made; AC-1 (27/27 of `test-gate.mjs` and `test-gate-time.mjs`), AC-2 (Biome, `check.mjs` 0 errors);
  a new `review-guard.mjs snapshot --git`.
- Reply: `rebuild-reviewer`; `review-guard.mjs compare --git` → "within its limits". Verdict **PASS**: AC-1–AC-4 met;
  six notes; T-29 and T-30 answered. The main session's third full gate (`gate-tools-3.gate`): 2699/2699, then the
  tools' 688/688 (a direct run's 687 and the new test of `gate-time.mjs`), exit 0.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: without `--test-force-exit`, `--test-timeout` still bounds and names a file whose process stays open | no change |
| 2 | note · proven: `TOOLS_LINE` has no other reader; `fails-before.mjs`'s imports are unchanged | no change |
| 3 | note · observed: a session that copies "the gate's counts" from the `--out` file into `changes.md` or `outcome.md` must take the block before `TOOLS_LINE`, which nothing says | no change: `outcome.md` → Open point 4 |
| 4 | note · guessed: `gate-time.mjs` merges the gate's stdout and stderr in arrival order, so the split rests on npm's exit coming before the line | no change: `outcome.md` → Open point 5 |
| 5 | note · proven: `test-gate-time.mjs`'s `PL:` summary does not name the new test | fixed as F10 (a summary is updated with its file's content, the rebuild prompt) |
| 6 | note · proven: one D-213 test still passes no message to `assert` | fixed as F10 |

F10 changed a comment and a test's message after the third gate; `node --test adrian-rebuild/tools/test-gate.mjs
adrian-rebuild/tools/test-gate-time.mjs`, Biome and `check.mjs` ran again after it (`outcome.md` → `## Proof`).
