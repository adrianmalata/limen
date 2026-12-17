<!-- PL: Ticket R-257 (etap 9, z podziału R-082 przez D-278): dwa oczekiwania w testach dostają deterministyczne szwy.
Dekodowanie stdout silnika we wrapperze staje się funkcją, którą test karmi pociętymi kawałkami; `finalizeJob` dostaje
szew między pierwszym odczytem rekordu a przejściem, więc test T-05 nie czeka na sekundowe sprawdzenie `until`; pięć
fikstur testu wake zapisuje poprawny `progress.json`. Stan: napisany 17.12 przy `031271bf`, `ready`. -->

# R-257 Two waits get seams: the wrapper's decoder is a function, `finalizeJob` has a seam before its transition, and the wake fixtures write valid progress
Vision: V-9

## Problem

- D-278 (1): R-257 takes R-246's notes (2) and (3) and R-252's item (5) from R-082's notes in `## Tickets`
  ("R-082 (R-246 `outcome.md` → Open points 1–3; R-246 review round 1 notes 6 and 7; D-092): three waits in tests that
  only a change in `src/` removes"), quoted:
  - (2) "The fake engine no longer pauses between the pieces of a line cut inside a multi-byte letter, so the end-to-end
    runs seldom exercise the wrapper's decoder: the wrapper's stdout handling (`setEncoding` and `parser.push`) as a
    function a test feeds cut chunks proves it deterministically."
  - (3) "The T-05 test of `test/job/finalize.test.ts` ends on `until`'s one-second re-check, since the finisher's open
    of `memory.peak` raises no file event: a seam of `finalizeJob` between its first read of the record and its
    transition (as `beforeScopeEnd` is after it) makes it an event, and `until`'s doc ("Nothing here waits for time to
    pass") is true again."
  - (5) "R-252 review round 1 note 3: five tests of `test/hook/wake.test.ts` write `progress.json` without the
    `lastTool` the progress validator requires, so each sweep writes a damage where the test means a valid running job;
    their fixtures write a valid progress."
- The code at `031271bf`:
  - `startEngine` (`src/runtime/wrapper.ts`): `child.stdout?.setEncoding("utf8")` and
    `child.stdout?.on("data", (chunk: string) => applyEvents(engine, parser.push(chunk)))`, inline, with the comment
    "A pipe can cut a multi-byte UTF-8 letter between two chunks; the stream's decoder keeps the cut bytes for the next
    one". No test feeds that path a cut letter.
  - `FinalizeOptions` (`src/job/finalize.ts`) has `beforeScopeEnd` (after the transition) and no hook before it. The
    T-05 test ("a done end of a worker whose question is recorded after the finisher's first read of the record ends
    needs-decision", `test/job/finalize.test.ts`) makes `memory.peak` a FIFO and opens it to write through
    `fifoWriter`, which waits with `until(dirname(path), open, signal)`: a reader's open of a FIFO raises no file event,
    so the wait ends on `until`'s one-second re-check (`test/plant.ts`).
  - `test/hook/wake.test.ts` writes `'{"activity":"think","toolCalls":0}\n'` as a running job's progress in five
    `runningJob` calls; the progress validator (`src/job/record.ts`, `object(["activity", "lastTool", "toolCalls"])`)
    requires `lastTool` (`string | null`).
- T-31 (4) (no real waiting in tests) and R-246's scan hold the count of waits at zero; these two waits pass that scan
  and still wait on time or on a path no test drives.

## Change

1. **The wrapper's stdout decoder as a function.** The decoding of the engine's stdout (bytes in, the parser's events
   out, a multi-byte letter cut between two chunks kept for the next) moves out of `startEngine` into a function of
   `src/runtime/` that takes chunks as `Buffer`s; `startEngine` feeds it the child's `data` chunks, with no
   `setEncoding`. A test feeds it a line cut inside a two-byte and a three-byte UTF-8 letter, one byte per chunk and
   at each cut point, and asserts the events equal those of the whole line; it fails at the start commit (the function
   does not exist). The comment on the cut letter moves with the code.
2. **A seam of `finalizeJob` before its transition.** `FinalizeOptions` gains an optional hook that the finisher awaits
   after its first read of the record and before its terminal transition, none by default, documented beside
   `beforeScopeEnd`. The T-05 test records the worker's question in that hook instead of through the FIFO of
   `memory.peak`; `fifoWriter` and the FIFO go if no other test uses them. The test still fails if the finisher's
   end ignores a question recorded after its first read (`outcome.md` shows it failing with the transition's check of
   the question removed by hand, then restored).
3. **Valid progress in the wake fixtures.** Every `progress.json` that `test/hook/wake.test.ts` writes for a running job
   holds `lastTool` (`null` where the job used no tool), so a sweep reads a valid running job.
4. `until`'s doc comment (`test/plant.ts`) stays true; its one-second re-check is no wait any test relies on for this
   ticket's tests.

## Out of scope

- An injectable clock for Limen's wall-clock limits and the spawn's handshake bound (R-246's note (1), R-252's item
  (4)): R-258 (D-278).
- Any other test's FIFO, and the other users of `until`.

## Acceptance

- AC-1: `node --test test/runtime/wrapper.test.ts test/job/finalize.test.ts test/hook/wake.test.ts` → exit 0.
- AC-2: `git grep -n -F 'setEncoding("utf8")' -- src/runtime/wrapper.ts` → exit 1 (no match).
- AC-3: `git grep -n -F '{"activity":"think","toolCalls":0}' -- test/hook/wake.test.ts` → exit 1 (no match).
- AC-4: `node --test test/structure.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src test` → exit 0.
- AC-7 (judgment): the decoder test of Change 1 fails before the change and covers a cut at every byte of a multi-byte
  letter; the T-05 test of Change 2 records the question at the seam, ends without `until`'s re-check, and still fails
  when the finisher ignores a question recorded after its first read; no test of this ticket sleeps or retries (T-31).

## Migration

None: no on-disk format, command or hook changes.

## Risk

- The decoder now runs outside the stream's own `setEncoding`; a decoder that drops the cut bytes at the end of the
  stream would lose a last partial letter. Node's `StringDecoder` keeps them until `end()`; the test of Change 1
  includes a stream that ends right after a whole letter.
- A hook that a caller awaits before the transition holds the job's end for as long as it runs; none is set outside
  tests.

## Rollback

`git revert $(git log --format=%H --grep='^R-257:' adrian-rebuild --)`.

## Decisions
