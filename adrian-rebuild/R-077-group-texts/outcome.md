<!-- PL: Wynik R-077 (12.12, zamknięty po rundzie 2 recenzji, PASS; bramka sesji głównej exit 0): trzy
teksty grup z ticketu słowo w słowo, linia rundy na końcu każdej rundy poza `final` (także pierwszej, w pakiecie
zespołu), reguła syntezy tuż po instrukcji rundy `final`, `draft` dodawany przed samotnym `final`, odmowy grup z nowymi
tekstami i `next` oraz „coordinator” zamiast „lead”. Runda 2 robi poprawki R1-1–R1-7: dwie linie `docs/setup.md`,
`next` odmowy `LAND_IN_GROUP` bez odczytu przebiegu dla grupy o złej formie i bez ścieżki z identyfikatora zadania
końcowego o złej formie (dwa nowe testy, oba padały przed poprawką), `FINAL_ROUND` w `group-cabinet.ts`, test
powtórnego startu z `draft,final` i komentarze „dlaczego”. Testy zakresu, tsc, Biome i check.mjs przechodzą. -->

# R-077 outcome

## What was done

1. **The three texts** (Change 1–3): `templates/modules/group/manual.md`, `templates/group-member.md` and
   `templates/team.md` hold the ticket's fenced blocks word for word. A script cut each block out of `ticket.md` and
   removed only the list indent (three spaces), so no text was retyped. Each file ends with one newline. The
   `removed by R-077 (…)` markers went with the old texts (AC-6).
2. **Round lines** (Change 4):
   - `FINAL_ROUND` moved from `group-control.ts` to `src/job/group-cabinet.ts`, where `finalJob` reads it, so the
     packet, the rounds, the start and `finalJob` share one constant, which each imports with no import cycle (R1-5).
   - `src/job/group-packet.ts` gains `roundEnd(run, round)`: a blank line and `Your final message is your round <n>
     result; Limen saves it for the next round.`, or nothing for the final round.
   - `memberPacket` puts `roundEnd` after a team's round instruction, so the first round's instruction, in the team's
     packet, ends with its round line (see Deviation 5). A worker's packet holds no round, as before.
   - `roundPrompt` (`src/job/group-rounds.ts`): every round but the final one ends with `roundEnd`, as before. The
     final round's continuation is its instruction, a blank line, `synthesisRule()`, a blank line, then the team
     results, and no round line.
   - `synthesisRule()`'s doc comment, and the header comment of `src/runtime/context-message.ts`, name the group's
     final round as the rule's second reader beside the judge's task (R-078 Open points 1).
3. **A lone `final`** (Change 5, `src/job/group-control.ts`): `addedRound` gives the round a start adds, `final` when
   `--rounds` lacks it, `draft` when `--rounds` is `final` alone; `withAdded` puts it in place, and `addedLine` prints
   the start's line for either (the ticket's text for the lone `final`, `finalAddedLine`'s old text for a missing
   `final`). `GroupFlags.finalAdded` became `added`, and `GroupStartPlan.finalLine` became `addedLine`. The doc
   comments of `addedRound` and `withAdded` say why: the start ends every group with `final` (T-35 (1)), and a lone
   `final` has no earlier round to synthesize (Q-173 settlement 7, D-262 (7); R1-7).
