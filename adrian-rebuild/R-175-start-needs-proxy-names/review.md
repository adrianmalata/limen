<!-- PL: Recenzja R-175 (start koordynatora odmawia panelu bez nazw proxy przy zainstalowanej regule egress). Runda 1
(7.12): PASS, kryteria AC-1–AC-5 spełnione, trzy uwagi bez zmiany kodu: dwie zostają jako punkty otwarte outcome.md,
trzecią (słowa kroku 1 w docs/setup.md) poprawia sesja główna. Stan: recenzja zamknięta. -->

# Review of R-175

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session added the check to two more docs lists (`ticket.md` → `## Decisions`); its
  `fails-before.mjs` → exit 0 (three new tests fail at `HEAD`); its gate → exit 0 (3159/3159, the tools' tests
  797/797); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met; three notes, none blocking; T-29,
  T-30, T-02, T-25, T-38 and T-13 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a rules file the account cannot reach reads as no rule, and the start goes on | no change: the ticket's Risk 2; step 7.8 shows which holds; `outcome.md` → Open point 2 |
| 2 | note · observed: a name set to an empty value counts as held | no change: the ticket asks for the names, as `proxyValues` reads them; `outcome.md` → Open point 3 |
| 3 | note · observed: `docs/setup.md` step 1's new clause leaves out "then the start again" and reads awkwardly | fixed by the main session (docs only, D-053 (2)): "it also checks that …, with `exec bash -l` and then the start again as the next step" |
