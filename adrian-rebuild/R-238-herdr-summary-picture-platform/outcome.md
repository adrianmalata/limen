<!-- PL: Wynik R-238 (17.12, przy 4242f3b3, szkic implementera): 39 handlerów dziesięciu plików (Herdr, podsumowanie
statusu, Picture, platforma, blokada, moduł granicy, inherit) zniknęło z THROWLESS_HANDLERS; 36 przyjęło formy R-236, a
trzy (attempt i parseJson modułu granicy, signalTarget platformy) stoją na nowej liście wyjątków skanu z powodem, jak
każe Decyzja 1 R-240. Jedenaście `throw new Error(` ma klasę i kod (osiem nowych kodów), sześć `JSON.parse` i sześć
rzutowań przeszło na walidatory albo typowane wartości, lista ERRNO_TYPED zniknęła, a zniknięte repozytorium
workspace'u to REPO_MISSING (klasa environment). Stan: zamknięty po rundzie 1 recenzji (PASS); bramka sesji
głównej zielona, dwie uwagi recenzji idą do notatki R-082, jedna do punktów otwartych. -->

# R-238 outcome

## What was done

1. **Handlers** (Change 1). The 39 counted handlers of the ten files leave `THROWLESS_HANDLERS`; 36 take R-236's forms
   (the table below), and three keep their handler as listed exceptions of the scan (item 2).
2. **The scan's exception list** (`test/structure.test.ts`, R-240 Decision 1: "a part that keeps one lists it with its
   reason under R-082's exception list"). `HANDLER_EXCEPTIONS` names a function of one file whose handler the scan does
   not count, with its reason: `src/boundary.ts` `attempt` (a validator reports a refused value only by throwing its
   `Mismatch`, given back as a value), `src/boundary.ts` `parseJson` (JSON.parse reports a text that is no JSON only by
   throwing; given back as BAD_DATA with the thrown error as its cause), and `src/platform/linux.ts` `signalTarget`
   (kill(2)'s EPERM says a process is there and another account owns it, as ESRCH says it is gone; any other failure
   goes on). The scan reads each handler's function (`throwlessSites`); a fixture test shows a listed function's handler
   uncounted and the same form in another function or file counted, and a test names an entry whose function holds no
   counted handler any more, so the list cannot go stale.
3. **Typed throws** (Change 2). The eleven `throw new Error(` sites of `src/` and `hook/` in these files have Limen's
   error with a class by T-02: eight new codes and three existing ones (the table of codes below); `docs/commands.md`
   names each new code in the row of its class.
4. **Parses and casts** (Change 3). Herdr's answers (`herdrAnswer`, its error answer `HERDR_ERROR`, and one validator per
   call: `TAB_LISTED`, `TAB_LABEL`, `CREATED_TAB`, `CREATED_SPACE`, `spacesNamed`), Herdr's agent and tab lists in the
   summary (`herdrList`, `agentOf`, `tabOf`), a session's `model_change` entry in the activity (`modelOfEntry`) and the
   group fixture's owner files (`object()`) read through validators of `src/boundary.ts`. The six casts went: `asRecord`
   of Herdr and the two of the summary with their parses, the activity's with its parse, the picture model's
   `Object.create(null) as Record<…>` (`emptyMeta`, whose return type takes `Object.create`'s value), and
   `stack.pop() as string` in `tipLanded` (`src/project/git.ts`), now a loop whose condition reads `oid !== undefined`.
5. **ERRNO_TYPED** (Change 4). `src/picture/dataset.ts` reads `ENOENT` through `hasCode`, and the serve's `listen` reads
   `EADDRINUSE` through `hasCode` (now `PORT_IN_USE`). The list is gone; `codeChecksByHand` asserts that no file checks
   or types an error's code by hand, with its fixture.
6. **Ratchets** (Change 5): see "Ratchets" below.
7. **A gone workspace repository** (Change 6, R-237 Open point 3). `workspaceRepository` gives `REPO_MISSING`, class
   environment (exit 4), when the named child folder is not there or is not the top folder of a Git repository, with
   the words `"<name>" names no Git repository directly below the workspace <workspace>: <folder> does not exist` (or
   `is not the top folder of a Git repository`); a name that is no single folder name stays the usage error `BAD_REPO`.
   Its other callers that read a record's `repo` (`limen show`, `limen diff`, land, continue, the prune) now end with
   exit 4 `REPO_MISSING` where they ended with `GIT_FAILED` for a missing folder and `BAD_REPO` or `NOT_A_PROJECT` for
   a folder that is no repository's top (read from the code; the unit test and the summary's test prove the function);
   the summary names it on the job's `Git unknown:` line, where it named git's words for a missing folder.
