<!-- PL: Wynik R-250 (17.12, przy 22d0daae, szkic implementera po rundzie 2): 30 handlerów GitHuba, badań i modułów
projektu zniknęło z THROWLESS_HANDLERS; dziesięć przyjęło formy R-236 bez listy, a dwadzieścia stoi w piętnastu
funkcjach z listy wyjątków skanu z powodem. Narzędzia doktora (getfacl, stat, test) są zadeklarowane we własnej liście
src/platform/requirements.ts; pięć pomocników brakującej ścieżki złożyło się w jedno `unlessMissing` ze skanem; poller
czyta odpowiedź repozytorium przez walidator. Runda 2 (Decyzja 1): błąd odczytu treści odpowiedzi GitHuba to awaria
sieci, `checkRead` bierze tylko błędy systemowe i Limena (`isSystemError`), a etykieta Done czyta link kopii raz;
każda poprawka ma test, który padał przed nią. Stan: zamknięty 17.12
(bramka 4558/4558, fails-before 17 z 346, recenzja PASS w rundzie 2). -->

# R-250 outcome

## What was done

1. **Handlers** (Change 1, AC-7). The 30 counted handlers of the twelve files leave `THROWLESS_HANDLERS`: ten take
   R-236's forms with no listed function (one wrap, four values or explicit conditions with no handler, five side
   channels through `bestEffort`), and twenty stand in fifteen functions listed in `HANDLER_EXCEPTIONS` with their
   reasons (R-240 Decision 1), each holding one handler; of `unlessDamaged`'s five reads, four became values with no
   handler. The table below gives each site its form and reason.
2. **The doctor's tools** (Change 2, R-228 review round 1, note 4). `src/platform/requirements.ts` declares
   `GITHUB_DOCTOR_TOOLS` (getfacl, stat, test), each with the `present` probe of the other declared tools, and
   `checkRequirements` takes the list it checks (`REQUIREMENTS` by default). `githubDoctor` checks its list before
   any line: a tool not on PATH ends it with `MISSING_TOOL` (exit 4) naming the tool, where a missing getfacl read as an
   ACL that grants nothing, a missing stat as an owner `NaN`, and a missing test ended the doctor with `spawnSync test
   ENOENT` (UNTYPED, exit 1). `limen init` and the coordinator's start do not check the list (Deviation 3).
