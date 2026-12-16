<!-- PL: Recenzja R-230 (cztery polecenia GitHuba przez runner T-38, typowane odmowy modułu GitHuba). Runda 1 (16.12,
dzień, `limen-rebuild-124`): PASS, AC-1–AC-7 spełnione, cztery uwagi bez blokujących; jedna zapisana jako Decyzja 2
ticketu, jedna bez zmian z powodem, dwie przeniesione do punktów otwartych `outcome.md`. Stan: zamknięta w rundzie 1. -->

# Review of R-230

## Round 1 (2026-12-16, by day, `limen-rebuild-124`)

- Before: `rebuild-implementer` → `DONE` with five deviations and two open points; `compare --git` → "within its
  limits". The main session's gate → exit 0 (`npm run check` 4417/4417, tools 872/872); `fails-before.mjs` → exit 0
  (18 of 244 fail at `136d21e6`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; four notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the `GITHUB_ORIGIN` and `GITHUB_PRIVILEGED` tests pass at `136d21e6`, and the exception stands only in `outcome.md` | `ticket.md` → Decision 2 records it: both refusals were typed before this ticket, so their tests are coverage (T-28 (1)), not proof of a changed mechanism; no code change |
| 2 | note · observed: `github disconnect` takes no jobs lock, so a disconnect between connect's re-read and its write is lost; the connect race test's comment ("as a disconnect removes it") claims more than the lock gives | unchanged in code: the race predates the ticket, and Change 1 gives disconnect no lock, since its wait for a live poll (up to 60 s) under the jobs lock would hold every spawn of the project; the race and the comment's wording go to `outcome.md` → Open points (D-092) |
| 3 | note · observed: `docs/seat/agent-setup.md` changes beyond Change 2 | unchanged: the seat guide quoted the doctor's old exit 1 and `UNTYPED`, which this ticket changes; `outcome.md` → Deviation 2 |
| 4 | note · observed: the limit `github-answer-characters` still names `recordNoJobAnswer`, while the check sits in `validateNoJobAnswer` | to `outcome.md` → Open points (D-092): `recordNoJobAnswer` still runs the check through its operation; the exact site is a one-line change of `src/limit-registry.ts` for the next ticket that edits it |