8. **Tests** (Change 7): see "Tests written first".

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other failure rethrown, or a value with no handler; (c) side channel
through `bestEffort`/`bestEffortSync`; (x) listed exception (item 2). Lines are those of `4242f3b3`, which match
`92767a73` for these files.

| Handler | Form | Reason |
| --- | --- | --- |
| `src/integrations/herdr.ts:63` `settleJobTab`, the closer's start | (c) | The close is a side channel of the job's end (A-029): `bestEffort` with `skipSink`, the job's log line `herdr skipped: tab close could not start: <message>`, as before; a log that does not take it is the caller's failure, as before. |
| `src/integrations/herdr.ts:106` `closeJobTab` | (b) | `herdrAnswer` gives the close's failure as a value: Herdr's `tab_not_found` is "already closed", any other refusal is retried once and noted, as before. |
| `src/integrations/herdr.ts:244` `noteTabClose` | (c) | The close's log line is a side channel of the close: `bestEffort` with the caller's sink. `closeRecordedTabs` names a line the log did not take after the tab's own (`<tab> has no line in its job's log: <message>`); the detached closer's sink rejects, so the closer ends with that failure, as a failed append ends a job's finisher: after its close when the line is the close's result, before the retry when it is the line of a first refusal (review round 1 note 2, Open point 6). |
| `src/integrations/herdr.ts:349` `openJobPlace` | (b) | `tabThere` and the focus's `herdrAnswer` give their failures as values: a failure is a line of the job's log (`skip`) and a new tab opens, as before for the focus. |
| `src/integrations/herdr.ts:450` `listedTab` | (b) | `herdrAnswer`: `tab_not_found` is no tab, any other failure, a BAD_DATA of an answer that does not read among them, is the line's words. |
| `src/integrations/herdr.ts:490` `createTab` | (a), (c) | `strict` (`limen open`, `limen diff`): a catch that wraps every failure into HERDR_FAILED and throws, now with its cause. A job's watch tab: `bestEffort` with `skipSink`, a side channel (A-029). |
| `src/integrations/herdr.ts:597` `tabExists` | (b) | `tabThere`: `tab_not_found` is false; any other failure is a value its caller names in the job's log (was silently false). |
| `src/integrations/herdr.ts:619` `call`, the error answer | (b) | `parseJson` of Herdr's error answer through `HERDR_ERROR`; an answer that does not read keeps Herdr's raw words, as before. |
| `src/integrations/herdr.ts:672` `text` | (b) | `missingPath` is "" (no place); any other read failure throws (was ""). |
| `src/project/summary.ts:69` `text` | (b) | As herdr's `text`, for the job's `herdr/tab`. |
| `src/project/summary.ts:388` `copyLines` | (b) | No handler: `missingCopyOrDamage` (`src/project/published-copy.ts`) gives the link's BAD_DATA as a value, so the line and the rest print (R-133 Decision 11); any other failure throws, as before. |
| `src/project/summary.ts:575` the job folder's mtime | (b) | `missingPath` is 0, as before; any other `stat` failure throws. |
| `src/project/summary.ts:662` `openGroupMembership` | (b) | `openGroupRun`: `presentRun` gives a gone run as undefined (no group), the roster, root, feature and closed checks are values (no group, the branch stays a candidate); a run that does not read throws its typed error, as the unlanded work's read of the same run already ends `limen status` (`src/job/unlanded.ts`, R-237). |
| `src/project/summary.ts:684` `sortUnlandedBranches` | (c) | Each repository's Git answer is a side channel of the summary: `bestEffortSync` whose sink writes the `Git unknown: <words>` line of each of its jobs under Unconfirmed jobs, as before; REPO_MISSING's words among them. |
| `src/project/summary.ts:730` an agent's folder | (b) | `realPathThere`: `missingPath` is no folder (the agent is not listed, as before); any other failure throws. |
| `src/project/summary.ts:747` the agent list | (b) | No handler: `parseJson` with `herdrList("agents", agentOf)`; no JSON keeps its line, a list it holds none of keeps its line, a field of another type is a new line naming the BAD_DATA. |
| `src/project/summary.ts:766` `listTabs` | (b) | No handler: `parseJson` with `herdrList("tabs", tabOf)`; a list that does not read is undefined, the line's "tab label unknown", as before. |
| `src/project/inherit.ts:30` `removeHookCopies` | (b) | `missingPath` is a copy already absent; any other failure throws, since the copy would stay where Pi loads it. |
| `src/project/inherit.ts:40` `readOptional` | (b) | `missingPath` is undefined; any other failure throws. |
| `src/picture/activity.ts:323` `groupRuns` | (c) | A group's tree is a side channel of the page (R-206/R-208: a run that does not read shows no tree): `bestEffort` with the reader's sink, which `picture serve` prints; `presentRun` gives a gone run as no tree, with no failure. |
| `src/picture/activity.ts:413` `sessionFile` | (b) | `missingPath` is no session yet; any other listing failure throws. |
| `src/picture/activity.ts:443` `sessionModel` | (b) | No handler: `parseJson` with `modelOfEntry`; a line that does not read names no model, as before. |
| `src/picture/activity.ts:453` `newestChange` | (b) | `missingPath` is 0; any other `stat` failure throws. |
| `src/picture/activity.ts:461` `headText` | (b) | `openIfThere`: `missingPath` is ""; any other open failure throws. |
| `src/picture/activity.ts:475` `tail` | (b) | As `:461`. |
| `src/picture/picture-check.ts:77` `mapFolder` | (b) | A `dir` that is no folder or not there holds no plant file (`statSync` with `throwIfNoEntry: false`); a folder's map read that fails throws (was: no map). |
| `src/picture/picture-serve.ts:65` the refresh | (c) | Each later read is a side channel of the serve: `bestEffort` with `PRINTED`, the line `picture serve: reading jobs failed: <message>` on stderr, as before; the page keeps its snapshot. |
| `src/picture/picture-serve.ts:74` the request's 500 | (a) | `respond` is synchronous and throws nothing: a path that does not parse (`URL.parse` gives null) is a 404, so no failure needs a handler; an unexpected throw would end the serve with its stack (T-02 class 5). |
| `src/platform/linux.ts:214` `processInfo` | (b) | A missing path or ESRCH (a process that ended while it was read) is `absent`; any other read failure throws (was `unavailable`). |
| `src/platform/linux.ts:226` `commandName` | (b) | No handler: `spawnSync`'s exit code; "" when `ps` cannot say, the platform's contract (`src/platform/platform.ts`), whose one caller drops the part. |
| `src/platform/linux.ts:236` `signalTarget` | (x) | kill(2)'s EPERM, listed with its reason (item 2). |
| `src/platform/linux.ts:458` `cgroupProcesses` | (b) | `cgroupTextSync`: ENOENT is `unreadable` (`<path> is missing`), as before; any other failure throws (was `unreadable`). |
| `src/platform/linux.ts:481` `cgroupPopulated` | (b) | As `:458`; a folder that is gone stays `empty`. |
| `src/platform/linux.ts:513` `cpuTime` | (b) | No handler: `cgroupText`'s ENOENT is `unreadable`; any other failure throws, into the wrapper's `bestEffort` of the scope's samples, a side failure of the job (`src/runtime/wrapper.ts`). |
| `src/platform/systemd-units.ts:371` `putBack` | (c) | A unit's put back is a side channel of the failure that called it: `bestEffort` with a list sink whose entries are the same words in that failure's message. |
| `src/lock.ts:435` `releaseAfterFailure` | (c) | The release after a failed operation: `bestEffort` with a list sink; `afterRelease` adds each kept failure to the operation's error (its class, code and next kept, both errors as the cause), as `cleanedUp` of `src/operation.ts` does; `moveLockedFolder` names them only when both releases fail, since one of them fails by design once the rename ran. |
| `src/boundary.ts:54` `attempt` | (x) | Listed with its reason (item 2). |
| `src/boundary.ts:169` `parseJson` | (x) | Listed with its reason (item 2). |
| `src/boundary.ts:403` `duration` | (a) | Every way out throws: `parseDuration`'s refusal becomes the field's `Mismatch`, any other error goes on. |

No main-path failure moved onto `bestEffort`: each (c) site is a log line, a group's tree on the page, a later read of
the serve, the summary's per-repository Git line, or the cleanup after a failure that is thrown anyway.

## New codes and typed throws

| Site at `4242f3b3` | Code | Class | Why |
| --- | --- | --- | --- |
| `src/project/git.ts` `workspaceRepository` (Change 6) | `REPO_MISSING` (new) | `environment`, exit 4 | the record or `--repo` names a folder the file system does not hold as a repository |
| `src/picture/picture-serve.ts:26` `serveActivity` | `BAD_PORT` (new, declared by `picture serve`) | `usage`, exit 2 | a flag's value the command cannot take |
| `src/picture/picture-serve.ts:138` `listen` (was `new Error`) | `PORT_IN_USE` (new) | `environment`, exit 4 | another server holds the port |
| `src/platform/linux.ts:286` `startInScope` | `SCOPE_START_FAILED` (new) | `environment`, exit 4 | the user manager or systemd-run did not make the scope |
| `src/platform/systemd-units.ts:168` `unitRoot` | `PACKAGE_ROOT_INVALID` (new) | `environment`, exit 4 | the install put Limen where `ExecStart` cannot hold the root |
| `src/platform/systemd-units.ts:219` `directiveLine` | `UNIT_DIRECTIVE_INVALID` (new) | `environment`, exit 4 | a value comes from the installing shell (its proxy names) or the seat |
| `src/platform/systemd-units.ts:196` `renderUnit` | `UNIT_HEADER_INVALID` (new) | `internal`, exit 5 | every header is a constant of Limen's code |
| `src/config.ts:311` `read` | `CONFIG_NAME_UNKNOWN` (new) | `internal`, exit 5 | the types give each reader only names of its kind |
| `src/integrations/herdr.ts:578` ambiguous role space, `:624` a call that fails | `HERDR_FAILED` (existing) | `environment`, exit 4 | Herdr's state or its failure; the code `limen open` and `limen diff` already give (T-18) |
| `src/integrations/herdr.ts:581`, `:633` an answer missing an id | `BAD_DATA` (existing) | `environment`, exit 4 | Herdr's answer through a validator, naming the call and the field |
| `src/picture/primary-checkout.ts:14` | `GIT_FAILED` (existing) | `environment`, exit 4 | a failed git call |

Each new code has its `CODE:` test: `REPO_MISSING` in `test/project/git.test.ts`, `BAD_PORT` in `test/cli/picture.test.ts`,
`PORT_IN_USE` in `test/picture/picture-serve.test.ts`, `SCOPE_START_FAILED` in `test/platform/linux.test.ts`,
`PACKAGE_ROOT_INVALID`, `UNIT_DIRECTIVE_INVALID` and `UNIT_HEADER_INVALID` in `test/platform/systemd-units.test.ts`,
`CONFIG_NAME_UNKNOWN` in `test/config.test.ts`. `docs/commands.md` names each in the row of its class.

## Ratchets

| Ratchet | Before | After |
| --- | --- | --- |
| `UNTYPED_THROWS` | 12 | 1 (`src/runtime/wrapper.ts`'s, R-251's) |
| `JSON_PARSE` | 6 | 0 |
| `CASTS.runtime` | 11 | 5 |
| `THROWLESS_HANDLERS` | 10 entries of these files, 39 handlers | none of these files |
| `ERRNO_TYPED` | 2 lines | gone; the test asserts none |
| `HANDLER_EXCEPTIONS` (new) | — | 3 entries, each with its reason and a staleness test |

None rose. `CAST_EXCEPTIONS`, `WRITE_EXCEPTIONS`, `DEBT_SUPPRESSIONS` and the registry's lists are untouched; `picture
serve`'s `refuses` gains `BAD_PORT`.

## Failures that now surface (open point 11)

Each passed silently, as a default value, or as a value without its cause at `4242f3b3`:

- Herdr: a file of a job's recorded tab place that cannot be read for another reason than its absence (a folder,
  EACCES) ends the close of the job's tabs (land's `cleaned` step, `ticket done`, `abandon`, the sweep's daily close)
  and `limen open`/`limen diff`; a close's log line that the job's log does not take is a line of the close; a failed
  check of a recorded tab at `limen open`/`limen diff` is a line of the job's log; an answer of Herdr that does not read
  is BAD_DATA naming the call and the field.
- `limen status`: a job's `herdr/tab` that cannot be read (UNTYPED, exit 1, until R-082 maps system errors); a job
  folder whose `stat` fails for another reason than absence; an agent's folder whose real path fails so; an agent list
  whose field is of another type, now its own line.
- `limen init`, `limen migrate` (`removeHookCopies`): a hook copy that cannot be removed. Every reader of `readOptional`
  (the published copy's prompt files, the seat's start gate, `/proc` files, a job's log at spawn): a file that does not
  read for another reason than its absence.
- Picture: a session folder, a session file, a log, or a change time that cannot be read for another reason than
  absence ends the page's read (`picture serve` prints a later one); a group's run that does not read is printed by the
  serve, still with no tree; a map folder whose files cannot be read ends `picture build` with CHECK_FAILED (exit 4),
  where it read as no map.
- The platform: `/proc/<pid>/stat` that fails for another reason than absence or ESRCH (was `unavailable`); a cgroup
  file that fails so (was `unreadable` with the words): the wrapper's scope samples (a side failure of the job), the
  reaper's and the prune's `scopeHolds` (that job's step fails, named), the research runner's cgroup check.
- The lock: a release that fails after a failed operation is now in the operation's error.

## Tests written first

Each was written and run at `4242f3b3`'s code before the change, with `node --test` and the default `TMPDIR`:

- `node --test --test-reporter=tap --test-name-pattern="holds no JSON stays open|cannot take its line|recorded place is a folder|PORT_IN_USE|FIFO with no writer|session folder cannot be listed|session file cannot be opened|cgroup's file is a folder|SCOPE_START_FAILED|PACKAGE_ROOT_INVALID|UNIT_DIRECTIVE_INVALID|UNIT_HEADER_INVALID|CONFIG_NAME_UNKNOWN|lock was replaced while it ran|REPO_MISSING|removeHookCopies|readOptional" test/integrations/herdr.test.ts test/picture/picture-serve.test.ts test/picture/activity.test.ts test/platform/linux.test.ts test/platform/systemd-units.test.ts test/config.test.ts test/lock.test.ts test/project/git.test.ts test/project/inherit.test.ts`
  → exit 1, tests 19, pass 2, fail 17. The two that passed: a coverage test of `removeHookCopies` and an existing test
  of `test/project/git.test.ts` the pattern matched. The failures:
  - `CONFIG_NAME_UNKNOWN: …`: the error had no `class`, `code` or `next`.
  - `a leftover tab whose Herdr answer to tab get holds no JSON …`: the line read `herdr tab get failed (Unexpected
    token 'a', \"tab w1:t1 is fine\n\" is not valid JSON)`.
  - `the close of one job's tabs whose job log cannot take its line …`: one line, not two.
  - `the close of one job's tabs fails with the read's error when a file of its recorded place is a folder`: `Missing
    expected rejection`.
  - `a failed operation whose lock was replaced while it ran …`: the message was the operation's alone.
  - `the page shows a group member … and names the run's failure`: `"failures":[]`.
  - `the reader fails with the listing's failure …`, `… the open's failure …`: `Missing expected rejection`.
  - `PORT_IN_USE: …`: `Error: port 33113 on 127.0.0.1 is in use; pass another --port` was no `LimenError`.
  - `cpuTime, cgroupProcesses and cgroupPopulated fail …`: `Missing expected rejection`.
  - `SCOPE_START_FAILED: …`: `Error: systemd-run did not run true …` was no `LimenError`.
  - `PACKAGE_ROOT_INVALID: …`, `UNIT_DIRECTIVE_INVALID: …`, `UNIT_HEADER_INVALID: …`: no `class` or `code`.
  - `REPO_MISSING: …`: actual `code: 'GIT_FAILED'`, `git cannot run in …/gone: the folder does not exist`.
  - `removeHookCopies fails …`, `readOptional gives … and fails …`: `Missing expected exception`.
- `node --test --test-reporter=tap --test-name-pattern="field of another type|REPO_MISSING's words|nodes cannot be listed|BAD_PORT|UNTYPED: a failure" test/cli/status.test.ts test/cli/picture.test.ts test/outcome.test.ts`
  → exit 1, fail 5:
  - `picture build --dir of a folder whose nodes cannot be listed …`: actual `[1, 'PICTURE_NO_MAP', …]`.
  - `BAD_PORT: …`: actual exit 1 (`UNTYPED`).
  - `limen status names under Coordinator tabs a Herdr agent list whose agent holds a field of another type …`: the
    line was `  none found (not proof of an idle project)`.
  - `limen status in a workspace names a finished job whose repository is gone with REPO_MISSING's words …`: actual
    `Git unknown: git cannot run in …/workspace/gone: the folder does not exist`.
  - `UNTYPED: a failure that carries no type of its own exits 1 with code UNTYPED` (its example changed, below):
    actual exit 0.
- `node --test test/structure.test.ts` at the start: the four ratchets and the code-check test failed with the counts
  of `4242f3b3` (12, 6, 11, the 39 handlers file by file, the two `NodeJS.ErrnoException` lines).

One test written first passed at `4242f3b3` and was dropped: a summary test of a group run that holds no JSON, since
`limen status` already ends there with GROUP_RECORD through the unlanded work's read (R-237).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-238.fails`
→ exit 0: the new and changed test files run against `4242f3b3`'s code (under the gate's private `TMPDIR`), and
`test/cli/picture.test.ts`, `test/cli/status.test.ts`, `test/config.test.ts`, `test/integrations/herdr.test.ts`,
`test/lock.test.ts`, `test/outcome.test.ts`, `test/picture/activity.test.ts`, `test/picture/picture-serve.test.ts`,
`test/platform/linux.test.ts`, `test/platform/systemd-units.test.ts`, `test/project/git.test.ts`,
`test/structure.test.ts` and `test/project/inherit.test.ts` fail there (tests 412, pass 384, fail 28). The failing
tests:

