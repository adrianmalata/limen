<!-- PL: Recenzje zmiany narzędzi według D-220 (2) i (3) przez rebuild-reviewer (effort high, D-177). Runda 1: PASS,
wszystkie kryteria spełnione, sześć uwag; cztery poprawione przez sesję główną (podział testów według T-29, „nic do
przeniesienia” jako kod 0 według T-02, jawny błąd git przy odczycie dziennika z HEAD, podział akapitów poza blokami
kodu), jedna to brakujący outcome.md, jedna bez zmian. Runda 2: PASS, pięć uwag; poprawione porównanie
dziennika z HEAD i dodany test odmowy CLI, reguła uprawnień jako tekst dla Adriana. Runda 3: PASS, trzy uwagi;
dwie jako otwarte punkty outcome.md, jedna poprawiona w tekście. Stan: zamknięta po rundzie 3. -->

# Review: `## State` keeps the newest entry; the implementer reads a generated digest

## Round 1 (2026-12-04, `rebuild-reviewer`, effort `high`)

Guard: `node adrian-rebuild/tools/review-guard.mjs compare node_modules/.rebuild-review/state-log.before` →
"review-guard: unchanged", exit 0. Verdict check: `node adrian-rebuild/tools/review-verdict.mjs
node_modules/.rebuild-review/state-log.reply adrian-rebuild/evidence/state-log-and-taste-digest/ticket.md` →
"consistent", exit 0.

Verdict: `PASS`.

| Criterion | Answer |
|---|---|
| AC-1 | met: the three test files, 43 of 43 |
| AC-2 | met: on `HEAD`'s tools the two new modules are missing (`ERR_MODULE_NOT_FOUND`) and `log-previous` exits 2 |
| AC-3 | met: `check.mjs` → 0 errors, "taste digest: current", "state log: 32 references" |
| AC-4 | met: every tools' test, 708 of 708; `git status --porcelain` the same before and after |
| AC-5 | met: Biome on `adrian-rebuild`, exit 0 |
| AC-6 | met: 251 paragraphs of `HEAD`'s `## State`, all in the log in order, 0 missing; `HEAD`'s last `Next` kept |

| # | Finding | Handling |
|---|---|---|
| 1 | note · observed: `outcome.md` is not in the diff yet | written with this round |
| 2 | note · observed: T-29, five tests check two or three mechanisms (`test-state-log.mjs` :76, :81, :88; `test-taste-digest.mjs` :80; `test-handover.mjs` :514) | fixed: split, one mechanism a test (`ticket.md` → Decision 4 (a)) |
| 3 | note · observed: T-02 makes "nothing to do" exit 0, `log-previous` exits 1 when nothing moves (as the spec said) | fixed: exit 0 with no write, as `close-previous`'s "nothing to close"; the spec amended (Decision 4 (b)) |
| 4 | note · observed: a failure of `git show HEAD:state-log.md` reads as "HEAD has no log" and skips the append-only check | fixed: `headText` asks `git ls-tree` first, and a git failure is an error (Decision 4 (c)) |
| 5 | note · guessed: the paragraph split ignores code fences, so a fenced block with blank lines would be split and its blank-line runs shortened | fixed: split outside fences only, with a test that fails on round 1's code (Decision 4 (d)) |
| 6 | note · observed: seat paths already in `HEAD`'s `plan.md` now sit in `state-log.md`; the move adds no exposure | no change: the text was tracked and public before |

Found by the main session in the same round (Decision 4 (e)): `review-guard.mjs` reserved `plan.md` and `taste.md` but
not `state-log.md` or `taste-digest.md`, so the moved text lost the guard's protection against an implementer; both
join the reserved paths, with a test each that fails on `HEAD`'s guard (actual 0, expected 1).

## Round 2 (2026-12-04, `rebuild-reviewer`, effort `high`, on the fixes of round 1)

