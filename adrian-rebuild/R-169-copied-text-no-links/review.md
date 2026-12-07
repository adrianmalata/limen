<!-- PL: Recenzja R-169 (`copiedText` odmawia ścieżki przez dowiązanie symboliczne). Runda 1 (7.12): PASS, każde
z kryteriów AC-1–AC-7 spełnione (recenzent sprawdził, że każdy wołający czyta kopię przed pierwszym zapisem), dwie
uwagi bez zmiany kodu, zapisane w outcome.md jako punkty otwarte 2 i 5. Stan: recenzja zamknięta. -->

# Review of R-169

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session's `fails-before.mjs` → exit 0 (six new tests fail at `HEAD`); its gate → exit 0
  (3143/3143, the tools' tests 781/781); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met (AC-7: spawn, continue,
  `ask --rule` and `answer` call `copiedText` inside their checks, before any write); two notes, none blocking; T-01,
  T-02, T-25, T-29, T-30 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: between the last `lstat` and the read the path is not looked at again; only the owner channel's account writes the copy, and a tree is not rewritten in place | no change: `outcome.md` → Open point 2 holds it with the same reason |
| 2 | note · observed: the folder-or-FIFO test stops at the folder's failure, so the FIFO case was not shown failing before the change | no round (a test's split, no code; D-092): `outcome.md` → Open point 5, for the next ticket that changes `test/project/published-copy.test.ts` |