```
✖ picture build --dir of a folder whose nodes cannot be listed exits 4 with the listing's failure and leaves the snapshot identical
✖ BAD_PORT: picture serve --port of a word that is no port exits 2 and names the port
✖ limen status names under Coordinator tabs a Herdr agent list whose agent holds a field of another type, with its place
✖ limen status in a workspace names a finished job whose repository is gone with REPO_MISSING's words under Unconfirmed jobs
✖ A-066: limen status warns that limen-alerts.timer is not active and names the install command
✖ CONFIG_NAME_UNKNOWN: each reader returns the value of a name of its kind and refuses a name of another kind or an unknown name as an internal error
✖ a leftover tab whose Herdr answer to tab get holds no JSON stays open on a line that names the answer and what it expected
✖ the close of one job's tabs whose job log cannot take its line names that on a line, and closes and marks the tab
✖ the close of one job's tabs fails with the read's error when a file of its recorded place is a folder
✖ a failed operation whose lock was replaced while it ran fails with its own error, which also names the release's LOCK_LOST
✖ UNTYPED: a failure that carries no type of its own exits 1 with code UNTYPED
✖ the page shows a group member with no tree of its group when the run file is a FIFO with no writer, read with no wait, and names the run's failure
✖ the reader fails with the listing's failure when a job's session folder cannot be listed
✖ the reader fails with the open's failure when a job's session file cannot be opened
✖ PORT_IN_USE: a serve on the port another server holds fails as the environment's, and names the port
✖ cpuTime, cgroupProcesses and cgroupPopulated fail with the read's failure when a cgroup's file is a folder
✖ SCOPE_START_FAILED: a start whose systemd-run fails before the command runs is the environment's failure and names the unit
✖ PACKAGE_ROOT_INVALID: a package root with a space, which ExecStart would read as two words, is refused as the environment's before a unit holds it
✖ UNIT_DIRECTIVE_INVALID: a unit value with a line break is refused as the environment's, so a value cannot add a directive of its own
✖ UNIT_HEADER_INVALID: a header that is no comment line is refused as an internal error, so the first line of a unit cannot be a directive
✖ REPO_MISSING: workspaceRepository of a child that is gone, or a folder that is no repository's top, is the environment's failure and names it
✖ removeHookCopies fails with the removal's failure when a hook copy's place holds a folder
✖ readOptional gives a file's text, nothing for a missing file, and fails with the read's failure for a folder
✖ T-01: the untyped throw new Error( sites in src/ and hook/ are as many as their baseline count
✖ T-27: JSON.parse appears in src/, hook/, bin/ and seat/ outside src/boundary.ts as often as its baseline count
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's
✖ T-25: outside src/system-error.ts no file of src/, hook/, bin/ or seat/ checks an error's code by hand
```