Guard: `node adrian-rebuild/tools/review-guard.mjs compare node_modules/.rebuild-review/state-log-2.before` →
"review-guard: unchanged", exit 0. Verdict check: `node adrian-rebuild/tools/review-verdict.mjs
node_modules/.rebuild-review/state-log-2.reply adrian-rebuild/evidence/state-log-and-taste-digest/ticket.md` →
"consistent", exit 0.

Verdict: `PASS`.

| Criterion | Answer |
|---|---|
| AC-1 | met: the four test files, 78 of 78 |
| AC-2 | met: on `HEAD`'s tools the new modules are missing, the three `log-previous` tests fail on exit 2, the two guard tests on 0 instead of 1 |
| AC-3 | met: `check.mjs` → 0 errors |
| AC-4 | met: every tools' test, 720 of 720; the tree the same before and after |
| AC-5 | met: Biome, exit 0 |
| AC-6 | met: 251 of 251 paragraphs in the log in order, as one contiguous block, none duplicated (254 with the log's comment, heading and intro) |

| # | Finding | Handling |
|---|---|---|
| 1 | note · observed: `outcome.md` still missing | written with this round |
| 2 | note · proven: `checkLog` compares against `HEAD`'s text without its last newline, so text added to the last line passes | fixed: the whole text is compared; a test that failed before the fix (`ticket.md` → Decision 5 (a)) |
| 3 | note · observed: no test of `log-previous`'s refusal at the CLI (exit 1, not 4) | fixed: a test (no `Next` → exit 1, the plan unchanged); it passes on this code and fails on `HEAD`'s, which has no subcommand |
| 4 | note · observed: no allow-list rule for `taste-digest.mjs`, which `check.mjs` names when the digest is stale | a text for Adrian to paste (`outcome.md`); the settings file is his |
| 5 | note · observed: a section with no pointer and only `Next` gets the pointer and prints "moved 0 paragraphs" | no change: one insertion of the pointer, nothing lost (Decision 5 (d)) |

The rounds of fixes are spent (two); the fixes of round 2 are code and a test, so a third review runs on them.

## Round 3 (2026-12-04, `rebuild-reviewer`, effort `high`, on the fixes of round 2)

Guard: `node adrian-rebuild/tools/review-guard.mjs compare node_modules/.rebuild-review/state-log-3.before` →
"review-guard: unchanged", exit 0. Verdict check: `node adrian-rebuild/tools/review-verdict.mjs
node_modules/.rebuild-review/state-log-3.reply adrian-rebuild/evidence/state-log-and-taste-digest/ticket.md` →
"consistent", exit 0.

Verdict: `PASS`.

| Criterion | Answer |
|---|---|
| AC-1 | met: the four test files, 80 of 80 |
| AC-2 | met, from `HEAD`'s code and `outcome.md` (the reviewer's `git archive` was denied by the permissions): the new modules are not at `HEAD`, and `HEAD`'s `main` exits 2 on `log-previous` |
| AC-3 | met: `check.mjs` → 0 errors |
| AC-4 | met: every tools' test, 722 of 722; the tree the same before and after |
| AC-5 | met: Biome, exit 0 |
| AC-6 | met: 251 paragraphs in order and byte for byte as one block of the log; `HEAD`'s last `Next` kept |

| # | Finding | Handling |
|---|---|---|
| 1 | note · observed: `ENTRY` misses entry forms the log used before ("`limen-rebuild-N`, after the night (", "Day session of …"), so an entry in such a form would not count as a second one | open point in `outcome.md` (the rounds are spent, D-092); the pointer prescribes the counted form |
| 2 | note · observed: the CLI refusal test asserts the plan unchanged but not the log still absent (T-38 (4)) | open point in `outcome.md`; the code throws before any write |
| 3 | note · observed: one run of two blank lines between paragraphs became one, so "byte for byte" holds for the paragraphs, not the raw section | fixed in the wording of `outcome.md` and the plan's entry |
