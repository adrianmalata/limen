<!-- PL: Recenzja ticketu R-057 (poller GitHuba trzyma własny stan, przypięta przez roota tożsamość repo, PR z forka
tylko od autora z prawem zapisu). Runda 1 (1.12, noc, recenzent na effort high jako trzeci z pięciu ticketów pomiaru
D-169): PASS, kryteria AC-1–AC-12 spełnione, sześć uwag bez blokujących. Pięć uwag staje się poprawkami F1–F5
(Decision 11: testy padające przy `HEAD` z własnego powodu, test `GITHUB_PIN`, odmowa ręcznego `github review` na
odrzuconym claimie, nazwany błąd nieczytelnego stanu przed zapisem, podział testu `connect`) dla świeżego implementera;
nazwy nowych kodów i odmowa każdej prośby na PR z forka to domyślne decyzje nocy do potwierdzenia. Runda 2: PASS, pięć
uwag; ostatnia runda poprawek F6–F10 (Decision 12: granica wyjątku w komentarzu i notatka do R-126, test braku ścieżki,
`GITHUB_STATE` dla pozostałych poleceń, tekst odmowy zgodny z regułą, „the GitHub module” w nowych tekstach). Runda 3
(po poprawce bramki, Decision 13): PASS, trzy uwagi; umask idzie do notatek R-126, nazwa helpera zostaje otwartym
punktem, numeracja w `outcome.md` poprawiona. Stan: recenzja zamknięta po trzech rundach. -->


# R-057 review

## Round 1 (2026-12-01, night)

