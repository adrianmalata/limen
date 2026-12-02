<!-- PL: Wynik R-053 (2.12, przy `309642b`, zamknięty po dwóch rundach recenzji): każdy wpis skrzynki steer jest kopertą JSON
`{from, text}` (`coordinator` z `limen steer`, `limen-deadline` z powiadomienia wrappera przed limitem czasu), a hook
dostarcza go z prefiksem `Coordinator correction:` albo `Limen notice:`. Wpis bez poprawnej koperty, a w jobie recenzji
każdy poza `limen-deadline`, trafia bez zmian do `steer/rejected/` z linią w logu joba, a doręczanie idzie dalej;
numeracja liczy też `rejected`. `limen steer` pyta najpierw `registeredCoordinator` (NOT_COORDINATOR) i odmawia jobowi
recenzji (`STEER_REVIEWER`, kod 1); odmowa `LIMEN_GROUP_ID` usunięta. Po rundzie 1 recenzji (Decyzja 7): wpis, którego
nie da się przeczytać, też trafia do `steer/rejected/` z błędem odczytu w logu (nowy test padał przed poprawką), dwa
komentarze zawinięte, a testy odrzucenia sprawdzają doręczony wpis bez jego prefiksu; runda 2 PASS bez zmian. Bramka
sesji głównej 2287/2287 i `fails-before` zielone. -->

# R-053 outcome

## Done

1. The envelope (Change 1). `src/job/steer-inbox.ts`: an inbox entry is one JSON object `{"from": "coordinator" |
   "limen-deadline", "text": "…"}` and a newline. `enqueueSteer(jobDir, from, text)` writes it (`SteerOrigin`,
   `SteerEnvelope`); `steerEnvelope(file, text)` reads one through the boundary module's validators (`object` with
   the fields `from` and `text` only, `oneOf` the two origins, a text that is not blank), giving the envelope or
   `BAD_DATA` that names the file, the field and the expectation (T-27 (2)). The numbering counts `inbox`, `claims`,
   `delivered` and `rejected` (Decision 4); a numbered folder that is not there holds none (`missingPath`), any other
   read failure throws. `steerJobs` writes `coordinator` (`src/job/steer-delivery.ts`), the wrapper's 80 % notice
   `limen-deadline` (`src/runtime/wrapper.ts`).
2. Delivery (Change 2). `hook/steering.ts`: each entry is read by `inboxEntry`: gone → skipped; no regular file (a
   folder or a link, which is never followed) → rejected; a read that fails → rejected with its error (`expected a
   readable file, got EACCES`; round 1, F1), a read that finds the file gone → skipped; `steerEnvelope` refuses →
   rejected with its message; else the envelope. A valid one is sent as `<prefix> <text>` with `deliverAs: "steer"`, the prefix `Coordinator
   correction:` or `Limen notice:` (Decision 1); the claim's `text` holds what was sent, and the log keeps its line
   `steered: <text>`. A rejected entry is moved unchanged by `reject` to `steer/rejected/<name>` (`<name>-2`, `-3`, …
   when that name is taken, so no earlier rejected file is overwritten, Decision 2), the job's log gets one line
   `steer rejected: <why>; moved to steer/rejected/<name>`, e.g. `steer rejected: steer/inbox/0001: expected JSON, got
   "check the logs"; moved to steer/rejected/0001`, and the sweep goes on to the next entry (Decision 5).
3. Review jobs (Change 3). The hook reads its job's role once at `session_start` from the job's record
   (`readRecordSync`, Decision 3; no record field added, Decision 6); with role `reviewer` an entry whose `from` is not
   `limen-deadline` is rejected the same way (`… a review job takes only a Limen notice, from "limen-deadline", got from
   "coordinator"`). `limen steer` on a job whose record names `reviewer` refuses with `STEER_REVIEWER` (exit 1, `next`
   null): `<id> is a review job, which takes no steer, only Limen's notice before its timeout; for another focus, start
   a new review with another brief (limen spawn --review)`.
4. Only the coordinator steers (Change 4). `steerJobs` first asks `registeredCoordinator(limenRoot(cwd))` and throws
   its `NOT_COORDINATOR` (exit 1, its message names `COORDINATOR_START`); the `LIMEN_GROUP_ID` refusal is gone. The
   registry entry declares `refusals(IN_PROJECT, COORDINATOR_ONLY, JOB_WORD, ["STEER_REVIEWER"])` with its comment
   updated.
