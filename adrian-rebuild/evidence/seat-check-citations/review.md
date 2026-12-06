<!-- PL: Recenzja zmiany narzędzia kontroli seata: komentarze `seat-check.mjs` i jego testu cytują inne pliki
repozytorium po nazwie cytowanej rzeczy, a nowy test pada na cytacie po linii i na nazwie, której plik nie zawiera.
Runda 1 (6.12): PASS, każde kryterium spełnione (recenzent sprawdził każdą nazwę w cytowanym pliku), trzy uwagi bez
zmiany kodu. Stan: recenzja zamknięta. -->

# Review of the seat check's citations by name

## Round 1 (2026-12-06, by day, `limen-rebuild-84`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session's gate → exit 0 (3130/3130, the tools' tests 745/745); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met (AC-5: every converted
  subject grepped in its cited file and read in its code, the outcome's three choices and Deviation 3 among them);
  three notes, none blocking; T-29 and T-30 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `seat-check.mjs` changes only in comments | no change: confirms `## Out of scope` |
| 2 | note · observed: the test checks a subject only after a comma; a path with a bare backticked name after it, or a path with no subject, is never checked | no change: Change 1 defines the form so, and `outcome.md` → Open point 3 records it |
| 3 | note · observed: `## Fails before` is the implementer's run, not marked as one | fixed by the main session in `outcome.md` (D-053 (2)): the section says whose run it is and why `fails-before.mjs` does not run it |
