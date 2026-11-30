<!-- PL: Wynik R-118 (noc 30.11/1.12, przy `6e7f65a`): strażnik `main` trzyma stan usunięcia (`.deleted`, teraz
`<start> <tip>`) i licznik porażek (`.failures`, od 15 przebiegów), dopóki rejestr wysłanych alertów nie ma klucza tego
wystąpienia, i do tego czasu każdy przebieg podnosi zdarzenie znowu. Alerty podają strażnikowi funkcję `sent`
zbudowaną z klucza `mainAlert`, więc klucz ma jedną regułę. Bramka sesji głównej 1642/1642, `fails-before.mjs` exit 0
(cztery nowe testy padają na HEAD), recenzja PASS w jednej rundzie. Otwarty punkt 1 (nowe usunięcie tuż po spóźnionej
wysyłce liczy się jako to samo wystąpienie) czeka na odpowiedź Adriana na Q-122. -->

# R-118 outcome

## Done

1. `seat/main-watch.ts` (Change 1):
   - `WatchInput.sent` (`:63`), `(event: MainEvent) => boolean`: whether the alerts' record of what was sent holds the
     event. Its comment cites D-146 (4) and T-25 (1).
   - `.deleted` holds `<start> <tip>`: `startDeletion` (`:661`) takes the held tip and writes both. `readDeletion`
     (`:643`) returns a `Deletion` (`:324`), `{ since, tip }`. A file with the start alone, which an older release
     wrote, reads with `tip` undefined. A third word, a start that is no ISO time, or a tip that is no commit id is a
     problem that names the file: `holds no start and tip of a deletion; remove it, and a deletion still seen rings
     again`.
   - `stateEvents` (`:376`) gives the events of the states this run read. The deletion's `deleted` is keyed by its
     start and carries its kept tip, or the held tip for a file with the start alone, as at `HEAD`. A count of 15 runs
     or more gives `unwatched`, keyed by its first run. A lower count gives none.
   - `endState` (`:397`) runs in a run that sees `main` again (for `.deleted`) or reaches the remote (for
     `.failures`). It removes the state when `sent` holds its event, or when the state raised none, which covers a
     count that never rang, as today. Otherwise the state stays and its event is raised again, and the run says
     `main of <project>: main:<kind> since <time> stays until its line is sent`.
   - `watchProject` (`:334`):
     - A run that cannot reach the remote counts the failure and raises `unwatched` from 15 runs on, as before. It
       also raises the kept deletion's `deleted` (Deviation 3).
     - A run that reaches the remote ends the count through `endState`.
     - A gone `main` raises the kept deletion's `deleted`, or starts a deletion with the held tip.
     - A seen `main` ends the deletion through `endState`, then follows the remote's tip.
     - `forced` is unchanged (`## Out of scope`).
   - Comments: the file header (`:14-15`), `WatchInput.state` and `.sent`, `Copy`, `Deletion`, `watchProject`,
     `stateEvents`, `endState`, `readDeletion` and `startDeletion` describe the rule and cite D-146 (4) (AC-3).
     `startDeletion` also cites R-118 Decision 2 for the kept tip.
2. `seat/alerts.ts` (Change 2): `alertRun` (`:273-277`) passes `sent = (event) => sender.known.has(mainAlert(event).key)`.
   The key comes only from `mainAlert` (T-25 (1)). `sender.known` is read at each call, so the watch sees the record
   as `recordFirstReads` left it.
3. `test/seat/main-watch.test.ts` (Change 3):
   - New helpers `stateFile`, `stateOf` and `lastRun` (`:97-105`). The count check of the D-117 test "a run that
     reaches the remote ends the count" now uses `stateOf`, and its assertion is unchanged.
   - `:302`, fails at `HEAD`: a `main:deleted` line ntfy refused, then `main` pushed again at the held tip. The next
     run sends `main:deleted <tip>`, keyed by the deletion's start. The run after it sends nothing and has removed
     `.deleted`.
   - `:334`, fails at `HEAD`, not in Change 3's list (Deviation 1): the line is refused twice while `main` came back on
     a descendant. The third run's line names the deletion's tip, and the held tip is the descendant (R-118 Decision 2).
   - `:353`, fails at `HEAD`, not in Change 3's list (Deviation 1): a refused `main:deleted` line goes out at the next
     run, which cannot reach the remote, keyed by the deletion's start.
   - `:375`, passes at `HEAD` and after: a `.deleted` holding a start alone keys `main:deleted` by that start and names
     the held tip.
   - `:433`, fails at `HEAD`: a `main:unwatched` line ntfy refused at the 15th run, then the remote reached. The next
     run sends it, keyed by the first failed run's time. The run after it sends nothing and has removed `.failures`.
