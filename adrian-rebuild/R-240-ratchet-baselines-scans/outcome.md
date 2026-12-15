<!-- PL: Wynik R-240 (15.12): cztery liczniki `test/structure.test.ts` porównują się z równością
do liczb z tego commitu (58, 23, 35, 6), a błąd podaje liczbę, bazę i co zrobić. `SWALLOWED` ustąpił skanowi AST
handlerów, które mogą się skończyć bez rzucenia błędu (Decyzje 1 i 3, `missingPath` jest sprawdzeniem braku): 325
handlerów w 87 plikach, mapa porównywana w obie strony; doszedł skan `biome-ignore` (siedem długów na liście
`DEBT_SUPPRESSIONS`), a `appendFile`/`appendFileSync` są zapisami z czternastoma wyjątkami z polem `why`. Runda 2
(Decyzja 5): błąd zapadki handlerów podaje przy każdym pliku linie jego handlerów `<path>:<line>`, a test wykluczenia
`bestEffort` i test zapadki `biome-ignore` rozdzielono, każdy na dwa. Stan: zrobione; bramka zielona (4300/4300), recenzja
PASS w rundzie 2. -->

# R-240 outcome

## What was done

All changes are in `test/structure.test.ts`, the one file of code this ticket changes (Change 5).

1. **The four count ratchets take today's counts and compare with equality** (Change 1). `UNTYPED_THROWS` = 58,
   `JSON_PARSE` = 23, `CASTS.runtime` = 35 and `CASTS.test` = 6. Each number was read from its own scan: the baseline
   was set to -1 once, and the failure gave the count. Each test asserts `assert.equal(count, baseline, message)`.
   The message comes from a new `ratchetMessage(sites, count, baseline)`. It gives both numbers and what to do:
   "lower the baseline to <count> in the commit that removed the sites" when the count is below the baseline, and
   "remove the site added" when it is above. Each comment says the baseline is the count at R-240's commit, which the
   parts of R-082 lower and R-082 brings to zero. The arithmetic of earlier tickets is gone. `occurrences` loses its
   `only` argument: its other caller, `SWALLOWED`, is gone.
2. **The handler scan replaces `SWALLOWED`** (Change 2; Decisions 1 and 3). `throwlessHandlers(path, text)` returns
   the line of each handler that can end without a throw.
   - A handler is a catch clause, or the handler `h` of `.catch(h)` or `.then(f, h)` (`handlerOf`).
   - A handler with a block is read by `flowOfAll` / `flowOf` as a flow. Each statement gives when control goes on
     after it (`never`, `absent` (only while an absence check holds) or `any`) and whether it leaves the handler by a
     `return`, `break` or `continue` while no absence check holds. The scan reads a throw, a way out, a block and an
     `if`. The `then` branch runs as `absent` when the condition is an absence check, and the `else` branch when the
     condition is a negated absence check.
   - Any other statement (a loop, a `switch`, a label, a `try`) goes on as it was reached. It leaves the handler when
     `holdsWayOut` finds in it a `return`, or a `break` or `continue` whose target is outside it. A nested function's
     or class's body is no way out.
   - The handler counts when it leaves the handler, or when its block's end is reached as `any`.
   - An absence check (`isAbsenceCheck`): `hasCode(e, c)`, `codeOf(e) === c` or `e.code === c` with `c` one of
     ENOENT, ENOTDIR and ESRCH, or `missingPath(e)` (Decision 3), alone or joined by `||`. `e` is the name the handler
     binds; `catch {` binds none, so it has no absence check.
   - A rejection handler that is no function with a block counts: a name, or an arrow with an expression body.
   - A handler whose innermost named function is `bestEffort` in `src/side.ts` does not count.
   - The ratchet `THROWLESS_HANDLERS` maps each of 87 files of `src/`, `hook/`, `bin/` and `seat/` to its count at
     this commit, 325 in all. The scan reads every code file there (`isCode`: a `.ts`, `.mts`, `.js` or `.mjs` file,
     or a script with no extension, `bin/limen`). The comparison goes both ways. A failure lists each file whose
     count differs as `<path>: count <n>, baseline <m>`.
   - Two fixture tests: "the handler scan counts …" has 18 forms with one counted handler each, and "the handler scan
     does not count …" has 12 forms with none, plus `bestEffort` in `src/side.ts` next to another function of that
     file. Together they cover each form of Decisions 1 and 3:
     - Counted: no throw; the block's end; an unguarded `return`; an unguarded `continue`; another code (`EEXIST`,
       `ELOOP`, `EACCES`); an absence check joined by `&&`; another variable's code; `catch {`; `missingPath` with
       no throw after it; a `return` inside a loop and inside a `switch` (unread forms); `.catch(() => {})`; an
       expression body; a name (`failLog`); `.then(f, () => undefined)`; `bestEffort` outside `src/side.ts`.
     - Not counted: a final throw; `if`/`else` that both throw; form 3 with `return` and with `continue`
       (`ESRCH`); `codeOf(e) === c || e.code === c`; form 4 with `hasCode` and with `!(missingPath(e))`, followed by
       statements; `missingPath` before a final throw; a nested function's `return` and a loop's own `break`; inline
       rejection handlers that throw; `.then(f)` with no handler.