3. **One missing-path helper** (Change 3, R-228 review round 1, note 5). `unlessMissing(read)` of
   `src/system-error.ts`, beside `missingPath`, gives what `read` gives, or undefined for a missing path
   (`missingPath`), and throws (sync) or rejects (async) any other failure; one function with two overloads, so the
   root-owned walk's synchronous reads and the others' asynchronous ones share it. It replaces `present`
   (`src/platform/root-owned.ts`), `unlessMissing` (`seat/github-setup.ts`, now `readOf(path, (each) =>
   unlessMissing(() => read(each)))`, so another failure is still PATH_UNREADABLE), `whenAbsent` (`src/job/migration.ts`),
   `whenPresent` (`src/integrations/github-doctor.ts`) and a fifth helper the new scan found, `ownerOf`
   (`src/runtime/foreign-work.ts`, Deviation 1). The scan of `test/structure.test.ts` ("T-25: no function of src/,
   hook/, bin/ or seat/ but unlessMissing of src/system-error.ts reads a missing path as none for a read it is given")
   finds a function that gives a value back under a missing-path check (`missingPath`, ENOENT, ENOTDIR) of the failure
   of a call of its own parameter, by a catch clause or a rejection handler, or that returns such a handler, as
   `whenAbsent` did; two fixture tests show the six forms it finds and five it leaves (a function's own read, a wrap of
   every failure, another code, a call of `unlessMissing`, a parameter called outside the guarded work).
4. **The repository answer** (Change 4, R-229 review round 1, note 4). The poller reads `/repos/<pin>` through
   `visibilityOf`, a validator of `src/boundary.ts`'s `object` and `boolean` beside the poller's other answers'
   validators, in place of the identity `anyAnswer`; `readVisibility` (`src/integrations/github-outbound.ts`) takes
   a read of the typed `RepositoryAnswer` and reads `.private`. An answer whose `private` is no boolean is BAD_DATA,
   named on the project's line as an unknown visibility, where it counted as public with no word.
5. **Codes and ratchets** (Change 5): see "Codes" and "Ratchets".
6. **Tests** (Change 6): see "Tests written first".
7. **Round 2** (`ticket.md` → Decision 1, review round 1, finding 1 and notes 2 and 5):
   - (1) `answerData` (`src/integrations/github-poller.ts`) reads the body of GitHub's successful answer for `api` and
     `found`, the poller's two reads of a body: a body that ends early or stalls past the request's 15 s is the same
     GITHUB_NETWORK (transient, exit 3) that `answer` gives a request with no answer, named by the request, so
     `readVisibility` reads it as an unknown visibility, as before R-250. In round 1 its read rejected outside
     `answer`'s handler with undici's `TypeError: terminated` or a `DOMException` TimeoutError, which
     `readVisibility` passed on, so `github poll` ended INTERNAL (exit 5).
   - (2) `isSystemError` of `src/system-error.ts`, beside `codeOf`: an error that names its system call (`syscall`),
     or whose code is no Node `ERR_` code, such as a tool's coded error. `checkRead` takes it and Limen's error for the
     environment's; Node's own coded errors (`ERR_INVALID_ARG_TYPE`, `ERR_INVALID_ARG_VALUE`), which round 1's
     `codeOf(error) !== undefined` took, end the doctor as themselves, INTERNAL (exit 5).
   - (3) `copiedCommitOrDamage` of `src/project/published-copy.ts`, new, gives the copy's commit from one reading of its
     link, and a missing copy (undefined) and the link's BAD_DATA as values; `copyCommit` (`src/project/owner-view.ts`)
     takes it in place of `missingCopyOrDamage` then `copiedCommit`, which read the link twice, so a link replaced
     between the reads failed the Done part with BAD_DATA. `copyGap` and `copiedCommitOrDamage` share `linkedCopy`,
     the one reading, so `missingOf`, `promptRoot` and `limen status`'s copy line read as before.

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other failure rethrown, or a value with no handler; (c) side channel
through `bestEffort` with a sink; (x) listed exception of `HANDLER_EXCEPTIONS` (R-240 Decision 1). Lines are those of
`22d0daae`.

| Handler | Form | Reason |
| --- | --- | --- |
| `src/integrations/coordinator-refusals.ts:135` `coordinatorRefusals`, the listing | (x) | `listedRefusals`, which holds the listing alone: readdir reports a folder it cannot read only by throwing, and `limen status` shows it as one BAD_DATA entry, its pid unknown, so the rest prints (R-102 review round 1, finding 3), as before. |
| `src/integrations/coordinator-refusals.ts:168` `refusalIn` | (x) | Unchanged code, listed: a refusal file that does not read is its BAD_DATA entry with the error's words (R-029 review round 3, note (2)). |
| `src/integrations/github-doctor.ts:403` `checkPollerSettings`, the entry | (x) | `checkRead`, the doctor's one handler of a check's read: an error of the environment (Limen's typed error, or a system error by `isSystemError`: one with a `syscall`, or a code that is no Node `ERR_` code) is the check's FIX line, which names it, and the doctor fails with GITHUB_DOCTOR_FAILED after the rest of its report; ENOENT alone is the absence, read from the value with `hasCode` (the reviewed test of an ENOTDIR stays). |
| `src/integrations/github-doctor.ts:411` `checkPollerSettings`, the settings | (x) | `checkRead`: GITHUB_SETTINGS was the one code taken; now any error of the environment, a system error of the open file's stat or read included, which ended the doctor UNTYPED. |
| `src/integrations/github-doctor.ts:497` `checkPin` | (x) | `checkRead`, as `:403`; a defect (no system error: no code, or Node's own `ERR_` code) now ends the doctor as itself (T-02), where it was a FIX line. |
| `src/integrations/github-doctor.ts:570` `checkPollLock` | (x) | `checkRead`, as `:497`. |
| `src/integrations/github-doctor.ts:681` `checkRegisteredCoordinator` | (x) | `checkRead`: a LimenError was the one kind taken; now a registration the account cannot read (EISDIR, EACCES) is the coordinator line's repair too, where it ended the doctor UNTYPED. |
| `src/integrations/github-outbound.ts:30` `readVisibility` | (x) | Listed: the request function reports a repository answer it cannot give only by throwing Limen's typed error, a body the network cuts off included (`answerData`, round 2), which is an unknown visibility, public for the replies (A-026), named on the project's line; any other error, a defect, now goes on (T-02), where it was an unknown visibility. |
| `src/integrations/github-poller.ts:1040` `discussionOf` | (b) | No handler: `found(…, refused)` reads the listing's status from the answer, 404 or a 403 that is no rate limit is the line "unavailable via App", as before; a rate limit's 403 is the network's (GITHUB_NETWORK, transient) by `statusFailure`, where the error's text `HTTP 403` made it the line. |
| `src/integrations/github-poller.ts:1169` `pollGithubIssues`, the cursor | (b) | `stateText`: ENOENT is no cursor, any other failure of the read throws (was: any failure read as no cursor). |
| `src/integrations/github-poller.ts:1212` `pollComments`, the cursor | (b) | As `:1169`. |
| `src/integrations/github-poller.ts:1315` `planned` | (x) | `orProjectFailure`, the pass's one handler of a project's failure: any error of a project's checks is that project's, named on its line in its turn, and the poll fails with the most severe one's class, code and next (D-028), a defect's internal class included (R-044 Decision 5), as before; the checks moved to `projectPlan`, with no handler. |
| `src/integrations/github-poller.ts:1484` `pollProjects` | (x) | `orProjectFailure`, as `:1315`, for a project's poll. |
| `src/project/main-move.ts:117` `moveMain` | (a) | The handler runs `afterMove` and throws CHECKOUT_BEHIND with the read-tree's failure, where it kept the failure in a variable and threw after `afterMove`; the order and the error are as before. |
| `src/project/model-prices.ts:59` `readPrices` | (x) | Unchanged code, listed: ENOENT is no file and any other failure PRICES_UNREADABLE as a value, which every reader names as the reason of each cost it leaves unknown. |
| `src/project/owner-view.ts:108` `readPart` | (x) | Unchanged code, listed: Limen's failure of a part is its `unknown (CODE: message)` line, so the other parts print (R-189 Decision (2)); any other error goes on. |
| `src/project/owner-view.ts:144` `copyCommit` | (b) | No handler: `copiedCommitOrDamage` (`src/project/published-copy.ts`, new in round 2) reads the link once and gives a missing copy and the link's BAD_DATA as values, each no commit, as before (R-133 Decision 11). |
| `src/project/project-wake.ts:241` `regularFile` | (x) | `openedRegular`, which holds the open alone: O_NOFOLLOW's ELOOP is a link, read as no regular file with a missing path (R-052 Decision 8), as before. |
| `src/project/project-wake.ts:500` `unlessRunUnread` | (x) | `groupRunOf`, which holds the run's read alone (it took work as a parameter): GROUP_NOT_FOUND, GROUP_RECORD and GROUP_UNREADABLE are a group wake with no header, its folder's log naming the kind's reason (R-206 Decisions 11 and 12), as before. |
| `src/project/project-wake.ts:635` `unlessUnread` | (x) | `dueQualityWindow`, which holds `dueWindow` alone: LIMITS_UNREADABLE and GIT_FAILED are a quality wake with no header (R-079 Decision 11), as before. |
| `src/project/project-wake.ts:650` `unlessDamaged` | (x), (b) | Split by its five reads: the check record through `checkRecordOf` (x, BAD_DATA, R-122 Change 3); the repository file through `repositoryFileOrDamage` (b); the escalation's question through `questionFile` of `src/owner/questions.ts`, now exported, which returns BAD_DATA (b); the final job's record through `recordOrDamageSync` of `src/job/record.ts`, new, which returns NOT_MIGRATED and BAD_DATA (b); a research question's record through `questionRecordOrDamage` of `src/research/requests.ts`, new, which returns BAD_DATA (b). Each gives the same header as before. |
| `src/project/provider-usage.ts:65` `readUsage` | (x) | Unchanged code, listed: ENOENT is no reading and any other failure USAGE_UNREADABLE as a value, which every caller names as no reading. |
| `src/research/engine-run.ts:244` `closeRecord` | (c) | The record's move is a side channel of the run's end, whose one result is the end file (B8): `bestEffort` whose sink names the failure through `sideProblem`, and a move that finds no running record is the same problem, as before. |
| `src/research/engine-run.ts:261` `sideProblem` | (c) | The job's log line is a side channel of the problem, which the runner's problems already hold: the sink adds `the job's log could not be written: <reason>`, as before. |
| `src/research/engine-run.ts:493` `recordedReset` | (c) | The record's reset is a side channel of the quota end, which keeps its text's reset: the sink names the read's failure through `sideProblem`, as before. |
| `src/research/engine-run.ts:550` the stderr into the job's log | (c) | A side channel of the run: the sink adds `its stderr could not be written to the job's log: <reason>` to the run's problems, as before. |
| `src/research/engine-run.ts:559` the deadline steer | (c) | As `:550`, `its deadline steer could not be queued: <reason>`. |
| `src/research/fetch.ts:180` `requested` | (x) | Unchanged code, listed: fetch reports a request with no answer only by rejecting, which is the key's reason; `requestFailure` throws any other error on. |
| `src/research/fetch.ts:244` `bodyWithin`, the body's read | (x) | `nextChunk`, which holds the read alone, as `requested`. |
| `src/research/requests.ts:566` `researchFileText`, the open | (x) | `researchHandle`, which holds the open alone: O_NOFOLLOW's ELOOP is the reason "a symbolic link", as before. |

No main-path failure moved onto `bestEffort`: its five new sites are a research run's record move, log lines and the
deadline steer, each a problem of the run, which the runner names and ends with (exit 4), as before.

### Why fifteen functions keep a handler, as listed exceptions

R-240 Decision 1 lets a part keep a handler on a code that is no absence, or one that gives its error back as a value,
with its reason; R-249 Decision 1 (1) and R-234 Decision 5 keep `bestEffort` for side channels, so a per-item failure
of a main path is a value through a listed function. Each new listed function holds one handler and the one call it
guards, but for three: `checkRead` (the doctor) and `orProjectFailure` (the poller) take their work as a parameter,
as R-249's `toolOutcome` and `orWatchFailure` do, since five checks and two steps share them; `checkRead` gives back
only an error of the environment and throws a defect on, and `orProjectFailure` gives back any error as the project's
failure, which ends the poll with its class. The unchanged ones (`refusalIn`, `readVisibility`, `readPart`,
`readPrices`, `readUsage`, `requested`) hold their one handler as they did.

## Codes

No new code. The new sites reuse codes of the same meaning and class; `docs/commands.md` names the doctor's
`MISSING_TOOL` in the row of class 4, since `github doctor` now ends with it (the code already exists for the
requirements' check).

| Site | Code | Class | Why |
| --- | --- | --- | --- |
| `githubDoctor`, a tool of `GITHUB_DOCTOR_TOOLS` not on PATH | `MISSING_TOOL` (existing) | environment, exit 4 | the requirements' code for a declared tool that is missing (T-12) |
| `discussionOf`, a rate limit's 403 | `GITHUB_NETWORK` (existing) | transient, exit 3 | `statusFailure`'s rate limit (D-028) |
| `answerData` (round 2), a body of GitHub's answer that ends early or stalls | `GITHUB_NETWORK` (existing) | transient, exit 3 | the network did not bring the answer, as `answer`'s request with none (D-028) |

## Ratchets

| Ratchet | Before | After |
| --- | --- | --- |
| `THROWLESS_HANDLERS` | 12 entries of these files, 30 handlers; `src/job/migration.ts` 5 | none of these files; `src/job/migration.ts` 2 (the three `.catch(whenAbsent(…))` sites became `unlessMissing` calls with no handler) |
| `HANDLER_EXCEPTIONS` | 13 entries | 28 entries (the fifteen functions above, each with its reason) |

No baseline rose. `UNTYPED_THROWS`, `JSON_PARSE`, `CASTS`, `DEBT_SUPPRESSIONS` and the registry's lists are untouched.

## Failures that now surface (open point 11)

- `limen github doctor`: a tool it runs that is not on PATH is MISSING_TOOL (exit 4) naming it, before any line; a
  registration file it cannot read (EISDIR, EACCES) is the coordinator line's repair, and a settings file whose open
  handle cannot be read is the settings line's, where each ended the doctor UNTYPED (exit 1).
- `limen github poll`: a comment or issue cursor of the poller's state that cannot be read for another reason than its
  absence (EACCES, EISDIR, ENOTDIR) fails the project's poll with the read's error, where the poll read it as no cursor
  and listed every comment or issue since the connection again; a rate limit's 403 on a pull's review comments or
  reviews fails the comment's accept as transient (GITHUB_NETWORK), where the claim's discussion said they were
  unavailable via the App; a repository answer whose `private` is no boolean is named on the project's line
  (BAD_DATA, field `private`), where it counted as public with no word; a defect of the visibility's read fails the
  project's poll as itself; a body of any answer of GitHub that ends early or stalls past the request's time fails its
  request as GITHUB_NETWORK (transient, exit 3), named by the request, where at `22d0daae` it ended the poll INTERNAL
  (exit 5), the visibility's read aside, which named it as an unknown visibility then and does again (round 2).
- Research and the project modules: none newly surfaces; their sites keep what they named (a log line, a run's
  problem, a part's `unknown` line, a wake with no header).

The reads that went on past a failure and now stop on it (the ticket's Risk): the poller's two cursor reads and the
pull's discussion listings under a rate limit. No research read stops now where it went on.

## Tests written first

Each was written and run at `22d0daae`'s code before the change, with plain `node --test` and the default `TMPDIR`
(none needed the gate's private one):

- `node --test test/system-error.test.ts` → exit 1, tests 6, pass 4, fail 2: "unlessMissing gives what a synchronous
  read gives, …" and "unlessMissing gives what an asynchronous read resolves to, …": `TypeError [Error]:
  systemError.unlessMissing is not a function` (a new function; the tests check the one rule).
- `node --test --test-name-pattern="GitHub doctor" test/platform/requirements.test.ts` → exit 1, tests 2, fail 2: "the
  GitHub doctor's tools getfacl, stat and test are declared in a list of their own, apart from the requirements every
  project checks": actual `[ undefined, [] ]`; "MISSING_TOOL: the check of the GitHub doctor's tools refuses with an
  environment error naming getfacl when only stat and test are on PATH": the check ignored its list and named git
  first (`git is not on PATH; …`).
- `node --test --test-name-pattern="registration file it cannot read|MISSING_TOOL" test/integrations/github-doctor.test.ts`
  → exit 1, tests 2, fail 2: "the coordinator line names a registration file it cannot read as its repair, …":
  `[Error: EISDIR: illegal operation on a directory, read '…/project/.limen/coordinator.json']`; "MISSING_TOOL: github
  doctor on a seat whose PATH holds no getfacl fails with exit class environment naming it, and writes no line": actual
  `[ undefined, 'ENOENT', false ]`, message `spawnSync test ENOENT`.
- `node --test --test-name-pattern="no boolean private reads|cursor cannot be read|discussion listing"
  test/integrations/github-poller.test.ts` → exit 1, tests 4, pass 1, fail 3: "a pass whose repository answer holds no
  boolean private reads its visibility as unknown, naming the field": `TypeError [Error]: poller.projectPass is not a
  function` (exported for this test); "a poll of a project's issues whose cursor cannot be read fails with the read's
  error and asks GitHub for no issue": `Missing expected rejection`; "a pull's discussion listing that GitHub answers
  with a rate limit's 403 fails the comment's accept as transient and makes no claim": `Missing expected rejection`.
  The fourth, "a pull's discussion listing that GitHub answers 403 for no rate limit, or 404, is a line of the claim's
  discussion that names the thread", is coverage of the line the change keeps and passes there.
- `node --test test/integrations/github-outbound.test.ts` → exit 1, tests 3, pass 2, fail 1: "readVisibility throws a
  failure of its read that is no Limen error on, as a defect": `Missing expected rejection`.
- `node --test --test-name-pattern="missing-path helper scan|T-25: no function|R-240 Decision 1: each listed|T-01: the
  handlers in src" test/structure.test.ts`, with the twelve entries removed, `src/job/migration.ts` at 2 and the
  fifteen exceptions listed → exit 1, tests 5, pass 2, fail 3: "R-240 Decision 1: each listed handler exception names a
  function of its file that holds a handler the scan would count": the nine new functions (`checkRead`,
  `orProjectFailure`, `listedRefusals`, `openedRegular`, `groupRunOf`, `dueQualityWindow`, `checkRecordOf`,
  `nextChunk`, `researchHandle`); "T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are,
  file by file, the baseline's": the sites file by file, `src/job/migration.ts: count 5, baseline 2` among them; "T-25:
  no function of src/, hook/, bin/ or seat/ but unlessMissing of src/system-error.ts reads a missing path as none for a
  read it is given": `seat/github-setup.ts: unlessMissing`, `src/integrations/github-doctor.ts: whenPresent`,
  `src/job/migration.ts: whenAbsent`, `src/platform/root-owned.ts: present`, `src/runtime/foreign-work.ts: ownerOf`.
  The two fixture tests of the scan test the scan itself and pass there.
- First of all, with only the twelve entries removed and no other change, `node --test --test-name-pattern="T-01: the
  handlers in src" test/structure.test.ts` → exit 1, tests 1, fail 1: the 30 handlers file by file at the lines of the
  table above.

Changed tests that pass at `22d0daae` too, since they adapt a fixture to the doctor's new check: the getfacl stub of
`stubbedPath` (`test/integrations/github-doctor.test.ts`), of `UNPRIVILEGED` (`test/registry.test.ts`, the T-04 run
of every read command) and of "GITHUB_DOCTOR_FAILED: github doctor on a project that is no seat …"
(`test/cli/github.test.ts`); this laptop has no getfacl, so each ended MISSING_TOOL before the stub.

Round 2 (`ticket.md` → Decision 1): each test was written first and run in the working tree, round 1's change in
place and round 2's fix not yet made, under the gate's private `TMPDIR` (`adrian-rebuild/tools/gate-env.mjs`):

- (1) `node --test --test-name-pattern="ends after its headers" test/integrations/github-poller.test.ts` → exit 1,
  tests 1, fail 1: "a pass whose repository answer ends after its headers reads its visibility as unknown, naming the
  request": `TypeError [Error]: terminated`, cause `SocketError: other side closed` (`UND_ERR_SOCKET`), from
  `Socket.onHttpSocketClose`; a loopback server sends the headers and 11 of 64 bytes, then closes the socket. Its first
  form failed so alone; in a run of the whole file after the fix it failed on a left mock (open point 6), so it now
  takes `NODE_FETCH` and mocks fetch once. That form, with round 1's `src/integrations/github-poller.ts` put back
  for the run and the fix restored after it: `node --test test/integrations/github-poller.test.ts` → exit 1, tests
  32, pass 31, fail 1, the same test with the same `TypeError [Error]: terminated`.
- (2) `node --test --test-name-pattern="Node's own coded error of its read" test/integrations/github-doctor.test.ts`
  → exit 1, tests 1, fail 1: "the settings line fails with Node's own coded error of its read, a defect, as an
  internal error, and writes no line": `AssertionError [ERR_ASSERTION]: Missing expected rejection.`: the `lstat` of a
  path with a NUL byte rejected with `ERR_INVALID_ARG_VALUE`, and `checkRead` made it the settings line's FIX.
- (2) `node --test --test-name-pattern="isSystemError" test/system-error.test.ts` → exit 1, tests 1, fail 1:
  "isSystemError takes an error that names its system call or has a code that is no Node ERR_ code, and no Node coded
  error": `TypeError [Error]: systemError.isSystemError is not a function` (a new function; the test checks its rule,
  and the doctor test above the mechanism).
- (3) `node --test --test-name-pattern="reads the published copy's link once" test/project/owner-view.test.ts` → exit
  1, tests 1, fail 1: "the Done label reads the published copy's link once, so a link replaced after that read still
  gives its commit": actual `[ 'Done: unknown (BAD_DATA:', 2 ]`, expected `[ 'Done (published 27f97a2f0c8b, local
  main has 0 more commits): nothing', 1 ]`; a mock of `readlinkSync` gives the real target at the link's first read
  and `elsewhere` at any later one.

