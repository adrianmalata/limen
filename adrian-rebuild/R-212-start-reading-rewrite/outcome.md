<!-- PL: Wynik ticketu R-212 (szkic implementera): odczyt obciążenia z pliku pokrętła testowego `LIMEN_START_READING`,
którego treść jest pusta, nie jest JSON-em albo nie jest obiektem, znaczy teraz to samo co brak pliku (obie wartości
nieznane, bramka otwarta), więc job czekający w kolejce nie kończy się `internal`. Testy z faktu 3 zapisują odczyt
w całości przez nowy pomocnik `writeStartReading` z `test/plant.ts`, który woła `atomicWriteSync`. Test `readLoad` z pustym
plikiem padał przed zmianą z `SyntaxError`. Stan: zamknięty w nocy 10/11.12; bramka zielona (3865/3865, narzędzia
840/840), recenzja PASS w rundzie 1. -->

# R-212 outcome

## What was done

- Change 1 (`src/runtime/queue-reading.ts`): `readLoad` with the knob set calls a new local `knobReading(path)`, which
  parses the body through `parseJson(path, body, object())` (`src/boundary.ts`) instead of a bare `JSON.parse`. A body
  that is not JSON, or JSON that is not an object (`null`, an array, a number), gives the typed error, which reads as a
  file that cannot be read does: an empty map, both values `undefined`, the gate open. Its comment gives the reason
  (a file rewritten in place is empty for a moment, the next poll reads the new body; A-112, R-212 Decision 1). A valid
  object reads as before (`percent` of `cpuIdle` and `memoryFree`). The machine's own reading is unchanged.
- Change 2 (tests write the reading whole): `test/plant.ts` gains `writeStartReading(p, reading: Partial<Reading>)`,
  which writes `JSON.stringify(reading)` to `<p.parent>/start-reading.json` (the file the plant's `LIMEN_START_READING`
  names) through `atomicWriteSync`; the header comment lists it. Every write of the file in the files of Problem,
  fact 3, goes through it:
  - `test/runtime/wrapper.test.ts`: the sites at `:131`, `:156`, `:187`, `:191`, `:392`, `:397`, `:894` (the two local
    `reading` paths go);
  - `test/s3-finish-wake.test.ts`: `:270`, `:284`, `:293`, `:295`, `:308`, `:310`; `startReading()` goes, and `HELD`
    and `OPEN` become typed readings;
  - `test/cli/stop.test.ts:126`, `test/plant.test.ts:186`;
  - `test/s2-herdr.test.ts:101` and `:107` (the second, `"{}"`, opens the gate while the job waits; it becomes
    `writeStartReading(p, {})`).
- Change 3 (`test/runtime/queue-reading.test.ts`): the test "a start reading whose body is empty, not JSON or no object
  reads as unknown, as a missing file does": with the knob naming a file in a test seat, `readLoad` with no file, then
  with the bodies `""`, `{"cpuIdle":` and `null`, resolves each time to `{ cpuIdle: undefined, memoryFree: undefined }`.
  The file's header line names the rule.

## Proof

