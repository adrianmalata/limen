<!-- PL: Recenzja ticketu R-053 (koperta wpisu steer z polem `from`, prefiks pochodzenia, odrzucone wpisy w
`steer/rejected/`, `limen steer` tylko dla zarejestrowanego koordynatora i nie do joba recenzji). Runda 1 (2.12, dzień,
recenzent na effort high): PASS z czterema uwagami; poprawki F1–F3 w Decyzji 7 ticketu (wpis, którego nie da się
przeczytać, jest odrzucany zamiast zatrzymać doręczanie; dwa komentarze poniżej 120 kolumn; testy odrzucenia nie
sprawdzają dokładnego prefiksu), jedna bez zmiany (brak rekordu przy starcie sesji). Runda 2: PASS z dwiema uwagami,
bez zmian (nieudane przeniesienie do `rejected/` przy celowej ingerencji, do otwartych punktów). Stan: recenzja
zamknięta po dwóch rundach. -->

# R-053 review

## Round 1 (2026-12-02, by day, `limen-rebuild-66`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session ran `gate.mjs` → exit 0, 2286/2286 (453.0 s), and `fails-before.mjs` → exit 0 (11 of 133 tests in 6 files
  fail at `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 23 tool calls, 182 s, 112,210 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; four notes, no blocking finding. Taste questions: T-14 yes; T-18 yes; T-29 yes but
  two tests (note 3); T-30 yes.
- The implementer's deviations accepted: 1 (`docs/setup.md`, whose two sentences the change made false), 2 (the new
  `test/job/steer-inbox.test.ts`, named after its module), 3 (`UNTYPED_THROWS` lowered by one, as R-132 did), 4
  (`highest()` takes only a missing folder as empty, T-01), 5 (a folder or a link in the inbox rejected; a suffix for a
  taken name in `steer/rejected/`), 6 (`IN_PROJECT` in the registry entry, since the root is resolved before the
  coordinator check).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: a regular inbox file that cannot be read throws out of `inboxEntry`, and the sweep's catch-all ends the loop, so every later entry waits: the hold Decision 5 prevents (`hook/steering.ts:194`, `:68-76`) | fix F1 (`ticket.md` → Decision 7) |
| 2 | note, observed: two new comment lines are wider than 120 columns (`test/s4-steering.test.ts:2`, `test/hook/steering.test.ts:1`) | fix F2 |
| 3 | note, observed: two rejection tests also assert the exact prefixed text of the delivered steer, so a prefix break fails them too (T-29 (3); `test/hook/steering.test.ts:153-166`, `test/s4-steering.test.ts:1047`) | fix F3 |
| 4 | note, guessed: a missing record gives the role `null`, so a review job would take a `coordinator` envelope (`hook/steering.ts:103`) | no change: a job's record exists from its creation, before its session starts, so the path has no trigger; R-082's notes keep the hook's other silent paths |

## Round 2 (2026-12-02, by day, `limen-rebuild-66`)

- Before: the resumed implementer replied `DONE` with F1–F3 (F3 also on the review job's test, whose lines note 3
  cited); `review-guard.mjs compare --git` (after a new snapshot, D-035) → within its limits, exit 0. The main session
  ran `gate.mjs` → exit 0, 2287/2287 (461.3 s), and `fails-before.mjs` → exit 0 (12 of 134 tests in the same 6 files
  fail at `HEAD`), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 19 tool calls, 106 s, 77,858 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-14, T-18, T-29, T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: when the move to `steer/rejected/` itself throws (a regular file at that folder's path), the sweep's catch-all ends the loop silently and later entries wait (`hook/steering.ts:224-232`, `:69-77`) | no change: only deliberate interference triggers it (A-028's accepted risk), and `limen steer` then fails loudly; `outcome.md` → Open point 5, for R-082's notes |
| 2 | note, observed: round 1's F1–F3 applied as Decision 7 sets them | no change |

The review is closed after two rounds, with one round of fixes.
