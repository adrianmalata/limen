<!-- PL: Wynik R-281: tekst powiadomienia o końcu joba i stan landu, który ono
podaje, powstają dopiero w samej wysyłce, po sprawdzeniu limitu prób, a pliki własne joba są czytane przed rekordami innych
jobów (A-128). Pięć nowych testów liczy odczyty landu przez podstawiony `git` i przed zmianą nie przechodziło; szósty
pilnuje świeżości tekstu. Stan: bramka zielona, recenzja zamknięta w rundzie 2. -->

# R-281 outcome

## What was done

1. `hook/wake.ts`, `sendCompletion` (Decision 1): the wake's text and the land it states (`completionText`) are built in the
   delivery's `send`, which `claimDelivery` calls after its last check of the attempts. `send` first answers `false` while the
   sweep holds the wake back (`injectedThisSweep`), then builds the text, and answers `false` for one that fails or is empty;
   `claimDelivery` then releases the claim with no attempt spent.
2. `deliveryCallbacks` takes the message as a function, and the pending delivery keeps that function. The delivery becomes
   pending before `send`, `send` sets the text before it calls Pi, and `message_start` asks for the text only when it comes, so
   it is matched with the text that was sent.
3. `src/job/wake-text.ts`, `completionWake` (Decision 2): it reads the job's record, progress, start notice receipts, steer inbox
   and result (`ownFiles`) before the round, the land and the resume that ran, which read other jobs' records. The land comes
   from a function it calls after those reads, so the hook keeps the same land for the toast. The order and the bytes of the
   lines are unchanged. `src/job/wake-delivery.ts` is unchanged.
4. `test/hook/wake.test.ts`: six tests of A-128. The first five count the land statements with a `git` that notes each read of
   the branch's tip; two of them are Decision 3's, a job whose `result` does not read (skipped for root) and the recovery of a
   dead session's accepted claim. The older test of an EACCES on a job's result also checks now that the failed text leaves no
   claim and no attempt.

Change 2, the other wakes of a job: none builds its text from other jobs' records, so none changed.
- `sendAdvisory`: `advisoryWake` (`src/job/wake-text.ts`) passes no round and no land to `header`; its one other read of
  other jobs, `resumeThatRan` in `limitStop`, needs a `failed` record, and an advisory's job is `running`.
- `sendStart`: `startNotice` reads the given record alone.
- `sendSummary`: `summaryWake` reads no record.

## Proof

- AC-1 `node --test test/hook/wake.test.ts` → exit 0 (81 of 81)
- AC-2 `node --test test/job/wake-delivery.test.ts test/job/wake-text.test.ts` → exit 0 (46 of 46)
- AC-3 `npx tsc --noEmit` → exit 0
- AC-4 `npx biome check --error-on-warnings hook src test` → exit 0
- `node --test test/cli/stop.test.ts test/cli/show.test.ts test/runtime/queue-diagnosis.test.ts
  test/runtime/start-queue.test.ts`, the other tests that name `wake-text.ts` → exit 0 (76 of 76)
- `node --test test/structure.test.ts test/references.test.ts test/doc-links.test.ts` → exit 0 (147 of 147), the scan of
  real waiting (T-31) among them
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0

AC-5, the evidence for the judgment:

- The reads: up to `send`, a delivery reads the job's own files alone. While a claim is in flight, `claimDelivery` returns
  before `eligible`; a wake over the attempts' ceiling is released before `send`; a held one leaves `send` before the build; a
  text that fails on the job's own file fails before any other job's record is read. Open point 2 names the one text that
  still reads other jobs' records and is not sent.
- The counts: `claimDelivery` is unchanged, and a `send` that answers `false` releases the claim with no attempt, as it did for
  a held wake before. The toast and the Herdr notification are unchanged.
- No hang on failure: every wait of the new tests has the file's bound of 60 s, and each failed run before the change
  ended by its assertion.

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-281.fails` → exit 0
(`test/hook/wake.test.ts` over HEAD: 81 tests, 76 pass, 5 fail, the five named below). The implementer's:

`node --test --test-name-pattern='A-128|EACCES on a finished' test/hook/wake.test.ts` with the final tests over a copy of
HEAD made with `git archive` → exit 1 (2 of 7 pass):

```text
✖ A-128: a completion wake that was sent and whose turn has not settled is not built again by the sweeps after it
    actual: [ 1, 6 ],
    expected: [ 1, 2 ],
✖ A-128: of two owed wakes in an idle session, the one a sweep holds back is built only by the sweep that sends it
    actual: [ 0, 3 ],
    expected: [ 0, 2 ],
✖ A-128: a completion wake that another session's claim holds in flight is not built
    actual: [ [], 5 ],
    expected: [ [], 1 ],
✖ A-128: a completion wake whose text fails on the job's own result states no land at any sweep
    actual: [ [], 5 ],
    expected: [ [], 1 ],
✖ A-128: after the recovery of a dead session's accepted claim, only the wake that is sent is built
    actual: [ [ 3 ], '1\n' ],
    expected: [ [ 2 ], '1\n' ],
```

The last two failed with the same values over round 1's code, before the change of this round. The two that pass are guards,
not proofs of the fault: the wake states the land and the round as they are when it is sent, and a failed text leaves no
claim and no attempt.

## The main session's gate and measurement

- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-281.gate` → exit 0 (4682/4682, tools 882/882)
- The coordinator hook's load on the laptop, 500 small job records, a busy session, 10 s each, before → after. The runs
  before went one after another, those after side by side. The script is local (`.night/drafts/wake-load/`):

| Waiting wakes | CPU of a core | Reads a second | Longest block |
|---|---|---|---|
| 0 | 2 % → 2 % | 121 → 71 | 3 → 3 ms |
| 1 | 10 % → 2 % | 2367 → 38 | 75 → 14 ms |
| 3 | 20 % → 2 % | 6607 → 70 | 159 → 37 ms |
| 15 | 63 % → 6 % | 23192 → 265 | 802 → 129 ms |

## Deviations from the ticket

None. The full gate was not run by the implementer (D-161 (a)).

## Unmeasured

The coordinator's CPU share on the seat: `unmeasured`, M-16.

## Open points

1. A job's Herdr notification still reads the land once, in the first sweep that observes the job, also when that sweep
   holds the wake back or another session's claim holds it. The ticket keeps the notification as it is; its mark makes it
   one read per job and session.
2. A wake whose text fails each time is still tried at every sweep in which it could go, with a claim taken and released. When
   the job's own file is the cause, the try reads that job's files alone. When another job's record or folder is the cause, by
   an error other than BAD_DATA such as EACCES, the try still reads other jobs' records before it fails, as before the
   ticket (read from the code, `readableRecordSync` in `src/job/land-conditions.ts`; no test). Decision 2 covers own files only.
3. `sendProjectWake` builds its header before its claim when a sweep holds the wake back. It is no job's wake, so Change 2
   does not cover it.
