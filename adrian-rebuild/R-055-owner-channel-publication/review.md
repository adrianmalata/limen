<!-- PL: Recenzja ticketu R-055 (kanał właściciela publikuje `main` według reguły pokrycia, kopia opublikowana, alerty
`uncovered-commit` i `publish:failed`). Runda 1 (noc 2.12, recenzent na effort high): PASS z ośmioma uwagami, bez
znaleziska blokującego; sześć uwag i odpowiedź taste T-29 poprawia świeży implementer jako F1–F7 (decyzja 14 ticketu),
dwie bez zmian (jednorazowy przypadek wdrożenia z dzwonkiem, którego seat nie ma; miejsce testu jako odchylenie 2).
Runda 2: pierwsza odpowiedź odrzucona przez `review-verdict.mjs` (AC-6 `unknown`), druga PASS z czterema uwagami;
poprawka F8 (nazwa testu `units` zgodna z asercjami), reszta bez zmian. Runda 3: PASS z jedną uwagą bez zmian. Stan:
recenzja zamknięta po trzech rundach. -->

# R-055 review

## Round 1 (2026-12-02, in the night)

- Before: two implementers replied `BLOCKED` on names before writing anything, settled by the session as Decisions 11
  and 13 (D-189's rule: the new name moves, the guard stays), with the first's technical choices as Decision 12; the
  third replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main session's `gate.mjs` →
  exit 0, 2101/2101 (419.2 s), and `fails-before.mjs` → exit 0 (17 of 264 tests fail at `HEAD`), put into
  `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 46 tool calls, 427 s, 173,826 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; eight notes, no blocking finding. Taste questions: T-29 mostly (two tests hold two
  mechanisms each), T-30 yes, T-18 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: a hand commit made between land's read of `HEAD` and `git merge` becomes the merge's first parent and rides on the land (`src/job/landing.ts:269-282`) | fix F1 (`ticket.md` → Decision 14): `from` from the merge's result |
| 2 | note, proven: a commit with no changed path is covered by the temporary rule and by a trailer, so an empty hand commit and its message are published (`src/project/coverage-rule.ts:129`, `:183`, `:191`) | fix F2 |
| 3 | note, guessed: a run between a land's merge and its marker write holds the land's commits as `uncovered` and may alert (`src/job/landing.ts:272-283`, `seat/owner-channel.ts:483-490`) | fix F3: markers read after the fetch, the alert at the second run that finds the block |
| 4 | note, guessed: the local fetch from the agents' checkout runs with `CREDENTIALS_DIRECTORY` set while `upload-pack` reads that checkout's config (`seat/owner-channel.ts:539`, `:597-598`) | fix F4: not in that call's environment |
| 5 | note, observed: the bare clones are never garbage-collected (`--no-auto-gc`; `seat/owner-channel.ts:595`) | fix F5: a foreground `gc --auto` after each project's fetches |
| 6 | note, observed: at R-055's first deployment with the doorbell installed, a failure after its units step makes `unitsBack` run the previous version's `github-setup.ts units`, which does not exist (`seat/deploy.ts`, `seat/github-setup.ts`) | no change: only R-055's own first deployment, and only with the doorbell's service, which the seat does not have (G1.10); `outcome.md` → Open points |
| 7 | note, observed: the late-commit test is in `test/job/landing.test.ts`, not `test/cli/land.test.ts` | no change: Deviation 2 gives the reason (the only point between checks and merge a test reaches without the clock) |
| 8 | note, observed: T-25 (2): the project-name and commit-id patterns are written twice (`seat/owner-channel.ts:85-87`, `src/project/published-copy.ts:38-40`) | fix F6 |
| — | taste T-29 (3): two tests hold two mechanisms each | fix F7: each split |

The fixes touch code and tests, so round 2 reviews the new diff (protocol step 6).

## Round 2 (2026-12-02, in the night), the first round of fixes

- Before: a fresh `rebuild-implementer` made F1–F7 (`ticket.md` → Decision 14) and replied `DONE`; `review-guard.mjs
  compare --git` → within its limits, exit 0. The main session's `gate.mjs` → exit 0, 2111/2111 (420.5 s), and
  `fails-before.mjs` → exit 0 (19 of 267 tests fail at `HEAD`), put into `outcome.md` → `## Proof`.
- First reply: `rebuild-reviewer` at effort `high`: 32 tool calls, 219 s, 130,972 tokens; `review-guard.mjs compare` →
  "unchanged"; `review-verdict.mjs` → exit 1, rejected: `PASS` with AC-6 `unknown` and a blocking finding on the
  reviewer's own missing Biome and `check.mjs` runs (as R-059's round 3). The main session ran both on the same tree,
  exit 0 (`outcome.md` → `## Proof`), and the review again.
- Second reply: a fresh `rebuild-reviewer` at effort `high`: 31 tool calls, 164 s, 147,467 tokens; `review-guard.mjs
  compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; four notes, no blocking finding. Taste questions: T-29 mostly (note 1), T-30 yes,
  T-18 yes, T-41 seat tools by design.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the `units` test's name claims the unit files and `systemd-analyze verify`, and it asserts only exit 0 and the last call (`test/seat/owner-channel.test.ts:578-583`) | fix F8 (`ticket.md` → Decision 15), the last round of fixes |
| 2 | note, observed: F1's second test fails at `HEAD` only for the missing `from`; its guard is shown by the implementer's mutation run (Deviation 19) | no change: `HEAD` writes no `from`, so no `HEAD` run can show the guard alone; the mutation run is recorded |
| 3 | note, observed: T-25 (2): the two patterns are still copied in `seat/main-watch.ts` (older code) | no change: outside Decision 14's scope; `outcome.md` → Open point 6 |
| 4 | note, guessed: the credentials folder may sit at a fixed path the account reads while the checkout's `upload-pack` runs | no change: `outcome.md` → Open point 5; step 5.15 |
| — | the rejected reply's notes: a hand merge of exactly the checked commit inside the window before `git merge` would be covered (`src/job/landing.ts:306`); the state file rewritten each run while held | no change: the first needs a deliberate race with `limen land`, A-006's accepted risk, and no lock hand commands take can close it; the second is Deviation 16 (one atomic write a minute) |

The fix touches a test, so round 3 reviews the new diff; it is the last round (protocol step 6).

## Round 3 (2026-12-02, in the night), the second round of fixes

- Before: a fresh `rebuild-implementer` made F8 (`ticket.md` → Decision 15, a test only) and replied `DONE`;
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session's `gate.mjs` → exit 0, 2111/2111
  (415.0 s), and `fails-before.mjs` → exit 0 (19 of 267 tests fail at `HEAD`), put into `outcome.md` → `## Proof`.
- Reply: `rebuild-reviewer` at effort `high`: 25 tool calls, 168 s, 80,859 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; one note, no blocking finding. Taste questions: T-29 yes, T-30 yes, T-18 yes, T-41
  seat tools by design.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: F8's assertions have no failing `HEAD` run, only the implementer's two mutation runs of `placeUnits` (`outcome.md` → `### The fix of Decision 15`) | no change: the code already did what the name says, so a mutation is the only way to show the assertions bite; recorded in `outcome.md` |

The review is closed after three rounds.
