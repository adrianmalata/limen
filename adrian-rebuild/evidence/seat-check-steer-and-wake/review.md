<!-- PL: Recenzja zmiany narzędzia kontroli seata z D-234 (1) i (3): kontrole 5.14 szukają joba ze steerem
koordynatora po linii `steered:` w logu i pomijają powiadomienie Limena przed timeoutem, a linia 5.11 bloku `reboot`
o wake'u ocenia tylko projekt, któremu start koordynatora był winien wake. Runda 1 (7.12): PASS, każde kryterium
spełnione, dwie uwagi bez zmiany kodu (zapisane w outcome.md). Stan: recenzja zamknięta. -->

# Review of the seat check's steered job and owed wake

## Round 1 (2026-12-07, by day, `limen-rebuild-87`)

- Before: a fresh `rebuild-implementer` made the change (`DONE`); `review-guard.mjs compare --git` → "within its
  limits"; the main session's gate → exit 0 (3135/3135, the tools' tests 781/781, 844 s); `review-guard.mjs snapshot`
  and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5 met (AC-2 checked against
  the code of `73f051ee` by reading, since the reviewer's own `git archive` into the scratchpad was refused by the
  permissions; AC-5: no new command, the notice's words derived from `deadlineSteerText`); two notes, none blocking;
  T-29, T-30, T-25, T-01 and T-13 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `noWakeOwed` reads `notify/delivered/` without dropping a temporary name (`TEMPORARY_NAME`), which `deliveredSlots` drops, so a temp left there before the start would read as a heard wake (a false PASS); no writer of such a temp exists, slots arrive by renaming the claim folder | no change: `outcome.md` → Open point 1 records it with the reviewer's evidence; nothing writes a temp into that folder at `73f051ee` |
| 2 | note · observed: the ticket's Risk names `accepted` as the slot folder's last write, while `refreshClaim` rewrites `live` until the claim is confirmed, so the folder time can be the last heartbeat; the error only turns a heard job into a judged one (a false FAIL), never a false PASS | no change of code: `outcome.md` → Open points records the correction of the Risk (D-053 (2)) |
