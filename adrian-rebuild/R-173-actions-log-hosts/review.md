<!-- PL: Recenzja R-173 (hosty logów GitHub Actions w proxy egress: nazwa i wąski wzorzec). Runda 1 (7.12): PASS,
kryteria AC-1–AC-6 spełnione, cztery uwagi bez zmiany kodu: zdanie w docs/seat/README.md poprawia sesja główna, reszta
to punkty otwarte outcome.md. Stan: recenzja zamknięta. -->

# Review of R-173

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session's `fails-before.mjs` → exit 0 (at `HEAD` three new tests fail and four old proxy tests
  fail or time out because their helpers pass no host list any more); its gate → exit 0 (3162/3162, the tools' tests
  797/797); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met (AC-6: the pattern anchored at both
  ends, no flag, ASCII digits, the host lowercased first, every refusal's order and words kept); four notes, none
  blocking; T-29, T-30 and T-25 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the proxy's start line is 101 characters, one over the 100 the file's `HEADER` names | no round (a journal line no test covers; D-092): `outcome.md` → Open point 4, beside R-172's lines over 100 |
| 2 | note · proven: the install's line counts only the names ("10 hosts") while the proxy admits the pattern too | no round (D-092): `outcome.md` → Open point 1 |
| 3 | note · observed: `docs/seat/README.md` and `seat-check.mjs` say a host goes into `EGRESS_HOSTS` only; seat-check curls no host of the pattern | the docs sentence fixed by the main session (D-053 (2)); `seat-check.mjs` (a reserved path) stays for step 7.7's `Tools:` commit if its journal shows a storage name: `outcome.md` → Open point 2 |
| 4 | note · observed: the type `readonly RegExp[]` does not ensure the anchoring; the comment and the golden test hold it | no change: `outcome.md` → Open point 5 |