"A-066: limen status warns that limen-alerts.timer is not active and names the install command" is a test this ticket
does not change: its expected line holds the checkout's absolute path, which in `fails-before.mjs`'s copy
(`~/.cache/limen-rebuild-gate/fails-before-…/seat/alerts.ts`) passes the status renderer's width and wraps before
`--account`; in the repository's checkout it fits, and the gate passes it. It fails by its checkout's path length, the
same at every run, as R-202's `outcome.md` recorded (its open point 4). The other 27 are this ticket's new or changed
tests and the ratchets it lowers.

## Proof

Run from the repository root (D-161 (a): no full gate), with the default `TMPDIR`; none of these tests needed a private
one.

- AC-1: `node --test test/structure.test.ts test/registry.test.ts` → exit 0, tests 149, pass 149.
- AC-2: `node --test test/integrations/herdr.test.ts test/picture/activity.test.ts test/picture/picture-serve.test.ts
  test/picture/dataset.test.ts test/picture/ticket-map.test.ts test/picture/picture-model.test.ts` → exit 0, tests 50,
  pass 50.
- AC-3: `node --test test/platform/linux.test.ts test/platform/systemd-units.test.ts test/config.test.ts
  test/lock.test.ts test/boundary.test.ts test/project/git.test.ts test/bin/limen-group-fixture.test.ts
  test/cli/status.test.ts` → exit 0, tests 258, pass 258.
