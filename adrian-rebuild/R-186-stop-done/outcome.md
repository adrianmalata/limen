<!-- PL: Wynik R-186 (A-032; D-243 (4), (10), (11)), z 8.12. `limen stop <id> --done "<powód>"`
deklaruje job jako `done`: rekord dostaje opcjonalne pole `doneBy: "coordinator"` zapisane razem z `stopRequested`
w jednym przejściu, koniec żądania stopu czyta to pole, nie prefiks powodu, `--done` bez powodu i powód zaczynający
się od `done:` bez flagi kończą się kodem 2 (`DONE_NO_REASON`, `DONE_PREFIX`), a `--done` spoza zarejestrowanego
koordynatora kodem 1 (`NOT_COORDINATOR`, Decyzja 4). Wake, `limen show` i `limen stats` mówią, kto ogłosił `done`.
Poprawka rundy 1 (F1, Decyzja 5): zwykły stop, który zastępuje wcześniejsze żądanie `--done`, usuwa `doneBy` w tym
samym przejściu (`unset` w zmianie rekordu), więc powód podany przez inny proces nigdy nie kończy joba jako `done`.
Stan: done; bramka 3561/3561,
`fails-before` 20 ze 138 na HEAD, recenzja runda 2 PASS z trzema uwagami. -->

# R-186 outcome: `limen stop --done` declares a job done

Drafted by the implementer on 2026-12-08 under D-161 (a): the tests of the ticket's scope and of the files whose code
the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-6) and the review are the main
session's. `ticket.md` → Decisions (1)–(4) are followed as written; Decision (4) answers the implementer's `BLOCKED`
(a job's own `limen stop --done` would have put its text into a wake under the coordinator's name, against A-008).
Decision (5), the fix of review round 1 (F1), was made by a fresh implementer on the same day under the same rule
(D-220 (4)), test first (Done 9); the rest of the change is as the first implementer left it.

## Done

1. **The record (Change 2, D-079).** `src/job/record.ts`: `DONE_BY = ["coordinator"]`, `DoneBy`, and the optional field
   `doneBy` beside `stopRequested` (its place in `RECORD_FIELDS` and in the serialized record), read by `stopFields`
   with `oneOf(DONE_BY)`; an older record lacks it and reads as before.
2. **The end reads data (Change 2, D-243 (11)).** `src/job/finalize.ts`: `requestedTerminal` and its prefix rule are
   gone; `requestedEnd(reason, doneBy)` gives `done` with `doneBy` when the record's `doneBy` is set, else `stopped`;
   the reason is the detail of both. `JobEnd`'s `done` carries the optional `doneBy`. The terminal transition writes
   `doneBy` and the reason as `stopRequested` for a declared done (`declaredFields`), so a job stopped before it ran,
   which gets no stop request, holds both too; they stay when the read-only check ends the job `failed` (A-081), as
   on a running job, whose stop wrote them before the TERM.
3. **The stop (Change 2, Change 3).** `src/job/stopping.ts`: `stopJob(…, again, doneBy?)`; the running job's stop
   request is `{ stopRequested, doneBy }` in one transition before the TERM; both `finalizeJob` calls pass
   `requestedEnd(reason, doneBy)`. The usage errors arise in validate, before any read (T-38 (1)): `--done` with no
   reason or a blank one, `DONE_NO_REASON`, `next` `limen stop --help`; a reason that starts with `done:` without
   `--done`, `DONE_PREFIX`, `next` the call's job word and the rest of the reason, `limen stop <job> '<rest>' --done`
   (`limenCommand`), or `limen stop --help` when no rest is left. `src/runtime/wrapper.ts`: `signalledEnding` takes the
   record (`stopRequested`, `doneBy`) at its three call sites. `src/commands/stop.ts` passes `"coordinator"` when
   `--done` is given. A group's stop of its members is unchanged (`MemberStop` passes no `doneBy`).
