<!-- PL: Wynik R-282: znak życia czekających powiadomień powstaje najwyżej co 10 s, a znacznik, który już istnieje, niczego
nie zapisuje (A-129). Trzy nowe testy przed zmianą nie przechodziły; jeden z nich porównuje cały folder `notify` joba przed
kolejnymi przebiegami haka i po nich. Stan: bramka zielona, recenzja zamknięta w rundzie 1. -->

# R-282 outcome

## What was done

1. `hook/wake.ts`: `refreshPendingClaims` writes the heartbeats of the claims in flight only when `BEAT_MS`, a third of
   `CLAIM_STALE_MS` (10 s), has passed since a sweep last wrote them. The time is one field of the session, `lastBeatAt`, which
   `resetSession` sets to 0, so a new session's first sweep starts the pace anew. The beat of a new claim, written as it
   becomes pending, is unchanged.
2. `src/job/wake-delivery.ts`, `claimMarker`: a marker that exists answers `false` before the folder is made or a temporary file
   is written. A missing one goes through the exclusive write as before, which alone decides between two processes.
3. Tests, no wait for time and no threshold of time or CPU:
   - `test/hook/wake.test.ts`: over further sweeps with a wake in flight and its beat not due, every file and folder below the
     job's `notify` keeps its inode and its modification time;
   - `test/hook/wake.test.ts`, on the mocked clock: the beat stays the same at 9,999 ms, is new at 10,000 ms, the same at
     19,999 ms and new at 20,000 ms;
   - `test/job/wake-delivery.test.ts`: `claimMarker` answers `false` for an existing marker in a folder of mode 0555 (skipped
     for root).

## Proof

- AC-1 `node --test test/hook/wake.test.ts` → exit 0 (83 of 83)
- AC-2 `node --test test/job/wake-delivery.test.ts` → exit 0 (12 of 12)
- AC-3 `npx tsc --noEmit` → exit 0
- AC-4 `npx biome check --error-on-warnings hook src test` → exit 0
- `node --test test/cli/seat-sweep.test.ts test/cli/group.test.ts test/fake-engine.test.ts test/project/limits.test.ts
  test/runtime/pi-api.test.ts`, the other tests that name the two modules → exit 0 (290 of 290)
- `node --test test/structure.test.ts test/references.test.ts test/doc-links.test.ts` → exit 0 (147 of 147)
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0

The main session's: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-282.gate` → exit 0 (4685/4685, tools 882/882); and
the ticket's measurement again, 265 jobs, 12 wakes in flight, three writers that sync 1 MiB each, three runs of each side at
once: the longest block 199, 203 and 200 ms at HEAD (R-281), 8, 7 and 17 ms with the change; the footer's reads 1.5 s and 1.0 s.

AC-5, the evidence for the judgment. What a sweep that sends nothing new and whose beats are not due does on the disk for a
wake in flight, step by step:

| Step | On the disk now |
|---|---|
| `refreshPendingClaims` | Nothing. |
| `observeEach`, `observe` | Reads: the job's record, the ready mark, `delivered`, `claims`, the attempts. |
| `notifyHerdr`, `claimMarker` | One check that the marker exists. |
| `sendCompletion` | Reads: the record, `delivered`, `claims` with each claim's `blocked`, the attempts. |
| `claimDelivery` | Reads the attempts; `mkdir` of `claims` and `delivered`, which exist, so nothing changes. |
| `recoverClaim`, in `claimDelivery` | Only for a wake that has not entered while the session is idle: reads the claim's age, `accepted` and `live`. The claim is fresh, so nothing is removed or counted. |
| The rest of `claimDelivery` | Not reached: it returns as the claim exists, before `eligible`, whose `recoverClaims` is not called. |
| An advisory's or a start notice's wake | The same `claimDelivery`; `notifyHerdr` only after a send. The job's `started` marker is one check. |
| A project's wake | `sendProjectWake` returns as its claim is pending, before `claimDelivery`. |
| `countLostWakes` | Nothing until it counts a wake as lost, after 30 s of quiet; that count is a write, as before. |

The first new test holds the table's writes for a completion wake in an idle session, `recoverClaim` included: a temporary file
in a folder moves the folder's modification time also once it is gone. The rest is read from the code. The sweep's own stamp,
`.limen/last-sweep`, is still written once in 30 s, whatever the number of wakes.

- Freshness: a claim's last beat is at most 10 s and one sweep's delay old, so a sweep may come over 19 s late before the claim
  reads stale. A late sweep writes the due beats first, before any step that recovers a claim, so the session does not recover
  its own. An unaccepted claim's age is its folder's modification time, which each beat moves too. Read from the code.
- One taker: the exclusive link is unchanged, and the check before it can only answer `false` for a marker that is there.

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-282.fails` → exit 0
(the two test files over HEAD: the three tests below fail, every other passes). The implementer's:

`node --test --test-name-pattern=A-129 test/hook/wake.test.ts test/job/wake-delivery.test.ts` with the final tests over a copy
of HEAD made with `git archive` → exit 1 (0 of 3 pass):

```text
✖ A-129: the sweeps after a wake was sent write nothing in its job's notify folder while its heartbeat is not due
  +   'claims/wake-unwritten 494902 1798714844799120506',
  -   'claims/wake-unwritten 494902 1798714844728959261',
  +   'claims/wake-unwritten/live 494906 1798714844799120506',
  -   'claims/wake-unwritten/live 494906 1798714844728959261',
  +   'herdr 494898 1798714844800777555',
  -   'herdr 494898 1798714844736776118',
✖ A-129: a wake in flight gets a new heartbeat at a third of a claim's stale age after the last one, and none before
  actual:   [ 0, 9499, 9500, 19499, 19500 ]
  expected: [ 0, 0, 10000, 10000, 20000 ]
✖ A-129: claimMarker answers false for a marker that exists in a folder that takes no write
  Error: EACCES: permission denied, open '/tmp/limen-wake-delivery-PfwH6j/notify/herdr/s1.1235065.c87f8f15c292f8cd.tmp'
```

The changed paths of the first are A-129's two writes and nothing else: the heartbeat with its claim's folder, and the folder of
the Herdr marker. In the second the times count from the first beat read, which before the change is the helper's sweep at 500 ms.

## Deviations from the ticket

None. The full gate was not run by the implementer (D-161 (a)).

## Unmeasured

The coordinator's CPU share on the seat: `unmeasured`, M-16. The longest block under a busy disk is
measured on the laptop (`## Proof`).

## Open points

1. `claimMarker` also serves the `started` marker, which `observeRunning` asks for in every sweep for each running job, so that
   repeated write is gone too, with no wake in flight.
2. The marker's temporary file lay in `notify/herdr`, which `notifyBookkeeping` does not name, so its watch event asked for one
   more sweep. Those extra sweeps should end with the write; read from the code, not measured.
3. A beat that fails is tried again after 10 s, not at the next sweep. After two failures in a row the third beat comes
   as the claim reads stale, so another session may then recover it.
4. A wake that another session's claim holds still costs a synced write in every sweep: `claimDelivery` takes its own claim
   before `eligible` refuses it. As before the ticket; it ends once that claim is stale and recovered.