- AC-4: `git grep -n -e 'throw new Error(' -e 'NodeJS.ErrnoException' -- src/integrations/herdr.ts
  src/platform/linux.ts src/platform/systemd-units.ts src/picture src/config.ts` → no match (exit 1).
- AC-5: `git grep -n -e 'JSON.parse' -- src/integrations/herdr.ts src/project/summary.ts src/picture/activity.ts
  bin/limen-group-fixture.mjs` → no match (exit 1).
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src hook bin seat test` → exit 0 (472 files).
- The other changed test files and the nearest users: `node --test test/project/inherit.test.ts test/cli/picture.test.ts
  test/outcome.test.ts test/project/published-copy.test.ts test/cli/open.test.ts test/cli/diff.test.ts test/side.test.ts
  test/help.test.ts` → exit 0, tests 114, pass 114; `test/help.test.ts test/old-names.test.ts` → exit 0, 64 / 64.
- The users of the changed modules, each `node --test` → exit 0: `test/cli/abandon.test.ts test/cli/seat-sweep.test.ts
  test/cli/show.test.ts test/cli/continue.test.ts test/runtime/launcher.test.ts test/runtime/reap.test.ts` (225 / 225);
  `test/integrations/coordinator-refusals.test.ts test/operation.test.ts test/runtime/foreign-work.test.ts
  test/runtime/queue-diagnosis.test.ts test/runtime/coordinator-registration.test.ts test/runtime/context-message.test.ts
  test/seat/units.test.ts test/seat/egress.test.ts` and the project tests `leftovers`, `limits`, `modules`,
  `owner-view`, `project-wake`, `routes`, `seat`, with `test/spec/tickets.test.ts test/plant.test.ts` (347 / 347);
  `test/runtime/wrapper.test.ts test/runtime/pruning.test.ts test/runtime/start-queue.test.ts
  test/runtime/job-setup.test.ts test/job/spawning.test.ts test/job/criteria-runs.test.ts test/hook/wake.test.ts
  test/hook/communication.test.ts test/hook/fixed-text.test.ts` (315 / 315); `test/seat/alerts.test.ts
  test/seat/coordinator.test.ts test/cli/workspace.test.ts test/cli/research.test.ts test/cli/migrate.test.ts
  test/cli/stop.test.ts test/cli/steer.test.ts` (268 / 268).
- One run failed for this change's own code, then passed after its fix: `node --test test/cli/land.test.ts
  test/cli/ticket.test.ts test/cli/spawn.test.ts` → exit 1, tests 397, pass 396: "a job's end closes its Herdr tab
  from a systemd user scope of its own" reads the closer's words as `import { closeJobTab }`, and the closer imported a
  second name for its sink. The closer now passes its sink inline and imports `closeJobTab` alone; that test and "in
  Herdr a spawn with no mode flag runs detached …" → exit 0, 2 / 2.
- Two new tests failed once for their own cleanup, a `chmod` after the folder's removal, and pass with it gone:
  "the reader fails with the listing's failure …" and "picture build --dir of a folder whose nodes cannot be listed …".
- `node adrian-rebuild/tools/check.mjs` → exit 0 and `npx biome check --error-on-warnings adrian-rebuild` → exit 0
  (the implementer's run and the main session's before the commit).
- The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-238.gate` → exit 0:
  tests 4497, pass 4497; tools 872, pass 872.

