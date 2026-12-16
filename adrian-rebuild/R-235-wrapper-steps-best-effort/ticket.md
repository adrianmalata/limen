<!-- PL: Ticket R-235 (etap 9, część R-082 według D-269): wrapper joba `runInternalJob` (`src/runtime/wrapper.ts`,
około 320 linii pod dwoma tłumieniami lintu „split pending”) dzieli się na nazwane kroki, a jego kanały boczne
(dopiski logu, próbki zakresu, sterowanie terminem) przechodzą przez jedną funkcję `bestEffort` z `src/side.ts` w
kształcie T-01, która zapisuje porażkę w zlewie, a nie ją połyka; porażka próbki i dopisku logu na końcu silnika nie
zamienia już joba z kodem 0 w `failed` (notatka N4). Według notatki R-231 odmowa `STEER_INBOX_FULL` wewnątrz apply
`limen steer` kończy się `STATE_CHANGED` (decyzja 1 sesji głównej). Stan: napisany 16.12 przy `20069329` (szkic z
16.12 przy `e46186d6`, sprawdzony po R-231 i R-232). -->

# R-235 The job wrapper is split into named steps, and its side channels go through one best-effort function
Vision: V-3

## Problem

- T-01 (`taste.md`), Rule: "A side channel may keep the work going only through one best-effort function, which
  records the failure in the job record or log and makes it visible in `limen status`. … Shape of the best-effort
  function: `bestEffort(sink, channel, work): Promise<T | undefined>`, where `sink` is a required `SideFailureSink`
  interface (`add`); the helper itself writes nothing. In `finalizeJob` the sink collects failures in memory, and the
  transition function writes them atomically together with the terminal state (field `sideFailures` of
  `record.json`) … Rejected shapes: a helper that writes the record itself … and a returned `{ ok }` result". Its entry
  of 2026-12-14 (D-269 (2)): the scan "counts every catch clause and every rejection handler that can end without a
  throw, outside `bestEffort` and outside an explicit absence check".
- T-27 (1): "a ticket that changes a function with a debt suppression removes it in the same ticket"; the author's
  limits (70 lines, complexity 25).
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended … 4 by §4 4 (`bestEffort` in
  `src/side.ts`)". §4 item 4: "creating T-01's `bestEffort(sink, channel, work)` in `src/side.ts` with the
  `SideFailureSink` of T-01 and moving `failLog`, finalize's `sideFailure` collection and the hooks' side writes onto
  it; the T-01 scan then allows a swallowing handler only there".
- `evidence/inventories/R-082.md` §7, row R-235: "`src/runtime/wrapper.ts` (`runInternalJob` `:122-443`, 2
  suppressions, `:413, 440`, `last()`, `:830`), `src/side.ts` if 4(b)4"; N4; E10 (2 of 7); no dependency but R-240.
