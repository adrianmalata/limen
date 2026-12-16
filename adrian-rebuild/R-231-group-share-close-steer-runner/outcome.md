<!-- PL: Wynik R-231 (szkic wykonawców, noc D-273, 16.12): `group share`, `group close` i `steer` idą przez runner T-38
(`shareOperation`, `closeOperation`, `steerOperation`), a ich odmowy mają kody z rejestru i testy `CODE:` z migawką;
zdarzenia, znaczniki cyklu życia i potwierdzenia grupy czytają się przez walidatory modułu granicy (uszkodzony plik daje
`BAD_DATA` z plikiem i polem), plik przebiegu przez `parseJson` z dawnym kodem `GROUP_RECORD`. Runda 2 (Decision 1):
pełna skrzynka steer, `STEER_INBOX_FULL`, jest odmową (wyjście 1) w `validate` steera, który trzyma fakt wolnego numeru,
a `enqueueSteer` odmawia sam przed pierwszym zapisem dla powiadomień o terminie. Zapadki bez zmian względem rundy 1
(UNTYPED 58→48, JSON.parse 23→17, rzutowania 35→30, uchwyty bez rzutu group-events 7→0 i group-cabinet 1→0, poza
runnerem 11→8, bez testu kodu 44→42). Stan: zamknięty po dwóch rundach recenzji (obie PASS); bramka sesji głównej
4332/4332, `## Fails before` z jej przebiegu po rundzie 2. -->

# R-231 outcome

## What was done