## Deviations

1. **Three handlers keep their handler**, listed in `HANDLER_EXCEPTIONS` with their reasons (R-240 Decision 1), where
   Change 1 asks each to take one of R-236's forms: no form gives a thrown `Mismatch`, JSON.parse's SyntaxError or
   kill(2)'s EPERM back as a value without a handler.
2. **Files outside the inventory row**: `src/project/published-copy.ts` (`missingCopyOrDamage`, `copyGap`, `linkState`,
   `commitOfLink`: the link's BAD_DATA as a value; `missingOf`, `linkTarget` and `linkedCommit` throw it as before, the
   link now looked at by `lstat` first); `src/registry.ts` (`BAD_PORT` in `picture serve`'s `refuses`);
   `docs/commands.md`; `test/plant.ts` (the fake Herdr's `garbled` tabs); `test/outcome.test.ts`
   (`UNTYPED`'s example, which was picture serve's bad port: now a read of a job's `herdr/tab` that is a folder);
   `test/cli/picture.test.ts`; `test/project/inherit.test.ts` (new).
3. **Signatures**: `activityReader(jobsRoot, sink)` and `closeJobTab(herdr, jobDir, tab, deadline, sink)` take a
   required sink (T-01); `respond` of the serve is synchronous.
4. **REPO_MISSING for `--repo` too**: a spawn's `--repo` that names no repository directly below the workspace ends
   with exit 4 `REPO_MISSING` (was GIT_FAILED for a missing folder, NOT_A_PROJECT or BAD_REPO for a folder that is no
   repository's top); a name that is no single folder name stays BAD_REPO.
5. **Herdr's codes**: no new code; a call that fails and the ambiguous role space are `HERDR_FAILED`, an answer that does
   not read is `BAD_DATA` (T-18). A watch tab that did not open is now the log line
   `herdr skipped: the tab did not open: <message>` (was `herdr skipped: <message>`).
6. **The agent list** reads each field as absent, null or of its type (`nullOr`), so a list that names an agent's
   field null still reads as before.
7. **The cgroup readers' detail** for a missing file is `<path> is missing` (was the ENOENT message), as `cpuTime`'s
   was.
8. **`bin/limen-group-fixture.mjs`'s three `throw new Error(`** stay: no scan counts them, and Change 2's sites are the
   eleven of `src/` that `UNTYPED_THROWS` counts; its owner file reads through `object()` and throws its BAD_DATA.
9. **`src/platform/linux.ts` imports `src/outcome.ts`**, which `src/system-error.ts`'s header says the adapter cannot:
   `src/outcome.ts`'s imports (`src/boundary.ts`, `src/job/job.ts`, `src/job/id.ts`, `src/limit-registry.ts`,
   `src/spec/ticket-number.ts`) no longer reach the adapter, and every test above loads it.

## Unmeasured

- How often the failures above surface on the seat: unmeasured; no metric of `plan.md` → `## Measurement` counts them.
- `processInfo` (`src/platform/linux.ts`) now ends on a `/proc/<pid>/stat` read that fails for another reason than
  absence or ESRCH, where it gave `unavailable`, which its callers count as live (the reaper, the lock's liveness, the
  recovery, the migration). The only `/proc` restriction a seat unit sets is the research runner's
  `ProtectProc=invisible` (`seat/units.ts`), under which another account's process reads as missing, so as `absent`,
  before and after this change; a `/proc` that denies reads (EACCES) is set by no unit of the repository, and whether
  the seat's mount does is unmeasured (review round 1 note 4).

## Open points

1. A system error that a handler now rethrows (EISDIR, EACCES) ends a read command outside the runner with `UNTYPED`,
   exit 1 (`failureOf`), until R-082 maps such a failure to `environment` (its inventory's 4(b)3); in a change
   command's validate it is `CHECK_FAILED`, exit 4, as `picture build`'s test shows.
2. `src/system-error.ts`'s header still says the platform adapter cannot import `src/outcome.ts` (deviation 9), and
   that R-082 moves "the listed lines" onto `hasCode`, though `ERRNO_TYPED` is gone; R-082 rewrites the header
   (`plan.md` → `## Tickets`, R-082's note of R-238; review round 1 note 5).
3. `commandName` gives "" when `ps` does not run or times out, as the platform's contract says, with no line: its one
   caller is the spawner's description, which then names no parent.
4. `picture serve` prints a group run that does not read at every refresh, once a second, as it prints a failed read.
5. A job that puts a folder at its `herdr/tab` ends `limen status`, as a job that damages its own record already does.
6. The detached closer (`settleJobTab`, `src/integrations/herdr.ts`) passes `closeJobTab` a sink that rejects, so when
   the job's log does not take the line of a first refusal (`refused (…); retrying once`), the closer ends there,
   before its retry and before the rename of a tab that stays open; the closer's own end is ignored, as its start is a
   side channel. The old handler dropped the line and retried. A log that takes no line is a seat whose disk or
   permissions fail; the tab stays open, and the seat sweep's daily close of leftover tabs closes it (R-103). The
   comment above the sink says "after its close", true only for the close's result line. No ticket of the plan
   rewrites the closer; a later change that does notes the refusal's line through a sink that keeps the failure and
   goes on to the retry (review round 1 note 2, D-092).
7. `HANDLER_EXCEPTIONS` (`test/structure.test.ts`) exempts every handler of a listed function, and its staleness test
   asks for at least one counted site, so a second throwless handler added to `attempt`, `parseJson` or
   `signalTarget` would move no ratchet; R-082, which settles the exception lists, pins each entry's count
   (`plan.md` → `## Tickets`, R-082's note of R-238; review round 1 note 1).