4. **Only the coordinator declares a done (Decision (4)).** `src/job/stopping.ts`: when `--done` is given, validate
   asks `registeredCoordinator(limenRoot(cwd))`, the check `limen steer` makes, after the usage checks and before the
   job is resolved, and throws its `NOT_COORDINATOR` (exit 1), so nothing is read of the job and nothing is written; a
   plain `limen stop` and `limen group stop` ask no one, as before.
5. **The registry (Change 3).** `src/registry.ts`: the flag `done` ("declare the job done; the reason is required")
   before the positional `reason` ("why, kept in the record"), so the usage is `limen stop <job> [--done] ["reason"]`;
   the summary is T-19 (2)'s "stop a running job; --done "reason" to declare it done" (Deviation 3); `refuses` adds
   `DONE_NO_REASON`, `DONE_PREFIX` and `COORDINATOR_ONLY` (`NOT_COORDINATOR`).
6. **The views (Change 4, Decision (3)).** `src/job/wake-text.ts`: `doneByLine`, `Done by: coordinator (<reason>)`
   after the role and round lines, for a `done` record with `doneBy` only. `src/job/listing.ts`: the detail line
   `done-by coordinator` (`doneByText`), and `ShownJob.doneBy`; `src/job/view.ts` declares it and prints it in the
   terminal view (Deviation 2). `src/job/statistics.ts`: `Done by coordinator, by role: <role> <n> · …` or `none`,
   before `Failed by kind:`, counting `done` records with `doneBy: "coordinator"` by role, the most first.
7. **Docs (Change 5, T-09).** `docs/commands.md`: the generated help line, the usage block of "Control running jobs"
   and a paragraph on `--done`, `DONE_NO_REASON`, `NOT_COORDINATOR` and `DONE_PREFIX`. `docs/jobs.md`: the `done`,
   `stopped` and `needs-decision` rows, the Stop step (the coordinator alone), the wake paragraph (`Done by:`), the
   record paragraph (`doneBy`) and the stats paragraph. `templates/manual.md` names no prefix (its one stop sentence,
   line 89, gives `limen stop <id> "<reason>"`), so it is unchanged.
8. **Tests (Change 1).** `test/cli/stop.test.ts`: four new tests ("stop --done of a running worker ends it done with
   doneBy coordinator and its reason, and runs its criteria at its tip", `DONE_NO_REASON: …`, `DONE_PREFIX: …` and
   `NOT_COORDINATOR: stop --done from a job's scope exits 1, names that scope and leaves the snapshot identical`, the
   last three comparing the shared snapshot); the wrapper-wins test passes `doneBy` through `stopJob` and asserts it;
   the read-only test uses `--done`; every `--done` test registers the test process as the coordinator
   (`registerThisProcess`); the plain-reason test is unchanged and registers no one, so a plain stop needs no
   coordinator. `test/job/finalize.test.ts`: "the end of a stop request comes from the record's doneBy, so a reason
   that starts with done: and no doneBy ends stopped"; two calls of `requestedEnd` take `"coordinator"`.
   `test/job/wake-text.test.ts`, `test/cli/show.test.ts`, `test/cli/stats.test.ts`: one new test each; the eight
   goldens of `limen stats` gain the `none` line. `test/help.test.ts`: the stop line. `test/job/criteria-runs.test.ts`:
   its one `done:` stop uses `--done` from the registered coordinator (Deviation 1).