- Before: `rebuild-implementer` replied `BLOCKED` on one `check.mjs` error that was the main session's own reference
  in `plan.md` (`## State`), with its change complete; `review-guard.mjs compare --git` → "the implementer's run is
  within its limits", exit 0; the main session rewrote its entry and `check.mjs` exited 0. The main session ran
  `gate.mjs --out node_modules/.rebuild-review/R-057.gate` → exit 0, 1701/1701 (371.2 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-057.fails` → exit 0 (60 of 189 tests in nine files fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` (D-169, the third of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-057.diff` and `taste.md`: 40 tool calls, 365 s, 184,647 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-12 met; six notes, no blocking finding, no `FAIL`. Taste questions: T-29, mostly yes
  (the connect test combines two mechanisms; the new poll tests fail at `HEAD` for one shared reason); T-30, the
  comments give reasons; T-40, no new step waits for the owner (the pin is root's step 5.17, checked by code); T-41,
  no new command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the new poll mechanism tests (fork refusal, deleted fork, pin skips, readable copy, folder modes) all fail at `HEAD` for one shared reason, the `HEAD` poller's refusal of the fixture's 0710 state root, so `fails-before` does not show that each checks its own mechanism | to fix, F1 (`ticket.md` → Decision 11): those tests use a state root the `HEAD` poller accepts (0700, which the new poller accepts too), and one test of its own pins the acceptance of 0710, so each fails at `HEAD` for its own mechanism (T-28 (4), T-29) |
| 2 | note · proven: no test covers the new environment failure `GITHUB_PIN` (a pin file that holds no `owner/repo`) | to fix, F2: a test of that failure (T-02's Check) |
| 3 | note · observed: the fork rule refuses every comment request on such a pull, `work` included (Deviation 6); and `validateClaimJob` has no check on a `refused: ` receipt, so `github review` run by hand on a refused claim still starts a review job (Open point 2) | the first half: kept, as a night default for Adrian to confirm (Decision 11 (b)): the poller cannot tell a review from a work request, since the coordinator chooses after the handoff, so the ticket's Decision 6 rested on a premise that does not hold, and refusing the whole pull fails closed, as A-003's Decision reads ("A fork PR … passes only if its author has …"). The second half: to fix, F3: `github review` and `github work` refuse a claim whose receipt is a refusal before its handoff gate, with a new code (night default name, Decision 11 (c)), because otherwise A-003's refusal is a guarantee of the poller's path only, and a job of the same account could start the review it refused (z. 14) |
| 4 | note · observed: on a seat whose state root is still 0700, `connect` and `disconnect` fail on a raw `EACCES` (T-01), `disconnect` after it has removed `binding.json` | to fix, F4: both read the poller's state in their validation, before any write, and name an unreadable state as an environment failure that says root runs the setup step again (T-01; T-38: every check before the first write) |
| 5 | note · observed: the apply step does not read root's pin again under the poll lock; `pollProject` re-checks only `binding.connectedAt` | no change: the pin is root's, written only by the setup script, and the token and every API path take the pin, not `binding.repo`, so a job's rewrite of `binding.json` between validate and apply changes nothing the pass uses; a pin root changes during a pass takes effect at the next pass |
| 6 | note · observed: the connect success test checks two mechanisms, 2750 with no `claims/` (A-062) and the waiting-for-pin line (D-170) | to fix, F5: two tests, one mechanism each (T-29 (3)) |

F1–F5 change code and tests, so a fresh `rebuild-implementer` makes them (D-026) and the review runs again
(D-053 (2)).

## Round 2 (2026-12-01, night)

- Before: a fresh `rebuild-implementer` made F1–F5 (`DONE`, no `BLOCKED`; one of its commands, an export of `HEAD`'s
  code to a temporary folder, was refused by the permissions, and it reasoned F1 from `git show` instead);
  `review-guard.mjs compare --git` → "the implementer's run is within its limits", exit 0. The main session ran
  `gate.mjs --out node_modules/.rebuild-review/R-057.gate` → exit 0, 1708/1708 (375.3 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-057.fails` → exit 0 (57 of 196 tests fail at `HEAD`; the main session read the poll
  tests' failures there: each on its own mechanism, F1).
- Reply: `rebuild-reviewer` at effort `high` with the same three paths: 33 tool calls, 218 s, 199,911 tokens by the
  harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-12 met; five notes, no blocking finding, no `FAIL`. Taste questions: T-18, no help line
  or summary changed; T-29, mostly yes (F1 holds; the `GITHUB_NO_CLAIM` test's "no path" half passes at `HEAD`); T-30,
  yes; T-40, no step waits for the owner; T-41, no new command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: F3's refusal can be bypassed while the `LIMEN_GITHUB_STATE_DIR` exception lasts: a job that sets it points `github review` or `work` at a forged readable copy; the comment "the refusal holds on every path" overstates it | to fix, F6 (`ticket.md` → Decision 12): the comment states the limit (every reader of the default state; a process that sets the registered exception reads another state until the exception ends); and the note joins R-126's notes in `## Tickets`, since R-126 replaces the six `LIMEN_GITHUB_*` exceptions (D-174) |
| 2 | note · proven: the test "GITHUB_NO_CLAIM: … names the claim and no path" passes at `HEAD`, where the message named the mirror's path, since it rejects only the state's path | to fix, F7: the test rejects any path in the message, so it fails at `HEAD` (T-29) |
| 3 | note · observed: `github status`, `resolve`, `deliver`, `review` and `work` still meet a raw `EACCES` on an unreadable state (`UNTYPED`, exit 1) | to fix, F8: their reads of the state go through `fromPollerState`, so each names `GITHUB_STATE` (T-01, T-02), with the tests the registry's rules require |
| 4 | note · observed: under night default (b) the App's refusal reply still says a fork pull "gets a review only when its author can write", narrower than the rule | to fix, F9: the reply says what the code does (the pull is handed on only when its author can write), whatever Adrian decides on (b), since a text must match its code; if he reverses (b), the text follows |
| 5 | note · observed: the new texts say "doorbell", the word T-18 replaces with "the GitHub module" | to fix, F10: the texts this ticket adds say "the GitHub module" (T-18); the file's older uses stay for the ticket that renames them |

F6–F10 change code and tests, so a fresh `rebuild-implementer` makes them (D-026) and the review runs again
(D-053 (2)); this is the last round of fixes of protocol step 6.

## Round 3 (2026-12-01, night)

- Before: a fresh `rebuild-implementer` made F6–F10 (`DONE`, no `BLOCKED`); `compare --git` exit 0. The main session's
  gate then exited 1 (1712 of 1713): F6's comment named the six exceptions' prefix, which the T-03 scan of
  `test/config.test.ts` reads as an unregistered name, a deterministic failure of the change (`ticket.md` → Decision
  13). A fresh `rebuild-implementer` rewrote that comment (`DONE`; `compare --git` exit 0), the first failure of that
  step (protocol step 4). The main session's gate → exit 0, 1713/1713 (375.8 s); `fails-before.mjs` → exit 0 (63 of
  201 tests fail at `HEAD`).
- Reply: `rebuild-reviewer` at effort `high` with the same three paths: 42 tool calls, 283 s, 157,990 tokens by the
  harness's count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-12 met; three notes, no blocking finding, no `FAIL`. Taste questions: T-18, the new texts
  say "the GitHub module", the helper `doorbell(p)` keeps the old word; T-29, F7's and F8's tests fail at `HEAD` on
  their one mechanism, and F1 holds; T-30, yes; T-40, no step waits for the owner; T-41, no new command.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the readable copy and the poll lock get 0640 only through `open`'s mode, so a stricter poller umask (0077) would make them 0600 and the coordinator would fail with `GITHUB_STATE`, whose message blames the folder | the rounds of fixes are spent and the note needs code (D-092): it joins R-126's notes in `## Tickets`, since R-126 writes the doorbell's units (a `UMask`, or the poller setting the files' modes), and `outcome.md` → Open point 9; no unit on the seat sets such a umask today |
| 2 | note · observed: the test helper `doorbell(p)` keeps the word T-18 replaces | no change (D-092): a rename of a test identifier, recorded as `outcome.md` → Open point 7; no ticket of `## Tickets` renames this file's helpers |
| 3 | note · observed: the deviations of `outcome.md` are numbered out of order (1–6, 10–12, 7–9, 13–15) | fixed by the main session in `outcome.md` (D-053 (2): a PASS round whose fix touches only `outcome.md`) |

The review closes after round 3 (two rounds of fixes). D-169's measurement, ticket 3 of 5 (R-057, M): 3 rounds, 0
`FAIL`, 0 blocking findings, 14 notes (10 led to fixes F1–F10, made by fresh implementers, and one gate fix); the
reviewer 40, 33 and 42 tool calls, 365 s, 218 s and 283 s, 185k, 200k and 158k tokens.