5. Texts (Change 5). `templates/registers/job.md`: "A steer arrives between tool calls. A `Coordinator correction:`
   corrects the current work and is not a new task, because your task and its ticket still set the asked outcome; a
   `Limen notice:` is information." (source comment gains A-028). The line is 206 bytes against the old 217, so every
   job role's budget test (T-09) passes with the budgets unchanged; the 15 reference files in
   `test/runtime/context-message/` were rewritten by `node --test test/rewrite-references.ts` and differ only in this
   line. `docs/commands.md` (Control running jobs) and `docs/jobs.md` (Steer, stop, and resume) describe the envelope,
   the prefixes, `steer/rejected/` with its log line, `NOT_COORDINATOR` and `STEER_REVIEWER`.
6. Tests (Change 6, Decision 6).
   - `test/hook/steering.test.ts`: an entry of each origin with its prefix; a plain-text and a forged-`from` entry
     never sent, kept unchanged in `steer/rejected/`, one log line each (also the Migration's fixture: plain text left
     before the session starts); a rejected entry does not hold the next one; an entry that cannot be read is rejected
     with the read's error and does not hold the next one (round 1, F1); a reviewer gets only the deadline notice. The
     rejection tests check which entry was delivered (`steer/delivered/` and the number sent), not its text, which the
     prefix test owns (round 1, F3).
   - `test/s4-steering.test.ts`: the steer test registers this process as the coordinator (`registerThisProcess`,
     removed after the test) and expects `Coordinator correction: one`, `… two`; a new end-to-end test drops a plain
     entry into a running worker's inbox, sees it in `steer/rejected/0001` with its log line, and then the steer that
     `limen steer` wrote, `0002`, is the one steer that reaches the engine.
   - `test/job/steer-delivery.test.ts` (new): `NOT_COORDINATOR` and `STEER_REVIEWER`, each with the shared snapshot
     unchanged (T-38), and the coordinator envelope written as `0001`.
   - `test/job/steer-inbox.test.ts` (new): the envelope's round trip, the numbering past `rejected`, `BAD_DATA` for
     plain text, an unknown origin, an unknown field and a blank text.
   - `test/cli/spawn.test.ts`: `twoRuns` registers this process before its steer (Decision 6).
   - `test/structure.test.ts`: `UNTYPED_THROWS` one lower, for the removed group refusal.

## Proof

All from the repository root on the finished tree, before review round 1:

- `node --test test/hook/steering.test.ts test/s4-steering.test.ts` (AC-1) → exit 0; 13 tests, 13 pass, 0 fail.
- `node --test test/job/steer-delivery.test.ts` (AC-2) → exit 0; 3 tests, 3 pass, 0 fail.
- `node --test --test-concurrency=4 --test-timeout=180000 test/job/steer-inbox.test.ts test/cli/spawn.test.ts
  test/structure.test.ts test/registry.test.ts test/help.test.ts test/templates.test.ts test/runtime/wrapper.test.ts
  test/runtime/context-message.test.ts test/references.test.ts test/cli/old-names.test.ts test/s3-finish-wake.test.ts
  test/cli/continue.test.ts test/job/finalize.test.ts test/job/wake-text.test.ts` (the other tests of the changed
  files and modules) → exit 0; 376 tests, 376 pass, 0 fail.
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` → exit 0 (362 files).
- `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors).
- `git grep -n 'group peer messages are informational' -- src hook` (AC-6) → exit 1.

## Review round 1

`review.md` → Round 1: PASS with four notes; fixes F1–F3 as `ticket.md` → Decision 7 sets them, none for note 4.

- F1 (note 1). `inboxEntry` of `hook/steering.ts` reads the entry in a `try`: a read that fails with a missing path
  gives no entry (the file went between `lstat` and the read), any other failure rejects the entry like an invalid
  envelope: moved to `steer/rejected/`, one log line `steer rejected: steer/inbox/<name>: expected a readable file, got
  <code>; moved to steer/rejected/<name>` (`codeOf` of `src/system-error.ts`, else the error's text), and the sweep goes
  on (Decision 5). Before, `readFileSync` threw out of `inboxEntry` and the sweep's catch-all ended the loop. New test
  in `test/hook/steering.test.ts`: "an inbox entry that cannot be read goes to steer/rejected with a log line naming
  the read's error, and the next entry is delivered" (an entry of mode 000, then a coordinator envelope; skipped under
  uid 0, where a mode does not stop a read, as in `test/cli/sweep.test.ts`). Run on the round-0 tree before the fix:
  `node --test --test-timeout=180000 test/hook/steering.test.ts` → 6 tests, 5 pass, 1 fail, that test: `actual: {
  sent: 0, delivered: [], rejected: [], log: [] }`, `expected: { sent: 1, delivered: [ '0002' ], rejected: [ '0001' ],
  log: [ 'steer rejected: steer/inbox/0001: expected a readable file, got EACCES; moved to steer/rejected/0001' ] }`.