4. `docs/seat/README.md` (Change 4):
   - `:29`: a failed send comes again on the next run. This now includes the line of a deletion or of a run of
     failures that ended meanwhile, whose state stays until its line was sent.
   - `:47`: `main/<project>.deleted` keeps the deletion's start and tip until a run sees `main` again after the line
     was sent. A file an older release wrote holds the start alone and reads with the held tip.
   - `:48`: see Deviation 2.

## Proof

All commands ran from the repository root on the final tree. Following D-161 (a), the implementer ran the tests of its
scope, the type check, `check.mjs` and Biome; AC-4 and AC-5 are the main session's runs.

- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-118.gate` (AC-5, the main session): exit 0;
  tests 1642, pass 1642, fail 0 (367.9 s); again on the final tree, after the README fix of review round 1: exit 0,
  1642/1642 (370.6 s).
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-118.fails` (AC-4, the main
  session): exit 0 (`## Fails before`).

- `node --test test/seat/main-watch.test.ts` (AC-1): exit 0; tests 23, pass 23, fail 0.
- `node --test test/seat/alerts.test.ts` (AC-2): exit 0; tests 64, pass 64, fail 0.
- `git grep -q 'D-146 (4)' -- seat/main-watch.ts` (AC-3): exit 0.
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings seat/main-watch.ts seat/alerts.ts test/seat/main-watch.test.ts
  docs/seat/README.md`: exit 0 (3 files checked).
- `npx biome check --error-on-warnings .` (AC-6): exit 0.
- `node adrian-rebuild/tools/check.mjs` (AC-6): exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- AC-7 (judgment), for the reviewer:
  - A kept state is removed only in `endState` (`seat/main-watch.ts:397`), and only when `sent` holds its event or
    the state raised none.
  - `sent` is built from `mainAlert`'s key (`seat/alerts.ts:275`); no other place builds a `main` key.
  - The older `.deleted` form reads (`:375`).
  - The docs (`docs/seat/README.md:29`, `:47`, `:48`) describe these rules.

## Fails before

The main session's run (AC-4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-118.fails` → exit 0. It ran `test/seat/main-watch.test.ts` against `HEAD`'s code:
exit 1; tests 23, pass 19, fail 4. The four new mechanism tests fail for the expected reason (the state is removed,
the line is not sent again, `reported` stays empty); the test of the older form passes, as Change 3 says it will. The
failing tests, from that file:

```
test at test/seat/main-watch.test.ts:302:1
✖ D-146: a main:deleted line ntfy refused goes out at the next run though main is back at the held tip, and then the deletion's state is removed
test at test/seat/main-watch.test.ts:334:1
✖ D-146: a main:deleted line ntfy refused while main came back on a descendant names the tip of the deletion, not the held tip
test at test/seat/main-watch.test.ts:353:1
✖ D-146: a main:deleted line ntfy refused goes out at the next run though that run cannot reach the remote
test at test/seat/main-watch.test.ts:433:1
✖ D-146: a main:unwatched line ntfy refused goes out at the next run though the remote is reached again, and then the count is removed
fails-before: test/seat/main-watch.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

The last failure's assertion, as the file shows it:

```
    actual: { refused: 3, next: 1, posts: [ 'synchronizer main:unwatched' ], reported: [], count: 'gone' },
    expected: { refused: 3, next: 2, posts: [ 'synchronizer main:unwatched', 'synchronizer main:unwatched' ], reported: [ 'synchronizer/main/2026-11-28T03:01:00.000Z/unwatched' ], count: 'gone' },