9. **The newest request decides who declared (Decision (5), review round 1 F1).** Before, a plain stop after a `--done`
   request and before the end replaced `stopRequested` and kept `doneBy`, so a wrapper that won the end ended the job
   `done` with the plain stop's reason, which any process may give, and its wake said `Done by: coordinator (<that
   reason>)`. `src/job/record.ts`: the record's `Change` gets `unset`, the optional fields to remove, which `set`
   cannot since a spread keeps every key (`doneBy` is the one such field); `changed` builds the new record from
   `stripped(base, unset)`, so the removal is part of the same transition, under the same lock and validator, in the
   same atomic write; `transition` passes the change whole. `src/job/stopping.ts`: a running job's stop request without
   `doneBy` is `{ set: { stopRequested }, unset: ["doneBy"] }`, so a plain `limen stop` or a group's stop of its
   members removes an earlier `doneBy` in the write that records its own reason, and every finisher that reads the
   record then ends the job `stopped`; a `--done` request writes both, as before. The doc of `doneBy` in `record.ts`,
   the header of `stopping.ts`, `docs/commands.md` (the `--done` paragraph) and `docs/jobs.md` (the Stop step) say
   so. `test/cli/stop.test.ts`: "a plain stop that replaces a declared done before the end removes doneBy, so the
   wrapper ends the job stopped with its reason" (the `--done` stop and the plain stop in this process, the plain one
   in the first one's seam `signalled`; the end gate LIMEN_END_GATE (D-029) holds the wrapper until the plain stop's
   request is written, so the wrapper wins by the order of events), and the file's first line names the removal. A
   `--done` stop's own process still ends the job with the end it asked for when it wins the terminal transition
   (A-019, the first finisher wins), and its terminal transition writes its own reason and `doneBy` again (Done 2), so
   a plain stop after it can lose to it; the record then holds the coordinator's own reason under `coordinator`, so
   the field stays true (Decision (4)), and no reason of another process ends the job `done` in any order.

## Proof

After the last change, from the repository root on 2026-12-08:

- AC-1 to AC-4 with the registry's coverage scans, in one run: `node --test --test-concurrency=4
  --test-timeout=180000 test/cli/stop.test.ts test/job/criteria-runs.test.ts test/registry.test.ts test/help.test.ts
  test/job/finalize.test.ts test/job/wake-text.test.ts test/cli/show.test.ts test/cli/stats.test.ts` → exit 0;
  200 tests, 200 pass, 0 fail (after Decision (5); 199 before it). `test/cli/stop.test.ts` alone → exit 0; 13 tests,
  13 pass, 0 fail.
- After Decision (5), whose change touches `transition`'s `changed` in `record.ts`, the one writer of every record, and
  `stopping.ts`: `node --test --test-concurrency=4 --test-timeout=180000 test/cli/stop.test.ts test/job/record.test.ts
  test/job/finalize.test.ts test/runtime/wrapper.test.ts test/job/group-control.test.ts test/job/criteria-runs.test.ts
  test/structure.test.ts test/help.test.ts test/registry.test.ts test/job/wake-text.test.ts` → exit 0; 353 tests, 353
  pass, 0 fail; `test/cli/show.test.ts test/cli/stats.test.ts test/s3-finish-wake.test.ts test/s9-housekeeping.test.ts
  test/hook/wake.test.ts test/job/listing.test.ts test/runtime/start-queue.test.ts test/runtime/reap.test.ts` → exit
  0; 168 tests, 168 pass, 0 fail.
- The files whose code the change reaches, after Decision (4): `test/structure.test.ts test/job/group-control.test.ts
  test/s3-finish-wake.test.ts test/s9-housekeeping.test.ts test/job/record.test.ts test/hook/wake.test.ts
  test/runtime/wrapper.test.ts` → exit 0; 288 tests, 288 pass, 0 fail. Before Decision (4), whose change touches
  only `stopping.ts`'s validate, the registry entry and the tests above: `test/job/listing.test.ts
  test/job/view.test.ts test/job/statistics.test.ts test/job/signals.test.ts test/cli/migrate.test.ts
  test/templates.test.ts test/parser.test.ts test/final-line.test.ts`, with the files above → exit 0; 450 tests, 450
  pass; `test/runtime/start-queue.test.ts test/runtime/job-setup.test.ts test/runtime/reap.test.ts` with the wrapper's
  and s9's → exit 0; 79 tests, 79 pass.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-186.fails
  test/cli/stop.test.ts test/job/finalize.test.ts test/job/wake-text.test.ts` → exit 0; at HEAD 76 tests, 67 pass,
  9 fail (run before Decision (4); the NOT_COORDINATOR test, added after it, fails at HEAD too, below).