- F2 (note 2). The first comment of `test/hook/steering.test.ts` and of `test/s4-steering.test.ts` are wrapped within
  120 columns; no added comment line of the diff is wider.
- F3 (note 3). "a rejected entry does not hold the entries after it" and "a review job gets only the Limen notice" in
  `test/hook/steering.test.ts`, and the end-to-end rejection test of `test/s4-steering.test.ts`, assert the number of
  messages sent and the names in `steer/delivered/` (`["0002"]`) instead of the delivered text; the prefix tests own
  `Coordinator correction:` and `Limen notice:` (T-29 (3)). The review job's test is among them, since it asserted the
  `Limen notice:` text too.
- Note 4: no change (Decision 7: a job's record exists before its session starts).

Runs after the fixes, from the repository root:

- `node --test test/hook/steering.test.ts test/s4-steering.test.ts` (AC-1) → exit 0; 14 tests, 14 pass, 0 fail, 0
  skipped.
- `node --test test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts` (AC-2 and the inbox module) → exit 0; 6
  tests, 6 pass, 0 fail.
- `node --test --test-concurrency=4 --test-timeout=180000 test/hook/steering.test.ts test/s4-steering.test.ts
  test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts test/structure.test.ts test/registry.test.ts` → exit 0;
  135 tests, 135 pass, 0 fail.
- `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings .` → exit 0 (362 files);
  `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors).

## Fails before

Written first and run before any code change, at `309642b` with the new and changed tests in the tree:

```
node --test --test-timeout=180000 test/hook/steering.test.ts test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts
```

→ 8 tests, 1 pass, 7 fail: the hook sent `coordinator` and `limen-deadline` as plain text, with no prefix
(`+ 'coordinator', - 'Coordinator correction: fix the test first'`; `HEAD`'s `enqueueSteer` takes the second argument
as the text), and both rejection tests failed with `ENOENT` on `steer/rejected`; `NOT_COORDINATOR` and `STEER_REVIEWER` with `a LimenError, got undefined` (the steer went
through); the envelope test with `+ 'fix the test first\n', - '{"from":"coordinator","text":"fix the test first"}\n'`;
`test/job/steer-inbox.test.ts` did not load (`SyntaxError: The requested module '../../src/job/steer-inbox.ts' does
not provide an export named 'steerEnvelope'`). The hook's rejection test was then split in two (T-29 (3)) and the
reads of `steer/rejected/` made to give none when the folder is missing, so at `HEAD` they fail on what was sent.

```
node --test --test-timeout=180000 test/s4-steering.test.ts
```

→ 8 tests, 6 pass, 2 fail: `+ 'one', + 'two', - 'Coordinator correction: one', - 'Coordinator correction: two'`, and
`the entry is in steer/rejected` (`false !== true`, after its 10 s bound).

With the finished tree, `node adrian-rebuild/tools/fails-before.mjs --out <the session's scratchpad>/R-053.fails` →
exit 0: `fails-before: test/cli/spawn.test.ts, test/hook/steering.test.ts, test/s4-steering.test.ts,
test/structure.test.ts, test/job/steer-delivery.test.ts, test/job/steer-inbox.test.ts fail at HEAD (exit 1)`; 133
tests, 122 pass, 11 fail: the four hook tests, the three of `test/job/steer-delivery.test.ts`, the file
`test/job/steer-inbox.test.ts` (its load error), the two of `test/s4-steering.test.ts`, and in `test/cli/spawn.test.ts`
"a spawn creates the job with its context.md, the reference context message of its role …", whose reference file
holds the new register line. `test/structure.test.ts` and `twoRuns`' two tests pass at `HEAD`: they change only a
ratchet's bound and a test's setup.

The main session's run (AC-3), after the gate: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-053.fails` → exit 0, the same six files fail at `HEAD` (`fails-before: exit 0`), 133
tests, 122 pass, 11 fail. After review round 1's fixes (F1's new test): exit 0, the same six files, 134 tests, 122
pass, 12 fail.

