<!-- PL: Wynik R-279: `holdPending` czyta teraz najpierw nieudostępnione zmiany stanu, a potem kolejkę zdarzeń,
więc koniec workera, który sprzątanie innego procesu przenosi między tymi odczytami, nie ginie jobowi zespołu (A-126).
Test napisany najpierw trzyma odczyt kolejki na FIFO i przed zmianą nie przechodził wyłącznie przez `held`. Stan:
zamknięty, recenzja PASS w rundzie 1. -->

# R-279 outcome

## What was done

1. `src/job/group-events.ts`: `holdPending` awaits `lifecycleChanges` before `eligibleEvents`. Its comment says why: a
   sweep of another process moves a member's end from the changes to the events, so the other order can miss it (A-126).
2. `test/job/group-events.test.ts`: the test "a hold's look finds a worker's end that a sweep shares while the look reads
   the queued events", and its helper `heldRead`. The helper makes the FIFO; a child `sh` opens it to write and prints a
   line once that open returned, so the test goes on inside the look's read, with no clock. The test then runs
   `syncLifecycle`, gives the event's text and expects `{ held: true, findings: [<the finding>] }`.

## Proof

- AC-1 `node --test test/job/group-events.test.ts` → exit 0 (10 of 10)
- AC-2 `node --test test/hook/group-peer.test.ts` → exit 0 (27 of 27)
- AC-3 `npx tsc --noEmit` → exit 0
- AC-4 `npx biome check --error-on-warnings src test` → exit 0
- `node --test test/structure.test.ts test/references.test.ts test/doc-links.test.ts` → exit 0 (147 of 147), the scan of
  real waiting (T-31) among them
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0

AC-5, the evidence for the judgment:

- The order: `finishLifecycle` writes the event and its receipts before it clears the marker. An end recorded before the
  look is therefore either a change at the first read, or an event whose receipts are written, which the second read
  finds. The other sequence, a sweep that ends before the first read, rests on this reasoning; no new test holds it.
- The test alone, in a copy of the tree outside the repository: 15 of 15 runs failed with the old order, 15 of 15 passed
  with the new one.
- No hang on failure, in the same copy, each run ended with exit 1 in about 0.5 s and left no child: a look that throws
  before its reads, a look that reads no event, and a sweep that throws while the read is held.

## The test that failed before the change

`node --test test/job/group-events.test.ts` with the new test over HEAD's `src/` → exit 1 (9 of 10 pass):

```text
✖ a hold's look finds a worker's end that a sweep shares while the look reads the queued events
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    {
      findings: [
        '00000001-finding'
      ],
  +   held: false
  -   held: true
    }
```

## Deviations from the ticket

None. The full gate was not run by the implementer (D-161 (a)).

## Unmeasured

No `## Measurement` ID covers this change. Its proof on a slow machine is GitHub's run for this ticket's commit (`ticket.md`
→ Risk).

## Open points

1. The FIFO is opened to write by a child, not by the test's process: the scan of real waiting counts a test's own open
   that waits for the FIFO's other end, and a killed child leaves no thread of Node's pool blocked.
2. If that `sh` ended before it opened the FIFO, the look's own open would wait, and only a timeout of the runner
   (`--test-timeout` in `package.json`) would end the test. No case here makes it end early.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-279.fails` → exit 0:
the changed test file over HEAD's code fails in this test alone (9 of 10 pass)

```text
✖ a hold's look finds a worker's end that a sweep shares while the look reads the queued events
```

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-279.gate` → exit 0: tests 4674, pass
4674; tool tests 882, pass 882.