- The notes of `## Tickets` this ticket takes:
  - N4 (`plan.md:4870-4874` at the inventory's commit): "the sample at the engine's end (`last()` of `scopeSamples`,
    `src/runtime/wrapper.ts`) awaits its log line with no catch, so a failed `cpu.stat` read and a failed log append at
    once reject `runInternalJob`, and `src/main.ts` ends a job whose engine exited 0 `failed`, kind `internal`; a tick
    sends the same failure to `failLog`. The end's side channel goes through the one best-effort function of T-01, as
    the tick's does."
  - R-235's note (R-240 `review.md` → Round 1, note 3): "the handler scan of `test/structure.test.ts` leaves out a
    handler only when the innermost named function around it is `bestEffort` (`enclosingFunction`), so a named helper
    inside `bestEffort` of `src/side.ts` would count. R-235, which writes `bestEffort`, keeps no named function inside
    it or makes the exclusion read every enclosing function, with a fixture."
  - R-235's note (R-231 `review.md` → Round 2, note 1, and `outcome.md` → Open points; D-092; T-38 (2)): "the wrapper's
    deadline notice (`src/runtime/wrapper.ts`, and the research run's in `src/research/engine-run.ts`) writes through
    `enqueueSteer` without the job's lock, so one that takes a job's last steer number after `limen steer`'s apply
    re-read its held free number makes `enqueueSteer` refuse inside apply, which the runner ends as
    `REFUSED_AFTER_VALIDATE` (exit 5), not `STATE_CHANGED` (exit 3); it takes a job at entry 9998. R-235, which rewrites
    the wrapper's side channels, makes the notices take the job's lock or ends that refusal in `STATE_CHANGED`, with a
    test that fails before it, or keeps it with a reason in its `outcome.md`."
- T-38 (2) (`taste.md`): a change command re-reads under a lock the facts it relied on, and a fact changed in between
  ends it in `STATE_CHANGED` (exit 3) before its first write.
- At `20069329` (as at the draft's `e46186d6`: R-231 and R-232 changed none of `src/runtime/`, `src/job/finalize.ts` or
  their tests):
  - `src/runtime/wrapper.ts` (833 lines): `runInternalJob` (`:122`) under two suppressions, `noExcessiveCognitiveComplexity`
    "split pending: internal job runner" (`:120`) and `noExcessiveLinesPerFunction` "same split as the line above"
    (`:121`); `DEBT_SUPPRESSIONS` lists both.
  - `failLog` (`:147-150`) appends `log write failed: …` to the Limen log and swallows that append's own failure
    (`.catch(() => {})`); the wrapper hands it to the log's appends (`:162`, `:367`), the TERM line (`:275`), the
    deadline steer (`:402`, `void enqueueSteer(…).catch(failLog)`), `:343` and `scopeSamples` (`:259`).
  - `scopeSamples(…).last()` (`:806-812`) awaits `logOnce` of an unread sample with no catch; `runInternalJob` awaits
    it at `:426`.
  - `src/side.ts` does not exist. `finalizeJob` (`src/job/finalize.ts`) collects side failures in an array
    (`sideFailure(channel, error)`, `:376`; `:121`, `:143`, `:166`, `:236`) and writes them with the terminal state
    (`:180`).
  - `THROWLESS_HANDLERS` counts 10 handlers in `src/runtime/wrapper.ts`.
  - `steerOperation` (`src/job/steer-delivery.ts:51`) holds in validate that a number is left (`freeNumber`) and
    re-reads it under the job's lock; its apply (`:91`) calls `enqueueSteer` (`src/job/steer-inbox.ts:45`), which
    reads `freeNumber` again and throws `inboxFull` (STEER_INBOX_FULL) before its first write, or after its loop. The
    two notices (`src/runtime/wrapper.ts:402`, `src/research/engine-run.ts:557`) call `enqueueSteer` with no lock of the
    job. The runner (`src/operation.ts`) ends a refusal thrown inside apply as `REFUSED_AFTER_VALIDATE`, and gives a
    `STATE_CHANGED` that apply throws with `next` null the command's `again` (`withAgain`).

## Change

1. **`bestEffort`.** `src/side.ts` holds T-01's `bestEffort(sink, channel, work)` and the `SideFailureSink` type: it
   runs `work`, returns its value, and on a failure adds `{ channel, error }` to `sink` and returns `undefined`; it
   writes nothing itself. Its body holds no named function, so the handler scan's exclusion of `bestEffort` covers its
   one handler (R-235's note), or the scan reads every enclosing function, with a fixture.
2. **The wrapper's side channels on it.** `failLog` goes: each side write of the wrapper (the log's appends, the TERM
   line, the deadline steer, the scope samples, the end's sample of N4) runs through `bestEffort` with a sink that the
   wrapper hands to `finalizeJob`, whose transition writes the failures with the terminal state into `sideFailures`
   (T-01), and appends one line to the Limen log while the job runs, so a tick's failure is seen at once. A failed
   end sample and a failed log append at once leave a job whose engine exited 0 `done`, with its side failures.
3. **`finalizeJob`'s collection.** Its side failures (`scope readings`, `commit count`, `log`, `criteria run`) are added
   through the same sink type, so one shape collects every side failure of a job's end.
4. **The split.** `runInternalJob` becomes named steps (the scope check, the engine's start, its run with the
   wrapper's handlers, its end and the gate, the finish) that each meet the author's limits with no `biome-ignore`;
   behaviour does not change but for Change 2. `DEBT_SUPPRESSIONS` loses both entries of `src/runtime/wrapper.ts`.
5. **Tests.** A test of `bestEffort` in a new file, `test/side.test.ts` (a failing `work` adds one entry and returns `undefined`; a passing one returns
   its value and adds none); N4's test: a job whose engine exits 0 while the end's sample read and the log append both
   fail ends `done` with its side failures in `record.json` and `limen show`; the deadline steer's failed write is a
   side failure. Each test of a mechanism fails at the commit this ticket starts from.
6. The ratchets of `test/structure.test.ts` fall by the sites removed (`THROWLESS_HANDLERS`, `DEBT_SUPPRESSIONS`,
   `CASTS`; R-240 Change 1, 2); none rises.
7. **The steer's last number (R-231's note; Decision 1).** `steerOperation`'s apply ends a STEER_INBOX_FULL that
   `enqueueSteer` throws inside it in `STATE_CHANGED` (class `transient`, `next` null, so the runner names the same
   steer), as a fact that changed after the re-read: a deadline notice took the last number. A rerun then refuses
   STEER_INBOX_FULL in validate. No other error of `enqueueSteer` changes class, and the notices keep taking no lock of
   the job. A test in `test/job/steer-delivery.test.ts` reaches the window: with every number taken after the re-read,
   the steer ends `STATE_CHANGED` naming the same steer and leaves the snapshot identical, where at `20069329` it ends
   `REFUSED_AFTER_VALIDATE`; the comment of `enqueueSteer` and of `steerOperation` says so.

## Out of scope

- The hooks' side writes (R-234), the start queue, recovery and pruning (R-236), the record reader (R-237).
- What the wrapper does on its main path: the engine's start, its scope, the stall rule, the deadline, the gate.
- The research run's own side channels (`src/research/engine-run.ts`, its `failed` list); Change 7 covers its deadline
  notice's race with a steer without changing it.

## Acceptance

- AC-1: `node --test test/runtime/wrapper.test.ts test/job/finalize.test.ts test/side.test.ts test/job/steer-delivery.test.ts
  test/cli/steer.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'biome-ignore' -e 'failLog' -- src/runtime/wrapper.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): every new test of Change 5 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); the split changes no step's order or effect, which the
  reviewer checks against the commit the ticket starts from.

## Migration

None: `sideFailures` of `record.json` exists since S1+ and keeps its shape; no file on disk changes.

## Risk

- A side write that today ends the job (N4) becomes a side failure: a write the main path needs must not move onto
  `bestEffort`; the record's terminal write stays on the main path (a failure there is exit 4, T-01).
- The wrapper's handlers share its state as `limenWake`'s did before R-233; the split keeps reads of that state fresh.
- Change 7 must catch only STEER_INBOX_FULL from `enqueueSteer`: a write failure there stays the failure it is (T-01).

## Rollback

`git revert $(git log --format=%H --grep='^R-235:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-122` under D-183 and D-186, Adrian's to overturn; R-231's note) The race of a
   deadline notice with `limen steer`'s apply ends in `STATE_CHANGED` (Change 7), not by the notices taking the job's
   lock, and is not kept. One catch in one apply covers both notices, the wrapper's and the research run's, and follows
   the existing form of a `STATE_CHANGED` that apply finds (`src/job/spawning.ts`, `src/job/group-land.ts`); a lock in
   the notices would add a lock to two timers of side channels (T-01), which would wait behind a steer's hold, for the
   same class of result. Keeping it was rejected: an honest race reported as exit 5 reads as Limen's own fault (T-02).
   Revisit when: another writer of steer numbers without the job's lock appears.