## Gate

Not run by the implementer (D-161 (a)). The main session's run (AC-4): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-053.gate` → exit 0, 2286 tests, 2286 pass, 0 fail (453.0 s); after review round 1's
fixes: exit 0, 2287 tests, 2287 pass, 0 fail (461.3 s).

## Deviations

1. `docs/setup.md` changed too, outside Change 5's two files: its list of coordinator-only commands gains `limen
   steer`, and "a steer reaches the model as it was sent" gains "after its origin, `Coordinator correction:` or `Limen
   notice:`", since both sentences would be false after this change.
2. `test/job/steer-inbox.test.ts` is new beside Change 6's three files: the tests of `src/job/steer-inbox.ts`'s
   envelope and numbering (Decision 4) are named after their module (T-29 (1)); its basename was free at `HEAD`.
3. `test/structure.test.ts`: `UNTYPED_THROWS` is lowered by one for the removed `throw new Error(` of the group
   refusal, as R-132 did for `limen watch`.
4. `highest()` of `src/job/steer-inbox.ts` gave an empty list for any read failure (`.catch(() => [])`); since the
   ticket changes that function, a folder that is not there now gives none by `missingPath` and any other failure
   throws (T-01).
5. The hook also rejects an inbox entry that is no regular file (a folder or a link), and gives a rejected entry a
   suffix when its name is taken in `steer/rejected/`: the first keeps such an entry from stopping the sweep
   (Decision 5's reason) and a link from being followed, the second keeps an earlier rejected file from being
   overwritten (Decision 2's reason).
6. The registry entry declares `IN_PROJECT` (`GROUP_CONTEXT`, `NOT_A_PROJECT`) where it declared `NOT_A_PROJECT`:
   `limenRoot` now runs for any caller before the coordinator check, and a member with an incomplete group context gets
   `GROUP_CONTEXT` there.

Readings, no departure: `steer` stays on T-38's `OUTSIDE_RUNNER` ratchet, since the ticket adds two checks to
`steerJobs` and does not rewrite the command (R-082 moves it, D-070 (2)); the `steered:` log line keeps the envelope's
text without its prefix, so `test/s3-finish-wake.test.ts`'s line for a reviewer's deadline notice holds unchanged;
`NOT_COORDINATOR` comes before the empty-message refusal ("asks R-131's function first"); `STEER_REVIEWER`'s `next`
is null (D-046 (1)), since a new review's spawn needs route flags the call does not give.

## Unmeasured

- `unmeasured`: whether the model follows a `Coordinator correction:` as a correction and takes a `Limen notice:` as
  information; no metric of `plan.md` → `## Measurement` names it (M-05, the same-task runs, counts no steers).
- The delivery through Pi 1.5.1 and the bridge is `## Deployment` 5.14 on the seat; here the fake engine shows it
  (`test/s4-steering.test.ts`, T-28 (5)).
- M-01: each job role's context message is 11 bytes shorter; here only through the budget tests (M-13), not
  `context-size.mjs`.

## Open points

1. The hook's existing recovery path (`existsSync(delivered)`) removes an inbox entry whose number was delivered
   already, with no log line; Limen's numbering never reuses such a number, so only another process's write reaches
   it, and it is never delivered.
2. A job can still write a valid `coordinator` envelope into another job's inbox (A-028's accepted risk, G2); the
   prefix and the log line show it, nothing stops it.
3. `limen steer`'s other refusals stay untyped (`UNTYPED`, exit 1): an empty message, a job not running, a dead
   process, a hook not ready (R-082).
4. At `HEAD` the numbering test fails with its file's load error, not on its own assertion; read from `HEAD`'s
   `highest`, which lists `inbox`, `claims` and `delivered` only, it would give `0004` for `0005`.
5. Settled with no change (review round 2, note 1; `review.md` → Round 2): when the move to `steer/rejected/` itself
   throws, as when a process of the account puts a regular file at that folder's path, the sweep's catch-all ends the
   loop with no log line and the later entries wait. Only deliberate interference triggers it (A-028's accepted risk);
   `limen steer` then fails loudly in the numbering, which takes only a missing folder as empty. For R-082's notes, which
   keep the hook's silent catch-all.
