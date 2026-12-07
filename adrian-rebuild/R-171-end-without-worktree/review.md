<!-- PL: Recenzja R-171 (koniec joba bez worktree zapisuje jego brak, a nie brak gita). Pierwsza bramka padła na
teście narzędzi przebudowy, który R-171 nie zmienia; po zmianie Tools: (evidence/fails-before-leftover/) bramka
zielona. Runda 1 (7.12): PASS, kryteria AC-1–AC-6 spełnione, trzy uwagi bez zmiany kodu. Stan: recenzja zamknięta. -->

# Review of R-171

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session's `fails-before.mjs` → exit 0 (three new tests fail at `HEAD`); its first gate → exit 1:
  the product's tests 3165/3165, the rebuild's tools 796/797, the one failure in `test-fails-before.mjs` ("a copy that
  cannot be made is removed …", a leftover copy), which R-171 does not touch; not rerun for green (z. 17): 10 runs of
  that file alone passed 10 of 10, and the `Tools:` change `evidence/fails-before-leftover/` fixed both guessed
  causes; the gate on the tree with both → exit 0 (3165/3165, 798/798); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met (AC-6: `MISSING_TOOL` is read by
  nothing, and the readers of `GIT_FAILED` reach git only after `.git` is there); three notes, none blocking; T-29,
  T-30, T-02 and T-01 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the fallback test fails at `HEAD` only on a host that has `/usr/bin/git` or `/usr/local/bin/git` | no change: the laptop and the seat both have one; `outcome.md` → Open point 3 |
| 2 | note · observed: a folder removed between the check and the spawn still reads as git missing | no change: `outcome.md` → Open point 1, as at `HEAD` |
| 3 | note · observed: `countedCommits` throws a plain `Error`, as the line below it does | no change: the side failure keeps only the message, as Change 3 asks |
