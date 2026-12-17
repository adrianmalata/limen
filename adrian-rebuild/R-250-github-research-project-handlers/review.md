<!-- PL: Recenzja R-250 (GitHub, research i moduły projektu nazywają swoje błędy). Runda 1 (17.12, sesja dzienna
limen-rebuild-126): FAIL, jedno znalezisko blokujące (błąd odczytu treści odpowiedzi GitHuba w `api` kończy przebieg
jako INTERNAL, bo `readVisibility` przepuszcza błąd spoza Limena) i pięć uwag; poprawki blokującego i dwóch uwag idą do
rundy 2 (Decyzja 1). Runda 2: PASS, dwie uwagi bez zmian (`answerData` nazywa każdy błąd odczytu treści
awarią sieci; test pokrywa urwaną treść, a zawieszoną tylko z konstrukcji). Stan: zamknięta w rundzie 2. -->

# Review of R-250

## Round 1 (2026-12-17, `limen-rebuild-126`)

- Before: `rebuild-implementer` → `DONE` with six deviations and four open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4554/4554, tools 872/872. `fails-before.mjs` → exit 0 (13 of 331
  fail at `22d0daae`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-6 met, AC-7 not met; one blocking finding, five notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `readVisibility` (`src/integrations/github-outbound.ts`) now passes on every error that is no `LimenError`, but `api` (`src/integrations/github-poller.ts`) reads the answer's body with `await response.text()` outside `answer`'s catch, under `AbortSignal.timeout(15_000)`, so a body that stalls or is cut off rejects with a `DOMException`, which `failureOf` classes internal: `github poll` exits 5 for a network failure, where before it named an unknown visibility; Deviation 5's "only a defect gives" is false (a loopback server that stalls after the headers: `rejected DOMException TimeoutError 23`) | fix in round 2 (`ticket.md` → Decision 1 (1)); the main session checked `api` and `answer` at the working tree |
| 2 | note · observed: `checkRead` (`src/integrations/github-doctor.ts`) takes any error with a `code` for the environment's, so Node's own coded defects (`ERR_INVALID_ARG_TYPE`) become a FIX line rather than ending the doctor as INTERNAL, which partly undoes Deviation 4 | fix in round 2 (`ticket.md` → Decision 1 (2)): a code change of this ticket's own policy, cheap to make true now |
| 3 | note · observed: the callers of `whenAbsent` (`src/job/migration.ts`) now read `ENOTDIR` as absent too, reachable only through a race on a job folder | unchanged: it confirms Deviation 6; one missing-path helper has one meaning (T-25 (1)), and a path through a file is as absent for these reads |
| 4 | note · observed: `src/runtime/foreign-work.ts` (R-251's scope) changes: its `ownerOf` folds into `unlessMissing`, which Change 3's scan requires; not a counted site, same meaning | unchanged: it confirms Deviation 1; R-251's `ticket.md` gets its counts at this ticket's commit |
| 5 | note · observed: `copyCommit` (`src/project/owner-view.ts`) now reads the copy's link twice (`missingCopyOrDamage`, then `copiedCommit` → `linkedCommit`, `src/project/published-copy.ts`), so a link replaced between the two reads throws BAD_DATA, which the old try caught; a race only | fix in round 2 (`ticket.md` → Decision 1 (3)): one read, so the change adds no race |
| 6 | note · observed: before the change the visibility test fails on `poller.projectPass is not a function`, a missing export, not on the mechanism; it would also fail on the mechanism (`anyAnswer` with `private: "true"` gave `{private: false}` and no `unread`) | unchanged: the reviewer's own reading shows the test checks the mechanism; `outcome.md` → Tests written first says so in round 2 |

## Round 2 (2026-12-17, `limen-rebuild-126`)

- Before: a fresh `rebuild-implementer` (D-220 (4)) with `ticket.md` (Decision 1), `review.md`, `outcome.md` and the
  diff → `DONE`, no deviation, two open points (6 and 7 of `outcome.md`); `compare --git` → "within its limits". The
  main session's gate → exit 0, tests 4558/4558, tools 872/872. `fails-before.mjs` → exit 0 (17 of 346 fail at
  `22d0daae`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; Decision 1 (1)–(3) done; two notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · guessed: `answerData` (`src/integrations/github-poller.ts`) names every rejection of `response.text()` GITHUB_NETWORK, so a defect there (a body read twice) would be named the network's; no caller reads a body twice | unchanged: a guess with no path today; a body is read once, in `answerData` alone |
| 2 | note · observed: the round-2 test covers a body that ends after its headers, not one that stalls past the 15 s timeout, which goes through the same `.catch` | unchanged: one handler serves both, and a test of the stall would wait 15 s of real time (T-31 (4)) |
