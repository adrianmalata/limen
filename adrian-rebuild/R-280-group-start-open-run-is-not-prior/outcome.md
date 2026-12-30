<!-- PL: Wynik R-280: `validateGroupStart` wymaga zakończenia członków tylko od zatrzymanych i zamkniętych uruchomień
ticketu, więc otwarte uruchomienie zapisane przez drugi, równoległy start kończy się kodem `STATE_CHANGED`, a nie
`GROUP_RUN_LIVE` (A-127). Test napisany najpierw wstawia takie uruchomienie między oba odczyty listy. Stan:
zamknięty, bramka zielona, recenzja PASS w rundzie 1. -->

# R-280 outcome

## What was done

1. `src/job/group-control.ts`: `validateGroupStart` gives `assertPriorRunsEnded` the feature's stopped or closed runs
   alone. A comment says why: an open run in that list was written by another start since the held fact was read, and the
   re-check under the lock answers it.
2. `test/cli/group.test.ts`, two tests and one helper:
   - "STATE_CHANGED: group start that another start's open run with a live member overtakes between its two lists of the
     runs exits 3, …". `pathWithRunBetweenLists` puts a `git` first on the start's PATH that moves the prepared run into
     the groups folder at the start's check that the ticket is committed, which comes after the first list and before
     the second.
   - "GROUP_RUN_LIVE: group start after a stopped or a closed run whose member still runs exits 1, …": the refusal that
     stays, which no test showed before.
3. The test of two concurrent activations is unchanged.

## Proof

- AC-1 `node --test test/cli/group.test.ts` → exit 0 (96 of 96)
- AC-2 `node --test test/job/group-events.test.ts test/hook/group-peer.test.ts` → exit 0 (37 of 37)
- AC-3 `npx tsc --noEmit` → exit 0
- AC-4 `npx biome check --error-on-warnings src test` → exit 0
- `node --test test/structure.test.ts test/references.test.ts test/doc-links.test.ts test/registry.test.ts` → exit 0 (184
  of 184), the scans of real waiting (T-31) and of refusal snapshots (T-38) among them
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0

AC-5, the evidence for the judgment:

- The new test fails before the change with `GROUP_RUN_LIVE` alone (below).
- It cannot hang: the shim's `mv` waits for nothing, and the start is one synchronous call. A start that never makes that
  check, or makes it before its first list, ends with another result, and the test fails on it.
- `assertPriorRunsEnded` is the only place where a start gives `GROUP_RUN_LIVE`, and no open run reaches it now. This part
  rests on reading the code.

## The test that failed before the change

`node --test --test-name-pattern="overtakes between|after a stopped or a closed run" test/cli/group.test.ts` with the old
filter in `src/` → exit 1 (1 of 2 pass; the test of the refusal that stays passes on both sides):

```text
✖ STATE_CHANGED: group start that another start's open run with a live member overtakes between its two lists of the runs exits 3, …
  AssertionError [ERR_ASSERTION]: group spec/features/active/F001-demo (partial-group): team-1 team (2026-11-19-f001-team-1-worker-1a2b3c4d) is not over (its state is running); run limen group status partial-group
  + actual - expected
  +   1,
  -   3,
      {
  +     class: 'refused',
  +     code: 'GROUP_RUN_LIVE',
  +     next: 'limen group status partial-group'
  -     class: 'transient',
  -     code: 'STATE_CHANGED',
  -     next: 'limen group start spec/features/active/F001-demo'
      },
```

The first draft of this test compared the run's file and folders by hand; the T-38 scan of `test/registry.test.ts`
refused it, so it compares `snapshot` now. Both forms failed before the change in the same way.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-280.fails` → exit 0:
the changed test file over HEAD's code fails in this test alone (95 of 96 pass)

```text
✖ STATE_CHANGED: group start that another start's open run with a live member overtakes between its two lists of the runs exits 3, …
```

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-280.gate` → exit 0: tests 4676, pass
4676; tool tests 882, pass 882.

## Deviations from the ticket

None. The ticket's example means, a FIFO as a `run.json`, cannot hold this read: the run's reader takes a regular file only
and waits on no pipe (`runText`, `src/job/group-registry.ts`), so the test uses a `git` on PATH. The implementer did not
run the full gate (D-161 (a)).

## Unmeasured

No `## Measurement` ID covers this change. The race itself was seen only on GitHub's runner, so its proof there is the run
for this ticket's commit.

## Open points

1. Two starts at once can still end in another refusal, `MAX_JOBS`: when the first start's team jobs already hold slots and
   `maxJobs` leaves too few for a second roster, `holdTeamSlots` refuses in validate, before the re-check. Read in the
   code, not reproduced; outside this ticket's scope.
2. The runs are ordered by `startedAt`. If the clock went back between two runs, an open run could stand before a stopped or
   closed one; the held fact would then miss it on both reads. Before the change such a run refused the start while a
   member lived; now the start would make a second open run. Read in the code, not reproduced; the ticket's Risk takes
   the newest run as the open one.
3. The other start's run is open at the second list and is stopped before this start takes the groups lock (review note 1):
   the held fact is `undefined` on both reads, so this start writes a second run while the stopped one's members may still be
   ending. It takes two starts and a stop within one start's checks; a run written after the second list and then stopped
   had this gap before. Reading the members' end inside the held fact would close it. Read in the code, not reproduced.

All three go to RM-03 of `repair-mode/plan.md` (D-092); the module `group` is off in the projects (D-265 (2)).
