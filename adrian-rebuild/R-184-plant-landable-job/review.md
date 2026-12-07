<!-- PL: Recenzja R-184 (helper planta `landable`: przebieg zaliczony i PASS recenzenta przy czubku joba). Runda 1
(7.12 wieczorem): PASS, kryteria AC-1–AC-8 spełnione, pięć uwag nieblokujących: przebieg joba bez ticketu, którego
Limen nie pisze (do R-071, który testuje taki job bez przebiegu), helper także przed landami padającymi po warunkach
(przyjęte, odchylenie 1), nieaktualny punkt otwarty 3 (poprawiony w `outcome.md`), filing `pending` bez runnera
(przyjęte) i ponowny land po scaleniu (do R-071). Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-184

## Round 1 (2026-12-07, by day, `limen-rebuild-92`)

- Before: `rebuild-implementer` made the change (`DONE`, three deviations, four open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3337/3337, tools 800/800); no `fails-before.mjs` run, by the
  ticket's Decision (no change of mechanism); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; five notes, none blocking; T-29,
  T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: for a job of no ticket the helper writes a `passed` run with no results, which Limen's end never writes, so no land test through the helper covers a ticketless job with no run | to R-071: its `ticket.md` → Change 1 tests "a job with no recorded ticket met on a PASS at its tip with no run" on planted records of its own (D-243 (7)) |
| 2 | note · observed: the helper also stands before lands that fail after land's checks (`HOOK_REJECTED`, `LOCK_TIMEOUT`, `CHECKOUT_BEHIND`, `MERGE_FAILED`, …), past "where the land is expected to pass" | accepted: those tests check a step after the conditions, which R-071's validate would otherwise stop first; the helper runs before each test's snapshot, so T-38's comparisons stay whole; `outcome.md` → Deviation 1 |
| 3 | note · proven: Open point 3 calls the job worktree's cleanliness unsettled, while D-243 (1) settles it | fixed by the main session in `outcome.md` → Open points 3 (D-053 (2): a PASS whose fix touches only `outcome.md`) |
| 4 | note · observed: a ticket job's reviewer record holds a `pending` filing with no runner, which a later sweep in a test could pick up | accepted: no test sweeps after the helper on a ticket's job, and the state is the one Limen's own end leaves until the sweep files it; a test that adds such a sweep sees the filing as Limen would |
| 5 | note · observed: a land run again after `merged` holds a tip with no run and no PASS in one test | to R-071: land's record conditions guard the merge, so they run only while the record holds no `merged` step, as land's other merge checks do (D-096 (3) (c)); R-071's `ticket.md` says so |
