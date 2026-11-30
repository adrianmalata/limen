<!-- PL: Recenzja ticketu R-117 (przełącznik przepisujący pliki referencyjne wiadomości kontekstu). Runda 1 (30.11,
dzień, recenzent na effort high jako drugi z pięciu ticketów pomiaru D-161 (c)): FAIL, bo `outcome.md` nie miał
przebiegu `fails-before.mjs` sesji głównej (AC-6); sesja główna go wkleiła, ze skróconą ścieżką domową (uwaga 2), a
uwagę o kolejności testów w poleceniu przepisującym odrzuciła z powodem. Rundy 2 i 3: PASS; uwaga o `git status` dla
nowego pliku poprawiona, a za długa linia komentarza trafia do otwartego punktu 3 w `outcome.md` (D-092). Stan:
recenzja zamknięta po trzech rundach. -->

# R-117 review

## Round 1 (2026-11-30, by day)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-117.gate` → exit 0, 1637/1637 (366.4 s), then `fails-before.mjs --out
  node_modules/.rebuild-review/R-117.fails test/references.test.ts` → exit 0 (the new test fails at `HEAD` without its
  module), and amended AC-6 to that form (`ticket.md` → Decision 2), but did not yet put the run into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), the second of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-117.diff` and `taste.md`: 11 tool calls, 88 s, 46,846 tokens by the harness's count;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **FAIL**. AC-1–AC-5 and AC-7–AC-9 met; AC-6 not met (the run is not in `outcome.md`); one blocking finding,
  two notes. Taste questions: T-29, each of the four new tests fails for one reason, and a copy of the entry without its
  `rewriteReferences();` line fails only the two switch-on tests; T-30, the comments give the reasons (why the gate can
  never rewrite, why `NODE_TEST_CONTEXT` is dropped); T-25, `test/references.ts` is the one comparison of a reference,
  and the three copies of the write-or-compare code are gone.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: AC-6's run is missing from `outcome.md` → `## Fails before`, which holds only the placeholder | fixed by the main session: the run from `R-117.fails` and the gate's result are in `## Fails before`; the outcome's Open point 1 and its Polish summary name Decision 2 |
| 2 | note · proven: `R-117.fails` holds this machine's home path; pasted into a tracked file it must be shortened | fixed with finding 1: the pasted lines read `/home/…` |
| 3 | note · observed: the rewrite entry relies on `node:test` running the top-level tests of its two imported files in import order, so the role references are rewritten before the continuation tests read them; no test pins it | rejected: the order is `node:test`'s documented behaviour for one file's top-level tests, the entry's comment states it, and a break would show in the `git diff` that the entry's header requires before a commit (AC-5); a test that pins Node's scheduler would test Node, not Limen; T-17, `Revisit when:` one run of `node --test test/rewrite-references.ts` with no text change leaves a `git diff` in `test/runtime/context-message` |

Findings 1 and 2 touch only `outcome.md`, but the verdict is `FAIL`, so a second round runs on the new diff (`## Agents`
→ protocol step 6; D-053 (2) closes only a `PASS` round).

## Round 2 (2026-11-30, by day)

- Before: the main session's fixes of round 1 in `outcome.md` and `review.md`; nothing else changed.
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), ticket 2 of 5, round 2): 11 tool calls, 111 s, 44,123 tokens
  by the harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent",
  exit 0. The reviewer ran AC-1–AC-3 itself (exit 0 each).
- Verdict: **PASS**. AC-1–AC-9 met; two notes, no blocking finding. Taste questions: T-29, T-30 and T-25 answered as
  in round 1, with line references.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the entry's header and the `CONTRIBUTING.md` sentence send the reader to `git diff`, which does not list a reference the switch creates for the first time (untracked) | fixed by the main session: both texts name `git status` for a new file beside `git diff`; the change is a comment of a test file, so it gets a round (D-053 (2)) |
| 2 | note · observed: the diff also holds `plan.md` (R-117 `active`) and `review.md` | rejected: the main session's bookkeeping of protocol steps 2 and 6, which every ticket's commit carries |

## Round 3 (2026-11-30, by day)

- Before: the main session's fix of round 2's note 1 in the header of `test/rewrite-references.ts` and in
  `CONTRIBUTING.md` (`npx biome check --error-on-warnings` on both → exit 0).
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), ticket 2 of 5, round 3): 12 tool calls, 114 s, 40,677 tokens
  by the harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent",
  exit 0. The reviewer ran AC-1–AC-3 and `check.mjs` itself (exit 0 each).
- Verdict: **PASS**. AC-1–AC-9 met; two notes, no blocking finding. Taste questions T-29, T-30 and T-25 answered as
  before.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the gate ran before round 2's comment fix | settled: the main session runs the gate again on the final tree before the commit (`outcome.md` → `## Fails before`) |
| 2 | note · proven: line 5 of the entry's header runs to 154 characters, the round-2 fix having joined two lines; Biome does not wrap comments | no change in this ticket: the two rounds of fixes are spent, so a note that needs a test file changed goes to `outcome.md` → Open point 3 (D-092) |

Measurement (D-161 (c), ticket 2 of 5): 3 rounds, 1 `FAIL` verdict, 1 blocking finding (the main session's missing
paste of AC-6's run, not a defect of the change), 6 notes; the reviewer's runs: 34 tool calls, 313 s, 131,646 tokens
in all. No defect found later in a part a review passed (so far).