1. **The three commands on the runner** (Change 1). `groupShareCommand`, `groupCloseCommand` and `steerCommand` are
   `operationHandler`s that pass their command line as `again`.
   - `group share`: `shareOperation(author, target, kind, again)` (`src/job/group-events.ts:96`); `shareFinding`
     (`src/job/group-control.ts:604`, whose `author` selects the group inside validate) and `shareEvent` (`:122`) run
     it. Validate refuses the text's length and holds, through `openFor` (`:135`), that the group is open and that the
     `--team` is in the roster. The lock is the group's launch lock, as the ticket names it; apply (`writeShare`,
     `:153`) writes the event and its receipts under the group's cabinet lock nested inside it, as the share wrote them
     before, since every writer of events and receipts takes that lock.
   - `group close`: `closeOperation(given, cwd, again)` (`src/job/group-control.ts:814`); `closeGroup` (`:784`) runs
     it. Validate refuses a member (`coordinatorGroup`), holds the run's member list, and holds per member, through
     `closableMember` (`:846`), that its job is over and its worktree clean. The lock is the launch lock, which every
     launch of a member takes, so a member claimed after validate changes the held member list and ends the close in
     `STATE_CHANGED` (ticket → Risk). Apply (`writeClosed`, `:870`) reads the land job's line and writes `closed` and
     `stopped` under the cabinet lock nested inside the launch lock, keeping the other fields as the lock finds them.
   - `steer`: `steerOperation(query, text, cwd, again)` (`src/job/steer-delivery.ts:51`); `steerJobs` runs it.
     Validate asks the registered coordinator first, then refuses a blank message and a review job, holds the job's
     running state and live process group (`runningPid`, `:100`), waits up to 2 s for the ready mark through the read
     view (`readyWithin`, `:119`), writing nothing, and holds the mark; last (round 2), it holds that the job has an
     entry number left, through `freeNumber` (`src/job/steer-inbox.ts:73`), which only reads, and refuses
     `STEER_INBOX_FULL` when it has none (`src/job/steer-delivery.ts:86`). The lock is the job's lock (`{ folder:
     jobDir }`); apply writes the envelope with `enqueueSteer`.
   `OUTSIDE_RUNNER` loses the three commands.
2. **Typed refusals** (Change 2). Every plain error of the ticket's Problem is a typed error; see the table below. Each
   refused or usage code joins its entry's `refuses` in `src/registry.ts`; `next` is set where the message names a
   Limen command with its values.
3. **The group files through validators** (Change 3). In `src/job/group-events.ts`, `eventOf` (`:631`), `markerOf`
   (`:660`) and `receiptOf` (`:665`) are hand-written validators built of `src/boundary.ts`'s parts (`object` with the
   known fields, `string`, `numberIn`, `oneOf`, `optional`, `either`, `matching`), read through `parseJson`; a file that
   does not read throws its `BAD_DATA`, which names the file, the field and the expectation. The events of
   `groupEvents` (`readEvent`), the marker of `lifecycleChanges` (`readMarker`, `:300`) and the receipts of `receipt`,
   `recordBatch` and `releaseBatch` (`readReceipt`) read only through them. A missing marker is the explicit absence of
   `presentText` (`:205`, `missingPath`) and reads as the value `""`, as before. The run file's `JSON.parse` of
   `runJson` (`src/job/group-cabinet.ts:304`) is `parseJson(file, text, object())`, whose failure keeps the run file's
   code `GROUP_RECORD` and its two messages (Deviation 5). The five casts of the event, marker and receipt reads go.
4. **Handlers** (Change 4). The seven value handlers of `group-events.ts` (the events, receipts and existence reads)
   and the one of `runs` in `group-cabinet.ts` are absence checks now (`namesIn`, `presentText`, `runFolders`: a
   missing path gives none, any other failure rethrows). The handlers that must end without a throw stay, each with its
   reason in a comment: `printGroupStatus`'s start of a stuck round (a side step whose failure is printed),
   `stopMemberJob`'s catch (the failure becomes the member's line and the stop's own failure) and `landJobLine`'s catch
   (R-205 Decision 7) in `group-control.ts`; `enqueueSteer`'s `EEXIST` (another writer took the number) and
   `deliveredSteers`' `.catch(noText)` in `steer-inbox.ts`.
5. **Tests** (Change 5). The new tests and their files:
   - `test/cli/group.test.ts`: `SHARE_LENGTH: …` (it replaces the slow test of the same limit, whose title fragment the
     limit registry names), `GROUP_CLOSED: group share of a closed group …`, `GROUP_TEAM_UNKNOWN: …`, `GROUP_RUN_LIVE:
     …`, `GROUP_MEMBER_UNCOMMITTED: …`, each on a run written by hand and comparing the snapshot before and after.
   - `test/cli/steer.test.ts` (new, T-29 (1)): `STEER_EMPTY: …`, two `JOB_NOT_RUNNING: …` (an ended job; a running
     record whose process group is gone), `STEER_NOT_READY: …`, `STEER_INBOX_FULL: a steer of a job whose entry
     numbers are all taken exits 1, says no steer can reach it any more, and leaves the snapshot identical` (round 2:
     exit 1, class `refused`, and the message, where round 1 expected exit 3), each comparing the snapshot; and the
     three tests that ran `limen steer` in `test/hook/steering.test.ts`, moved unchanged but for the one-line helper
     `asCoordinator`, replaced by its body.
   - The race tests, one per command, each comparing the snapshot after the change with the one after apply's refusal:
     `STATE_CHANGED: a share whose group a close closed between validate and apply …` (`test/job/group-events.test.ts`),
     `STATE_CHANGED: a close whose group launched a member between validate and apply …`
     (`test/job/group-control.test.ts`), `STATE_CHANGED: a steer whose job's process ended between validate and apply …`
     (`test/job/steer-delivery.test.ts`), and, round 2, a second one for steer's new held fact, `STATE_CHANGED: a steer
     whose job's last entry number a notice took between validate and apply exits 3, names the same steer and leaves
     the snapshot identical` (`test/job/steer-delivery.test.ts`; the notice is `enqueueSteer` with origin
     `limen-deadline`, as the wrapper writes it). Each imports its new operation inside the test, as
     `test/cli/decide.test.ts` does, so the file's other tests load at HEAD.
   - `test/job/steer-inbox.test.ts` (round 2): `STEER_INBOX_FULL: a notice to a job whose entry numbers are all taken
     refuses before it writes and leaves the snapshot identical`, the refusal `enqueueSteer` keeps for the deadline
     notices, before its `mkdir` of the inbox.
   - `test/job/group-events.test.ts`: `BAD_DATA: a delivery of a group whose event file holds a time that is no number
     …` and `BAD_DATA: a delivery to a recipient whose receipt holds attempts that are no number …`.
6. **Ratchets** (Change 6), all in this change, none up: see the table below.
7. **The limit's place.** `share-characters` is enforced in `shareOperation` now, so its `enforcedAt` names it, and the
   generated limits table of `docs/setup.md` says so (A-084's test compares the two).

## Round 2

The fix of `ticket.md` → Decision 1 (review note 1), and nothing else of round 1's behaviour:

- `STEER_INBOX_FULL` is a refusal, class `refused`, exit 1, `next` null, with one builder, `inboxFull`
  (`src/job/steer-inbox.ts`), whose message says no steer can reach the job any more.
- Steer's validate reads, writing nothing, whether the job has an entry number left (`freeNumber`, the one read of the
  highest number), holds that fact and refuses `STEER_INBOX_FULL` when none is left; its apply re-reads it under the
  job's lock, so a number taken in between ends the steer in `STATE_CHANGED`.
- `enqueueSteer` keeps its own refusal for the deadline notices, now raised before its first write (its `mkdir`),
  through the same `freeNumber`.
- `steer`'s `refuses` in `src/registry.ts` declares `STEER_INBOX_FULL`; the doc comments that called it transient
  (`enqueueSteer`'s) say what it is, and `steerOperation`'s names the new held fact.
- Tests: the `STEER_INBOX_FULL:` test of `test/cli/steer.test.ts` expects exit 1, the refusal and its message, with the
  snapshot identical; two tests are new (Deviation 11).

## Codes and their sites

Lines are at the working tree of this change. "existing" marks a code another command already throws for the same
failure, which the share or the close now throws too.

| Code | Class | Command | Site |
|---|---|---|---|
| `SHARE_LENGTH` | usage | group share | `src/job/group-events.ts:106` (`shareOperation`) |
| `GROUP_CLOSED` (existing) | refused | group share | `src/job/group-events.ts:139` (`openFor`) |
| `GROUP_TEAM_UNKNOWN` (existing) | refused, `next` `limen group status <id>` (a member's: `limen group status`) | group share | `src/job/group-events.ts:144` (`openFor`) |
| `GROUP_RUN_LIVE` (existing) | refused, `next` `limen group stop <id>` | group close | `src/job/group-control.ts:851` (`closableMember`) |
| `GROUP_MEMBER_UNCOMMITTED` | refused | group close | `src/job/group-control.ts:856` (`closableMember`) |
| `STEER_EMPTY` | usage | steer | `src/job/steer-delivery.ts:65` (`steerOperation`) |
| `JOB_NOT_RUNNING` | refused | steer | `src/job/steer-delivery.ts:103` (a state other than running), `:108` (a running record whose process group is gone or unrecorded) (`runningPid`) |
| `STEER_NOT_READY` | refused | steer | `src/job/steer-delivery.ts:77` (`steerOperation`) |
| `STEER_INBOX_FULL` | refused, `next` null (round 2, Decision 1) | steer, and the wrapper's and the research run's deadline notices | built once by `inboxFull` (`src/job/steer-inbox.ts:83`); thrown by steer's validate (`src/job/steer-delivery.ts:86`) and by `enqueueSteer` before its first write (`src/job/steer-inbox.ts:48`) and after its loop, when writers that take no job lock took every number left (`:66`) |
| `BAD_DATA` (existing) | environment | every reader of the group's events, markers and receipts | `parseJson` of `src/boundary.ts`, at `readEvent`, `readMarker`, `readReceipt` of `src/job/group-events.ts` |
| `GROUP_RECORD` (existing, kept) | refused | every reader of a run file | `src/job/group-cabinet.ts:308` (`runJson`) |

Registry (`src/registry.ts`): `steer` gains `JOB_NOT_RUNNING`, `STEER_EMPTY`, `STEER_INBOX_FULL` (round 2),
`STEER_NOT_READY`; `group share` gains `GROUP_CLOSED`, `GROUP_TEAM_UNKNOWN`, `SHARE_LENGTH`; `group close` gains
`GROUP_MEMBER_UNCOMMITTED`, `GROUP_RUN_LIVE`.

## Ratchets

| Ratchet | File | Before | After | Sites removed |
|---|---|---|---|---|
| `UNTYPED_THROWS` | `test/structure.test.ts` | 58 | 48 | group-control 2, group-events 3, steer-delivery 4, steer-inbox 1 |
| `OUTSIDE_RUNNER` | `test/structure.test.ts` | 11 | 8 | `group close`, `group share`, `steer` |
| `JSON_PARSE` | `test/structure.test.ts` | 23 | 17 | group-events 5, group-cabinet 1 |
| `CASTS.runtime` | `test/structure.test.ts` | 35 | 30 | group-events 5; group-cabinet's one stays (Deviation 5) |
| `THROWLESS_HANDLERS` | `test/structure.test.ts` | group-events 7, group-cabinet 1 | both 0 (entries gone) | group-control stays 3, steer-inbox 2 |
| `WITHOUT_CODE_TEST` | `test/registry.test.ts` | 44 | 42 | `GROUP_RUN_LIVE`, `GROUP_TEAM_UNKNOWN` got their tests |

`WITHOUT_SNAPSHOT` and `WITHOUT_SUCCESS_TEST` are unchanged: every new `CODE:` test compares the snapshot, and no new
test is named `limen steer: …` or `limen group share: …` (R-247 owns the success tests). Round 2 changes no baseline:
it adds and removes no site of the scans, and `STEER_INBOX_FULL`, declared now, already had its `CODE:` test, so
`WITHOUT_CODE_TEST` stays 42; its two `CODE:` tests and the new `STATE_CHANGED:` test compare the snapshot, so
`WITHOUT_SNAPSHOT` gains none.

## Proof

All from the repository root, by D-161 (a) without the full gate; plain `node --test`, no private TMPDIR. At the
working tree of round 2:

| Command | Exit | Counts |
|---|---|---|
| AC-1: `node --test test/cli/group.test.ts test/cli/steer.test.ts test/job/group-events.test.ts test/job/group-cabinet.test.ts test/job/group-control.test.ts test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts test/boundary.test.ts` | 0 | 158 / 158 pass |
| AC-2: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 139 / 139 pass |
| AC-3: `git grep -n -e 'throw new Error(' -e 'JSON.parse' -- src/job/group-events.ts src/job/group-cabinet.ts src/job/group-control.ts src/job/steer-delivery.ts src/job/steer-inbox.ts` | no line printed and no error reported (`git grep` exits 1 when nothing matches; the allow-list let no `echo $?` follow it) | no line |
| AC-4: `npx tsc --noEmit` | 0 | |
| AC-5: `npx biome check --error-on-warnings src test` | 0 | 425 files |
| `node --test test/cli/steer.test.ts test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts` | 0 | 17 / 17 pass |
| `node --test test/hook/steering.test.ts test/hook/group-peer.test.ts test/research/engine-run.test.ts test/operation.test.ts test/limit-registry.test.ts test/help.test.ts test/old-names.test.ts` | 0 | 183 / 183 pass |
| `node --test test/runtime/wrapper.test.ts test/outcome.test.ts test/final-line.test.ts` | 0 | 121 / 121 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | |

Round 1's further runs at its own tree (all exit 0): `test/limit-registry.test.ts`, `test/hook/steering.test.ts` and
`test/operation.test.ts` (65 / 65); `test/help.test.ts`, `test/old-names.test.ts`, `test/hook/group-peer.test.ts`,
`test/job/group-rounds.test.ts`, `test/research/engine-run.test.ts`, `test/project/project-wake.test.ts` (181 / 181);
`test/runtime/wrapper.test.ts`, `test/job/finalize.test.ts`, `test/job/wake-text.test.ts`, `test/cli/stats.test.ts`
(140 / 140). Round 2 did not run again those its table does not list; the main session's gate runs every test.

### Round 2: the changed tests against round 1's code

Protocol step 2: the three tests were written first and run on round 1's working tree, before the code changed:
`node --test --test-name-pattern="STEER_INBOX_FULL|last entry number" test/cli/steer.test.ts
test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts` → exit 1, 3 tests, 0 pass, 3 fail:

- `STEER_INBOX_FULL: a steer of a job whose entry numbers are all taken exits 1, says no steer can reach it any more,
  and leaves the snapshot identical`: actual `3`, `{ class: 'transient', code: 'STEER_INBOX_FULL', next: null }` and
  `steer inbox is full for /tmp/limen-plant-…/repo/.limen/jobs/2026-12-16-steer-1a2b3c4d: every entry number up to
  9999 is taken`, where it expects `1`, class `refused` and `no steer can reach 2026-12-16-steer-1a2b3c4d any more: …`.
- `STATE_CHANGED: a steer whose job's last entry number a notice took between validate and apply exits 3, names the
  same steer and leaves the snapshot identical`: `code: 'STEER_INBOX_FULL', next: null` from `enqueueSteer` in apply
  (`src/job/steer-inbox.ts:61` of round 1), where it expects `STATE_CHANGED` with the steer's command line, as round 1's
  validate held no free number.
- `STEER_INBOX_FULL: a notice to a job whose entry numbers are all taken refuses before it writes and leaves the
  snapshot identical`: `class: 'transient'` where it expects `refused` (round 1 also made the inbox folder first).

After the change, the three files whole → exit 0, 17 / 17 pass (the table above).

### The new tests at HEAD (round 1's implementer's run)

The code was written before the tests (Deviation 1), so the implementer checked every new test at HEAD with the
main session's tool:

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-231.fails-before-units
  test/cli/steer.test.ts test/job/group-events.test.ts test/job/group-control.test.ts test/job/steer-delivery.test.ts`
  → exit 0: 27 tests, 17 pass, 10 fail. The 10 are exactly the new tests: the five steer `CODE:` tests end at HEAD with
  `{"class":"refused","code":"UNTYPED","next":null}` (exit 1, where `STEER_EMPTY` expects 2 and `STEER_INBOX_FULL` 3);
  the three race tests with `TypeError: shareOperation is not a function` (`closeOperation`, `steerOperation`), the
  operation being new; the two `BAD_DATA` tests with `Missing expected rejection`, as HEAD's cast reads the damaged
  event and receipt. The 17 that pass are the existing tests and the three moved steer tests.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-231.fails-before-group
  test/cli/group.test.ts` → exit 0: 81 tests, 76 pass, 5 fail, the five new `CODE:` tests, each with code `UNTYPED`
  where it expects `SHARE_LENGTH`, `GROUP_CLOSED`, `GROUP_TEAM_UNKNOWN`, `GROUP_RUN_LIVE` or
  `GROUP_MEMBER_UNCOMMITTED`.

## Fails before

The main session's run on round 2's tree, after its gate (`node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-231.r2.gate` → exit 0, 4332/4332, the tools 872/872): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-231.r2.fails` → exit 0. It ran the nine new
and changed test files (`test/cli/group.test.ts`, `test/hook/steering.test.ts`, `test/job/group-control.test.ts`,
`test/job/group-events.test.ts`, `test/job/steer-delivery.test.ts`, `test/job/steer-inbox.test.ts`,
`test/registry.test.ts`, `test/structure.test.ts`, `test/cli/steer.test.ts`) on HEAD `e46186d6`'s code: 277 tests, 255
pass, 22 fail. Round 1's run (`R-231.fails`, after its gate `R-231.gate`, 4330/4330: 272 tests, 20 fail) failed the
same tests but round 2's two new ones, with round 1's title of the `STEER_INBOX_FULL:` test. The 22:

