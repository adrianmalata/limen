<!-- PL: Wynik R-190: `limen show` pokazuje w szczegółach linie `queue-wait <czas>` (z ` (diagnosed:
…)`, gdy rekord ma diagnozę) dla joba, który opuścił kolejkę startu, i `time-limit <czas>` z `route.timeout`, w tekście
i w widoku dla ludzi; odczyt `notify/herdr-prompt` i sekcja `herdr-wake` zniknęły. Linia bramki `limen seat queue`
kończy się progami `diagnose after …, fail after …`, `formatDuration` pisze pełne godziny jako `3h`, a `--result`
liczy pozostałe bajty od miejsca w surowym buforze, gdzie kończą się pokazane znaki. Poprawka F1 (runda 1): czas
zakończonego czekania w kolejce liczy jedna czysta funkcja `timeWaited` w `src/job/record.ts`, którą wołają `limen show`
i wake. Nowe testy padały przed zmianą (fails-before 11 z 46); bramka sesji głównej 3590/3590, narzędzia 800/800;
recenzja PASS w rundzie 2. Stan: done. -->

# R-190 outcome

## What was done

- Change 4, `src/job/job.ts`: `formatDuration` prints the hours alone when the minutes are 0 (`3h`, `2h`), and every
  other time as before (`59s`, `4m`, `1h30m`). A doc comment says why (Decision (1)). Its callers in other views
  (`wrapper.ts`'s `time limit` log line, `start-queue.ts`, `owner-view.ts`, `wake-text.ts`) now print a whole hour the
  same way. No test or doc pinned the old `<h>h0m` form (`git grep '[0-9]h0m'` finds nothing, before and after).
- Change 2, `src/job/listing.ts`: `recordTexts` gains `queueWait` and `timeLimit`.
  - `queueWaitText` reads `waitOf(record)`. It shows a wait that has `leftAt`: `formatDuration(leftAt - since)`, with
    ` (diagnosed: <diagnosis>)` when the record holds a diagnosis. The diagnosis is shown whole, as the `advisory`
    line shows it (Decision (4)). A job that never queued, a job that still waits, or a time that does not parse
    shows "" (Decision (2)).
  - `timeLimitText` shows `formatDuration(route.timeout)` for a number, and "" for null or absent.
  - `jobBlocks` lists `time-limit` after `model` and `queue-wait` after `scope`, both only under `detailed`.
    `detailTexts` puts both into the shown job, which only the detail builds. So both lines are `limen show`'s alone,
    and never a `limen status` row (Decision (5)).
  - The `notify/herdr-prompt` read goes: `JobEvidence.herdrWake`, its read in `readJobEvidence`, its `herdr-wake`
    section and its `herdrWake` field in the shown job.
- Change 2, `src/job/view.ts`: `ShownJob` loses `herdrWake` and gains `queueWait` and `timeLimit`, each documented as
  "Detail only". `humanDetail` drops `put("herdr-wake", …)`, puts `time-limit` after `model`, and puts `queue-wait`
  after `scope`.
- Change 3, `src/runtime/queue-report.ts`: an open, closed or settling gate's line ends with `; diagnose after <d>,
  fail after <d>`, from `startGate().limits`, in `formatDuration`'s form, in the one-line form of Decision (4). The
  off gate's line does not change (Decision (3)). The header comment and the doc comment say so.
- Change 5, `src/job/result.ts`: the bytes left are `found.size - characterBytes(found.start, n)`, where `n` is the
  number of characters shown. `characterBytes` walks the raw bytes one character at a time, as Node's
  `toString("utf8")` decodes them (the WHATWG decoder). A valid sequence is one character. Each maximal part of an
  invalid sequence is one U+FFFD of 1 to 3 bytes. The walker uses `characterLength` and `sequenceOf`; `sequenceOf`
  gives the number of continuation bytes and the range of the first one, which keeps out overlong forms, surrogates
  and code points past U+10FFFF. The doc comment of `resultView` says what the count is.
- Change 6, docs:
  - `docs/commands.md` → Inspect jobs: a new paragraph on `time-limit <duration>` and `queue-wait <duration>` (with
    ` (diagnosed: …)`), when each line is shown and when not, and the one form of every duration. The `limen seat
    queue` sentence now gives the gate line with its states and both thresholds (`diagnose after 30m, fail after 2h`
    by default), and the off gate's line.
  - `docs/jobs.md`: the `herdr-wake` sentence goes. Start queue → A long wait: `limen show` shows the kept
    `queueWait` as `queue-wait`, and `limen seat queue` names both thresholds. Limits: a sentence after the table on
    `time-limit <duration>`.
- Change 1, tests:
  - `test/cli/show.test.ts`, four new tests. (1) `queue-wait`: a wait from 09:00:00 to 09:04:12 shows
    `  queue-wait 4m`. With a diagnosis it shows `  queue-wait 4m (diagnosed: CPU 10% idle (gate 25%), memory 80% free
    (gate 20%))`. A job that never queued shows none. (2) `time-limit`: 10,800,000 ms shows `  time-limit 3h`; a null
    or absent `timeout` shows none. (3) A folder with `notify/herdr-prompt` shows neither `herdr` nor the file's text.
    This holds in the text through a pipe and in the JSON of the shown job of `renderJobDirectory(…, "detail")`, which
    the test calls in-process with `LIMEN_HOME` set to the plant's seat. (4) `--result` of 8,010 bytes of `0xFF`
    prints 8,000 U+FFFD and `[cut here: 10 more bytes; …]`. The header names the new items.
  - `test/runtime/queue-report.test.ts` (new): the default gate line ends with `; diagnose after 30m, fail after 2h`.
    A gate file with `"diagnoseAfter": "45m", "failAfter": "3h"` ends with `; diagnose after 45m, fail after 3h`. The
    off gate's line stays `start gate off (start-gate.json is "off"): detached jobs start at once`. The reading comes
    from the `LIMEN_START_READING` test knob, so the tests do not wait for the 2 s CPU sample.
  - `test/job/job.test.ts`: `formatDuration` of 10,800,000, 252,000, 5,400,000 and 59,000 ms is `3h`, `4m`, `1h30m`,
    `59s` (Decision (5): the mirror of `src/job/job.ts`).
  - Added beyond the list (see Deviations): `test/job/result.test.ts` (new), `test/job/listing.test.ts` and
    `test/job/view.test.ts`.

### Fix round 1: F1 (`ticket.md` → Decisions (6))

- `src/job/record.ts`: a new pure function `timeWaited(wait: QueueWait): number | undefined` beside `waitOf`. It
  returns the milliseconds from the wait's `since` to its `leftAt`. It returns undefined when `leftAt` is null or a
  time does not parse. Its doc comment says why it is in this module (T-25 (2)).
- `src/job/listing.ts`: `queueWaitText` calls `timeWaited(wait)` and no longer computes `leftAt - since`.
- `src/job/wake-text.ts`: `queueWaited` calls `timeWaited(record.queueWait)` and no longer computes `leftAt - since`.
  It still reads `record.queueWait`, not `waitOf`, as before. The wake's text does not change.
- `test/job/record.test.ts`: one new test. A wait from 09:00:00 to 09:04:12 gives 252,000. A wait with a null
  `leftAt` gives undefined. A wait whose `since` does not parse gives undefined. The file's header names the
  function.
- No line of `limen show`, of the wake or of the docs changes. So the tests of `queue-wait` in
  `test/cli/show.test.ts` and of the wake's queue lines in `test/job/wake-text.test.ts` and `test/hook/wake.test.ts`
  stay as they are, and pass.

## Proof

From the repository root, on 2026-12-09, after the last change (D-161 (a): the scope's tests, tsc, `check.mjs` and
Biome; the main session runs the full gate):

- AC-1: `node --test --test-reporter=tap test/cli/show.test.ts` → exit 0; 29 tests, 29 pass, 0 fail.
- AC-2 and the other new unit tests: `node --test --test-reporter=tap test/job/job.test.ts
  test/runtime/queue-report.test.ts test/job/result.test.ts` → exit 0; 8 tests, 8 pass, 0 fail.
- AC-3: `node --test --test-reporter=tap test/job/view.test.ts test/job/listing.test.ts
  test/runtime/queue-reading.test.ts` → exit 0; 19 tests, 19 pass, 0 fail.
- The scans and the other callers of `formatDuration`: `node --test --test-concurrency=4 --test-reporter=tap
  test/structure.test.ts test/registry.test.ts test/help.test.ts test/job/wake-text.test.ts
  test/runtime/wrapper.test.ts test/runtime/start-queue.test.ts` → exit 0; 222 tests, 222 pass, 0 fail. Also
  `node --test --test-concurrency=4 --test-reporter=tap test/project/owner-view.test.ts test/cli/status.test.ts
  test/job/read-only.test.ts test/job/statistics.test.ts` → exit 0; 100 tests, 100 pass, 0 fail.
- `npx tsc --noEmit` → exit 0, no output.
- AC-6: `npx biome check --error-on-warnings src/job/listing.ts src/job/view.ts src/job/result.ts src/job/job.ts
  src/runtime/queue-report.ts test/cli/show.test.ts test/runtime/queue-report.test.ts test/job/result.test.ts
  test/job/job.test.ts test/job/listing.test.ts test/job/view.test.ts` → exit 0, 11 files, no fixes.
  `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
  `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-4 and AC-5 are the main session's runs (`fails-before.mjs` on `test/cli/show.test.ts`, and `gate.mjs`). I did not
  run the full gate (D-161 (a)).

After F1, on 2026-12-09, from the repository root (D-161 (a)):

- `node --test --test-reporter=tap test/job/record.test.ts test/job/listing.test.ts test/job/view.test.ts
  test/job/wake-text.test.ts` → exit 0; 129 tests, 129 pass, 0 fail. The new test is `ok 25 - timeWaited is the
  time from a wait's since to its leftAt, …`.
- The callers' CLI and wake tests: `node --test --test-concurrency=4 --test-reporter=dot test/cli/show.test.ts
  test/hook/wake.test.ts test/job/statistics.test.ts test/runtime/start-queue.test.ts` → exit 0; 127 tests, all pass
  (127 dots, no failure).
- The scans (duplicate function names, comment identifiers): `node --test --test-reporter=dot test/structure.test.ts`
  → exit 0; 84 tests, all pass.
- `npx tsc --noEmit` → exit 0, no output.
- `npx biome check --error-on-warnings src/job/record.ts src/job/listing.ts src/job/wake-text.ts
  test/job/record.test.ts src/job/view.ts src/job/result.ts src/job/job.ts src/runtime/queue-report.ts
  test/cli/show.test.ts test/runtime/queue-report.test.ts test/job/result.test.ts test/job/job.test.ts
  test/job/listing.test.ts test/job/view.test.ts` → exit 0, 14 files, no fixes.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

The main session's runs (protocol step 4), on the tree after F1:

- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-190.gate` → exit 0: tests 3590, pass
  3590, fail 0; the tools' tests 800, pass 800 (round 1's run: 3589/3589, 800/800).
