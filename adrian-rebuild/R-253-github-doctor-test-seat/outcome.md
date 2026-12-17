<!-- PL: Wynik R-253 (17.12, przy ea5c902c, szkic implementera): `limen github doctor` czyta w trybie testowym seat
spod folderu z pokrętła LIMEN_GITHUB_SEAT i uid workera z pokrętła LIMEN_WORKER_UID, a właściciela unitu pollera i
pliku sudo porównuje z `rootOwnedUid()` zamiast z literałem 0. Test sukcesu przez CLI na seacie zbudowanym przez
`doctorSeat` z własnego pliku pomocniczego test/doctor-seat.ts (po Decyzji 1 plant ładowany przez każdy test nie
importuje niczego z seat/) przechodzi z kodem 0, więc lista `WITHOUT_SUCCESS_TEST` jest pusta; test T-03 pokazuje, że
poza trybem testowym raport z ustawionymi pokrętłami jest taki sam jak bez nich. Stan: zamknięty 17.12 (bramka
4567/4567 po poprawce z Decyzji 1, fails-before 4 z 198, recenzja PASS w rundzie 1). -->

# R-253 outcome

## What was done

1. **The doctor's seat in test mode** (Change 1, `src/integrations/github-doctor.ts`). `seatPath(path)` gives the
   seat's fixed path itself, or in test mode the same path below the folder of the new test knob `LIMEN_GITHUB_SEAT`
   (`join(folder, path)`), which stands for `/` there. `seatDefaults` takes `release`, `node`, `herdr`, `cli`,
   `service`, `alternateNode` and `sudoers` through it; `key`, `settings`, `state` and `registry` keep their own
   modules' knobs. The knob is read only through `testKnob`, so outside test mode the paths are exactly
   `/opt/limen`, `/usr/bin/node` (`ROOT_NODE`), `/usr/local/bin/herdr`, `/usr/local/bin/limen`,
   `/etc/systemd/system/limen-github.service`, `/usr/local/bin/node` and `/etc/sudoers.d/limen-github`.
2. **The seat's root owner** (Change 2). The service line asks `service.uid === rootOwnedUid()` and the sudo policy
   line `sudoers.uid === rootOwnedUid()`, the owner R-228's walks already ask: uid 0, or in test mode
   `LIMEN_ROOT_UID`'s.
3. **The worker and the poller** (Change 3). `workerAccountUid()` gives the doctor's worker uid: its own process's, or
   in test mode the new test knob `LIMEN_WORKER_UID`'s. The tests' account owns the fixture's files of the poller, so
   the stub of `id` names it as the poller, and the worker is another uid. Only the line "worker has no sudo and is
   distinct from poller" reads it; the worker's name, groups and `test -r` stay the process's.
4. **The knobs' entries** (Change 5, `src/config.ts`): `LIMEN_GITHUB_SEAT` and `LIMEN_WORKER_UID`, kind `test`,
   each `carries` saying what it stands for; `test/config.test.ts`'s inventory lists both, with a sentence on them.
5. **The seat fixture** (`test/doctor-seat.ts`, `doctorSeat(p, repo)`, with `seatInstall`, `pollerFiles`,
   `seatStubs`), a helper file of its own that the two test files using it import, so `test/plant.ts`, which every
   test loads, imports nothing of `seat/` and is as at `ea5c902c` (Decision 1; deviation 6):
   below `<plant parent>/seat`, folders at 0755 of the tests' account: the release `opt/limen` with `bin/limen` and a
   `.git` holding only `HEAD` at the revision of the CLI that runs (`git rev-parse HEAD` of the checkout, which is what
   the doctor compares); the CLI link `usr/local/bin/limen` (first `limen` on PATH); root's Node `usr/bin/node`, a
   script printing `process.versions.node`; Herdr; the poller's unit as `githubUnitFiles()` renders it, its
   `ExecStart` with the seat's paths; the sudo policy at 0440. The App key at 0000 (so the worker, the same account,
   cannot read it), root's settings file at 0640, the state root at 0710 with the project's folder at 0750 and root's
   pin. Origin `acme/widget`, this process registered as the coordinator in the Herdr pane `coord:p1`, and the
   binding written by `limen github connect` (it must exit 0). Stubs first on PATH, answering as a healthy seat
   (R-247 Decision 1): `id` (the tests' uid for `-u`, `staff` for groups), `getent` (the tests' group), `sudo`
   (refuses), `systemctl` (the poller's unit, its `DropInPaths`, `User` and `ExecStart`, the timer enabled and
   active), `getfacl` (a named entry giving the poller `r-x`). Env: the key, settings and state knobs, the two new
   knobs, `LIMEN_NODE_TOP` at the plant's folder, and the plant's `HOME`, `LIMEN_HOME`, `LIMEN_ROOT_UID` and
   `LIMEN_ROOT_TOP`, so an in-process test can use it alone.
