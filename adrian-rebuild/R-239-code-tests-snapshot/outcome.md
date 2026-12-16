<!-- PL: Wynik R-239 (szkic implementera, 16.12, przy 88d88f0d, rundy 1 i 2): skan (b)3 trzyma test odmowy przy
migawce według polecenia, które test uruchamia przez `limen` z test/plant.ts, a test, w którym nie czyta żadnego
przebiegu, według kodu, gdy deklaruje go wpis `change` (runda 2, Decyzja 3), więc testy jednostkowe kodów wspólnych
schodzą z listy, a cztery testy jednostkowe resolvera porównują teraz migawkę. 33 z 34 kodów dostało własny test
`CODE: …` w pliku swojego polecenia, a BAD_PRIORITY jest nieosiągalny przez żadne polecenie i stoi z powodem w liście
`UNREACHED` dla R-082. Obie listy (`WITHOUT_CODE_TEST`, `WITHOUT_SNAPSHOT`) zniknęły, dwa testy łączące mechanizmy się
podzieliły, sześć rzutowań w test/ ma typowane wartości (`CASTS.test` 6 → 0), a trzy odczyty JSON idą przez walidatory
src/boundary.ts (runda 2, Decyzja 4). Zmienia tylko `test/`; `## Fails before` i bramki obu rund zapisała sesja
główna. -->

# R-239 outcome

## What was done

