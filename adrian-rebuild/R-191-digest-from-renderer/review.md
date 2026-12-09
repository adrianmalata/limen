<!-- PL: Recenzja R-191 (skrót tablicy koordynatora z części ticketów `ticketPart` renderera `owner-view.ts`, jedna
linia po utracie obu sekcji tablicy, test wake'a a okna Done stopki). Runda 1 (9.12): PASS, AC-1–AC-6 spełnione, trzy
uwagi bez blokujących, wszystkie przyjęte z powodem. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-191

## Round 1 (2026-12-09, `limen-rebuild-97`)

- Before: `rebuild-implementer` (by its name, D-054 (3)) → `DONE`; `compare --git` → "within its limits"; the gate →
  exit 0 (3616/3616, tools 800/800); `fails-before.mjs` with `test/project/owner-view.test.ts` and
  `test/hook/communication.test.ts` → exit 0 (both files fail to load at HEAD, no `ticketPart`; the implementer's run
  after Change 2 and before Change 3 in `outcome.md` shows the one-line tests failing on behaviour);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; three notes, none blocking; T-29,
  T-30 and T-37 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the T-37 test builds its expected digest from `ticketPart` and passed against the old hook too; it shows the texts equal, the A-037 goldens pin the content | accepted: it is the structural check T-37 (3) asks for, as R-073's test of the footer and `limen status` is, and it keeps the digest on the renderer's text from now on; the goldens pin the words |
| 2 | note · observed: after a compaction that summarised the earlier digest, a board with neither section sends nothing | accepted: Decision (3) as written; the context then holds no digest, so no stale one is left to replace |
| 3 | note · observed: `BOARD_FILE` replaced by `BOARD` of `src/spec/board.ts`, beyond the ticket, declared in `outcome.md`; no import cycle | accepted: one name for one path (T-18, T-25 (2)), the same value, no text changes |