- AC-7: `npx biome check --error-on-warnings src/job/finalize.ts src/job/stopping.ts src/job/record.ts
  src/commands/stop.ts src/registry.ts test/cli/stop.test.ts test/job/finalize.test.ts` → exit 0 (7 files);
  `npx biome check --error-on-warnings src test` → exit 0 (397 files); `node adrian-rebuild/tools/check.mjs` → exit 0,
  "0 errors"; `npx biome check --error-on-warnings adrian-rebuild` → exit 0. Each again after Decision (5), with the
  same results.
- `npx tsc --noEmit` → exit 0, before and after Decision (5).
- AC-6, the main session's runs (D-161 (a)): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-186.gate` → exit 0, 3560/3560, tools 800/800; after review round 1's fix F1 → exit 0,
  3561/3561, tools 800/800. After review round 2: `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check
  --error-on-warnings adrian-rebuild` → exit 0.

## Fails before

The five test files against the unchanged source (`node --test --test-reporter=tap <file>`), before any source edit:

- `test/cli/stop.test.ts` → exit 1; 11 tests, 6 pass, 5 fail: the four `--done` tests end in `limen stop: unknown flag
  --done` (`BAD_ARGUMENT`, exit 2), `DONE_PREFIX` exits 0 with `{"class":"ok"}` (the prefix ended the starting job
  `done`), and the wrapper-wins test ends `stopped` (`'stopped' !== 'done'`), since the wrapper read no `doneBy`.
- `test/job/finalize.test.ts` → exit 1; 31 tests, 28 pass, 3 fail: the new test reads `[limen …] done: done: the work
  is complete` and `actual: ['done', false, false]` against `['stopped', false, true]`; the two updated tests end
  `stopped` and not `needs-decision` or `failed`.
- `test/job/wake-text.test.ts` → exit 1; 34 tests, 33 pass, 1 fail: `BAD_DATA`, `doneBy: expected one of the fields
  version, id, …, filing`.
- `test/cli/show.test.ts` → exit 1; 25 tests, 24 pass, 1 fail; `test/cli/stats.test.ts` → exit 1; 35 tests, 26 pass,
  9 fail (the eight goldens without the new line and the new count).

`fails-before.mjs` at HEAD (AC-5): the nine failing tests are the five of `stop.test.ts`, the three of
`finalize.test.ts` and the one of `wake-text.test.ts`; "fails-before: test/cli/stop.test.ts,
test/job/finalize.test.ts, test/job/wake-text.test.ts fail at HEAD (exit 1)", "fails-before: exit 0".

Decision (4), test first: `node --test --test-reporter=tap --test-name-pattern=NOT_COORDINATOR test/cli/stop.test.ts`
against the source of Done 1–3 and 5–8 without the check → exit 1; 1 test, 0 pass, 1 fail: `no final line on stderr:
it is empty`. The stop from the job's scope went through and ended the job's own scope, the stop's process with it,
so it printed no refusal; at HEAD the same test fails earlier, on `unknown flag --done`.

AC-5, the main session's run after Decision (4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-186.fails test/cli/stop.test.ts test/job/finalize.test.ts test/job/wake-text.test.ts
test/cli/show.test.ts test/cli/stats.test.ts` → exit 0 ("… fail at HEAD (exit 1)"); at `228ceaf6` with the new tests,
137 tests, 117 pass, 20 fail, the `NOT_COORDINATOR` test among them (review round 1, note 2); after F1 the same run →
exit 0, 138 tests, 118 pass, 20 fail, the F1 test passing at HEAD, where both stops are plain (review round 2, notes 2
and 3).

Decision (5), test first: `node --test --test-reporter=tap --test-timeout=180000 --test-name-pattern='a plain stop
that replaces a declared done' test/cli/stop.test.ts` against the working tree of Done 1–8, before the edits of Done 9
→ exit 1; 1 test, 0 pass, 1 fail, the review's note 1 as it reads:

