<!-- PL: Wynik R-124 (1.12, dzień): stan strażnika `main` (`.deleted`, `.failures`), którego linia czeka na
wysłanie, gdy przebieg widzi `main` albo sięga repozytorium, dostaje trzecie słowo `ended`; późniejsze wystąpienie po
wysłaniu tej linii zaczyna własną linię, a krótsze łączy się z nią (D-171, D-172). Pięć nowych testów pada na `HEAD`,
bramka sesji głównej 1661/1661; recenzja: runda 1 nieważna z powodu formy, powtórka FAIL (błąd AC-5 ticketu), runda 2
PASS. Stan: zrobione. -->

# R-124 outcome

## Done

1. `seat/main-watch.ts` (Change 1):
   - `ENDED` (`:80`), the third word. `Streak` (`:327`) and `Deletion` (`:334`) carry `ended`.
   - `Raised` (`:339`): the event a state raises, and the state's text once ended. `stateEvents` (`:391`) now returns
     one `Raised` or none per state instead of a list of at most one event. The ended text of a deletion names the tip
     its line names, so a `.deleted` with the start alone gains the held tip when it is ended (the third word needs a
     second one).
   - `over` (`:424`): a state's occurrence is over when it is ended and the alerts' record holds its event, or it
     raises none.
   - `endState` (`:439`), in a run that sees `main` (for `.deleted`) or reaches the remote (for `.failures`): it
     removes the state when its event was sent or it raises none, as at `HEAD`. Otherwise it writes the state back
     with `ended` when it is not ended yet, says `main:<kind> since <time> stays until its line is sent` as at `HEAD`,
     and raises the event.
   - `failedRun` (`:463`), new, takes the unreachable branch out of `watchProject`:
     - an ended count whose line is unsent counts no run, stays, says `the remote cannot be reached (<why>);
       main:unwatched since <time> stays until its line is sent`, and raises its event again;
     - an ended count whose line was sent is replaced by a count of one failed run since now (`countFailure` with no
       count, an atomic overwrite);
     - otherwise it counts one more run, as at `HEAD`.
   - `watchProject` (`:351`), gone branch: a deletion that is not over raises its event, as at `HEAD`. A deletion that
     is over is replaced by a new deletion with this run's time and the held tip (`startDeletion`, an atomic
     overwrite), which raises its own event. An ended deletion whose line is unsent raises that line, and the new
     deletion starts at the first run after it is sent.
   - Readers: `readStreak` (`:693`) takes `<runs> <since>` or `<runs> <since> ended`. `readDeletion` (`:727`) takes
     `<start>`, `<start> <tip>` or `<start> <tip> ended`. A form without the third word reads as not ended. Any other
     third word, or a fourth word, is refused with the message the readers gave at `HEAD`.
   - Writers: `countFailure` and `startDeletion` write through `stateLine` (`:686`). The text they write is unchanged.
   - Doc comments: the file header, `ENDED`, `Streak`, `Deletion`, `Raised`, `watchProject`, `stateEvents`, `over`,
     `endState`, `failedRun`, both readers and `startDeletion` name the `ended` form and cite D-168.
2. `test/seat/main-watch.test.ts` (Change 2). New helpers `cutOff`, `reconnect`, `failedRuns` and `recordSent`
   (`:469-482`). New tests:
   - (a) `:485`, fails at `HEAD`: a refused `deleted` line; `main` back, and that run sends the line late; `main`
     deleted again. The next run sends a second `deleted` line, keyed by its own start.
   - (b) `:511`, fails at `HEAD`: the same for a run of failures and `unwatched`. The second line is keyed by the
     first failed run after the late send, and goes out at its 15th run.
   - (c) `:537`, fails at `HEAD`: the `deleted` line is refused in three runs (`main` gone, back, gone again). The run
     that sends it keys nothing else. The next run starts a deletion with its own start, and the run after it sends
     nothing.
   - (c) for a count, `:567`, fails at `HEAD` (Deviation 1).
   - (d) `:598`, passes at `HEAD` and after: a `.deleted` holding the start alone, or the start and the tip, whose
     line the record holds. With `main` still gone, the run sends nothing and leaves the file as it was. If the file
     read as ended, the run would start a new deletion.
   - (d) `:635`, passes at `HEAD` and after: a `.failures` holding `15 <since>`, whose line the record holds. A failed
     run makes it `16 <since>`, not a new count of one.
   - `:618`, fails at `HEAD` (Deviation 1): a `.deleted` holding the start alone, ended by a run that sees `main` while
     its line is unsent, is written back as `<start> <held tip> ended`.