3. **The `biome-ignore` scan** (Change 3). `suppressionsOf(path, text)` reads the comments of the code through
   `commentsOf`, so a string holds none. It keeps those that `SUPPRESSION` matches and parses each with
   `SUPPRESSION_PARTS`: `biome-ignore` (also `-all`, `-start`, `-end`), the rule, `: ` and the reason up to a block
   comment's end. A comment with no rule or an empty reason is listed as `<path>:<line>: <comment>`. A reason with a
   debt word (`SUPPRESSION_DEBT`: pending, todo, split, backlog, deferred, later, tbd, as whole words in any case)
   gives `<path>: <rule>`.
   - The test "T-27: every biome-ignore in src/, hook/, bin/, seat/ and test/ …" asserts no comment without a reason,
     and the debt entries equal `DEBT_SUPPRESSIONS` as sorted lists (both ways, once per comment). The list holds the
     seven of the ticket: `hook/wake.ts`, three in `src/picture/frontmatter.ts`, `src/runtime/recovery.ts` and two in
     `src/runtime/wrapper.ts`.
   - The fixture test covers a reason, a missing reason (no colon, a colon only, a colon and blanks), each of the
     seven debt words, a word in capitals, a block comment, longer words (`splitter`, `pendant`), a string and a plain
     comment.
   - `SUPPRESSION`'s comment names the new scan (`suppressionsOf`).