```text
    + actual - expected
      {
        end: [
    +     'done',
    -     'stopped',
          'not needed',
    +     'coordinator',
    -     undefined,
          [
    +       '] done: not needed'
    -       '] stopped: not needed'
          ]
        ],
        lines: [
    +     '<id> is already done',
    +     '<id> is already done'
    -     '<id> is already stopped',
    -     '<id> is already stopped'
        ],
    +   wake: true
    -   wake: false
      }
```

The wrapper won the end, read the plain stop's reason `not needed` with the `doneBy` of the `--done` request it
replaced, ended the job `done`, and its wake said `Done by: coordinator (not needed)`. After Done 9 the same command →
exit 0; 1 test, 1 pass. At HEAD this test passes (the same command on `git archive HEAD` in the OS temporary folder,
with this `stop.test.ts` → exit 0; 1 test, 1 pass): HEAD's `stopJob` takes no `doneBy`, so both stops are plain
there, and HEAD's end comes from the newest reason's text alone. The fault came with round 1's `doneBy`, so the test
fails against that working tree, not at HEAD, and adds no failing test to AC-5's run, whose files fail at HEAD by
the tests above.

## Deviations

1. `test/job/criteria-runs.test.ts`, which `## Change` does not name: its environment test stopped a job with `"done:
   accepted"`, which now exits 2, so it passes `--done accepted` and registers the test process as the coordinator
   first (Decision (4)); its assertions are unchanged.
2. `src/job/view.ts`, which `## Change` does not name: `ShownJob` gets `doneBy` and the terminal view prints
   `done-by`, so `limen show` names it in a terminal as through a pipe (Decision (3)).
3. The summary of `stop` in the registry is T-19 (2)'s wording for it, "stop a running job; --done "reason" to declare
   it done", since `--done` now exists (D-041: a help line describes behaviour present in its commit). The help line
   is 99 characters.
4. `DONE_PREFIX`'s `next` is `limen stop <job> '<rest>' --done`: `limenCommand` puts the flags after the
   positionals for every `next`, so it parses back to the same values; the ticket writes `limen stop <id> --done
   "<rest>"`.
5. The usage errors and the coordinator check are in `stopJob`'s validate (`src/job/stopping.ts`), not in
   `src/commands/stop.ts`, by T-38 (1) (a refusal and a usage error arise only in validate) and T-26 (a command is a
   thin adapter); the command passes `doneBy`.
6. A declared done of a job that never ran writes `doneBy` and the reason in its terminal transition (Done 2), so every
   declared done holds who and why in its record (A-032), not only a running job's.
7. The test of a running worker's `--done` asserts the record and the criteria run, not the stop's printed line: in
   one run under load the wrapper won the end, and the stop then printed `<id> is already done` (A-019, the first
   finisher wins), as the plain stop's test has never asserted that line either. The line of a stop that wins is
   asserted by the read-only test, whose end gate (D-029) makes the stop win by the order of events.
8. Decision (5) says what the transition does, not how: the record's `Change` gains `unset` (Done 9), the one way a
   transition removes an optional field, since `set` merges by a spread; it lists `doneBy` alone, the one field that
   needs it, and the removal stays inside `transition`'s lock, validator and atomic write, as `writeStuck` removes
   `stuck` outside a transition. Decision (5) names no docs; `docs/commands.md` and `docs/jobs.md` gain one sentence
   each on the removal, since both describe the stop request and its `doneBy`, so they would otherwise say less than
   the code does.

## Unmeasured

- The coordinator's use of `--done` and its first call with an old `done:` reason (Risk): `unmeasured`; no metric of
  `plan.md` → `## Measurement` counts it, `limen stats`'s new line counts the declared dones on the seat, and M-05's
  same-task runs would show a `DONE_PREFIX` exit.