- the seventeen new tests of Change 5 and Decision 1:
  - `SHARE_LENGTH: group share refuses a finding of more than 4000 characters, exits 2, names the bound, and leaves
    the snapshot identical`
  - `GROUP_CLOSED: group share of a closed group exits 1 and leaves the snapshot identical`
  - `GROUP_TEAM_UNKNOWN: group share with --team of a team outside the roster exits 1, names group status in next, and
    leaves the snapshot identical`
  - `GROUP_RUN_LIVE: group close of a run whose member runs exits 1, names the group's stop in next, and leaves the
    snapshot identical`
  - `GROUP_MEMBER_UNCOMMITTED: group close of a run whose member worktree holds uncommitted work exits 1, names the
    worktree, and leaves the snapshot identical`
  - `STEER_EMPTY: a steer whose message is blank exits 2 and leaves the snapshot identical`
  - `JOB_NOT_RUNNING: a steer of a job that ended exits 1, names its state, and leaves the snapshot identical`
  - `JOB_NOT_RUNNING: a steer of a running record whose process group is gone exits 1 and leaves the snapshot
    identical`
  - `STEER_NOT_READY: a steer of a running job whose steering hook never marked its inbox ready exits 1 after its wait
    and leaves the snapshot identical`
  - `STEER_INBOX_FULL: a steer of a job whose entry numbers are all taken exits 1, says no steer can reach it any
    more, and leaves the snapshot identical`
  - `STEER_INBOX_FULL: a notice to a job whose entry numbers are all taken refuses before it writes and leaves the
    snapshot identical` (round 2)
  - `STATE_CHANGED: a steer whose job's last entry number a notice took between validate and apply exits 3, names the
    same steer and leaves the snapshot identical` (round 2)
  - `STATE_CHANGED: a close whose group launched a member between validate and apply exits 3, names the same close and
    leaves the snapshot identical`
  - `STATE_CHANGED: a share whose group a close closed between validate and apply exits 3, names the same share and
    leaves the snapshot identical`
  - `STATE_CHANGED: a steer whose job's process ended between validate and apply exits 3, names the same steer and
    leaves the snapshot identical`
  - `BAD_DATA: a delivery of a group whose event file holds a time that is no number names the file and the field`
  - `BAD_DATA: a delivery to a recipient whose receipt holds attempts that are no number names the file and the field`
