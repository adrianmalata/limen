<!-- PL: Ticket R-186 (A-032; D-243 (4), (10), (11)): `limen stop <id> "done: …"` pozwala modelowi zrobić z
przerwanego joba `done` samym prefiksem tekstu powodu, a rekord nie mówi, kto ogłosił koniec. Zmiana: `limen stop <id>
--done "<powód>"` z wymaganym niepustym powodem; rekord dostaje opcjonalne pole `doneBy: "coordinator"` zapisane razem
z żądaniem stopu, więc zakończenie czyta dane, nie prefiks; powód zaczynający się od `done:` bez flagi kończy się exit 2
z `--done` w `next`; nagłówek wake, `limen show` i `limen stats` mówią, kto ogłosił `done`. Stan: ready, tryb
delegated. -->

# R-186 `limen stop --done` declares a job done

## Problem

A-032's Decision (`audit.md`): "fix — `limen stop <id> --done "<reason>"`, reason required and non-empty; the transition
to `done` goes through the transition function with `doneBy: coordinator` and the reason in the record; it triggers the
checks (A-031); land conditions are the same as for a worker's `done`; wakes and `limen stats` show who declared
`done`. A `done:` prefix in a reason no longer changes the state. Fix `docs/jobs.md`, `templates/agents.md:221`."

