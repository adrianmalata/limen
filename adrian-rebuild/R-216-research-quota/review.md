<!-- PL: Recenzja R-216 (pytanie badawcze zatrzymane limitem 5 h czeka na reset i wraca do kolejki najwyżej 3 razy,
potem `quota-exhausted` z alertem). Runda 1 (12.12, noc): PASS, kryteria AC-1–AC-4 spełnione, pięć uwag bez blokady;
trzy (alert raz przy nieczytelnym resecie według A-016 (4), jedna funkcja sprawdzenia wpisu zamiast trzech kopii,
zdanie o tym, co opuszcza seata w `docs/seat/README.md`) idą do rundy poprawek 2 (Decyzja 1), dwie bez zmian z
powodem. Runda 2: PASS, jedna uwaga tylko w `docs/` (to samo zdanie w `docs/seat/agent-setup.md`), poprawiona przez
sesję główną bez kolejnej rundy. Stan: zamknięta w rundzie 2. -->

# Review of R-216

## Round 1 (2026-12-12, night)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (4156/4156, tools
  869/869); `fails-before.mjs` → exit 0: 9 of 173 tests of the 3 changed files fail at HEAD. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-4 met (AC-1 173/173 run by the reviewer); five notes, none blocking; T-29, T-30 and T-40
  answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: when a run's end holds no reset, the research side re-hands the run on any spool request, a job's early one included, with no resume counted on the agents' side (`seat/research-account.ts` `requeue`) | no change: the research side may not read the usage reading (D-251 (12), `usage.json` in the agents' `~/.limen`), so it guards only the reset it knows (B11); a job of the agents' account can write the record and the spool alike, so the cap is no boundary against it (`outcome.md` → Open points 4) |
| 2 | note · observed: a question whose end holds no reset and gets no fresh usage reading waits with no limit, holds its project's slot and rings nothing, while a job in that case rings `failed:quota` at once (`src/job/quota.ts:74-76` `quotaRings`; `seat/alerts.ts`) | to fix in round 2 (Decision 1 (1)): A-016 (4), which D-251 (12) takes "as written", says "try hourly via the usage endpoint (shared poller, A-047) and notify me once" |
| 3 | note · observed: the new alert sends the question's folder, a slug of its words, through the public relay, while `docs/seat/README.md` → Alerts says "No path, label, job text … leaves the seat" | the alert's subject stays (B12 (a) "as for jobs": a job's id holds its label's slug the same way, `src/job/reference.ts:112`; a question passed the submit's secret scan); the docs sentence is made true in round 2 (Decision 1 (3)), D-121 |
| 4 | note · observed: `hasWorkFolder` (`src/research/runs.ts`) copies the lstat-and-`missingPath` check of `entryThere(workFolder(name))` (`src/research/engine-run.ts:124-140`), and `isQueued` is a third copy (T-25) | to fix in round 2 (Decision 1 (2)), T-25 (1): a check with an error policy has one module |
| 5 | note · observed: the grants test passes at HEAD, since no grant changes (`outcome.md` → Deviation 1) | no change: it guards the read path the new event relies on (the passage to `.limen` reaches `.limen/research/`), no mechanism of its own, as R-214's round 1 note 4; Deviation 1 gives why no grant is added |

## Round 2 (2026-12-12, night)

- Fixes: Decision 1 (1)–(3) by a fresh `rebuild-implementer`; `compare --git` → "within its limits". The gate → exit 0
  (4157/4157, tools 869/869); `fails-before.mjs` → exit 0 (10 of 174 tests of the 3 changed files fail at HEAD, the
  ring test of Decision 1 (1) among them); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-4 met (AC-1 174/174 run by the reviewer); one note, not blocking; T-25, T-29, T-30 and T-40
  answered (Decision 1 met).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `docs/seat/agent-setup.md:182` still says of a job's alert "no path, label or job text leaves the seat", the sentence Decision 1 (3) made true in `docs/seat/README.md` | fixed by the main session (D-053 (2): a `PASS` round whose fix touches only `docs/`): the sentence now says no path, job text or command line leaves the seat, and of a job's label only the slug its id carries; `node --test test/structure.test.ts` → exit 0 (84/84) after it |