4. **Refusals** (Change 6):
   - `LAND_IN_GROUP` of the environment guard (`src/job/landing.ts`): the ticket's text, `next` null.
   - `LAND_IN_GROUP` of the record: its text stays; `groupNext` gives `next`: `limen group land <id>` when the run is
     not closed, has finished and its final job's record is `done` (the group wake's condition for its land command),
     `limen group status <id>` when the run is not closed and has no such final result, and null when it is closed. To
     read the run, `src/job/group-cabinet.ts` gains `presentRun`, the run or undefined when nothing is at its file's
     path; `readRunSync` now throws `noRun` on that undefined, so every other reader is unchanged.
   - Round 2 (R1-2): a record whose `group` is not of the form `GROUP_ID` (`src/job/record.ts`) gets `next` null before
     any run is read, so land refuses it with `LAND_IN_GROUP` and the record's text, as before this change, never with
     the run read's `RECORD_GROUP_ID`, which land does not declare.
   - Round 2 (R1-3): before it joins the final job's id into a path, `groupNext` checks the final job with
     `ofLimenForm` (`src/job/group-cabinet.ts`): its id of the form `SESSION_ID` and its team of the form `TEAM_NAME`,
     the group wake's own check (`src/project/project-wake.ts`), which now calls the same function. A final job that
     fails it gives `limen group status <id>`, since the wake then names no land either.
   - `GROUP_COORDINATOR_ONLY` (was `GROUP_LEAD_ONLY`): start's guard has the ticket's text; `coordinatorGroup` (was
     `leadGroup`) gives `only the project's registered coordinator may <command>; run limen group status to inspect your
     group's members`, with `next` `limen group status`. The callers pass `stop the group`, `land the group's final
     result` and `close the group` as `<command>`.
   - `GROUP_PACKET_UNCOMMITTED`: `group packet <path> is not committed; run limen ticket commit <code> before starting`,
     `next` `limen ticket commit <code>`, the code from the feature folder's name (`ticketNumberOf`).