```

## Deviations from the ticket

1. Two tests more than Change 3 lists:
   - `:334` tests R-118 Decision 2, the kept tip. Without it, a line that named the held tip would pass every listed
     test, since the held tip equals the deletion's tip in each of them.
   - `:353` tests Change 1's "raises that event again in every run" for a run that cannot reach the remote
     (Deviation 3).
2. `docs/seat/README.md:48` changed too, beside `:29` and `:47`. It said that a refused deletion or run of failures "is
   sent again only while it lasts", with "the refused send's exit 3 in the journal" as "its only trace". That is no
   longer true, and AC-7 requires the docs to say what the code does. The sentence now says:
   - a refused line is sent again at the next run;
   - a deletion's or a run of failures' state stays until its line was sent, though a run sees `main` again or reaches
     the repository;
   - a deletion's line goes out also while the repository cannot be reached;
   - until a run sees `main` again, or reaches the repository, after its line was sent, `main` gone again or the
     repository out of reach again counts as the same occurrence (worded so by the main session after review round 1,
     note 2);
   - a count of 15 or more ends at the first run that reaches the repository after its line was sent.
3. A kept deletion raises `deleted` also in a run that cannot reach the remote. At `HEAD` such a run raised none
   (R-106 `outcome.md` → Open point 7). I read Change 1's "until then raises that event again in every run" as
   covering these runs. The kept state holds its start and its tip, so the line needs nothing from the remote.
4. Details the ticket left open:
   - the journal line for a kept state;
   - the message for a malformed `.deleted`, which now names the start and the tip. The ticket's Rollback quotes the
     older release's message, which this does not change;
   - `stateEvents` and `endState` as separate functions, which keep `watchProject` under Biome's cognitive-complexity
     limit (it was 27 against 25 with the events inline).
5. Against D-161 (a), I ran `npm run check` once, after the checks above, by mistake.
   - Its `tsc` and `biome check .` passed: Biome printed "Checked 314 files … No fixes applied", and the tests
     started. The test run then exited 1.
   - The tool output was cut before the summary, so the failing test is unknown. By D-130, a run whose failing test
     is unknown cannot become a D-029 finding, and this run lacked the gate's environment anyway.
   - Likely cause, not confirmed: `evidence/baseline.md` → P2. A plain `npm run check` on a stock Linux host fails the
     GitHub poller test, because `os.tmpdir()` is `/tmp` with mode 1777. The gate fixes this with a private `TMPDIR`
     (`adrian-rebuild/tools/gate-env.mjs`).
   - I did not run it again. The main session's gate is the run that counts.

## Unmeasured

- `unmeasured` (`plan.md` → `## Measurement`: M-10, the gate's time, as R-106; no M-NN covers the alert itself). On
  the seat, a `main:deleted` or `main:unwatched` line that ntfy refused should reach the phone after `main` comes back
  or the remote is reached. Step 4.10 tries `forced` and `deleted` only, and ntfy takes each line there.

## Open points

1. This is read from the code, not run: a scratch test in the OS temporary folder could not be written in this run
   (the write was denied).
   - Until a kept state's line was sent, `main` gone again, or the remote out of reach again, counts as the same
     occurrence. A gone `main` raises the kept deletion (`seat/main-watch.ts:356-357`). A failed run adds to the kept
     count (`:347`, `countFailure`). Only a run that sees `main` or reaches the remote calls `endState` (`:353`,
     `:362`).
   - So a narrow sequence still loses one line:
     1. A deletion's line is refused.
     2. `main` comes back, and that run sends the line late.
     3. `main` is deleted again before the next run.
   - The second deletion then raises the first one's key. That key is already in `reported`, so nothing is sent until
     a run sees `main` again.
   - A run of failures that starts right after a late `unwatched` send behaves the same way: it extends the old count,
     whose line was already sent.
   - At `HEAD` the same sequence loses the first line instead.
   - A fix would mark a kept state as ended when a run sees `main` again, or reaches the remote, with its line unsent:
     a third word in `.deleted` and in `.failures`, or a separate file. A later deletion or run of failures would then
     start its own occurrence. Both go beyond Change 1's `<start> <tip>`.
   - The reviewer confirmed it (round 1, note 1). It stays open here (D-092): no ticket of `## Tickets` rewrites the
     watcher; whether a fix ticket follows is Q-122 in `.night/questions.md`, for Adrian.
2. A `.deleted` in the older form (the start alone) holds no tip. If its line is refused while `main` comes back on
   another tip, a later line names the new held tip: Change 1 reads that form "with the copy's held tip as today".
   Only a deletion that the release before this one saw, and whose line was still unsent at the deployment, can be in
   that form.