D-243 (4), (10), (11), quoted from `plan.md`: "(4) R-186 (M) "`limen stop --done` declares a job done": A-032 whole";
"(10) a stop reason starting `done:` exits 2 with `--done` in `next` (T-18, T-01: loud), so the prefix changes no
state; (11) the stop request carries the declared done as data, never as a text prefix (R-186's form)".

Facts at the commit of R-138 (read by the main session with `git grep` and `sed -n`, D-161 (b); the inventory
`adrian-rebuild/evidence/inventories/R-071.md` §5 at `d982cc3a`):
1. `src/job/finalize.ts`: `requestedTerminal = (reason) => reason.startsWith("done:") ? "done" : "stopped"` and
   `requestedEnd(reason)`, used by `src/job/stopping.ts` (twice: a job not yet run, and after the TERM) and by the
   wrapper's end (`src/runtime/wrapper.ts`, which reads `record.stopRequested`).
2. The record's stop request is `stopRequested: string | null` (`src/job/record.ts`), written by `stopJob`'s
   `transition(jobDir, { from: ["running"], set: { stopRequested: reason } })` before the TERM (A-052).
3. `src/registry.ts` (`name: "stop"`): the positional `reason`, "why, kept in the record; a reason that starts with
   done: records it done"; `docs/jobs.md` (the `stopped` and `needs-decision` rows) and `docs/commands.md` describe the
   prefix; `test/help.test.ts` holds the help.
4. Both `done` ends already pass the criteria run (`finalize.ts`, "Both `done` paths pass here, the engine's end and a
   `done:` stop (R-045 Decision 6)"), and a `done:` stop of a read-only role whose worktree changed ends `failed`
   (A-081); land reads a `done` record the same way whoever ended it (R-071).
5. `git grep doneBy` finds nothing in `src`, `hook`, `test` or `docs`. `templates/agents.md:221` no longer exists.

Rules: A-032, T-18 (one form of a command), T-19, T-01 (loud), T-02 (exit 2 for a usage error), T-37 (`next`), T-38,
D-079 (an optional field needs no migration).

## Change

1. Tests first, failing at the commit of R-138:
   - `test/cli/stop.test.ts`: `limen stop <id> --done "<reason>"` ends a running job `done` with `doneBy: "coordinator"`
     and the reason as its detail, and starts its criteria run as an engine's `done` does; `--done` with no reason or a
     blank one exits 2; a reason starting `done:` without `--done` exits 2, writes nothing (the snapshot is identical)
     and names `limen stop <id> --done "<the rest of the reason>"` in `next`; a plain reason still ends `stopped`; a
     read-only role's job whose worktree changed still ends `failed` under `--done`.
   - `test/job/finalize.test.ts`: the end of a stop request is read from the record's `doneBy`, not from the reason's
     text, so a reason that starts with `done:` and no `doneBy` ends `stopped`.
   - `test/job/wake-text.test.ts`: a job declared done by the coordinator has the header line `Done by: coordinator
     (<reason>)`; an engine's `done` has none.
   - `test/cli/show.test.ts`: `limen show` names `done-by coordinator` for such a job.
   - `test/cli/stats.test.ts`: `limen stats` counts the jobs declared done by the coordinator, by role.
2. `src/job/record.ts`: an optional field `doneBy: "coordinator"` (D-079), written by `stopJob` in the same transition
   as `stopRequested`; `src/job/finalize.ts`: `requestedEnd` takes the record's `doneBy` (data, D-243 (11)), and
   `requestedTerminal`'s prefix rule goes; `src/job/stopping.ts` and `src/runtime/wrapper.ts` pass it.
3. `src/commands/stop.ts` and `src/registry.ts`: the flag `--done` ("declare the job done; the reason is required"),
   the positional `reason`'s text without the prefix, and the usage error of a `done:` reason (exit 2, `next` built from
   the call's identifiers and the rest of its reason, D-046 (1)).
4. `src/job/wake-text.ts`, `src/job/listing.ts`, `src/job/statistics.ts`: the line, the field and the count.
5. `docs/jobs.md`, `docs/commands.md`, `templates/manual.md` where it names the prefix (words replace words, T-09).

## Out of scope

- Land's conditions: R-071 (done) reads a `done` record whoever ended it.
- A group's stop of its members: unchanged, it never declares done.

## Acceptance

- AC-1: `node --test test/cli/stop.test.ts` → exit 0.
- AC-2: `node --test test/job/finalize.test.ts` → exit 0.
- AC-3: `node --test test/job/wake-text.test.ts` → exit 0; `node --test test/cli/show.test.ts` → exit 0; `node --test
  test/cli/stats.test.ts` → exit 0.
- AC-4: `node --test test/help.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-186.fails test/cli/stop.test.ts
  test/job/finalize.test.ts test/job/wake-text.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-186.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/job/finalize.ts src/job/stopping.ts src/job/record.ts
  src/commands/stop.ts src/registry.ts test/cli/stop.test.ts test/job/finalize.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): no text prefix changes a job's state; a declared `done` is data in the record, shown in the wake,
  `limen show` and `limen stats`.

## Migration

None, by D-079: `doneBy` is an optional field that an older record lacks and reads as an engine's end; finished records
keep their states. A job running across the deployment whose stop request already holds a `done:` reason ends `stopped`
(the prefix no longer counts); its work stays on its branch, and the coordinator continues it or stops it again with
`--done`. The `Mig.` column of R-186's row becomes `—` (settled under D-183, Decision (2)).

## Risk

- A coordinator used to the prefix gets exit 2 with the right command in `next`, so the first try costs one call.

## Rollback

`git revert $(git log --format=%H --grep='^R-186:' adrian-rebuild)`. The older Limen's record parser refuses an unknown
field (`object(RECORD_FIELDS)`, `src/job/record.ts`), so a record that holds `doneBy` reads there as `BAD_DATA`: the
reverse step drops the field from each such record (`.limen/jobs/*/record.json` and the archive), which the outcome
names with the command that lists them (`git grep`-free: `limen status --all` after the revert names each record that
does not read).

## Decisions

- 2026-12-08 (settled by `limen-rebuild-94` under D-183 while writing this ticket from A-032 and D-243, Adrian's to
  overturn): (1) the declared done is an optional record field `doneBy: "coordinator"` written beside `stopRequested`
  in one transition, the reason staying the detail, so the end reads data (D-243 (11)) and no record changes shape;
  (2) no migration (D-079), so the row's `Mig.` becomes `—`; (3) the wake's line is `Done by: coordinator (<reason>)`,
  `limen show`'s field `done-by coordinator`, and `limen stats` counts such jobs by role, A-032's "wakes and `limen
  stats` show who declared `done`".
- 2026-12-08 (the implementer's `BLOCKED`, settled by `limen-rebuild-95` under D-183 and D-186, Adrian's to overturn):
  (4) only the project's registered coordinator may declare a job done: when `--done` is given, stop's validate asks
  `registeredCoordinator(limenRoot(cwd))` (`src/runtime/coordinator-registration.ts`), the check `limen steer` makes,
  and refuses with `NOT_COORDINATOR` (exit 1) before any write; `NOT_COORDINATOR` joins stop's declared refusals with a
  test that compares the snapshot, and the plant's `--done` tests register the test process as the coordinator. A plain
  `limen stop` and `limen group stop` stay as they are. Why: A-032's Decision writes `doneBy: coordinator`, which is
  true only when the coordinator wrote it, and Decision (3)'s wake line carries the reason, which A-008's Decision
  allows only from Limen or the coordinator, never from a job ("never text written by the job"); a job that ran
  `limen stop <its own id> --done "…"` would otherwise put its own text into the coordinator's wake under the
  coordinator's name. The check in code makes the field true by construction (z. 14), as `limen steer`'s does. The
  owner, in a shell of the account, is no coordinator either: the owner tells the coordinator, which declares it.
- 2026-12-08 (review round 1, `PASS` with four notes, `review.md`; the fix to make, settled by `limen-rebuild-95` under
  D-183, by a fresh implementer, D-220 (4)): (5) F1 (note 1): the newest stop request decides both its reason and who
  declared: a plain `limen stop` that replaces an earlier `--done` request clears `doneBy` in the same transition, so
  a reason that a caller other than the coordinator gave never ends the job `done` nor reaches a wake as `Done by:
  coordinator (…)`, and Decision (4)'s field stays true by construction; a test: a `--done` request, then a plain stop
  before the end, then the wrapper's end, ends the job `stopped` with no `doneBy` and no `Done by:` line.
