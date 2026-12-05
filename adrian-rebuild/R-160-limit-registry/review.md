<!-- PL: Recenzje R-160 (rejestr limitów). Runda 1 (noc 5/6.12): FAIL, jedno znalezisko blokujące (cięcia pól
roszczenia GitHub poza rejestrem, więc AC-6 niespełnione) i cztery uwagi; trzy uwagi idą do poprawki razem z
blokującym, jedna odrzucona z powodem. Stan: runda 1 zapisana, poprawki robi świeży implementer. -->

# R-160 review

## Round 1 (2026-12-05/06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on `node_modules/.rebuild-review/R-160.diff` (the change at HEAD
`501b8008`); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **FAIL**.

Criteria: AC-1 met (18/18, run by the reviewer); AC-2 met (the gate); AC-3 met (`fails-before.mjs` exit 0); AC-4 met
(the gate, 2954/2954 and 745/745); AC-5 met (the gate's Biome; `check.mjs` from the Proof table); AC-6 **not met**:
the cuts of a GitHub claim's fields are missing from `LIMITS`.

Findings and what the main session does with each:
1. blocking · proven · the claim's own cuts at 500, 6000, 12000 and 4000 characters
   (`src/integrations/github-poller.ts:720`–`:726`, through `boundedContext`, which adds "[<label> truncated; see
   <link>]") are inline literals with no entry, though `github show` prints those fields to the coordinator; so the
   docs' sentence "Every bound in Limen's code that refuses, cuts…" is false. **Fix** (ticket Decision 7 (1)).
2. note · observed · other cuts that a person or a role reads are outside `LIMITS`: a terminal GitHub comment's 1600
   characters with no notice (`FRAGMENT`) and its log's last 10 lines (`LOG_LINES`,
   `src/integrations/github-outbound.ts:13`, `:15`, `:95`); the foreign-work report's 300 characters per line
   (`src/runtime/foreign-work.ts:44`); the picture summary's 200 characters (`src/picture/picture-model.ts:184`);
   a group run's default time limit of 90m (`src/job/group-control.ts:48`). **Fix**: each is of Decision 1's kind (a
   cut of an artefact a person or a role reads, or the duration of a run a role makes), and AC-6 asks for every such
   limit, so leaving them would fail AC-6 again (Decision 7 (2)).
3. note · proven · copies of registry values outside the registry (T-25): the help's "at most 120 words" and
   "8-character token" (`src/registry.ts:484`, `:195`), the `GROUP_TIMEOUT_SHORT` message's "above 1m"
   (`src/job/group-control.ts:321`), and `jobToken`'s 4 random bytes not read from `job-token-characters`
   (`src/job/job.ts:117`). **Fix** (Decision 7 (3)).
4. note · proven · one test of `test/limit-registry.test.ts` checks two mechanisms (each source's form, and a place
   reading the owner key), against T-29 (3). **Fix**: split it in two (Decision 7 (4)).
5. note · observed · the test that `prepare-minutes` names cuts a prepare command at the owner's `prepare: "1s"`, not
   at the registry's 5-minute default. **Rejected**: a test at the default would hold the gate 5 minutes; the test
   shows the cut, and `test/limit-registry.test.ts` checks that the place reads the entry, so the default's value has
   one source (T-25) and the cut its test.

Taste questions: T-29 mostly yes (finding 4 the exception); T-30 yes; T-14 no prompt sentence changed (each mark
follows the line's last character and is stripped).

## Round 2 (2026-12-05/06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on the diff after fix round 1 (Decisions 7–9; 76 entries), the gate
at exit 0 (2984/2984, 745/745) and `fails-before.mjs` at exit 0 (620 tests, 7 fail at HEAD);
`review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **FAIL**.

Criteria: AC-1 to AC-5 met (the gate and the outcome's Proof); AC-6 **not met**: the job's deadline steer at 80 % of
its time limit has no entry.

Findings and what the main session does with each:
1. blocking · proven · the deadline steer at 80 % of a job's time limit (`src/runtime/wrapper.ts:369`–`:378`,
   `Math.round(timeoutMs * 0.8)`, the role reads "N min left before the timeout") warns a role on its run, the kind of
   `handoff-percent` and `stall-idle-percent`, and is no entry; the sweep had no pattern for a fraction of a duration,
   and the docs' "warn on what a role … runs" is false. **Fix** (ticket Decision 10 (1)).
2. note · observed · the test that `github-discussion-characters` names calls the exported `boundedContext` itself,
   so it shows the helper's cut, not that `newClaim` applies the entry; the comment above it says why (three listings
   of 3500 characters cannot reach 12000). **Rejected** for this ticket: no thread reaches the bound through `newClaim`,
   so no test through it can show the cut; the place test shows that `newClaim`'s file reads the entry, which item 3's
   fix makes a read in code. That the bound cuts nothing a thread can give is an open point of `outcome.md` (T-43).
3. note · observed · the place test of `test/limit-registry.test.ts` counts an entry as read when its id stands in
   double quotes anywhere in the file, a comment too. **Fix**: comments do not count (Decision 10 (3)).
4. note · guessed · `src/job/view.ts`'s red silence at 5 minutes, which the outcome puts under Decision 8 (2)'s
   staleness bounds, is shown to the coordinator as a warning about a job. **Fix**: Decision 10 (2) draws that line.

Taste questions: T-29 mostly yes (one test checks three entries through one path, one mechanism); T-30 yes for most;
T-19 yes (the help lines built from entries keep their text).

## Round 3 (2026-12-05/06, the night run)

Reviewer: `rebuild-reviewer` at effort `high`, on the diff after fix round 2 (Decisions 10 and 11; 92 entries), the
gate at exit 0 (2994/2994, 745/745) and `fails-before.mjs` at exit 0 (698 tests, 9 fail at HEAD, the ninth settled by
Decision 12); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` → consistent.

Verdict: **PASS**.

Criteria: AC-1 met (20/20, run by the reviewer); AC-2, AC-4 and AC-5 met (the gate); AC-3 met (the `.fails` run after
the last code edit; Decision 12); AC-6 met (every entry of facts 1 and 6 and Decisions 7, 8, 10 and 11 in `LIMITS`,
read in code by its place; the reviewer's greps found outside it only shown lengths of hashes and dates and Limen's
own timing).

Findings, all notes; the two fix rounds are spent, so each goes to `outcome.md` → Open points (D-092), with no
further round:
1. note · observed · `OVERDUE_MS` 15 min (`src/job/quota.ts:14`) and `SEAT_RING_MS` 5 min
   (`src/runtime/sweeping.ts:69`) stay local constants, though Decision 11's reason fits the first; Decision 10 (2)
   keeps the quota's bounds out by name. Open point 9 already lists both for Adrian.
2. note · observed · the place test checks that a file reads the id and declares the named function or constant, not
   that the read lies inside that function (`status-days` names `scanJob`; the read is the module-level `RECENT_MS`
   that `scanJob` uses). Open point 10.
3. note · observed · the deadline steer's test checks two outputs of `deadlineSteer` (the time and the minutes) in
   one test (T-29). Open point 11.

Taste questions: T-29 mostly yes (the exceptions are note 3 and the u11 quiet test, which pins two entries); T-30
mostly yes; T-14 yes (no prompt sentence changed, and the files `limen init` copies carry no mark); T-10 yes; T-25
yes.
