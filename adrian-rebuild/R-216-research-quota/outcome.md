<!-- PL: Wynik R-216 (noc 11/12.12, zamknięty po rundzie 2): przebieg pytania badawczego zatrzymany limitem
5-godzinnym zostawia pytanie `queued` z polem `quota` rekordu (czas resetu tylko z wyniku silnika), a krok badań
przeglądu seata zapisuje żądanie w spoolu ponownie 5 minut po resecie (albo po resecie z odczytu wspólnego pollera),
najwyżej 3 razy, potem kończy pytanie `failed`, rodzaj `quota-exhausted`; skaner konta badań usuwa zebrany przebieg
z limitem i podaje go runnerowi ponownie, nigdy przed resetem. Runda 2 (Decyzja 1): alerty dzwonią raz `failed:quota
<folder>` dla każdego oczekiwania, którego koniec przebiegu nie ma czasu resetu (A-016 (4)), sprawdzenie obecności
wpisu stanu badań to jedna funkcja `entryThere` w `src/research/requests.ts`, a dokumentacja opisuje ten dzwonek i
prawdziwie mówi, co opuszcza seata (także `docs/seat/agent-setup.md`, poprawka sesji głównej). Bramka sesji głównej
zielona (4157/4157), fails-before 10 z 174 przy HEAD; recenzja PASS w rundzie 2. -->

# R-216 outcome

## What was done

1. **The wait** (`src/runtime/research-step.ts`, `src/research/requests.ts`, `src/job/quota.ts`):
   - A question's record gains the optional field `quota` (`QuotaWait`, validated by `quotaWaitOf`): `run` and
     `endedAt` of the collected end, which tell that end from a later end of the same run; `resetAt`, the end's reset
     time, from the engine's result alone, or null; `resumes`, the question's resumes so far; `due`, the time of the
     next; `requeued`, whether the request for this end is written. A version 1 record without it reads as before.
   - In `settleQuestion`, a collected end of kind `quota` goes to `waitForReset` instead of `ended`. A new end (no wait
     names its run and `endedAt`) after `QUOTA_RESUMES` resumes ends the question `failed`, kind `quota-exhausted`,
     detail `run <n>: the subscription limit stopped it again after 3 resumes` (by `limitKind` of `src/job/quota.ts`),
     which frees the slot and leaves the wake `research` through `ended` (R-215). Any other keeps it `queued`, no wake.
   - The time of the resume is `resumeAt(end.resetAt)`, a new export of `src/job/quota.ts` (5 minutes after the reset,
     `AFTER_RESET_MS`), which `quotaResume` now uses too; when the end holds no reset, `resumeAt(usageReset(reading,
     now, end.endedAt))` of the seat's usage reading, read at most once a step run and only then (`usageReading`, now
     exported by `src/runtime/resuming.ts`). The record's `resetAt` stays null then; only `due` takes the reading's time.
   - When the time came: the record first (`resumes + 1`, `requeued: true`), then `requestAgain` writes the request in
     the spool, whole and in the submit's form, over any file of its name. A step cut between the two writes the request
     at its next run (`requestKept`: the spool lacks it and the same end is still collected), counting nothing.
   - Lines of the sweep: `the research question <folder> waits for the subscription limit's reset: run <n>, resume <k>
     of 3 at <time>` (or `once a usage reading names the reset`), `queued the research question <folder> again after
     the subscription limit: run <n>, resume <k> of 3`, `wrote the request of the research question <folder> again: …`.