- the five ratchets of `test/structure.test.ts` whose baselines fall (Change 6): `T-01: the untyped throw new Error(
  sites … are as many as their baseline count`, `T-38: every change command goes through the runner, except the listed
  ones, and no listed one does`, `T-27: JSON.parse appears … as often as its baseline count`, `T-27: the casts … are as
  many as their baseline count` (35 casts, baseline 30) and `T-01: the handlers … that can end without a throw are, file
  by file, the baseline's` (group-cabinet 1 and group-events 7 at HEAD, baseline 0).

The 255 that pass at HEAD are the existing tests, the three steer tests moved from `test/hook/steering.test.ts`, and
`test/registry.test.ts`'s `WITHOUT_CODE_TEST` ratchet, whose count at HEAD's registry with the new `CODE:` tests is
already its new baseline.

## Deviations from the ticket

1. **Order of work (round 1).** Round 1's change was written before its tests; every new test was then run at HEAD
   with `fails-before.mjs` and fails there for the reason it checks (Proof). Round 2 wrote its three tests first and
   saw them fail against round 1's code before it changed the code (Proof → Round 2), and ran no `fails-before.mjs`.
2. **The steer's lock is the job's lock, not an inbox lock.** Change 1 names "the job's inbox for steer"; the inbox has
   no lock of its own, and the facts the steer holds are the job's record and process. `{ folder: jobDir }` is the lock
   every write of the job's record takes, its end's transition too (which counts the steers never delivered), and the
   one `limen stop`'s apply takes, so a job that ends after validate either counts the steer or ends the steer in
   `STATE_CHANGED`. A lock of the inbox alone would guard nothing another writer takes.
