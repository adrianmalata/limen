<!-- PL: Wynik R-248 (17.12, noc D-274, szkic implementera po rundzie 3): każdy wskazany test sprawdza jeden mechanizm
(podziały copiedText, engine-run, runs, research-account, forecasting, tabeli odmów spawn i odmów w całym biegu grupy,
testów R-220 przy jednym biegu grupy z `before`), test budzika sprawdza zdanie o land, wiadomość końcową i zadanie
zamiast każdego słowa „land”, a linia `Result:` ma własny test w wake-text. Nazwy mają najwyżej jeden identyfikator,
lista `MANY_IDENTIFIERS` zniknęła, a każdy zmieniony plik testów otwiera się jedną linią do 120 kolumn. Runda 2 dała
testowi wyścigu w spawning nagłówek `STATE_CHANGED:` i wyjęła z całego biegu grupy odmowy GROUP_REVIEW_BRANCH,
GROUP_ALLOWANCE i GROUP_TEAM_JOB; runda 3 przywróciła kontrolę GROUP_ALLOWANCE (jej test `CODE:` zapełnia jedyny slot
samym workerem, więc tylko bieg pokazuje sloty recenzji i kontynuacji), a oba testy `CODE:` GROUP_EXTENSIONS (spawn
i continue) sprawdzają słowa „recorded team extensions”. Sprawdzenie słów odmowy GROUP_EXTENSIONS_PARENT zostaje
w biegu (punkt otwarty 1); zmienia się tylko `test/`. Stan: zamknięty po rundzie 3 recenzji (PASS), bramka sesji
głównej zielona po każdej rundzie. -->

# R-248 outcome

## What was done

Only `test/` changed (21 files). Line numbers are those of the working tree.

### Splits (Change 1)

Each half has its own fixture and checks one mechanism; together the halves assert what the old test asserted.

1. `project/published-copy.test.ts` "BAD_DATA: copiedText refuses a folder or a FIFO …" became `:443` "BAD_DATA: copiedText
   refuses a folder at the path, which is no regular file" and `:448` "BAD_DATA: copiedText refuses a FIFO at the path,
   which is no regular file" (the FIFO's writer stays with the FIFO half).