3. `docs/seat/README.md` (Change 3), the page that names `main/<project>.deleted` and `main/<project>.failures`:
   - `:47`: a run that sees `main` while the deletion's line is unsent adds the third word `ended`. A file an older
     release wrote has no third word and is not ended.
   - `:48`: the sentence "Until a run sees `main` again, or reaches the repository, after its line was sent, `main`
     gone again or the repository out of reach again counts as the same deletion or run of failures" is no longer
     true, and goes. In its place: the state is written back with `ended`; while its line is unsent, `main` gone
     again or the repository out of reach again raises that line again and counts no failed run; the first such run
     after the line was sent starts a new occurrence under its own time, with a line of its own. The form of
     `.failures`, with its optional `ended`, is named where the count is.
   - `:29` still holds as written ("a failed send comes again on the next run … whose state stays until its line was
     sent"), so it is unchanged.

## Proof

All commands ran from the repository root on the final tree. Following D-161 (a) and the main session's call, I ran
the tests of my scope, the type check, `check.mjs` and Biome. I did not run the full gate or `fails-before.mjs`
(AC-2, AC-3): the main session runs them.

- `node --test test/seat/main-watch.test.ts` (AC-1): exit 0; tests 30, pass 30, fail 0.
- `node --test test/seat/alerts.test.ts` (the watcher's caller, unchanged): exit 0; tests 64, pass 64, fail 0.
- `node --test test/references.test.ts test/structure.test.ts` (the repository's scans, which read the changed
  files): exit 0; tests 76, pass 76, fail 0.
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings .` (AC-4): exit 0 ("Checked 314 files … No fixes applied").
- `node adrian-rebuild/tools/check.mjs` (AC-4): exit 0.
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- AC-5 (judgment), for the reviewer:
  - A state is removed only in `endState`, when its event was sent or it raises none. An over state is replaced only
    by `startDeletion` or `countFailure`, in a run with `main` gone or the remote out of reach. So a state's event is
    raised in every run until the record holds it.
  - A new occurrence starts only when the ended state's event is in the record, so it never raises a key that was
    sent, and its own start keys its own line.
  - The older forms read as not ended: the two (d) tests.
  - The one case the chosen design still merges is Open point 1.

## Fails before

My run before the module change (step 2): the new tests against `HEAD`'s `seat/main-watch.ts`:
`node --test test/seat/main-watch.test.ts` → exit 1; tests 29, pass 25, fail 4 (the first six new tests). The test at
`:618` came after the module change. I checked it by running the file once with `HEAD`'s module copied in place
(`git show HEAD:seat/main-watch.ts`), then copied my module back, confirmed byte-identical with `cmp`. That run: exit 1;
tests 30, pass 25, fail 5. The (d) tests pass at `HEAD`, as a migration test should. The failing tests:

```
✖ D-168: main deleted again after a refused main:deleted line went out late sends a second main:deleted under its own start
✖ D-168: a run of failures after a refused main:unwatched line went out late sends a second main:unwatched under its own first run
✖ D-168: a deletion whose main:deleted line is still unsent when main goes again raises that line until it is sent, and only then starts a deletion of its own
✖ D-168: a count whose main:unwatched line is still unsent when the remote is out of reach again raises that line until it is sent, and only then starts a count of its own
✖ D-168: a .deleted with the start alone, ended by a run that sees main while its line is unsent, is written back with the held tip and ended
```

Each fails for one reason: at `HEAD` the second occurrence reuses the first one's key, already sent, so no line goes
out (or the older-form file is kept unchanged). The assertions of (a) and (b), as the output shows them:

```
    actual: { refused: 3, posts: [ 'synchronizer main:deleted 09df7272169d', 'synchronizer main:deleted 09df7272169d' ], reported: [ 'synchronizer/main/2026-11-28T03:02:00.000Z/deleted' ] },
    expected: { refused: 3, posts: [ 'synchronizer main:deleted 09df7272169d', 'synchronizer main:deleted 09df7272169d', 'synchronizer main:deleted 09df7272169d' ], reported: [ 'synchronizer/main/2026-11-28T03:02:00.000Z/deleted', 'synchronizer/main/2026-11-28T03:04:00.000Z/deleted' ] },
    actual: { refused: 3, posts: [ 'synchronizer main:unwatched', 'synchronizer main:unwatched' ], reported: [ 'synchronizer/main/2026-11-28T03:02:00.000Z/unwatched' ] },
    expected: { refused: 3, posts: [ 'synchronizer main:unwatched', 'synchronizer main:unwatched', 'synchronizer main:unwatched' ], reported: [ 'synchronizer/main/2026-11-28T03:02:00.000Z/unwatched', 'synchronizer/main/2026-11-28T03:18:00.000Z/unwatched' ] },
```

The main session's run (AC-2), after `compare --git` exited 0: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-124.fails test/seat/main-watch.test.ts` → exit 0. From that file:

```
ℹ tests 30
ℹ pass 25
ℹ fail 5
✖ failing tests:
✖ D-168: main deleted again after a refused main:deleted line went out late sends a second main:deleted under its own start (123.689359ms)
✖ D-168: a run of failures after a refused main:unwatched line went out late sends a second main:unwatched under its own first run (567.462909ms)
✖ D-168: a deletion whose main:deleted line is still unsent when main goes again raises that line until it is sent, and only then starts a deletion of its own (149.467196ms)
✖ D-168: a count whose main:unwatched line is still unsent when the remote is out of reach again raises that line until it is sent, and only then starts a count of its own (708.311131ms)
✖ D-168: a .deleted with the start alone, ended by a run that sees main while its line is unsent, is written back with the held tip and ended (73.968437ms)
fails-before: test/seat/main-watch.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

The main session's gate (AC-3): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-124.gate` →
exit 0; tests 1661, pass 1661, fail 0, 371.3 s.

## Deviations from the ticket

1. Two tests more than Change 2 lists:
   - `:567`, (c) for a count. Change 2 (c) names "an ended state", and the deletion test covers only the gone branch.
     The count's wait is a separate branch (`failedRun`: an ended, unsent count counts no run), so it gets its own
     test.
   - `:618`: Change 1 writes the state back "with a third word `ended`". A `.deleted` with the start alone has no
     second word, so it is written with the tip its line names (`<start> <held tip> ended`). Without this test, a
     malformed write there would show only as an exit 4 at the next run.
2. Details the ticket left open:
   - The journal line of an ended count that waits for its line in a run that cannot reach the remote. It still
     starts with `the remote cannot be reached`, which the D-117 test counts once per run, but it gives no run count,
     since that count does not grow.
   - No journal line of its own for an ended deletion that waits in a run with `main` gone. The gone line and the
     alerts' `not sent:` line already name it.
   - A run that cannot reach the remote leaves `.deleted` as it is and raises its event, ended or not, as at `HEAD`.
     An over deletion's event is already in the record, so nothing is sent.
   - `failedRun`, `over`, `events` and the `Raised` type. They keep `watchProject` within Biome's limits and type
     "at most one event" as one value or none.

3. AC-5 promised more than Decision 1 gives; review round 1 and its run-again each found an occurrence with no line
   of its own. D-171 and D-172 (Adrian, Q-125 and Q-126, option 1 each) amended AC-5, `## Risk` and Change 1: an
   occurrence that no run after the ended state's line was sent sees (a run of failures: fewer than 15 failed runs
   after the send) is folded into that line. The main session made the ticket's and `docs/seat/README.md`'s
   amendments; the code and tests are the implementer's, unchanged since the gate.

## Unmeasured

- `unmeasured` (`plan.md` → `## Measurement`: M-10, the gate's time, as for R-118; no M-NN covers the alert itself).
  On the seat, the sequence of (a) should ring twice: a refused `main:deleted` line, `main` back, `main` deleted
  again. Step 4.10 tries `forced` and `deleted` only, and ntfy takes each line there.

## Open points

1. The ticket's Decision 1 holds one state per file, so a new occurrence waits until the ended one's line is sent.
   One sequence therefore still gets no line of its own. Read from the code, not run:
   1. a deletion's line is refused;
   2. `main` comes back while ntfy still refuses (the state is ended);
   3. `main` is deleted, and comes back, while ntfy still refuses.
   The ended state raises the first deletion's line through steps 2 and 3, and no run in between sees `main` gone
   after that line was sent. So the second deletion starts no state of its own: the phone gets one `deleted` line
   for both. The same holds for a run of failures that both starts and ends while an ended `unwatched` line is
   refused. Each needs ntfy to refuse every send across the whole second occurrence. The ticket's Risk names the
   nearby case, a second deletion that lasts until the line is sent, whose start is then late. A fix would need a
   state file that holds two occurrences, which Decision 1 rejects. Settled by D-171 (Adrian, Q-125 option 1, after
   review round 1's blocking finding): the folded occurrence is accepted, AC-5 and `## Risk` of the ticket say so, and
   `docs/seat/README.md` names it (the main session's edit); no code change. The run-again review found the wider
   case for a run of failures (one that outlasts the send loses its runs before it); D-172 (Adrian, Q-126 option 1)
   settles it the same way: a run of failures counts only its failed runs after that line was sent, and the line
   reaches the phone while it is on (`review.md`).
2. R-118 Open point 2 is narrower now: a `.deleted` with the start alone that gets ended takes the tip held at that
   run, which is still the tip held at the deletion, since the held tip does not move while `main` is gone. A file
   in that form still reads with the held tip until a run ends it or removes it.
