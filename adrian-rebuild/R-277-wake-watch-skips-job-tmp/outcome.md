<!-- PL: Wynik R-277: obserwacja folderu `.limen/jobs` w hooku budzenia pomija folder tymczasowy każdego joba, także joba
utworzonego po starcie, więc pliki cache Node'a z testów nie dają koordynatorowi zdarzeń. Test napisany najpierw czyta
uchwyty inotify folderów i sprawdza, że późniejszy job nadal budzi przez zdarzenie. Efekt na seacie zmierzy krok 11.3
(M-16). Stan: zamknięty, recenzja PASS w rundzie 2. -->

# R-277 outcome

## What was done

1. `hook/wake.ts`: `watchJobs` gives `fs.watch` the options `JOBS_WATCH`, whose `ignore` is true for
   `jobTemporaryFolder` of the path's first part and for nothing else. A `tmp` deeper in a job folder and a job folder
   named `tmp` stay watched. The options stand in a constant, so TypeScript accepts the key that `@types/node` 24 does not
   declare, with no cast and no dependency.
2. `test/hook/wake.test.ts`: one new test. It reads the process's inotify watches from `/proc/self/fdinfo` by inode, for a
   job there at the hook's start and for one made later. The hook's sweep timer never ticks in it, so the later job's
   wake comes through a watch event.
3. Fix round 1 (`ticket.md` → Decision 1): the comments on `JOBS_WATCH` and above the new test said that each cache file
   cost a watch. They now name the events of each file, whose CPU cost grew with the files already there, and speak of
   watches only for folders. No line of code, test title or assertion changed.

## Proof

- AC-1 `node --test test/hook/wake.test.ts` → exit 0 (75 of 75)
- AC-2 `npx tsc --noEmit` → exit 0
- AC-3 `npx biome check --error-on-warnings hook src test` → exit 0
- AC-4 `node --test test/structure.test.ts` → exit 0 (140 of 140)
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0
- The new test alone, three more runs → exit 0 each.
- With the hook changed by hand to drop every watch event, the new test fails at "the later job's wake: not within 60 s",
  so that wake does depend on the event. The change was taken back.
- Fix round 1: AC-1 to AC-4 run again on the new comments → exit 0 each, with the same counts. A probe on Node 26.13.1, a
  recursive watch over 3 folders with 50 files → 3 inotify watches, and still 3 after 20 more files, which gave 40 events.

## The test that failed before the change

`node --test --test-name-pattern="the hook watches no job's temporary folder" test/hook/wake.test.ts`, with the new test
over HEAD's `hook/wake.ts` → exit 1, for the watches on `tmp` and below it alone:

```text
actual:   { early: { tmp: true, 'tmp/cache': true, beside: true, 'beside/tmp': true }, late: { tmp: true, 'tmp/cache': true, beside: true, 'beside/tmp': true } }
expected: { early: { tmp: false, 'tmp/cache': false, beside: true, 'beside/tmp': true }, late: { tmp: false, 'tmp/cache': false, beside: true, 'beside/tmp': true } }
```

## Deviations from the ticket

None. The full gate was not run by the implementer (D-161 (a)).

## Unmeasured

- `unmeasured`: the coordinator's CPU share and its inotify watches on the seat, M-16, at step 11.3.

## Open points

1. The new test needs a Node that knows `ignore` (24.14.0 or 25.5.0 and later); on an older Node 24, which `engines`
   still allows, the hook works as before and this test fails. CI asks for Node 24 with no minor version.
2. That a job folder named `tmp` stays watched follows from the comparison in the code; no test covers it.
3. The new test's comment says that Node holds no watch on an ordinary file: read on 26.13.1; an older Node 24 may hold one.
   No assertion depends on it.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-277.fails` → exit 0:
the changed test file over HEAD's code fails in this test alone (74 of 75 pass)

```text
✖ the hook watches no job's temporary folder, of a job there at its start or made later, and a later job's end still wakes through its event
```

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-277.gate` → exit 0: tests 4673, pass
4673; tool tests 882, pass 882, before the review and again after fix round 1.
