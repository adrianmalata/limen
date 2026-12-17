<!-- PL: Wynik R-257 (17.12, przy 107de210, szkic implementera): dekodowanie stdout silnika we wrapperze jest funkcją
`createStdoutDecoder` (bajty na wejściu, zdarzenia parsera na wyjściu, przecięta litera trzymana do następnego kawałka),
którą test karmi każdym cięciem, bajt po bajcie i w każdym miejscu. `finalizeJob` ma szew `beforeTransition` między
pierwszym odczytem rekordu a przejściem, więc test T-05 zapisuje pytanie tam, bez FIFO i bez sekundowego sprawdzenia
`until`; pięć fikstur testu wake zapisuje poprawny `progress.json` z `lastTool`. Stan: zamknięty; bramka zielona,
recenzja PASS w rundzie 1. -->

# R-257 outcome

Round 1 of the review: PASS, AC-1–AC-7 met, five notes, none to fix in code (`review.md`); item 4 below was made
precise after its note 4.

## What was done

1. **The wrapper's stdout decoder as a function** (Change 1). `createStdoutDecoder()` (`src/runtime/wrapper.ts`, next
   to `startEngine`) holds a `StringDecoder("utf8")` and the stream parser: `push(chunk: Buffer)` decodes the chunk and
   gives the events of the lines it completes; `flush()` gives the decoder's `end()` to the parser and then the
   parser's own flush. `runEngine` makes one decoder and passes it to `startEngine`, which feeds it the child's `data`
   chunks as `Buffer`s with no `setEncoding`; `runEngine` flushes it after the engine's end, where it flushed the parser
   before. The comment on the cut letter moved into the function's doc comment. At the stream's end the decoder gives
   the bytes of a letter the end still cuts as U+FFFD, as the stream's own decoder of `setEncoding` gave them, so the
   behaviour of the wrapper does not change.
2. **A seam of `finalizeJob` before its transition** (Change 2). `FinalizeOptions` gains
   `beforeTransition?: () => Promise<void>`, documented beside `beforeScopeEnd`: the finisher awaits it after its first
   read of the record and everything it computes from that read (the read-only check, the commit count, the scope's
   readings, the due criteria run), right before its terminal transition. None by default; no caller in `src/` sets it
   (`git grep beforeTransition -- src hook seat bin` finds only its declaration and its call in
   `src/job/finalize.ts`). The T-05 test of `test/job/finalize.test.ts` records the worker's question in that hook;
   `fifoWriter`, the FIFO of `memory.peak` and the imports only they used (`execFileSync`, `closeSync`, `constants`,
   `openSync`, `writeSync`, `dirname`, `hasCode`, `until`) went, as no other test of the file used them.
3. **Valid progress in the wake fixtures** (Change 3). `test/hook/wake.test.ts` has one constant, `THINKING`
   (`{"activity":"think","lastTool":null,"toolCalls":0}`), which the five `runningJob` calls that wrote progress without
   `lastTool` now write, and which the A-118 test writes in place of its own copy of the same text.