- AC-4: `node adrian-rebuild/tools/fails-before.mjs` with every new test file → exit 0, below.

## Fails before

The main session's run after fix round 1 (AC-4, with every new test file and F1's): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-190.fails test/cli/show.test.ts
test/job/job.test.ts test/runtime/queue-report.test.ts test/job/result.test.ts test/job/listing.test.ts
test/job/view.test.ts test/job/record.test.ts` → exit 0 (round 1's run: 45 tests, the same 10 without the record
file):

```
fails-before: test/cli/show.test.ts, test/job/job.test.ts, test/runtime/queue-report.test.ts, test/job/result.test.ts, test/job/listing.test.ts, test/job/view.test.ts, test/job/record.test.ts fail at HEAD (exit 1)
ℹ tests 46
ℹ pass 35
ℹ fail 11
✖ test/job/record.test.ts (SyntaxError: the module does not provide an export named 'timeWaited')
✖ the detail of a job that left the start queue shows its wait, with the diagnosis its record holds, and a job that never queued shows none
✖ the detail of a job shows the time limit its route recorded, and none for a route with a null or no timeout
✖ the detail of a job whose folder holds an older Limen's notify/herdr-prompt shows no herdr-wake, in the text and in the shown job
✖ show --result of a result of invalid UTF-8 bytes counts the bytes left from the bytes its shown characters came from
✖ formatDuration prints whole hours as the hours alone, and every other time as before
✖ the detail's shown job holds the job's wait in the start queue and its time limit, and the human view neither
✖ a cut result's bytes left end where Node's decoding of the shown characters ends, for valid and invalid sequences
✖ the human view of a job shows its time limit and its wait in the start queue, each on its own named line
✖ the gate line of seat queue ends with the wait's default thresholds, diagnose after 30m, fail after 2h
✖ the gate line of seat queue names the thresholds the seat's gate file sets
```

The listing and view tests, which the implementer wrote after the source change, fail at HEAD as well (this run).

The implementer's runs of the new tests against the unchanged source, before any edit of `src/`:

- `node --test --test-reporter=tap test/cli/show.test.ts` → exit 1; 29 tests, 25 pass, 4 fail:
  - `not ok 4 - the detail of a job that left the start queue shows its wait, …`: `+ undefined - '  queue-wait 4m'`,
    and `+ undefined - '  queue-wait 4m (diagnosed: CPU 10% idle (gate 25%), memory 80% free (gate 20%))'`.
  - `not ok 5 - the detail of a job shows the time limit its route recorded, …`: `+ undefined - '  time-limit 3h'`.
  - `not ok 6 - the detail of a job whose folder holds an older Limen's notify/herdr-prompt shows no herdr-wake, …`:
    `+ true - false` for the text and for the shown job's JSON.
  - `not ok 25 - show --result of a result of invalid UTF-8 bytes counts the bytes left …`: `+ '[cut here: -15,990
    more bytes; the whole result is …/result]' - '[cut here: 10 more bytes; the whole result is …/result]'`.