6. **The success test** (Change 4, `test/cli/github.test.ts`): "limen github doctor: on a seat as root's setup and
   deploy leave it, names every check OK and exits 0", the golden test of the whole output (17 seat lines, 7 project
   lines, each `OK`) and exit 0 with the final line read by `outputText`. `WITHOUT_SUCCESS_TEST`
   (`test/registry.test.ts`) is `[]`, its comment updated.
7. **No knob on the seat** (Change 5, `test/integrations/github-doctor.test.ts`): "T-03: github doctor reads its test
   seat's knobs in test mode alone, and outside it reports as with none of them set". On `doctorSeat`'s plant, in
   this process: outside test mode with every knob set, then outside test mode with every `LIMEN_*` name of the env
   deleted, then in test mode with them back. The first two reports must be equal, which holds on any machine, and the
   third must be all `OK`.
8. **The owner of Change 2** (`test/integrations/github-doctor.test.ts`): "the poller's unit and sudo policy lines
   take the files of LIMEN_ROOT_UID's account as root's, and ask to repair them for uid 0". In test mode the two lines
   are `OK` with `LIMEN_ROOT_UID` the tests' uid, and `FIX` with `LIMEN_ROOT_UID=0`.
9. **Docs** (Change 6): no generated part lists the knobs (`docs/jobs.md:275` names a few in prose), so no change.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-253.fails`
→ exit 0: the new and changed test files run against `ea5c902c`'s code (under the gate's private `TMPDIR`), and the
run of `test/cli/github.test.ts`, `test/config.test.ts`, `test/integrations/github-doctor.test.ts` and
`test/registry.test.ts` exits 1 there (tests 198, pass 194, fail 4):

```
✖ limen github doctor: on a seat as root's setup and deploy leave it, names every check OK and exits 0
✖ the registry holds every name of R-015's inventory with the kind it gives, and no other name
✖ T-03: github doctor reads its test seat's knobs in test mode alone, and outside it reports as with none of them set
✖ the poller's unit and sudo policy lines take the files of LIMEN_ROOT_UID's account as root's, and ask to repair them for uid 0
```

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-253.gate`: the first
run → exit 1 (`npm run check` 4567 of 4567; the tools' tests 867 of 872, the five of `test-context-size.mjs` on
`ERR_MODULE_NOT_FOUND` of `seat/units.ts`), `ticket.md` → Decision 1; after its fix → exit 0, tests 4567, pass 4567;
tools 872, pass 872.

### The implementer's runs

The implementer's run: `src/integrations/github-doctor.ts` and `src/config.ts` set to their `ea5c902c` text, the
changed test files run, then the two files restored (`git diff` checked after):
`TMPDIR=<gate TMPDIR> node --test --test-reporter=spec test/cli/github.test.ts
test/integrations/github-doctor.test.ts test/registry.test.ts test/config.test.ts` → exit 1, tests 198, pass 194,
fail 4:

```
test at test/cli/github.test.ts:1949:1
✖ limen github doctor: on a seat as root's setup and deploy leave it, names every check OK and exits 0
  AssertionError [ERR_ASSERTION]: github doctor: 7 prerequisites need repair
  {"class":"environment","code":"GITHUB_DOCTOR_FAILED","next":null}
  + actual - expected
  +   4,
  +   'github doctor: 7 prerequisites need repair\n'
  -   0,
  -   'OK worker has no sudo and is distinct from poller\n' + …
test at test/config.test.ts:209:1
✖ the registry holds every name of R-015's inventory with the kind it gives, and no other name
  -   LIMEN_GITHUB_SEAT: 'test',
  -   LIMEN_WORKER_UID: 'test',
test at test/integrations/github-doctor.test.ts:581:1
✖ T-03: github doctor reads its test seat's knobs in test mode alone, and outside it reports as with none of them set
  Error [LimenError]: github doctor: 7 prerequisites need repair … code: 'GITHUB_DOCTOR_FAILED'
test at test/integrations/github-doctor.test.ts:602:1
✖ the poller's unit and sudo policy lines take the files of LIMEN_ROOT_UID's account as root's, and ask to repair them for uid 0
  Error [LimenError]: github doctor: 7 prerequisites need repair … code: 'GITHUB_DOCTOR_FAILED'
```

The seven lines that fail at `ea5c902c` on the test seat are the worker's (Change 3), the release, the CLI link,
root's Node, Herdr (Change 1), and the unit and the sudo policy (Change 2). `test/registry.test.ts` passes at
`ea5c902c`: its T-28 scan reads test names, so once the test named "limen github doctor: …" exists the empty list
holds with either code. The main session's `fails-before.mjs` runs the four files together and decides.