3. **The share takes the launch lock, and writes under the cabinet lock inside it; the close writes `run.json` under
   the cabinet lock inside the launch lock.** The launch lock is the ticket's, which the close also takes, so a close
   and a share read and write `closed` in turn. The events and receipts keep the cabinet lock that their every writer
   (the lifecycle sweep, a delivery, its receipts) takes, and the close's write of `run.json` joins the other writers
   of that file (stop, rounds, member claims, the land job), which take the cabinet lock. Lock order: launch, then
   cabinet, as a spawn's.
4. **Codes reused for the same failure.** A closed group (`GROUP_CLOSED`), a team out of the roster
   (`GROUP_TEAM_UNKNOWN`) and a member not over (`GROUP_RUN_LIVE`) already have codes of their own in the group's
   launches, land and start (T-18: one word per thing). The steer's two "not running" errors share `JOB_NOT_RUNNING`,
   each with its own message; a running record with no pid is the same failure there. The blank steer is a usage
   error, `STEER_EMPTY`, as the blank or long finding is (the ticket's class list names neither the blank steer nor a
   code).
5. **The run file keeps `GROUP_RECORD` and its cast.** The ticket asks `BAD_DATA` for a group file that does not read,
   and its Migration moves "a damaged group file from an internal or untyped failure" to it; the run file was neither:
   it refuses with `GROUP_RECORD`, naming the file and never its text, which group land's and the cabinet's tests assert
   (R-206 Decisions 11 and 12). Its parse goes through `parseJson` with the boundary's `object()` and keeps both
   messages. Its one cast stays, moved to `Object.fromEntries(fields) as GroupRun`: `runOf` checks only the fields its
   readers index, and runs of older Limens lack others (no `routes`, no `rounds`), which `runOf` and `teamRoute` read
   as absent, so a validator of the whole type would have to invent defaults that change what an old run does.
