<!-- PL: Recenzja R-067 (etykieta joba budowana przez kod). Runda 1 (7.12): PASS, kryteria AC-1–AC-10 spełnione,
cztery uwagi nieblokujące: runda w etykiecie kontynuacji ról bez liczonych rund (punkt otwarty, reguła R-069), dwa
nieprzełamane komentarze (do R-084), etykieta ponad 40 znaków przy ogonie ≥ 40 (nieosiągalne, odrzucone) i tytuł
ticketu z innym numerem w etykiecie, który `shortLabel`, slug id i czytelnicy ticketów z etykiety biorą za numer joba
(do R-071 i R-073). Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-067

## Round 1 (2026-12-07, by day, `limen-rebuild-90`)

- Before: `rebuild-implementer` made the change (`DONE`, six deviations and two open points in `outcome.md`);
  `review-guard.mjs compare --git` → "within its limits"; the main session's gate → exit 0 (3263/3263, tools 800/800);
  its `fails-before.mjs` → exit 0 (the five files fail at `HEAD`, 14 of 249 tests); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-10 met; four notes, none blocking;
  T-18, T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a continuation of a ticket's job of a role whose rounds Limen does not count still records a round, so its label shows `r<round>` while its spawn's shows none | no change: the label reads the record as written; which round such a continuation records is R-069's rule (`continuationRound`), and the round counts nothing for the limit; `outcome.md` → Open point 2 |
| 2 | note · proven: two new comments are not wrapped as the code around them (`src/spec/board.ts:7`, 169 columns; `src/job/spawning.ts:10-11`) | no change in R-067 (code files, so a fix would cost a round for wrapping): a note of `## Tickets` on R-084, which rewrites comments (D-092) |
| 3 | note · observed: with a tail of 40 characters or more, `jobLabel` returns `…` plus the tail, over 40 | rejected: no role reaches it; the longest tail a role name gives (` · group-member r10 · F0001`) is about 27 characters, and role names come from the package's role table, not from a coordinator |
| 4 | note · observed: a ticket title that names another ticket number puts that number in the built label, so `shortLabel` moves it to the end, `makeJobId` puts it first in the slug, and the readers of tickets from label text count it | no change in R-067: those readers stay by Decision (11) and Out of scope; land's reading moves to the record's `ticket` in R-071 and the wake's job line goes through R-073's one renderer, so each gets a note of `## Tickets`; `outcome.md` → Open point 3 |