4. **`until`'s doc** (Change 4). `test/plant.ts` is unchanged: with `fifoWriter` gone, none of the tests this ticket
   writes or changes (the two decoder tests, the T-05 test and the five wake tests whose fixtures changed) calls
   `until`, so its one-second re-check is no wait any of them relies on, and its doc ("Nothing here waits for time to
   pass") holds for them. Other tests of `test/runtime/wrapper.test.ts` and `test/hook/wake.test.ts` still call
   `until`; the ticket leaves them out of scope.

## Fails before

Each run is from the repository root, with the test written first and `src/` still at `107de210`; `node --test` used
the default `TMPDIR`, and no test failed for want of a private one.

- Change 1, `node --test --test-name-pattern="stdout decoder" test/runtime/wrapper.test.ts` → exit 1, tests 1, fail 1:
  the function does not exist, so the file does not load.

  ```
  SyntaxError: The requested module '../../src/runtime/wrapper.ts' does not provide an export named 'createStdoutDecoder'
  ✖ test/runtime/wrapper.test.ts (336.661113ms)
  ```

- Change 2, `node --test --test-name-pattern="T-05" test/job/finalize.test.ts` → exit 1, tests 1, fail 1: the finisher at
  `107de210` has no seam, so the hook never runs, the question is never recorded, and the end is `done`.

  ```
  ✖ T-05: a done end of a worker whose question is recorded after the finisher's first read of the record ends needs-decision
    [ true, + 'done', + undefined, - 'needs-decision', - 'Q-001' ]
  ```

- `test/hook/wake.test.ts` changes only fixtures (Change 3), with no change in `src/` behind them, so its tests pass at
  `107de210` as after the change. The main session's `fails-before.mjs` run over the three changed files fails at
  HEAD by `test/runtime/wrapper.test.ts` and the T-05 test.

**The main session's run** (night of D-279): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-257.fails` → exit 0, "test/hook/wake.test.ts, test/job/finalize.test.ts,
test/runtime/wrapper.test.ts fail at HEAD (exit 1)"; of 105 tests 103 pass and 2 fail at `107de210`: the T-05 test
(actual `[true, 'done', undefined]`, expected `[true, 'needs-decision', 'Q-001']`) and the file
`test/runtime/wrapper.test.ts`, which does not load ("SyntaxError: The requested module '../../src/runtime/wrapper.ts'
does not provide an export named 'createStdoutDecoder'"); the wake tests pass there, as above.

The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-257.gate` → exit
0, tests 4594, pass 4594; the tools' tests 872 of 872. Its runs of AC-2 and AC-3 printed nothing, and a control
pattern in `src/runtime/wrapper.ts` matched, so neither pattern matches (exit 1).

### The tests break when the mechanism breaks

Two runs after the change, each with one line of `src/` changed by hand and then restored (the restore is checked by
the AC-1 run below, which passed after it).

- The T-05 test with the transition's check of the question removed, as Change 2 asks: in `finalizeJob`, the
  transition's `to: (current) => endState(end, current)` read the finisher's first read instead,
  `to: () => endState(end, record)`, so the end ignores a question recorded after that read.
  `node --test --test-name-pattern="T-05" test/job/finalize.test.ts` → exit 1, tests 1, fail 1:

  ```
  ✖ T-05: a done end of a worker whose question is recorded after the finisher's first read of the record ends needs-decision
    actual: [ true, 'done', 'Q-001' ],
    expected: [ true, 'needs-decision', 'Q-001' ],
  ```

  The question is in the record, written in the seam, and the state is `done`: the test fails for exactly the ignored
  question. Restored, the same command → exit 0, tests 1, pass 1.
- The decoder test with a decoder that drops cut bytes: `push` gave the parser `chunk.toString()` in place of
  `decoder.write(chunk)`. `node --test --test-name-pattern="stdout decoder" test/runtime/wrapper.test.ts` → exit 1,
  tests 2, pass 1, fail 1: the bytewise run gave `za�������� ���` for both events, and `cutsThatDiffer` held exactly
  the 12 cut points inside a letter (89, 91, 93, 95, 98, 99, 109, 111, 113, 115, 118, 119: one inside each two-byte
  letter and two inside the three-byte one, in the reply and in the last line). The U+FFFD test passed there, as
  `toString()` also gives U+FFFD for a letter the end cuts. Restored, the same command → exit 0, tests 2, pass 2.

## Proof

Each command once, from the repository root, after the change and the restores above. The full gate and
`fails-before.mjs` are the main session's (D-161 (a)).

| Command | Exit | Count |
| --- | --- | --- |
| `node --test test/runtime/wrapper.test.ts test/job/finalize.test.ts test/hook/wake.test.ts` (AC-1) | 0 | tests 149, pass 149, fail 0 |
| `git grep -n -F 'setEncoding("utf8")' -- src/runtime/wrapper.ts` (AC-2) | no match | no output |
| `git grep -n -F '{"activity":"think","toolCalls":0}' -- test/hook/wake.test.ts` (AC-3) | no match | no output |
| `node --test test/structure.test.ts test/runtime/stream.test.ts` (AC-4, with the parser's own tests) | 0 | tests 122 (116 + 6), pass 122, fail 0 |
| `npx tsc --noEmit` (AC-5) | 0 | — |
| `npx biome check --error-on-warnings src test` (AC-6) | 0 | 436 files checked |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files checked |

The AC-2 and AC-3 greps printed nothing: no line matches, `git grep`'s exit 1. `node --test test/structure.test.ts`
includes T-31's scan of real waiting ("no file of test/ waits in real time but the kept helpers of test/plant.ts") and
every ratchet of R-240 at its baseline; this ticket changed no baseline, since `fifoWriter`'s open did not block and so
counted in no scan.

AC-7 (judgment), the facts for it: the decoder test fails before the change (above) and cuts the stream at every byte
of it, one byte a chunk and at each of its 119 cut points, so at every byte inside each two-byte letter (ż, ó, ł, ć)
and the three-byte one (€), in a JSON line and in a last line with no line break that ends right after a whole letter,
which only the flush gives (the Risk). The T-05 test records the question in `beforeTransition`, calls no `until` and
opens no FIFO, and fails when the end ignores a question recorded after the first read. No test of this ticket sleeps,
retries or waits for a time re-check.

## Deviations

1. The decoder lives in `src/runtime/wrapper.ts`, exported for its test, not in its own file or in
   `src/runtime/stream.ts`. The ticket says "a function of `src/runtime/`"; AC-1 names `test/runtime/wrapper.test.ts`,
   T-29 (1) puts a test at its subject's module, and T-25 (2) lets a function with no policy stay in the one module
   that uses it. If the research runner takes it (Open point 1), T-25 (2) moves it to `src/runtime/stream.ts`.
2. A second decoder test, not named by the ticket: a stream that ends inside a letter gives its last line with U+FFFD
   in the letter's place. It covers the `end()` of `flush`, the one line of the decoder that the cut test does not
   reach, and keeps what `setEncoding` gave.
3. The T-05 test writes its record with no scope and no longer asserts the scope's `memoryPeakBytes`: the readings
   were the old test's way to hold the finisher, and the scope's readings have their own test ("finalizeJob writes the
   memory peak, CPU time and OOM kills of the job's scope with its terminal state").
4. The A-118 test of `test/hook/wake.test.ts` writes `THINKING` in place of its own literal of the same text, so the
   file has one valid running progress. Its content is unchanged.

## Unmeasured

None: no change of this ticket waits on the seat for a measurement. The wrapper's decoding keeps the behaviour of
`setEncoding`, and the seam is set by no caller in `src/`.

## Open points

1. The research runner (`src/research/engine-run.ts`, `watchEngine`) still decodes its engine's stdout with
   `child.stdout?.setEncoding("utf8")` and `parser.push(chunk)`, the pattern Change 1 removed from the wrapper, with no
   test that feeds it a cut letter. Not changed: the ticket names only `startEngine`. Giving it `createStdoutDecoder`
   would move the decoder to `src/runtime/stream.ts` (T-25 (2)) and its test to `test/runtime/stream.test.ts`.
2. The fake engine cuts its reply inside a four-byte letter too (`test/fake-engine.mjs`, `printReply`); the decoder
   test covers two- and three-byte letters, as the ticket says. `StringDecoder` keeps a cut four-byte letter the same
   way.
