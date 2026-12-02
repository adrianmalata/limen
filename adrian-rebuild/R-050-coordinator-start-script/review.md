<!-- PL: Recenzja ticketu R-050 (narzędzie roota `seat/coordinator.ts start`: rejestracja koordynatora, jednostka
`limen-coordinator-<id>`, silnik jak job, środowisko z allow-listy, trasa z pliku roota). Runda 1 (noc 2.12,
recenzent na effort high): PASS z pięcioma uwagami, bez znaleziska blokującego; wszystkie pięć poprawia świeży
implementer jako F1–F5 (decyzja 15 ticketu). Runda 2: PASS z trzema uwagami (wyjście 128+N łamie T-02, test bridge'a
na trasie bez bridge'a, kolejność sprawdzenia konta), poprawki F6–F8 (decyzja 16), ostatnia runda poprawek. Runda 3:
PASS z dwiema uwagami bez zmian (pokrętła testowe w procesie narzędzia, kod wyjścia Pi przekazywany dalej), oba jako
otwarte punkty wyniku na bramkę 5.5. Stan: recenzja zamknięta po trzech rundach. -->

# R-050 review

## Round 1 (2026-12-02, in the night)

- Before: the implementer replied `DONE`; the main session removed its empty `src/runtime/coordinator.ts` (D-190);
  `review-guard.mjs compare --git` → within its limits, exit 0. The main session's `gate.mjs` → exit 1, 2018/2019
  (429.7 s), on the change's own T-28 (1) failure (`COORDINATOR_LIVE` undeclared), fixed as Decision 14 by a fresh
  implementer (`compare --git` exit 0); then `gate.mjs` → exit 0, 2019/2019 (407.4 s), and `fails-before.mjs` → exit
  0 (17 of 208 tests fail at `HEAD`), put into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 39 tool calls, 277 s, 175,128 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-13 met; five notes, no blocking finding. Taste questions: T-29 yes, T-30 mostly (the
  file headers of `seat/coordinator.ts` and `src/runtime/coordinator-session.ts` restate the steps), T-40 no owner
  wait, T-41 a seat action by design.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the start tool does not repeat spawn's root-owned check of Pi's CLI file and the bridge's folder (`engineWriter`, `ENGINE_UNSAFE`), so for those AC-11 rests on the install's tree check (`seat/coordinator.ts:109`, `src/runtime/engine.ts:125-148`) | fix F1 (`ticket.md` → Decision 15) |
| 2 | note, observed: Pi ended by a signal is reported as `SCOPE_FAILED`, exit 4, with "check systemd-run --user --scope true", which blames the scope (`seat/coordinator.ts:127-135`) | fix F2 |
| 3 | note, observed: T-02's Check: no test for the failed tab rename's line, the internal error's exit 5 or `SCOPE_FAILED` by a signal | fix F3, with F2's test |
| 4 | note, guessed: a coordinator started by hand gets the project's `CLAUDE.md` twice, in its message and from its Claude Code's default sources (`src/runtime/context-message.ts:161`) | fix F4: the part only when the bridge runs isolated, as the `AGENTS.md` part |
| 5 | note, guessed: nothing refuses a run by another account than the agents' one; a run as root would register root's process and run Pi with root's home (`seat/coordinator.ts:96-137`) | fix F5: the caller must own the project root |

The fixes touch code and tests, so round 2 reviews the new diff (protocol step 6).

## Round 2 (2026-12-02, in the night), the first round of fixes

- Before: a fresh `rebuild-implementer` made F1–F5 (`ticket.md` → Decision 15) and replied `DONE`; `review-guard.mjs
  compare --git` → within its limits, exit 0. The main session's `gate.mjs` → exit 0, 2026/2026 (403.9 s), and
  `fails-before.mjs` → exit 0 (17 of 209 tests fail at `HEAD`), put into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 45 tool calls, 178 s, 122,567 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-13 met; three notes, no blocking finding. Taste questions: T-29 yes, T-30 mostly (the
  file header of `seat/coordinator.ts` lists the steps), T-40 no owner wait, T-41 a seat action by design.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: F2's exit 128 plus the signal's number (143 for SIGTERM) is outside T-02's classes, whose Check forbids 126–255 (`seat/coordinator.ts:153-156`, `taste.md:676-677`) | fix F6 (`ticket.md` → Decision 16): the session's own error in F2; a class 4 seat failure `PI_SIGNALLED` |
| 2 | note, observed: the F1 bridge test runs on a bridged route, so a route-dependent check would pass it too (`test/seat/coordinator.test.ts:500-516`) | fix F7: a test on a route that is not bridged |
| 3 | note, guessed: a run as root on the agents' checkout likely stops at git's ownership refusal (`GIT_FAILED`, "fix git") before the account check (`seat/coordinator.ts:112-116`) | fix F8: the account check before any git call |

The fixes touch code and tests, so round 3 reviews the new diff; it is the last round (protocol step 6).

## Round 3 (2026-12-02, in the night), the second round of fixes

- Before: a fresh `rebuild-implementer` made F6–F8 (`ticket.md` → Decision 16) and replied `DONE`; `review-guard.mjs
  compare --git` → within its limits, exit 0. The main session's `gate.mjs` → exit 0, 2028/2028 (409.7 s), and
  `fails-before.mjs` → exit 0 (17 of 209 tests fail at `HEAD`), put into `outcome.md` → `## Fails before`.
- Reply: `rebuild-reviewer` at effort `high`: 35 tool calls, 146 s, 92,238 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-13 met; two notes, no blocking finding. Taste questions: T-02 yes for the changed paths,
  T-29 yes, T-30 mostly (the file header lists the steps), T-40 no owner wait, T-41 a seat action by design.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the start tool's own process reads the test knobs (`LIMEN_ENGINE_DIR`, `LIMEN_ROOT_TOP`, `LIMEN_ROOT_UID`) when its shell has `LIMEN_TEST_MODE=1`, as spawn does at `HEAD`; whether a job can set them in the owner's pane is guessed (`src/platform/engine-install.ts:92`, `src/platform/root-owned.ts:38-46`) | no change: the rounds of fixes are spent and the note is not blocking (D-092); setting them takes a write to the account's shell start-up files, G2's accepted risk of the shared account; `outcome.md` → Open point 6, for gate 5.5 |
| 2 | note, observed: Pi's own exit code passed through (Change 1 (g)) can be 128 plus a signal's number, in T-02's forbidden 126–255, which F6 does not cover (`seat/coordinator.ts:148-150`) | no change (D-092): no planned ticket rewrites the tool's exit; `outcome.md` → Open point 5, for gate 5.5 |

The review is closed after three rounds.