- `node --test --test-reporter=tap test/job/job.test.ts test/runtime/queue-report.test.ts test/job/result.test.ts` →
  exit 1; 8 tests, 4 pass, 4 fail:
  - `not ok 4 - formatDuration prints whole hours as the hours alone, …`: `actual: [ '3h0m', '4m', '1h30m', '59s' ]`.
  - `not ok 5 - a cut result's bytes left end where Node's decoding of the shown characters ends, …`: five of the six
    invalid sequences gave `head: false` and the wrong rest. For example, a 3-byte letter cut after 2 bytes gave rest
    `'bbbbbbbbbbbbbbbbbbbb'` for `'Abbbbbbbbbbbbbbbbbbbb'`, and an encoded surrogate gave `'bbbbbbbbbbbbbbbbbbbb'` for
    `'��bbbbbbbbbbbbbbbbbbbb'`. The 4-byte letter cut after 3 bytes passed at HEAD, since its U+FFFD came from 3 bytes,
    as many as U+FFFD takes in UTF-8. The three valid sequences passed.
  - `not ok 6` and `not ok 7` (the default and the gate file's thresholds): `+ 'start gate open: CPU 90% idle (gate
    25%), memory 80% free (gate 20%); settle 1m'` with nothing after the settle.
  - `ok 8`, the off gate's line, passes at HEAD too, as it must (it does not change).
- The two tests added to `test/job/listing.test.ts` and `test/job/view.test.ts` were written after the source change,
  so I did not run them at HEAD. At HEAD the shown job has no `queueWait` or `timeLimit`, and `humanDetail` prints no
  such line, so both fail there on their assertions. `fails-before.mjs` can confirm this on those two files.

F1's unit test, run on the round-1 tree before any edit of `src/` for F1: `node --test --test-reporter=tap
test/job/record.test.ts` → exit 1; the file fails to load, since the module has no such function yet:

```
# file:///…/test/job/record.test.ts:27
# \\ttimeWaited,
# \\t^^^^^^^^^^
# SyntaxError: The requested module '../../src/job/record.ts' does not provide an export named 'timeWaited'
not ok 1 - test/job/record.test.ts
# tests 1
# pass 0
# fail 1
```

## Gate line width (AC-7, Decision (4))

- The plant's reading in `test/runtime/queue-report.test.ts`: `start gate open: CPU 90% idle (gate 25%), memory 80%
  free (gate 20%); settle 1m; diagnose after 30m, fail after 2h`, 114 characters.
- The test plant of `test/plant.ts` (settle `1ms`, so `0s`; no reading file, so `unknown`): `start gate open: CPU
  unknown idle (gate 25%), memory unknown free (gate 20%); settle 0s; diagnose after 30m, fail after 2h`, 122
  characters.
- The seat's readings with the default gate and thresholds: 93 fixed characters, plus 11 for the defaults (`25`, `20`,
  `1m`, `30m`, `2h`), plus the state and the two values. That is 114 for an open or closed gate with 2- or 3-digit
  values, 115 to 116 with `100%`, and up to 130 for `settling 59s` with both values `unknown`. A gate file's own values
  add characters by their own length (for example `1h30m` for `30m` adds 2). The width of the seat's live line is
  computed here, not read on the seat.
- The text the line gains, `; diagnose after 30m, fail after 2h`, is 35 characters. The new name–value lines are
  `  time-limit 3h` (15) and `  queue-wait 4m` (15). The longest `queue-wait` without a diagnosis below the default
  `failAfter` is `  queue-wait 1h59m` (18). A diagnosis is printed whole (Decision (4)).

## Deviations from the ticket

- Tests added beyond Change 1, each for a mechanism of the change:
  - `test/job/result.test.ts` (new, the mirror of `src/job/result.ts`). Change 1's CLI test covers single invalid
    bytes, one character each. The walker must also count a maximal invalid part of 2 or 3 bytes as one character.
    The test calls `resultView` in-process with a valid or invalid sequence across the 8,000th character. It checks,
    with Node's own decoder as the reference, that the bytes before the counted offset decode to the shown text and
    the bytes after it to the rest. Its output at HEAD confirmed that Node decodes `ED A0 80` as three U+FFFD and
    `E2 82 41` as one U+FFFD and `A`.
  - `test/job/listing.test.ts`: the detail's shown job holds `queueWait` and `timeLimit`, and the human view holds
    neither.
  - `test/job/view.test.ts`: `humanDetail` prints `time-limit` and `queue-wait` on their own named lines.
- Where the two lines go in the list (after `model` and after `scope`) is my choice; the ticket names no place.

## Unmeasured

- The width of the gate line for the seat's live readings is computed above, not read on the seat. No `plan.md` →
  `## Measurement` ID covers it.

## Open points

- Round 1's open point on `leftAt - since` in two modules is fixed by F1 (Decisions (6)). One more copy is left:
  `queueTime` in `src/job/statistics.ts` (at HEAD, not from R-190) computes `Date.parse(wait.leftAt) -
  Date.parse(wait.since)` for `limen stats`, and also drops a negative time (`elapsed`). Decisions (6) names only
  `queueWaitText` and `queueWaited` as callers, so I did not change `statistics.ts`. It could call `timeWaited` and
  keep its own `elapsed` and its `0` for a job that never queued, with no change to `limen stats`. Review round 2
  note 1 names it too; R-138, the last ticket of `limen stats`, is done, so it stays here for the ticket that next
  rewrites `src/job/statistics.ts` (D-092).
- The herdr test calls `renderJobDirectory` in-process from a CLI test file, since `limen show` builds the shown job
  only in a terminal, and the test runs through a pipe.