1. **Scan (b)3 by the command a test runs (Change 1, N2).** `test/coverage.ts`: `Case` gains `runs`, the first two
   words of each call of `limen` that the test file imports from test/plant.ts, as written (`Words`: a literal word, or
   `undefined` for a word the test computes, after which no word is read), read in the test's body and through the
   file's functions, as the snapshot count is. The two readings share one walker (`gatherer` with a `Reading` per
   reader: `snapshotReading`, `runReading`), which replaced `snapshotCounts` and `taken` with the same rules.
   `codeTestsWithoutSnapshot(entries, shared, cases)` now names a test with fewer than two snapshots whose code is a
   declared one (an entry's refusal or usage code, or a shared one, D-075), whichever entry declares it, and that runs
   a `change` command (`mayChange`):
   one its literal words name (`group status`, `spawn`), or one a computed word hides (a computed first word, or a
   group's word with a computed subcommand). A run of words that name no registry command (a removed one, an unknown
   one, a group word alone) holds a test to nothing. In round 1 a test in which the scan read no run was held to
   nothing too; round 2 holds it by its code when a `change` entry declares it (`## Round 2`, Decision 3).
2. **Every declared code has its test (Change 2, E8).** 33 new `CODE: …` tests, each in the file of the command that
   refuses (D-270 (2) (d)), each running that command through the plant's `limen` and comparing the snapshot before
   and after; the table below lists them. BAD_PRIORITY has none: no command reaches it (below).
3. **Every refusal test of a change command compares the snapshot (Change 3, E9).** Of the 29 tests of
   `WITHOUT_SNAPSHOT`, 8 run a change command (or words the scan cannot read) and now take the snapshot before and
   after; 21 leave by Change 1. Three codes of the resolver's unit tests had no refusal test through a command, so they
   got one in `test/cli/stop.test.ts` (JOB_NOT_FOUND, JOB_TOKEN_SHARED, JOB_OTHER_TEAM).
4. **The lists go (Change 4).** `WITHOUT_CODE_TEST` and `WITHOUT_SNAPSHOT` and their comments are gone. "T-28 (1):
   every declared code has a test named CODE: …, but a code no command can end with" asserts that the codes without a
   test are exactly those of `UNREACHED` (one entry, with its reason); "T-38: every refusal test that runs a change
   command through the plant's limen compares the shared snapshot" asserts `[]`.
5. **Test casts (Change 5, E6).** The six casts `castsBelow(["test"])` counted are typed values now (table below);
   `CASTS = { runtime: 11, test: 0 }`, `CASTS.runtime` unchanged.

## Proof

All from the repository root on the working tree at `88d88f0d` + this change. The gate was not run (D-161 (a)); the
main session runs it.

| Check | Command | Exit | Counts |
|---|---|---|---|
| AC-1 | `node --test test/registry.test.ts test/structure.test.ts` | 0 | 146 tests, 146 pass, 0 fail |
| AC-2 | `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/group.test.ts test/cli/picture.test.ts` | 0 | 338 tests, 4 suites, 338 pass, 0 fail, 0 skipped |
| AC-2 again, after the last edits (two header comments), with test/cli/stop.test.ts | the same with `test/cli/stop.test.ts` appended | 0 | 354 tests, 5 suites, 354 pass, 0 fail, 0 skipped |
| AC-3 | `git grep -n -e 'WITHOUT_CODE_TEST' -e 'WITHOUT_SNAPSHOT' -- test` | 1 | no line |
| AC-4 | `npx tsc --noEmit` | 0 | no output |
| AC-5 | `npx biome check --error-on-warnings test` | 0 | 215 files, no fixes |
| other changed files | `node --test test/old-names.test.ts test/outcome.test.ts test/cli/stop.test.ts test/bin/limen-group-fixture.test.ts test/picture/picture-serve.test.ts test/cli/land.test.ts test/cli/ticket.test.ts test/cli/github.test.ts` | 0 | 450 tests, 1 suite, 450 pass, 0 fail |
| rebuild check | `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| rebuild lint | `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

The runs of the test files were outside the gate, with this shell's TMPDIR; none failed on a world-writable `/tmp`.

## Change 1's fixture against the old scan

Decision 1: the new `CODE:` tests prove refusals the code already gives, so they pass at HEAD; the fixture test of
Change 1 is the one that must fail against the old `codeTestsWithoutSnapshot`.

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-239.fails-before test/registry.test.ts`
  (only `test/registry.test.ts` copied over HEAD, so `test/coverage.ts` is HEAD's): exit 0, "test/registry.test.ts fail
  at HEAD (exit 1)"; 37 tests, 33 pass, 4 fail. The fixture "the snapshot scan names each refusal test that runs a
  change command, or one whose words it cannot read, with fewer than two snapshots, and no test that runs no command"
  fails for the expected reason, the old rule by code:

  ```
  + actual - expected
    [
  -   'test/a.test.ts: B_CODE: a change command refuses with a code a read command declares and takes no snapshot',
      'test/a.test.ts: C_CODE: a change command of a group takes the snapshot once',
  +   'test/a.test.ts: S_CODE: a unit test of a shared code runs no command',
  +   'test/a.test.ts: U_CODE: a removed command refuses with a shared code and takes no snapshot'
  -   'test/a.test.ts: D_CODE: a run whose words the test computes takes no snapshot',
  -   'test/a.test.ts: E_CODE: a group word with a computed subcommand takes no snapshot'
    ]
  ```

  The old scan counts the unit test of a shared code (S_CODE) and a removed command's test (U_CODE), and misses a
  change command's refusal whose code only a read entry declares (B_CODE) and the runs whose words are computed (D_CODE,
  E_CODE). The other three failures there: the reader fixture "the test reader reads the first two words of each run of
  the plant's limen, …" (the old reader gives no `runs`: `undefined` for each case), and the two coverage tests, whose
  new `CODE:` tests and snapshots live in the other test files, which that run does not copy.
- Before that, with the fixture's first form (`codeTestsWithoutSnapshot(entries, cases)`, no shared list), the run
  `node --test --test-name-pattern="the test reader reads the first two words|the snapshot scan names each CODE test
  that runs a change command|the test reader counts each snapshot" test/registry.test.ts` on the unchanged
  `test/coverage.ts` failed 2 of 3: the reader fixture with the same `undefined` diff, the scan fixture with
  `TypeError: Cannot read properties of undefined (reading 'filter') at codeTestsWithoutSnapshot
  (test/coverage.ts:197:4)`. Running that first rule on the whole suite showed that "whatever their code" also held
  39 `CODE:` tests of codes no entry and no shared list declares: transient and environment failures (exit 3 and 4:
  `MISSING_TOOL`, `GITHUB_CONFIG`, `CHECKOUT_BEHIND` …), the two codes of `UNKNOWN_CLASS` and `FILING_NOT_ON_MAIN`.
  They are no refusal tests (T-28 (1), T-38 (4)), and some write by design (T-38 (3)), so the scan keeps the declared
  codes and the fixture took the three-argument form above (Deviation 3).

## Codes and their tests (AC-6)

Each test runs the command that refuses through the plant's `limen` and compares `snapshot` before and after.

| Code | Command | File | Test |
|---|---|---|---|
| BAD_COMMIT | spawn | test/cli/spawn.test.ts | BAD_COMMIT: a reviewer spawn whose --base names no commit exits 2, names the word, and leaves the snapshot identical |
| BAD_DURATION | group start | test/cli/group.test.ts | BAD_DURATION: group start with a --timeout of no duration exits 2 and leaves the snapshot identical |
| BAD_FEATURE | group start | test/cli/group.test.ts | BAD_FEATURE: group start of a folder outside spec/features exits 2 and leaves the snapshot identical |
| BAD_GROUP_ID | group status | test/cli/group.test.ts | BAD_GROUP_ID: group status of a word that is no group's id exits 2 and leaves the snapshot identical |
| BAD_PRIORITY | — | — | none: no command reaches it (`UNREACHED`, below) |
| BAD_REPO | spawn | test/cli/spawn.test.ts | BAD_REPO: a workspace spawn whose --repo is a path, not the name of a child repository, exits 2 and leaves the snapshot identical |
| BAD_ROUND | group start | test/cli/group.test.ts | BAD_ROUND: group start with a round no template names exits 2, names the known rounds, and leaves the snapshot identical |
| BAD_TEAM_EXTENSION | group start | test/cli/group.test.ts | BAD_TEAM_EXTENSION: group start with a --team-extension of no team-N=PATH form exits 2 and leaves the snapshot identical |
| BAD_WORKERS | group start | test/cli/group.test.ts | BAD_WORKERS: group start with --workers of no whole number exits 2 and leaves the snapshot identical |
| BRANCH_EXISTS | github review | test/cli/github.test.ts | BRANCH_EXISTS: github review of a claim whose review branch exists exits 1, names the branch, and leaves the snapshot identical |
| ENGINE_UNKNOWN | continue | test/cli/continue.test.ts | ENGINE_UNKNOWN: continue of a job whose record names an engine Limen never ran exits 1 and leaves the snapshot identical |
| EXTENSION_GONE | spawn (a team job's) | test/cli/spawn.test.ts | EXTENSION_GONE: a team job's worker spawn whose team's recorded extension is gone exits 1, names it, and leaves the snapshot identical |
| FINAL_NOT_LAST | group start | test/cli/group.test.ts | FINAL_NOT_LAST: group start with a round after final exits 2 and leaves the snapshot identical |
| GROUP_CONTEXT | spawn | test/cli/spawn.test.ts | GROUP_CONTEXT: a spawn whose environment names a group and no project exits 1 and leaves the snapshot identical |
| GROUP_EXTENSIONS | spawn (a team job's) | test/cli/spawn.test.ts | GROUP_EXTENSIONS: a team job's worker spawn whose --extension differs from its team's recorded one exits 2 and leaves the snapshot identical |
| GROUP_LAUNCH_FLAGS | spawn (a team job's) | test/cli/spawn.test.ts | GROUP_LAUNCH_FLAGS: a team job's worker spawn with --branch exits 2 and leaves the snapshot identical |
| GROUP_NOT_ALLOWED | continue | test/cli/continue.test.ts | GROUP_NOT_ALLOWED: a group worker's continuation of itself exits 1 and leaves the snapshot identical |
| GROUP_NOT_FOUND | group status | test/cli/group.test.ts | GROUP_NOT_FOUND: group status of a group id with no run exits 2 and leaves the snapshot identical |
| GROUP_NO_ROUTE | spawn (a team job's) | test/cli/spawn.test.ts | GROUP_NO_ROUTE: a team job's worker spawn in a run with no route of its team exits 1, names the group's stop in next, and leaves the snapshot identical |
| GROUP_NO_TIME | spawn (a team job's) | test/cli/spawn.test.ts | GROUP_NO_TIME: a team job's worker spawn once its run's wrap-up reserve began exits 1 and leaves the snapshot identical |
| GROUP_PACKET_MISSING | group start | test/cli/group.test.ts | GROUP_PACKET_MISSING: group start of a ticket folder with no ticket exits 1, names the ticket, and leaves the snapshot identical |
| GROUP_ROSTER | spawn (a team job's) | test/cli/spawn.test.ts | GROUP_ROSTER: a spawn whose group variables name a team its job is not in exits 1 and leaves the snapshot identical |
| GROUP_TEAM_JOB | continue | test/cli/continue.test.ts | GROUP_TEAM_JOB: the lead's continuation of a team's own job exits 1, names the next round, and leaves the snapshot identical |
| JOB_NO_SESSION | continue | test/cli/continue.test.ts | JOB_NO_SESSION: continue of a finished job with no session transcript exits 1 and leaves the snapshot identical |
| NO_COMMIT | spawn | test/cli/spawn.test.ts | NO_COMMIT: a workspace spawn in a child repository with no commit exits 1, says to commit once, and leaves the snapshot identical |
| NO_GROUP | group status | test/cli/group.test.ts | NO_GROUP: group status with no group id from the coordinator exits 2 and leaves the snapshot identical |
| NO_INSTRUCTION | continue | test/cli/continue.test.ts | NO_INSTRUCTION: continue with an instruction of blanks alone exits 2 and leaves the snapshot identical |
| PICTURE_NO_MAP | picture build | test/cli/picture.test.ts | PICTURE_NO_MAP: picture build --dir of a folder that does not exist exits 1, names it, and leaves the snapshot identical |
| PIN_WITHOUT_REVIEW | spawn | test/cli/spawn.test.ts | PIN_WITHOUT_REVIEW: a worker spawn with --base exits 2, names the reviewer's spawn, and leaves the snapshot identical |
| RECORD_EXTENSIONS | continue | test/cli/continue.test.ts | RECORD_EXTENSIONS: continue of a job whose record names an extension by a relative path exits 1 and leaves the snapshot identical |
| RECORD_GROUP_ID | continue | test/cli/continue.test.ts | RECORD_GROUP_ID: continue of a job whose record names a group by no group's id exits 1 and leaves the snapshot identical |
| REPO_OUTSIDE_WORKSPACE | spawn | test/cli/spawn.test.ts | REPO_OUTSIDE_WORKSPACE: a spawn with --repo in a Git project exits 2 and leaves the snapshot identical |
| REPO_REQUIRED | spawn | test/cli/spawn.test.ts | REPO_REQUIRED: a spawn in a workspace without --repo exits 2 and leaves the snapshot identical |
| TICKET_NOT_AT_BASE | spawn | test/cli/spawn.test.ts | TICKET_NOT_AT_BASE: a worker spawn on a branch whose commit lacks the ticket exits 1, names the ticket and leaves the snapshot identical |

The resolver's codes, proved till now only by unit tests, through a change command (Change 3):

| Code | Command | File | Test |
|---|---|---|---|
| JOB_NOT_FOUND | stop | test/cli/stop.test.ts | JOB_NOT_FOUND: stop of a well-formed id that names no job exits 2, names limen status --all in next, and leaves the snapshot identical |
| JOB_TOKEN_SHARED | stop | test/cli/stop.test.ts | JOB_TOKEN_SHARED: stop of a token two jobs' ids share exits 2, names limen status --all in next, and leaves the snapshot identical |
| JOB_OTHER_TEAM | stop | test/cli/stop.test.ts | JOB_OTHER_TEAM: a group member's stop of another team's job exits 1, names limen show in next, and leaves the snapshot identical |

## The former `WITHOUT_SNAPSHOT` tests

| Test | What became of it |
|---|---|
| test/cli/land.test.ts: JOB_NOT_EXACT: land with a job's label … | runs `land`: takes the snapshot before and after in place of the record's bytes; its name ends "and leaves the snapshot identical" |
| test/cli/ticket.test.ts: LOCK_TIMEOUT: ticket new exits 3 … | runs `ticket new`: both snapshots inside the held lock, so its holder file is in each |
| test/help.test.ts: BAD_ARGUMENT: limen <group> alone … | leaves by Change 1: its `limen` is the file's own (outside any project), and `limen ticket` alone names no command; BAD_ARGUMENT is proved through `spawn` (`BAD_ARGUMENT: spawn with --seam given twice …`) and `continue` with snapshots |
| test/job/reference.test.ts: JOB_NOT_EXACT … | unit test of the resolver; round 1: left by Change 1, proved through `land` and `stop`; round 2: held by its code (Decision 3), takes the snapshot before and after its refusals |
| test/job/reference.test.ts: JOB_NOT_FOUND … | round 1: left, proved through `stop` (new); round 2: as JOB_NOT_EXACT |
| test/job/reference.test.ts: JOB_OTHER_TEAM … | round 1: left, proved through `stop` (new); round 2: as JOB_NOT_EXACT |
| test/job/reference.test.ts: JOB_TOKEN_SHARED … | round 1: left, proved through `stop` (new); round 2: as JOB_NOT_EXACT |
| test/lock.test.ts: LOCK_TIMEOUT: a wait on a live owner … | unit test of the lock, leaves; proved through `ticket new`, `land`, `github resolve` and `github work` |
| test/lock.test.ts: LOCK_TIMEOUT: a wait on a holder file of an older Limen … | leaves; as above |
| test/old-names.test.ts: REMOVED: a form of limen jobs with a flag … | unit test of `jobsNext`, runs no command, leaves |
| test/old-names.test.ts: REMOVED: every removed command and subcommand … | its words are a table's (computed): `refusesAsRemoved` takes the snapshot before and after all the forms |
| test/old-names.test.ts: REMOVED: every removed flag … | as above (`refusesAsRemoved`) |
| test/old-names.test.ts: REMOVED: every removed role as spawn's first word … | as above (`refusesAsRemoved`) |
| test/old-names.test.ts: REMOVED: group status with a group id and the removed --json … | as above (`refusesAsRemoved`) |
| test/old-names.test.ts: REMOVED: limen jobs <ref> names limen show <ref> … | its words are a table's: snapshot before and after the forms |
| test/old-names.test.ts: REMOVED: limen queue exits 2 … | `limen queue` names no registry command, leaves; REMOVED is proved through `spawn` and `continue` with snapshots |
| test/old-names.test.ts: REMOVED: the shared parser reads the words of limen jobs … | `limen jobs` names no registry command, leaves |
| test/operation.test.ts: REFUSED_AFTER_VALIDATE … | unit test of the runner, leaves; no command reaches the code (below) |
| test/operation.test.ts: STATE_CHANGED: a held fact another process changed … | unit test of the runner, leaves; proved through spawn, ticket done/start/renumber/drop/commit, decide, steer, init and others with snapshots |
| test/operation.test.ts: STATE_CHANGED: a held fact that refuses when it is read again … | leaves; as above |
| test/operation.test.ts: STATE_CHANGED: one that apply throws with no next … | leaves; as above |
| test/operation.test.ts: STEP_FAILED: an untyped failure of apply … | leaves; proved through `github work` ("STEP_FAILED: github work whose job record cannot be created …", held by the scan and comparing two snapshots) |
| test/outcome.test.ts: BAD_ARGUMENT: spawn with an unknown flag … | runs `spawn`: the snapshot replaces the listing of `.limen/jobs` |
| test/outcome.test.ts: JOB_NOT_FOUND: show of a well-formed id … | `show` is a read command, leaves; proved through `stop` (new) |
| test/outcome.test.ts: UNKNOWN_COMMAND … | `limen nosuch` names no registry command, leaves |
| test/outcome.test.ts: UNTYPED … | `picture serve` is a read command, leaves |
| test/parser.test.ts: BAD_ARGUMENT: ${kind} exits 2 … | unit test of the parser, leaves; proved through `spawn` and `continue` |
| test/parser.test.ts: BAD_ARGUMENT: the parser error of an unknown flag … | leaves; as above |
| test/parser.test.ts: REMOVED: a removed flag in the schema … | leaves; proved through `spawn` and `continue` |

## Split tests

The ticket names three; two are left (Deviation 1).

- **Spawn's table of refusals** (test/cli/spawn.test.ts). New: "TICKET_NOT_AT_BASE: a worker spawn on a branch whose
  commit lacks the ticket exits 1, names the ticket and leaves the snapshot identical", the first test on the shared
  plant, so the folder of job worktrees does not exist yet and a spawn that made it before its ticket check would
  change the snapshot (the comment moved with it); mechanism: the ticket check at the base commit. Left: "each spawn
  refusal exits with its class's code, names its cause and its own code, and leaves the snapshot identical", its row of
  `TICKET_NOT_AT_BASE` and the `before-ticket` branch gone; mechanism: a spawn refused in its checks of the role, the
  engine's install and the extensions leaves no trace and names its cause.
- **The group extensions test** (test/cli/group.test.ts, "a repeated start keeps the original selections, even after a
  path disappears"). Its launch of team-2 after the paths were removed (EXTENSION_GONE, `cannot use extension`, the
  roster still 3) left it; mechanism left: a repeated start keeps the run's recorded selections. New: "EXTENSION_GONE: a
  team job's worker spawn whose team's recorded extension is gone exits 1, names it, and leaves the snapshot identical"
  in test/cli/spawn.test.ts, on a written run (the launch is `spawn` from a member's environment, D-270 (2) (d));
  mechanism: a launch reads its team's extensions from the run's record and refuses one that is gone.
- **A group's whole run** (GROUP_LEAD_HOOK, R-025's outcome): R-206 removed the code, its test and its list entry, so
  no test of the code is left to split.

## Casts

| Site | Was | Now |
|---|---|---|
| test/bin/limen-group-fixture.test.ts:70 | `committed(repository, PLANT_LIMITS) as { modules?: Record<string, boolean> }` | `jsonField(jsonField(committed(…), "modules"), "group")`, the file's own guard read |
| test/bin/limen-group-fixture.test.ts:71 | `committed(repository, PLANT_ROUTES) as { team?: readonly Record<string, unknown>[] }` | `jsonField(…, "team")`, `Array.isArray`, and a local `values` that gives an entry's fields only for an object |
| test/picture/picture-serve.test.ts:102 | `JSON.parse(…) as { jobs: Array<{ id: string; state: string }> }` | round 2: `jobFields(await body(response), ["id", "state"])`, the file's new `jobFields`, which reads the text by `parseJson`, `object` and `arrayOf` of src/boundary.ts and gives the fields or the typed error; round 1's `const snapshot: { jobs: … } = JSON.parse(…)` is gone |
| test/picture/picture-serve.test.ts:113 | `JSON.parse(first.data) as { jobs: Array<{ id: string }> }` | round 2: `jobFields(first.data, ["id"])`, as above |
| test/registry.test.ts:115 | `handlers.has(value as Entry["handler"])` | `handlers` typed `ReadonlySet<unknown>`, so `handlers.has(value)` |
| test/structure.test.ts:30 | `JSON.parse(…package.json…) as { dependencies?: Record<string, string> }` | round 2: `parseJson("package.json", text, (value, field) => object()(value, field).get("dependencies"))` of src/boundary.ts; round 1's `const pkg: { dependencies?: … } = JSON.parse(…)` is gone |

None is left, so no reason is needed; `CASTS.test` is 0 and `CAST_EXCEPTIONS` stays empty. After round 2 no type
annotation or cast of these six sites rests on the `any` of `JSON.parse` (Decision 4, T-27 (2)): the two group fixture
reads use the file's guard `jsonField` on the `unknown` its `committed` gives, the three reads of round 2 go through
`parseJson` of src/boundary.ts, and the registry site reads no JSON. The one new fixture object (`finishedParent` in
test/cli/continue.test.ts) uses `satisfies Partial<JobRecord>`.

## Codes no command reaches (for R-082's notes)

- **BAD_PRIORITY** (`parsePriority`, src/runtime/start-queue.ts:417; declared by `spawn` and `continue`). The schema
  gives `--priority` the choices 1, 2 and 3 (src/registry.ts, spawn and continue), so the parser refuses every other
  value with BAD_ARGUMENT (src/parser.ts:292) before `parsePriority` reads it; the quota resume's request carries no
  priority (src/runtime/resuming.ts `resumeRequest`), and a record's priority is read as 1–3 (src/job/record.ts). It
  stands in `UNREACHED` of test/registry.test.ts with that reason, and the T-28 (1) test takes it as named there.
- **REFUSED_AFTER_VALIDATE** (shared). Only a refusal thrown in an `apply` or in a step after it makes it
  (`stepFailure`, src/operation.ts), which T-38 (1) keeps in `validate`; no test reaches it through a command, and its
  one test is the runner's unit test (test/operation.test.ts), which leaves the snapshot list by Change 1. It has its
  `CODE:` test, so it is no gap of T-28 (1); it is noted here as a code no command test reaches.

## Technical choices

- The scan reads the plant's `limen` only, as the ticket says; `start` of test/plant.ts runs no `CODE:` test today. It
  follows calls of the file's functions by name, as the snapshot count did, so two functions of one name in a file read
  as the last one: the new helpers have names of their own (`refusedLaunch`, not `launch`, which a later test of
  test/cli/spawn.test.ts defines).
- Words the scan cannot read hold a test to the snapshot (a guarantee by default, z. 14); the old-names table tests
  took snapshots rather than literal words.
- Refusal tests on one plant: test/cli/spawn.test.ts's shared `p` (8 tests), and one `describe` with a plant of its own
  in test/cli/spawn.test.ts (6 team launches), test/cli/continue.test.ts (7), test/cli/group.test.ts (10) and
  test/cli/stop.test.ts (3); each test writes its fixture again and refuses before any write, so none sees another's.
  Six new plants in all, against 36 new command runs.
- `finishedWorker` of test/cli/continue.test.ts makes its `session` folder with `recursive: true`, so two tests of one
  plant can write the run again.
- The workspace refusals snapshot the child `api` with the workspace's `.limen/` and `spec/`, as the existing workspace
  tests do; NO_COMMIT's snapshot also digests the empty child, whose own git calls cannot run with no commit.

## Deviations from the ticket

1. **Two split tests, not three.** The "group's whole run" proved GROUP_LEAD_HOOK, which R-206 removed; no listed code is
   proved inside it (the comment at `test/registry.test.ts:680-683` was stale).
2. **One code stays without a test, in a list of its own.** Change 4 says the lists go and the test asserts that no
   code lacks its test; the Risk says a code the tests cannot reach has no `CODE:` test and goes to R-082. BAD_PRIORITY
   is such a code, so the test asserts the codes without a test equal `UNREACHED`, one entry with its reason, not a
   debt list (AC-3 holds: neither old name is left).
3. **"Whatever their code" is read as "whichever entry declares it".** Literally, every `CODE:` test that runs a change
   command would be held, 39 tests of codes no entry and no shared list declares among them (transient and environment
   failures, some of which write by design, T-38 (3)). The scan holds the tests of the declared codes, an entry's
   refusal and usage codes and the shared ones (D-075), the set the old scan read; what changed is that the command a
   test runs decides, not the entry that declares its code.
4. **Three tests beyond the 34 codes** (JOB_NOT_FOUND, JOB_TOKEN_SHARED, JOB_OTHER_TEAM through `stop`), from Change 3's
   "its shared code is proved by a command's refusal test" read with E9's "their codes".
5. **Files beyond the four of AC-2**, all in `test/`: test/cli/stop.test.ts, github.test.ts, land.test.ts,
   ticket.test.ts, test/old-names.test.ts, test/outcome.test.ts (Change 3), and test/bin/limen-group-fixture.test.ts,
   test/picture/picture-serve.test.ts, test/structure.test.ts (Change 5).

## Unmeasured

None: every change here is a test that runs in the gate.

## Open points

- Scratch files in `node_modules/.rebuild-review/` (ignored): `R-239.fails-before` (the run above),
  `R-239.old-scan.test.mjs` (the old scan on the fixture's first form, run by `node --test` with the file's absolute
  path, since `node --test` skips `node_modules/` by a relative one, before `test/coverage.ts` changed: it named S_CODE
  and C_CODE where the new rule names B_CODE, C_CODE, D_CODE and E_CODE), `R-239.ac1.log`, `R-239.ac2.log`,
  `R-239.scope.log`, and two that never ran: `R-239.codes.ts` (a plain `node` run is not allowed) and
  `R-239.old-scan.test.ts` (Node strips no types below `node_modules/`). This session cannot delete them.
- The gate gains 37 tests: 36 command runs, and in test/registry.test.ts two new fixture tests for one removed. They make
  six new plants: one for each of the four `describe` blocks, one for BRANCH_EXISTS and one for PICTURE_NO_MAP; the
  eight other new spawn tests share the file's plant.

## Round 2

The review's notes 1, 2 and 6, as `ticket.md` → Decisions 3, 4 and 5. Only `test/` and this file change:
test/coverage.ts, test/registry.test.ts, test/job/reference.test.ts, test/picture/picture-serve.test.ts,
test/structure.test.ts and test/cli/stop.test.ts.

### What changed

1. **The scan fails safe on a run it cannot see (Decision 3).** `codeTestsWithoutSnapshot` (test/coverage.ts) holds a
   test in one of two ways, and its doc comment states both with their reasons:
   - a test in which the scan reads a run of the plant's `limen` is held by its runs, as in round 1 (a declared code,
     and a run of a `change` command or of words the scan cannot read);
   - a test in which it reads no run (a run through a method such as `f.start(…)`, a closure inside a called fixture
     or a function of another module, none of which the reader follows; or a unit test) is held by its code, as the
     scan held it before N2: when a `change` entry declares the code. A shared code is in no entry (D-075, and the
     declaration test names a shared code an entry declares again), so a unit test of a shared code stays held to
     nothing (N2), and so does one of a code only a `read` entry declares.

   A new fixture test in test/registry.test.ts, "the snapshot scan holds a refusal test in which it reads no run to the
   snapshot by its code, when a change command declares that code", names a change command's code refused through a
   fixture's method with one snapshot (M_CODE) and through a function of another module with none (K_CODE). It does
   not name the same refusal through a method between two snapshots (N_CODE), a unit test of a shared code (S_CODE), a
   unit test of a code only a read command declares (R_CODE), or a test of a change command's code whose one readable
   run is a read command (V_CODE).

   The round-1 fixture test's name ended "and no test that runs no command", which the wider rule no longer keeps. It
   now ends "and no unit test of a shared code", and its comment says the same; its cases and assertion are unchanged.

   The wider rule names four existing tests: the resolver's unit tests in test/job/reference.test.ts (JOB_NOT_EXACT,
   JOB_NOT_FOUND, JOB_TOKEN_SHARED, JOB_OTHER_TEAM), which round 1 let go by Change 1. Their project is a git repository
   with a commit (`repository` of test/plant.ts). So each now takes the shared snapshot before its refusals and compares
   it after them, and its name says it leaves the snapshot identical. A comment above the first gives the reason: the
   resolver refuses in a change command's `validate` (T-38 (1)). No other test is named: "T-38: every refusal test that
   runs a change command …" asserts `[]` and passes.
2. **JSON through the boundary's validators (Decision 4).** The three reads that annotated `JSON.parse`'s result
   (`## Casts`) now read the text by `parseJson` with `object` and `arrayOf` of src/boundary.ts. Each gives the fields
   or the typed error, which the assertion shows. Neither a type annotation nor a cast rests on an `any`; `CASTS.test`
   stays 0 (AC-1).
3. **The header of test/cli/stop.test.ts is reflowed (Decision 5).** The same words, in five lines of at most 120
   columns, where round 1 had six lines and a short second line.

### Decision 3's fixture against round 1's scan

I wrote the fixture test first, before test/coverage.ts changed, and ran it on round 1's scan in the working tree:

`node --test --test-name-pattern="the snapshot scan holds a refusal test in which it reads no run" test/registry.test.ts
2>&1 | tail -40` → tests 1, pass 0, fail 1. The output went through `tail`, so the shell saw `tail`'s exit code; a
failing test makes `node --test` exit 1. It fails for the reason Decision 3 names: round 1's scan holds a test only by
a run it reads, so it names neither test whose run it cannot see:

```
✖ the snapshot scan holds a refusal test in which it reads no run to the snapshot by its code, when a change command declares that code (10.266694ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + []
  - [
  -   'test/a.test.ts: K_CODE: a change command refuses through a function of another module and takes no snapshot',
  -   'test/a.test.ts: M_CODE: a change command refuses through the method of a fixture and takes the snapshot once'
  - ]
```

At `88d88f0d` the scan holds a test by its code alone, so the fixture fails there too, for another reason: that scan
also names S_CODE and V_CODE.

### Proof

All commands run from the repository root, on the working tree at `88d88f0d` with rounds 1 and 2. All but AC-2 ran
after the last edit of a test file. AC-2 ran before the last two edits, of test/picture/picture-serve.test.ts and
test/structure.test.ts, and none of its four files names either. The gate was not run (D-161 (a)). The shell tool
reports a non-zero exit as an error, and it reported none for the rows with exit 0. It reports `git grep`'s exit 1 (no
match) as an empty result. The test runs wrote dots to stdout and the spec report to
`node_modules/.rebuild-review/R-239.r2-*.log`, whose last lines give the counts. They ran with this shell's TMPDIR, and
none failed on a world-writable `/tmp`.

| Check | Command | Exit | Counts |
|---|---|---|---|
| AC-1 | `node --test test/registry.test.ts test/structure.test.ts` | 0 | 147 tests, 147 pass, 0 fail (`R-239.r2-ac1.log`) |
| AC-2 | `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/group.test.ts test/cli/picture.test.ts` | 0 | 338 tests, 4 suites, 338 pass, 0 fail (`R-239.r2-ac2.log`; round 2 changes none of the four files) |
| AC-3 | `git grep -n -e 'WITHOUT_CODE_TEST' -e 'WITHOUT_SNAPSHOT' -- test` | 1 | no line |
| AC-4 | `npx tsc --noEmit` | 0 | no output |
| AC-5 | `npx biome check --error-on-warnings test` | 0 | 215 files, no fixes |
| the other files round 2 changes | `node --test test/job/reference.test.ts test/picture/picture-serve.test.ts test/cli/stop.test.ts` | 0 | 35 tests, 1 suite, 35 pass, 0 fail (`R-239.r2-scope.log`) |
| rebuild check | `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| rebuild lint | `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

### What the rule leaves open

The rule holds a test by its code only when the scan reads no run in it, which is Decision 3's condition. A test that
runs a read command through the plant's `limen` and a change command through a method is decided by the run the scan
reads, so it is held to nothing. To measure this case, a scratch test,
`node_modules/.rebuild-review/R-239.r2-residual.test.mjs`, run by `node --test` with its absolute path (exit 0), listed
the `CODE:` tests of a change entry's code in which the scan reads runs and none of a change command. The old scan held
these tests by their code, and the new one does not. There are 20. 19 take the snapshot twice and run `forecast`,
`github status`, `github show` or `ticket check`. The last, "JOB_NOT_FOUND: show of a well-formed id …"
(test/outcome.test.ts), runs `show` alone. So at this tree the case hides no change command's refusal. Holding by code
every test whose readable runs name no change command would close the case. But it would hold again the read-command
tests of codes that change entries also declare (`show`'s JOB_NOT_FOUND), and that is the rule N2 replaced.

### Technical choices

- **Fail safe by code, not by following the calls.** To follow `f.start(…)`, the reader would have to resolve a method
  of an object that a fixture function returns, often from another module, and the name reading it would need is
  shared with `thrownCodes` (`functionName`). The rule by code has two branches and needs no new reading.
- **No separate filter of the shared codes.** The rule reads "a `change` entry declares the code". By D-075 a shared
  code is in no entry, and "T-28 (1): every refusal and usage code … is declared …" fails on an entry that declares one
  again.
- **The resolver's unit tests take the snapshot and keep their `CODE:` names.** T-29 (2) starts a refusal's proof with
  its code. The snapshot proves something real here: the resolver runs in `validate`, which writes nothing (T-38 (1)).
- **The boundary's validators, not local guards** (Decision 4 allows either). A guard like `jsonField` of
  test/bin/limen-group-fixture.test.ts, named again in a second module, is the copy T-25 (2) moves to the module that
  owns the concept. No module of `test/` owns it, and src/boundary.ts owns reading data from outside (T-27 (2)).

### Deviations from the ticket

None in round 2. The four resolver tests' new names and the round-1 fixture test's new name follow from Decision 3:
the wider rule holds the first, and it changed what the second claims.

### Open points

- For R-082's notes, next to the review's note 2 (the cast scan cannot see an annotation): 24 other reads in `test/`
  annotate a type on what `JSON.parse` gives (`const x: T = JSON.parse(…)`, by `git grep -E "^\s*(const|let)
  [A-Za-z_]+: [^=]+= (await )?JSON\.parse\("` minus the 4 that annotate `unknown`), in 15 files, among them
  test/structure.test.ts:42 (`scripts`), test/plant.ts and test/seat/engine-setup-fixture.ts. Decision 4 names only
  the three that R-239 made, so this ticket leaves them as they are.
- Scratch files of round 2 in `node_modules/.rebuild-review/` (ignored): `R-239.r2-ac1.log`, `R-239.r2-ac2.log`,
  `R-239.r2-scope.log` and `R-239.r2-residual.test.mjs`. This session cannot delete them.

## Fails before

The main session's runs (Decision 1):

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-239.fails` (every new and changed
  file under `test/`, so `test/coverage.ts` is this change's) → exit 1: all 14 files pass against `88d88f0d`'s code
  (tests 934, pass 934), as Decision 1 expects of tests that prove refusals the code already gives (coverage, T-28
  (1)).
  That run was round 1's; round 2 adds snapshots to four more such tests (`test/job/reference.test.ts`), which pass
  at `88d88f0d` for the same reason.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-239.fails-fixture
  test/registry.test.ts` (only that file copied over HEAD, so `test/coverage.ts` is HEAD's), the run of round 2 →
  exit 0: `test/registry.test.ts` fails at HEAD (tests 38, pass 33, fail 5). The failing tests:

```
✖ the test reader reads the first two words of each run of the plant's limen, itself or through the file's functions, and a word it computes as unread
✖ the snapshot scan names each refusal test that runs a change command, or one whose words it cannot read, with fewer than two snapshots, and no unit test of a shared code
✖ the snapshot scan holds a refusal test in which it reads no run to the snapshot by its code, when a change command declares that code
✖ T-28 (1): every declared code has a test named CODE: …, but a code no command can end with
✖ T-38: every refusal test that runs a change command through the plant's limen compares the shared snapshot
```

  Round 1's run of the same command → exit 0 (tests 37, pass 33, fail 4: the same tests but Decision 3's, which round
  2 added).

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-239.gate`: round 1 →
exit 0, tests 4477, pass 4477; round 2 → exit 0, tests 4478, pass 4478; the tools' tests 872, pass 872 in both.
