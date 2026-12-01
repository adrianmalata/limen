<!-- PL: Recenzja ticketu R-124 (stan obserwatora `main`, którego linia czeka na wysłanie, dostaje `ended`, a późniejsze
wystąpienie zaczyna własną linię). Runda 1 (1.12, dzień, effort high, pierwszy z pięciu ticketów D-169): odpowiedź FAIL
odrzucona przez review-verdict.mjs z powodu formy, ale jej znalezisko było błędem ticketu (AC-5) → D-171. Runda 1
powtórzona: FAIL z jednym znaleziskiem blokującym (seria porażek po wysyłce) → D-172; obie decyzje zmieniają tylko
ticket i README, bez kodu. Runda 2: PASS z czterema uwagami; dwie poprawione przez sesję główną (`## Risk`
ticketu, zdanie README), bez dalszej rundy. Stan: recenzja zamknięta. -->

# R-124 review

## Round 1 (2026-12-01, day)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-124.gate` → exit 0, 1661/1661 (371.3 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-124.fails test/seat/main-watch.test.ts` → exit 0 (five new tests fail at `HEAD`, 25
  of 30 pass), pasted into `outcome.md` → `## Fails before` before the review.
- Reply: `rebuild-reviewer` at effort `high` (D-169, ticket 1 of 5) with the ticket,
  `node_modules/.rebuild-review/R-124.diff` and `taste.md`: 11 tool calls, 129 s, 55,460 tokens by the harness's count;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → exit 1, "rejected; run the review again":
  the blocking finding had no ` · <evidence>` field (AU-126). The reply is void; the review ran again (below).
- Its substance was read nevertheless, since it named an error of the ticket, not of the change: AC-5 ("no sequence
  of refusals, returns and deletions of `main` leaves a later occurrence without its own line") promised more than
  Decision 1 (one state per file) gives, for an occurrence that starts and ends while the ended state's line is still
  refused (the implementer's `outcome.md` → Open point 1). Adrian decided Q-125 → D-171 (option 1: such an occurrence
  is folded into that line); the main session amended AC-5, `## Risk` and `## Decisions` (Decision 2) and added a
  sentence to `docs/seat/README.md`. No code change.

## Round 1, run again (2026-12-01, day)

- Inputs: the amended ticket, `node_modules/.rebuild-review/R-124-1b.diff`, `taste.md`; the call named the four
  fields of a finding line. `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent",
  exit 0. Reviewer: 10 tool calls, 146 s, 60,886 tokens by the harness's count.
- Verdict: **FAIL**. AC-1–AC-4 met (AC-3 from the gate of round 1; code and tests unchanged since). AC-5 not met on one
  blocking finding. Taste questions: T-29 yes (each new test fails for one reason); T-30 yes; T-01 yes (no new catch).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: a run of failures that starts while the ended count's line is refused and goes on after the send loses its runs before the send (`failedRun`, `seat/main-watch.ts:472-476`), so with fewer than 15 after the send it never rings, against the amended AC-5's "lasts until that line is sent, gets its own line" | an error of the ticket again: Q-126 → D-172 (Adrian, option 1): a run of failures counts only its failed runs after that line was sent, a deletion lasts until the send when a run after it sees `main` gone, and a shorter occurrence is folded into the line, which reaches the phone while it is on; AC-5, `## Risk`, Change 1 and `docs/seat/README.md` amended (Decision 3); no code change. At `HEAD` the same outage was folded too (its runs counted onto the sent count) |
| 2 | note · observed: a deletion seen gone only by the run that sends the line before it, and back before the next run, has no line of its own | covered by D-172's reading ("a run after the send sees `main` gone"), now AC-5's wording |
| 3 | note · observed: each D-168 test checks one mechanism and fails at `HEAD` for one reason; the two extra tests stay within Change 2 | no change |
| 4 | note · observed: state writes stay atomic; the readers refuse an unknown third word, or a fourth, before any write | no change |
| 5 | note · observed: no secret, host or home path; no untrusted text reaches a model | no change |

This is the first round of fixes (protocol step 6); the fix touches the ticket and `docs/` only, but the verdict was
`FAIL`, so the review runs again.

## Round 2 (2026-12-01, day; the last round of protocol step 6)

- Inputs: the ticket amended by D-172, `node_modules/.rebuild-review/R-124-2.diff`, `taste.md` and the rounds above (a
  re-review, T-06). `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
  Reviewer: 15 tool calls, 107 s, 50,645 tokens by the harness's count.
- Verdict: **PASS**. AC-1–AC-5 met (the `seat/` and `test/` parts of the diff byte-identical to round 1's, so the gate
  and `fails-before.mjs` of round 1 hold); four notes, no blocking finding. Taste questions: T-29 yes, T-30 yes, T-06
  the earlier blocking finding checked closed against the tree.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the run-again's blocking finding is now the specified behaviour (AC-5, Change 1, Decision 3) and `failedRun` does it | closed, no change |
| 2 | note · observed: `## Risk` bullet 1 says the late deletion's "line still goes out", false when `main` is back by the run after the send; bullet 2 is narrower than D-172 | fixed by the main session: bullet 1 names when the line goes out, bullet 2 states D-172's rule |
| 3 | note · observed: the README sentence can be read as an ended deletion stopping the failure count | fixed by the main session: the sentence pairs each ended state with what raises it again, and says a failed run still counts beside an ended deletion |
| 4 | note · observed: no secret, host or home path; no untrusted text reaches a model | no change |

A `PASS` round whose fixes touch only the ticket's text and `docs/` (no code or test) is closed by the main session's
own fixes with no further round (D-053 (2), read as covering the main session's ticket text as it covers
`outcome.md`).

Measurement (D-169, ticket 1 of 5): 3 rounds (one void for its form, one `FAIL`, one `PASS`), 1 `FAIL` verdict, 2
blocking findings (both errors of the ticket's AC-5, not of the change; one in the void reply), 9 notes over the two
valid replies; the reviewer's runs: 11 tool calls, 129 s, 55,460 tokens; 10, 146 s, 60,886; 15, 107 s, 50,645. No
defect found later in a part a review passed (so far).