2. `research/engine-run.test.ts` "a run whose engine runs past its route's timeout fails, kind timeout, after the 80 %
   steer …" became `:259` "a run whose engine runs past its route's timeout fails, kind timeout" (the end's failure)
   and `:267` "a run whose engine runs past 80 % of its route's timeout gets one steer with the researcher's text"
   (the steer's count and text). Each makes its own 3 s run.
3. `research/runs.test.ts` "an end file of another run, one whose state and failure do not agree, and one with a reset
   time and no quota is no end" became five tests, one per file, through one helper `refusal`: `:187` another run,
   `:192` done with a failure, `:197` failed with no failure, `:202` a reset time with a failure of another kind than
   quota, `:208` "an end file of a quota failure with its reset time reads whole".
4. `seat/research-account.test.ts` "run with no hand-off exits 0 and says nothing, and run with words exits 2" became
   `:1279` "run with no hand-off exits 0 and says nothing" and `:1285` "run with a word after it exits 2 with
   BAD_ARGUMENT".
5. `job/forecasting.test.ts` "the seeded generator gives the same values for one seed, each from 0 to below 1, and
   others for another seed" became `:93` same values for one seed (`deepEqual(draw(7), draw(7))`), `:97` each value
   from 0 to below 1 (the out-of-range values are `[]`) and `:104` other values for another seed
   (`notDeepEqual(draw(8), draw(7))`, which for two arrays of 1,000 values is the old `isEqual(…) === false`); `draw`
   is a function of the file, and `isEqual` goes.
6. `cli/spawn.test.ts` "each spawn refusal exits with its class's code, names its cause and its own code, and leaves the
   snapshot identical" goes. Its rows: the coordinator spawn is the existing `:523` "SPAWN_LEAD_ROLE: a coordinator
   spawn exits 1, …" (exit 1, the code, both snapshots, and the text naming the coordinator); the four rows that no
   spawn-level test held became `CODE:` tests on the file's shared plant through `refusedSpawn` (two snapshots each):
   `:3048` ENGINE_MISSING (root's install without Pi's CLI, a pi on PATH; names the CLI file), `:3056` BAD_EXTENSION
   (an `--extension` that names no file), `:3063` BAD_EXTENSION (an extension in a folder at 0777; names the folder),
   `:3076` BRIDGE_MISSING (bridged route, root's install without the bridge, the home holds one; names the folder).
7. `cli/group.test.ts:2343` "Pi teams keep common and private selections …" no longer holds the two GROUP_EXTENSIONS
   refusals of its whole run: the worker spawn's is `cli/spawn.test.ts:941` "GROUP_EXTENSIONS: a team job's worker spawn
   whose --extension differs …" (exit 2, the code, both snapshots); the continuation's had no test of its own, so it
   is the new `cli/continue.test.ts:870` "GROUP_EXTENSIONS: the lead's continuation of a group worker with an
   --extension that differs from its team's exits 2 and leaves the snapshot identical" (`finishedWorker` with the
   team's extension recorded on the run and the parent). The old regex `/^2 .*recorded team extensions/` is exit 2
   and the message of the one site that throws GROUP_EXTENSIONS in each module, which the code names. Round 2 takes
   three more refusals out of the run (`## Round 2`); the comment above the group test (`:2340`) names the tests that
   hold them. Round 3 returns the allowance's check to the run, and both GROUP_EXTENSIONS tests check the words
   (`## Round 3`).

### R-220's tests (Change 2, Decision 1)

`hook/fixed-text.test.ts` has one `describe` (`:284`) whose `before` makes the one compaction group's run and waits
for its three jobs done (the old team test's `waitJob` check); five tests read it and no test reads another's state:

| Line | Test | Mechanism |
| --- | --- | --- |
| `:297` | "R-220: a team job's fixed.md is its packet, the group contract, its place and its round, and its task starts with it" | the text the spawn writes |
| `:310` | "R-220: after a compaction a team job's session gets the text of its fixed.md again" | delivery (`viewedAlone`) |
| `:316` | "R-220: a group's worker's fixed.md holds its contract and place and no round, and its task is that text and its words" | the text the spawn writes |
| `:328` | "R-220: after a compaction a group's worker's session gets the text of its fixed.md again" | delivery (`viewedAlone`) |
| `:337` | "R-220: the final round's continuation keeps its member's place and its whole task, the synthesis rule included, as its fixed text" | the text the spawn writes (unchanged) |

The team test's own group run went into the shared `before`, so the file makes one group run instead of two. The final
round has no delivery test: its task holds no approach note, so its run makes no compaction (a probe test in one run
here: `viewedAlone(jobDir(final), fixed)` was `false`; removed), and the old test did not assert it either; its comment
says so.

### The wake's check of A-008 (Change 3)

`job/wake-text.test.ts:775` "no completion wake sends a job to landing or carries its final message or its task,
whatever its state" refuses `LAND_IT` ("Then land the work at the verified commit."), `JOB_TEXT` (the final message)
and "Implement F001" (the task), not every word land. Its done job is the land goldens' writer (`landProject(t,
"passed")` with `reviewerOf`), whose wake states "Land of job …: conditions met"; the stopped and failed jobs stay in a
folder of their own. It moved below the land helpers it calls.

### The `Result:` line (Change 4)

`job/wake-text.test.ts:64` "the wake of a job whose result has a second name names it not readable, with no size and no
command" (a hard link to a file beside the job folder) asserts the header's one `Result:` line. `cli/show.test.ts:876`
"BAD_DATA: a result with a second name is refused by show --result with exit 4" keeps exit 4 and BAD_DATA; the
`completionWake` import leaves `cli/show.test.ts`.

### Names (Change 5)

- `job/finalize.test.ts`: the doc of `groupOf` and the test "finalizeJob of a team job writes a line …" say "team job".
- `integrations/github-doctor.test.ts:448`: "… and asks to repair one to a file in a folder others may write".
- `MANY_IDENTIFIERS` and its comment go; `structure.test.ts:3352` "T-29: no test name holds more than one identifier"
  asserts the list of such names is `[]`. The ten names:

| File | Old | New (source moved to the comment above where one was moved) |
| --- | --- | --- |
| `cli/decide.test.ts` | BAD_DECISION_ID: … no entry id such as D-001 … | BAD_DECISION_ID: --supersedes or --revokes with a word not of an entry id's form, D- and three digits, exits 2 and writes nothing |
| `cli/decide.test.ts` | limen decide: --revokes D-002 … writes D-003, and limen status lists no active decision | limen decide: --revokes the second entry with a quote and no decision writes a third, and limen status lists the second as no longer active |
| `cli/decide.test.ts` | limen decide: --supersedes D-001 writes D-002, leaves D-001 … only D-002 as active | limen decide: --supersedes the first entry writes the second, leaves the first as it was, and limen status lists only the second as active |
| `cli/spawn.test.ts` | TICKET_ROLE_TASK: … the form before R-181, … | TICKET_ROLE_TASK: the spawn of a task alone, the old form with no role, exits 2 … (its comment already names R-181) |
| `job/spawning.test.ts` | A-034: a worker spawn … ends in STATE_CHANGED and writes nothing | STATE_CHANGED: a worker spawn whose ticket's owner decisions change between its checks and its writes ends in a transient failure and writes nothing (A-034 to the comment; the `STATE_CHANGED:` head is round 2's) |
| `registry.test.ts` | D-022: an entry declares the ids keys of R-014 and no others | D-022: an entry declares the ids keys listed for its command and no others (comment: R-014 Change 1, `IDS`, `TICKET_IDS`) |
| `registry.test.ts` | D-039: … which R-101 made daily steps of the seat sweep | D-039: the registry holds no prune and no close, which became daily steps of the seat sweep (R-101 to the comment) |
| `registry.test.ts` | D-039: … which R-032 made the seat's seat sweep | D-039: the registry holds no sweep, which became the seat's seat sweep (R-032 to the comment) |
| `registry.test.ts` | T-19: every registry entry has every field of R-014 with an allowed value | T-19: every registry entry has every field of an entry with an allowed value (comment: R-014) |
| `seat/deploy.test.ts` | D-085, R-055: the seat services are … | D-085: the seat services are … (R-055 to a new comment) |

Every renamed `CODE:` test keeps its code at the head (the Risk), and no test that had a code or identifier head lost
it: the spawning test's A-034 moved to its comment, and since round 2 its name starts with `STATE_CHANGED: `, as the
other 26 race tests' do (T-29 (2)).

### Openings (Change 6)

Every test file this change writes opens with one comment line of at most 120 columns (checked with `grep -n -m1
"^.\{121,\}"`, which finds no line 1). Rewritten from more lines: `project/published-copy` (5), `research/runs` (2),
`seat/research-account` (5), `job/wake-text` (6), `integrations/github-doctor` (3), `job/forecasting` (3),
`cli/decide` (5), `seat/deploy` (2), `cli/answer` (5), `bin/limen-group-fixture` (3); the longer text goes (the tests'
own comments hold their sources). Already one line before this change, left: `research/engine-run` and
`job/finalize` (R-246), `job/spawning` (R-246), `cli/show` (R-084), `cli/group` (R-244), `cli/spawn`,
`hook/fixed-text`, `structure`, `registry`, `cli/continue`. `cli/ticket`'s line, one line since R-247, was 122 columns;
it is 118 now ("the board and map").

## The new tests bite (in-tree runs, Decisions 2 and 3)

1. **The identifier test**, written first, with the ten names not yet renamed: `node --test test/structure.test.ts` →
   exit 1, tests 113, pass 112, fail 1:

   ```
   ✖ T-29: no test name holds more than one identifier
     AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
     + [
     +   'test/cli/decide.test.ts: BAD_DECISION_ID: --supersedes or --revokes with a word that is no entry id such as D-001 exits 2 and writes nothing',
     +   … (the ten names of `MANY_IDENTIFIERS`) …
     +   'test/seat/deploy.test.ts: D-085, R-055: the seat services are the alerts, …'
     + ]
     - []
   ```

2. **The wake test under the old check**: with `/\bland/i.test(wake)` in place of `wake.includes(LAND_IT)` for one run,
   then restored: `node --test test/job/wake-text.test.ts` → exit 1, tests 35, pass 34, fail 1:

   ```
   ✖ no completion wake sends a job to landing or carries its final message or its task, whatever its state
     actual: [ [ true, false, false ], [ false, false, false ], [ false, false, false ] ],
     expected: [ [ false, false, false ], [ false, false, false ], [ false, false, false ] ],
   ```

   The done writer's wake holds "Land of job …: conditions met", which the old check refused.

3. **Each half fails alone (D-270 (3) open point 6)**: one run per split, with the code under test broken for that run
   and restored at once (`git status` shows no change in `src/`, `seat/` or `hook/` after them):

| Split | Break for one run | Run | Halves |
| --- | --- | --- | --- |
| generator | `seeded` divides by `2 ** 31` (values up to 2) | `node --test test/job/forecasting.test.ts` → exit 1, 14/16 | range fails; same seed and other seed pass (the simulation's percentile golden, no half, fails too) |
| copiedText | the refusal skips a folder (`!entry.isFile() && !entry.isDirectory()`) | `node --test test/project/published-copy.test.ts` → exit 1, 26/27 | folder fails (EISDIR, no LimenError); FIFO passes |
| readEnd | the run check never refuses | `node --test test/research/runs.test.ts` → exit 1, 20/21 | another run fails; the other three refusals and the quota end pass |
| research run | `run` takes one word | `node --test test/seat/research-account.test.ts` → exit 1, 53/55 | the word half fails; no hand-off passes ("a wrong use exits 2 …", which also runs `run --now`, fails too) |
| research timeout | the 80 % steer fires after the timeout | `node --test test/research/engine-run.test.ts` → exit 1, 27/28 | steer fails (`0 !== 1`); timeout passes |
| R-220 | the hook's `session_compact` handler never resends | `node --test test/hook/fixed-text.test.ts` → exit 1, 8/15 | the two delivery tests fail; the three spawn-text tests pass (five unit tests of the hook's resend fail too) |

The spawn table's and the group run's halves are separate `CODE:` tests of separate codes or checks, each its own
run, so no break was made for them; the `Result:` split is two files.

## Proof

Round 1's runs, from the repository root on the working tree with plain `node --test` (no gate environment; no test
failed for the temporary folder's mode); round 2's are in `## Round 2` and round 3's in `## Round 3`. Per D-161 (a)
the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 151 tests, 151 pass, 22.0 s (T-29's identifiers, T-30's comments, T-31's waiting scan, T-28's `CODE:` and success readers, T-38's snapshot scan among them) |
| AC-2: `node --test test/project/published-copy.test.ts test/research/engine-run.test.ts test/research/runs.test.ts test/seat/research-account.test.ts test/job/forecasting.test.ts` | 0 | 147 tests, 147 pass, 13.8 s |
| AC-3: `node --test test/cli/group.test.ts test/hook/fixed-text.test.ts test/job/wake-text.test.ts test/cli/show.test.ts test/job/finalize.test.ts test/integrations/github-doctor.test.ts` | 0 (fail 0; output read from its saved file) | 230 tests, 230 pass, 226.1 s |
| AC-4: `node --test test/cli/decide.test.ts test/cli/spawn.test.ts test/seat/deploy.test.ts test/job/spawning.test.ts test/cli/ticket.test.ts test/cli/answer.test.ts test/bin/limen-group-fixture.test.ts` | 0 (fail 0; output read from its saved file) | 435 tests, 435 pass, 426.9 s |
| `node --test test/cli/continue.test.ts` (the file this change adds a test to) | 0 | 70 tests, 70 pass, 213.4 s |
| AC-5: `git grep -n -e 'MANY_IDENTIFIERS' -e 'bland/i' -e "team's coordinator" -- test` | 1 | no match |
| AC-6: `npx tsc --noEmit` | 0 | no output |
| AC-7: `npx biome check --error-on-warnings test` | 0 | 217 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

The AC runs came after every change of `test/`; the bite runs of the table above came after them and left no change.

## Deviations from the ticket

1. **The spawn table (Change 1).** The ticket has the table leave its test, its codes having `CODE:` tests. Four rows
   had none at the spawn level (only `test/runtime/engine.test.ts` tests the engine's check alone, with no spawn and no
   snapshot), so dropping them would lose assertions (AC-8); they became four `CODE:` tests in `cli/spawn.test.ts`
   (split 6). The fifth row is `:523`.
2. **`cli/continue.test.ts` is written**, though the ticket does not name it: the continuation's GROUP_EXTENSIONS
   refusal left the group's whole run (split 7) and had no test of its own, so it is one there (AC-8). Its opening was
   already one line.
3. **`cli/ticket.test.ts`'s opening** was one line of 122 columns since R-247; Change 6's 120 columns made it 118.
4. **The decide revoke test's name** also stops saying "lists no active decision": its own assertion has `limen status`
   list D-001 active and count one entry no longer active, so the new name says the second is no longer active.

## Technical choices (inside `## Change`, not settled by `taste.md`)

1. The research run's word half has no `BAD_ARGUMENT:` head, as the old test and "a wrong use exits 2 with
   BAD_ARGUMENT …" of the same file have none: it is a seat tool's usage error, not a registry command's refusal, and a
   head would bring it under the `CODE:` readers of T-28 and T-38.
2. The wake test of Change 3 asserts no land line of the done wake: that is the A-012 test's mechanism (`:744`); the
   bite run shows the line is there.
3. readEnd's two files whose state and failure disagree (done with a failure, failed with none) are two tests, one per
   refused file, as Change 1 says ("each refused end file").
4. The generator's range half lists the values out of range instead of `every`, so a failure names them.
5. The fixed-text `describe` keeps the old one's `before` and `after`; its comment gives D-270 (3), §4 item 7 and
   Decision 1 for the shared run.

## Open points

1. "Pi teams keep common and private selections …" still checks two refusals inside its whole run, each with a
   comment that says why. (a) The continuation whose parent's record differs ("parent does not match",
   `cli/group.test.ts:2374`): its `CODE:` test, `cli/continue.test.ts:851` GROUP_EXTENSIONS_PARENT, asserts exit 1,
   the code and the snapshot but not the words (Decision 4 (2)). (b) The continuation past the team's allowance
   (`:2389`, since round 3): GROUP_ALLOWANCE's `CODE:` test fills the one slot with the worker alone, so only the run
   shows that a team job's review and a worker's continuation each take a slot (Decision 5 (1)). Round 2 took out the
   other two that round 1 listed here (a review of `main`, a team job's own continuation). With
   `outputText(continued).includes("parent does not match")` in GROUP_EXTENSIONS_PARENT's comparison, as round 3 did
   for GROUP_EXTENSIONS's words, check (a) and its two `editRecord` calls could leave the run; Decision 5 does not ask
   for it, so round 3 leaves it, and the main session decides.
2. The bite runs of the splits broke code in `src/`, `seat/` and `hook/` for one run each (the table above) and
   restored it with the same edit undone; the main session's `compare --git` and `git diff` show none of it.

## Measurement

`unmeasured` (M-10): the gate's run time at the stage tag. The splits add one research run of about 3.1 s
(`engine-run`), four spawn refusals on the shared plant (0.35–0.46 s each, replacing the table's one test), one
continuation refusal on its own plant (1.0 s) and four `readEnd` fixtures (under 15 ms each); the fixed-text file makes
one group run instead of two (about 5.6 s less).

## Round 2

The two fixes of `ticket.md` → Decision 4 (`review.md`, round 1 notes 1 and 4), nothing else: only
`test/job/spawning.test.ts` and `test/cli/group.test.ts` changed.

1. **The race test's head (note 1).** `job/spawning.test.ts:625` is "STATE_CHANGED: a worker spawn whose ticket's
   owner decisions change between its checks and its writes ends in a transient failure and writes nothing", so it
   starts with its code as the other 26 race tests do (T-29 (2)). The head names the code, so the name's "ends in
   STATE_CHANGED" became the class its body asserts (`class: "transient"`, T-02's 3). The body is unchanged, and its
   comment keeps A-034.
2. **The group run's refusals (note 4).** Each inline check of "Pi teams keep common and private selections …" was
   compared with its `CODE:` test before it left (line numbers of round 1's tree):

| Inline check | What it asserted | Its `CODE:` test | What that test asserts | Round 2 |
| --- | --- | --- | --- | --- |
| `:2382` a team job's review of `main` | exit 1 | `cli/spawn.test.ts:897` GROUP_REVIEW_BRANCH (a reviewer spawn with `--branch main` in a team job's environment) | exit 1, the code, both snapshots | removed |
| `:2387` the continuation of the continued worker once the team used its 3 worker slots (the worker, its continuation, the review) | exit 1 | `cli/continue.test.ts:669` GROUP_ALLOWANCE (the lead's continuation of a worker past its team's allowance) | exit 1, the code, both snapshots, with the worker alone in the team's one slot | removed by round 2; kept since round 3 (`## Round 3`; review round 2 finding 1): its test fills the one slot with the worker alone, so only the run shows that a team job's review and a worker's continuation each take a slot |
| `:2388` the continuation of a team's own job | "next group round" in stderr | `cli/continue.test.ts:789` GROUP_TEAM_JOB | exit 1, the code, "next group round" in its text, both snapshots | removed |
| `:2370` the continuation of a worker whose record's extensions are `[]` | "parent does not match" in stderr | `cli/continue.test.ts:851` GROUP_EXTENSIONS_PARENT | exit 1, the code, both snapshots; not the words | kept |

   Before the edit, one probe run proved that each inline refusal is the one its `CODE:` test holds: the four checks
   compared `[status, code]` (and the words where they had them) with `[1, "GROUP_REVIEW_BRANCH"]`,
   `[1, "GROUP_ALLOWANCE"]`, `[1, "GROUP_TEAM_JOB", true]` and `[1, "GROUP_EXTENSIONS_PARENT", true]` for both teams:
   `node --test --test-name-pattern="^Pi teams keep common and private selections" test/cli/group.test.ts` → exit 0,
   tests 1, pass 1 (14.3 s). The final edit then replaced the probe.

   The kept check: GROUP_EXTENSIONS_PARENT's one throw site has the words in its message
   (`src/job/continuation.ts:793`), but its test does not compare them, and a changed message would fail the inline
   check and pass that test, so by Decision 4 (2) the check stays (Open point 1). A two-line comment above it
   (`cli/group.test.ts:2370`) says why. The run edits the parent's record to `[]` and back around it, as before.

   The removed checks were refusals, which write nothing (T-38 (1)), and no later step of the run read state they
   made: the review of the team's own branch, its `checkJob` and the second team's iteration pass in the run below.
   Their two comments ("this status is the check", "As above") went with them. The comment above the test
   (`:2340`–`:2342`) names the tests of GROUP_EXTENSIONS, GROUP_REVIEW_BRANCH, GROUP_ALLOWANCE and GROUP_TEAM_JOB.

Proof, from the repository root on the working tree; the full gate is the main session's (D-161 (a)):

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/job/spawning.test.ts test/cli/group.test.ts test/cli/continue.test.ts test/cli/spawn.test.ts test/structure.test.ts test/registry.test.ts` (with `--test-reporter=spec --test-reporter-destination=node_modules/.rebuild-review/R-248.r2.scope.txt --test-reporter=dot --test-reporter-destination=stdout`) | 0 | 506 tests, 506 pass, 0 fail, 523.4 s; the renamed race test, the group run, the four `CODE:` tests above and "T-29: no test name holds more than one identifier" among them |
| `npx tsc --noEmit` | 0 | no output |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings test adrian-rebuild` | 0 | 263 files, no fixes |

`unmeasured` (M-10): the group run makes three CLI calls fewer per team, six in all.

## Round 3

The two fixes of `ticket.md` → Decision 5 (1)–(3) (`review.md`, round 2 finding 1 and note 2), nothing else: only
`test/cli/group.test.ts`, `test/cli/spawn.test.ts` and `test/cli/continue.test.ts` changed. Line numbers are those of
the working tree.

1. **The allowance's check returns (finding 1, Decision 5 (1)).** In "Pi teams keep common and private selections …",
   `cli/group.test.ts:2389` is HEAD's `assert.equal(f.resume(continuedId).status, 1, "continuation uses the total
   launch allowance");` again, where it stood at HEAD: after the review's launch, in each team's iteration. With
   `--workers 3` the worker, its continuation and the review hold the team's three slots, so the continued worker's
   continuation is refused. A two-line comment above it (`:2387`–`:2388`) says why it stays: GROUP_ALLOWANCE's `CODE:`
   test (`cli/continue.test.ts:669`) fills the one slot with the worker alone, so only this run shows that a team job's
   review and a worker's continuation each take a slot of the team's allowance. The comment above the test
   (`:2340`–`:2343`) also lists GROUP_EXTENSIONS_PARENT among the continuation's tests and says the run keeps two
   checks those tests do not make, each with its reason above it, so it stays true.
2. **The words of GROUP_EXTENSIONS (note 2, Decision 5 (2) and (3)).** HEAD's run checked
   `/^2 .*recorded team extensions/s` for a worker's spawn and for a continuation, and round 1 removed both. Each
   `CODE:` test now has `outputText(…).includes("recorded team extensions")` in its comparison, expected `true`, the
   way GROUP_TEAM_JOB's and EXTENSION_GONE's tests check their words: `cli/spawn.test.ts:941` (comparison
   `:949`–`:953`; the message of `src/job/spawning.ts:1037`) and `cli/continue.test.ts:870` (comparison `:882`–`:891`;
   the message of `src/job/continuation.ts:801`). Exit 2 was already the comparison's first element, so each test
   holds both parts of the old regex. Both names stay as they were: they remain true, and a rename is not among the
   fixes.

No waiting was added (T-31 (4)'s scan stays at zero) and no ratchet or tool changed.

**Fix 2 bites** (in-tree, one run of each test with "recorded group extensions" in place of "recorded team
extensions", then restored):

- `node --test --test-name-pattern="^GROUP_EXTENSIONS: a team job's worker spawn" test/cli/spawn.test.ts` → exit 1,
  tests 1, pass 0, fail 1:

  ```
  ✖ GROUP_EXTENSIONS: a team job's worker spawn whose --extension differs from its team's recorded one exits 2 and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: group launches require the recorded team extensions; omit --extension to inherit them
    {"class":"usage","code":"GROUP_EXTENSIONS","next":null}
    + actual - expected
      [
        2,
        'GROUP_EXTENSIONS',
    +   false,
    -   true,
  ```

- `node --test --test-name-pattern="^GROUP_EXTENSIONS: the lead's continuation" test/cli/continue.test.ts` → exit 1,
  tests 1, pass 0, fail 1:

  ```
  ✖ GROUP_EXTENSIONS: the lead's continuation of a group worker with an --extension that differs from its team's exits 2 and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: group continuation requires the recorded team extensions; omit --extension to inherit them
    {"class":"usage","code":"GROUP_EXTENSIONS","next":null}
    + actual - expected
      [
        2,
        'GROUP_EXTENSIONS',
    +   false,
    -   true,
  ```

Each fails on the words alone: exit 2, the code and the snapshot match. After the restore,
`git grep -n -e "recorded group extensions" -e "recorded team extensions" -- test` lists only the two right lines
(`cli/continue.test.ts:886`, `cli/spawn.test.ts:950`), and the runs below came after it. Fix 1 is HEAD's assertion
word for word; review round 2 finding 1 holds its evidence, and no bite run was asked for it.

Proof, from the repository root on the working tree; the full gate is the main session's (D-161 (a)):

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/cli/group.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/structure.test.ts test/registry.test.ts` (with `--test-reporter=spec --test-reporter-destination=node_modules/.rebuild-review/R-248.r3.scope.txt --test-reporter=dot --test-reporter-destination=stdout`) | 0 | 487 tests, 487 pass, 0 fail, 514.1 s; the group run (22.0 s), both GROUP_EXTENSIONS tests, "T-29: no test name holds more than one identifier" and T-31's waiting scan among them |
| `npx tsc --noEmit` | 0 | no output |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings test adrian-rebuild` | 0 | 263 files, no fixes |

`unmeasured` (M-10): the group run makes one CLI call more per team than after round 2, two in all.

## Fails before

Not run by the main session (`ticket.md` → Decision 3): `fails-before.mjs` copies every new and changed file of
`test/` over HEAD, so no test of this change of tests only fails in its copy. The evidence that the new tests bite is
the implementer's in-tree runs above ("The new tests bite"): the identifier test against the ten old names, the wake
test under the old `/\bland/i` check, and each split's half failing alone while the other passes. After them
`git status --porcelain` lists no file of `src/`, `hook/`, `bin/` or `seat/`, and `compare --git` → "within its
limits".

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-248.gate` → exit 0:
tests 4527, pass 4527; tools 872, pass 872; after round 2's fixes, the same command → exit 0, tests 4527, pass 4527;
tools 872, pass 872; after round 3's, the same again → exit 0, tests 4527, pass 4527; tools 872, pass 872.