**Change 5's test fails if a knob is read without test mode.** Two one-off mutations of
`src/integrations/github-doctor.ts`, each restored after (the file compared equal):
`testKnob("LIMEN_GITHUB_SEAT")` → `process.env.LIMEN_GITHUB_SEAT`, and `testKnob("LIMEN_WORKER_UID")` →
`process.env.LIMEN_WORKER_UID`. `node --test --test-name-pattern="T-03: github doctor reads"
test/integrations/github-doctor.test.ts` → exit 1 for each. With the first, the outside report names the test seat
(`+ 'FIX root-owned poller release — install … at <plant>/seat/opt/limen …'` where the unset report has
`- '… at /opt/limen …'`, and so for the CLI link, root's Node and Herdr). With the second, `+ 'OK worker has no sudo
and is distinct from poller'` where the unset report has `- 'FIX worker has no sudo …'`.

The defaults' lines on this machine outside test mode (observed in those runs): `FIX worker has no sudo and is
distinct from poller`, `OK isolated poller identity`, `OK worker in limen-github group`, then `FIX` lines that name
`/opt/limen`, `/usr/local/bin/limen`, `/usr/bin/node` and `/usr/local/bin/herdr`.

## Proof

Each command once, from the repository root, after the change; test runs with `TMPDIR` set to the gate's private
TMPDIR (`adrian-rebuild/tools/gate-env.mjs`). The full gate and `fails-before.mjs` are the main session's (D-161 (a)).

| Command | Exit | Tests |
| --- | --- | --- |
| AC-1 `node --test test/registry.test.ts` | 0 | 38, pass 38 |
| AC-2 `node --test test/cli/github.test.ts test/integrations/github-doctor.test.ts` | 0 | 128, pass 128 |
| AC-3 `node --test test/config.test.ts test/platform/root-owned.test.ts test/structure.test.ts` | 0 | 173, pass 173 |
| AC-4 `npx tsc --noEmit` | 0 | |
| AC-5 `npx biome check --error-on-warnings src test` | 0 | 436 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |
| `node --test adrian-rebuild/tools/test-context-size.mjs` (Decision 1's check) | 0 | 6, pass 6 |

The table is the fix run of Decision 1, after the move of `doctorSeat` to `test/doctor-seat.ts`. Before it, the
main session's gate (`node_modules/.rebuild-review/R-253.gate`) exited 1: `npm run check` passed 4567 of 4567, and
the tools' tests failed 5 of 872, each test of `adrian-rebuild/tools/test-context-size.mjs` that measures a ref, with
`Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/limen-size-…/pkg/seat/units.ts' imported from
…/pkg/test/plant.ts` (Decision 1 quotes it). The fix run also ran the scans that read the files of `test/`
(`node --test test/references.test.ts test/old-names.test.ts test/final-line.test.ts test/boundary.test.ts
test/git-names.test.ts test/plant.test.ts` → exit 0, tests 147, pass 147), and `git diff --stat -- test/plant.ts`
is empty.

AC-6 (judgment): both new knobs are of kind `test` in `src/config.ts` and read only through `testKnob` (in
`seatPath` and `workerAccountUid`); outside test mode the seat's paths and owners are today's, and the T-03 test above
fails on a read without test mode.

Nothing here is `unmeasured`: the seat's run reads the same paths and owners as before, which the T-03 test shows.

## Deviations from the ticket

1. **Root's Node goes through the seat knob too.** The ticket's list at `2732ad41` names `release`, `herdr`, `cli`,
   `service`, `alternateNode` and `sudoers`; `node: ROOT_NODE` is a fixed path of `seatDefaults` as well, and the
   Node line cannot pass on a test seat without it (`/usr/bin/node` is uid 0's). Change 1 says "the fixed paths of
   `seatDefaults`", so it is read the same way.
2. **Two knobs, not one.** Change 3 allows a knob of its own or Change 1's; the worker's uid has no natural value in a
   folder, so it has its own, `LIMEN_WORKER_UID` (`LIMEN_GITHUB_WORKER_UID` is a `removed` name of another meaning).
3. **Stubs beyond R-247 Decision 1's list.** Besides `id`, `systemctl` and the registered coordinator, the fixture
   stubs `getent`, `sudo` and `getfacl`, as `stubbedPath` already did; its `getfacl` answers a healthy ACL (the
   poller's named entry `r-x`) where `stubbedPath`'s reads none.
4. **A second new test** for Change 2 (item 8), since the success test alone would pass if the owner condition were
   dropped.
5. `test/integrations/github-doctor.test.ts`'s `seat` and `stubbedPath` stay there: only that file uses them; the
   new builder that two files use is in its own helper file (deviation 6).
6. **The seat builder in its own helper file, not in `test/plant.ts`** (Decision 1). R-247 Decision 1 moves a
   fixture's helpers to `test/plant.ts` once two files use them, and the first draft put `doctorSeat` there; the
   plant then imported `seat/units.ts`, which a ref's copy of `adrian-rebuild/tools/context-size.mjs` does not hold
   (its `AREAS` name no `seat/`), so five tests of `test-context-size.mjs` failed in the main session's gate.
   `doctorSeat`, `seatInstall`, `pollerFiles`, `seatStubs`, `seatFolders`, `seatFile`, the seat's path constants
   and their imports (`seat/units.ts`, the GitHub constants, `ROOT_NODE`, `createHash`) moved unchanged to
   `test/doctor-seat.ts`, which `test/cli/github.test.ts` and `test/integrations/github-doctor.test.ts` import;
   `test/plant.ts` is as at `ea5c902c`, and `adrian-rebuild/tools/` is unchanged.

## Open points

1. The fixture's `getfacl` gives the same ACL for every path, so the success test does not show the ACL rows judging
   a real ACL; their failures keep their own tests.
2. The success test and the two in-process tests need an account other than uid 0: under uid 0 `test -r` reads the
   key at 0000, as for the other doctor tests that use modes.
3. Two FIX texts still name `/opt/limen` literally ("poller and CLI revision match", and the `SETUP` command), not
   `seat.release`; they are repair texts, not paths a check reads, and stay as they are (Out of scope: the checks).

Review round 1 notes 1 and 2: the Change 2 test and the T-03 test fail at `ea5c902c` before their own mechanism, on the
missing test seat, since no seat a test builds exists there; that each fails on its own mechanism rests on the
implementer's one-off mutations above (the owner check removed, a knob read without test mode), not on
`fails-before.mjs`.
