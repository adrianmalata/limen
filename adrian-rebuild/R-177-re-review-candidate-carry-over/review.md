<!-- PL: Recenzja R-177 (ponowna recenzja zachowuje kandydata i kryteria, `met` poza zakresem przechodzi). Runda 1
(7.12): PASS, kryteria AC-1–AC-8 spełnione, cztery uwagi nieblokujące: kontynuowany recenzent czyta tytuł ticketu do
etykiety (przyjęte, odchylenie 2), brak testu przeniesienia przeniesionego `met` (przyjęte), sześć testów pada przed
zmianą tylko na nieznanym polu `carried` (przyjęte) i siedem testów-strażników przechodzi na HEAD z założenia
(przyjęte). Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-177

## Round 1 (2026-12-07, by day, `limen-rebuild-91`)

- Before: `rebuild-implementer` made the change (`DONE`, six deviations, four open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3332/3332, tools 800/800); `fails-before.mjs` → exit 0 (four
  files fail at `HEAD`, 13 of 262 tests); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking; T-06,
  T-07, T-09, T-25, T-27, T-29, T-30 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a continued reviewer reads its ticket's title from the published copy (`copiedTitle`) for its label, where Change 2 and AC-8 say "reads no ticket" | accepted: `copiedTitle` reads no criteria and never refuses, so no criteria line and no refusal comes from it; the label is R-067's, from the title as a review spawn reads it; `outcome.md` → Deviation 2 |
| 2 | note · observed: no test spawns a review after one that itself carried an ID, though Change 3 says a carried `met` carries again | accepted: `endedReview` writes a carried ID into `review.answers` as `met`, which `metLines` reads like any other `met`, so the rule is the same one the tests cover; Change 1 asks for no such test |
| 3 | note · observed: six new tests fail at `843606bc` only because the older reader refuses the field `carried` | accepted: each asserts one mechanism that would fail for its own reason once the field existed (T-29), and the continuation's verdict test fails at HEAD on the missing candidate |
| 4 | note · observed: seven spawn tests guard against a false carry-over and pass at `HEAD` by design | accepted: each catches a distinct wrong implementation (the verdict filter, the newest review, the ancestor check, the line comparison) |