Run from the repository root at the working tree of this run (exit codes as the harness reported them; a non-zero
exit shows as an error there, and `node --test` exits 0 only with no failed test):

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/runtime/queue-reading.test.ts` | 0 | 12 / 12 pass |
| AC-2 `node --test test/runtime/wrapper.test.ts test/s3-finish-wake.test.ts` | 0 | 47 / 47 pass (102 s) |
| AC-3 `node --test test/runtime/start-queue.test.ts test/runtime/queue-report.test.ts test/cli/stop.test.ts test/plant.test.ts test/s2-herdr.test.ts` | 0 | 49 / 49 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings` on the eight named files | 0 | 8 files, no fixes |
| AC-6 `git grep -n "writeFileSync(reading\|writeFileSync(startReading()" -- test/runtime/wrapper.test.ts test/s3-finish-wake.test.ts` | 1 (no match, no output) | at `d2860c87`: `git grep -c` → 4 and 6 matches |
| `node --test test/structure.test.ts` (the repository's scans, T-27's `JSON.parse` count among them) | 0 | 84 / 84 pass |
| `node --test test/references.test.ts` | 0 | 4 / 4 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)). The main session's run:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-212.gate` → exit 0: 3865 of 3865, the tools
840 of 840.

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-212.fails` →
exit 0, "test/cli/stop.test.ts, test/plant.test.ts, test/runtime/queue-reading.test.ts, test/runtime/wrapper.test.ts,
test/s2-herdr.test.ts, test/s3-finish-wake.test.ts fail at HEAD (exit 1)": tests 89, pass 88, fail 1, the new
reproduction (`test/runtime/queue-reading.test.ts:140`), with `SyntaxError: Unexpected end of JSON input` at
`src/runtime/queue-reading.ts:156`. The 88 that pass at `HEAD` are the tests whose writes of the reading Change 2 moves
to `writeStartReading`, which change how a test writes the file, not what it asserts.

The implementer's run, with the new test in place and `src/runtime/queue-reading.ts` still at `HEAD`:

```
$ node --test --test-name-pattern="reads as unknown" test/runtime/queue-reading.test.ts
✖ a start reading whose body is empty, not JSON or no object reads as unknown, as a missing file does (9.935015ms)
ℹ tests 1
ℹ pass 0
ℹ fail 1

test at test/runtime/queue-reading.test.ts:140:1
✖ a start reading whose body is empty, not JSON or no object reads as unknown, as a missing file does (9.935015ms)
  SyntaxError [Error]: Unexpected end of JSON input
      at JSON.parse (<anonymous>)
      at recorded (file:///…/src/runtime/queue-reading.ts:156:19)
      at async readLoad (file:///…/src/runtime/queue-reading.ts:155:61)
      at async TestContext.<anonymous> (file:///…/test/runtime/queue-reading.test.ts:148:13)
```

Exit 1. The read of the missing file (the first `readLoad`) passed; the empty body rejected with `SyntaxError`, as
Problem, fact 1, reads the code.

## Deviations from the ticket

1. The reproduction holds a third body, `null`, beside the two of Change 3: Change 1 names "JSON but not an object",
   and at `HEAD` that body also rejects (`TypeError` on `null.cpuIdle`). It also reads the missing file first, so the
   test's "as a missing file does" is asserted, not assumed.
2. `test/s2-herdr.test.ts:107` (`"{}"` while the job waits) is not in Problem, fact 3's list; Change 2's "every write
   of `start-reading.json` in the files of Problem, fact 3" covers it, and it moves to the helper too.
3. The helper takes a typed reading (`Partial<Reading>`) and writes its JSON, not a string body: a hand-written body
   with a typo would now open the gate silently (the ticket's Risk), and a typed value cannot have one.
4. `readLoad`'s knob branch moved into `knobReading`, so its comment carries the reason beside the code it explains.

## Unmeasured

None: the change touches only the test knob's reading (kind `test`) and the tests; no metric of `plan.md` →
`## Measurement` covers it, and nothing runs on the seat.

## Open points

- `test/runtime/start-queue.test.ts:115` rewrites its own knob file (`reading.json`) with `writeFile` while a job waits
  in-process; it lies outside Change 2's files. After Change 1 an empty read there opens the gate, as the `OPEN` body it
  writes does, so the test does not depend on the moment; a later ticket may move it to an atomic write.
- T-27's `JSON.parse` ratchet (`test/structure.test.ts`, baseline 32) counts one site fewer; the baseline was already
  above the count at `HEAD`, so this run left it, as outside the ticket's files.
- The knob's other read failures (a permission error, a folder at the path) still read as unknown, as before (Out of
  scope: the read's own handler is unchanged); review note 1 names its catch-all (T-01) for the ticket that next
  rewrites `readLoad`.