4. **Appends are writes** (Change 4, Decision 2). `appendFile` and `appendFileSync` join `WRITE_PRIMITIVES`.
   `WriteException` loses `ticket` and gains `why`; `what` stays. `WRITE_EXCEPTIONS` holds the fourteen sites in
   eleven entries by function. Seven entries share `JOB_LOG_APPEND`, the reason the job's log is appended to:
   - `hook/steering.ts` `logLine`;
   - `src/integrations/herdr.ts` `noteTabClose` and `skip`;
   - `src/job/record.ts` `appendLimenLog`;
   - `src/research/engine-run.ts` `watchEngine`;
   - `src/runtime/wrapper.ts` `runInternalJob` (1) and `recordEvents` (4).

   The other four have their own reasons: `hook/wake.ts` `dropFooter` (the project's `.limen/log`),
   `src/job/wake-delivery.ts` `recordUnconfirmed` (the claim's attempts), `src/lock.ts` `waiting` (the waiter sign,
   test mode) and `src/project/setup.ts` `ensureIgnored` (the owner's `.gitignore`). The test that every listed
   primitive keeps a call prints `why`.
5. **Small changes that follow**:
   - `unwrapped(node)`, the expression inside any parentheses, is shared by `isUnknownAs` and the handler scan
     (T-25 (2)).
   - The write scan's fixture gets an append file (Deviation 1), and its name says "appends".

## Proof

All commands were run from the repository root on the working tree. Per D-161 (a), the main session runs the full
gate.

| Command | Exit | Result |
| --- | --- | --- |
| The three new fixture tests and the write scan's fixture, before the scans (next section) | 1 | 4 tests, 0 pass, 4 fail |
| AC-1: `node --test test/structure.test.ts` | 0 | 100 tests, 100 pass, 0 fail (17.5 s) |
| AC-2: `git grep -n -E 'assert\.ok\([a-zA-Z.]+ <= ' -- test/structure.test.ts` | 1 | no line |
| AC-3: `git grep -n -e 'SWALLOWED' -- test/structure.test.ts` | 1 | no line |
| AC-4: `npx tsc --noEmit` | 0 | no output |
| AC-5: `npx biome check --error-on-warnings test/structure.test.ts` | 0 | 1 file, no fixes |
| `node --test test/registry.test.ts` (it reads every test file's test names) | 0 | 36 tests, 36 pass |
| The mutation runs (AC-6, below) | 1, then 0 | each scan fails on its planted site and passes once it is out |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

The baselines are the scans' own counts at this commit. The diff adds no cast to `test/` (its only new ` as `
texts are in strings and comments), and every other site lies outside the file. So 58, 23, 35, 6 and the map are
the counts at `c0f92729` too. The map's 325 handlers in 87 files equal the prototype of the `BLOCKED` question with
`missingPath` (Decision 3).

## Failing before the change

The fixture tests were written first. The handler scan and the suppression scan were stubs that found nothing, and
`WRITE_PRIMITIVES` had no append yet:

```
node --test --test-name-pattern='^the (handler|suppression|write) scan' test/structure.test.ts
exit 1 · tests 4 · pass 0 · fail 4
✖ the handler scan counts a handler that can end without a throw, by its end, a way out, …
  each of the 18 forms: + 0 (actual) - 1 (expected)
✖ the handler scan does not count a handler whose every way out but a throw holds an absence check, …
  + []   - [ 2 ]            (the handler of `other` in src/side.ts)
✖ the write scan finds named, aliased, namespace and method writes and opens for writing, …
  -   'hook/log.ts:1: import appendFile',
  -   'hook/log.ts:2: appendFile',
  -   'hook/log.ts:3: appendFileSync',
✖ the suppression scan finds a suppression with no reason and one whose reason holds a debt word in any case, …
  +   debts: [],  unreasoned: []
  -   debts: [ 'src/a.ts: lint/complexity/noExcessiveCognitiveComplexity', … ]
```

The second test's twelve forms pass against a stub that counts nothing, by construction. The first test shows the
other direction. The handler test's name was later changed to "… whose every way out but a throw is under an absence
check of the caught error, …". With the appends in `WRITE_PRIMITIVES` and an empty `WRITE_EXCEPTIONS`, the T-25 write
scan listed exactly the fourteen calls and their nine imports.

## Mutation runs (AC-6)

1. **One site of each kind planted.** Before the plant, `src/system-error.ts` had sha256 `bd773418…4a1b59` and no
   diff. It is a file on no list. A temporary function `planted` at its end held:
   - `// biome-ignore lint/style/useConst` (no reason);
   - `// biome-ignore lint/style/useTemplate: split pending` (a debt word);
   - `await appendFile(path, text)` in a `try` with `catch {}`;
   - `await Promise.resolve().catch(() => {})`;
   - `await Promise.resolve().then(use, () => undefined)`;
   - `JSON.parse(text) as unknown`;
   - `throw new Error("planted")`.

   Each run was `node --test --test-name-pattern='<pattern>' test/structure.test.ts`, exit 1, 1 test, 1 fail:

   | Pattern | Failure |
   | --- | --- |
   | `^T-01: the untyped` | `59 sites of throw new Error(, baseline 58: remove the site added` |
   | `^T-27: JSON.parse` | `24 sites of JSON.parse outside src/boundary.ts, baseline 23: remove the site added` |
   | `^T-27: the casts in src/` | `36 casts, baseline 35: remove the site added` |
   | `^T-01: the handlers` | `+ 'src/system-error.ts: count 3, baseline 0'` (the swallowing catch, `.catch(() => {})` and `.then(use, () => undefined)`) |
   | `^T-27: every biome-ignore` | `unreasoned: + 'src/system-error.ts:33: // biome-ignore lint/style/useConst'`, and `debts: + 'src/system-error.ts: lint/style/useTemplate'` |
   | `^T-25: outside src/atomic-write.ts` | `+ 'src/system-error.ts:37: appendFile'` |

   The function was taken out with Edit. `git diff --stat -- src/system-error.ts` printed nothing and the sha256 was
   `bd773418…4a1b59` again. The same six runs then gave exit 0, 1 test, 1 pass each.
2. **Sites removed, so a baseline stands above its count.** Before the run, `src/config.ts` had sha256
   `fffccfeb…0a04a4` and `hook/finish.ts` had `516911a7…84a3bc`, both with no diff.
   - In `src/config.ts:311`, `throw new Error(` became `throw new TypeError(`.
   - In `hook/finish.ts:47`, the swallowing catch's comment became `throw new RangeError("removed");`.

   `node --test --test-name-pattern='^T-01: the (untyped|handlers)' test/structure.test.ts` gave exit 1, 2 tests,
   2 fail:
   - `57 sites of throw new Error(, baseline 58: lower the baseline to 57 in the commit that removed the sites`;
   - `+ 'hook/finish.ts: count 0, baseline 1'`.

   Both lines were put back with Edit. `git diff --stat` of both files printed nothing, both sha256 values were the
   ones above, and the same run gave exit 0, 2 tests, 2 pass.

## Deviations from the ticket

1. **The write scan's fixture gets an append** (`hook/log.ts`: an import of `appendFile`, a call of it and a call of
   `appendFileSync`), and the test's name says "appends". Change 4 adds the primitives without naming a fixture. This
   is the test, written first, that fails without them.
2. **The three count ratchets do not name the planted site's file.** AC-6 (judgment) expects each mutation run to
   fail "naming the site's file". Change 1 sets what these failures name: the count, the baseline and what to do. A
   total count has no baseline per file, so it cannot tell which file changed. The handler, suppression and write
   scans name the file.
3. **`bestEffort` is matched by `enclosingFunction`**, the existing helper (T-25): it gives the innermost named
   function. A handler in a named function nested inside `bestEffort` therefore counts. Decision 1 says "inside the
   body of a function named `bestEffort`". The narrower reading counts more, and Decision 1 says "a counted site is
   one a part looks at".
4. **The old test's "src/outcome.ts has none" goes with `SWALLOWED`.** A handler that can end without a throw in
   `src/outcome.ts` now fails the map as a file the map does not hold.
5. **The suppression form also accepts `biome-ignore-all`, `-start` and `-end`** (Biome 2's forms), with the same rule
   and reason. None stands in the code. `SUPPRESSION` already matched them.

## Open points

1. **Forms the handler scan does not read count**: a `switch`, a loop, a label or a `try` that holds a way out. Today
   their sites are part of the 325. A part of R-082 that meets such a handler either rewrites it into a form the scan
   reads, or changes the scan together with its fixture (the ticket's Risk).
2. **`.catch` and `.then` count on any object**, not only on promises: the scan cannot see the type.
3. **The comment of `src/boundary.ts:4`** ("holds every other site to a count that only falls, until R-082 brings it
   to zero") is still true with equality. It is outside this ticket's one file, so it is unchanged.
4. **The largest files of the map** are `src/integrations/github-doctor.ts` (24), `hook/wake.ts` (20),
   `seat/alerts.ts` (12), `src/job/wake-delivery.ts` (11), and `src/job/finalize.ts`, `src/runtime/wrapper.ts` and
   `seat/owner-channel.ts` (10 each). The R-082 inventory's §4 item 7 expects the walk fold to remove most of the
   doctor's handlers.

## Measurement

No change of this ticket is unmeasured: every criterion is a command run above, and no metric of `plan.md` →
`## Measurement` concerns the ratchets.

## Round 2

Round 2 fixes the review's notes 1 and 2 (`ticket.md` → Decision 5). The change stays in `test/structure.test.ts`.
Names, baselines and counts stay as round 1 left them. This part replaces two statements above: the message of item 2
in `## What was done`, and the single tests of items 2 and 3.

### What changed

1. **The handler ratchet's failure lists the handlers' lines** (Decision 5 (1)). The comparison moved from the ratchet's
   test into `handlerDifferences(found, baseline)`, which takes the lines of each file's handlers. Each file whose count
   differs from its baseline gives `<path>: count <n>, baseline <m>, handlers at <path>:<line>, …`. When the count
   fell, the line holds the handlers that are still there, and a file with none left gives no lines. A new fixture
   test covers this: "the handler ratchet names each file whose count differs from its baseline with both numbers and
   the line of each handler there, and skips a file that equals it". It has a count that rose, one that is equal, one
   that fell, one that fell to zero, and a new file.
2. **The two tests with two mechanisms became four** (Decision 5 (2), T-29 (3)). Each new test keeps the assertions of
   the test it came from:
   - "the handler scan does not count a handler whose every way out but a throw is under an absence check of the
     caught error" keeps the twelve forms;
   - "the handler scan does not count a handler of bestEffort in src/side.ts, and counts one of another function
     there" keeps the `src/side.ts` fixture and its `[2]`;
   - "T-27: every biome-ignore in src/, hook/, bin/, seat/ and test/ gives its rule and a reason" asserts the comments
     with no rule or reason, `[]`;
   - "T-27: the biome-ignore comments in src/, hook/, bin/, seat/ and test/ whose reason holds a debt word are the
     listed ones" asserts the sorted debts against `DEBT_SUPPRESSIONS`, sorted.

   Both T-27 tests read the files through `knownSuppressions()`, a new function that joins `suppressionsOf` over the
   code files of `src/`, `hook/`, `bin/`, `seat/` and `test/`. Each name holds one identifier at most.

### The message test, before the message changed

`handlerDifferences` first had the old message (count and baseline only), and the ratchet passed with it. The fixture
test was written against that version:

```
node --test --test-name-pattern='^the handler ratchet' test/structure.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ the handler ratchet names each file whose count differs from its baseline with both numbers and the line of each handler there, …
  +   'src/added.ts: count 2, baseline 1',
  +   'src/fell.ts: count 1, baseline 2',
  -   'src/added.ts: count 2, baseline 1, handlers at src/added.ts:3, src/added.ts:9',
  -   'src/fell.ts: count 1, baseline 2, handlers at src/fell.ts:7',
      'src/gone.ts: count 0, baseline 1',
  +   'src/new.ts: count 1, baseline 0'
  -   'src/new.ts: count 1, baseline 0, handlers at src/new.ts:5'
```

After the change, `node --test --test-name-pattern='^(the handler ratchet|T-01: the handlers)'
test/structure.test.ts` gave exit 0, 2 tests, 2 pass.

### Mutation runs

1. **A swallowing catch.** Before the plant, `src/operation.ts` (baseline 1) had sha256 `1db1cb3d…2e1686` and no diff.
   A function `planted` with `try { internal("PLANTED", "planted"); } catch {}` was added at its end with Edit. Then
   `node --test --test-name-pattern='^T-01: the handlers' test/structure.test.ts` gave exit 1, 1 test, 1 fail:

   ```
   + [
   +   'src/operation.ts: count 2, baseline 1, handlers at src/operation.ts:206, src/operation.ts:327'
   + ]
   - []
   ```

   Line 327 is the planted `catch {}`, and line 206 is the file's own handler (`catch (cleanupError)`). The function
   was taken out with Edit. `git diff --stat -- src/operation.ts` printed nothing, the sha256 was `1db1cb3d…2e1686`
   again, and the same run gave exit 0, 1 test, 1 pass.
2. **One test per mechanism for the suppressions.** In the same file, with the same sha256 and no diff before the
   plant, two comments were added with Edit: `// biome-ignore lint/style/useConst` (no reason) and `// biome-ignore
   lint/style/useTemplate: split pending` (a debt word). `node --test --test-name-pattern='^T-27: (every|the)
   biome-ignore' test/structure.test.ts` gave exit 1, 2 tests, 2 fail. Each test named only its own site:
   - the reason test: `+ 'src/operation.ts:324: // biome-ignore lint/style/useConst'`;
   - the debt test: `+ 'src/operation.ts: lint/style/useTemplate'`.

   The comments were taken out with Edit. `git diff --stat -- src/operation.ts` printed nothing, the sha256 was
   `1db1cb3d…2e1686` again, and the same run gave exit 0, 2 tests, 2 pass.

### Proof

Per D-161 (a), the main session runs the full gate. All commands were run from the repository root.

| Command | Exit | Result |
| --- | --- | --- |
| The message test, before the change (above) | 1 | 1 test, 0 pass, 1 fail |
| The mutation runs (above) | 1, then 0 | each test fails on its planted site and passes once the site is out |
| AC-1: `node --test test/structure.test.ts` | 0 | 103 tests, 103 pass, 0 fail (19.3 s): round 1's 100, the message test and the two tests from the splits |
| AC-2: `git grep -n -E 'assert\.ok\([a-zA-Z.]+ <= ' -- test/structure.test.ts` | 1 | no line |
| AC-3: `git grep -n -e 'SWALLOWED' -- test/structure.test.ts` | 1 | no line |
| AC-4: `npx tsc --noEmit` | 0 | no output |
| AC-5: `npx biome check --error-on-warnings test/structure.test.ts` | 0 | 1 file, no fixes |
| `node --test test/registry.test.ts` (it reads every test file's test names) | 0 | 36 tests, 36 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

### Deviations

None from Decision 5. The mutation runs use `src/operation.ts` instead of round 1's `src/system-error.ts`, because a
file with a baseline shows a handler that was already there next to the planted one.

## Fails before

None, by AC-6: no mechanism of Limen changes, so no test fails at `HEAD` and `fails-before.mjs` is not run (protocol
step 4 asks for it only for a change of mechanism). The evidence is the mutation runs above and the fixture tests
that failed before their scans.

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-240.gate` → exit 0:
round 1: 4297 tests, 4297 pass (four more than R-245's 4293: the new scans and their fixture tests, less
`SWALLOWED`'s test); round 2: 4300 tests, 4300 pass (the message test and the two split tests); the tools 872/872
in both.