2. **The research side** (`seat/research-account.ts`, `src/research/requests.ts`, `src/research/runs.ts`):
   - `takeEntry`: a request whose question `queue/` holds (`isQueued`) never goes to `settle`; `requeue` decides. When
     the question's first failed collected run failed `quota` (`limitStopped`) and its end's `resetAt` is null or has
     passed, it removes that collected run (`removeCollected`, the run's folder of `results/`), then the spool's file:
     `re-queued <name>: run <n> of its question, which the subscription limit stopped, goes to the runner again`. Before
     that reset: `removed <name>: run <n> of its question waits for the subscription limit's reset at <time>`, the run
     stays. Any other: `removed <name>: a duplicate of a question the queue holds`. The queue's file is never rewritten.
   - `handOver` writes no hand-off while the runner's work folder of that run is there (`hasWorkFolder`), so a re-queued
     run is handed only once the runner removed the work folder of its earlier try (Deviation 2).
   - Round 2: whether an entry of the research state is there is one function, `entryThere` of
     `src/research/requests.ts`, which `isQueued`, `hasWorkFolder`, `hasSourcesIndex` and the runner
     (`src/research/engine-run.ts`, whose own copy goes) take (T-25 (1); Deviation 7).
3. **The alert** (`seat/alerts.ts`): two events `from: "research"`, read from each project's `.limen/research/*.json`
   through `questionRecords`:
   - kind `research-failed`: `<project> failed:<kind> <folder>` once per question that is `failed` (key
     `<root>/research/<folder>/research-failed`); a queued, done or refused question rings nothing by it;
   - round 2, kind `research-no-reset`: `<project> failed:quota <folder>` once for each wait whose collected end holds
     no reset (the record's `quota.resetAt` null), keyed by the folder and that end, `<root>/research/<folder>/<run>/
     <endedAt>/research-no-reset`, as a job's `failed:quota` rings at once with no reset (`quotaRings`); a wait with a
     known reset rings nothing.

   A record that does not read is the run's problem `cannot read the research questions of <root>: …` (exit 4), and the
   other alerts still go. The run's summary line still counts only the job records' kinds.
4. **Docs**: `docs/commands.md` → Research questions (**The 5-hour limit**, with round 2's ring of a wait with no
   reset, and the wake that a wait does not leave); `docs/seat/README.md` → `## Research` (the journal's lines, a bullet
   **The 5-hour limit**) and → `## Alerts` (the events, round 2's ring beside the job's, the sentence on what leaves the
   seat, and the reads of `.limen/questions/` and `.limen/research/` through the passage to `.limen`).
5. **Tests** (T-28 (4), T-29): `test/runtime/research-step.test.ts` (4), `test/seat/research-account.test.ts` (4),
   `test/seat/alerts.test.ts` (4: `quota-exhausted`; round 2's wait with and without a reset; done or refused; the
   grants).
6. Comments brought up to date: the headers of `src/research/requests.ts`, `src/research/runs.ts`,
   `src/runtime/research-step.ts`, `seat/research-account.ts`, `seat/alerts.ts`, `src/job/quota.ts` and
   `src/project/provider-usage.ts` (its readers now include the research step).

## Proof

Round 2, run from the repository root at the working tree (D-161 (a): the main session runs the gate).

| Command | Exit | Result |
| --- | --- | --- |
| `node --test --test-concurrency=3 test/runtime/research-step.test.ts test/seat/research-account.test.ts test/seat/alerts.test.ts` (AC-1) | 0 | 174 tests, 174 pass |
| `npx tsc --noEmit` (AC-2) | 0 | no output |
| `npx biome check --error-on-warnings seat src test` (AC-3) | 0 | 447 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |
| `node --test --test-concurrency=4` on 16 files: the 13 besides AC-1's that import `src/research/requests.ts`, `runs.ts`, `engine-run.ts` or `seat/alerts.ts` (`research/engine-run`, `config`, `limit-registry`, `structure`, `cli/status`, `research/fetch`, `job/filing`, `research/requests`, `research/runs`, `project/project-wake`, `seat/deploy`, `seat/units`, `seat/main-watch`), and `references`, `boundary` and `outcome` of round 1's list | 0 | 531 tests, 531 pass |

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-216.gate`
(2026-12-12): round 1 → exit 0, 4156 tests, 4156 pass, 0 fail; round 2 → exit 0, 4157 tests, 4157 pass, 0 fail; the
tools' tests 869, 869 pass each time.

AC-4 (judgment): the record's `resetAt` is the collected end's `resetAt` only (`waitForReset`), which the runner's
reader accepts only for a `quota` failure (`readEnd`); the usage reading reaches the record only as `due`
(`readingDue`), and no report text is read. A request in the spool before the end's reset re-hands nothing: the scan
removes it and keeps the collected run (test "a scan removes a request for a queued question whose run 1 waits for the
5-hour limit's reset, before that reset, and keeps the collected run"). Round 2's ring reads only the record's
`quota.resetAt`, `run` and `endedAt`, so no report text reaches an alert either.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-216.fails`
(2026-12-12) → exit 0: the three changed test files at `HEAD` `ea6083c8` (`test/runtime/research-step.test.ts`,
`test/seat/alerts.test.ts`, `test/seat/research-account.test.ts`) → 173 tests, 164 pass, 9 fail, each a test this
ticket adds:
- `test/runtime/research-step.test.ts` (4): the wait with no wake; the request written again 5 minutes after the
  reset; the usage reading's reset; `quota-exhausted` after 3 resumes.
- `test/seat/alerts.test.ts` (1): "a research question that ends failed, kind quota-exhausted, sends
  failed:quota-exhausted with its folder once".
- `test/seat/research-account.test.ts` (4): the re-hand after the reset; the request removed before it; a duplicate
  removed; the hand-off only once the runner removed the earlier work folder.

The main session's run after round 2, the same command (2026-12-12) → exit 0: the three files at `HEAD` `ea6083c8` →
174 tests, 164 pass, 10 fail: round 1's 9 and round 2's ring test in `test/seat/alerts.test.ts` ("a research question
that waits for the subscription limit sends failed:quota with its folder once when its run's end holds no reset, and
nothing when it holds one").

The implementer's runs at `HEAD` (`ea6083c8`) with the new tests in the working tree:

```
node --test --test-reporter=tap --test-name-pattern="subscription limit|quota-exhausted|re-queued|5-hour limit|duplicate|research records|research question that" test/runtime/research-step.test.ts test/seat/research-account.test.ts test/seat/alerts.test.ts
not ok 1 - a question whose run is collected failed on the subscription limit stays queued with that end's reset and no resume, writes no request before the reset plus 5 minutes, and leaves no wake
not ok 2 - a question whose run stops on the subscription limit again after 3 resumes ends failed, kind quota-exhausted, holds no slot and leaves its wake
ok 3 - a quota-exhausted job sends failed:quota-exhausted            (an existing test the pattern matched)
not ok 4 - a research question that ends failed, kind quota-exhausted, sends failed:quota-exhausted with its folder once
ok 5 - a research question that waits for the subscription limit's reset, is done or is refused sends nothing
ok 6 - install grants the account passage to every folder above each registered project's research records
not ok 7 - a scan that takes a request for a queued question whose run 1 stopped on the 5-hour limit after its reset removes that collected run and hands run 1 again
not ok 8 - a scan removes a request for a queued question whose run 1 waits for the 5-hour limit's reset, before that reset, and keeps the collected run
not ok 9 - a scan removes a request for a question the queue holds whose run did not stop on the 5-hour limit, as a duplicate, and keeps its queue file
not ok 10 - a scan hands a re-queued run only once the runner removed the work folder of its earlier end
# tests 10  # pass 3  # fail 7

node --test --test-reporter=tap --test-name-pattern="reset passed 5 minutes|usage reading's reset" test/runtime/research-step.test.ts
not ok 1 - a question whose run's reset passed 5 minutes ago gets its request written in the spool again, in the submit's form, with one resume counted, and a run again writes nothing more
not ok 2 - a question whose run's end holds no reset takes the usage reading's reset: its request is written 5 minutes after it, and its record keeps no reset of its own
# tests 2  # pass 0  # fail 2
```

The reasons, from the assertion diffs: the step ended the question at once, `failed: quota, run 1: the subscription
limit stopped the engine`, `state: 'failed'`, `quota: undefined`, the wake left (tests 1, 2 and the two above); the
alerts sent nothing for a failed question (`actual: []`, test 4); the scan took each request for a held question as a
new one, `queued <name>`, rewrote the queue's file with the request's question, and kept the collected `quota` run, so
no run was handed again (tests 7–10). Two new tests pass at `HEAD` by design: "sends nothing" (a guard: a wait, a done
and a refused question ring nothing; round 2 splits it, below) and "the grants" (Deviation 1).

Round 2, the implementer's run at `HEAD` (`ea6083c8`) of the test Decision 1 (1) adds, with the working tree's
`test/seat/alerts.test.ts` over HEAD's tree:

```
node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-216-r2.fails test/seat/alerts.test.ts
fails-before: test/seat/alerts.test.ts fail at HEAD (exit 1)
✖ a research question that ends failed, kind quota-exhausted, sends failed:quota-exhausted with its folder once
  + []
  - [
  -   'synchronizer failed:quota-exhausted 2026-12-11-does-the-page-say-so'
  - ]
✖ a research question that waits for the subscription limit sends failed:quota with its folder once when its run's end holds no reset, and nothing when it holds one
  + []
  - [
  -   'synchronizer failed:quota 2026-12-11-does-the-page-say-so-1'
  - ]
fails-before: exit 0; the whole run is in node_modules/.rebuild-review/R-216-r2.fails
ℹ tests 99  ℹ pass 97  ℹ fail 2
```

The new test fails for the expected reason: at `HEAD` the alerts read no research record, so a wait with no reset
sends nothing (`actual: []`). The same test ran in the working tree before the alerts change and failed the same way
(`not ok 2`, `+ []`); after it, it passes.

## Round 2

The fixes of `ticket.md` → Decision 1, from `review.md` → Round 1, notes 2, 3 and 4:

1. **The ring of a wait with no reset** (note 2; A-016 (4), D-251 (12)): `seat/alerts.ts` gains the event
   `research-no-reset`, which rings `<project> failed:quota <folder>` for a record whose `quota.resetAt` is null, keyed
   by the folder and the wait's end (`run`, `endedAt`), so it rings once for that end, and again only for a later end
   with no reset. A wait with a known reset rings nothing; the question still waits for the usage reading either way.
   `ResearchEvent.of` now returns the event's words and the occurrence its key names (`{ event, at }`), so both
   research events share `researchAlerts`; `research-failed` keeps its key. The ring does not look at the question's
   state: a record keeps its last wait once the run goes on, and a wait no run reported rings once, as a job's
   `failed:quota` record with no reset rings whatever continued the job.
   Test (fails at `HEAD`, above): "a research question that waits for the subscription limit sends failed:quota with
   its folder once when its run's end holds no reset, and nothing when it holds one": two queued questions, one wait
   with no reset and one with a known reset; two alerts runs send exactly one line. Round 1's "a research question that
   waits for the subscription limit's reset, is done or is refused sends nothing" lost its wait to this test and is
   now "a research question that is done or is refused sends nothing" (T-29 (3)).
2. **One entry check** (note 4; T-25 (1)): `entryThere(path)` moves from `src/research/engine-run.ts` to
   `src/research/requests.ts`, the module of `researchState()`, which `src/research/runs.ts` and `engine-run.ts`
   already import (one there would close an import cycle); `isQueued`, `hasWorkFolder` and `hasSourcesIndex` call it,
   and the runner's `taken` calls `hasWorkFolder`. No behaviour changes; the 531 tests above cover the callers.
3. **Docs** (note 3; D-121): `docs/seat/README.md` → Alerts names the wait's `failed:quota <folder>` among the
   events and, beside the job's `failed:quota`, says when it rings; its sentence on what leaves the seat now reads "No
   path, job text or command line leaves the seat, and of a job's label or a research question nothing but the slug of
   its first words that the job's id or the question's folder carries". `docs/commands.md` → Research questions →
   **The 5-hour limit** says the ring where it says the wait leaves no wake. The header of `seat/alerts.ts` says the
   same of an alert's content.

## Deviations from the ticket

1. **No grant is added.** Change 3 says "with the install's grants as for `.limen/questions/`", and the Migration says
   "the alerts' grant is added by the alerts' install". The install grants no right for `.limen/questions/`: the alerts
   read it by its modes through the `--x` passage to `.limen` that the install grants for `.limen/jobs`, which `limen
   init` makes in every project. `.limen/research/` is read the same way, so no grant changes; an ACL on the folder could
   not cover a folder the first submit makes after the install anyway. The test "the grants" asserts that the passage
   reaches every project's `.limen` (it passes at `HEAD`). Whether the seat's umask leaves the folder and its records
   readable stays the step 8.2 check the ticket's Risk names.
2. **The scan's hand-off waits for the runner's work folder** (`handOver`, `hasWorkFolder`). A run's work folder is
   named by its hand-off's name, which a re-hand reuses, and the runner removes it only once no hand-off names it; a
   hand-off written before that would make the scan collect the earlier try's end from it as the new run's, and the
   runner would never run it (`taken`). Change 2 does not name this; without it the re-hand is wrong whenever the
   runner was busy with another engine. Its test: "a scan hands a re-queued run only once the runner removed the work
   folder of its earlier end".
3. **A request before the reset is removed, not kept.** "never before the end's `resetAt`" allows either; removing it,
   with its journal line, leaves the step the only one that counts and times a resume, since its own request comes 5
   minutes after the reset and so always passes the guard.
4. **Two files outside Change 1's list**: `src/runtime/resuming.ts` exports `usageReading` (one reader of the usage
   reading and its line for both steps, T-25), and `src/project/provider-usage.ts` gets one comment sentence.
5. **The wait's count is per question**, kept on the record after the run goes on, so a later run's stop continues the
   count ("at most 3 times" of the title, A-016 (5)'s cap per job read per question).
6. **The re-queue of a stopped run uses the queue's question and routes**, never the request's: a request for a held
   question only signals, so a request a job wrote with another question changes nothing in `queue/`.
7. **Round 2: `hasSourcesIndex` takes the one check too.** Decision 1 (2) names `entryThere`, `hasWorkFolder` and
   `isQueued`; `hasSourcesIndex` (`src/research/runs.ts`, R-211) is a fourth copy of the same `lstat` with
   `missingPath`'s policy, and the Decision's "is one function" holds only once it calls `entryThere` as well. No
   behaviour changes.
8. **Round 2: one test for the three cases of Decision 1 (1).** A wait with no reset rings once over two runs and a
   wait with a known reset rings nothing in one test, since the known-reset case alone passes at `HEAD` (the alerts
   read no research record there); the test checks one mechanism, the ring by the end's reset.

## Unmeasured

- `unmeasured` M-11 (failure kinds per ticket): the re-queue on a real 5-hour limit, and `quota-exhausted` on the seat;
  the fake engine covers the kinds here (T-31 (3)).
- `unmeasured` (deployment step 8.2, no M-NN): the alerts account's read of `.limen/research/` under the seat's umask,
  and the runner's removal of a re-queued run's work folder between two scans.

## Open points

1. **A wait with no reset at all.** An end with no reset and no fresh usage reading taken after it keeps the question
   waiting, holding its slot, until a reading gives a time; since round 2 the alerts ring `failed:quota <folder>` once
   for it, a failed poll rings `seat login` already, and no fallback time (as an owed wake's one hour) is added. If a
   fallback is wanted, it is a constant of `src/job/quota.ts`.
2. **The alert's subject is the question's folder**, the slug of its words, which leaves the seat through the public
   relay as a job's id (with its label's words) does (B12 (a) "as for jobs"); a question passed the submit's secret scan.
   Round 2's `docs/seat/README.md` → Alerts says so.
3. **`limen status` does not show the wait** (its research line lists the folder and the files filed); not in Change.
4. **A request written by a job after the reset** re-hands the run with no resume counted on the agents' side; the cap
   is not a boundary against a job of the agents' account, which can also write the record.
5. **`docs/seat/agent-setup.md:182`** says of a job's alert "no path, label or job text leaves the seat", the sentence
   Decision 1 (3) made true in `docs/seat/README.md`; a job's id carries its label's slug there too. Closed: review
   round 2's note 1, fixed by the main session in the same words as the README (`review.md` → Round 2).
