<!-- PL: Recenzja R-074 (po odpowiedzi właściciela `decide --answers` otwiera i commituje ticket "Record decision
Q-NNN in docs/"; dwie uwagi recenzji R-180). Runda 1 (noc 7/8.12): PASS, AC-1–AC-7 spełnione, siedem uwag, żadna
blokująca; exit 1 po zapisie przyjęty jako krok po rekordzie (jak znaczniki `ticket done`, Decyzja (5)), reszta
przyjęta albo w otwartych punktach. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-074

## Round 1 (2026-12-08, the night run)

- Before: `rebuild-implementer` made the change (`DONE`, five deviations, four open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3438/3438, tools 800/800); `fails-before.mjs` → exit 0 (54
  tests, 8 fail at HEAD, each for the expected reason); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met; seven notes, none blocking; T-05,
  T-29, T-30 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `decide` can end with exit 1 (a refusal of `ticket commit`) after the entry and the answer are written, which T-38 (1) does not allow, and those codes are not in `decide`'s `refuses` | accepted as built, `ticket.md` → Decisions (5): the ticket is a step after the record with a `next` that continues it (T-38 (3)), and its refusal names a condition the coordinator mends, where `stepFailure` would give an internal exit 5 that names none; T-38 (1) governs validate, which refuses before any write as before; the codes are `ticket commit`'s, declared there |
| 2 | note · proven: the 500-word rule counts the words in the Outcome's code spans, and a long question with a long decision would fail the commit after the record, with a `next` that keeps refusing until the ticket is edited | accepted: the coordinator edits the uncommitted ticket in `planned/` and runs its `next`; `outcome.md` → Open points |
| 3 | note · observed: for CHECKOUT_BEHIND the commit is made, yet `notOpened` says "not committed" and names `limen ticket commit FNNN`, against that error's own message | to `outcome.md` → Open points (D-092: no later ticket rewrites `notOpened`): a rare git catch-up refusal; its fix keeps that error's message and `next` |
| 4 | note · guessed: a cut-run entry revoked between validate and apply lets apply write a new entry that supersedes a target no longer active, unchecked | to `outcome.md` → Open points: a revoke inside one command's run of the same question, by another coordinator command, which the coordinator runs one at a time |
| 5 | note · observed: the `STATE_CHANGED` race test calls `apply` and not `decideOwner`, so its "no ticket" holds by construction | accepted: the ticket step runs only after `runOperation` returns, which the code shows; the test checks the re-read R-180's note asked for |
| 6 | note · observed: the question's text, a worker's, goes into a committed ticket that a later job reads as its brief, labelled and in a code span | accepted: `answerNext` already gives the same text to a model; the label and the code span keep it data (A-008's form); `outcome.md` → Open points |
| 7 | note · proven: the header comment of `test/cli/answer.test.ts` is reflowed badly at line 3 | to `outcome.md` → Open points: a comment of a test, for the next ticket that changes that file |
