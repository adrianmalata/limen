<!-- PL: Recenzja R-063 (typowana sekcja `## Acceptance`, kopia kryteriów do rekordu przy spawnie i `continue`).
Runda 1 (4.12): PASS, wszystkie kryteria spełnione, dziesięć uwag bez blokujących; do poprawki F1 (układ komentarzy)
i F2 (`continue` znajduje ticket rodzica przeniesiony między torami `planned/` i `active/`), reszta zostaje
z powodem. Runda 2: PASS, F1 i F2 zrobione, pięć uwag bez zmian kodu; uwaga o przebiegu `fails-before.mjs` sesji
głównej zamknięta wpisem w outcome.md. Stan: recenzja zamknięta. -->

# R-063 review

## Round 1 (2026-12-04, by day, `limen-rebuild-78`)

- Before: the implementer's `DONE`; `review-guard.mjs compare --git` → "within its limits"; the gate (product
  2738/2738 in 630.8 s, tools 689/689, exit 0) and `fails-before.mjs` (245 tests at `8dd06ee5`, 19 fail, every one a
  new or changed test of this ticket, exit 0); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-6 met; ten notes, none blocking; T-29, T-30, T-40, T-41 and T-14 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `outcome.md` → Fails before lacks the main session's `fails-before.mjs` run (AC-3) | done by the main session after round 2, with that round's run |
| 2 | note · observed: Deviation 1, the check skips changed `done/` and `dropped/` tickets | no change: confirmed; a done ticket is history (R-061 Decision 4, Decision 11), no spawn reads one, and a test guards it |
| 3 | note · observed: Deviation 2, the specs register shows no brackets (the keeper's T-09 budget, 3,062 of 3,063) | no change: the ticket template's comment shows the whole grammar where tickets are written; a budget raise needs a measurement (T-09), and R-066 cuts the keeper |
| 4 | note · observed: Deviation 3, `bad-path` also refuses an empty or `.` part | no change: such a path never matches a path of a diff |
| 5 | note · observed: the keeper refuses `TICKET_NOT_PUBLISHED` for a ticket only its candidate branch holds | no change: Decision 6; R-066 cuts the keeper (outcome open point 6) |
| 6 | note · observed: after a ticket moved lanes, `continue` refuses with a `next` that refuses again | fixed as F2 (`ticket.md` → Decisions, review round 1): Decision 7 reads the parent's ticket, not its path |
| 7 | note · observed: the criteria read at validate are not read again under the jobs lock (T-38 (2)) | no change: one reading of the link gives the text and its commit together, so a record never mixes two publications; a publication in between gives the earlier one, a valid copy |
| 8 | note · observed: `status --ticket` (D-061) is not in R-063's Change | placed in R-067 (owns T-24, depends on R-063), settled under D-183; `plan.md` → `## Tickets` notes |
| 9 | note · observed: `limen show`'s criteria line can pass 100 characters | no change: T-10's limit names `status`; other `show` lines already pass it |
| 10 | note · observed: a header comment 156 columns wide, a test header that breaks off | fixed as F1 |

## Round 2 (2026-12-04, by day, `limen-rebuild-78`)

- Before: F1 and F2 by the resumed implementer (its scope 473/473, `tsc`, Biome, `check.mjs` exit 0); `compare --git`
  → "within its limits"; a new `snapshot` and `diff`; the gate and `fails-before.mjs` started on this tree.
- Reply: `rebuild-reviewer` at effort `high`; `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met (AC-3 and AC-4 on round 1's runs, this tree's being in progress); five notes, none blocking;
  T-29, T-30, T-25 and T-38 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: F1 fixed | no change |
| 2 | note · observed: F2 implemented as written | no change |
| 3 | note · observed: F2's failure before the fix taken from the implementer's run | no change: the main session's `fails-before.mjs` run on this tree is in `outcome.md` → Fails before |
| 4 | note · observed: a moved ticket resolves to `<folder>/ticket.md` even when the pointer named another file of the folder | no change: every documented `Ticket:` pointer is a `ticket.md` (fact 3) |
| 5 | note · observed: `outcome.md` → Fails before still lacks the main session's run | done by the main session (`outcome.md` → Fails before) |