At `22d0daae`, by reading its code (not run; `fails-before.mjs` is the main session's): (1)'s file fails there on
`poller.projectPass is not a function`, and its mechanism too, since HEAD's `readVisibility` named the bare
`terminated`, not the request; (2)'s doctor test fails there too, since HEAD's `readGithubSettings` wraps the open's
`ERR_INVALID_ARG_VALUE` as GITHUB_SETTINGS, a FIX line; (3) fails there with `[ 'Done: nothing', 2 ]`, since HEAD's
`copyCommit` caught the second read's BAD_DATA.

Review round 1, note 6: "a pass whose repository answer holds no boolean private reads its visibility as unknown,
naming the field" fails at `22d0daae` on `poller.projectPass is not a function`, a missing export, as listed above;
it also fails there on the mechanism, since HEAD's `anyAnswer` took `private: "true"` and `readVisibility` gave
`{ private: false }` with no `unread` (the reviewer's reading at HEAD).

## Fails before

Round 1's run by the main session (round 2's is the main session's too),
`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-250.fails` → exit 0: the new and changed test files run against `22d0daae`'s code (under the gate's private `TMPDIR`), and
`test/integrations/github-doctor.test.ts`, `test/integrations/github-outbound.test.ts`, `test/integrations/github-poller.test.ts`, `test/platform/requirements.test.ts`, `test/structure.test.ts` and `test/system-error.test.ts` fail there (tests 331, pass 318, fail 13). The
failing tests:

```
✖ the coordinator line names a registration file it cannot read as its repair, where the doctor ended with the read's error
✖ MISSING_TOOL: github doctor on a seat whose PATH holds no getfacl fails with exit class environment naming it, and writes no line
✖ readVisibility throws a failure of its read that is no Limen error on, as a defect
✖ a pass whose repository answer holds no boolean private reads its visibility as unknown, naming the field
✖ a poll of a project's issues whose cursor cannot be read fails with the read's error and asks GitHub for no issue
✖ a pull's discussion listing that GitHub answers with a rate limit's 403 fails the comment's accept as transient and makes no claim
✖ the GitHub doctor's tools getfacl, stat and test are declared in a list of their own, apart from the requirements every project checks
✖ MISSING_TOOL: the check of the GitHub doctor's tools refuses with an environment error naming getfacl when only stat and test are on PATH
✖ R-240 Decision 1: each listed handler exception names a function of its file that holds a handler the scan would count
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's
✖ T-25: no function of src/, hook/, bin/ or seat/ but unlessMissing of src/system-error.ts reads a missing path as none for a read it is given
✖ unlessMissing gives what a synchronous read gives, undefined for a path that is not there or that passes through a file, and throws any other failure
✖ unlessMissing gives what an asynchronous read resolves to, undefined for a path that is not there or that passes through a file, and rejects with any other failure
```

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-250.gate` → exit 0:
tests 4554, pass 4554; tools 872, pass 872.

After round 2's fixes, the main session's runs again: the gate → exit 0, tests 4558, pass 4558; tools 872, pass 872;
`fails-before.mjs --out node_modules/.rebuild-review/R-250.fails` → exit 0, `test/cli/github.test.ts`,
`test/project/owner-view.test.ts` and `test/registry.test.ts` now among the files that fail at HEAD (tests 346, pass 329,
fail 17): the thirteen above and these four:

```
✖ the settings line fails with Node's own coded error of its read, a defect, as an internal error, and writes no line
✖ a pass whose repository answer ends after its headers reads its visibility as unknown, naming the request
✖ the Done label reads the published copy's link once, so a link replaced after that read still gives its commit
✖ isSystemError takes an error that names its system call or has a code that is no Node ERR_ code, and no Node coded error
```

## Proof

By D-161 (a) without the full gate and without `fails-before.mjs`, both the main session's; from the repository
root, with plain `node --test` under the gate's private `TMPDIR` (`adrian-rebuild/tools/gate-env.mjs`), after round
2's last edit:

| Command | Exit | Counts |
| --- | --- | --- |
| AC-1: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 154 / 154 pass |
| AC-2: `node --test test/integrations/github-doctor.test.ts test/integrations/github-poller.test.ts test/integrations/coordinator-refusals.test.ts test/integrations/github-outbound.test.ts` | 0 | 63 / 63 pass |
| AC-3: `node --test test/project/project-wake.test.ts test/project/owner-view.test.ts test/project/model-prices.test.ts test/project/provider-usage.test.ts test/research/engine-run.test.ts test/research/fetch.test.ts test/research/requests.test.ts` | 0 | 164 / 164 pass |
| AC-4: `node --test test/platform/requirements.test.ts test/platform/root-owned.test.ts test/seat/github-setup.test.ts test/job/migration.test.ts` | 0 | 69 / 69 pass |
| AC-5: `npx tsc --noEmit` | 0 | |
| AC-6: `npx biome check --error-on-warnings src seat test` | 0 | 454 files |
| The 30 other test files that import a module round 2 changes (`src/integrations/github-poller.ts`, `github-doctor.ts`, `github-outbound.ts`, `src/system-error.ts`, `src/project/published-copy.ts`, `owner-view.ts`), one `node --test` run with the spec report in the scratch folder (`test/system-error.test.ts`, `test/cli/github.test.ts`, `test/cli/status.test.ts`, `test/project/published-copy.test.ts`, `test/seat/owner-channel.test.ts` and `test/runtime/hold-step.test.ts` among them) | 0 | 1432 / 1432 pass |
| The new tests of round 2 alone, `--test-name-pattern="ends after its headers\|reads the published copy's link once"` over their two files, five runs in a row | 0 each | 2 / 2 pass each |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

Round 1's runs, before round 2: AC-1 154/154, AC-2 61/61, AC-3 163/163, AC-4 69/69, `tsc` and both Biome runs exit
0, the other changed modules' tests (`test/system-error.test.ts test/cli/github.test.ts test/hook/wake.test.ts
test/runtime/foreign-work.test.ts test/job/record.test.ts test/owner/questions.test.ts`) 296/296, and the 69 other
test files that import a module round 1 changed 2464/2464, each exit 0, with the default `TMPDIR`.

Round 2's first run of AC-2 failed one test, its own new one, in the run of the whole file: "a pass whose repository
answer ends after its headers …": `GitHub GET /repos/acme/widget: expected an object, got []`; the test took
`globalThis.fetch` at its start for Node's, and an earlier test's left mock answered `[]` (open point 6). It now takes
`NODE_FETCH` at load and mocks fetch once; the run of AC-2 above is the one after.

In round 1, its first Biome run exited 1 on the formatting of two test files (`test/structure.test.ts`,
`test/system-error.test.ts`); `npx biome format --write` formatted them, and its runs after passed. Its first
`tsc` run exited 2: `ReadableStreamReadResult` is no global type here (now `Chunk`, the type of the reader's read) and
the scan read `body` from a node TypeScript had not narrowed; both are fixed. The first run of AC-1 failed one test,
"T-04: every read command of the registry, …": `github doctor exited 4, not as GITHUB_DOCTOR_FAILED: getfacl is not on
PATH`, since this laptop has no getfacl; the test project's PATH now holds a getfacl stub, as the doctor's own tests'
does, and `test/cli/github.test.ts`'s GITHUB_DOCTOR_FAILED test the same.

## Deviations

1. **A fifth missing-path helper.** `ownerOf` (`src/runtime/foreign-work.ts`, a runtime module of R-251) has the
   shape of the four the ticket names; Change 3's scan finds it, so it folds into `unlessMissing` too. Its handler was
   no counted site; the module's counted sites are untouched.
2. **Files outside the ticket's folders**: `src/job/record.ts` (`recordOrDamageSync`, new, the synchronous
   `recordOrDamage`; `readRecordSync` reads through it), `src/owner/questions.ts` (`questionFile` exported), both
   values with no handler for the wakes' headers; `src/job/migration.ts` (`whenAbsent`, Change 3) and its baseline;
   `src/runtime/foreign-work.ts` (Deviation 1); `src/system-error.ts` (`unlessMissing`, Change 3, and `isSystemError`,
   round 2, beside `codeOf`, since the module is the one check of a thrown object's code); `docs/commands.md`; and
   the tests of `test/registry.test.ts` and `test/cli/github.test.ts` that run the doctor.
3. **The doctor's tools in a list of their own.** Change 2 offers a declaration in `src/platform/requirements.ts` or
   the runner that checks declared tools; they are both: declared there in `GITHUB_DOCTOR_TOOLS` and checked by
   `checkRequirements` when the doctor starts. In `REQUIREMENTS` they would be checked by `limen init`, `limen
   workspace init` and the coordinator's start, which would refuse every machine without the package acl, this laptop
   among them, for a module that is off by default.
4. **The doctor's handlers took one policy.** Before, `:411` took GITHUB_SETTINGS alone and `:681` any LimenError,
   while `:497` and `:570` took any value; `checkRead` takes an error of the environment, Limen's or a system error
   (`isSystemError`: one with a `syscall`, or a code that is no Node `ERR_` code; round 2, where round 1 took any
   code), at all five and throws a defect on, Node's own coded errors included. A defect of a pin's or a lock's read
   now ends the doctor INTERNAL (exit 5) where it was a FIX line.
5. **`readVisibility` takes Limen's error alone.** Each step of `api` throws Limen's typed error on a failure: the
   request with no answer (`answer`, GITHUB_NETWORK), a body that ends early or stalls (`answerData`, GITHUB_NETWORK,
   round 2), a status that is no success (`statusFailure`: GITHUB_NETWORK, GITHUB_CONFIG, GITHUB_API) and an answer
   that does not read (`githubData`, BAD_DATA). What reaches its pass-through is a value none of them throws: a defect
   of the code that runs between them, such as a `TypeError` of a validator or of the request's body
   (`JSON.stringify`), which ends the poll INTERNAL where it was an unknown visibility. Round 1 said "only a defect
   gives" while the body's read could still reject with undici's `TypeError: terminated` or a `DOMException`
   TimeoutError (review round 1, finding 1); round 2 makes it true.
6. **`projectPass` is exported**, for its test.
7. **`whenAbsent`'s callers take ENOTDIR as absent too** (`unlessMissing` is `missingPath`'s rule): the migration reads
   files of job folders its listing gives as folders (`visibleFolders`), so only a race reaches it.

## Unmeasured

- How often the failures that now surface happen on the seat: unmeasured; no metric of `plan.md` → `## Measurement`
  counts them.

## Open points

1. The comment cursor's read (`pollComments`, not exported) has no test of its own; it is the issue cursor's
   `stateText`, which the cursor test covers.
2. `stateText` reads ENOENT alone as no file, so a cursor below a file where a folder should be (ENOTDIR) fails the
   poll, as the claims' reads of the poller's state did before.
3. `typedRefusal` (`src/integrations/coordinator-refusals.ts`) gives any failure, a defect too, back as BAD_DATA for
   `limen status`, as before; R-082, which maps system errors to their class, can split a defect from the
   environment's failure there, as `checkRead` does.
4. The wakes' listed functions keep their designed "no header" for damaged data (R-079 Decision 11, R-206 Decisions 11
   and 12, R-122 Change 3), whose words reach the folder's log only as the kind's reason, not the error's own; the hook
   (R-251) names a wake's other failures with their words.
5. `HANDLER_EXCEPTIONS` exempts every handler of a listed function; each new one holds exactly one.
6. Node restores a test's mocks in the order it made them, so a test of `test/integrations/github-poller.test.ts` that
   mocks fetch twice (`archivedClaimJob` or `newClaimProject`, then the test or a second helper call, as eight tests
   do) leaves its first mock in place for the tests after it. Each of them mocks fetch again, so none reads a wrong
   answer now; the round-2 test takes Node's fetch as the file loads (`NODE_FETCH`), since its first form, which took
   `globalThis.fetch` at its start, got a left mock in a run of the whole file.
7. `ownedText` (`src/integrations/github-settings.ts`) gives any failure of its open as GITHUB_SETTINGS, Node's coded
   errors too, so the settings line would name such a defect as its repair if the `lstat` before it did not end the
   doctor first; the settings module's policy, which Decision 1 (2) does not name.
