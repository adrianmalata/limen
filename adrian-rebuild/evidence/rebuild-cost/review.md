<!-- PL: Recenzja narzędzia `tools/rebuild-cost.mjs` (koszt pracy przebudowy z transkryptów). Runda 1 (5.12): PASS, pięć
uwag: granica okna AC-5 na commicie pliku pomiaru i zakres grup treści dopisane do outcome.md, trzy uwagi odrzucone
z uzasadnieniem (ucięta ostatnia linia, domyślny folder, trzy testy z kilkoma wyliczeniami). Stan: recenzja
zamknięta. -->

# Review of the rebuild's cost tool

## Round 1 (2026-12-05, by day, `limen-rebuild-81`)

- Before: `rebuild-implementer` (fresh, D-220 (4)) returned `DONE`; `review-guard.mjs compare --git` → "the
  implementer's run is within its limits"; the main session ran AC-1 (`node --test
  adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0, 22/22) and AC-4 (Biome on the two files → exit 0;
  `check.mjs` → exit 0, 0 errors), and AC-3 and AC-5 on this project's transcripts (`outcome.md` → Proof);
  `review-guard.mjs diff` and `snapshot`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged". Verdict **PASS**: AC-1–AC-5 met; five notes, none blocking; T-29 "most tests", T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: AC-5's window end of 15:00Z was a guess; the commit of `evidence/cost-2026-12-04.md` (`cd560499`) is a checkable bound and still passes (27.5 %, 57.2 %) | fixed in `outcome.md` → Proof, AC-5: the window ends at that commit (the main session's own run, 27.5 % and 57.2 %) |
| 2 | note · observed: the content groups count tool results, not the bodies of the implementer's own Edit and Write calls, so `Edit` 0.7 % does not compare with the 12-04 file's "its own edits 13 %" | fixed in `outcome.md` → Proof, AC-5: the groups compare between runs of this tool only |
| 3 | note · guessed: a transcript whose last line was cut off makes every run exit 2 until repaired | rejected: the ticket asks for exit 2 on a line that is not JSON, and the error names the file; only the main session runs the tool, and a line cut by a write in progress reads whole on the next run |
| 4 | note · guessed: the default `--dir` turns only `/` into `-`; a path with other characters may miss its folder | rejected: the ticket's rule, which fits this repository's path, and a miss exits 2 naming the folder, so it is never silent; `--dir` names any folder |
| 5 | note · observed: three tests each check several computations of one rendered row or section | rejected: `## Change` 1 groups them as one mechanism each (a role's row, the report's head, the implementer's section), and each fails on any of its values |