5. **`group wait`** (Change 7, `src/old-names.ts`): the `feature` and `instead` of the ticket.
6. **One word for the coordinator** (Change 8):
   - Texts a model or the owner reads: the refusals above; `GROUP_ALLOWANCE` (`before asking the coordinator`),
     `GROUP_NOT_FINISHED` of group land (`Limen tells the coordinator the result …`), `GROUP_NOT_ALLOWED`
     (`src/job/continuation.ts`), `SPAWN_LEAD_ROLE`'s text (`src/job/spawning.ts`, which still refuses the names
     `coordinator` and `lead`), the status line `the coordinator decides` (`src/project/summary.ts`), the stop reason
     `group stopped by the coordinator`, the limit `team-reason-characters`' reason (`src/limit-registry.ts`, and its
     generated row in `docs/setup.md`), the help of `src/registry.ts` (the group id's `about`, the summaries of `group
     start` and `group stop`) and of `src/old-names.ts`, and the printed lines of `bin/limen-group-fixture.mjs`.
   - Events: a finding the coordinator shares has the author and the team `coordinator` (`COORDINATOR_RECIPIENT`,
     exported from `group-cabinet.ts` and read by `group-events.ts`).
   - Identifiers: `leadGroup` → `coordinatorGroup`, `GROUP_LEAD_ONLY` → `GROUP_COORDINATOR_ONLY`, `LEAD_RECIPIENT` →
     `COORDINATOR_RECIPIENT`, and `claimsOwnerFacingLead` → `claimsCoordinator` (`spawning.ts`, private).
   - The comments of every touched file follow, tests included (`registeredLead` → `asCoordinator`, `LEAD` →
     `COORDINATOR` in `test/cli/group.test.ts` and `test/s8-groups.test.ts`).
   - Untouched, as the ticket says: the note's lead (`--note`, `LEAD_HEADING`, `leadSection`), lead time, the lead
     byte, the usage line's lead, the run's fields `lead` and `leadPane` and `.limen/group-leads/` with its migration
     text.
7. **Docs** (Change 9): `docs/groups.md` and `docs/commands.md` say `coordinator` for the group's coordinator; the
   final round's writer is the first team, in the roster's order, whose job ended `done` in the round before; a start
   adds `draft` before a lone `final`; the round lines and the synthesis rule's place; the group's synthesis is the
   final team's result, which the wake counts, not a `group/synthesis.md` the coordinator writes; the refusals of
   Change 6 and `limen ticket commit` for the packet. Round 2: `docs/groups.md` says that the first round's
   instruction, in the team's packet, ends with its round line, and that a later round's task ends with its round
   line as the first round's instruction does, no more (R1-4); `docs/setup.md` line 66 says "the coordinator, which
   starts a group, hears the group once by its wake", and line 257 "The project's registered coordinator is every
   group's coordinator: only it starts, stops, lands and closes a group" (R1-1). The lines that keep "lead" in another
   sense stay: the `--note` lead (lines 123, 334, 337), the label example of `docs/jobs.md` line 142 and the text
   `limen migrate` prints for `.limen/group-leads/` (line 240).

### Tests (Change 10)

- `test/job/group-packet.test.ts`: "a team's first-round packet ends with its round's instruction, a blank line and the
  line of its round 1 result" (new behaviour); "a worker's packet holds the group contract and no round's instruction
  or round line" (pins today's behaviour).
- `test/s8-groups.test.ts` (where the round prompts run): "a team's continuation into the critique round ends with the
  line of its round 2 result" (pins today's behaviour) and "the final round's continuation holds its instruction, the
  synthesis rule, then the team results, and no round line" (new), both reading the task files of the story's second
  group.
- `test/cli/group.test.ts`: "--rounds final alone gets draft before it, the start says so, and the first round is the
  draft"; `GROUP_COORDINATOR_ONLY` of start (new test), of stop and of land (the two `GROUP_LEAD_ONLY` tests renamed,
  now with the whole outcome and text); `GROUP_PACKET_UNCOMMITTED` refused for an uncommitted brief, with its `next`
  and an identical snapshot, then `limen ticket commit F001`, then the start passing. `limen ticket commit` commits the
  brief, so no `BLOCKED` was needed. `GROUP_PACKET_UNCOMMITTED` leaves the list `WITHOUT_CODE_TEST` of
  `test/registry.test.ts`, since it has its test now.
- `test/cli/land-refusals.test.ts`: the guard's text, and the record's `next` in the three states (open with a final
  result, open without one, closed); the record test of a group whose run file is gone is unchanged (`next` null).
  Round 2: "LAND_IN_GROUP: land of a done job whose record names a group not of a group id's form exits 1 with next
  null and leaves the snapshot identical" (R1-2, the record's group `../g1`), and "LAND_IN_GROUP: land of a job of a
  finished group whose run names its final job by an id or a team not of Limen's form names limen group status in
  next and leaves the snapshot identical" (R1-3; the final member's id `../jobs/<id>`, which `join` resolves to the
  done job's own folder, then its team `../team-1`, in one plant). The run file's writer of the three state tests
  became `writeGroupRun`, which the R1-3 test calls twice.
- `test/cli/old-names.test.ts`: the `group wait` line.
- `test/cli/spawn.test.ts`: `SPAWN_LEAD_ROLE`'s text.
- `node --test test/rewrite-references.ts` rewrote `test/runtime/context-message/group-team.md` and
  `group-team-continuation.md`: the `# Team` heading and the new team text, nothing else.

### The tests that start `--rounds final` (Change 5)

- `test/s8-groups.test.ts`, the team with a worker allowance (line 392 at the ticket): about the workers' ends, so it
  gives `--rounds draft,final`. Its draft's end starts team-1's final round, so the test now waits for that job to end,
  and reads the draft job's receipts without the events of the final job's lifecycle, which reach the ended draft job
  and stay queued.
- `test/group-extensions.test.ts`, "a repeated start keeps the original selections" (line 201): about the selections,
  so it gives `--rounds draft,final` (R1-6) and asserts no rounds; the lone `final`'s completion is pinned only by
  `test/cli/group.test.ts` (T-29). It waits for the final round's job, checks that job's selections as those of its
  own team, and counts the three jobs of the two rounds, so no later round adds one while it counts.

### A start run again for a run written with `final` alone

No such run exists (the module is off, G1.10; the projects are paused, D-113). From the code: a start that finds the
feature's open run keeps the run's recorded rounds (`validateGroupStart`; `groupSettings` checks the new flags only),
prints no added-round line (`addedLine: undefined`) and starts each team that has no first-round job, or whose job
never ran (`teamsToStart`), with the label `… · final`. That team's first task holds the final round's instruction as
round 1 of 1, with no round line (`roundEnd` gives none for `final`) and no synthesis rule, which only a continuation's
`roundPrompt` appends. Every team works round 1 (`roundTeams` takes all teams in the first round), and the group's
result is the first team's job of that round (`finalJob`), as before R-077.

### Values

| Value | Before (HEAD `8a7bf545`) | After |
| --- | --- | --- |
| Team's context message, every module on | 6,161 B, 1,540 ≈tokens | 6,100 B, **1,525** ≈tokens (budget 1,546) |
| Coordinator's context message, every module on | 31,161 B, 7,790 ≈tokens | 30,637 B, **7,659** ≈tokens (budget 8,156) |

Measured the way the T-09 budget test counts them (UTF-8 bytes / 4, rounded; a project as `limen init` leaves it,
published, with every module on), by a scratch test outside the repository run on the working tree and on `git archive
HEAD`. No budget was raised.

## Proof

All commands ran from the repository root on the working tree. D-161 (a): the full gate and AC-7 (`npm run check`)
are the main session's.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/runtime/context-message.test.ts test/templates.test.ts test/job/group-packet.test.ts test/s8-groups.test.ts test/group-extensions.test.ts test/cli/group.test.ts test/cli/land-refusals.test.ts test/cli/old-names.test.ts` | 0 | 247 tests, 247 pass, 0 fail, 0 skipped |
| The other tests of the change's scope: `node --test test/registry.test.ts test/structure.test.ts test/help.test.ts test/limit-registry.test.ts test/s1-spawn.test.ts test/job/group-control.test.ts test/job/group-cabinet.test.ts test/job/group-events.test.ts test/job/group-rounds.test.ts test/hook/group-peer.test.ts test/bin/limen-group-fixture.test.ts test/research/engine-run.test.ts test/project/project-wake.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` | 0 | 482 tests, 482 pass, 0 fail, 0 skipped |
| `node --test --test-name-pattern="LAND_IN_GROUP\|GROUP_RECORD" test/cli/land-refusals.test.ts`, after the `GROUP_RECORD` test was added | 0 | 6 tests, 6 pass |
| `node --test test/registry.test.ts test/structure.test.ts`, then `node --test --test-name-pattern=SPAWN_LEAD_ROLE test/cli/spawn.test.ts`, after the last test edit (that test's name) | 0, 0 | 120 tests, 120 pass; 1 test, 1 pass |
| `node --test adrian-rebuild/tools/test-context-size.mjs` | 0 | 6 tests, 6 pass |
| `node --test test/rewrite-references.ts`, then `git status --short test/runtime/context-message/` | 0 | 114 tests, 114 pass; `group-team.md` and `group-team-continuation.md` rewritten, no other |
| AC-2: `npx tsc --noEmit` | 0 | no output |
| AC-3: `npx biome check --error-on-warnings src test hook bin` | 0 | 445 files, no fixes |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |
| AC-4: `git grep -n -i -w -E "lead\|leads" -- templates/team.md templates/group-member.md templates/modules/group/manual.md docs/groups.md` | 1 | no line |
| AC-5: `git grep -n -E "leadGroup\|GROUP_LEAD_ONLY\|LEAD_RECIPIENT" -- src hook bin test docs` | 1 | no line |
| AC-6: `git grep -n "removed by R-077" -- templates` | 1 | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

Round 2 (the fixes R1-1–R1-7), on the working tree after them:

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: the command above | 0 | 249 tests, 249 pass, 0 fail, 0 skipped (round 1's 247 and the two new land tests) |
| The other tests of the round-2 scope: `node --test test/registry.test.ts test/structure.test.ts test/job/group-cabinet.test.ts test/job/group-control.test.ts test/job/group-events.test.ts test/job/group-rounds.test.ts test/job/landing.test.ts test/project/project-wake.test.ts test/hook/wake.test.ts test/hook/group-peer.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/help.test.ts test/limit-registry.test.ts test/bin/limen-group-fixture.test.ts` | 0 | 506 tests, 506 pass, 0 fail, 0 skipped |
| `node --test test/cli/land-refusals.test.ts test/group-extensions.test.ts`, right after the fixes | 0 | 56 tests, 56 pass |
| AC-2: `npx tsc --noEmit` | 0 | no output |
| AC-3: `npx biome check --error-on-warnings src test hook bin` | 0 | 445 files, no fixes |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |
| AC-4, AC-5, AC-6: the three `git grep` commands above | 1, 1, 1 | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

The comment of `ofLimenForm` was rewrapped to 120 columns after the AC-1 run and during the scope run; no code
changed with it. After it: tsc, both Biome runs and `check.mjs` again → exit 0 each, and `node --test
test/cli/land-refusals.test.ts test/project/project-wake.test.ts` → exit 0, 102 tests, 102 pass.

### The tests that failed before the change

Each test was written and run before any code or text change, at `HEAD` `8a7bf545`:

- `node --test test/job/group-packet.test.ts` → 3 tests, 2 pass, 1 fail: "a team's first-round packet ends with …":
  `[false, '', 'Round 1 of 2: draft. Work the ticket alone, …']` against `[true, '', 'Your final message is your round 1
  result; Limen saves it for the next round.']`, since the first round had no round line.
- `node --test --test-name-pattern="GROUP_COORDINATOR_ONLY|GROUP_PACKET_UNCOMMITTED|--rounds final alone"
  test/cli/group.test.ts` → 5 tests, 0 pass, 5 fail: the start, stop and land refusals gave `code: 'GROUP_LEAD_ONLY'`;
  `GROUP_PACKET_UNCOMMITTED` gave `next: null` and `… run git add spec/features/active/F001-demo/group/brief.md and
  commit before starting`; `--rounds final` gave the rounds `['final']` and the first line `started F001 team-1 m ·
  final`.
- `node --test --test-name-pattern="LAND_IN_GROUP" test/cli/land-refusals.test.ts` → 5 tests, 2 pass, 3 fail: the
  guard's text was `group members cannot land; the owner-facing lead owns landing`, and the open group's two states gave
  `next: null` against `limen group land g1` and `limen group status g1`. The closed state and the gone run passed,
  since `next` was null before. The `GROUP_RECORD` test, added after the change, was run on `git archive HEAD`
  in a temporary folder with the test file copied in: 1 test, 0 pass, 1 fail, `code: 'LAND_IN_GROUP'` and the record's
  text against `GROUP_RECORD` and `the run file …/.limen/groups/g1/run.json of group g1 is no JSON`, since `HEAD` read no
  run.
- `node --test --test-name-pattern="group wait" test/cli/old-names.test.ts` → 1 test, 0 pass, 1 fail: the line said
  "workers' results".
- `node --test test/s8-groups.test.ts` → 12 tests, 10 pass, 2 fail: "the final round's continuation holds …" got the
  team results right after the instruction and the line `Your final message is your round 3 result; Limen saves it
  for the next round.` at the end, against `synthesisRule()` and no round line. The other failure was the test's own:
  its wait for the final round's job watched the job's folder before the job had made it (`ENOENT … watch`); the test
  now waits for the folder first. The critique round's line passed, since later rounds had it before.

Round 2: the two new tests were written and run before their fixes, on the working tree of round 1 (the change of
round 1 over `HEAD` `8a7bf545`), since their mechanism is round 1's:

- `node --test --test-name-pattern="not of a group id's form|not of Limen's form" test/cli/land-refusals.test.ts` →
  exit 1, 2 tests, 0 pass, 2 fail:
  - R1-2: `code: 'RECORD_GROUP_ID'` and `invalid group ID "../g1"; run limen group start FEATURE with the group
    settings` against `code: 'LAND_IN_GROUP'` and `job 2026-11-25-hand-1a2b3c4d belongs to group ../g1; a member's job
    never lands on its own, only its group's result does`.
  - R1-3: `{"id":"../jobs/2026-11-25-hand-1a2b3c4d"}: … next: 'limen group land g1'` against `next: 'limen group status
    g1'`, since `join` led the run's id to the done job's own folder. The test stops at its first case, so the team's
    case was run first once, by a temporary swap of the two cases that was then undone: `{"team":"../team-1"}: …
    next: 'limen group land g1'` against `next: 'limen group status g1'`, 1 test, 0 pass, 1 fail.
- At `HEAD` (`git archive HEAD` in the operating system's temporary folder, with the round-2 test file copied in),
  the same command → exit 1, 2 tests, 1 pass, 1 fail: the R1-2 test passes, since `HEAD`'s land read no run and gave
  the same code, text and `next` null, so it pins round 1's regression and nothing of `HEAD`; the R1-3 test fails with
  `next: null` against `next: 'limen group status g1'`, since `HEAD` gave no `next`. `test/cli/land-refusals.test.ts`
  fails at `HEAD` as a file either way (round 1's tests).

## Fails before

The main session's run after review round 2's fixes, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-077.fails` (2026-12-12) → exit 0: the eight changed test files at `HEAD` `8a7bf545`
(`test/cli/group.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/old-names.test.ts`, `test/cli/spawn.test.ts`,
`test/group-extensions.test.ts`, `test/job/group-packet.test.ts`, `test/registry.test.ts`, `test/s8-groups.test.ts`),
run together, fail there, 15 tests in all: `GROUP_COORDINATOR_ONLY` of start, stop and land;
`GROUP_PACKET_UNCOMMITTED`; `--rounds final` alone; `LAND_IN_GROUP` of the guard, of the record's two open states and
of a run whose final job's id or team is not of Limen's form (R1-3); `GROUP_RECORD` of land; `REMOVED` of `group wait`;
`SPAWN_LEAD_ROLE`; the first round's packet; T-28 (1) of `test/registry.test.ts` (`GROUP_PACKET_UNCOMMITTED` left
`WITHOUT_CODE_TEST`); and the final round's continuation. Two changed tests pass at HEAD, as they should: the repeated
start of `test/group-extensions.test.ts`, which gives `--rounds draft,final` since R1-6 and pins no new behaviour, and
the record whose group is not of a group id's form (R1-2), which guards against round 1's regression, not against
HEAD. The first run, before the fixes of round 2, gave the same 14 failures without R1-3's test, and the repeated start
failed there on its rounds. The main session's gate after round 2, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-077.gate` → exit 0: `npm run check` 4,174 tests, 4,174 pass, then the tools' tests 872,
872 pass.

## Deviations from the ticket

1. **Files beyond Change 8's list, for AC-8.** Three owner-read lines outside the list called the group's coordinator
   "lead": `docs/jobs.md` (the wake table's row `Group lead`, and "Lead ownership comes from the coordinator pane" in
   the labels' bullet) and `docs/herdr-status.md` line 22 ("the lead decides what lands", the status line that
   `src/project/summary.ts` changes). Each now says `coordinator`.
2. **The record's `LAND_IN_GROUP` in states the ticket does not name.** Its `next` reads the group's run
   (`presentRun`): when nothing is at the run file's path, `next` is null and the text stays, as before (the existing
   test of a record that names the group `g1` with no run passes unchanged); a run file that does not read refuses as
   its read does, `GROUP_RECORD` (exit 1) or `GROUP_UNREADABLE` (exit 4), naming the file (T-01), so `GROUP_RECORD`
   joins `land`'s `refuses` in `src/registry.ts` and has a test of its own in `test/cli/land-refusals.test.ts`
   (it fails before the change, which read no run). A final job whose record does not read refuses as `readRecord`
   does, through the validate's read interface. Round 2: a record whose group is not of a group id's form reads no
   run, so it keeps `LAND_IN_GROUP` with `next` null (R1-2), and a final job whose id or team is not of Limen's form
   gives `limen group status <id>` with no record read (R1-3).
3. **`<command>` of `GROUP_COORDINATOR_ONLY`.** The ticket's form is `only the project's registered coordinator may
   <command>`; the callers give `stop the group`, `land the group's final result` and `close the group` (before:
   `stop`, `land its final result`, `close`), so the sentence names what is stopped, landed or closed.
4. **`GROUP_PACKET_UNCOMMITTED` of a folder with no ticket number.** `limen ticket commit` takes a ticket number, so a
   feature folder whose name holds none gets `group packet <path> is not committed; commit it before starting` and
   `next` null. No test covers this branch.
5. **The first round's line ends the packet, not `task.md`.** `memberPacket` ends a team's first-round packet with the
   round line, and the test pins the packet (Change 10 asks "a team's first task ends with the round line of round 1").
   A team's `task.md` is the packet, a blank line, then the start's own task words, `Work the ticket as team-N of the
   group. Ticket: <path>` (`teamSpawns`), which stay last, since moving them would change `jobTaskBody` for every
   group spawn. Review round 1 settled it with no change of code (R1-4): Change 4 places the first round's line in the
   packet; `docs/groups.md` now says only that the first round's instruction, in the team's packet, ends with its
   round line.
6. **Identifiers beyond the list.** `claimsOwnerFacingLead` (private, `src/job/spawning.ts`) became
   `claimsCoordinator` (T-18, W2: code identifiers included); in the touched tests `registeredLead` became
   `asCoordinator`, `LEAD` became `COORDINATOR`, and s8's session `s8-lead` became `s8-coordinator`. The tests'
   `LEAD_SESSION` stays: it is the value of a pre-R-206 run's field `lead`, which the ticket leaves.
7. **Docs.** With `group/synthesis.md`, the sentence on filing selected round results in `group/findings/` went from
   `docs/groups.md`, since both described a filing by the coordinator, while the group's synthesis is the final
   team's result.
8. **The s8 test of a team with workers** gives `--rounds draft,final`, waits for the final round's job, and leaves the
   final job's lifecycle receipts out of its count (see above); `test/group-extensions.test.ts` gives `--rounds
   draft,final` too (R1-6) and counts three jobs.
9. **`src/project/project-wake.ts`, a file no item of `## Change` names** (round 2). R1-3 makes land's `next` check the
   final job as the group's wake does, so the check is one function, `ofLimenForm` in `src/job/group-cabinet.ts`, which
   both call (T-25 (2): a pure function that a second module needs moves to the module that owns the concept); the
   wake's behaviour is unchanged. Since the file is now touched, its header comment says "its coordinator, the
   registered one" where it said "its lead, the registered coordinator" (Change 8: the touched files' comments
   follow).

## Unmeasured

- Whether real teams follow the texts (a team merges its workers' branches, the final team takes the commits it keeps,
  the final result has the rule's lines) is model behaviour that the fake engine cannot show: `unmeasured`, M-11,
  observed by the trial group of seat step 8.1 (the ticket's Risk).
- The team's and the coordinator's sizes above stay within today's budgets, which are no measurement: M-13 (R-086 sets
  the final values).

## Open points

1. `SPAWN_LEAD_ROLE` keeps its name: it names the refused role `lead`, which Change 8 keeps refused, and a renamed code
   would change `spawn`'s contract, which the ticket does not name. Its text now says `coordinator`.
2. Comments of files this change does not touch still call the group's coordinator "lead" (Change 8 makes only the
   touched files' comments follow): `hook/group-peer.ts` lines 4-5, `hook/wake.ts` line 1656, `src/commands/group.ts`
   lines 52, 61 and 71, `src/picture/activity.ts` line 53, `src/platform/ancestry.ts` line 2,
   `src/runtime/coordinator-registration.ts` line 194,
   `src/runtime/hook-set.ts` line 7, `src/runtime/reap.ts` line 304, and the names and comments of untouched tests
   (`test/job/group-rounds.test.ts`, `test/job/group-cabinet.test.ts`, `test/cli/continue.test.ts`,
   `test/cli/old-hosted.test.ts`, `test/hook/group-peer.test.ts`, `test/runtime/hook-set.test.ts`,
   `test/limit-registry.test.ts`, `test/bin/limen-group-fixture.test.ts`). No model or owner reads them.
3. A run recorded with `final` alone, continued by a start run again, starts its missing teams in the final round with
   no synthesis rule (see above). No such run exists; a fix would be a migration, which the ticket rules out.
4. `GROUP_PACKET_UNCOMMITTED`'s fallback for a feature folder whose name holds no ticket number (Deviation 4, `commit
   it before starting`, `next` null) has no test; `groupFeature` accepts such a folder, since it checks only the
   `spec/features/` prefix, so the branch can run (review round 2, note 2).
5. Before this change and outside its scope: `--rounds critique,final` or `revise,final` is accepted (`groupSettings`
   checks only that `final` is last), so a group's first round can be `critique` or `revise`, whose instruction, in the
   team's packet, asks for results that a first round's packet does not name; settlement 7 completes only a lone
   `final` (review round 2, note 4). No ticket of the plan rewrites the group's rounds after this one.

## Review round 2's fix by the main session

`docs/commands.md` (land's refusals) and `docs/groups.md` (Land) name `GROUP_RECORD`, which land now declares, and
`GROUP_UNREADABLE` (exit 4) for a run file that cannot be read, each naming the file (review round 2, note 1; a `PASS`
round whose fix touches only `docs/`, D-053 (2)).