6. **An event's id has a form.** It names its file and its receipts' files, so `eventOf` takes only letters, digits,
   dots, underscores and hyphens starting with a letter or digit, as every share, sweep and older result wrote it; an id
   with `/` is `BAD_DATA`.
7. **Messages.** The closed group's and the team's refusals got whole sentences with the group named (they were "group
   is closed" and "the team to share with is not in the roster"); the team's names `group status` and gives it as
   `next`. A running record whose process group is gone says why: `<id> is not running: its process group is gone; not
   steered`. The full inbox names the last number. The other messages are as before.
8. **The limit registry and its generated table.** `share-characters`' place is `shareOperation`, where the check
   runs; `docs/setup.md`'s limits table changes the one cell to match the registry (A-084).
9. **Moved tests.** The three tests of `test/hook/steering.test.ts` that run `limen steer` moved to
   `test/cli/steer.test.ts` with their helper `steers`. `test/old-names.test.ts` "limen watch, limen unwatch and limen
   steer --running refuse with one removal line each, …" also runs `limen steer --running`; it stays, as its subject is
   the removed names of `src/old-names.ts`.
10. **The ready mark is read through `view.text`** (review note 4; Decision 1). Steer's validate reads `steer/ready`
    through the runner's read view, not `textFile`: a read failure other than a missing file is now named and ends the
    steer (T-01), where `textFile` took every failure for "not ready"; and a mark of whitespace counts as ready, a state
    Limen never makes, since the hook writes `1\n` with an exclusive atomic write (`hook/steering.ts:129`). No code
    change.
11. **Round 2: two tests beyond the one Decision 1 names.** Decision 1 names the change of the `STEER_INBOX_FULL:` test
    of `test/cli/steer.test.ts`. Two mechanisms of the fix had no test, so each got one, written first and failing at
    round 1's code (Proof): the held free number's re-read under the job's lock (`STATE_CHANGED: a steer whose job's
    last entry number a notice took …`, `test/job/steer-delivery.test.ts`) and `enqueueSteer`'s own refusal before its
    first write (`STEER_INBOX_FULL: a notice to a job …`, `test/job/steer-inbox.test.ts`).
12. **Round 2's choices inside the fix.** (a) The held fact is that a number is left, `freeNumber(jobDir) !==
    undefined`, not the number itself: a deadline notice or another steer that takes a number after validate leaves
    the next free, so only the last number's loss ends the steer in `STATE_CHANGED`. (b) Names: `freeNumber` (the one
    read of the highest number, which validate and `enqueueSteer` share; it returns the next number or undefined) and
    `inboxFull` (the one builder of the refusal, which takes the job's id from steer and its folder from
    `enqueueSteer`, which knows only that). (c) The message: `no steer can reach <job> any more: every entry number up
    to 9999 is taken, and a delivered or rejected entry keeps its number`. (d) `enqueueSteer`'s loop still ends, as in
    round 1, when concurrent writers took every number from its first read to 9999; it throws the same refusal there,
    after its `mkdir` (Open points).

## Unmeasured

None: every change runs in the tests above.

## Open points

- The run file's one remaining cast, `Object.fromEntries(fields) as GroupRun` in `runJson`
  (`src/job/group-cabinet.ts`), stays for R-082's zero `CASTS` ratchet (Deviation 5; review note 2).
- A window the job's lock cannot close: the deadline notices of the wrapper and the research run write through
  `enqueueSteer` without the job's lock, so one that takes the last number after steer's apply re-read the held fact
  and before `enqueueSteer`'s own read makes `enqueueSteer` refuse inside apply, which the runner ends as
  `REFUSED_AFTER_VALIDATE` (exit 5), not `STATE_CHANGED`; the same holds for the refusal after its loop (Deviation 12
  (d)), which also follows its `mkdir`. Reaching it takes a job at entry 9998 and a notice within that moment. Closing
  it would make the notices take the job's lock, a change of the wrapper and the research run outside this ticket; a
  note of `plan.md` → `## Tickets` gives it to R-235 (review round 2, note 1; D-092).
- `docs/commands.md` (steer, group), `docs/jobs.md` (Steer) and `docs/groups.md` do not name the new codes yet; the
  ticket names no doc change, and the docs are written from the final code later (R-081).
- A share now waits for the launch lock, which a group advance holds while it launches a round's continuations, and a
  spawn while it launches one member: a member's share during a launch waits for it, up to the lock's bound
  (`LOCK_TIMEOUT`, exit 3).
- The implementer's two `fails-before.mjs` files stay in `node_modules/.rebuild-review/` (`R-231.fails-before-units`,
  `R-231.fails-before-group`), ignored files like the others.
- No test failed for an environmental reason in these runs, round 1's or round 2's; the GitHub poller's tests, which
  need a private TMPDIR, were not among them.
